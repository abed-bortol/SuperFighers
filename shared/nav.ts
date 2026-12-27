// Where a fighter can stand on a map, and how to get from one place to another. Used by the computer fighters.
import { MAPS, type Box } from './map.ts';

export type Way = 'walk' | 'jump' | 'leap' | 'fall' | 'drop' | 'up' | 'down' | 'pass';
export interface Edge { to: number; way: Way; cost: number }
export interface Spot { x: number; y: number; go: Edge[];
  /** 1 + the pane this place is on, if it is only glass. */
  pane: number }
export interface Nav { spots: Spot[]; near: (x: number, y: number) => number }
const STEP = 12;
const cache: Nav[] = [];

export function navOf(map: number): Nav {
  if (cache[map]) return cache[map];
  const m = MAPS[map], floors: Box[] = [...m.solids, ...m.platforms, ...m.glass], ys = [...new Set(floors.map(b => b.y))].sort((a, b) => a - b), rows = new Map<number, number[]>();
  const blocked = (x: number, y: number, tall: number) => m.solids.some(b => x + 5 > b.x && x - 5 < b.x + b.w && y > b.y + 0.01 && y - tall < b.y + b.h);
  const spots: Spot[] = [];
  for (const y of ys) {
    const row: number[] = []; if (y >= m.sea + 10) continue;
    for (let x = STEP / 2; x < m.w; x += STEP) if (floors.some(b => b.y === y && x > b.x - 3 && x < b.x + b.w + 3) && !blocked(x, y, 14)) { row.push(spots.length); const on = (b: Box) => b.y === y && x > b.x - 3 && x < b.x + b.w + 3; spots.push({ x, y, go: [], pane: m.solids.some(on) || m.platforms.some(on) ? 0 : m.glass.findIndex(on) + 1 }); }
    rows.set(y, row);
  }
  const free = (x0: number, y0: number, x1: number, y1: number, tall = 24) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5) || 1; for (let i = 0; i <= n; i++) if (blocked(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, tall)) return false; return true; };
  const near = (x: number, y: number) => {
    let best = -1, d = 1e9;
    for (const [fy, row] of rows) { if (fy < y - 4 || fy > y + 44) continue; for (const i of row) { const e = Math.abs(spots[i].x - x) + Math.max(0, fy - y) * 0.6; if (Math.abs(spots[i].x - x) <= 14 && e < d) { d = e; best = i; } } }
    return best;
  };
  const link = (a: number, b: number, way: Way, cost: number) => { if (a >= 0 && b >= 0 && a !== b) spots[a].go.push({ to: b, way, cost }); };
  const thin = (x: number, y: number) => m.platforms.some(b => b.y === y && x + 5 > b.x && x - 5 < b.x + b.w) && !m.solids.some(b => b.y === y && x + 5 > b.x && x - 5 < b.x + b.w) && !m.glass.some(b => b.y === y && x + 5 > b.x && x - 5 < b.x + b.w);
  const between = (x: number, y0: number, y1: number) => floors.some(b => x + 5 > b.x && x - 5 < b.x + b.w && b.y > y0 + 0.5 && b.y < y1 - 0.5);
  spots.forEach((p, i) => {
    for (const [y, row] of rows) {
      const up = p.y - y; if (up > 54 || up < -330) continue;
      for (const j of row) {
        if (j === i) continue; const q = spots[j], dx = Math.abs(p.x - q.x); if (dx > 112) continue;
        if (Math.abs(up) <= 1) { if (dx <= STEP) link(i, j, 'walk', dx); else if (dx > 20 && dx <= 94 && !spots.some(o => Math.abs(o.y - p.y) <= 1 && Math.abs(o.x - (p.x + Math.sign(q.x - p.x) * STEP)) < 1) && free(p.x, p.y, p.x, p.y - 34) && free(p.x, p.y - 34, q.x, y - 34) && free(q.x, y - 34, q.x, y)) link(i, j, 'leap', dx + (dx > 44 ? 110 : 40)); }
        else if (up > 1) { if (dx <= 40 && free(p.x, p.y, p.x, y - 2) && free(p.x, y - 2, q.x, y - 2)) link(i, j, 'jump', dx + up + 30); }
        else {
          const hurt = -up > 112 ? 120 + (-up - 112) * 3 : 0;
          if (dx <= STEP && free(q.x, p.y - 1, q.x, y - 1, 14) && !between(q.x, p.y, y)) {
            if (dx > 1 && !floors.some(b => Math.abs(b.y - p.y) <= 1 && q.x + 5 > b.x && q.x - 5 < b.x + b.w)) link(i, j, 'fall', dx - up * 0.6 + hurt);
            else if (dx < 1 && thin(p.x, p.y) && !m.ladders.some(l => Math.abs(l.x + 6 - p.x) < 11 && Math.abs(l.y - p.y) < 2)) link(i, j, 'drop', 20 - up * 0.6 + hurt);
          } else if (dx > STEP && dx <= (up <= -40 ? 112 : 80) && -up < 60 && !hurt && free(p.x, p.y, p.x, p.y - 34) && free(p.x, p.y - 34, q.x, p.y - 34) && free(q.x, p.y - 34, q.x, y) && !between(q.x, p.y - 34, y)) link(i, j, 'leap', dx + (dx > 80 ? 130 : 50));
        }
      }
    }
  });
  for (const l of m.ladders) { const a = near(l.x + 6, l.y), b = near(l.x + 6, l.y + l.h); link(b, a, 'up', l.h * 1.7 + 10); link(a, b, 'down', l.h * 1.7 + 10); }
  for (const h of m.hatches) { const o = m.hatches[h.to]; link(near(h.x, h.y), near(o.x, o.y), 'pass', 20); }
  return cache[map] = { spots, near };
}

/** The cheapest way from one spot to every other: what it costs, and which spot and edge come just before. */
export function routes(nav: Nav, from: number, avoid: (s: Spot, i: number) => number) {
  const n = nav.spots.length, cost = new Float64Array(n).fill(Infinity), by = new Int32Array(n).fill(-1), via: (Edge | undefined)[] = new Array(n), heap: number[] = [from], key: number[] = [0];
  cost[from] = 0;
  const swap = (a: number, b: number) => { [heap[a], heap[b]] = [heap[b], heap[a]]; [key[a], key[b]] = [key[b], key[a]]; };
  while (heap.length) {
    const i = heap[0], k = key[0], last = heap.pop()!, lk = key.pop()!;
    if (heap.length) { heap[0] = last; key[0] = lk; for (let a = 0; ;) { let c = a * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && key[c + 1] < key[c]) c++; if (key[c] >= key[a]) break; swap(a, c); a = c; } }
    if (k > cost[i]) continue;
    for (const e of nav.spots[i].go) {
      const c = k + e.cost + avoid(nav.spots[e.to], e.to); if (c >= cost[e.to]) continue;
      cost[e.to] = c; by[e.to] = i; via[e.to] = e; heap.push(e.to); key.push(c);
      for (let a = heap.length - 1; a;) { const p = a - 1 >> 1; if (key[p] <= key[a]) break; swap(a, p); a = p; }
    }
  }
  const path = (to: number) => { const out: { at: number; edge: Edge }[] = []; if (!Number.isFinite(cost[to])) return out; for (let i = to; i !== from && by[i] >= 0; i = by[i]) out.unshift({ at: by[i], edge: via[i]! }); return out; };
  return { cost, path };
}
