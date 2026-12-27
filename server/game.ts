// Serves the page and keeps the rooms. The real matches run here; browsers only send which buttons are held.
import { randomInt } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { WebSocketServer } from 'ws';
import { CRANE_DECK } from '../shared/map.ts';
import { CODE_LETTERS, CODE_SIZE, VERSION, roomCode } from '../shared/protocol.ts';
import { lanAddresses } from './lan.ts';
import { newRoom, send, type Player, type Room } from './room.ts';

const TICK_MS = 1000 / 60;
/** How long a place waits for someone who lost the connection, how long an empty room stays open, and how many rooms there can be. */
const LIMITS = { hold: 30_000, keep: 600_000, rooms: 40 };
const LEFT = [1000, 1005]; // the page closed the connection on purpose; anything else may come back

export function startGame(port: number, page: string, map = CRANE_DECK, change: Partial<typeof LIMITS> = {}) {
  const limits = { ...LIMITS, ...change }, rooms = new Map<string, Room>();

  const http = createServer(async (req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/info') {
      // Only the computer that runs the game needs to hear which address its friends can use
      const own = /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress ?? '') && /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(req.headers.host ?? '');
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ game: 'stormdock', version: VERSION, lan: own ? lanAddresses().map(a => a.ip) : [] })); return;
    }
    if (path !== '/' && path !== '/index.html') { res.writeHead(404).end('Not found'); return; }
    try { const html = await readFile(page); res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }).end(html); }
    catch { res.writeHead(500).end('The game page is missing. Run: npm start'); }
  });
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096, perMessageDeflate: false,
    // Only pages from this same address may join
    verifyClient: ({ origin, req }: { origin?: string; req: { headers: { host?: string } } }) => { if (!origin) return true; try { return new URL(origin).host === req.headers.host; } catch { return false; } } });

  function open() {
    if (rooms.size >= limits.rooms) { // make space by closing the room that has been empty the longest
      const old = [...rooms.values()].sort((a, b) => b.emptyFor - a.emptyFor)[0]; if (old.players.size) return; rooms.delete(old.code);
    }
    let code; do code = Array.from({ length: CODE_SIZE }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join(''); while (rooms.has(code));
    const room = newRoom(code, map); rooms.set(code, room); return room;
  }

  wss.on('connection', ws => {
    let me: Player | undefined, room: Room | undefined, alive = true;
    ws.on('pong', () => { alive = true; });
    const beat = setInterval(() => { if (!alive) ws.terminate(); alive = false; ws.ping(); }, 5000);
    ws.on('error', () => ws.terminate());
    ws.on('close', code => {
      clearInterval(beat);
      if (!me || !room || me.ws !== ws) return; // someone who came back has a newer connection
      if (LEFT.includes(code)) room.remove(me); else room.lose(me);
    });
    ws.on('message', raw => {
      let m: any; try { m = JSON.parse(String(raw)); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ping' && Number.isFinite(m.n)) send(ws, { t: 'pong', n: m.n });
      else if (me && room) { if (me.ws === ws) room.message(me, m); }
      else if (m.t === 'join') {
        const no = (why: 'version' | 'busy' | 'room' | 'full') => { send(ws, { t: 'no', why }); ws.close(); };
        if (m.v !== VERSION) return no('version');
        room = m.room ? rooms.get(roomCode(m.room)) : open(); if (!room) return no(m.room ? 'room' : 'busy');
        me = room.join(ws, typeof m.key === 'string' && m.key.length >= 8 && m.key.length <= 64 ? m.key : '', m.crew); if (!me) no('full');
      }
    });
  });

  let last = performance.now(), owed = 0;
  const loop = setInterval(() => {
    const now = performance.now(); owed = Math.min(owed + now - last, 250); last = now;
    while (owed >= TICK_MS) { owed -= TICK_MS; for (const r of rooms.values()) r.tick(); }
  }, 5);
  const tidy = setInterval(() => { for (const r of rooms.values()) { r.tidy(limits.hold); if (r.emptyFor > limits.keep) rooms.delete(r.code); } }, 250);

  return new Promise<{ port: number; rooms: Map<string, Room>; close: () => Promise<void> }>((ok, fail) => {
    http.once('error', fail); wss.on('error', () => { /* reported by http */ });
    http.listen(port, '0.0.0.0', () => ok({
      port: (http.address() as { port: number }).port, rooms,
      close: () => new Promise(done => { clearInterval(loop); clearInterval(tidy); for (const c of wss.clients) c.terminate(); wss.close(() => http.close(() => done())); }),
    }));
  });
}
