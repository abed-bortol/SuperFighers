import { darkMode, mergeConflict, motherboard, nightDeploy, serverRoom } from './soft.ts';
// The arenas. Units are art pixels; y grows downwards.
import { billboard, frostStation, neonMarket, pumpHall, redCanyon, windYard, wreckReef } from './arenas.ts';
import { abyssStation, cloudHarbor, crystalDeep, emberFoundry, midnightClock } from './depths.ts';

export interface Box { x: number; y: number; w: number; h: number }
export type Solid = Box & { look?: 'deck' | 'pipe' | 'container' | 'ground' | 'block' | 'brick' | 'wood' | 'rock' };
/** A passage in a wall. Going in (towards `side`) leads out of number `to`. x is its middle, y its floor. */
export interface Hatch { x: number; y: number; side: -1 | 1; to: number }
/** Something hanging from the crane. x and y are its place in the middle of a swing, `top` is where its cable starts. */
export type Load = Box & { top: number; swing: number; speed: number; phase?: number; loot?: number; color?: string;
  /** An elevator: goes down this far from y and up again, and its cable cannot be cut. */ rise?: number };
/** Things that break. All are solid. Drums explode. Loot is an item kind. */
export type Breakable = Box & { drum?: boolean; loot?: number };
export interface Start { x: number; y: number; face?: 1 | -1 }
export interface GameMap {
  name: string; theme: 'storm' | 'yard' | 'city' | 'pump' | 'reef' | 'frost' | 'canyon' | 'neon' | 'mine' | 'sky' | 'clock' | 'abyss' | 'forge' | 'rack' | 'code' | 'chip' | 'branch' | 'office'; w: number; h: number; sea: number;
  /** Online places, one for each of the 8 players. */
  starts: Start[];
  /** Where the second fighter stands when playing on one computer. */
  partner: Start;
  /** `platforms` are thin: stand on top, jump up through, tap down twice to drop. `glass` breaks and stays broken. */
  solids: Solid[]; platforms: Box[]; ladders: Box[]; glass: Box[]; hatches: Hatch[]; loads: Load[]; props: Breakable[];
  /** Where weapons and healing appear, any kind by luck: 10 places on a map 1000 wide or more, 6 on a smaller one. Never on glass. */
  spots: { x: number; y: number }[];
}

// ---------- Practice room ----------

export const ROOM = { w: 760, h: 380, sea: 344 };
export const SPAWN = { x: 70, y: 290 };
/** Where the practice partner stands. */
export const PARTNER = { x: 130, y: 290 };

const STARTS: Start[] = [SPAWN, { ...PARTNER, face: -1 }, { x: 480, y: 290 }, { x: 560, y: 290 }, { x: 640, y: 290 }, { x: 110, y: 180 }, { x: 160, y: 180 }, { x: 480, y: 120 }];

export const SOLIDS: Solid[] = [
  { x: 40, y: 290, w: 270, h: 14, look: 'deck' }, // left deck
  { x: 450, y: 290, w: 270, h: 14, look: 'deck' }, // right deck
  { x: 236, y: 262, w: 46, h: 12, look: 'pipe' }, // low pipe: crouch or roll under it
  { x: 500, y: 200, w: 50, h: 10 }, // cabin roof and walls
  { x: 630, y: 200, w: 50, h: 10 },
  { x: 500, y: 210, w: 8, h: 40 },
  { x: 672, y: 210, w: 8, h: 80 },
];

/** Stand on top, jump up through, crouch + jump to drop down. */
export const PLATFORMS: Box[] = [
  { x: 60, y: 235, w: 50, h: 5 },
  { x: 40, y: 180, w: 172, h: 5 },
  { x: 455, y: 243, w: 40, h: 5 },
  { x: 430, y: 120, w: 130, h: 5 },
];

export const LADDERS: Box[] = [
  { x: 190, y: 180, w: 12, h: 110 },
  { x: 514, y: 120, w: 12, h: 80 },
];

/** Solid until someone dives or rolls through, then gone for the round. */
export const GLASS: Box[] = [
  { x: 550, y: 201, w: 40, h: 6 },
  { x: 590, y: 201, w: 40, h: 6 },
  { x: 502, y: 250, w: 4, h: 40 },
];

/** Where a load hangs. Depends only on the tick, so every computer agrees. */
export function hang(d: Load, tick: number): Box {
  const a = tick / 60 * d.speed + (d.phase ?? 0);
  if (d.rise) { const k = (Math.sin(a) + 1) / 2; return { x: d.x, y: d.y + d.rise * k * k * (3 - 2 * k), w: d.w, h: d.h }; } // it slows down and waits a little at both ends
  return { x: d.x + Math.sin(a) * d.swing, y: d.y - Math.abs(Math.sin(a)) * d.swing * 0.12, w: d.w, h: d.h };
}
const LOADS: Load[] = [{ x: 350, y: 264, w: 60, h: 24, top: 60, swing: 42, speed: 1.1 }];
/** The practice room's container. */
export const cargo = (tick: number) => hang(LOADS[0], tick);

export const PROPS: Breakable[] = [
  { x: 44, y: 162, w: 18, h: 18, loot: 9 }, { x: 62, y: 162, w: 18, h: 18 }, { x: 53, y: 144, w: 18, h: 18, loot: 11 }, // on the tower roof
  { x: 538, y: 102, w: 18, h: 18, loot: 10 }, // under the crane
  { x: 692, y: 266, w: 14, h: 24, drum: true }, { x: 706, y: 266, w: 14, h: 24, drum: true }, { x: 290, y: 266, w: 14, h: 24, drum: true },
];

export const SPOTS: GameMap['spots'] = [
  { x: 172, y: 290 }, { x: 140, y: 180 }, { x: 470, y: 243 }, { x: 455, y: 120 }, { x: 655, y: 290 }, { x: 655, y: 200 },
];

const practice: GameMap = { name: 'Practice room', theme: 'storm', ...ROOM, hatches: [], starts: STARTS, partner: { ...PARTNER, face: -1 }, solids: SOLIDS, platforms: PLATFORMS, ladders: LADDERS, glass: GLASS, loads: LOADS, props: PROPS, spots: SPOTS };

// ---------- Crane Deck ----------
// Two docks and a tower crane between them. Storeys are 105 apart: stepping off one is safe, two are not.
const craneDeck: GameMap = {
  name: 'Crane Deck', theme: 'storm', hatches: [], w: 840, h: 520, sea: 484,
  starts: [{ x: 130, y: 430 }, { x: 745, y: 430, face: -1 }, { x: 80, y: 325 }, { x: 750, y: 325, face: -1 }, { x: 425, y: 430 }, { x: 110, y: 220 }, { x: 725, y: 220, face: -1 }, { x: 425, y: 220, face: -1 }],
  partner: { x: 190, y: 430, face: -1 },
  solids: [
    { x: 30, y: 430, w: 270, h: 14, look: 'deck' }, { x: 380, y: 430, w: 80, h: 14, look: 'deck' }, { x: 540, y: 430, w: 270, h: 14, look: 'deck' },
    { x: 50, y: 325, w: 60, h: 10 }, { x: 170, y: 325, w: 60, h: 10 }, { x: 50, y: 335, w: 8, h: 95 }, { x: 222, y: 335, w: 8, h: 55 }, // office
    { x: 640, y: 392, w: 74, h: 22, look: 'container' }, // on blocks: crouch or roll under it
  ],
  platforms: [
    { x: 230, y: 325, w: 34, h: 5 }, { x: 66, y: 375, w: 50, h: 5 }, { x: 30, y: 220, w: 130, h: 5 }, // office
    { x: 350, y: 325, w: 140, h: 5 }, { x: 366, y: 220, w: 108, h: 5 }, { x: 150, y: 115, w: 610, h: 5 }, // crane tower and arm
    { x: 580, y: 370, w: 50, h: 5 }, { x: 660, y: 325, w: 140, h: 5 }, { x: 590, y: 270, w: 62, h: 5 }, { x: 680, y: 220, w: 80, h: 5 }, // scaffold
  ],
  ladders: [
    { x: 242, y: 325, w: 12, h: 105 }, { x: 88, y: 220, w: 12, h: 105 },
    { x: 392, y: 325, w: 12, h: 105 }, { x: 436, y: 220, w: 12, h: 105 }, { x: 414, y: 115, w: 12, h: 105 },
    { x: 778, y: 325, w: 12, h: 105 }, { x: 698, y: 220, w: 12, h: 105 }, { x: 740, y: 115, w: 12, h: 105 },
  ],
  glass: [{ x: 110, y: 326, w: 30, h: 6 }, { x: 140, y: 326, w: 30, h: 6 }, { x: 224, y: 390, w: 4, h: 40 }, { x: 760, y: 221, w: 40, h: 6 }],
  loads: [
    { x: 290, y: 290, w: 60, h: 24, top: 124, swing: 46, speed: 1, loot: 4, color: 'red' },
    { x: 505, y: 295, w: 60, h: 24, top: 124, swing: 48, speed: 0.9, phase: 2, loot: 8, color: 'blue' },
    { x: 208, y: 185, w: 44, h: 20, top: 124, swing: 26, speed: 1.3, phase: 1, loot: 9, color: 'green' },
  ],
  props: [
    { x: 172, y: 307, w: 18, h: 18 }, { x: 190, y: 307, w: 18, h: 18, loot: 11 }, { x: 181, y: 289, w: 18, h: 18, loot: 9 }, // office roof
    { x: 640, y: 97, w: 18, h: 18, loot: 10 }, { x: 34, y: 202, w: 18, h: 18 }, { x: 792, y: 412, w: 18, h: 18, loot: 9 }, { x: 612, y: 252, w: 18, h: 18 },
    { x: 271, y: 406, w: 14, h: 24, drum: true }, { x: 285, y: 406, w: 14, h: 24, drum: true }, { x: 543, y: 406, w: 14, h: 24, drum: true }, { x: 472, y: 301, w: 14, h: 24, drum: true }, { x: 718, y: 301, w: 14, h: 24, drum: true },
  ],
  spots: [
    { x: 160, y: 430 }, { x: 385, y: 220 }, { x: 170, y: 115 }, { x: 575, y: 430 }, { x: 600, y: 270 }, { x: 742, y: 325 },
  ],
};
/** The practice room is only for trying things out: matches need a map where everyone can reach everyone. */
export const arenaFor = (map: number) => map === PRACTICE ? CRANE_DECK : map;
export const PRACTICE = 0, CRANE_DECK = 1;
export const MAPS: GameMap[] = [practice, craneDeck, windYard, billboard, pumpHall, wreckReef, frostStation, redCanyon, neonMarket, crystalDeep, cloudHarbor, midnightClock, abyssStation, emberFoundry, serverRoom, darkMode, motherboard, mergeConflict, nightDeploy];
/** Instead of a map number: another map for every round. */
export const RANDOM_MAP = -1;
/** Any map for a round, but not the one just played. */
export const randomArena = (last: number, roll = Math.random(), pool: number[] = []) => { const all = pool.length ? pool : MAPS.map((_, i) => i).filter(i => i !== PRACTICE), others = all.filter(i => i !== last), from = others.length ? others : all; return from[Math.floor(roll * from.length)]; };
/** The fewest maps somebody can select to draw from. */
export const FEWEST = 2;
/** A list of selected maps from a browser or its memory, cleaned up. Empty means all maps. */
export const poolOf = (list: unknown): number[] => { const all = Array.isArray(list) ? MAPS.map((_, i) => i).filter(i => i !== PRACTICE && list.slice(0, 99).includes(i)) : []; return all.length < FEWEST ? [] : all; };
