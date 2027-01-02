// A match: rounds, teams, the score, and the storm that ends a round that takes too long.
import { addFire, chance, explode, freshRoom, mapOf } from './arms.ts';
import { MAPS, randomArena } from './map.ts';
import { newFighter, type Fighter, type World } from './sim.ts';

/** Getting ready, fighting, round decided, match decided. */
export const READY = 0, FIGHT = 1, ROUND_OVER = 2, MATCH_OVER = 3;
export interface Match {
  phase: number;
  /** Ticks since this phase began. */
  t: number;
  round: number;
  /** Rounds to win, 0 to go on without end. */
  goal: number;
  /** For each place: team 1 to 4, 0 for no team, -1 for an empty place. */
  teams: number[];
  wins: number[];
  /** The side that won the last round (see sideOf), 0 for nobody. */
  winner: number;
  /** How far the water has risen. */
  tide: number;
  /** Chosen before the match: does the water rise after a minute? */
  rise: boolean;
  /** Another map every round. Only known where the real match runs. */
  /** The power of each place, 0 for none. Only known where the real match runs. */ powers?: number[];
  random?: boolean; /** Only these maps, or all when it is empty. */ pool?: number[];
  /** Lightning: where, and the ticks until it strikes. Below 0 it has just struck. */
  bolt?: { x: number; y: number; t: number };
}
export const READY_TICKS = 110, OVER_TICKS = 210, DECIDE = 45;
/** If chosen, the water starts to rise after a minute and covers any map in about 70 seconds more. */
export const TIDE_AT = 3600, TIDE_WARN = 3300;
const TIDE_SECONDS = 70, BOLT_AT = 900, BOLT_WARN = 80;
export const TEAMS = ['No team', 'Red team', 'Blue team', 'Green team', 'Yellow team'];

export const sideOf = (m: Match, i: number) => m.teams[i] > 0 ? m.teams[i] : 10 + i;
/** Team mates cannot hit each other with F, and a dive does not hurt them. Guns, bombs, boxes, carrying and throwing work on everyone. */
export const mates = (w: World, i: number, j: number) => !!w.match && i !== j && w.match.teams[i] > 0 && w.match.teams[i] === w.match.teams[j];
export const seaOf = (w: World) => mapOf(w).sea - (w.match?.tide ?? 0);
export const standing = (f: Fighter) => f.active && f.mode !== 'ko' && f.health > 0;

/** `teams` as in Match, one entry for each place. */
export function newMatch(map: number, teams: number[], goal: number, rise = false, dice = 1, random = false, pool: number[] = [], powers: number[] = []): World {
  const w: World = { tick: 0, fighters: [], ...freshRoom(map, dice) };
  w.match = { phase: READY, t: 0, round: 0, goal, teams, wins: teams.map(() => 0), winner: 0, tide: 0, rise, random, pool, powers };
  nextRound(w); return w;
}
/** Everyone back in, spread over the map, team mates close to each other. */
export function nextRound(w: World) {
  const m = w.match!, id = m.random && m.round ? randomArena(w.map, chance(w.dice, 31), m.pool) : w.map, map = MAPS[id], tick = w.tick; Object.assign(w, freshRoom(id, w.dice), { tick });
  Object.assign(m, { phase: READY, t: 0, round: m.round + 1, winner: 0, tide: 0, bolt: undefined });
  const inside = m.teams.map((t, i) => ({ t, i })).filter(p => p.t >= 0).sort((a, b) => sideOf(m, a.i) - sideOf(m, b.i)), starts = [...map.starts].sort((a, b) => a.x - b.x);
  w.fighters = m.teams.map(() => ({ ...newFighter(starts[0].x, starts[0].y), active: false }));
  inside.forEach((p, k) => { const s = starts[Math.floor(((k + m.round - 1) % inside.length) * starts.length / inside.length)]; w.fighters[p.i] = { ...newFighter(s.x, s.y), face: s.face ?? 1, power: m.powers?.[p.i] ?? 0 }; });
}
export const sidesLeft = (w: World) => new Set(w.fighters.flatMap((f, i) => standing(f) ? [sideOf(w.match!, i)] : []));

/** One tick of the match, only where the real match runs. */
export function stepMatch(w: World) {
  const m = w.match!, map = mapOf(w); m.t++;
  if (m.phase === READY) { if (m.t >= READY_TICKS) { m.phase = FIGHT; m.t = 0; } return; }
  if (m.bolt && --m.bolt.t < -14) m.bolt = undefined;
  if (m.phase === MATCH_OVER) return;
  if (m.phase === ROUND_OVER) {
    if (m.t < OVER_TICKS) return;
    if (m.goal && Math.max(...m.wins) >= m.goal) { m.phase = MATCH_OVER; m.t = 0; } else nextRound(w);
    return;
  }
  if (m.rise && m.t > TIDE_AT) m.tide += map.h / TIDE_SECONDS / 60;
  // Lightning looks for someone, and strikes the highest thing there. Indoors is safe
  if (map.theme !== 'pump' && !m.bolt && m.t > BOLT_AT && (m.t - BOLT_AT) % 600 === 1) {
    const alive = w.fighters.filter(standing), f = alive[Math.floor(chance(w.tick, 3) * alive.length)];
    if (f) { const x = Math.max(20, Math.min(map.w - 20, f.x + (chance(w.tick, 4) - 0.5) * 140)); m.bolt = { x, y: Math.min(seaOf(w), ...[...map.solids, ...map.platforms].filter(b => x >= b.x && x <= b.x + b.w).map(b => b.y)), t: BOLT_WARN }; }
  }
  if (m.bolt?.t === 0) { explode(w, 800000 + m.t, -1, m.bolt.x, m.bolt.y - 4, 42, 45, true); addFire(w, m.bolt.x, m.bolt.y - 2, 200); }
  // A moment is left for the last two to fall together, which is a draw
  const left = sidesLeft(w); if (left.size > 1) { m.winner = 0; return; }
  if (++m.winner < DECIDE) return; // counts while only one side is left
  const side = [...left][0] ?? 0; m.winner = side; m.teams.forEach((t, i) => { if (t >= 0 && sideOf(m, i) === side) m.wins[i]++; });
  m.phase = ROUND_OVER; m.t = 0;
}
