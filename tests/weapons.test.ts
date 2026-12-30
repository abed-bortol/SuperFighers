import { describe, expect, it } from 'vitest';
import { HELD, burnedOut, inPieces, flyDrop, itemNear, spurt, mapOf, explode, loadAt } from '../shared/arms.ts';
import { MAPS, PROPS, SPOTS, cargo } from '../shared/map.ts';
import { FIGHT, newMatch, seaOf } from '../shared/match.ts';
import { packWorld, unpackWorld } from '../shared/protocol.ts';
import { Btn, hurt, newFighter, newWorld, step, type World } from '../shared/sim.ts';
import { S_ROCKET, BLINKS, LIES, NEXT, TOOL, anything, BANDAGE, FLAMER, GUNS, MAGNUM, MEDKIT, PISTOL, RIFLE, RPG, SHOTGUN, SMG, SNIPER } from '../shared/weapons.ts';

const { shoot: H, toss: J, left: L, right: R, up: U, down: D, block: G, attack: F } = Btn;
const pair = (gap = 60, gun = PISTOL, x = 100) => { const w = newWorld(); w.items = w.items.map(q => ({ ...q, t: 1e9 })); w.fighters = [{ ...newFighter(x, 290), gun, ammo: GUNS[gun]!.ammo }, { ...newFighter(x + gap, 290), face: -1 }]; run(w, 2); return w; };
const run = (w: World, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) step(w, [a, b]); };
const tap = (w: World, a: number = H, rest = 30) => { run(w, 3, a); run(w, rest, a & ~(H | J)); };
const drum = PROPS.findIndex(p => p.drum && p.x === 290), roof = PROPS.findIndex(p => p.y === 144);

describe('guns', () => {
  it('nothing fires while the button is held; letting go fires once', () => { const w = pair(), [f, o] = w.fighters; run(w, 90, H); expect([f.ammo, w.shots.length, f.mode]).toEqual([15, 0, 'aim']); run(w, 30); expect([f.ammo, o.health, f.mode]).toEqual([14, 93, 'move']); });
  it('no gun hurts someone in a dive, but an explosion does', () => {
    for (const gun of [PISTOL, SMG, MAGNUM, SHOTGUN, SNIPER, RIFLE, FLAMER, RPG]) for (const mode of ['move', 'dive'] as const) {
      const w = pair(gun === FLAMER ? 26 : 60, gun), o = w.fighters[1]; run(w, 5, H); let low = 100;
      for (let i = 0; i < 26; i++) { if (mode === 'dive' && o.mode !== 'ko') Object.assign(o, { mode, modeT: 0, x: gun === FLAMER ? 126 : 160, y: 279, vx: 0, vy: 0, burn: 0 }); step(w, [0, 0]); low = Math.min(low, o.mode === 'ride' ? 0 : o.health); } // a rocket takes them along before it explodes
      if (mode === 'dive') expect(low, GUNS[gun]!.name).toBe(100); else expect(low, GUNS[gun]!.name).toBeLessThan(100);
    }
    const w = pair(), o = w.fighters[1]; Object.assign(o, { mode: 'dive', y: 270 }); explode(w, 1, 0, o.x, 280, 40, 40, true); expect(o.health).toBeLessThan(100);
  });
  it('W and S move the aim smoothly, and the shot goes where it points', () => {
    const w = pair(300, SNIPER, 130), f = w.fighters[0]; run(w, 5, H); run(w, 10, H | U); expect(f.aim).toBe(20); run(w, 5, H); expect(f.aim).toBe(20); run(w, 25, H | D); expect(f.aim).toBe(-30); run(w, 200, H | U); expect(f.aim).toBe(90);
    run(w, 25, H | D); expect(f.aim).toBe(40); step(w, [0, 0]); const s = w.shots[0]; expect(Math.atan2(-s.vy, s.vx) * 180 / Math.PI).toBeCloseTo(40, 3); expect(f.y).toBe(290);
  });
  it('clicking again within half a second keeps the aim; later it is straight ahead again', () => {
    const second = (gun: number, wait: number, between = 0) => { const w = pair(500, gun, 130), f = w.fighters[0]; w.fighters[1].safeT = 1e6; run(w, 3, H); run(w, 15, H | U); step(w, [0, 0]); expect(f.aim).toBe(30); const n = f.ammo; run(w, wait - 1, between); run(w, 2, H); const aim = f.aim; run(w, 2); expect(f.ammo).toBe(n - 1); return aim; };
    expect([18, 25, 29].map(n => second(PISTOL, n))).toEqual([30, 30, 30]); expect([32, 60].map(n => second(PISTOL, n))).toEqual([0, 0]);
    expect([80, 100].map(n => second(SNIPER, n))).toEqual([30, 30]); expect(second(SNIPER, 105)).toBe(0); // from when it can fire again
    const w = pair(500, PISTOL, 130), f = w.fighters[0]; run(w, 3, H); run(w, 15, H | U); for (let i = 0; i < 6; i++) { run(w, 17); run(w, 3, H); expect(f.aim).toBe(30); } // several in a row
    run(w, 5, H | D); expect(f.aim).toBe(20); step(w, [0, 0]); run(w, 17); run(w, 2, H); expect(f.aim).toBe(20); // moved a little, kept again
  });
  it('shoots from a ladder with one hand, hanging still, and climbs on afterwards', () => {
    const on = (gun = PISTOL) => { const w = pair(500, gun, 196), f = w.fighters[0]; run(w, 40, U); expect(f.mode).toBe('climb'); return w; };
    const w = on(), f = w.fighters[0], y = f.y; run(w, 20, H); expect([f.mode, f.perch, f.y, f.x]).toEqual(['aim', 1, y, 196]); expect(w.shots).toHaveLength(0);
    run(w, 10, H | U); expect([f.aim, f.y]).toEqual([20, y]); run(w, 3, H | L); expect(f.face).toBe(-1); step(w, [L, 0]); expect([f.mode, f.ammo, f.y, f.x]).toEqual(['climb', 14, y, 196]); expect(w.shots[0].vx).toBeLessThan(0); expect(w.shots[0].vy).toBeLessThan(0);
    run(w, 15); run(w, 3, H); expect(f.aim).toBe(20); run(w, 2); expect(f.ammo).toBe(13); run(w, 20, U); expect(f.y).toBeLessThan(y - 10); expect(f.mode).toBe('climb');
    run(w, 5, H); run(w, 2, H | G); run(w, 1); expect([f.mode, f.ammo]).toEqual(['climb', 13]); run(w, 2, R); expect(f.mode).toBe('move'); run(w, 60); run(w, 5, H); expect([f.mode, f.perch]).toEqual(['aim', 0]);
    const v = on(SMG), g = v.fighters[0], at = g.y; tap(v, H, 45); expect([g.ammo, g.mode, g.y]).toEqual([19, 'climb', at]);
    const s = on(SHOTGUN), k = s.fighters[0]; k.ammo = 1; tap(s, H, 5); expect([k.gun, k.mode]).toEqual([0, 'climb']); tap(s, H, 5); expect(k.mode).toBe('climb');
  });
  it('cancelling lasts until the button is let go, on the floor and in the air', () => {
    for (const key of [H, J]) for (const air of [false, true]) {
      const w = pair(500), f = w.fighters[0]; if (air) Object.assign(f, { y: 200, grounded: false }); run(w, 3, key); run(w, 2, key | G); run(w, 20, key); run(w, 15); expect([f.ammo, f.cans, f.mode]).toEqual([15, 3, 'move']);
      run(w, 3, key); run(w, 5); expect(f.ammo + f.cans).toBe(17);
    }
  });
  it('A and D turn around and keep the angle', () => { const w = pair(300, SNIPER, 130), f = w.fighters[0]; run(w, 12, H | U); run(w, 20, H | L); expect([f.face, f.aim]).toEqual([-1, 24]); step(w, [0, 0]); expect(w.shots[0].vx).toBeLessThan(0); expect(w.shots[0].vy).toBeLessThan(0); });
  it('a quick tap goes straight ahead, even while jumping or crouching', () => {
    const w = pair(300, SNIPER, 130); run(w, 5, U); run(w, 4, U | H); step(w, [U, 0]); expect(Math.abs(w.shots[0].vy)).toBe(0);
    const v = pair(300, SNIPER, 130); run(v, 5, D); run(v, 4, D | H); expect(v.fighters[0].crouch).toBe(true); step(v, [D, 0]); expect(Math.abs(v.shots[0].vy)).toBe(0); expect(v.shots[0].y).toBe(282);
  });
  it('block cancels without firing', () => { const w = pair(); run(w, 10, H); run(w, 3, H | G); expect([w.shots.length, w.fighters[0].ammo]).toEqual([0, 15]); });
  it('the SMG fires a burst of six after letting go', () => { const w = pair(80, SMG), [f, o] = w.fighters; run(w, 20, H); expect(f.ammo).toBe(25); run(w, 60); expect(f.ammo).toBe(19); expect(o.health).toBeLessThan(85); expect(f.mode).toBe('move'); });
  it('sniper and magnum: head, body and legs do different damage', () => {
    const at = (gun: number, up: number) => { const w = pair(60, gun), o = w.fighters[1]; tap(w, H, 1); w.shots[0].y = o.y - up; w.shots[0].vy = 0; run(w, 12); return 100 - o.health; };
    expect([22, 14, 4].map(u => at(SNIPER, u))).toEqual([100, 50, 30]); expect([22, 14, 4].map(u => at(MAGNUM, u))).toEqual([40, 30, 20]); expect([22, 14, 4].map(u => at(PISTOL, u))).toEqual([7, 7, 7]);
  });
  it('a sniper shot aimed at the head kills', () => { const w = pair(60, SNIPER), o = w.fighters[1]; run(w, 3, H); run(w, 3, H | U); run(w, 12); expect([o.mode, o.health]).toEqual(['ko', 0]); });
  it('hits needed to knock out: pistol 15, SMG 30, assault rifle 24, shotgun 5', () => {
    const need = (gun: number) => { const w = pair(30, gun), [f, o] = w.fighters; let shots = 0; for (let i = 0; i < 9000 && o.mode !== 'ko'; i++) { const before = f.ammo; step(w, [i % 3 ? H : 0, 0]); shots += before - f.ammo; f.ammo = 30; f.x = 100; f.vx = 0; f.aim = 0; if (!o.health) break; o.x = 130; o.vx = 0; if (o.mode === 'down') { o.mode = 'move'; o.y = 290; o.vy = 0; } o.safeT = 0; } return Math.ceil(shots - w.shots.filter(s => s.owner === 0).length / (gun === SHOTGUN ? 7 : 1)); }; // without those still in the air
    expect([PISTOL, SMG, RIFLE, SHOTGUN].map(need)).toEqual([15, 30, 24, 5]);
  });
  it('slow guns need time between shots', () => { for (const gun of [MAGNUM, SNIPER]) { const w = pair(200, gun), f = w.fighters[0]; tap(w, H, 3); tap(w, H, 3); expect(f.ammo).toBe(GUNS[gun]!.ammo - 1); run(w, 75); tap(w, H, 3); expect(f.ammo).toBe(GUNS[gun]!.ammo - 2); } });
  it('the shotgun knocks down when close, only stings from afar, and has a limit', () => {
    let w = pair(30, SHOTGUN); tap(w, H, 14); expect(w.fighters[1].mode).toBe('down'); expect(w.fighters[1].health).toBe(79);
    w = pair(105, SHOTGUN); tap(w); expect(w.fighters[1].mode).toBe('move'); expect(w.fighters[1].health).toBeGreaterThan(60); expect(w.fighters[1].health).toBeLessThan(100);
    w = pair(170, SHOTGUN); tap(w); expect(w.fighters[1].health).toBe(100);
  });
  it('an RPG rocket explodes on a wall', () => { const v = pair(30, RPG, 590); v.fighters[1].x = 520; tap(v, H, 40); expect(v.shots).toHaveLength(0); expect(v.fighters[0]).toMatchObject({ health: 100, ammo: 2 }); });
  it('a rocket carries the fighter it hits until it crashes, and then kills them', () => {
    const w = pair(50, RPG, 510), [f, o] = w.fighters; w.broken[2] = true; tap(w, H, 14); expect([o.mode, o.health]).toEqual(['ride', 100]); const x = o.x; run(w, 10); expect(o.x).toBeGreaterThan(x + 25);
    run(w, 40); expect(o.mode).toBe('ko'); expect(f.mode).toBe('move'); run(w, 130); expect([o.mode, o.health]).toEqual(['move', 100]);
  });
  it('the rider can turn the rocket around into the shooter, and both go down', () => {
    const w = pair(60, RPG, 230), [f, o] = w.fighters; w.props.forEach(p => { p.hp = 0; }); f.x = 330; f.y = 100; f.home = { x: 70, y: 290 }; let both = false;
    f.x = 200; f.y = 180; o.x = 130; o.y = 180; f.face = -1; tap(w, H, 0); // on the roof, shooting left
    for (let i = 0; i < 400 && !both; i++) { const s = w.shots[0]; let b = 0; if (o.mode === 'ride' && s) { let d = Math.atan2(f.y - 14 - s.y, f.x - s.x) - Math.atan2(s.vy, s.vx); d = Math.atan2(Math.sin(d), Math.cos(d)); b = i < 60 ? R : Math.abs(d) < .06 ? 0 : d > 0 ? R : L; } step(w, [0, b]); both = f.mode === 'ko' && o.mode === 'ko'; }
    expect(both).toBe(true);
  });
  it('a rocket that lands right beside the shooter takes them too, but not someone further away', () => {
    const land = (gap: number) => { const w = pair(60, RPG, 100), [f, o] = w.fighters; tap(w, H, 18); expect(o.mode).toBe('ride'); const s = w.shots[0]; s.t = 200; s.x = f.x + gap; s.y = 270; s.vx = 0; s.vy = 200; run(w, 12); expect(o.mode).toBe('ko'); return f; };
    expect(land(18).mode).toBe('ko'); expect(land(40).health).toBeGreaterThan(40);
  });
  it('a ridden rocket passes thin floors both ways and breaks through glass, but explodes on solid things', () => {
    const fly = (x: number, y: number, vx: number, vy: number, n: number) => { const w = pair(60, RPG, 100), o = w.fighters[1]; Object.assign(w.fighters[0], { x: 20, y: 60 }); w.props.forEach(p => { p.hp = 0; }); Object.assign(o, { mode: 'ride', x, y }); w.shots = [{ id: 1, owner: 0, kind: 4, x, y, vx, vy, t: 400, stuck: 1, ox: 0, oy: 0 }]; for (let i = 0; i < n; i++) { w.fighters[0].y = 60; w.fighters[0].vy = 0; step(w, [0, 0]); } return { w, o, s: w.shots[0] }; };
    let r = fly(130, 270, 0, -210, 50); expect(r.o.mode).toBe('ride'); expect(r.s.y).toBeLessThan(120); // up through the roof
    r = fly(130, 100, 0, 210, 40); expect(r.o.mode).toBe('ride'); expect(r.s.y).toBeGreaterThan(200); // and down again
    r = fly(570, 150, 0, 210, 25); expect(r.o.mode).toBe('ride'); expect(r.w.broken[0]).toBe(true); expect(r.s.y).toBeGreaterThan(215);
    r = fly(480, 275, 210, 0, 20); expect(r.o.mode).toBe('ride'); expect(r.w.broken[2]).toBe(true);
    r = fly(130, 100, 0, 210, 70); expect(r.o.mode).toBe('ko'); expect(r.w.shots).toHaveLength(0); // the deck is solid
    r = fly(530, 150, 0, 210, 25); expect(r.o.mode).toBe('ko'); // so is the cabin roof
  });
  it('a direct hit on any fighter explodes and takes them too, wherever it touches them', () => {
    for (const target of [0, 2]) for (const from of ['left', 'right', 'above'] as const) for (const up of [3, 12, 24]) {
      const w = pair(60, RPG, 100), o = w.fighters[1]; w.fighters.push(newFighter(170, 290)); const q = w.fighters[target], far = w.fighters[2 - target]; q.x = 130; far.x = 230; run(w, 2);
      const [x, y, vx, vy] = from === 'above' ? [130 + up / 4, 230, 0, 210] : [from === 'left' ? 90 : 170, 290 - up, from === 'left' ? 210 : -210, 0];
      Object.assign(o, { mode: 'ride' }); w.shots = [{ id: 1, owner: 0, kind: 4, x, y, vx, vy, t: 400, stuck: 1, ox: 0, oy: 0 }]; for (let i = 0; i < 25; i++) step(w, [0, 0, 0]);
      expect([target, from, up, o.mode, q.mode, far.health]).toEqual([target, from, up, 'ko', 'ko', 100]);
    }
  });
  it('a rocket leaves only pieces of whoever it kills, and nothing else does', () => {
    const w = pair(80, RPG), [, o] = w.fighters; tap(w, H, 10); let rode = false; for (let i = 0; i < 400 && o.mode !== 'ko'; i++) { run(w, 1); rode ||= o.mode === 'ride'; } expect([rode, o.mode, inPieces(w, 1), burnedOut(o)]).toEqual([true, 'ko', true, false]);
    const q = unpackWorld(JSON.parse(JSON.stringify(packWorld(w)))); expect(inPieces(q, 1)).toBe(true); run(w, 200); expect([o.mode, o.burn]).toEqual(['move', 0]);
    const blast = (health: number, burn = 0) => { const v = pair(60), b = v.fighters[1]; b.health = health; b.burn = burn; v.shots = [{ id: 1, owner: 0, kind: S_ROCKET, x: b.x + 14, y: b.y - 30, vx: 0, vy: 300, t: 60, stuck: -1, ox: 0, oy: 0 }]; run(v, 20); return [b.mode === 'ko', inPieces(v, 1)]; };
    expect(blast(10)).toEqual([true, true]); expect(blast(10, 2)).toEqual([true, true]); expect(blast(100)).toEqual([false, false]);
    const g = pair(300), h = g.fighters[1]; h.health = 5; explode(g, 9, 0, h.x + 5, h.y - 10, 60, 50, true); run(g, 5); expect([h.mode, inPieces(g, 1)]).toEqual(['ko', false]); // a grenade or drum
  });
  it('the flamethrower reaches 8 fighters far on flat ground, not 11, and uses 5 a press', () => {
    const w = pair(40, FLAMER), [f, o] = w.fighters; tap(w, H, 60); expect(o.burn).toBeGreaterThan(0); expect(o.health).toBeLessThanOrEqual(90); expect(f.ammo).toBe(20); expect(w.fires.length).toBeGreaterThan(0);
    const v = pair(100, FLAMER); tap(v, H, 60); expect(v.fighters[1].burn).toBeGreaterThan(0); const mid = pair(190, FLAMER); mid.props[drum].hp = 0; Object.assign(mid.fighters[1], { x: 290, y: 290, fallFrom: 290 }); tap(mid, H, 60); expect(mid.fighters[1].burn).toBeGreaterThan(0); const far = pair(275, FLAMER); tap(far, H, 60); expect([far.fighters[1].health, far.fighters[1].burn]).toEqual([100, 0]);
  });
  it('every gun holds what it should', () => { expect([PISTOL, SMG, RIFLE, MAGNUM, SNIPER, RPG, FLAMER].map(g => GUNS[g]!.ammo)).toEqual([15, 25, 20, 8, 5, 3, 25]); });
  it('a full flamethrower gives five whole bursts, the last as long as the first', () => {
    const w = pair(500, FLAMER), f = w.fighters[0]; let n = 0, last = 0;
    while (f.gun && n < 20) { const before = f.shotN; tap(w, H, 45); last = f.shotN - before; n++; }
    expect([n, last]).toEqual([5, 10]);
  });
  it('what the flame touches burns for five seconds: floor, wall, thin floor, crate and crane load', () => {
    const flame = (x: number, y: number, aim: number, face: 1 | -1 = 1) => { const w = pair(500, FLAMER, x), f = w.fighters[0]; w.fighters[1].x = 20; w.fighters[1].safeT = 1e6; Object.assign(f, { x, y, face, fallFrom: y }); run(w, 2, H); f.aim = aim; run(w, 42); return w; };
    let w = flame(80, 290, 0); expect(w.fires.length).toBeGreaterThan(3); expect(w.fires.every(q => q.y === 290 && q.x > 95 && q.x < 280)).toBe(true); expect(w.fighters[0].burn).toBe(0);
    run(w, 70); expect(w.fuel).toHaveLength(0); // everything has landed
    const left = Math.max(...w.fires.map(q => q.t)); expect(left).toBeGreaterThan(215); run(w, left - 2); expect(w.fires.length).toBeGreaterThan(0); run(w, 3); expect(w.fires).toHaveLength(0);
    w = flame(640, 290, 0); expect(w.fires.some(q => q.x > 660 && q.x <= 672 && q.y === 290)).toBe(true); expect(w.fires.every(q => q.y === 290)).toBe(true); // at the foot of the cabin wall
    w = flame(150, 235, 80); expect(w.fires.some(q => q.y === 180)).toBe(true); // the roof, from below
    w = flame(120, 180, 0, -1); expect(w.props[1].hp).toBeLessThan(20); // crates
    w = newWorld(); w.fighters = [{ ...newFighter(380, 250), gun: FLAMER, ammo: 45 }]; run(w, 20); expect(w.fighters[0].onCargo).toBe(1); run(w, 2, H); w.fighters[0].aim = -40; run(w, 40);
    const q = w.fires.find(q => q.on === -1)!; expect(q).toBeTruthy(); const gap = q.x - cargo(w.tick).x; run(w, 60); expect(q.x - cargo(w.tick).x).toBeCloseTo(gap, 3);
  });
  it('fired into the air the flame bends down to the nearest ground below and burns there', () => {
    let landed = 0;
    for (const m of MAPS.keys()) { const v = newWorld(m); for (const { x, y } of mapOf(v).starts) for (const face of [1, -1]) for (const aim of [0, 30, 60]) {
      const a = aim * Math.PI / 180, p = spurt(x, y - 16, [Math.cos(a) * face, -Math.sin(a)], 660); let end; for (let n = 0; n < 700 && !end; n++) { const q = flyDrop(v, p); if (q?.over) end = q; }
      expect(end, `${m} ${x} ${aim}`).toBeTruthy(); if (end!.y < 9999) landed++;
    } }
    expect(landed).toBeGreaterThan(50);
    // a passage in the wall burns, but nothing goes through
    MAPS.forEach((m, id) => m.hatches.forEach(h => { const v = newWorld(id), o = m.hatches[h.to], x = h.x - h.side * 60, near = Math.hypot(o.x - h.x, o.y - h.y) < 120; if (near) return; v.fighters = [{ ...newFighter(x, h.y), gun: FLAMER, ammo: 45, face: h.side as 1 | -1 }]; run(v, 2, H); run(v, 100); expect(v.fires.some(q => Math.hypot(q.x - o.x, q.y - o.y) < 40), m.name).toBe(false); }));
    // over an edge it falls on, and leaves no fire standing in the air
    const edge = pair(500, FLAMER, 470), e = edge.fighters[0]; Object.assign(e, { x: 470, y: 220, fallFrom: 220, face: -1 }); run(edge, 1); run(edge, 2, H); for (let i = 0; i < 200; i++) { run(edge, 1); for (const q of edge.fires) if (!q.on) expect([...mapOf(edge).solids, ...mapOf(edge).platforms].some(b => q.x >= b.x - 4 && q.x <= b.x + b.w + 4 && q.y >= b.y - 3 && q.y <= b.y + b.h + 3), `${q.x} ${q.y}`).toBe(true); }
    // what already flies keeps its way when the gun turns
    const turn = pair(500, FLAMER); run(turn, 2, H); run(turn, 6); const p = turn.fuel[0], way = Math.sign(p.vx); expect(turn.fuel.length).toBeGreaterThan(2); turn.fighters[0].face = -1; run(turn, 3); expect(Math.sign(p.vx)).toBe(way);
    const high = pair(500, FLAMER, 470), f = high.fighters[0]; Object.assign(f, { x: 470, y: 185, fallFrom: 185 }); run(high, 1); const top = f.y; run(high, 2, H); run(high, 70); expect(high.fires.some(q => q.y > top + 40)).toBe(true);
  });
  it('a burning fighter sets the crate they touch or carry on fire, and a drum explodes a second later', () => {
    const w = pair(400), f = w.fighters[0], p = w.props[0]; Object.assign(f, { x: p.x - 7, y: p.y + 18, fallFrom: p.y + 18, burn: 2 }); run(w, 2); expect(w.fires.some(q => q.on === 1)).toBe(true); run(w, 130); expect(p.hp).toBe(0);
    const v = pair(400), g = v.fighters[0], d = v.props[drum]; Object.assign(g, { x: d.x + 20, y: d.y + 24, fallFrom: d.y + 24, burn: 2 }); run(v, 2); expect(d.hp).toBe(0); expect(d.fuse).toBeGreaterThan(50); expect(v.booms).toHaveLength(0);
    run(v, 45); expect(d.fuse).toBeGreaterThan(0); run(v, 16); expect(d.fuse).toBe(0); expect(g.health).toBeLessThan(70);
    const far = pair(400), h = far.fighters[0], e = far.props[drum]; Object.assign(h, { x: e.x + 60, y: e.y + 24, fallFrom: e.y + 24, burn: 2 }); run(far, 60); expect(e.fuse).toBe(0); expect(e.hp).toBeGreaterThan(0);
    const c = pair(400), k = c.fighters[0]; Object.assign(k, { mode: 'hold', x: 60, burn: 2 }); Object.assign(c.props[2], { by: 1, go: HELD }); run(c, 2); expect(c.fires.some(q => q.on === 3)).toBe(true);
  });
  it('nothing ever burns in the air: every flame has a floor, a crate or a container under it, on every map', () => {
    let all = 0;
    MAPS.forEach((m, id) => { for (const p of [...m.starts, ...m.spots.slice(0, 6)]) for (const face of [1, -1] as const) for (const aim of [-50, 0, 25, 60]) {
      const w = newWorld(id); w.items = []; w.fighters = [{ ...newFighter(p.x, p.y), face, gun: FLAMER, ammo: 25 }]; run(w, 1); run(w, 2, H); w.fighters[0].aim = aim;
      for (let i = 0; i < 130; i++) { run(w, 1); if (i % 5) continue; for (const q of w.fires) {
        const load = q.on && q.on < 0 ? loadAt(w, -1 - q.on) : undefined, below = load ? [load] : q.on ? [{ ...m.props[q.on - 1], x: w.props[q.on - 1].x, y: w.props[q.on - 1].y }] : [...m.solids, ...m.platforms]; all++;
        if (!below.some(b => q.x >= b.x - 4 && q.x <= b.x + b.w + 4 && Math.abs(b.y - q.y) < 3)) throw new Error(`${m.name}: fire in the air at ${q.x | 0},${q.y | 0}, shot from ${p.x},${p.y} ${face} ${aim}, on ${q.on}`);
      } }
    } }); expect(all).toBeGreaterThan(5000);
  }, 20000);
  it('a fire on a crate falls to the floor when the crate is gone', () => {
    const w = pair(); w.fires.push({ x: 547, y: 102, t: 300, on: 4 }); run(w, 110); expect(w.props[3].hp).toBe(0); expect(w.fires.length).toBeGreaterThan(0); expect(w.fires.every(q => q.y === 120)).toBe(true);
  });
  it('a burning fighter burns until they have rolled twice, even after being knocked down', () => {
    const w = pair(300), f = w.fighters[0]; f.burn = 2; run(w, 600); expect([f.health, f.burn]).toEqual([50, 2]);
    hurt(w, f, 0, 1, { x: 50, y: -100 }); run(w, 120); expect(f.burn).toBe(2);
    const roll = (d: number) => { run(w, 40); run(w, 8, d); run(w, 2, d | D); expect(f.mode).toBe('roll'); run(w, 40); };
    roll(R); expect(f.burn).toBe(1); const now = f.health; run(w, 60); expect(f.health).toBe(now - 5); roll(L); expect(f.burn).toBe(0); const out = f.health; run(w, 120); expect(f.health).toBe(out);
    f.burn = 2; f.health = 3; run(w, 60); expect([f.mode, burnedOut(f)]).toEqual(['ko', true]); // the burned body lights nobody, and it is over once they are back
    const near = pair(300), [a, b] = near.fighters; Object.assign(a, { mode: 'ko', health: 0, burn: -1 }); b.x = a.x + 4; run(near, 30); expect(b.burn).toBe(0); run(near, 300); expect([a.mode, a.burn]).toEqual(['move', 0]);
    const cold = pair(300), c = cold.fighters[0]; hurt(cold, c, 999, 1); run(cold, 20); expect(burnedOut(c)).toBe(false);
  });
  it('fire goes to whoever a burning fighter touches, teammates too, but not from a distance or while rolling', () => {
    const after = (gap: number, set: (w: World) => void = () => {}) => { const w = pair(gap); w.fighters[0].burn = 2; set(w); step(w, [0, 0]); return w.fighters[1].burn; };
    expect(after(8)).toBe(2); expect(after(-8)).toBe(2); expect(after(30)).toBe(0);
    expect(after(8, w => { w.fighters[1].y -= 60; w.fighters[1].grounded = false; })).toBe(0);
    expect(after(8, w => { w.fighters[1].mode = 'roll'; })).toBe(0); expect(after(8, w => { w.fighters[1].safeT = 60; })).toBe(0);
    expect(after(8, w => { w.fighters[0].mode = 'ko'; w.fighters[0].health = 0; })).toBe(0);
    expect(after(8, w => { w.fighters[1].burn = 1; })).toBe(1); // half put out already
    const mates = pair(8); mates.match = { ...newMatch(mates.map, [1, 1], 2).match!, phase: FIGHT }; mates.fighters[0].burn = 2; run(mates, 60); expect(mates.fighters[1].burn).toBe(2); expect(mates.fighters[1].health).toBe(95);
    const far = pair(60); far.fighters[0].burn = 2; run(far, 60); expect([far.fighters[1].burn, far.fighters[1].health]).toEqual([0, 100]); run(far, 60, R); expect(far.fighters[1].burn).toBe(2);
    const grab = pair(14); grab.fighters[0].burn = 2; run(grab, 12, G | F); expect(['carried', 'held']).toContain(grab.fighters[1].mode); expect(grab.fighters[1].burn).toBe(2);
  });
  it('rolling dodges bullets and crouching ducks them', () => {
    let w = pair(60, SNIPER); run(w, 3, 0, D); run(w, 3, H, D); run(w, 20, 0, D); expect(w.fighters[1].health).toBe(100);
    w = pair(60, SNIPER); const o = w.fighters[1]; run(w, 2, H); o.face = 1; for (let i = 0; i < 14; i++) { Object.assign(o, { mode: 'roll', modeT: 0, x: 160 }); run(w, 1); } expect(o.health).toBe(100);
  });
});

describe('throwables', () => {
  const armed = (can: number, gap = 60) => { const w = pair(gap); w.fighters[0].can = can; w.fighters[0].cans = 2; return w; };
  it('holding longer throws further', () => { const far = (n: number) => { const w = armed(1, 600); run(w, n, J); run(w, 60); return w.shots[0].x; }; expect(far(30)).toBeGreaterThan(far(3) + 40); });
  it('a grenade explodes after a while', () => { const w = armed(1, 50); tap(w, J, 80); expect(w.fighters[1].health).toBe(100); run(w, 40); expect(w.fighters[1].health).toBeLessThan(90); expect(w.fighters[0].cans).toBe(1); });
  it('a tar charge sticks to a fighter and goes along', () => { const w = armed(2, 40), o = w.fighters[1]; run(w, 4, D); run(w, 6, J | D); w.fighters[0].aim = 5; run(w, 14, D | J); run(w, 12, D); expect(w.shots[0].stuck).toBe(1); run(w, 30, 0, R); expect(Math.abs(w.shots[0].x - o.x)).toBeLessThan(9); run(w, 80); expect(o.health).toBeLessThan(65); });
  it('an oil bottle leaves fire that burns whoever stands in it', () => {
    const w = armed(3, 60), o = w.fighters[1]; run(w, 12, J); run(w, 70); expect(w.fires.length).toBeGreaterThan(2); expect(o.burn).toBeGreaterThan(0);
  });
});

describe('the room', () => {
  it('a drum lights, explodes, sets fire around it, and stays gone', () => {
    const w = pair(40, PISTOL, 230); w.fighters[1].x = 305; w.fighters[1].safeT = 0; w.fighters[0].x = 262; w.fighters[0].safeT = 1e6; w.fighters[1].safeT = 0;
    run(w, 3, H); run(w, 8); expect(w.props[drum].hp).toBe(0); run(w, 40); expect(w.fires.length).toBeGreaterThan(1); expect(w.fighters[1].health).toBeLessThan(70); run(w, 900); expect(w.props[drum]).toMatchObject({ hp: 0, fuse: 0 });
  });
  it('shooting while standing in front of a drum does not hit that drum', () => { const w = pair(100, PISTOL, 295); tap(w, H, 20); expect(w.props[drum].hp).toBeGreaterThan(0); });
  it('drums set each other off, and fire reaches a drum', () => {
    const w = pair(); explode(w, 1, -1, 690, 280, 30, 0, true); run(w, 30); expect(w.props.filter((p, i) => PROPS[i].drum && p.hp > 0)).toHaveLength(1);
    const v = pair(); v.fires.push({ x: 288, y: 290, t: 300 }); run(v, 140); expect(v.props[drum].hp).toBe(0);
  });
  it('walls protect from an explosion', () => { const w = pair(); w.fighters[1].x = 690; explode(w, 1, -1, 660, 280, 60, 40, true); expect(w.fighters[1].health).toBe(100); });
  it('crates break, drop what is inside, and the one on top falls', () => {
    const w = pair(), y = w.props[roof].y; expect(PROPS[0].loot).toBe(9); w.props[0].hp = 1; w.props[1].hp = 0; Object.assign(w.fighters[0], { x: 30, y: 60 }); explode(w, 1, -1, 40, 176, 14, 0, true); run(w, 40);
    expect(w.props[0].hp).toBe(0); expect(w.items.slice(SPOTS.length).map(q => q.kind)).toContain(9); expect(w.props[roof].y).toBeGreaterThan(y + 10);
  });
  it('fists break a crate', () => { const w = pair(); Object.assign(w.fighters[0], { x: 90, y: 180, face: -1 }); for (let i = 0; i < 6; i++) { run(w, 2, F); run(w, 13); } expect(w.props[1].hp).toBe(0); });
});

describe('pickups', () => {
  /** Known things on the first places, which stay until taken. */
  const KINDS = [RIFLE, 9, TOOL, SHOTGUN], room = () => { const w = pair(); w.items = SPOTS.map((q, i) => ({ kind: KINDS[i] ?? RPG, x: q.x, y: q.y, n: KINDS[i] === RIFLE ? 20 : KINDS[i] === TOOL ? 10 : 3, t: i < 3 ? 0 : 1e9, left: 0 })); return w; };
  it('with a gun in hand, walking over another or only crouching takes nothing; crouch and attack takes it', () => {
    const w = room(), f = w.fighters[0]; f.x = SPOTS[0].x; run(w, 5); run(w, 20, D); expect(f.gun).toBe(PISTOL); run(w, 2, D | F); run(w, 5, D); expect([f.gun, f.ammo, f.mode]).toEqual([RIFLE, 20, 'move']); expect(w.items[0].t).toBeGreaterThan(0); expect(w.items[0].t).toBeLessThanOrEqual(NEXT[1]);
  });
  it('rolling over a gun with attack pressed or held takes it once, and keeps rolling', () => {
    for (const late of [false, true]) {
      const w = room(), f = w.fighters[0]; Object.assign(f, { gun: SHOTGUN, ammo: 2, x: SPOTS[0].x - 26 }); run(w, 8, R); run(w, 1, R | D); expect(f.mode).toBe('roll');
      for (let i = 0; i < 7; i++) step(w, [R | D | (late && Math.abs(f.x - SPOTS[0].x) > 10 && !f.struck ? 0 : F), 0]);
      expect([f.gun, f.mode]).toEqual([RIFLE, 'roll']); expect(w.items).toHaveLength(SPOTS.length);
    }
    const w = room(), f = w.fighters[0]; f.x = SPOTS[0].x - 30; run(w, 3, R); run(w, 3); run(w, 2, R); run(w, 14, R | D); expect(f.gun).toBe(PISTOL);
  });
  it('crouch and attack, or a roll, also takes a gun that lies close by, but not a far one or one behind a wall', () => {
    for (const [d, got] of [[20, RIFLE], [-20, RIFLE], [26, PISTOL]]) { const w = room(), f = w.fighters[0]; f.x = SPOTS[0].x + d; run(w, 5); expect(f.gun).toBe(PISTOL); run(w, 2, D | F); expect(f.gun).toBe(got); }
    const w = room(), f = w.fighters[0]; Object.assign(f, { gun: 0, ammo: 0, x: SPOTS[0].x - 18 }); run(w, 5); expect(f.gun).toBe(0); // walking still has to touch it
    const n = room(), o = n.fighters[0]; n.items.push({ ...n.items[0], kind: SMG, x: SPOTS[0].x + 14, t: 900 }); o.x = SPOTS[0].x + 12; run(n, 2, D | F); expect(o.gun).toBe(SMG); // the nearest one
    const r = room(), q = r.fighters[0]; Object.assign(q, { x: SPOTS[0].x - 20, mode: 'roll', modeT: 0, vx: 0 }); run(r, 1, D | F); expect([q.gun, q.mode]).toEqual([RIFLE, 'roll']);
    const b = room(), t = b.fighters[0], wall = mapOf(b).solids.find(o => o.w < 16 && o.h > 30)!; Object.assign(t, { x: wall.x - 5, y: wall.y + wall.h, fallFrom: wall.y + wall.h }); b.items = b.items.map(i => ({ ...i, t: 9999 })); // the other side of a thin wall
    b.items.push({ kind: SMG, x: wall.x + wall.w + 1, y: t.y, n: 25, t: 900, left: 0 }); expect(Math.abs(b.items.at(-1)!.x - t.x)).toBeLessThan(22); expect(itemNear(b, t.x, t.y, 22)).toBe(-1); expect(itemNear(b, wall.x + wall.w + 8, t.y, 22)).toBe(b.items.length - 1);
  });
  it('empty hands take what they walk over: gun, throwable and wrench', () => {
    const w = room(), f = w.fighters[0]; expect([f.gun, f.ammo, f.can, f.cans]).toEqual([PISTOL, 15, 1, 3]); Object.assign(f, { gun: 0, ammo: 0, can: 0, cans: 0, x: SPOTS[0].x - 25 }); run(w, 1); expect(f.gun).toBe(0); run(w, 20, R); expect([f.gun, f.ammo]).toEqual([RIFLE, 20]);
    const go = (k: number) => { Object.assign(f, { x: SPOTS[k].x, y: SPOTS[k].y, fallFrom: SPOTS[k].y, vy: 0 }); run(w, 1); }; go(1); expect([f.can, f.cans]).toEqual([1, 3]); go(2); expect(f.tool).toBe(10); w.items[3].t = 0; go(3); expect(f.gun).toBe(RIFLE);
  });
  it('walking over a bandage or medkit heals only someone who is hurt; with full health S + F takes it away', () => {
    for (const [kind, from, to] of [[BANDAGE, 40, 65], [BANDAGE, 90, 100], [MEDKIT, 1, 100]]) {
      const w = room(), f = w.fighters[0], q = w.items[0]; Object.assign(q, { kind, n: 1 }); f.x = SPOTS[0].x; run(w, 30); expect(q.t).toBe(0); // full health: it stays
      f.calm = 0; f.health = from; run(w, 1); expect(f.health).toBe(to); expect(q.t).toBeGreaterThan(0); expect([f.gun, f.ammo, f.can, f.cans, f.tool]).toEqual([PISTOL, 15, 1, 3, 0]);
      const v = room(), g = v.fighters[0]; Object.assign(v.items[0], { kind, n: 1 }); g.x = SPOTS[0].x; run(v, 5); run(v, 2, D | F); expect(v.items[0].t).toBeGreaterThan(0); expect([g.health, g.gun]).toEqual([100, PISTOL]);
    }
  });
  it('firing the last bullet drops the gun, and the next one is taken by walking', () => {
    for (const gun of [PISTOL, SMG, RPG, FLAMER]) { const w = room(), f = w.fighters[0]; w.fighters[1].x = 700; Object.assign(f, { gun, ammo: 1 }); tap(w, H, 45); expect([f.gun, f.ammo, f.mode]).toEqual([0, 0, 'move']); expect(w.items).toHaveLength(SPOTS.length); tap(w, H, 5); expect(f.mode).toBe('move'); f.x = SPOTS[0].x; run(w, 1); expect(f.gun).toBe(RIFLE); }
  });
  it('the swapped gun is gone; away from items the same keys do nothing', () => {
    const w = room(), f = w.fighters[0]; Object.assign(f, { gun: SHOTGUN, ammo: 2, x: SPOTS[0].x }); run(w, 2, D | F); expect(f.gun).toBe(RIFLE); expect(w.items).toHaveLength(SPOTS.length);
    f.x = 110; run(w, 10); run(w, 2, D | F); expect(f.mode).toBe('move');
  });
  it('the wrench hits harder and wears out', () => { const w = pair(16), [f, o] = w.fighters; f.tool = 1; run(w, 2, F); run(w, 12); expect(o.health).toBe(89); expect(f.tool).toBe(0); });
  it('a knocked out fighter drops their gun and returns with a pistol', () => { const w = pair(16, SHOTGUN), o = w.fighters[1]; Object.assign(o, { gun: FLAMER, ammo: 40, health: 3, home: { x: 160, y: 290 } }); run(w, 2, F); run(w, 10); expect(w.items.at(-1)).toMatchObject({ kind: FLAMER, n: 40 }); run(w, 100); expect([o.gun, o.ammo]).toEqual([PISTOL, 15]); });
});

describe('what appears on the ground', () => {
  const away = (map = 0, dice = 1) => { const w = newWorld(map, dice); w.fighters.forEach(f => { f.active = false; }); return w; };
  it('6 places on small maps, 10 on big ones, and nothing there at the start', () => { for (const [i, m] of MAPS.entries()) { expect(m.spots, m.name).toHaveLength(m.w >= 1000 ? 10 : 6); expect(new Set(m.spots.map(q => `${q.x} ${q.y}`)).size).toBe(m.spots.length); const w = away(i); run(w, NEXT[0] - 1); expect(w.items.every(q => q.t > 0)).toBe(true); run(w, NEXT[1]); } });
  it('never on glass: every place has a floor that cannot break, and a dropped gun lands on one', () => {
    for (const m of MAPS) for (const q of m.spots) { const under = (b: { x: number; y: number; w: number }) => Math.abs(b.y - q.y) < 3 && q.x + 9 > b.x && q.x - 9 < b.x + b.w, at = m.name + JSON.stringify(q); expect(m.glass.some(under), at).toBe(false); expect([...m.solids, ...m.platforms].some(b => under(b) && q.x >= b.x && q.x <= b.x + b.w), at).toBe(true); }
    const w = away(), o = w.fighters[0]; Object.assign(o, { active: true, x: 590, y: 201, fallFrom: 201, gun: SMG, ammo: 9, mode: 'ko', modeT: 0 }); run(w, 1); expect(w.items.at(-1)).toMatchObject({ kind: SMG, x: 590, y: 290 });
  });
  it('each thing lies for 5 seconds, then the place is empty for 3 to 10 seconds', () => {
    const w = away(), since = w.items.map(() => 0), shown = w.items.map(() => false), out: number[] = [], gaps: number[] = [], kinds = new Set<number>();
    for (let t = 1; t < 20000; t++) { run(w, 1); w.items.forEach((q, i) => { const now = !q.t; if (now) kinds.add(q.kind); if (now === shown[i]) return; (now ? gaps : out).push(t - since[i]); shown[i] = now; since[i] = t; }); }
    expect(new Set(out)).toEqual(new Set([LIES])); expect(Math.min(...gaps)).toBeGreaterThanOrEqual(NEXT[0]); expect(Math.max(...gaps)).toBeLessThanOrEqual(NEXT[1]); expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(300); expect(kinds.size).toBeGreaterThan(10); expect(BLINKS).toBe(60);
  });
  it('everything is equally likely, healing too', () => { const seen: number[] = Array(15).fill(0); for (let i = 0; i < 1400; i++) seen[anything((i + .5) / 1400)]++; expect(seen).toEqual([0, ...Array(MEDKIT).fill(100)]); expect([anything(0), anything(.9999999)]).toEqual([PISTOL, MEDKIT]); });
  it('another start gives other weapons, the same start the same', () => { const list = (d: number) => { const w = away(1, d), k: number[] = []; for (let i = 0; i < 1500; i++) { run(w, 1); w.items.forEach(q => { if (!q.t && q.left === LIES) k.push(q.kind); }); } return k.join(); }; expect(list(5)).toBe(list(5)); expect(list(5)).not.toBe(list(6)); });
  it('a dropped gun also vanishes after 5 seconds, and browsers know how long is left', () => { const w = away(); w.items.push({ kind: SMG, x: 300, y: 290, n: 9, t: LIES, left: 0 }); run(w, 250); expect(unpackWorld(packWorld(w)).items.at(-1)).toMatchObject({ kind: SMG, left: 50, t: 0 }); run(w, 50); expect(w.items).toHaveLength(SPOTS.length); });
});

it('predicting only yourself fires the same shots as the server', () => {
  for (const gun of [PISTOL, SMG, RIFLE, SHOTGUN, SNIPER, RPG]) {
    const a = pair(400, gun); a.props.forEach(p => { p.hp = 0; }); const b = structuredClone(a), me = new Set([0]);
    for (let i = 0; i < 50; i++) { const k = i % 25 < 12 ? H | R : 0; step(a, [k, 0]); step(b, [k, 0], undefined, me); }
    expect(b.shots.map(s => [s.id, s.x, s.y])).toEqual(a.shots.map(s => [s.id, s.x, s.y])); expect(b.fighters[0].ammo).toBe(a.fighters[0].ammo);
  }
});
it('random fighting with every button never breaks, and survives the network format', () => {
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647), w = newWorld(); w.fighters = [100, 150, 200, 480, 560, 640].map(x => newFighter(x, 290));
  const stuck = w.fighters.map(() => 0); let keys = stuck.map(() => 0), booms = 0, picked = new Set<number>(), most = 0;
  for (let i = 0; i < 40000; i++) {
    if (i % 9 === 0) keys = keys.map(() => rnd() & rnd() & 255); if (i % 6000 === 5999) Object.assign(w.props, newWorld().props); step(w, keys); booms += w.booms.filter(b => b.t === 19).length;
    w.fighters.forEach((f, j) => { picked.add(f.gun); if (!Number.isFinite(f.x + f.y + f.health + f.vx + f.vy) || f.health < 0 || f.ammo < 0 || f.cans < 0 || (f.health === 0 && f.mode !== 'ko')) throw new Error(JSON.stringify(f)); stuck[j] = ['held', 'carried', 'down', 'ko', 'ride'].includes(f.mode) ? stuck[j] + 1 : 0; if (stuck[j] > 700) throw new Error('stuck ' + JSON.stringify(f)); });
    if (i % 400 === 0) { const m = JSON.stringify(packWorld(w)); most = Math.max(most, m.length); const back = unpackWorld(JSON.parse(m)); expect(back.shots.length).toBe(w.shots.length); expect(back.props.map(p => p.hp)).toEqual(w.props.map(p => p.hp)); expect(back.fighters[0].gun).toBe(w.fighters[0].gun); }
  }
  console.log('explosions', booms, 'guns used', [...picked].sort().join(), 'largest message', most); expect(booms).toBeGreaterThan(10); expect(picked.size).toBeGreaterThan(5);
});
