import { describe, expect, it } from 'vitest';
import { SCATTER, aces, both, groom, joint, rayleigh, rotate, smooth, turn, type Surface, type V3 } from '../client/src/optics.ts';
const near = (a: number[], b: number[], n = 6) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], n));
describe('optics', () => {
  it('quaternions turn like the real thing', () => {
    near(rotate(turn([0, 0, 1], Math.PI / 2), [1, 0, 0]), [0, 1, 0]); near(rotate(turn([1, 0, 0], Math.PI / 2), [0, 1, 0]), [0, 0, 1]);
    const a = turn([1, 2, 3], .7), b = turn([-2, 1, .5], 1.9), v: V3 = [3, -1, 2]; near(rotate(both(a, b), v), rotate(a, rotate(b, v))); expect(Math.hypot(...rotate(a, v))).toBeCloseTo(Math.hypot(...v));
  });
  it('a bent limb keeps its bone lengths and reaches the hand', () => {
    for (const b of [[5, 3], [0, -7], [-6, 1], [2, 0]] as [number, number][]) for (const side of [1, -1] as const) { const e = joint([0, 0], b, 5, 4, side); expect(Math.hypot(...e)).toBeCloseTo(5); expect(Math.hypot(e[0] - b[0], e[1] - b[1])).toBeCloseTo(4); }
    near(joint([0, 0], [20, 0], 5, 5, 1), [10, 0]); expect(joint([1, 1], [1, 1], 5, 5, 1).every(Number.isFinite)).toBe(true);
  });
  it('subdivision gives the known counts and a rounder shape', () => {
    const p: V3[] = []; for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) p.push([x, y, z]);
    const cube: Surface = { points: p, faces: [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]] }, one = smooth(cube), two = smooth(one);
    expect([one.points.length, one.faces.length, two.points.length, two.faces.length]).toEqual([26, 24, 98, 96]); near(one.points[7], [5 / 9, 5 / 9, 5 / 9]);
    const flat = smooth({ points: [[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]], faces: [[0, 1, 2, 3]] }); near(flat.points[0], [0, 0, 0]); expect(flat.points).toHaveLength(9);
  });
  it('feathers follow their guides', () => {
    const f = groom([{ at: 0, long: 4, lean: 0 }, { at: .5, long: 6, lean: .4 }, { at: 1, long: 12, lean: 1 }], 9); expect(f).toHaveLength(9); expect([f[0].long, f[4].long, f[8].long]).toEqual([4, 6, 12]); expect(f[6].long).toBeCloseTo(9);
  });
  it('the air scatters blue: blue above by day, red at the horizon at sunset', () => {
    expect(SCATTER[2] / SCATTER[0]).toBeCloseTo((680 / 440) ** 4); const noon = rayleigh(80, 60), dusk = rayleigh(2, 1, 10); expect(noon[2]).toBeGreaterThan(noon[0] * 2); expect(dusk[0]).toBeGreaterThan(dusk[2] * 2); expect([...noon, ...dusk].every(v => Number.isFinite(v) && v >= 0)).toBe(true);
  });
  it('the film curve keeps order and never passes white', () => {
    let last = -1; for (let v = 0; v < 20; v += .1) { const [r] = aces([v, v, v]); expect(r).toBeGreaterThanOrEqual(last); expect(r).toBeLessThanOrEqual(1); last = r; } expect(last).toBeGreaterThan(.95);
  });
});
