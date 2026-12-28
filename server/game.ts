// Serves the page and keeps the rooms. The real matches run here; browsers only send which buttons are held.
import { randomInt } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { CRANE_DECK } from '../shared/map.ts';
import { CODE_LETTERS, CODE_SIZE, EVERY, VERSION, roomCode } from '../shared/protocol.ts';
import { lanAddresses } from './lan.ts';
import { warmUp } from './warm.ts';
import { newRoom, send, type Player, type Room } from './room.ts';

const TICK_MS = 1000 / 60;
/** How long a place waits for someone who lost the connection, how long an empty room stays open, and how many rooms there can be. */
const LIMITS = { hold: 30_000, keep: 600_000, rooms: 40,
  /** For each address: wrong codes in a minute, new rooms in a minute, connections at once. Friends in one house share an address. */
  wrong: 10, opened: 10, lines: 24,
  /** Messages in 5 seconds from one browser, which sends about 60 a second, and the time to join after connecting. */
  talk: 900, idle: 15_000,
  /** Running behind a hosting service, which passes on the real address of the visitor. */
  proxy: false };
const LEFT = [1000, 1005]; // the page closed the connection on purpose; anything else may come back

export function startGame(port: number, page: string, map = CRANE_DECK, change: Partial<typeof LIMITS> = {}) {
  const limits = { ...LIMITS, ...change }, rooms = new Map<string, Room>();

  /** What each address did in this minute, and how many connections it has. */
  const did = new Map<string, { wrong: number; opened: number; lines: number }>();
  const from = (req: IncomingMessage) => (limits.proxy && String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim()) || req.socket.remoteAddress || '';
  const record = (ip: string) => { let r = did.get(ip); if (!r) did.set(ip, r = { wrong: 0, opened: 0, lines: 0 }); return r; };
  let packed: { html: Buffer; zip: Buffer } | undefined;

  const http = createServer(async (req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/info') {
      // Only the computer that runs the game needs to hear which address its friends can use
      const own = !limits.proxy && /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress ?? '') && /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(req.headers.host ?? '');
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ game: 'stormdock', version: VERSION, lan: own ? lanAddresses().map(a => a.ip) : [] })); return;
    }
    if (path !== '/' && path !== '/index.html') { res.writeHead(404).end('Not found'); return; }
    try {
      const html = await readFile(page), zip = /\bgzip\b/.test(String(req.headers['accept-encoding'])); if (!packed?.html.equals(html)) packed = { html, zip: gzipSync(html) };
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', vary: 'accept-encoding', ...zip && { 'content-encoding': 'gzip' } }).end(zip ? packed.zip : html);
    }
    catch { res.writeHead(500).end('The game page is missing. Run: npm start'); }
  });
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096, 
    perMessageDeflate: false, // squeezing 60 messages a second costs a small server more than the whole game does
    // Only pages from this same address may join
    verifyClient: ({ origin, req }: { origin?: string; req: { headers: { host?: string } } }) => { if (!origin) return true; try { return new URL(origin).host === req.headers.host; } catch { return false; } } });

  function open() {
    if (rooms.size >= limits.rooms) { // make space by closing the room that has been empty the longest
      const old = [...rooms.values()].sort((a, b) => b.emptyFor - a.emptyFor)[0]; if (old.players.size) return; rooms.delete(old.code);
    }
    let code; do code = Array.from({ length: CODE_SIZE }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join(''); while (rooms.has(code));
    const room = newRoom(code, map, limits.proxy ? EVERY.hosted : EVERY.home); rooms.set(code, room); return room;
  }

  wss.on('connection', (ws, req) => {
    const mine = record(from(req)); if (++mine.lines > limits.lines) ws.terminate();
    let talk = 0; const calm = setInterval(() => { talk = 0; }, 5000), late = setTimeout(() => { if (!me) ws.terminate(); }, limits.idle);
    let me: Player | undefined, room: Room | undefined, alive = true;
    ws.on('pong', () => { alive = true; });
    const beat = setInterval(() => { if (!alive) ws.terminate(); alive = false; ws.ping(); }, 5000);
    ws.on('error', () => ws.terminate());
    ws.on('close', code => {
      clearInterval(beat); clearInterval(calm); clearTimeout(late); mine.lines--;
      if (!me || !room || me.ws !== ws) return; // someone who came back has a newer connection
      if (LEFT.includes(code)) room.remove(me); else room.lose(me);
    });
    ws.on('message', raw => {
      if (++talk > limits.talk) { ws.terminate(); return; }
      let m: any; try { m = JSON.parse(String(raw)); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ping' && Number.isFinite(m.n)) send(ws, { t: 'pong', n: m.n, w: Math.round(Math.max(held[0], held[1])) });
      else if (me && room) { if (me.ws === ws) room.message(me, m); }
      else if (m.t === 'join') {
        const no = (why: 'version' | 'busy' | 'room' | 'full' | 'slow') => { send(ws, { t: 'no', why }); ws.close(); };
        if (m.v !== VERSION) return no('version');
        if (mine.wrong >= limits.wrong) return no('slow'); // nobody finds a room by trying codes
        if (!m.room && ++mine.opened > limits.opened) return no('busy');
        room = m.room ? rooms.get(roomCode(m.room)) : open(); if (!room) { if (m.room) mine.wrong++; return no(m.room ? 'room' : 'busy'); }
        me = room.join(ws, typeof m.key === 'string' && m.key.length >= 8 && m.key.length <= 64 ? m.key : '', m.crew); if (!me) no('full');
      }
    });
  });

  let last = performance.now(), owed = 0, due = last, loop: NodeJS.Timeout;
  const held = [0, 0]; // how long this computer kept us waiting, in this second and the one before
  const turn = () => {
    const now = performance.now(); owed = Math.min(owed + now - last, 250); last = now; held[0] = Math.max(held[0], now - due);
    const n = Math.floor(owed / TICK_MS); owed -= n * TICK_MS;
    for (const r of rooms.values()) { for (let i = 0; i < n; i++) r.tick(); if (n) r.show(); } // after a delay: catch up, then one picture
    const rest = rooms.size ? Math.max(1, Math.ceil(TICK_MS * (limits.proxy ? EVERY.hosted : EVERY.home) - owed)) : 50; due = performance.now() + rest; loop = setTimeout(turn, rest);
  };
  loop = setTimeout(turn, 5);
  const second = setInterval(() => { held[1] = held[0]; held[0] = 0; }, 1000);
  const warm = limits.proxy ? warmUp(() => [...rooms.values()].some(r => r.world.match)) : undefined;
  const minute = setInterval(() => { for (const [ip, r] of did) { r.wrong = r.opened = 0; if (!r.lines) did.delete(ip); } }, 60_000);
  const tidy = setInterval(() => { for (const r of rooms.values()) { r.tidy(limits.hold); if (r.emptyFor > limits.keep) rooms.delete(r.code); } }, 250);

  return new Promise<{ port: number; rooms: Map<string, Room>; close: () => Promise<void> }>((ok, fail) => {
    http.once('error', fail); wss.on('error', () => { /* reported by http */ });
    http.listen(port, '0.0.0.0', () => ok({
      port: (http.address() as { port: number }).port, rooms,
      close: () => new Promise(done => { clearTimeout(loop); clearInterval(warm); clearInterval(second); clearInterval(tidy); clearInterval(minute); for (const c of wss.clients) c.terminate(); wss.close(() => http.close(() => done())); }),
    }));
  });
}
