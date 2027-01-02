import { describe, expect, it } from 'vitest';
import { CREW } from '../client/src/fighters.ts';
import { botInput, newBrain } from '../shared/bots.ts';
import { cheat } from '../shared/cheats.ts';
import { GUNS, MINIGUN, RIFLE, SHOTS } from '../shared/weapons.ts';
import { MAPS } from '../shared/map.ts';
import { FIGHT, MATCH_OVER, newMatch } from '../shared/match.ts';
import { BLAST, BUBBLE, CALL, CRANE, DASH, FIST, FREEZE, FULL, GULLS, HACK, HACKING, NET, PLANE, POWERS, RING, ROAR, SHIELD, SLAM, STEP, SUPPLY, THUNDER, TURRET, TWIN, WATER, WAVE, powerOf } from '../shared/powers.ts';
import { packWorld, unpackWorld } from '../shared/protocol.ts';
import { Btn, HALF, hurt, newFighter, newWorld, step, type World } from '../shared/sim.ts';

const { left: L, right: R, down: D, attack: F, block: G, shoot: H } = Btn, ALL = [DASH, HACK, FREEZE, WAVE, STEP, SLAM, ROAR, TWIN, THUNDER, BLAST, RING, SHIELD, CALL, SUPPLY, WATER, BUBBLE, TURRET, GULLS, NET, CRANE, PLANE, FIST];
const run = (w: World, n: number, ...k: number[]) => { for (let i = 0; i < n; i++) step(w, k); };
/** Block twice. */
const twice = (w: World, k = 0) => { run(w, 2, G); run(w, 3, 0); run(w, 1, G | k); };
const id = MAPS.findIndex(m => m.solids.some(b => b.w > 560)), floor = MAPS[id].solids.find(b => b.w > 560)!, X = floor.x + 120;
/** Player 0 with a full bar, the others at these distances, on an empty floor. */
function scene(power: number, at: number[], teams = at.map(() => 0)) {
  const w = newMatch(id, [teams.some(t => t) ? 1 : 0, ...teams], 2); w.match!.phase = FIGHT; w.items = []; w.props.forEach(p => { p.hp = 0; });
  [0, ...at].forEach((dx, i) => { w.fighters[i] = { ...newFighter(X + dx, floor.y), grounded: true, cans: 0, face: i && dx > 0 ? -1 : 1 }; }); Object.assign(w.fighters[0], { power, charge: FULL }); return w;
}

describe('the bar and the double block', () => {
  it('every fighter has one, and nobody shares', () => { expect(CREW.map((_, i) => powerOf(i)).sort((a, b) => a - b)).toEqual(ALL); const of = (name: string) => POWERS[powerOf(CREW.findIndex(c => c.name === name))].name; expect(['Abed', 'Billy', 'Marlow', 'Brine', 'Sparks', 'Old Gull', 'Kelp', 'Rivet', 'Aicha', 'Wissam', 'Boris', 'Thor Wissam', 'Scorpion', 'Tomy', 'Samar', 'Abed Hero', 'Abed Dark', 'Abed Fire', 'Abed Ice', 'Abed Ultra', 'Hadi', 'Ultimate Hadi'].map(of)).toEqual(["Captain's call", 'Supply drop', 'Big wave', 'Bubble', 'Turret', 'Gull attack', 'Net', 'Crane drop', 'Air strike', 'Robot punch', 'Ground slam', 'Thunder', 'Fire circle', 'Lion roar', 'Shadow twin', 'Hero shield', 'Shadow step', 'Fire wave', 'Freeze', 'Energy blast', 'Hack', 'Lightning dash']); });
  it('fills in 25 seconds, faster with hits given and taken, and only with a power', () => {
    const w = scene(DASH, [300]); w.fighters[0].charge = 0; run(w, 60 * 12); expect(w.fighters[0].charge).toBeGreaterThan(45); expect(w.fighters[0].charge).toBeLessThan(51); run(w, 60 * 14); expect(w.fighters[0].charge).toBe(FULL); expect(w.fighters[1].charge).toBe(0);
    const v = scene(DASH, [16]); v.fighters[0].charge = 0; v.fighters[1].power = SLAM; run(v, 1, F); run(v, 20); expect(v.fighters[0].charge).toBeGreaterThan(3); expect(v.fighters[1].charge).toBeGreaterThan(1); hurt(v, v.fighters[0], 20, 1); expect(v.fighters[0].charge).toBeGreaterThan(10);
  });
  it('needs block twice, quickly, and a full bar. Blocking and grabbing still work', () => {
    let w = scene(DASH, [300]); run(w, 20, G); expect(w.fighters[0].mode).toBe('block'); run(w, 20); run(w, 3, G); expect(w.fighters[0].mode).toBe('block'); expect(w.fighters[0].charge).toBe(FULL);
    w = scene(DASH, [300]); w.fighters[0].charge = FULL - 2; twice(w); expect(w.fighters[0].mode).toBe('block');
    w = scene(DASH, [300]); twice(w); expect([w.fighters[0].mode, w.fighters[0].charge]).toEqual(['power', 0]); run(w, 60); expect(w.fighters[0].mode).toBe('move'); twice(w); expect(w.fighters[0].mode).toBe('block');
    w = scene(DASH, [14]); run(w, 2, G); run(w, 1, G | F); run(w, 12, G); expect(w.fighters[0].mode).toBe('hold'); w = scene(0, [300]); w.fighters[0].charge = FULL; twice(w); expect(w.fighters[0].mode).toBe('block');
  });
  it('is kept when there is nothing to use it on', () => { for (const [p, at] of [[FREEZE, [-60]], [FREEZE, [260]], [STEP, [400]], [HACK, [500]]] as const) { const w = scene(p, [...at]); twice(w); expect([w.fighters[0].mode, w.fighters[0].charge], POWERS[p].name).toEqual(['block', FULL]); } });
  it('can be filled at once, only for who asks, and only while standing with powers on', () => {
    const w = scene(DASH, [200]), [f, o] = w.fighters; f.charge = 20; o.power = SLAM; expect(cheat(w, ' Power ', 0)).toBe('Lightning dash is ready. Press block twice.'); expect([f.charge, o.charge]).toEqual([FULL, 0]); expect(cheat(w, 'power', 0)).toContain('already full'); twice(w); expect(f.mode).toBe('power');
    f.power = 0; f.mode = 'move'; expect(cheat(w, 'power', 0)).toContain('off'); hurt(w, o, 999, 1); expect(cheat(w, 'power', 1)).toContain('You are out'); w.match!.phase = 0; f.power = DASH; expect(cheat(w, 'power', 0)).toContain('Wait');
  });
  it('a hit stops it before it works', () => { const w = scene(HACK, [100]); twice(w); run(w, 20); hurt(w, w.fighters[0], 5, 1, undefined, .3); run(w, 80); expect(w.fighters[1].jam).toBe(0); });
  it('stays off in a match unless it was switched on, and starts empty in every round', () => {
    expect(newMatch(1, [0, 0], 1).fighters.map(f => f.power)).toEqual([0, 0]); const w = newMatch(1, [0, 0], 2, false, 1, false, [], [DASH, SLAM]); expect(w.fighters.map(f => [f.power, f.charge])).toEqual([[DASH, 0], [SLAM, 0]]);
    w.match!.phase = FIGHT; w.fighters[0].charge = 80; hurt(w, w.fighters[1], 999, 1); for (let i = 0; i < 600 && w.match!.round < 2; i++) step(w, []); expect(w.fighters.map(f => [f.power, f.charge])).toEqual([[DASH, 0], [SLAM, 0]]);
  });
});

describe('each power', () => {
  it('lightning dash: through everyone once, safe meanwhile, but not through walls or rollers', () => {
    const w = scene(DASH, [50, 100, 140]); w.fighters[3].mode = 'down'; twice(w); run(w, 20); expect(w.fighters[0].safeT).toBeGreaterThan(0); expect([w.fighters[1].mode, w.fighters[1].zap > 0]).toEqual(["hurt", true]); run(w, 25); const [f, a, b, c] = w.fighters; expect(f.x - X).toBeGreaterThan(160); expect(f.x - X).toBeLessThan(215); expect([a.health, b.health, c.health]).toEqual([84, 84, 100]);
    const v = scene(DASH, [-80]); const wall = MAPS[id].solids.find(s => s.y < floor.y - 20 && s.y + s.h > floor.y - 12 && s.x > floor.x + 40 && s.w < 60); if (wall) { v.fighters[0].x = wall.x - 60; twice(v); run(v, 60); expect(v.fighters[0].x).toBeLessThanOrEqual(wall.x - HALF); }
    const u = scene(DASH, [60]); for (const o of u.fighters) o.x += 200; twice(u, L); run(u, 40); expect(u.fighters[0].x).toBeLessThan(X + 60); expect(u.fighters[1].health).toBe(100);
  });
  it('hack: the nearest gun stops for 3 seconds, hands still work', () => {
    const w = scene(HACK, [90, 200]); run(w, 30, 0, H); expect(w.fighters[1].mode).toBe('aim'); for (const k of [G, G, 0, 0, 0, G]) step(w, [k, H]); run(w, 62, 0, H); const [f, a, b] = w.fighters; expect([f.mode, a.mode, b.jam]).toEqual(['move', 'move', 0]); expect(a.jam).toBeGreaterThan(HACKING.jam - 5);
    const n = a.ammo; for (let i = 0; i < 5; i++) { run(w, 10, 0, H); run(w, 10); } expect(a.ammo).toBe(n); run(w, 1, 0, F); run(w, 3); expect(a.mode).toBe('attack'); run(w, 120); expect(a.jam).toBe(0); run(w, 20, 0, H); run(w, 10); expect(a.ammo).toBe(n - 1);
  });
  it('freeze: ice for a second and a half, a hit breaks it, a raised guard stops it', () => {
    const w = scene(FREEZE, [90]), o = w.fighters[1]; twice(w); run(w, 20, 0, L); expect(o.mode).toBe('ice'); const x = o.x; run(w, 80, 0, L | F); expect(o.mode).toBe('ice'); expect(Math.abs(o.x - x)).toBeLessThan(12); run(w, 30, 0, L); expect(o.mode).toBe('move'); expect(o.health).toBe(100);
    const v = scene(FREEZE, [40]); twice(v); run(v, 30); v.fighters[0].x = v.fighters[1].x - 15; run(v, 1, F); run(v, 12); expect(v.fighters[1].mode).toBe('hurt');
    const u = scene(FREEZE, [90]); run(u, 5, 0, G); for (const k of [G, G, 0, 0, 0, G]) step(u, [k, G]); run(u, 25, 0, G); expect(u.fighters[1].mode).toBe('block'); expect(u.fighters[1].energy).toBeLessThan(60);
  });
  it('fire wave: along this floor, lights and knocks down, and not over an edge', () => {
    const w = scene(WAVE, [70, 130]); twice(w); run(w, 60); expect(w.fires.length).toBeGreaterThan(10); expect(w.fires.every(q => Math.abs(q.y - floor.y) < 1 && q.x > X + 10)).toBe(true); for (const o of w.fighters.slice(1)) { expect(o.health).toBeLessThan(95); expect(o.burn).toBeGreaterThan(0); } expect(w.fighters[0].burn).toBe(0);
    const v = scene(WAVE, [300]); v.fighters[0].x = floor.x + floor.w - 40; twice(v); run(v, 60); expect(v.fires.length).toBeLessThan(6);
  });
  it('shadow step: out behind the enemy, and hits from there', () => {
    const w = scene(STEP, [120]), [f, o] = w.fighters; twice(w); run(w, 16); expect(f.x).toBeGreaterThan(o.x + 10); expect(f.face).toBe(-1); run(w, 12); expect([o.health, o.mode]).toEqual([82, 'down']); run(w, 30); expect(f.mode).toBe('move');
  });
  it('ground slam: everyone near on the floor falls, whoever jumps or blocks does not', () => {
    const w = scene(SLAM, [-50, 50, 60, 70, 120]), v = (i: number) => w.fighters[i]; for (const k of [G, G, 0, 0, 0, G]) step(w, [k, 0, 0, 0, 0, 0]); let air = 0; for (let i = 0; i < 60; i++) { step(w, [0, 0, 0, i === 14 ? Btn.up : i < 30 && i > 14 ? Btn.up : 0, G, 0]); air = Math.max(air, floor.y - v(0).y); }
    expect(air).toBeGreaterThan(25); expect(v(1).health).toBe(86); expect(v(2).health).toBe(86); expect(v(3).health).toBe(100); expect(v(4).health).toBe(100); expect(v(5).health).toBe(100); expect(v(1).x).toBeLessThan(X - 55); expect(v(0).mode).toBe('move'); expect(v(0).grounded).toBe(true);
  });
  it('ground slam comes back down through a thin floor above, but not through the one it began on', () => {
    for (const [m, map] of MAPS.entries()) { if (!m) continue; for (const low of map.platforms) { const under = [...map.solids, ...map.platforms].find(b => b !== low && b.y - low.y > 15 && b.y - low.y < 42 && low.x + 12 > b.x && low.x + 30 < b.x + b.w);
      for (const y of under ? [low.y, under.y] : [low.y]) { const w = newMatch(m, [0, 0], 2); w.match!.phase = FIGHT; w.items = []; w.props.forEach(p => { p.hp = 0; }); const f = w.fighters[0] = { ...newFighter(low.x + 20, y), grounded: true, power: SLAM, charge: FULL }; w.fighters[1].y = -999; w.fighters[1].active = false; w.match!.teams[1] = -1;
        if (map.solids.some(b => f.x + 5 > b.x && f.x - 5 < b.x + b.w && y > b.y && y - 90 < b.y + b.h) || map.loads.some(l => Math.abs(l.x + l.w / 2 - f.x) < l.w)) continue; twice(w); if (f.mode !== 'power') continue; run(w, 70); expect([Math.round(f.y), f.mode], `${map.name} ${low.x} ${y}`).toEqual([y, 'move']); } } }
  });
  it('lion roar: left and right change places for 2 seconds, everything else stays', () => {
    const w = scene(ROAR, [90, 250]), [, a, b] = w.fighters; twice(w); run(w, 16); expect([a.dizzy > 100, b.dizzy]).toEqual([true, 0]); let x = a.x; run(w, 30, 0, L, L); expect(a.x).toBeGreaterThan(x + 30); expect(a.face).toBe(1); expect(b.x).toBeLessThan(X + 230); x = a.x; run(w, 30, 0, R); expect(a.x).toBeLessThan(x - 30);
    run(w, 12); run(w, 6, 0, Btn.up); expect(a.y).toBeLessThan(floor.y - 10); run(w, 40); x = a.x; expect(a.dizzy).toBe(0); run(w, 30, 0, L); expect(a.x).toBeLessThan(x - 30);
    const v = scene(ROAR, [60]); twice(v); run(v, 20); run(v, 1, 0, F); run(v, 3); expect(v.fighters[1].mode).toBe('attack'); run(v, 20); run(v, 10, 0, D); expect(v.fighters[1].crouch).toBe(true);
  });
  it('shadow twin: goes to the other side, hits a few times, and is gone after 3 seconds', () => {
    const w = scene(TWIN, [100]), [f, o] = w.fighters; twice(w); let hits = 0, hp = 100; run(w, 60); expect(f.tx).toBeGreaterThan(o.x + 8); for (let i = 0; i < 160; i++) { step(w, []); if (o.health < hp - .5) { hits++; hp = o.health; } } expect(hits).toBeGreaterThanOrEqual(2); expect(o.health).toBeGreaterThanOrEqual(78); expect(o.health).toBeLessThan(92); expect(f.spell).toBe(0); expect(f.mode).toBe('move');
    const v = scene(TWIN, [100]); twice(v); run(v, 60); hurt(v, v.fighters[0], 999, 1); run(v, 5); expect(v.fighters[0].spell).toBe(0);
  });
  it('thunder: strikes where they stood, so whoever walks on is safe', () => {
    const w = scene(THUNDER, [150, 290]), [, a, b] = w.fighters; twice(w); run(w, 50); expect([a.health, b.health]).toEqual([80, 100]); expect(a.zap).toBeGreaterThan(0); const v = scene(THUNDER, [150]); twice(v); run(v, 50, 0, R); expect(v.fighters[1].health).toBe(100);
  });
  it('energy blast: pushes far, goes through several, stops at a wall, and keeps flying when its owner is hit', () => {
    const w = scene(BLAST, [60, 110]), [f, a, b] = w.fighters; twice(w); run(w, 24); hurt(w, f, 3, -1, undefined, .3); run(w, 70); expect([a.health, b.health]).toEqual([86, 86]); expect(a.x).toBeGreaterThan(X + 110); const v = scene(BLAST, [-60]); twice(v); expect(v.fighters[0].mode).toBe('block');
    const u = scene(BLAST, [90]); run(u, 4, 0, G); for (const k of [G, G, 0, 0, 0, G]) step(u, [k, G]); run(u, 50, 0, G); expect(u.fighters[1].health).toBe(100); expect(u.fighters[1].energy).toBeLessThan(60);
  });
  it('fire circle: lights and throws back whoever comes close, and moves along', () => {
    const w = scene(RING, [80, 150]), [f, a, b] = w.fighters; twice(w); run(w, 30); expect(a.health).toBe(100); run(w, 34, R); expect(a.health).toBeLessThan(95); expect(a.burn).toBeGreaterThan(0); expect(a.x).toBeGreaterThan(f.x + 25); expect(f.burn).toBe(0); expect(b.health).toBe(100); run(w, 150); expect(f.spell).toBe(0);
  });
  it('hero shield: nothing hurts for 2 seconds, and its owner can fight', () => {
    const w = scene(SHIELD, [15]), [f, o] = w.fighters; f.burn = 2; twice(w); run(w, 14); expect(f.burn).toBe(0); for (let i = 0; i < 6; i++) { run(w, 1, 0, F); run(w, 14); } expect(f.health).toBeGreaterThan(99); run(w, 1, F); run(w, 12); expect(o.health).toBeLessThan(100); run(w, 60); expect([f.spell, f.safeT]).toEqual([0, 0]);
  });
  it("captain's call: he and his team run and hit faster for 5 seconds, enemies do not", () => {
    const w = scene(CALL, [20, 300], [1, 2]), [f, a, b] = w.fighters; twice(w); run(w, 30); expect([f.haste > 200, a.haste > 200, b.haste]).toEqual([true, true, 0]); const x = f.x, y = b.x; run(w, 60, R, 0, L); expect(f.x - x).toBeGreaterThan((y - b.x) * 1.2); run(w, 300); expect(f.haste).toBe(0);
    const time = (h: number) => { const v = scene(0, [200]); v.fighters[0].haste = h; run(v, 1, F); let n = 0; while (v.fighters[0].mode === 'attack') { run(v, 1); n++; } return n; }; expect(time(99)).toBeLessThan(time(0) - 2);
  });
  it('supply drop: the minigun comes straight into his hands for 6 seconds, then his own gun is back', () => {
    const w = scene(SUPPLY, [150]), [f, o] = w.fighters; f.gun = 3; f.ammo = 5; twice(w); run(w, 50); expect(f.gun).toBe(3); run(w, 20); expect([f.gun, w.items.length]).toEqual([MINIGUN, 0]); const n = f.shotN; run(w, 60, H); expect(f.shotN - n).toBeGreaterThan(13); expect([f.gun, f.ammo, f.mode]).toEqual([MINIGUN, 1, 'aim']); expect(o.health).toBeLessThan(80);
    run(w, 3); expect(f.mode).toBe('move'); const m = f.shotN; run(w, 20); expect(f.shotN).toBe(m); let held = 88; while (f.gun === MINIGUN && held < 999) { run(w, 1, H); held++; } expect(Math.abs(held - 360)).toBeLessThan(8); expect([f.gun, f.ammo, f.mode]).toEqual([3, 5, 'move']); const k = f.shotN; run(w, 40, H); run(w, 20); expect(f.shotN).toBe(k); run(w, 20, H); run(w, 10); expect(f.ammo).toBe(4);
  });
  it('the minigun: two thirds of a normal bullet, cannot be knocked away, swapped or left behind', () => {
    expect(SHOTS[GUNS[MINIGUN]!.shot!].damage / SHOTS[GUNS[RIFLE]!.shot!].damage).toBeCloseTo(2 / 3); expect(GUNS[MINIGUN]!.cool).toBeLessThanOrEqual(GUNS[RIFLE]!.cool);
    const get = (gun = 0, ammo = 0) => { const w = scene(SUPPLY, [14]); w.fighters[0].gun = gun; w.fighters[0].ammo = ammo; twice(w); run(w, 72); return w; };
    let w = get(); w.fighters[1].x = w.fighters[0].x + 14; run(w, 1, H); w.fighters[1].face = -1; run(w, 1, H, F); run(w, 12, H); expect(w.fighters[0].gun).toBe(MINIGUN); run(w, 360); expect(w.fighters[0].gun).toBe(0);
    w = get(3, 5); hurt(w, w.fighters[0], 999, 1); run(w, 3); expect(w.items.map(q => [q.kind, q.n])).toEqual([[3, 5]]); expect(w.fighters[0].gun).toBe(0);
    w = get(); w.items.push({ kind: 8, x: w.fighters[0].x, y: floor.y, n: 20, t: 0, left: 300 }); run(w, 30); expect([w.fighters[0].gun, w.items.length]).toEqual([MINIGUN, 1]);
    w = get(3, 5); w.fighters[0].power = DASH; run(w, 1); expect([w.fighters[0].gun, w.fighters[0].ammo]).toEqual([3, 5]);
  });
  it('big wave: washes everyone on this floor away and puts out fires', () => {
    const w = scene(WATER, [60, 120]), [, a, b] = w.fighters; w.fires.push({ x: X + 90, y: floor.y, t: 200 }); b.burn = 2; twice(w); run(w, 60); expect([a.health, b.health > 85, b.burn]).toEqual([92, true, 0]); expect(a.x).toBeGreaterThan(X + 110); expect(w.fires.length).toBe(0);
    const v = scene(WATER, [60]); v.fighters[1].y -= 120; v.fighters[1].fallFrom = v.fighters[1].y; v.fighters[1].vy = -119; v.fighters[1].grounded = false; twice(v); run(v, 30); expect(v.fighters[1].health).toBe(100);
  });
  it('bubble: floats up, then falls, and a hit bursts it', () => { const w = scene(BUBBLE, [90]), o = w.fighters[1]; twice(w); run(w, 22); expect(o.mode).toBe('bubble'); run(w, 80, 0, R); expect(o.y).toBeLessThan(floor.y - 35); expect(o.mode).toBe('bubble'); run(w, 60); expect([o.mode, Math.round(o.y)]).toEqual(['move', floor.y]); expect(o.health).toBeGreaterThan(90); const v = scene(BUBBLE, [90]); twice(v); run(v, 40); hurt(v, v.fighters[1], 5, 1, undefined, .2); expect(v.fighters[1].mode).toBe('hurt'); });
  it('turret: shoots by itself for 5 seconds, in both directions, and not through walls', () => { const w = scene(TURRET, [120]), [f, o] = w.fighters; twice(w); run(w, 200); expect(o.health).toBeLessThan(90); const h = o.health; f.x += 200; o.x = X - 60; run(w, 60); expect(o.health).toBeLessThan(h); run(w, 60); const e = o.health; run(w, 120); expect(o.health).toBeGreaterThanOrEqual(e); });
  it('gull attack: finds the enemy, pecks a few times and flies off', () => { const w = scene(GULLS, [150]), [f, o] = w.fighters; twice(w); run(w, 40); expect(o.health).toBe(100); run(w, 150); expect(o.health).toBeLessThan(94); expect(o.health).toBeGreaterThan(75); run(w, 20); expect(f.spell).toBe(0); });
  it('net: holds for 2 seconds, and a hit frees', () => { const w = scene(NET, [80]), o = w.fighters[1]; twice(w); run(w, 22); const x = o.x; run(w, 110, 0, R | F); expect([o.mode, o.health]).toEqual(['net', 100]); expect(Math.abs(o.x - x)).toBeLessThan(5); run(w, 20); expect(o.mode).toBe('move'); });
  it('crane drop: falls where they stood, with time to step aside', () => { const w = scene(CRANE, [120]), o = w.fighters[1]; twice(w); run(w, 50); expect(o.health).toBe(100); run(w, 12); expect(o.health).toBe(80); const v = scene(CRANE, [120]); twice(v); run(v, 70, 0, R); expect(v.fighters[1].health).toBe(100); });
  it('air strike: three small bombs around the enemy', () => { for (const d of [150, 40]) { const w = scene(PLANE, [d]), o = w.fighters[1]; twice(w); let booms = 0; for (let i = 0; i < 90; i++) { const n = w.booms.length; step(w, []); if (w.booms.length > n) booms++; } expect(booms).toBe(3); expect(o.health).toBeLessThan(95); expect(w.fighters[0].health).toBe(100); } });
  it('robot punch: the fist hits one, comes back, and frees its owner', () => { const w = scene(FIST, [80, 110]), [f, a, b] = w.fighters; twice(w); let far = 0; for (let i = 0; i < 60; i++) { step(w, []); far = Math.max(far, f.spell ? f.tx - f.x : 0); } expect(far).toBeGreaterThan(55); expect([a.health, b.health, f.mode]).toEqual([86, 100, 'move']); });
  it('never kills from full health, and leaves team mates alone', () => {
    for (const p of ALL) for (const teams of [[0, 0], [1, 2]]) { const w = scene(p, [60, 75], teams); twice(w); run(w, 110); const [, a, b] = w.fighters, hit = (o: typeof a) => o.health < (p === WAVE ? 90 : p === GULLS ? 98 : 95) || o.jam > 0 || ['ice', 'bubble', 'net'].includes(o.mode) || o.dizzy > 0; expect(a.health > 50 && b.health > 50, POWERS[p].name).toBe(true); if (teams[0]) { if (p !== PLANE) expect(hit(a), POWERS[p].name + ' on a mate').toBe(false); expect(hit(b) || [FREEZE, RING, SHIELD, CALL, SUPPLY, NET, BUBBLE].includes(p), POWERS[p].name).toBe(true); } }
  });
});

it('everyone pressing anything with powers always full: nobody ends up in a wall, on any map', () => {
  for (const [m, map] of MAPS.entries()) { if (!m) continue;
    const w = newMatch(m, Array(8).fill(0), 0, false, 1, false, [], Array.from({ length: 8 }, (_, i) => ALL[(m * 5 + i * 3) % ALL.length])); w.match!.phase = FIGHT; let s = 11 + m; const rnd = () => (s = (s * 16807) % 2147483647); let k: number[] = Array(8).fill(0), used = 0;
    for (let i = 0; i < 1800; i++) { if (i % 5 === 0) k = k.map(() => (rnd() % 3 ? G * (rnd() % 2) : 0) | rnd() & rnd() & 15); for (const f of w.fighters) { f.charge = FULL; f.health = Math.max(f.health, 60); } step(w, k);
      for (const f of w.fighters) { if (f.mode === 'power') used++; if (!Number.isFinite(f.x + f.y + f.vx + f.vy)) throw new Error('not a number'); if (['move', 'power', 'ice'].includes(f.mode) && map.solids.some(b => f.x > b.x + 1 && f.x < b.x + b.w - 1 && f.y - 6 > b.y + 1 && f.y - 6 < b.y + b.h - 1)) throw new Error(`${map.name}: in a wall at ${f.x} ${f.y} ${f.mode} ${f.power}`); } }
    expect(used, map.name).toBeGreaterThan(100);
  }
});
it('arrives the same over the network', () => { const w = scene(FREEZE, [90]); twice(w); run(w, 20); w.fighters[1].zap = 7; const v = unpackWorld(JSON.parse(JSON.stringify(packWorld(w)))); expect(v.fighters[0]).toMatchObject({ mode: 'power', power: FREEZE, charge: w.fighters[0].charge }); expect(v.fighters[1]).toMatchObject({ mode: 'ice', zap: 7 }); });
it('the practice room gives a full bar in 5 seconds and keeps the power after coming back', () => { const w = newWorld(); w.fighters[0].power = SLAM; run(w, 310); expect(w.fighters[0].charge).toBe(FULL); hurt(w, w.fighters[0], 999, 1); run(w, 600); expect([w.fighters[0].mode, w.fighters[0].power]).toEqual(['move', SLAM]); });
it('computer fighters use all powers and finish their matches', () => {
  const used = new Set<number>(), hit = new Set<number>(); for (const [k, map] of [3, 4, 9, 14, 18, 13, 17, 12, 10, 1, 8, 16].entries()) { const n = k % 9; const w = newMatch(map, [0, 0, 0, 0], 2, false, k + 3, false, [], [[DASH, HACK, FREEZE, FREEZE], [WAVE, STEP, SLAM, FREEZE], [ROAR, TWIN, THUNDER, SHIELD], [BLAST, RING, SHIELD, ROAR], [TWIN, BLAST, RING, THUNDER], [CALL, SUPPLY, WATER, BUBBLE], [TURRET, GULLS, NET, CRANE], [PLANE, FIST, SUPPLY, NET], [WAVE, RING, CALL, FIST]][n]), b = [2, 2, 1, 2].map(newBrain); let t = 0;
    while (w.match!.phase !== MATCH_OVER && t++ < 60 * 240) { step(w, w.fighters.map((_, i) => botInput(w, i, b[i]))); for (const f of w.fighters) { if (f.mode === 'power') used.add(f.power); if (f.mode === 'ice') hit.add(FREEZE); if (f.jam) hit.add(HACK); if (f.zap) hit.add(DASH); } } expect(w.match!.phase, MAPS[map].name).toBe(MATCH_OVER); }
  expect([...used].sort((a, b) => a - b)).toEqual(ALL); expect(hit.size).toBe(3);
}, 60000);
