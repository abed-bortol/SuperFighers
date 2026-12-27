// Bullets, bombs, fire, pickups and breakable things.
import { GLASS, PLATFORMS, PROPS, ROOM, SOLIDS, SPOTS, cargo, type Box } from './map.ts';
import { Btn, DT, HALF, heightOf, hurt, roomToStand, setMode, wound, type Fighter, type Mode, type World } from './sim.ts';
import * as W from './weapons.ts';

export interface Shot { id: number; owner: number; kind: number; x: number; y: number; vx: number; vy: number; t: number;
  /** -1 flying, 0-7 on that fighter, 8 on a wall. */
  stuck: number;
  /** Where it sits on that fighter. In flight, ox is 1 + the drum it was fired in front of, which it ignores. */
  ox: number; oy: number }
export interface Fire { x: number; y: number; t: number }
/** The first SPOTS.length items return after a while (t = time until then); the rest were dropped and vanish. */
export interface Item { kind: number; x: number; y: number; n: number; t: number; turn: number }
export interface Prop { y: number; vy: number; hp: number; /** Above 0: a drum about to explode. */ fuse: number }
export interface Boom { id: number; owner: number; x: number; y: number; r: number; t: number }
export interface Room { broken: boolean[]; shots: Shot[]; fires: Fire[]; items: Item[]; props: Prop[]; booms: Boom[] }

export const fullCount = (kind: number) => kind <= 6 ? W.GUNS[kind]!.ammo : kind <= 9 ? W.CANS[kind - 6]!.count : W.WRENCH.hits;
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
function chance(a: number, b: number) { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }

export const muzzleY = (f: Fighter) => f.y - (f.crouch ? 8 : 16);

/** Fire the gun in hand. `full` is false while a browser only predicts. */
export function shoot(w: World, f: Fighter, i: number, full: boolean) {
  const g = W.GUNS[f.gun]; if (!g || f.ammo <= 0 || f.coolT) return;
  f.ammo--; f.shotN++; f.coolT = g.cool;
  const a = (f.aim * 45 + (chance(f.shotN, i) - 0.5) * 2 * (g.spread ?? 0)) * Math.PI / 180;
  const ux = Math.cos(a) * f.face, uy = -Math.sin(a), y = muzzleY(f);
  f.vx -= ux * g.kick; if (!f.grounded) f.vy -= uy * g.kick;
  if (g.shot !== undefined) { const s = W.SHOTS[g.shot]; add(w, f, i, g.shot, f.x, y, ux * s.speed, uy * s.speed - (s.blast && !f.aim ? 90 : 0)); return; }
  if (!full) return;
  const cone = f.gun === W.HORN ? W.HORN_CONE : W.STEAM_CONE, wide = Math.cos(cone.angle * Math.PI / 180);
  const reach = (x: number, yy: number, size: number) => { const dx = x - f.x, dy = yy - y, d = Math.hypot(dx, dy); return d < cone.range + size && (d < 14 ? dx * ux + dy * uy > -4 : (dx * ux + dy * uy) / d > wide - size / Math.max(d, 1) * 0.5) && clear(f.x, y, x, yy) ? d : -1; };
  w.fighters.forEach((o, j) => {
    if (j === i || !canHit(o)) return; const d = reach(o.x, middle(o), 8); if (d < 0) return;
    if (f.gun === W.STEAM) { wound(w, o, W.STEAM_CONE.damage, ux * 14); return; }
    const dmg = Math.round(W.HORN_CONE.near + (W.HORN_CONE.far - W.HORN_CONE.near) * Math.min(1, d / cone.range));
    if (d < W.HORN_CONE.knockWithin) hurt(w, o, dmg, Math.sign(o.x - f.x) || f.face, { x: 120 + 180 * Math.abs(ux), y: -130 + 150 * uy }); else wound(w, o, dmg, ux * 160);
  });
  PROPS.forEach((p, k) => { if (reach(p.x + p.w / 2, w.props[k].y + p.h / 2, 8) >= 0) damageProp(w, k, f.gun === W.HORN ? 20 : 1); });
  if (f.gun === W.HORN) GLASS.forEach((b, k) => { if (reach(b.x + b.w / 2, b.y + b.h / 2, 14) >= 0) w.broken[k] = true; });
  else w.fires = w.fires.filter(q => reach(q.x, q.y - 4, 6) < 0); // steam puts out fires
}

/** Throw what is in the other hand. Holding the button longer throws further. */
export function toss(w: World, f: Fighter, i: number, seconds: number, up: boolean, low: boolean) {
  if (!f.cans) return;
  const v = W.TOSS.min + (W.TOSS.max - W.TOSS.min) * Math.min(1, seconds / W.TOSS.charge), a = (up ? 72 : low ? 5 : 38) * Math.PI / 180;
  f.shotN++; add(w, f, i, W.S_FUSE + f.can - 1, f.x, muzzleY(f) - (low ? 0 : 6), Math.cos(a) * v * f.face + f.vx * 0.5, -Math.sin(a) * v);
  if (!--f.cans) f.can = 0;
}
function add(w: World, f: Fighter, owner: number, kind: number, x: number, y: number, vx: number, vy: number) {
  const drum = PROPS.findIndex((p, q) => p.drum && w.props[q].hp > 0 && inside(x, y, crate(w, q), 1));
  w.shots.push({ id: owner * 100000 + f.shotN % 100000, owner, kind, x, y, vx, vy, t: W.SHOTS[kind].life, stuck: -1, ox: drum + 1, oy: 0 });
}

/** One tick for everything that is not a fighter. `pressed` holds the buttons that just went down. */
export function stepArms(w: World, pressed: number[], only?: Set<number>) {
  const full = !only;
  w.shots = w.shots.filter(s => (only && !only.has(s.owner)) || stepShot(w, s, full));
  if (!full) return;
  for (const b of w.booms) b.t--; w.booms = w.booms.filter(b => b.t > 0);
  stepProps(w); stepFires(w);
  w.fighters.forEach((f, i) => { if (f.active) pickUp(w, f, pressed[i] ?? 0); });
  w.items = w.items.filter((q, i) => { if (q.t > 0) q.t--; return i < SPOTS.length || q.t > 0; });
}

/** Returns false when the shot is finished. */
function stepShot(w: World, s: Shot, full: boolean): boolean {
  const k = W.SHOTS[s.kind];
  if (--s.t <= 0) { if (k.blast) explode(w, s.id, s.owner, s.x, s.y, k.blast.r, k.blast.damage, full); return false; }
  if (s.stuck === 8) return true;
  if (s.stuck >= 0) {
    const o = w.fighters[s.stuck]; if (o.active && o.mode !== 'ko') { s.x = o.x + s.ox; s.y = o.y + s.oy; return true; }
    s.stuck = -1; s.vx = s.vy = s.ox = 0;
  }
  s.vy += k.gravity * DT;
  const n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) * DT / 5)), load = cargo(w.tick);
  for (let i = 0; i < n; i++) {
    // Fighters. Fuse cans roll past them
    if (s.kind !== W.S_FUSE) {
      const j = w.fighters.findIndex((o, j) => j !== s.owner && canHit(o) && Math.abs(s.x - o.x) < HALF + 2 && s.y < o.y && s.y > o.y - heightOf(o) - 1);
      if (j >= 0) return meet(w, s, j, full);
    }
    // Crates and drums
    const p = PROPS.findIndex((_, q) => w.props[q].hp > 0 && q !== s.ox - 1 && inside(s.x, s.y, crate(w, q)));
    if (p >= 0 && !k.bounce) {
      if (s.kind === W.S_TAR) { s.stuck = 8; s.t = W.TAR_FUSE; return true; }
      if (full) { damageProp(w, p, s.kind === W.S_FLARE ? 15 : k.damage); if (s.kind === W.S_FLARE) addFire(w, s.x, s.y, 90); if (s.kind === W.S_OIL) splash(w, s); }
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
        if (full && s.kind === W.S_FLARE) addFire(w, s.x, s.y, 90);
        return false;
      }
      if (hitX) s.vx *= -k.bounce;
      if (hitY) { s.vy = Math.abs(s.vy) < 45 ? 0 : -s.vy * k.bounce; s.vx *= 0.8; }
    }
    if (!hitX) s.x += dx; if (!hitY) s.y += dy;
  }
  return s.x > -40 && s.x < ROOM.w + 40 && s.y < ROOM.sea + 12 && s.y > -400;
}

/** A shot touches a fighter. */
function meet(w: World, s: Shot, j: number, full: boolean) {
  const o = w.fighters[j], k = W.SHOTS[s.kind], dir = Math.sign(s.vx) || 1;
  if (s.kind === W.S_TAR) { s.stuck = j; s.t = W.TAR_FUSE; s.ox = s.x - o.x; s.oy = s.y - o.y; return true; }
  if (s.kind === W.S_DEPTH) { explode(w, s.id, s.owner, s.x, s.y, k.blast!.r, k.blast!.damage, full); return false; }
  if (!full) return false;
  if (s.kind === W.S_OIL) { splash(w, s); o.burn = W.BURN; }
  else if (s.kind === W.S_HARPOON) {
    wound(w, o, k.damage, 0);
    if (o.health) { const v = Math.hypot(s.vx, s.vy); o.crouch ||= !roomToStand(w, o); setMode(o, 'skewer'); o.face = -dir as 1 | -1; o.vx = s.vx / v * W.PIN.speed; o.vy = s.vy / v * W.PIN.speed; o.grounded = false; o.onCargo = false; o.sprint = 0; }
  } else { wound(w, o, k.damage, dir * 40); if (s.kind === W.S_FLARE) o.burn = W.BURN; }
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

/** Put a flame on the floor below a point. */
export function addFire(w: World, x: number, y: number, t: number) {
  const floor = Math.min(...[...SOLIDS, ...PLATFORMS].filter(b => x >= b.x && x <= b.x + b.w && b.y >= y - 6 && b.y < y + 70).map(b => b.y));
  if (!Number.isFinite(floor)) return;
  const near = w.fires.find(f => Math.abs(f.x - x) < 7 && Math.abs(f.y - floor) < 2);
  if (near) near.t = Math.max(near.t, t); else if (w.fires.length < 40) w.fires.push({ x, y: floor, t });
}
function splash(w: World, s: Shot) { for (const o of [-30, -18, -6, 6, 18, 30]) if (clear(s.x, s.y - 3, s.x + o, s.y - 3)) addFire(w, s.x + o, s.y - 4, W.FIRE_LIFE); }

function stepFires(w: World) {
  for (const q of w.fires) {
    q.t--;
    for (const o of w.fighters) if (canHit(o) && Math.abs(o.x - q.x) < 9 && o.y > q.y - 10 && o.y - heightOf(o) < q.y) o.burn = W.BURN;
    if (w.tick % 10 === 0) PROPS.forEach((d, i) => { if (w.props[i].hp > 0 && Math.abs(d.x + d.w / 2 - q.x) < d.w / 2 + 6 && Math.abs(w.props[i].y + d.h - q.y) < 8) { damageProp(w, i, 2); if (!d.drum && !w.props[i].hp) addFire(w, d.x + d.w / 2, q.y - 2, W.FIRE_LIFE); } });
  }
  w.fires = w.fires.filter(q => q.t > 0);
  for (const o of w.fighters) if (o.active && o.burn) {
    if (o.safeT || DODGE.includes(o.mode)) { o.burn = o.mode === 'down' ? o.burn : 0; continue; } // rolling puts it out
    if (--o.burn % W.BURN_EVERY === 0) wound(w, o, 1, 0);
  }
}

/** Leave something on the floor below. */
export function drop(w: World, kind: number, n: number, x: number, y: number) {
  const floor = Math.min(...[...SOLIDS, ...PLATFORMS].filter(b => x >= b.x && x <= b.x + b.w && b.y >= y - 2).map(b => b.y));
  if (n > 0 && Number.isFinite(floor)) w.items.push({ kind, x, y: floor, n, t: W.DROPPED, turn: 0 });
}
/** Walk over something to take it. If your hands are full of something else, press down to swap. */
function pickUp(w: World, f: Fighter, pressed: number) {
  if (f.mode === 'ko' && f.gun > 1) { drop(w, f.gun, f.ammo, f.x, f.y - 2); f.gun = 0; f.ammo = 0; return; }
  if (f.mode !== 'move' || !f.grounded) return;
  const swap = (pressed & Btn.down) !== 0;
  const i = w.items.findIndex((q, i) => (i >= SPOTS.length || !q.t) && Math.abs(q.x - f.x) < 11 && Math.abs(q.y - f.y) < 8 && take(w, f, q, swap));
  if (i < 0) return;
  if (i >= SPOTS.length) { w.items.splice(i, 1); return; }
  const q = w.items[i], kinds = SPOTS[i].kinds; q.turn++; q.kind = kinds[q.turn % kinds.length]; q.n = fullCount(q.kind); q.t = W.ITEM_BACK;
}
function take(w: World, f: Fighter, q: Item, swap: boolean) {
  const most = fullCount(q.kind);
  if (q.kind <= 6) {
    if (q.kind === f.gun) { if (f.ammo >= most) return false; f.ammo = Math.min(most, f.ammo + q.n); return true; }
    if (f.gun > 1 && f.ammo && !swap) return false;
    if (f.gun > 1) drop(w, f.gun, f.ammo, f.x, f.y - 1);
    f.gun = q.kind; f.ammo = q.n; f.coolT = 12; return true;
  }
  if (q.kind <= 9) {
    const can = q.kind - 6;
    if (can === f.can) { if (f.cans >= most) return false; f.cans = Math.min(most, f.cans + q.n); return true; }
    if (f.cans && !swap) return false;
    if (f.cans) drop(w, f.can + 6, f.cans, f.x, f.y - 1);
    f.can = can; f.cans = q.n; return true;
  }
  if (f.tool >= most) return false; f.tool = Math.min(most, f.tool + q.n); return true;
}
