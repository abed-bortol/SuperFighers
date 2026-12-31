import { describe, expect, it } from 'vitest';
import { addFire, burnedOut, heldBy, isBody } from '../shared/arms.ts';
import { MAPS } from '../shared/map.ts';
import { FIGHT, newMatch } from '../shared/match.ts';
import { BODY } from '../shared/melee.ts';
import { Btn, hurt, newFighter, step, type World } from '../shared/sim.ts';
import { FLAMER } from '../shared/weapons.ts';

const F = Btn.attack, G = Btn.block, R = Btn.right, U = Btn.up, H = Btn.shoot;
const run = (w: World, n: number, ...k: number[]) => { for (let i = 0; i < n; i++) step(w, k); };
const tap = (w: World, k: number, hold = 0) => { run(w, 3, k | hold); run(w, 1, hold); };
/** One fighter, a body at `gap` in front, and a third far away who keeps the round going. A long open floor. */
function scene(gap = 14, third = 330, teams = [0, 0, 0]) {
  const id = MAPS.findIndex(m => m.solids.some(b => b.w > 560)), w = newMatch(id, teams, 0); w.match!.phase = FIGHT; w.items = []; w.props.forEach(p => { p.hp = 0; });
  const floor = MAPS[id].solids.filter(b => b.w > 560).sort((a, b) => b.w - a.w)[0], x = floor.x + 200;
  [x, x + gap, x + third].forEach((q, i) => { w.fighters[i] = { ...newFighter(q, floor.y), grounded: true, cans: 0 }; });
  const o = w.fighters[1]; hurt(w, o, 999, 1); Object.assign(o, { x: x + gap, y: floor.y, vx: 0, vy: 0 }); run(w, 5); o.x = x + gap; o.vx = 0;
  return { w, f: w.fighters[0], o, q: w.fighters[2] };
}

describe('bodies of those who are out', () => {
  it('stay where they are for the whole round, and stay out', () => {
    const { w, o } = scene(60); const x = o.x; run(w, 1500); expect([o.mode, o.health, o.active, isBody(w, 1)]).toEqual(['ko', 0, true, true]); expect(Math.abs(o.x - x)).toBeLessThan(1);
  });
  it('move when kicked, with one press of F, and hurt nobody', () => {
    const { w, f, o, q } = scene(14, 60); const x = o.x; tap(w, F); run(w, 60); expect(o.x - x).toBeGreaterThan(35); expect(o.x - x).toBeLessThan(120); expect(o.grounded).toBe(true); expect([o.mode, q.health, f.health]).toEqual(['ko', 100, 100]);
    for (let i = 0; i < 40; i++) { f.x = o.x - 12; tap(w, F); run(w, 40); } expect(o.mode).toBe('ko'); expect(Number.isFinite(o.x + o.y)).toBe(true);
  });
  it('do not get in the way of punching somebody who stands there', () => { const { w, q } = scene(10, 16); tap(w, F); run(w, 6); expect(q.health).toBe(95); });
  it('can be lifted, carried without a time limit, put down and thrown up', () => {
    const { w, f, o } = scene(); tap(w, G | F, G); run(w, 10, 0); expect([f.mode, f.holding, heldBy(w, 1)]).toEqual(['hold', 1, 0]); run(w, 420); expect([f.mode, f.holding]).toEqual(['hold', 1]);
    const x = f.x; run(w, 30, R); expect(f.x - x).toBeGreaterThan(25); expect(o.x).toBe(f.x); expect(f.y - o.y).toBeGreaterThan(20); expect(o.mode).toBe('ko');
    run(w, 5); tap(w, G); run(w, 40); expect([f.mode, f.holding, o.mode, o.grounded]).toEqual(['move', -1, 'ko', true]); expect(Math.abs(o.y - f.y)).toBeLessThan(1);
    f.x = o.x - 12; f.face = 1; tap(w, G | F, G); run(w, 10); expect(f.mode).toBe('hold'); const top = o.y; tap(w, F | U, U); run(w, 12, U); expect(o.y).toBeLessThan(top - 25); run(w, 120); expect(o.grounded).toBe(true);
  });
  it.each([40, 70, 100])('thrown at somebody %i away they knock them down, once', third => {
    const { w, f, o, q } = scene(14, third); tap(w, G | F, G); run(w, 10); expect(f.holding).toBe(1); q.x = f.x + third; tap(w, F); run(w, 6); let down = false; for (let i = 0; i < 50; i++) { run(w, 1); down ||= q.mode === 'down'; }
    expect(down).toBe(true); expect(q.health).toBe(100 - BODY.damage); expect([o.mode, f.health]).toEqual(['ko', 100]); run(w, 200); expect(q.health).toBeLessThanOrEqual(100); expect(o.struck).toBe(0);
  });
  it('hit team mates too, like everything that is thrown', () => { const { w, f, q } = scene(14, 70, [1, 2, 1]); w.fighters[1].mode = 'ko'; tap(w, G | F, G); run(w, 10); q.x = f.x + 70; tap(w, F); run(w, 50); expect(q.health).toBeLessThan(100); });
  it('are never taken along by a dive', () => {
    for (let d = 5; d < 80; d += 5) { const { w, f, o } = scene(d); Object.assign(f, { mode: 'dive', modeT: 0, vx: 250, vy: -120, grounded: false, y: f.y - 8 }); for (let i = 0; i < 60; i++) { run(w, 1); expect(f.carrying).toBe(-1); expect(o.mode).toBe('ko'); } }
  });
  it('catch fire from the flamethrower, a burning floor and somebody on fire, and burn black once', () => {
    let s = scene(40); Object.assign(s.f, { gun: FLAMER, ammo: 25 }); run(s.w, 3, H); run(s.w, 3, H | Btn.down); run(s.w, 40); expect(burnedOut(s.o)).toBe(true); expect(s.o.modeT).toBeLessThan(2);
    s = scene(40); run(s.w, 100); addFire(s.w, s.o.x, s.o.y - 2, 60); run(s.w, 2); expect(burnedOut(s.o)).toBe(true); const since = s.o.modeT; expect(since).toBeLessThan(.1); run(s.w, 58); expect(s.o.modeT).toBeGreaterThan(.9); run(s.w, 100); addFire(s.w, s.o.x, s.o.y - 2, 60); run(s.w, 5); expect(s.o.modeT).toBeGreaterThan(2);
    s = scene(6); s.f.burn = 2; run(s.w, 2); expect(burnedOut(s.o)).toBe(true);
    s = scene(40); run(s.w, 60); expect(burnedOut(s.o)).toBe(false);
  });
  it('light whoever they are thrown at while they are in flames, and not later', () => {
    for (const [t, lit] of [[0, true], [3, false]] as const) { const { w, f, o, q } = scene(14, 70); tap(w, G | F, G); run(w, 10); Object.assign(o, { burn: -1, modeT: t }); q.x = f.x + 70; tap(w, F); let burned = false; for (let i = 0; i < 50; i++) { run(w, 1); burned ||= q.burn > 0; } expect(q.health).toBeLessThan(100); expect(burned).toBe(lit); }
  });
  it('fall when the one holding them is hit, and only one can hold them', () => {
    const { w, f, o, q } = scene(); tap(w, G | F, G); run(w, 10); Object.assign(q, { x: f.x + 10, face: -1 }); hurt(w, f, 5, 1, undefined, .3); run(w, 60); expect(f.holding).toBe(-1); expect([o.mode, o.grounded]).toEqual(['ko', true]);
    Object.assign(f, { x: o.x - 12, face: 1, mode: 'move' }); Object.assign(q, { x: o.x + 12, face: -1, mode: 'move' }); run(w, 3, G | F, 0, G | F); run(w, 12, G, 0, G); expect([f, q].filter(p => p.holding === 1)).toHaveLength(1);
  });
  it('nothing goes wrong when eight fighters press anything around bodies, on every map', () => {
    MAPS.forEach((m, id) => {
      const w = newMatch(id, Array(8).fill(0), 0); w.match!.phase = FIGHT; let s = 7 + id; const rnd = () => (s = (s * 16807) % 2147483647); for (const j of [1, 3, 5]) hurt(w, w.fighters[j], 999, 1); let k: number[] = Array(8).fill(0);
      for (let i = 0; i < 900; i++) { if (i % 9 === 0) k = k.map(() => rnd() & rnd() & 255 | (rnd() % 3 ? 0 : F | G)); step(w, k); for (const f of w.fighters) if (!Number.isFinite(f.x + f.y + f.vx + f.vy) || f.health > 100 || f.health < 0 || (f.mode === 'ko' && f.health)) throw new Error(m.name + ' ' + JSON.stringify(f)); }
    });
  });
});
