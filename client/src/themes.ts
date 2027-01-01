// Looks for the maps after Crane Deck: skies, building materials and what stands behind the fighters.
import type { Box, GameMap, Solid } from '../../shared/map.ts';
import { DEEP_LAMPS, DEEP_THEMES } from './depths.ts';
import { SOFT_LAMPS, SOFT_THEMES } from './soft.ts';
import { R, canvas, rail, stripes, windowAt } from './brush.ts';

type G = CanvasRenderingContext2D;
type Name = GameMap['theme'];
interface Slab { main: string; hi: string; lo: string; line: string }
export interface Theme {
  sky: string[]; cloud?: string; far: (g: G) => void;
  /** Water below the map, front and back. Without it there is only darkness. */
  water?: [hi: string, mid: string, low: string][];
  /** How high the sun stands, in degrees. Without it, it is night. */
  sun?: number;
  /** Water only from here, this wide. */ span?: [x: number, w: number]; /** Something else than waves at the surface, 240 wide. */ front?: () => HTMLCanvasElement; /** Colors of a splash. */ splash?: string[];
  /** `rise`: bubbles or sparks go up. */ weather: 'rain' | 'snow' | 'dust' | 'rise' | 'none'; drop: string; storm?: boolean; glow: string;
  slab: Slab; thin: [top: string, body: string]; ground: [top: string, speck: string, body: string, dark: string];
}
let seed = 77;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const INK = '#0a0d16';

/** A row of towers with some lit windows. */
function skyline(g: G, base: number, c: string, lights: string[], low: number, high: number, wide = 34) {
  for (let x = 0; x < 480;) {
    const w = Math.min(480 - x, wide * (.6 + rnd() * .8)), h = low + rnd() * (high - low); R(g, x, base - h, w, h + 200, c);
    if (rnd() > .6) R(g, x + w / 2, base - h - 14, 2, 14, c);
    for (let y = base - h + 6; y < base + 90; y += 8) for (let k = 4; k < w - 4; k += 7) if (rnd() > .72) R(g, x + k, y, 3, 3, lights[Math.floor(rnd() * lights.length)]);
    x += w + (rnd() > .7 ? 6 : 0);
  }
}
/** Hills or mountains that repeat every 480. */
function ridge(g: G, base: number, tall: number, c: string, cap?: string, steps = 1) {
  for (let x = 0; x < 480; x += steps) {
    const a = x / 480 * Math.PI * 2, h = tall * (.55 + .25 * Math.sin(a * 2 + 1) + .14 * Math.sin(a * 5) + .06 * Math.sin(a * 11 + 2)), y = Math.round((base - h) / steps) * steps;
    R(g, x, y, steps, 400, c); if (cap) R(g, x, y, steps, 5 + (x * 7) % 9, cap);
  }
}
const disc = (g: G, x: number, y: number, r: number, c: string) => { for (let k = -r; k <= r; k += 2) { const w = Math.floor(Math.sqrt(r * r - k * k) / 2) * 2; R(g, x - w, y + k, w * 2, 2, c); } };
const stars = (g: G, n: number, c: string) => { for (let i = 0; i < n; i++) R(g, rnd() * 480, rnd() * 190, 1 + (i % 5 ? 0 : 1), 1, c); };

export const THEMES: Record<Exclude<Name, 'storm'>, Theme> = {
  yard: { sky: ['#0d1238', '#131a4e', '#1b2566', '#27337d', '#3b4592', '#5a5aa0'], cloud: '#1a2360', weather: 'none', drop: '', glow: '#ffd9a0',
    far: g => { stars(g, 60, '#c9d4ff'); disc(g, 360, 70, 22, '#f3efcf'); disc(g, 368, 64, 16, '#dcd8b4'); ridge(g, 262, 60, '#1a2052'); for (const [x, h] of [[70, 90], [92, 76], [300, 100]]) { R(g, x, 250 - h, 12, h + 30, '#12173f'); R(g, x - 2, 250 - h, 16, 4, '#12173f'); R(g, x + 4, 246 - h, 3, 3, '#ff6b57'); } ridge(g, 292, 40, '#10153a'); for (let x = 0; x < 480; x += 9) { const h = 10 + (x * 31) % 17; for (let k = 0; k < h; k += 2) R(g, x + 4 - k / 5, 268 - h + k + (x * 7) % 6, 1 + k / 2.5, 2, '#0c1030'); } },
    slab: { main: '#a9adb8', hi: '#e8eaf0', lo: '#6b7080', line: '#878c9a' }, thin: ['#e8eaf0', '#7d8294'], ground: ['#b6c24a', '#e2e67c', '#5d6a2c', '#3a451f'] },
  city: { sky: ['#0b0a24', '#130f36', '#1d154a', '#2b1c5e', '#41266f', '#5f337c'], cloud: '#1a1343', weather: 'none', drop: '', glow: '#ffe0a8',
    far: g => { stars(g, 40, '#d8ccff'); disc(g, 110, 64, 17, '#f0e2ff'); skyline(g, 250, '#1c1546', ['#6a55a8', '#8a6fc0'], 40, 130); skyline(g, 300, '#120d31', ['#ffd98a', '#ffb765', '#8fd6ff'], 50, 150, 46); },
    slab: { main: '#9b98ab', hi: '#dedbea', lo: '#625f75', line: '#7f7c91' }, thin: ['#dedbea', '#6f6c83'], ground: ['#9b98ab', '#dedbea', '#625f75', '#3a3850'] },
  pump: { sky: ['#0a1512', '#0c1a16', '#0f211b', '#122821', '#163027', '#1a382d'], weather: 'none', drop: '', glow: '#c8ffb0', water: [['#b8f28a', '#4f9c4a', '#1e4a2c'], ['#5f9c56', '#2f6638', '#173b24']],
    far: g => { for (let y = 0; y < 380; y += 22) for (let x = (y / 22 % 2) * 20; x < 480; x += 40) { R(g, x, y, 38, 20, '#10231c'); R(g, x, y, 38, 1, '#17332a'); } for (const [y, h] of [[60, 16], [150, 24], [250, 14]]) { R(g, 0, y, 480, h, '#1d4034'); R(g, 0, y + 2, 480, 2, '#2f6350'); for (let x = 30; x < 480; x += 96) { R(g, x, y - 3, 8, h + 6, '#17332a'); } } for (const x of [80, 230, 400]) { R(g, x, 0, 18, 380, '#1a3a2f'); R(g, x + 3, 0, 2, 380, '#2f6350'); } },
    slab: { main: '#6f8f7e', hi: '#b7d8c0', lo: '#3c5a4c', line: '#557565' }, thin: ['#d9e8b0', '#5b7a52'], ground: ['#6f8f7e', '#b7d8c0', '#3c5a4c', '#22382e'] },
  reef: { sun: 3, sky: ['#3a1a4e', '#6a2759', '#a53d5c', '#dc6250', '#f5934f', '#ffc56b'], cloud: '#7d2f5c', weather: 'none', drop: '', glow: '#ffcf8a', water: [['#ffd9a0', '#c0566a', '#5a2a56'], ['#ff9d6b', '#8c3d62', '#45204b']],
    far: g => { disc(g, 240, 236, 46, '#ffe6a0'); disc(g, 240, 236, 34, '#fff6cf'); for (const [x, w, h] of [[20, 70, 60], [120, 30, 26], [330, 90, 84], [440, 36, 40]]) for (let k = 0; k < h; k += 3) R(g, x + k * .35 + (k * 7) % 5, 270 - k, w - k * .7, 3, '#6b2a55'); for (const [x, y] of [[90, 110], [110, 122], [360, 90], [382, 98]]) { R(g, x - 4, y, 4, 1, '#3a1a4e'); R(g, x, y + 1, 2, 1, '#3a1a4e'); R(g, x + 2, y, 4, 1, '#3a1a4e'); } R(g, 0, 268, 480, 200, '#8c3d62'); for (let i = 0; i < 40; i++) R(g, 205 + rnd() * 70, 270 + i * 2, 6 + rnd() * 16, 1, '#ffc56b'); },
    slab: { main: '#8a5636', hi: '#d79a62', lo: '#54301f', line: '#6e4229' }, thin: ['#e8b57a', '#7a4a2c'], ground: ['#6d5a6b', '#a68c9a', '#4a3a4c', '#2f2334'] },
  frost: { sky: ['#0b1c3a', '#123055', '#1f4a75', '#356b94', '#5c93b4', '#93c0d0'], weather: 'snow', drop: '#ffffff', glow: '#ffe0b0', water: [['#e8fbff', '#5fa8c8', '#1f5674'], ['#9cd2e4', '#3c7c9e', '#1b4760']],
    far: g => { stars(g, 50, '#e8f6ff'); for (let x = 0; x < 480; x += 2) { const y = 60 + Math.sin(x / 480 * Math.PI * 4) * 16 + Math.sin(x / 480 * Math.PI * 10) * 6; for (let k = 0; k < 46; k += 3) { g.globalAlpha = .22 * (1 - k / 46); R(g, x, y + k, 2, 3, k < 16 ? '#8affc0' : '#6fd0ff'); } } g.globalAlpha = 1; ridge(g, 270, 120, '#2f5c84', '#d8eef8', 4); ridge(g, 300, 70, '#234a6e', '#a9cfe2', 4); },
    slab: { main: '#7f96a8', hi: '#eaf6fb', lo: '#4a6074', line: '#677e91' }, thin: ['#f4fbff', '#5f7a90'], ground: ['#f4fbff', '#cfe6f0', '#7fb0c8', '#467a98'] },
  canyon: { sun: 40, sky: ['#4a86b8', '#6fa3c4', '#9cbfc6', '#cdd3b8', '#efd59c', '#f7c27c'], cloud: '#8fb6cc', weather: 'dust', drop: '#f0c890', glow: '#ffd08a',
    far: g => { disc(g, 90, 80, 20, '#fff6d8'); for (const [x, w, y] of [[30, 90, 190], [190, 60, 170], [330, 120, 200]]) { R(g, x, y, w, 200, '#d98e5c'); R(g, x - 8, y + 34, w + 16, 200, '#d98e5c'); R(g, x, y, w, 4, '#f0b27c'); for (let k = 12; k < 100; k += 14) R(g, x - (k > 34 ? 8 : 0), y + k, w + (k > 34 ? 16 : 0), 3, '#c87a4c'); } R(g, 0, 268, 480, 200, '#c26f45'); for (let k = 0; k < 480; k += 60) R(g, k, 262 + (k / 60 % 3) * 2, 44, 10, '#c26f45'); },
    slab: { main: '#a8643c', hi: '#eab07a', lo: '#6b3a22', line: '#874c2c' }, thin: ['#e8b878', '#7d4a28'], ground: ['#e59a5c', '#ffc78a', '#b5613a', '#7c3b28'] },
  neon: { sky: ['#12061f', '#1b0a2e', '#280f40', '#3a1552', '#521b62', '#6d2470'], weather: 'rain', drop: '#ff9ce0', glow: '#ff9ce8',
    far: g => { skyline(g, 230, '#241040', ['#8f4bc0', '#c05ab0'], 60, 190); skyline(g, 300, '#170a2b', ['#ff6fcf', '#5fe6ff', '#ffe27a'], 70, 190, 50); for (const [x, y, c] of [[60, 120, '#ff4fb8'], [214, 90, '#3fe0ff'], [390, 130, '#ffd24a']] as const) { R(g, x, y, 12, 54, '#0c0518'); R(g, x + 1, y + 1, 10, 52, c); for (let k = 5; k < 50; k += 11) { R(g, x + 3, y + k, 6, 6, '#0c0518'); R(g, x + 5, y + k + 2, 2, 2, c); } } },
    slab: { main: '#5d4a78', hi: '#b79be0', lo: '#34274a', line: '#4a3a62' }, thin: ['#7ff0ff', '#3a3560'], ground: ['#6a5a86', '#a88fd0', '#3a2f55', '#231b38'] },
  ...DEEP_THEMES, ...SOFT_THEMES,
};

// ---------- letters, 5 high ----------
const GLYPHS: Record<string, string[]> = {
  S: ['###', '#..', '###', '..#', '###'], T: ['###', '.#.', '.#.', '.#.', '.#.'], O: ['###', '#.#', '#.#', '#.#', '###'], R: ['##.', '#.#', '##.', '#.#', '#.#'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'], C: ['###', '#..', '#..', '#..', '###'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], L: ['#..', '#..', '#..', '#..', '###'], E: ['###', '#..', '##.', '#..', '###'],
  P: ['###', '#.#', '###', '#..', '#..'], A: ['###', '#.#', '###', '#.#', '#.#'], I: ['#', '#', '#', '#', '#'], H: ['#.#', '#.#', '###', '#.#', '#.#'], F: ['###', '#..', '##.', '#..', '#..'], ' ': ['..', '..', '..', '..', '..'],
};
function text(g: G, x: number, y: number, s: string, size: number, c: string, shade?: string) {
  for (const ch of s) { const rows = GLYPHS[ch]; rows.forEach((row, r) => [...row].forEach((p, k) => { if (p !== '#') return; if (shade) R(g, x + k * size + 1, y + r * size + 1, size, size, shade); R(g, x + k * size, y + r * size, size, size, c); })); x += (rows[0].length + 1) * size; }
}
const widthOf = (s: string, size: number) => [...s].reduce((n, ch) => n + (GLYPHS[ch][0].length + 1) * size, -size);
function sign(g: G, x: number, y: number, s: string, c: string, back = '#120a1c') { const w = widthOf(s, 2) + 8; R(g, x, y, w, 18, INK); R(g, x + 1, y + 1, w - 2, 16, back); R(g, x + 1, y + 1, w - 2, 1, c); R(g, x + 1, y + 16, w - 2, 1, c); text(g, x + 4, y + 4, s, 2, c); }

// ---------- rooms and furniture ----------
/** The wall behind a room: bricks, tiles or boards in two dark tones. */
function inside(g: G, x: number, y: number, w: number, h: number, kind: 'brick' | 'tile' | 'plank' | 'cave', a: string, b: string, c: string) {
  R(g, x, y, w, h, a);
  if (kind === 'brick') { for (let r = 0; r * 7 < h; r++) for (let k = (r % 2) * 7; k < w; k += 14) if ((r * 5 + k) % 9 < 6) R(g, x + k, y + r * 7, Math.min(12, w - k), Math.min(6, h - r * 7), b); }
  else if (kind === 'tile') for (let r = 0; r < h; r += 16) for (let k = 0; k < w; k += 16) { R(g, x + k, y + r, Math.min(15, w - k), Math.min(15, h - r), b); if ((k + r) % 48 === 0) R(g, x + k + 2, y + r + 2, 5, 1, c); }
  else if (kind === 'plank') for (let r = 0; r < h; r += 9) { R(g, x, y + r, w, Math.min(8, h - r), b); R(g, x + (r * 13) % w, y + r, 1, Math.min(8, h - r), a); }
  else for (let i = 0; i < w * h / 160; i++) { const k = rnd() * (w - 14), r = rnd() * (h - 8); R(g, x + k, y + r, 6 + rnd() * 8, 3 + rnd() * 4, b); R(g, x + k, y + r, 4, 1, c); }
  R(g, x, y + h - 14, w, 14, a); R(g, x, y + h - 14, w, 1, c); // skirting
  R(g, x, y, w, 5, 'rgba(0,0,0,.35)');
}
const bars = (g: G, x: number, y: number, w: number, h: number) => { R(g, x, y, w, 3, '#8d93a6'); R(g, x, y + h - 4, w, 3, '#5d6276'); for (let k = 0; k <= w - 2; k += 8) { R(g, x + k, y, 2, h, '#7d8396'); R(g, x + k, y, 1, h, '#b9bfd0'); } R(g, x + w / 2 - 6, y + h / 2, 12, 10, '#5d6276'); R(g, x + w / 2 - 1, y + h / 2 + 3, 3, 4, INK); };
const bunk = (g: G, x: number, y: number) => { for (const k of [0, 18]) { R(g, x, y - 8 - k, 38, 3, '#5d6276'); R(g, x + 2, y - 12 - k, 34, 4, '#8b5a4a'); R(g, x + 2, y - 13 - k, 9, 4, '#d8d4c4'); } R(g, x, y - 28, 2, 28, '#5d6276'); R(g, x + 36, y - 28, 2, 28, '#5d6276'); };
const desk = (g: G, x: number, y: number, top: string, leg: string) => { R(g, x, y - 18, 40, 3, top); R(g, x + 2, y - 15, 3, 15, leg); R(g, x + 26, y - 15, 12, 15, leg); R(g, x + 28, y - 12, 8, 1, top); R(g, x + 28, y - 7, 8, 1, top); R(g, x + 8, y - 30, 15, 12, INK); R(g, x + 10, y - 28, 11, 8, '#8fe0a0'); R(g, x + 28, y - 23, 5, 5, '#d9483b'); };
const cabinet = (g: G, x: number, y: number, c: string, hi: string, lo: string) => { R(g, x, y - 38, 24, 38, INK); R(g, x + 1, y - 37, 22, 37, c); R(g, x + 1, y - 37, 22, 2, hi); for (const k of [26, 14]) { R(g, x + 3, y - k - 8, 18, 9, lo); R(g, x + 9, y - k - 5, 6, 2, hi); } };
const chimney = (g: G, x: number, y: number, h: number, c: string, hi: string) => { R(g, x, y - h, 12, h, c); R(g, x - 2, y - h, 16, 4, hi); R(g, x + 1, y - h + 4, 2, h - 4, hi); };
const post = (g: G, x: number, y0: number, y1: number, c: string, hi: string, w = 4) => { R(g, x, y0, w, y1 - y0, c); R(g, x, y0, 1, y1 - y0, hi); };
const cross = (g: G, x: number, y: number, w: number, h: number, c: string) => { for (let i = 0; i < w; i++) { R(g, x + i, y + h * i / w, 1, 2, c); R(g, x + w - i, y + h * i / w, 1, 2, c); } };
function cactus(g: G, x: number, y: number, h: number) { R(g, x, y - h, 6, h, '#4f7a3c'); R(g, x, y - h, 2, h, '#86b05a'); R(g, x - 7, y - h * .7, 4, h * .3, '#4f7a3c'); R(g, x - 7, y - h * .45, 8, 4, '#4f7a3c'); R(g, x + 9, y - h * .85, 4, h * .35, '#4f7a3c'); R(g, x + 5, y - h * .55, 8, 4, '#4f7a3c'); }
const pine = (g: G, x: number, y: number, h: number) => { R(g, x - 2, y - 8, 4, 8, '#3a2f3a'); for (let k = 0; k < h; k += 2) { const w = 2 + (k % 12) + k * .28; R(g, x - w / 2, y - 6 - h + k, w, 2, k % 12 < 4 ? '#eaf6fb' : '#2b5a5e'); } };

// ---------- each map ----------
export const BACKS: Record<string, (g: G, m: GameMap) => void> = {
  'Wind Yard': g => {
    // Fence across the yard, lamp posts, wind pump
    for (let x = 520; x < 1384; x += 54) { R(g, x, 500, 3, 60, '#2c5f78'); R(g, x, 500, 1, 60, '#5c9ab0'); } R(g, 520, 502, 864, 2, '#3f7c94'); for (let y = 507; y < 558; y += 5) for (let x = 522 + y % 2 * 3; x < 1384; x += 6) R(g, x + (y / 5 % 2) * 3, y, 1, 3, '#20475f');
    for (const [a, b] of [[796, 834], [916, 880]]) for (let y = 250; y < 560; y += 2) { const k = (y - 250) / 310; R(g, b + (a - b) * k, y, 5, 2, '#1f8a86'); R(g, b + (a - b) * k, y, 1, 2, '#6fd6cc'); }
    for (const [y, l, r] of [[262, 836, 880], [365, 824, 892], [470, 810, 906]]) cross(g, l, y, r - l, 84, '#186a6c');
    for (let y = 176; y < 252; y += 2) { R(g, 852 - (y - 176) / 5, y, 3, 2, '#1f8a86'); R(g, 864 + (y - 176) / 5, y, 3, 2, '#1f8a86'); }
    // Jail: cells at the bottom, offices above
    inside(g, 16, 467, 492, 93, 'brick', '#3a0f18', '#8e2430', '#c43a3a'); inside(g, 16, 362, 492, 93, 'tile', '#0e1440', '#1c2a72', '#4a64c8'); inside(g, 16, 257, 492, 93, 'brick', '#141b30', '#28375c', '#4a6090');
    for (const x of [26, 100, 250, 400]) { R(g, x, 480, 40, 18, INK); R(g, x + 2, 482, 36, 14, '#ffd9a0'); for (let k = 5; k < 36; k += 7) R(g, x + k, 482, 2, 14, INK); }
    bars(g, 196, 520, 104, 40); bunk(g, 24, 560); bunk(g, 206, 560); bunk(g, 330, 560); bars(g, 384, 520, 120, 40);
    for (const x of [30, 130, 420]) windowAt(g, x, 376, 40, 28); desk(g, 190, 455, '#b0703c', '#6b3c24'); cabinet(g, 392, 455, '#4a5a86', '#8aa0d8', '#2c3862'); cabinet(g, 418, 455, '#4a5a86', '#8aa0d8', '#2c3862');
    for (const x of [150, 380, 450]) windowAt(g, x, 272, 44, 30, x === 380); desk(g, 250, 350, '#b0703c', '#6b3c24'); R(g, 90, 266, 40, 26, INK); R(g, 92, 268, 36, 22, '#e8e2c8'); R(g, 95, 272, 14, 2, '#d8344a'); R(g, 95, 277, 26, 2, '#4a5a86'); R(g, 95, 282, 20, 2, '#4a5a86');
    chimney(g, 470, 245, 40, '#5d6276', '#9aa0b4'); R(g, 180, 212, 60, 3, '#5d6276'); post(g, 180, 212, 245, '#5d6276', '#9aa0b4', 3);
    // Shed and the ledge at the far wall
    inside(g, 1130, 467, 254, 93, 'plank', '#2a1c2c', '#4a3340', '#7a5560'); windowAt(g, 1180, 484, 40, 26, true); R(g, 1300, 500, 60, 3, '#7a5560'); for (const [x, c] of [[1304, '#d8344a'], [1318, '#4fd6c2'], [1336, '#ffc62e']] as const) R(g, x, 490, 9, 10, c);
    post(g, 1300, 362, 455, '#4a5068', '#8d93a6', 6); post(g, 1370, 362, 455, '#4a5068', '#8d93a6', 6); cross(g, 1306, 366, 64, 84, '#353a50'); rail(g, 1300, 350, 70);
  },
  'Billboard Heights': g => {
    // The sign, with the name of the game in lights
    for (const x of [262, 340, 436]) post(g, x, 330, 430, '#3a3558', '#6f689a', 5); cross(g, 267, 334, 170, 94, '#2c2846'); for (const x of [280, 420]) post(g, x, 240, 325, '#3a3558', '#6f689a', 4);
    R(g, 236, 244, 230, 66, INK); R(g, 239, 247, 224, 60, '#f4efe2'); R(g, 239, 247, 224, 4, '#ffffff'); R(g, 246, 256, 210, 2, '#d8344a'); R(g, 246, 296, 210, 2, '#d8344a'); text(g, 351 - widthOf('STORMDOCK', 5) / 2, 265, 'STORMDOCK', 5, '#2b1c5e', '#f0a0a8'); for (const x of [262, 344, 426]) { R(g, x, 238, 20, 5, '#8d88a8'); R(g, x + 8, 232, 3, 6, '#5a5478'); }
    // Left block
    inside(g, 56, 547, 432, 93, 'tile', '#0c1c44', '#1a3a86', '#4f86e0'); inside(g, 56, 442, 432, 93, 'brick', '#2c2410', '#6f5c22', '#b0983c');
    for (const x of [110, 250, 400]) windowAt(g, x, 560, 44, 28, x === 250); desk(g, 170, 640, '#c0503c', '#7a2a2a'); desk(g, 350, 640, '#c0503c', '#7a2a2a'); cabinet(g, 300, 640, '#5a5f88', '#a4aae0', '#383c60'); cabinet(g, 446, 640, '#5a5f88', '#a4aae0', '#383c60');
    for (const x of [90, 270, 340]) { R(g, x, 456, 34, 26, INK); R(g, x + 2, 458, 30, 22, '#ffe9a8'); for (let k = 0; k < 22; k += 5) R(g, x + 2, 458 + k, 30, 2, '#b0983c'); } R(g, 120, 517, 34, 3, '#8b5a2c'); R(g, 124, 520, 3, 15, '#5b3a1e'); R(g, 147, 520, 3, 15, '#5b3a1e');
    R(g, 40, 372, 50, 6, '#dedbea');
    // Alley: ledges, washing line, bins
    for (let y = 440; y < 740; y += 12) { R(g, 500, y, 3, 5, '#4a4568'); R(g, 637, y, 3, 5, '#4a4568'); } for (let i = 0; i < 100; i++) R(g, 503 + i * 1.34, 480 + Math.sin(i / 100 * Math.PI) * 10, 2, 1, '#6f689a'); for (const [x, c] of [[530, '#4fd6c2'], [552, '#f0a0a8'], [578, '#f4efe2']] as const) R(g, x, 489, 14, 16, c);
    // Right tower
    inside(g, 652, 547, 462, 93, 'brick', '#1a1030', '#4a2a6a', '#8a55b0'); inside(g, 652, 337, 462, 93, 'tile', '#2a1024', '#6a2450', '#c04a88');
    for (const x of [690, 780, 960, 1040]) windowAt(g, x, 560, 44, 30, x === 780 || x === 1040); cabinet(g, 740, 640, '#6a4a8a', '#b48ae0', '#40285a'); desk(g, 890, 640, '#b0703c', '#6b3c24'); R(g, 1040, 610, 40, 30, INK); R(g, 1042, 612, 36, 28, '#3f7c94'); R(g, 1042, 612, 36, 3, '#8fd6ff'); for (const y of [620, 628]) R(g, 1046, y, 28, 2, '#1c4a60');
    for (const x of [790, 880, 1000]) windowAt(g, x, 350, 50, 30, x === 880); desk(g, 840, 430, '#c08b4c', '#6b3c24'); R(g, 1056, 360, 30, 24, INK); R(g, 1058, 362, 26, 20, '#f4efe2'); R(g, 1062, 366, 12, 2, '#c04a88'); R(g, 1062, 371, 18, 2, '#6a4a8a');
    for (let y = 446; y < 524; y += 26) for (let x = 670; x < 1110; x += 44) windowAt(g, x, y, 24, 18, (x * 7 + y) % 5 === 0);
    // The boom the window-cleaning lift hangs from, tank and aerials on the roof
    post(g, 652, 190, 325, '#5a5478', '#9a93c0', 6); R(g, 540, 186, 118, 4, '#8d88a8'); R(g, 540, 189, 118, 1, '#4a4568'); for (let i = 0; i < 60; i++) R(g, 598 + i, 190 + i * .9, 2, 1, '#6f689a');
    R(g, 900, 262, 52, 44, '#7a4a3a'); R(g, 900, 262, 52, 3, '#c08b6c'); for (let x = 908; x < 950; x += 9) R(g, x, 265, 1, 41, '#54301f'); for (const x of [904, 944]) post(g, x, 306, 325, '#5a5478', '#9a93c0', 3); for (let k = 0; k < 14; k += 2) R(g, 900 + k * 1.9, 260 - k, 52 - k * 3.7, 2, '#5b3a2e');
    R(g, 1086, 337 - 105, 28, 93, '#1a1030'); post(g, 1096, 160, 208, '#5a5478', '#9a93c0', 3); R(g, 1086, 172, 22, 2, '#9a93c0'); R(g, 1090, 180, 14, 2, '#9a93c0'); R(g, 1095, 156, 5, 4, '#ff6b57'); rail(g, 660, 325, 280);
  },
  'Pump Hall': g => {
    for (const x of [270, 434]) { R(g, x, 414, 56, 66, '#10231c'); } for (const [x, w] of [[16, 250], [330, 100], [494, 250]]) { R(g, x + 6, 414, 10, 66, '#2a4438'); R(g, x + w - 16, 414, 10, 66, '#2a4438'); }
    for (const [x, c, hi] of [[190, '#8a5a2c', '#d79a52'], [520, '#8a5a2c', '#d79a52']] as const) { R(g, x, 326, 50, 74, INK); R(g, x + 1, 327, 48, 73, c); R(g, x + 5, 327, 6, 73, hi); for (const y of [340, 366, 390]) R(g, x + 1, y, 48, 2, '#54301f'); disc(g, x + 30, 353, 9, '#f4f0d8'); R(g, x + 29, 346, 2, 8, '#d8344a'); }
    for (const [x, y, h] of [[60, 74, 300], [280, 74, 110], [474, 74, 110], [694, 74, 300]]) { R(g, x, y, 12, h, '#2f7a62'); R(g, x + 2, y, 3, h, '#6fd6a8'); for (let k = 30; k < h; k += 60) R(g, x - 2, y + k, 16, 5, '#1c4a3c'); }
    R(g, 60, 98, 640, 10, '#2f7a62'); R(g, 60, 100, 640, 2, '#6fd6a8'); for (let x = 110; x < 700; x += 80) R(g, x, 96, 6, 14, '#1c4a3c');
    for (const x of [366, 154, 598]) { disc(g, x + 14, 128, 13, '#a8303a'); disc(g, x + 14, 128, 9, '#10231c'); R(g, x + 1, 127, 26, 3, '#d8505a'); R(g, x + 13, 115, 3, 26, '#d8505a'); }
    R(g, 300, 214, 160, 50, INK); R(g, 303, 217, 154, 44, '#22382e'); for (let i = 0; i < 5; i++) { disc(g, 322 + i * 29, 232, 9, '#d8e8c0'); R(g, 321 + i * 29, 226 + i % 3, 2, 7, '#d8344a'); R(g, 316 + i * 29, 248, 5, 5, i % 2 ? '#8fe070' : '#ffc62e'); } for (const x of [230, 520]) post(g, x + 5, 300, 400, '#2a4438', '#557565', 5);
    stripes(g, 330, 408, 100, 5); stripes(g, 246, 408, 20, 5); stripes(g, 494, 408, 20, 5);
  },
  'Wreck Reef': g => {
    const hull = (x0: number, x1: number, bow: number) => { for (let y = 352; y < 540; y += 2) { const k = (y - 352) / 188, a = x0 + (bow < 0 ? 0 : k * 26 + (y * 7) % 9), b = x1 - (bow < 0 ? k * 26 + (y * 5) % 11 : 0); R(g, a, y, b - a, 2, '#3a1f2c'); } }; hull(60, 366, -1); hull(596, 940, 1);
    inside(g, 76, 352, 278, 93, 'plank', '#2c1722', '#4a2a30', '#7a4a44'); inside(g, 612, 352, 312, 93, 'plank', '#2c1722', '#4a2a30', '#7a4a44'); inside(g, 76, 247, 92, 93, 'plank', '#3a1c30', '#5a3040', '#8a5550');
    for (const x of [110, 190, 270, 640, 780, 850]) { disc(g, x + 10, 400, 10, '#d79a62'); disc(g, x + 10, 400, 7, '#ffb765'); R(g, x + 9, 393, 2, 14, '#8a5636'); }
    for (const [x, y, w, h] of [[70, 461, 280, 40], [612, 461, 326, 40]]) for (let r = 0; r < h; r += 9) { R(g, x + r, y + r, w - r * 2, 8, '#6e3a3a'); R(g, x + r, y + r, w - r * 2, 1, '#a8605a'); }
    // Masts, sails and rigging
    const mast = (x: number, top: number, base: number) => { R(g, x, top, 7, base - top, '#6e4229'); R(g, x + 1, top, 2, base - top, '#c08b5a'); }; mast(334, 90, 340); mast(696, 70, 340); R(g, 440, 132, 262, 5, '#6e4229'); R(g, 440, 132, 262, 1, '#c08b5a');
    for (const [x, y, w, h] of [[272, 110, 58, 92], [712, 96, 70, 110]]) for (let r = 0; r < h; r += 2) { const n = w - (r * 13) % 9 - (r > h * .6 ? (r - h * .6) * .9 : 0); R(g, x, y + r, n, 2, r % 22 < 11 ? '#f0dcc0' : '#d86a5a'); } R(g, 268, 106, 70, 4, '#6e4229'); R(g, 696, 92, 92, 4, '#6e4229');
    for (const [x0, y0, x1, y1] of [[338, 92, 200, 235], [338, 92, 356, 340], [700, 72, 920, 278], [700, 72, 606, 340]]) for (let i = 0; i <= 160; i++) R(g, x0 + (x1 - x0) * i / 160, y0 + (y1 - y0) * i / 160, 1, 1, '#4a2438');
    for (let i = 0; i <= 80; i++) for (const [a, b] of [[360, 430], [530, 600]]) R(g, a + (b - a) * i / 80, 328 + Math.sin(i / 80 * Math.PI) * 6, 1, 1, '#c08b5a'); for (const x of [430, 478, 527]) post(g, x, 322, 340, '#6e4229', '#c08b5a', 3); post(g, 478, 345, 425, '#54301f', '#8a5636', 4);
    windowAt(g, 100, 262, 40, 26, true); rail(g, 64, 235, 110); rail(g, 604, 340, 100); R(g, 872, 262, 66, 16, '#8a5636'); R(g, 872, 262, 66, 2, '#d79a62');
  },
  'Frost Station': g => {
    for (const [x, h] of [[30, 60], [370, 44], [690, 40], [1030, 70]]) pine(g, x, x > 1000 ? 270 : 480, h);
    inside(g, 76, 387, 232, 93, 'tile', '#142c44', '#22486a', '#5a90b8'); inside(g, 76, 282, 112, 93, 'tile', '#142c44', '#22486a', '#5a90b8');
    windowAt(g, 180, 402, 46, 28, true); windowAt(g, 246, 402, 40, 28); desk(g, 200, 480, '#d8e2e8', '#6a8298'); cabinet(g, 270, 480, '#d8344a', '#ff8d8d', '#8f2030'); windowAt(g, 100, 296, 50, 28, true); desk(g, 80, 375, '#d8e2e8', '#6a8298');
    R(g, 92, 392, 30, 22, INK); R(g, 94, 394, 26, 18, '#10283a'); for (let i = 0; i < 24; i++) R(g, 95 + i, 403 + Math.sin(i * .9) * 5, 1, 2, '#8affc0');
    disc(g, 100, 240, 26, '#4a6074'); disc(g, 104, 236, 22, '#c8dbe6'); disc(g, 110, 231, 12, '#eaf6fb'); R(g, 96, 260, 8, 10, '#4a6074'); // dish
    // Radio mast
    for (const [x0, x1] of [[552, 578], [618, 592]]) for (let y = 60; y < 480; y += 2) { const k = (y - 60) / 420, x = x1 + (x0 - 14 * Math.sign(x1 - x0) - x1) * k; R(g, x, y, 4, 2, '#c43a35'); R(g, x, y, 1, 2, Math.floor(y / 30) % 2 ? '#ffffff' : '#ff8d7e'); } for (const y of [100, 180, 285, 390]) cross(g, 566, y, 38, 70, '#7f96a8'); R(g, 583, 40, 3, 24, '#c8dbe6'); R(g, 582, 36, 5, 5, '#ff4a4a');
    // Ropeway that carries the loads
    for (let i = 0; i <= 340; i++) R(g, 350 + i * 1.6, 146 + Math.sin(i / 340 * Math.PI) * 5, 2, 1, '#16304a'); for (const x of [340, 894]) { post(g, x, 146, x < 400 ? 480 : 375, '#4a6074', '#9cb4c4', 7); R(g, x - 10, 144, 27, 5, '#4a6074'); }
    inside(g, 880, 446, 16, 34, 'cave', '#1c3c58', '#2c5878', '#8fc4dc'); for (const [x, y, n] of [[80, 387, 9], [240, 387, 5], [520, 380, 8], [860, 380, 5], [545, 275, 6], [180, 282, 1]]) for (let i = 0; i < n; i++) R(g, x + i * 14, y, 2, 4 + (i * 5) % 8, '#dff4ff');
  },
  'Red Canyon': g => {
    for (const [x, y, h] of [[285, 500, 40], [70, 290, 34], [630, 500, 30], [860, 500, 46], [1160, 500, 34]]) cactus(g, x, y, h);
    // Mine under the left mesa
    inside(g, 16, 395, 214, 105, 'cave', '#3a1c1c', '#5a2e26', '#8a4a34'); for (const x of [30, 100, 170, 220]) { post(g, x, 400, 500, '#6b3a22', '#c08b5a', 6); R(g, x - 6, 398, 18, 5, '#8a5636'); } R(g, 16, 497, 214, 1, '#9aa0a8'); for (let x = 18; x < 230; x += 12) R(g, x, 498, 7, 2, '#54301f');
    R(g, 118, 478, 34, 14, INK); R(g, 120, 480, 30, 11, '#7d8a90'); for (const x of [122, 129, 137, 143]) R(g, x, 474, 6, 6, '#ffd24a'); disc(g, 125, 495, 4, '#3a4a50'); disc(g, 145, 495, 4, '#3a4a50');
    // Water tower on the middle mesa
    for (const x of [500, 612]) post(g, x, 300, 500, '#7d4a28', '#c08b5a', 5); cross(g, 505, 400, 107, 96, '#6b3a22'); cross(g, 520, 298, 78, 94, '#6b3a22'); R(g, 526, 226, 68, 64, '#8a5636'); for (let x = 526; x < 594; x += 8) R(g, x, 226, 1, 64, '#54301f'); R(g, 526, 226, 68, 3, '#eab07a'); for (const y of [240, 270]) R(g, 526, y, 68, 2, '#4a4a50'); for (let k = 0; k < 20; k += 2) R(g, 522 + k * 1.9, 224 - k, 76 - k * 3.8, 2, '#a8433a');
    // Ropeway across the canyon
    for (let i = 0; i <= 400; i++) R(g, 230 + i * 1.72, 166 + Math.sin(i / 400 * Math.PI) * 5, 2, 1, '#4a2a20'); post(g, 226, 162, 290, '#7d4a28', '#c08b5a', 6); post(g, 916, 162, 395, '#7d4a28', '#c08b5a', 6);
    // Saloon
    inside(g, 910, 407, 200, 93, 'plank', '#4a2418', '#7a4428', '#b8743c'); inside(g, 950, 302, 170, 93, 'plank', '#4a2418', '#7a4428', '#b8743c'); for (const x of [924, 1050]) windowAt(g, x, 418, 40, 26, true); R(g, 976, 470, 70, 5, '#d79a62'); R(g, 980, 475, 62, 25, '#6b3a22'); for (let i = 0; i < 7; i++) { R(g, 980 + i * 9, 438, 4, 11, ['#4fa86a', '#d8344a', '#e8a83c'][i % 3]); R(g, 981 + i * 9, 435, 2, 3, '#f4efe2'); }
    windowAt(g, 970, 316, 34, 30, true); windowAt(g, 1030, 316, 34, 30); R(g, 958, 252, 104, 34, INK); R(g, 960, 254, 100, 30, '#a8433a'); R(g, 960, 254, 100, 3, '#e8785a'); text(g, 1010 - widthOf('SALOON', 3) / 2, 262, 'SALOON', 3, '#ffe9b8', '#54201c'); for (const x of [966, 1048]) post(g, x, 286, 290, '#7d4a28', '#c08b5a', 4);
    for (const y of [494]) for (const [a, w] of [[330, 140], [650, 150]]) { for (let i = 0; i <= w; i++) R(g, a + i, y - 14 + Math.sin(i / w * Math.PI) * 5, 1, 1, '#c08b5a'); for (let x = a; x <= a + w; x += 20) R(g, x, y - 12, 2, 18, '#7d4a28'); }
    post(g, 828, 456, 500, '#7d4a28', '#c08b5a', 4); R(g, 812, 454, 40, 12, '#c08b5a'); text(g, 818, 457, 'MINE', 1, '#54201c'); for (const x of [300, 380]) post(g, x, x === 300 ? 350 : 335, x === 300 ? 500 : 505, '#7d4a28', '#c08b5a', 4);
  },
  'Neon Market': g => {
    for (const [x, w, h, c] of [[0, 230, 300, '#1d1034'], [230, 160, 220, '#23123c'], [390, 190, 250, '#1a0d30'], [580, 240, 300, '#21113a']] as const) { R(g, x, 400 - h, w, h, c); for (let y = 412 - h; y < 390; y += 22) for (let k = 10; k < w - 12; k += 22) windowAt(g, x + k, y, 14, 12, (k * 3 + y + x) % 7 === 0); }
    inside(g, 16, 307, 182, 93, 'tile', '#20103a', '#3c1c5e', '#8a4ac0'); inside(g, 622, 307, 182, 93, 'tile', '#0c2038', '#14406a', '#3fa8d8'); inside(g, 16, 195, 170, 100, 'brick', '#1a0c2c', '#341a50', '#5a2e80'); inside(g, 634, 195, 170, 100, 'brick', '#1a0c2c', '#341a50', '#5a2e80');
    for (const [x, c] of [[50, '#ff4fb8'], [700, '#3fe0ff']] as const) { for (let k = 0; k < 6; k++) { R(g, x + k * 12, 334, 8, 14, k % 2 ? c : '#ffe27a'); R(g, x + 2 + k * 12, 331, 4, 3, '#f4efe2'); } R(g, x - 4, 372, 78, 4, '#d79a62'); R(g, x, 376, 70, 24, '#54305a'); }
    // Awnings, stall, lanterns and signs
    for (const [x, y, w, a, b] of [[256, 350, 74, '#ff4fb8', '#f4efe2'], [490, 350, 74, '#3fe0ff', '#f4efe2']] as const) { for (let k = 0; k < w; k += 8) for (let r = 0; r < 12; r += 2) R(g, x + k, y + r, 8, 2, (k / 8) % 2 ? a : b); for (const k of [2, w - 5]) post(g, x + k, y + 12, 400, '#3a2f55', '#7a68a0', 3); }
    for (let i = 0; i <= 300; i++) R(g, 260 + i, 258 + Math.sin(i / 300 * Math.PI * 3) ** 2 * 10, 1, 1, '#5a4a78'); for (const x of [310, 360, 410, 460, 510]) { R(g, x - 5, 268, 10, 12, '#ff4a4a'); R(g, x - 3, 270, 3, 8, '#ffb0a0'); R(g, x - 3, 266, 6, 2, '#ffd24a'); R(g, x - 1, 280, 2, 5, '#ffd24a'); }
    for (const x of [290, 524]) post(g, x, 245, 400, '#3a2f55', '#7a68a0', 4); sign(g, 316, 212, 'NOODLES', '#ff5fc8');
    sign(g, 60, 262, 'ARCADE', '#5fe6ff'); sign(g, 676, 262, 'HOTEL', '#ffd24a'); R(g, 384, 36, 56, 5, '#5a4a78'); for (const x of [392, 428]) post(g, x, 0, 36, '#3a2f55', '#7a68a0', 3);
    for (let i = 0; i < 26; i++) R(g, 220 + rnd() * 380, 398, 8 + rnd() * 20, 1, ['#ff5fc8', '#5fe6ff', '#ffd24a'][i % 3]);
  },
};
export const MAP_LAMPS: Record<string, [number, number][]> = {
  'Wind Yard': [[70, 257], [220, 257], [340, 257], [470, 257], [100, 362], [260, 362], [400, 362], [470, 362], [60, 467], [140, 467], [270, 467], [440, 467], [790, 460], [930, 460], [1170, 467], [1240, 467], [1340, 362]],
  'Billboard Heights': [[90, 442], [260, 442], [450, 442], [120, 547], [280, 547], [440, 547], [700, 337], [850, 337], [990, 337], [700, 535], [820, 535], [930, 535], [1060, 535], [620, 540]],
  'Pump Hall': [[60, 307], [140, 307], [620, 307], [700, 307], [260, 300], [380, 300], [500, 300], [110, 74], [380, 74], [650, 74]],
  'Wreck Reef': [[100, 352], [200, 352], [300, 352], [640, 352], [760, 352], [880, 352], [120, 247], [640, 240]],
  'Frost Station': [[110, 387], [220, 387], [120, 282], [525, 380], [640, 380], [545, 275], [870, 380]],
  'Red Canyon': [[60, 400], [130, 400], [200, 400], [940, 407], [1000, 407], [1080, 407], [980, 302], [1050, 302], [520, 400], [610, 400]],
  ...DEEP_LAMPS, ...SOFT_LAMPS,
  'Neon Market': [[60, 307], [140, 307], [660, 307], [750, 307], [270, 362], [545, 362], [60, 195], [740, 195]],
};
/** Turning wheels: middle and size. */
export const WHEELS: Record<string, [number, number, number]> = { 'Wind Yard': [859, 172, 34] };
export const wheel = (r: number) => canvas(r * 2 + 2, r * 2 + 2, g => {
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (let d = 6; d < r; d += 1) { const x = r + 1 + Math.cos(a) * d, y = r + 1 + Math.sin(a) * d, w = d > r * .45 ? 4 : 2; R(g, x - w / 2 - 1, y - w / 2 - 1, w + 1, w + 1, INK); } }
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; for (let d = 6; d < r - 1; d += 1) { const x = r + 1 + Math.cos(a) * d, y = r + 1 + Math.sin(a) * d, w = d > r * .45 ? 3 : 1; R(g, x - w / 2, y - w / 2, w, w, i % 2 ? '#c8ccd8' : '#8d93a6'); } }
  disc(g, r + 1, r + 1, 6, INK); disc(g, r + 1, r + 1, 4, '#d8344a');
});

// ---------- solid things ----------
export function drawSolid(g: G, b: Solid, m: GameMap, t: Theme) {
  const s = t.slab, [top, speck, body, dark] = t.ground, bottom = b.y + b.h >= m.h - 1;
  if (b.look === 'ground' || (b.look === 'rock' && b.w > 40)) {
    R(g, b.x, b.y, b.w, b.h, body); for (let i = 0; i < b.w * b.h / 90; i++) { const x = b.x + rnd() * (b.w - 8), y = b.y + 8 + rnd() * (b.h - 12); R(g, x, y, 3 + rnd() * 6, 2, rnd() > .5 ? dark : speck); if (rnd() > .7) R(g, x, y + 2, 5, 1, dark); }
    if (b.y > 0 && !(b.look === 'rock' && b.h < 40)) { R(g, b.x, b.y, b.w, 5, top); R(g, b.x, b.y, b.w, 1, speck); for (let x = b.x; x < b.x + b.w; x += 6) R(g, x, b.y + 5, 3, 1 + (x * 7) % 5, top); }
    for (const x of [b.x, b.x + b.w - 2]) if (x > 0 && x < m.w - 2) R(g, x, b.y + 5, 2, b.h - 5, dark); if (!bottom) R(g, b.x, b.y + b.h - 2, b.w, 2, dark); return;
  }
  if (b.look === 'pipe') { R(g, b.x, b.y, b.w, b.h, INK); R(g, b.x, b.y + 1, b.w, b.h - 2, '#b8602c'); R(g, b.x, b.y + 2, b.w, 2, '#ffb070'); for (const x of [0, b.w / 2 - 3, b.w - 6]) R(g, b.x + x, b.y, 6, b.h, '#7a3a1c'); return; }
  if (b.look === 'brick') { R(g, b.x, b.y, b.w, b.h, s.lo); for (let r = 0; r * 8 < b.h; r++) for (let k = (r % 2) * 8 - 8; k < b.w; k += 16) { const x = Math.max(0, k); R(g, b.x + x, b.y + r * 8, Math.min(k + 15, b.w) - x, Math.min(7, b.h - r * 8), (r * 3 + k / 8) % 7 < 2 ? s.line : '#4a4568'); } R(g, b.x, b.y, b.w, 4, s.main); R(g, b.x, b.y, b.w, 2, s.hi); R(g, b.x, b.y + 4, b.w, 1, INK); R(g, b.x, b.y, 2, b.h, s.lo); R(g, b.x + b.w - 2, b.y, 2, b.h, s.lo); return; }
  R(g, b.x, b.y, b.w, b.h, s.main);
  if (b.w >= b.h) { R(g, b.x, b.y, b.w, 3, s.hi); R(g, b.x, b.y + b.h - 3, b.w, 3, s.lo); if (b.look === 'wood') for (let x = b.x + 14; x < b.x + b.w; x += 26) { R(g, x, b.y + 3, 1, b.h - 6, s.lo); R(g, x + 3, b.y + 5, 1, 1, s.hi); } else for (let x = b.x + 40; x < b.x + b.w - 8; x += 40) R(g, x, b.y + 3, 1, b.h - 6, s.line); }
  else { R(g, b.x, b.y, 2, b.h, s.hi); R(g, b.x + b.w - 2, b.y, 2, b.h, s.lo); for (let y = b.y + 12; y < b.y + b.h; y += 12) R(g, b.x + 1, y, b.w - 2, 1, s.line); }
  if (b.look === 'block') { R(g, b.x, b.y, b.w, 1, INK); for (const x of [b.x, b.x + b.w - 1]) R(g, x, b.y, 1, b.h, INK); if (b.w > 45) R(g, b.x + b.w / 2, b.y, 1, b.h, INK); }
}
export const thinFloor = (g: G, b: Box, t: Theme) => { R(g, b.x, b.y, b.w, 5, t.thin[1]); R(g, b.x, b.y, b.w, 2, t.thin[0]); for (let x = b.x + 4; x < b.x + b.w - 2; x += 6) R(g, x, b.y + 3, 3, 1, INK); };
/** Passages in the walls. Both ends of a pair have the same colour. */
export function drawHatches(g: G, m: GameMap) {
  m.hatches.forEach((h, i) => {
    const c = i < 2 ? '#4be07a' : '#ffb02e', x = h.side < 0 ? h.x - 11 : h.x - 5, mouth = h.side < 0 ? x + 15 : x;
    R(g, x, h.y - 34, 16, 34, '#05070c'); for (let k = 0; k < 4; k++) { g.globalAlpha = .4 - k * .09; R(g, h.side < 0 ? x + 12 - k * 4 : x + k * 4, h.y - 33, 4, 33, c); } g.globalAlpha = 1;
    R(g, mouth, h.y - 34, 1, 34, c); R(g, x, h.y - 35, 16, 1, c);
    R(g, x + 1, h.y - 49, 14, 12, INK); R(g, x + 2, h.y - 48, 12, 10, c); for (let k = 0; k < 4; k++) R(g, h.side < 0 ? x + 5 + k : x + 10 - k, h.y - 43 - k, 1, 1 + k * 2, '#fff'); R(g, h.side < 0 ? x + 8 : x + 4, h.y - 44, 4, 3, '#fff');
  });
}
