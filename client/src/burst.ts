// What is left of a fighter under a falling container: pieces cut out of their own picture, bones and blood.
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { MAPS, type Box } from '../../shared/map.ts';
import { DT } from '../../shared/sim.ts';
import { ANIM, CREW, SIZE, dots, drawFrame } from './fighters.ts';
import type { Swarm } from './effects.ts';

const INK = '#0a1519', RED = ['#dc1430', '#a81626', '#7c0f1c', '#f0344c'], FOOT_X = 24, FOOT_Y = 40, MOST = 70;
/** Head, then chest, hips and legs, each in a left and a right half. */
const CUTS: [number, number, number, number][] = [[6, 0, 36, 19], [6, 19, 17, 6], [23, 19, 19, 6], [6, 25, 18, 6], [24, 25, 18, 6], [6, 31, 17, 5], [23, 31, 19, 5], [6, 36, 17, 7], [23, 36, 19, 7]];
const picture = (w: number, h: number) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
const tex = (cv: HTMLCanvasElement) => { const t = Texture.from(cv); t.source.scaleMode = 'nearest'; return t; };

interface Part { texture: Texture; x: number; y: number; w: number; h: number }
const known: Part[][] = [];
/** The pieces of one fighter, with an outline and a red edge. x and y: from the feet to the middle of the piece. */
function partsOf(crew: number) {
  if (known[crew]) return known[crew];
  const look = { ...CREW[crew], glow: undefined }, z = dots(look), whole = drawFrame(look, ANIM.idle[0]), data = whole.getContext('2d')!.getImageData(0, 0, SIZE, SIZE).data, full = (x: number, y: number) => data[(y * SIZE + x) * 4 + 3] > 0, out: Part[] = [];
  for (const [cx, cy, cw, ch] of CUTS) {
    let x0 = 99, y0 = 99, x1 = -1, y1 = -1; for (let y = cy; y < cy + ch; y++) for (let x = cx; x < cx + cw; x++) if (full(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 3 || h < 2) continue;
    const cv = picture((w + 2) * z, (h + 2) * z), g = cv.getContext('2d')!; g.scale(z, z); g.fillStyle = INK; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (full(x0 + x, y0 + y)) g.fillRect(x, y, 3, 3);
    g.drawImage(z > 1 ? drawFrame(look, ANIM.idle[0], false, false, z) : whole, x0 * z, y0 * z, w * z, h * z, 1, 1, w, h); g.globalCompositeOperation = 'source-atop'; g.fillStyle = RED[1]; g.fillRect(2, h - 1, w - 2, 2); g.fillStyle = RED[0]; g.fillRect(w >> 1, h - 1, 2, 1);
    out.push({ texture: z > 1 ? Texture.from({ resource: cv, resolution: z }, true) : tex(cv), x: (x0 + x1 + 1) / 2 - FOOT_X, y: (y0 + y1 + 1) / 2 - FOOT_Y - 1, w: w + 2, h: h + 2 });
  }
  return known[crew] = out;
}
let bone: Part | undefined;
const boneOf = () => bone ??= (() => { const cv = picture(12, 6), g = cv.getContext('2d')!; g.fillStyle = INK; g.fillRect(0, 0, 4, 6); g.fillRect(8, 0, 4, 6); g.fillRect(3, 1, 6, 4); g.fillStyle = '#f3ecd8'; g.fillRect(1, 1, 2, 4); g.fillRect(9, 1, 2, 4); g.fillRect(2, 2, 8, 2); return { texture: tex(cv), x: 0, y: 0, w: 12, h: 6 }; })();

interface Flying { x: number; y: number; vx: number; vy: number; rests: boolean }
interface Piece extends Flying { sprite: Sprite; a: number; spin: number; w: number; h: number }
interface Blood extends Flying { size: number; color: string }
/** One tick with gravity. Bounces on floors, stops at walls. Returns the floor it just touched. */
export function tumble(p: Flying, floors: Box[], solids: Box[], bounce: number): Box | undefined {
  if (p.rests) return; p.vy = Math.min(500, p.vy + 620 * DT); const nx = p.x + p.vx * DT, ny = p.y + p.vy * DT;
  if (solids.some(b => nx > b.x && nx < b.x + b.w && p.y - 1 > b.y && p.y - 1 < b.y + b.h)) p.vx *= -.3; else p.x = nx;
  const floor = p.vy > 0 ? floors.find(b => p.x > b.x && p.x < b.x + b.w && p.y <= b.y + .01 && ny >= b.y) : undefined; p.y = floor ? floor.y : ny; if (!floor) return;
  if (p.vy > 70) { p.vy *= -bounce; p.vx *= .55; } else { p.vy = 0; p.vx *= .8; if (Math.abs(p.vx) < 4) p.rests = true; } return floor;
}

export class Bursts {
  readonly view = new Container(); private stains = new Graphics(); private pieces: Piece[] = []; private blood: Blood[] = []; private spots: { x: number; y: number; w: number; h: number; color: string }[] = []; private rest = 0; private floors: Box[] = []; private map = -1; private dirty = false;
  constructor() { this.view.addChild(this.stains); }
  reset() { for (const p of this.pieces) p.sprite.destroy(); this.pieces = []; this.blood = []; this.spots = []; this.dirty = true; }
  private throwOff(part: Part, x: number, y: number, vx: number, vy: number, a = 0) {
    const sprite = new Sprite(part.texture); sprite.anchor.set(.5); this.view.addChild(sprite);
    this.pieces.push({ sprite, x, y, vx, vy, a, spin: Math.sign(vx) * (5 + Math.random() * 7), w: part.w, h: part.h, rests: false }); while (this.pieces.length > MOST) this.pieces.shift()!.sprite.destroy();
  }
  /** `low`: the height of the floor the container comes down on. */
  add(crew: number, x: number, y: number) {
    for (const [i, p] of partsOf(crew).entries()) { const side = p.x < -.5 || (Math.abs(p.x) <= .5 && i % 2) ? -1 : 1; this.throwOff(p, x + p.x, Math.min(y - 5, y + p.y * .5), side * (28 + Math.random() * 55), -(110 + Math.random() * 120)); }
    for (let i = 0; i < 4; i++) this.throwOff(boneOf(), x, y - 10, (i % 2 ? -1 : 1) * (25 + Math.random() * 50), -(100 + Math.random() * 110), i);
    for (let i = 0; i < 80; i++) { const a = -Math.PI * (.06 + .88 * Math.random()), v = 70 + Math.random() * 210, luck = Math.random(); this.blood.push({ x: x + (Math.random() - .5) * 14, y: y - 12, vx: Math.cos(a) * v * 1.1, vy: Math.sin(a) * v, rests: false, size: 1 + +(luck > .55) + +(luck > .9), color: RED[i % 4] }); }
    // A pool on the floor below, no wider than that floor, with a few drips over the edge
    const floor = this.floors.filter(b => x > b.x && x < b.x + b.w && b.y >= y - 3).sort((a, b) => a.y - b.y)[0]; if (floor && floor.y - y < 40) for (let i = 0; i < 33; i++) {
      const drip = i > 25, w = drip ? 1 : 2 + Math.random() * 6, cx = x + (Math.random() - .5) * (drip ? 48 : 62), x0 = Math.max(floor.x, cx - w / 2), x1 = Math.min(floor.x + floor.w, cx + w / 2); if (x1 <= x0) continue;
      this.spots.push({ x: Math.round(x0), y: floor.y, w: Math.max(1, Math.round(x1 - x0)), h: drip ? Math.min(floor.h, 2 + Math.round(Math.random() * 5)) : 1 + +(Math.random() > .6), color: drip || i % 2 ? RED[2] : RED[1] });
    }
    if (this.spots.length > 260) this.spots.splice(0, this.spots.length - 260); this.dirty = true;
  }
  /** A black mark on the floor where somebody burned. */
  soot(x: number, y: number) {
    const floor = this.floors.find(b => x > b.x - 6 && x < b.x + b.w + 6 && Math.abs(b.y - y) < 2); if (!floor) return;
    for (let i = 0; i < 16; i++) { const w = 3 + Math.random() * 9, cx = x + (Math.random() - .5) * 44, x0 = Math.max(floor.x, cx - w / 2), x1 = Math.min(floor.x + floor.w, cx + w / 2); if (x1 > x0) this.spots.push({ x: Math.round(x0), y: floor.y, w: Math.max(1, Math.round(x1 - x0)), h: 1 + +(Math.random() > .6), color: '#191513' }); } this.dirty = true;
  }
  draw(map: number, sea: number, dt: number, to: Swarm) {
    const m = MAPS[map]; if (map !== this.map) { this.map = map; this.floors = [...m.solids, ...m.platforms]; this.reset(); }
    for (this.rest = Math.min(.1, this.rest + dt); this.rest >= DT; this.rest -= DT) {
      for (const p of this.pieces) { const down = tumble(p, this.floors, m.solids, .32); if (p.rests || (down && Math.abs(p.vy) < 1)) { const flat = Math.round(p.a / (Math.PI / 2)) * Math.PI / 2; p.a += (flat - p.a) * .3; if (p.rests) p.a = flat; } else p.a += p.spin * DT; }
      this.blood = this.blood.filter(b => { if (!tumble(b, this.floors, m.solids, 0)) return b.y < sea + 30; if (Math.random() < .4) { this.spots.push({ x: Math.round(b.x - b.size / 2), y: Math.round(b.y), w: b.size, h: 1, color: b.color }); this.dirty = true; } return false; });
    }
    this.pieces = this.pieces.filter(p => { if (p.y < sea + 30) return true; p.sprite.destroy(); return false; });
    for (const p of this.pieces) { const half = (Math.abs(Math.sin(p.a)) * p.w + Math.abs(Math.cos(p.a)) * p.h) / 2; p.sprite.rotation = p.a; p.sprite.position.set(p.x, p.y - half + 1); }
    for (const b of this.blood) to.add(Math.round(b.x) + .5, Math.round(b.y) - b.size / 2, b.size, b.size, parseInt(b.color.slice(1), 16));
    if (this.dirty) { this.dirty = false; this.stains.clear(); for (const s of this.spots) this.stains.rect(s.x, s.y, s.w, s.h).fill({ color: s.color, alpha: s.color === '#191513' ? .75 : 1 }); }
  }
}
