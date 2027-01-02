// One room: its people, its seats and its match. Rooms know nothing about each other.
import type { WebSocket } from 'ws';
import { freshRoom, spotOf, type Spot } from '../shared/arms.ts';
import { MAPS, RANDOM_MAP, arenaFor, poolOf, randomArena } from '../shared/map.ts';
import { DEFAULT_TUNING, leave, newFighter, step, type World } from '../shared/sim.ts';
import { botInput, newBrain, type Brain } from '../shared/bots.ts';
import { powerOf } from '../shared/powers.ts';
import { cheat } from '../shared/cheats.ts';
import { MATCH_OVER, newMatch, sideOf } from '../shared/match.ts';
import { BOT, CREWS, EMPTY, GOALS, MAX_PLAYERS, PERSON, asList, changes, notReady, packWorld, type Seat, type ToClient } from '../shared/protocol.ts';

/** `lost` is when the connection broke; 0 while connected. The place is kept for a while. */
export interface Player { ws: WebSocket; key: string; slot: number; lost: number; queue: { s: number; b: number; v: number }[]; sees: number; got: number; used: number; held: number; dry: number; ready: boolean; spare: number; seen: number;
  /** The number of the last picture sent to them, and the newest moment they have shown us they are at. */ base: number; at: number }
/** How far back a hit may reach for someone with a slow connection, in ticks: a quarter of a second. */
export const LOOK_BACK = 15;
const FULL = 16_000; // bytes still waiting for a slow line; more pictures would only make it later
/** Someone this many ticks behind gets a picture only now and then, or old ones would pile up on the way to them. */
const BEHIND = 75, NOW_AND_THEN = 15;
const fresh = () => ({ lost: 0, queue: [], sees: 0, got: 0, used: 0, held: 0, dry: 0, ready: false, spare: 99, seen: 0, base: -1, at: 0 });

export const send = (ws: WebSocket, m: ToClient) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); };
const range = (n: unknown, most: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;
const crewId = (n: unknown) => range(n, CREWS - 1) ? n as number : 0;

/** Other weapons every time. */
const luck = () => Math.floor(Math.random() * 1e9);
export type Room = ReturnType<typeof newRoom>;
export function newRoom(code: string, map: number, every = 1) {
  const WAIT_FOR = every + 1; // inputs kept in hand to hide small delivery gaps
  let { starts } = MAPS[map], changed = 0, played = -1, goal = 2, rise = false, random = false, pool: number[] = [], powers = false, host = -1, emptySince = Date.now();
  const players = new Map<number, Player>(), brains = new Map<number, Brain>();
  const nobody = (i: number): Seat => ({ kind: EMPTY, crew: i % CREWS, team: 0 }), seats = Array.from({ length: MAX_PLAYERS }, (_, i) => nobody(i));
  const world: World = { tick: 0, ...freshRoom(map, luck()), fighters: starts.map(p => ({ ...newFighter(p.x, p.y), active: false })) };
  const here = () => [...players.values()].filter(p => !p.lost);
  const who = () => { for (const p of here()) send(p.ws, { t: 'who', p: seats, goal, rise, host, random, pool, powers }); };
  /** What each place can do, and in a match only when powers are on. */
  const able = () => seats.map(s => powers && s.kind ? powerOf(s.crew) : 0);
  /** Back to walking around freely, without a match. */
  const free = () => { brains.clear(); Object.assign(world, freshRoom(map, luck()), { match: undefined, fighters: starts.map((p, i) => ({ ...newFighter(p.x, p.y), face: p.face ?? 1, active: players.has(i) })) }); };

  function join(ws: WebSocket, key: string, crew: unknown): Player | undefined {
    const known = key ? [...players.values()].find(p => p.key === key) : undefined;
    if (known) { // back again: the same place, fighter and points
      const old = known.ws; Object.assign(known, fresh(), { ws }); delete seats[known.slot].away;
      send(old, { t: 'no', why: 'moved' }); old.close(); send(ws, { t: 'hi', i: known.slot, room: code }); who(); return known;
    }
    // A free place, or else that of a computer fighter
    const empty = seats.findIndex(s => !s.kind), slot = empty >= 0 ? empty : seats.findIndex(s => s.kind >= BOT), taken = slot >= 0 && seats[slot].kind >= BOT;
    if (slot < 0) return;
    const me: Player = { ws, key, slot, ...fresh() }; players.set(slot, me); if (host < 0) host = slot;
    seats[slot] = { kind: PERSON, crew: crewId(crew), team: seats[slot].team }; brains.delete(slot);
    if (!world.match) world.fighters[slot] = { ...newFighter(starts[slot].x, starts[slot].y), face: starts[slot].face ?? 1 };
    else if (taken) { if (!world.match.teams[slot]) world.match.wins[slot] = 0; } else world.match.teams[slot] = 0; // in from the next round
    if (world.match) world.match.powers = able();
    send(ws, { t: 'hi', i: slot, room: code }); who(); return me;
  }

  function remove(me: Player) {
    players.delete(me.slot); if (host === me.slot) host = (here()[0] ?? [...players.values()][0])?.slot ?? -1; // the next person looks after the room
    leave(world, me.slot); seats[me.slot] = nobody(me.slot);
    const m = world.match;
    if (m) {
      m.teams[me.slot] = -1; m.wins[me.slot] = 0; // the next one here starts from zero
      if (!m.goal && new Set(m.teams.flatMap((t, i) => t < 0 ? [] : [sideOf(m, i)])).size < 2) free(); // nobody left to play against, and it would never end
    }
    who();
    if (!players.size) { free(); seats.forEach((_, i) => { seats[i] = nobody(i); }); goal = 2; rise = false; random = false; pool = []; powers = false; emptySince = Date.now(); } // an empty room is a fresh room
  }
  /** The connection broke: the fighter stands still and the place waits. */
  function lose(me: Player) { me.lost = Date.now(); me.held = 0; me.queue = []; seats[me.slot].away = true; who(); }
  /** Give up on people who have been away for too long. */
  function tidy(hold: number) { for (const p of [...players.values()]) if (p.lost && Date.now() - p.lost > hold) remove(p); }

  function message(me: Player, m: any) {
    const boss = me.slot === host; // only who made the room changes the settings and the computer fighters
    if (m.t === 'crew') { seats[me.slot].crew = crewId(m.c); if (world.match) world.match.powers = able(); who(); }
    else if (m.t === 'seat' && !world.match && range(m.i, MAX_PLAYERS - 1) && m.s && typeof m.s === 'object') {
      const s = seats[m.i], own = m.i === me.slot; if (!own && (!boss || s.kind === PERSON)) return; // people choose their own fighter and team
      if (range(m.s.team, 4)) s.team = m.s.team; if (range(m.s.crew, CREWS - 1)) s.crew = m.s.crew;
      if (!own && range(m.s.kind, BOT + 2) && m.s.kind !== PERSON) s.kind = m.s.kind;
      who();
    } else if (m.t === 'cheat' && typeof m.c === 'string') send(me.ws, { t: 'said', text: cheat(world, m.c, me.slot) });
    else if (m.t === 'goal' && boss && !world.match && GOALS.includes(m.n)) { goal = m.n; who(); }
    else if (m.t === 'rise' && boss && !world.match && typeof m.on === 'boolean') { rise = m.on; who(); }
    else if (m.t === 'powers' && boss && !world.match && typeof m.on === 'boolean') { powers = m.on; who(); }
    else if (m.t === 'start' && boss && (!world.match || world.match.phase === MATCH_OVER)) {
      if (notReady(seats, 2)) return; brains.clear(); seats.forEach((s, i) => { if (s.kind >= BOT) brains.set(i, newBrain(s.kind - BOT)); });
      map = random ? randomArena(played, undefined, pool) : arenaFor(map); played = map; starts = MAPS[map].starts; const { tick } = world; Object.assign(world, newMatch(map, seats.map(s => s.kind ? s.team : -1), goal, rise, luck(), random, pool, able()), { tick }); who();
    } else if (m.t === 'stop' && boss && world.match) { free(); who(); }
    else if (m.t === 'map' && boss && (!world.match || world.match.phase === MATCH_OVER) && (m.m === RANDOM_MAP || Number.isInteger(m.m) && MAPS[m.m])) {
      if (m.m === RANDOM_MAP || m.m === map) { random = m.m === RANDOM_MAP; pool = random ? poolOf(m.pool) : []; who(); return; }
      if (Date.now() - changed <= 300) return;
      if (random) { random = false; pool = []; who(); }
      map = m.m; changed = Date.now(); ({ starts } = MAPS[map]); free();
    }
    else if (m.t === 'in' && Number.isInteger(m.s) && Array.isArray(m.b) && m.b.length <= 30) {
      if (Number.isInteger(m.v) && m.v <= world.tick) me.at = m.v;
      for (let i = 0; i < m.b.length; i++) {
        const s = m.s + i, b = m.b[i];
        if (s <= me.got || !Number.isInteger(b) || me.queue.length > 90) continue;
        me.got = s; me.queue.push({ s, b: b & 255, v: Number.isInteger(m.v) ? m.v : 0 });
      }
    }
  }

  /** One input per tick. Repeat the last one through a gap, and catch up gently after it. */
  function nextInput(p: Player) {
    if (!p.ready && p.queue.length >= WAIT_FOR) p.ready = true;
    const first = p.ready ? p.queue.shift() : undefined; p.sees = first ? first.v : p.sees && p.sees + 1;
    if (!first) { p.ready = false; if (++p.dry > 20) p.held = 0; return p.held; }
    p.dry = 0; p.used = first.s; p.held = first.b;
    // Inputs that always sit waiting are pure delay, left over from an earlier hiccup: use one up
    p.spare = Math.min(p.spare, p.queue.length);
    const late = ++p.seen >= 45 && p.spare >= WAIT_FOR;
    if (p.seen >= 45) { p.seen = 0; p.spare = 99; }
    if (late || p.queue.length > 6) { const extra = p.queue.shift()!; p.used = extra.s; p.held = extra.b; return first.b | extra.b; }
    return p.held;
  }

  /** Where everyone was in the last moments. A new map or round starts empty. */
  let past: { tick: number; at: (Spot | undefined)[] }[] = [], scene = '';
  /** One sixtieth of a second. The game waits while nobody is connected. */
  function tick() {
    const now = here(); if (!now.length) return;
    const inputs = world.fighters.map(() => 0);
    for (const p of now) inputs[p.slot] = nextInput(p);
    for (const [i, b] of brains) inputs[i] = botInput(world, i, b);
    if (!world.match) for (const p of now) world.fighters[p.slot].power = powerOf(seats[p.slot].crew); // warming up: everyone can try theirs
    step(world, inputs, DEFAULT_TUNING, undefined, (i, j) => {
      const v = players.get(i)?.sees; if (!v || v >= world.tick - 1) return; // computers see everyone where they are
      return past.find(p => p.tick >= Math.max(v, world.tick - LOOK_BACK))?.at[j];
    });
    if (world.map !== map) { played = map = world.map; ({ starts } = MAPS[map]); } // a new round on a random map
    const place = `${world.map}/${world.match?.round}`; if (place !== scene) { scene = place; past = []; }
    past.push({ tick: world.tick, at: world.fighters.map(f => f.active ? spotOf(f) : undefined) }); if (past.length > LOOK_BACK) past.shift();
  }
  /** Show everyone the game as it is now. Written once for all of them, and mostly only what changed. */
  let list: unknown[] | undefined, count = 0, shown = -1;
  function show() {
    const now = here(); if (!now.length || world.tick - shown < every && world.tick >= shown) return;
    const w = packWorld(world), next = asList(w), diff = list && JSON.stringify(changes(list, next) ?? [0]); let whole = '';
    list = next; count++; shown = world.tick;
    for (const p of now) {
      const { ws } = p, stalled = ws.bufferedAmount > FULL || p.at && world.tick - p.at > BEHIND && world.tick % NOW_AND_THEN >= every;
      if (stalled || ws.readyState !== ws.OPEN) continue;
      ws.send(diff && p.base === count - 1 ? `{"t":"d","a":${p.used},"d":${diff}}` : `{"t":"s","a":${p.used},${whole ||= JSON.stringify(w).slice(1)}`); p.base = count;
    }
  }
  return { code, world, players, join, remove, lose, tidy, message, tick, show, get emptyFor() { return players.size ? 0 : Date.now() - emptySince; } };
}
