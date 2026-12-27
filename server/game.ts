// Runs the real match. Browsers only send which buttons are held.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { WebSocketServer, type WebSocket } from 'ws';
import { freshRoom } from '../shared/arms.ts';
import { CRANE_DECK, MAPS } from '../shared/map.ts';
import { DEFAULT_TUNING, leave, newFighter, step, type World } from '../shared/sim.ts';
import { CREWS, MAX_PLAYERS, SNAPSHOT_EVERY, VERSION, packWorld, type ToClient } from '../shared/protocol.ts';

interface Player { ws: WebSocket; slot: number; crew: number; queue: { s: number; b: number }[]; got: number; used: number; held: number; dry: number; ready: boolean; spare: number; seen: number }

const TICK_MS = 1000 / 60;
const WAIT_FOR = 2; // inputs kept in hand to hide small delivery gaps

export function startGame(port: number, page: string, map = CRANE_DECK) {
  let { starts } = MAPS[map], changed = 0;
  const players = new Map<number, Player>();
  const world: World = { tick: 0, ...freshRoom(map), fighters: starts.map(p => ({ ...newFighter(p.x, p.y), active: false })) };

  const http = createServer(async (req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/info') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ game: 'stormdock', version: VERSION, players: players.size })); return; }
    if (path !== '/' && path !== '/index.html') { res.writeHead(404).end('Not found'); return; }
    try { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }).end(await readFile(page)); }
    catch { res.writeHead(500).end('The game page is missing. Run: npm start'); }
  });
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096, perMessageDeflate: false,
    // Only pages from this same address may join
    verifyClient: ({ origin, req }: { origin?: string; req: { headers: { host?: string } } }) => { if (!origin) return true; try { return new URL(origin).host === req.headers.host; } catch { return false; } } });

  const send = (ws: WebSocket, m: ToClient) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); };
  const everyone = (m: ToClient) => { for (const p of players.values()) send(p.ws, m); };
  const who = () => everyone({ t: 'who', p: [...players.values()].map(p => [p.slot, p.crew]) });
  const crewId = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < CREWS ? n as number : 0;

  wss.on('connection', ws => {
    let me: Player | undefined, alive = true;
    ws.on('pong', () => { alive = true; });
    const beat = setInterval(() => { if (!alive) ws.terminate(); alive = false; ws.ping(); }, 5000);
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      clearInterval(beat);
      if (!me) return;
      players.delete(me.slot); leave(world, me.slot); who();
      if (!players.size) Object.assign(world, freshRoom(map)); // an empty room is a fresh room
    });
    ws.on('message', raw => {
      let m: any; try { m = JSON.parse(String(raw)); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'ping' && Number.isFinite(m.n)) send(ws, { t: 'pong', n: m.n });
      else if (m.t === 'join' && !me) {
        if (m.v !== VERSION) { send(ws, { t: 'no', why: 'version' }); ws.close(); return; }
        const slot = world.fighters.findIndex((_, i) => !players.has(i));
        if (slot < 0) { send(ws, { t: 'no', why: 'full' }); ws.close(); return; }
        me = { ws, slot, crew: crewId(m.crew), queue: [], got: 0, used: 0, held: 0, dry: 0, ready: false, spare: 99, seen: 0 };
        players.set(slot, me);
        world.fighters[slot] = { ...newFighter(starts[slot].x, starts[slot].y), face: starts[slot].face ?? 1 };
        send(ws, { t: 'hi', i: slot }); who();
      } else if (m.t === 'crew' && me) { me.crew = crewId(m.c); who(); }
      else if (m.t === 'map' && me && Number.isInteger(m.m) && MAPS[m.m] && m.m !== map && Date.now() - changed > 1000) {
        map = m.m; changed = Date.now(); ({ starts } = MAPS[map]); Object.assign(world, freshRoom(map));
        world.fighters = starts.map((p, i) => ({ ...newFighter(p.x, p.y), face: p.face ?? 1, active: players.has(i) }));
      }
      else if (m.t === 'in' && me && Number.isInteger(m.s) && Array.isArray(m.b) && m.b.length <= 30) {
        for (let i = 0; i < m.b.length; i++) {
          const s = m.s + i, b = m.b[i];
          if (s <= me.got || !Number.isInteger(b) || me.queue.length > 90) continue;
          me.got = s; me.queue.push({ s, b: b & 255 });
        }
      }
    });
  });

  /** One input per tick. Repeat the last one through a gap, and catch up gently after it. */
  function nextInput(p: Player) {
    if (!p.ready && p.queue.length >= WAIT_FOR) p.ready = true;
    const first = p.ready ? p.queue.shift() : undefined;
    if (!first) { p.ready = false; if (++p.dry > 20) p.held = 0; return p.held; }
    p.dry = 0; p.used = first.s; p.held = first.b;
    // Inputs that always sit waiting are pure delay, left over from an earlier hiccup: use one up
    p.spare = Math.min(p.spare, p.queue.length);
    const late = ++p.seen >= 45 && p.spare >= WAIT_FOR;
    if (p.seen >= 45) { p.seen = 0; p.spare = 99; }
    if (late || p.queue.length > 6) { const extra = p.queue.shift()!; p.used = extra.s; p.held = extra.b; return first.b | extra.b; }
    return p.held;
  }

  let last = performance.now(), owed = 0;
  const loop = setInterval(() => {
    const now = performance.now(); owed = Math.min(owed + now - last, 250); last = now;
    while (owed >= TICK_MS) {
      owed -= TICK_MS;
      if (!players.size) continue;
      const inputs = world.fighters.map(() => 0);
      for (const p of players.values()) inputs[p.slot] = nextInput(p);
      step(world, inputs, DEFAULT_TUNING);
      if (world.tick % SNAPSHOT_EVERY === 0) { const w = packWorld(world); for (const p of players.values()) send(p.ws, { t: 's', a: p.used, ...w }); }
    }
  }, 5);

  return new Promise<{ port: number; world: World; close: () => Promise<void> }>((ok, fail) => {
    http.once('error', fail); wss.on('error', () => { /* reported by http */ });
    http.listen(port, '0.0.0.0', () => ok({
      port: (http.address() as { port: number }).port, world,
      close: () => new Promise(done => { clearInterval(loop); for (const c of wss.clients) c.terminate(); wss.close(() => http.close(() => done())); }),
    }));
  });
}
