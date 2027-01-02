// How the special powers look. All drawn here, over the fighters. The rules are in shared/powers.ts.
import type { Graphics } from 'pixi.js';
import { BLAST, BLASTING, BOMBING, BUBBLE, BUBBLING, BURNING, CALL, CRANE, DASH, DASHING, FIST, FLOODING, FREEZE, FREEZING, GUARDING, GULLS, HACK, HACKING, LOWERING, NET, NETTING, PECKING, PLANE, PUNCHING, RING, RINGING, ROAR, ROARING, SHIELD, SHIELDING, SLAM, SLAMMING, STEP, STEPPING, STRIKING, SUPPLY, SUPPLYING, THUNDER, TURRET, TWIN, TWINNING, WATER, WAVE } from '../../shared/powers.ts';
import { MINIGUN } from '../../shared/weapons.ts';
import { AIM_HAND } from './fighters.ts';
import type { Fighter } from '../../shared/sim.ts';

/** The color of each power, by number. */
export const TINTS = ['', '#5fe6ff', '#4fe090', '#9fe4ff', '#ff9d3b', '#a86cff', '#d8b878', '#ffd24a', '#8a6cff', '#ffe27a', '#14e0f2', '#ff7a2c', '#ffe9a0', '#ffd24a', '#a8c060', '#8fd6cf', '#a8f0ff', '#ffc62e', '#f4f8fa', '#d8c890', '#ffb04a', '#8fb0ff', '#8ce0d2'];
/** Bits that fly away: how many, where, colors, speed, gravity, how wide. */
type Spray = (n: number, x: number, y: number, colors: string[], speed: number, g?: number, wide?: number, chips?: boolean) => void;

/** The pose during a power or in the ice. */
export function pose(f: Fighter): [string, number] {
  const t = f.modeT; if (f.mode === 'ice') return ['run', 3]; if (f.mode === 'bubble') return ['falling', Math.floor(t * 6) % 4]; if (f.mode === 'net') return ['crouch', 0];
  switch (f.power) {
    case DASH: return t < DASHING.wait ? ['guard', 0] : ['strike3', 1];
    case HACK: return ['crouch', 0];
    case FREEZE: return t < FREEZING.wait ? ['toss', 0] : ['strike1', 1];
    case WAVE: return t < BURNING.wait ? ['toss', 0] : ['strike1', 1];
    case STEP: return t > STEPPING.hit ? ['strike1', 1] : ['guard', 0];
    case SLAM: return f.struck ? ['crouch', 0] : ['hold', 0];
    case ROAR: return ['strike4', 0];
    case TWIN: case THUNDER: return ['toss', 0];
    case BLAST: return t < BLASTING.wait ? ['guard', 0] : ['strike1', 1];
    case RING: return ['hold', 0];
    case CALL: case SUPPLY: case GULLS: case CRANE: case PLANE: return ['toss', 0];
    case WATER: return t < FLOODING.wait ? ['hold', 0] : ['strike1', 1];
    case BUBBLE: case NET: return t < BUBBLING.wait ? ['toss', 0] : ['strike1', 1];
    case TURRET: return ['crouch', 0];
    case FIST: return t < PUNCHING.wait ? ['guard', 0] : ['strike1', 1];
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
/** The twin of Samar: where, which way it looks, and its pose. */
export function twin(f: Fighter, toX: number): { face: 1 | -1; anim: string; n: number; alpha: number } | undefined {
  if (f.power !== TWIN || !f.spell || f.mode === 'ko') return; const p = f.spell % TWINNING.every, far = Math.abs(toX - f.tx) > TWINNING.beside + 6, hits = !far && f.spell < TWINNING.ticks - 20 && (p < 4 || p > TWINNING.every - 9);
  return { face: toX < f.tx ? -1 : 1, anim: far ? 'strike3' : hits ? 'strike1' : 'guard', n: far ? 0 : hits ? 1 : 0, alpha: Math.min(.9, f.spell / 20, (TWINNING.ticks - f.spell) / 12 + .2) };
}
/** Flames standing on a point, `h` high. */
function blaze(g: Graphics, x: number, y: number, h: number, k: number, wide = 8) {
  for (let i = -wide / 2; i < wide / 2; i += 2) { const q = h * (1 - Math.abs(i) / (wide / 2 + 1)) * (.6 + .6 * noise(k + i * 7 + x)); box(g, x + i, y - q, 2, q, '#d9481c'); box(g, x + i, y - q * .72, 2, q * .72, '#ff9d3b'); box(g, x + i, y - q * .4, 2, q * .4, '#ffe27a'); }
}
/** Billy with his minigun in both hands. */
const armed = (f: Fighter) => f.gun === MINIGUN && f.spell > 0 && (f.mode === 'aim' || f.mode === 'move');
/** A net over somebody, standing on (x, y). */
function net(g: Graphics, x: number, y: number, w: number, h: number) { for (let i = 0; i <= 5; i++) { g.moveTo(x - w / 2 + w * i / 5, y - h + Math.abs(i - 2.5) * h * .14).lineTo(x - w / 2 - 3 + (w + 6) * i / 5, y); } for (let j = 0; j < 5; j++) g.moveTo(x - w / 2 - j * .6, y - h + j * h / 4.2 + 1).lineTo(x + w / 2 + j * .6, y - h + j * h / 4.2 + 1); g.stroke({ width: 1, color: '#d8c890' }); for (let i = 0; i <= 5; i++) box(g, x - w / 2 - 3 + (w + 6) * i / 5 - 1, y - 2, 3, 3, '#5a6478'); }
const CODE = ['.#..#.#.', '#..#...#', '.#.#..#.'];

/** What is kept between frames for each place. */
interface Trace { mode: string; power: number; struck: number; x: number; y: number; from: number; hit: number; jam: number; iced: boolean; caught?: string; shot?: number; /** A sound or a cloud of dust that comes only once. */ once?: number; charge: number; cracks?: { x: number; y: number; t: number }; orb?: { x: number; y: number }; twin?: { x: number; y: number } }
export class Magic {
  private was = new Map<number, Trace>();
  /** Behind the fighters: the far half of a ring of fire. */
  behind(g: Graphics, f: Fighter, x: number, y: number, now: number, still: boolean) {
    if (armed(f)) { const a = x - f.face * 11, b = y - (f.crouch ? 17 : 24); box(g, a - 5, b - 1, 9, 13, '#0a0d12'); box(g, a - 4, b, 7, 11, '#56702f'); box(g, a - 4, b, 7, 2, '#a8c060'); box(g, a - 2, b + 5, 3, 3, '#ffe27a'); }
    if (f.power === RING && f.spell && f.mode !== 'ko') this.ring(g, f, x, y, now, still, false);
  }
  private ring(g: Graphics, f: Fighter, x: number, y: number, now: number, still: boolean, near: boolean) {
    const k = still ? 1 : Math.floor(now / 70), r = RINGING.reach * Math.min(1, (RINGING.ticks - f.spell) / 14), low = Math.min(1, f.spell / 25); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + (still ? 0 : now / 330); if (Math.sin(a) > 0 === near) blaze(g, x + Math.cos(a) * r, y + 1 + Math.sin(a) * 4, 13 * low, k + i * 3, 6); }
  }
  reset() { this.was.clear(); }
  /** Where the twin is drawn. */
  twinAt(slot: number) { return this.was.get(slot)?.twin; }
  /** `say`: play a sound here. */
  draw(g: Graphics, slot: number, f: Fighter, x: number, y: number, me: boolean, now: number, dt: number, still: boolean, spray: Spray, say: (name: 'zap' | 'ice' | 'step' | 'typing' | 'hacked' | 'full' | 'fight' | 'spark' | 'crash' | 'dash' | 'ignite' | 'glass' | 'roar' | 'thunder' | 'blast' | 'shield' | 'pop' | 'water' | 'gull' | 'gun2' | 'wood' | 'engine' | 'throw' | 'grab' | 'heavy', vol?: number) => void, jolt: (k: number) => void) {
    const m = this.was.get(slot) ?? { mode: f.mode, power: f.power, struck: 0, x, y, from: x, hit: 0, jam: f.jam, iced: false, charge: f.charge }, color = TINTS[f.power] || '#ffffff', on = f.mode === 'power', began = on && m.mode !== 'power', t = f.modeT, k = still ? 1 : Math.floor(now / 45);
    if (me && f.charge >= 100 && m.charge < 100) say('full');
    if (began) { m.from = x; m.struck = 0; say(f.power === DASH ? 'zap' : f.power === HACK ? 'typing' : f.power === SHIELD ? 'shield' : f.power === RING ? 'ignite' : f.power === TWIN ? 'step' : f.power === CALL ? 'fight' : f.power === GULLS ? 'gull' : f.power === PLANE ? 'engine' : 'dash', .8); spray(10, x, y - 14, [color, '#fff'], 120, 0, 18); }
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
    if (on && f.power === ROAR) { if (t >= ROARING.wait && !m.struck) { m.struck = 1; say('roar'); jolt(.14); } for (let i = 0; i < 5; i++) { const q = (t - ROARING.wait - i * .07) / .42; if (q > 0 && q < 1) for (const side of [0, Math.PI]) g.moveTo(x + Math.cos(side - .6) * (8 + q * ROARING.reach), y - 20 + Math.sin(side - .6) * (8 + q * ROARING.reach)).arc(x, y - 20, 8 + q * ROARING.reach, side - .6, side + .6).stroke({ width: 3, color: i % 2 ? '#ffd24a' : '#fff6c0', alpha: (1 - q) * (side === (f.face > 0 ? 0 : Math.PI) ? .9 : .55) }); } }
    if (on && f.power === THUNDER && f.struck && t < STRIKING.end) { // a cloud gathers over the spot, then it strikes
      const a = Math.min(1, (t - STRIKING.mark) * 5) * Math.min(1, (STRIKING.end - t) * 8), top = f.ty - 92; for (const [p, q, r] of [[-20, 2, 8], [-8, -3, 11], [7, -2, 11], [20, 2, 8]]) g.circle(Math.round(f.tx + p), top + q, r).fill({ color: '#2a3350', alpha: .9 * a });
      if (t < STRIKING.hit) { if (still || Math.floor(now / 60) % 3) box(g, f.tx - STRIKING.wide, f.ty - 2, STRIKING.wide * 2, 2, '#ffe27a', .7); bolt(g, x - f.face * 9, y - 32, x - f.face * 7, y - 74, k, 5, .8); }
      else { if (m.struck < 2) { m.struck = 2; say('thunder'); jolt(.2); spray(26, f.tx, f.ty - 4, ['#ffe27a', '#fff', '#8fd6ff'], 260, 380, 16); } if (t < STRIKING.hit + .16) { bolt(g, f.tx - 3, top + 6, f.tx, f.ty - 2, k, 8); bolt(g, f.tx + 5, top + 6, f.tx + 2, f.ty - 2, k + 50, 9); g.circle(f.tx, f.ty - 4, 8).fill('#ffffff'); } }
    }
    if (on && f.power === BLAST && t < BLASTING.wait) { const q = t / BLASTING.wait, a = x + f.face * 13; g.circle(a, y - 17, 2 + q * 8).fill({ color: '#14e0f2', alpha: .9 }); g.circle(a, y - 17, 1 + q * 5).fill('#e8ffff'); for (let i = 0; i < 7; i++) { const z = i * .9 + now / 300, r = 22 * (1 - (now / 400 + i / 7) % 1); box(g, a + Math.cos(z) * r, y - 17 + Math.sin(z) * r, 2, 2, '#14e0f2'); } }
    if (f.power === BLAST && f.mode !== 'ko') {
      if (f.spell) { const dir = f.tj & 1 ? 1 : -1; if (!m.orb) { m.orb = { x: f.tx, y: f.ty }; say('blast'); jolt(.1); } m.orb.x += (f.tx - m.orb.x) * .6; m.orb.y = f.ty; const { x: a, y: b } = m.orb, s = BLASTING.size * Math.min(1, f.spell / 8); for (let i = 5; i > 0; i--) g.circle(a - dir * i * 6, b, s - i * 1.6).fill({ color: '#14e0f2', alpha: .15 }); g.circle(a, b, s).fill('#0fa8c8'); g.circle(a, b, s * .78).fill('#14e0f2'); g.circle(a + dir, b - 1, s * .48).fill('#ffffff'); if (Math.random() < dt * 40) spray(2, a - dir * 8, b, ['#14e0f2', '#e8ffff'], 60, 0, 12); }
      else if (m.orb) { spray(24, m.orb.x, m.orb.y, ['#14e0f2', '#e8ffff', '#0fa8c8'], 190, 120, 14); m.orb = undefined; }
    }
    if (f.power === RING && f.spell && f.mode !== 'ko') this.ring(g, f, x, y, now, still, true);
    if (f.power === SHIELD && f.spell) { const a = f.spell < 30 && !still ? .5 + .5 * Math.sin(now / 45) : 1; g.circle(x, y - 17, 23).fill({ color: '#ffe27a', alpha: .16 * a }); ring(g, x, y - 17, 23, '#ffd24a', .95 * a, 2); g.moveTo(x - 14, y - 29).lineTo(x - 8, y - 35).stroke({ width: 2, color: '#ffffff', alpha: a }); if (f.spell > SHIELDING.ticks - 8) ring(g, x, y - 17, 23 + (SHIELDING.ticks - f.spell) * 3, '#ffffff', .6); }
    if (f.power === TWIN && m.twin && (!f.spell || f.mode === 'ko')) { spray(20, m.twin.x, m.twin.y - 14, ['#4a2a8a', '#8a6cff', '#241a44'], 110, -30, 16); m.twin = undefined; }
    if (f.power === TWIN && f.spell && f.mode !== 'ko') { m.twin ??= { x: f.tx, y: f.ty }; m.twin.x += (f.tx - m.twin.x) * Math.min(1, dt * 30); m.twin.y += (f.ty - m.twin.y) * Math.min(1, dt * 30); if (Math.random() < dt * 18) spray(1, m.twin.x, m.twin.y - 14, ['#4a2a8a', '#8a6cff'], 30, -40, 14); }
    // The last ten: most of them fly or fall by themselves
    if (f.haste && f.mode !== 'ko') { if (Math.random() < dt * 26) spray(1, x - f.face * 4, y - 4, ['#ffd24a', '#fff6c0'], 20, -60, 16); const a = Math.min(1, f.haste / 40); for (let i = 0; i < 3; i++) { const q = (now / 500 + i / 3 + slot * .2) % 1; box(g, x - 9 + i * 8, y - q * 40, 2, 4, '#ffd24a', (1 - q) * a); } }
    const live = f.spell && f.mode !== 'ko', dir = f.tj & 1 ? 1 : -1;
    if (f.power === SUPPLY) {
      if (live && f.spell > SUPPLYING.gun) { const h = (f.spell - SUPPLYING.gun - 1) * 2.3, a = f.tx, b = f.ty - h; m.orb = { x: a, y: f.ty }; box(g, a - 9, b - 16, 18, 16, '#0a0d16'); box(g, a - 8, b - 15, 16, 14, '#6f8a40'); box(g, a - 8, b - 15, 16, 2, '#a8c060'); box(g, a - 1, b - 15, 2, 14, '#4a5c28'); box(g, a - 6, b - 9, 12, 2, '#ffffff'); for (let j = 0; j < 12; j++) { const w = Math.sqrt(144 - (12 - j) ** 2); box(g, a - w, b - 46 + j, w * 2, 1, j % 4 < 2 ? '#d8dcc0' : '#6f8a40'); } g.moveTo(a - 10, b - 34).lineTo(a - 7, b - 16).moveTo(a + 10, b - 34).lineTo(a + 7, b - 16).stroke({ width: 1, color: '#d8dcc0' }); }
      else if (m.orb) { say('wood'); spray(22, m.orb.x, m.orb.y - 8, ['#6f8a40', '#a8c060', '#4a5c28'], 190, 480, 16, true); m.orb = undefined; }
    }
    if (armed(f)) { // the belt from his back, the arm and the hands, and how long it stays
      const s = f.face, aim = f.mode === 'aim' || f.aimT > 0 ? f.aim * Math.PI / 180 : 0, c = Math.cos(aim), n = Math.sin(aim), gx = x + s * (1 + c * AIM_HAND), gy = y - (f.crouch ? 8 : 15) - n * AIM_HAND, at = (u: number, v: number) => [gx + s * (u * c + v * n), gy - u * n + v * c];
      const [ex, ey] = at(-1, 4), sway = still ? 0 : Math.sin(now / 90) * .8; for (let i = 0; i <= 13; i++) { const q = i / 13, a = x - s * 8 + (ex - x + s * 8) * q, b = y - (f.crouch ? 7 : 14) + (ey - y + (f.crouch ? 7 : 14)) * q + Math.sin(q * 3.14) * (6 + sway); box(g, a, b, 1, 3, '#0a0d12'); box(g, a, b, 1, 2, i % 2 ? '#ffc62e' : '#d08a14'); }
      const [hx, hy] = at(4, -9), x0 = x + s * 3, y0 = y - (f.crouch ? 12 : 19); for (const [w, color] of [[6, '#0a0d12'], [4, '#566a30'], [2, '#6f8a40']] as const) g.moveTo(x0, y0 - (w === 2 ? 1 : 0)).lineTo(hx, hy - (w === 2 ? 1 : 0)).stroke({ width: w, color });
      for (const [a, b] of [[hx, hy], [gx - s * 3, gy]]) { box(g, a - 3, b - 3, 6, 6, '#0a0d12'); box(g, a - 2, b - 2, 4, 4, '#5a3a20'); box(g, a - 2, b - 2, 3, 1, '#7a5230'); }
      const left = Math.min(1, f.spell / SUPPLYING.gun); box(g, x - 13, y - 62, 26, 4, '#08222a'); box(g, x - 12, y - 61, 24 * left, 2, left < .25 && Math.floor(now / 120) % 2 ? '#ff6b57' : '#ffc62e');
    }
    if (f.power === WATER) {
      if (live) { if (!m.orb) { m.orb = { x: f.tx, y: f.ty }; say('water'); } m.orb.x += (f.tx - m.orb.x) * .6; const a = m.orb.x, big = Math.min(1, (FLOODING.ticks - f.spell) / 10) * Math.min(1, f.spell / 8); for (let i = 0; i < 30; i++) { const q = i / 30, h = 34 * big * Math.sin(Math.min(1, q * 1.25) * 1.57) * (1 - Math.max(0, q - .82) * 4), X = a + dir * (i * 2 - 46); box(g, X, f.ty - h, 2, h, '#2a8188', .92); box(g, X, f.ty - h * .55, 2, h * .55, '#1c5f69', .92); box(g, X, f.ty - h - 2, 2, 3, i % 5 < 3 ? '#e9fbf5' : '#8fd6cf'); } if (Math.random() < dt * 45) spray(2, a + dir * 12, f.ty - 26, ['#e9fbf5', '#8fd6cf'], 130, 300, 10); }
      else if (m.orb) { spray(24, m.orb.x, m.orb.y - 8, ['#e9fbf5', '#8fd6cf', '#2a8188'], 180, 420, 30); m.orb = undefined; }
    }
    if (on && (f.power === BUBBLE || f.power === NET) && t < BUBBLING.wait + .12) { const q = Math.max(0, (t - .12) / BUBBLING.wait), a = x + f.face * (12 + q * 50), b = y - 20 - Math.sin(q * 3) * 8; if (t > .12) { if (f.power === BUBBLE) { g.circle(a, b, 4 + q * 9).fill({ color: '#a8f0ff', alpha: .3 }); ring(g, a, b, 4 + q * 9, '#d8fbff', 1, 1); } else net(g, a, b + 8, 10 + q * 16, 8 + q * 10); } }
    if (f.mode === 'bubble' || f.mode === 'net') {
      if (m.caught !== f.mode) { m.caught = f.mode; say(f.mode === 'net' ? 'grab' : 'pop', .8); }
      if (f.mode === 'net') { const s = still ? 0 : Math.sin(now / 24); net(g, x + s, y + 1, 32, 27); if (NETTING.time - t < .4 && Math.random() < dt * 20) spray(1, x, y - 12, ['#d8c890'], 60, 200, 16); }
      else { const s = still ? 0 : Math.sin(now / 200) * 1.2, a = x + s, b = y - 14, r = 21 + (BUBBLING.time - t < .25 ? Math.sin(now / 20) : 0); g.circle(a, b, r).fill({ color: '#a8f0ff', alpha: .22 }); ring(g, a, b, r, '#d8fbff', .95, 1.5); g.moveTo(a - 13, b - 9).lineTo(a - 8, b - 14).stroke({ width: 2, color: '#ffffff' }); }
    } else if (m.caught) { spray(22, x, y - 14, m.caught === 'net' ? ['#d8c890', '#b8a468'] : ['#ffffff', '#a8f0ff'], 170, m.caught === 'net' ? 420 : 60, 24); if (m.caught === 'bubble') say('pop'); m.caught = undefined; }
    if (f.power === TURRET) {
      if (live) {
        const up = Math.min(1, (GUARDING.ticks - f.spell) / 12) * Math.min(1, f.spell / 8) * 9, a = f.tx, b = f.ty, to = m.shot ?? 1; m.orb = { x: a, y: b }; g.moveTo(a, b - up).lineTo(a - 7, b).moveTo(a, b - up).lineTo(a + 7, b).stroke({ width: 2, color: '#3a4454' }); box(g, a - 7, b - up - 10, 15, 10, '#0a0d16'); box(g, a - 6, b - up - 9, 13, 8, '#d9971a'); box(g, a - 6, b - up - 9, 13, 2, '#ffe27a'); box(g, to > 0 ? a + 7 : a - 16, b - up - 7, 10, 4, '#3a4454'); box(g, a - 2, b - up - 6, 3, 3, Math.floor(now / 120) % 2 ? '#ff4d4d' : '#7a1420');
        const since = (GUARDING.every - f.spell % GUARDING.every) % GUARDING.every, goal = this.was.get(f.tj); if (f.tj >= 0 && goal && since < 5 && f.spell < GUARDING.ticks - 30) { const s = goal.x >= a ? 1 : -1; m.shot = s; const x0 = a + s * 17, y0 = b - up - 5, q = still ? .5 : since / 5; g.moveTo(x0, y0).lineTo(goal.x, goal.y - 14).stroke({ width: 1, color: '#ffe27a', alpha: .8 - q * .6 }); g.circle(x0, y0, 4 - since * .6).fill('#fff0a0'); if (!m.once) { m.once = 9; say('gun2', .7); } } else if (m.once === 9) m.once = 0;
      } else if (m.orb) { spray(16, m.orb.x, m.orb.y - 10, ['#d9971a', '#3a4454', '#ffe27a'], 190, 480, 12, true); say('spark'); m.orb = undefined; }
    }
    if (f.power === GULLS && live) {
      if (!m.orb) m.orb = { x: f.tx, y: f.ty }; m.orb.x += (f.tx - m.orb.x) * .5; m.orb.y += (f.ty - m.orb.y) * .5; const fight = f.spell <= PECKING.from && f.spell > 20; if (fight && f.spell % PECKING.every < 2 && !m.once) { m.once = 9; say('gull', .5); } else if (f.spell % PECKING.every > 4) m.once = 0;
      for (let i = 0; i < 6; i++) { const z = now / 145 + i * 1.05, wide = fight ? 19 : 24, a = m.orb.x + Math.cos(z) * wide, b = m.orb.y + Math.sin(z * 1.3) * (fight ? 12 : 16), s = -Math.sin(z) > 0 ? 1 : -1, u = Math.floor(now / 70 + i) % 2; box(g, a - 3, b, 7, 3, '#ffffff'); box(g, s > 0 ? a + 3 : a - 5, b - 1, 3, 3, '#ffffff'); box(g, s > 0 ? a + 6 : a - 7, b, 2, 1, '#ff9d3b'); box(g, a - 2, b + (u ? -4 : 3), 4, 4, '#c8d4dc'); box(g, a - 1, b + (u ? -6 : 6), 3, 2, '#3a4454'); }
      if (fight && Math.random() < dt * 12) spray(1, m.orb.x, m.orb.y, ['#ffffff', '#dfe6ee'], 50, 60, 20);
    } else if (f.power === GULLS) m.orb = undefined;
    if (f.power === CRANE) {
      if (live) { // it swings in, waits, falls, lies there and is gone
        const fell = f.spell <= LOWERING.lands, k2 = Math.max(0, Math.min(1, (LOWERING.falls - f.spell) / (LOWERING.falls - LOWERING.lands))), h = fell ? 0 : 84 * (1 - k2 * k2), a = f.tx + Math.max(0, f.spell - 92) * 3, b = f.ty - h, fade = Math.min(1, f.spell / 14), c0 = b - 28; if (!fell) { box(g, f.tx - LOWERING.wide, f.ty - 2, LOWERING.wide * 2, 2, '#ffe27a', Math.floor(now / 90) % 2 ? .8 : .35); if (f.spell > LOWERING.falls) g.moveTo(a - 19, c0).lineTo(a - 19, c0 - 120).moveTo(a + 19, c0).lineTo(a + 19, c0 - 120).stroke({ width: 1, color: '#c8d4dc' }); }
        box(g, a - 26, c0 - 1, 52, 30, '#0a0d16', fade); box(g, a - 25, c0, 50, 28, '#d9971a', fade); box(g, a - 25, c0, 50, 2, '#ffe27a', fade); for (let i = 4; i < 48; i += 5) { box(g, a - 25 + i, c0 + 4, 2, 21, '#8a5a0c', fade); box(g, a - 23 + i, c0 + 4, 1, 21, '#ffe27a', fade * .7); }
        if (fell && !m.once) { m.once = 1; say('crash'); jolt(.34); for (const s of [-1, 1]) spray(16, f.tx + s * 24, f.ty - 3, ['#d8cdb4', '#a08a68', '#ffe27a'], 260, 360, 12, true); }
      } else if (!on) m.once = 0;
    }
    if (f.power === PLANE && live) {
      const q = (BOMBING.ticks - f.spell) / 62, mid = f.tx, a = mid + dir * (q * 2 - 1) * 210, b = f.ty - 96, u = Math.floor(now / 40) % 2; if (q < 1.6) { box(g, a - 18, b, 36, 8, '#0a0d16'); box(g, a - 17, b + 1, 34, 6, '#3b5cc8'); box(g, a - 17, b + 1, 34, 2, '#8fb0ff'); box(g, a - dir * 17 - 4, b - 7, 7, 9, '#c43a35'); box(g, a + dir * 6 - 4, b - 4, 9, 5, '#c8f0ff'); box(g, a - 8, b + 5, 18, 3, '#c43a35'); box(g, a + dir * 18 - 1, b - (u ? 6 : 1), 2, u ? 18 : 8, '#dfe6ee'); }
      BOMBING.at.forEach((at, n) => { const left = f.spell - at; if (left > 0 && left < 26) { const z = 1 - left / 26, X = mid + dir * (n - 1) * BOMBING.apart - dir * (1 - z) * 16, Y = f.ty - 88 + z * z * 84; box(g, X - 2, Y - 3, 5, 8, '#0a0d16'); box(g, X - 1, Y - 2, 3, 6, '#c43a35'); } });
    }
    if (f.power === FIST && live) {
      const a = f.tx, b = f.ty, from = x + f.face * 15, s = Math.sign(a - from) || f.face; for (let q = Math.min(from, a); q < Math.max(from, a) - 4; q += 4) box(g, q, b - 1 + Math.floor(q / 4) % 2, 3, 2, Math.floor(q / 4) % 2 ? '#8fa6ac' : '#dfe6ee'); box(g, a - 7, b - 7, 14, 12, '#0a0d16'); box(g, a - 6, b - 6, 12, 10, '#2fa79b'); box(g, a - 6, b - 6, 12, 3, '#8ce0d2'); for (let i = 0; i < 3; i++) box(g, a + (s > 0 ? 3 : -6), b - 3 + i * 3, 3, 1, '#0a1519'); if (f.spell > PUNCHING.ticks / 2 && Math.random() < dt * 50) spray(2, a - s * 8, b, ['#ffe27a', '#ff9d3b'], 50, 0, 6); if (!m.orb) { m.orb = { x: a, y: b }; say('throw'); } if (f.tj >= 4 && !m.once) { m.once = 1; say('heavy'); spray(12, a, b, ['#fff', '#ffe27a'], 180, 200, 8); }
    } else if (f.power === FIST) { m.orb = undefined; if (!on) m.once = 0; }
    if (f.dizzy && f.mode !== 'ko') { // left and right have changed places, and for how long
      const a = Math.round(x) - 15, b = Math.round(y) - 79; box(g, a, b, 31, 17, '#08141a'); box(g, a + 1, b + 1, 29, 15, '#5a2a8a'); box(g, a + 8, b + 4, 17, 2, '#ffe27a'); box(g, a + 6, b + 11, 17, 2, '#8ff6ff'); for (let i = 0; i < 4; i++) { box(g, a + 4 + i, b + 5 - i, 1, i * 2 + 1, '#ffe27a'); box(g, a + 26 - i, b + 12 - i, 1, i * 2 + 1, '#8ff6ff'); } box(g, a, b + 18, 31, 2, '#08222a'); box(g, a, b + 18, 31 * f.dizzy / ROARING.dizzy, 2, '#ffe27a');
    }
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
      const a = Math.round(x) - 7, b = Math.round(y) - 75, red = still || Math.floor(now / 160) % 2 ? '#c8283c' : '#7a1420'; box(g, a, b, 15, 13, '#08141a'); box(g, a + 1, b + 1, 13, 11, red); CODE.forEach((r, j) => [...r].forEach((p, i) => { if (p === '#') box(g, a + 3 + i, b + 4 + j, 1, 1, '#ffffff'); })); box(g, a, b + 14, 15, 2, '#08222a'); box(g, a, b + 14, 15 * f.jam / HACKING.jam, 2, '#4fe090');
    }
    Object.assign(m, { mode: f.mode, power: f.power, x, y, jam: f.jam, charge: f.charge }); this.was.set(slot, m);
  }
}
