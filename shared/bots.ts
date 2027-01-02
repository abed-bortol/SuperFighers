// Computer fighters. They only press the keys a person has, so the same rules hold for them.
import { chance, landed, lifted, liftable, loads, mapOf, muzzleY, throwSpeed, walls, type Item } from './arms.ts';
import { seaOf, mates, standing, FIGHT, TIDE_AT } from './match.ts';
import { navOf, routes, type Edge, type Spot } from './nav.ts';
import { ESCAPE, STRIKES } from './melee.ts';
import { Btn, HALF, heightOf, type Fighter, type World } from './sim.ts';
import { BLAST, BUBBLE, CALL, CRANE, DASH, FIST, FREEZE, FULL, GULLS, HACK, NET, PLANE, RING, ROAR, SHIELD, SLAM, STEP, SUPPLY, THUNDER, TURRET, TWIN, WATER, WAVE, dashLength, ready } from './powers.ts';
import * as W from './weapons.ts';

export const LEVELS = ['Easy', 'Normal', 'Hard'];
/** How each level differs: ticks before reacting, aiming mistake in degrees, wait between shots and between punches, and how often it does clever things. */
const SKILL = [
  { react: 34, miss: 15, shots: 100, punch: 34, clever: 0.12, keys: 44 },
  { react: 18, miss: 7, shots: 52, punch: 19, clever: 0.4, keys: 27 },
  { react: 8, miss: 2.5, shots: 24, punch: 13, clever: 0.75, keys: 16 },
];
/** What a computer fighter remembers between ticks. */
export interface Brain {
  /** The map all of this is about. */
  map: number;
  level: number; path: { at: number; edge: Edge }[]; think: number; foe: number; fire: number; hit: number; aim: number; low: number; sprint: number; roll: number;
  stuck: number; x: number; y: number; dodge: number; key: number; pause: number; begun: number; want: number;
  /** An item or a place that did not work out, left alone for a while. */
  skip: number; bad: number; sulk: number; same: number; at: number;
  /** Stepping back for a run-up. */
  back: boolean;
  /** Pressing block twice for the special power: ticks left of it, which way to look, and the wait before thinking about it again. */
  tap: number; side: number; rest: number;
  /** Ticks left of simply walking away from where we are stuck, to the right or (below 0) to the left. */
  off: number;
}
export const newBrain = (level: number): Brain => ({ map: -1, level, path: [], think: 0, foe: -1, fire: 40, hit: 0, aim: 0, low: 0, sprint: 0, roll: 0, stuck: 0, x: 0, y: 0, dodge: 0, key: 0, pause: 0, begun: -1, want: -1, skip: -1, bad: -1, sulk: 0, same: 0, at: -1, back: false, off: 0, tap: 0, side: 0, rest: 60 });
const RANGE = [0, 260, 210, 280, 105, 460, 300, 170, 280, 0, 0, 0, 0, 0, 0, 260]; // from how far each gun is worth firing
const { left: L, right: R, up: U, down: D, attack: F, block: G, shoot: H, toss: J } = Btn;
const middle = (o: Fighter) => o.y - heightOf(o) / 2;

function sees(w: World, x0: number, y0: number, x1: number, y1: number, thin = false) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5), all = [...walls(w), ...loads(w), ...(thin ? mapOf(w).platforms : [])];
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (all.some(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)) return false; }
  return true;
}
/** How much this fighter would like an item, as the distance worth walking for it. */
function worth(f: Fighter, q: Item) {
  if (W.AID[q.kind]) return f.health > 70 ? 0 : (100 - f.health) * 9;
  if (q.kind <= W.LAST_GUN) return !f.gun ? 520 : f.gun === W.PISTOL && q.kind !== W.PISTOL ? 300 : 0;
  if (q.kind <= W.LAST_CAN) return f.cans ? 0 : 170;
  return f.tool ? 0 : 130;
}

/** Something to stand on below, not too far down and above the water. */
const support = (w: World, x: number, y: number) => { const sea = seaOf(w); return [...walls(w), ...mapOf(w).platforms, ...loads(w)].some(b => x + HALF > b.x && x - HALF < b.x + b.w && b.y >= y - 2 && b.y < Math.min(sea, y + 112)); };
/** The keys this fighter holds this tick. The last check keeps them from stepping into nothing. */
export function botInput(w: World, i: number, b: Brain): number {
  const k = keysOf(w, i, b), f = w.fighters[i]; if (!f?.dizzy || !f.grounded || !(k & (L | R))) return k;
  return support(w, f.x + (k & R ? -14 : 14), f.y) ? k : k & ~(L | R); // swapped, it would walk off the edge
}
function keysOf(w: World, i: number, b: Brain): number {
  if (b.map !== w.map) Object.assign(b, newBrain(b.level), { map: w.map }); // another map: the old ways and places mean nothing here
  const special = usePower(w, i, b); if (special >= 0) return special;
  const f = w.fighters[i], k = decide(w, i, b), way = b.path[0]?.edge.way; if (!f?.active || f.mode !== 'move') return k;
  const dir = k & R ? 1 : k & L ? -1 : 0;
  if (f.grounded) {
    if ((way === 'leap' || way === 'jump') && k & U) return k;
    const slide = Math.sign(f.vx) === dir ? Math.abs(f.vx) * 0.07 : 0;
    if (way === 'leap' && b.path.length) { const a = navOf(w.map).spots[b.path[0].at]; if ((a.x - f.x) * dir > 5) return k; }
    if (dir && !support(w, f.x + dir * (3 + slide), f.y) && !(k & U && way === 'leap')) return (k & ~(L | R | U | D)) | (Math.abs(f.vx) > 60 && Math.sign(f.vx) === dir ? dir > 0 ? L : R : 0);
  } else if (f.vy > 0 && !support(w, f.x, f.y) && !(way === 'leap' && navOf(w.map).spots[b.path[0].edge.to].y > f.y - 2)) { // over the water: to the nearest floor
    let x = 0, d = 1e9; for (const s of navOf(w.map).spots) if (s.y > f.y - 2 && s.y < seaOf(w) && !(s.pane && w.broken[s.pane - 1]) && Math.abs(s.x - f.x) < d) { d = Math.abs(s.x - f.x); x = s.x; }
    if (d < 1e9) return x > f.x ? R : L;
  }
  return k;
}
/** Is now a good moment for the special power? Returns the side to look at, 0 for no. */
function goodMoment(w: World, i: number, f: Fighter): number {
  const foes = w.fighters.filter((o, j) => j !== i && standing(o) && !mates(w, i, j) && !o.safeT && !['down', 'ice', 'bubble', 'net'].includes(o.mode)).map(o => ({ o, dx: o.x - f.x, far: Math.abs(o.x - f.x), dy: Math.abs(o.y - f.y) })).sort((a, c) => a.far - c.far), side = (q?: { dx: number }) => q ? Math.sign(q.dx) || 1 : 0;
  switch (f.power) {
    case DASH: { const q = foes.find(q => q.far > 28 && q.far < dashLength - 20 && q.dy < 14), s = side(q); return s && [.5, .75, 1, 1.1].every(k => support(w, f.x + s * dashLength * k, f.y)) ? s : 0; }
    case HACK: return side(foes.find(q => q.o.gun > 0 && q.far > 90 && q.far < 330));
    case FREEZE: return side(foes.find(q => q.far > 20 && q.far < 120 && q.dy < 12 && sees(w, f.x, f.y - 14, q.o.x, middle(q.o))));
    case WAVE: return side(foes.find(q => q.far > 20 && q.far < 115 && q.dy < 6 && sees(w, f.x, f.y - 6, q.o.x, q.o.y - 6)));
    case STEP: return side(foes.find(q => q.far > 45 && Math.hypot(q.dx, q.dy) < 220));
    case SLAM: return side(foes.find(q => q.far < 55 && q.dy < 8));
    case ROAR: return side(foes.find(q => q.far < 100 && q.dy < 40));
    case TWIN: return side(foes.find(q => q.far < 130 && q.dy < 30));
    case THUNDER: return side(foes.find(q => q.far < 280 && Math.abs(q.o.vx) < 40));
    case BLAST: return side(foes.find(q => q.far > 25 && q.far < 180 && q.dy < 12 && sees(w, f.x, f.y - 16, q.o.x, q.o.y - 16)));
    case RING: return side(foes.find(q => q.far < 75 && q.dy < 16));
    case CALL: return side(foes.find(q => q.far < 150 && q.dy < 40));
    case SUPPLY: return side(foes.find(q => q.far > 45 && q.far < 300 && q.dy < 110));
    case WATER: return side(foes.find(q => q.far < 140 && q.dy < 8));
    case BUBBLE: case NET: return side(foes.find(q => q.far > 18 && q.far < 105 && q.dy < 12 && sees(w, f.x, f.y - 14, q.o.x, middle(q.o))));
    case TURRET: return side(foes.find(q => q.far < 190 && q.dy < 60 && sees(w, f.x, f.y - 15, q.o.x, middle(q.o))));
    case GULLS: return side(foes.find(q => q.far < 260 && q.dy < 160));
    case CRANE: case PLANE: return side(foes.find(q => q.far > (f.power === PLANE ? 75 : 20) && q.far < 290 && Math.abs(q.o.vx) < 50));
    case FIST: return side(foes.find(q => q.far > 25 && q.far < 120 && q.dy < 12 && sees(w, f.x, f.y - 17, q.o.x, q.o.y - 15)));
    case SHIELD: return f.health < 75 ? side(foes.find(q => q.far < 120 && q.dy < 30)) : 0;
  }
  return 0;
}
/** The keys for the special power, or -1 to go on as usual. */
function usePower(w: World, i: number, b: Brain): number {
  const f = w.fighters[i]; if (!f?.active || !f.power || (w.match && w.match.phase !== FIGHT)) { b.tap = 0; return -1; }
  if (b.tap > 0) { if (!['move', 'block'].includes(f.mode)) { b.tap = 0; return -1; } b.tap--; return (b.tap > 5 || b.tap < 3 && b.tap > 0 ? G : 0) | (b.tap < 3 ? b.side > 0 ? R : L : 0); }
  if (--b.rest > 0 || f.charge < FULL || f.mode !== 'move' || !f.grounded || f.crouch) return -1;
  b.rest = 12; const side = goodMoment(w, i, f); if (!side || chance(w.tick, i + 77) > (SKILL[b.level] ?? SKILL[1]).clever + .1) return -1;
  const face = f.face; f.face = side as 1 | -1; const can = ready(w, f, i); f.face = face; if (!can) return -1;
  b.tap = 9; b.side = side; return 0;
}
function decide(w: World, i: number, b: Brain): number {
  const f = w.fighters[i], s = SKILL[b.level] ?? SKILL[1], luck = (n: number) => chance(w.tick * 13 + n, i + 31), was = f.prevInput;
  if (!f?.active || f.mode === 'ko' || (w.match && w.match.phase !== FIGHT)) { b.path = []; b.think = 0; b.fire = 40; return 0; }
  const fresh = (k: number) => was & k ? 0 : k; // a key has to come up before it counts again
  if (--b.sulk <= 0) b.skip = b.bad = -1;
  b.think--; b.fire--; b.hit--; b.dodge--; b.sprint = Math.max(0, b.sprint - 1); b.pause--;

  // In somebody's hands: press the keys shown, in order, one after another
  if (f.mode === 'held') {
    if (w.fighters.some((o, j) => o.holding === i && mates(w, i, j))) return 0; // a team mate may carry us
    const key = f.code >> 3 * f.codeN & 7; if (!key || f.codeT < ESCAPE.wait + 8) { b.key = s.keys; return 0; }
    if (--b.key > 0) return 0; b.key = s.keys; return 1 << key - 1;
  }
  const foes = w.fighters.map((o, j) => ({ o, j })).filter(({ o, j }) => j !== i && o.active && o.mode !== 'ko' && !mates(w, i, j));
  if (f.mode === 'ride') { // on a rocket: into the nearest other fighter
    const s0 = w.shots.find(q => q.kind === W.S_ROCKET && q.stuck === i), to = foes.sort((a, c) => Math.hypot(a.o.x - f.x, a.o.y - f.y) - Math.hypot(c.o.x - f.x, c.o.y - f.y))[0]; if (!s0 || !to || !b.level) return 0;
    const turn = s0.vx * (middle(to.o) - s0.y) - s0.vy * (to.o.x - s0.x); return Math.abs(turn) < 2500 ? 0 : turn > 0 ? R : L;
  }
  if (f.mode === 'carried' || f.mode === 'down') return 0;

  const nav = navOf(w.map), here = f.grounded ? nav.near(f.x, f.y) : -1, lost = f.grounded && f.mode === 'move' && !w.fighters.some(o => o.holding === i) && [...walls(w).filter(o => o.w < 30 && o.h < 30), ...landed(w)].some(o => Math.abs(o.y - f.y) < 1 && f.x + HALF > o.x && f.x - HALF < o.x + o.w), sea = seaOf(w), rising = !!w.match?.rise && w.match.t > TIDE_AT - 240 && sea - f.y < 200;
  const moving = b.path[0]?.edge.way, busy = f.mode === 'climb' || (moving && moving !== 'walk' && !f.grounded);

  // ---- Decide where to go, a few times a second ----
  if (b.think <= 0 && here >= 0 && !busy && f.mode !== 'aim' && f.mode !== 'toss') {
    b.think = 24 + Math.floor(luck(1) * 14);
    const bolt = w.match?.bolt, danger = (p: Spot, k: number) => (p.y > sea - 4 || (p.pane && w.broken[p.pane - 1]) ? 5000 : 0) + (k === b.bad ? 500 : 0) + (w.fires.some(q => Math.abs(q.x - p.x) < 12 && Math.abs(q.y - p.y) < 8) ? 120 : 0) + (bolt && Math.abs(bolt.x - p.x) < 44 && Math.abs(bolt.y - p.y) < 50 ? 200 : 0);
    const r = routes(nav, here, danger); let goal = -1, best = Infinity;
    if (rising) nav.spots.forEach((p, k) => { const c = r.cost[k] * 0.35 + p.y * 3; if (Number.isFinite(r.cost[k]) && c < best) { best = c; goal = k; } });
    else {
      for (const { o, j } of foes) { const k = nav.near(o.x, o.y), c = k < 0 ? Infinity : r.cost[k] + (j === b.foe ? -60 : 0) + (o.mode === 'down' ? 60 : 0); if (c < best) { best = c; goal = k; b.foe = j; } }
      if (!Number.isFinite(best) && foes.length) b.foe = foes.sort((a, c) => Math.abs(a.o.x - f.x) + Math.abs(a.o.y - f.y) - Math.abs(c.o.x - f.x) - Math.abs(c.o.y - f.y))[0].j;
      // Something useful nearer than the fight
      b.want = -1; let gain = 0;
      w.items.forEach((q, k) => {
        if (k === b.skip || (k < mapOf(w).spots.length && q.t)) return; const v = worth(f, q); if (!v) return;
        const n = nav.near(q.x, q.y), c = n < 0 ? Infinity : r.cost[n], stays = k < mapOf(w).spots.length ? q.left : q.t; if (stays && c > stays * 2.2) return; // it will be gone
        const g = v - c - (best < 70 ? 90 : 0); if (g > gain) { gain = g; goal = n; b.want = k; }
      });
    }
    if (goal === here && b.want >= 0 && b.stuck > 20) { b.skip = b.want; b.sulk = 500; }
    const o = w.fighters[b.foe], close = o && Math.abs(o.x - f.x) < 60 && Math.abs(o.y - f.y) < 30;
    if (goal < 0 || !Number.isFinite(r.cost[goal]) || r.cost[goal] > 4000 || (goal === here && !close && b.want < 0)) { // no way there now: look around
      goal = -1; for (let n = 0; n < 8 && goal < 0; n++) { const k = Math.floor(luck(40 + n) * nav.spots.length); if (k !== here && r.cost[k] < 700) goal = k; }
      b.think = 90;
    }
    b.path = goal >= 0 && goal !== here ? r.path(goal) : [];
  }
  const foe = w.fighters[b.foe]?.active && w.fighters[b.foe].mode !== 'ko' && !mates(w, i, b.foe) ? w.fighters[b.foe] : undefined;
  if (!foe && b.think > 6) b.think = 6;
  const dx = foe ? foe.x - f.x : 0, dy = foe ? foe.y - f.y : 0, far = Math.abs(dx), to = dx < 0 ? L : R, away = dx < 0 ? R : L;

  // Team mates can be shot too, so look where they are
  const friends = w.fighters.filter((o, j) => standing(o) && mates(w, i, j)), close = friends.some(o => Math.abs(o.x - f.x) < 34 && Math.abs(o.y - f.y) < 12);
  const inWay = (blast: number) => !!foe && friends.some(o => {
    const y0 = muzzleY(f), ex = foe.x - f.x, ey = middle(foe) - y0, t = Math.max(0, Math.min(1.25, ((o.x - f.x) * ex + (middle(o) - y0) * ey) / (ex * ex + ey * ey || 1)));
    return Math.hypot(o.x - f.x - ex * t, middle(o) - y0 - ey * t) < 17 || (blast > 0 && Math.hypot(o.x - foe.x, o.y - foe.y) < blast);
  });
  const boom = f.gun === W.RPG ? 62 : 0;

  // ---- Aiming and throwing: keep the button down until it points right ----
  if (f.mode === 'aim') {
    const mini = f.gun === W.MINIGUN; if (mini && (!foe || foe.mode === 'down' || foe.safeT || inWay(0) || Math.hypot(dx, dy) > RANGE[W.MINIGUN] + 40 || !sees(w, f.x, muzzleY(f), foe.x, middle(foe)))) { b.fire = 8; return 0; }
    if (f.burst) return 0;
    if (!foe || (!mini && b.begun >= 0 && w.tick - b.begun > 130)) return G; // lost them: put the gun down
    let want = Math.atan2(muzzleY(f) - middle(foe), Math.max(4, far)) * 180 / Math.PI + b.aim; want = Math.max(-88, Math.min(88, want));
    const turn = dx * f.face < -4 ? to : 0, off = want - f.aim;
    if (!mini && Math.abs(off) <= 2.1 && !turn && f.modeT * 60 >= s.react && !inWay(boom)) { b.fire = s.shots + W.GUNS[f.gun]!.cool + Math.floor(luck(2) * s.shots * 0.6); return 0; }
    return H | turn | (Math.abs(off) <= 1.5 ? 0 : off > 0 ? (f.aimLock & U ? 0 : U) : f.aimLock & D ? 0 : D);
  }
  if (f.mode === 'toss') {
    if (!foe || inWay(62)) return G; const v = Math.sqrt(800 * Math.max(30, far + dy * 0.5) / 0.97), enough = v <= throwSpeed(f.modeT);
    if (enough || f.modeT > 0.6) { b.fire = s.shots; return 0; } return J | (dx * f.face < 0 ? to : 0);
  }
  if (f.mode === 'hold') {
    const box = lifted(w, i); if (f.modeT < 0.35) return 0;
    if (f.holding >= 0 && mates(w, i, f.holding)) return fresh(G); // oops, one of ours
    if (box >= 0) { const target = foe && Math.abs(dy) < 20 && !inWay(30) && far < 150 && far > (mapOf(w).props[box].drum ? 85 : 24); if (target) return dx * f.face > 0 ? fresh(F) : to; return f.modeT > 2.5 ? fresh(G) : foe && far > 100 ? to : foe ? away : 0; }
    return f.modeT > 0.5 + luck(3) ? fresh(F) : f.face > 0 ? R : L;
  }
  if (!['move', 'climb', 'block', 'roll'].includes(f.mode)) return 0;

  // ---- Get out of trouble ----
  const bomb = w.shots.find(q => (q.kind === W.S_FUSE || q.kind === W.S_TAR || q.kind === W.S_ROCKET) && (q.owner !== i || q.t < 80) && q.t < (b.level ? 100 : 60) && Math.hypot(q.x - f.x, q.y - f.y + 8) < 66);
  const lit = w.props.find(p => p.fuse && Math.hypot(p.x - f.x, p.y - f.y) < 80), bolt = w.match?.bolt, strike = bolt && bolt.t > 0 && Math.abs(bolt.x - f.x) < 50 && Math.abs(bolt.y - f.y) < 50 ? bolt : undefined;
  const threat = bomb ?? lit ?? strike, floorAt = (x: number) => { const n = nav.near(x, f.y); return n >= 0 && Math.abs(nav.spots[n].y - f.y) < 3; };
  if (threat && f.grounded && f.mode === 'move' && b.dodge <= 0 && luck(4) < 0.2 + s.clever) b.dodge = 26;
  if (f.burn && f.grounded && f.mode === 'move' && !b.roll && luck(5) < 0.02 + s.clever * 0.06) b.roll = 1;
  if (b.roll) { // a few steps, then down
    const open = (s: number) => [15, 30, 45, 60, 75].every(d => floorAt(f.x + s * d)), dir = f.face > 0 ? open(1) ? R : open(-1) ? L : 0 : open(-1) ? L : open(1) ? R : 0; b.roll++; if (b.roll > 10 || !f.grounded || !dir) { b.roll = 0; return 0; }
    return b.roll < 7 ? dir : dir | D;
  }
  if (b.dodge > 0 && threat && f.grounded) { const run = threat.x > f.x ? -1 : 1; if (floorAt(f.x + run * 20)) return run > 0 ? R : L; if (floorAt(f.x - run * 20)) return (run > 0 ? L : R) | U; }

  // ---- Fight ----
  const crowded = foe && far < 24 && Math.abs(dy) < 14, calm = !busy && f.grounded && f.mode === 'move';
  if (foe && f.mode === 'block' && b.pause > 0) return G | (dx * f.face < 0 ? to : 0);
  if (foe && calm && !rising) {
    if (b.want >= 0 && w.items[b.want]) { // standing on something better than what we have
      const q = w.items[b.want]; if (Math.abs(q.x - f.x) < 9 && Math.abs(q.y - f.y) < 6 && q.kind <= W.LAST_GUN && f.gun) { b.think = 0; return D | (f.crouch ? fresh(F) : 0); }
    }
    if (crowded && !foe.safeT && foe.mode !== 'down') {
      if (foe.mode === 'attack' && foe.modeT < STRIKES[foe.strike].active && dx * foe.face < 0 && luck(6) < s.clever * 0.35) { b.pause = 16; return G; }
      if (dx * f.face < -2) return to;
      if (b.hit <= 0) {
        b.hit = s.punch + Math.floor(luck(7) * s.punch); const pick = luck(8);
        if (!close && (foe.mode === 'block' || pick < 0.06 + s.clever * 0.12)) return fresh(F) | G;
        return fresh(F);
      }
      if (f.comboT && b.hit < s.punch) return fresh(F); // the rest of the combo comes quickly
      return far > 15 ? to : 0;
    }
    const range = f.gun && f.ammo && !f.jam ? RANGE[f.gun] : 0, dist = Math.hypot(dx, dy), gunY = muzzleY(f);
    if (b.fire <= 0 && foe.mode !== 'down' && !foe.safeT) {
      const safe = f.gun !== W.RPG || dist > 90;
      if (range && dist < range && dist > 26 && safe && !inWay(boom) && sees(w, f.x, gunY, foe.x, middle(foe))) { b.aim = (luck(9) + luck(10) - 1) * s.miss; b.begun = w.tick; return fresh(H); }
      if (f.cans && far > 75 && far < 165 && Math.abs(dy) < 45 && luck(11) < 0.04 + s.clever * 0.06 && !inWay(62) && sees(w, f.x, gunY - 10, foe.x, middle(foe) - 12, true)) { b.begun = w.tick; return fresh(J); }
      b.fire = 5;
    }
    if (!f.gun && !close && b.hit <= 0 && Math.abs(dy) < 20 && far > 50 && far < 170 && luck(12) < s.clever * 0.1 && liftable(w, f, 14) >= 0) { b.hit = 60; return G | fresh(F); }
    // With a gun ready and a clear view there is no need to run into their fists
    if (range && f.gun !== W.FLAMER && b.want < 0 && dist < range * 0.7 && dist > 45 && f.ammo && sees(w, f.x, gunY, foe.x, middle(foe))) {
      const back = far < 80 && b.level > 0, dir = back ? -Math.sign(dx) : luck(13) < 0.5 ? 0 : f.vx > 0 ? 1 : -1; b.stuck = 0;
      if (dir && floorAt(f.x + dir * 18)) return dir > 0 ? R : L; return dx * f.face < 0 ? to : 0;
    }
  }

  // ---- Walk the path ----
  if (Math.abs(f.x - b.x) + Math.abs(f.y - b.y) > 3) { b.stuck = 0; b.x = f.x; b.y = f.y; } else b.stuck++;
  while (b.path.length && f.grounded && !busy) { // done with this piece?
    const q = nav.spots[b.path[0].edge.to]; if (Math.abs(q.x - f.x) < 7 && Math.abs(q.y - f.y) < 3) { b.path.shift(); b.stuck = 0; } else break;
  }
  const step = b.path[0]; if (step && step.edge.to === b.at) b.same++; else { b.same = 0; b.at = step?.edge.to ?? -1; }
  if (b.same > 170 && f.mode !== 'climb') { b.bad = b.at; b.sulk = 500; b.same = 0; b.path = []; b.think = 0; return 0; } // this does not work: another way
  if (f.mode === 'climb' && step?.edge.way !== 'up' && step?.edge.way !== 'down') return U;
  if (!step) {
    if (lost && f.grounded) { const dir = foe && b.stuck < 60 ? to : b.stuck < 120 ? away : R; if (b.stuck > 170) b.stuck = 0; return dir | (b.stuck > 25 && b.stuck % 20 < 10 ? fresh(U) : 0); } // off the crates
    if (rising || !foe || !f.grounded) return 0;
    return Math.abs(dy) < 24 && far > 14 ? to | ahead(w, f, Math.sign(dx)) : b.stuck > 90 ? (luck(14) < 0.5 ? L : R) | (luck(15) < 0.3 ? U : 0) : 0;
  }
  const a = nav.spots[step.at], q = nav.spots[step.edge.to], way = step.edge.way, go = (x: number, slack = 3) => f.x < x - slack ? R : f.x > x + slack ? L : 0;
  if (b.off) { const d = Math.sign(b.off); b.off -= d; return (d > 0 ? R : L) | (b.stuck > 12 ? fresh(U) : 0); }
  if (b.stuck > 70) {
    if (b.stuck > 95 || luck(20) < 0.5) b.off = luck(21) < 0.5 ? 34 : -34;
    b.stuck = 30; b.think = 0; b.path = []; b.sprint = 0; return (luck(16) < 0.5 ? L : R) | (luck(17) < 0.6 ? fresh(U) : fresh(F)); }
  if (f.grounded && way !== 'up' && way !== 'down' && Math.abs(f.y - a.y) > 20 && Math.abs(f.y - q.y) > 20) { if (way === 'leap') { b.bad = step.edge.to; b.sulk = 600; } b.path = []; b.think = 0; return 0; }
  switch (way) {
    case 'walk': case 'pass': {
      if (way === 'pass' && f.door) return 0; // let go before going back in
      if (way === 'pass') return mapOf(w).hatches.find(h => Math.abs(h.y - a.y) < 2 && Math.abs(h.x - a.x) < 14)?.side === 1 ? R : L;
      if (!f.grounded) return go(q.x);
      let end = q, n = 0; for (const p of b.path) { if (p.edge.way !== 'walk') break; end = nav.spots[p.edge.to]; n++; }
      const dir = Math.sign(end.x - f.x), key = dir > 0 ? R : L, long = Math.abs(end.x - f.x);
      // A long way on one floor: sprint, and now and then dive into somebody
      if (f.sprint) { b.sprint = 0; if (long < 24) return 0; if (foe && Math.abs(dy) < 12 && Math.sign(dx) === f.sprint && far > 40 && far < 95 && f.vx * dir > 120 && luck(18) < s.clever * 0.09) return key | fresh(D); return key | ahead(w, f, dir); }
      if (long > 130 && f.energy > 35 && b.sprint <= 0 && luck(19) < 0.02 + s.clever * 0.06) b.sprint = 12;
      if (b.sprint) return b.sprint > 9 ? key : b.sprint > 6 ? 0 : key;
      return key | ahead(w, f, dir);
    }
    case 'fall': return go(q.x, 1) || (f.grounded ? f.x < a.x ? L : R : 0);
    case 'drop': {
      if (!f.grounded) return go(q.x); if (Math.abs(f.x - a.x) > 6) return go(a.x, 4);
      return b.low++ % 6 < 3 ? D : 0;
    }
    case 'jump': case 'leap': {
      const far = Math.abs(q.x - a.x) > 44 ? Math.sign(q.x - a.x) : 0; // a wide gap needs a run-up
      if (way === 'leap' && far && f.grounded) {
        const left = (a.x - f.x) * far, key = far > 0 ? R : L, room = floorAt(f.x - far * 14) && !walls(w).some(o => f.x - far * 12 + 5 > o.x && f.x - far * 12 - 5 < o.x + o.w && f.y > o.y + 1 && f.y - 24 < o.y + o.h);
        if (left > 34 || !room) b.back = false; else if (left < 26 && f.vx * far < 60) b.back = true;
        if (b.back) return key === R ? L : R;
        return left <= 9 && !(was & U) ? key | U : key;
      }
      if (f.grounded) {
        const reach = Math.abs(f.x - a.x); if (reach > 6) return go(a.x, 4) | ahead(w, f, Math.sign(a.x - f.x));
        if (f.coyote && !(was & U)) return U | (way === 'leap' ? go(q.x) : 0); return 0;
      }
      const rise = f.vy < 0 ? U : 0; if (way === 'leap') return rise | go(q.x);
      return rise | (f.y <= q.y + 1 || !walls(w).some(o => o.y < f.y - 1 && o.y + o.h > q.y - 24 && q.x + HALF > o.x && f.x - HALF < o.x + o.w) ? go(q.x) : go(a.x, 2));
    }
    case 'up': case 'down': {
      if (f.mode === 'climb') return way === 'up' ? U : D;
      const l = mapOf(w).ladders.find(o => Math.abs(o.x + 6 - a.x) < 15 && Math.abs((way === 'up' ? o.y + o.h : o.y) - a.y) < 2), x = l ? l.x + l.w / 2 : a.x;
      if (Math.abs(f.x - x) > 5) return f.sprint ? 0 : go(x, 4) | ahead(w, f, Math.sign(x - f.x)); if (Math.abs(f.vx) > 60 && way === 'down') return 0;
      return way === 'up' ? U : fresh(D);
    }
  }
  return 0;
}
/** Something in the way on this floor: jump over a crate, break a pane. */
function ahead(w: World, f: Fighter, dir: number) {
  const x = f.x + dir * 15, box = walls(w).find(b => x + 3 > b.x && x - 3 < b.x + b.w && f.y > b.y + 1 && f.y - 20 < b.y + b.h && (b.w < 40 || landed(w).some(o => o.x === b.x && o.y === b.y))); if (!box || f.mode !== 'move') return 0;
  if (box.w < 10) return f.prevInput & F ? 0 : F; // glass
  return f.prevInput & U ? 0 : U;
}
