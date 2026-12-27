// Numbers for everything that shoots, flies, burns or explodes. Times are in ticks (60 = 1 second).
export const PISTOL = 1, SMG = 2, MAGNUM = 3, SHOTGUN = 4, SNIPER = 5, RPG = 6, FLAMER = 7;
export interface Gun {
  name: string; ammo: number; cool: number; // cool: wait between shots
  burst?: number; // shots fired one after another when the button is let go
  kick: number; spread?: number; // spread in degrees
  shot?: number; // entry of SHOTS; guns without one hit an area straight away
  long?: boolean; // held with both hands apart
}
export const GUNS: (Gun | undefined)[] = [undefined,
  { name: 'Pistol', ammo: 12, cool: 14, kick: 15, shot: 0 },
  { name: 'SMG', ammo: 36, cool: 4, burst: 6, kick: 8, spread: 3, shot: 1, long: true },
  { name: 'Magnum', ammo: 6, cool: 34, kick: 70, shot: 2 },
  { name: 'Shotgun', ammo: 6, cool: 46, kick: 120, long: true },
  { name: 'Sniper rifle', ammo: 4, cool: 72, kick: 80, shot: 3, long: true },
  { name: 'RPG', ammo: 3, cool: 70, kick: 60, shot: 4, long: true },
  { name: 'Flamethrower', ammo: 60, cool: 4, burst: 10, kick: 0, long: true },
];
export const CANS = [undefined, { name: 'Fuse can', count: 3 }, { name: 'Tar charge', count: 2 }, { name: 'Oil bottle', count: 2 }] as const;
export const WRENCH = { name: 'Pipe wrench', hits: 10, damage: 6, reach: 5 };
/** Things lying around: 1-7 guns, 8-10 throwables, 11 the wrench. */
export const LAST_GUN = 7, LAST_CAN = 10;
export const itemName = (kind: number) => kind <= LAST_GUN ? GUNS[kind]!.name : kind <= LAST_CAN ? CANS[kind - LAST_GUN]!.name : WRENCH.name;

export const S_ROCKET = 4, S_FUSE = 5, S_TAR = 6, S_OIL = 7;
export interface ShotKind { speed: number; gravity: number; damage: number; life: number; bounce?: number; blast?: { r: number; damage: number } }
export const SHOTS: ShotKind[] = [
  { speed: 700, gravity: 0, damage: 9, life: 70 },
  { speed: 680, gravity: 0, damage: 5, life: 60 },
  { speed: 800, gravity: 0, damage: 24, life: 70 },
  { speed: 1200, gravity: 0, damage: 45, life: 60 },
  { speed: 400, gravity: 0, damage: 0, life: 150, blast: { r: 60, damage: 50 } },
  { speed: 0, gravity: 800, damage: 0, life: 110, bounce: 0.45, blast: { r: 54, damage: 40 } },
  { speed: 0, gravity: 800, damage: 0, life: 150, blast: { r: 50, damage: 46 } },
  { speed: 0, gravity: 800, damage: 0, life: 300 },
];
export const TAR_FUSE = 90; // after it sticks
export const PELLETS = { range: 125, angle: 10, near: 34, far: 8, knockWithin: 55 };
export const FLAME = { range: 64, angle: 13, damage: 2 };
/** Aiming: degrees per tick while W or S is held, and where a throw starts. */
export const AIM_STEP = 2, AIM_MAX = 90, TOSS_ANGLE = 38;
export const TOSS = { min: 150, max: 380, charge: 0.55 };
export const FIRE_LIFE = 300, BURN = 90, BURN_EVERY = 12;
export const DRUM = { hp: 9, lit: 24, chain: 8, r: 64, damage: 48 };
export const CRATE_HP = 20;
export const SELF_DAMAGE = 0.6; // your own explosions hurt you less
export const ITEM_BACK = 600, DROPPED = 900;
