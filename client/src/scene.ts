// Pixel art for the storm platform. Everything is painted once into small canvases.
import { MAPS, PRACTICE, type Box, type GameMap } from '../../shared/map.ts';
import { skyColor } from './optics.ts';
import { BACKS, MAP_LAMPS, THEMES, drawHatches, drawSolid, thinFloor, type Theme } from './themes.ts';

export const canvas = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); return c;
};
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const R = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

export const themeOf = (map: number): Theme | undefined => { const t = MAPS[map].theme; return t === 'storm' ? undefined : THEMES[t]; };
/** Sky colours: the look of the map, blended with how air really scatters the light of its sun, or of the moon at night. */
function skyBands(own: string[], sun?: number) {
  return own.map((c, i) => { const n = parseInt(c.slice(1), 16), up = [70, 46, 28, 16, 8, 2][i], air = skyColor(up, sun ?? 35, sun === undefined ? .1 : 1), k = sun === undefined ? .2 : .22; return '#' + [n >> 16, n >> 8 & 255, n & 255].map((v, j) => Math.round(v + (air[j] - v) * k).toString(16).padStart(2, '0')).join(''); });
}
export const sky = (map: number) => canvas(480, 380, g => {
  const t = themeOf(map), bands = t?.weather === 'none' && t.water?.[0][0] === '#b8f28a' ? t.sky : skyBands(t?.sky ?? ['#071a21', '#0a232c', '#0e2f39', '#134049', '#1a545c', '#236a6e'], t?.sun), c1 = t ? t.cloud : '#061419', c2 = bands[1];
  bands.forEach((c, i) => {
    const y = i * 58; R(g, 0, y, 480, 100, c);
    if (i) for (let r = 0; r < 4; r++) for (let x = (r % 2) * 2; x < 480; x += 4 * (r > 1 ? 1 : 2)) R(g, x, y - 2 - r * -1 * 2, 2, 1, bands[i - 1]);
  });
  if (c1) for (let i = 0; i < 26; i++) { const x = rnd() * 480, y = rnd() * (t ? 150 : 80), w = 40 + rnd() * 70; for (const o of [0, -480]) { R(g, x + o, y, w, 9, c1); R(g, x + o + 8, y - 5, w - 22, 6, c1); R(g, x + o + 5, y + 9, w - 14, 3, c2); } }
});

export const farRigs = (map: number) => canvas(480, 380, g => {
  const t = themeOf(map); if (t) { t.far(g); return; }
  const c = '#0f343d', l = '#ff9f43';
  for (const [x, y, w] of [[30, 262, 80], [210, 238, 96], [380, 270, 70]]) {
    R(g, x, y, w, 9, c); for (const p of [8, w - 14]) R(g, x + p, y, 6, 150, c);
    R(g, x + 12, y - 24, 26, 24, c); R(g, x + w - 24, y - 52, 4, 52, c); R(g, x + w - 30, y - 34, 16, 2, c);
    for (let i = 0; i < 60; i += 4) R(g, x + 12 + i * (w - 26) / 60, y + 12 + (i % 24), 3, 2, c);
    R(g, x + w - 24, y - 54, 4, 3, l); R(g, x + 17, y - 18, 4, 4, '#c98a3f'); R(g, x + 27, y - 18, 4, 4, '#c98a3f');
  }
});

export const SEA_W = 240;
export const sea = (hi: string, mid: string, low: string) => canvas(SEA_W, 90, g => {
  for (let x = 0; x < SEA_W; x++) {
    const y = Math.round(6 + Math.sin(x / SEA_W * Math.PI * 8) * 3 + Math.sin(x / SEA_W * Math.PI * 14) * 1.5);
    R(g, x, y, 1, 90, low); R(g, x, y, 1, 7, mid); R(g, x, y, 1, 2, hi);
  }
  for (let i = 0; i < 40; i++) R(g, rnd() * SEA_W, 20 + rnd() * 60, 5 + rnd() * 14, 1, mid);
});

function deck(g: CanvasRenderingContext2D, b: Box) {
  R(g, b.x, b.y, b.w, b.h, '#8f4a24'); R(g, b.x, b.y, b.w, 4, '#f08a3c'); R(g, b.x, b.y, b.w, 1, '#ffc27a'); R(g, b.x, b.y + b.h - 3, b.w, 3, '#4d2618');
  for (let x = b.x + 6; x < b.x + b.w; x += 18) { R(g, x, b.y + 6, 2, 2, '#ffc27a'); R(g, x + 9, b.y + 4, 1, b.h - 7, '#6e3519'); }
}
export const lamp = (g: CanvasRenderingContext2D, x: number, y: number) => { R(g, x, y, 1, 8, '#0a1519'); R(g, x - 4, y + 8, 9, 3, '#d8dcd4'); R(g, x - 3, y + 11, 7, 2, '#fff0b8'); };
type P = [number, number];
/** Hanging lamps, by map. */
export const LAMPS: P[][] = MAPS.map((m, i) => MAP_LAMPS[m.name] ?? [[[80, 184], [150, 184], [535, 210], [645, 210], [480, 124]], [[82, 335], [196, 335], [70, 225], [130, 225], [372, 330], [468, 330], [690, 330], [752, 330], [728, 225], [615, 275]]][i]);
/** Floodlights with a beam: x, y, how far it reaches, and how much it leans. */
export const FLOODS: [number, number, number, number][][] = MAPS.map((_, i) => i === 1 ? [[356, 121, 200, -50], [490, 121, 200, 50]] : []);

function practiceBack(g: CanvasRenderingContext2D) {
  // legs under the decks
  for (const x of [58, 170, 282, 466, 580, 694]) {
    R(g, x, 304, 14, 80, '#1d3a40'); R(g, x + 2, 304, 3, 80, '#2f5a5f');
    for (let i = 0; i < 34; i++) { R(g, x + 14 + i, 304 + i, 2, 2, '#16303a'); R(g, x - i, 304 + i, 2, 2, '#16303a'); }
  }
  // crane mast and beam
  R(g, 434, 40, 12, 250, '#a8700f'); R(g, 436, 40, 4, 250, '#ffc62e');
  for (let y = 48; y < 288; y += 12) for (let i = 0; i < 8; i++) R(g, 436 + i, y + i, 2, 1, '#6e4508');
  R(g, 290, 52, 160, 9, '#a8700f'); R(g, 290, 52, 160, 3, '#ffc62e'); for (let x = 296; x < 440; x += 12) R(g, x, 55, 2, 6, '#6e4508');
  R(g, 424, 36, 34, 22, '#d9483b'); R(g, 428, 40, 12, 9, '#ffe3a0');
  // tower frame on the left
  for (const x of [46, 206]) { R(g, x, 185, 5, 105, '#2c5a60'); R(g, x + 1, 185, 1, 105, '#4f8c8f'); }
  R(g, 51, 185, 155, 105, '#0b252d'); for (let x = 60; x < 200; x += 20) R(g, x, 185, 1, 105, '#123741');
  R(g, 150, 200, 30, 26, '#0a1519'); R(g, 152, 202, 26, 22, '#17505a'); R(g, 164, 202, 2, 22, '#0a1519');
  R(g, 70, 200, 34, 18, '#d9483b'); R(g, 72, 202, 30, 14, '#f4ead0'); R(g, 76, 205, 16, 2, '#d9483b'); R(g, 76, 210, 22, 2, '#d9483b');
  // cabin interior
  R(g, 506, 208, 170, 82, '#123a40'); for (let y = 214; y < 290; y += 10) R(g, 506, y, 170, 1, '#0d2c32');
  for (const x of [530, 586]) { R(g, x, 224, 34, 26, '#0a1519'); R(g, x + 2, 226, 30, 22, '#2b7f86'); R(g, x + 16, 226, 2, 22, '#0a1519'); R(g, x + 4, 228, 6, 2, '#7fd0cf'); }
  R(g, 634, 246, 34, 44, '#0a1519'); R(g, 636, 248, 30, 40, '#3e6f55'); R(g, 640, 254, 22, 8, '#8fe0a0'); R(g, 640, 266, 4, 4, '#ff6b57'); R(g, 648, 266, 4, 4, '#ffc62e'); R(g, 656, 266, 4, 4, '#8fe0a0');
}

/** Lattice of a crane: two rails with crossing bars. */
function lattice(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step: number) {
  const tall = h > w, size = tall ? w : h, long = tall ? h : w;
  const put = (along: number, across: number, a: number, b: number, c: string) => tall ? R(g, x + across, y + along, b, a, c) : R(g, x + along, y + across, a, b, c);
  for (let s = 0; s < long; s += step) for (let k = 0; k < step && s + k < long; k++) { const across = Math.round((size - 3) * k / step); put(s + k, across, 1, 2, '#8a5a0c'); put(s + k, size - 3 - across, 1, 2, '#b47a12'); }
  for (let s = 0; s < long; s += step) put(s, 0, 2, size, '#d9971a');
  put(0, 0, long, 3, '#ffc62e'); put(0, 0, long, 1, '#ffe27a'); put(0, size - 3, long, 3, '#c98a14');
}
export const windowAt = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lit = false) => {
  R(g, x, y, w, h, '#0a1519'); R(g, x + 2, y + 2, w - 4, h - 4, lit ? '#e0a94e' : '#1f5f69'); R(g, x + w / 2 - 1, y + 2, 2, h - 4, '#0a1519');
  R(g, x + 4, y + 4, 6, 2, lit ? '#fff0b8' : '#7fd0cf'); R(g, x + 4, y + 7, 3, 1, lit ? '#fff0b8' : '#7fd0cf');
};
export const stripes = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => { R(g, x, y, w, h, '#ffc62e'); for (let i = 0; i < w; i++) for (let k = 0; k < h; k++) if ((i + k) % 8 < 4) R(g, x + i, y + k, 1, 1, '#1a1412'); };
const barrelAt = (g: CanvasRenderingContext2D, x: number, y: number, c: string, d: string) => { R(g, x, y - 17, 11, 17, d); R(g, x + 1, y - 17, 5, 17, c); for (const k of [17, 11, 5]) R(g, x, y - k, 11, 1, '#0a1519'); };
export const rail = (g: CanvasRenderingContext2D, x: number, y: number, w: number) => { for (let k = 0; k <= w; k += 14) R(g, x + k, y - 13, 1, 13, '#31565c'); R(g, x, y - 13, w + 1, 1, '#5f9296'); R(g, x, y - 7, w + 1, 1, '#31565c'); };

function craneBack(g: CanvasRenderingContext2D, m: GameMap) {
  // Legs and braces under the docks, with weed at the waterline
  for (const x of [46, 160, 272, 392, 436, 552, 668, 784]) {
    R(g, x, 444, 13, 80, '#1d3a40'); R(g, x + 2, 444, 3, 80, '#2f5a5f'); R(g, x, 468, 13, 3, '#2f5a5f'); R(g, x - 1, 474, 15, 5, '#2c6b46'); for (let i = 0; i < 5; i++) R(g, x + i * 3, 479, 2, 2 + (i * 7) % 5, '#2c6b46');
  }
  for (const [a, b] of [[59, 160], [173, 272], [565, 668], [681, 784]]) for (let i = 0; i < b - a; i += 2) { const k = i / (b - a) * 34; R(g, a + i, 446 + k, 2, 2, '#16303a'); R(g, a + i, 480 - k, 2, 2, '#16303a'); }

  // Tower crane: mast, arm, tip and driver's cab
  lattice(g, 402, 40, 46, 390, 26);
  R(g, 394, 418, 62, 12, '#4c5a5a'); R(g, 394, 418, 62, 2, '#8d9a94');
  lattice(g, 150, 120, 610, 14, 14);
  for (const [x1, x2] of [[170, 424], [740, 424]]) for (let i = 0; i <= 200; i++) { const k = i / 200; R(g, x1 + (x2 - x1) * k, 114 - 74 * k, 1, 1, '#a8700f'); }
  R(g, 418, 26, 14, 14, '#d9483b'); R(g, 423, 16, 4, 10, '#8d9a94'); R(g, 422, 12, 6, 5, '#ff6b57');
  R(g, 734, 134, 26, 26, '#5b6b6e'); R(g, 734, 134, 26, 3, '#93a3a3'); R(g, 737, 142, 20, 2, '#3c494c'); R(g, 737, 150, 20, 2, '#3c494c');
  R(g, 452, 136, 36, 34, '#9c2c28'); R(g, 452, 136, 36, 4, '#ff8d7e'); R(g, 457, 143, 27, 17, '#0a1519'); R(g, 459, 145, 23, 13, '#e0a94e'); R(g, 461, 147, 6, 2, '#fff0b8'); R(g, 474, 149, 6, 9, '#3a2a22');
  for (const d of m.loads) { const x = d.x + d.w / 2; R(g, x - 8, 120, 16, 6, '#3c494c'); R(g, x - 6, 118, 4, 4, '#93a3a3'); R(g, x + 3, 118, 4, 4, '#93a3a3'); }

  // Office: two rooms high, with the water tank above
  R(g, 58, 335, 166, 95, '#123a40'); for (let y = 343; y < 430; y += 9) R(g, 58, y, 166, 1, '#0d2c32'); R(g, 58, 412, 166, 18, '#0d2c32');
  windowAt(g, 126, 350, 38, 26); windowAt(g, 172, 350, 38, 26);
  R(g, 62, 344, 44, 24, '#0a1519'); R(g, 64, 346, 40, 20, '#f4ead0'); for (const [x, y, w] of [[67, 349, 12], [82, 349, 18], [67, 354, 20], [90, 355, 11], [67, 360, 8], [78, 360, 22]]) R(g, x, y, w, 2, x % 2 ? '#d9483b' : '#2f7f86');
  R(g, 62, 398, 40, 3, '#8a5a2c'); R(g, 65, 401, 3, 29, '#5b3a1e'); R(g, 96, 401, 3, 29, '#5b3a1e'); R(g, 70, 386, 15, 12, '#0a1519'); R(g, 72, 388, 11, 8, '#8fe0a0'); R(g, 90, 393, 5, 5, '#d9483b');
  R(g, 184, 392, 24, 38, '#3e6f55'); R(g, 184, 392, 24, 2, '#6fa583'); R(g, 195, 394, 1, 36, '#25483a'); R(g, 191, 410, 2, 4, '#ffc62e'); R(g, 198, 410, 2, 4, '#ffc62e');
  for (const x of [34, 150]) { R(g, x, 225, 5, 100, '#2c5a60'); R(g, x + 1, 225, 1, 100, '#4f8c8f'); }
  for (let i = 0; i < 111; i++) { R(g, 39 + i, 230 + i * .82, 1, 2, '#1d4149'); R(g, 149 - i, 230 + i * .82, 1, 2, '#1d4149'); }
  R(g, 104, 176, 48, 44, '#1c746e'); R(g, 104, 176, 48, 3, '#8ce0d2'); R(g, 108, 179, 5, 41, '#2fa79b'); for (const y of [186, 200, 213]) R(g, 104, y, 48, 2, '#125049'); R(g, 118, 190, 24, 8, '#f4ead0'); R(g, 121, 193, 18, 2, '#1c746e');
  R(g, 52, 180, 3, 40, '#3c494c'); R(g, 42, 180, 24, 2, '#3c494c'); R(g, 45, 174, 2, 6, '#3c494c'); R(g, 62, 172, 2, 8, '#3c494c');
  // Neon sign on the crane side of the office
  R(g, 266, 338, 3, 44, '#2c5a60'); R(g, 256, 342, 24, 36, '#0a1519'); R(g, 258, 344, 20, 32, '#17505a'); R(g, 266, 348, 4, 18, '#ff9f43'); R(g, 262, 362, 12, 3, '#ff9f43'); R(g, 262, 358, 2, 5, '#ff9f43'); R(g, 272, 358, 2, 5, '#ff9f43'); R(g, 265, 347, 6, 2, '#ffe3a0');

  // Scaffold with tarpaulins, and stacked freight behind it
  freight(g, 552, 394, 86, 36, '#1b4a57', '#2a6472', '#143a45'); freight(g, 716, 394, 86, 36, '#4a3a35', '#64504a', '#392c29'); freight(g, 724, 360, 74, 34, '#234c44', '#33655b', '#1b3c36');
  for (const x of [582, 624, 662, 714, 794]) { const top = x < 630 ? 275 : x === 714 || x === 662 ? 225 : 226; R(g, x, top, 3, 430 - top, '#5b7a7c'); R(g, x, top, 1, 430 - top, '#93b3b2'); }
  for (const y of [290, 350, 400]) R(g, 582, y, 45, 2, '#3f6063'); for (const y of [262, 300, 344]) R(g, 662, y, 135, 2, '#3f6063');
  for (let i = 0; i < 78; i++) { R(g, 717 + i, 227 + i * 1.24, 1, 2, '#2f4f53'); R(g, 584 + i / 2, 277 + i * 1.15, 1, 2, '#2f4f53'); }
  R(g, 666, 232, 30, 58, '#5a2c2e'); for (let x = 0; x < 30; x += 6) R(g, 666 + x, 232, 2, 58 - (x * 5) % 9, '#743638'); R(g, 666, 232, 30, 2, '#9a5450');
  for (const [x, y, w] of [[352, 325, 136], [368, 220, 104], [662, 325, 108], [32, 220, 52], [682, 220, 14]]) rail(g, x, y, w);
  barrelAt(g, 402, 430, '#2f8f9c', '#1c5f69'); barrelAt(g, 388, 430, '#e0803a', '#a34f24');
  // Mooring posts, rope and puddles on the docks
  for (const x of [38, 256, 560, 800]) { R(g, x, 421, 6, 9, '#3a2a22'); R(g, x - 1, 420, 8, 3, '#6b4a36'); }
  for (let i = 0; i < 34; i++) R(g, 562 + i, 424 + Math.sin(i / 34 * Math.PI) * 4, 1, 1, '#b79a6a');
}
/** A big cargo container with ribs. */
export function freight(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string, hi: string, lo: string) {
  R(g, x, y, w, h, '#0a1519'); R(g, x + 1, y + 1, w - 2, h - 2, c); R(g, x + 1, y + 1, w - 2, 2, hi); R(g, x + 1, y + h - 3, w - 2, 2, lo);
  for (let k = x + 5; k < x + w - 3; k += 5) { R(g, k, y + 5, 2, h - 9, lo); R(g, k + 2, y + 5, 1, h - 9, hi); }
}

export const room = (map: number) => canvas(MAPS[map].w, MAPS[map].h, g => {
  const m = MAPS[map], t = themeOf(map); if (t) BACKS[m.name](g, m); else if (map === PRACTICE) practiceBack(g); else craneBack(g, m);
  for (const b of m.ladders) { R(g, b.x, b.y - 8, 2, b.h + 8, '#ffc62e'); R(g, b.x + b.w - 2, b.y - 8, 2, b.h + 8, '#d08a14'); for (let y = b.y + 2; y < b.y + b.h; y += 6) { R(g, b.x + 2, y, b.w - 4, 2, '#ffc62e'); R(g, b.x + 2, y + 2, b.w - 4, 1, '#7a4f0a'); } }
  if (t) { for (const b of m.solids) drawSolid(g, b, m, t); for (const b of m.platforms) thinFloor(g, b, t); drawHatches(g, m); for (const [x, y] of LAMPS[map]) lamp(g, x, y); return; }
  for (const b of m.platforms) { R(g, b.x, b.y, b.w, b.h, '#6f7f7d'); R(g, b.x, b.y, b.w, 2, '#e9e6da'); for (let x = b.x + 4; x < b.x + b.w; x += 6) R(g, x, b.y + 3, 3, 1, '#0a1519'); }
  for (const b of m.solids) {
    if (b.look === 'deck') { deck(g, b); if (map !== PRACTICE) for (const x of [b.x, b.x + b.w - 22]) stripes(g, x, b.y + 4, 22, 5); }
    else if (b.look === 'container') { freight(g, b.x, b.y, b.w, b.h, '#b8752a', '#ffc27a', '#7a4a16'); for (const x of [b.x + 2, b.x + b.w - 8]) R(g, x, b.y + b.h, 6, 3, '#3a2a22'); }
    else if (b.look === 'pipe') { R(g, b.x, b.y, b.w, b.h, '#143c44'); R(g, b.x, b.y + 1, b.w, 9, '#2fa79b'); R(g, b.x, b.y + 2, b.w, 2, '#8ce0d2'); for (const x of [0, 20, 40]) R(g, b.x + x, b.y, 6, b.h, '#1c746e'); R(g, b.x + 10, 216, 5, 46, '#1c746e'); R(g, b.x + 11, 216, 1, 46, '#8ce0d2'); R(g, 206, 211, 45, 6, '#1c746e'); R(g, 206, 212, 44, 1, '#8ce0d2'); R(g, 206, 209, 4, 10, '#143c44'); }
    else { R(g, b.x, b.y, b.w, b.h, '#8d9a94'); if (b.w > b.h) { R(g, b.x, b.y, b.w, 3, '#e9e6da'); R(g, b.x, b.y + b.h - 2, b.w, 2, '#4c5a5a'); } else { R(g, b.x, b.y, 2, b.h, '#cfd3c8'); for (let y = b.y + 10; y < b.y + b.h; y += 12) R(g, b.x, y, b.w, 1, '#4c5a5a'); } }
  }
  for (const [x, y] of LAMPS[map]) lamp(g, x, y);
  for (const [x, y] of FLOODS[map]) { R(g, x - 6, y - 1, 12, 5, '#3c494c'); R(g, x - 5, y + 4, 10, 3, '#fff0b8'); }
});

export const glow = () => canvas(96, 96, g => {
  for (const [r, a] of [[46, .07], [34, .09], [22, .12], [12, .16]]) for (let y = -r; y <= r; y += 2) { const w = Math.floor(Math.sqrt(r * r - y * y) / 2) * 2; g.fillStyle = `rgba(255,176,80,${a})`; g.fillRect(48 - w, 48 + y, w * 2, 2); }
});
/** The light of a floodlight, wider and weaker further down. */
export const beam = (reach: number, lean: number) => canvas(200, reach, g => {
  for (let y = 0; y < reach; y += 2) { const k = y / reach, w = 8 + k * 62, x = 100 + lean * k; for (const f of [1, .6]) { g.fillStyle = `rgba(255,214,140,${.11 * (1 - k)})`; g.fillRect(Math.round(x - w * f / 2), y, Math.round(w * f), 2); } }
});
const PAINT: Record<string, [string, string, string]> = { red: ['#c43a35', '#ff8d7e', '#7a211f'], blue: ['#2b6f9c', '#7cc0e6', '#1b4668'], green: ['#4b8f4a', '#97d488', '#2a5a2f'], yellow: ['#d9971a', '#ffe27a', '#8a5a0c'] };
export const container = (w: number, h: number, color = 'red') => canvas(w, h, g => {
  const [c, hi, lo] = PAINT[color]; R(g, 0, 0, w, h, lo); R(g, 1, 1, w - 2, h - 2, c);
  for (let x = 5; x < w - 4; x += 5) { R(g, x, 4, 2, h - 7, lo); R(g, x + 2, 4, 1, h - 7, hi); }
  R(g, 0, 0, w, 2, hi); for (const x of [0, w - 3]) { R(g, x, 0, 3, 3, '#e9e6da'); R(g, x, h - 3, 3, 3, '#4c5a5a'); }
});
export const loadColors = (color = 'red') => PAINT[color];
/** The picture for a random map: a strip of sky from every map behind a question mark. */
const anyThumb = () => canvas(192, 108, g => {
  const maps = MAPS.map((_, i) => i).filter(i => i !== PRACTICE), w = 192 / maps.length;
  maps.forEach((m, k) => { const c = themeOf(m)?.sky ?? ['#0d2a3a', '#164354', '#22606c', '#357f83'], h = 108 / c.length; c.forEach((col, j) => { g.fillStyle = col; g.fillRect(Math.round(k * w), Math.round(j * h), Math.ceil(w), Math.ceil(h)); }); });
  const mark = ['.####.', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..', '..##..'];
  for (const [d, col] of [[3, '#08222a'], [0, '#ffe27a']] as const) mark.forEach((r, y) => [...r].forEach((p, x) => { if (p === '#') { g.fillStyle = col; g.fillRect(66 + x * 10 + d, 9 + y * 10 + d, 10, 10); } }));
});
/** A small picture of a map for the buttons. */
export const thumb = (map: number) => map < 0 ? anyThumb() : canvas(192, 108, g => {
  const m = MAPS[map], k = Math.min(192 / m.w, 108 / (m.h - 40)), w = m.w * k, h = m.h * k; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(sky(map), 0, 0, 480, 270, 0, 0, 192, 108); g.drawImage(farRigs(map), 0, 60, 480, 270, 0, 0, 192, 108);
  const water = themeOf(map) ? themeOf(map)!.water?.[0] : ['#8fd6cf', '#2a8188', '#0f4a55']; g.drawImage(room(map), (192 - w) / 2, 108 - h + 6, w, h); if (water) { const y = 108 - h + 6 + m.sea * k; R(g, 0, y, 192, 30, water[1]); R(g, 0, y, 192, 1, water[0]); }
});
