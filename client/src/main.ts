import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Sprite, Text, Texture, TilingSprite } from 'pixi.js';
import { CRANE_DECK, MAPS, RANDOM_MAP, arenaFor, poolOf, randomArena, type Box } from '../../shared/map.ts';
import { ESCAPE, STRIKES } from '../../shared/melee.ts';
import { BLINKS, GUN_OUT, FLAMER, GUNS, LAST_GUN, MINIGUN, RPG, SHOTGUN, SHOTS, S_FUSE, S_ROCKET, S_TAR, TAKE_REACH, itemName } from '../../shared/weapons.ts';
import { type Prop, FLIES, HELD, burnedOut, inPieces, itemNear, loadAt, muzzleY, throwSpeed } from '../../shared/arms.ts';
import { MOVERS, PLACE_LIGHTS, liftArt, liftLooks } from './depths.ts';
import { Bursts } from './burst.ts';
import { charred, embers } from './char.ts';
import { Flames } from './fire.ts';
import { Magic, TINTS, pose, twin, veil } from './magic.ts';
import { BLAST, DASH, FULL, POWERS, RING, SHIELD, powerOf } from '../../shared/powers.ts';
import { FLYING, GEAR, MINI, barrel, crate, drum } from './gear.ts';
import { Btn, DEFAULT_TUNING, DT, FIRST_BODY, MOST_BODIES, TUCK, escapeKeys, isFalling, newWorld, step, type Fighter, type World } from '../../shared/sim.ts';
import { LOOSE, SHOULDER, AIM_HAND, ANIM, BLEEDS, CREW, DIVE_TILTS, FOOT, PERCH, SIZE, drawFrame, facePicture, isTall } from './fighters.ts';
import { Cloak, Gulls, Post, Swarm, rgb, type Light, type Look } from './effects.ts';
import { turn, type V3 } from './optics.ts';
import * as art from './scene.ts';
import { WHEELS, wheel } from './themes.ts';
import { frameAll, settle } from './camera.ts';
import { NetGame, along, glide, type Shown, type Things, wasHit } from './net.ts';
import { timeLeft, BOT, EMPTY, GOALS, MAX_PLAYERS, PERSON, VERSION, notReady, roomCode, type Seat, type ToClient, type ToServer } from '../../shared/protocol.ts';
import { sideOf, FIGHT, MATCH_OVER, READY, ROUND_OVER, TIDE_AT, TIDE_WARN, newMatch, seaOf, standing } from '../../shared/match.ts';
import { botInput, newBrain, type Brain } from '../../shared/bots.ts';
import { LONGEST, cheat, drumNumber } from '../../shared/cheats.ts';
import { TEAM_COLORS, drawBoard, goalText, drawMenu, drawPause, drawResults, drawMaps, isBoss, seatName, winnerName, type MenuState } from './menu.ts';
import { KeyBook, forbidden, type KeySet } from './keybook.ts';
import { drawKeys, type Waiting } from './keys.ts';
import { Sound, type SoundName } from './sound.ts';
import { drawEntry, drawInvite, inviteLinks } from './invite.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tex = (c: HTMLCanvasElement) => { const t = Texture.from(c); t.source.scaleMode = 'nearest'; return t; };
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

// ---------- settings ----------
try { localStorage.removeItem('stormdock-tuning'); localStorage.removeItem('stormdock-dive'); } catch { /* private mode */ } // speeds can no longer be changed: forget old ones
interface Link { game: NetGame; say: (m: ToServer) => void; close: () => void; room: string; lost: boolean }
let link: Link | undefined; // set while playing online
let crew = Math.min(CREW.length - 1, Math.max(0, Number(store.get('stormdock-crew')) || 0));

// ---------- sound ----------
const sound = new Sound(store.get('stormdock-sound'), text => store.set('stormdock-sound', text));
for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, () => sound.wake(), true);
addEventListener('click', e => { if (e.target instanceof Element && e.target.closest('button')) sound.play('click'); });
/** A sound somewhere in the room: softer when it is far outside the picture, and from the side it is on. */
const hear = (name: SoundName, x: number, y: number, vol = 1, who: number | string = '') => { const [v, side] = nearness(x, y); sound.play(name, vol * v, side, who); };
const nearness = (x: number, y: number): [number, number] => { const half = cam.wide / 2 || 200, dx = (x - (cam.x || x)) / half, dy = (y - (cam.y || y)) / half, out = Math.max(0, Math.hypot(dx, dy) - 1); return [Math.max(0, 1 - out * .9), dx]; };

// ---------- the match on this computer ----------
/** Who plays in a match on this computer. The first place is always yours. */
let seats: Seat[] = [], goal = 2, rise = false, powers = false, menuKey = '';
try { const s = JSON.parse(store.get('stormdock-seats') ?? 'null'); if (Array.isArray(s?.seats) && s.seats.length === MAX_PLAYERS && s.seats.every((q: Seat) => q.kind >= 0 && q.kind <= BOT + 2 && CREW[q.crew] && q.team >= 0 && q.team < 5)) { seats = s.seats; rise = s.rise === true; powers = s.powers === true; if (GOALS.includes(s.goal)) goal = s.goal; } } catch { /* ignore bad data */ }
if (!seats.length) seats = Array.from({ length: MAX_PLAYERS }, (_, i) => ({ kind: i && i < 4 ? BOT + (i > 1 ? 0 : 1) : EMPTY, crew: (crew + i) % CREW.length, team: 0 }));
seats[0].kind = PERSON; for (const [i, q] of seats.entries()) if (i > 1 && q.kind === PERSON) q.kind = EMPTY;
const saveSeats = () => store.set('stormdock-seats', JSON.stringify({ seats, goal, rise, powers }));
/** On this computer: the menu, walking around, or a match. Online the server decides, and `lobby` only shows or hides the menu. */
let playing: 'menu' | 'practice' | 'match' = 'menu', paused = false, lobby = true;
/** Playing with friends: the screen to open or join a room with its message, the invite panel, and this computer's network addresses. */
let entry = false, said = '', invite = false, lan: string[] = [], lanPick = 0;
const brains = new Map<number, Brain>();
/** Fighters played on this keyboard. */
const human = (slot: number) => link ? slot === link.game.me : slot === 0 || (slot === 1 && secondPlays() && (two || !!world.match));

function pickCrew(i: number) {
  crew = i; store.set('stormdock-crew', String(i)); link?.say({ t: 'crew', c: i }); if (seats[0]) { seats[0].crew = i; menuKey = ''; }
}
pickCrew(crew);

// ---------- input ----------
const book = new KeyBook(store.get('stormdock-keys'), text => store.set('stormdock-keys', text));
/** A screen on top of the menu: all maps, or the keys. `waiting`: the next key pressed is for this action. */
let sheet: '' | 'maps' | 'keys' = '', waiting: Waiting | undefined, keyNote = '', keyTurn = 0;
const down = new Set<string>();
const tapped = [0, 0]; let two = false; // `two`: someone is playing the second fighter
/** Can player 2 play on this keyboard now? In practice always, in a match only with a place in it. */
const secondPlays = () => !link && (!world.match || seats[1].kind === PERSON);
// `tapped` keeps very quick taps that start and end between two game steps
const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
addEventListener('keydown', e => { // choosing a new key comes before everything else
  if (!waiting) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
  if (e.code === 'Escape') { keyNote = ''; waiting = undefined; }
  else if (forbidden(e.code)) keyNote = 'That key cannot be used. ';
  else { keyNote = book.change(waiting.set, waiting.action, e.code, e.key); waiting = undefined; tellKeys(); }
  keyTurn++;
}, true);
/** The cheat box: Enter twice opens it, Esc closes it. The game goes on behind it. */
const cheats = $<HTMLFormElement>('cheats'), typed = $<HTMLInputElement>('typed'), answer = $('answer'); let entered = -1e9;
typed.maxLength = LONGEST;
function openCheats(on: boolean) { if (cheats.hidden !== on) return; cheats.hidden = !on; typed.value = answer.textContent = ''; down.clear(); if (on) typed.focus(); else typed.blur(); }
cheats.onsubmit = e => { e.preventDefault(); const c = typed.value.trim(); if (!c) return; typed.value = ''; if (link) link.say({ t: 'cheat', c }); else answer.textContent = cheat(world, c, 0); };
addEventListener('keydown', e => {
  if (e.code === 'Escape' && !cheats.hidden) { openCheats(false); return; }
  if (e.code === 'Escape' && sheet) { sheet = ''; return; }
  if (typing(e) || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Escape' && !link && playing === 'match' && world.match?.phase !== MATCH_OVER) { paused = !paused; menuKey = ''; return; }
  if (!$('menu').hidden) return; // the menu has its own keys
  if (/Enter$/.test(e.code) && !e.repeat && !(e.target instanceof HTMLButtonElement)) { const twice = e.timeStamp - entered < 450; entered = twice ? -1e9 : e.timeStamp; if (twice) { openCheats(true); e.preventDefault(); return; } }
  if (e.code === 'Tab' && world.match) { down.add(e.code); e.preventDefault(); return; }
  if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof HTMLButtonElement) return;
  const a = book.bits('one', e.code), b = secondPlays() ? book.bits('two', e.code) : 0; if (!a && !b) return; if (b) two = true;
  down.add(e.code); if (!e.repeat) { tapped[0] |= a; tapped[1] |= b; } e.preventDefault(); $('hint').hidden = true;
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
document.addEventListener('visibilitychange', () => down.clear());
const readInput = (p: 0 | 1) => { let b = tapped[p]; tapped[p] = 0; if (!p || secondPlays()) for (const c of down) b |= book.bits(p ? 'two' : 'one', c); return b; };

// ---------- drawing ----------
const wanted = store.get('stormdock-map');
let played = -1; // the map of the last match
const maps = (name: string) => { try { return poolOf(JSON.parse(store.get(name) ?? '[]')); } catch { return []; } };
/** The selected maps a random one is drawn from, empty for all; and the last selection, to begin with the next time. */
let drawn = maps('stormdock-pool'), selected = maps('stormdock-selected');
let random = wanted === String(RANDOM_MAP), arena = wanted !== null && MAPS[+wanted] ? +wanted : CRANE_DECK; // the map to use on this computer
/** Other weapons every time. */
const luck = () => Math.floor(Math.random() * 1e9);
let world: World = newWorld(arena, luck()); // the room on this computer; online, the predicted one
const app = new Application();
await app.init({ resizeTo: $('stage'), background: '#071a21', antialias: false, preference: 'webgl' });
$('stage').prepend(app.canvas); new ResizeObserver(() => app.resize()).observe($('stage'));

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sky = new TilingSprite({ texture: Texture.EMPTY, width: 10, height: 380 });
const rigs = new TilingSprite({ texture: Texture.EMPTY, width: 10, height: 380 });
const flash = new Graphics(), view = new Container(), backSea = new TilingSprite({ texture: Texture.EMPTY, width: 2600, height: 90 });
const frontSea = new TilingSprite({ texture: Texture.EMPTY, width: 2600, height: 90 }), deep = new Graphics();
const whole = new Container(), ui = new Graphics(); whole.addChild(sky, rigs, flash, view); app.stage.addChild(whole, ui); // `ui`: bars and aim dots, never lit
const cable = new Graphics(), roomArt = new Sprite(), wall = new Sprite(), moving = new Container(), hung = new Container(), lights = new Container(), panes = new Graphics(), fx = new Graphics(), behindFx = new Graphics(), twins = Array.from({ length: MAX_PLAYERS }, () => new Sprite()), heroes = Array.from({ length: FIRST_BODY + MOST_BODIES }, () => new Sprite());
for (const h of heroes) h.anchor.set(FOOT.x, FOOT.y);
view.addChild(backSea, wall, moving, roomArt, cable, hung, panes, lights);
const glowTex = tex(art.glow());
const crowd = new Container({ sortableChildren: true }); crowd.addChild(...heroes, ...twins); for (const h of twins) { h.anchor.set(FOOT.x, FOOT.y); h.visible = false; h.zIndex = .4; }
const gearTex = GEAR.map(a => a && tex(a.cv)), miniTex = MINI.map(a => tex(a.cv)), flyTex = FLYING.map(a => tex(a.cv)), crateTex = tex(crate()), drumTex = Array.from({ length: 10 }, (_, n) => tex(drum(n)));
const propBox = new Container(), things = new Container(), guns = heroes.map(() => new Sprite());
/** Sprites handed out anew each frame, for things that come and go. */
const pool: Sprite[] = []; let used = 0;
const place = (t: Texture, x: number, y: number, ax: number, ay: number, turn = 0) => { const s = pool[used++] ??= things.addChild(new Sprite()); s.visible = true; s.texture = t; s.anchor.set(ax, ay); s.position.set(x, y); s.rotation = turn; s.scale.set(1); s.alpha = 1; return s; };
guns.forEach(g => { g.visible = false; }); crowd.addChild(...guns);
const flames = new Graphics(), fire = new Flames(heroes.length, app.renderer), bursts = new Bursts(), gone = new Set<number>(), sooted = new Set<number>(), swarm = new Swarm(2600), cloth = new Swarm(6000), birds = new Swarm(1200), smears = new Container();
view.addChildAt(birds.mesh, 1); view.addChild(propBox, smears, things, bursts.view, fire.back, behindFx, cloth.mesh, crowd, fire.front, flames, fx, frontSea, deep, swarm.mesh);

/** What a map looks like: painted the first time it is shown. */
interface Scene { behind?: Texture; movers: Sprite[]; art: Texture; sky: Texture; far: Texture; front: Texture; back: Texture; wet: boolean; low: string; wheel?: Sprite; props: Sprite[]; loads: Sprite[]; lights: Sprite[] }
const scenes: Scene[] = [];
const STORM = { weather: 'rain', drop: '#b9ece8', storm: true };
let gulls: Gulls | undefined, light: Look = { ambient: 1, air: [1, 1, 1], fog: 0, wet: false }, lit = { lights: 0, boxes: 0 };
let lakeNow: [number, number] | undefined;
let scene: Scene, here = -1, weather: { weather: string; drop: string; storm?: boolean } = STORM;
function showMap(i: number) {
  if (i === here) return; here = i; const m = MAPS[i], look = art.themeOf(i), own = look?.water, water: [string, string, string][] = own ?? [['#8fd6cf', '#2a8188', '#0f4a55'], ['#3a8c8f', '#1b5f68', '#113f49']];
  scene = scenes[i] ??= {
    behind: (() => { const b = art.behind(i); return b && tex(b); })(), movers: (MOVERS[m.name] ?? []).map(q => { const s = new Sprite(tex(q.art())); s.anchor.set(.5, q.swing ? 0 : .5); s.position.set(q.x, q.y); return s; }),
    art: tex(art.room(i)), sky: tex(art.sky(i)), far: tex(art.farRigs(i)), front: tex(look?.front?.() ?? art.sea(...water[0])), back: tex(art.sea(...water[1])), wet: !look || !!own, low: water[0][2],
    wheel: WHEELS[m.name] && (() => { const [x, y, r] = WHEELS[m.name], s = new Sprite(tex(wheel(r))); s.anchor.set(.5); s.position.set(x, y); return s; })(), props: m.props.map((p, k) => new Sprite(p.drum ? drumTex[drumNumber(i, k)] : crateTex)), loads: m.loads.map(d => new Sprite(tex(d.rise ? liftArt(m, d) : art.container(d.w, d.h, d.color)))),
    lights: [...art.LAMPS[i].map(([x, y]) => { const s = new Sprite(glowTex); s.anchor.set(.5); s.position.set(x, y + 14); return s; }), ...art.FLOODS[i].map(([x, y, reach, lean]) => { const s = new Sprite(tex(art.beam(reach, lean))); s.position.set(x - 100, y + 6); return s; })],
  };
  for (const s of scene.lights) { s.blendMode = 'add'; if (look) s.tint = look.glow; }
  sky.texture = scene.sky; rigs.texture = scene.far; weather = look ?? STORM; storm = 4;
  frontSea.texture = scene.front; backSea.texture = scene.back;
  wall.texture = scene.behind ?? Texture.EMPTY; moving.removeChildren(); for (const s of scene.movers) moving.addChild(s);
  roomArt.texture = scene.art; for (const [box, all] of [[propBox, scene.props], [hung, scene.wheel ? [...scene.loads, scene.wheel] : scene.loads], [lights, scene.lights]] as const) { box.removeChildren(); for (const s of all) box.addChild(s); }
  backSea.position.set(-880, m.sea - 22); frontSea.position.set(-880, m.sea);
  lakeNow = [0, 0]; // drawn again with the next picture
  broken = [...world.broken]; hadCrate = []; hadLoad = []; loadDown = []; loadTilt = []; tips = []; cam.x = NaN;
  gulls = ['storm', 'reef', 'frost', 'canyon'].includes(m.theme) ? new Gulls(4, m) : undefined;
  light = { ambient: look?.sun ? .98 : .84, air: look?.sun ? [1, .8, .6] : [.9, .95, 1], fog: look?.sun ? .03 : m.theme === 'pump' ? .1 : .075, wet: weather.weather === 'rain' || m.theme === 'pump' };
  $('place').textContent = m.name;
}

/** Painted when first needed, so that the game starts quickly. */
const later = <T>(n: number, make: (i: number) => T): T[] => { const out: T[] = []; for (let i = 0; i < n; i++) Object.defineProperty(out, i, { configurable: true, enumerable: true, get: () => { const value = make(i); Object.defineProperty(out, i, { value, enumerable: true }); return value; } }); return out; };
const frames = CREW.map(c => Object.fromEntries(Object.entries(ANIM).map(([k, ps]) => [k, later(ps.length, n => tex(drawFrame(c, ps[n])))])));
/** The same without a cloak, for fighters whose cloak is moving cloth. */
const bareFrames = CREW.map((c, i) => c.colors.r && c.name === 'Thor Wissam' ? Object.fromEntries(Object.entries(ANIM).map(([k, ps]) => [k, later(ps.length, n => LOOSE(ps[n]) ? tex(drawFrame(c, ps[n], true)) : frames[i][k][n])])) : frames[i]);
/** The same picture with a little blood on the face, painted when first needed. */
/** A fighter as a purple shadow of itself. */
const shades = new Map<string, Texture>();
function shadow(crew: number, anim: string, n: number) {
  const key = `${crew} ${anim} ${n}`, known = shades.get(key); if (known) return known; const cv = drawFrame({ ...CREW[crew], glow: undefined }, ANIM[anim][n]), g = cv.getContext('2d')!;
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .72; g.fillStyle = '#6a3fd0'; g.fillRect(0, 0, cv.width, cv.height); const t = tex(cv); shades.set(key, t); return t;
}
const bloody = new Map<Texture, Texture>();
function bleeding(crew: number, anim: string, n: number) { const clean = (fancy() ? bareFrames : frames)[crew][anim][n]; let t = bloody.get(clean); if (!t) bloody.set(clean, t = tex(drawFrame(CREW[crew], ANIM[anim][n], clean !== frames[crew][anim][n], true))); return t; }
interface Bit { /** Turns in 3D while it flies: the axis and how fast. */ spin?: [V3, number]; long?: number; x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; g: number }
let bits: Bit[] = [];
const spray = (n: number, x: number, y: number, color: string[], speed: number, g = 500, w = 8, chips = false) => {
  for (let i = 0; i < n; i++) bits.push({ x: x + (Math.random() - .5) * w, y, vx: (Math.random() - .5) * speed, vy: -Math.random() * speed * .7, life: .3 + Math.random() * .5, color: color[i % color.length], size: 1 + (i % 3), g, ...(chips ? { spin: tumble(), long: 2 + i % 3 } : {}) });
};
const magic = new Magic();
const tumble = (): [V3, number] => [[Math.random() - .5, Math.random() - .5, Math.random() - .5], 8 + Math.random() * 16];
const drops = Array.from({ length: 420 }, () => ({ x: Math.random(), y: Math.random(), v: .8 + Math.random() * .5 }));

const TUMBLE = .44; // one turn in the air, after a hard hit
function look(f: Fighter, firing: boolean): [string, number] {
  const t = f.modeT; if (f.mode === 'power' || f.mode === 'ice' || f.mode === 'bubble' || f.mode === 'net') return pose(f);
  if (f.mode === 'roll') return ['roll', Math.floor(t / DEFAULT_TUNING.rollTime * 6) % 4];
  if (f.mode === 'attack') {
    const s = STRIKES[f.strike], name = 'strike' + f.strike;
    return [name, Math.min(ANIM[name].length - 1, t < s.start && f.strike < 4 ? 0 : t <= s.active + .04 ? 1 : 2)];
  }
  if (f.mode === 'ride') return ['dive', 5]; // lying on the rocket
  if (f.perch && (f.mode === 'aim' || (firing && f.mode === 'climb'))) return ['climbAim', Math.round((f.aim + 90) / 15)];
  if (f.mode === 'aim' || (firing && f.mode === 'move' && f.grounded && Math.abs(f.vx) < 12)) return [(f.crouch ? 'aimLow' : 'aim') + (GUNS[f.gun]?.long ? 'Long' : ''), Math.round((f.aim + 90) / 15)];
  if (f.mode === 'carried') return ['carried', 0];
  if (f.mode === 'down' && !f.grounded && t < TUMBLE && Math.abs(f.vx) > 120) return ['spin', (2 + Math.floor(t / TUMBLE * 8)) % 8];
  if (f.mode === 'down' && t < .06) return ['spin', 1]; // tipping over
  if (f.mode === 'tuck') return ['roll', (1 + Math.floor(t / TUCK.time * 4)) % 4];
  if (f.mode === 'tumble') return ['tumble', Math.floor(t * 12) % 4];
  if (f.mode === 'dive') {
    const deg = Math.atan2(f.vy, Math.abs(f.vx)) * 180 / Math.PI;
    return ['dive', Math.max(0, Math.min(DIVE_TILTS.length - 1, Math.round((deg - DIVE_TILTS[0]) / 7.5)))];
  }
  if (f.mode === 'hold' && Math.abs(f.vx) > 8) return ['holdWalk', Math.floor(world.tick * Math.abs(f.vx) / 135 / 4.2) % 8];
  if (f.mode === 'held') return ['held', Math.floor(t * 7) % 2];
  if (f.mode === 'climb') return ['climb', Math.floor(f.y / 9) & 1];
  if (f.mode !== 'move') return [f.mode, 0];
  if (isFalling(world, f)) return ['falling', Math.floor(world.tick / 5) % 4];
  if (!f.grounded) return [f.vy < 0 ? 'jump' : 'fall', 0];
  if (f.crouch) return Math.abs(f.vx) > 5 ? ['sneak', Math.floor(world.tick / 9) & 1] : ['crouch', 0];
  if (Math.abs(f.vx) > 12) return [f.sprint ? 'sprint' : 'run', Math.floor(world.tick * Math.abs(f.vx) / 135 / 4.2) % 8];
  return ['idle', Math.floor(world.tick / 20) % 4];
}

let prev = world.fighters.map(o => ({ x: o.x, y: o.y }));
const cam = { x: NaN, y: 240, wide: 400 };
let hadCrate: boolean[] = [], hadLoad: number[] = [], loadDown: number[] = [], loadTilt: { a: number; v: number }[] = [];
let shake = 0, acc = 0, last = performance.now(), storm = 4, flashA = 0, broken = [...world.broken];
interface Memory { mode: string; health: number; grounded: boolean; vy: number; splashes: number; guarded: number; shotN: number; fired: number; gun: number; x: number; hurt: number; strike: number; burn: number; ammo: number; can: number; cans: number; tool: number }
const memory = new Map<number, Memory>();
const tags = heroes.map(() => { const t = new Text({ text: '', style: { fontFamily: 'Rubik, sans-serif', fontSize: 13, fontWeight: '600', fill: '#e6f6ef', stroke: { color: '#0a1519', width: 4 } } }); t.anchor.set(.5, 1); t.visible = false; app.stage.addChild(t); return t; });

const labels = [0, 1].map(() => { const t = new Text({ text: '', style: { fontFamily: 'Rubik, sans-serif', fontSize: 14, fontWeight: '600', fill: '#ffcf98', stroke: { color: '#0a1519', width: 4 } } }); t.anchor.set(.5, 0); t.visible = false; app.stage.addChild(t); return t; });

let seenRound = 0;
function tick() {
  if (link) { link.game.tick(readInput(0)); if (link.game.world) world = link.game.world; }
  else if (playing === 'menu' || paused) { readInput(0); readInput(1); }
  else {
    prev = world.fighters.map(o => ({ x: o.x, y: o.y })); const keys = [readInput(0), readInput(1)];
    if (world.match) step(world, world.fighters.map((_, i) => brains.has(i) ? botInput(world, i, brains.get(i)!) : keys[i] ?? 0)), played = arena = world.map; else { world.fighters.forEach((f, i) => { if (f.of < 0) f.power = powerOf(crewOf(i)); }); step(world, keys); }
  }
  const round = world.match?.round ?? 0; if (round !== seenRound) { seenRound = round; prev = world.fighters.map(o => ({ x: o.x, y: o.y })); memory.clear(); broken = [...world.broken]; hadCrate = []; hadLoad = []; loadDown = []; loadTilt = []; bits = []; tips = []; fire.reset(); bursts.reset(); gone.clear(); sooted.clear(); magic.reset(); cam.x = NaN; }
  for (const b of bits) { b.life -= DT; b.vy += b.g * DT; b.x += b.vx * DT; b.y += b.vy * DT; }
  bits = bits.filter(b => b.life > 0).slice(-300);
}

/** The fighter in a place on this computer. */
const crewOf = (i: number) => world.match || (i === 1 && seats[1].kind) ? seats[i].crew : (crew + i) % CREW.length;
/** Everyone to draw, from this computer's room or from the server. */
function everyone(now: number, alpha: number): Shown[] {
  if (link) return link.game.frame(now, alpha);
  return world.fighters.flatMap((f, i) => {
    if (!f.active) return [];
    const was = prev[i] ?? f, p = Math.hypot(f.x - was.x, f.y - was.y) > 40 ? f : was, who = f.of < 0 ? i : f.of;
    return { slot: i, f, x: p.x + (f.x - p.x) * alpha, y: p.y + (f.y - p.y) * alpha, crew: crewOf(who), me: i === 0 };
  });
}

/** Flash, smoke and spent parts when a gun fires. */
const fallen: { kind: number; x: number; y: number; vx: number; vy: number; t: number }[] = [];
function muzzle(f: Fighter, x: number, y: number, gun: number) {
  if (!gun) return;
  const a = f.aim * Math.PI / 180, ux = Math.cos(a) * f.face, uy = -Math.sin(a), my = y + muzzleY(f) - f.y, far = AIM_HAND + barrel(gun);
  const puff = (n: number, spread: number, speed: number, colors: string[], life: number, size: number) => { for (let i = 0; i < n; i++) { const t = (Math.random() - .5) * spread, c = Math.cos(t), s = Math.sin(t), v = speed * (.4 + Math.random() * .6); bits.push({ x: x + ux * far, y: my + uy * far, vx: (ux * c - uy * s) * v, vy: (ux * s + uy * c) * v, life: life * (.5 + Math.random() * .5), color: colors[i % colors.length], size: size + i % 2, g: 0 }); } };
  if (gun === FLAMER) return; // its stream is drawn as long as it fires
  if (gun === SHOTGUN) { shake = Math.max(shake, .14); }
  puff(7, .7, 150, ['#fff', '#ffe27a', '#ff9d3b'], .12, 2); puff(3, 1, 45, ['#9aa7ab', '#6d7b80'], .4, 2);
  if (gun !== RPG) bits.push({ x: x + f.face * 6, y: my, vx: -f.face * (30 + Math.random() * 40), vy: -90, life: .5, color: '#ffc62e', size: 1, long: 3, spin: tumble(), g: 500 }); // empty case
}

/** How crates and drums turn while they fly, and rock until they stand still again. Only for the eye. */
let tips: { a: number; v: number; fell: number }[] = [];
function tip(i: number, p: Prop, isDrum: boolean, dt: number) {
  const t = tips[i] ??= { a: 0, v: 0, fell: 0 }, face = isDrum ? Math.PI * 2 : Math.PI / 2; if (still || p.go === HELD || (p.hp <= 0 && !p.fuse)) { t.a = t.v = t.fell = 0; return 0; }
  if (Math.abs(p.vy) > 22 || p.go === FLIES) { const want = p.go === FLIES ? Math.sign(p.vx) * (isDrum ? 9 : 7) : Math.max(-6, Math.min(6, p.vx / 28)) * (isDrum ? .55 : 1); t.v += (want - t.v) * Math.min(1, dt * 14); t.fell = Math.max(t.fell, p.vy); }
  else {
    if (t.fell > 120) spray(5, p.x + 8, p.y + (isDrum ? 24 : 18), ['#d8cdb4', '#8d9a94'], 80, 120, 14); t.fell = 0;
    for (let n = 0; n < 4; n++) { const rest = Math.round(t.a / face) * face + p.vx * .0012; t.v += ((rest - t.a) * 330 - t.v * 13) * dt / 4; t.a += t.v * dt / 4; } // rocks back onto its side
    if (!p.vx && Math.abs(t.v) < .05 && Math.abs(t.a - Math.round(t.a / face) * face) < .01) t.a = t.v = 0; return t.a;
  }
  t.a += t.v * dt; return t.a;
}
/** Bombs, flames, pickups, crates and drums. */
const seenBooms = new Set<number>(), rings: { x: number; y: number; r: number; t: number }[] = [];
let boltAt = NaN;
function drawThings(t: Things, dt: number, now: number, shown: Shown[], near: Shown[]) {
  used = 0;
  for (const b of t.booms) if (!seenBooms.has(b.id)) {
    seenBooms.add(b.id); hear('boom', b.x, b.y, Math.min(1, .55 + b.r / 130), b.id); shake = .38; rings.push({ x: b.x, y: b.y, r: b.r, t: 0 }); gulls?.boom(b.x, b.y);
    for (let i = 0; i < 46; i++) { const a = Math.random() * 7, v = b.r * (1 + Math.random() * 3.4); bits.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: .25 + Math.random() * .55, color: ['#fff', '#ffe27a', '#ff9d3b', '#d9483b', '#3a4a50'][i % 5], size: 2 + i % 3, g: 160, ...(i % 5 === 4 ? { spin: tumble(), long: 5 } : {}) }); }
  }
  for (const id of seenBooms) if (!t.booms.some(b => b.id === id)) seenBooms.delete(id);
  scene.props.forEach((s, i) => {
    const p = t.props[i], d = MAPS[here].props[i]; if (!p) return; const lit = p.fuse > 0; s.visible = p.hp > 0 || lit; const o = p.go === HELD ? shown.find(q => q.slot === p.by - 1) : undefined; // held: exactly above whoever we see holding it
    const lean = tip(i, p, !!d.drum, dt), high = (Math.abs(Math.sin(lean)) * d.w + Math.abs(Math.cos(lean)) * d.h) / 2; s.anchor.set(.5); s.rotation = lean; // it stands on its lowest corner
    s.position.set((o ? o.x : p.x + d.w / 2) + (lit ? Math.round(Math.sin(now / 18)) : 0), (o ? p.y + o.y - o.f.y : p.y) + d.h - high); s.tint = lit && Math.floor(now / 60) % 2 ? '#ffd48a' : '#ffffff';
    if (hadCrate[i] && !s.visible && !d.drum) hear('wood', p.x + 9, p.y + 9, 1, i);
    if (hadCrate[i] && !s.visible && !d.drum) spray(22, p.x + 9, p.y + 9, ['#c08b4c', '#96683a', '#e8c088'], 210, 600, 16, true);
    hadCrate[i] = s.visible;
  });
  for (const q of t.items) { const left = timeLeft(q); if (left && left <= BLINKS && left % 12 < 6) continue; const a = GEAR[q.kind]!; place(gearTex[q.kind]!, q.x, q.y - 5 + (still ? 0 : Math.sin(now / 260 + q.x) * 1.5), .5, .5); if (Math.floor(now / 90 + q.x) % 14 === 0) fx.rect(q.x + a.cv.width / 2 - 2, q.y - 12, 2, 2).fill('#fff'); }
  for (const g of fallen) { g.t += dt; g.vy += 500 * dt; g.x += g.vx * dt; g.y += g.vy * dt; const a = GEAR[g.kind]!; place(gearTex[g.kind]!, g.x, g.y, a.ax, a.ay, g.t * 5 * Math.sign(g.vx)).alpha = Math.max(0, 1 - g.t / .7); }
  while (fallen.length && fallen[0].t > .7) fallen.shift();
  for (const s of t.shots) {
    const spin = s.stuck >= 0 ? 0 : SHOTS[s.kind].gravity ? now / 70 * Math.sign(s.vx || 1) * Math.min(1, Math.abs(s.vx) / 60) : Math.atan2(s.vy, s.vx), a = FLYING[s.kind]; { const o = place(flyTex[s.kind], s.x, s.y, a.ax, a.ay, spin); if (fancy() && !still && s.stuck < 0) trail(o, s.vx, s.vy, .012, .4); }
    if (s.kind === S_ROCKET && Math.random() < dt * 90) bits.push({ x: s.x - s.vx * .016, y: s.y - s.vy * .016, vx: (Math.random() - .5) * 20, vy: -10, life: .25 + Math.random() * .4, color: ['#ffe27a', '#ff9d3b', '#b7c2c5', '#7f8d92'][Math.floor(Math.random() * 4)], size: 2, g: 0 });
    const blinks = s.kind === S_FUSE || (s.kind === S_TAR && s.stuck >= 0); if (blinks && Math.floor(s.t / (s.t < 30 ? 3 : 8)) % 2) fx.rect(Math.round(s.x) - 1, Math.round(s.y) - 6, 3, 3).fill('#ffe27a');
  }
  for (let i = used; i < pool.length; i++) pool[i].visible = false;
  for (let i = blurred; i < blurs.length; i++) blurs[i].visible = false;
  flames.clear();
  burn(t, now, dt, shown);
  for (const r of rings) { r.t += dt; const k = r.t / .28; if (k < 1) flames.circle(r.x, r.y, r.r * (.35 + .65 * k)).fill({ color: k < .3 ? '#fff4c8' : '#ff9d3b', alpha: .55 * (1 - k) }).circle(r.x, r.y, r.r * (.35 + .65 * k)).stroke({ width: 3, color: '#fff4c8', alpha: 1 - k }); }
  while (rings.length && rings[0].t > .3) rings.shift();
  // Say what is on the floor when a fighter stands on it
  labels.forEach(l => { l.visible = false; });
  near.forEach((s, i) => { const q = s.f.mode === 'move' && world.items[itemNear(world, s.x, s.y, TAKE_REACH)]; if (!q || !labels[i]) return; const l = labels[i]; l.visible = true; l.text = itemName(q.kind); l.position.set(Math.round(view.x + q.x * view.scale.x), Math.round(view.y + (q.y + 5) * view.scale.x)); });
}
/** Whatever burns now: floors, crates, fighters and what comes out of a flamethrower. */
function burn(t: Things, now: number, dt: number, shown: Shown[]) {
  const dead = shown.filter(s => burnedOut(s.f) && !gone.has(s.slot)), lying = dead.filter(s => s.f.grounded); for (const slot of sooted) if (!dead.some(s => s.slot === slot)) sooted.delete(slot);
  for (const s of lying) if (s.f.modeT > .5 && !sooted.has(s.slot)) { sooted.add(s.slot); bursts.soot(s.x, s.y); }
  const burning = shown.filter(s => s.f.burn > 0 && s.f.mode !== 'ko' || dead.includes(s) && !s.f.grounded && embers(s.f.modeT).fire > .2).map(({ slot, f }) => { const h = heroes[slot]; return { slot, x: h.x, y: h.y, face: Math.sign(h.scale.x) || 1, turn: h.rotation, burn: f.burn, texture: h.texture }; });
  const streams = shown.filter(s => { const m = memory.get(s.slot)!; return m.gun === FLAMER && m.fired > (GUN_OUT - 8) / 60 && s.f.mode !== 'attack' && s.f.mode !== 'ko'; }).map(({ slot, f, x, y }) => {
    const a = f.aim * Math.PI / 180, ux = Math.cos(a) * f.face, uy = -Math.sin(a), far = AIM_HAND + barrel(FLAMER); return { slot, x: x + ux * far, y: y + muzzleY(f) - f.y + uy * far, ux, uy };
  });
  bursts.draw(here, seaOf(world), dt, swarm);
  const z = view.scale.x; fire.draw(world, { x: -view.x / z, y: -view.y / z, w: app.screen.width / z, h: app.screen.height / z }, t.fires, t.props, here, burning, streams, now, dt, still, fancy(), swarm, lying.map(s => ({ x: heroes[s.slot].x, y: s.y + 1, t: s.f.modeT })));
}
/** The weapon in a fighter's hands. Guns only come out to aim and shoot. */
function drawGun(s: Shown) {
  const g = guns[s.slot], f = s.f, swing = f.mode === 'attack' && f.tool && f.strike < 2, aim = f.mode === 'aim', perch = f.perch && (aim || f.mode === 'climb'), out = (f.mode === 'move' || perch) && memory.get(s.slot)!.fired > 0, kind = swing ? LAST_GUN + 4 : f.mode === 'toss' ? f.can + LAST_GUN : f.gun === MINIGUN && (aim || f.mode === 'move') ? MINIGUN : aim || out ? memory.get(s.slot)!.gun : 0;
  if (!kind || !gearTex[kind]) { g.visible = false; return; }
  const a = GEAR[kind]!;
  const at = kind === MINIGUN && !aim && !out ? 0 : f.aim * Math.PI / 180, spot = [(perch ? PERCH : 1) + Math.cos(at) * AIM_HAND, (f.crouch ? -8 : -15) - Math.sin(at) * AIM_HAND], [hx, hy] = swing ? [f.modeT < .05 ? 2 : 14, -17] : f.mode === 'toss' ? [-8, -20] : spot;
  g.visible = true; g.texture = kind === MINIGUN ? miniTex[memory.get(s.slot)!.fired > .2 && !still ? Math.floor(performance.now() / 40) % 3 : 0] : gearTex[kind]!; g.anchor.set(a.ax, a.ay); g.scale.x = f.face; g.alpha = heroes[s.slot].alpha; g.zIndex = heroes[s.slot].zIndex + .5;
  g.position.set(heroes[s.slot].x + hx * f.face, heroes[s.slot].y + hy); g.rotation = f.face * (swing ? (f.modeT < .05 ? -2 : 2.9) : aim || out ? -at : 0);
}

// ---------- effects ----------
let post: Post | undefined; try { if ('gl' in app.renderer && app.renderer.context.webGLVersion === 2) { post = new Post(app.renderer); app.stage.addChildAt(post.mesh, 1); } } catch { /* this computer cannot do it: the plain picture */ }
/** '' decides by itself: on, until this computer turns out to be too slow. */
let choice = store.get('stormdock-effects') ?? '', tooSlow = false, slowFor = 0;
const fancy = () => !!post && choice !== 'off' && (choice === 'on' || !tooSlow);
/** Turn the effects off after 3 seconds of slow pictures, unless the player chose them. */
function pace(ms: number) { if (choice || tooSlow || document.hidden || ms > 400) return; slowFor = Math.max(0, slowFor + (ms > 27 ? ms : -ms * 2)); if (slowFor > 3000) { tooSlow = true; keyTurn++; } }

const cloaks = heroes.map(() => new Cloak());
/** Cloaks that hang freely follow their fighter as cloth. */
function dress(shown: Shown[], dt: number) {
  cloth.clear();
  if (fancy()) for (const s of shown) {
    const c = CREW[s.crew].colors; if (!c.r || gone.has(s.slot) || bareFrames[s.crew] === frames[s.crew]) continue; const [anim, n] = look(s.f, memory.get(s.slot)!.fired > 0), p = ANIM[anim][n]; if (!LOOSE(p)) continue;
    const h = heroes[s.slot], [sx, sy] = SHOULDER(p), low = p.hip[1] > -7; cloaks[s.slot].move(h.x + sx * s.f.face, h.y + sy, s.f.face, low ? 10 : 15, weather.storm && !still ? -40 : 0, still ? 0 : dt); cloaks[s.slot].draw(cloth, Math.floor(h.y), rgb(c.r), rgb(c.R), 0x0a1519, h.alpha);
  }
  cloth.send();
}
const blurs: Sprite[] = []; let blurred = 0;
/** Motion blur: what moves fast is also drawn, fainter, where it was while the shutter was open. */
function trail(of: Sprite, vx: number, vy: number, shutter: number, strong: number) {
  const n = Math.min(6, Math.floor(Math.hypot(vx, vy) * shutter / 2)); for (let i = 1; i <= n; i++) { const b = blurs[blurred++] ??= smears.addChild(new Sprite()), k = i / n * shutter; b.visible = true; b.texture = of.texture; b.anchor.copyFrom(of.anchor); b.scale.copyFrom(of.scale); b.rotation = of.rotation; b.position.set(of.x - vx * k, of.y - vy * k); b.alpha = strong * (1 - i / (n + 1)) * of.alpha; }
}
function smear(shown: Shown[]) {
  blurred = 0; if (fancy() && !still) for (const s of shown) if (Math.hypot(s.f.vx, s.f.vy) > 170 && s.f.mode !== 'ko') trail(heroes[s.slot], s.f.vx, s.f.vy, .035, .34);
  for (let i = blurred; i < blurs.length; i++) blurs[i].visible = false;
}
const hex = (c: string, k: number): V3 => { const n = rgb(c); return [((n >> 16) / 255) ** 2.2 * k, ((n >> 8 & 255) / 255) ** 2.2 * k, ((n & 255) / 255) ** 2.2 * k]; };
/** Everything that gives light now, the most important first. */
function lamps(now: number, t: Things | undefined, shown: Shown[]): Light[] {
  const out: Light[] = [], bolt = world.match?.bolt, wave = (n: number) => still ? 1 : 1 + Math.sin(now / 61 + n) * .08 + Math.sin(now / 37 + n * 3) * .06, warm = art.themeOf(here)?.glow ?? '#ffc27a';
  for (const r of rings) out.push({ x: r.x, y: r.y, reach: r.r * 4.5, color: hex('#ffb060', 3.4 * Math.max(0, 1 - r.t / .3)) });
  if (bolt && bolt.t <= 0) out.push({ x: bolt.x, y: bolt.y - 60, reach: 420, color: hex('#cfeaff', still ? 1 : 3 * Math.max(0, 1 + bolt.t / 15)) });
  for (const s of shown) { const f = s.f, m = memory.get(s.slot)!, a = f.aim * Math.PI / 180, far = AIM_HAND + (m.gun ? barrel(m.gun) : 0); if (m.fired > GUN_OUT / 60 - .07 && m.gun) out.push({ x: s.x + Math.cos(a) * f.face * far, y: s.y + muzzleY(f) - f.y - Math.sin(a) * far, reach: 130, color: hex('#ffd890', still ? .8 : 2) }); if (f.burn > 0 && f.mode !== 'ko') out.push({ x: s.x, y: s.y - 14, reach: 90, color: hex('#ff9a40', .7 * wave(s.slot)) }); else if (burnedOut(f) && !gone.has(s.slot) && embers(f.modeT).hot > .1) out.push({ x: s.x, y: s.y - 8, reach: 80, color: hex('#ff8a38', embers(f.modeT).fire * wave(s.slot) + .15 * embers(f.modeT).hot) }); }
  for (const { f, x, y } of shown) { const on = f.mode === 'power', k = on ? f.power : f.zap && f.mode !== 'ko' ? DASH : 0; if (k) out.push({ x, y: y - 15, reach: 130, color: hex(TINTS[k], k === DASH ? .8 : .5) }); else if (f.mode === 'ice') out.push({ x, y: y - 18, reach: 80, color: hex('#9fe4ff', .6) }); if (f.spell && f.mode !== 'ko') { if (f.power === BLAST) out.push({ x: f.tx, y: f.ty, reach: 120, color: hex('#14e0f2', 1) }); else if (f.power === RING) out.push({ x, y: y - 6, reach: 110, color: hex('#ff8a38', .9 * wave(x)) }); else if (f.power === SHIELD) out.push({ x, y: y - 16, reach: 80, color: hex('#ffe27a', .45) }); } }
  for (const s of t?.shots ?? []) if (s.kind === S_ROCKET) out.push({ x: s.x, y: s.y, reach: 110, color: hex('#ffb060', 1.6) });
  const near: Light[] = []; for (const q of t?.fires ?? []) if (!near.some(l => Math.hypot(l.x - q.x, l.y - q.y) < 26)) near.push({ x: q.x, y: q.y - 7, reach: 95, color: hex('#ff8a38', 1.05 * wave(q.x) * Math.min(1, q.t / 40)) }); out.push(...near.slice(0, 7));
  const air: Light[] = []; for (const p of fire.flying) if (air.length < 4 && !air.some(l => Math.hypot(l.x - p.x, l.y - p.y) < 45)) air.push({ x: p.x, y: p.y, reach: 100, color: hex('#ff9a40', .3 + .8 * p.heat) }); out.push(...air);
  art.FLOODS[here].forEach(([x, y, reach, lean]) => { const l = Math.hypot(lean, reach); out.push({ x, y: y + 6, reach: reach * 1.3, color: hex('#ffdc9a', .8), beam: [lean / l, reach / l, .955] }); });
  for (const [x, y, reach, color, k] of PLACE_LIGHTS[MAPS[here].name] ?? []) out.push({ x, y, reach, color: hex(color, k * (1 + (wave(x) - 1) * .5)) });
  art.LAMPS[here].forEach(([x, y], i) => { const dim = !still && i % 5 === 3 && Math.sin(now / 90) + Math.sin(now / 37) > 1.5 ? .35 : 1; out.push({ x, y: y + 14, reach: 125, color: hex(warm, 1.1 * dim) }); });
  return out;
}
/** Everything that throws a shadow now. */
function blockers(shown: Shown[], t: Things | undefined, alpha: number): Box[] {
  const m = MAPS[here], out: Box[] = [...m.solids, ...m.platforms];
  m.loads.forEach((_, i) => { const b = loadAt(world, i, world.tick - 1 + alpha); if (b) out.push(b); });
  for (const s of shown) if (s.f.mode !== 'ko') { const low = s.f.crouch || !['move', 'aim', 'attack', 'block', 'hold', 'toss', 'climb', 'hurt', 'grab', 'power', 'ice', 'bubble'].includes(s.f.mode); out.push({ x: s.x - 3, y: s.y - (low ? 13 : 24), w: 6, h: low ? 12 : 23 }); }
  t?.props.forEach((p, i) => { if (p.hp > 0) out.push({ x: p.x + 1, y: p.y + 1, w: m.props[i].w - 2, h: m.props[i].h - 1 }); });
  return out;
}

/** What a fighter just did, as sound. */
function noises(f: Fighter, m: Memory, x: number, y: number, slot: number) {
  const say = (name: SoundName, vol = 1) => hear(name, x, y, vol, slot), began = m.mode !== f.mode, lost = m.health - f.health;
  if (f.shotN > m.shotN && f.mode !== 'attack' && (f.gun || m.gun)) say(`gun${f.gun || m.gun}` as SoundName);
  if (f.splashes > m.splashes) say('splash');
  if (began && f.mode === 'ko') say('out'); if (lost >= 3) say(lost >= 8 ? 'heavy' : 'hit'); else if (lost < -3 && m.mode !== 'ko') say('heal');
  if (f.guarded > m.guarded) say('block'); if (!m.burn && (f.burn > 0 || (f.burn === -1 && m.mode === 'ko'))) say('ignite'); if (f.mode === 'ko' && m.mode === 'ko' && m.grounded && !f.grounded && f.vy < -60) say('hit');
  if (f.mode === 'attack' && (began || f.strike !== m.strike)) say('swing');
  if (began && ['roll', 'dive', 'slide'].includes(f.mode)) say('dash'); if (began && ['hold', 'carried'].includes(f.mode)) say('grab'); if (began && m.mode === 'hold') say('throw');
  if (m.grounded && !f.grounded && f.vy < -120 && f.mode === 'move') say('jump'); if (!m.grounded && f.grounded && m.vy > 140) say('land', Math.min(1, m.vy / 380));
  if (f.can === m.can && f.cans < m.cans && f.mode !== 'ko') say('throw');
  if ((f.gun && (f.gun !== m.gun || f.ammo > m.ammo)) || (f.cans && (f.can !== m.can || f.cans > m.cans)) || f.tool > m.tool) say('take');
}
/** Dust, splashes and hit flashes, found by comparing each fighter with the frame before. */
function effects(shown: Shown[], dt: number) {
  for (const slot of memory.keys()) if (!shown.some(s => s.slot === slot)) memory.delete(slot);
  for (const { slot, f, x, y, crew: who } of shown) {
    const m = memory.get(slot) ?? { mode: f.mode, health: f.health, grounded: f.grounded, vy: 0, splashes: f.splashes, guarded: f.guarded, shotN: f.shotN, fired: 0, gun: f.gun, x, hurt: 0, strike: f.strike, burn: f.burn, ammo: f.ammo, can: f.can, cans: f.cans, tool: f.tool };
    noises(f, m, x, y, slot);
    // Under a container or hit by a rocket: nothing but pieces is left
    if (f.mode !== 'ko') gone.delete(slot); else if (!gone.has(slot) && (f.burn === -2 || inPieces(world, slot))) { gone.add(slot); bursts.add(who, x, y); }
    if (f.splashes > m.splashes) spray(34, m.x, seaOf(world), art.themeOf(here)?.splash ?? ['#8fd6cf', '#e9fbf5', '#2a8188'], 260, 520, 16);
    if (wasHit(m.health, f.health) && !(f.burn && m.health - f.health < 2)) { /* the slow loss from burning shows as flames, not as hits */ const big = m.health - f.health >= 8; m.hurt = big ? .4 : .22; spray(big ? 16 : m.health - f.health < 3 ? 3 : 9, x + f.face * 5, y - 15, ['#fff', '#ffd48a', '#ff6b57'], big ? 230 : 150, 400); if (big) shake = .16; }
    if (f.guarded > m.guarded) spray(8, x + f.face * 9, y - 17, ['#8ce0d2', '#fff'], 170, 200, 3);
    if (f.shotN > m.shotN && f.mode !== 'attack') { muzzle(f, x, y, f.gun || m.gun); m.fired = GUN_OUT / 60; if (f.gun) m.gun = f.gun; }
    // Out of bullets, or punched out of the hand: the gun falls and is gone. After a knock-out it may lie on the floor instead
    const lies = f.mode === 'ko' && world.items.some(q => q.kind === m.gun && Math.abs(q.x - x) < 40 && Math.abs(q.y - y) < 60); if (lies) m.gun = 0;
    if (m.gun && (!f.gun || (m.gun === MINIGUN && f.gun !== MINIGUN)) && (m.gun === MINIGUN || m.fired <= dt || ['hurt', 'down', 'ko'].includes(f.mode))) { hear('empty', x, y, 1, slot); fallen.push({ kind: m.gun, x: x + f.face * 8, y: y - 14, vx: f.face * 25, vy: -70, t: 0 }); m.gun = 0; }
    const { glow } = CREW[who]; if (glow && !still && f.mode !== 'ko' && Math.random() < dt * 6) bits.push({ x: x + (Math.random() - .5) * 22, y: y - Math.random() * 22, vx: 0, vy: -26, life: .4 + Math.random() * .5, color: Math.random() < .5 ? glow : '#fff0a0', size: 1, g: -10 }); // sparks rise
    if (!m.grounded && f.grounded && m.vy > 200) spray(8, x, y, ['#d8cdb4', '#8d9a94'], 90, 120, 12);
    // Healed: green crosses rise
    if (f.health > m.health + 3 && m.mode !== 'ko') for (let i = 0; i < 7; i++) { const c = { x: x + (i - 3) * 4, y: y - 6 - Math.random() * 20, vx: 0, vy: -34, life: .5 + Math.random() * .4, color: '#6fe39a', g: 0 }; bits.push({ ...c, size: 2 }, { ...c, x: c.x - 2, size: 2 }, { ...c, x: c.x + 2, size: 2 }, { ...c, y: c.y - 2, size: 2 }, { ...c, y: c.y + 2, size: 2 }); }
    if (m.mode !== f.mode && f.mode === 'roll') spray(6, x, y, ['#d8cdb4'], 80, 80);
    if (m.mode !== f.mode && f.mode === 'carried') spray(10, x, y - 10, ['#fff', '#ffd48a'], 170, 300);
    if (f.sprint && f.grounded && f.mode === 'move' && Math.random() < dt * 9) spray(2, x - f.face * 5, y, ['#d8cdb4', '#8d9a94'], 50, 60, 3);
    if (f.mode === 'slide' && Math.random() < dt * 20) spray(1, x, y, ['#d8cdb4'], 60, 60);
    memory.set(slot, { mode: f.mode, health: f.health, grounded: f.grounded, vy: f.vy, splashes: f.splashes, guarded: f.guarded, shotN: f.shotN, fired: Math.max(0, m.fired - dt), gun: f.gun || (m.fired > dt ? m.gun : 0), x, hurt: Math.max(0, m.hurt - dt), strike: f.strike, burn: f.burn, ammo: f.gun ? f.ammo : 0, can: f.can, cans: f.cans, tool: f.tool });
  }
  MAPS[here].glass.forEach((g, i) => { if (world.broken[i] && !broken[i]) hear('glass', g.x + g.w / 2, g.y + g.h / 2, 1, i); if (world.broken[i] && !broken[i]) for (let k = 0; k < 5; k++) spray(6, g.x + g.w * k / 5 + 2, g.y + g.h * k / 5, ['#bdf4ef', '#fff', '#5fc4c2'], 190, 560, 6, true); });
  broken = [...world.broken];
  // Crane loads: sparks when the cable is hit, dust or a splash when they land
  world.loads.forEach((s, i) => {
    const d = MAPS[here].loads[i], was = hadLoad[i] ?? s.hp, b = loadAt(world, i);
    if (b && s.hp < was) hear('spark', b.x + b.w / 2, b.y - 14, 1, i);
    if (b && s.hp < was) spray(14, b.x + b.w / 2, b.y - 14, ['#fff', '#ffe27a', '#ff9d3b'], 230, 400, 4);
    const down = s.landed ? 1 : 0; if (s.hp < 0 && was >= 0 || down > (loadDown[i] ?? down)) {
      hear(s.y >= seaOf(world) ? 'splash' : 'crash', s.x + d.w / 2, s.y);
      if (s.y >= seaOf(world)) spray(60, s.x + d.w / 2, seaOf(world), art.themeOf(here)?.splash ?? ['#8fd6cf', '#e9fbf5', '#2a8188'], 380, 520, d.w);
      else { shake = .4; spray(46, s.x + d.w / 2, s.y + d.h - 4, [...art.loadColors(d.color), '#d8cdb4'], 330, 600, d.w, true); }
    }
    hadLoad[i] = s.hp; loadDown[i] = down;
  });
}

/** A picture of what the fighter holds, with how much is left. */
// One small card for each player, above the map
const [faces, hurtFaces] = [false, true].map(blood => CREW.map(c => facePicture(c, ANIM.idle[0], blood)));
const icons = GEAR.map(a => a && a.cv.toDataURL());
const cards = heroes.slice(0, MAX_PLAYERS).map((_, slot) => {
  const el = document.createElement('div'); el.className = 'card'; el.hidden = true;
  el.innerHTML = '<img class="face" alt=""><div class="info"><div class="top"><b></b><span class="wins"></span><span class="gear tool"><img alt=""><i></i></span></div><div class="held"><span class="gear gun"><img alt=""><i></i></span><span class="gear can"><img alt=""><i></i></span><span class="twice" hidden></span></div></div><div class="bars"><div class="bar"><i></i></div><div class="bar run"><i></i></div><div class="bar pow" hidden><i></i></div></div>';
  const q = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!, was: Record<string, unknown> = {}; $('hud').append(el);
  const set = (key: string, value: unknown, apply: () => void) => { if (was[key] !== value) { was[key] = value; apply(); } };
  const gear = (id: string, kind: number, left: number) => {
    const box = q('.' + id), img = box.querySelector('img')!; set(id, kind, () => { box.hidden = !kind; if (kind) { const c = GEAR[kind]!.cv; img.src = icons[kind]!; const k = kind === MINIGUN ? 1 : 2; img.width = c.width * k; img.height = c.height * k; img.alt = img.title = itemName(kind); } });
    set(id + 'n', kind === MINIGUN ? -1 : left, () => { box.querySelector('i')!.textContent = kind === MINIGUN ? '∞' : String(left); });
  };
  return (s: Shown | undefined) => {
    set('here', !!s, () => { el.hidden = !s; }); if (!s) return; const f = s.f, name = CREW[s.crew].name, mt = world.match, won = mt?.wins[slot] ?? 0;
    set('team', mt?.teams[slot] ?? 0, () => el.style.setProperty('--team', TEAM_COLORS[mt?.teams[slot] ?? 0] || 'var(--line)'));
    set('wins', mt ? won * 10 + mt.goal : -1, () => { if (mt && !mt.goal) { q('.wins').textContent = String(won); return; } q('.wins').replaceChildren(...Array.from({ length: mt?.goal ?? 0 }, (_, k) => { const i = document.createElement('i'); if (k < won) i.className = 'won'; return i; })); });
    set('face', s.crew * 2 + +(f.health < BLEEDS), () => { q<HTMLImageElement>('.face').src = (f.health < BLEEDS ? hurtFaces : faces)[s.crew]; });
    set('crew', s.crew, () => { q('b').textContent = name; el.setAttribute('role', 'group'); el.setAttribute('aria-label', `Player ${slot + 1}, ${name}`); });
    set('me', s.me, () => el.classList.toggle('me', s.me)); set('ko', f.mode === 'ko', () => el.classList.toggle('ko', f.mode === 'ko'));
    set('hp', Math.round(f.health * 2), () => { const b = q('.bar i'); b.style.width = f.health + '%'; b.style.background = f.health > 35 ? '#5fd38a' : '#ff6b57'; });
    set('run', Math.round(f.energy * 2), () => { q('.run i').style.width = f.energy + '%'; });
    set('power', f.power, () => { q('.pow').hidden = !f.power; q('.pow').title = POWERS[f.power].name; el.style.setProperty('--pow', TINTS[f.power] || 'transparent'); });
    set('charge', f.charge, () => { q('.pow i').style.width = f.charge + '%'; el.classList.toggle('full', !!f.power && f.charge >= FULL); });
    const ours = !!f.power && f.charge >= FULL && human(slot); set('twice', ours, () => { q('.twice').hidden = !ours; q('.twice').textContent = `${book.short(!link && slot ? 'two' : 'one', 5)} ${book.short(!link && slot ? 'two' : 'one', 5)}`; q('.twice').title = `Block twice: ${POWERS[f.power].name}`; });
    gear('gun', f.gun, f.ammo); gear('can', f.cans ? f.can + LAST_GUN : 0, f.cans); gear('tool', f.tool ? LAST_GUN + 4 : 0, f.tool);
  };
});

// The keys that free someone who is being carried. They show for a second; online only to that player
const caps = [0, 1].map(() => { const el = document.createElement('div'); el.className = 'keys'; el.hidden = true; $('stage').append(el); return el; }), capKey = ['', ''];
function showKeys(shown: Shown[], z: number) {
  const who = shown.filter(s => s.f.mode === 'held' && s.f.code && s.f.codeT <= ESCAPE.show && (human(s.slot) || (!link && !world.match && s.slot < 2)));
  caps.forEach((el, i) => {
    const s = who[i]; el.hidden = !s; if (!s) return;
    const live = world.fighters[s.slot], done = live?.code === s.f.code ? live.codeN : live?.mode === 'held' && !live.code ? 0 : s.f.codeN, key = `${s.slot} ${s.f.code} ${done}`;
    if (capKey[i] !== key) { capKey[i] = key; el.replaceChildren(...escapeKeys(s.f.code).map((b, n) => { const c = document.createElement('kbd'); c.textContent = book.short(!link && s.slot ? 'two' : 'one', Math.log2(b)); c.className = n < done ? 'done' : ''; return c; })); }
    const half = el.offsetWidth / 2 + 6; el.style.left = Math.max(half, Math.min(app.screen.width - half, view.x + s.x * z)) + 'px'; el.style.top = Math.max(46, view.y + (s.y - 38) * z) + 'px';
  });
}

/** Everyone is always in the picture. In a match, those who are out no longer count, so in the end it shows the winner. */
function inView(shown: Shown[]) {
  const m = world.match, left = shown.filter(s => standing(s.f)); if (!m || left.length) return m ? left : shown;
  const won = m.phase >= ROUND_OVER ? shown.filter(s => sideOf(m, s.slot) === m.winner) : []; return won.length ? won : shown; // the winner fell too, a moment later
}
/** Where someone lies on a diver, from the middle of the diver: ahead and down. */
const OVER = [-3, -4];
function render(now: number, alpha: number, dt: number) {
  showMap(world.map); const map = MAPS[here];
  const W = app.screen.width, H = app.screen.height;
  const shown = everyone(now, alpha), self = shown.find(s => s.me);
  effects(shown, dt);
  heroes.forEach(h => { h.visible = false; }); guns.forEach(g => { g.visible = false; }); tags.forEach(t => { t.visible = false; });
  for (const s of shown) {
    const h = heroes[s.slot], { hurt, fired } = memory.get(s.slot)!, [anim, n] = look(s.f, fired > 0);
    h.visible = !gone.has(s.slot); h.texture = burnedOut(s.f) ? charred(s.crew, anim, n, s.f.modeT, still) : s.f.health < BLEEDS ? bleeding(s.crew, anim, n) : (fancy() ? bareFrames : frames)[s.crew][anim][n]; h.position.set(Math.round(s.x * 4) / 4, Math.round(s.y * 4) / 4 + 1);
    h.scale.x = anim === 'climb' ? 1 : s.f.face; h.tint = hurt && Math.floor(hurt * 16) % 2 === 0 ? '#ff6b57' : '#ffffff'; h.zIndex = s.me ? 1 : 0;
    h.rotation = 0; if (s.f.mode === 'ride') { h.rotation = Math.atan2(s.f.vy, s.f.vx) + (s.f.face < 0 ? Math.PI : 0); h.position.y = s.y - 6; }
    const diver = s.f.mode === 'carried' && shown.find(o => o.f.carrying === s.slot);
    if (diver) { // over the shoulder, leaning with the dive
      const tilt = DIVE_TILTS[look(diver.f, false)[1]] ?? 0, a = tilt * Math.PI / 180 * diver.f.face, x = diver.f.face * OVER[0], y = OVER[1];
      h.rotation = a; h.position.set(diver.x + x * Math.cos(a) - y * Math.sin(a), diver.y - 6 + x * Math.sin(a) + y * Math.cos(a)); h.zIndex = 1.2;
    }
    h.alpha = s.f.safeT && !(s.f.power === SHIELD && s.f.spell) && s.f.mode === 'move' && s.f.safeT % 8 < 4 ? .45 : 1; // cannot be hit yet
    const [seenAs, tint] = veil(s.f); if (s.f.mode !== 'ko') { h.alpha *= seenAs; if (tint !== '#ffffff' && h.tint === 0xffffff) h.tint = tint; }
    drawGun(s);
  }
  dress(shown, dt); smear(shown);

  // Camera: close when everyone is together, wide enough for all of them when they spread out
  const group = inView(shown), lead = group.find(s => s.me) ?? group[0] ?? self, x = lead?.x ?? (cam.x || map.w / 2), y = lead?.y ?? cam.y + 34, f = lead?.f, aspect = W / H;
  const want = 380 + Math.min(1, Math.hypot(f?.vx ?? 0, f?.vy ?? 0) / 330) * 90 + Math.max(0, map.sea - 144 - y) * .5;
  const near = Math.max(300, Math.min(want, 330 * aspect));
  if (Number.isNaN(cam.x)) Object.assign(cam, { x, y: y - 34, wide: near }); // a new map: start at our fighter
  const goal = group.length > 1 ? frameAll(group, near, aspect, map) : { x: x + (f?.face ?? 0) * 26, y: y - 34, wide: near };
  // The results lie on the half of the screen where the winner is not
  const over = world.match?.phase === MATCH_OVER, right = x > map.w / 2; $('menu').classList.toggle('over', over); $('menu').classList.toggle('left', over && right); if (over && W > 760) goal.x += goal.wide * (right ? -.2 : .2);
  const ease = (r: number) => 1 - Math.exp(-dt * r);
  cam.wide += (goal.wide - cam.wide) * ease(goal.wide > cam.wide ? 5 : 1.6);
  cam.x += (goal.x - cam.x) * ease(4); cam.y += (goal.y - cam.y) * ease(5);
  const z = W / cam.wide, { halfW, halfH, cx, cy } = settle(cam, aspect, map);
  shake = Math.max(0, shake - dt);
  const rattle = () => still || !shake ? 0 : (Math.random() - .5) * shake * 28 * z / 2;
  view.scale.set(z); view.position.set(Math.round(W / 2 - cx * z + rattle()), Math.round(H / 2 - cy * z + rattle()));
  const k = H / 380 * 1.15;
  for (const [s, p] of [[sky, .1], [rigs, .3]] as const) { s.width = W / k + 2; s.scale.set(k); s.tilePosition.x = -cx * p; s.y = Math.max(H - 379 * k, -cy * p * .35 * k); }
  scene.movers.forEach((s, i) => { const q = MOVERS[map.name][i]; s.rotation = still ? 0 : q.swing ? Math.sin(now / 900) * q.swing : now / 1000 * q.spin!; });
  if (scene.wheel) scene.wheel.rotation = still ? 0 : now / 900;

  cable.clear();
  map.loads.forEach((d, i) => {
    const b = loadAt(world, i, world.tick - 1 + alpha), s = scene.loads[i], top = d.x + d.w / 2; s.visible = !!b; if (!b) return;
    if (d.rise) { // an elevator on its cable
      const look = liftLooks(map), y = Math.round(b.y); s.position.set(b.x - 1, y - 1);
      for (const x of look.two ? [b.x + 6, b.x + b.w - 6] : [top]) { cable.rect(x - 7, d.top - 6, 14, 6).fill('#0a0d16').circle(x, d.top, 6).fill('#0a0d16').circle(x, d.top, 4.5).fill(look.hi).circle(x, d.top, 1.5).fill('#0a0d16'); const low = look.two ? y : y - 13; if (look.chain) for (let k = d.top + 6; k < low; k += 4) cable.rect(x - 1, k, 2, 3).fill(look.rope); else cable.rect(x - 1, d.top + 5, 2, Math.max(0, low - d.top - 5)).fill(look.rope); }
      if (!look.two) cable.moveTo(b.x + 3, y).lineTo(top, y - 13).lineTo(b.x + b.w - 3, y).stroke({ width: 1.2, color: look.rope }).rect(top - 3, y - 15, 6, 5).fill(look.hi); return;
    }
    // Cut loose it tips over in the air, lands flat and rocks once
    const q = loadTilt[i] ??= { a: 0, v: 0 }, free = !world.loads[i].hp, way = i % 2 ? -1 : 1, riders = shown.some(o => o.f.onCargo === i + 1), most = still || riders ? .06 : .5;
    if (free && !world.loads[i].landed) q.a += (way * most - q.a) * Math.min(1, dt * 1.6); else for (let n = 0; n < 4; n++) { q.v += (-q.a * 420 - q.v * 15) * dt / 4; q.a += q.v * dt / 4; }
    const high = (Math.abs(Math.sin(q.a)) * d.w + Math.abs(Math.cos(q.a)) * d.h) / 2; s.anchor.set(.5); s.rotation = q.a; s.position.set(b.x + d.w / 2, b.y + d.h - (free ? high : d.h / 2));
    const mid = b.x + b.w / 2, line = { width: 1.5, color: '#0a1519' };
    if (world.loads[i].hp) cable.moveTo(top, d.top).lineTo(mid, b.y - 12).stroke(world.loads[i].hp < 12 ? { width: 1, color: '#ff9d3b' } : { width: 2, color: here ? '#8fa3a8' : '#0a1519' }).rect(mid - 3, b.y - 15, 6, 5).fill('#ffc62e');
    if (!free) cable.moveTo(b.x + 3, b.y).lineTo(mid, b.y - 12).lineTo(b.x + b.w - 3, b.y).stroke(line);
  });
  scene.lights.forEach((s, i) => { s.alpha = !still && i % 5 === 3 && Math.sin(now / 90) + Math.sin(now / 37) > 1.5 ? .35 : 1; }); // one old lamp in five flickers
  panes.clear();
  map.glass.forEach((g, n) => { if (world.broken[n]) return; panes.rect(g.x, g.y, g.w, g.h).fill({ color: '#7fe3e0', alpha: .55 }).rect(g.x, g.y, g.w > g.h ? g.w : 1, g.w > g.h ? 1 : g.h).fill('#e9fffb'); if (g.w > g.h) panes.rect(g.x + g.w - 1, g.y - 1, 2, g.h + 2).fill('#e9e6da'); });
  fx.clear();
  behindFx.clear(); for (const t of twins) t.visible = false;
  for (const { slot, f, x, y, crew: who } of shown) if (!gone.has(slot) && slot < MAX_PLAYERS) {
    magic.behind(behindFx, f, x, y, now, still); const to = shown.find(q => q.slot === f.tj), tw = twin(f, to ? to.x : x), at = magic.twinAt(slot); if (!tw || !at) continue;
    const t = twins[slot]; t.visible = true; t.texture = shadow(who, tw.anim, tw.n); t.position.set(Math.round(at.x), Math.round(at.y) + 1); t.scale.x = tw.face; t.alpha = tw.alpha;
  }
  for (const { slot, f, x, y } of shown) if (!gone.has(slot)) magic.draw(fx, slot, f, x, y, human(slot), now, dt, still, spray, (name, vol = 1) => hear(name, x, y, vol, slot), q => { shake = Math.max(shake, q); });
  const z0 = world.match?.bolt; // lightning: a flicker first, then the strike
  if (z0) {
    if (z0.t > 0) { if (still || Math.floor(now / 60) % 3) for (let i = 0; i < 9; i++) { const h = (now / 9 + i * 17) % 60; fx.rect(z0.x + Math.sin(i * 7 + now / 70) * 13, z0.y - h, 2, 5).fill({ color: '#d9fff4', alpha: .9 - h / 80 }); } fx.rect(z0.x - 16, z0.y - 2, 32, 2).fill({ color: '#ffe27a', alpha: .55 }); }
    else { if (boltAt !== z0.x) { boltAt = z0.x; hear('thunder', z0.x, z0.y); flashA = still ? 0 : .4; } let bx = z0.x, by = z0.y; while (by > -260) { const nx = z0.x + (Math.sin(by * 12.9 + z0.x) * 43758 % 1) * 16, ny = by - 22; fx.moveTo(bx, by).lineTo(nx, ny).stroke({ width: 5, color: '#8fd6ff', alpha: 1 + z0.t / 15 }).moveTo(bx, by).lineTo(nx, ny).stroke({ width: 2, color: '#ffffff', alpha: 1 + z0.t / 15 }); bx = nx; by = ny; } }
  } else boltAt = NaN;
  swarm.clear();
  for (const b of bits) { if (b.spin) swarm.add(b.x, b.y, b.long ?? b.size, b.size, rgb(b.color), 1, turn(b.spin[0], b.life * b.spin[1])); else swarm.add(Math.round(b.x) + b.size / 2, Math.round(b.y) + b.size / 2, b.size, b.size, rgb(b.color)); }
  const alphaNow = alpha - 1, seen: Things | undefined = link ? (shown.length ? link.game.things(alpha) : undefined) : { ...world, shots: world.shots.map(s => along(s, alphaNow)), props: world.props.map(p => glide(p, alphaNow)), items: world.items.filter((q, i) => i >= map.spots.length || !q.t) };
  // Fire crackles louder the more of it is near
  let burning = 0; if (!paused && (link || playing !== 'menu')) { for (const q of seen?.fires ?? []) burning += nearness(q.x, q.y)[0] * .07; for (const s of shown) if (s.f.burn && (s.f.mode !== 'ko' || embers(s.f.modeT).fire > .2)) burning += nearness(s.x, s.y)[0] * .2; }
  sound.fire(burning);
  if (seen) drawThings(seen, dt, now, shown, shown.filter(s => human(s.slot)));
  ui.clear(); ui.scale.copyFrom(view.scale); ui.position.copyFrom(view.position);
  // Where the shot or throw will go. Online you only see your own
  for (const s of shown) if (human(s.slot) || (!link && !world.match)) {
    const g = s.f, a = g.aim * Math.PI / 180, ux = Math.cos(a) * g.face, uy = -Math.sin(a), my = s.y + muzzleY(g) - g.y;
    if (g.mode === 'aim' && g.burst <= 0 && g.gun !== MINIGUN) for (let i = 0, d = AIM_HAND + barrel(g.gun) + 5; i < 12; i++, d += 8) ui.rect(Math.round(s.x + ux * d) - 1, Math.round(my + uy * d) - 1, 2, 2).fill({ color: '#ffe27a', alpha: .95 - i * .07 });
    if (g.mode === 'toss') { const v = throwSpeed(g.modeT), fall = SHOTS[S_FUSE].gravity; for (let i = 1; i < 13; i++) { const q = i * .05; ui.rect(Math.round(s.x + (ux * v + g.vx * .5) * q) - 1, Math.round(my - 3 + uy * v * q + fall * q * q / 2) - 1, 2, 2).fill({ color: '#ffe27a', alpha: .95 - i * .06 }); } }
  }
  for (const s of shown) {
    if (gone.has(s.slot)) continue;
    const up = ['move', 'climb', 'aim', 'toss', 'attack', 'block', 'grab', 'hurt', 'power', 'ice', 'bubble'].includes(s.f.mode) ? isTall(CREW[s.crew]) ? 41 : 36 : s.f.mode === 'hold' ? 60 : 24, mx = Math.round(s.x) - 9, my = Math.round(s.y) - up;
    if (s.f.mode === 'ko' && (world.match || s.f.of >= 0)) continue;
    if (!s.me) {
      ui.rect(mx - 1, my - 1, 20, 4).fill('#0a1519').rect(mx, my, 18 * s.f.health / 100, 2).fill(s.f.health > 35 ? '#5fd38a' : '#ff6b57');
      if (two && !link) ui.rect(mx - 1, my + 2, 20, 3).fill('#0a1519').rect(mx, my + 3, 18 * s.f.energy / 100, 1).fill('#ffa24a');
    }
    if (link || world.match) {
      const t = tags[s.slot], seat = (link ? link.game.seats : seats)[s.slot], color = TEAM_COLORS[world.match?.teams[s.slot] ?? 0] || (s.me ? '#ffcf98' : '#e6f6ef'); t.visible = true; t.text = seat ? seatName(seat, s.slot, link ? link.game.me : 0, !!link) : ''; if (t.style.fill !== color) t.style.fill = color; t.position.set(Math.round(view.x + s.x * z), Math.round(view.y + (s.y - up - (s.me ? -4 : 2)) * z));
    }
  }
  const t = still ? 0 : world.tick;
  backSea.tilePosition.x = -t * .22; frontSea.tilePosition.x = t * .4; frontSea.y = seaOf(world) + Math.sin(t / 50) * 2; backSea.y = seaOf(world) - 22;
  const tide = world.match?.tide ?? 0, lake = tide > 0 ? undefined : art.themeOf(here)?.span; for (const s of [frontSea, backSea]) { s.x = lake ? lake[0] : -880; s.width = lake ? lake[1] : 2600; } deep.x = lake ? lake[0] : 0; deep.scale.x = 1; if (lake !== lakeNow) { lakeNow = lake; deep.clear().rect(lake ? 0 : -880, 88, lake ? lake[1] : 2600, 1400).fill(scene.low); }
  deep.y = frontSea.y; frontSea.visible = deep.visible = backSea.visible = scene.wet || tide > 0; frontSea.alpha = deep.alpha = tide > 2 ? .84 : 1;
  if (!still && weather.weather !== 'none') drops.forEach((d, i) => {
    const kind = weather.weather, snow = kind === 'snow', dust = kind === 'dust', up = kind === 'rise', far = i % 3 ? .55 : 1; if (i >= (dust ? 60 : up ? 90 : snow ? 260 : fancy() ? 420 : 150)) return;
    if (up) { d.y -= dt * d.v * far * .12; d.x += Math.sin(now / 700 + i) * dt * .01; if (d.y < 0) d.y += 1; const w = 1 + +(i % 7 === 0); swarm.add(cx - halfW + d.x * halfW * 2, cy - halfH + d.y * halfH * 2, w, w, rgb(weather.drop), .35 + far * .4); return; }
    d.y += dt * d.v * far * (snow ? .16 : dust ? .03 : 1.5); d.x -= dt * far * (snow ? .03 + Math.sin(now / 900 + i) * .03 : dust ? .3 * d.v : .16); if (d.y > 1) d.y -= 1; if (d.x < 0) d.x += 1;
    const w = snow ? 1 + i % 2 : dust ? 5 : 1; swarm.add(cx - halfW + d.x * halfW * 2, cy - halfH + d.y * halfH * 2, w * (snow || dust ? 1 : far), snow ? w : dust ? 1 : 7 * far, rgb(weather.drop), (snow ? .8 : .34) * (.4 + far * .6));
  });
  swarm.send();
  if (!still && weather.storm && (storm -= dt) < 0) { storm = 6 + Math.random() * 8; flashA = .28; if ($('menu').hidden) sound.play('rumble'); }
  flashA = Math.max(0, flashA - dt * .7);
  flash.clear(); if (flashA) flash.rect(0, 0, W, H).fill({ color: '#d9fff4', alpha: flashA });
  if (gulls) { birds.clear(); if (fancy()) gulls.draw(birds, still ? 0 : dt); birds.send(); }
  const seaTop = frontSea.visible && !lake && !art.themeOf(here)?.front ? frontSea.y : 0; lights.visible = !fancy();
  if (post) { const on = fancy(); post.mesh.visible = on; whole.visible = !on; if (on) { whole.visible = true; lit = post.draw(whole, W, H, here, map, light, { x: cx - W / 2 / z, y: cy - H / 2 / z, w: W / z, h: H / z }, lamps(now, seen, shown), blockers(shown, seen, alpha), seaTop, still ? 0 : now); whole.visible = false; } }
  showKeys(shown, z);
  cards.forEach((show, i) => show(shown.find(s => s.slot === i)));
  overlay();
}

// ---------- menu, results and calls ----------
const state = (): MenuState => link ? { seats: link.game.seats, goal: link.game.goal, rise: link.game.rise, powers: link.game.powers, map: link.game.random ? RANDOM_MAP : arenaFor(world.map), pool: link.game.pool, me: link.game.me, online: true, running: !!world.match, room: link.room, host: link.game.host } : { seats, goal, rise, powers, map: random ? RANDOM_MAP : arenaFor(arena), pool: drawn, me: 0, online: false, running: playing === 'match', host: 0 };
function chooseMap(i: number, from: number[] = []) { if (from.length) { selected = from; store.set('stormdock-selected', JSON.stringify(from)); } if (link) { if (isBoss(state()) && (link.game.random || world.map !== i)) link.say({ t: 'map', m: i, pool: from }); } else { drawn = from; store.set('stormdock-pool', JSON.stringify(from)); store.set('stormdock-map', String(i)); random = i === RANDOM_MAP; if (random) { menuKey = ''; return; } arena = i; const was = playing; goLocal(); playing = was === 'practice' ? was : 'menu'; } }
function startMatch() {
  if (link) { link.say({ t: 'start' }); return; } if (notReady(seats)) return;
  arena = random ? randomArena(played, undefined, drawn) : arenaFor(arena); played = arena; world = newMatch(arena, seats.map(s => s.kind ? s.team : -1), goal, rise, luck(), random, drawn, seats.map(s => powers && s.kind ? powerOf(s.crew) : 0)); here = -1; seenRound = 0; playing = 'match'; paused = false; two = false; menuKey = ''; down.clear();
  brains.clear(); seats.forEach((s, i) => { if (s.kind >= BOT) brains.set(i, newBrain(s.kind - BOT)); }); $('hint').hidden = true;
}
function toMenu() { if (link) { if (world.match && !isBoss(state())) return; if (world.match) link.say({ t: 'stop' }); lobby = true; } else { goLocal(); playing = 'menu'; } menuKey = ''; }
const openKeys = () => { sheet = 'keys'; keyNote = ''; waiting = undefined; };
/** Shows the right screen over the game, and only touches the page when something changed. */
function overlay() {
  const box = $('menu'), m = world.match, st = state(), open = link ? lobby && !m : playing === 'menu', ready = !link || (link.game.me >= 0 && st.seats.length > 0);
  const boss = isBoss(st); $('fresh').hidden = !!link || playing !== 'practice'; $('to-menu').hidden = !boss && !!m; // it would end the match for everyone
  const base = m?.phase === MATCH_OVER ? 'over' + m.winner + st.host + JSON.stringify(st.seats) : paused ? 'pause' : entry && !link && playing === 'menu' ? 'entry' + said : open && ready && link && invite ? 'invite' + link.room + lanPick + st.me + JSON.stringify(st.seats) : open && ready ? 'menu' + st.map + '/' + st.pool + '/' + st.goal + st.rise + st.powers + st.online + st.me + '/' + st.host + JSON.stringify(st.seats) : 'none';
  if (base === 'none' || base.startsWith('over') || (sheet === 'maps' && !boss)) { sheet = ''; waiting = undefined; }
  const key = sheet ? `sheet ${sheet} ${st.map} ${keyTurn}` : base;
  if (key !== menuKey) {
    menuKey = key;
    if (key === 'none') { box.hidden = true; box.replaceChildren(); }
    else if (sheet === 'keys') drawKeys(box, book, waiting, keyNote, sound, { on: fancy(), can: !!post, slow: tooSlow && !choice, set: v => { choice = v ? 'on' : 'off'; store.set('stormdock-effects', choice); keyTurn++; } }, { pick: w => { waiting = w; keyNote = ''; keyTurn++; }, reset: () => { book.reset(); waiting = undefined; keyNote = 'The standard keys are back.'; keyTurn++; tellKeys(); }, done: () => { sheet = ''; waiting = undefined; } });
    else if (sheet === 'maps') drawMaps(box, st, selected, (i, from) => { sheet = ''; chooseMap(i, from); if (!i) { if (link) lobby = false; else playing = 'practice'; menuKey = ''; } }, () => { sheet = ''; });
    else if (key.startsWith('entry')) drawEntry(box, said, { create: () => goOnline(), join: goOnline, alone: () => { entry = false; menuKey = ''; showMode(); }, keys: openKeys });
    else if (key.startsWith('invite')) drawInvite(box, link!.room, inviteLinks(link!.room, lan), lanPick, st.seats, st.me, { pick: i => { lanPick = i; }, done: () => { invite = false; } });
    else if (key === 'pause') drawPause(box, () => { paused = false; menuKey = ''; }, startMatch, openKeys, toMenu);
    else if (m?.phase === MATCH_OVER) drawResults(box, m, st, startMatch, toMenu);
    else drawMenu(box, st, {
      seat: (i, s) => { if (link) { link.say({ t: 'seat', i, s }); if (i === link.game.me && s.crew !== undefined) pickCrew(s.crew); return; } Object.assign(seats[i], s); saveSeats(); if (!i && s.crew !== undefined) pickCrew(s.crew); menuKey = ''; },
      goal: n => { if (link) link.say({ t: 'goal', n }); else { goal = n; saveSeats(); menuKey = ''; } }, rise: on => { if (link) link.say({ t: 'rise', on }); else { rise = on; saveSeats(); menuKey = ''; } }, powers: on => { if (link) link.say({ t: 'powers', on }); else { powers = on; saveSeats(); menuKey = ''; } }, map: i => chooseMap(i), start: startMatch,
      walk: () => { if (link) lobby = false; else { goLocal(); playing = 'practice'; } menuKey = ''; $('hint').hidden = false; }, leave: toMenu, invite: () => { invite = true; }, maps: () => { sheet = 'maps'; }, keys: openKeys,
    });
  }
  if (!box.hidden || link?.lost) openCheats(false); // a menu came up
  const board = $('board'), points = m && box.hidden && down.has('Tab') ? [m.round, m.goal, m.teams, m.wins, st.seats].join() + JSON.stringify(st.seats) : '';
  if (points !== boardKey) { boardKey = points; board.hidden = !points; if (points) drawBoard(board, m!, st); }
  let big = '', small = '';
  if (link?.lost) { big = 'Connection lost'; small = 'Trying to get you back in'; }
  else if (m?.phase === READY) { big = `Round ${m.round}`; small = st.map === RANDOM_MAP ? `${MAPS[world.map].name}. ${goalText(m.goal)}` : goalText(m.goal); }
  else if (m?.phase === FIGHT) { if (m.t < 50) big = 'Fight!'; else if (m.rise && m.t > TIDE_WARN && m.t < TIDE_AT + 90) { big = 'The water is rising'; small = 'Climb!'; } }
  else if (m?.phase === ROUND_OVER) { const who = m.winner && winnerName(m, m.winner, st.seats, st.me, st.online); big = !who ? 'Nobody wins this round' : who === 'You' ? 'You win the round' : `${who} wins the round`; }
  if (callKey !== big) { callKey = big; if (big && !link?.lost) sound.play(m?.phase === READY ? 'round' : m?.phase === FIGHT ? 'fight' : 'over'); const s = document.createElement('small'); s.textContent = small; $('call').replaceChildren(...(big ? [big, s] : [])); $('call').style.color = !link?.lost && m?.phase === ROUND_OVER && m.winner < 10 ? TEAM_COLORS[m.winner] ?? '' : ''; }
}
let callKey = '', boardKey = '';

app.ticker.add(() => {
  const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); if (fancy()) pace(now - last); last = now; acc += dt;
  while (acc >= DT) { tick(); acc -= DT; }
  render(now, acc / DT, dt);
});
// Handy for automated checks: the live state, read only by convention.
Object.assign(window, { stormdock: { get world() { return world; }, get link() { return link; } } });

// ---------- online ----------
const note = (text: string) => { $('net').textContent = text; };
/** Write the chosen keys into the hint. */
function tellKeys() {
  const k = (set: KeySet, ...a: number[]) => a.map(i => book.short(set, i)).join(' '), line = (set: KeySet) => `${k(set, 2, 0, 3, 1)} move, ${k(set, 4)} attack, ${k(set, 5)} block, ${k(set, 6)} shoot, ${k(set, 7)} throw`;
  $('hint').textContent = link ? `Click here. ${line('one')}` : `Click here. Player 1: ${line('one')}. Player 2: ${line('two')}`;
}
function showMode() {
  document.body.classList.toggle('online', !!link);
  $('go-online').setAttribute('aria-pressed', String(!!link || entry)); $('go-local').setAttribute('aria-pressed', String(!link && !entry)); if (!link) note('');
  tellKeys();
}
/** Keep the room in the address of the page, so that a refresh comes back to it. */
const address = (room = '') => { try { history.replaceState(null, '', room ? `?room=${room}` : location.pathname); } catch { /* not allowed here */ } };
function goLocal() { if (link) { link.close(); link = undefined; address(); } invite = false; paused = false; brains.clear(); menuKey = ''; if (playing === 'match') playing = 'menu'; world = newWorld(arena, luck()); here = -1; prev = world.fighters.map(o => ({ x: o.x, y: o.y })); memory.clear(); broken = [...world.broken]; two = false; showMode(); }
/** Leave a room, or a failed try, and show the screen for playing with friends. */
function goEntry(why = '') { goLocal(); playing = 'menu'; entry = true; said = why; menuKey = ''; showMode(); }
/** This page's own secret: with it the server gives us our place back after a lost connection or a refresh. */
const key = (() => {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), n => n.toString(16).padStart(2, '0')).join('');
  try { const back = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload', old = sessionStorage.getItem('stormdock-key'), k = back && old ? old : make(); sessionStorage.setItem('stormdock-key', k); return k; } catch { return make(); }
})();
const REFUSED = { full: 'That room is full (8 players).', version: 'This page is out of date. Refresh it.', busy: 'Too many rooms are open right now. Try again later.', moved: 'You are now playing in another tab.', slow: 'Too many wrong codes. Wait a minute and try again.' };
/** Join a room, or open a new one without a code. */
function goOnline(code = '') {
  if (link) return; entry = false; lobby = true; menuKey = ''; paused = false; two = false; memory.clear();
  let ws: WebSocket, stop = false, room = code, beat = 0, tries = 0;
  const mine: Link = { game: new NetGame(() => {}), say: () => {}, room, lost: false, close: () => { stop = true; clearInterval(beat); ws.close(1000); } }; // 1000: we left on purpose
  const open = () => {
    let dead = false, heard = performance.now(), fixes = 0; const line = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    const say = (m: ToServer) => { if (!dead && line.readyState === line.OPEN) line.send(JSON.stringify(m)); };
    const game = new NetGame(say);
    const drop = () => { // broken: keep showing the last picture and try again
      if (dead) return; dead = true; clearInterval(beat); try { line.close(4001); } catch { /* already closed */ } if (stop) return;
      mine.lost = true; note('Connection lost. Trying again...'); setTimeout(() => { if (!stop) open(); }, tries++ ? 1500 : 300);
    };
    note(mine.lost ? 'Connection lost. Trying again...' : 'Connecting...');
    line.onopen = () => { heard = performance.now(); line.send(JSON.stringify({ t: 'join', v: VERSION, crew, room, key } satisfies ToServer)); };
    line.onmessage = e => { heard = performance.now(); 
      if (dead || stop) return; const m = JSON.parse(String(e.data)) as ToClient;
      if (m.t === 'no') { dead = true; goEntry(m.why === 'room' ? `Room ${room} is not open. Check the code, or create a new room.` : REFUSED[m.why]); return; }
      if (m.t === 'said') { answer.textContent = m.text; return; }
      game.receive(m, performance.now());
      if (m.t === 'hi') { const first = !mine.room; mine.room = room = m.room; if (first) invite = true; address(room); }
      else if ((m.t === 's' || m.t === 'd') && game.world && mine.game !== game) { mine.game = game; mine.say = say; mine.lost = false; tries = 0; menuKey = ''; }
    };
    beat = window.setInterval(() => {
      if (performance.now() - heard > 4000) { drop(); return; } // the server talks all the time, so silence means trouble
      if (line.readyState !== line.OPEN || game.me < 0) return;
      say({ t: 'ping', n: performance.now() });
      const n = game.seats.filter(s => s.kind === PERSON).length, bumps = game.fixes - fixes; fixes = game.fixes;
      note(`Room ${room}. You are player ${game.me + 1}. ${n} ${n === 1 ? 'player' : 'players'} here. Delay ${Math.round(game.ping)} ms${game.busy > 80 ? ` (the server was too busy for ${game.busy} ms)` : ''}${bumps ? `, ${bumps} small corrections` : ''}`);
    }, 1000);
    line.onclose = drop;
  };
  link = mine; open(); showMode();
}
$('to-menu').onclick = e => { toMenu(); (e.currentTarget as HTMLElement).blur(); };
$('fresh').onclick = e => { goLocal(); playing = 'practice'; (e.currentTarget as HTMLElement).blur(); };
$('go-online').onclick = e => { if (link) { if (!world.match) lobby = true; invite = true; } else goEntry(); (e.currentTarget as HTMLElement).blur(); };
$('go-local').onclick = e => { entry = false; goLocal(); playing = 'menu'; (e.currentTarget as HTMLElement).blur(); };
// Online play appears only when this page comes from a Stormdock server
if (location.protocol.startsWith('http')) fetch('info').then(r => r.json()).then(i => { if (i?.game === 'stormdock') { $('modes').hidden = false; lan = Array.isArray(i.lan) ? i.lan : []; const asked = new URLSearchParams(location.search).get('room'); if (asked && roomCode(asked)) goOnline(roomCode(asked)); else goEntry(asked ? 'That invite link has no valid room code.' : ''); } }).catch(() => { /* no server: this computer only */ });
