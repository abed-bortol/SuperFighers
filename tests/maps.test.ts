import { CREW, CUTS } from '../client/src/fighters.ts';
import { describe, expect, it } from 'vitest';
import { explode, loadAt, walls } from '../shared/arms.ts';
import { type Hatch, MAPS, type Box, type GameMap, PRACTICE, poolOf, randomArena } from '../shared/map.ts';
import { hurt, Btn, newFighter, newWorld, step, type World } from '../shared/sim.ts';

const { left: L, right: R, up: U, down: D } = Btn;
const run = (w: World, n: number, a = 0) => { for (let i = 0; i < n; i++) step(w, [a]); };
const at = (map: number, x: number, y: number) => { const w = newWorld(map); w.fighters = [newFighter(x, y)]; w.items.forEach(q => { q.t = 1e9; }); run(w, 2); return w; };
const floorsOf = (m: GameMap) => [...m.solids, ...m.platforms, ...m.glass];
const blocked = (bs: Box[], x: number, y: number, tall = 25) => bs.some(b => x + 5 > b.x && x - 5 < b.x + b.w && y > b.y + 0.01 && y - tall < b.y + b.h);

/** Everywhere a fighter can stand, and where they can go from there with ladders, falls, jumps and passages. */
function places(m: GameMap) {
  const spots: { x: number; y: number; go: number[] }[] = [], ys = [...new Set(floorsOf(m).map(b => b.y))], find = new Map<string, number>();
  const solid = m.solids, floors = floorsOf(m);
  for (const y of ys) for (let x = 6; x < m.w; x += 6) if (floors.some(b => b.y === y && x > b.x - 3 && x < b.x + b.w + 3) && !blocked(solid, x, y, 14)) { find.set(`${x},${y}`, spots.length); spots.push({ x, y, go: [] }); }
  const near = (x: number, y: number) => { let best = -1, d = 14; spots.forEach((p, i) => { const e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; best = i; } }); return best; };
  const free = (x0: number, y0: number, x1: number, y1: number) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4); for (let i = 0; i <= n; i++) if (blocked(solid, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 14)) return false; return true; };
  const link = (a: number, b: number) => { if (a >= 0 && b >= 0) spots[a].go.push(b); };
  spots.forEach((p, i) => spots.forEach((q, j) => {
    const dx = Math.abs(p.x - q.x), up = p.y - q.y; if (i === j) return;
    if (Math.abs(up) <= 1 && dx <= 12) link(i, j); // walk
    else if (up > 1 && up <= 55 && dx <= 50 && free(p.x, p.y, p.x, q.y - 2) && free(p.x, q.y - 2, q.x, q.y - 2)) link(i, j); // jump up
    else if (up <= 1 && up > -115 && dx <= 85 && dx > 12 && free(p.x, p.y, p.x, p.y - 40) && free(p.x, p.y - 40, q.x, p.y - 40) && free(q.x, p.y - 40, q.x, q.y)) link(i, j); // jump across or down
    else if (up < 0 && dx <= 12 && free(q.x, p.y - 2, q.x, q.y - 1)) link(i, j); // step off, or drop through
  }));
  for (const l of m.ladders) { const a = near(l.x + 6, l.y), b = near(l.x + 6, l.y + l.h); link(a, b); link(b, a); }
  for (const h of m.hatches) link(near(h.x, h.y), near(m.hatches[h.to].x, m.hatches[h.to].y));
  const from = (i: number) => { const seen = new Set([i]), todo = [i]; while (todo.length) for (const j of spots[todo.pop()!].go) if (!seen.has(j)) { seen.add(j); todo.push(j); } return seen; };
  return { near, from };
}

it('nobody stops at the small step between a glass floor and the floor beside it', () => {
  let n = 0; MAPS.forEach((m, id) => m.glass.forEach(g => { if (g.w < 20) return; for (const dir of [-1, 1]) {
    const w = at(id, g.x + g.w / 2, g.y); w.props.forEach(p => { p.hp = 0; }); if (w.fighters[0].y > g.y + 1) continue; run(w, 60, dir > 0 ? R : L); n++; expect(Math.abs(w.fighters[0].x - g.x - g.w / 2), m.name + JSON.stringify(g)).toBeGreaterThan(g.w / 2 + 8);
  } })); expect(n).toBeGreaterThan(10);
});

describe.each(MAPS.map((m, i) => [m.name, m, i] as const).slice(1))('%s', (_, m, id) => {
  it('starts, items and breakable things rest on a floor, inside the limits', () => {
    const floors = floorsOf(m), w = newWorld(id), on = (p: { x: number; y: number }) => floors.some(b => p.x - 4 > b.x && p.x + 4 < b.x + b.w && Math.abs(b.y - p.y) <= 1);
    expect(m.starts).toHaveLength(8); expect(m.props.length).toBeLessThanOrEqual(22); expect(m.glass.length).toBeLessThanOrEqual(30);
    for (const p of [...m.starts, m.partner, ...m.spots]) expect(on(p), JSON.stringify(p)).toBe(true);
    for (const p of [...m.starts, m.partner]) expect(blocked(walls(w), p.x, p.y), JSON.stringify(p)).toBe(false);
    for (const p of m.spots) expect(walls(w).some(b => p.x > b.x && p.x < b.x + b.w && p.y > b.y + 2 && p.y - 6 < b.y + b.h), JSON.stringify(p)).toBe(false);
    for (const p of m.props) { expect(m.solids.some(b => p.x + 1 < b.x + b.w && p.x + p.w - 1 > b.x && p.y + 1 < b.y + b.h && p.y + p.h - 1 > b.y), 'in a wall ' + JSON.stringify(p)).toBe(false); expect(on({ x: p.x + p.w / 2, y: p.y + p.h }) || m.props.some(q => q !== p && !q.drum && Math.abs(q.y - p.y - p.h) < 1 && q.x < p.x + p.w && q.x + q.w > p.x), 'floating ' + JSON.stringify(p)).toBe(true); }
    for (const l of m.ladders) for (const p of m.props) expect(p.x < l.x + 9 && p.x + p.w > l.x + 3 && p.y < l.y + l.h && p.y + p.h > l.y - 10, 'crate on a ladder ' + JSON.stringify([l, p])).toBe(false);
  });
  it('every ladder works in both directions', () => {
    for (const l of m.ladders) {
      const w = at(id, l.x + 6, l.y + l.h), f = w.fighters[0]; expect(f.grounded, 'no floor below ' + JSON.stringify(l)).toBe(true);
      run(w, 240, U); expect([f.y, f.grounded, f.health], JSON.stringify(l)).toEqual([l.y, true, 100]); run(w, 20); run(w, 3, D); expect(f.mode).toBe('climb'); run(w, 240, D); expect(f.y, JSON.stringify(l)).toBe(l.y + l.h);
    }
  });
  it('every passage leads to its partner and back', () => {
    m.hatches.forEach((h, i) => {
      const o = m.hatches[h.to], into = h.side < 0 ? L : R, w = at(id, h.x - h.side * 24, h.y), f = w.fighters[0]; expect(o.to).toBe(i);
      for (let k = 0; k < 40 && f.x === f.x && Math.hypot(f.x - o.x, f.y - o.y) > 2; k++) step(w, [into]); expect(Math.hypot(f.x - o.x, f.y - o.y), JSON.stringify(h)).toBeLessThan(3); expect(f.face).toBe(-o.side);
      if (o.side === h.side) { run(w, 40, into); expect(Math.hypot(f.x - o.x, f.y - o.y)).toBeLessThan(8); } // still holding the key: stays out here
      if (o.side === h.side) { run(w, 40); expect(Math.hypot(f.x - o.x, f.y - o.y)).toBeLessThan(8); } // letting go does not slide back in
      run(w, 3); run(w, 9, o.side < 0 ? R : L); expect((f.x - o.x) * -o.side).toBeGreaterThan(5); for (let k = 0; k < 40 && Math.hypot(f.x - h.x, f.y - h.y) > 2; k++) step(w, [o.side < 0 ? L : R]); expect(Math.hypot(f.x - h.x, f.y - h.y)).toBeLessThan(3);
    });
  });
  it('every item and start can be reached, and nobody gets trapped', () => {
    const { near, from } = places(m), home = near(m.starts[0].x, m.starts[0].y), all = from(home); expect(home).toBeGreaterThanOrEqual(0);
    for (const p of [...m.starts, ...m.spots]) { const i = near(p.x, p.y); expect(all.has(i), 'cannot reach ' + JSON.stringify(p)).toBe(true); expect(from(i).has(home), 'no way out of ' + JSON.stringify(p)).toBe(true); }
  });
  it('eight fighters pressing anything never end up inside walls', () => {
    const w = newWorld(id); w.fighters = m.starts.map(p => newFighter(p.x, p.y)); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647); let keys = w.fighters.map(() => 0), through = 0;
    for (let i = 0; i < 5000; i++) {
      if (i % 12 === 0) keys = keys.map(() => rnd() & rnd() & 255); step(w, keys);
      for (const f of w.fighters) { if (f.door) through++; if (!Number.isFinite(f.x + f.y + f.health)) throw new Error('not a number'); if (f.mode === 'move' && blocked(m.solids.map(b => ({ x: b.x + 1, y: b.y + 1, w: b.w - 2, h: b.h - 2 })), f.x, f.y, 13)) throw new Error('inside a wall at ' + [f.x, f.y]); }
    }
  });
});
it('elevators go up and down by themselves: jump on from below, ride, drop through with down twice, and nothing cuts the cable', () => {
  let n = 0; MAPS.forEach((m, id) => m.loads.forEach((d, i) => { if (!d.rise) return; n++; const what = `${m.name} ${i}`, w = newWorld(id), mid = d.x + d.w / 2; w.props.forEach(p => { p.hp = 0; }); w.items.forEach(q => { q.t = 1e9; });
    const ys = Array.from({ length: 60 * 18 }, (_, t) => loadAt(w, i, t)!.y); expect(Math.min(...ys), what).toBeCloseTo(d.y, 0); expect(Math.max(...ys), what).toBeCloseTo(d.y + d.rise, 0); for (let t = 1; t < ys.length; t++) expect(Math.abs(ys[t] - ys[t - 1]), what).toBeLessThan(2.5);
    for (let t = 0; t < 1080; t += 6) for (const b of m.solids) expect(b.x < d.x + d.w && b.x + b.w > d.x && b.y < ys[t] + 1 && b.y + b.h > ys[t] - 26, `${what} rider in a wall`).toBe(false);
    while (loadAt(w, i)!.y < d.y + d.rise - 1) w.tick++; // it waits a little at both ends
    const f = newFighter(mid, loadAt(w, i)!.y + 12); f.vy = -330; w.fighters = [f]; run(w, 15, U); run(w, 75); expect(f.onCargo, what + ' jumped on').toBe(i + 1); // from below
    for (let t = 0; t < 1000; t++) { run(w, 1); expect([f.onCargo, f.mode, f.health], what).toEqual([i + 1, 'move', 100]); expect(Math.abs(f.y - loadAt(w, i)!.y)).toBeLessThan(.6); }
    const y = f.y; run(w, 2, D); run(w, 3); run(w, 2, D); run(w, 14); expect(f.onCargo === i + 1 && Math.abs(f.y - loadAt(w, i)!.y) < 1, what + ' dropped').toBe(false); expect(f.y).toBeGreaterThan(y - 30);
    explode(w, 1, -1, mid, loadAt(w, i)!.y - 10, 60, 0, true); run(w, 3); expect(w.loads[i].hp, what).toBeGreaterThan(0);
  })); expect(n).toBe(16);
});
it('rolling through a passage keeps the roll, and someone held overhead comes along', () => {
  const id = MAPS.findIndex(m => m.name === 'Wind Yard'), w = at(id, 60, 560), f = w.fighters[0]; run(w, 3, L); run(w, 3); run(w, 4, L); run(w, 30, L | D); expect(f.y).toBe(350); expect(f.x).toBeLessThan(120);
  const v = newWorld(id); v.fighters = [newFighter(70, 560), newFighter(56, 560)]; v.fighters[0].face = -1; run(v, 2); run(v, 3, Btn.block | Btn.attack); run(v, 40); expect(v.fighters[0].mode).toBe('hold'); run(v, 60, L); expect(v.fighters[0].y).toBe(350); expect(Math.abs(v.fighters[1].x - v.fighters[0].x)).toBeLessThan(12);
});
it('a dive flies on through a passage from any distance, lands on the other side, and takes someone along', () => {
  for (const name of ['Wind Yard', 'Wreck Reef', 'Frost Station', 'Red Canyon', 'Neon Market']) for (const taken of [false, true]) for (let d = 20; d < 130; d += 3) {
    const id = MAPS.findIndex(m => m.name === name), h = MAPS[id].hatches[0], o = MAPS[id].hatches[h.to], w = newWorld(id), what = `${name} ${d} ${taken}`;
    w.props = w.props.map(() => ({ ...w.props[0], hp: 0 })); w.fighters = [newFighter(h.x + d + 45, h.y), ...(taken ? [newFighter(h.x + d - 12, h.y)] : [])];
    const [f, g] = w.fighters, seen: string[] = []; let dived = false, flewOut = false; run(w, 1, L); run(w, 2);
    for (let i = 0; i < 260; i++) {
      step(w, [dived ? 0 : f.x > h.x + d ? L : L | D]); dived ||= f.mode === 'dive'; if (seen.at(-1) !== f.mode) seen.push(f.mode);
      if (f.door && f.mode === 'dive' && !f.grounded) { flewOut = true; if (g) expect([f.carrying, Math.abs(g.x - f.x) < 12, g.y], what).toEqual([1, true, f.y]); }
    }
    expect(seen, what).toEqual(['move', 'dive', 'tuck', 'move']); expect([f.mode, f.y, f.health], what).toEqual(['move', o.y, 100]);
    if (flewOut) expect((f.x - o.x) * -o.side, what).toBeGreaterThan(15); else expect(d, what).toBeGreaterThan(90); // from far away it lands first and rolls in
    if (g && flewOut) expect([g.y, g.health, g.mode], what).toEqual([o.y, 100, 'move']);
  }
});

describe('thrown and pushed through a passage', () => {
  const each = (go: (id: number, h: Hatch, o: Hatch, what: string) => void) => MAPS.forEach((m, id) => m.hatches.forEach(h => go(id, h, m.hatches[h.to], m.name + JSON.stringify(h))));
  const empty = (id: number) => { const w = newWorld(id); w.items.forEach(q => { q.t = 1e9; }); w.props.forEach(p => { p.hp = 0; }); w.fighters = []; return w; };
  it('someone punched or kicked into it comes out of the other one and never hangs there', () => each((id, h, o, what) => {
    for (const d of [2, 6, 10, 14]) for (const knock of [false, true, 'ko']) {
      const w = empty(id), f = newFighter(h.x - h.side * d, h.y); w.fighters = [f]; run(w, 2); hurt(w, f, knock === 'ko' ? 100 : 5, h.side, knock ? { x: 170, y: -120 } : undefined, .25);
      let out = false; for (let i = 0; i < 60; i++) { run(w, 1); if (Math.hypot(f.x - o.x, f.y - o.y) < 30) out = true; }
      if (knock || d <= 6) expect(out, `${what} ${d} ${knock}`).toBe(true); if (knock === true) { run(w, 60); expect([f.mode, f.health], what).toEqual(['move', 95]); expect((f.x - o.x) * -o.side, what).toBeGreaterThanOrEqual(0); }
    }
  }));
  it('a real punch does it too, and the one who hits can follow', () => {
    const id = MAPS.findIndex(m => m.name === 'Wind Yard'), h = MAPS[id].hatches[0], o = MAPS[id].hatches[h.to], w = empty(id); w.fighters = [{ ...newFighter(h.x + 24, h.y), face: -1 }, newFighter(h.x + 9, h.y)]; run(w, 2);
    for (let i = 0; i < 90; i++) step(w, [i % 14 < 2 ? Btn.attack : 0, 0]); expect(w.fighters[1].health).toBeLessThan(100); expect(Math.abs(w.fighters[1].y - o.y)).toBeLessThan(2); run(w, 60, L); expect(w.fighters[0].y).toBe(o.y);
  });
  it('grenades, tar and oil fly out of the other one', () => each((id, h, o, what) => {
    for (const kind of [6, 7, 8]) for (const [vx, up] of [[200, 6], [320, 20], [90, 3]]) {
      if (kind !== 6 && vx < 100) continue; // slow tar and oil land on the floor first; grenades roll in
      const w = empty(id); w.shots.push({ id: 1, owner: 0, kind, x: h.x - h.side * 12, y: h.y - up, vx: vx * h.side, vy: -20, t: 100, stuck: -1, ox: 0, oy: 0 }); let out = false;
      for (let i = 0; i < 30 && !out; i++) { step(w, []); const s = w.shots[0]; if (!s) break; if (Math.hypot(s.x - o.x, s.y - o.y) < 40) { out = true; expect(Math.sign(s.vx), what).toBe(-o.side); } }
      expect(out, `${what} ${kind} ${vx}`).toBe(true);
    }
  }));
  it('so do crates and drums', () => MAPS.forEach((m, id) => m.hatches.forEach(h => { for (const drum of [false, true]) {
    const o = m.hatches[h.to], w = empty(id), k = m.props.findIndex(p => !!p.drum === drum), d = m.props[k], p = w.props[k], what = `${m.name} ${JSON.stringify(h)} ${drum}`; if (k < 0) return;
    Object.assign(p, { hp: 7, go: 2, by: 1, x: h.x - h.side * 34 - d.w / 2, y: h.y - d.h - 9, vx: 270 * h.side, vy: -60 }); let out = false;
    for (let i = 0; i < 40 && p.hp > 0 && !out; i++) { step(w, []); if (Math.hypot(p.x + d.w / 2 - o.x, p.y + d.h - o.y) < 40) { out = true; expect(Math.sign(p.vx), what).toBe(-o.side); expect(m.solids.some(b => p.x + 1 < b.x + b.w && p.x + d.w - 1 > b.x && p.y + 1 < b.y + b.h && p.y + d.h - 1 > b.y), what).toBe(false); } }
    expect(out, what).toBe(true);
  } })));
});

it('the blood of a badly hurt fighter is small and on the head, for every fighter', () => {
  for (const c of CREW) { if (c.art) continue; const cut = CUTS[c.name], solid = c.head.join('').replaceAll('.', '').length; expect(cut.length, c.name).toBeGreaterThan(3); expect(cut.length / solid, c.name).toBeLessThan(.12); for (const [x, y] of cut) { expect(c.head[y]?.[x] ?? '.', `${c.name} ${x} ${y}`).not.toBe('.'); expect('ek'.includes(c.head[y][x]) && c.name !== 'Wissam' && c.name !== 'Boris', `${c.name}'s eye`).toBe(false); } }
});

it('a fighter dropped by a box beside a passage never stays stuck in it', () => {
  for (const id of MAPS.keys()) for (const h of MAPS[id].hatches) for (const d of [2, 6, 10, 14, 20]) {
    const w = newWorld(id), f = newFighter(h.x - h.side * d, h.y); w.fighters = [f]; for (let i = 0; i < 2; i++) step(w, [0]); hurt(w, f, 5, h.side, { x: 60, y: -70 }); for (let i = 0; i < 100; i++) step(w, [0]);
    const x = f.x; expect([f.mode, f.grounded], `${id} ${d}`).toEqual(['move', true]); const away = f.x < h.x ? Btn.left : Btn.right; for (let i = 0; i < 12; i++) step(w, [away]); expect(Math.abs(f.x - x), `${id} ${d} can walk away`).toBeGreaterThan(4);
  }
});

it('random from selected maps: only those, never the same twice in a row, and a broken list means all maps', () => {
  const pool = [3, 9, 15]; for (const last of [-1, 2, ...pool]) { const got = new Set(Array.from({ length: 100 }, (_, i) => randomArena(last, i / 100, pool))); expect([...got].sort((a, b) => a - b)).toEqual(pool.filter(i => i !== last)); }
  expect(poolOf([15, 3, 3, 0, -1, 99, 2.5, '4', null])).toEqual([3, 15]); for (const bad of [undefined, null, 'x', 7, {}, [], [3], [0, 3], [99, 98]]) expect(poolOf(bad)).toEqual([]);
});
it('a random map is never the practice room or the map just played, and every other map comes up', () => {
  for (const last of [-1, ...MAPS.keys()]) {
    const got = new Set(Array.from({ length: 200 }, (_, i) => randomArena(last, i / 200))); expect(got.has(PRACTICE)).toBe(false); expect(got.has(last)).toBe(false);
    expect(got.size).toBe(MAPS.length - (last > 0 ? 2 : 1));
  }
});
