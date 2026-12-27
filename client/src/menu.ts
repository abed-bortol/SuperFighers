// The start menu, the results and the pause screen. They lie over the game.
import { MAPS } from '../../shared/map.ts';
import { TEAMS, sideOf, type Match } from '../../shared/match.ts';
import { BOT, EMPTY, GOALS, PERSON, notReady, type Seat } from '../../shared/protocol.ts';
import { LEVELS } from '../../shared/bots.ts';
import { ANIM, CREW, drawFrame } from './fighters.ts';
import { thumb } from './scene.ts';

export const TEAM_COLORS = ['', '#ff6b57', '#5fb4ff', '#5fd38a', '#ffd24a'];
export interface MenuState { seats: Seat[]; goal: number; rise: boolean; map: number; me: number; online: boolean; running: boolean; host: number; room?: string }
export interface MenuActions { seat: (i: number, s: Partial<Seat>) => void; goal: (n: number) => void; rise: (on: boolean) => void; map: (i: number) => void; start: () => void; walk: () => void; leave: () => void; invite: () => void }

export const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export const button = (text: string, go: () => void, cls = '') => { const b = make('button', cls, text); b.onclick = () => { b.blur(); go(); }; return b; };
const choice = (label: string, options: [number, string][], value: number, go: (n: number) => void) => {
  const s = make('select'); s.setAttribute('aria-label', label); for (const [v, t] of options) s.add(new Option(t, String(v), false, v === value)); s.value = String(value); s.onchange = () => { s.blur(); go(Number(s.value)); }; return s;
};
const faces = CREW.map(c => { const big = drawFrame(c, ANIM.guard[0]), cv = make('canvas'); cv.width = cv.height = 20; cv.getContext('2d')!.drawImage(big, big.width / 2 - 10, 10, 20, 20, 0, 0, 20, 20); return cv.toDataURL(); });
export const face = (crew: number) => { const i = make('img', 'mug'); i.src = faces[crew]; i.alt = ''; return i; };
const thumbs: HTMLCanvasElement[] = [];
export const seatName = (s: Seat, i: number, me: number, online: boolean) => s.kind !== PERSON ? CREW[s.crew].name : i === me ? 'You' : online ? `Player ${i + 1}${s.away ? ' (away)' : ''}` : 'Player 2';

/** On one computer everything is yours to set; online that is up to the person who made the room. */
export const isBoss = (st: MenuState) => !st.online || st.host === st.me;
const hostName = (st: MenuState) => st.seats[st.host] ? seatName(st.seats[st.host], st.host, st.me, true) : 'The room maker';

export function drawMenu(box: HTMLElement, st: MenuState, act: MenuActions) {
  const keep = (document.activeElement as HTMLElement | null)?.dataset?.key;
  const list = make('div', 'seats'), boss = isBoss(st);
  st.seats.forEach((s, i) => {
    const row = make('div', 'seat' + (s.kind ? '' : ' off')), mine = i === st.me, person = s.kind === PERSON; row.style.setProperty('--team', TEAM_COLORS[s.team] || 'transparent');
    const mug = button('', () => act.seat(i, { crew: (s.crew + 1) % CREW.length }), 'pick'); mug.append(face(s.crew)); mug.title = 'Next fighter'; mug.setAttribute('aria-label', `${CREW[s.crew].name}, change fighter`); const mayChange = !st.online || mine || (boss && !person); mug.disabled = !s.kind || !mayChange;
    const who = make('b', '', s.kind ? CREW[s.crew].name : 'Empty');
    const kinds: [number, string][] = person && (mine || st.online) ? [[PERSON, seatName(s, i, st.me, true) + (st.online && i === st.host ? ', room maker' : '')]] : [[EMPTY, 'Nobody'], ...(!st.online && i === 1 ? [[PERSON, 'Player 2, same keyboard'] as [number, string]] : []), ...LEVELS.map((l, k) => [BOT + k, `Computer, ${l.toLowerCase()}`] as [number, string])];
    const kind = choice(`Place ${i + 1}: who plays`, kinds, s.kind, n => act.seat(i, { kind: n })), team = choice(`Place ${i + 1}: team`, TEAMS.map((t, k) => [k, t]), s.team, n => act.seat(i, { team: n }));
    kind.disabled = kinds.length < 2 || !mayChange; team.disabled = !s.kind || !mayChange; kind.dataset.key = 'k' + i; team.dataset.key = 't' + i; mug.dataset.key = 'm' + i;
    row.append(mug, who, kind, team); list.append(row);
  });
  const side = make('div', 'side'), pic = make('div', 'pic'), move = (n: number) => () => act.map((st.map - 1 + n + MAPS.length - 1) % (MAPS.length - 1) + 1); // all but the practice room
  const back = button('\u25C0', move(-1)), next = button('\u25B6', move(1)); back.setAttribute('aria-label', 'Map before'); next.setAttribute('aria-label', 'Next map'); back.dataset.key = 'b'; next.dataset.key = 'n';
  pic.append(thumbs[st.map] ??= thumb(st.map)); const bar = make('div', 'mapbar'); bar.append(back, make('b', '', MAPS[st.map].name), next);
  const goal = choice('Rounds to win', GOALS.map(n => [n, goalText(n)]), st.goal, act.goal); goal.dataset.key = 'g';
  const rise = choice('Rising water', [[0, 'Rising water: off'], [1, 'Rising water: on']], st.rise ? 1 : 0, n => act.rise(n === 1)); rise.dataset.key = 'r';
  const why = notReady(st.seats, st.online ? 2 : 1), start = button('Start match', act.start, 'go'); start.disabled = !!why; start.dataset.key = 's';
  if (!boss) for (const e of [back, next, goal, rise]) e.disabled = true;
  const walk = button(st.online ? 'Warm up together' : 'Practice', act.walk); walk.dataset.key = 'w';
  if (st.room) { const ask = button(`Invite friends: ${st.room}`, act.invite); ask.dataset.key = 'i'; side.append(ask); }
  side.append(pic, bar, goal, rise, ...(boss ? [start, make('p', 'why', why)] : [make('p', 'why', `${hostName(st)} made this room, picks the map and the rules, and starts the match.`)]), walk);
  const inner = make('div', 'inner'); inner.append(list, side); box.replaceChildren(inner); box.hidden = false;
  if (keep) box.querySelector<HTMLElement>(`[data-key=${keep}]`)?.focus();
}

export function drawPause(box: HTMLElement, resume: () => void, again: () => void, menu: () => void) {
  const inner = make('div', 'panel'); inner.append(make('h2', '', 'Paused'), button('Go on', resume, 'go'), button('Start again', again), button('Back to the menu', menu)); box.replaceChildren(inner); box.hidden = false; inner.querySelector('button')!.focus();
}
export const goalText = (n: number) => n === 0 ? 'Endless rounds' : n === 1 ? 'One round' : `First to win ${n}`;
export const winnerName = (m: Match, side: number, seats: Seat[], me: number, online: boolean) => side >= 10 ? seatName(seats[side - 10], side - 10, me, online) : TEAMS[side];
export function drawResults(box: HTMLElement, m: Match, st: MenuState, again: () => void, menu: () => void) {
  const inner = make('div', 'panel'), side = m.winner, name = winnerName(m, side, st.seats, st.me, st.online), h = make('h2', '', name === 'You' ? 'You win the match!' : `${name} wins the match`); if (side < 10) h.style.color = TEAM_COLORS[side];
  const row = make('div', 'row'); row.append(...(isBoss(st) ? [button('Play again', again, 'go'), button('Back to the menu', menu)] : [make('p', 'why', `Waiting for ${hostName(st)}, who made this room.`)])); inner.append(h, ranking(m, st, side), row); box.replaceChildren(inner); box.hidden = false;
}
/** Everyone in the match with their points, which are the rounds they have won. The best come first, team mates together. */
function ranking(m: Match, st: MenuState, winner = 0) {
  const list = make('ol'); m.teams.map((t, i) => ({ t, i })).filter(q => q.t >= 0 && st.seats[q.i]?.kind).sort((a, b) => m.wins[b.i] - m.wins[a.i] || sideOf(m, a.i) - sideOf(m, b.i)).forEach(({ i, t }) => {
    const li = make('li', sideOf(m, i) === winner ? 'won' : ''); li.style.setProperty('--team', TEAM_COLORS[t] || 'transparent'); li.append(face(st.seats[i].crew), make('b', '', seatName(st.seats[i], i, st.me, st.online)), make('span', '', `${m.wins[i]} ${m.wins[i] === 1 ? 'point' : 'points'}`)); list.append(li);
  });
  return list;
}
/** The leaderboard, shown while Tab is down. */
export function drawBoard(box: HTMLElement, m: Match, st: MenuState) {
  const inner = make('div', 'panel'); inner.append(make('h2', '', 'Leaderboard'), make('p', '', `Round ${m.round}. ${goalText(m.goal)}`), ranking(m, st)); box.replaceChildren(inner);
}
