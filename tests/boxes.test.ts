import { FIGHT, newMatch } from '../shared/match.ts';
import { cheat, drumNumber } from '../shared/cheats.ts';
import { describe, expect, it } from 'vitest';
import { DROPPED, HELD, RESTS } from '../shared/arms.ts';
import { MAPS, PROPS, SPOTS } from '../shared/map.ts';
import { packWorld, unpackWorld } from '../shared/protocol.ts';
import { Btn, hurt, newFighter, newWorld, step, type World } from '../shared/sim.ts';
import { DRUM as DRUMS, PISTOL, RPG, S_ROCKET } from '../shared/weapons.ts';

const { shoot: H, left: L, right: R, up: U, block: G, attack: F } = Btn, DRUM = PROPS.findIndex(p => p.drum), BOX = PROPS.findIndex(p => !p.drum && p.loot);
const run = (w: World, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) step(w, [a, b]); };
/** A fighter at 100 with one box just in front, and somebody further away. */
const scene = (k: number, gap = 300, face: 1 | -1 = 1) => {
  const w = newWorld(), h = PROPS[k].h; w.items = w.items.map(q => ({ ...q, t: 1e9 })); w.props.forEach((p, i) => { if (i !== k) p.hp = 0; });
  Object.assign(w.props[k], { x: face > 0 ? 108 : 92 - PROPS[k].w, y: 290 - h }); w.fighters = [{ ...newFighter(100, 290), face }, { ...newFighter(100 + gap, 290), face: -1 }]; run(w, 3); return w;
};
const lift = (w: World) => { run(w, 3, G | F); run(w, 25); };

describe('boxes and drums', () => {
  it('G + F lifts them overhead, they come along, and G puts them down whole', () => {
    for (const k of [BOX, DRUM]) for (const face of [1, -1] as const) {
      const w = scene(k, 300, face), [f] = w.fighters, p = w.props[k], hp = p.hp, d = PROPS[k]; lift(w); expect([f.mode, p.go, p.by]).toEqual(['hold', HELD, 1]);
      run(w, 420); expect(f.mode).toBe('hold'); run(w, 20, R); expect(f.x).toBeGreaterThan(110); expect(p.x + d.w / 2).toBeCloseTo(f.x, 5); expect(p.y + d.h).toBe(f.y - 26);
      run(w, 2, G); run(w, 30); expect([f.mode, p.go, p.hp, p.y + d.h]).toEqual(['move', RESTS, hp, 290]); expect(p.x).toBeGreaterThan(f.x);
      lift(w); expect(p.go).toBe(HELD); // and again
    }
  });
  it('a thrown box breaks on a fighter, hurts them and leaves what was in it', () => {
    const w = scene(BOX, 90), [f, o] = w.fighters; lift(w); run(w, 2, F); run(w, 60);
    expect(w.props[BOX].hp).toBe(0); expect([f.health, o.health]).toEqual([100, 80]); expect(w.items.slice(SPOTS.length).map(q => q.kind)).toContain(PROPS[BOX].loot);
  });
  it('a thrown box drops a fighter on the spot: they move back less than a centimetre', () => {
    const w = scene(BOX, 90), [, o] = w.fighters, x = o.x; lift(w); run(w, 2, F); let n = 0; while (o.mode !== 'down' && n++ < 90) step(w, [0]); expect(o.mode).toBe('down'); run(w, 45); expect(o.grounded).toBe(true); expect(o.x - x).toBeGreaterThan(3); expect(o.x - x).toBeLessThan(20);
  });
  it('a box that meets nobody lands whole and can be thrown again; W + F throws higher', () => {
    const far = (keys: number) => { const w = scene(BOX), p = w.props[BOX]; w.fighters[1].active = false; Object.assign(w.fighters[0], { x: 40 }); p.x = 48; lift(w); let top = 999; const x = p.x; run(w, 2, keys); for (let i = 0; i < 120; i++) { step(w, [0]); top = Math.min(top, p.y); } return { w, p, top, far: p.x - x }; };
    const a = far(F), b = far(U | F); expect([a.p.hp, a.p.go, a.p.y]).toEqual([20, RESTS, 272]); expect(a.far).toBeGreaterThan(90); expect(b.top).toBeLessThan(a.top - 50); expect(b.far).toBeLessThan(a.far);
  });
  it('a kick pushes a box, and some kicks break it; a drum is only pushed and never breaks', () => {
    const w = scene(BOX, 300), p = w.props[BOX], x = p.x; run(w, 1); const f = w.fighters[0]; Object.assign(f, { combo: 2, comboT: 20 }); run(w, 2, F); run(w, 60); const gone = p.x - x; expect(gone).toBeGreaterThan(20); expect(gone).toBeLessThan(110); expect([p.hp > 0, p.go, p.vx]).toEqual([true, RESTS, 0]);
    let kicks = 1; while (p.hp > 0 && kicks < 20) { f.x = p.x - 9; Object.assign(f, { combo: 2, comboT: 20 }); run(w, 2, F); run(w, 50); kicks++; } expect(kicks).toBeGreaterThan(1); expect(kicks).toBeLessThan(6);
    const v = scene(DRUM, 300), d = v.props[DRUM], g = v.fighters[0], from = d.x; for (let i = 0; i < 4; i++) { g.x = d.x - 7; Object.assign(g, { combo: 2, comboT: 20 }); run(v, 2, F); run(v, 60); } expect(d.x - from).toBeGreaterThan(60); expect([d.hp, d.fuse]).toEqual([DRUMS.hp, 0]);
  });
  it('a kicked box hops, bounces and comes to rest on the floor', () => {
    const w = scene(BOX, 300), p = w.props[BOX], y = p.y; run(w, 1); Object.assign(w.fighters[0], { combo: 2, comboT: 20 }); run(w, 2, F); let top = y, ups = 0, was = 0; for (let i = 0; i < 90; i++) { step(w, [0, 0]); top = Math.min(top, p.y); if (p.vy < -20 && was >= -20) ups++; was = p.vy; }
    expect(y - top).toBeGreaterThan(8); expect(ups).toBe(2); expect([p.y, p.vx, p.vy, p.go]).toEqual([y, 0, 0, RESTS]);
  });
  it('a kicked crate or drum hurts the fighter it runs into, not the one who kicked; a punched one does not', () => {
    for (const k of [BOX, DRUM]) { const w = scene(k, 60), [f, o] = w.fighters, p = w.props[k]; run(w, 1); Object.assign(f, { combo: 2, comboT: 20 }); run(w, 2, F); run(w, 40); expect([o.health, f.health], String(k)).toEqual([80, 100]); expect(o.mode).toBe('down'); if (k === DRUM) expect([p.hp, p.fuse]).toEqual([DRUMS.hp, 0]); }
    const w = scene(DRUM, 30), [, o] = w.fighters; run(w, 1); run(w, 2, F); run(w, 40); expect(o.health).toBe(100);
  });
  it('a crate or drum that falls on a head hurts, once', () => {
    for (const k of [BOX, DRUM]) { const w = scene(k, 80), [, o] = w.fighters, p = w.props[k]; Object.assign(p, { x: o.x - 7, y: 170, by: 1, go: DROPPED }); run(w, 120); expect(o.health, String(k)).toBe(80); if (k === DRUM) expect([p.hp, p.fuse]).toEqual([DRUMS.hp, 0]); }
    const w = scene(BOX, 300), [f] = w.fighters; lift(w); hurt(w, f, 5, 1); run(w, 60); expect(f.health).toBe(95); // not when it slips out of your own hands
  });
  it('crates and drums break glass when thrown, kicked or falling, on every map, and stand on it when put down gently', () => {
    let panes = 0;
    MAPS.forEach((m, id) => m.glass.forEach((g, q) => { for (const isDrum of [false, true]) {
      const k = m.props.findIndex(p => !!p.drum === isDrum), d = m.props[k], make = (o: object) => { const w = newWorld(id); w.fighters = []; w.props.forEach((p, i) => { if (i !== k) p.hp = 0; }); Object.assign(w.props[k], { vx: 0, vy: 0 }, o); return w; }, what = `${m.name} ${q} ${isDrum}`, flat = g.w > g.h, mid = g.x + g.w / 2 - d.w / 2; if (k < 0) continue;
      if (flat) {
        panes++; const fall = make({ x: mid, y: g.y - d.h - 40, go: DROPPED }); run(fall, 40); expect(fall.broken[q], what + ' falls').toBe(true);
        const toss = make({ x: mid - 12, y: g.y - d.h - 14, vx: 60, vy: 60, go: 2, by: 1 }); run(toss, 30); expect(toss.broken[q], what + ' thrown').toBe(true);
        const calm = make({ x: mid, y: g.y - d.h, go: DROPPED }); run(calm, 60); expect([calm.broken[q], calm.props[k].y, calm.props[k].go], what + ' put down').toEqual([false, g.y - d.h, RESTS]);
      } else { const kick = make({ x: g.x - d.w - 14, y: g.y + g.h - d.h, vx: 165, vy: 0, go: DROPPED, by: 1 }); run(kick, 20); expect(kick.broken[q], what + ' kicked').toBe(true); }
    } }));
    expect(panes).toBeGreaterThan(10);
  });
  it('a kick pushes two drums that stand side by side, and stops at a wall', () => {
    const w = scene(DRUM, 300), d = w.props[DRUM], k = PROPS.findIndex((p, i) => p.drum && i !== DRUM), e = w.props[k]; Object.assign(e, { hp: DRUMS.hp, x: d.x + PROPS[DRUM].w, y: d.y }); const a = d.x, b = e.x; Object.assign(w.fighters[0], { combo: 2, comboT: 20 }); run(w, 2, F); run(w, 80);
    expect(d.x - a).toBeGreaterThan(8); expect(e.x - b).toBeGreaterThan(8); expect(e.x).toBeGreaterThanOrEqual(d.x + PROPS[DRUM].w - .01); expect([d.fuse, e.fuse, d.vx, e.vx]).toEqual([0, 0, 0, 0]);
  });
  it('a fighter stands on a drum, cannot walk through it, and drops down when it is gone', () => {
    const w = scene(DRUM, 300), d = w.props[DRUM], f = w.fighters[0]; run(w, 1); Object.assign(f, { x: d.x + 5, y: d.y - 30, fallFrom: d.y - 30, grounded: false }); run(w, 40); expect([f.y, f.grounded]).toEqual([d.y, true]);
    d.x += 60; run(w, 30); expect(f.y).toBeCloseTo(d.y + PROPS[DRUM].h, 0); const v = scene(DRUM, 300), g = v.fighters[0]; run(v, 90, R); expect(g.x).toBeCloseTo(v.props[DRUM].x - 5, 1); run(v, 6, R | U); run(v, 60, R); expect(g.x).toBeGreaterThan(v.props[DRUM].x + 14); // but over it
  });
  it('a box breaks on a wall', () => {
    const id = MAPS.findIndex(m => m.name === 'Pump Hall'), w = newWorld(id); w.props.forEach((p, i) => { p.hp = i ? 0 : 20; }); w.fighters = [{ ...newFighter(80, 295), face: -1 }]; Object.assign(w.props[0], { x: 54, y: 277 }); run(w, 3); lift(w); expect(w.fighters[0].mode).toBe('hold'); run(w, 2, F); run(w, 40); expect(w.props[0].hp).toBe(0);
  });
  it('a thrown drum explodes where it lands, far enough from the thrower', () => {
    const w = scene(DRUM, 130), [f, o] = w.fighters; lift(w); run(w, 2, F); let booms = 0; for (let i = 0; i < 70; i++) { step(w, [0, 0]); booms = Math.max(booms, w.booms.length); }
    expect(booms).toBe(1); expect(w.props[DRUM].hp).toBe(0); expect(o.health).toBeLessThan(75); expect(f.health).toBe(100); expect(w.fires.length).toBeGreaterThan(1);
  });
  it('flies on under the low edge above a doorway', () => {
    const id = MAPS.findIndex(m => m.name === 'Wind Yard');
    for (const x of [130, 145, 155, 160, 165, 170]) for (const h of [18, 24]) {
      const w = newWorld(id), k = MAPS[id].props.findIndex(p => p.h === h); w.props.forEach((p, i) => { if (i !== k) p.hp = 0; }); w.fighters = [newFighter(x, 560)]; Object.assign(w.props[k], { x: x + 6, y: 560 - h }); run(w, 3); lift(w); expect(w.fighters[0].mode).toBe('hold'); run(w, 2, F); run(w, 90);
      expect(w.props[k].x, `${x} ${h}`).toBeGreaterThan(189); // right through
      expect(w.fighters[0].health).toBeGreaterThan(80);
    }
  });
  it('shooting a drum someone carries blows it up over their head', () => {
    const w = scene(DRUM, 200), [f, o] = w.fighters; lift(w); Object.assign(o, { gun: PISTOL, ammo: 15, y: 264, vy: 0 }); w.shots.push({ id: 5, owner: 1, kind: 0, x: 180, y: w.props[DRUM].y + 10, vx: -500, vy: 0, t: 60, stuck: -1, ox: 0, oy: 0 }, { id: 6, owner: 1, kind: 0, x: 190, y: w.props[DRUM].y + 10, vx: -500, vy: 0, t: 60, stuck: -1, ox: 0, oy: 0 });
    run(w, 60); expect(w.props[DRUM].hp).toBe(0); expect(f.health).toBeLessThan(80); expect(f.mode).not.toBe('hold');
  });
  it('a carrier who is hit drops it, and an empty place too', () => {
    const w = scene(BOX), [f] = w.fighters, p = w.props[BOX]; lift(w); hurt(w, f, 5, -1); run(w, 60); expect(p.y).toBe(272); run(w, 30, R); expect([p.go, p.hp, p.y]).toEqual([RESTS, 20, 272]); expect(f.health).toBeGreaterThan(90);
    const v = scene(BOX); lift(v); v.fighters[0].active = false; run(v, 60); expect(v.props[BOX].go).toBe(RESTS);
  });
  it('a fighter in front is grabbed before a box', () => { const w = scene(BOX, 14); lift(w); expect([w.fighters[0].holding, w.props[BOX].go]).toEqual([1, RESTS]); });
  it('comes along through a wall passage', () => {
    const id = MAPS.findIndex(m => m.name === 'Wind Yard'), w = newWorld(id); w.props.forEach((p, i) => { p.hp = i ? 0 : 20; }); w.fighters = [{ ...newFighter(70, 560), face: -1 }]; Object.assign(w.props[0], { x: 44, y: 542 }); run(w, 3); lift(w); run(w, 70, L);
    expect([w.fighters[0].y, w.fighters[0].mode, w.props[0].go]).toEqual([350, 'hold', HELD]); expect(Math.abs(w.props[0].x + 9 - w.fighters[0].x)).toBeLessThan(1);
  });
  it('survives being sent, and the browser predicts lifting and throwing the same way', () => {
    const a = scene(BOX), b = unpackWorld(JSON.parse(JSON.stringify(packWorld(a)))), me = new Set([0]);
    for (let i = 0; i < 140; i++) { const k = i < 3 ? G | F : i < 40 ? R : i < 43 ? F : 0; step(a, [k, 0]); step(b, [k, 0], undefined, me); expect(Math.hypot(a.props[BOX].x - b.props[BOX].x, a.props[BOX].y - b.props[BOX].y)).toBeLessThan(.1); }
    expect(a.props[BOX].go).toBe(RESTS); expect(a.props[BOX].x).toBeGreaterThan(200);
  });
  it('random play on every map: boxes never end up in walls or in two hands, and nobody gets stuck in one', () => {
    let lifts = 0, throws = 0;
    MAPS.forEach((m, id) => {
      const w = newWorld(id); w.fighters = m.starts.map(p => newFighter(p.x, p.y)); let s = 9 + id, keys = w.fighters.map(() => 0); const rnd = () => (s = (s * 16807) % 2147483647);
      for (let i = 0; i < 3000; i++) {
        if (i % 12 === 0) keys = keys.map(() => rnd() % 4 === 0 ? G | F : rnd() & rnd() & 191); const was = w.props.map(p => p.go); step(w, keys); if (i % 1000 === 999) w.props = newWorld(id).props;
        w.props.forEach((p, k) => {
          const d = m.props[k]; if (was[k] !== HELD && p.go === HELD) lifts++; if (was[k] === HELD && p.go === 2) throws++; if (!Number.isFinite(p.x + p.y)) throw new Error('not a number');
          if (p.go === HELD && w.props.some((q, j) => j !== k && q.go === HELD && q.by === p.by)) throw new Error('two boxes');
          if (p.hp > 0 && !p.go && m.solids.some(b => p.x + d.w - 1 > b.x && p.x + 1 < b.x + b.w && p.y + d.h - 1 > b.y && p.y + 1 < b.y + b.h)) throw new Error(`${m.name}: box in a wall at ${p.x},${p.y}`);
        });
      }
    });
    expect(lifts).toBeGreaterThan(20); expect(throws).toBeGreaterThan(3);
  });
});

describe('typed commands', () => {
  it('every fire barrel has its own number, from 1 on, and crates have none', () => { MAPS.forEach((m, id) => expect(m.props.flatMap((_, i) => drumNumber(id, i) || [])).toEqual(Array.from({ length: m.props.filter(p => p.drum).length }, (_, i) => i + 1))); });
  it('boom<number> blows up that barrel at once and no other one far away, once', () => MAPS.forEach((m, id) => m.props.forEach((_, i) => {
    const n = drumNumber(id, i); if (!n) return; const w = newWorld(id); expect(cheat(w, ` Boom ${n} `, 0)).toBe(`Boom! Fire barrel ${n}.`); expect([w.props[i].hp, w.booms.length]).toEqual([0, 1]);
    expect(w.booms[0].x).toBeCloseTo(m.props[i].x + m.props[i].w / 2); expect(cheat(w, `boom${n}`, 0)).toContain('already gone'); expect(w.booms).toHaveLength(1); run(w, 120);
  })));
  it('it hits whoever carries the barrel, who then lets go', () => {
    const w = scene(DRUM), [f] = w.fighters; lift(w); expect([f.mode, w.props[DRUM].go]).toEqual(['hold', HELD]); expect(cheat(w, 'boom' + drumNumber(w.map, DRUM), 0)).toContain('Boom'); expect(f.health).toBeLessThan(70); run(w, 2); expect(f.mode).not.toBe('hold'); expect(w.props[DRUM].hp).toBe(0);
  });
  it('says what is wrong, and waits for the round to start', () => {
    const w = newWorld(1); expect(cheat(w, 'boom0', 0)).toBe('There is no fire barrel 0. This map has 1 to 5.'); expect(cheat(w, 'boom99', 0)).toContain('1 to 5'); for (const t of ['', 'boom', 'boom1x', 'x'.repeat(999)]) expect(cheat(w, t, 0)).toBe('Unknown command.'); expect(w.booms).toEqual([]);
    const m = newMatch(1, [0, 0, -1, -1, -1, -1, -1, -1], 1); expect(cheat(m, 'boom1', 0)).toContain('Wait'); expect(m.booms).toEqual([]);
  });
  it('health, an RPG and a full weapon, only for the one who types', () => {
    const w = scene(BOX), [a, b] = w.fighters; for (const f of [a, b]) Object.assign(f, { health: 30, gun: PISTOL, ammo: 4 });
    expect([cheat(w, 'aspirine', 1), cheat(w, 'aspirine', 1), cheat(w, 'reload', 1), cheat(w, 'reload', 1)]).toEqual(['Full health.', 'Your health is already full.', 'Reloaded.', 'Your weapon is already full.']);
    expect([b.health, b.gun, b.ammo, a.health, a.ammo]).toEqual([100, PISTOL, 15, 30, 4]); expect(cheat(w, 'myrbg', 0)).toContain('RPG'); expect([a.gun, a.ammo, b.gun]).toEqual([RPG, 3, PISTOL]);
    let flew = false; run(w, 2, H); for (let i = 0; i < 40; i++) { run(w, 1); flew ||= w.shots.some(s => s.kind === S_ROCKET); } expect([a.ammo, flew]).toEqual([2, true]); // and it works
    const v = scene(BOX); Object.assign(v.fighters[0], { gun: 0, ammo: 0 }); expect(cheat(v, 'reload', 0)).toContain('no weapon');
  });
  it('bigbang blows up every barrel on every map', () => MAPS.forEach((m, id) => { const w = newWorld(id); expect(cheat(w, 'bigbang', 0)).toBe('Big bang!'); expect(w.booms).toHaveLength(m.props.filter(p => p.drum).length); run(w, 60); expect(m.props.every((p, i) => !p.drum || (!w.props[i].hp && !w.props[i].fuse))).toBe(true); expect(cheat(w, 'bigbang', 0)).toContain('already gone'); }));
  it('gg knocks out everyone else, also a team mate, someone carried and someone just protected, and wins the round', () => {
    const w = newMatch(1, [1, 1, 2, 2, -1, -1, -1, -1], 2); for (let i = 0; i < 400 && w.match!.phase !== FIGHT; i++) step(w, []); w.fighters[2].safeT = 50; w.fighters[1].mode = 'carried'; expect(cheat(w, 'gg', 0)).toBe('Good game!');
    expect(w.fighters.slice(0, 4).map(f => f.mode === 'ko')).toEqual([false, true, true, true]); expect(cheat(w, 'gg', 1)).toContain('You are out'); for (let i = 0; i < 200 && !w.match!.wins[0]; i++) step(w, []); expect(w.match!.wins.slice(0, 4)).toEqual([1, 1, 0, 0]);
  });
});
