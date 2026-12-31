// Numbers for close combat. Times are seconds from the start of the move.
export interface Strike {
  start: number; active: number; end: number; // when it begins to hit, stops hitting, and is over
  reach: number; top: number; bottom: number; // area in front of the fighter, measured up from the feet
  damage: number; stun: number;
  /** Speed that throws the victim to the floor. Without it they only flinch. */
  knock?: { x: number; y: number };
}
export const JAB = 0, CROSS = 1, KICK = 2, AIR = 3, THROW = 4;
export const STRIKES: Strike[] = [
  { start: 0.05, active: 0.12, end: 0.22, reach: 17, top: 23, bottom: 15, damage: 5, stun: 0.26 },
  { start: 0.06, active: 0.13, end: 0.25, reach: 19, top: 23, bottom: 15, damage: 6, stun: 0.34 },
  { start: 0.10, active: 0.18, end: 0.40, reach: 22, top: 19, bottom: 8, damage: 10, stun: 0, knock: { x: 170, y: -150 } },
  { start: 0.04, active: 0.40, end: 0.45, reach: 17, top: 14, bottom: 0, damage: 8, stun: 0, knock: { x: 150, y: -110 } },
  { start: 9, active: 9, end: 0.28, reach: 0, top: 0, bottom: 0, damage: 0, stun: 0 }, // the pose after a throw
];
export const COMBO_TICKS = 21; // time to continue a combo
export const GRAB = { start: 0.06, active: 0.15, end: 0.34, reach: 16 };
/** A grabbed fighter is lifted this high and can be walked around with, for a limited time. */
export const HOLD_SECONDS = 5, HOLD_UP = 26, HOLD_SPEED = 85;
/** To break free, press `keys` keys in the right order. They show for `show` ticks; presses in the first `wait` ticks do not count. */
export const ESCAPE = { keys: 2, show: 60, wait: 12, damage: 8, stun: 0.5 };
export const THROWN = { damage: 8, x: 240, y: -130, upX: 80, upY: -300 };
/** Someone who is out: how a kick moves the body, how it is thrown, and what it does to whoever it hits. */
export const BODY = { kickX: 200, kickY: -150, x: 330, y: -50, upX: 90, upY: -300, damage: 15, pushX: 150, pushY: -110 };
export const BLOCK_COST = 2.5; // sprint bar used per point of damage stopped
export const GUARD_BREAK = 0.6;
export const SAFE_TICKS = 32; // cannot be hit just after getting up
