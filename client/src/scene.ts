// Pixel art for the storm platform. Everything is painted once into small canvases.
import { LADDERS, PLATFORMS, ROOM, SOLIDS, type Box } from '../../shared/map.ts';

export const canvas = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); return c;
};
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

export const sky = () => canvas(480, 380, g => {
  const bands = ['#071a21', '#0a232c', '#0e2f39', '#134049', '#1a545c', '#236a6e'];
  bands.forEach((c, i) => {
    const y = i * 58; R(g, 0, y, 480, 100, c);
    if (i) for (let r = 0; r < 4; r++) for (let x = (r % 2) * 2; x < 480; x += 4 * (r > 1 ? 1 : 2)) R(g, x, y - 2 - r * -1 * 2, 2, 1, bands[i - 1]);
  });
  for (let i = 0; i < 26; i++) { const x = rnd() * 480, y = rnd() * 80, w = 40 + rnd() * 70; for (const o of [0, -480]) { R(g, x + o, y, w, 9, '#061419'); R(g, x + o + 8, y - 5, w - 22, 6, '#061419'); R(g, x + o + 5, y + 9, w - 14, 3, '#0a232c'); } }
});

export const farRigs = () => canvas(480, 380, g => {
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
function crate(g: CanvasRenderingContext2D, b: Box) {
  R(g, b.x, b.y, b.w, b.h, '#5f4326'); R(g, b.x + 1, b.y + 1, b.w - 2, b.h - 2, '#c08b4c'); R(g, b.x + 3, b.y + 3, b.w - 6, b.h - 6, '#96683a');
  for (let i = 3; i < b.w - 3; i++) { R(g, b.x + i, b.y + i, 2, 1, '#dcab6b'); }
  R(g, b.x + 1, b.y + 1, b.w - 2, 1, '#e8c088');
}
const lamp = (g: CanvasRenderingContext2D, x: number, y: number) => { R(g, x, y, 1, 8, '#0a1519'); R(g, x - 4, y + 8, 9, 3, '#d8dcd4'); R(g, x - 3, y + 11, 7, 2, '#fff0b8'); };
export const LAMPS = [[80, 184], [150, 184], [535, 210], [645, 210], [480, 124]];

export const room = () => canvas(ROOM.w, ROOM.h, g => {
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
  // fuel drums, decoration only
  for (const x of [694, 706]) { R(g, x, 270, 11, 20, '#0a1519'); R(g, x + 1, 271, 9, 18, '#d9483b'); R(g, x + 1, 277, 9, 3, '#f4ead0'); R(g, x + 1, 271, 2, 18, '#ff7c66'); }

  for (const b of LADDERS) { R(g, b.x, b.y - 8, 2, b.h + 8, '#ffc62e'); R(g, b.x + b.w - 2, b.y - 8, 2, b.h + 8, '#d08a14'); for (let y = b.y + 2; y < b.y + b.h; y += 6) { R(g, b.x + 2, y, b.w - 4, 2, '#ffc62e'); R(g, b.x + 2, y + 2, b.w - 4, 1, '#7a4f0a'); } }
  for (const b of PLATFORMS) { R(g, b.x, b.y, b.w, b.h, '#6f7f7d'); R(g, b.x, b.y, b.w, 2, '#e9e6da'); for (let x = b.x + 4; x < b.x + b.w; x += 6) R(g, x, b.y + 3, 3, 1, '#0a1519'); }
  for (const b of SOLIDS) {
    if (b.w > 200) deck(g, b); else if (b.w === 18) crate(g, b);
    else if (b.w === 46) { R(g, b.x, b.y, b.w, b.h, '#143c44'); R(g, b.x, b.y + 1, b.w, 9, '#2fa79b'); R(g, b.x, b.y + 2, b.w, 2, '#8ce0d2'); for (const x of [0, 20, 40]) R(g, b.x + x, b.y, 6, b.h, '#1c746e'); R(g, b.x + 10, 216, 5, 46, '#1c746e'); R(g, b.x + 11, 216, 1, 46, '#8ce0d2'); R(g, 206, 211, 45, 6, '#1c746e'); R(g, 206, 212, 44, 1, '#8ce0d2'); R(g, 206, 209, 4, 10, '#143c44'); }
    else { R(g, b.x, b.y, b.w, b.h, '#8d9a94'); if (b.w > b.h) { R(g, b.x, b.y, b.w, 3, '#e9e6da'); R(g, b.x, b.y + b.h - 2, b.w, 2, '#4c5a5a'); } else { R(g, b.x, b.y, 2, b.h, '#cfd3c8'); for (let y = b.y + 10; y < b.y + b.h; y += 12) R(g, b.x, y, b.w, 1, '#4c5a5a'); } }
  }
  for (const [x, y] of LAMPS) lamp(g, x, y);
});

export const glow = () => canvas(96, 96, g => {
  for (const [r, a] of [[46, .07], [34, .09], [22, .12], [12, .16]]) for (let y = -r; y <= r; y += 2) { const w = Math.floor(Math.sqrt(r * r - y * y) / 2) * 2; g.fillStyle = `rgba(255,176,80,${a})`; g.fillRect(48 - w, 48 + y, w * 2, 2); }
});
export const container = () => canvas(60, 24, g => {
  R(g, 0, 0, 60, 24, '#7a211f'); R(g, 1, 1, 58, 22, '#c43a35'); for (let x = 5; x < 56; x += 5) { R(g, x, 4, 2, 17, '#8f2826'); R(g, x + 2, 4, 1, 17, '#e4625a'); } R(g, 0, 0, 60, 2, '#ff8d7e');
});
