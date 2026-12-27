// Numbers for everything that shoots, flies, burns or explodes. Times are in ticks (60 = 1 second).
export const PISTOL = 1, SMG = 2, MAGNUM = 3, SHOTGUN = 4, SNIPER = 5, RPG = 6, FLAMER = 7, RIFLE = 8;
export interface Gun {
  name: string; ammo: number; cool: number; // cool: wait between shots
  burst?: number; // shots fired one after another when the button is let go
  use?: number; // bullets one whole press costs, instead of one for each shot
  kick: number; spread?: number; // spread in degrees
  shot?: number; // entry of SHOTS; guns without one hit an area straight away
  long?: boolean; // held with both hands apart
}
export const GUNS: (Gun | undefined)[] = [undefined,
  { name: 'Pistol', ammo: 15, cool: 14, kick: 15, shot: 0 },
  { name: 'SMG', ammo: 25, cool: 4, burst: 6, kick: 8, spread: 3, shot: 1, long: true },
  { name: 'Magnum', ammo: 8, cool: 34, kick: 70, shot: 2 },
  { name: 'Shotgun', ammo: 6, cool: 46, kick: 120, shot: 5, long: true },
  { name: 'Sniper rifle', ammo: 5, cool: 72, kick: 80, shot: 3, long: true },
  { name: 'RPG', ammo: 3, cool: 70, kick: 60, shot: 4, long: true },
  { name: 'Flamethrower', ammo: 45, cool: 4, burst: 10, use: 5, kick: 0, long: true },
  { name: 'Assault rifle', ammo: 20, cool: 6, burst: 4, kick: 14, spread: 1.5, shot: 9, long: true },
];
export const CANS = [undefined, { name: 'Grenade', count: 3 }, { name: 'Tar charge', count: 2 }, { name: 'Oil bottle', count: 2 }] as const;
/** How far away something may lie to take it with crouch and attack, or attack while rolling. */
export const TAKE_REACH = 22;
export const WRENCH = { name: 'Pipe wrench', hits: 10, damage: 6, reach: 5 };
/** Things lying around: 1-8 guns, 9-11 throwables, 12 the wrench, 13 the bandage, 14 the medkit. */
/** Crane loads: how much their cable takes, and the damage to whoever they fall on. */
export const LOAD = { cable: 12, damage: 70 };
export const LAST_GUN = 8, LAST_CAN = 11, TOOL = 12, BANDAGE = 13, MEDKIT = 14;
/** Health given back. */
export const AID: Record<number, { name: string; heal: number }> = { [BANDAGE]: { name: 'Bandage', heal: 25 }, [MEDKIT]: { name: 'Medkit', heal: 100 } };
export const itemName = (kind: number) => kind <= LAST_GUN ? GUNS[kind]!.name : kind <= LAST_CAN ? CANS[kind - LAST_GUN]!.name : AID[kind]?.name ?? WRENCH.name;

export const S_ROCKET = 4, S_PELLET = 5, S_FUSE = 6, S_TAR = 7, S_OIL = 8;
export interface ShotKind { speed: number; gravity: number; life: number; bounce?: number; blast?: { r: number; damage: number };
  damage: number;
  /** Guns that care where they hit: damage to the head and the legs (`damage` is the body). */
  head?: number; legs?: number }
// Bullets to knock out a healthy fighter: pistol 15, SMG 30, assault rifle 24, shotgun 5 full blasts
export const SHOTS: ShotKind[] = [
  { speed: 380, gravity: 0, damage: 7, life: 130 },
  { speed: 360, gravity: 0, damage: 3.4, life: 130 },
  { speed: 430, gravity: 0, damage: 30, head: 40, legs: 20, life: 120 },
  { speed: 600, gravity: 0, damage: 50, head: 100, legs: 30, life: 90 },
  { speed: 230, gravity: 0, damage: 0, life: 220, blast: { r: 60, damage: 50 } },
  { speed: 360, gravity: 0, damage: 3, life: 22 },
  { speed: 0, gravity: 800, damage: 0, life: 110, bounce: 0.45, blast: { r: 54, damage: 40 } },
  { speed: 0, gravity: 800, damage: 0, life: 150, blast: { r: 50, damage: 46 } },
  { speed: 0, gravity: 800, damage: 0, life: 300 },
  { speed: 410, gravity: 0, damage: 4.2, life: 130 },
];
/** A fighter hit by a rocket is carried along and steers it, in degrees per tick, until it hits something. */
export const RIDE = { speed: 210, turn: 4, life: 420, takes: 26 }; // takes: anyone this close to the crash goes down too
export const TAR_FUSE = 90; // after it sticks
/** `knock` pellets landing together within `within` ticks of flight knock a fighter down. */
export const PELLETS = { count: 7, angle: 9, knock: 4, within: 10 };
export const FLAME = { range: 64, angle: 13, damage: 1 };
/** Fire again within this many ticks and the aim stays where it was; later it starts straight ahead. */
export const AIM_KEEP = 30;
/** Ticks the gun stays visible in the hand after a shot. */
export const GUN_OUT = 13;
/** Aiming: degrees per tick while W or S is held, and where a throw starts. */
export const AIM_STEP = 2, AIM_MAX = 90, TOSS_ANGLE = 38;
export const TOSS = { min: 150, max: 380, charge: 0.55 };
/** Whatever burns, burns for FIRE_LIFE. A fighter burns until they have rolled BURN_ROLLS times, losing 1 health every BURN_EVERY. */
export const FIRE_LIFE = 300, BURN_ROLLS = 2, BURN_EVERY = 12, MAX_FIRES = 100;
export const DRUM = { hp: 7, lit: 24, chain: 8, r: 64, damage: 48 };
export const CRATE_HP = 20;
/** Throwing a crate or a drum: speed ahead and with W held, and what a crate does to whoever it hits. */
export const BOX = { x: 270, y: -160, upX: 110, upY: -430, damage: 20, push: 190, lift: -150 };
export const SELF_DAMAGE = 0.6; // your own explosions hurt you less
/** A weapon or healing lies on the ground for 5 seconds and blinks in the last one. The next comes 3 to 10 seconds after it is gone. */
export const LIES = 300, BLINKS = 60, NEXT = [180, 600] as const;
/** What one go does to a fighter: one press of the button, one throw, or three hits with the wrench. For healing, the health it gives. */
export const power = (kind: number) => {
  if (AID[kind]) return AID[kind].heal; if (kind === TOOL) return WRENCH.damage * 3;
  if (kind > LAST_GUN) return SHOTS[S_FUSE + kind - LAST_GUN - 1].blast?.damage ?? 20; // the oil only burns
  if (kind === FLAMER) return 20; if (kind === RPG) return 100; // a rocket that hits knocks out
  const g = GUNS[kind]!; return SHOTS[g.shot!].damage * (kind === SHOTGUN ? PELLETS.count : g.burst ?? 1);
};
const total = Array.from({ length: MEDKIT }, (_, i) => 1 / power(i + 1)).reduce((a, b) => a + b);
/** How often something appears, 0 to 1: twice the damage, half as often. */
export const share = (kind: number) => 1 / power(kind) / total;
/** What a number from 0 to 1 stands for. */
export function anything(luck: number) { for (let kind = 1; kind < MEDKIT; kind++) if ((luck -= share(kind)) < 0) return kind; return MEDKIT; }
