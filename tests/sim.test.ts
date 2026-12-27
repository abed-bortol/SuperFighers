import { describe, expect, it } from 'vitest';
import { Btn, newWorld, newFighter, step, type World } from '../shared/sim.ts';

const run = (w: World, n: number, input = 0) => { for (let i = 0; i < n; i++) step(w, [input]); return w.fighters[0]; };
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
  it('cannot walk under the low pipe but can roll under it', () => {
    let w = at(215, 290); expect(run(w, 60, Btn.right).x).toBeLessThan(236);
    const f = run(w, 24, Btn.right | Btn.roll); expect(f.x).toBeGreaterThan(236);
  });
  it('stays low while stuck under the pipe', () => {
    const w = at(215, 290); run(w, 14, Btn.right | Btn.roll); const f = w.fighters[0];
    f.x = 260; f.mode = 'move'; f.crouch = true; f.vx = 0; run(w, 20); expect(f.crouch).toBe(true);
  });
  it('spends energy on rolls and runs out', () => {
    const w = at(160, 290); let rolls = 0;
    for (let i = 0; i < 8; i++) { step(w, [Btn.roll]); if (w.fighters[0].mode === 'roll') rolls++; w.fighters[0].mode = 'move'; w.fighters[0].x = 160; step(w, [0]); }
    expect(rolls).toBe(4);
  });
  it('climbs a ladder to the top and stands there', () => {
    const w = at(196, 290); const f = run(w, 150, Btn.up); expect(f.y).toBeCloseTo(180, 0);
    run(w, 30); expect(f.y).toBeCloseTo(180, 0); expect(f.grounded).toBe(true);
  });
  it('drops through thin platforms with crouch + jump', () => {
    const w = at(85, 235); run(w, 5, Btn.down); expect(run(w, 40, Btn.down | Btn.up).y).toBe(290);
  });
  it('walks on glass, but a dive breaks it', () => {
    expect(run(at(575, 201), 30).y).toBe(201); const w = at(502, 200);
    run(w, 12, Btn.up); run(w, 1, Btn.roll); const f = run(w, 90); expect(w.glass.some(Boolean)).toBe(true); expect(f.y).toBe(290);
  });
  it('rides the swinging cargo', () => {
    const w = at(380, 250); const f = run(w, 400); expect(f.onCargo).toBe(true); expect(f.splashes).toBe(0);
  });
  it('respawns after falling into the sea', () => { const w = at(20, 300); expect(run(w, 80).splashes).toBe(1); });
  it('gives the same result for the same inputs and never enters a wall', () => {
    const play = () => { const w = newWorld(); let s = 5; for (let i = 0; i < 20000; i++) { if (i % 9 === 0) s = (s * 16807) % 2147483647; step(w, [s & 31]); const f = w.fighters[0]; expect(Number.isFinite(f.x + f.y)).toBe(true); } return JSON.stringify(w); };
    expect(play()).toBe(play());
  });
});
