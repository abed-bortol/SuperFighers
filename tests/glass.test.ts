import { expect, it } from 'vitest';
import { MAPS } from '../shared/map.ts';
import { FIGHT, newMatch } from '../shared/match.ts';
import { newFighter, setMode, step } from '../shared/sim.ts';

/** A dive at a pane, and where it is every tick. `gone`: the pane was already broken. */
function dive(id: number, k: number, dir: 1 | -1, gone: boolean, taken: boolean, mode: 'dive' | 'roll' = 'dive') {
  const g = MAPS[id].glass[k], up = g.h > g.w, w = newMatch(id, [0, 0, 0], 0); w.match!.phase = FIGHT; w.items = []; w.props.forEach(p => { p.hp = 0; }); w.broken = w.broken.map((_, i) => gone && i === k);
  const x = up ? g.x + g.w / 2 - dir * 26 : g.x + g.w / 2 - dir * 12, y = up ? g.y + g.h - (mode === 'dive' ? 6 : 0) : g.y - 14;
  w.fighters = [{ ...newFighter(x, y), face: dir, vx: dir * 250, vy: up ? -40 : 150 }, { ...newFighter(taken ? x + dir * 4 : 20, taken ? y : 20) }, newFighter(40, 20)]; const f = w.fighters[0]; setMode(f, mode); f.grounded = mode === 'roll';
  if (taken) { f.carrying = 1; setMode(w.fighters[1], 'carried'); }
  const path: string[] = []; for (let i = 0; i < 12; i++) { step(w, []); path.push([f.mode, f.x.toFixed(2), f.y.toFixed(2), f.vx.toFixed(1)].join()); } return { w, f, path, g, up };
}
const panes = MAPS.flatMap((m, id) => m.glass.map((g, k) => [`${m.name} ${k}`, id, k, g.h > g.w] as const));

it('there are windows and glass floors to test', () => { expect(panes.filter(p => p[3]).length).toBeGreaterThan(12); expect(panes.filter(p => !p[3]).length).toBeGreaterThan(8); });
it.each(panes)('a dive breaks the glass and flies on as if it had not been there: %s', (_, id, k) => {
  for (const dir of [1, -1] as const) for (const taken of [false, true]) {
    const a = dive(id, k, dir, false, taken), b = dive(id, k, dir, true, taken); expect(a.w.broken[k]).toBe(true); expect(a.path).toEqual(b.path);
    if (a.up) { expect(a.f.mode).not.toBe('tumble'); expect((a.f.x - a.g.x) * dir).toBeGreaterThan(8); }
  }
});
it.each(panes.filter(p => p[3]))('so does a roll: %s', (_, id, k) => { for (const dir of [1, -1] as const) { const a = dive(id, k, dir, false, false, 'roll'), b = dive(id, k, dir, true, false, 'roll'); expect(a.w.broken[k]).toBe(true); expect(a.path).toEqual(b.path); } });
