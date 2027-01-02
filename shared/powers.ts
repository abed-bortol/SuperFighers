// Special powers. A bar fills up with time, with hits given and hits taken. When it is full, block twice quickly uses it.
import { addFire, canHit, clear, mapOf, spot, walls } from './arms.ts';
import { FIGHT, mates, seaOf } from './match.ts';
import { DT, HALF, TALL, hurt, roomToStand, setMode, type Fighter, type Mode, type World } from './sim.ts';
import { BURN_ROLLS } from './weapons.ts';

export const DASH = 1, HACK = 2, FREEZE = 3, WAVE = 4, STEP = 5, SLAM = 6;
/** Name and what it does, by number. */
export const POWERS: { name: string; about: string }[] = [
  { name: '', about: '' },
  { name: 'Lightning dash', about: 'Flies through everyone in the way' },
  { name: 'Hack', about: 'The gun of the nearest enemy stops for 3 seconds' },
  { name: 'Freeze', about: 'Turns the enemy ahead to ice' },
  { name: 'Fire wave', about: 'Fire runs along the floor' },
  { name: 'Shadow step', about: 'Comes out behind the nearest enemy' },
  { name: 'Ground slam', about: 'Everyone near falls' },
];
/** Which fighter has which power, by their number in the list of fighters. */
const OWNER: Record<number, number> = { 8: SLAM, 14: STEP, 15: WAVE, 16: FREEZE, 20: HACK, 21: DASH };
export const powerOf = (crew: number) => OWNER[crew] ?? 0;

export const FULL = 100;
/** Ticks for one point of the bar: 25 seconds for all of it, and 5 while only practicing. */
const FILL = 15, FILL_PRACTICE = 3;
/** Points for each point of damage given with the hands or a gun, and taken. */
const GIVEN = .8, TAKEN = .4;
/** Seconds. All end half a tick late, so that rounding on the way to a browser never makes them a tick longer or shorter there. */
export const DASHING = { wait: .158, time: .283, speed: 620, damage: 16, stun: .55 };
export const HACKING = { time: 1.008, reach: 420, jam: 180 };
export const FREEZING = { wait: .28, end: .508, reach: 170, high: 20, ice: 1.508 };
export const BURNING = { wait: .25, end: .858, first: 16, apart: 8, flames: 15, life: 100, damage: 8 };
export const STEPPING = { wait: .22, hit: .38, end: .608, reach: 260, behind: 17, damage: 18 };
export const SLAMMING = { up: 300, turn: .308, down: 520, reach: 78, damage: 14, end: .358 };
const AWAY: Mode[] = ['carried', 'held', 'ride', 'ko', 'ice'];

export const gain = (f: Fighter, points: number) => { if (f.power && f.mode !== 'ko') f.charge = Math.min(FULL, f.charge + Math.round(points)); };
export const gaveHit = (f: Fighter, damage: number) => gain(f, damage * GIVEN);
export const tookHit = (f: Fighter, damage: number) => gain(f, damage * TAKEN);
/** The bar fills by itself, and what was done to a fighter wears off. */
export function wearOff(w: World, f: Fighter) {
  f.blockT = Math.max(0, f.blockT - 1); f.jam = Math.max(0, f.jam - 1); f.zap = Math.max(0, f.zap - 1);
  if (f.power && f.charge < FULL && w.tick % (w.match ? FILL : FILL_PRACTICE) === 0 && (!w.match || w.match.phase === FIGHT)) gain(f, 1);
}

/** The nearest enemy that fits. */
function nearest(w: World, i: number, reach: number, fits: (o: Fighter, j: number) => boolean) {
  const f = w.fighters[i]; let best = reach, found = -1;
  w.fighters.forEach((o, j) => { if (j === i || !o.active || AWAY.includes(o.mode) || mates(w, i, j)) return; const at = spot(w, i, j), d = Math.hypot(at.x - f.x, at.y - f.y); if (d < best && fits(o, j)) { best = d; found = j; } });
  return found;
}
/** Faces the attacker with a raised guard: it costs them run time instead. */
function guards(o: Fighter, from: number, cost: number) {
  if (o.mode !== 'block' || (from - o.x) * o.face < 0) return false;
  o.guarded++; o.energy = Math.max(0, o.energy - cost); return true;
}
/** The enemy ahead that ice would reach. */
const iceTarget = (w: World, i: number) => { const f = w.fighters[i]; return nearest(w, i, FREEZING.reach, (o, j) => { const at = spot(w, i, j); return canHit(o) && (at.x - f.x) * f.face > 0 && Math.abs(at.y - f.y) < FREEZING.high && clear(w, f.x, f.y - 14, at.x, at.y - at.tall / 2); }); };
const gunner = (w: World, i: number) => nearest(w, i, HACKING.reach, o => o.gun > 0 && !o.jam);
/** A dry place to stand right beside that fighter, behind them if possible. */
function beside(w: World, o: Fighter) {
  const m = mapOf(w), floors = [...walls(w), ...m.platforms];
  for (const side of [-o.face, o.face]) {
    const x = o.x + side * STEPPING.behind; if (x < HALF || x > m.w - HALF || walls(w).some(b => x + HALF > b.x && x - HALF < b.x + b.w && o.y > b.y && o.y - TALL < b.y + b.h)) continue;
    if (clear(w, o.x, o.y - 12, x, o.y - 12) && floors.some(b => x > b.x && x < b.x + b.w && b.y >= o.y - 1 && b.y < Math.min(seaOf(w), o.y + 110))) return { x, y: o.y };
  }
}
const stepTarget = (w: World, i: number) => nearest(w, i, STEPPING.reach, o => !!beside(w, o));

/** Could it do anything right now? Otherwise the bar is kept. */
export function ready(w: World, f: Fighter, i: number) {
  if (!f.power || f.charge < FULL || !['move', 'block'].includes(f.mode) || !roomToStand(w, f)) return false;
  switch (f.power) {
    case DASH: return true;
    case HACK: return f.grounded && gunner(w, i) >= 0;
    case FREEZE: return iceTarget(w, i) >= 0;
    case STEP: return stepTarget(w, i) >= 0;
    default: return f.grounded;
  }
}
export function begin(w: World, f: Fighter, i: number) {
  if (!ready(w, f, i)) return false;
  setMode(f, 'power'); f.charge = 0; f.struck = 0; f.blockT = 0; f.attackBuf = 0; f.sprint = 0; f.crouch = false; f.vx = 0;
  if (f.power === SLAM) { f.stun = f.onCargo ? -1e6 : f.y; f.vy = -SLAMMING.up; f.grounded = false; f.onCargo = 0; } // `stun`: the height it comes back to, and after landing when that was
  return true;
}

/** One tick of a power. `full` is false while a browser only predicts: then only what the fighter does themselves. */
export function stepPower(w: World, f: Fighter, i: number, full: boolean, gravity: number) {
  const t = f.modeT, done = () => { setMode(f, 'move'); f.struck = 0; }, float = () => { f.vy = -gravity * DT; f.fallFrom = f.y; };
  switch (f.power) {
    case DASH: {
      if (t < DASHING.wait) { f.vx = 0; float(); return; }
      if (t > DASHING.wait + DASHING.time) { done(); f.vx = f.face * 120; return; }
      f.vx = f.face * DASHING.speed; f.onCargo = 0; float(); f.safeT = Math.max(f.safeT, 2);
      w.fighters.forEach((o, j) => {
        if (j === i || f.struck & 1 << j || !canHit(o) || o.mode === 'ride' || mates(w, i, j)) return;
        const at = spot(w, i, j); if (Math.abs(at.x - f.x) > 13 || f.y <= at.y - at.tall || f.y - TALL >= at.y) return;
        f.struck |= 1 << j; if (!full || guards(o, f.x - f.face * 20, 40)) return;
        hurt(w, o, DASHING.damage, f.face, undefined, DASHING.stun); o.zap = Math.round(DASHING.stun * 60);
      });
      return;
    }
    case HACK: {
      f.vx = 0; f.crouch = true; if (t < HACKING.time) return;
      const j = full ? gunner(w, i) : -1; if (j >= 0) { const o = w.fighters[j]; o.jam = HACKING.jam; if (o.mode === 'aim') setMode(o, o.perch ? 'climb' : 'move'); o.aimT = 0; o.burst = Math.min(o.burst, 0); }
      done(); return;
    }
    case FREEZE: {
      f.vx *= .8; if (t > FREEZING.end) { done(); return; }
      if (t < FREEZING.wait || f.struck) return; f.struck = 1;
      const j = full ? iceTarget(w, i) : -1, o = w.fighters[j]; if (!o || guards(o, f.x, 50)) return;
      setMode(o, 'ice'); o.vx = 0; o.burn = 0; o.sprint = 0; o.calm = 0; return;
    }
    case WAVE: {
      f.vx *= .8; if (t > BURNING.end) { done(); return; }
      if (!full) return; const n = (t - BURNING.wait) * 30, k = Math.floor(n + 1e-6); if (k < 0 || k >= BURNING.flames || Math.floor(n - .5 + 1e-6) === k) return; // a flame every second tick
      const x = f.x + f.face * (BURNING.first + k * BURNING.apart), m = mapOf(w); if (!clear(w, f.x, f.y - 6, x, f.y - 6) || ![...m.solids, ...m.platforms].some(b => x > b.x && x < b.x + b.w && Math.abs(b.y - f.y) < 2)) { f.modeT = BURNING.wait + 1; return; }
      addFire(w, x, f.y - 2, BURNING.life);
      w.fighters.forEach((o, j) => { if (j === i || f.struck & 1 << j || !canHit(o) || mates(w, i, j) || Math.abs(o.x - x) > 9 || Math.abs(o.y - f.y) > 10) return; f.struck |= 1 << j; if (guards(o, f.x, 25)) return; hurt(w, o, BURNING.damage, f.face, { x: 120, y: -170 }); o.burn = BURN_ROLLS; });
      return;
    }
    case STEP: {
      f.vx = 0; if (t < STEPPING.hit) float(); if (t > STEPPING.end) { done(); return; }
      if (!full) return;
      if (t >= STEPPING.wait && !f.struck) {
        const j = stepTarget(w, i), o = w.fighters[j], at = o && beside(w, o); if (!o || !at) { done(); f.charge = FULL / 2; return; } // they are gone
        Object.assign(f, { x: at.x, y: at.y, fallFrom: at.y, grounded: false, onCargo: 0, door: 0, face: o.x < at.x ? -1 : 1, struck: 1, safeT: 10 });
      } else if (t >= STEPPING.hit && f.struck === 1) {
        f.struck = 2; const o = w.fighters.find((o, j) => j !== i && canHit(o) && !mates(w, i, j) && (o.x - f.x) * f.face > -4 && (o.x - f.x) * f.face < 27 && Math.abs(o.y - f.y) < 16);
        if (o && !guards(o, f.x, 45)) hurt(w, o, STEPPING.damage, f.face, { x: 170, y: -150 });
      }
      return;
    }
    case SLAM: {
      f.fallFrom = f.y;
      if (!f.struck) { f.vx = 0; if (t > SLAMMING.turn) f.vy = Math.max(f.vy, SLAMMING.down); f.dropT = f.y + (f.vy + gravity * DT) * DT < f.stun - 1 ? 2 : 0; // a thin floor on the way does not stop it
        if (t > 2) done(); if (t < .05 || !f.grounded) return; f.struck = 1; f.stun = t; } else { if (t > f.stun + SLAMMING.end) done(); return; }
      if (!full) return;
      w.fighters.forEach((o, j) => { if (j === i || !o.grounded || !canHit(o) || mates(w, i, j) || Math.abs(o.x - f.x) > SLAMMING.reach || Math.abs(o.y - f.y) > 14) return; const dir = Math.sign(o.x - f.x) || 1; if (!guards(o, f.x, 45)) hurt(w, o, SLAMMING.damage, dir, { x: 150, y: -200 }); });
      return;
    }
    default: done();
  }
}
/** Where a dash in this direction ends, for computer fighters. */
export const dashLength = DASHING.speed * DASHING.time;
