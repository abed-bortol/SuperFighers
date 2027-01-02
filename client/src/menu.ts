// The start menu, the results and the pause screen. They lie over the game.
import { FEWEST, MAPS, PRACTICE, RANDOM_MAP } from '../../shared/map.ts';
import { TEAMS, sideOf, type Match } from '../../shared/match.ts';
import { BOT, EMPTY, GOALS, PERSON, notReady, type Seat } from '../../shared/protocol.ts';
import { POWERS, powerOf } from '../../shared/powers.ts';
import { LEVELS } from '../../shared/bots.ts';
import { ANIM, CREW, drawFrame, facePicture, isTall } from './fighters.ts';
import { thumb } from './scene.ts';

export const TEAM_COLORS = ['', '#ff6b57', '#5fb4ff', '#5fd38a', '#ffd24a'];
export interface MenuState { seats: Seat[]; goal: number; rise: boolean; powers: boolean; map: number; pool: number[]; me: number; online: boolean; running: boolean; host: number; room?: string }
export interface MenuActions { seat: (i: number, s: Partial<Seat>) => void; goal: (n: number) => void; rise: (on: boolean) => void; powers: (on: boolean) => void; map: (i: number) => void; start: () => void; walk: () => void; leave: () => void; invite: () => void; maps: () => void; keys: () => void }

export const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
export const button = (text: string, go: () => void, cls = '') => { const b = make('button', cls, text); b.onclick = () => { b.blur(); go(); }; return b; };
const choice = (label: string, options: [number, string][], value: number, go: (n: number) => void) => {
  const s = make('select'); s.setAttribute('aria-label', label); for (const [v, t] of options) s.add(new Option(t, String(v), false, v === value)); s.value = String(value); s.onchange = () => { s.blur(); go(Number(s.value)); }; return s;
};
const faces = CREW.map(c => facePicture(c, ANIM.guard[0]));
export const face = (crew: number) => { const i = make('img', 'mug'); i.src = faces[crew]; i.alt = ''; return i; };
const arrow = (by: number, label: string, go: () => void) => { const b = make('button', 'arrow', by < 0 ? '\u25C0' : '\u25B6'); b.onclick = go; b.setAttribute('aria-label', label); return b; };
const bodies = CREW.map(c => { const cv = make('canvas'), tall = isTall(c); cv.width = tall ? 38 : 30; cv.height = tall ? 40 : 32; cv.getContext('2d')!.drawImage(drawFrame(c, ANIM.guard[0]), tall ? -7 : -9, tall ? -4 : -11); return cv.toDataURL(); });
const portrait = (crew: number) => { const i = make('img'); i.src = bodies[crew]; i.alt = ''; return i; };
const thumbs: Record<number, string> = {}, mapName = (map: number) => map === RANDOM_MAP ? 'Random map' : MAPS[map].name;
const picture = (map: number) => { const i = make('img'); i.src = thumbs[map] ??= thumb(map).toDataURL(); i.alt = ''; return i; };
export const seatName = (s: Seat, i: number, me: number, online: boolean) => s.kind !== PERSON ? CREW[s.crew].name : i === me ? 'You' : online ? `Player ${i + 1}${s.away ? ' (away)' : ''}` : 'Player 2';

/** On one computer everything is yours to set; online that is up to the person who made the room. */
export const isBoss = (st: MenuState) => !st.online || st.host === st.me;
const hostName = (st: MenuState) => st.seats[st.host] ? seatName(st.seats[st.host], st.host, st.me, true) : 'The room maker';

export function drawMenu(box: HTMLElement, st: MenuState, act: MenuActions) {
  const keep = (document.activeElement as HTMLElement | null)?.dataset?.key;
  const list = make('div', 'slots'), boss = isBoss(st);
  st.seats.forEach((s, i) => {
    const mine = i === st.me, person = s.kind === PERSON, card = make('section', 'slot' + (s.kind ? '' : ' off') + (mine ? ' mine' : '')), mayChange = !st.online || mine || (boss && !person); card.style.setProperty('--team', (s.kind && TEAM_COLORS[s.team]) || 'transparent');
    card.setAttribute('aria-label', `Place ${i + 1}`);
    const turn = (by: number) => { const b = arrow(by, `Place ${i + 1}: ${by < 0 ? 'fighter before' : 'next fighter'}`, () => act.seat(i, { crew: (s.crew + by + CREW.length) % CREW.length })); b.dataset.key = `m${by}${i}`; b.hidden = !s.kind || !mayChange; return b; };
    const hero = make('div', 'hero'); hero.append(turn(-1), portrait(s.crew), turn(1));
    const kinds: [number, string][] = [[EMPTY, 'Nobody'], ...(!st.online && i === 1 ? [[PERSON, 'Player 2'] as [number, string]] : []), ...LEVELS.map((l, k) => [BOT + k, `Computer, ${l.toLowerCase()}`] as [number, string])];
    card.append(hero, make('b', '', s.kind ? CREW[s.crew].name : 'Empty')); if (st.powers && s.kind) { const p = POWERS[powerOf(s.crew)], line = make('small', 'power', p.name || 'No power yet'); line.title = p.about; card.append(line); }
    if (mine || (person && st.online)) card.append(make('p', 'whose', seatName(s, i, st.me, true) + (st.online && i === st.host ? ', room maker' : '')));
    else { const kind = choice(`Place ${i + 1}: who plays`, kinds, s.kind, n => act.seat(i, { kind: n })); kind.disabled = !mayChange; kind.dataset.key = 'k' + i; card.append(kind); }
    const team = choice(`Place ${i + 1}: team`, TEAMS.map((t, k) => [k, t]), s.team, n => act.seat(i, { team: n })); team.disabled = !s.kind || !mayChange; team.dataset.key = 't' + i; if (s.kind) card.append(team);
    list.append(card);
  });
  const side = make('div', 'side'), move = (n: number) => () => act.map((Math.max(0, st.map) + n + MAPS.length) % MAPS.length || RANDOM_MAP); // the random map takes the place of the practice room
  const pic = make('button', 'pic'), back = arrow(-1, 'Map before', move(-1)), next = arrow(1, 'Next map', move(1)); pic.onclick = act.maps; pic.dataset.key = 'p'; back.dataset.key = 'b'; next.dataset.key = 'n';
  pic.setAttribute('aria-label', 'Show all maps'); pic.append(picture(st.map)); if (boss) pic.append(make('span', '', 'All maps')); const bar = make('div', 'mapbar'); bar.append(back, make('b', '', st.map === RANDOM_MAP && st.pool.length ? `Random: ${st.pool.length} maps` : mapName(st.map)), next); if (st.map === RANDOM_MAP && st.pool.length) bar.title = pic.title = st.pool.map(mapName).join(', ');
  const goal = choice('Rounds to win', GOALS.map(n => [n, goalText(n)]), st.goal, act.goal); goal.dataset.key = 'g';
  const rise = choice('Rising water', [[0, 'Rising water: off'], [1, 'Rising water: on']], st.rise ? 1 : 0, n => act.rise(n === 1)); rise.dataset.key = 'r';
  const powers = choice('Special powers', [[0, 'Powers: off'], [1, 'Powers: on']], st.powers ? 1 : 0, n => act.powers(n === 1)); powers.dataset.key = 'o'; powers.title = 'When the bar is full, press block twice';
  const why = notReady(st.seats, st.online ? 2 : 1), start = button('Start match', act.start, 'go'); start.disabled = !!why; start.dataset.key = 's';
  if (!boss) for (const e of [pic, back, next, goal, rise, powers]) e.disabled = true;
  const walk = button(st.online ? 'Warm up' : 'Practice', act.walk), keys = button('Settings', act.keys), two = make('div', 'pair'); walk.dataset.key = 'w'; keys.dataset.key = 'e'; two.append(walk, keys);
  if (st.room) { const ask = button(`Invite friends: ${st.room}`, act.invite); ask.dataset.key = 'i'; side.append(ask); }
  side.append(pic, bar, goal, rise, powers, ...(boss ? [start, make('p', 'why', why)] : [make('p', 'why', `${hostName(st)} made this room, picks the map and the rules, and starts the match.`)]), two);
  const inner = make('div', 'inner'); inner.append(list, side); box.replaceChildren(inner); box.hidden = false;
  if (keep) box.querySelector<HTMLElement>(`[data-key="${keep}"]`)?.focus();
}

/** Every map at a glance. The practice room is only for walking around. "Select maps" turns a click into a tick, to draw random maps from only those. */
export function drawMaps(box: HTMLElement, st: MenuState, before: number[], pick: (i: number, pool?: number[]) => void, done: () => void) {
  const inner = make('div', 'panel atlas'), grid = make('div', 'maps'), now = st.map === RANDOM_MAP && st.pool.length ? undefined : st.map, chosen = new Set(st.pool.length ? st.pool : before), cards = new Map<number, HTMLButtonElement>(), all = [...MAPS.keys()].filter(i => i !== PRACTICE); let selecting = false;
  const title = make('h2'), choose = button('Select maps', () => { selecting = true; show(); }), top = make('div', 'maptop'), foot = make('div', 'mapfoot'); top.append(title, choose);
  const each = button('', () => { if (chosen.size === all.length) chosen.clear(); else for (const i of all) chosen.add(i); show(); }), go = button('', () => pick(RANDOM_MAP, all.filter(i => chosen.has(i))), 'go'), back = button('Back', () => { if (!selecting) { done(); return; } selecting = false; show(); });
  for (const i of [RANDOM_MAP, ...MAPS.keys()].sort((a, b) => Number(!a) - Number(!b))) {
    const b = make('button'); b.onclick = () => { if (!selecting) { pick(i); return; } if (chosen.has(i)) chosen.delete(i); else chosen.add(i); show(); };
    b.append(picture(i), make('b', '', mapName(i))); if (i === RANDOM_MAP) b.append(make('small', '', 'Any map, another every round')); if (!i) b.append(make('small', '', 'Only for practice')); cards.set(i, b); grid.append(b);
  }
  const show = () => {
    title.textContent = selecting ? 'Select the maps to play' : 'Choose a map'; choose.hidden = selecting; each.hidden = go.hidden = !selecting; inner.classList.toggle('select', selecting);
    each.textContent = chosen.size === all.length ? 'Select none' : 'Select all'; go.disabled = chosen.size < FEWEST; go.textContent = go.disabled ? `Select at least ${FEWEST} maps` : `Random from these ${chosen.size} maps`;
    for (const [i, b] of cards) { b.disabled = selecting && !all.includes(i); b.classList.toggle('ticked', all.includes(i) && (selecting ? chosen.has(i) : st.map === RANDOM_MAP && st.pool.includes(i))); b.setAttribute('aria-pressed', String(selecting ? chosen.has(i) : i === now)); }
  };
  foot.append(back, each, go); show(); inner.append(top, grid, foot); box.replaceChildren(inner); box.hidden = false; (inner.querySelector<HTMLElement>('[aria-pressed=true]') ?? choose).focus();
}

export function drawPause(box: HTMLElement, resume: () => void, again: () => void, keys: () => void, menu: () => void) {
  const inner = make('div', 'panel'); inner.append(make('h2', '', 'Paused'), button('Go on', resume, 'go'), button('Start again', again), button('Settings', keys), button('Back to the menu', menu)); box.replaceChildren(inner); box.hidden = false; inner.querySelector('button')!.focus();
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
