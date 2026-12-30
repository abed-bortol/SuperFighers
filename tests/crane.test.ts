import { describe, expect, it } from 'vitest';
import { crushed, loadAt, walls } from '../shared/arms.ts';
import { packWorld, unpackWorld } from '../shared/protocol.ts';
import { CRANE_DECK, MAPS } from '../shared/map.ts';
import { Btn, hurt, newFighter, newWorld, step, type World } from '../shared/sim.ts';
import { MAGNUM, PISTOL, RPG } from '../shared/weapons.ts';

const { left: L, right: R, up: U, down: D, shoot: H } = Btn, map = MAPS[CRANE_DECK];
const run = (w: World, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) step(w, [a, b]); };
/** Fighters at these places, with nothing to pick up. */
const at = (...places: [number, number][]) => { const w = newWorld(CRANE_DECK); w.fighters = places.map(([x, y]) => newFighter(x, y)); w.items.forEach(q => { q.t = 1e9; }); run(w, 2); return w; };
const cut = (w: World, i: number) => { const b = loadAt(w, i)!; w.loads[i] = { hp: 0, x: b.x, y: b.y, was: b.y, vy: 0 }; };

describe('the Crane Deck map', () => {
  it('fighters and items start on a floor with room to stand, away from ladders', () => {
    const floors = [...map.solids, ...map.platforms, ...map.glass], w = newWorld(CRANE_DECK); expect(map.starts).toHaveLength(8);
    const on = (p: { x: number; y: number }) => floors.some(b => p.x - 4 > b.x && p.x + 4 < b.x + b.w && Math.abs(b.y - p.y) <= 1);
    for (const p of [...map.starts, map.partner, ...map.spots]) expect(on(p), JSON.stringify(p)).toBe(true);
    for (const p of [...map.starts, map.partner]) expect(walls(w).some(b => p.x + 5 > b.x && p.x - 5 < b.x + b.w && p.y > b.y && p.y - 25 < b.y + b.h), JSON.stringify(p)).toBe(false);
    for (const p of map.props) expect(on({ x: p.x + p.w / 2, y: p.y + p.h }) || map.props.some(q => q !== p && Math.abs(q.y - p.y - p.h) < 1 && q.x < p.x + p.w && q.x + q.w > p.x), JSON.stringify(p)).toBe(true);
  });
  it('every ladder can be climbed from bottom to top and back', () => {
    for (const l of map.ladders) {
      const w = at([l.x + 6, l.y + l.h]), f = w.fighters[0]; run(w, 130, U); expect([f.y, f.mode], JSON.stringify(l)).toEqual([l.y, 'move']); expect(f.grounded).toBe(true);
      run(w, 20); run(w, 3, D); expect(f.mode).toBe('climb'); run(w, 130, D); expect(f.y).toBe(l.y + l.h); expect(f.health).toBe(100);
    }
  });
  it('the way up from either dock to the crane arm works by ladder', () => {
    const w = at([398, 430]), f = w.fighters[0];
    for (const [x, y] of [[442, 325], [420, 220]]) { run(w, 130, U); expect(f.y).toBe(y); run(w, 20); for (let i = 0; i < 200 && Math.abs(f.x - x) > 2; i++) step(w, [f.x < x ? R : L]); run(w, 10); }
    run(w, 130, U); expect(f.y).toBe(115);
  });
  it('shots cut the cable: the load falls, knocks out whoever is below and stays, with its loot on top', () => {
    const w = at([200, 115], [600, 430]), d = map.loads[0], f = w.fighters[0]; f.gun = MAGNUM; f.ammo = 8;
    // Shoot along the cable's path from the office roof side
    Object.assign(f, { x: 250, y: 325 }); run(w, 30); for (let i = 0; i < 400 && w.loads[0].hp > 0; i++) { f.ammo = 8; f.aim = 20; step(w, [f.mode === 'aim' ? 0 : H]); }
    expect(w.loads[0].hp).toBeLessThanOrEqual(0); run(w, 200); const lying = { ...loadAt(w, 0)! }; expect(w.loads[0].landed).toBe(true); run(w, 600); expect(loadAt(w, 0)).toEqual(lying);
    const v = at([map.loads[0].x, 430]), g = v.fighters[0]; cut(v, 0); v.loads[0].x = 262; g.x = 285; run(v, 90);
    expect([g.health, g.mode]).toEqual([0, 'ko']); expect(v.loads[0].landed).toBe(true); const loot = v.items.slice(map.spots.length); expect(loot.map(q => q.kind)).toContain(d.loot); expect(loot[0].y).toBe(v.loads[0].y);
  });
  it('a container that landed is solid: walk against it, stand on it, and it survives being sent', () => {
    const w = at([150, 430]), f = w.fighters[0]; w.props.forEach(p => { p.hp = 0; }); cut(w, 0); w.loads[0].x = 262; run(w, 90); const b = loadAt(w, 0)!; expect(w.loads[0].landed).toBe(true); Object.assign(f, { x: 236, y: 430, mode: 'move', health: 100 });
    run(w, 90, R); expect(f.x).toBeCloseTo(b.x - 5, 1); run(w, 14, R | U); run(w, 40); expect([f.y, f.grounded]).toEqual([b.y, true]);
    const v = unpackWorld(JSON.parse(JSON.stringify(packWorld(w)))); expect(v.loads[0]).toEqual({ ...w.loads[0] }); step(v, []); expect(loadAt(v, 0)).toEqual(b);
  });
  it('marks who it fell on, for as long as they are out, also over the network', () => {
    const w = at([285, 430], [120, 430]); w.props.forEach(p => { p.hp = 0; }); cut(w, 0); w.loads[0].x = 262; run(w, 60); expect([crushed(w, 0), crushed(w, 1)]).toEqual([true, false]);
    const v = unpackWorld(JSON.parse(JSON.stringify(packWorld(w)))); expect(crushed(v, 0)).toBe(true); run(w, 400); expect(w.fighters[0].mode).toBe('move'); hurt(w, w.fighters[0], 999, 1); expect([w.fighters[0].mode, crushed(w, 0)]).toEqual(['ko', false]);
  });
  it('on every map a load can land anywhere below its swing without breaking anything', () => {
    MAPS.forEach((m, id) => m.loads.forEach((d, i) => { if (!d.rise) for (const off of [-1, -.5, 0, .5, 1]) {
      const w = newWorld(id); w.fighters = [newFighter(d.x + off * d.swing + d.w / 2 + 6, m.starts[0].y)]; Object.assign(w.loads[i], { hp: 0, x: d.x + off * d.swing, y: d.y, was: d.y, vy: 0 }); run(w, 150);
      const s = w.loads[i]; expect(s.landed || s.hp === -1, `${m.name} ${i} ${off}`).toBe(true); if (s.landed) expect([...m.solids, ...m.platforms].some(b => Math.abs(b.y - s.y - d.h) < .01), m.name).toBe(true);
    } }));
  });
  it('a pistol needs two hits, a rocket one', () => {
    for (const [gun, left] of [[PISTOL, 1], [RPG, 0]] as const) {
      const w = at([700, 115]), f = w.fighters[0]; Object.assign(f, { x: 30, y: 60 }); // out of the way: the shot is placed by hand
      const b = loadAt(w, 1)!, y = 200, x = map.loads[1].x + 30 + (b.x - map.loads[1].x) * (y - 124) / (b.y - 124);
      w.shots.push({ id: 1, owner: 0, kind: gun === RPG ? 3 : 0, x: x - 20, y, vx: 400, vy: 0, t: 60, stuck: -1, ox: 0, oy: 0 }); run(w, 8);
      expect(w.shots).toHaveLength(0); if (left) { expect(w.loads[1].hp).toBeGreaterThan(0); expect(w.loads[1].hp).toBeLessThan(12); }
    }
  });
  it('riders come down with the load unhurt by it, and it sinks in the sea', () => {
    const w = at([0, 0]), f = w.fighters[0], b = loadAt(w, 1)!; Object.assign(f, { x: b.x + 30, y: b.y - 3, fallFrom: b.y, vy: 0 }); run(w, 30); expect(f.onCargo).toBe(2);
    cut(w, 1); w.loads[1].x = 486; f.x = 516; let rode = 0; for (let i = 0; i < 60 && f.onCargo; i++) { run(w, 1); rode = f.y; } expect(rode).toBeGreaterThan(400); expect(f.health).toBe(100); run(w, 30); expect(w.loads[1].hp).toBe(-1); expect(w.items).toHaveLength(map.spots.length);
  });
  it('an explosion next to a load brings it down; drums under it blow up', () => {
    const w = at([420, 430]), b = loadAt(w, 0)!; w.shots.push({ id: 5, owner: 0, kind: 3, x: b.x + 30, y: b.y - 40, vx: 0, vy: 300, t: 60, stuck: -1, ox: 0, oy: 0 }); run(w, 12); expect(w.loads[0].hp).toBe(0);
    w.loads[0].x = 250; run(w, 60); expect(w.props.filter((p, i) => map.props[i].drum && !p.hp).length).toBeGreaterThanOrEqual(2);
  });
  it('eight fighters pressing anything never get stuck in walls, and the match repeats exactly', () => {
    const play = () => {
      const w = newWorld(CRANE_DECK); w.fighters = map.starts.map(p => newFighter(p.x, p.y)); let s = 9, stuck = 0; const rnd = () => (s = (s * 16807) % 2147483647); let keys = w.fighters.map(() => 0); const seen = new Set<string>();
      for (let i = 0; i < 14000; i++) {
        if (i % 12 === 0) keys = keys.map(() => rnd() & rnd() & 255); if (i % 3000 === 2999) Object.assign(w, { loads: newWorld(CRANE_DECK).loads, props: newWorld(CRANE_DECK).props }); step(w, keys);
        for (const f of w.fighters) { expect(Number.isFinite(f.x + f.y + f.health)).toBe(true); seen.add(`${Math.floor(f.x / 120)},${Math.floor(f.y / 100)}`); if (f.mode === 'move' && map.solids.some(b => f.x + 4 > b.x && f.x - 4 < b.x + b.w && f.y - 1 > b.y && f.y - 13 < b.y + b.h)) stuck++; }
      }
      return { at: w.fighters.map(f => [f.x, f.y, f.health]), stuck, places: seen.size };
    };
    const a = play(); expect(a.stuck).toBe(0); expect(a.places).toBeGreaterThan(12); expect(play()).toEqual(a);
  });
});
