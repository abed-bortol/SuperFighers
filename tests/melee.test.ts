import { describe, expect, it } from 'vitest';
import { packWorld, unpackWorld } from '../shared/protocol.ts';
import { Btn, escapeKeys, hurt, newFighter, newWorld, step, type World } from '../shared/sim.ts';

const { attack: F, block: G, left: L, right: R, up: U, down: D } = Btn;
const pair = (gap = 16, x = 150) => { const w = newWorld(); w.fighters = [newFighter(x, 290), { ...newFighter(x + gap, 290), face: -1 }]; run(w, 2); return w; };
const run = (w: World, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) step(w, [a, b]); };
const tap = (w: World, a: number, b = 0, rest = 12) => { run(w, 2, a, b); run(w, rest, a & ~F, b); };

describe('melee', () => {
  it('punch, punch, kick lands as one combo and knocks down', () => {
    const w = pair(), [, o] = w.fighters; tap(w, F); expect([o.health, o.mode]).toEqual([95, 'hurt']);
    tap(w, F); expect(o.health).toBe(89); tap(w, F); expect([o.health, o.mode]).toEqual([79, 'down']);
  });
  it('one press hits once, and holding the button does not repeat', () => { const w = pair(), o = w.fighters[1]; run(w, 90, F); expect(o.health).toBe(95); });
  it('F breaks glass in front, from both sides, but not out of reach or behind', () => {
    const at = (x: number, face: 1 | -1, key: number = F) => { const w = pair(16, 700), f = w.fighters[0]; w.props.forEach(p => { p.hp = 0; }); Object.assign(f, { x, y: 290, fallFrom: 290, face }); tap(w, key); return w.broken; };
    expect(at(490, 1)).toEqual([false, false, true]); expect(at(516, -1)[2]).toBe(true); expect(at(490, 1, D | F)[2]).toBe(false);
    expect(at(465, 1)[2]).toBe(false); expect(at(485, -1)[2]).toBe(false);
  });
  it('S + F on glass breaks the pane underfoot and drops you; a punch there does not', () => {
    const on = (x: number, key: number, y = 201) => { const w = pair(16, 700), f = w.fighters[0]; Object.assign(f, { x, y, fallFrom: y }); w.items = []; run(w, 5); tap(w, key, 0, 60); return w; };
    let w = on(570, F); expect(w.broken).toEqual([false, false, false]); expect(w.fighters[0].y).toBe(201);
    w = on(570, D | F); expect(w.broken).toEqual([true, false, false]); expect(w.fighters[0].y).toBe(290);
    w = on(590, D | F); expect(w.broken).toEqual([true, true, false]); expect(w.fighters[0].y).toBe(290); // across two panes
    w = on(530, D | F, 200); expect([w.broken[0], w.fighters[0].y]).toEqual([false, 200]); // on the solid roof beside it
  });
  it('a flying kick breaks the glass overhead', () => { const w = pair(16, 700), f = w.fighters[0]; Object.assign(f, { x: 580, y: 234, vy: -60, grounded: false }); tap(w, F); expect(w.broken[0]).toBe(true); });
  it('misses when out of reach or facing away', () => {
    let w = pair(40); tap(w, F); expect(w.fighters[1].health).toBe(100);
    w = pair(); w.fighters[0].face = -1; tap(w, F); expect(w.fighters[1].health).toBe(100);
  });
  it('crouching ducks punches, and there is no kick from down there', () => {
    let w = pair(); run(w, 3, 0, D); tap(w, F, D); expect(w.fighters[1].health).toBe(100);
    w = pair(); run(w, 3, D); tap(w, D | F); expect([w.fighters[0].mode, w.fighters[1].mode, w.fighters[1].health]).toEqual(['move', 'move', 100]);
  });
  it('a flying kick knocks down', () => { const w = pair(30), o = w.fighters[1]; run(w, 8, U | R); run(w, 14, 0); run(w, 2, F); run(w, 25); expect([o.health, o.mode]).toEqual([92, 'down']); });
  it('blocking stops hits from the front only, and uses the sprint bar', () => {
    let w = pair(), o = w.fighters[1]; run(w, 3, 0, G); tap(w, F, G); expect([o.health, o.mode, o.guarded]).toEqual([100, 'block', 1]); expect(o.energy).toBeCloseTo(87.5, 0);
    w = pair(); o = w.fighters[1]; o.face = 1; run(w, 3, 0, G); tap(w, F, G); expect(o.health).toBe(95);
  });
  it('a block breaks when the bar is empty', () => { const w = pair(), o = w.fighters[1]; o.energy = 5; run(w, 2, 0, G); o.energy = 5; tap(w, F, G); expect([o.mode, o.health]).toEqual(['hurt', 100]); });
  it('a grab beats a block, and the throw goes the way you choose', () => {
    for (const [dir, sign] of [[0, 1], [L, -1]] as const) {
      const w = pair(), [f, o] = w.fighters; run(w, 5, 0, G); run(w, 2, G); run(w, 12, G | F, G); expect([f.mode, o.mode]).toEqual(['hold', 'held']);
      run(w, 3); run(w, 3, dir); run(w, 2, F | dir); expect([o.mode, o.health]).toEqual(['down', 92]); const x = o.x; run(w, 20); expect(Math.sign(o.x - x)).toBe(sign);
    }
  });
  it('a grab lets go by itself, and when the holder is hit', () => {
    const w = pair(); w.fighters.push(newFighter(134, 290)); const [f, o] = w.fighters; run(w, 2, G); run(w, 12, G | F); expect(o.mode).toBe('held');
    step(w, [0, 0, F]); for (let i = 0; i < 8; i++) step(w, [0, 0, 0]); expect(f.mode).toBe('hurt'); expect(f.holding).toBe(-1); expect(o.mode).not.toBe('held');
    const v = pair(); run(v, 2, G); run(v, 12, G | F); run(v, 280); expect(v.fighters[1].mode).toBe('held'); run(v, 120); expect(v.fighters.map(q => q.mode)).toEqual(['move', 'move']); expect(v.fighters[1].health).toBe(100);
  });
  const lift = (x = 150) => { const w = pair(16, x); run(w, 2, G); run(w, 12, G | F); expect(w.fighters.map(q => q.mode)).toEqual(['hold', 'held']); run(w, 13); return w; };
  it('the holder walks around with the other one overhead, then puts them down unhurt', () => {
    const w = lift(), [f, o] = w.fighters; const x = f.x; run(w, 60, R); expect(f.x).toBeGreaterThan(x + 60); expect([o.x, o.y, o.mode]).toEqual([f.x, f.y - 26, 'held']); run(w, 30, L); expect(f.face).toBe(-1);
    run(w, 1, G); expect(o.mode).toBe('down'); run(w, 80); expect([o.mode, o.health, o.y]).toEqual(['move', 100, 290]); expect(o.x).toBeLessThan(f.x);
  });
  it('carrying someone works under a ceiling and off a ledge', () => {
    const w = lift(560), [f, o] = w.fighters; run(w, 110, R); expect(o.mode).toBe('held'); expect(o.y).toBeGreaterThan(210);
    const v = lift(150), [g, p] = v.fighters; v.props.forEach(q => { q.hp = 0; }); Object.assign(g, { x: 205, y: 180, fallFrom: 180 }); run(v, 60, R); run(v, 40); expect(g.y).toBe(290); expect(p.mode).toBe('held');
  });
  it('the shown keys in order hit the holder and set the other one free', () => {
    const lengths = new Set<number>();
    for (let k = 0; k < 40; k++) {
      const w = lift(), [f, o] = w.fighters; if (k) { o.code = 0; w.tick += k * 31; run(w, 14); } const keys = escapeKeys(o.code); lengths.add(keys.length); expect(keys.every((q, i) => q !== keys[i + 1])).toBe(true);
      run(w, 70); // long after they disappeared
      for (const q of keys) { expect(o.mode).toBe('held'); run(w, 2, 0, q); run(w, 2); }
      expect([f.mode, f.health, f.holding, o.health]).toEqual(['hurt', 92, -1, 100]); expect(o.mode).toBe('move'); run(w, 60); expect(o.y).toBe(290);
    }
    expect([...lengths]).toEqual([2]);
  });
  it('a wrong key brings up new ones, and keys already down do not count', () => {
    const w = lift(), o = w.fighters[1], old = o.code, wrong = [L, R, U, D, F, G].find(q => q !== escapeKeys(old)[0])!; run(w, 2, 0, wrong); expect(o.codeN).toBe(0); expect(o.code).not.toBe(old); expect(o.codeT).toBeLessThan(5); expect(o.mode).toBe('held');
    const v = pair(); run(v, 2, G, L); run(v, 60, G | F, L); expect([v.fighters[1].mode, v.fighters[1].codeN]).toEqual(['held', 0]); expect(v.fighters[1].codeT).toBeGreaterThan(30);
  });
  it('rolling dodges, and nobody can be hit just after getting up', () => {
    const w = pair(), o = w.fighters[1]; o.mode = 'roll'; o.modeT = 0; o.face = 1; run(w, 6, F); expect(o.health).toBe(100);
    const v = pair(), q = v.fighters[1]; q.safeT = 30; tap(v, F); expect(q.health).toBe(100);
  });
  it('F knocks a gun out of the hand, and it is gone', () => {
    const H = Btn.shoot, hit = (before: (w: World) => void, key = 0) => { const w = pair(), o = w.fighters[1]; w.items = []; Object.assign(o, { gun: 8, ammo: 20 }); before(w); run(w, 12, F, key); expect(w.items).toHaveLength(0); return o; };
    const o = hit(w => run(w, 5, 0, H), H); expect([o.gun, o.ammo, o.health, o.mode]).toEqual([0, 0, 95, 'hurt']); // while aiming
    expect(hit(() => {}).gun).toBe(8); // put away: kept
    expect(hit(w => run(w, 4, 0, G), G).gun).toBe(8); // a blocked punch
    expect(hit(w => { Object.assign(w.fighters[1], { gun: 3, ammo: 5, aimT: 1 }); }).gun).toBe(3); // some time after a shot: put away again
    const w = pair(), q = w.fighters[1]; w.items = []; Object.assign(q, { gun: 5, ammo: 5, health: 4 }); run(w, 5, 0, H); run(w, 12, F, H); expect([q.mode, q.gun]).toEqual(['ko', 0]); expect(w.items).toHaveLength(0);
  });
  it('two punches at the same moment both land', () => { const w = pair(); run(w, 8, F, F); expect(w.fighters.map(f => f.health)).toEqual([95, 95]); });
  it('knocks out at zero health and returns', () => { const w = pair(), o = w.fighters[1]; o.health = 4; tap(w, F); expect(o.mode).toBe('ko'); run(w, 120); expect(o.mode).toBe('ko'); run(w, 390); /* lies there for a while */ expect([o.mode, o.health]).toEqual(['move', 100]); });
  it('random fighting never leaves anyone stuck, and survives the network format', () => {
    let s = 9; const rnd = () => (s = (s * 16807) % 2147483647), w = newWorld(); w.fighters = [0, 1, 2, 3].map(i => newFighter(100 + i * 25, 290));
    const stuck = [0, 0, 0, 0]; let keys = [0, 0, 0, 0], hits = 0, holds = 0, back = w;
    for (let i = 0; i < 40000; i++) {
      if (i % 7 === 0) keys = keys.map(() => rnd() & 63); const hp = w.fighters.map(f => f.health); step(w, keys);
      w.fighters.forEach((f, j) => { if (f.health < hp[j]) hits++; if (f.mode === 'hold') holds++; stuck[j] = ['held', 'carried', 'hold', 'hurt', 'attack', 'grab'].includes(f.mode) ? stuck[j] + 1 : 0; expect(stuck[j]).toBeLessThan(420); expect(Number.isFinite(f.x + f.y + f.health + f.energy)).toBe(true); });
      if (i % 500 === 0) { back = unpackWorld(JSON.parse(JSON.stringify(packWorld(w)))); w.fighters.forEach((f, j) => { expect(back.fighters[j].mode).toBe(f.mode); expect(back.fighters[j].holding).toBe(f.holding); expect(back.fighters[j].strike).toBe(f.strike); }); }
    }
    expect(hits).toBeGreaterThan(50); expect(holds).toBeGreaterThan(20);
  });
});
describe('landing', () => {
  it('a body thrown to the floor stops almost at once instead of sliding', () => {
    for (const [vx, vy] of [[240, -130], [170, -150], [200, -150], [80, -300]]) { const w = pair(30), o = w.fighters[0]; run(w, 5); hurt(w, o, 5, 1, { x: vx, y: vy }); let n = 0; while (!o.grounded && n++ < 90) run(w, 1); const at = o.x; run(w, 45); expect(o.x - at, `${vx}`).toBeLessThan(15); }
  });
});
