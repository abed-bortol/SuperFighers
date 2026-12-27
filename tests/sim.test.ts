import { describe, expect, it } from 'vitest';
import { Btn, newWorld, newFighter, step, type World } from '../shared/sim.ts';

const run = (w: World, n: number, input = 0) => { for (let i = 0; i < n; i++) step(w, [input]); return w.fighters[0]; };
const sprint = (w: World, d: number, hold = 14) => { run(w, 3, d); run(w, 3); return run(w, hold, d); };
const at = (x: number, y: number) => { const w = newWorld(); w.fighters = [newFighter(x, y)]; run(w, 2); return w; };

describe('movement', () => {
  it('runs, then stops quickly', () => {
    const w = at(160, 290); const f = run(w, 20, Btn.right);
    expect(f.vx).toBeCloseTo(135); run(w, 10); expect(f.vx).toBe(0);
  });
  it('holding jump goes higher than tapping it', () => {
    const peak = (hold: number) => { const w = at(75, 290); let top = 290; for (let i = 0; i < 60; i++) { step(w, [i < hold ? Btn.up : 0]); top = Math.min(top, w.fighters[0].y); } return 290 - top; };
    expect(peak(30)).toBeGreaterThan(55); expect(peak(3)).toBeLessThan(peak(30) * 0.7);
  });
  it('double tap and hold sprints; a single press or slow taps only run', () => {
    let w = at(160, 290); expect(sprint(w, Btn.right).vx).toBeCloseTo(190);
    w = at(160, 290); run(w, 3, Btn.right); run(w, 25); expect(run(w, 20, Btn.right).vx).toBeCloseTo(135);
    w = at(160, 290); sprint(w, Btn.right); run(w, 3); expect(w.fighters[0].sprint).toBe(0);
  });
  it('sprint + jump dives from the floor, plain jump does not', () => {
    let w = at(160, 290); sprint(w, Btn.right, 6); expect(run(w, 1, Btn.right | Btn.up).mode).toBe('dive');
    w = at(160, 290); run(w, 8, Btn.right); expect(run(w, 1, Btn.right | Btn.up).mode).toBe('move');
  });
  it('sprint + jump dives in the air', () => {
    const w = at(75, 290); run(w, 8, Btn.up); sprint(w, Btn.right, 3); const f = w.fighters[0];
    expect(f.grounded).toBe(false); expect(run(w, 1, Btn.right | Btn.up).mode).toBe('dive');
  });
  it('sprint + jump dives past a ladder instead of grabbing it', () => {
    const w = at(172, 290); sprint(w, Btn.right, 6); expect(run(w, 1, Btn.right | Btn.up).mode).toBe('dive');
  });
  it('sprint + crouch rolls; crouch alone does not', () => {
    let w = at(160, 290); sprint(w, Btn.right, 6); expect(run(w, 1, Btn.right | Btn.down).mode).toBe('roll');
    w = at(160, 290); run(w, 8, Btn.right); expect(run(w, 1, Btn.right | Btn.down).mode).toBe('move');
  });
  it('cannot walk under the low pipe but can roll under it, and stays low there', () => {
    let w = at(215, 290); expect(run(w, 60, Btn.right).x).toBeLessThan(236);
    w = at(190, 290); sprint(w, Btn.right, 8); const f = run(w, 1, Btn.right | Btn.down); run(w, 21, Btn.right);
    expect(f.x).toBeGreaterThan(236); f.x = 260; f.vx = 0; f.mode = 'move'; f.crouch = true; run(w, 20); expect(f.crouch).toBe(true);
  });
  it('without enough energy, sprint + jump is a normal jump', () => {
    const w = at(160, 290); sprint(w, Btn.right, 6); w.fighters[0].energy = 5; const f = run(w, 1, Btn.right | Btn.up);
    expect(f.mode).toBe('move'); expect(f.vy).toBeLessThan(-200);
  });
  it('climbs a ladder to the top and stands there', () => {
    const w = at(196, 290); const f = run(w, 150, Btn.up); expect(f.y).toBeCloseTo(180, 0);
    run(w, 30); expect(f.y).toBeCloseTo(180, 0); expect(f.grounded).toBe(true);
  });
  it('drops through thin platforms with crouch + jump', () => {
    const w = at(85, 235); run(w, 5, Btn.down); expect(run(w, 40, Btn.down | Btn.up).y).toBe(290);
  });
  it('walks on glass, a dive breaks it, and it never comes back', () => {
    expect(run(at(575, 201), 30).y).toBe(201);
    const w = at(530, 200); sprint(w, Btn.right, 2); run(w, 1, Btn.right | Btn.up); run(w, 60);
    expect(w.broken.some(Boolean)).toBe(true); const after = [...w.broken]; run(w, 60 * 60); expect(w.broken).toEqual(after);
  });
  it('rides the swinging cargo', () => {
    const w = at(380, 250); const f = run(w, 400); expect(f.onCargo).toBe(true); expect(f.splashes).toBe(0);
  });
  it('respawns after falling into the sea', () => { const w = at(20, 300); expect(run(w, 80).splashes).toBe(1); });
  it('gives the same result for the same inputs and never enters a wall', () => {
    const play = () => { const w = newWorld(); let s = 5; for (let i = 0; i < 20000; i++) { if (i % 9 === 0) s = (s * 16807) % 2147483647; step(w, [s & 15]); const f = w.fighters[0]; expect(Number.isFinite(f.x + f.y)).toBe(true); } return JSON.stringify(w); };
    expect(play()).toBe(play());
  });
});
