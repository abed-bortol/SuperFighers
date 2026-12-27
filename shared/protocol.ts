// Messages between the browser and the game server.
import { MAPS } from './map.ts';
import { mapOf, type Room } from './arms.ts';
import { newFighter, type Fighter, type Mode, type World } from './sim.ts';

/** How many fighters there are to pick from. */
export const CREWS = 9;
export const VERSION = 22;
export const MAX_PLAYERS = 8;
export const SNAPSHOT_EVERY = 1; // ticks, so 60 per second

export type ToServer =
  | { t: 'join'; v: number; crew: number }
  | { t: 'in'; s: number; b: number[] } // inputs for ticks s, s+1, ...
  | { t: 'crew'; c: number }
  | { t: 'map'; m: number } // play on another map, for everyone
  | { t: 'ping'; n: number };
export type ToClient =
  | { t: 'hi'; i: number }
  | { t: 'no'; why: 'full' | 'version' }
  | { t: 'who'; p: [slot: number, crew: number][] }
  | { t: 's'; k: number; m: number; a: number; g: number; f: number[][]; r: number[][][] } // tick, map, last input used, broken glass bits, fighters, the rest of the room
  | { t: 'pong'; n: number };

const MODES: Mode[] = ['move', 'roll', 'dive', 'slide', 'climb', 'stagger', 'tumble', 'tuck', 'carried', 'down', 'ko', 'attack', 'block', 'grab', 'hold', 'held', 'hurt', 'aim', 'toss', 'ride'];
const NUMS = ['x', 'y', 'vx', 'vy', 'face', 'modeT', 'energy', 'health', 'fallFrom', 'coyote', 'jumpBuf', 'dropT', 'climbLock', 'prevInput', 'sprint', 'tapDir', 'tapT', 'downT', 'splashes', 'carrying',
  'holding', 'strike', 'struck', 'combo', 'comboT', 'attackBuf', 'stun', 'safeT', 'guarded',
  'gun', 'ammo', 'can', 'cans', 'tool', 'aim', 'aimLock', 'burst', 'coolT', 'shotN', 'burn', 'calm', 'code', 'codeN', 'codeT', 'aimT', 'perch', 'door'] as const;
const round = (n: number) => Math.round(n * 1e4) / 1e4;

const pack = (f: Fighter, slot: number) =>
  [slot, MODES.indexOf(f.mode), +f.grounded | +f.crouch << 1 | f.onCargo << 2, f.home.x, f.home.y, ...NUMS.map(k => round(f[k]))];
function unpack(a: number[]): Fighter {
  const f = newFighter(a[3], a[4]);
  f.mode = MODES[a[1]]; f.grounded = !!(a[2] & 1); f.crouch = !!(a[2] & 2); f.onCargo = a[2] >> 2;
  NUMS.forEach((k, i) => { (f as unknown as Record<string, number>)[k] = a[5 + i]; });
  return f;
}
export const packWorld = (w: World) => ({
  k: w.tick, m: w.map, g: w.broken.reduce((bits, b, i) => bits | +b << i, 0), f: w.fighters.flatMap((f, i) => f.active ? [pack(f, i)] : []),
  r: [
    w.shots.map(s => [s.id, s.owner, s.kind, round(s.x), round(s.y), round(s.vx), round(s.vy), s.t, s.stuck, round(s.ox), round(s.oy)]),
    w.fires.map(f => [Math.round(f.x), Math.round(f.y), f.t]),
    w.items.filter((q, i) => i >= mapOf(w).spots.length || !q.t).map(q => [q.kind, Math.round(q.x), Math.round(q.y), q.n]),
    w.props.map(p => [round(p.x), round(p.y), round(p.vx), round(p.vy), p.hp, p.fuse, p.by, p.go]),
    w.booms.map(b => [b.id, b.owner, Math.round(b.x), Math.round(b.y), b.r, b.t]),
    w.loads.map(s => [s.hp, round(s.x), round(s.y), round(s.was), round(s.vy)]),
  ],
});
/** Browsers get only the items they can see, and never decide who takes them. */
const unpackRoom = ([shots, fires, items, props, booms, loads]: number[][][]): Omit<Room, 'broken' | 'map'> => ({
  shots: shots.map(([id, owner, kind, x, y, vx, vy, t, stuck, ox, oy]) => ({ id, owner, kind, x, y, vx, vy, t, stuck, ox, oy })),
  fires: fires.map(([x, y, t]) => ({ x, y, t })),
  items: items.map(([kind, x, y, n]) => ({ kind, x, y, n, t: 0, turn: 0 })),
  props: props.map(([x, y, vx, vy, hp, fuse, by, go]) => ({ x, y, vx, vy, hp, fuse, by, go })),
  loads: loads.map(([hp, x, y, was, vy]) => ({ hp, x, y, was, vy })),
  booms: booms.map(([id, owner, x, y, r, t]) => ({ id, owner, x, y, r, t })),
});
export function unpackWorld(m: { k: number; m: number; g: number; f: number[][]; r: number[][][] }): World {
  const fighters: Fighter[] = Array.from({ length: MAX_PLAYERS }, () => ({ ...newFighter(), active: false }));
  for (const a of m.f) fighters[a[0]] = unpack(a);
  return { tick: m.k, map: m.m, fighters, broken: MAPS[m.m].glass.map((_, i) => !!(m.g >> i & 1)), ...unpackRoom(m.r) };
}
