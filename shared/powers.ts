// Special powers. A bar fills up with time, with hits given and hits taken. When it is full, block twice quickly uses it.
import { addFire, canHit, clear, explode, mapOf, miniGun, ownGun, spot, walls } from './arms.ts';
import { FIGHT, mates, seaOf } from './match.ts';
import { DT, HALF, TALL, hurt, roomToStand, setMode, wound, type Fighter, type Mode, type World } from './sim.ts';
import { BURN_ROLLS, MINIGUN } from './weapons.ts';

export const DASH = 1, HACK = 2, FREEZE = 3, WAVE = 4, STEP = 5, SLAM = 6, ROAR = 7, TWIN = 8, THUNDER = 9, BLAST = 10, RING = 11, SHIELD = 12,
  CALL = 13, SUPPLY = 14, WATER = 15, BUBBLE = 16, TURRET = 17, GULLS = 18, NET = 19, CRANE = 20, PLANE = 21, FIST = 22;
/** Name and what it does, by number. */
export const POWERS: { name: string; about: string }[] = [
  { name: '', about: '' },
  { name: 'Lightning dash', about: 'Flies through everyone in the way' },
  { name: 'Hack', about: 'The gun of the nearest enemy stops for 3 seconds' },
  { name: 'Freeze', about: 'Turns the enemy ahead to ice' },
  { name: 'Fire wave', about: 'Fire runs along the floor' },
  { name: 'Shadow step', about: 'Comes out behind the nearest enemy' },
  { name: 'Ground slam', about: 'Everyone near falls' },
  { name: 'Lion roar', about: 'Left and right are swapped for enemies near, for 2 seconds' },
  { name: 'Shadow twin', about: 'A shadow fights along for 3 seconds' },
  { name: 'Thunder', about: 'Lightning strikes where the nearest enemy stands' },
  { name: 'Energy blast', about: 'A big shot that pushes far away' },
  { name: 'Fire circle', about: 'A ring of fire all around for 3 seconds' },
  { name: 'Hero shield', about: 'Nothing hurts for 2 seconds' },
  { name: "Captain's call", about: 'The whole team moves and hits faster for 5 seconds' },
  { name: 'Supply drop', about: 'A box brings his minigun: 6 seconds, endless bullets' },
  { name: 'Big wave', about: 'Water pushes everyone ahead away' },
  { name: 'Bubble', about: 'The enemy ahead floats up in a bubble' },
  { name: 'Turret', about: 'A small gun that shoots by itself for 5 seconds' },
  { name: 'Gull attack', about: 'Seagulls fly at the nearest enemy' },
  { name: 'Net', about: 'Holds the enemy ahead for 2 seconds' },
  { name: 'Crane drop', about: 'A container falls where the nearest enemy stands' },
  { name: 'Air strike', about: 'A plane drops three small bombs' },
  { name: 'Robot punch', about: 'The fist flies out and comes back' },
];
/** Which fighter has which power, by their number in the list of fighters. */
const OWNER: Record<number, number> = { 0: WATER, 1: BUBBLE, 2: TURRET, 3: GULLS, 4: NET, 5: CRANE, 6: PLANE, 7: FIST, 18: CALL, 19: SUPPLY, 8: SLAM, 9: THUNDER, 10: RING, 11: ROAR, 12: TWIN, 13: SHIELD, 17: BLAST, 14: STEP, 15: WAVE, 16: FREEZE, 20: HACK, 21: DASH };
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
export const ROARING = { wait: .2, end: .608, reach: 130, high: 60, dizzy: 120 };
/** What goes on by itself after the pose: `ticks` of it. */
export const TWINNING = { end: .358, ticks: 180, every: 42, beside: 16, speed: 4.5, damage: 5, stun: .28, reach: 300 };
export const STRIKING = { mark: .158, hit: .608, end: .858, reach: 320, wide: 18, damage: 20 };
export const BLASTING = { wait: .358, end: .708, ticks: 60, speed: 4.2, size: 13, damage: 14, push: 340, high: 45 };
export const RINGING = { end: .258, ticks: 180, reach: 29, high: 22, damage: 6, near: 160 };
export const SHIELDING = { end: .208, ticks: 120 };
export const CALLING = { end: .258, ticks: 300, run: 1.35, hit: 1.6 };
export const SUPPLYING = { end: .358, falls: 62, gun: 360, ahead: 24 };
export const FLOODING = { wait: .208, end: .558, ticks: 62, speed: 3.3, wide: 15, damage: 8 };
export const BUBBLING = { wait: .308, end: .508, reach: 165, time: 1.608, lift: 38, damage: 6 };
export const GUARDING = { end: .408, ticks: 300, every: 42, reach: 240, damage: 3, ahead: 18 };
export const PECKING = { end: .358, ticks: 190, from: 130, every: 20, reach: 330, speed: 3.6, damage: 3, stun: .16 };
export const NETTING = { wait: .308, end: .558, reach: 125, time: 2.008 };
export const LOWERING = { end: .408, ticks: 112, falls: 72, lands: 56, reach: 320, wide: 27, damage: 20 };
export const BOMBING = { end: .358, ticks: 100, at: [58, 46, 34], apart: 34, reach: 330, r: 30, damage: 13 };
export const PUNCHING = { wait: .158, ticks: 44, speed: 6.4, damage: 14, high: 24 };
const AWAY: Mode[] = ['carried', 'held', 'ride', 'ko', 'ice', 'bubble', 'net'];

export const gain = (f: Fighter, points: number) => { if (f.power && f.mode !== 'ko') f.charge = Math.min(FULL, f.charge + Math.round(points)); };
export const gaveHit = (f: Fighter, damage: number) => gain(f, damage * GIVEN);
export const tookHit = (f: Fighter, damage: number) => gain(f, damage * TAKEN);
/** The bar fills by itself, and what was done to a fighter wears off. */
export function wearOff(w: World, f: Fighter) {
  f.blockT = Math.max(0, f.blockT - 1); f.jam = Math.max(0, f.jam - 1); f.zap = Math.max(0, f.zap - 1); f.dizzy = Math.max(0, f.dizzy - 1); f.haste = Math.max(0, f.haste - 1); f.spell = f.mode === 'ko' ? 0 : Math.max(0, f.spell - 1);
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
const iceTarget = (w: World, i: number, reach = FREEZING.reach) => { const f = w.fighters[i]; return nearest(w, i, reach, (o, j) => { const at = spot(w, i, j); return canHit(o) && (at.x - f.x) * f.face > 0 && Math.abs(at.y - f.y) < FREEZING.high && clear(w, f.x, f.y - 14, at.x, at.y - at.tall / 2); }); };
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

/** Close enough to the roar. */
const hears = (w: World, i: number) => (o: Fighter) => !o.safeT && Math.abs(o.y - w.fighters[i].y) < ROARING.high;
/** Could it do anything right now? Otherwise the bar is kept. */
export function ready(w: World, f: Fighter, i: number) {
  if (!f.power || f.charge < FULL || !['move', 'block'].includes(f.mode) || !roomToStand(w, f)) return false;
  switch (f.power) {
    case DASH: return true;
    case HACK: return f.grounded && gunner(w, i) >= 0;
    case FREEZE: return iceTarget(w, i) >= 0;
    case STEP: return stepTarget(w, i) >= 0;
    case ROAR: return nearest(w, i, ROARING.reach, hears(w, i)) >= 0;
    case TWIN: return nearest(w, i, TWINNING.reach, () => true) >= 0;
    case THUNDER: return nearest(w, i, STRIKING.reach, () => true) >= 0;
    case BLAST: return nearest(w, i, BLASTING.ticks * BLASTING.speed, (o, j) => { const at = spot(w, i, j); return (at.x - f.x) * f.face > 0 && Math.abs(at.y - f.y) < BLASTING.high; }) >= 0;
    case RING: return nearest(w, i, RINGING.near, () => true) >= 0;
    case SHIELD: case CALL: return true;
    case BUBBLE: return iceTarget(w, i, BUBBLING.reach) >= 0;
    case NET: return iceTarget(w, i, NETTING.reach) >= 0;
    case TURRET: return f.grounded && nearest(w, i, GUARDING.reach, () => true) >= 0;
    case GULLS: case PLANE: return nearest(w, i, PECKING.reach, () => true) >= 0;
    case CRANE: return nearest(w, i, LOWERING.reach, () => true) >= 0;
    case FIST: return nearest(w, i, PUNCHING.speed * PUNCHING.ticks / 2, (o, j) => { const at = spot(w, i, j); return (at.x - f.x) * f.face > 0 && Math.abs(at.y - f.y) < PUNCHING.high; }) >= 0;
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
    case ROAR: {
      f.vx *= .8; if (t > ROARING.end) { done(); return; } if (t < ROARING.wait || f.struck) return; f.struck = 1; if (!full) return;
      w.fighters.forEach((o, j) => { if (j === i || !o.active || o.mode === 'ko' || mates(w, i, j) || Math.hypot(o.x - f.x, o.y - f.y) > ROARING.reach || !hears(w, i)(o) || guards(o, f.x, 30)) return; o.dizzy = ROARING.dizzy; o.sprint = 0; });
      return;
    }
    case TWIN: if (f.grounded) f.vx *= .8; if (!f.struck) { f.struck = 1; f.spell = TWINNING.ticks; f.tx = f.x; f.ty = f.y; f.tj = nearest(w, i, TWINNING.reach, () => true); } if (t > TWINNING.end) done(); return;
    case THUNDER: {
      f.vx *= .8; if (t > STRIKING.end) { done(); return; }
      if (t >= STRIKING.mark && !f.struck) { const o = w.fighters[nearest(w, i, STRIKING.reach, () => true)]; f.struck = 1; if (!full && !o) return; if (!o) { done(); f.charge = FULL / 2; return; } f.tx = o.x; f.ty = o.y; return; } // it strikes there, so stepping aside helps
      if (t < STRIKING.hit || f.struck !== 1) return; f.struck = 2; if (!full) return;
      w.fighters.forEach((o, j) => { if (j === i || !canHit(o) || mates(w, i, j) || Math.abs(o.x - f.tx) > STRIKING.wide || o.y < f.ty - 60 || o.y > f.ty + 30) return; hurt(w, o, STRIKING.damage, Math.sign(o.x - f.tx) || f.face, { x: 110, y: -200 }); o.zap = 30; });
      return;
    }
    case BLAST: {
      f.vx *= .8; if (t > BLASTING.end) { done(); return; } if (t < BLASTING.wait || f.struck) return;
      f.struck = 1; f.spell = BLASTING.ticks; f.tx = f.x + f.face * 14; f.ty = f.y - 16; f.tj = f.face > 0 ? 1 : 2; f.vx = -f.face * 60; return;
    }
    case RING: if (!f.struck) { f.struck = 1; f.spell = RINGING.ticks; } f.vx *= .8; if (t > RINGING.end) done(); return;
    case SHIELD: if (!f.struck) { f.struck = 1; f.spell = SHIELDING.ticks; f.burn = 0; f.safeT = Math.max(f.safeT, 2); } f.vx *= .8; if (t > SHIELDING.end) done(); return;
    case CALL: {
      f.vx *= .8; if (!f.struck) { f.struck = 1; f.haste = CALLING.ticks; if (full) w.fighters.forEach((o, j) => { if (o.active && o.mode !== 'ko' && mates(w, i, j)) o.haste = CALLING.ticks; }); } if (t > CALLING.end) done(); return;
    }
    case SUPPLY: if (!f.struck) { f.struck = 1; f.spell = SUPPLYING.falls + SUPPLYING.gun; f.tx = Math.max(12, Math.min(mapOf(w).w - 12, f.x + f.face * SUPPLYING.ahead)); if (!clear(w, f.x, f.y - 10, f.tx, f.y - 10)) f.tx = f.x; f.ty = f.y; } f.vx *= .8; if (t > SUPPLYING.end) done(); return;
    case WATER: if (t >= FLOODING.wait && !f.struck) { f.struck = 1; f.spell = FLOODING.ticks; f.tx = f.x + f.face * 10; f.ty = f.y; f.tj = f.face > 0 ? 1 : 2; } f.vx *= .8; if (t > FLOODING.end) done(); return;
    case BUBBLE: case NET: {
      const net = f.power === NET, q = net ? NETTING : BUBBLING; f.vx *= .8; if (t > q.end) { done(); return; } if (t < q.wait || f.struck) return; f.struck = 1;
      const o = w.fighters[full ? iceTarget(w, i, q.reach) : -1]; if (!o || guards(o, f.x, 50)) return;
      setMode(o, net ? 'net' : 'bubble'); o.vx = 0; o.sprint = 0; o.calm = 0; if (net) o.crouch = true; else { o.burn = 0; o.crouch = false; tookHit(o, BUBBLING.damage); o.health = Math.max(1, o.health - BUBBLING.damage); } return;
    }
    case TURRET: if (!f.struck) { f.struck = 1; f.spell = GUARDING.ticks; f.tx = f.x + f.face * GUARDING.ahead; if (!clear(w, f.x, f.y - 8, f.tx + f.face * 6, f.y - 8)) f.tx = f.x; f.ty = f.y; f.tj = -1; } f.vx = 0; if (t > GUARDING.end) done(); return;
    case GULLS: if (!f.struck) { f.struck = 1; f.spell = PECKING.ticks; f.tx = f.x - f.face * 150; f.ty = f.y - 150; f.tj = nearest(w, i, PECKING.reach, () => true); } f.vx *= .8; if (t > PECKING.end) done(); return;
    case CRANE: case PLANE: {
      const q = f.power === CRANE ? LOWERING : BOMBING; f.vx *= .8; if (!f.struck) { const o = w.fighters[nearest(w, i, q.reach, () => true)]; f.struck = 1; if (o) { f.spell = q.ticks; f.tx = o.x; f.ty = o.y; f.tj = o.x >= f.x ? 1 : 2; } } if (t > q.end) done(); return;
    }
    case FIST: {
      f.vx *= .7; if (t >= PUNCHING.wait && !f.struck) { f.struck = 1; f.spell = PUNCHING.ticks; f.tx = f.x + f.face * 14; f.ty = f.y - 17; f.tj = f.face > 0 ? 1 : 2; }
      if (f.struck && (!f.spell || t > 1.5)) done(); return;
    }
    default: done();
  }
}
/** A box, a shot or a wave that hits everyone once: `tj` is 1 to the right, 2 to the left, and from 4 on one bit for everyone hit. */
function sweep(w: World, f: Fighter, i: number, wide: number, touches: (at: { x: number; y: number; tall: number }, o: Fighter) => boolean, hit: (o: Fighter, dir: number) => void, cost = 40) {
  const dir = f.tj & 1 ? 1 : -1; let any = false;
  w.fighters.forEach((o, j) => { if (j === i || f.tj & 4 << j || !canHit(o) || o.mode === 'ride' || mates(w, i, j)) return; const at = spot(w, i, j); if (Math.abs(at.x - f.tx) > wide || !touches(at, o)) return; f.tj |= 4 << j; any = true; if (!guards(o, f.tx - dir * 20, cost)) hit(o, dir); });
  return any;
}
/** One tick of what goes on by itself: the twin, the big shot, the ring, the shield and so on. `tx`, `ty`: where it is, `tj`: see below. */
export function stepSpell(w: World, f: Fighter, i: number, full: boolean) {
  if (f.gun === MINIGUN && f.mode !== 'ko' && (!f.spell || f.power !== SUPPLY)) { ownGun(f); if (f.mode === 'aim') { setMode(f, f.perch ? 'climb' : 'move'); f.burst = -2; } } // the time is up: let go of the button first
  if (!f.spell) return;
  switch (f.power) {
    case SHIELD: f.safeT = Math.max(f.safeT, 2); f.burn = 0; return;
    case SUPPLY:
      if (f.spell === SUPPLYING.gun && f.gun !== MINIGUN) { miniGun(f); if (f.mode === 'aim') setMode(f, f.perch ? 'climb' : 'move'); }
      return;
    case WATER: {
      const dir = f.tj & 1 ? 1 : -1, x = f.tx + dir * FLOODING.speed, m = mapOf(w); if (m.solids.some(b => x > b.x && x < b.x + b.w && f.ty - 5 > b.y && f.ty - 5 < b.y + b.h) || ![...m.solids, ...m.platforms].some(b => x > b.x && x < b.x + b.w && Math.abs(b.y - f.ty) < 2)) { f.spell = 0; return; }
      f.tx = x; if (!full) return; for (const q of w.fires) if (Math.abs(q.x - x) < 14 && Math.abs(q.y - f.ty) < 8) q.t = Math.min(q.t, 1);
      sweep(w, f, i, FLOODING.wide, at => at.y > f.ty - 24 && at.y - at.tall < f.ty, (o, d) => { o.burn = 0; hurt(w, o, FLOODING.damage, d, { x: 280, y: -170 }); }, 35); return;
    }
    case TURRET: {
      if (!full || f.spell % GUARDING.every || f.spell > GUARDING.ticks - 30) return; let best = GUARDING.reach, to = -1;
      w.fighters.forEach((o, j) => { if (j === i || !canHit(o) || o.mode === 'dive' || mates(w, i, j)) return; const d = Math.hypot(o.x - f.tx, o.y - f.ty); if (d < best && clear(w, f.tx, f.ty - 15, o.x, o.y - 12)) { best = d; to = j; } });
      f.tj = to; if (to >= 0) wound(w, w.fighters[to], GUARDING.damage, Math.sign(w.fighters[to].x - f.tx) * 20); return;
    }
    case GULLS: {
      if (!full) return; let o: Fighter | undefined = w.fighters[f.tj]; if (!o?.active || o.mode === 'ko' || mates(w, i, f.tj)) { f.tj = nearest(w, i, PECKING.reach * 2, () => true); o = w.fighters[f.tj]; }
      const x = o && f.spell > 20 ? o.x : f.tx + 60, y = o && f.spell > 20 ? o.y - 20 : f.ty - 60, d = Math.hypot(x - f.tx, y - f.ty), k = Math.min(1, (f.spell > PECKING.from ? 7 : PECKING.speed) / (d || 1)); f.tx += (x - f.tx) * k; f.ty += (y - f.ty) * k;
      if (o && f.spell <= PECKING.from && f.spell > 20 && f.spell % PECKING.every === 0 && d < 16 && canHit(o)) hurt(w, o, PECKING.damage, o.x >= f.x ? 1 : -1, undefined, PECKING.stun); return;
    }
    case CRANE:
      if (full && f.spell === LOWERING.lands) w.fighters.forEach((o, j) => { if (j === i || !canHit(o) || mates(w, i, j) || Math.abs(o.x - f.tx) > LOWERING.wide || o.y < f.ty - 70 || o.y > f.ty + 12) return; hurt(w, o, LOWERING.damage, Math.sign(o.x - f.tx) || f.face, { x: 170, y: -90 }); });
      return;
    case PLANE: {
      const n = BOMBING.at.indexOf(f.spell); if (!full || n < 0) return; f.safeT = Math.max(f.safeT, 1); explode(w, 900000 + w.tick % 10000 * 10 + i, i, f.tx + (f.tj & 1 ? 1 : -1) * (n - 1) * BOMBING.apart, f.ty - 5, BOMBING.r, BOMBING.damage, true); return;
    }
    case FIST: {
      const dir = f.tj & 1 ? 1 : -1, out = f.spell > PUNCHING.ticks / 2, home = f.x + dir * 14; if (f.mode !== 'power') { f.spell = 0; return; } f.ty = f.y - 17;
      const x = out ? f.tx + dir * PUNCHING.speed : f.tx + Math.max(-PUNCHING.speed * 1.05, Math.min(PUNCHING.speed * 1.05, home - f.tx));
      if (out && mapOf(w).solids.some(b => x > b.x && x < b.x + b.w && f.ty > b.y && f.ty < b.y + b.h)) { f.spell = PUNCHING.ticks / 2; return; } f.tx = x; if (!out && Math.abs(home - x) < 3) { f.spell = 0; return; }
      if (full && out && sweep(w, f, i, 11, at => f.ty + 6 > at.y - at.tall && f.ty - 6 < at.y, (o, d) => hurt(w, o, PUNCHING.damage, d, { x: 220, y: -140 }))) f.spell = PUNCHING.ticks / 2; return;
    }
    case RING:
      if (full) w.fighters.forEach((o, j) => {
        if (j === i || !canHit(o) || o.mode === 'ride' || mates(w, i, j) || Math.abs(o.x - f.x) > RINGING.reach || Math.abs(o.y - f.y) > RINGING.high) return; const dir = Math.sign(o.x - f.x) || f.face;
        if (o.mode === 'block' && (f.x - o.x) * o.face >= 0) { if (f.spell % 20 === 0) guards(o, f.x, 20); o.vx = dir * 60; return; }
        hurt(w, o, RINGING.damage, dir, { x: 140, y: -140 }); o.burn = BURN_ROLLS;
      });
      return;
    case BLAST: { // `tj`: 1 flies right, 2 left, and from 4 on one bit for everyone it has hit
      const dir = f.tj & 1 ? 1 : -1; f.tx += dir * BLASTING.speed; mapOf(w).glass.forEach((b, k) => { if (Math.abs(f.tx - b.x - b.w / 2) < BLASTING.size + b.w / 2 && f.ty > b.y - 8 && f.ty < b.y + b.h + 8) w.broken[k] = true; });
      if (mapOf(w).solids.some(b => f.tx > b.x && f.tx < b.x + b.w && f.ty > b.y && f.ty < b.y + b.h)) { f.spell = 0; return; }
      if (full) w.fighters.forEach((o, j) => {
        if (j === i || f.tj & 4 << j || !canHit(o) || o.mode === 'ride' || mates(w, i, j)) return; const at = spot(w, i, j); if (Math.abs(at.x - f.tx) > BLASTING.size + HALF - 2 || f.ty + 10 < at.y - at.tall || f.ty - 10 > at.y) return;
        f.tj |= 4 << j; if (!guards(o, f.tx - dir * 20, 50)) hurt(w, o, BLASTING.damage, dir, { x: BLASTING.push, y: -130 });
      });
      return;
    }
    case TWIN: { // `tj`: who it is after. It flies through everything, always to the other side of them
      if (!full) return; const fits = (o?: Fighter) => o?.active && !AWAY.includes(o.mode); let o: Fighter | undefined = w.fighters[f.tj];
      if (!fits(o)) { f.tj = nearest(w, i, TWINNING.reach, () => true); o = w.fighters[f.tj]; }
      const x = o ? o.x + (f.x <= o.x ? 1 : -1) * TWINNING.beside : f.x - f.face * 18, y = o ? o.y : f.y, d = Math.hypot(x - f.tx, y - f.ty), k = Math.min(1, TWINNING.speed / (d || 1)); f.tx += (x - f.tx) * k; f.ty += (y - f.ty) * k;
      if (o && f.spell % TWINNING.every === 0 && d < 14 && canHit(o) && !guards(o, f.tx, 15)) hurt(w, o, TWINNING.damage, Math.sign(o.x - f.tx) || 1, undefined, TWINNING.stun);
    }
  }
}
/** Where a dash in this direction ends, for computer fighters. */
export const dashLength = DASHING.speed * DASHING.time;
