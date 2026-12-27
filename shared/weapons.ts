// Numbers for everything that shoots, flies, burns or explodes. Times are in ticks (60 = 1 second).
export const FLARE = 1, RIVET = 2, HORN = 3, HARPOON = 4, STEAM = 5, DEPTH = 6;
export interface Gun {
  name: string; ammo: number; cool: number; // cool: wait between shots
  auto?: boolean; // keeps firing while held; the others fire when the button is released
  kick: number; spread?: number; // spread in degrees
  shot?: number; // entry of SHOTS; guns without one hit an area straight away
}
export const GUNS: (Gun | undefined)[] = [undefined,
  { name: 'Flare pistol', ammo: 8, cool: 27, kick: 20, shot: 0 },
  { name: 'Rivet gun', ammo: 40, cool: 6, auto: true, kick: 8, spread: 4, shot: 1 },
  { name: 'Scatter horn', ammo: 6, cool: 45, kick: 130 },
  { name: 'Harpoon rifle', ammo: 5, cool: 66, kick: 60, shot: 2 },
  { name: 'Steam cutter', ammo: 90, cool: 4, auto: true, kick: 0 },
  { name: 'Depth charger', ammo: 4, cool: 54, kick: 50, shot: 3 },
];
export const CANS = [undefined, { name: 'Fuse can', count: 3 }, { name: 'Tar charge', count: 2 }, { name: 'Oil bottle', count: 2 }] as const;
export const WRENCH = { name: 'Pipe wrench', hits: 10, damage: 6, reach: 5 };
/** Things lying around: 1-6 guns, 7-9 throwables, 10 the wrench. */
export const itemName = (kind: number) => kind <= 6 ? GUNS[kind]!.name : kind <= 9 ? CANS[kind - 6]!.name : WRENCH.name;

export const S_FLARE = 0, S_RIVET = 1, S_HARPOON = 2, S_DEPTH = 3, S_FUSE = 4, S_TAR = 5, S_OIL = 6;
export interface ShotKind { speed: number; gravity: number; damage: number; life: number; bounce?: number; blast?: { r: number; damage: number } }
export const SHOTS: ShotKind[] = [
  { speed: 430, gravity: 160, damage: 10, life: 90 },
  { speed: 620, gravity: 0, damage: 5, life: 60 },
  { speed: 660, gravity: 40, damage: 28, life: 90 },
  { speed: 330, gravity: 700, damage: 0, life: 100, bounce: 0.35, blast: { r: 56, damage: 42 } },
  { speed: 0, gravity: 800, damage: 0, life: 110, bounce: 0.45, blast: { r: 54, damage: 40 } },
  { speed: 0, gravity: 800, damage: 0, life: 150, blast: { r: 50, damage: 46 } },
  { speed: 0, gravity: 800, damage: 0, life: 300 },
];
export const TAR_FUSE = 90; // after it sticks
export const HORN_CONE = { range: 78, angle: 24, near: 26, far: 10, knockWithin: 52 };
export const STEAM_CONE = { range: 50, angle: 16, damage: 2 };
export const TOSS = { min: 150, max: 380, charge: 0.55 };
export const FIRE_LIFE = 300, BURN = 90, BURN_EVERY = 12;
export const DRUM = { hp: 15, lit: 24, chain: 8, r: 64, damage: 48 };
export const CRATE_HP = 20;
export const PIN = { speed: 330, fly: 0.35, stuck: 1 };
export const SELF_DAMAGE = 0.6; // your own explosions hurt you less
export const ITEM_BACK = 600, DROPPED = 900;
