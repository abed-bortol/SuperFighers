// How the special powers look. All drawn here, over the fighters. The rules are in shared/powers.ts.
import type { Graphics } from 'pixi.js';
import { BURNING, DASH, DASHING, FREEZE, FREEZING, HACK, HACKING, SLAM, SLAMMING, STEP, STEPPING, WAVE } from '../../shared/powers.ts';
import type { Fighter } from '../../shared/sim.ts';

/** The color of each power, by number. */
export const TINTS = ['', '#5fe6ff', '#4fe090', '#9fe4ff', '#ff9d3b', '#a86cff', '#d8b878'];
/** Bits that fly away: how many, where, colors, speed, gravity, how wide. */
type Spray = (n: number, x: number, y: number, colors: string[], speed: number, g?: number, wide?: number, chips?: boolean) => void;

/** The pose during a power or in the ice. */
export function pose(f: Fighter): [string, number] {
  const t = f.modeT; if (f.mode === 'ice') return ['run', 3];
  switch (f.power) {
    case DASH: return t < DASHING.wait ? ['guard', 0] : ['strike3', 1];
    case HACK: return ['crouch', 0];
    case FREEZE: return t < FREEZING.wait ? ['toss', 0] : ['strike1', 1];
    case WAVE: return t < BURNING.wait ? ['toss', 0] : ['strike1', 1];
    case STEP: return t > STEPPING.hit ? ['strike1', 1] : ['guard', 0];
    case SLAM: return f.struck ? ['crouch', 0] : ['hold', 0];
  }
  return ['guard', 0];
}
/** How much of the fighter is seen, and in which color. */
export const veil = (f: Fighter): [number, string] => f.mode === 'ice' ? [1, '#9fdcff'] : f.zap && f.mode !== 'ko' && f.zap % 6 < 3 ? [1, '#7fdcff'] : f.mode === 'power' && f.power === STEP ? f.struck ? [Math.min(1, (f.modeT - STEPPING.wait) * 9 + .3), f.modeT < STEPPING.hit ? '#8a5cd0' : '#ffffff'] : [Math.max(0, 1 - Math.max(0, f.modeT - .08) * 7), '#8a5cd0'] : [1, '#ffffff'];

const noise = (n: number) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const box = (g: Graphics, x: number, y: number, w: number, h: number, color: string, alpha = 1) => { g.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)).fill({ color, alpha }); };
/** Lightning from one point to another, never the same twice. */
function bolt(g: Graphics, x0: number, y0: number, x1: number, y1: number, k: number, wild: number, alpha = 1) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 14)), l = Math.hypot(x1 - x0, y1 - y0) || 1, pts = Array.from({ length: n + 1 }, (_, i) => { const q = i / n, j = i && i < n ? (noise(i * 5 + k) - .5) * 2 * wild : 0; return [x0 + (x1 - x0) * q - (y1 - y0) / l * j, y0 + (y1 - y0) * q + (x1 - x0) / l * j]; });
  for (const [width, color] of [[3, '#35c4ef'], [1, '#f2ffff']] as const) { g.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) g.lineTo(x, y); g.stroke({ width, color, alpha }); }
}
const ring = (g: Graphics, x: number, y: number, r: number, color: string, alpha: number, width = 2) => { g.circle(x, y, r).stroke({ width, color, alpha }); };
const CODE = ['.#..#.#.', '#..#...#', '.#.#..#.'];

/** What is kept between frames for each place. */
interface Trace { mode: string; power: number; struck: number; x: number; y: number; from: number; hit: number; jam: number; iced: boolean; charge: number; cracks?: { x: number; y: number; t: number } }
export class Magic {
  private was = new Map<number, Trace>();
  reset() { this.was.clear(); }
  /** `say`: play a sound here. */
  draw(g: Graphics, slot: number, f: Fighter, x: number, y: number, me: boolean, now: number, dt: number, still: boolean, spray: Spray, say: (name: 'zap' | 'ice' | 'step' | 'typing' | 'hacked' | 'full' | 'crash' | 'dash' | 'ignite' | 'glass', vol?: number) => void, jolt: (k: number) => void) {
    const m = this.was.get(slot) ?? { mode: f.mode, power: f.power, struck: 0, x, y, from: x, hit: 0, jam: f.jam, iced: false, charge: f.charge }, color = TINTS[f.power] || '#ffffff', on = f.mode === 'power', began = on && m.mode !== 'power', t = f.modeT, k = still ? 1 : Math.floor(now / 45);
    if (me && f.charge >= 100 && m.charge < 100) say('full');
    if (began) { m.from = x; m.struck = 0; say(f.power === DASH ? 'zap' : f.power === HACK ? 'typing' : 'dash', .8); spray(10, x, y - 14, [color, '#fff'], 120, 0, 18); }
    if (on && t < .35 && f.power !== HACK) { ring(g, x, y - 15, 6 + t * 90, color, 1 - t / .35); ring(g, x, y - 15, 2 + t * 60, '#ffffff', .8 - t / .5, 1); }
    if (on) switch (f.power) {
      case DASH:
        if (t < DASHING.wait) for (let i = 0; i < 2; i++) bolt(g, x - 14 + i * 24, y - 36, x - 9 + i * 16, y - 2, k + i * 9, 5);
        else { for (let i = 0; i < 3; i++) bolt(g, m.from, y - 8 - i * 8, x, y - 8 - i * 8, k + i * 31, 5); if (Math.random() < dt * 60) spray(2, x, y - 14, ['#5fe6ff', '#fff'], 120, 60, 10); }
        break;
      case HACK: {
        const s = f.face, a = x + s * 15; box(g, a - 7, y - 14, 15, 12, '#040406'); box(g, a - 6, y - 13, 13, 9, '#0c2b1c'); box(g, a - 8, y - 3, 17, 3, '#aab2c0'); for (let i = 0; i < 3; i++) box(g, a - 5, y - 12 + i * 3, 2 + noise(i + k) * 9, 1, '#4fe090');
        box(g, x - 11, y - 34, 22, 4, '#08222a'); box(g, x - 10, y - 33, 20 * Math.min(1, t / HACKING.time), 2, '#4fe090'); if (Math.floor(t * 7) !== Math.floor((t - dt) * 7)) say('typing', .5); break;
      }
      case FREEZE: if (t >= FREEZING.wait) { if (!m.struck) { m.struck = 1; say('ice'); } const q = (t - FREEZING.wait) / .16; if (q < 1.3) for (let i = 0; i < 22; i++) { const d = 14 + (FREEZING.reach - 14) * i / 22; if (d / FREEZING.reach < q && d / FREEZING.reach > q - .6) box(g, x + f.face * d, y - 18 + (noise(i + k) - .5) * (4 + i * .5), 2 + i % 2, 2, i % 2 ? '#ffffff' : '#9fe4ff', .95); } } break;
      case WAVE: if (t >= BURNING.wait && !m.struck) { m.struck = 1; say('ignite'); } break;
      case STEP:
        if (t > .06 && !m.hit) { m.hit = 1; spray(18, x, y - 14, ['#5a2a8a', '#a86cff', '#2e1a44'], 90, -30, 14); }
        if (Math.hypot(x - m.x, y - m.y) > 14 && m.hit === 1) { m.hit = 2; say('step'); spray(22, x, y - 14, ['#5a2a8a', '#a86cff', '#2e1a44'], 110, -30, 16); } break;
      case SLAM: if (f.struck && !m.struck) { m.struck = 1; m.cracks = { x, y, t: 0 }; say('crash'); jolt(.34); for (const s of [-1, 1]) spray(18, x + s * 16, y - 2, ['#d8cdb4', '#a08a68', '#6f5f4a'], 260, 420, 24, true); } break;
    }
    else m.hit = 0;
    if (m.cracks) { // rings of dust running outwards, and the floor broken for a moment
      const c = m.cracks; c.t += dt; if (c.t > 1.4) m.cracks = undefined; else { const q = c.t / .4; if (q < 1) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const d = SLAMMING.reach * q - i * 6; if (d > 4) box(g, c.x + s * d - 2, c.y - (13 - i * 2) * (1 - q * .7), 4, (13 - i * 2) * (1 - q * .7), i % 2 ? '#d8cdb4' : '#a08a68', .9 - q * .6); } for (const s of [-1, 1]) for (let i = 0; i < 5; i++) box(g, c.x + s * (4 + i * 9) - (s < 0 ? 9 : 0), c.y + 1 + (i % 2) * 2, 9, 2, '#0a0d16', Math.min(.8, 1.4 - c.t)); }
    }
    if (f.mode === 'ice') {
      if (!m.iced) { m.iced = true; say('ice', .8); spray(14, x, y - 16, ['#ffffff', '#9fe4ff'], 110, 200, 20); }
      const left = FREEZING.ice - t, sway = left < .35 && !still ? Math.sin(now / 16) : 0, a = Math.round(x + sway) - 14, b = Math.round(y) - 39; box(g, a, b, 28, 39, '#a8ecff', .38); for (const [p, q, w, h] of [[0, 0, 28, 2], [0, 0, 2, 39], [26, 0, 2, 39], [0, 37, 28, 2], [5, 5, 8, 2], [5, 9, 2, 8], [19, 26, 5, 2]]) box(g, a + p, b + q, w, h, '#f0fdff', .9);
    } else if (m.iced) { m.iced = false; say('glass', .7); spray(26, x, y - 16, ['#ffffff', '#a8ecff', '#5fb8e8'], 220, 520, 22, true); }
    if (f.zap && f.mode !== 'ko') { bolt(g, x - 10, y - 32, x + 9, y - 3, k + slot * 7, 6); bolt(g, x + 9, y - 30, x - 8, y - 6, k + slot * 7 + 40, 6); }
    if (f.jam && f.mode !== 'ko') { // the sign over a gun that does not work, and how long
      if (!m.jam) { say('hacked'); for (let i = 0; i < 4; i++) spray(3, x + f.face * 10, y - 16, ['#4fe090', '#d8ffe8'], 90, 0, 8); }
      const a = Math.round(x) - 7, b = Math.round(y) - 62, red = still || Math.floor(now / 160) % 2 ? '#c8283c' : '#7a1420'; box(g, a, b, 15, 13, '#08141a'); box(g, a + 1, b + 1, 13, 11, red); CODE.forEach((r, j) => [...r].forEach((p, i) => { if (p === '#') box(g, a + 3 + i, b + 4 + j, 1, 1, '#ffffff'); })); box(g, a, b + 14, 15, 2, '#08222a'); box(g, a, b + 14, 15 * f.jam / HACKING.jam, 2, '#4fe090');
    }
    Object.assign(m, { mode: f.mode, power: f.power, x, y, jam: f.jam, charge: f.charge }); this.was.set(slot, m);
  }
}
