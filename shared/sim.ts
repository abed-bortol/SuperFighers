// Game rules with no drawing, so the browser and a server can run the same code.
import { MAPS, SPAWN, type Box } from './map.ts';
import { KICKED, heldBy, isBody, gunOut, landed, shove, chance, damageProp, freshRoom, loadAt, loads, mapOf, pickUp, ridden, shoot, stepArms, stepLoads, toss, walls, type Room, HELD, liftable, lifted, putDown, stepHeld, throwProp, lookWith, spot, type Seen } from './arms.ts';
import { AIM_MAX, AIM_STEP, GUNS, TOSS_ANGLE, WRENCH, SHOVE, MINIGUN } from './weapons.ts';
import { READY, mates, seaOf, stepMatch, type Match } from './match.ts';
import { BUBBLING, CALLING, FREEZING, NETTING, begin, gaveHit, stepPower, stepSpell, tookHit, wearOff } from './powers.ts';
import { AIR, BLOCK_COST, BODY, COMBO_TICKS, ESCAPE, GRAB, GUARD_BREAK, HOLD_SECONDS, HOLD_SPEED, HOLD_UP, KICK, SAFE_TICKS, STRIKES, THROW, THROWN } from './melee.ts';

export const DT = 1 / 60;
export const Btn = { left: 1, right: 2, up: 4, down: 8, attack: 16, block: 32, shoot: 64, toss: 128 } as const;

export const DEFAULT_TUNING = {
  runSpeed: 135,
  sprintSpeed: 190,
  acceleration: 1300,
  airControl: 650,
  jumpPower: 323, // the highest step between floors is 55: lower than this it needs a sprint
  sprintJump: 353, // 1.2 times as high
  gravity: 900,
  rollSpeed: 165,
  rollTime: 0.15,
  diveSpeed: 225,
  diveLift: 235,
  climbSpeed: 85,
};
export type Tuning = typeof DEFAULT_TUNING;

export type Mode = 'move' | 'roll' | 'dive' | 'slide' | 'climb' | 'stagger' | 'tumble' | 'tuck' | 'carried' | 'down' | 'ko'
  | 'attack' | 'block' | 'grab' | 'hold' | 'held' | 'hurt'
  | 'aim' | 'toss' | 'ride'
  | 'power' | 'ice' | 'bubble' | 'net'; // using a special power; caught by one

export interface Fighter {
  /** False for an empty online place. */
  active: boolean;
  x: number; y: number; vx: number; vy: number;
  face: 1 | -1;
  mode: Mode;
  modeT: number;
  grounded: boolean;
  /** 1 + the crane load it stands on, 0 for none. */
  onCargo: number;
  crouch: boolean;
  /** Sprint time left, 0 to 100. */
  energy: number;
  health: number;
  /** Highest point since leaving the ground, used for fall damage. */
  fallFrom: number;
  coyote: number;
  jumpBuf: number;
  dropT: number;
  climbLock: number;
  prevInput: number;
  /** Direction of the current sprint, 0 when not sprinting. */
  sprint: number;
  tapDir: number;
  tapT: number;
  /** Time left for a second tap on down. */
  downT: number;
  splashes: number;
  /** Index of the fighter this one is carrying in a dive, or -1. */
  carrying: number;
  /** 1 after a team mate's dive took this one along: the next landing does not hurt. */
  soft: number;
  /** Index of the fighter this one has grabbed, or -1. */
  holding: number;
  /** Which entry of STRIKES is being used. */
  strike: number;
  /** Fighters already hit by this strike, one bit each. */
  struck: number;
  combo: number; comboT: number; attackBuf: number;
  stun: number;
  /** Ticks left in which nobody can hit this fighter. */
  safeT: number;
  /** Counts blocked hits, for the spark. */
  guarded: number;
  /** Gun in hand (see weapons.ts), 0 for none, and shots left. */
  gun: number; ammo: number;
  /** Throwable carried and how many. */
  can: number; cans: number;
  /** Hits left on the wrench. */
  tool: number;
  /** Aim in degrees: 0 ahead, 90 straight up, -90 straight down. */
  aim: number;
  /** Direction keys that were already down when aiming began. */
  aimLock: number;
  /** Ticks left in which the next shot keeps this aim. */
  aimT: number;
  /** 1 while aiming from a ladder, holding on with the other hand. */
  perch: number;
  /** After coming out of a passage: the way back in, blocked until that key is let go. */
  door: number;
  /** Shots still to come after letting go; -1 when done. */
  burst: number;
  coolT: number;
  /** Counts everything fired or thrown. */
  shotN: number;
  /** On fire: how many more rolls it takes to put it out. */
  burn: number; // -1: died on fire, -2: killed by a rocket
  /** Ticks since the last damage, up to HEAL_WAIT. */
  calm: number;
  /** Keys to press to break free, 3 bits each (1 left, 2 right, 3 up, 4 down, 5 attack, 6 block), how many are done, and ticks since they appeared. */
  code: number; codeN: number; codeT: number;
  /** The place of the player whose earlier body this is, -1 for a player. Bodies come after all the places for players. */
  of: number;
  /** Special power (see powers.ts), 0 for none, how full its bar is, and time left for a second tap on block. */
  power: number; charge: number; blockT: number;
  /** Ticks left in which the gun does not work, and in which lightning still runs over them. */
  jam: number; zap: number;
  /** Ticks left in which left and right are swapped. */
  dizzy: number;
  /** Ticks left of moving and hitting faster. */
  haste: number;
  /** What a power set going: ticks left, where it is, and who or which way. */
  spell: number; tx: number; ty: number; tj: number;
  home: { x: number; y: number };
}
/** `broken` marks smashed panes. They stay broken for the whole round. */
export interface World extends Room { tick: number; fighters: Fighter[]; match?: Match }

export const HALF = 5;
export const TALL = 25;
export const LOW = 14;
const SPRINT_SECONDS = 5;
const REFILL_SECONDS = 10;
/** After this long without damage health comes back slowly, per second. Sprinting turns the energy it uses into health instead. */
const HEAL_WAIT = 360, HEAL = 2, RUN_HEAL = 0.5;
const SAFE_FALL = 115; // stepping off a roof (110) is safe, jumping off it is not
/** The small roll that ends a dive. */
export const TUCK = { time: 0.13, speed: 95 };
/** How strongly a body lying on the floor grips it: it brakes with GRIP x gravity, and hitting the floor takes GRIP x the falling speed off its sideways speed. */
const GRIP = 0.8;
/** Outside a match: back after this long, or with the first key pressed after KO_SECONDS. Nobody comes back out of someone's hands. */
const KO_SECONDS = 1.4, BODY_SECONDS = 8;
const DOWN_SECONDS = 0.9;
const GRAB_REACH = 8; // the top of a dive still catches a standing fighter; a crouching one ducks it
const THROUGH: Mode[] = ['move', 'roll', 'dive', 'slide', 'tumble', 'tuck', 'hold']; // these can go through a passage by themselves
const KNOCKED: Mode[] = ['hurt', 'down', 'ko', 'stagger']; // these are pushed through
const NOT_THROUGH: Mode[] = ['climb', 'carried', 'held', 'ride']; // on a ladder, or moved by something else
const CAUGHT: Mode[] = ['ice', 'bubble', 'net']; // a hit sets them free
const CANCELLED = -2; // value of `burst` after cancelling, until the button is let go
const DOUBLE_TAP = 16; // ticks allowed between two taps

export const newFighter = (x = SPAWN.x, y = SPAWN.y): Fighter => ({
  active: true, x, y, vx: 0, vy: 0, face: 1, mode: 'move', modeT: 0, grounded: false, onCargo: 0, crouch: false,
  of: -1, power: 0, charge: 0, blockT: 0, jam: 0, zap: 0, dizzy: 0, haste: 0, spell: 0, tx: 0, ty: 0, tj: 0, energy: 100, health: 100, fallFrom: y, coyote: 0, jumpBuf: 0, dropT: 0, climbLock: 0, prevInput: 0, sprint: 0, tapDir: 0, tapT: 0, downT: 0, splashes: 0, carrying: -1, soft: 0, holding: -1, strike: 0, struck: 0, combo: 0, comboT: 0, attackBuf: 0, stun: 0, safeT: 0, guarded: 0, gun: 1, ammo: 15, can: 1, cans: 3, tool: 0, aim: 0, aimLock: 0, burst: 0, coolT: 0, shotN: 0, burn: 0, calm: 0, code: 0, codeN: 0, codeT: 0, aimT: 0, perch: 0, door: 0, home: { x, y },
});
export const newWorld = (map = 0, dice = 1): World => {
  const { starts: [a], partner: b } = MAPS[map];
  return { tick: 0, fighters: [{ ...newFighter(a.x, a.y), face: a.face ?? 1 }, { ...newFighter(b.x, b.y), face: b.face ?? 1 }], ...freshRoom(map, dice) };
};

export const heightOf = (f: Fighter) =>
  f.mode === 'roll' || f.mode === 'dive' || f.mode === 'slide' || f.mode === 'tumble' || f.mode === 'tuck' || f.mode === 'ride' || f.mode === 'carried' || f.mode === 'held' || f.mode === 'down' || f.mode === 'ko' || f.crouch ? LOW : TALL;

const hits = (x: number, y: number, h: number, b: Box) =>
  x + HALF > b.x && x - HALF < b.x + b.w && y > b.y && y - h < b.y + b.h;
const approach = (v: number, to: number, by: number) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

function smashGlass(w: World, x: number, y: number, h: number) {
  mapOf(w).glass.forEach((g, i) => { if (hits(x, y, h, g)) w.broken[i] = true; });
}
export const roomToStand = (w: World, f: Fighter) => !walls(w).some(b => hits(f.x, f.y, TALL, b));

/** True when the fighter is dropping and will land hard (or in the sea) unless they dive. */
export function isFalling(w: World, f: Fighter) {
  if (f.grounded || f.mode !== 'move' || f.vy <= 0 || f.y - f.fallFrom < 18) return false;
  const floors = [...walls(w), ...mapOf(w).platforms, ...loads(w)]
    .filter(b => f.x + HALF > b.x && f.x - HALF < b.x + b.w && b.y >= f.y - 1).map(b => b.y);
  return Math.min(Infinity, ...floors) - f.fallFrom > SAFE_FALL;
}

/** Advance one tick. `only` limits it to some fighters, which the browser uses to predict its own. */
export function step(w: World, inputs: number[], t: Tuning = DEFAULT_TUNING, only?: Set<number>, seen?: Seen) {
  lookWith(seen);
  const runs = (f: Fighter, i: number) => f.active && (!only || only.has(i));
  w.tick++;
  if (w.match?.phase === READY) inputs = []; // nobody moves before the start
  stepLoads(w, !only);
  w.fighters.forEach((f, i) => { if (runs(f, i)) stepFighter(w, f, i, inputs[i] ?? 0, t, !only); });
  stepArms(w, only);
  w.fighters.forEach((f, i) => { if (runs(f, i)) tackle(w, f, i); });
  fight(w, runs, !only);
  w.fighters.forEach((f, i) => { if (runs(f, i)) keepHold(w, f); });
  stepHeld(w, only);
  if (w.match && !only) stepMatch(w);
  // Whoever was carrying or holding is gone (fell in the sea, knocked out): let go
  w.fighters.forEach((f, i) => {
    if (!runs(f, i)) return;
    if (!only && f.mode === 'ride' && !w.shots.some(s => ridden(s) && s.stuck === i)) setMode(f, 'down');
    if (f.mode === 'carried' && !w.fighters.some(o => o.active && o.carrying === i)) setMode(f, 'down');
    if (f.mode === 'held' && !w.fighters.some(o => o.active && o.holding === i)) flinch(w, f, 0.15);
  });
}

function flinch(w: World, f: Fighter, time: number) { f.crouch ||= !roomToStand(w, f); f.stun = time; setMode(f, 'hurt'); }

/** Find every hit of this tick first, then apply them, so nobody wins by being first in the list. */
function fight(w: World, runs: (f: Fighter, i: number) => boolean, full: boolean) {
  const hitList: [Fighter, Fighter][] = [], grabs: [Fighter, number][] = [], lifts: [Fighter, number][] = [];
  const inFront = (f: Fighter, o: { x: number }, reach: number) => { const d = (o.x - f.x) * f.face; return d > -6 && d < reach + HALF; };
  w.fighters.forEach((f, i) => {
    if (!runs(f, i)) return;
    if (f.mode === 'attack') {
      const s = STRIKES[f.strike]; if (f.modeT < s.start || f.modeT > s.active) return;
      const reach = s.reach + (f.tool && f.strike < KICK ? WRENCH.reach : 0);
      // Glass in reach breaks. A flying kick also reaches a pane overhead
      const from = f.x + f.face * -6, to = f.x + f.face * (reach + HALF), top = f.strike === AIR ? heightOf(f) + 3 : s.top;
      mapOf(w).glass.forEach((g, k) => {
        const ahead = Math.max(from, to) > g.x && Math.min(from, to) < g.x + g.w && f.y - top < g.y + g.h && f.y - s.bottom > g.y;
        if (ahead) w.broken[k] = true;
      });
      mapOf(w).props.forEach((p, k) => { if (!(f.struck & 256 << k) && inFront(f, { x: w.props[k].x + p.w / 2 }, reach + 5) && f.y - s.top < w.props[k].y + p.h && f.y - s.bottom > w.props[k].y) { f.struck |= 256 << k; shove(w, k, i, f.face, f.strike < KICK ? SHOVE.punch : SHOVE.kick); if (full && !p.drum) damageProp(w, k, s.damage); } });
      w.fighters.forEach((o, j) => { // a kick moves whoever is out
        if (j === i || o.mode !== 'ko' || (f.strike !== KICK && f.strike !== AIR) || (o.of < 0 ? f.struck & 1 << j : o.struck) || heldBy(w, j) >= 0 || !isBody(w, j)) return;
        if (inFront(f, o, reach) && f.y - s.top < o.y && f.y - s.bottom > o.y - LOW) { if (o.of < 0) f.struck |= 1 << j; Object.assign(o, { vx: f.face * BODY.kickX, vy: BODY.kickY, y: o.y - 1, fallFrom: o.y, grounded: false, onCargo: 0, struck: KICKED }); }
      });
      w.fighters.forEach((o, j) => {
        if (j === i || !o.active || f.struck & 1 << j || o.safeT || mates(w, i, j) || ['roll', 'tuck', 'carried', 'down', 'held', 'ko'].includes(o.mode)) return;
        const at = spot(w, i, j); if (inFront(f, at, reach) && f.y - s.top < at.y && f.y - s.bottom > at.y - at.tall) { f.struck |= 1 << j; hitList.push([f, o]); }
      });
    } else if (f.mode === 'grab' && f.modeT >= GRAB.start && f.modeT <= GRAB.active) {
      const j = w.fighters.findIndex((o, j) => j !== i && o.active && !o.safeT && ['move', 'block', 'hurt', 'aim', 'toss'].includes(o.mode)
        && o.grounded && heightOf(o) === TALL && Math.abs(o.y - f.y) < 6 && inFront(f, spot(w, i, j), GRAB.reach));
      const out = j >= 0 ? -1 : w.fighters.findIndex((o, j) => j !== i && o.mode === 'ko' && o.grounded && Math.abs(o.y - f.y) < 6 && inFront(f, o, GRAB.reach) && isBody(w, j));
      if (j >= 0 || out >= 0) grabs.push([f, Math.max(j, out)]);
      else lifts.push([f, i]);
    }
  });
  for (const [f, o] of hitList) strike(w, f, o);
  for (const [f, j] of grabs) {
    const o = w.fighters[j]; if (f.mode !== 'grab' || o.mode === 'held' || o.mode === 'hold' || heldBy(w, j) >= 0) continue;
    if (o.mode === 'ko') { setMode(f, 'hold'); f.holding = j; f.vx = 0; o.struck = 0; continue; }
    setMode(f, 'hold'); f.holding = j; f.vx = 0; setMode(o, 'held'); o.sprint = 0; o.crouch = false; o.code = o.codeN = o.codeT = 0;
  }
  for (const [f, i] of lifts) { // nobody there, but perhaps a crate or a drum
    const k = f.mode === 'grab' ? liftable(w, f, GRAB.reach) : -1; if (k < 0) continue;
    setMode(f, 'hold'); f.vx = 0; Object.assign(w.props[k], { by: i + 1, go: HELD, vx: 0, vy: 0 });
  }
}

/** Only somebody who is out lies in front, so F kicks right away. */
const bodyAhead = (w: World, f: Fighter, i: number) => {
  const near = (o: Fighter, j: number, far: number) => j !== i && o.active && Math.abs(o.y - f.y) < 12 && (o.x - f.x) * f.face > -6 && (o.x - f.x) * f.face < far;
  return w.fighters.some((o, j) => o.mode === 'ko' && near(o, j, STRIKES[KICK].reach + HALF) && isBody(w, j)) && !w.fighters.some((o, j) => o.mode !== 'ko' && near(o, j, 45));
};

function strike(w: World, f: Fighter, o: Fighter) {
  const s = { ...STRIKES[f.strike] }, facing = (f.x - o.x) * o.face >= 0;
  if (f.tool && f.strike < KICK) { f.tool--; s.damage += WRENCH.damage; s.stun += 0.1; }
  if (o.mode === 'block' && facing) {
    o.guarded++; o.energy = Math.max(0, o.energy - s.damage * BLOCK_COST); o.vx = f.face * 60;
    if (!o.energy) flinch(w, o, GUARD_BREAK);
    return;
  }
  if (gunOut(o) && o.gun !== MINIGUN) { o.gun = o.ammo = o.aimT = 0; o.burst = CANCELLED; } // knocked out of the hand, and gone
  hurt(w, o, s.damage, f.face, s.knock, s.stun); gaveHit(f, s.damage);
}

/** Damage that does not interrupt what the fighter is doing. */
export function wound(w: World, o: Fighter, damage: number, push: number) {
  if (o.mode === 'ko') return;
  if (o.health <= damage) { hurt(w, o, damage, Math.sign(push) || -o.face); return; }
  tookHit(o, damage); if (CAUGHT.includes(o.mode) && damage) setMode(o, 'move'); // the ice breaks
  o.health -= damage; o.vx += push; if (damage) o.calm = 0;
}

export function hurt(w: World, o: Fighter, damage: number, dir: number, knock?: { x: number; y: number }, stun = 0) {
  if (o.mode === 'ko') return;
  if (damage) o.calm = 0;
  tookHit(o, damage);
  o.health = Math.max(0, o.health - damage); o.face = -dir as 1 | -1; o.sprint = 0; o.combo = 0; o.comboT = 0;
  if (!o.health) { setMode(o, 'ko'); o.vx = dir * Math.max(120, Math.abs(knock?.x ?? 0)); o.vy = Math.min(-120, knock?.y ?? 0); o.grounded = false; }
  else if (knock) { setMode(o, 'down'); o.vx = dir * knock.x; o.vy = knock.y; o.grounded = false; }
  else { flinch(w, o, stun); o.vx = dir * 45; }
  if (!o.grounded) o.onCargo = 0;
}

/** The keys a held fighter still has to press, as Btn values. */
export const escapeKeys = (code: number) => { const keys: number[] = []; for (; code; code >>= 3) keys.push(1 << (code & 7) - 1); return keys; };
/** Pressing the shown keys in order breaks free and hits the holder. A wrong key brings up new ones. */
function escape(w: World, f: Fighter, i: number, input: number, full: boolean) {
  const holder = w.fighters.find(o => o.active && o.holding === i);
  const renew = () => {
    f.code = f.codeN = f.codeT = 0; if (!full) return; // the server picks the keys
    for (let k = 0, last = 0; k < ESCAPE.keys; k++) { let key = 1 + Math.floor(chance(w.tick + k * 97, i + k + 1) * 6); if (key === last) key = key % 6 + 1; f.code |= key << 3 * k; last = key; }
  };
  if (!f.code) renew();
  if (++f.codeT <= ESCAPE.wait || !f.code) return;
  for (let fresh = input & ~f.prevInput & 63; fresh;) {
    const key = f.code >> 3 * f.codeN & 7; if (!key) break;
    if (!(fresh & 1 << key - 1)) { renew(); return; }
    fresh &= ~(1 << key - 1); f.codeN++;
  }
  if (f.code >> 3 * f.codeN || !full || !holder) return;
  setMode(f, 'move'); f.vx = -holder.face * 70; f.vy = -120; f.safeT = 20; f.attackBuf = 0; holder.holding = -1;
  hurt(w, holder, ESCAPE.damage, holder.face, undefined, ESCAPE.stun);
}

/** Keep a grabbed fighter above the head of the one holding them. */
function keepHold(w: World, f: Fighter) {
  if (f.holding < 0) return;
  const o = w.fighters[f.holding];
  if (f.mode !== 'hold' || (o.mode !== 'held' && !isBody(w, f.holding))) { f.holding = -1; return; } // the check above frees the other one
  let up = HOLD_UP; while (up > 0 && walls(w).some(b => hits(f.x, f.y - up, LOW, b))) up -= 2; // lower under a ceiling
  o.x = f.x; o.y = f.y - up; o.vx = o.vy = 0; o.face = f.face; o.grounded = false; o.onCargo = 0; o.fallFrom = o.y;
}

/** A dive grabs the first fighter it meets and takes them along until it lands. Rolling dodges it. */
function tackle(w: World, f: Fighter, i: number) {
  if (f.carrying >= 0 && w.fighters[f.carrying].mode !== 'carried') f.carrying = -1; // shot or blown out of our arms
  if (f.mode === 'dive' && f.carrying < 0) {
    const safe: Mode[] = ['roll', 'dive', 'carried', 'down', 'ko', 'held', 'hold', 'ride'];
    f.carrying = w.fighters.findIndex((o, j) => j !== i && o.active && !safe.includes(o.mode)
      && Math.abs(o.x - (f.x + f.face * 4)) < 12 && !o.safeT && f.y > o.y - heightOf(o) - GRAB_REACH && f.y - LOW < o.y);
    if (f.carrying >= 0) { const o = w.fighters[f.carrying]; setMode(o, 'carried'); o.soft = mates(w, i, f.carrying) ? 1 : 0; o.sprint = 0; o.crouch = false; }
  }
  if (f.carrying < 0) return;
  const o = w.fighters[f.carrying];
  if (f.mode === 'dive') {
    const ahead = f.x + f.face * 9;
    o.x = walls(w).some(b => hits(ahead, f.y - 0.01, LOW, b)) ? f.x : Math.max(HALF, Math.min(mapOf(w).w - HALF, ahead));
    o.y = f.y; o.vx = f.vx; o.vy = f.vy; o.face = -f.face as 1 | -1;
    o.grounded = false; o.onCargo = 0; o.fallFrom = Math.min(o.fallFrom, o.y);
  } else {
    // The dive is over: they are thrown a little further and end up on the floor
    setMode(o, 'down'); o.vx = f.mode === 'tuck' ? f.face * 110 : 0; o.vy = -60; f.carrying = -1;
  }
}

/** Free a place, letting go of anyone involved in a dive with that fighter. */
export function leave(w: World, i: number) {
  const f = w.fighters[i];
  if (f.carrying >= 0) { const o = w.fighters[f.carrying]; setMode(o, 'down'); o.vy = -60; }
  for (const o of w.fighters) { if (o.carrying === i) o.carrying = -1; if (o.holding === i) { o.holding = -1; setMode(o, 'move'); } }
  w.fighters[i] = { ...newFighter(f.home.x, f.home.y), active: false };
  for (const o of w.fighters) if (o.of === i) o.active = false;
}

/** Players have the first places; earlier bodies of theirs come after them, and when there are too many the oldest one goes. */
export const FIRST_BODY = 8, MOST_BODIES = 12;
/** Somebody who is out comes back with a new body, far from everyone else. The old one stays as it is. */
export function revive(w: World, i: number) {
  const f = w.fighters[i];
  if (isBody(w, i)) { // pieces, and what has sunk, are left alone
    while (w.fighters.length < FIRST_BODY) w.fighters.push({ ...newFighter(), active: false });
    const old = { ...f, home: { ...f.home }, of: i, gun: 0, ammo: 0, holding: -1, carrying: -1, prevInput: 0 }, places = Array.from({ length: MOST_BODIES }, (_, k) => FIRST_BODY + k);
    const age = (k: number) => w.fighters[k].modeT, at = places.find(k => !w.fighters[k]?.active) ?? places.filter(k => heldBy(w, k) < 0).sort((a, b) => age(b) - age(a))[0] ?? FIRST_BODY;
    for (const o of w.fighters) if (o.active && o.mode === 'hold' && o.holding === i) o.holding = at; // still in those hands
    w.fighters[at] = old;
  }
  const others = w.fighters.filter((o, j) => j !== i && o.active && o.mode !== 'ko'), far = (p: { x: number; y: number }) => Math.min(9999, ...others.map(o => Math.hypot(o.x - p.x, o.y - p.y)));
  const dry = mapOf(w).starts.filter(p => p.y < seaOf(w) - 12), at = [...(dry.length ? dry : mapOf(w).starts)].sort((a, b) => far(b) - far(a))[0] ?? f.home;
  Object.assign(f, newFighter(at.x, at.y), { home: f.home, face: at.face ?? 1, splashes: f.splashes, shotN: f.shotN, guarded: f.guarded, safeT: 90, power: f.power });
}

/** Back to the starting place with full health. */
function respawn(f: Fighter, splashes = f.splashes) { Object.assign(f, newFighter(f.home.x, f.home.y), { splashes, shotN: f.shotN, safeT: 60, power: f.power, charge: f.charge }); }

const smother = (f: Fighter) => { f.burn = Math.max(0, f.burn - 1); };

export function setMode(f: Fighter, m: Mode) { f.mode = m; f.modeT = 0; if (m === 'ko') f.struck = 0; }

function stepFighter(w: World, f: Fighter, i: number, input: number, t: Tuning, full: boolean) {
  if (w.match && f.mode === 'ko' && f.y > seaOf(w) + 24) { f.modeT += DT; return; } // under water
  if (f.dizzy && f.mode !== 'held') input = input & ~(Btn.left | Btn.right) | (input & Btn.left ? Btn.right : 0) | (input & Btn.right ? Btn.left : 0);
  const held = (b: number) => (input & b) !== 0;
  const pressed = (b: number) => held(b) && !(f.prevInput & b);
  const dir = (held(Btn.right) ? 1 : 0) - (held(Btn.left) ? 1 : 0);
  f.modeT += f.haste && f.mode === 'attack' ? DT * CALLING.hit : DT; f.calm = Math.min(HEAL_WAIT, f.calm + 1);
  f.safeT = Math.max(0, f.safeT - 1);
  f.comboT = Math.max(0, f.comboT - 1);
  f.coolT = Math.max(0, f.coolT - 1);
  f.aimT = Math.max(0, f.aimT - 1); wearOff(w, f); stepSpell(w, f, i, full);
  f.attackBuf = pressed(Btn.attack) ? 9 : Math.max(0, f.attackBuf - 1);
  if (f.mode === 'held') escape(w, f, i, input, full);
  if (f.mode === 'carried' || f.mode === 'held' || f.mode === 'ride') { f.prevInput = input; return; }
  if (f.mode === 'ko' && heldBy(w, i) >= 0) { f.prevInput = input; return; } // goes where the holder goes
  f.coyote = f.grounded ? 6 : Math.max(0, f.coyote - 1);
  f.jumpBuf = pressed(Btn.up) ? 7 : Math.max(0, f.jumpBuf - 1);
  f.dropT = Math.max(0, f.dropT - 1);
  f.downT = Math.max(0, f.downT - 1);
  f.climbLock = Math.max(0, f.climbLock - 1);

  // Tap a direction twice and keep holding it to sprint
  f.tapT = Math.max(0, f.tapT - 1);
  for (const [b, d] of [[Btn.left, -1], [Btn.right, 1]]) if (pressed(b)) {
    if (f.tapDir === d && f.tapT) { f.sprint = d; f.tapT = 0; } else { f.tapDir = d; f.tapT = DOUBLE_TAP; }
  }
  if (dir !== f.sprint || ['ko', 'down', 'hurt', 'block', 'hold', 'aim', 'toss', 'power', ...CAUGHT].includes(f.mode)) f.sprint = 0;
  // Sprinting drains the bar; it refills at any other time and works even when part full
  const energy = f.energy;
  if (f.mode !== 'block') f.energy = f.sprint ? Math.max(0, f.energy - 100 / SPRINT_SECONDS * DT) : Math.min(100, f.energy + 100 / REFILL_SECONDS * DT);
  if (f.calm >= HEAL_WAIT && f.health > 0) f.health = Math.min(100, f.health + (f.sprint ? (energy - f.energy) * RUN_HEAL : HEAL * DT));
  if (!f.energy) f.sprint = 0;

  if (f.onCargo) { const now = loadAt(w, f.onCargo - 1); if (now) { f.x += now.x - loadAt(w, f.onCargo - 1, w.tick - 1)!.x; f.y = now.y; } else f.onCargo = 0; }

  // Block twice: the special power
  if (pressed(Btn.block) && f.power) { if (f.blockT && dir && ['move', 'block'].includes(f.mode)) f.face = dir as 1 | -1; if (!f.blockT || !begin(w, f, i)) f.blockT = DOUBLE_TAP; }

  // Ladders
  if (f.mode === 'move' && !f.climbLock && !f.sprint) {
    const l = mapOf(w).ladders.find(b => Math.abs(f.x - (b.x + b.w / 2)) < 9 && f.y > b.y && f.y - 10 < b.y + b.h);
    const top = mapOf(w).ladders.find(b => Math.abs(f.x - (b.x + b.w / 2)) < 9 && Math.abs(f.y - b.y) < 1);
    if (l && held(Btn.up) && !held(Btn.down)) { setMode(f, 'climb'); f.x = l.x + l.w / 2; }
    else if (top && f.grounded && pressed(Btn.down) && !dir) { setMode(f, 'climb'); f.x = top.x + top.w / 2; f.y += 2; }
  }
  const takeAim = (m: Mode, a: number, perch = 0) => { setMode(f, m); f.aim = a; f.aimLock = input & f.prevInput & (Btn.up | Btn.down); f.burst = 0; f.perch = perch; };
  if (f.burst === CANCELLED && !held(Btn.shoot | Btn.toss)) f.burst = 0;
  const wantsShot = f.burst !== CANCELLED && held(Btn.shoot) && GUNS[f.gun] && f.ammo > 0 && !f.jam;
  if (f.mode === 'climb' && wantsShot) takeAim('aim', f.aimT ? f.aim : 0, 1);
  if (f.mode === 'climb') { climb(w, f, held, pressed, dir, t); f.prevInput = input; return; }

  // While sprinting: crouch dives, from the floor or in the air. A jump goes higher, see below
  if (f.mode === 'move' && f.sprint) {
    if (pressed(Btn.down)) {
      const lift = f.grounded ? t.diveLift : t.diveLift * 0.6;
      setMode(f, 'dive'); f.face = f.sprint as 1 | -1;
      f.vx = f.face * t.diveSpeed; f.vy = Math.min(f.vy, -lift);
      f.jumpBuf = 0; f.coyote = 0; f.grounded = false; f.onCargo = 0; f.crouch = false;
    }
  }
  // Running and crouch rolls, once for each press. So does left or right while crouching: nobody walks that low
  else if (f.mode === 'move' && f.grounded && dir && f.modeT > 0.08 && (pressed(Btn.down) || ((f.crouch || held(Btn.down)) && pressed(dir > 0 ? Btn.right : Btn.left)))) {
    setMode(f, 'roll'); f.struck = 0; smother(f); f.face = dir as 1 | -1;
  }

  // Attack and block. Block + attack grabs, which beats a block
  if (f.mode === 'move' && (f.attackBuf || (held(Btn.block) && f.grounded && !f.crouch && !held(Btn.down)))) {
    if (dir) f.face = dir as 1 | -1;
    if (!f.attackBuf) setMode(f, 'block');
    else {
      const low = f.crouch || (f.grounded && held(Btn.down));
      if (low && f.grounded) { // low down: take what lies here, or break the glass underfoot
        if (!pickUp(w, f, full)) mapOf(w).glass.forEach((g, k) => { if (Math.abs(f.y - g.y) < 1 && f.x + HALF > g.x && f.x - HALF < g.x + g.w) w.broken[k] = true; });
      }
      else if (held(Btn.block) && f.grounded && !low) setMode(f, 'grab');
      else {
        setMode(f, 'attack'); f.struck = 0;
        f.strike = !f.grounded ? AIR : f.comboT ? f.combo : bodyAhead(w, f, i) ? KICK : 0;
        if (f.grounded) f.vx = f.face * Math.max(50, Math.abs(f.vx) * 0.7);
      }
      f.attackBuf = 0;
    }
  }

  if (f.mode !== 'aim' && f.gun && !f.ammo) f.gun = 0; // interrupted during the last burst

  // Shoot and throw: hold to aim, move the aim up and down with W and S, let go to fire
  if (f.mode === 'move' && wantsShot) takeAim('aim', f.aimT ? f.aim : 0);
  else if (f.mode === 'move' && f.burst !== CANCELLED && held(Btn.toss) && f.cans) { takeAim('toss', TOSS_ANGLE); f.aimT = 0; }

  // Rolling over something with attack pressed or held takes it, once per roll
  if ((f.mode === 'roll' || f.mode === 'tuck') && f.grounded && !f.struck && (f.attackBuf || held(Btn.attack)) && pickUp(w, f, full)) { f.struck = 1; f.attackBuf = 0; }

  switch (f.mode) {
    case 'aim': case 'toss': {
      const g = GUNS[f.gun];
      // W and S move the aim. A key already down from jumping or crouching only counts once pressed again
      f.aimLock &= input;
      const turn = (held(Btn.up) && !(f.aimLock & Btn.up) ? 1 : 0) - (held(Btn.down) && !(f.aimLock & Btn.down) ? 1 : 0);
      f.aim = Math.max(-AIM_MAX, Math.min(AIM_MAX, f.aim + turn * AIM_STEP));
      if (dir) f.face = dir as 1 | -1;
      f.crouch = f.grounded && (f.crouch || !roomToStand(w, f));
      f.vx = approach(f.vx, f.grounded && f.modeT > 0.14 ? 0 : dir * t.runSpeed, (f.grounded ? 900 : t.airControl) * DT);
      f.jumpBuf = 0;
      if (pressed(Btn.block)) { setMode(f, f.mode === 'aim' && f.perch ? 'climb' : 'move'); f.aimT = 0; f.burst = CANCELLED; } // change your mind
      else if (f.mode === 'toss') { if (!held(Btn.toss)) { toss(w, f, i, f.modeT); setMode(f, 'attack'); f.strike = THROW; } }
      else {
        // The minigun fires as long as the button is held
        if (f.gun === MINIGUN) { if (!held(Btn.shoot)) setMode(f, f.perch ? 'climb' : 'move'); else if (!f.coolT) shoot(w, f, i, full); break; }
        // Nothing fires until the button is let go
        if (!f.burst && !held(Btn.shoot)) f.burst = f.coolT > 10 ? -1 : g?.burst ?? 1;
        if (f.burst > 0 && !f.coolT) { shoot(w, f, i, full); if (!--f.burst) f.burst = -1; }
        const paid = !!g?.use && f.burst > 0 && f.burst < g.burst!; // the last flame still burns to its end
        if (f.burst < 0 || !g || (!f.ammo && !paid)) { setMode(f, f.perch ? 'climb' : 'move'); if (!f.ammo) f.gun = 0; } // an empty gun is dropped
      }
      break;
    }
    case 'attack': {
      const s = STRIKES[f.strike];
      if (f.strike !== AIR) f.vx = approach(f.vx, 0, 500 * DT);
      if (f.modeT >= s.end || (f.strike === AIR && f.grounded && f.modeT > 0.03)) {
        if (f.strike < KICK) { f.combo = f.strike + 1; f.comboT = COMBO_TICKS; } else f.comboT = 0;
        setMode(f, 'move');
      }
      break;
    }
    case 'block':
      f.vx = approach(f.vx, 0, 700 * DT); if (dir) f.face = dir as 1 | -1;
      if (f.attackBuf && f.grounded) { f.attackBuf = 0; setMode(f, 'grab'); }
      else if (!held(Btn.block) || !f.grounded) setMode(f, 'move');
      break;
    case 'grab':
      f.vx = approach(f.vx, 0, 500 * DT); if (f.modeT >= GRAB.end) setMode(f, 'move');
      break;
    case 'hold': {
      f.vx = approach(f.vx, dir * HOLD_SPEED, (f.grounded ? t.acceleration : t.airControl) * DT); if (dir) f.face = dir as 1 | -1;
      const o = w.fighters[f.holding], box = lifted(w, i);
      if (box >= 0) { // no time limit: a box does not struggle
        if (f.attackBuf) { throwProp(w, box, f, held(Btn.up)); f.attackBuf = 0; setMode(f, 'attack'); f.strike = THROW; f.struck = 0; }
        else if (pressed(Btn.block) && !f.onCargo && putDown(w, box, f)) { setMode(f, 'move'); f.vx = 0; }
      } else if (f.attackBuf && o) {
        const up = held(Btn.up);
        f.attackBuf = 0; setMode(f, 'attack'); f.strike = THROW; f.struck = 0;
        if (o.mode === 'ko') { f.holding = -1; Object.assign(o, { y: o.y - 1, vx: f.face * (up ? BODY.upX : BODY.x), vy: up ? BODY.upY : BODY.y, fallFrom: o.y, grounded: false, struck: i + 1 }); }
        else { o.y -= 1; hurt(w, o, THROWN.damage, f.face, { x: up ? THROWN.upX : THROWN.x, y: up ? THROWN.upY : THROWN.y }); }
      } else if (!o) setMode(f, 'move');
      else if (pressed(Btn.block) || (f.modeT > HOLD_SECONDS && o.mode !== 'ko')) { // put down in front; a body does not struggle
        setMode(f, 'move'); f.holding = -1; if (o.mode !== 'ko') setMode(o, 'down'); o.vx = f.face * 70; o.vy = -40;
      }
      break;
    }
    case 'power': stepPower(w, f, i, full, t.gravity); break;
    case 'ice':
      f.vx = approach(f.vx, 0, 300 * DT); if (f.modeT >= FREEZING.ice) setMode(f, 'move');
      break;
    case 'bubble': // up and up, until it bursts
      f.vx = approach(f.vx, 0, 300 * DT); f.vy = -BUBBLING.lift - t.gravity * DT; f.fallFrom = f.y; if (f.modeT >= BUBBLING.time) { setMode(f, 'move'); f.vy = 0; }
      break;
    case 'net':
      f.vx = approach(f.vx, 0, 600 * DT); if (f.modeT >= NETTING.time) setMode(f, 'move');
      break;
    case 'hurt':
      f.vx = approach(f.vx, 0, 260 * DT); if (f.modeT >= f.stun) setMode(f, 'move');
      break;
    case 'roll':
      f.vx = f.face * t.rollSpeed;
      if (f.modeT >= t.rollTime) { setMode(f, 'move'); f.crouch = true; }
      break;
    case 'tuck':
      f.vx = f.face * TUCK.speed;
      if (f.modeT >= TUCK.time) { setMode(f, 'move'); f.crouch = true; }
      break;
    case 'slide':
      f.vx = approach(f.vx, 0, 520 * DT);
      if (f.modeT > 0.34) { setMode(f, 'move'); f.crouch = true; }
      break;
    case 'ko':
      if (f.grounded || !f.struck) f.vx = approach(f.vx, 0, (f.grounded ? GRIP * t.gravity : 500) * DT); // thrown or kicked it flies on
      if (!w.match && f.of < 0 && (f.modeT > BODY_SECONDS || (f.modeT > KO_SECONDS && input & ~f.prevInput))) { respawn(f); return; }
      break;
    case 'down':
      if (f.grounded) f.vx = approach(f.vx, 0, GRIP * t.gravity * DT);
      if (f.modeT > DOWN_SECONDS && f.grounded) { setMode(f, 'move'); f.crouch = true; f.safeT = SAFE_TICKS; }
      break;
    case 'tumble':
      break;
    case 'stagger':
      f.vx = approach(f.vx, 0, 900 * DT);
      if (f.modeT > 0.32) setMode(f, 'move');
      break;
    case 'move': {
      if (dir) f.face = dir as 1 | -1;
      const onThin = f.onCargo || mapOf(w).platforms.some(p => Math.abs(p.y - f.y) < 1 && f.x + HALF > p.x && f.x - HALF < p.x + p.w);
      const drop = () => { f.dropT = 12; f.y += 1; f.downT = 0; f.jumpBuf = 0; f.coyote = 0; f.grounded = false; f.onCargo = 0; };
      if (pressed(Btn.down)) { if (f.downT && f.grounded && onThin) drop(); else f.downT = DOUBLE_TAP; }
      const wantsLow = f.grounded && held(Btn.down);
      f.crouch = wantsLow || (f.crouch && !roomToStand(w, f));
      const speed = f.crouch && f.grounded ? 0 : (f.sprint ? t.sprintSpeed : t.runSpeed) * (f.haste ? CALLING.run : 1);
      f.vx = approach(f.vx, dir * speed, (f.grounded ? t.acceleration : t.airControl) * DT);
      if (f.jumpBuf && f.coyote) {
        if (held(Btn.down) && onThin) drop();
        else if (roomToStand(w, f)) { f.vy = -(f.sprint ? t.sprintJump : t.jumpPower); f.crouch = false; }
        f.jumpBuf = 0; f.coyote = 0; f.grounded = false; f.onCargo = 0;
      }
      if (!held(Btn.up) && f.vy < -120 && !f.grounded) f.vy = approach(f.vy, -120, 2600 * DT);
    }
  }

  if (f.perch && ['aim', 'climb'].includes(f.mode)) { f.vx = f.vy = 0; f.fallFrom = f.y; f.prevInput = input; return; } // hanging on
  f.vy = Math.min(620, f.vy + t.gravity * DT);
  move(w, f);
  travel(w, f, dir);
  f.prevInput = input;
}

/** Into a passage in the wall, and out of the one it leads to. */
function travel(w: World, f: Fighter, dir: number) {
  if (f.door && dir !== f.door && f.vx * f.door <= 20) f.door = 0; // only once the key is up and the last bit of speed is gone
  if (f.door || NOT_THROUGH.includes(f.mode)) return;
  // Whoever is hit goes through as soon as they are in the opening, however slowly. Someone hitting or aiming only when they really move into it
  const own = THROUGH.includes(f.mode), knocked = KNOCKED.includes(f.mode), early = knocked ? 6 : 0;
  const all = mapOf(w).hatches, h = all.find(h => (f.x - h.x) * h.side >= -early && Math.abs(f.x - h.x) < 12 && f.y > h.y - 21 && f.y <= h.y + 1 && ((own && dir === h.side) || f.vx * h.side > (knocked ? 1 : 20))); if (!h) return;
  const o = all[h.to], up = o.y - h.y;
  // In the air we come out at the same height, still flying, and so does whoever we took along in a dive
  f.x = o.x; f.y += up; f.fallFrom += up; f.vx = Math.abs(f.vx) * -o.side; f.face = own ? -o.side as 1 | -1 : h.side === o.side ? -f.face as 1 | -1 : f.face; f.onCargo = 0; f.sprint = 0; f.door = o.side;
  if (f.carrying >= 0) w.fighters[f.carrying].fallFrom += up;
}

function climb(w: World, f: Fighter, held: (b: number) => boolean, pressed: (b: number) => boolean, dir: number, t: Tuning) {
  const l = mapOf(w).ladders.find(b => Math.abs(f.x - (b.x + b.w / 2)) < 1 && f.y > b.y - 4 && f.y < b.y + b.h + 4);
  f.vx = 0; f.vy = 0; f.fallFrom = f.y; f.grounded = false; f.onCargo = 0; f.crouch = false;
  const dy = (held(Btn.down) ? 1 : 0) - (held(Btn.up) ? 1 : 0);
  f.y += dy * t.climbSpeed * DT;
  const leave = () => { setMode(f, 'move'); f.climbLock = 14; };
  if (!l) leave();
  else if (f.y <= l.y) { f.y = l.y; f.grounded = true; leave(); }
  else if (dy > 0 && landed(w).some(b => { const on = f.x + HALF > b.x && f.x - HALF < b.x + b.w && f.y > b.y && f.y < b.y + 4; if (on) f.y = b.y; return on; })) { f.grounded = true; leave(); } // a container lies across the ladder
  else if (f.y >= l.y + l.h) { f.y = l.y + l.h; f.grounded = true; leave(); }
  else if (dir && (pressed(Btn.left) || pressed(Btn.right))) {
    f.face = dir as 1 | -1; f.vx = dir * t.runSpeed; f.vy = -t.jumpPower * 0.45; leave();
  }
}

function move(w: World, f: Fighter) {
  const h = heightOf(f), under = f.mode === 'ko' ? landed(w).filter(b => hits(f.x, f.y - 0.01, h, b)) : [], around = () => walls(w).filter(b => !under.some(u => u.x === b.x && u.y === b.y && u.w === b.w)); // someone who is out may lie under a container
  let solid = around();
  const smashing = f.mode === 'dive' || f.mode === 'roll';

  // A dive that comes in a little high ducks under the top edge of a passage
  if (f.mode === 'dive' && !f.door) {
    const h = mapOf(w).hatches.find(h => f.vx * h.side > 20 && (h.x - f.x) * h.side > 0 && (h.x - f.x) * h.side < 34 && f.y > h.y - 36 && f.y <= h.y);
    if (h) { const top = h.y - 20; if (f.y > top) f.vy = Math.max(f.vy, (top - f.y) / DT); else { f.y = Math.min(top, f.y + 3); f.vy = 0; } }
  }

  let nx = f.x + f.vx * DT;
  // Never fly past the point where a passage begins, or we would hit the back of it
  const mouth = mapOf(w).hatches.find(h => (h.x - f.x) * h.side > 0 && (nx - h.x) * h.side > 0 && f.y > h.y - 21 && f.y <= h.y + 1); if (mouth && !f.door) nx = mouth.x;
  if (smashing) { smashGlass(w, nx, f.y - 0.01, h); solid = around(); } // a broken pane stops nobody: the dive goes on
  // A hair shorter than the fighter, so that a head against a ceiling is not taken for a wall
  for (const b of solid) if (hits(nx, f.y - 0.01, h - 0.02, b)) {
    if (f.vy >= 0 && b.y > f.y - 2.5 && b.y < f.y && !solid.some(o => hits(nx, b.y - 0.01, h - 0.02, o))) { f.y = b.y; continue; } // a tiny step, as from glass onto the floor
    nx = (f.vx || b.x + b.w / 2 - f.x) > 0 ? b.x - HALF : b.x + b.w + HALF;
    f.vx = 0;
    if (f.mode === 'dive') setMode(f, 'tumble'); // hit a wall: the landing will not be clean
  }
  f.x = Math.max(HALF, Math.min(mapOf(w).w - HALF, nx));

  const oldY = f.y, falling = f.vy;
  let ny = f.y + f.vy * DT, touched = false;
  f.onCargo = 0;
  if (f.mode === 'dive') { smashGlass(w, f.x, ny, h); solid = around(); }
  for (const b of solid) if (hits(f.x, ny, h, b)) {
    if (f.vy >= 0) { ny = b.y; touched = true; } else { ny = b.y + b.h + h; }
    f.vy = 0;
  }
  if (f.vy >= 0 && !f.dropT) {
    const over = (b: Box) => f.x + HALF > b.x && f.x - HALF < b.x + b.w;
    for (const p of mapOf(w).platforms) if (over(p) && oldY <= p.y + 0.01 && ny >= p.y) { ny = p.y; f.vy = 0; touched = true; }
    w.loads.forEach((_, i) => {
      const now = loadAt(w, i); if (!now || !over(now) || oldY > Math.max(now.y, loadAt(w, i, w.tick - 1)!.y) + 1 || ny < now.y - 0.5) return;
      ny = now.y; f.vy = 0; touched = true; f.onCargo = i + 1;
    });
  }
  f.y = ny;

  if (touched && !f.grounded) {
    if (f.mode === 'down' || f.mode === 'ko') f.vx = approach(f.vx, 0, GRIP * Math.max(0, falling)); // a body hits the floor and loses most of its speed
    const fell = f.y - f.fallFrom;
    if (f.mode === 'dive') { setMode(f, 'tuck'); f.struck = 0; smother(f); } // a clean dive is safe from any height
    else if (f.mode !== 'ko') {
      if (fell > SAFE_FALL && !f.soft) {
        f.calm = 0; f.health = Math.max(0, f.health - Math.round(10 + (fell - SAFE_FALL) * 0.4));
        if (!f.health || f.mode !== 'down') setMode(f, !f.health ? 'ko' : roomToStand(w, f) ? 'stagger' : 'slide');
      } else if (f.mode === 'tumble') { setMode(f, 'move'); f.crouch = true; }
    }
  }
  f.grounded = touched; if (touched) f.soft = 0;
  f.fallFrom = touched ? f.y : Math.min(f.fallFrom, f.y);

  if (f.y > seaOf(w) + 24) {
    if (f.of >= 0) { f.active = false; f.vx = f.vy = 0; } // an earlier body sinks
    else if (!w.match) respawn(f, f.splashes + 1);
    else { if (f.mode !== 'ko') f.splashes++; f.health = f.burn = 0; f.vx = f.vy = 0; if (f.mode !== 'ko') setMode(f, 'ko'); } // out for this round
  }
}
