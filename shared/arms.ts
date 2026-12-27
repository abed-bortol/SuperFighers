// Bullets, bombs, fire, pickups and breakable things.
import { GLASS, PLATFORMS, PROPS, ROOM, SOLIDS, SPOTS, cargo, type Box } from './map.ts';
import { Btn, DT, HALF, heightOf, hurt, setMode, wound, type Fighter, type Mode, type World } from './sim.ts';
import * as W from './weapons.ts';

export interface Shot { id: number; owner: number; kind: number; x: number; y: number; vx: number; vy: number; t: number;
  /** -1 flying, 0-7 on that fighter, 8 on a wall. */
  stuck: number;
  /** Where it sits on that fighter. In flight, ox is 1 + the drum it was fired in front of, which it ignores. */
  ox: number; oy: number }
export interface Fire { x: number; y: number; t: number;
  /** What it burns on when that can move: 1 + a crate, or -1 for the crane load. */
  on?: number }
/** The first SPOTS.length items return after a while (t = time until then); the rest were dropped and vanish. */
export interface Item { kind: number; x: number; y: number; n: number; t: number; turn: number }
export interface Prop { y: number; vy: number; hp: number; /** Above 0: a drum about to explode. */ fuse: number }
export interface Boom { id: number; owner: number; x: number; y: number; r: number; t: number }
export interface Room { broken: boolean[]; shots: Shot[]; fires: Fire[]; items: Item[]; props: Prop[]; booms: Boom[] }

export const fullCount = (kind: number) => kind <= W.LAST_GUN ? W.GUNS[kind]!.ammo : kind <= W.LAST_CAN ? W.CANS[kind - W.LAST_GUN]!.count : W.AID[kind] ? 1 : W.WRENCH.hits;
export const freshRoom = (): Room => ({
  broken: GLASS.map(() => false), shots: [], fires: [], booms: [],
  items: SPOTS.map(s => ({ kind: s.kinds[0], x: s.x, y: s.y, n: fullCount(s.kinds[0]), t: 0, turn: 0 })),
  props: PROPS.map(p => ({ y: p.y, vy: 0, hp: p.drum ? W.DRUM.hp : W.CRATE_HP, fuse: 0 })),
});

const crate = (w: World, i: number): Box => ({ ...PROPS[i], y: w.props[i].y });
export const walls = (w: World): Box[] => [...SOLIDS, ...GLASS.filter((_, i) => !w.broken[i]), ...PROPS.flatMap((p, i) => !p.drum && w.props[i].hp > 0 ? [crate(w, i)] : [])];
const inside = (x: number, y: number, b: Box, pad = 0) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
const DODGE: Mode[] = ['roll', 'tuck', 'down', 'ko'];
const canHit = (o: Fighter) => o.active && !o.safeT && !DODGE.includes(o.mode);
const middle = (o: Fighter) => o.y - heightOf(o) / 2;
/** Nothing solid between two points. */
function clear(x0: number, y0: number, x1: number, y1: number) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (SOLIDS.some(b => inside(x, y, b))) return false; }
  return true;
}
/** The same "random" number in the browser and on the server. */
export function chance(a: number, b: number) { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }

export const muzzleY = (f: Fighter) => f.y - (f.crouch ? 8 : 16);

export const throwSpeed = (seconds: number) => W.TOSS.min + (W.TOSS.max - W.TOSS.min) * Math.min(1, seconds / W.TOSS.charge);

/** Fire the gun in hand. `full` is false while a browser only predicts. */
export function shoot(w: World, f: Fighter, i: number, full: boolean) {
  const g = W.GUNS[f.gun], paid = !!g?.use && f.burst < g.burst!; if (!g || (f.ammo <= 0 && !paid) || f.coolT) return;
  if (!paid) f.ammo = Math.max(0, f.ammo - (g.use ?? 1)); f.shotN++; f.coolT = g.cool;
  f.aimT = W.AIM_KEEP + (g.cool < W.AIM_KEEP ? 0 : g.cool); // slow guns: counted from when they can fire again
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
  // Flamethrower: everything close in front
  const wide = Math.cos(W.FLAME.angle * Math.PI / 180);
  const reach = (x: number, yy: number, size: number) => { const dx = x - f.x, dy = yy - y, d = Math.hypot(dx, dy); return d < W.FLAME.range + size && (d < 14 ? dx * ux + dy * uy > -4 : (dx * ux + dy * uy) / d > wide - size / d * 0.5) && clear(f.x, y, x, yy); };
  w.fighters.forEach((o, j) => { if (j !== i && canHit(o) && reach(o.x, middle(o), 8)) { wound(w, o, W.FLAME.damage, ux * 10); o.burn = W.BURN_ROLLS; } });
  PROPS.forEach((p, k) => { if (reach(p.x + p.w / 2, w.props[k].y + p.h / 2, 8)) damageProp(w, k, 2); });
  // Everything the flame touches catches fire: floors, walls, crates and the crane load
  for (const off of [-1, -0.5, 0.5, 1]) { const [vx, vy] = way(f.aim + off * W.FLAME.angle); lick(w, f.x, y, vx, vy, W.FLAME.range); }
  const far = lick(w, f.x, y, ux, uy, W.FLAME.range);
  for (let d = 24; d <= far; d += 8) lick(w, f.x + ux * d, y + uy * d, 0, 1, 22); // and it drips on what is just below
}

/** Throw what is in the other hand, at the angle aimed. Holding the button longer throws further. */
export function toss(w: World, f: Fighter, i: number, seconds: number) {
  if (!f.cans) return;
  const v = throwSpeed(seconds), a = f.aim * Math.PI / 180;
  f.shotN++; add(w, f, i, W.S_FUSE + f.can - 1, f.x, muzzleY(f) - 3, Math.cos(a) * v * f.face + f.vx * 0.5, -Math.sin(a) * v);
  if (!--f.cans) f.can = 0;
}
function add(w: World, f: Fighter, owner: number, kind: number, x: number, y: number, vx: number, vy: number) {
  const drum = PROPS.findIndex((p, q) => p.drum && w.props[q].hp > 0 && inside(x, y, crate(w, q), 1));
  w.shots.push({ id: owner * 100000 + f.shotN % 100000, owner, kind, x, y, vx, vy, t: W.SHOTS[kind].life, stuck: -1, ox: drum + 1, oy: 0 });
}

/** One tick for everything that is not a fighter. */
export function stepArms(w: World, only?: Set<number>) {
  const full = !only, pellets = w.fighters.map(() => 0);
  // A rocket with someone on it moves with that fighter's keys, any other shot belongs to whoever fired it
  w.shots = w.shots.filter(s => (only && !only.has(ridden(s) ? s.stuck : s.owner)) || (ridden(s) ? ride(w, s, full) : stepShot(w, s, full, pellets)));
  if (!full) return;
  pellets.forEach((n, i) => { const o = w.fighters[i]; if (n && Math.abs(n) >= W.PELLETS.knock && o.mode !== 'ko') hurt(w, o, 0, Math.sign(n), { x: 200, y: -150 }); });
  for (const b of w.booms) b.t--; w.booms = w.booms.filter(b => b.t > 0);
  stepProps(w); stepFires(w);
  for (const f of w.fighters) if (f.active && f.mode === 'ko' && f.gun > 1) { drop(w, f.gun, f.ammo, f.x, f.y - 2); f.gun = 0; f.ammo = 0; }
  for (const f of w.fighters) if (f.active && f.mode === 'move' && f.grounded) pickUp(w, f, true, true);
  // What lay on glass falls once the glass is gone
  for (const q of w.items) {
    const floor = Math.min(...[...SOLIDS, ...PLATFORMS, ...GLASS.filter((_, i) => !w.broken[i])].filter(b => q.x >= b.x && q.x <= b.x + b.w && b.y >= q.y - 0.5).map(b => b.y));
    if (Number.isFinite(floor)) q.y = Math.min(floor, q.y + 4);
  }
  w.items = w.items.filter((q, i) => { if (q.t > 0) q.t--; return i < SPOTS.length || q.t > 0; });
}

export const ridden = (s: Shot) => s.kind === W.S_ROCKET && s.stuck >= 0;
/** A fighter carried by a rocket steers it with left and right. Whatever it hits, both sides pay for it. */
function ride(w: World, s: Shot, full: boolean): boolean {
  const o = w.fighters[s.stuck]; if (!o.active || o.mode !== 'ride') { s.stuck = -1; s.t = Math.min(s.t, W.SHOTS[s.kind].life); return true; }
  const turn = (o.prevInput & Btn.right ? 1 : 0) - (o.prevInput & Btn.left ? 1 : 0), a = Math.atan2(s.vy, s.vx) + turn * W.RIDE.turn * Math.PI / 180;
  const ux = Math.cos(a), uy = Math.sin(a), load = cargo(w.tick); s.vx = ux * W.RIDE.speed; s.vy = uy * W.RIDE.speed;
  let crash = --s.t <= 0, met: Fighter | undefined;
  for (let n = 0; n < 2 && !crash; n++) {
    s.x += s.vx * DT / 2; s.y += s.vy * DT / 2; const x = s.x + ux * 8, y = s.y + uy * 8;
    GLASS.forEach((b, q) => { if (!w.broken[q] && inside(x, y, b, 2)) w.broken[q] = true; });
    met = w.fighters.find((q, j) => j !== s.stuck && canHit(q) && (j !== s.owner || s.t < W.RIDE.life - 12) && Math.abs(x - q.x) < HALF + 5 && y < q.y + 3 && y > q.y - heightOf(q) - 4);
    // Thin floors and glass let it through; only solid things and fighters stop it
    crash = !!met || x < 2 || x > ROOM.w - 2 || y < 0 || y > ROOM.sea || inside(x, y, load) || SOLIDS.some(b => inside(x, y, b)) || PROPS.some((_, q) => w.props[q].hp > 0 && inside(x, y, crate(w, q)));
  }
  o.x = Math.max(HALF, Math.min(ROOM.w - HALF, s.x)); o.y = s.y + 6; o.vx = s.vx; o.vy = s.vy; o.face = ux >= 0 ? 1 : -1; o.fallFrom = o.y;
  if (!crash) return true;
  if (full) {
    // Out of the wall or floor before falling down
    for (let d = 0; d < 20 && walls(w).some(b => o.x + HALF > b.x && o.x - HALF < b.x + b.w && o.y > b.y && o.y - heightOf(o) < b.y + b.h); d++) { o.y -= Math.abs(uy) > 0.4 ? Math.sign(uy) : 1; o.x -= Math.abs(ux) > 0.4 ? Math.sign(ux) : 0; }
    const x = s.x + ux * 8, y = s.y + uy * 8, close = w.fighters.filter(q => q === met || q !== o && canHit(q) && Math.hypot(q.x - x, middle(q) - y) < W.RIDE.takes && clear(s.x, s.y, q.x, middle(q)));
    hurt(w, o, 999, -o.face, { x: 120, y: -200 }); for (const q of close) hurt(w, q, 999, Math.sign(q.x - x) || o.face, { x: 200, y: -220 });
  }
  s.owner = -1; burst(w, s, full); return false; // nobody gets the discount for their own rocket
}

/** Returns false when the shot is finished. */
function stepShot(w: World, s: Shot, full: boolean, pellets: number[]): boolean {
  const k = W.SHOTS[s.kind];
  if (--s.t <= 0) { if (k.blast) burst(w, s, full); return false; }
  if (s.stuck === 8) return true;
  if (s.stuck >= 0) {
    const o = w.fighters[s.stuck]; if (o.active && o.mode !== 'ko') { s.x = o.x + s.ox; s.y = o.y + s.oy; return true; }
    s.stuck = -1; s.vx = s.vy = s.ox = 0;
  }
  s.vy += k.gravity * DT;
  const n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) * DT / 5)), load = cargo(w.tick);
  for (let i = 0; i < n; i++) {
    // Fighters. Grenades roll past them
    if (s.kind !== W.S_FUSE) {
      const j = w.fighters.findIndex((o, j) => j !== s.owner && canHit(o) && Math.abs(s.x - o.x) < HALF + 2 && s.y < o.y && s.y > o.y - heightOf(o) - 1);
      if (j >= 0) { if (s.kind === W.S_PELLET && s.t > k.life - W.PELLETS.within) pellets[j] += Math.sign(s.vx) || 1; return meet(w, s, j, full); }
    }
    // Crates and drums
    const p = PROPS.findIndex((_, q) => w.props[q].hp > 0 && q !== s.ox - 1 && inside(s.x, s.y, crate(w, q)));
    if (p >= 0 && !k.bounce) {
      if (s.kind === W.S_TAR) { s.stuck = 8; s.t = W.TAR_FUSE; return true; }
      if (s.kind === W.S_ROCKET) burst(w, s, full);
      else if (full) { damageProp(w, p, k.damage); if (s.kind === W.S_OIL) splash(w, s); }
      return false;
    }
    // Glass breaks and lets the shot through
    GLASS.forEach((b, q) => { if (!w.broken[q] && inside(s.x, s.y, b, 2)) w.broken[q] = true; });
    const solid = (x: number, y: number) => SOLIDS.some(b => inside(x, y, b, k.bounce ? 2 : 0)) || inside(x, y, load) || (!!k.bounce && PROPS.some((q, e) => !q.drum && w.props[e].hp > 0 && inside(x, y, crate(w, e), 2)));
    const dx = s.vx * DT / n, dy = s.vy * DT / n;
    // Heavy things land on thin floors; bullets go through
    const thin = k.gravity >= 700 && s.vy > 0 && PLATFORMS.some(b => s.x > b.x && s.x < b.x + b.w && s.y <= b.y - 1 && s.y + dy > b.y - 2);
    const hitX = solid(s.x + dx, s.y), hitY = thin || solid(s.x + (hitX ? 0 : dx), s.y + dy);
    if (hitX || hitY) {
      if (!k.bounce) {
        if (s.kind === W.S_TAR) { if (inside(s.x + dx, s.y + dy, load)) { s.vx = 0; s.vy = 0; return true; } s.stuck = 8; s.t = W.TAR_FUSE; return true; }
        if (full && s.kind === W.S_OIL) splash(w, s);
        if (s.kind === W.S_ROCKET) burst(w, s, full);
        return false;
      }
      if (hitX) s.vx *= -k.bounce;
      if (hitY) { s.vy = Math.abs(s.vy) < 45 ? 0 : -s.vy * k.bounce; s.vx *= 0.8; }
    }
    if (!hitX) s.x += dx; if (!hitY) s.y += dy;
  }
  return s.x > -40 && s.x < ROOM.w + 40 && s.y < ROOM.sea + 12 && s.y > -400;
}

const burst = (w: World, s: Shot, full: boolean) => { const b = W.SHOTS[s.kind].blast!; explode(w, s.id, s.owner, s.x, s.y, b.r, b.damage, full); };

/** `up`: how high on the body it hit, 0 at the feet and 1 at the top. */
export const hitDamage = (k: W.ShotKind, up: number) => up > 0.7 ? k.head ?? k.damage : up < 0.36 ? k.legs ?? k.damage : k.damage;

/** A shot touches a fighter. */
function meet(w: World, s: Shot, j: number, full: boolean) {
  const o = w.fighters[j], k = W.SHOTS[s.kind], dir = Math.sign(s.vx) || 1;
  if (s.kind === W.S_TAR) { s.stuck = j; s.t = W.TAR_FUSE; s.ox = s.x - o.x; s.oy = s.y - o.y; return true; }
  if (s.kind === W.S_ROCKET && o.mode === 'ride') { burst(w, s, full); return false; }
  if (!full) return false;
  if (s.kind === W.S_ROCKET) { setMode(o, 'ride'); o.sprint = 0; o.crouch = false; o.grounded = false; o.onCargo = false; s.stuck = j; s.t = W.RIDE.life; return true; }
  if (s.kind === W.S_OIL) { splash(w, s); o.burn = W.BURN_ROLLS; } else { const damage = hitDamage(k, (o.y - s.y) / heightOf(o)); wound(w, o, damage, dir * 3 * Math.min(40, damage)); }
  return false;
}

export function explode(w: World, id: number, owner: number, x: number, y: number, r: number, damage: number, full: boolean) {
  w.booms.push({ id, owner, x, y, r, t: 20 });
  GLASS.forEach((b, i) => { if (Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)) < r) w.broken[i] = true; });
  if (!full) return;
  w.fighters.forEach((o, i) => {
    if (!canHit(o)) return;
    const cy = middle(o), d = Math.max(0, Math.hypot(o.x - x, cy - y) - 6); if (d >= r || !clear(x, y - 1, o.x, cy)) return;
    const near = 1 - d / r * 0.6, dir = Math.sign(o.x - x) || -o.face;
    hurt(w, o, Math.round(damage * near * (i === owner ? W.SELF_DAMAGE : 1)), dir, { x: 230 * near, y: -260 * near });
  });
  PROPS.forEach((p, i) => { if (w.props[i].hp > 0 && Math.hypot(p.x + p.w / 2 - x, w.props[i].y + p.h / 2 - y) < r + 6) damageProp(w, i, 40, true); });
}

export function damageProp(w: World, i: number, amount: number, blast = false) {
  const p = w.props[i], d = PROPS[i]; if (p.hp <= 0) return;
  p.hp = Math.max(0, p.hp - amount); if (p.hp) return;
  if (d.drum) p.fuse = blast ? W.DRUM.chain : W.DRUM.lit;
  else if (d.loot) drop(w, d.loot, fullCount(d.loot), d.x + d.w / 2, p.y);
}

function stepProps(w: World) {
  PROPS.forEach((d, i) => {
    const p = w.props[i];
    if (d.drum) { if (p.fuse && !--p.fuse) { const x = d.x + d.w / 2; explode(w, 900000 + i, -1, x, p.y + 10, W.DRUM.r, W.DRUM.damage, true); for (const o of [-24, -8, 8, 24]) addFire(w, x + o, p.y, W.FIRE_LIFE); } return; }
    if (p.hp <= 0) return;
    // A crate with nothing under it falls, and hurts whoever is below
    p.vy = Math.min(500, p.vy + 900 * DT); const low = p.y + d.h, ny = p.y + p.vy * DT;
    const floor = [...SOLIDS, ...PLATFORMS, ...PROPS.flatMap((q, j) => j !== i && !q.drum && w.props[j].hp > 0 ? [crate(w, j)] : [])].find(b => d.x + d.w > b.x && d.x < b.x + b.w && low <= b.y + 0.01 && ny + d.h >= b.y);
    if (floor) { p.y = floor.y - d.h; p.vy = 0; } else p.y = ny;
    if (p.y > ROOM.sea) { p.hp = 0; return; }
    if (p.vy > 90) for (const o of w.fighters) if (canHit(o) && Math.abs(o.x - d.x - d.w / 2) < HALF + d.w / 2 && p.y + d.h > o.y - heightOf(o) && p.y < o.y - 6) { hurt(w, o, 14, o.x < d.x + d.w / 2 ? -1 : 1, { x: 60, y: -80 }); damageProp(w, i, 99); return; }
  });
}

/** Follow a flame until something solid stops it, and set alight what it touches. Returns how far it got. */
function lick(w: World, x0: number, y0: number, ux: number, uy: number, range: number) {
  const load = cargo(w.tick);
  for (let d = 2, px = x0, py = y0; d <= range; d += 2) {
    const x = x0 + ux * d, y = y0 + uy * d; if (x < 0 || x > ROOM.w) return d;
    // On top when it came from above, otherwise on the side it reached
    const light = (b: Box, on = 0) => { const top = py <= b.y; flame(w, top ? x : px, top ? b.y : py, W.FIRE_LIFE, on); return d; };
    GLASS.forEach((b, q) => { if (!w.broken[q] && inside(x, y, b, 2)) w.broken[q] = true; });
    const s = SOLIDS.find(b => inside(x, y, b)); if (s) return light(s);
    if (inside(x, y, load)) return light(load, -1);
    const c = PROPS.findIndex((p, q) => !p.drum && w.props[q].hp > 0 && inside(x, y, crate(w, q)));
    if (c >= 0) { flame(w, PROPS[c].x + PROPS[c].w / 2, w.props[c].y, W.FIRE_LIFE, c + 1); return d; }
    const thin = PLATFORMS.find(b => inside(x, y, b)); if (thin) flame(w, x, thin.y, W.FIRE_LIFE); // through thin floors, which burn on top
    px = x; py = y;
  }
  return range;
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
  const floor = Math.min(...[...SOLIDS, ...PLATFORMS].filter(b => x >= b.x && x <= b.x + b.w && b.y >= y - 6 && b.y < y + 70).map(b => b.y));
  if (!Number.isFinite(floor)) return;
  flame(w, x, floor, t);
}
function splash(w: World, s: Shot) { for (const o of [-30, -18, -6, 6, 18, 30]) if (clear(s.x, s.y - 3, s.x + o, s.y - 3)) addFire(w, s.x + o, s.y - 4, W.FIRE_LIFE); }

function stepFires(w: World) {
  const load = cargo(w.tick), moved = load.x - cargo(w.tick - 1).x, fell: Fire[] = [];
  for (const q of w.fires) {
    q.t--;
    if (q.on === -1) { q.x += moved; q.y = Math.min(Math.max(q.y, load.y), load.y + load.h); }
    else if (q.on) { const p = w.props[q.on - 1]; if (p.hp > 0) q.y = p.y; else { fell.push({ ...q }); q.t = 0; continue; } }
    for (const o of w.fighters) if (canHit(o) && Math.abs(o.x - q.x) < 9 && o.y > q.y - 10 && o.y - heightOf(o) < q.y) o.burn = W.BURN_ROLLS;
    if (w.tick % 10 === 0) PROPS.forEach((d, i) => { if (w.props[i].hp > 0 && Math.abs(d.x + d.w / 2 - q.x) < d.w / 2 + 6 && (q.on === i + 1 || Math.abs(w.props[i].y + d.h - q.y) < 8)) { damageProp(w, i, 2); if (!d.drum && !w.props[i].hp) addFire(w, d.x + d.w / 2, q.y - 2, W.FIRE_LIFE); } });
  }
  w.fires = w.fires.filter(q => q.t > 0);
  for (const q of fell) addFire(w, q.x, q.y, q.t); // its crate is gone
  for (const o of w.fighters) if (o.active && o.burn) {
    if (o.mode === 'ko') o.burn = 0;
    else if (w.tick % W.BURN_EVERY === 0) wound(w, o, 1, 0); // until they have rolled enough, see smother
  }
}

/** Leave something on the floor below. */
export function drop(w: World, kind: number, n: number, x: number, y: number) {
  const floor = Math.min(...[...SOLIDS, ...PLATFORMS].filter(b => x >= b.x && x <= b.x + b.w && b.y >= y - 2).map(b => b.y));
  if (n > 0 && Number.isFinite(floor)) w.items.push({ kind, x, y: floor, n, t: W.DROPPED, turn: 0 });
}
/** Take what lies here. `free`: only what we have nothing of, which happens by walking over it. Otherwise it takes
 *  crouch and attack, and replaces what we hold. Returns false when there is nothing to take. */
export function pickUp(w: World, f: Fighter, full: boolean, free = false) {
  const i = w.items.findIndex((q, i) => (i >= SPOTS.length || !q.t) && Math.abs(q.x - f.x) < 11 && Math.abs(q.y - f.y) < 8 && (free ? !has(f, q.kind) : wants(f, q)));
  if (i < 0) return false;
  if (!full) return true; // the server decides; until then only skip the attack
  const q = w.items[i], got = { ...q };
  if (i >= SPOTS.length) w.items.splice(i, 1);
  else { const kinds = SPOTS[i].kinds; q.turn++; q.kind = kinds[q.turn % kinds.length]; q.n = fullCount(q.kind); q.t = W.AID[q.kind]?.back ?? W.ITEM_BACK; }
  take(f, got); return true;
}
const has = (f: Fighter, kind: number) => kind <= W.LAST_GUN ? f.gun : kind <= W.LAST_CAN ? f.cans : W.AID[kind] ? +(f.health >= 100) : f.tool;
/** Not if we already have as many as we can carry. Healing can always be taken, even only to keep it from the others. */
const wants = (f: Fighter, q: Item) => !!W.AID[q.kind] || (q.kind <= W.LAST_GUN ? (q.kind === f.gun ? f.ammo : 0) : q.kind <= W.LAST_CAN ? (q.kind - W.LAST_GUN === f.can ? f.cans : 0) : f.tool) < fullCount(q.kind);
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
