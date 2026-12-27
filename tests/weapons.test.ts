import { describe, expect, it } from 'vitest';
import { explode } from '../shared/arms.ts';
import { PROPS, SPOTS } from '../shared/map.ts';
import { packWorld, unpackWorld } from '../shared/protocol.ts';
import { Btn, newFighter, newWorld, step, type World } from '../shared/sim.ts';
import { DEPTH, FLARE, GUNS, HARPOON, HORN, RIVET, STEAM } from '../shared/weapons.ts';

const { shoot: H, toss: J, left: L, right: R, up: U, down: D, block: G, attack: F } = Btn;
const pair = (gap = 60, gun = FLARE, x = 100) => { const w = newWorld(); w.items = w.items.map(q => ({ ...q, t: 1e9 })); w.fighters = [{ ...newFighter(x, 290), gun, ammo: GUNS[gun]!.ammo }, { ...newFighter(x + gap, 290), face: -1 }]; run(w, 2); return w; };
const run = (w: World, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) step(w, [a, b]); };
const tap = (w: World, a: number = H, rest = 30) => { run(w, 3, a); run(w, rest, a & ~(H | J)); };
const drum = PROPS.findIndex(p => p.drum && p.x === 290), roof = PROPS.findIndex(p => p.y === 144);

describe('guns', () => {
  it('flare: hits, burns, and uses one shot per press', () => { const w = pair(), [f, o] = w.fighters; tap(w); expect(o.health).toBeLessThanOrEqual(90); expect(o.burn).toBeGreaterThan(0); expect(f.ammo).toBe(7); run(w, 120); expect(o.health).toBe(82); expect(o.burn).toBe(0); });
  it('rivet gun keeps firing while held and stops when empty', () => { const w = pair(120, RIVET), [f, o] = w.fighters; run(w, 60, H); expect(f.ammo).toBe(30); expect(o.health).toBeLessThan(80); w.fighters[1].safeT = 1e6; run(w, 400, H); expect(f.ammo).toBe(0); expect(f.mode).toBe('move'); });
  it('scatter horn throws people back when close, and does nothing far away', () => {
    let w = pair(25, HORN); tap(w, H, 1); expect(w.fighters[1].mode).toBe('down'); expect(w.fighters[1].health).toBeLessThan(85);
    w = pair(110, HORN); tap(w); expect(w.fighters[1].health).toBe(100);
  });
  it('harpoon drags its target and pins it to a wall', () => {
    const w = pair(40, HARPOON, 590), o = w.fighters[1]; o.x = 640; tap(w, H, 14); expect([o.mode, o.health]).toEqual(['pinned', 72]); expect(o.x).toBeCloseTo(667, 0);
    run(w, 70); expect(o.mode).toBe('down'); run(w, 90); expect(o.mode).toBe('move');
  });
  it('steam cutter burns through health up close and puts out fires', () => {
    const w = pair(30, STEAM), o = w.fighters[1]; w.fires.push({ x: 125, y: 290, t: 300 }); run(w, 30, H); expect(o.health).toBeLessThan(92); expect(w.fires).toHaveLength(0);
    const v = pair(80, STEAM); run(v, 30, H); expect(v.fighters[1].health).toBe(100);
  });
  it('depth charger explodes on contact', () => { const w = pair(110, DEPTH), o = w.fighters[1]; tap(w, H, 60); expect(o.health).toBeLessThan(75); });
  it('aims up, diagonally, and low from a crouch; a quick tap stays straight', () => {
    const at = (keys: number, hold = 14) => { const w = pair(300, HARPOON, 130), f = w.fighters[0]; run(w, hold, H | keys); step(w, [keys, 0]); const s = w.shots[0]; return [Math.sign(Math.round(s.vx / 50)), Math.sign(Math.round(s.vy / 50)), f.crouch]; };
    expect(at(U)).toEqual([0, -1, false]); expect(at(U | R)).toEqual([1, -1, false]); expect(at(U | L)).toEqual([-1, -1, false]); expect(at(D)).toEqual([1, 0, true]); expect(at(R)).toEqual([1, 0, false]);
    const w = pair(300, HARPOON, 130); run(w, 5, U); run(w, 3, U | H); step(w, [U, 0]); expect(Math.abs(w.shots[0].vy)).toBeLessThan(5);
  });
  it('rolling dodges bullets, crouching ducks them, blocking cancels aiming', () => {
    let w = pair(60, HARPOON); w.fighters[1].safeT = 0; run(w, 3, 0, D); run(w, 3, H, D); run(w, 20, 0, D); expect(w.fighters[1].health).toBe(100);
    w = pair(60, HARPOON); const o = w.fighters[1]; o.mode = 'roll'; o.modeT = 0; o.face = 1; run(w, 2, H); run(w, 12); expect(o.health).toBe(100);
    w = pair(60, HARPOON); run(w, 10, H); run(w, 3, H | G); expect(w.shots).toHaveLength(0); expect(w.fighters[0].ammo).toBe(5);
  });
  it('waits between shots', () => { const w = pair(200, HARPOON), f = w.fighters[0]; tap(w, H, 3); tap(w, H, 3); tap(w, H, 3); expect(f.ammo).toBe(4); run(w, 60); tap(w, H, 3); expect(f.ammo).toBe(3); });
});

describe('throwables', () => {
  const armed = (can: number, gap = 60) => { const w = pair(gap); w.fighters[0].can = can; w.fighters[0].cans = 2; return w; };
  it('holding longer throws further', () => { const far = (n: number) => { const w = armed(1, 600); run(w, n, J); run(w, 60); return w.shots[0].x; }; expect(far(30)).toBeGreaterThan(far(3) + 40); });
  it('a fuse can explodes after a while', () => { const w = armed(1, 50); tap(w, J, 80); expect(w.fighters[1].health).toBe(100); run(w, 40); expect(w.fighters[1].health).toBeLessThan(90); expect(w.fighters[0].cans).toBe(1); });
  it('a tar charge sticks to a fighter and goes along', () => { const w = armed(2, 40), o = w.fighters[1]; run(w, 20, J | D); run(w, 12, D); expect(w.shots[0].stuck).toBe(1); run(w, 30, 0, R); expect(Math.abs(w.shots[0].x - o.x)).toBeLessThan(9); run(w, 80); expect(o.health).toBeLessThan(65); });
  it('an oil bottle leaves fire that burns whoever stands in it; rolling puts it out', () => {
    const w = armed(3, 60), o = w.fighters[1]; run(w, 12, J); run(w, 70); expect(w.fires.length).toBeGreaterThan(2); expect(o.burn).toBeGreaterThan(0); o.mode = 'roll'; o.modeT = 0; w.fires = []; run(w, 2); expect(o.burn).toBe(0);
  });
});

describe('the room', () => {
  it('a drum lights, explodes, sets fire around it, and stays gone', () => {
    const w = pair(40, FLARE, 230); w.fighters[1].x = 305; w.fighters[1].safeT = 0; w.fighters[0].x = 262; w.fighters[0].safeT = 1e6; w.fighters[1].safeT = 0;
    run(w, 3, H); run(w, 8); expect(w.props[drum].hp).toBe(0); run(w, 40); expect(w.fires.length).toBeGreaterThan(1); expect(w.fighters[1].health).toBeLessThan(70); run(w, 900); expect(w.props[drum]).toMatchObject({ hp: 0, fuse: 0 });
  });
  it('shooting while standing in front of a drum does not hit that drum', () => { const w = pair(100, FLARE, 295); tap(w, H, 20); expect(w.props[drum].hp).toBeGreaterThan(0); });
  it('drums set each other off, and fire reaches a drum', () => {
    const w = pair(); explode(w, 1, -1, 690, 280, 30, 0, true); run(w, 30); expect(w.props.filter((p, i) => PROPS[i].drum && p.hp > 0)).toHaveLength(1);
    const v = pair(); v.fires.push({ x: 288, y: 290, t: 300 }); run(v, 140); expect(v.props[drum].hp).toBe(0);
  });
  it('walls protect from an explosion', () => { const w = pair(); w.fighters[1].x = 690; explode(w, 1, -1, 660, 280, 60, 40, true); expect(w.fighters[1].health).toBe(100); });
  it('crates break, drop what is inside, and the one on top falls', () => {
    const w = pair(), y = w.props[roof].y; expect(PROPS[0].loot).toBe(7); w.props[0].hp = 1; w.props[1].hp = 0; Object.assign(w.fighters[0], { x: 30, y: 60 }); explode(w, 1, -1, 40, 176, 14, 0, true); run(w, 40);
    expect(w.props[0].hp).toBe(0); expect(w.items.slice(SPOTS.length).map(q => q.kind)).toContain(7); expect(w.props[roof].y).toBeGreaterThan(y + 10);
  });
  it('fists break a crate', () => { const w = pair(); Object.assign(w.fighters[0], { x: 90, y: 180, face: -1 }); for (let i = 0; i < 6; i++) { run(w, 2, F); run(w, 13); } expect(w.props[1].hp).toBe(0); });
});

describe('pickups', () => {
  const room = () => { const w = pair(); w.items = newWorld().items; return w; };
  it('better guns replace the flare pistol by walking over them, and come back later', () => {
    const w = room(), f = w.fighters[0]; f.x = SPOTS[0].x; run(w, 1); expect([f.gun, f.ammo]).toEqual([RIVET, 40]); expect(w.items[0].t).toBeGreaterThan(0); f.x = 100; run(w, 605); expect(w.items[0]).toMatchObject({ t: 0, kind: 5 });
  });
  it('with a gun in hand, only pressing down swaps, and the old one stays on the floor', () => {
    const w = room(), f = w.fighters[0]; Object.assign(f, { gun: HORN, ammo: 2, x: SPOTS[0].x }); run(w, 5); expect(f.gun).toBe(HORN); run(w, 2, D); expect(f.gun).toBe(RIVET); expect(w.items.at(-1)).toMatchObject({ kind: HORN, n: 2 }); run(w, 5); expect(f.gun).toBe(RIVET);
  });
  it('the wrench hits harder and wears out', () => { const w = pair(16), [f, o] = w.fighters; f.tool = 1; run(w, 2, F); run(w, 12); expect(o.health).toBe(89); expect(f.tool).toBe(0); });
  it('a knocked out fighter drops their gun and returns with a flare pistol', () => { const w = pair(16, HORN), o = w.fighters[1]; Object.assign(o, { gun: STEAM, ammo: 50, health: 3, home: { x: 160, y: 290 } }); run(w, 2, F); run(w, 10); expect(w.items.at(-1)).toMatchObject({ kind: STEAM, n: 50 }); run(w, 100); expect([o.gun, o.ammo]).toEqual([FLARE, 8]); });
});

it('predicting only yourself fires the same shots as the server', () => {
  for (const gun of [FLARE, RIVET, HARPOON, DEPTH]) {
    const a = pair(400, gun), b = structuredClone(a), me = new Set([0]);
    for (let i = 0; i < 50; i++) { const k = i % 25 < 12 ? H | R : 0; step(a, [k, 0]); step(b, [k, 0], undefined, me); }
    expect(b.shots.map(s => [s.id, s.x, s.y])).toEqual(a.shots.map(s => [s.id, s.x, s.y])); expect(b.fighters[0].ammo).toBe(a.fighters[0].ammo);
  }
});
it('random fighting with every button never breaks, and survives the network format', () => {
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647), w = newWorld(); w.fighters = [100, 150, 200, 480, 560, 640].map(x => newFighter(x, 290));
  const stuck = w.fighters.map(() => 0); let keys = stuck.map(() => 0), booms = 0, picked = new Set<number>(), most = 0;
  for (let i = 0; i < 40000; i++) {
    if (i % 9 === 0) keys = keys.map(() => rnd() & rnd() & 255); if (i % 6000 === 5999) Object.assign(w.props, newWorld().props); step(w, keys); booms += w.booms.filter(b => b.t === 20).length;
    w.fighters.forEach((f, j) => { picked.add(f.gun); if (!Number.isFinite(f.x + f.y + f.health + f.vx + f.vy) || f.health < 0 || f.ammo < 0 || f.cans < 0 || (f.health === 0 && f.mode !== 'ko')) throw new Error(JSON.stringify(f)); stuck[j] = ['skewer', 'pinned', 'held', 'carried', 'down', 'ko'].includes(f.mode) ? stuck[j] + 1 : 0; if (stuck[j] > 700) throw new Error('stuck ' + JSON.stringify(f)); });
    if (i % 400 === 0) { const m = JSON.stringify(packWorld(w)); most = Math.max(most, m.length); const back = unpackWorld(JSON.parse(m)); expect(back.shots.length).toBe(w.shots.length); expect(back.props.map(p => p.hp)).toEqual(w.props.map(p => p.hp)); expect(back.fighters[0].gun).toBe(w.fighters[0].gun); }
  }
  console.log('explosions', booms, 'guns used', [...picked].sort().join(), 'largest message', most); expect(booms).toBeGreaterThan(10); expect(picked.size).toBeGreaterThan(5);
});
