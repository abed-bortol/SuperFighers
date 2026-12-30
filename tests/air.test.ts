import { expect, it } from 'vitest';
import { loadAt } from '../shared/arms.ts';
import { MAPS } from '../shared/map.ts';
import { Btn, newFighter, newWorld, step, type World } from '../shared/sim.ts';
import { FLAMER } from '../shared/weapons.ts';

const H = Btn.shoot, run = (w: World, n: number, a = 0) => { for (let i = 0; i < n; i++) step(w, [a]); };
it.each(MAPS.map((m, i) => [m.name, i] as const))('nothing ever burns in the air on %s: every flame has a floor, a crate or a container under it', (_, id) => {
    let all = 0; const m = MAPS[id];
    for (const p of [...m.starts, ...m.spots.slice(0, 6)]) for (const face of [1, -1] as const) for (const aim of [-50, 0, 25, 60]) {
      const w = newWorld(id); w.items = []; w.fighters = [{ ...newFighter(p.x, p.y), face, gun: FLAMER, ammo: 25 }]; run(w, 1); run(w, 2, H); w.fighters[0].aim = aim;
      for (let i = 0; i < 130; i++) { run(w, 1); if (i % 5) continue; for (const q of w.fires) {
        const load = q.on && q.on < 0 ? loadAt(w, -1 - q.on) : undefined, below = load ? [load] : q.on ? [{ ...m.props[q.on - 1], x: w.props[q.on - 1].x, y: w.props[q.on - 1].y }] : [...m.solids, ...m.platforms]; all++;
        if (!below.some(b => q.x >= b.x - 4 && q.x <= b.x + b.w + 4 && Math.abs(b.y - q.y) < 3)) throw new Error(`${m.name}: fire in the air at ${q.x | 0},${q.y | 0}, shot from ${p.x},${p.y} ${face} ${aim}, on ${q.on}`);
      } }
    } expect(all).toBeGreaterThan(300);
}, 20000);
