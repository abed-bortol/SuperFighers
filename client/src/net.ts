// Online play. Your own fighter moves at once (prediction) and is corrected by the
// server; everyone else is drawn slightly in the past so their movement stays smooth.
import { HELD, loadAt, ridden, spotOf, type Boom, type Fire, type Item, type Prop, type Shot } from '../../shared/arms.ts';
import { DEFAULT_TUNING, step, type Fighter, type World } from '../../shared/sim.ts';
import { asList, asPacked, change, unpackWorld, type Seat, type ToClient, type ToServer } from '../../shared/protocol.ts';

export interface Shown { slot: number; f: Fighter; x: number; y: number; crew: number; me: boolean }
/** Everything in the room besides the fighters, as it should be drawn. */
export interface Things { shots: Shot[]; fires: Fire[]; items: Item[]; props: Prop[]; booms: Boom[] }
/** Did a fighter lose health between two frames? Real damage is at least 1. Smaller steps back are only our guess of the slow healing being corrected. */
export const wasHit = (before: number, now: number) => before - now > .5;
/** A shot moved a little along its path, for frames between two ticks. */
export const along = (s: Shot, ticks: number): Shot => s.stuck >= 0 && !ridden(s) ? s : { ...s, x: s.x + s.vx * ticks / 60, y: s.y + s.vy * ticks / 60 };
/** The same for a crate or drum that flies or falls. */
export const glide = (p: Prop, ticks: number): Prop => p.go === HELD || (!p.vx && !p.vy) ? p : { ...p, x: p.x + p.vx * ticks / 60, y: p.y + p.vy * ticks / 60 };
interface Snap { world: World; at: number }
interface Trace { x: number; y: number; ox: number; oy: number; live: boolean }
const TICK_MS = 1000 / 60;
const GLIDE = 130; // pixels per second
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export class NetGame {
  me = -1;
  seats: Seat[] = [];
  goal = 2;
  rise = false; powers = false; random = false; pool: number[] = [];
  /** The place of the person who made the room. */
  host = -1;
  world?: World;
  ping = 0;
  /** The longest the server itself was held up lately, in ms. */
  busy = 0;
  private list?: unknown[];
  /** Visible corrections of our own fighter, for the connection panel. */
  fixes = 0;
  private pending: { s: number; b: number; v: number }[] = [];
  private seq = 0;
  private unsent: number[] = [];
  /** Ticks between two pictures from the server. Our buttons go out in the same rhythm. */
  private apart = 1;
  private snaps: Snap[] = [];
  private prev: { x: number; y: number }[] = [];
  private traces = new Map<number, Trace>();
  /** Someone we grabbed in a dive: predicted together with us. */
  private mine = -1;
  private lag = 60;
  /** The past moment the others are drawn at. */
  private then?: { world: World; ahead: number };
  private lastFrame = 0;
  private playhead = 0;
  constructor(private send: (m: ToServer) => void) {}

  receive(m: ToClient, now: number) {
    if (m.t === 'hi') this.me = m.i;
    else if (m.t === 'who') { this.seats = m.p; this.goal = m.goal; this.rise = m.rise; this.host = m.host; this.random = m.random; this.pool = m.pool; this.powers = m.powers; }
    else if (m.t === 'pong') { this.busy = m.w ?? 0; const p = now - m.n; this.ping = this.ping ? mix(this.ping, p, 0.3) : p; }
    else if (m.t === 's' || m.t === 'd') {
      if (m.t === 'd' && !this.list) return;
      this.list = m.t === 's' ? asList(m) : change(this.list, m.d) as unknown[]; if (this.me < 0) return;
      const world = unpackWorld(asPacked(this.list));
      if (this.world && (this.world.map !== world.map || (this.world.match?.round ?? 0) !== (world.match?.round ?? 0))) { this.snaps = []; this.traces.clear(); this.mine = -1; this.world = undefined; } // another map, or a new round
      const gap = world.tick - (this.snaps.at(-1)?.world.tick ?? -99); if (gap > 0 && gap < 3) this.apart = gap;
      this.snaps.push({ world, at: now }); if (this.snaps.length > 120) this.snaps.shift();
      this.correct(world, m.a);
    }
  }

  /** Start from the server's truth, then replay the inputs it has not used yet. */
  private correct(truth: World, used: number) {
    const old = this.world;
    this.pending = this.pending.filter(p => p.s > used);
    this.world = structuredClone(truth);
    this.prev = this.world.fighters.map(f => ({ x: f.x, y: f.y }));
    for (const p of this.pending) this.predict(p.b, p.v);
    if (!old) return;
    for (const i of [this.me, this.mine]) {
      const a = old.fighters[i], b = this.world.fighters[i], t = this.traces.get(i);
      if (!a?.active || !b?.active || !t?.live) continue;
      const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
      if (d < 0.01) continue;
      if (d > 60) { t.ox = t.oy = 0; continue; }
      t.ox += dx; t.oy += dy; if (i === this.me && d > 2) this.fixes++;
    }
  }

  private predict(b: number, v: number) {
    const w = this.world!, only = new Set([this.me]); if (this.mine >= 0) only.add(this.mine);
    this.prev = w.fighters.map(f => ({ x: f.x, y: f.y }));
    const inputs = w.fighters.map((_, i) => i === this.me ? b : 0);
    let k = this.snaps.length - 1; while (k > 0 && this.snaps[k].world.tick > v) k--; const then = this.snaps[k]?.world; // the server judges our hits by what we saw, so we do too
    step(w, inputs, DEFAULT_TUNING, only, (i, j) => { const o = then?.fighters[j]; return i === this.me && j !== this.mine && o?.active ? spotOf(o) : undefined; });
    const own = w.fighters[this.me], held = own.holding >= 0 ? own.holding : own.carrying;
    if (held >= 0) this.mine = held;
    else if (this.mine >= 0 && !w.fighters[this.mine]) this.mine = -1;
    else if (this.mine >= 0 && !['carried', 'held', 'down'].includes(w.fighters[this.mine].mode) && !(w.fighters[this.mine].mode === 'ko' && w.fighters[this.mine].struck)) this.mine = -1;
  }

  /** Call 60 times a second. */
  tick(b: number) {
    if (!this.world || this.me < 0 || this.pending.length > 120) return; // stalled: wait for the server
    const v = Math.round(this.playhead); this.pending.push({ s: ++this.seq, b, v }); this.unsent.push(b);
    this.predict(b, v);
    if (this.unsent.length >= this.apart) { this.send({ t: 'in', s: this.seq - this.unsent.length + 1, b: this.unsent, v }); this.unsent = []; }
  }

  /** Which moment of the past to draw the others at, in server ticks. */
  private pastTick(now: number, dt: number) {
    const lead = this.snaps.map(s => s.world.tick * TICK_MS - s.at).sort((a, b) => b - a);
    const uneven = lead[0] - lead[Math.floor(lead.length * 0.95)];
    this.lag = mix(this.lag, Math.min(250, 28 + (this.apart - 1) * TICK_MS + uneven), 1 - Math.exp(-dt * 1.5));
    const goal = (now + lead[0] - this.lag) / TICK_MS, gap = goal - this.playhead, by = dt * 60;
    // Never jump: after a gap in delivery, play a little faster until we have caught up
    this.playhead = Math.abs(gap) > 45 ? goal : this.playhead + Math.max(by * 0.6, Math.min(by * 1.5, gap));
    return this.playhead = Math.min(this.playhead, this.snaps.at(-1)!.world.tick);
  }

  /** Our own shots are predicted; everything else belongs to the past we draw the others in. Call after frame(). */
  things(alpha: number): Things {
    const w = this.world!, { world: p, ahead } = this.then!, mine = (o: { owner: number }) => o.owner === this.me, moved = (s: Shot) => (ridden(s) ? s.stuck : s.owner) === this.me;
    const live = w.shots.filter(moved), known = new Set(live.map(s => s.id)); // a rocket that just hit us is still flying in the past view
    return {
      shots: [...live.map(s => along(s, alpha - 1)), ...p.shots.filter(s => !moved(s) && !known.has(s.id)).map(s => along(s, ahead))],
      booms: [...w.booms.filter(mine), ...p.booms.filter(b => !mine(b))], fires: p.fires, items: p.items,
      props: p.props.map((q, i) => w.props[i].by === this.me + 1 ? glide(w.props[i], alpha - 1) : glide(q, ahead)), // what we hold or threw last is ours too
    };
  }

  frame(now: number, alpha: number): Shown[] {
    const w = this.world, newest = this.snaps.at(-1); if (!w || !newest) return [];
    const dt = Math.min(0.1, (now - this.lastFrame) / 1000); this.lastFrame = now;
    const past = this.pastTick(now, dt), fade = Math.exp(-dt * 12);
    let k = this.snaps.length - 1; while (k > 0 && this.snaps[k].world.tick > past) k--;
    const a = this.snaps[k].world, b = this.snaps[Math.min(k + 1, this.snaps.length - 1)].world;
    const t = b.tick > a.tick ? Math.max(0, Math.min(1, (past - a.tick) / (b.tick - a.tick))) : 0;
    this.then = { world: a, ahead: Math.max(0, Math.min(2, past - a.tick)) };
    const out: Shown[] = [];
    newest.world.fighters.forEach((n, slot) => {
      if (!n.active) { this.traces.delete(slot); return; }
      const live = !!w.fighters[slot] && (slot === this.me || slot === this.mine) && !(slot === this.me && (['carried', 'held'].includes(w.fighters[slot].mode) || (w.fighters[slot].mode === 'ko' && w.fighters[slot].modeT > .5))); // our own body: others move it
      let f: Fighter, x: number, y: number;
      if (live) {
        f = w.fighters[slot]; const p = this.prev[slot] ?? f, jump = Math.hypot(f.x - p.x, f.y - p.y) > 40;
        x = jump ? f.x : mix(p.x, f.x, alpha); y = jump ? f.y : mix(p.y, f.y, alpha);
      } else {
        const p = a.fighters[slot]?.active ? a.fighters[slot] : n, q = b.fighters[slot]?.active ? b.fighters[slot] : p;
        const jump = Math.hypot(q.x - p.x, q.y - p.y) > 60;
        f = { ...p, modeT: p.modeT + t * (b.tick - a.tick) / 60 };
        x = jump ? p.x : mix(p.x, q.x, t); y = jump ? p.y : mix(p.y, q.y, t);
        if (p.onCargo && q.onCargo === p.onCargo) { // keep riders on the container as we see it
          const seen = loadAt(w, p.onCargo - 1, w.tick - 1 + alpha), then = loadAt(b, p.onCargo - 1, mix(a.tick, b.tick, t)); if (seen && then) { x += seen.x - then.x; y += seen.y - then.y; }
        }
      }
      // One view of everyone's health, also when a grab switches them between predicted and past: or the same hit would show twice
      const health = slot === this.me ? w.fighters[slot].health : (a.fighters[slot]?.active ? a.fighters[slot] : n).health; if (f.health !== health) f = { ...f, health };
      let tr = this.traces.get(slot);
      if (!tr) this.traces.set(slot, tr = { x, y, ox: 0, oy: 0, live });
      if (tr.live !== live) { // switching between predicted and past: glide over
        const far = Math.hypot(tr.x - x, tr.y - y) > 120; tr.ox = far ? 0 : tr.x - x; tr.oy = far ? 0 : tr.y - y; tr.live = live;
      }
      // Corrections fade out, but never faster than GLIDE, so a big one is a short glide and not a jerk
      const off = Math.hypot(tr.ox, tr.oy), keep = off ? Math.max(fade, 1 - GLIDE * dt / off) : 0;
      tr.ox *= keep; tr.oy *= keep; tr.x = x + tr.ox; tr.y = y + tr.oy;
      out.push({ slot, f, x: tr.x, y: tr.y, crew: this.seats[n.of < 0 ? slot : n.of]?.crew ?? 0, me: slot === this.me });
    });
    return out;
  }
}

/** Pretends to be a slower connection: extra delay, and lost packets that hold up the ones behind them. */
export class SlowLine {
  delay = 0; // both ways together, in ms
  loss = 0; // 0 to 1
  private due = [0, 0];
  private line: (() => void)[][] = [[], []];
  pass(way: 0 | 1, go: () => void) {
    if (!this.delay && !this.loss) { if (!this.line[way].length) { go(); return; } }
    const now = performance.now(), half = this.delay / 2;
    const at = now + half * (0.9 + Math.random() * 0.2) + (Math.random() < this.loss ? Math.max(40, this.delay) : 0);
    this.due[way] = Math.max(this.due[way], at);
    this.line[way].push(go); setTimeout(() => this.line[way].shift()!(), this.due[way] - now); // whichever timer is first, the first in line goes: a real connection never swaps messages
  }
}
