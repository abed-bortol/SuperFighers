// The step 1 movement room. Units are art pixels; y grows downwards.
export interface Box { x: number; y: number; w: number; h: number }

export const ROOM = { w: 760, h: 380, sea: 344 };
export const SPAWN = { x: 70, y: 290 };
/** Where the practice partner stands. */
export const PARTNER = { x: 130, y: 290 };

/** Starting places online, one for each of the 8 players. */
export const STARTS = [SPAWN, PARTNER, { x: 480, y: 290 }, { x: 560, y: 290 }, { x: 640, y: 290 }, { x: 110, y: 180 }, { x: 160, y: 180 }, { x: 480, y: 120 }];

export const SOLIDS: Box[] = [
  { x: 40, y: 290, w: 270, h: 14 }, // left deck
  { x: 450, y: 290, w: 270, h: 14 }, // right deck
  { x: 236, y: 262, w: 46, h: 12 }, // low pipe: crouch or roll under it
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

/** Cargo container swinging from the crane. Position depends only on the tick. */
export function cargo(tick: number): Box {
  const a = tick / 60 * 1.1;
  return { x: 350 + Math.sin(a) * 42, y: 264 - Math.abs(Math.sin(a)) * 5, w: 60, h: 24 };
}

/** Things that break. Crates are solid; fighters walk past drums, which explode. Loot is an item kind. */
export const PROPS: (Box & { drum?: boolean; loot?: number })[] = [
  { x: 44, y: 162, w: 18, h: 18, loot: 9 }, { x: 62, y: 162, w: 18, h: 18 }, { x: 53, y: 144, w: 18, h: 18, loot: 11 }, // on the tower roof
  { x: 538, y: 102, w: 18, h: 18, loot: 10 }, // under the crane
  { x: 694, y: 270, w: 11, h: 20, drum: true }, { x: 706, y: 270, w: 11, h: 20, drum: true }, { x: 290, y: 270, w: 11, h: 20, drum: true },
];

/** Where weapons appear, and what appears there in turn. Kinds are listed in weapons.ts. */
export const SPOTS: { x: number; y: number; kinds: number[] }[] = [
  { x: 172, y: 290, kinds: [8, 2, 4, 7] }, { x: 85, y: 235, kinds: [3, 6] }, { x: 140, y: 180, kinds: [5, 3, 8] },
  { x: 225, y: 290, kinds: [9, 10, 11] }, { x: 470, y: 243, kinds: [11, 9] }, { x: 455, y: 120, kinds: [6, 5] },
  { x: 530, y: 290, kinds: [4, 2, 8] }, { x: 600, y: 290, kinds: [7, 6, 5] }, { x: 655, y: 290, kinds: [12] }, { x: 590, y: 200, kinds: [10, 11] },
  { x: 258, y: 290, kinds: [13] }, { x: 110, y: 180, kinds: [13] }, { x: 466, y: 290, kinds: [13] }, { x: 655, y: 200, kinds: [14] }, // bandages, and a medkit on the cabin roof
];
