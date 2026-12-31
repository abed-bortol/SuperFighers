// The body of a fighter who died on fire: black like coal, with cracks that glow until it has cooled down.
import { Texture } from 'pixi.js';
import { chance } from '../../shared/arms.ts';
import { ANIM, CREW, SIZE, dots, drawFrame } from './fighters.ts';

const rgb = (c: string) => [1, 3, 5].map(n => parseInt(c.slice(n, n + 2), 16)), COAL = ['#0c0a0a', '#17110f', '#241a16', '#33261f', '#463830'].map(rgb), GLOW = ['#5a1608', '#a82c0c', '#f06a1a', '#ffc04a'].map(rgb), ASH = rgb('#6a605a'), COLD = rgb('#1c0f0b');
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (chance(i, j) * (1 - a) + chance(i + 1, j) * a) * (1 - b) + (chance(i, j + 1) * (1 - a) + chance(i + 1, j + 1) * a) * b; };
const rough = (x: number, y: number) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1 + 3) * .3 + noise(x * 4.3 + 1, y * 4.3 + 9) * .15, within = (v: number) => Math.max(0, Math.min(1, v));

/** How it goes on after `t` seconds: how far it is burned, the flames on it, and how much it glows, all from 0 to 1. */
export const embers = (t: number) => ({ burned: within(t / 1.2), fire: within(1.6 - t * .72), hot: within(1.25 - Math.max(0, t - 1) * .26) });

const BURNS = 4, HEATS = 6, known = new Map<string, Texture>();
/** The picture of a burned body, painted when first needed. It flickers a little while it is hot. */
export function charred(crew: number, anim: string, n: number, t: number, still: boolean) {
  const { burned, hot } = embers(t), how = Math.round(burned * BURNS), flicker = still || hot < .1 ? 0 : Math.sin(t * 7) * .6, heat = Math.max(0, Math.min(HEATS, Math.round(hot * HEATS + flicker))), key = [crew, anim, n, how, heat].join();
  let done = known.get(key); if (done) return done;
  const z = dots(CREW[crew]), size = SIZE * z, cv = drawFrame({ ...CREW[crew], glow: undefined }, ANIM[anim][n], false, false, z), g = cv.getContext('2d')!, im = g.getImageData(0, 0, size, size), d = im.data, src = new Uint8ClampedArray(d), far = how / BURNS, warm = heat / HEATS, full = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && src[(y * size + x) * 4 + 3] > 0;
  for (let Y = 0; Y < size; Y++) for (let X = 0; X < size; X++) {
    const i = (Y * size + X) * 4, x = Math.floor(X / z), y = Math.floor(Y / z); if (!src[i + 3]) continue;
    const r = rough(x * .23 + crew * 9, y * .27 + 3); if (far * 1.25 - r * .35 <= .45 * (1 - far)) continue; // the fire has not eaten this part yet
    const bright = (src[i] * .35 + src[i + 1] * .5 + src[i + 2] * .15) / 255, crack = Math.abs(noise(x * .31 + crew * 7, y * .36) - .5), edge = !full(X - 1, Y) || !full(X + 1, Y) || !full(X, Y - 1) || !full(X, Y + 1);
    let c = COAL[edge ? 0 : Math.max(0, Math.min(4, Math.floor(bright * 4.2 + (r - .5) * 2.4)))]; if (!edge && r > .66) c = ASH;
    if (!edge && crack < .045 + .03 * warm) { const p = warm * (.65 + .35 * Math.sin(heat * 2 + x * .6 + y)); c = p > .06 ? GLOW[Math.min(3, Math.floor(p * 3.9))] : COLD; }
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
  }
  g.putImageData(im, 0, 0); done = z > 1 ? Texture.from({ resource: cv, resolution: z }, true) : Texture.from(cv); done.source.scaleMode = z > 1 ? 'linear' : 'nearest'; known.set(key, done); return done;
}
