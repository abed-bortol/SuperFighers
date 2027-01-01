import { describe, expect, it } from 'vitest';
import { addFire, burnedOut, heldBy, inPieces, isBody } from '../shared/arms.ts';
import { botInput, newBrain } from '../shared/bots.ts';
import { cheat } from '../shared/cheats.ts';
import { MAPS } from '../shared/map.ts';
import { FIGHT, MATCH_OVER, ROUND_OVER, newMatch } from '../shared/match.ts';
import { packWorld, unpackWorld } from '../shared/protocol.ts';
import { Btn, FIRST_BODY, MOST_BODIES, hurt, newFighter, newWorld, revive, step, type World } from '../shared/sim.ts';

const F = Btn.attack, G = Btn.block, R = Btn.right;
const run = (w: World, n: number, ...k: number[]) => { for (let i = 0; i < n; i++) step(w, k); };
const tap = (w: World, k: number, hold = 0) => { run(w, 3, k | hold); run(w, 1, hold); };
const B = FIRST_BODY, id = MAPS.findIndex(m => m.solids.some(b => b.w > 560)), floor = MAPS[id].solids.find(b => b.w > 560)!, X = floor.x + 200;
/** Player 0 beside the body of player 1, who is out; player 2 stands far away. */
function scene(teams = [0, 0, 0]) {
  const w = newMatch(id, teams, 2); w.match!.phase = FIGHT; w.items = []; w.props.forEach(p => { p.hp = 0; });
  [X, X + 14, X + 330].forEach((x, i) => { w.fighters[i] = { ...newFighter(x, floor.y), grounded: true, cans: 0 }; }); const o = w.fighters[1]; hurt(w, o, 999, 1); Object.assign(o, { x: X + 14, y: floor.y, vx: 0, vy: 0 }); run(w, 5); o.x = X + 14; return w;
}

describe('coming back with a new body', () => {
  it('the old body stays where it lies, the new one is healthy and far from the others, and the round goes on', () => {
    const w = scene(), me = w.fighters[1]; expect(cheat(w, ' Revive ', 1)).toBe('You are back!'); expect(w.fighters[1]).toBe(me); expect([me.mode, me.health, me.gun, me.cans, me.of]).toEqual(['move', 100, 1, 3, -1]); expect(Math.hypot(me.x - w.fighters[0].x, me.y - w.fighters[0].y)).toBeGreaterThan(100);
    expect(w.fighters[B]).toMatchObject({ of: 1, mode: 'ko', health: 0, x: X + 14, y: floor.y }); expect(isBody(w, B)).toBe(true); run(w, 900); expect([w.match!.phase, me.mode, w.fighters[B].mode]).toEqual([FIGHT, 'move', 'ko']); expect(Math.abs(w.fighters[B].x - X - 14)).toBeLessThan(1);
    expect(cheat(w, 'revive', 1)).toContain('still standing'); expect(w.fighters.filter(f => f.of >= 0)).toHaveLength(1);
  });
  it('not before or after a round, and not for an empty place', () => {
    const w = scene(); w.match!.phase = ROUND_OVER; expect(cheat(w, 'revive', 1)).toContain('Wait'); expect(w.fighters[1].mode).toBe('ko'); w.match!.phase = FIGHT; w.fighters[1].active = false; expect(cheat(w, 'revive', 1)).toContain('not in this round');
  });
  it('whoever is back can win, and a body never counts as somebody standing', () => {
    const w = scene(); revive(w, 1); hurt(w, w.fighters[0], 999, 1); hurt(w, w.fighters[2], 999, 1); run(w, 60); expect([w.match!.phase, w.match!.winner]).toEqual([ROUND_OVER, 11]); run(w, 260); expect(w.fighters.every(f => f.of < 0)).toBe(true); expect(w.fighters).toHaveLength(3 > B ? 3 : w.fighters.length);
    const v = scene(); revive(v, 1); for (const i of [0, 1, 2]) hurt(v, v.fighters[i], 999, 1); run(v, 60); expect([v.match!.phase, v.match!.winner]).toEqual([ROUND_OVER, 0]);
  });
  it('the old body can still be kicked, burned, carried and thrown, also at the one it belonged to', () => {
    let w = scene(); revive(w, 1); let b = w.fighters[B]; const x = b.x; tap(w, F); run(w, 60); expect(b.x - x).toBeGreaterThan(35); for (let i = 0; i < 3; i++) { w.fighters[0].x = b.x - 12; const from = b.x; tap(w, F); run(w, 50); expect(b.x - from).toBeGreaterThan(20); }
    w = scene(); revive(w, 1); b = w.fighters[B]; addFire(w, b.x, b.y - 2, 60); run(w, 3); expect(burnedOut(b)).toBe(true); expect(w.fighters[1].burn).toBe(0);
    w = scene(); revive(w, 1); b = w.fighters[B]; const [f, me] = w.fighters; tap(w, G | F, G); run(w, 10); expect([f.mode, f.holding, heldBy(w, B)]).toEqual(['hold', B, 0]); run(w, 20, R); expect(b.x).toBe(f.x); Object.assign(me, { x: f.x + 70, y: floor.y, safeT: 0, vx: 0, vy: 0, grounded: true }); tap(w, F); run(w, 50); expect(me.health).toBe(85); expect(b.mode).toBe('ko');
  });
  it('somebody who carries the body keeps it in their hands', () => {
    const w = scene(), f = w.fighters[0]; tap(w, G | F, G); run(w, 10); expect(f.holding).toBe(1); revive(w, 1); expect(f.holding).toBe(B); run(w, 30); expect([f.mode, f.holding, w.fighters[1].mode]).toEqual(['hold', B, 'move']); expect(w.fighters[B].x).toBe(f.x); expect(Math.abs(w.fighters[1].x - f.x)).toBeGreaterThan(50);
  });
  it('a burned body stays burned, pieces and what sank leave nothing new', () => {
    const w = scene(); w.fighters[1].burn = -1; revive(w, 1); expect([burnedOut(w.fighters[B]), w.fighters[1].burn]).toEqual([true, 0]);
    const v = scene(); v.fighters[1].burn = -2; expect(inPieces(v, 1)).toBe(true); revive(v, 1); expect(v.fighters.some(f => f.of >= 0)).toBe(false); expect(inPieces(v, 1)).toBe(false);
  });
  it('again and again: every body stays, up to a limit, and nothing breaks with anyone pressing anything', () => {
    const w = newMatch(id, Array(8).fill(0), 0); w.match!.phase = FIGHT; let s = 5; const rnd = () => (s = (s * 16807) % 2147483647); let k: number[] = Array(8).fill(0), most = 0;
    for (let i = 0; i < 6000; i++) { if (i % 9 === 0) k = k.map(() => rnd() & rnd() & 255); if (i % 50 === 0) { const j = rnd() % 8; if (w.fighters[j].mode === 'ko') revive(w, j); else hurt(w, w.fighters[j], 999, 1); } step(w, k); most = Math.max(most, w.fighters.filter(f => f.active && f.of >= 0).length); expect(w.fighters.length).toBeLessThanOrEqual(B + MOST_BODIES); for (const f of w.fighters) if (!Number.isFinite(f.x + f.y + f.vx + f.vy) || (f.of >= 0 && f.mode !== 'ko')) throw new Error(JSON.stringify(f)); }
    expect(most).toBeGreaterThan(5);
  });
  it('arrives the same over the network, also with an empty place between', () => {
    const w = scene(); revive(w, 1); hurt(w, w.fighters[1], 999, 1); revive(w, 1); expect(w.fighters[B + 1].of).toBe(1); w.fighters[B].active = false; const v = unpackWorld(JSON.parse(JSON.stringify(packWorld(w)))); expect(v.fighters[B + 1]).toMatchObject({ of: 1, mode: 'ko' }); expect(v.fighters[B].active).toBe(false); run(v, 5); expect(v.fighters.every(f => Number.isFinite(f.x))).toBe(true);
  });
  it('computer fighters leave bodies alone and finish the match', () => {
    const w = newMatch(1, [0, 0, 0], 1), brains = [0, 1, 2].map(newBrain); let back = 0; while (w.match!.phase !== MATCH_OVER && w.tick < 60 * 500) { step(w, w.fighters.map((_, i) => brains[i] ? botInput(w, i, brains[i]) : 0)); const i = w.fighters.findIndex(f => f.active && f.of < 0 && f.mode === 'ko'); if (i >= 0 && back < 3 && w.match!.phase === FIGHT) { revive(w, i); back++; } } expect([back, w.match!.phase]).toEqual([3, MATCH_OVER]);
  });
  it('works in the practice room too, and the body does not get up', () => {
    const w = newWorld(), o = w.fighters[1]; hurt(w, o, 999, 1); run(w, 60); expect(cheat(w, 'revive', 1)).toBe('You are back!'); run(w, 700); expect([o.mode, o.health, w.fighters[B].mode, w.fighters[B].active]).toEqual(['move', 100, 'ko', true]);
  });
});
