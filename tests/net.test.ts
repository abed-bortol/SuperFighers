import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { NetGame, SlowLine, wasHit } from '../client/src/net.ts';
import { startGame } from '../server/game.ts';
import { drumNumber } from '../shared/cheats.ts';
import { RPG } from '../shared/weapons.ts';
import { LOOK_BACK, newRoom } from '../server/room.ts';
import { CRANE_DECK, MAPS, PRACTICE, RANDOM_MAP } from '../shared/map.ts';
import { loadAt } from '../shared/arms.ts';
import { CREW } from '../client/src/fighters.ts';
import { BOT, CREWS, PERSON, VERSION, change, changes, packWorld, unpackWorld } from '../shared/protocol.ts';
import { FIGHT, MATCH_OVER, READY, ROUND_OVER } from '../shared/match.ts';
import { Btn, escapeKeys, hurt, newWorld, step } from '../shared/sim.ts';

let closers: (() => unknown)[] = [];
afterEach(async () => { for (const c of closers.reverse()) await c(); closers = []; opened.clear(); });
const people = (n: NetGame) => n.seats.filter(q => q.kind === PERSON).length;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
type Limits = Parameters<typeof startGame>[3];
async function serve(map = PRACTICE, limits: Limits = {}) { const g = await startGame(0, 'dist/index.html', map, limits); closers.push(g.close); return { ...g, get room() { return [...g.rooms.values()][0]; }, get world() { return [...g.rooms.values()][0].world; } }; }
const opened = new Map<number, string>(); // the room of each server: the first to join opens it
async function join(port: number, delay = 0, loss = 0, room = opened.get(port) ?? '', key = '') {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), line = new SlowLine(); line.delay = delay; line.loss = loss;
  const said: any[] = [], net = new NetGame(m => line.pass(0, () => ws.readyState === 1 && ws.send(JSON.stringify(m))));
  ws.on('message', d => { const s = String(d); line.pass(1, () => { const m = JSON.parse(s); said.push(m); net.receive(m, performance.now()); }); });
  await new Promise(r => ws.once('open', r)); ws.send(JSON.stringify({ t: 'join', v: VERSION, crew: 2, room, key }));
  if (!opened.has(port)) { while (!said.length) await wait(2); opened.set(port, said[0].room); }
  closers.push(() => ws.terminate()); return { ws, net, said, line };
}
/** Run the 60 per second game loop of several players, as their browsers would. */
async function play(ms: number, each: (tick: number, now: number, alpha: number) => void) {
  const start = performance.now(); let n = 0;
  while (performance.now() - start < ms) { const t = performance.now() - start; while (n * 1000 / 60 < t) each(n++, performance.now(), 1); await wait(4); }
}

describe('online', () => {
  it('a world survives being packed and unpacked', () => {
    const w = newWorld(); for (let i = 0; i < 90; i++) step(w, [Btn.right, Btn.up]); w.broken[1] = true;
    const back = unpackWorld(JSON.parse(JSON.stringify(packWorld(w))));
    expect(back.fighters.filter(f => f.active)).toHaveLength(2); expect(back.broken).toEqual(w.broken); expect(back.fighters[1].x).toBeCloseTo(w.fighters[1].x, 3); expect(back.fighters[0].mode).toBe(w.fighters[0].mode);
  });
  it('two players see each other move, and a place is freed when someone leaves', async () => {
    const g = await serve(), a = await join(g.port), b = await join(g.port); await wait(100);
    expect([a.net.me, b.net.me]).toEqual([0, 1]); expect(people(a.net)).toBe(2);
    await play(700, (n, now) => { a.net.tick(n < 20 ? Btn.right : 0); b.net.tick(0); a.net.frame(now, 1); b.net.frame(now, 1); });
    const seen = b.net.frame(performance.now(), 1).find(s => s.slot === 0)!;
    expect(seen.x).toBeGreaterThan(95); expect(Math.abs(seen.x - a.net.world!.fighters[0].x)).toBeLessThan(1);
    a.ws.close(); await wait(100); expect(g.world.fighters[0].active).toBe(false); expect(people(b.net)).toBe(1);
  });
  it('accepts 8 players and turns away the 9th', async () => {
    const g = await serve(); for (let i = 0; i < 8; i++) await join(g.port); await wait(60);
    const extra = await join(g.port); for (let i = 0; i < 100 && !extra.said.length; i++) await wait(20); expect(extra.said).toContainEqual({ t: 'no', why: 'full' });
  });
  it('ignores broken or cheating messages', async () => {
    const g = await serve(), a = await join(g.port); await wait(60); const x = g.world.fighters[0].x;
    for (const s of ['{', 'null', '[]', '7', '{"t":"in"}', '{"t":"in","s":1,"b":["x",null,1e9]}', '{"t":"in","s":-5,"b":[2,2]}', '{"t":"crew","c":99}', '{"t":"s","k":1}']) a.ws.send(s);
    await wait(200); expect(g.world.fighters[0].active).toBe(true); expect(Math.abs(g.world.fighters[0].x - x)).toBeLessThan(5); expect(a.ws.readyState).toBe(1);
  });
  it('every fighter can be picked and is seen by the others', async () => {
    expect(CREW).toHaveLength(CREWS); const g = await serve(), a = await join(g.port), b = await join(g.port); await wait(100);
    for (const c of [CREWS - 2, CREWS - 1]) { a.ws.send(JSON.stringify({ t: 'crew', c })); await wait(80); expect(b.net.seats[0].crew).toBe(c); }
  });
  it('riding an elevator online: the rider stands on it on both screens, with delay', async () => {
    const id = MAPS.findIndex(m => m.name === 'Crystal Deep'), g = await serve(id), a = await join(g.port, 80), b = await join(g.port, 80); await wait(300);
    const l = loadAt(g.world, 0)!; Object.assign(g.world.fighters[0], { x: l.x + 30, y: l.y, fallFrom: l.y, vy: 0, onCargo: 1, grounded: true }); await wait(300); let far = 0, seen = 0, low = 1e9, high = 0; const from = a.net.fixes;
    await play(3000, (n, now) => {
      a.net.tick(0); b.net.tick(0); for (const net of [a.net, b.net]) { const f = net.frame(now, 1).find(s => s.slot === 0)!; if (n < 20 || !f.f.onCargo) continue; seen++; far = Math.max(far, Math.abs(f.y - loadAt(net.world!, 0)!.y)); low = Math.min(low, f.y); high = Math.max(high, f.y); }
    });
    expect(seen).toBeGreaterThan(250); expect(far).toBeLessThan(3); expect(high - low).toBeGreaterThan(35); expect(a.net.fixes - from).toBeLessThan(3); expect(g.world.fighters[0].health).toBe(100);
  }, 9000);
  it('powers online: the room maker switches them on, and with delay both see the same dash, ice and hack', async () => {
    const g = await serve(MAPS.findIndex(m => m.name === 'Night Deploy')), a = await join(g.port, 60), b = await join(g.port, 60), say = (n: typeof a, m: unknown) => n.ws.send(JSON.stringify(m)); await wait(400);
    say(b, { t: 'powers', on: true }); await wait(150); expect(a.net.powers).toBe(false); say(a, { t: 'crew', c: 21 }); say(b, { t: 'crew', c: 16 }); say(a, { t: 'powers', on: true }); await wait(200); expect([a.net.powers, b.net.powers]).toEqual([true, true]);
    say(a, { t: 'start' }); await wait(300); const w = g.world, [f, o] = w.fighters; w.match!.phase = 1; w.match!.t = 0; w.items = []; expect([f.power, o.power]).toEqual([1, 3]);
    const fl = { x: 130, y: 480 }; w.props.forEach(p => { p.hp = 0; });
    Object.assign(f, { x: fl.x + 20, y: fl.y, face: 1, charge: 100, vx: 0, vy: 0, grounded: true }); Object.assign(o, { x: fl.x + 90, y: fl.y, face: -1, charge: 100, vx: 0, vy: 0, grounded: true }); await wait(350);
    const G = Btn.block, tap = (i: number) => i < 3 || (i > 5 && i < 9) ? G : 0, seen = { dash: 0, zap: 0, ice: 0, mine: 0 }; await play(500, (_, now) => { for (const n of [a, b]) { n.net.tick(0); n.net.frame(now, 1); } }); const before = a.net.fixes; Object.assign(f, { charge: 100 }); Object.assign(o, { charge: 100 });
    await play(1500, (i, now) => { a.net.tick(tap(i)); b.net.tick(0); const sa = a.net.frame(now, 1), sb = b.net.frame(now, 1); if (sa.find(q => q.slot === 0)?.f.mode === 'power') seen.mine++; const q = sb.find(q => q.slot === 0); if (q?.f.mode === 'power' && q.f.power === 1) seen.dash++; if (sb.find(q => q.slot === 1)?.f.zap) seen.zap++; });
    expect(f.x).toBeGreaterThan(fl.x + 150); expect(o.health).toBe(84); expect(Math.min(seen.mine, seen.dash, seen.zap)).toBeGreaterThan(8); expect(a.net.fixes - before).toBeLessThan(4);
    Object.assign(f, { x: fl.x + 90, vx: 0, vy: 0, mode: 'move' }); Object.assign(o, { x: fl.x + 20, face: 1, charge: 100, vx: 0, vy: 0, mode: 'move', stun: 0 }); await wait(300); b.net.tick(0);
    await play(1300, (i, now) => { b.net.tick(tap(i)); a.net.tick(Btn.left); const q = a.net.frame(now, 1).find(q => q.slot === 0); b.net.frame(now, 1); if (q?.f.mode === 'ice') seen.ice++; }); expect(seen.ice).toBeGreaterThan(25);
  }, 12000);
  it('the big shot, the twin, and swapped keys look the same on both screens, with delay', async () => {
    const g = await serve(MAPS.findIndex(m => m.name === 'Night Deploy')), a = await join(g.port, 60), b = await join(g.port, 60), say = (n: typeof a, m: unknown) => n.ws.send(JSON.stringify(m)); await wait(400);
    say(a, { t: 'crew', c: 17 }); say(b, { t: 'crew', c: 11 }); say(a, { t: 'powers', on: true }); await wait(200); say(a, { t: 'start' }); await wait(300); const w = g.world, [f, o] = w.fighters; w.match!.phase = 1; w.match!.t = 0; w.items = []; w.props.forEach(p => { p.hp = 0; });
    const G = Btn.block, tap = (i: number) => i < 3 || (i > 5 && i < 9) ? G : 0, put = (d: number) => { Object.assign(f, { x: 150, y: 480, face: 1, charge: 100, vx: 0, vy: 0, mode: 'move', stun: 0, health: 100 }); Object.assign(o, { x: 150 + d, y: 480, face: -1, charge: 100, vx: 0, vy: 0, mode: 'move', stun: 0, health: 100 }); }; put(150);
    const both = (ms: number, ka: (i: number) => number, kb: (i: number) => number, see: (sa: any, sb: any) => void) => play(ms, (i, now) => { a.net.tick(ka(i)); b.net.tick(kb(i)); see(a.net.frame(now, 1), b.net.frame(now, 1)); }); await both(500, () => 0, () => 0, () => {}); f.charge = o.charge = 100;
    let mine = 0, theirs = 0, back = 0, last = 0; await both(1600, tap, () => 0, (sa, sb) => { const p = sa.find((q: any) => q.slot === 0)?.f, q = sb.find((q: any) => q.slot === 0)?.f; if (p?.spell) { mine++; if (p.tx < last - 1) back++; last = p.tx; } if (q?.spell) theirs++; }); expect(Math.min(mine, theirs)).toBeGreaterThan(20); expect(back).toBe(0); expect(o.health).toBeLessThan(88);
    put(80); await both(500, () => 0, () => 0, () => {}); o.charge = 100; await both(650, () => 0, tap, () => {}); expect(f.dizzy).toBeGreaterThan(60); const before = a.net.fixes, x = f.x; await both(600, () => Btn.right, () => 0, () => {}); expect(f.x).toBeLessThan(x - 30); expect(a.net.fixes - before).toBeLessThan(4); expect(Math.abs(a.net.world!.fighters[0].x - f.x)).toBeLessThan(25);
  }, 12000);
  it('the minigun online: in his hands at once, and smooth for him, with delay', async () => {
    const g = await serve(MAPS.findIndex(m => m.name === 'Night Deploy')), a = await join(g.port, 60), b = await join(g.port, 60), say = (n: typeof a, m: unknown) => n.ws.send(JSON.stringify(m)); await wait(400);
    say(a, { t: 'crew', c: 19 }); say(b, { t: 'crew', c: 7 }); say(a, { t: 'powers', on: true }); await wait(200); say(a, { t: 'start' }); await wait(300); const w = g.world, [f, o] = w.fighters; w.match!.phase = 1; w.match!.t = 0; w.items = []; w.props.forEach(p => { p.hp = 0; }); expect(f.power).toBe(14);
    const both = (ms: number, ka: (i: number) => number, see: (sa: any, sb: any) => void = () => {}) => play(ms, (i, now) => { a.net.tick(ka(i)); b.net.tick(0); see(a.net.frame(now, 1), b.net.frame(now, 1)); }), none = () => 0, tap = (i: number) => i < 3 || (i > 5 && i < 9) ? Btn.block : 0;
    for (const [q, x, face] of [[f, 150, 1], [o, 250, -1]] as const) Object.assign(q, { x, y: 480, face, charge: 100, vx: 0, vy: 0, mode: 'move', health: 100 }); await both(500, none); f.charge = 100; await both(1500, tap); expect(f.gun).toBe(15);
    const before = a.net.fixes, n = f.shotN; let mine = 0, theirs = 0; await both(1000, () => Btn.shoot, (sa, sb) => { if (sa.find((q: any) => q.slot === 0)?.f.gun === 15) mine++; if (sb.find((q: any) => q.slot === 0)?.f.gun === 15) theirs++; }); expect(f.shotN - n).toBeGreaterThan(9); expect(o.health).toBeLessThan(85); expect(Math.min(mine, theirs)).toBeGreaterThan(40); expect(a.net.fixes - before).toBeLessThan(5);
    await both(5000, none); expect(f.gun).not.toBe(15); expect(a.net.frame(performance.now(), 1).find((q: any) => q.slot === 0)?.f.gun).toBe(f.gun);
  }, 15000);
  it('the bubble, the wave and the fist online: smooth for whoever is caught, with delay', async () => {
    const g = await serve(MAPS.findIndex(m => m.name === 'Night Deploy')), a = await join(g.port, 60), b = await join(g.port, 60), say = (n: typeof a, m: unknown) => n.ws.send(JSON.stringify(m)); await wait(400);
    say(a, { t: 'crew', c: 1 }); say(b, { t: 'crew', c: 7 }); say(a, { t: 'powers', on: true }); await wait(200); say(a, { t: 'start' }); await wait(300); const w = g.world, [f, o] = w.fighters; w.match!.phase = 1; w.match!.t = 0; w.items = []; w.props.forEach(p => { p.hp = 0; }); expect([f.power, o.power]).toEqual([16, 22]);
    const G = Btn.block, tap = (i: number) => i < 3 || (i > 5 && i < 9) ? G : 0, put = (q: typeof f, x: number, face: 1 | -1) => Object.assign(q, { x, y: 480, face, charge: 100, vx: 0, vy: 0, mode: 'move', stun: 0, health: 100 }), both = (ms: number, ka: (i: number) => number, kb: (i: number) => number, see: (sa: any, sb: any) => void = () => {}) => play(ms, (i, now) => { a.net.tick(ka(i)); b.net.tick(kb(i)); see(a.net.frame(now, 1), b.net.frame(now, 1)); }), none = () => 0;
    put(f, 150, 1); put(o, 220, -1); await both(500, none, none); f.charge = 100; await both(700, tap, none); expect(o.mode).toBe('bubble'); const before = b.net.fixes; let seen = 0, jump = 0, y = 0; await both(1300, none, () => Btn.left, (_, sb) => { const q = sb.find((q: any) => q.slot === 1); if (q?.f.mode === 'bubble') { seen++; if (y) jump = Math.max(jump, Math.abs(q.y - y)); y = q.y; } }); expect(seen).toBeGreaterThan(30); expect(jump).toBeLessThan(4); expect(b.net.fixes - before).toBeLessThan(4);
    put(f, 150, 1); put(o, 220, -1); await both(500, none, none); o.charge = 100; let fist = 0; await both(1100, none, tap, sa => { if (sa.find((q: any) => q.slot === 1)?.f.spell) fist++; }); expect(fist).toBeGreaterThan(10); expect(f.health).toBeLessThan(90); expect(f.x).toBeLessThan(140);
  }, 12000);
  it('coming back online: both see the old body with the same look and the new fighter, with delay', async () => {
    const g = await serve(1), a = await join(g.port, 60), b = await join(g.port, 60), c = await join(g.port, 60); await wait(400); b.ws.send(JSON.stringify({ t: 'crew', c: 4 })); await wait(150); a.ws.send(JSON.stringify({ t: 'start' })); await wait(300); g.world.match!.phase = 1; g.world.match!.t = 0;
    const o = g.world.fighters[1]; hurt(g.world, o, 999, 1); await wait(900); const x = o.x, before = b.net.fixes; b.ws.send(JSON.stringify({ t: 'cheat', c: 'revive' })); let n = 0, both = 0, off = 0;
    await play(2200, (_, now) => { for (const net of [a.net, b.net, c.net]) { net.tick(0); const s = net.frame(now, 1); n++; if (n < 180) continue; const old = s.find(q => q.f.of === 1), me = s.find(q => q.slot === 1)!; if (!old || me.f.mode === 'ko') continue; both++; off = Math.max(off, Math.abs(old.x - x)); expect([old.f.mode, old.crew, me.crew, old.me]).toEqual(['ko', 4, 4, false]); expect(Math.abs(me.x - o.x)).toBeLessThan(3); } });
    expect(both).toBeGreaterThan(150); expect(off).toBeLessThan(2); expect(b.net.fixes - before).toBeLessThan(4); expect([o.mode, o.health]).toEqual(['move', 100]); expect(b.said.some(m => m.t === 'said' && m.text.includes('back'))).toBe(true);
  }, 9000);
  it('carrying and throwing a body online looks the same on both screens, with delay', async () => {
    const g = await serve(), a = await join(g.port, 60), b = await join(g.port, 60); await wait(400); const [f, o] = g.world.fighters, x = f.x; Object.assign(o, { x: x + 14, y: f.y, fallFrom: f.y, health: 0, mode: 'ko', modeT: 0, vx: 0, vy: 0 }); await wait(250);
    let held = 0, off = 0, jump = 0, moved = 0; const last = [NaN, NaN];
    await play(3600, (n, now) => {
      a.net.tick(n < 20 ? 0 : n < 26 ? Btn.block : n < 32 ? Btn.block | Btn.attack : n < 70 ? 0 : n < 110 ? Btn.right : n < 130 ? 0 : n < 134 ? Btn.attack : 0); b.net.tick(0);
      [a.net, b.net].forEach((net, k) => { const s = net.frame(now, 1), h = s.find(q => q.slot === 0)!, q = s.find(q => q.slot === 1)!; if (n > 25 && Number.isFinite(last[k])) jump = Math.max(jump, Math.abs(q.x - last[k])); last[k] = q.x; if (n > 75 && n < 115 && h.f.holding === 1) { held++; off = Math.max(off, Math.abs(h.x - q.x)); } });
      if (n === 130) moved = o.x;
    });
    expect(held).toBeGreaterThan(50); expect(off).toBeLessThan(6); expect(jump).toBeLessThan(17); /* being lifted is one step of 14 */ expect([o.mode, f.holding]).toEqual(['ko', -1]); expect(o.x - moved).toBeGreaterThan(50); expect(Math.abs(a.net.frame(performance.now(), 1).find(q => q.slot === 1)!.x - o.x)).toBeLessThan(2);
  }, 9000);
  it('Crane Deck online: both see the same map, places and falling loads', async () => {
    const g = await serve(CRANE_DECK), a = await join(g.port), b = await join(g.port); await wait(120); const { starts, spots } = MAPS[CRANE_DECK];
    expect([a.net.world!.map, a.net.world!.loads.length]).toEqual([CRANE_DECK, 3]); expect(g.world.fighters.slice(0, 2).map(f => f.x)).toEqual(starts.slice(0, 2).map(p => p.x));
    await play(300, (_, now) => { a.net.tick(0); b.net.tick(0); a.net.frame(now, 1); b.net.frame(now, 1); });
    const l = loadAt(g.world, 0)!; g.world.loads[0] = { hp: 0, x: 200, y: l.y, was: l.y, vy: 0 }; let fell = false;
    await play(900, (_, now) => { a.net.tick(0); b.net.tick(0); a.net.frame(now, 1); fell ||= b.net.world!.loads[0].hp === 0 && b.net.world!.loads[0].y > l.y + 5; });
    expect(fell).toBe(true); expect(a.net.world!.loads[0].landed).toBe(true); expect(a.net.world!.loads[0]).toEqual(b.net.world!.loads[0]); expect(loadAt(b.net.world!, 0)!.y).toBe(g.world.loads[0].y); // it stays, at the same place for both expect(g.world.items.slice(spots.length).map(q => q.kind)).toContain(MAPS[CRANE_DECK].loads[0].loot); expect(a.net.fixes).toBe(0);
    a.ws.close(); b.ws.close(); await wait(150); expect(g.world.loads[0].hp).toBeGreaterThan(0);
  });
  it('pages from other sites cannot connect', async () => {
    const g = await serve(); const ws = new WebSocket(`ws://localhost:${g.port}/ws`, { origin: 'http://evil.example' });
    expect(await new Promise(r => { ws.on('open', () => r('open')); ws.on('error', () => r('refused')); })).toBe('refused');
  });
  it.each([[100, false], [160, true]])('stays smooth with %i ms delay and 2%% loss (hosted: %s)', async (delay, proxy) => {
    const g = await serve(PRACTICE, { proxy }), a = await join(g.port, delay, 0.02), b = await join(g.port, delay, 0.02); await wait(400);
    let selfMax = 0, otherMax = 0, instant = true, lastA = NaN, lastB = NaN, before = 0;
    // Jumps well before the ladder: grabbing it moves the fighter onto it at once
    const move = (n: number) => { const c = n % 150; return c > 5 && c < 20 ? Btn.right | Btn.up : c < 60 ? Btn.right : c < 75 ? 0 : c < 135 ? Btn.left : 0; };
    await play(6000, (n, now) => {
      a.net.tick(move(n)); b.net.tick(0);
      const me = a.net.frame(now, 1).find(s => s.me), him = b.net.frame(now, 1).find(s => s.slot === 0);
      if (n === 0) before = a.net.world!.fighters[0].x; if (n === 5) instant = a.net.world!.fighters[0].x > before + 1;
      if (n > 60 && me && him) { selfMax = Math.max(selfMax, Math.abs(me.x - lastA)); otherMax = Math.max(otherMax, Math.abs(him.x - lastB)); }
      lastA = me?.x ?? NaN; lastB = him?.x ?? NaN;
    });
    console.log(`own fighter: largest step ${selfMax.toFixed(1)}, corrections ${a.net.fixes}; other fighter: largest step ${otherMax.toFixed(1)} (normal running step 2.3)`);
    expect(instant).toBe(true); expect(selfMax).toBeLessThan(6); expect(otherMax).toBeLessThan(9);
  }, 12000);
  it('sends only what changed, and that adds up to the same game', async () => {
    const rnd = (n: number) => Math.floor(Math.random() * n), nest = (d: number): unknown => d && rnd(4) ? Array.from({ length: rnd(5) }, () => nest(d - 1)) : rnd(3);
    for (let i = 0; i < 3000; i++) { const x = [nest(3)], y = [nest(3)], c = changes(x, y); expect(change(x, JSON.parse(JSON.stringify(c ?? [0])))).toEqual(y); }
    const g = await serve(CRANE_DECK, { proxy: true }), a = await join(g.port), b = await join(g.port); await wait(100);
    let whole = 0, bits = 0; a.ws.on('message', d => { const m = String(d); if (m.startsWith('{"t":"s"')) whole++; if (m.startsWith('{"t":"d"')) bits++; });
    await play(1500, (n, now) => { a.net.tick(n < 40 ? Btn.right : 0); b.net.tick(n % 50 < 4 ? Btn.up : 0); a.net.frame(now, 1); b.net.frame(now, 1); }); await wait(150);
    expect(whole).toBeLessThan(3); expect(bits).toBeGreaterThan(38); expect(bits).toBeLessThan(56); // 30 a second
    for (const p of [a, b]) for (const i of [0, 1]) expect(Math.abs(p.net.world!.fighters[i].x - g.world.fighters[i].x)).toBeLessThan(.01);
    // Someone whose line hangs is not buried in old pictures, and is up to date again right after
    let sent = 0; const real = [...g.room.players.values()][1], old = real.ws.send.bind(real.ws); (real.ws as any).send = (m: any) => { sent++; (old as any)(m); };
    await play(2600, (_, now) => { a.net.tick(0); a.net.frame(now, 1); }); expect(sent).toBeLessThan(60);
    sent = 0; await play(1000, (_, now) => { a.net.tick(0); b.net.tick(0); a.net.frame(now, 1); b.net.frame(now, 1); }); expect(sent).toBeGreaterThan(20); expect(b.net.world!.tick).toBeGreaterThan(g.world.tick - 6);
  }, 15000);
  it('a dive carries the other player on both screens', async () => {
    const g = await serve(), a = await join(g.port, 100), b = await join(g.port, 100); await wait(300);
    let gap = 0, sawA = false, sawB = false;
    await play(2200, (n, now) => {
      a.net.tick(n < 3 ? Btn.right : n < 6 ? 0 : n < 9 ? Btn.right : n < 12 ? Btn.right | Btn.down : 0); b.net.tick(0);
      const s = a.net.frame(now, 1), me = s.find(q => q.me), him = s.find(q => !q.me);
      if (me && him?.f.mode === 'carried') { sawA = true; if (me.f.modeT > 0.35 && me.f.mode === 'dive') gap = Math.max(gap, Math.hypot(me.x - him.x, me.y - him.y)); }
      if (b.net.frame(now, 1).find(q => q.me)?.f.mode === 'carried') sawB = true;
    });
    expect([sawA, sawB]).toEqual([true, true]); expect(gap).toBeLessThan(20); expect(g.world.fighters[1].x).toBeGreaterThan(170);
    expect(Math.abs(a.net.world!.fighters[1].x - g.world.fighters[1].x)).toBeLessThan(2);
  }, 8000);
  it('punches, grabs and throws work online with delay', async () => {
    const g = await serve(), a = await join(g.port, 60), b = await join(g.port, 60); await wait(300); g.world.fighters[1].x = 87;
    const G = Btn.block, F = Btn.attack, seen = new Set<string>();
    await play(3200, (n, now) => {
      a.net.tick(n > 20 && n < 23 ? F : n > 90 && n < 95 ? G : n >= 95 && n < 98 ? G | F : n > 125 && n < 128 ? F : n > 60 && n < 66 ? Btn.right : 0); b.net.tick(0);
      a.net.frame(now, 1); const me = b.net.frame(now, 1).find(s => s.me); if (me) seen.add(me.f.mode);
    });
    expect([...seen]).toEqual(expect.arrayContaining(['hurt', 'held', 'down'])); expect(b.net.world!.fighters[1].health).toBe(87);
    expect(a.net.world!.fighters[1].health).toBe(87);
  }, 9000);
  it('someone carried sees the keys, and pressing them frees them online', async () => {
    const g = await serve(), a = await join(g.port, 80), b = await join(g.port, 80); await wait(300); g.world.fighters[1].x = 87;
    const G = Btn.block, F = Btn.attack; let keys: number[] = [], start = 0, gap = 0, held = false;
    await play(3000, (n, now) => {
      a.net.tick(n > 10 && n < 15 ? G : n >= 15 && n < 18 ? G | F : n > 40 && n < 80 ? Btn.right : 0);
      const s = b.net.frame(now, 1).find(q => q.me), v = a.net.frame(now, 1), me = v.find(q => q.me), him = v.find(q => !q.me);
      if (me && him && me.f.mode === 'hold' && me.f.modeT > .5) gap = Math.max(gap, Math.abs(me.x - him.x));
      if (s?.f.mode === 'held' && s.f.code && !start) { held = true; keys = escapeKeys(s.f.code); start = n + 50; }
      const k = start && n >= start ? n - start : -1; b.net.tick(k >= 0 && k % 6 < 3 ? keys[Math.floor(k / 6)] ?? 0 : 0);
    });
    expect(held).toBe(true); expect(gap).toBeLessThan(8); expect(g.world.fighters.slice(0, 2).map(f => f.health)).toEqual([92, 100]); expect(a.net.world!.fighters[0].health).toBe(92); expect(b.net.world!.fighters[1].mode).toBe('move');
  }, 9000);
  it('shooting, throwing and explosions work online with delay', async () => {
    const g = await serve(), a = await join(g.port, 80, 0.01), b = await join(g.port, 80, 0.01); await wait(300);
    Object.assign(g.world.fighters[1], { x: 150 }); Object.assign(g.world.fighters[0], { can: 1, cans: 3 });
    let instant = false, seenShot = false, boomA = 0, boomB = 0, doubled = 0;
    await play(4700, (n, now) => {
      a.net.tick(n > 40 && n < 44 ? Btn.shoot : n > 90 && n < 110 ? Btn.toss : 0); b.net.tick(0);
      a.net.frame(now, 1); b.net.frame(now, 1); if (n < 5) return;
      const A = a.net.things(1), B = b.net.things(1); if (n === 45) instant = A.shots.length === 1;
      if (B.shots.some(s => s.owner === 0)) seenShot = true; boomA ||= +A.booms.length; boomB ||= +B.booms.length; if (new Set(A.shots.map(s => s.id)).size !== A.shots.length) doubled++;
    });
    expect({ instant, seenShot, boomA, boomB, doubled }).toEqual({ instant: true, seenShot: true, boomA: 1, boomB: 1, doubled: 0 });
    expect(g.world.fighters[1].health).toBeLessThanOrEqual(93); expect(b.net.world!.fighters[1].health).toBe(g.world.fighters[1].health); expect(g.world.fighters[0].cans).toBe(2);
  }, 9000);
  it('a rocket ride is steered by the one on it, with delay', async () => {
    const g = await serve(), a = await join(g.port, 80), b = await join(g.port, 80); await wait(300);
    Object.assign(g.world.fighters[0], { gun: 6, ammo: 3, x: 200, y: 180, face: -1 }); Object.assign(g.world.fighters[1], { x: 150, y: 180 }); await wait(250);
    let jump = 0, last: { x: number; y: number } | undefined, rode = 0, up = 0, sawA = 0, doubled = 0;
    await play(2600, (n, now) => {
      a.net.tick(n > 5 && n < 9 ? Btn.shoot : 0); const riding = b.net.world!.fighters[1].mode === 'ride'; b.net.tick(riding ? Btn.right : 0);
      const A = a.net.frame(now, 1), me = b.net.frame(now, 1).find(s => s.me); if (A.find(s => s.slot === 1)?.f.mode === 'ride') sawA++;
      for (const q of [a.net.things(1), b.net.things(1)]) if (q.shots.length > 1) doubled++;
      if (me?.f.mode === 'ride') { rode++; up = Math.max(up, 180 - me.y); if (last) jump = Math.max(jump, Math.hypot(me.x - last.x, me.y - last.y)); last = { x: me.x, y: me.y }; } else last = undefined;
    });
    expect(rode).toBeGreaterThan(15); expect(sawA).toBeGreaterThan(10); expect(up).toBeGreaterThan(20); expect(jump).toBeLessThan(12); expect(doubled).toBe(0);
  }, 9000);
  it('a player can move everyone to another map, and passages work there with delay', async () => {
    const id = MAPS.findIndex(m => m.name === 'Wind Yard'), m = MAPS[id], g = await serve(), a = await join(g.port, 80), b = await join(g.port, 80); await wait(300);
    a.ws.send(JSON.stringify({ t: 'map', m: 99 })); a.ws.send(JSON.stringify({ t: 'map', m: id })); await wait(400);
    for (const p of [a, b]) { expect(p.net.world!.map).toBe(id); expect(p.net.world!.fighters.filter(f => f.active).map(f => f.x)).toEqual(m.starts.slice(0, 2).map(q => q.x)); }
    const h = m.hatches[0], o = m.hatches[h.to]; Object.assign(g.world.fighters[0], { x: h.x + 40, y: h.y }); await wait(300); let back = 0, was = false;
    await play(1200, (n, now) => { a.net.tick(n < 50 ? Btn.left : 0); b.net.tick(0); const s = a.net.frame(now, 1).find(q => q.me)!; b.net.frame(now, 1); const up = Math.abs(s.f.y - o.y) < 5; if (was && !up) back++; was ||= up; });
    expect(was).toBe(true); expect(back).toBe(0); for (const w of [g.world, a.net.world!, b.net.world!]) expect(Math.hypot(w.fighters[0].x - o.x, w.fighters[0].y - o.y)).toBeLessThan(10);
  }, 9000);
  it('slow healing never looks like damage, also while sprinting on a bad line, and a real hit shows once', async () => {
    const g = await serve(), a = await join(g.port, 120, .04), b = await join(g.port, 60); await wait(400); const [f, o] = g.world.fighters; f.health = o.health = 40; f.calm = o.calm = 0; await wait(500); f.calm = o.calm = 359; f.energy = 100;
    const last = new Map<string, number>(); let wrong = 0, most = 0, hits = 0, real = false;
    await play(6500, (n, now) => {
      const go = n % 80 < 40 ? Btn.right : Btn.left; a.net.tick(n % 40 < 4 || n % 40 > 7 ? go : 0); b.net.tick(0);
      if (n === 300) { real = true; f.health -= 1; f.calm = 0; }
      for (const [id, p] of [['a', a], ['b', b]] as const) for (const s of p.net.frame(now, 1)) {
        const key = id + s.slot, was = last.get(key) ?? s.f.health; last.set(key, s.f.health);
        if (wasHit(was, s.f.health)) { if (real && s.slot === 0) hits++; else wrong++; } else most = Math.max(most, was - s.f.health);
      }
    });
    expect(f.health).toBeGreaterThan(42); expect(wrong).toBe(0); expect(hits).toBe(2); expect(most).toBeLessThan(.45); // a flash would start at .5
  }, 12000);
  it('random from selected maps: the room maker selects, everyone sees it, and every round is on one of them', async () => {
    const g = await serve(1), a = await join(g.port), b = await join(g.port), say = (n: typeof a, m: unknown) => n.ws.send(JSON.stringify(m)), pool = [2, 14, 17]; await wait(60);
    say(b, { t: 'map', m: RANDOM_MAP, pool }); await wait(60); expect([a.net.random, a.net.pool]).toEqual([false, []]); say(a, { t: 'map', m: RANDOM_MAP, pool: [17, 2, 14, 0, 'x', 500] }); await wait(60); expect([a.net.pool, b.net.pool, b.net.random]).toEqual([pool, pool, true]);
    say(a, { t: 'start' }); await wait(80); const w = g.world, seen = new Set([w.map]); for (let i = 0; i < 6; i++) { const last = w.map; Object.assign(w.match!, { phase: ROUND_OVER, t: 9999, wins: w.match!.wins.map(() => 0) }); await wait(90); expect(pool).toContain(w.map); expect(w.map).not.toBe(last); expect(b.net.world!.map).toBe(w.map); seen.add(w.map); } expect(seen.size).toBeGreaterThan(1);
    say(a, { t: 'stop' }); await wait(60); say(a, { t: 'map', m: RANDOM_MAP }); await wait(60); expect([b.net.random, b.net.pool]).toEqual([true, []]); say(a, { t: 'map', m: RANDOM_MAP, pool }); say(a, { t: 'map', m: 5 }); await wait(60); expect([b.net.random, b.net.pool, g.world.map]).toEqual([false, [], 5]);
  });
  it('with a random map every match and round is on another map, until the room maker picks one', async () => {
    const g = await serve(), a = await join(g.port), b = await join(g.port), say = (p: typeof a, m: object) => p.ws.send(JSON.stringify(m)); await wait(80);
    say(b, { t: 'map', m: RANDOM_MAP }); await wait(60); expect(a.net.random).toBe(false); say(a, { t: 'map', m: RANDOM_MAP }); await wait(60); expect([a.net.random, b.net.random]).toEqual([true, true]);
    let last = -1; for (let i = 0; i < 6; i++) {
      say(a, { t: 'start' }); await wait(80); const { map } = g.world; expect(g.world.match).toBeTruthy(); expect(map).not.toBe(PRACTICE); expect(map).not.toBe(last); expect([a.net.world!.map, b.net.world!.map]).toEqual([map, map]);
      last = map; if (i % 2) { say(a, { t: 'stop' }); await wait(40); } else g.world.match!.phase = MATCH_OVER;
    }
    say(a, { t: 'start' }); await wait(80); const w = g.world; last = w.map; for (let i = 0; i < 3; i++) { Object.assign(w.match!, { phase: ROUND_OVER, t: 9999 }); await wait(120); expect(w.map).not.toBe(last); last = w.map; expect([a.net.world!.map, b.net.world!.map]).toEqual([last, last]); expect(b.net.world!.fighters[1].x).toBeCloseTo(w.fighters[1].x, 0); }
    say(a, { t: 'stop' }); await wait(60); expect(g.world.map).toBe(last);
    const c = await join(g.port); await wait(60); expect(c.net.random).toBe(true);
    say(a, { t: 'map', m: last }); await wait(60); expect(b.net.random).toBe(false); say(a, { t: 'start' }); await wait(80); expect(b.net.world!.map).toBe(last);
  }, 9000);
  it('a dive with someone goes through a passage online, with delay', async () => {
    const id = MAPS.findIndex(m => m.name === 'Wind Yard'), g = await serve(id), a = await join(g.port, 80), b = await join(g.port, 80); await wait(300);
    Object.assign(g.world.fighters[0], { x: 100, y: 560 }); Object.assign(g.world.fighters[1], { x: 44, y: 560 }); await wait(300); const apart: number[] = [], modes = new Set<string>();
    await play(2000, (n, now) => {
      const f = a.net.world!.fighters[0]; a.net.tick(n < 2 || (n > 4 && n < 60 && f.x > 55 && f.y > 500) ? Btn.left | (f.x < 78 ? Btn.down : 0) : 0); b.net.tick(0);
      const s = a.net.frame(now, 1), me = s.find(q => q.slot === 0)!, o = s.find(q => q.slot === 1)!; b.net.frame(now, 1); if (n > 60) modes.add(me.f.mode); if (me.f.carrying === 1 && me.f.mode === 'dive' && me.y < 450) apart.push(Math.hypot(me.x - o.x, me.y - o.y));
    });
    expect(apart.length).toBeGreaterThan(5); expect(Math.max(...apart)).toBeLessThan(25); expect([...modes].at(-1)).toBe('move');
    for (const w of [g.world, a.net.world!, b.net.world!]) expect(w.fighters.slice(0, 2).map(f => [f.y, f.health, f.mode])).toEqual([[350, 100, 'move'], [350, 100, 'move']]);
  }, 9000);
  it('lifting and throwing a drum works online with delay, and the box never blinks', async () => {
    const id = MAPS.findIndex(m => m.name === 'Wind Yard'), g = await serve(id), a = await join(g.port, 80), b = await join(g.port, 80); await wait(300);
    const k = MAPS[id].props.findIndex(p => p.drum); Object.assign(g.world.props[k], { x: 80, y: 536 }); g.world.props.forEach((p, i) => { if (i !== k) p.hp = 0; });
    Object.assign(g.world.fighters[0], { x: 70, y: 560, face: 1 }); Object.assign(g.world.fighters[1], { x: 235, y: 560 }); await wait(300);
    let jump = 0, last: { x: number; y: number } | undefined, held = 0, seenB = 0, boomA = 0, boomB = 0, ghost = 0;
    await play(2200, (n, now) => {
      a.net.tick(n > 5 && n < 9 ? Btn.block | Btn.attack : n > 60 && n < 64 ? Btn.attack : 0); b.net.tick(0); a.net.frame(now, 1); b.net.frame(now, 1);
      const A = a.net.things(1), B = b.net.things(1), p = A.props[k]; boomA ||= A.booms.length; boomB ||= B.booms.length; if (p.go === 3) held++; if (B.props[k].go === 3) seenB++;
      if (n > 40 && p.hp) { if (boomA) ghost++; if (last) jump = Math.max(jump, Math.hypot(p.x - last.x, p.y - last.y)); last = { x: p.x, y: p.y }; }
    });
    expect(held).toBeGreaterThan(30); expect(seenB).toBeGreaterThan(30); expect([boomA, boomB, ghost]).toEqual([1, 1, 0]); expect(jump).toBeLessThan(16);
    expect(g.world.fighters[1].health).toBeLessThan(80); expect(a.net.world!.props[k].hp).toBe(0);
  }, 9000);
  it('a match online: needs two people, fills up with computer fighters, and everyone sees the same result', async () => {
    const g = await serve(), a = await join(g.port, 60), say = (o: object) => a.ws.send(JSON.stringify(o)); await wait(200);
    say({ t: 'seat', i: 2, s: { kind: BOT + 1, crew: 4, team: 1 } }); say({ t: 'start' }); await wait(80); expect(g.world.match).toBeUndefined(); // alone with a computer is offline play
    const b = await join(g.port, 60); await wait(200); expect(b.net.seats[2]).toEqual({ kind: BOT + 1, crew: 4, team: 1 }); expect(b.net.me).toBe(1);
    say({ t: 'seat', i: 1, s: { kind: 0, crew: 7 } }); say({ t: 'goal', n: 1 }); say({ t: 'start' }); await wait(200); // nobody can put a person out or change their fighter
    expect(g.world.match!.phase).toBe(READY); expect(b.net.seats[1]).toMatchObject({ kind: PERSON, crew: 2 }); expect(g.world.match!.teams.filter(t => t >= 0)).toHaveLength(3);
    const x = b.net.world!.fighters[1].x; await play(300, () => { a.net.tick(0); b.net.tick(Btn.right); }); expect(b.net.world!.fighters[1].x).toBeCloseTo(x, 1); // no early start
    await wait(1700); expect(b.net.world!.match!.phase).toBe(FIGHT);
    for (const i of [0, 2]) g.world.fighters[i].health = 0; await wait(1000); expect(b.net.world!.match!.phase).toBe(ROUND_OVER); expect(b.net.world!.match!.wins[1]).toBe(1); expect(a.net.world!.match).toEqual(expect.objectContaining({ winner: 11 }));
    await wait(3500); expect(a.net.world!.match!.phase).toBe(MATCH_OVER); say({ t: 'stop' }); await wait(200); expect(b.net.world!.match).toBeUndefined(); expect(g.world.fighters.filter(f => f.active)).toHaveLength(2);
  });
  it('joining in the middle of a match waits for the next round, and leaving ends it for the one who leaves', async () => {
    const g = await serve(), a = await join(g.port), b = await join(g.port); await wait(80); a.ws.send(JSON.stringify({ t: 'start' })); await wait(80);
    const c = await join(g.port); await wait(80); expect(g.world.fighters[2].active).toBe(false); expect(g.world.match!.teams[2]).toBe(0); expect(c.net.me).toBe(2);
    g.world.match!.phase = ROUND_OVER; g.world.match!.t = 205; await wait(200); expect(g.world.match!.round).toBe(2); expect(g.world.fighters[2].active).toBe(true);
    b.ws.close(); await wait(100); expect(g.world.match!.teams[1]).toBe(-1); expect(g.world.fighters[1].active).toBe(false);
  });
  it('a person takes the place of a computer fighter when all are taken', async () => {
    const g = await serve(), a = await join(g.port); await wait(60); for (let i = 1; i < 8; i++) a.ws.send(JSON.stringify({ t: 'seat', i, s: { kind: BOT } })); await wait(80);
    const b = await join(g.port); await wait(80); expect(b.net.me).toBe(1); expect(people(a.net)).toBe(2);
  });
  it('endless rounds online: points start at zero for a new person, and it stops when one is left alone', async () => {
    const g = await serve(), a = await join(g.port), b = await join(g.port); await wait(80); a.ws.send(JSON.stringify({ t: 'goal', n: 0 })); a.ws.send(JSON.stringify({ t: 'goal', n: 7 })); a.ws.send(JSON.stringify({ t: 'rise', on: true })); a.ws.send(JSON.stringify({ t: 'rise', on: 'x' })); a.ws.send(JSON.stringify({ t: 'start' })); await wait(100);
    expect(b.net.world!.match).toMatchObject({ goal: 0, rise: true }); expect(b.net.rise).toBe(true); g.world.match!.wins = [9, 4, 0, 0, 0, 0, 0, 0]; const c = await join(g.port); await wait(80); expect(c.net.world!.match!.wins).toEqual([9, 4, 0, 0, 0, 0, 0, 0]);
    b.ws.close(); await wait(80); const d = await join(g.port); await wait(80); expect(d.net.me).toBe(1); expect(d.net.world!.match!.wins[1]).toBe(0);
    c.ws.close(); d.ws.close(); await wait(100); expect(g.world.match).toBeUndefined(); expect(a.net.world!.match).toBeUndefined();
  });
  it('after everyone has left, the places are fresh and separate again', async () => {
    const g = await serve(), a = await join(g.port); await wait(60); a.ws.send(JSON.stringify({ t: 'seat', i: 3, s: { kind: BOT, team: 2 } })); await wait(60); a.ws.close(); await wait(80);
    const b = await join(g.port); await wait(60); expect(b.net.seats[3]).toMatchObject({ kind: 0, team: 0 }); b.ws.send(JSON.stringify({ t: 'seat', i: 1, s: { kind: BOT, team: 1 } })); await wait(60);
    expect(b.net.seats.map(s => s.team)).toEqual([0, 1, 0, 0, 0, 0, 0, 0]);
  });
  it('rooms are separate, and a code or an invite link opens the right one', async () => {
    const g = await serve(), a = await join(g.port), first = a.said[0].room, b = await join(g.port, 0, 0, ''); await wait(80); const second = b.said[0].room;
    expect(first).toMatch(/^[B-Z]{4}$/); expect(second).not.toBe(first); expect([people(a.net), people(b.net)]).toEqual([1, 1]);
    const c = await join(g.port, 0, 0, `http://192.168.1.5:3000/?room=${second.toLowerCase()}`); await wait(80); expect(c.said[0]).toEqual({ t: 'hi', i: 1, room: second }); expect([people(a.net), people(b.net)]).toEqual([1, 2]);
    b.ws.send(JSON.stringify({ t: 'start' })); await wait(80); expect(g.rooms.get(second)!.world.match).toBeDefined(); expect(g.rooms.get(first)!.world.match).toBeUndefined();
    const lost = await join(g.port, 0, 0, 'AEIO'); await wait(60); expect(lost.said).toContainEqual({ t: 'no', why: 'room' });
  });
  it('a lost connection keeps your place, fighter and points; the same key brings you back', async () => {
    const g = await serve(PRACTICE, { hold: 700 }), a = await join(g.port), b = await join(g.port, 0, 0, undefined, 'my-own-secret'); await wait(80);
    a.ws.send(JSON.stringify({ t: 'start' })); await wait(80); g.world.match!.wins[1] = 1; g.world.fighters[1].health = 55; b.ws.terminate(); await wait(100);
    expect(a.net.seats[1]).toMatchObject({ kind: PERSON, away: true }); expect(g.world.fighters[1].active).toBe(true); expect(JSON.stringify(a.said.slice(-3))).not.toContain('my-own-secret');
    const other = await join(g.port); await wait(60); expect(other.net.me).toBe(2); // nobody else gets the place
    const back = await join(g.port, 0, 0, undefined, 'my-own-secret'); await wait(100); expect(back.net.me).toBe(1); expect(a.net.seats[1].away).toBeUndefined();
    expect(back.net.world!.match!.wins[1]).toBe(1); expect(back.net.world!.fighters[1].health).toBeCloseTo(55, 0);
    const x = g.world.fighters[1].x; g.world.match!.phase = FIGHT; await play(500, () => back.net.tick(Btn.left)); expect(Math.abs(g.world.fighters[1].x - x)).toBeGreaterThan(10);
    back.ws.terminate(); await wait(1200); expect(a.net.seats[1].kind).toBe(0); expect(g.world.fighters[1].active).toBe(false); // away for too long
  });
  it('opening the same place twice moves it to the newest page', async () => {
    const g = await serve(), a = await join(g.port, 0, 0, '', 'my-own-secret'); await wait(60); const b = await join(g.port, 0, 0, undefined, 'my-own-secret'); await wait(100);
    expect(a.said).toContainEqual({ t: 'no', why: 'moved' }); expect(b.net.me).toBe(0); expect(people(b.net)).toBe(1); expect(b.net.seats[0].away).toBeUndefined();
  });
  it('an empty room stays open for a while, and only empty rooms make space for new ones', async () => {
    const g = await serve(PRACTICE, { keep: 500, rooms: 2 }), a = await join(g.port), code = a.said[0].room; a.ws.close(); await wait(100);
    const again = await join(g.port); await wait(60); expect(again.net.me).toBe(0); const b = await join(g.port, 0, 0, ''), full = await join(g.port, 0, 0, ''); await wait(80); expect(full.said).toContainEqual({ t: 'no', why: 'busy' });
    b.ws.close(); await wait(80); const c = await join(g.port, 0, 0, ''); await wait(60); expect(c.said[0].t).toBe('hi'); again.ws.close(); await wait(1000); expect(g.rooms.has(code)).toBe(false);
  });
  it('only the person who made the room changes the settings; everyone has their own fighter and team', async () => {
    const g = await serve(), a = await join(g.port), b = await join(g.port), c = await join(g.port); await wait(80); const say = (p: typeof a, ...all: object[]) => all.forEach(o => p.ws.send(JSON.stringify(o)));
    say(b, { t: 'goal', n: 5 }, { t: 'rise', on: true }, { t: 'map', m: 3 }, { t: 'seat', i: 4, s: { kind: BOT } }, { t: 'seat', i: 0, s: { team: 2, crew: 5 } }, { t: 'start' }); await wait(100);
    expect([a.net.host, a.net.goal, a.net.rise, a.net.world!.map, a.net.seats[4].kind, a.net.seats[0]]).toEqual([0, 2, false, PRACTICE, 0, { kind: PERSON, crew: 2, team: 0 }]); expect(g.world.match).toBeUndefined();
    say(b, { t: 'seat', i: 1, s: { team: 3, crew: 9 } }); say(a, { t: 'seat', i: 1, s: { team: 1 } }, { t: 'seat', i: 4, s: { kind: BOT, team: 2 } }, { t: 'goal', n: 5 }, { t: 'map', m: 3 }); await wait(100);
    expect([a.net.seats[1], a.net.seats[4].team, b.net.goal, b.net.world!.map]).toEqual([{ kind: PERSON, crew: 9, team: 3 }, 2, 5, 3]);
    say(a, { t: 'start' }); await wait(80); say(b, { t: 'stop' }); await wait(80); expect(g.world.match).toBeDefined();
    a.ws.close(); await wait(100); expect(c.net.host).toBe(1); say(b, { t: 'stop' }); await wait(80); expect(g.world.match).toBeUndefined(); // the next one takes over
  });
});

it('commands online: from anyone in the room, and everyone sees the explosion', async () => {
  const g = await serve(CRANE_DECK), a = await join(g.port, 60), b = await join(g.port, 60); await wait(250); const say = (n: typeof a, c: unknown) => n.ws.send(JSON.stringify({ t: 'cheat', c })), told = (n: typeof a) => n.said.filter(m => m.t === 'said').map(m => m.text);
  const loop = play(900, (_, now) => { for (const n of [a, b]) { n.net.tick(0); n.net.frame(now, 1); if (n.net.things(1).booms.length) saw.add(n); } }), saw = new Set<unknown>();
  say(b, 7); say(b, 'boom1'); await wait(200); expect(g.world.props.filter((_, i) => drumNumber(CRANE_DECK, i) === 1)[0].hp).toBe(0); say(a, 'boom1'); await loop; expect([told(b), told(a)]).toEqual([['Boom! Fire barrel 1.'], ['Fire barrel 1 is already gone.']]); expect(saw.size).toBe(2);
  Object.assign(g.world.fighters[1], { health: 40 }); say(b, 'aspirine'); say(b, 'myrbg'); await wait(200); expect([g.world.fighters[1].health, g.world.fighters[1].gun, g.world.fighters[0].gun === g.world.fighters[1].gun]).toEqual([100, RPG, false]); // for the one who typed
});

describe('over the internet', () => {
  /** A room where player 1 runs past player 0, who punches at what was on the screen `back` ticks ago (undefined: as if without delay). */
  const punch = (back?: number, dodge = false) => {
    const ws = { readyState: 1, OPEN: 1, bufferedAmount: 0, send() {}, close() {} } as unknown as WebSocket, r = newRoom('TEST', PRACTICE), a = r.join(ws, '', 0)!; r.join(ws, '', 1); const [f, o] = r.world.fighters; let s = 0;
    const tick = (b: number, x: number) => { Object.assign(o, { x, y: f.y, vy: 0, calm: 0 }); if (dodge) o.mode = 'roll'; r.message(a, { t: 'in', s: ++s, b: [b], v: back === undefined ? undefined : r.world.tick + 3 - back }); r.tick(); };
    f.face = 1; for (let i = 0; i < 40; i++) tick(0, f.x + 14); for (let i = 0; i < 30; i++) tick(i < 3 ? Btn.attack : 0, f.x + 14 + (i > 2 ? 12 * (i - 2) : 0)); return o.health < 100;
  };
  it('a punch counts when it hit on the screen of the one who punched, up to a limit, and never someone rolling', () => {
    expect([punch(), punch(9), punch(9, true)]).toEqual([false, true, false]); expect(LOOK_BACK).toBeLessThanOrEqual(15);
    const far = punch(200); expect(far).toBe(punch(LOOK_BACK)); // asking for more than the limit gives the limit
  });
  it('shots use it too: the head is where it was seen', () => {
    const w = newWorld(PRACTICE); w.fighters[1].x = 300; w.fighters[1].y = w.fighters[0].y; const y = w.fighters[0].y;
    const go = (seen?: Parameters<typeof step>[4]) => { const v = structuredClone(w); v.shots.push({ id: 1, owner: 0, kind: 0, x: 180, y: y - 12, vx: 600, vy: 0, t: 10, stuck: -1, ox: 0, oy: 0 }); for (let i = 0; i < 9; i++) step(v, [0, 0], undefined, undefined, seen); return v.fighters[1].health; };
    expect(go()).toBe(100); expect(go((_, j) => j ? { x: 200, y, tall: 25 } : undefined)).toBeLessThan(100);
  });
  it('messages are small without squeezing them, which a small server cannot afford', async () => {
    const g = await serve(1, { proxy: true }), a = await join(g.port), b = await join(g.port); await wait(200); const line = () => (a.ws as any)._socket.bytesRead as number, from = line(); 
    await play(2000, n => { a.net.tick(n % 60 < 30 ? Btn.right : Btn.left); b.net.tick(n % 40 < 20 ? Btn.left | Btn.up : Btn.shoot); }); const sent = line() - from;
    expect(a.ws.extensions).toBe(''); expect(sent / 2).toBeLessThan(20_000);
  });
  it('nobody finds a room by trying codes, and one address cannot open endless rooms or lines', async () => {
    const g = await serve(PRACTICE, { wrong: 3, opened: 2, lines: 6 }); const a = await join(g.port), code = opened.get(g.port)!;
    const bad = code === 'BBBB' ? 'CCCC' : 'BBBB', last = async (room: string) => { const j = await join(g.port, 0, 0, room); await wait(40); return j.said[0].why ?? 'in'; };
    expect([await last(''), await last('')]).toEqual(['in', 'busy']); expect([await last(bad), await last(bad), await last(bad), await last(bad), await last(code)]).toEqual(['room', 'room', 'room', 'slow', 'slow']); expect(a.ws.readyState).toBe(1);
    const more = Array.from({ length: 8 }, () => new WebSocket(`ws://localhost:${g.port}/ws`)); more.forEach(m => { m.on('error', () => {}); closers.push(() => m.terminate()); }); await wait(200); expect(more.filter(m => m.readyState === 1)).toHaveLength(4);
  });
  it('behind a hosting service everyone has their own address; silent and shouting lines are closed', async () => {
    const g = await serve(PRACTICE, { proxy: true, wrong: 1, idle: 150, talk: 100 }); const tryAs = async (ip: string) => { const ws = new WebSocket(`ws://localhost:${g.port}/ws`, { headers: { 'x-forwarded-for': ip } }); closers.push(() => ws.terminate()); await new Promise(r => ws.once('open', r)); ws.send(JSON.stringify({ t: 'join', v: VERSION, crew: 0, room: 'BBBB', key: '' })); return JSON.parse(String(await new Promise(r => ws.once('message', r)))).why; };
    expect([await tryAs('1.1.1.1'), await tryAs('1.1.1.1'), await tryAs('2.2.2.2, 9.9.9.9')]).toEqual(['room', 'slow', 'room']);
    const quiet = new WebSocket(`ws://localhost:${g.port}/ws`); quiet.on('error', () => {}); const a = await join(g.port); await wait(300); expect([quiet.readyState, a.ws.readyState]).toEqual([3, 1]);
    for (let i = 0; i < 150; i++) a.ws.send('{"t":"ping","n":1}'); await wait(150); expect(a.ws.readyState).toBe(3);
  });
});
