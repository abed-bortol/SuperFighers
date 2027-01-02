// Bullets, bombs, fire, pickups and breakable things.
import { MAPS, hang, type Box } from './map.ts';
import { Btn, DT, HALF, heightOf, hurt, setMode, wound, type Fighter, type Mode, type World } from './sim.ts';
import { mates, seaOf } from './match.ts';
import { gaveHit } from './powers.ts';
import { BODY } from './melee.ts';
import * as W from './weapons.ts';

export interface Shot { id: number; owner: number; kind: number; x: number; y: number; vx: number; vy: number; t: number;
  /** -1 flying, 0-7 on that fighter, 8 on a wall. */
  stuck: number;
  /** Where it sits on that fighter. In flight, ox is 1 + the drum it was fired in front of, which it ignores. */
  ox: number; oy: number }
export interface Fire { x: number; y: number; t: number;
  /** What it burns on when that can move: 1 + a crate, or -1, -2 and so on for a crane load. */
  on?: number }
/** The first items belong to the places on the map: t is the time until something appears there, `left` how long it still lies there (0: it stays).
 *  The rest were dropped and vanish when t is over. */
export interface Item { kind: number; x: number; y: number; n: number; t: number; left: number }
export interface Prop { x: number; y: number; vx: number; vy: number; hp: number; /** Above 0: a drum about to explode. */ fuse: number;
  /** 1 + the fighter who holds it or last threw it, 0 for none. */
  by: number;
  /** One of the four below. */
  go: number }
/** Standing still; let go of, solid again once nobody is in the way; thrown; held overhead. */
export const RESTS = 0, DROPPED = 1, FLIES = 2, HELD = 3;
export interface Boom { id: number; owner: number; x: number; y: number; r: number; t: number }
/** A crane load. hp above 0: its cable holds; 0: it is falling or, once `landed`, lies there, with x, y, vy and the height a tick before; -1: sunk. */
export interface Hung { hp: number; x: number; y: number; was: number; vy: number; landed?: boolean; /** Who it fell on, one bit for each place. */ hit?: number }
export interface Room { map: number; loads: Hung[]; broken: boolean[]; shots: Shot[]; /** Only the server knows it; browsers show drops of their own. */ fuel: Fuel[]; fires: Fire[]; items: Item[]; props: Prop[]; booms: Boom[];
  /** Moves on with every random choice, so the same start always gives the same weapons. */
  dice: number }

export const fullCount = (kind: number) => W.GUNS[kind] ? W.GUNS[kind]!.ammo : kind <= W.LAST_CAN ? W.CANS[kind - W.LAST_GUN]!.count : W.AID[kind] ? 1 : W.WRENCH.hits;
/** The wait before the next thing, for a number from 0 to 1. */
const pause = (luck: number) => Math.round(W.NEXT[0] + luck * (W.NEXT[1] - W.NEXT[0]));
/** This place is empty now. */
function empty(w: World, q: Item) { q.left = 0; q.t = pause(chance(w.dice++, 11)); }
export const mapOf = (w: { map: number }) => MAPS[w.map];
export const freshRoom = (map = 0, dice = 1): Room => ({
  dice: dice + 100,
  map, loads: MAPS[map].loads.map(() => ({ hp: W.LOAD.cable, x: 0, y: 0, was: 0, vy: 0 })), broken: MAPS[map].glass.map(() => false), shots: [], fuel: [], fires: [], booms: [],
  items: MAPS[map].spots.map((s, i) => ({ kind: W.PISTOL, x: s.x, y: s.y, n: 1, t: pause(chance(dice + i, 11)), left: 0 })),
  props: MAPS[map].props.map(p => ({ x: p.x, y: p.y, vx: 0, vy: 0, by: 0, go: RESTS, hp: p.drum ? W.DRUM.hp : W.CRATE_HP, fuse: 0 })),
});

const crate = (w: World, i: number): Box => ({ ...mapOf(w).props[i], x: w.props[i].x, y: w.props[i].y });
/** The aim is kept this long after a shot; for slow guns it counts from when they can fire again. */
const keepAim = (g: W.Gun) => W.AIM_KEEP + (g.cool < W.AIM_KEEP ? 0 : g.cool);
/** The gun is in the hand: while aiming, and for a moment after a shot. */
export const gunOut = (f: Fighter) => { const g = W.GUNS[f.gun]; return !!g && (f.mode === 'aim' || ((f.mode === 'move' || f.mode === 'climb') && f.aimT > keepAim(g) - W.GUN_OUT)); };
export const walls = (w: World): Box[] => [...mapOf(w).solids, ...mapOf(w).glass.filter((_, i) => !w.broken[i]), ...mapOf(w).props.flatMap((_, i) => (w.props[i].hp > 0 || w.props[i].fuse) && !w.props[i].go ? [crate(w, i)] : []), ...landed(w)];
export const landed = (w: World): Box[] => w.loads.flatMap((s, i) => lies(s) ? [{ x: s.x, y: s.y, w: mapOf(w).loads[i].w, h: mapOf(w).loads[i].h }] : []);
/** Where a crane load is, also a little before the current tick. Nothing once it is gone. */
export function loadAt(w: World, i: number, tick = w.tick): Box | undefined {
  const d = mapOf(w).loads[i], s = w.loads[i]; if (!s || s.hp < 0) return;
  if (s.hp) return hang(d, tick);
  return { x: s.x, y: s.was + (s.y - s.was) * Math.max(0, Math.min(1, 1 - w.tick + tick)), w: d.w, h: d.h };
}
export const loads = (w: World) => w.loads.flatMap((_, i) => loadAt(w, i) ?? []);
const loadHere = (w: World, x: number, y: number) => w.loads.findIndex((_, i) => { const b = loadAt(w, i); return b && inside(x, y, b); });
/** The load whose cable passes here, or -1. */
const cableHere = (w: World, x: number, y: number) => w.loads.findIndex((s, i) => {
  if (s.hp <= 0 || mapOf(w).loads[i].rise) return false;
  const d = mapOf(w).loads[i], b = hang(d, w.tick), dy = b.y - d.top; if (y < d.top || y > b.y) return false;
  return Math.abs(d.x + d.w / 2 + (b.x - d.x) * (y - d.top) / dy - x) < 3.5;
});
function damageCable(w: World, i: number, amount: number) {
  const s = w.loads[i]; if (s.hp <= 0 || mapOf(w).loads[i].rise) return;
  s.hp = Math.max(0, s.hp - amount); if (s.hp) return;
  const b = hang(mapOf(w).loads[i], w.tick); s.x = b.x; s.y = s.was = b.y; s.vy = 0;
}
/** A load that came down and lies there: solid from every side, for the rest of the round. */
/** Out because a container fell on them. */
export const crushed = (w: World, slot: number) => w.fighters[slot].mode === 'ko' && w.loads.some(s => (s.hit ?? 0) & 1 << slot);
/** Died while on fire. */
export const burnedOut = (f: Fighter) => f.mode === 'ko' && f.burn !== 0 && f.burn !== BLOWN;
/** `burn` of somebody a rocket killed: nothing but pieces is left of them. */
const BLOWN = -2;
export const inPieces = (w: World, slot: number) => crushed(w, slot) || (w.fighters[slot].mode === 'ko' && w.fighters[slot].burn === BLOWN);
/** The one holding this fighter overhead, or -1. */
export const heldBy = (w: World, slot: number) => w.fighters.findIndex(f => f.active && f.mode === 'hold' && f.holding === slot);
/** Somebody who is out and still lies there in one piece: to kick, burn, lift and throw. */
export const isBody = (w: World, slot: number) => { const f = w.fighters[slot]; return f.active && f.mode === 'ko' && !inPieces(w, slot) && f.y < seaOf(w) + 10; };
/** `struck` of a body in the air: 1 + who threw it, or KICKED, which hurts nobody. 0 when it lies still. */
export const KICKED = 256;
/** A body on fire burns black. Only once. */
const char = (w: World, slot: number) => { const f = w.fighters[slot]; if (!f.burn && isBody(w, slot)) { f.burn = -1; f.modeT = 0; } };
/** Flames are on a body this long. */
const ABLAZE = 2;
/** A thrown body knocks down the first one it meets, and lights them while it is in flames. */
function stepBodies(w: World, only?: Set<number>) {
  w.fighters.forEach((f, i) => {
    if (f.mode !== 'ko' || !f.struck || (only && !only.has(i))) return;
    if (f.grounded || !isBody(w, i)) { f.struck = 0; return; }
    if (f.struck === KICKED) return;
    const by = f.struck - 1, me = body(f), j = w.fighters.findIndex((o, j) => { if (j === i || j === by || !canHit(o)) return false; const at = spot(w, by, j); return touch(me, { x: at.x - HALF, y: at.y - at.tall, w: HALF * 2, h: at.tall }); });
    if (j < 0) return; const o = w.fighters[j], dir = Math.sign(f.vx) || 1;
    if (!only) { hurt(w, o, BODY.damage, dir, { x: BODY.pushX, y: BODY.pushY }); if (f.burn === -1 && f.modeT < ABLAZE && (o.mode as Mode) !== 'ko') o.burn = W.BURN_ROLLS; }
    f.vx *= -.2; f.vy = -50; f.struck = KICKED;
  });
}
export const lies = (s: Hung) => !s.hp && !!s.landed;
/** Loads that were cut loose fall, crush whoever is below and stay where they land. Browsers predict the fall, not the damage. */
export function stepLoads(w: World, full: boolean) {
  const m = mapOf(w);
  w.loads.forEach((s, i) => {
    if (s.hit) w.fighters.forEach((o, j) => { if (o.mode !== 'ko') s.hit! &= ~(1 << j); }); // back in the game
    if (s.hp) return;
    const d = m.loads[i], cx = s.x + d.w / 2; s.was = s.y; if (lies(s)) return; s.vy = Math.min(620, s.vy + 900 * DT);
    const ny = s.y + s.vy * DT, low = s.y + d.h, floor = [...m.solids, ...m.platforms].filter(b => s.x + d.w > b.x + 6 && s.x < b.x + b.w - 6 && low <= b.y + 0.01 && ny + d.h >= b.y).sort((a, b) => a.y - b.y)[0];
    s.y = floor ? floor.y - d.h : ny; const now = { x: s.x, y: s.was, w: d.w, h: s.y + d.h - s.was };
    m.glass.forEach((g, q) => { if (now.x < g.x + g.w && now.x + now.w > g.x && now.y < g.y + g.h && now.y + now.h > g.y) w.broken[q] = true; });
    if (full) {
      for (const [j, o] of w.fighters.entries()) if (o.active && o.mode !== 'ko' && !o.safeT && o.onCargo !== i + 1 && Math.abs(o.x - cx) < HALF + d.w / 2 - 1 && s.y + d.h > o.y - heightOf(o) && s.was < o.y - 6) { hurt(w, o, 999, o.x < cx ? -1 : 1, { x: 0, y: 0 }); s.hit = (s.hit ?? 0) | 1 << j; }
      m.props.forEach((p, q) => { if (w.props[q].hp > 0 && s.x + d.w > w.props[q].x && s.x < w.props[q].x + p.w && s.y + d.h > w.props[q].y && s.was < w.props[q].y + p.h) damageProp(w, q, 99); });
    }
    if (floor) {
      s.vy = 0; s.landed = true; s.was = s.y;
      // Whoever could not be hurt just now ends up beside it, not in it
      for (const o of w.fighters) if (o.active && o.mode !== 'ko' && Math.abs(o.x - cx) < HALF + d.w / 2 && o.y > s.y + 1 && o.y - heightOf(o) < s.y + d.h) o.x = Math.max(HALF, Math.min(m.w - HALF, o.x < cx ? s.x - HALF : s.x + d.w + HALF));
      if (full && d.loot) w.items.push({ kind: d.loot, x: cx, y: s.y, n: fullCount(d.loot), t: W.LIES, left: 0 }); // what was in it lies on top
    } else if (s.y >= seaOf(w)) { s.hp = -1; w.fires = w.fires.filter(f => f.on !== -1 - i); }
  });
}
const inside = (x: number, y: number, b: Box, pad = 0) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
const DODGE: Mode[] = ['roll', 'tuck', 'down', 'ko'];
export const canHit = (o: Fighter) => o.active && !o.safeT && !DODGE.includes(o.mode);
/** Bullets, flames and a rocket itself miss someone in a dive. Explosions, boxes and burning floors do not. */
const canShoot = (o: Fighter) => canHit(o) && o.mode !== 'dive';
/** Where a fighter was on the screen of whoever attacks. */
export interface Spot { x: number; y: number; tall: number }
/** Over a distance everyone sees the others a moment late. For a hit it counts where fighter `j` was on the screen of fighter `i`; nothing here means: where they are now. */
export type Seen = (i: number, j: number) => Spot | undefined;
let seen: Seen | undefined;
export const lookWith = (s?: Seen) => { seen = s; };
export const spotOf = (o: Fighter): Spot => ({ x: o.x, y: o.y, tall: heightOf(o) });
export const spot = (w: World, i: number, j: number) => seen?.(i, j) ?? spotOf(w.fighters[j]);
const middle = (o: Fighter) => o.y - heightOf(o) / 2;
/** Nothing solid between two points. */
export function clear(w: World, x0: number, y0: number, x1: number, y1: number) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (mapOf(w).solids.some(b => inside(x, y, b))) return false; }
  return true;
}
/** The same "random" number in the browser and on the server. */
export function chance(a: number, b: number) { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }

export const muzzleY = (f: Fighter) => f.y - (f.crouch ? 8 : 16);

/** The minigun for the gun in hand, which waits in `tj` until the time is up. */
export function miniGun(f: Fighter) { f.tj = f.gun * 1000 + f.ammo; f.gun = W.MINIGUN; f.ammo = 1; f.aimT = f.coolT = f.burst = 0; }
export function ownGun(f: Fighter) { f.gun = Math.floor(f.tj / 1000); f.ammo = f.tj % 1000; f.tj = f.aimT = 0; f.coolT = 12; }

export const throwSpeed = (seconds: number) => W.TOSS.min + (W.TOSS.max - W.TOSS.min) * Math.min(1, seconds / W.TOSS.charge);

/** Fire the gun in hand. `full` is false while a browser only predicts. */
export function shoot(w: World, f: Fighter, i: number, full: boolean) {
  const g = W.GUNS[f.gun], paid = !!g?.use && f.burst < g.burst!; if (!g || (f.ammo <= 0 && !paid) || f.coolT) return;
  if (!paid && f.gun !== W.MINIGUN) f.ammo = Math.max(0, f.ammo - (g.use ?? 1)); f.shotN++; f.coolT = g.cool;
  f.aimT = keepAim(g);
  const y = muzzleY(f), way = (deg: number) => { const a = deg * Math.PI / 180; return [Math.cos(a) * f.face, -Math.sin(a)]; };
  const [ux, uy] = way(f.aim + (chance(f.shotN, i) - 0.5) * 2 * (g.spread ?? 0));
  f.vx -= ux * g.kick; if (!f.grounded) f.vy -= uy * g.kick;
  if (g.shot !== undefined) {
    const v = W.SHOTS[g.shot].speed, n = f.gun === W.SHOTGUN ? W.PELLETS.count : 1;
    for (let k = 0; k < n; k++) {
      const [px, py] = n > 1 ? way(f.aim + (k / (n - 1) * 2 - 1) * W.PELLETS.angle) : [ux, uy];
      if (k) f.shotN++;
      add(w, f, i, g.shot, f.x, y, px * v, py * v);
    }
    return;
  }
  if (!full) return;
  // Flamethrower: each shot throws a few drops of burning fuel, which fly and fall by themselves from now on
  for (let k = 0; k < W.FUEL.drops; k++) { const luck = chance(f.shotN * 7 + k, i); w.fuel.push({ ...spurt(f.x, y, way(f.aim + (chance(f.shotN * 7 + k, i + 9) - .5) * 2 * W.FUEL.angle), W.FUEL.speed * (1 - luck * .22)), owner: i, first: !k, met: 0 }); }
}

/** Throw what is in the other hand, at the angle aimed. Holding the button longer throws further. */
export function toss(w: World, f: Fighter, i: number, seconds: number) {
  if (!f.cans) return;
  const v = throwSpeed(seconds), a = f.aim * Math.PI / 180;
  f.shotN++; add(w, f, i, W.S_FUSE + f.can - 1, f.x, muzzleY(f) - 3, Math.cos(a) * v * f.face + f.vx * 0.5, -Math.sin(a) * v);
  if (!--f.cans) f.can = 0;
}
function add(w: World, f: Fighter, owner: number, kind: number, x: number, y: number, vx: number, vy: number) {
  const drum = mapOf(w).props.findIndex((p, q) => p.drum && w.props[q].hp > 0 && inside(x, y, crate(w, q), 1));
  w.shots.push({ id: owner * 100000 + f.shotN % 100000, owner, kind, x, y, vx, vy, t: W.SHOTS[kind].life, stuck: -1, ox: drum + 1, oy: 0 });
}

/** One tick for everything that is not a fighter. */
export function stepArms(w: World, only?: Set<number>) {
  const full = !only, pellets = w.fighters.map(() => 0);
  // A rocket with someone on it moves with that fighter's keys, any other shot belongs to whoever fired it
  w.shots = w.shots.filter(s => (only && !only.has(ridden(s) ? s.stuck : s.owner)) || (ridden(s) ? ride(w, s, full) : stepShot(w, s, full, pellets)));
  stepProps(w, only); stepBodies(w, only);
  if (!full) return;
  pellets.forEach((n, i) => { const o = w.fighters[i]; if (n && Math.abs(n) >= W.PELLETS.knock && o.mode !== 'ko') hurt(w, o, 0, Math.sign(n), { x: 200, y: -150 }); });
  for (const b of w.booms) b.t--; w.booms = w.booms.filter(b => b.t > 0);
  stepFuel(w); stepFires(w);
  for (const f of w.fighters) if (f.active && f.mode === 'ko' && f.gun === W.MINIGUN) ownGun(f);
  for (const f of w.fighters) if (f.active && f.mode === 'ko' && f.gun > 1) { drop(w, f.gun, f.ammo, f.x, f.y - 2); f.gun = 0; f.ammo = 0; }
  for (const f of w.fighters) if (f.active && f.mode === 'move' && f.grounded) pickUp(w, f, true, true);
  w.items = w.items.filter((q, i) => {
    if (i >= mapOf(w).spots.length) return --q.t > 0;
    if (q.t > 0) { if (!--q.t) { q.kind = W.anything(chance(w.dice++, 23)); q.n = fullCount(q.kind); q.left = W.LIES; } }
    else if (q.left > 0 && !--q.left) empty(w, q);
    return true;
  });
}

export const ridden = (s: Shot) => s.kind === W.S_ROCKET && s.stuck >= 0;
/** A fighter carried by a rocket steers it with left and right. Whatever it hits, both sides pay for it. */
function ride(w: World, s: Shot, full: boolean): boolean {
  const o = w.fighters[s.stuck]; if (!o.active || o.mode !== 'ride') { s.stuck = -1; s.t = Math.min(s.t, W.SHOTS[s.kind].life); return true; }
  const turn = (o.prevInput & Btn.right ? 1 : 0) - (o.prevInput & Btn.left ? 1 : 0), a = Math.atan2(s.vy, s.vx) + turn * W.RIDE.turn * Math.PI / 180;
  const ux = Math.cos(a), uy = Math.sin(a); s.vx = ux * W.RIDE.speed; s.vy = uy * W.RIDE.speed;
  let crash = --s.t <= 0, met: Fighter | undefined;
  for (let n = 0; n < 2 && !crash; n++) {
    s.x += s.vx * DT / 2; s.y += s.vy * DT / 2; const x = s.x + ux * 8, y = s.y + uy * 8;
    mapOf(w).glass.forEach((b, q) => { if (!w.broken[q] && inside(x, y, b, 2)) w.broken[q] = true; });
    met = w.fighters.find((q, j) => j !== s.stuck && canShoot(q) && (j !== s.owner || s.t < W.RIDE.life - 12) && Math.abs(x - q.x) < HALF + 5 && y < q.y + 3 && y > q.y - heightOf(q) - 4);
    // Thin floors and glass let it through; only solid things and fighters stop it
    crash = !!met || x < 2 || x > mapOf(w).w - 2 || y < 0 || y > seaOf(w) || loadHere(w, x, y) >= 0 || mapOf(w).solids.some(b => inside(x, y, b)) || mapOf(w).props.some((_, q) => w.props[q].hp > 0 && inside(x, y, crate(w, q)));
  }
  o.x = Math.max(HALF, Math.min(mapOf(w).w - HALF, s.x)); o.y = s.y + 6; o.vx = s.vx; o.vy = s.vy; o.face = ux >= 0 ? 1 : -1; o.fallFrom = o.y;
  if (!crash) return true;
  if (full) {
    // Out of the wall or floor before falling down
    for (let d = 0; d < 20 && walls(w).some(b => o.x + HALF > b.x && o.x - HALF < b.x + b.w && o.y > b.y && o.y - heightOf(o) < b.y + b.h); d++) { o.y -= Math.abs(uy) > 0.4 ? Math.sign(uy) : 1; o.x -= Math.abs(ux) > 0.4 ? Math.sign(ux) : 0; }
    const x = s.x + ux * 8, y = s.y + uy * 8, close = w.fighters.filter(q => q === met || q !== o && canHit(q) && Math.hypot(q.x - x, middle(q) - y) < W.RIDE.takes && clear(w, s.x, s.y, q.x, middle(q)));
    hurt(w, o, 999, -o.face, { x: 120, y: -200 }); for (const q of close) hurt(w, q, 999, Math.sign(q.x - x) || o.face, { x: 200, y: -220 });
    for (const q of [o, ...close]) q.burn = BLOWN;
  }
  s.owner = -1; burst(w, s, full); return false; // nobody gets the discount for their own rocket
}

/** Returns false when the shot is finished. */
/** Something thrown goes into a passage in the wall and flies on out of the other one. `x` and `y`: a point near its bottom; `from`: where x was before; `half`: how wide it is to each side.
 *  Returns how far it moves and whether it now flies the other way. */
function passage(w: World, from: number, x: number, y: number, half = 0) {
  const all = mapOf(w).hatches, early = Math.max(0, half - 5), into = (h: { x: number; side: number }, at: number) => (at - h.x) * h.side + early; // wide things would touch the back wall first
  const h = all.find(h => into(h, from) <= 0 && into(h, x) > 0 && y > h.y - 34 && y <= h.y + 1); if (!h) return;
  const o = all[h.to]; return { dx: o.x - o.side * early - x, dy: o.y - h.y, turn: h.side === o.side ? -1 : 1 };
}
function stepShot(w: World, s: Shot, full: boolean, pellets: number[]): boolean {
  const k = W.SHOTS[s.kind];
  if (--s.t <= 0) { if (k.blast) burst(w, s, full); return false; }
  if (s.stuck === 8) return true;
  if (s.stuck >= 0) {
    const o = w.fighters[s.stuck]; if (o.active && o.mode !== 'ko') { s.x = o.x + s.ox; s.y = o.y + s.oy; return true; }
    s.stuck = -1; s.vx = s.vy = s.ox = 0;
  }
  s.vy += k.gravity * DT;
  const n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) * DT / 5));
  for (let i = 0; i < n; i++) {
    // Fighters. Grenades roll past them
    if (s.kind !== W.S_FUSE) {
      const j = w.fighters.findIndex((o, j) => { if (j === s.owner || !(s.kind === W.S_TAR ? canHit(o) : canShoot(o))) return false; const at = spot(w, s.owner, j); return Math.abs(s.x - at.x) < HALF + 2 && s.y < at.y && s.y > at.y - at.tall - 1; });
      if (j >= 0) { if (s.kind === W.S_PELLET && s.t > k.life - W.PELLETS.within) pellets[j] += Math.sign(s.vx) || 1; return meet(w, s, j, full); }
    }
    // Crates and drums
    const p = mapOf(w).props.findIndex((_, q) => w.props[q].hp > 0 && q !== s.ox - 1 && inside(s.x, s.y, crate(w, q)));
    if (p >= 0 && !k.bounce) {
      if (s.kind === W.S_TAR) { s.stuck = 8; s.t = W.TAR_FUSE; return true; }
      if (s.kind === W.S_ROCKET) burst(w, s, full);
      else if (full) { damageProp(w, p, k.damage); if (s.kind === W.S_OIL) splash(w, s); }
      return false;
    }
    // Bullets and rockets cut the cables of crane loads
    const cable = k.bounce || s.kind === W.S_TAR || s.kind === W.S_OIL ? -1 : cableHere(w, s.x, s.y);
    if (cable >= 0) { if (s.kind === W.S_ROCKET) burst(w, s, full); else if (full) damageCable(w, cable, k.damage); return false; }
    // Glass breaks and lets the shot through
    mapOf(w).glass.forEach((b, q) => { if (!w.broken[q] && inside(s.x, s.y, b, 2)) w.broken[q] = true; });
    const solid = (x: number, y: number) => mapOf(w).solids.some(b => inside(x, y, b, k.bounce ? 2 : 0)) || loadHere(w, x, y) >= 0 || (!!k.bounce && mapOf(w).props.some((q, e) => !q.drum && w.props[e].hp > 0 && inside(x, y, crate(w, e), 2)));
    const dx = s.vx * DT / n, dy = s.vy * DT / n;
    // Heavy things land on thin floors; bullets go through
    const thin = k.gravity >= 700 && s.vy > 0 && mapOf(w).platforms.some(b => s.x > b.x && s.x < b.x + b.w && s.y <= b.y - 1 && s.y + dy > b.y - 2);
    const hitX = solid(s.x + dx, s.y), hitY = thin || solid(s.x + (hitX ? 0 : dx), s.y + dy);
    if (hitX || hitY) {
      if (!k.bounce) {
        if (s.kind === W.S_TAR) { if (loadHere(w, s.x + dx, s.y + dy) >= 0) { s.vx = 0; s.vy = 0; return true; } s.stuck = 8; s.t = W.TAR_FUSE; return true; }
        if (full && s.kind === W.S_OIL) splash(w, s);
        if (s.kind === W.S_ROCKET) burst(w, s, full);
        return false;
      }
      if (hitX) s.vx *= -k.bounce;
      if (hitY) { s.vy = Math.abs(s.vy) < 45 ? 0 : -s.vy * k.bounce; s.vx *= 0.8; }
    }
    const was = s.x; if (!hitX) s.x += dx; if (!hitY) s.y += dy;
    const way = k.gravity ? passage(w, was, s.x, s.y) : undefined; if (way) { s.x += way.dx; s.y += way.dy; s.vx *= way.turn; } // grenades, tar and oil
  }
  return s.x > -40 && s.x < mapOf(w).w + 40 && s.y < seaOf(w) + 12 && s.y > -400;
}

const burst = (w: World, s: Shot, full: boolean) => { const b = W.SHOTS[s.kind].blast!, up = w.fighters.filter(o => o.active && o.mode !== 'ko'); explode(w, s.id, s.owner, s.x, s.y, b.r, b.damage, full); if (s.kind === W.S_ROCKET) for (const o of up) if ((o.mode as Mode) === 'ko') o.burn = BLOWN; };

/** `up`: how high on the body it hit, 0 at the feet and 1 at the top. */
export const hitDamage = (k: W.ShotKind, up: number) => up > 0.7 ? k.head ?? k.damage : up < 0.36 ? k.legs ?? k.damage : k.damage;

/** A shot touches a fighter. */
function meet(w: World, s: Shot, j: number, full: boolean) {
  const o = w.fighters[j], at = spot(w, s.owner, j), k = W.SHOTS[s.kind], dir = Math.sign(s.vx) || 1;
  if (s.kind === W.S_TAR) { s.stuck = j; s.t = W.TAR_FUSE; s.ox = s.x - at.x; s.oy = s.y - at.y; return true; }
  if (s.kind === W.S_ROCKET && o.mode === 'ride') { burst(w, s, full); return false; }
  if (!full) return false;
  if (s.kind === W.S_ROCKET) { setMode(o, 'ride'); o.sprint = 0; o.crouch = false; o.grounded = false; o.onCargo = 0; s.stuck = j; s.t = W.RIDE.life; return true; }
  if (s.kind === W.S_OIL) { splash(w, s); o.burn = W.BURN_ROLLS; } else { const damage = hitDamage(k, (at.y - s.y) / at.tall), by = w.fighters[s.owner]; if (by && s.owner !== j && !mates(w, s.owner, j)) gaveHit(by, damage); wound(w, o, damage, dir * 3 * Math.min(40, damage)); }
  return false;
}

export function explode(w: World, id: number, owner: number, x: number, y: number, r: number, damage: number, full: boolean) {
  w.booms.push({ id, owner, x, y, r, t: 20 });
  mapOf(w).glass.forEach((b, i) => { if (Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)) < r) w.broken[i] = true; });
  if (!full) return;
  w.fighters.forEach((o, i) => {
    if (!canHit(o)) return;
    const cy = middle(o), d = Math.max(0, Math.hypot(o.x - x, cy - y) - 6); if (d >= r || !clear(w, x, y - 1, o.x, cy)) return;
    const near = 1 - d / r * 0.6, dir = Math.sign(o.x - x) || -o.face;
    hurt(w, o, Math.round(damage * near * (i === owner ? W.SELF_DAMAGE : 1)), dir, { x: 230 * near, y: -260 * near });
  });
  w.loads.forEach((_, i) => { const b = loadAt(w, i); if (b && Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - 14 - y, 0, y - b.y - b.h)) < r) damageCable(w, i, 99); });
  mapOf(w).props.forEach((p, i) => { if (w.props[i].hp > 0 && Math.hypot(w.props[i].x + p.w / 2 - x, w.props[i].y + p.h / 2 - y) < r + 6) damageProp(w, i, 40, true); });
}

export function damageProp(w: World, i: number, amount: number, blast = false) {
  const p = w.props[i], d = mapOf(w).props[i]; if (p.hp <= 0) return;
  p.hp = Math.max(0, p.hp - amount); if (p.hp) return;
  if (d.drum) p.fuse = blast ? W.DRUM.chain : W.DRUM.lit;
  else if (d.loot) drop(w, d.loot, fullCount(d.loot), p.x + d.w / 2, p.y);
}

const touch = (a: Box, b: Box) => a.x + a.w > b.x && a.x < b.x + b.w && a.y + a.h > b.y && a.y < b.y + b.h;
const body = (o: Fighter): Box => ({ x: o.x - HALF, y: o.y - heightOf(o), w: HALF * 2, h: heightOf(o) });
/** What this fighter holds overhead: a crate or drum, or -1. */
export const lifted = (w: World, slot: number) => w.props.findIndex(p => p.go === HELD && p.by === slot + 1);
/** The crate or drum a fighter can lift here: the highest one in reach. */
export function liftable(w: World, f: Fighter, reach: number) {
  let best = -1;
  w.props.forEach((p, i) => {
    const b = crate(w, i), d = (p.x + b.w / 2 - f.x) * f.face; if (p.hp <= 0 || p.go > DROPPED || d < -4 || d > reach + b.w / 2 || Math.abs(p.y + b.h - f.y + 9) > 12) return;
    if (best < 0 || p.y < w.props[best].y - 1) best = i;
  });
  return best;
}
/** Out of a wall it was held against. */
function fit(w: World, i: number) {
  const p = w.props[i]; for (const s of mapOf(w).solids) { const b = crate(w, i); if (touch(b, s)) p.x = b.x + b.w / 2 < s.x + s.w / 2 ? s.x - b.w : s.x + s.w; }
  p.x = Math.max(0, Math.min(mapOf(w).w - mapOf(w).props[i].w, p.x));
}
export function throwProp(w: World, i: number, f: Fighter, up: boolean) {
  const p = w.props[i]; p.go = FLIES; p.vx = f.face * (up ? W.BOX.upX : W.BOX.x); p.vy = up ? W.BOX.upY : W.BOX.y; fit(w, i);
}
/** A kick or punch pushes it along the floor. Only crates break from it. */
export function shove(w: World, i: number, slot: number, dir: number, speed: number) { const p = w.props[i]; if (p.hp <= 0 || p.go > DROPPED) return; p.by = slot + 1; p.go = DROPPED; const heavy = mapOf(w).props[i].drum ? .8 : 1; p.vx = dir * speed * heavy; if (speed > 100) p.vy = Math.min(p.vy, -W.SHOVE.hop * heavy); }
/** Put it on the floor in front. Returns false when there is no room. */
export function putDown(w: World, i: number, f: Fighter) {
  const p = w.props[i], d = mapOf(w).props[i], b = { x: f.x + f.face * (HALF + 1) - (f.face < 0 ? d.w : 0), y: f.y - d.h, w: d.w, h: d.h - 0.1 };
  if (b.x < 0 || b.x + b.w > mapOf(w).w || [...walls(w), ...loads(w)].some(s => touch(b, s))) return false;
  Object.assign(p, { x: b.x, y: f.y - d.h, vx: 0, vy: 0, go: DROPPED }); return true;
}
/** What is held follows its fighter, or falls when they cannot hold it any more. */
export function stepHeld(w: World, only?: Set<number>) {
  w.props.forEach((p, i) => {
    if (p.go !== HELD || (only && !only.has(p.by - 1))) return;
    const f = w.fighters[p.by - 1], d = mapOf(w).props[i];
    if (p.hp <= 0 && !p.fuse) { p.go = RESTS; if (f?.mode === 'hold') setMode(f, 'move'); return; }
    if (!f?.active || f.mode !== 'hold' || f.holding >= 0) { p.go = DROPPED; p.by = 0; p.vx = p.vy = 0; fit(w, i); return; }
    let up = 26; while (up > 8 && walls(w).some(b => touch({ x: f.x - HALF, y: f.y - up - d.h, w: HALF * 2, h: d.h }, b))) up -= 2; // lower under a ceiling
    p.x = f.x - d.w / 2; p.y = f.y - up - d.h; p.vx = p.vy = 0;
  });
}

export function blowDrum(w: World, i: number, owner: number, full: boolean) {
  const p = w.props[i], d = mapOf(w).props[i], x = p.x + d.w / 2; p.hp = p.fuse = 0; p.go = RESTS;
  explode(w, 900000 + i, owner, x, p.y + 10, W.DRUM.r, W.DRUM.damage, full); if (full) for (const o of [-24, -8, 8, 24]) addFire(w, x + o, p.y, W.FIRE_LIFE);
}
/** Browsers predict only what their own fighter threw, and never the damage. */
function stepProps(w: World, only?: Set<number>) {
  const full = !only, m = mapOf(w), solidCrate = (i: number) => !m.props[i].drum && w.props[i].hp > 0 && !w.props[i].go;
  m.props.forEach((d, i) => {
    const p = w.props[i]; if (only && !only.has(p.by - 1)) return;
    if (full && p.fuse && !--p.fuse) { blowDrum(w, i, -1, true); return; }
    if ((p.hp <= 0 && !p.fuse) || p.go === HELD) return;
    const thrown = p.go === FLIES;
    // It broke against something. A drum explodes
    const crash = () => { if (d.drum) blowDrum(w, i, p.by - 1, full); else { if (full) damageProp(w, i, 99); p.hp = 0; p.go = RESTS; } };
    // Anything with nothing under it falls
    p.vy = Math.min(500, p.vy + 900 * DT);
    const n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy) * DT / 5)), fell = p.vy, bottom = p.y + d.h;
    /** A hard hit breaks glass; put down gently, a box stands on it. */
    const smash = (b: Box) => m.glass.forEach((g, q) => { if (!w.broken[q] && touch(b, g)) w.broken[q] = true; }), hard = () => thrown || p.vy > W.SHOVE.glass;
    for (let k = 0; k < n; k++) {
      if (thrown) {
        const was = p.x + d.w / 2; p.x += p.vx * DT / n;
        // The low edge above a doorway pushes it down instead of stopping it
        const edge = m.solids.find(s => touch(crate(w, i), s) && s.y + s.h < p.y + d.h); if (edge) { p.y = edge.y + edge.h; p.vy = Math.max(0, p.vy); }
        const way = passage(w, was, p.x + d.w / 2, p.y + d.h, d.w / 2); if (way) { p.x += way.dx; p.y += way.dy; p.vx *= way.turn; }
        const b = crate(w, i), crates = m.props.flatMap((_, j) => j !== i && solidCrate(j) ? [crate(w, j)] : []);
        smash(b);
        const j = w.fighters.findIndex((o, j) => j !== p.by - 1 && canHit(o) && touch(b, body(o)));
        if (j >= 0) { if (full && !d.drum) hurt(w, w.fighters[j], W.BOX.damage, Math.sign(p.vx) || 1, { x: W.BOX.push, y: W.BOX.lift }); crash(); return; }
        const drum = mapOf(w).props.findIndex((q, j) => j !== i && q.drum && w.props[j].hp > 0 && !w.props[j].go && touch(b, crate(w, j)));
        if (drum >= 0 || b.x < 0 || b.x + b.w > mapOf(w).w || [...mapOf(w).solids, ...crates, ...loads(w)].some(s => touch({ ...b, h: b.h - 0.1 }, s))) { if (full && drum >= 0) damageProp(w, drum, 99); crash(); return; }
      }
      if (!thrown && p.vx) { // pushed: it slides until something is in the way
        const was = p.x; p.x += p.vx * DT / n; const way = passage(w, was + d.w / 2, p.x + d.w / 2, p.y + d.h, d.w / 2); if (way) { p.x += way.dx; p.y += way.dy; p.vx *= way.turn; }
        const b = { ...crate(w, i), h: d.h - .1 }, next = m.props.findIndex((_, j) => j !== i && w.props[j].hp > 0 && w.props[j].go <= DROPPED && touch(b, crate(w, j)) && !touch({ ...b, x: was }, crate(w, j)));
        if (Math.abs(p.vx) > W.SHOVE.hurts) smash(b);
        const o = Math.abs(p.vx) > W.SHOVE.hurts && w.fighters.find((o, j) => j !== p.by - 1 && canHit(o) && touch(b, body(o)));
        if (o) { // kicked against somebody: like a throw, but a drum stays whole
          if (full) hurt(w, o, W.BOX.damage, Math.sign(p.vx), { x: W.BOX.push, y: W.BOX.lift }); p.x = was; p.vx *= -.2; if (full && !d.drum) { damageProp(w, i, W.CRATE_HP / 2); if (p.hp <= 0) { p.go = RESTS; return; } }
        } else if (!way && (b.x < 0 || b.x + b.w > m.w || [...m.solids, ...m.glass.filter((_, q) => !w.broken[q]), ...loads(w)].some(s => touch(b, s)))) { p.x = was; p.vx = 0; }
        else if (next >= 0) { const o = w.props[next]; p.x = was; if (Math.abs(o.vx) < Math.abs(p.vx) * .7) Object.assign(o, { vx: p.vx * .85, go: DROPPED, by: p.by }); p.vx *= .85; } // it pushes the one beside it along
      }
      const low = p.y + d.h, ny = p.y + p.vy * DT / n, over = (b: Box) => p.x + d.w > b.x && p.x < b.x + b.w;
      const roof = p.vy < 0 && mapOf(w).solids.find(b => over(b) && p.y >= b.y + b.h && ny < b.y + b.h); if (roof) { p.y = roof.y + roof.h; p.vy = 0; continue; }
      let floor = Infinity; const land = (b: Box) => { if (b.y < floor && low <= b.y + 0.01 && ny + d.h >= b.y && over(b)) floor = b.y; };
      if (p.vy >= 0 && hard()) smash({ ...crate(w, i), h: ny - p.y + d.h + .5 });
      if (p.vy >= 0) { m.glass.forEach((g, q) => { if (!w.broken[q]) land(g); }); m.solids.forEach(land); m.platforms.forEach(land); m.props.forEach((_, j) => { if (j !== i && (solidCrate(j) || m.props[j].drum && w.props[j].hp > 0 && !w.props[j].go)) land(crate(w, j)); }); }
      p.y = floor < Infinity ? floor - d.h : ny; if (floor === Infinity) continue;
      if (thrown && d.drum) { crash(); return; }
      if (thrown) { p.vx *= W.SHOVE.lands; p.go = DROPPED; }
      if (p.vy > W.SHOVE.soft) { p.vy *= -W.SHOVE.bounce; p.vx *= .8; continue; } // it bounces
      p.vy = 0; p.vx = Math.sign(p.vx) * Math.max(0, Math.abs(p.vx) - W.SHOVE.grip * DT);
      if (p.go && !p.vx && !w.fighters.some(o => o.active && touch(crate(w, i), { ...body(o), y: o.y - 25, h: 25 }))) p.go = RESTS;
      break;
    }
    if (p.y > seaOf(w)) { p.hp = p.fuse = 0; p.go = RESTS; return; }
    // Falling on somebody's head: from a stack that lost its lowest crate, or over an edge
    if (full && !thrown && fell > 90) for (const o of w.fighters) if (canHit(o) && Math.abs(o.x - p.x - d.w / 2) < HALF + d.w / 2 && p.y + d.h > o.y - heightOf(o) && p.y < o.y - 6 && (!p.go || bottom <= o.y - heightOf(o) + 2)) {
      hurt(w, o, W.BOX.damage, o.x < p.x + d.w / 2 ? -1 : 1, { x: 60, y: -80 }); if (d.drum) { p.vy = -90; p.go = DROPPED; } else { damageProp(w, i, 99); p.go = RESTS; } return;
    }
  });
}

/** Burning fuel in the air: quick at first, slowed down by the air, then it falls and slides a little over the ground. */
export interface Drop { x: number; y: number; vx: number; vy: number; /** Ticks since it left the gun, and since it touched the ground. */ t: number; low: number }
/** `met`: which fighters and drums it touched already. Only the `first` of a shot takes health. */
export interface Fuel extends Drop { owner: number; first: boolean; met: number }
export const spurt = (x: number, y: number, [ux, uy]: number[], speed: number): Drop => ({ x, y, vx: ux * speed, vy: uy * speed, t: 0, low: 0 });
/** What a drop touched in this tick. `on` as in Fire. */
export interface Landing { on: number; x: number; y: number; /** It is used up. */ over: boolean }
/** One tick of a drop. Changes only the drop, so that browsers can show the same flight. */
export function flyDrop(w: World, p: Drop): Landing | undefined {
  const { solids, platforms, props, w: width } = mapOf(w), slow = Math.exp(-W.FUEL.air * DT), n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vy) * DT / 3)); p.t++; let stands = false;
  p.vx *= slow; p.vy = (p.vy + W.FUEL.gravity * DT) * slow; let landing: Landing | undefined;
  for (let k = 0; k < n; k++) {
    const x = p.x, y = p.y; p.x += p.vx * DT / n; if (passage(w, x, p.x, y)) { p.x = x; p.vx = 0; } // fire does not go through a passage: it runs down the door and burns at its foot
    if (p.x < 0 || p.x > width) return { on: 0, x, y: 1e4, over: true };
    if (solids.some(b => inside(p.x, y, b))) { p.x = x; p.vx = 0; } // runs down the wall
    p.y += p.vy * DT / n; if (p.y > seaOf(w)) return { on: 0, x: p.x, y: 1e4, over: true };
    const floor = solids.find(b => inside(p.x, p.y, b)) ?? (p.vy > 0 ? platforms.find(b => inside(p.x, p.y, b) && y <= b.y + 1) : undefined);
    if (floor) { if (p.vy > 0) { p.y = floor.y; stands = true; if (!p.low) landing = { on: 0, x: p.x, y: floor.y, over: false }; } else p.y = y; p.vy = 0; } // it only burns on top of something, never on a ceiling
    const load = loadHere(w, p.x, p.y); if (load >= 0) { const b = loadAt(w, load)!; if (y <= b.y + 4) return { on: -1 - load, x: p.x, y: b.y, over: true }; if (y >= b.y + b.h - 1) { p.y = y; p.vy = Math.max(0, p.vy); } else { p.x = p.x < b.x + b.w / 2 ? b.x - 1 : b.x + b.w + 1; p.vx = 0; } }
    const c = props.findIndex((q, i) => !q.drum && w.props[i].hp > 0 && inside(p.x, p.y, crate(w, i))); if (c >= 0) return { on: c + 1, x: p.x, y: p.y, over: true };
  }
  p.low = stands ? p.low + 1 : 0; // over an edge it falls again
  if (p.low > 1 && Math.abs(p.vx) < 14 || p.low > 50 || p.t > 600) return { on: 0, x: p.x, y: p.y, over: true };
  return landing;
}
/** The rules for burning fuel: it hurts and lights whoever it meets, and what it lands on. */
function stepFuel(w: World) {
  const { glass, platforms, props } = mapOf(w);
  w.fuel = w.fuel.filter(p => {
    const { x, y } = p, landing = flyDrop(w, p), jumped = Math.hypot(p.x - x, p.y - y) > 40, r = Math.min(9, 3 + p.t * .5), x0 = Math.min(jumped ? p.x : x, p.x) - r, x1 = Math.max(jumped ? p.x : x, p.x) + r, y0 = Math.min(jumped ? p.y : y, p.y) - r, y1 = Math.max(jumped ? p.y : y, p.y) + r;
    glass.forEach((b, q) => { if (!w.broken[q] && x1 - r > b.x - 2 && x0 + r < b.x + b.w + 2 && y1 - r > b.y - 2 && y0 + r < b.y + b.h + 2) w.broken[q] = true; });
    w.fighters.forEach((o, j) => { if (j === p.owner || p.met & 1 << j || !canShoot(o)) return; const at = spot(w, p.owner, j); if (at.x + HALF < x0 || at.x - HALF > x1 || at.y < y0 || at.y - at.tall > y1) return; p.met |= 1 << j; o.burn = W.BURN_ROLLS; if (p.first) wound(w, o, W.FUEL.damage, Math.sign(p.vx) * 10); });
    w.fighters.forEach((o, j) => { if (o.mode === 'ko' && o.x + HALF > x0 && o.x - HALF < x1 && o.y > y0 && o.y - heightOf(o) < y1) char(w, j); });
    props.forEach((d, i) => { if (d.drum && w.props[i].hp > 0 && !(p.met & 256 << i) && x1 > w.props[i].x && x0 < w.props[i].x + d.w && y1 > w.props[i].y && y0 < w.props[i].y + d.h) { p.met |= 256 << i; damageProp(w, i, 1); } });
    const thin = platforms.find(b => p.vy < 0 && !jumped && p.x > b.x && p.x < b.x + b.w && y0 + r < b.y + b.h && y1 - r > b.y); if (thin) flame(w, p.x, thin.y, W.FIRE_LIFE); // from below through a thin floor, which burns on top
    if (landing && landing.y < 9999) { if (landing.on > 0) ignite(w, landing.on - 1); else flame(w, landing.x, landing.y, W.FIRE_LIFE, landing.on); }
    else if (p.low && p.low % 9 === 0) flame(w, p.x, p.y, W.FIRE_LIFE); // a trail where it slides
    return !landing?.over;
  });
}
/** A crate catches fire. A fuel drum starts to burn, and a moment later it explodes. */
function ignite(w: World, i: number) {
  const p = w.props[i], d = mapOf(w).props[i]; if (p.hp <= 0) return;
  if (d.drum) { p.hp = 0; p.fuse = W.DRUM.burns; } else flame(w, p.x + d.w / 2, p.y, W.FIRE_LIFE, i + 1);
}
/** Start a fire right here, or keep the one already here going. */
function flame(w: World, x: number, y: number, t: number, on = 0) {
  const near = w.fires.find(f => (f.on ?? 0) === on && Math.abs(f.x - x) < 7 && Math.abs(f.y - y) < 5);
  if (near) { near.t = Math.max(near.t, t); return; }
  if (w.fires.length >= W.MAX_FIRES) w.fires.shift();
  w.fires.push({ x, y, t, on });
}
/** Put a flame on the floor below a point. */
export function addFire(w: World, x: number, y: number, t: number) {
  const floor = Math.min(...[...mapOf(w).solids, ...mapOf(w).platforms].filter(b => x >= b.x && x <= b.x + b.w && b.y >= y - 6 && b.y < y + 70).map(b => b.y));
  if (!Number.isFinite(floor)) return;
  flame(w, x, floor, t);
}
function splash(w: World, s: Shot) { for (const o of [-30, -18, -6, 6, 18, 30]) if (clear(w, s.x, s.y - 3, s.x + o, s.y - 3)) addFire(w, s.x + o, s.y - 4, W.FIRE_LIFE); }

/** Body against body, or one has a grip on the other. */
const touching = (w: World, f: Fighter, i: number, o: Fighter, j: number) => [f.carrying, f.holding].includes(j) || [o.carrying, o.holding].includes(i)
  || Math.abs(f.x - o.x) < W.TOUCH && f.y > o.y - heightOf(o) && o.y > f.y - heightOf(f) && clear(w, f.x, f.y - 6, o.x, o.y - 6);

function stepFires(w: World) {
  const fell: Fire[] = [];
  for (const q of w.fires) {
    q.t--;
    const load = q.on && q.on < 0 ? loadAt(w, -1 - q.on) : undefined;
    if (load) { q.x += load.x - loadAt(w, -1 - q.on!, w.tick - 1)!.x; q.y += load.y - loadAt(w, -1 - q.on!, w.tick - 1)!.y; q.y = Math.min(Math.max(q.y, load.y), load.y + load.h); }
    else if (q.on && q.on > 0) { const p = w.props[q.on - 1]; if (p.hp > 0) { q.x = p.x + mapOf(w).props[q.on - 1].w / 2; q.y = p.y; } else { fell.push({ ...q }); q.t = 0; continue; } }
    for (const o of w.fighters) if (canHit(o) && Math.abs(o.x - q.x) < 9 && o.y > q.y - 10 && o.y - heightOf(o) < q.y) o.burn = W.BURN_ROLLS;
    w.fighters.forEach((o, j) => { if (o.mode === 'ko' && Math.abs(o.x - q.x) < 11 && o.y > q.y - 10 && o.y - heightOf(o) < q.y) char(w, j); });
    if (w.tick % 10 === 0) mapOf(w).props.forEach((d, i) => { if (w.props[i].hp > 0 && Math.abs(w.props[i].x + d.w / 2 - q.x) < d.w / 2 + 6 && (q.on === i + 1 || Math.abs(w.props[i].y + d.h - q.y) < 8)) { damageProp(w, i, 2); if (!d.drum && !w.props[i].hp) addFire(w, w.props[i].x + d.w / 2, q.y - 2, W.FIRE_LIFE); } });
  }
  w.fires = w.fires.filter(q => q.t > 0);
  for (const q of fell) addFire(w, q.x, q.y, q.t); // its crate is gone
  // Whoever touches a burning fighter burns too. Only those already on fire pass it on, so it goes one step a tick
  const lit = w.fighters.map(f => f.active && f.burn > 0 && f.mode !== 'ko' && !f.safeT);
  w.fighters.forEach((o, j) => { if (!o.burn && canHit(o) && w.fighters.some((f, i) => i !== j && lit[i] && touching(w, f, i, o, j))) o.burn = W.BURN_ROLLS; });
  w.fighters.forEach((o, j) => { if (o.mode === 'ko' && !o.burn && w.fighters.some((f, i) => i !== j && lit[i] && touching(w, f, i, o, j))) char(w, j); });
  // and so does any crate or drum they touch or carry
  w.fighters.forEach((o, j) => { if (lit[j]) mapOf(w).props.forEach((d, i) => { const p = w.props[i]; if (p.hp > 0 && (p.go === HELD ? p.by === j + 1 : Math.abs(p.x + d.w / 2 - o.x) < HALF + d.w / 2 + 3 && o.y > p.y - 2 && o.y - heightOf(o) < p.y + d.h + 2)) ignite(w, i); }); });
  for (const o of w.fighters) if (o.active && o.burn) {
    if (o.mode === 'ko') o.burn = Math.min(o.burn, -1); // died on fire: only for the eye from now on
    else if (w.tick % W.BURN_EVERY === 0) wound(w, o, 1, 0); // until they have rolled enough, see smother
  }
}

/** Leave something on the floor below. */
export function drop(w: World, kind: number, n: number, x: number, y: number) {
  const floor = Math.min(...[...mapOf(w).solids, ...mapOf(w).platforms].filter(b => x >= b.x && x <= b.x + b.w && b.y >= y - 2).map(b => b.y));
  if (n > 0 && Number.isFinite(floor)) w.items.push({ kind, x, y: floor, n, t: W.LIES, left: 0 });
}
/** The nearest thing lying within reach, with no wall in between. -1 when there is none. */
export function itemNear(w: World, x: number, y: number, reach: number, ok: (q: Item) => unknown = () => true) {
  let best = reach, found = -1;
  w.items.forEach((q, i) => { const d = Math.abs(q.x - x); if (d < best && (i >= mapOf(w).spots.length || !q.t) && Math.abs(q.y - y) < 8 && ok(q) && (d < 11 || clear(w, x, y - 6, q.x, q.y - 6))) { best = d; found = i; } });
  return found;
}
/** Take what lies here. `free`: only what we have nothing of, which happens by walking over it. Otherwise it takes
 *  crouch and attack, and replaces what we hold. Returns false when there is nothing to take. */
export function pickUp(w: World, f: Fighter, full: boolean, free = false) {
  const i = itemNear(w, f.x, f.y, free ? 11 : W.TAKE_REACH, q => free ? !has(f, q.kind) : wants(f, q));
  if (i < 0) return false;
  if (!full) return true; // the server decides; until then only skip the attack
  const q = w.items[i], got = { ...q };
  if (i >= mapOf(w).spots.length) w.items.splice(i, 1);
  else empty(w, q);
  take(f, got); return true;
}
const has = (f: Fighter, kind: number) => kind <= W.LAST_GUN ? f.gun : kind <= W.LAST_CAN ? f.cans : W.AID[kind] ? +(f.health >= 100) : f.tool;
/** Not if we already have as many as we can carry. Healing can always be taken, even only to keep it from the others. */
const wants = (f: Fighter, q: Item) => !!W.AID[q.kind] || (q.kind <= W.LAST_GUN ? (f.gun === W.MINIGUN ? Infinity : q.kind === f.gun ? f.ammo : 0) : q.kind <= W.LAST_CAN ? (q.kind - W.LAST_GUN === f.can ? f.cans : 0) : f.tool) < fullCount(q.kind);
function take(f: Fighter, q: Item) {
  if (W.AID[q.kind]) { f.health = Math.min(100, f.health + W.AID[q.kind].heal); return; }
  const add = (have: number) => Math.min(fullCount(q.kind), have + q.n);
  if (q.kind <= W.LAST_GUN) {
    if (q.kind === f.gun) { f.ammo = add(f.ammo); return; }
    f.gun = q.kind; f.ammo = q.n; f.coolT = 12; f.aimT = 0;
  } else if (q.kind <= W.LAST_CAN) {
    const can = q.kind - W.LAST_GUN; if (can === f.can) { f.cans = add(f.cans); return; }
    f.can = can; f.cans = q.n;
  } else f.tool = add(f.tool);
}
