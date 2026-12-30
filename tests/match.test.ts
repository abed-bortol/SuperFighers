import { describe, expect, it } from 'vitest';
import { chance, explode } from '../shared/arms.ts';
import { botInput, newBrain } from '../shared/bots.ts';
import { MAPS, PRACTICE } from '../shared/map.ts';
import { DECIDE, FIGHT, MATCH_OVER, OVER_TICKS, READY, READY_TICKS, ROUND_OVER, TIDE_AT, newMatch, seaOf } from '../shared/match.ts';
import { navOf, routes } from '../shared/nav.ts';
import { Btn, step, type World } from '../shared/sim.ts';

const run = (w: World, n: number, keys: number[] = []) => { for (let i = 0; i < n; i++) step(w, keys); };
const fighting = (teams: number[], goal = 2, map = PRACTICE, rise = false) => { const w = newMatch(map, teams, goal, rise); run(w, READY_TICKS); expect(w.match!.phase).toBe(FIGHT); return w; };
const beside = (w: World) => { const [a, b] = w.fighters; Object.assign(a, { x: 130, y: 290, face: 1, vx: 0, vy: 0 }); Object.assign(b, { x: 148, y: 290, face: -1, vx: 0, vy: 0 }); };

describe('a match', () => {
  it('waits before the start, then lets everyone move', () => {
    const w = newMatch(PRACTICE, [0, 0], 2), x = w.fighters[0].x; run(w, READY_TICKS - 1, [Btn.right]); expect(w.match!.phase).toBe(READY); expect(w.fighters[0].x).toBe(x);
    run(w, 20, [Btn.right]); expect(w.fighters[0].x).toBeGreaterThan(x + 5);
  });
  it('the last one standing wins the round, and enough rounds win the match', () => {
    const w = fighting([0, 0, 0]); w.fighters[1].health = w.fighters[2].health = 0; run(w, DECIDE + 2);
    expect(w.match).toMatchObject({ phase: ROUND_OVER, winner: 10 }); expect(w.match!.wins).toEqual([1, 0, 0]);
    run(w, OVER_TICKS + 1); expect(w.match).toMatchObject({ phase: READY, round: 2 }); expect(w.fighters.every(f => f.health === 100 && f.active)).toBe(true);
    run(w, READY_TICKS); w.fighters[1].health = w.fighters[2].health = 0; run(w, DECIDE + OVER_TICKS + 5); expect(w.match).toMatchObject({ phase: MATCH_OVER, winner: 10 });
  });
  it('endless rounds never end the match, and keep counting', () => {
    const w = fighting([0, 0], 0); for (let n = 1; n <= 12; n++) { w.fighters[1].health = 0; run(w, DECIDE + 2); expect(w.match!.wins).toEqual([n, 0]); run(w, OVER_TICKS + 1); expect(w.match).toMatchObject({ phase: READY, round: n + 1 }); run(w, READY_TICKS); }
  });
  it('with a random map every round is on another map, also with computer fighters and endless rounds', () => {
    const w = newMatch(1, [0, 0, 0], 0, false, 7, true), brains = [0, 1, 2].map(() => newBrain(2)), seen = new Set([w.map]); expect(w.map).toBe(1);
    for (let n = 1; n <= 24; n++) {
      const was = w.map; for (let i = 0; i < READY_TICKS + 150; i++) step(w, brains.map((b, k) => botInput(w, k, b)));
      for (const f of [w.fighters[1], w.fighters[2]]) Object.assign(f, { health: 0, mode: 'ko' }); w.fighters[0].health = Math.max(1, w.fighters[0].health); for (let i = 0; i < 700 && w.match!.round === n; i++) step(w, []);
      expect(w.match).toMatchObject({ phase: READY, round: n + 1 }); expect(w.map).not.toBe(was); expect(w.map).not.toBe(PRACTICE); expect(w.broken).toHaveLength(MAPS[w.map].glass.length); seen.add(w.map);
      for (const f of w.fighters) expect(MAPS[w.map].starts.some(p => Math.abs(p.x - f.x) < 1)).toBe(true);
    }
    expect(seen.size).toBeGreaterThan(4);
  });
  it('nobody wins when the last two fall together', () => {
    const w = fighting([0, 0]); w.fighters[0].health = 0; run(w, 20); w.fighters[1].health = 0; run(w, DECIDE + 2); expect(w.match).toMatchObject({ phase: ROUND_OVER, winner: 0 }); expect(w.match!.wins).toEqual([0, 0]);
  });
  it('knocked out stays out, on land and in the water', () => {
    const w = fighting([0, 0, 0]); Object.assign(w.fighters[0], { health: 0, mode: 'ko' }); Object.assign(w.fighters[1], { x: 440, y: seaOf(w) + 10, vy: 100 }); run(w, 150);
    expect(w.fighters[0].mode).toBe('ko'); expect(w.fighters[1]).toMatchObject({ mode: 'ko', health: 0, splashes: 1 }); expect(w.match!.wins[2]).toBe(1);
  });
  it('team mates cannot hit each other with F, and win together', () => {
    for (const [teams, hurt] of [[[1, 1, 2], false], [[1, 2, 2], true]] as const) { const w = fighting([...teams]); beside(w); for (let i = 0; i < 60; i++) step(w, [i % 12 < 3 ? Btn.attack : 0]); expect(w.fighters[1].health < 100).toBe(hurt); }
    const w = fighting([1, 1, 2]); w.fighters[0].health = w.fighters[2].health = 0; run(w, DECIDE + 2); expect(w.match!.wins).toEqual([1, 1, 0]); expect(w.match!.winner).toBe(1);
  });
  it('team mates can shoot, burn, blow up, carry and throw each other', () => {
    const pair = () => { const w = fighting([1, 1, 2]); beside(w); w.items = []; return w; }, a = (w: World) => w.fighters[0], b = (w: World) => w.fighters[1];
    for (const gun of [1, 7]) { const w = pair(); Object.assign(a(w), { gun, ammo: 15 }); run(w, 12, [Btn.shoot]); run(w, 40); expect(b(w).health, 'gun ' + gun).toBeLessThan(100); }
    { const w = pair(); explode(w, 1, 0, 160, 285, 40, 40, true); run(w, 2); expect(b(w).health).toBeLessThan(100); }
    { const w = pair(); step(w, [Btn.block]); run(w, 30, [Btn.block | Btn.attack]); expect(b(w).mode).toBe('held'); run(w, 25); step(w, [Btn.attack]); run(w, 60); expect(b(w).health).toBeLessThan(100); }
  });
  it('F from a team mate does not knock the gun away', () => { const w = fighting([1, 1, 2]); beside(w); for (let i = 0; i < 20; i++) step(w, [i > 4 ? Btn.attack : 0, Btn.shoot]); expect(w.fighters[1].gun).toBe(1); });
  it('a dive takes a team mate along, and the landing never hurts them', () => {
    for (const [teams, hurt] of [[[1, 1, 2], false], [[1, 2, 2], true]] as const) {
      const w = fighting([...teams]); w.items = []; const [f, o] = w.fighters;
      Object.assign(f, { x: 130, y: 290 }); Object.assign(o, { x: 146, y: 290 }); Object.assign(f, { mode: 'dive', modeT: 0, vx: 250, vy: -60, y: 280, grounded: false }); step(w, []);
      expect(o.mode).toBe('carried'); o.fallFrom = 100; run(w, 90); expect(o.mode).not.toBe('carried'); expect(o.health < 100).toBe(hurt);
    }
  });
  it('if chosen, the water rises after a minute, on every map, until nobody is dry', () => {
    MAPS.forEach((m, map) => {
      const calm = fighting([0, 0], 1, map), w = fighting([0, 0], 1, map, true); w.match!.t = calm.match!.t = TIDE_AT; const sea = seaOf(w); run(calm, 60); expect(seaOf(calm)).toBe(sea); run(w, 60); expect(seaOf(w)).toBeLessThan(sea);
      const top = Math.min(...m.platforms.map(p => p.y), ...m.solids.filter(b => b.y > 0).map(b => b.y)); w.match!.tide = m.sea - top + 60; run(w, DECIDE + 80); expect(w.match!.phase, m.name).not.toBe(FIGHT);
    });
  });
  it('lightning warns first, strikes the highest place, and never indoors', () => {
    const pump = MAPS.findIndex(m => m.theme === 'pump'); for (const map of [PRACTICE, pump]) {
      const w = fighting([0, 0], 1, map); w.match!.t = 899; let warned = 0, struck = false;
      for (let i = 0; i < 110; i++) { step(w, []); const b = w.match!.bolt; if (b && b.t > 0) warned++; if (b && b.t <= 0) struck = true; if (b) expect(MAPS[map].solids.some(s => b.x >= s.x && b.x <= s.x + s.w && s.y < b.y - 1)).toBe(false); }
      expect(struck).toBe(map === PRACTICE); if (struck) expect(warned).toBeGreaterThan(60);
    }
  });
  it('chance stays between 0 and 1', () => { for (let i = 0; i < 500; i++) { const c = chance(i, 3); expect(c >= 0 && c < 1).toBe(true); } });
});

describe('computer fighters', () => {
  it.each(MAPS.map((m, i) => [m.name, i] as const).slice(1))('can find a way between all starts of %s', (_, map) => {
    const nav = navOf(map), at = MAPS[map].starts.map(s => nav.near(s.x, s.y)); expect(at.every(i => i >= 0)).toBe(true);
    for (const a of at) { const r = routes(nav, a, () => 0); for (const b of at) expect(Number.isFinite(r.cost[b])).toBe(true); }
  });
  it.each(MAPS.map((m, i) => [m.name, i] as const).slice(1))('finish a match by themselves on %s', (_, map) => {
    const w = newMatch(map, [1, 1, 2, 2, 0], 2), brains = [0, 1, 2, 1, 0].map(newBrain); let hits = 0;
    while (w.match!.phase !== MATCH_OVER && w.tick < 60 * 600) { const h = w.fighters.reduce((s, f) => s + f.health, 0); step(w, brains.map((b, i) => botInput(w, i, b))); if (w.match!.phase === FIGHT && w.fighters.reduce((s, f) => s + f.health, 0) < h) hits++; }
    expect(w.match!.phase).toBe(MATCH_OVER); expect(hits).toBeGreaterThan(3); for (const f of w.fighters) expect(Number.isFinite(f.x + f.y)).toBe(true);
  });
  it('hard beats easy most of the time', () => {
    let hard = 0, easy = 0; for (const map of [1, 2, 7]) for (const flip of [0, 1]) { const w = newMatch(map, [0, 0], 5), brains = (flip ? [0, 2] : [2, 0]).map(newBrain); while (w.match!.phase !== MATCH_OVER && w.tick < 60 * 900) step(w, brains.map((b, i) => botInput(w, i, b))); hard += w.match!.wins[flip]; easy += w.match!.wins[1 - flip]; }
    expect(hard).toBeGreaterThan(easy * 1.3);
  });
  it('jump down from a balcony to the one across', () => {
    for (const x of [130, 690]) {
      const w = fighting([0, 0], 1, 8), [a, b] = w.fighters, brain = newBrain(1); w.items = []; Object.assign(a, { x, y: 190, gun: 0, ammo: 0, cans: 0 }); Object.assign(b, { x: 410, y: 240 });
      let n = 0; while (n++ < 400 && !(a.y === 240 && a.grounded)) step(w, [botInput(w, 0, brain)]); expect(a.y).toBe(240);
    }
  });
  it('only press keys a person has, and wait for the start', () => {
    const w = newMatch(PRACTICE, [0, 0], 1), b = newBrain(2); for (let i = 0; i < 600; i++) { const k = botInput(w, 0, b); expect(k >= 0 && k < 256 && Number.isInteger(k)).toBe(true); if (w.match!.phase === READY) expect(k).toBe(0); step(w, [k]); }
  });
});
