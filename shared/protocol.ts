// Messages between the browser and the game server.
import type { Match } from './match.ts';
import { MAPS } from './map.ts';
import { mapOf, type Room } from './arms.ts';
import { newFighter, type Fighter, type Mode, type World } from './sim.ts';

/** How many fighters there are to pick from. */
export const CREWS = 22;
export const VERSION = 74;
export const MAX_PLAYERS = 8;
/** Ticks between two pictures of the game: 60 a second at home, 30 on the internet, where the server is small. */
export const EVERY = { home: 1, hosted: 2 };

/** Who sits in a place: nobody, a person, or a computer fighter (easy, normal, hard). */
export const EMPTY = 0, PERSON = 1, BOT = 2;
export interface Seat { kind: number; crew: number; team: number; away?: boolean }
/** Rounds to win; 0 is without end. */
export const GOALS = [1, 2, 3, 5, 0];
/** Why a match cannot start yet, or nothing. */
export function notReady(seats: Seat[], people = 1) {
  const here = seats.flatMap((s, i) => s.kind ? [s.team || 10 + i] : []);
  if (seats.filter(s => s.kind === PERSON).length < people) return `Online needs at least ${people} people.`;
  return here.length < 2 ? 'Add at least one opponent.' : new Set(here).size < 2 ? 'Everyone is on the same team. Change a team.' : '';
}
/** Room codes: four letters that are hard to mix up, and no vowels, so they never spell a word. */
export const CODE_LETTERS = 'BCDFGHJKMNPQRSTVWXZ', CODE_SIZE = 4;
/** The code in something typed or pasted: a code, or a whole invite link. Empty when there is none. */
export const roomCode = (text: unknown) => { const s = String(text).toUpperCase(), c = (/[?&]ROOM=([A-Z]+)/.exec(s)?.[1] ?? s).replace(/[\s-]/g, ''); return c.length === CODE_SIZE && [...c].every(l => CODE_LETTERS.includes(l)) ? c : ''; };

export type ToServer =
  | { t: 'join'; v: number; crew: number; room: string; key: string } // no room: open a new one. The key gets you your own place back
  | { t: 'in'; s: number; b: number[]; v: number } // inputs for ticks s, s+1, ..., and which tick the others were drawn at
  | { t: 'crew'; c: number }
  | { t: 'map'; m: number; pool?: number[] } // play on another map, for everyone, or RANDOM_MAP, and then from which maps
  | { t: 'seat'; i: number; s: Partial<Seat> } // your own team, or a computer fighter in a free place
  | { t: 'goal'; n: number }
  | { t: 'rise'; on: boolean } // rising water
  | { t: 'powers'; on: boolean } // special powers
  | { t: 'start' } | { t: 'stop' } // a match, for everyone
  | { t: 'cheat'; c: string } // a typed command
  | { t: 'ping'; n: number };
export type ToClient =
  | { t: 'hi'; i: number; room: string }
  | { t: 'no'; why: 'full' | 'version' | 'room' | 'busy' | 'moved' | 'slow' }
  | { t: 'who'; p: Seat[]; goal: number; rise: boolean; host: number; random: boolean; pool: number[]; powers: boolean } // one seat for each place, which one made the room, if every round gets another map, and from which ones
  | { t: 's'; k: number; m: number; a: number; b: PackedMatch | 0; g: number; f: number[][]; r: number[][][] } // tick, map, last input used, broken glass bits, fighters, the rest of the room
  | { t: 'd'; a: number; d: Change } // the same as 's', but only what changed since the one before
  | { t: 'said'; text: string } // the answer to a command
  | { t: 'pong'; n: number; w?: number }; // w: the longest the server itself was held up lately, in ms

/** What changed between two nested lists of numbers: a number, [1, a whole new list], or [0, place, change, place, change, ...]. */
export type Change = number | [1, unknown] | unknown[];
export function changes(a: unknown, b: unknown): Change | undefined {
  if (a === b) return;
  if (!Array.isArray(b)) return b as number;
  if (!Array.isArray(a) || a.length !== b.length) return [1, b];
  let out: unknown[] | undefined;
  for (let i = 0; i < b.length; i++) { const d = changes(a[i], b[i]); if (d !== undefined) (out ??= [0]).push(i, d); }
  return out;
}
export function change(a: unknown, d: Change | undefined): unknown {
  if (d === undefined || !Array.isArray(d)) return d === undefined ? a : d;
  if (d[0] === 1) return d[1];
  const out = [...a as unknown[]]; for (let i = 1; i < d.length; i += 2) out[d[i] as number] = change(out[d[i] as number], d[i + 1] as Change);
  return out;
}
export type Packed = ReturnType<typeof packWorld>;
/** A packed world as one nested list, and back. */
export const asList = (p: Packed) => [p.k, p.m, p.b, p.g, p.f, p.r];
export const asPacked = ([k, m, b, g, f, r]: unknown[]) => ({ k, m, b, g, f, r }) as Packed;

const MODES: Mode[] = ['move', 'roll', 'dive', 'slide', 'climb', 'stagger', 'tumble', 'tuck', 'carried', 'down', 'ko', 'attack', 'block', 'grab', 'hold', 'held', 'hurt', 'aim', 'toss', 'ride', 'power', 'ice', 'bubble', 'net'];
const NUMS = ['x', 'y', 'vx', 'vy', 'face', 'modeT', 'energy', 'health', 'fallFrom', 'coyote', 'jumpBuf', 'dropT', 'climbLock', 'prevInput', 'sprint', 'tapDir', 'tapT', 'downT', 'splashes', 'carrying', 'soft',
  'holding', 'strike', 'struck', 'combo', 'comboT', 'attackBuf', 'stun', 'safeT', 'guarded',
  'gun', 'ammo', 'can', 'cans', 'tool', 'aim', 'aimLock', 'burst', 'coolT', 'shotN', 'burn', 'calm', 'code', 'codeN', 'codeT', 'aimT', 'perch', 'door', 'of', 'power', 'charge', 'blockT', 'jam', 'zap', 'dizzy', 'haste', 'spell', 'tx', 'ty', 'tj'] as const;
const round = (n: number) => Math.round(n * 1e4) / 1e4;

const pack = (f: Fighter, slot: number) =>
  [slot, MODES.indexOf(f.mode), +f.grounded | +f.crouch << 1 | f.onCargo << 2, f.home.x, f.home.y, ...NUMS.map(k => round(f[k]))];
function unpack(a: number[]): Fighter {
  const f = newFighter(a[3], a[4]);
  f.mode = MODES[a[1]]; f.grounded = !!(a[2] & 1); f.crouch = !!(a[2] & 2); f.onCargo = a[2] >> 2;
  NUMS.forEach((k, i) => { (f as unknown as Record<string, number>)[k] = a[5 + i]; });
  return f;
}
export type PackedMatch = [phase: number, t: number, round: number, goal: number, winner: number, tide: number, teams: number[], wins: number[], bolt: [number, number, number] | 0, rise: 0 | 1];
const unpackMatch = (b?: PackedMatch | 0): Match | undefined => { if (!b) return; const [phase, t, round, goal, winner, tide, teams, wins, z, rise] = b; return { phase, t, round, goal, winner, tide, rise: !!rise, teams, wins, bolt: z ? { x: z[0], y: z[1], t: z[2] } : undefined }; };
/** How long something will still lie there; 0 when it stays. */
export const timeLeft = (q: { t: number; left: number }) => q.t || q.left;
export const packWorld = (w: World) => ({
  k: w.tick, m: w.map, b: w.match ? [w.match.phase, w.match.t, w.match.round, w.match.goal, w.match.winner, round(w.match.tide), [...w.match.teams], [...w.match.wins], w.match.bolt ? [Math.round(w.match.bolt.x), w.match.bolt.y, w.match.bolt.t] : 0, w.match.rise ? 1 : 0] as PackedMatch : 0 as const, g: w.broken.reduce((bits, b, i) => bits | +b << i, 0), f: w.fighters.flatMap((f, i) => f.active ? [pack(f, i)] : []),
  r: [
    w.shots.map(s => [s.id, s.owner, s.kind, round(s.x), round(s.y), round(s.vx), round(s.vy), s.t, s.stuck, round(s.ox), round(s.oy)]),
    w.fires.map(f => [Math.round(f.x), Math.round(f.y), f.t]),
    w.items.filter((q, i) => i >= mapOf(w).spots.length || !q.t).map(q => [q.kind, Math.round(q.x), Math.round(q.y), q.n, timeLeft(q)]),
    w.props.map(p => [round(p.x), round(p.y), round(p.vx), round(p.vy), p.hp, p.fuse, p.by, p.go]),
    w.booms.map(b => [b.id, b.owner, Math.round(b.x), Math.round(b.y), b.r, b.t]),
    w.loads.map(s => [s.hp, round(s.x), round(s.y), round(s.was), round(s.vy), ...(s.landed || s.hit ? [+!!s.landed, s.hit ?? 0] : [])]),
  ],
});
/** Browsers get only the items they can see, and never decide who takes them. */
const unpackRoom = ([shots, fires, items, props, booms, loads]: number[][][]): Omit<Room, 'broken' | 'map'> => ({
  shots: shots.map(([id, owner, kind, x, y, vx, vy, t, stuck, ox, oy]) => ({ id, owner, kind, x, y, vx, vy, t, stuck, ox, oy })),
  fuel: [], fires: fires.map(([x, y, t]) => ({ x, y, t })),
  dice: 0, items: items.map(([kind, x, y, n, left]) => ({ kind, x, y, n, t: 0, left })),
  props: props.map(([x, y, vx, vy, hp, fuse, by, go]) => ({ x, y, vx, vy, hp, fuse, by, go })),
  loads: loads.map(([hp, x, y, was, vy, landed, hit]) => ({ hp, x, y, was, vy, ...(landed ? { landed: true } : {}), ...(hit ? { hit } : {}) })),
  booms: booms.map(([id, owner, x, y, r, t]) => ({ id, owner, x, y, r, t })),
});
export function unpackWorld(m: { k: number; m: number; b?: PackedMatch | 0; g: number; f: number[][]; r: number[][][] }): World {
  const fighters: Fighter[] = Array.from({ length: MAX_PLAYERS }, () => ({ ...newFighter(), active: false }));
  for (const a of m.f) { while (fighters.length < a[0]) fighters.push({ ...newFighter(), active: false }); fighters[a[0]] = unpack(a); }
  return { match: unpackMatch(m.b), tick: m.k, map: m.m, fighters, broken: MAPS[m.m].glass.map((_, i) => !!(m.g >> i & 1)), ...unpackRoom(m.r) };
}
