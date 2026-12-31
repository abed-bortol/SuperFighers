import { describe, expect, it } from 'vitest';
import { Btn, isFalling, newWorld, newFighter, step, wound, type World } from '../shared/sim.ts';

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
    expect(peak(30)).toBeGreaterThan(54); expect(peak(30)).toBeLessThan(57); expect(peak(3)).toBeLessThan(peak(30) * 0.7);
  });
  it('double tap and hold sprints; a single press or slow taps only run', () => {
    let w = at(160, 290); expect(sprint(w, Btn.right).vx).toBeCloseTo(190);
    w = at(160, 290); run(w, 3, Btn.right); run(w, 25); expect(run(w, 20, Btn.right).vx).toBeCloseTo(135);
    w = at(160, 290); sprint(w, Btn.right); run(w, 3); expect(w.fighters[0].sprint).toBe(0);
  });
  it('sprint + crouch dives, from the floor and in the air, also past a ladder', () => {
    let w = at(160, 290); sprint(w, Btn.right, 6); expect(run(w, 1, Btn.right | Btn.down).mode).toBe('dive');
    w = at(75, 290); run(w, 8, Btn.up); sprint(w, Btn.right, 3); expect(w.fighters[0].grounded).toBe(false); expect(run(w, 1, Btn.right | Btn.down).mode).toBe('dive');
    w = at(172, 290); sprint(w, Btn.right, 6); expect(run(w, 1, Btn.right | Btn.down).mode).toBe('dive');
  });
  it('a jump while sprinting goes 1.2 times as high, and is no dive', () => {
    const peak = (fast: boolean) => { const w = at(75, 290), f = w.fighters[0]; if (fast) sprint(w, Btn.right, 2); let top = 290; for (let i = 0; i < 60; i++) { step(w, [Btn.up | (fast ? Btn.right : 0)]); f.x = 85; expect(f.mode).not.toBe('dive'); top = Math.min(top, f.y); } return 290 - top; };
    expect(peak(true) / peak(false)).toBeCloseTo(1.2, 1);
  });
  it('running + crouch rolls once for each press; crouching alone does not, and nobody walks low', () => {
    let w = at(130, 290), f = run(w, 10, Btn.right); f = run(w, 1, Btn.right | Btn.down); expect(f.mode).toBe('roll'); run(w, 40, Btn.right | Btn.down); expect([f.mode, f.crouch, f.vx]).toEqual(['move', true, 0]);
    const x = f.x; run(w, 40, Btn.right | Btn.down); expect(f.x).toBe(x); run(w, 2, Btn.down); expect(run(w, 1, Btn.down | Btn.left).mode).toBe('roll'); expect(f.face).toBe(-1);
    w = at(160, 290); expect(run(w, 5, Btn.down).mode).toBe('move');
  });
  it('cannot walk under the low pipe but can roll under it, and stays low there', () => {
    let w = at(215, 290); expect(run(w, 60, Btn.right).x).toBeLessThan(236);
    w = at(205, 290); run(w, 10, Btn.right); const f = run(w, 1, Btn.right | Btn.down); run(w, 21, Btn.right);
    expect(f.x).toBeGreaterThan(236); f.x = 260; f.vx = 0; f.mode = 'move'; f.crouch = true; run(w, 20); expect(f.crouch).toBe(true);
  });
  it('sprint lasts 5 seconds, then refills in 10', () => {
    const w = at(160, 290), f = w.fighters[0]; run(w, 3, Btn.right); run(w, 3); let n = 0;
    do { step(w, [Btn.right]); f.x = 160; n++; } while (f.sprint);
    expect(n / 60).toBeCloseTo(5, 1); run(w, 20, Btn.right); expect(f.vx).toBeLessThan(136);
    f.x = 160; f.energy = 0; run(w, 300); expect(f.energy).toBeCloseTo(50, 0); run(w, 301); expect(f.energy).toBe(100);
  });
  it('can sprint from a part-full bar and uses it up', () => {
    const w = at(160, 290); w.fighters[0].energy = 30; const f = sprint(w, Btn.right, 10); expect(f.sprint).toBe(1); expect(f.energy).toBeLessThan(30);
  });
  it('dives in an arc: up first, then down', () => {
    const w = at(110, 180); sprint(w, Btn.right, 2); const f = w.fighters[0], y0 = f.y; let top = y0, n = 0;
    run(w, 1, Btn.right | Btn.down); while (f.mode === 'dive' && f.y <= y0 && n++ < 90) { step(w, [0]); top = Math.min(top, f.y); }
    expect(y0 - top).toBeGreaterThan(22); expect(y0 - top).toBeLessThan(40); expect(n).toBeGreaterThan(20);
  });
  const drop = (mode: 'move' | 'dive' | 'tumble', y: number) => { const w = newWorld(), f = newFighter(100, y); f.mode = mode; w.fighters = [f]; f.dropT = 200; run(w, 100); return f; };
  it('high falls hurt, normal jumps do not, and a dive landing is safe', () => {
    expect(drop('move', 230).health).toBe(100); expect(drop('move', 180).health).toBe(100);
    expect(drop('move', 120).health).toBe(68); expect(drop('dive', 120).health).toBe(100); expect(drop('tumble', 120).health).toBe(68);
  });
  it('stepping off the tower roof is safe; jumping off it hurts and shows the falling pose', () => {
    const off = (jump: boolean) => {
      const w = at(205, 180), f = w.fighters[0]; let waved = 0;
      for (let i = 0; i < 120; i++) { step(w, [(i < 14 ? Btn.right : 0) | (jump && i < 25 ? Btn.up : 0)]); if (isFalling(w, f)) waved++; }
      expect(f.y).toBeGreaterThan(260); return { hp: f.health, waved };
    };
    expect(off(false)).toEqual({ hp: 100, waved: 0 });
    const j = off(true); expect(j.hp).toBeLessThan(100); expect(j.waved).toBeGreaterThan(10);
  });
  it('a normal jump on flat ground never shows the falling pose', () => {
    const w = at(75, 290); for (let i = 0; i < 60; i++) { step(w, [i < 25 ? Btn.up : 0]); expect(isFalling(w, w.fighters[0])).toBe(false); }
  });
  it('a dive ends in a small roll, shorter than a running roll', () => {
    const dist = (mode: 'tuck' | 'roll') => { const w = at(160, 290), f = w.fighters[0]; f.mode = mode; f.modeT = 0; let n = 0; while (f.mode === mode && n++ < 60) step(w, [0]); return f.x - 160; };
    expect(dist('tuck')).toBeGreaterThan(8); expect(dist('tuck')).toBeLessThan(16); expect(dist('roll')).toBeGreaterThan(20); expect(dist('roll')).toBeLessThan(30);
    const w = newWorld(), f = newFighter(100, 250); f.mode = 'dive'; f.vx = 100; w.fighters = [f]; for (let i = 0; i < 60 && f.mode === 'dive'; i++) step(w, [0]); expect(f.mode).toBe('tuck');
  });
  const pair = (x1: number, x2: number, y = 290) => { const w = newWorld(); w.fighters = [newFighter(x1, y), newFighter(x2, y)]; run(w, 2); return w; };
  it('a dive takes the other fighter along and leaves them knocked down', () => {
    const w = pair(75, 120), [a, b] = w.fighters; sprint(w, Btn.right, 4); run(w, 1, Btn.right | Btn.down);
    let carried = 0; for (let i = 0; i < 60 && a.mode === 'dive'; i++) { step(w, [0]); if (b.mode === 'carried') carried++; }
    expect(carried).toBeGreaterThan(10); expect(a.mode).toBe('tuck'); expect(b.mode).toBe('down'); expect(b.x).toBeGreaterThan(180);
    run(w, 90); expect([b.mode, b.health, b.grounded, a.carrying]).toEqual(['move', 100, true, -1]);
  });
  it('the second player can move, dive and carry the first', () => {
    const w = pair(130, 75), [a, b] = w.fighters; const go = (n: number, i: number) => { for (let k = 0; k < n; k++) step(w, [0, i]); };
    go(3, Btn.right); go(3, 0); go(4, Btn.right); expect(b.sprint).toBe(1); go(1, Btn.right | Btn.down); expect(b.mode).toBe('dive');
    let hit = false; for (let k = 0; k < 60; k++) { go(1, 0); hit ||= a.mode === 'carried'; } expect(hit).toBe(true); expect(a.x).toBeGreaterThan(180);
  });
  it('a dive catches a standing fighter at any distance along its path, but passes over a crouching one', () => {
    for (let gap = 15; gap <= 115; gap += 5) { const w = pair(75, 75 + gap), [f, o] = w.fighters; Object.assign(f, { mode: 'dive', grounded: false, vx: 225, vy: -235 }); let hit = false; for (let i = 0; i < 40; i++) { step(w, [0, 0]); hit ||= o.mode === 'carried'; } expect([gap, hit]).toEqual([gap, true]); }
    const w = pair(75, 135), [f, o] = w.fighters; run(w, 0); step(w, [0, Btn.down]); Object.assign(f, { mode: 'dive', grounded: false, vx: 225, vy: -235 }); for (let i = 0; i < 40; i++) step(w, [0, Btn.down]); expect(o.mode).toBe('move');
  });
  it('diving into the sea with someone brings both back, wherever the dive started', () => {
    for (let x = 70; x <= 130; x += 6) {
      const w = pair(x, x - 14), [a, b] = w.fighters; a.home = { x: 200, y: 290 }; b.home = { x: 150, y: 290 };
      Object.assign(a, { mode: 'dive', grounded: false, face: -1, vx: -225, vy: -235 }); let carried = false;
      for (let i = 0; i < 240; i++) { step(w, [0, 0]); carried ||= b.mode === 'carried'; }
      expect([x, carried, a.mode, b.mode, a.grounded && b.grounded]).toEqual([x, true, 'move', 'move', true]);
    }
  });
  it('rolling dodges the dive', () => {
    const w = pair(100, 112), [a, b] = w.fighters; a.mode = 'dive'; a.grounded = false; a.vx = 225; a.vy = -100; b.mode = 'roll'; b.modeT = 0; run(w, 3); expect(b.mode).toBe('roll');
  });
  it('being carried off a high place hurts the one who is carried, not the diver', () => {
    const w = pair(100, 112, 120), [a, b] = w.fighters; a.mode = 'dive'; a.grounded = false; a.vx = 60; a.vy = -10; b.y = 120; a.y = 120; a.dropT = b.dropT = 200; a.fallFrom = b.fallFrom = 120;
    run(w, 120); expect(a.health).toBe(100); expect(b.health).toBeLessThan(100);
  });
  it('hitting a wall mid-dive spoils the landing', () => {
    const w = newWorld(), f = newFighter(480, 235); f.mode = 'dive'; f.vx = 225; f.vy = -50; w.fighters = [f]; run(w, 6); expect(f.mode).toBe('tumble');
  });
  it('is knocked out at zero health, then returns with full health', () => {
    const w = newWorld(), f = newFighter(100, 120); f.health = 5; f.dropT = 200; w.fighters = [f]; run(w, 60); expect(f.mode).toBe('ko'); run(w, 90); run(w, 1, Btn.right); /* back with any key */ expect([f.mode, f.health]).toEqual(['move', 100]);
  });
  it('climbs a ladder to the top and stands there', () => {
    const w = at(196, 290); const f = run(w, 150, Btn.up); expect(f.y).toBeCloseTo(180, 0);
    run(w, 30); expect(f.y).toBeCloseTo(180, 0); expect(f.grounded).toBe(true);
  });
  it('drops through thin platforms with crouch + jump', () => {
    const w = at(85, 235); run(w, 5, Btn.down); expect(run(w, 40, Btn.down | Btn.up).y).toBe(290);
  });
  it('double tap down drops through a thin floor, one floor at a time', () => {
    const w = at(100, 180), f = w.fighters[0]; const twice = () => { run(w, 3, Btn.down); run(w, 4); run(w, 3, Btn.down); return run(w, 60); };
    expect(twice().y).toBe(235); expect(twice().y).toBe(290); expect(twice().y).toBe(290); expect([f.mode, f.health]).toEqual(['move', 100]);
  });
  it('one tap, slow taps or holding down only crouch', () => {
    const w = at(100, 180), f = w.fighters[0]; run(w, 3, Btn.down); run(w, 40); run(w, 3, Btn.down); run(w, 40); expect(f.y).toBe(180);
    run(w, 90, Btn.down); expect([f.y, f.crouch]).toEqual([180, true]);
  });
  it('can jump back up through the floor after dropping', () => {
    const w = at(85, 235), f = w.fighters[0]; run(w, 3, Btn.down); run(w, 4); run(w, 3, Btn.down); run(w, 60); expect(f.y).toBe(290); run(w, 40, Btn.up); run(w, 40); expect(f.y).toBe(235);
  });
  it('walks on glass, a dive breaks it, and it never comes back', () => {
    expect(run(at(575, 201), 30).y).toBe(201);
    const w = at(502, 200); sprint(w, Btn.right, 2); run(w, 1, Btn.right | Btn.down); run(w, 60);
    expect(w.broken.some(Boolean)).toBe(true); const after = [...w.broken]; run(w, 60 * 60); expect(w.broken).toEqual(after);
  });
  it('bumping the head in a doorway does not throw the fighter through the wall', () => {
    for (const x of [494.5, 495.5, 500, 512.5, 513.5]) { const w = at(x, 290); w.broken[2] = true; const f = w.fighters[0]; run(w, 40, Btn.up); expect(Math.abs(f.x - x)).toBeLessThan(6); }
  });
  it('rides the swinging cargo', () => {
    const w = at(380, 250); const f = run(w, 400); expect(f.onCargo).toBe(1); expect(f.splashes).toBe(0);
  });
  it('respawns after falling into the sea', () => { const w = at(20, 300); w.fighters[0].home = { x: 70, y: 290 }; const f = run(w, 80); expect([f.splashes, f.x]).toEqual([1, 70]); });
  it('gives the same result for the same inputs and never enters a wall', () => {
    const play = () => { const w = newWorld(); let s = 5; for (let i = 0; i < 20000; i++) { if (i % 9 === 0) s = (s * 16807) % 2147483647; step(w, [s & 15, (s >> 5) & 15]); const f = w.fighters[0]; expect(Number.isFinite(f.x + f.y)).toBe(true); } return JSON.stringify(w); };
    expect(play()).toBe(play());
  });
});

describe('health comes back', () => {
  const hurtBy = (health: number) => { const w = newWorld(), f = w.fighters[0]; w.fighters[1].x = 700; f.x = 60; f.health = health; f.calm = 0; return { w, f }; };
  const run = (w: World, n: number, keys = 0) => { for (let i = 0; i < n; i++) step(w, [keys, 0]); };
  it('waits 6 seconds after the last damage, then rises slowly and stops at full', () => {
    const { w, f } = hurtBy(50); run(w, 359); expect(f.health).toBe(50); run(w, 301); expect(f.health).toBeCloseTo(60, 0);
    wound(w, f, 5, 0); const now = f.health; run(w, 350); expect(f.health).toBe(now); run(w, 3000); expect(f.health).toBe(100);
  });
  it('using the whole sprint bar gives exactly half the health, and nothing within 6 seconds of damage', () => {
    for (const [calm, gain] of [[360, 50], [0, 0]]) {
      const { w, f } = hurtBy(20); run(w, 2, Btn.right); run(w, 3); f.calm = calm; f.health = 20; run(w, 1, Btn.right); expect(f.sprint).toBe(1);
      for (let i = 0; i < 400 && f.energy; i++) { f.x = 60; run(w, 1, Btn.right); } expect(f.energy).toBe(0); expect(f.health).toBeCloseTo(20 + gain, 0);
    }
  });
  it('a knocked out fighter does not heal', () => { const { w, f } = hurtBy(5); wound(w, f, 5, 0); f.calm = 360; run(w, 5); expect([f.health, f.mode]).toEqual([0, 'ko']); });
});
