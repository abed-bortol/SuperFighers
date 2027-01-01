// Looks for the five arenas with elevators. All drawn here, like the rest of the game.
import type { GameMap, Load } from '../../shared/map.ts';
import { R, canvas, rail, stripes, windowAt } from './brush.ts';
import { SOFT_BEHIND, SOFT_DECOR, SOFT_LIGHTS, SOFT_LOOKS, SOFT_MOVERS } from './soft.ts';
import type { Theme } from './themes.ts';

type G = CanvasRenderingContext2D; type P = [number, number];
const INK = '#0a0d16'; let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const disc = (g: G, x: number, y: number, r: number, c: string) => { for (let k = -Math.floor(r); k <= r; k++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - k * k))); R(g, x - w, y + k, w * 2, 1, c); } };
const oval = (g: G, x: number, y: number, a: number, b: number, c: string) => { for (let k = -Math.floor(b); k <= b; k++) { const w = Math.round(a * Math.sqrt(Math.max(0, 1 - k * k / b / b))); R(g, x - w, y + k, w * 2, 1, c); } };
const line = (g: G, x0: number, y0: number, x1: number, y1: number, c: string, s = 1) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) R(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, s, s, c); };
const poly = (g: G, pts: P[], c: string) => {
  const y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1]));
  for (let y = Math.floor(y0); y <= y1; y++) { const xs: number[] = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if ((p[1] <= y + .5) !== (q[1] <= y + .5)) xs.push(p[0] + (q[0] - p[0]) * (y + .5 - p[1]) / (q[1] - p[1])); }); xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) R(g, xs[i], y, xs[i + 1] - xs[i], 1, c); }
};
/** Colors from top to bottom, with a dotted edge between them. */
const bands = (g: G, w: number, h: number, cs: string[]) => { const s = h / cs.length; cs.forEach((c, i) => { R(g, 0, i * s, w, s + 1, c); if (i) for (let r = 0; r < 4; r++) for (let x = (r % 2) * 2; x < w; x += r > 1 ? 4 : 8) R(g, x, i * s + r * 2 - 2, 2, 1, cs[i - 1]); }); };

type Stone = [string, string, string];
const BLUE: Stone = ['#8ff6ff', '#29b6d8', '#d8ffff'], PINK: Stone = ['#ff9cf0', '#c03fb8', '#ffe0ff'], GREEN: Stone = ['#b6ffb0', '#3fbf72', '#eaffe0'];
/** Three crystals growing from one place. `up` -1: they hang down. */
function crystal(g: G, x: number, y: number, s: number, [a, b, d]: Stone, flip = 1, up = 1) {
  for (const [dx, h, w, l] of [[-9, 17, 7, -5], [8, 22, 8, 6], [0, 34, 10, 1]]) {
    const X = x + dx * s * flip, L = l * s * flip, hh = h * s * up, ww = w * s;
    poly(g, [[X - ww / 2, y], [X - ww / 2 + L * .7, y - hh * .75], [X + L, y - hh], [X + ww / 2 + L * .7, y - hh * .72], [X + ww / 2, y]], INK); poly(g, [[X - ww / 2 + 1, y], [X - ww / 2 + L * .7 + 1, y - hh * .74], [X + L, y - hh + 2 * up], [X + ww / 2 + L * .7 - 1, y - hh * .71], [X + ww / 2 - 1, y]], b);
    poly(g, [[X - ww / 2 + 1, y], [X - ww / 2 + L * .7 + 1, y - hh * .74], [X + L, y - hh + 2 * up], [X + L * .2, y]], a); line(g, X + ww * .2, y - 2 * up, X + ww * .2 + L * .7, y - hh * .66, d);
  }
}
const CRYSTALS: [number, number, number, Stone, number, number][] = [[30, 470, 1.3, BLUE, 1, 1], [268, 470, .9, PINK, -1, 1], [868, 470, 1.4, PINK, -1, 1], [636, 470, .8, BLUE, 1, 1], [38, 365, .8, PINK, 1, 1], [860, 365, .9, GREEN, -1, 1], [88, 260, .7, BLUE, 1, 1], [812, 260, .8, BLUE, -1, 1], [470, 40, 1.2, PINK, 1, -1], [180, 40, 1, BLUE, -1, -1], [730, 40, 1.1, GREEN, 1, -1], [450, 526, 1.1, BLUE, 1, 1]];

const cloud = (g: G, x: number, y: number, s: number, c: string, hi?: string) => {
  for (const [dx, dy, r] of [[0, 0, 16], [20, -7, 20], [44, -2, 17], [62, 3, 12], [-16, 4, 11]]) disc(g, x + dx * s, y + dy * s, r * s, c);
  if (hi) for (const [dx, dy, r] of [[0, 0, 16], [20, -7, 20], [44, -2, 17]]) for (let a = 3.5; a < 5.4; a += .05) R(g, x + dx * s + Math.cos(a) * r * s, y + dy * s + Math.sin(a) * r * s, 3, 2, hi); R(g, x - 26 * s, y + 6 * s, 100 * s, 10 * s, c);
};
const ship = (g: G, x: number, y: number, a: number, b: number, c: string, hi: string, lo: string, stripe: string) => {
  oval(g, x, y, a + 1, b + 1, INK); oval(g, x, y, a, b, lo); oval(g, x, y - 2, a - 1, b - 3, c); oval(g, x - a * .05, y - b * .32, a * .8, b * .42, hi);
  for (const k of [-.62, -.3, 0, .3, .62]) for (let j = -Math.floor(b); j < b; j++) { const w = Math.sqrt(Math.max(0, 1 - j * j / b / b)); R(g, x + a * k * w + a * k * .2, y + j, 1, 1, lo); } for (let j = -5; j < 6; j++) { const w = Math.round(a * Math.sqrt(Math.max(0, 1 - j * j / b / b))); R(g, x - w, y + j + 6, w * 2, 1, stripe); }
};
/** A gear wheel. `n` teeth. */
const gear = (r: number, c: string, hi: string, lo: string, n: number) => canvas(r * 2 + 16, r * 2 + 16, g => {
  const x = r + 8, y = r + 8; for (let i = 0; i < n; i++) { const q = i / n * Math.PI * 2; for (let k = r - 3; k < r + 6; k++) disc(g, x + Math.cos(q) * k, y + Math.sin(q) * k, Math.max(2, r * .1), lo); }
  disc(g, x, y, r, lo); disc(g, x - 1, y - 1, r - 2, c); for (let i = 0; i < 5; i++) { const q = i / 5 * Math.PI * 2; disc(g, x + Math.cos(q) * r * .55, y + Math.sin(q) * r * .55, r * .2, '#00000055'); }
  for (let q = 0; q < 6.3; q += .04) R(g, x + Math.cos(q) * (r - 4), y + Math.sin(q) * (r - 4), 1, 1, hi); disc(g, x, y, r * .18, hi); disc(g, x, y, r * .09, INK);
});
const pendulum = () => canvas(52, 356, g => { R(g, 24, 0, 4, 330, '#3f2c18'); R(g, 25, 0, 1, 330, '#e8c070'); disc(g, 26, 330, 25, INK); disc(g, 26, 330, 23, '#c98a2c'); disc(g, 23, 327, 17, '#ffd070'); disc(g, 19, 323, 7, '#fff4c8'); });
const dome = (g: G, x: number, y: number, w: number, h: number, c: string) => { for (let k = 0; k <= h; k++) { const q = Math.sqrt(Math.max(0, 1 - (1 - k / h) ** 2)) * w / 2; g.globalAlpha = .55; R(g, x - q, y - h + k, q * 2, 1, c); g.globalAlpha = 1; R(g, x - q, y - h + k, 2, 1, '#c8fff4'); R(g, x + q - 2, y - h + k, 2, 1, '#7fd0d6'); } for (let a = 3.5; a < 4.4; a += .02) R(g, x + Math.cos(a) * (w / 2 - 8), y + Math.sin(a) * (h - 8), 3, 2, '#e8fffa'); };

type DeepName = 'mine' | 'sky' | 'clock' | 'abyss' | 'forge';
export const DEEP_THEMES: Record<DeepName, Theme> = {
  mine: { sky: ['#0c0818', '#100b20', '#140e28', '#181030', '#1c1238', '#201540'], weather: 'none', drop: '', glow: '#ffbe6e', water: [['#8ff6ff', '#1b6f9c', '#0d3350'], ['#29b6d8', '#14507a', '#0a2840']], span: [300, 300],
    far: g => { seed = 9; for (let i = 0; i < 50; i++) { const x = rnd() * 480, y = rnd() * 380, a = 14 + rnd() * 34, b = 6 + rnd() * 16; for (const o of [-480, 0, 480]) oval(g, x + o, y, a, b, i % 3 ? '#120c22' : '#241a40'); } },
    slab: { main: '#5a4a6e', hi: '#a78cc4', lo: '#322843', line: '#483a5a' }, thin: ['#e0b070', '#6b4426'], ground: ['#6d5a86', '#9a84b8', '#43355a', '#2a203c'] },
  sky: { sun: 6, sky: ['#4a58a4', '#6a63b0', '#a878b4', '#e08fa4', '#ffb08c', '#ffd9a0'], weather: 'none', drop: '', glow: '#ffc878', water: [['#ffffff', '#fff4e4', '#ffe0cc'], ['#fff0dc', '#ffdcc0', '#ffd0b0']], splash: ['#ffffff', '#fff4e4', '#ffe0cc'],
    far: g => { seed = 21; disc(g, 330, 196, 40, '#fff4c8'); disc(g, 330, 196, 32, '#fffdf0'); for (let i = 0; i < 9; i++) { const x = 40 + i * 52, y = 90 + rnd() * 190, s = .4 + rnd() * .6, c = ['#d997b4', '#f0b0a8', '#ffd0b0'][i % 3]; for (const o of [-480, 0, 480]) cloud(g, x + o, y, s, c, i % 2 ? '#fff0d8' : undefined); } for (const [x, y, s] of [[110, 70, .3], [380, 110, .22]]) { ship(g, x, y, 90 * s, 34 * s, '#8a6aa8', '#b498cc', '#5e4680', '#5e4680'); R(g, x - 22 * s, y + 42 * s, 44 * s, 10 * s, '#5e4680'); } },
    front: () => canvas(240, 90, g => { for (const [y, s, c, hi] of [[20, 1.15, '#fff4e4', '#ffffff'], [36, 1.3, '#ffe0cc', '#fff8ee']] as const) for (let i = 0; i < 3; i++) for (const o of [-240, 0, 240]) cloud(g, i * 80 + (y > 30 ? 44 : 4) + o, y, s, c, hi); R(g, 0, 48, 240, 42, '#ffe0cc'); }),
    slab: { main: '#a8643c', hi: '#f0c08a', lo: '#6b3a22', line: '#874c2c' }, thin: ['#ffe9c0', '#a8733f'], ground: ['#a8643c', '#f0c08a', '#874c2c', '#6b3a22'] },
  clock: { sky: ['#100a1c', '#140d22', '#181028', '#1c132e', '#201634', '#24193a'], weather: 'none', drop: '', glow: '#ffbe5a',
    far: g => { for (let r = 0; r < 24; r++) for (let k = (r % 2) * 20 - 20; k < 480; k += 40) R(g, k, r * 16, 39, 15, (r * 5 + k) % 7 < 2 ? '#1e152c' : '#181124'); },
    slab: { main: '#7a5a34', hi: '#e8c070', lo: '#3f2c18', line: '#5c4226' }, thin: ['#ffe090', '#7a5320'], ground: ['#8a7a8e', '#c4b4c8', '#5a4c62', '#3a3044'] },
  abyss: { sky: ['#1f7fa0', '#1a6c92', '#155a82', '#114a70', '#0d3b5e', '#0a2d4c'], weather: 'rise', drop: '#c8fff4', glow: '#a8f0e0',
    far: g => {
      for (const [x, w] of [[60, 36], [190, 50], [330, 40], [430, 30]]) for (let y = 0; y < 330; y += 2) { g.globalAlpha = .1 * (1 - y / 330); for (const o of [0, 480]) R(g, x + o - y * .35, y, w + y * .2, 2, '#c8fff4'); } g.globalAlpha = 1;
      // a giant swims by, far away
      const X = 250, Y = 74, k = .62, at = (x: number, y: number): P => [X + x * k, Y + y * k]; poly(g, [at(-170, 6), at(-150, -26), at(-60, -46), at(40, -34), at(110, -8), at(170, -30), at(160, 0), at(178, 26), at(110, 8), at(20, 26), at(-90, 34), at(-150, 26)], '#1f6a92'); poly(g, [at(-60, 26), at(-20, 66), at(-10, 22)], '#175a80'); for (let i = 0; i < 13; i++) disc(g, X + (-130 + i * 19) * k, Y + 8 + Math.sin(i) * 2, 1, '#a8fff0'); disc(g, X - 138 * k, Y - 5, 2, '#ffe27a');
      for (let i = 0; i < 5; i++) { const x = 20 + i * 26, y = 50 + (i % 2) * 12 + i * 5; poly(g, [[x, y], [x + 10, y - 3], [x + 16, y], [x + 10, y + 3]], '#2f8fb0'); poly(g, [[x, y], [x - 5, y - 3], [x - 5, y + 3]], '#2f8fb0'); }
      for (let x = 0; x < 480; x += 2) { const h = 60 + Math.sin(x / 480 * Math.PI * 4) * 26 + Math.sin(x / 480 * Math.PI * 10) * 9; R(g, x, 330 - h, 2, 200, '#0a2a44'); } },
    slab: { main: '#8fa6ac', hi: '#e8f6f4', lo: '#4a6068', line: '#6f868e' }, thin: ['#ffe27a', '#4a6068'], ground: ['#5a8a7a', '#a0d0a8', '#2f5a5c', '#1c3c46'] },
  forge: { sky: ['#120a10', '#180c12', '#200f14', '#2a1418', '#3a1a1c', '#4a2220'], weather: 'rise', drop: '#ffa040', glow: '#ffc882', water: [['#ffe070', '#ff9a2c', '#e8501c'], ['#ff9a2c', '#c8401a', '#8a2a14']], splash: ['#fff0a0', '#ff9a2c', '#e8501c'],
    far: g => { for (let x = 0; x < 480; x += 60) { R(g, x, 0, 5, 380, '#1c1016'); R(g, x, 0, 1, 380, '#30202a'); } for (const x of [80, 320]) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R(g, x + i * 26, 70 + j * 24, 23, 20, ['#6a3424', '#54281e', '#7a4028'][(i + j) % 3]); },
    slab: { main: '#6b6470', hi: '#b8b0b8', lo: '#3a343e', line: '#524c58' }, thin: ['#ffb060', '#5a3a34'], ground: ['#6b6470', '#b8b0b8', '#4a434e', '#2a242e'] },
};

/** Behind everything, the size of the map. */
export const BEHIND: Record<string, (g: G, m: GameMap) => void> = {
  'Crystal Deep': g => {
    seed = 65; bands(g, 900, 540, ['#120c22', '#181030', '#1e143c', '#241848', '#2a1c52', '#33205c']); for (let i = 0; i < 70; i++) oval(g, rnd() * 900, 50 + rnd() * 400, 14 + rnd() * 40, 6 + rnd() * 18, i % 3 ? '#1a1230' : '#2c2050');
    for (let i = 0; i < 9; i++) crystal(g, 60 + i * 100 + rnd() * 30, 430 - rnd() * 250, .8 + rnd() * 1.3, i % 2 ? ['#3a3f7a', '#2a2f62', '#5058a0'] : ['#5a2f78', '#43235e', '#8048a0'], i % 2 ? 1 : -1);
    for (let x = 20; x < 900; x += 26) poly(g, [[x - 9, 38], [x + 9, 38], [x + rnd() * 4, 52 + rnd() * 44]], '#2a203c');
    for (const x of [96, 176, 706, 800]) for (const [y, h] of [[284, 81], [391, 79]]) { R(g, x, y, 8, h, '#4d2f1a'); R(g, x, y, 2, h, '#8a5a34'); R(g, x - 14, y, 36, 6, '#6b4426'); R(g, x - 14, y, 36, 2, '#a8733f'); }
  },
  'Cloud Harbor': g => {
    seed = 73; for (let i = 0; i < 8; i++) cloud(g, 280 + rnd() * 330, 130 + rnd() * 320, .5 + rnd() * .8, ['#e8a4b0', '#f6bca8', '#ffd8b4'][i % 3], i % 2 ? '#fff0d8' : undefined);
    ship(g, 168, 250, 166, 62, '#c8553f', '#f08a5c', '#7a2a26', '#ffe0a0'); for (const x of [60, 110, 226, 276]) line(g, x, 302, x < 168 ? x + 6 : x - 6, 420, '#5a3a2a'); R(g, 14, 250, 16, 46, '#7a2a26'); poly(g, [[6, 214], [34, 240], [34, 262], [6, 290]], '#ffe0a0');
    R(g, 30, 357, 250, 63, '#7a4a2c'); for (let y = 364; y < 420; y += 9) R(g, 30, y, 250, 1, '#5f3620'); for (const x of [104, 154, 204]) windowAt(g, x, 374, 30, 26, true); R(g, 24, 432, 262, 16, '#6b3a22'); poly(g, [[24, 446], [286, 446], [250, 466], [60, 466]], '#54301f');
    for (const x of [624, 690, 770, 850]) { R(g, x, 150, 6, 390, '#6b3a22'); R(g, x, 150, 2, 390, '#a8733f'); } for (let y = 200; y < 540; y += 50) { line(g, 630, y, 690, y + 50, '#874c2c'); line(g, 770, y, 690, y + 50, '#874c2c'); }
    R(g, 650, 347, 176, 93, '#8a5636'); for (let y = 355; y < 440; y += 9) R(g, 650, y, 176, 1, '#6e4229'); for (const x of [668, 716]) windowAt(g, x, 364, 34, 28, true); R(g, 690, 242, 130, 93, '#7a4a2c'); for (let y = 250; y < 335; y += 9) R(g, 690, y, 130, 1, '#5f3620'); windowAt(g, 744, 262, 40, 28, true);
    poly(g, [[694, 135], [826, 135], [760, 96]], '#b8433a'); poly(g, [[694, 135], [760, 96], [760, 102], [706, 135]], '#ff9a7a'); R(g, 758, 60, 3, 38, '#5a3a2a'); poly(g, [[761, 62], [792, 70], [761, 80]], '#ffe27a');
    R(g, 320, 44, 250, 8, INK); R(g, 321, 45, 248, 6, '#a8733f'); R(g, 321, 45, 248, 2, '#f0c08a'); oval(g, 445, 24, 132, 23, INK); oval(g, 445, 24, 130, 21, '#4a8a9c'); oval(g, 438, 16, 100, 9, '#8fd0d6'); for (const x of [350, 400, 490, 540]) line(g, x, 36, x, 45, '#5a3a2a');
  },
  'Midnight Clock': g => {
    seed = 81; bands(g, 900, 540, ['#171024', '#1d142c', '#231835', '#291c3c', '#2f2042', '#352348']); for (let r = 0; r < 34; r++) for (let k = (r % 2) * 18 - 18; k < 900; k += 36) R(g, k, r * 16, 35, 15, (r * 5 + k) % 7 < 2 ? '#2a1e3c' : '#221832');
    const x = 450, y = 250; disc(g, x, y, 168, '#120c1c'); disc(g, x, y, 162, '#7a5320'); disc(g, x, y, 158, '#e8c070'); disc(g, x, y, 150, '#3c4f96'); disc(g, x, y, 149, '#5a78bc'); disc(g, x, y, 128, '#7f9ad0'); disc(g, x + 34, y - 36, 34, '#e8e4cc'); disc(g, x + 42, y - 42, 26, '#fbf8e8'); for (let i = 0; i < 40; i++) { const a = rnd() * 6.3, q = rnd() * 120; R(g, x + Math.cos(a) * q, y + Math.sin(a) * q, 2, 1, '#e0ecff'); }
    for (const [a, w, h] of [[-96, 30, 60], [-60, 22, 84], [-32, 34, 50], [8, 26, 72], [40, 36, 56], [80, 24, 40]]) R(g, x + a, y + 126 - h, w, h - (Math.abs(a + w / 2) > 70 ? 26 : 2), '#34467a'); for (let i = 0; i < 14; i++) R(g, x - 90 + rnd() * 180, y + 66 + rnd() * 42, 3, 3, '#ffd98a');
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; for (let k = i % 5 ? 139 : 134; k < 146; k++) disc(g, x + Math.cos(a) * k, y + Math.sin(a) * k, i % 5 ? 1 : 3, '#2a1e3c'); } for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; line(g, x + Math.cos(a) * 24, y + Math.sin(a) * 24, x + Math.cos(a) * 118, y + Math.sin(a) * 118, '#2a1e3c', 2); }
    for (const [a, l, w] of [[-1.62, 104, 5], [-1.95, 70, 7]]) for (let k = -18; k < l; k++) disc(g, x + Math.cos(a) * k, y + Math.sin(a) * k, Math.max(1, w * (1 - k / l * .7)), '#171024'); disc(g, x, y, 11, '#171024'); disc(g, x, y, 7, '#e8c070');
    for (const bx of [60, 840]) { R(g, bx - 1, 50, 3, 22, '#7a4f12'); poly(g, [[bx - 9, 72], [bx + 10, 72], [bx + 20, 102], [bx - 19, 102]], INK); poly(g, [[bx - 8, 73], [bx + 9, 73], [bx + 18, 101], [bx - 17, 101]], '#c98a2c'); poly(g, [[bx - 6, 75], [bx - 2, 75], [bx - 6, 99], [bx - 13, 99]], '#ffe090'); disc(g, bx, 104, 4, '#7a4f12'); }
    R(g, 0, 505, 900, 35, '#0c0814');
  },
  'Abyss Station': g => {
    for (const x of [12, 24, 300, 592, 880, 890]) for (let k = 0; k < 110 + (x * 7) % 50; k += 3) R(g, x + Math.sin(k * .09 + x) * 5, 480 - k, 3, 4, k % 12 < 6 ? '#2f8a5a' : '#4fb070');
    dome(g, 160, 430, 250, 122, '#1c5a68'); dome(g, 740, 430, 250, 122, '#1c5a68'); dome(g, 180, 325, 190, 120, '#1f6676'); dome(g, 720, 325, 190, 120, '#1f6676'); dome(g, 450, 220, 330, 118, '#22707e');
    g.globalAlpha = .8; R(g, 410, 92, 80, 388, '#1f6a78'); g.globalAlpha = 1; for (const x of [410, 486]) { R(g, x, 92, 4, 388, '#c8fff4'); R(g, x + 1, 92, 1, 388, '#7fd0d6'); } for (let y = 130; y < 480; y += 38) R(g, 410, y, 80, 2, '#5fb0b8');
    for (const [x, y] of [[90, 372], [150, 372], [700, 372], [760, 372]]) { R(g, x, y, 44, 30, INK); R(g, x + 2, y + 2, 40, 26, '#0f3a4a'); for (let k = 0; k < 4; k++) R(g, x + 5, y + 6 + k * 5, 10 + ((x + k * 13) % 22), 2, ['#6ff0e0', '#ffe27a', '#ff7a6b', '#6ff0e0'][k]); }
    for (const [x, y] of [[222, 430], [640, 430]]) { R(g, x, y - 40, 20, 40, INK); R(g, x + 1, y - 39, 18, 34, '#3fd0a0'); R(g, x + 1, y - 39, 18, 3, '#c8ffe8'); disc(g, x + 10, y - 20, 5, '#1f7a68'); R(g, x - 1, y - 5, 22, 5, '#8fa6ac'); }
  },
  'Ember Foundry': g => {
    bands(g, 900, 540, ['#160c12', '#1e1016', '#2a141a', '#3a1a1c', '#52221c', '#70301e']); for (let x = 0; x < 900; x += 60) { R(g, x, 0, 5, 540, '#22131a'); R(g, x, 0, 1, 540, '#3a2028'); }
    for (const x of [60, 246, 564, 750]) { R(g, x, 60, 90, 110, '#120a10'); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) R(g, x + 4 + i * 29, 64 + j * 26, 25, 22, ['#c8602e', '#a44426', '#d47a3c'][(i + j) % 3]); }
    poly(g, [[370, 0], [530, 0], [560, 120], [545, 250], [355, 250], [340, 120]], INK); poly(g, [[373, 0], [527, 0], [556, 120], [541, 248], [359, 248], [344, 120]], '#4a3a40'); poly(g, [[373, 0], [400, 0], [380, 120], [388, 248], [359, 248], [344, 120]], '#74606a'); for (const y of [40, 90, 140, 190]) R(g, 344, y, 212, 5, '#2a1e24');
    R(g, 418, 196, 64, 54, INK); R(g, 421, 199, 58, 51, '#ff7a1e'); R(g, 428, 206, 44, 44, '#ffc84a'); R(g, 438, 216, 24, 34, '#fff4c0'); for (const x of [212, 570]) { R(g, x, 18, 120, 14, INK); R(g, x + 1, 19, 118, 12, '#5a5460'); R(g, x + 1, 19, 118, 3, '#b8b0b8'); }
    R(g, 440, 250, 20, 290, '#ff7a1e'); R(g, 444, 250, 12, 290, '#ffc84a'); R(g, 448, 250, 4, 290, '#fff4c0');
    for (const x of [14, 686]) { R(g, x, 347, 200, 93, '#241820'); for (let y = 355; y < 440; y += 10) R(g, x, y, 200, 1, '#1a1018'); } for (const x of [40, 790]) { R(g, x, 380, 50, 60, INK); R(g, x + 2, 382, 46, 56, '#3a2c34'); disc(g, x + 25, 410, 15, '#ff7a1e'); disc(g, x + 25, 410, 10, '#ffd060'); for (let k = -12; k < 14; k += 6) R(g, x + 25 + k, 396, 2, 28, '#1a1018'); }
    for (const x of [366, 526]) { R(g, x, 452, 8, 88, '#2a242e'); R(g, x, 452, 2, 88, '#6b6470'); }
  },
};
/** Small things on top of the floors. */
export const DECOR: Record<string, (g: G, m: GameMap) => void> = {
  'Crystal Deep': g => { for (const [x, y, s, c, f, u] of CRYSTALS) crystal(g, x, y, s, c, f, u); R(g, 700, 466, 160, 2, '#8d93a6'); for (let x = 700; x < 860; x += 10) R(g, x, 468, 6, 2, '#4d2f1a'); R(g, 805, 444, 44, 18, INK); R(g, 806, 445, 42, 16, '#6b7080'); R(g, 806, 445, 42, 3, '#a9adb8'); for (const x of [814, 838]) { disc(g, x, 463, 4, INK); disc(g, x, 463, 2, '#a9adb8'); } crystal(g, 820, 446, .45, BLUE); crystal(g, 836, 446, .4, GREEN, -1); },
  'Cloud Harbor': g => { rail(g, 24, 420, 40); rail(g, 806, 440, 70); rail(g, 90, 205, 60); },
  'Abyss Station': g => { for (const [x, c] of [[330, '#ff7a6b'], [574, '#ff9ce0'], [16, '#ffb05c'], [874, '#ff7a6b']] as const) for (let k = 0; k < 5; k++) { line(g, x, 480, x + (k - 2) * 7, 466 - (k % 2) * 8, c, 3); disc(g, x + (k - 2) * 7 + 1, 465 - (k % 2) * 8, 2, '#ffe8d8'); } },
  'Ember Foundry': g => { for (const [x, w] of [[320, 260], [660, 226], [14, 226]]) stripes(g, x, 443, w, 4); },
};
/** Lights that belong to the place: x, y, how far, color, how strong. */
export const PLACE_LIGHTS: Record<string, [number, number, number, string, number][]> = {
  'Crystal Deep': CRYSTALS.map(([x, y, s, c, , u]) => [x, y - 20 * s * u, 70 + 45 * s, c === BLUE ? '#40c8f0' : c === PINK ? '#e060d8' : '#60e090', .8]),
  'Midnight Clock': [[450, 250, 260, '#86a8f0', .5]],
  'Abyss Station': [[160, 390, 140, '#60e8d8', .45], [740, 390, 140, '#60e8d8', .45], [450, 170, 170, '#60e8d8', .45]],
  'Ember Foundry': [[450, 230, 190, '#ffa840', 1.1], [65, 410, 80, '#ff8428', .7], [815, 410, 80, '#ff8428', .7], ...[60, 280, 450, 620, 840].map((x): [number, number, number, string, number] => [x, 500, 190, '#ff6a20', .75])],
};
export const DEEP_LAMPS: Record<string, P[]> = {
  'Crystal Deep': [[150, 391], [800, 391], [330, 160], [560, 160], [104, 284], [780, 284]], 'Cloud Harbor': [[130, 327], [190, 327], [700, 347], [770, 347], [764, 242]], 'Midnight Clock': [[100, 367], [800, 367], [90, 262], [810, 262], [120, 157], [780, 157]],
  'Abyss Station': [[120, 337], [240, 337], [660, 337], [790, 337], [390, 232], [510, 232]], 'Ember Foundry': [[90, 347], [810, 347], [90, 242], [800, 242]],
};
/** What turns or swings behind the floors: where, the picture, turns for each second, or how far it swings. */
export interface Mover { x: number; y: number; art: () => HTMLCanvasElement; spin?: number; swing?: number }
const brass = (x: number, y: number, r: number, spin: number, n = 12, old = false): Mover => ({ x, y, spin, art: () => old ? gear(r, '#8a6a4a', '#e0c8a0', '#4a3420', n) : gear(r, '#a87430', '#ffe090', '#5a3a10', n) });
const propeller = () => canvas(44, 44, g => { for (let a = 0; a < 4; a++) line(g, 22, 22, 22 + Math.cos(a * 1.57 + .5) * 19, 22 + Math.sin(a * 1.57 + .5) * 19, '#ffe0a0', 2); disc(g, 22, 22, 6, INK); });
export const MOVERS: Record<string, Mover[]> = {
  'Midnight Clock': [brass(96, 204, 40, .5), brass(166, 304, 28, -.8, 9), brass(806, 202, 40, -.5, 13), brass(734, 304, 28, .9, 9, true), brass(90, 410, 36, .6, 12, true), brass(812, 410, 38, -.55), brass(220, 50, 34, .7, 10), brass(680, 50, 34, -.7, 10), { x: 450, y: 101, swing: .34, art: pendulum }],
  'Cloud Harbor': [{ x: 70, y: 470, spin: 9, art: propeller }, { x: 240, y: 470, spin: 9, art: propeller }],
};
/** How the elevators of a map look: body, light and dark edge, rope. Two ropes, or a chain. */
interface Looks { main: string; hi: string; lo: string; rope: string; two?: boolean; chain?: boolean }
const LOOKS: Record<DeepName, Looks> = {
  mine: { main: '#8a5a34', hi: '#e0b070', lo: '#4d2f1a', rope: '#c9b08a' }, sky: { main: '#b8433a', hi: '#ffb08a', lo: '#6e2420', rope: '#5a3a2a' }, clock: { main: '#c98a2c', hi: '#ffe090', lo: '#7a4f12', rope: '#e8c070', chain: true }, abyss: { main: '#d98a2c', hi: '#ffe0a0', lo: '#7a4a12', rope: '#dfe8ea' }, forge: { main: '#5a5460', hi: '#c8c0c8', lo: '#2f2a34', rope: '#a8a0a8', two: true, chain: true },
};
Object.assign(BEHIND, SOFT_BEHIND); Object.assign(DECOR, SOFT_DECOR); Object.assign(PLACE_LIGHTS, SOFT_LIGHTS); Object.assign(MOVERS, SOFT_MOVERS); Object.assign(LOOKS, SOFT_LOOKS);
export const liftLooks = (m: GameMap) => LOOKS[m.theme as DeepName] ?? LOOKS.forge;
export const liftArt = (m: GameMap, d: Load) => canvas(d.w + 2, 12, g => { const c = liftLooks(m); R(g, 0, 0, d.w + 2, 12, INK); R(g, 1, 1, d.w, 10, c.main); R(g, 1, 1, d.w, 2, c.hi); R(g, 1, 9, d.w, 2, c.lo); stripes(g, 3, 4, d.w - 4, 4); });
