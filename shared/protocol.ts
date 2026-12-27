// Messages between the browser and the game server.
import { GLASS } from './map.ts';
import { newFighter, type Fighter, type Mode, type World } from './sim.ts';

export const VERSION = 3;
export const MAX_PLAYERS = 8;
export const SNAPSHOT_EVERY = 1; // ticks, so 60 per second

export type ToServer =
  | { t: 'join'; v: number; crew: number }
  | { t: 'in'; s: number; b: number[] } // inputs for ticks s, s+1, ...
  | { t: 'crew'; c: number }
  | { t: 'ping'; n: number };
export type ToClient =
  | { t: 'hi'; i: number }
  | { t: 'no'; why: 'full' | 'version' }
  | { t: 'who'; p: [slot: number, crew: number][] }
  | { t: 's'; k: number; a: number; g: number; f: number[][] } // tick, last input used, broken glass bits, fighters
  | { t: 'pong'; n: number };

const MODES: Mode[] = ['move', 'roll', 'dive', 'slide', 'climb', 'stagger', 'tumble', 'tuck', 'carried', 'down', 'ko', 'attack', 'block', 'grab', 'hold', 'held', 'hurt'];
const NUMS = ['x', 'y', 'vx', 'vy', 'face', 'modeT', 'energy', 'health', 'fallFrom', 'coyote', 'jumpBuf', 'dropT', 'climbLock', 'prevInput', 'sprint', 'tapDir', 'tapT', 'downT', 'splashes', 'carrying',
  'holding', 'strike', 'struck', 'combo', 'comboT', 'attackBuf', 'stun', 'safeT', 'guarded'] as const;
const round = (n: number) => Math.round(n * 1e4) / 1e4;

const pack = (f: Fighter, slot: number) =>
  [slot, MODES.indexOf(f.mode), +f.grounded | +f.onCargo << 1 | +f.crouch << 2, f.home.x, f.home.y, ...NUMS.map(k => round(f[k]))];
function unpack(a: number[]): Fighter {
  const f = newFighter(a[3], a[4]);
  f.mode = MODES[a[1]]; f.grounded = !!(a[2] & 1); f.onCargo = !!(a[2] & 2); f.crouch = !!(a[2] & 4);
  NUMS.forEach((k, i) => { (f as unknown as Record<string, number>)[k] = a[5 + i]; });
  return f;
}
export const packWorld = (w: World) => ({
  k: w.tick, g: w.broken.reduce((bits, b, i) => bits | +b << i, 0), f: w.fighters.flatMap((f, i) => f.active ? [pack(f, i)] : []),
});
export function unpackWorld(m: { k: number; g: number; f: number[][] }): World {
  const fighters: Fighter[] = Array.from({ length: MAX_PLAYERS }, () => ({ ...newFighter(), active: false }));
  for (const a of m.f) fighters[a[0]] = unpack(a);
  return { tick: m.k, fighters, broken: GLASS.map((_, i) => !!(m.g >> i & 1)) };
}
