import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Sprite, Text, Texture, TilingSprite } from 'pixi.js';
import { GLASS, ROOM, cargo } from '../../shared/map.ts';
import { STRIKES } from '../../shared/melee.ts';
import { Btn, DEFAULT_TUNING, DT, TUCK, isFalling, newWorld, step, type Fighter, type Tuning, type World } from '../../shared/sim.ts';
import { ANIM, CREW, DIVE_TILTS, FOOT, drawFrame } from './fighters.ts';
import * as art from './scene.ts';
import { frameAll, settle } from './camera.ts';
import { NetGame, SlowLine, type Shown } from './net.ts';
import { MAX_PLAYERS, VERSION, type ToServer } from '../../shared/protocol.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tex = (c: HTMLCanvasElement) => { const t = Texture.from(c); t.source.scaleMode = 'nearest'; return t; };
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

// ---------- settings ----------
const tuning: Tuning = { ...DEFAULT_TUNING };
try {
  const saved = JSON.parse(store.get('stormdock-tuning') ?? '{}');
  const seen = store.get('stormdock-dive'); // moves that changed use their new default once
  if (seen !== '3') { delete saved.rollTime; if (seen !== '2') delete saved.diveLift; store.set('stormdock-dive', '3'); }
  Object.assign(tuning, saved);
} catch { /* ignore bad data */ }
interface Link { game: NetGame; say: (m: ToServer) => void; close: () => void }
let link: Link | undefined; // set while playing online
let crew = Math.min(CREW.length - 1, Math.max(0, Number(store.get('stormdock-crew')) || 0));

const LABELS: [keyof Tuning, string, number, number, number][] = [
  ['runSpeed', 'Run speed', 70, 230, 5], ['sprintSpeed', 'Sprint speed', 100, 320, 5], ['acceleration', 'Start and stop', 300, 2600, 50], ['airControl', 'Air control', 100, 1500, 25],
  ['jumpPower', 'Jump power', 220, 460, 5], ['gravity', 'Gravity', 500, 1500, 25], ['rollSpeed', 'Roll speed', 120, 340, 5],
  ['diveSpeed', 'Dive speed', 130, 380, 5], ['diveLift', 'Dive height', 0, 300, 10], ['climbSpeed', 'Climb speed', 40, 180, 5],
];
function sliders() {
  $('sliders').replaceChildren(...LABELS.map(([key, name, min, max, by]) => {
    const row = document.createElement('label'), out = document.createElement('output'), inp = document.createElement('input');
    Object.assign(inp, { type: 'range', id: 't-' + key, min: String(min), max: String(max), step: String(by) }); inp.value = String(tuning[key]);
    out.textContent = String(tuning[key]);
    inp.oninput = () => { tuning[key] = Number(inp.value); out.textContent = inp.value; store.set('stormdock-tuning', JSON.stringify(tuning)); };
    const text = document.createElement('span'); text.textContent = name; row.append(text, out, inp); return row;
  }));
}
sliders();
$('defaults').onclick = () => { Object.assign(tuning, DEFAULT_TUNING); store.set('stormdock-tuning', JSON.stringify(tuning)); sliders(); };
$('copy').onclick = async () => {
  const text = LABELS.map(([k, n]) => `${n}: ${tuning[k]}`).join('\n');
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copied').textContent = text; }
  setTimeout(() => { $('copy').textContent = 'Copy my settings'; }, 1500);
};

function pickCrew(i: number) {
  crew = i; store.set('stormdock-crew', String(i)); link?.say({ t: 'crew', c: i });
  document.querySelectorAll('#crew button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
}
$('crew').replaceChildren(...CREW.map((c, i) => {
  const b = document.createElement('button'), name = document.createElement('b'), role = document.createElement('span');
  name.textContent = c.name; role.textContent = c.role;
  b.append(drawFrame(c, ANIM.guard[0]), name, role); b.onclick = () => { pickCrew(i); b.blur(); }; return b;
}));
pickCrew(crew);

// ---------- input ----------
const KEYS: Record<string, number> = {
  KeyA: Btn.left, ArrowLeft: Btn.left, KeyD: Btn.right, ArrowRight: Btn.right, KeyW: Btn.up, ArrowUp: Btn.up, Space: Btn.up,
  KeyS: Btn.down, ArrowDown: Btn.down, KeyF: Btn.attack, KeyG: Btn.block,
};
// Second player: 4 8 6 5 to move, 7 attack, 9 block, on the number pad or the top row
const KEYS2: Record<string, number> = {
  Numpad4: Btn.left, Digit4: Btn.left, Numpad6: Btn.right, Digit6: Btn.right, Numpad8: Btn.up, Digit8: Btn.up, Numpad5: Btn.down, Digit5: Btn.down,
  Numpad7: Btn.attack, Digit7: Btn.attack, Numpad9: Btn.block, Digit9: Btn.block,
};
const down = new Set<string>();
const tapped = [0, 0]; let two = false; // `two`: someone is playing the second fighter
// `tapped` keeps very quick taps that start and end between two game steps
const typing = (e: Event) => e.target instanceof HTMLInputElement;
addEventListener('keydown', e => {
  if (typing(e) || e.ctrlKey || e.metaKey) return;
  if (e.code in KEYS2) { down.add(e.code); if (!e.repeat) tapped[1] |= KEYS2[e.code]; two = !link; e.preventDefault(); $('hint').hidden = true; }
  if (e.code in KEYS) { if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return; down.add(e.code); if (!e.repeat) tapped[0] |= KEYS[e.code]; e.preventDefault(); $('hint').hidden = true; }
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
document.addEventListener('visibilitychange', () => down.clear());
const readInput = (p: 0 | 1) => { let b = tapped[p]; tapped[p] = 0; for (const c of down) b |= (p ? KEYS2 : KEYS)[c] ?? 0; return b; };

// ---------- drawing ----------
let world: World = newWorld(); // the room on this computer; online, the predicted one
const app = new Application();
await app.init({ resizeTo: $('stage'), background: '#071a21', antialias: false, preference: 'webgl' });
$('stage').prepend(app.canvas);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sky = new TilingSprite({ texture: tex(art.sky()), width: 10, height: 380 });
const rigs = new TilingSprite({ texture: tex(art.farRigs()), width: 10, height: 380 });
const flash = new Graphics(), view = new Container(), backSea = new TilingSprite({ texture: tex(art.sea('#3a8c8f', '#1b5f68', '#113f49')), width: ROOM.w + 1600, height: 90 });
const frontSea = new TilingSprite({ texture: tex(art.sea('#8fd6cf', '#2a8188', '#0f4a55')), width: ROOM.w + 1600, height: 400 });
app.stage.addChild(sky, rigs, flash, view);
backSea.position.set(-800, ROOM.sea - 22); frontSea.position.set(-800, ROOM.sea);
const cable = new Graphics(), box = new Sprite(tex(art.container())), roomArt = new Sprite(tex(art.room())), panes = new Graphics(), fx = new Graphics(), heroes = Array.from({ length: MAX_PLAYERS }, () => new Sprite()), rain = new Graphics();
for (const h of heroes) h.anchor.set(FOOT.x, FOOT.y);
view.addChild(backSea, cable, roomArt, box, panes);
const glowTex = tex(art.glow());
for (const [x, y] of art.LAMPS) { const s = new Sprite(glowTex); s.anchor.set(.5); s.position.set(x, y + 14); s.blendMode = 'add'; view.addChild(s); }
const crowd = new Container({ sortableChildren: true }); crowd.addChild(...heroes);
view.addChild(fx, crowd, frontSea, rain);

const frames = CREW.map(c => Object.fromEntries(Object.entries(ANIM).map(([k, ps]) => [k, ps.map(p => tex(drawFrame(c, p)))])));
interface Bit { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; g: number }
let bits: Bit[] = [];
const spray = (n: number, x: number, y: number, color: string[], speed: number, g = 500, w = 8) => {
  for (let i = 0; i < n; i++) bits.push({ x: x + (Math.random() - .5) * w, y, vx: (Math.random() - .5) * speed, vy: -Math.random() * speed * .7, life: .3 + Math.random() * .5, color: color[i % color.length], size: 1 + (i % 3), g });
};
const drops = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random(), v: .8 + Math.random() * .5 }));

const TUMBLE = .44; // one more turn on the floor before lying flat
function look(f: Fighter): [string, number] {
  const t = f.modeT;
  if (f.mode === 'roll') return ['roll', Math.floor(t / tuning.rollTime * 6) % 4];
  if (f.mode === 'attack') {
    const s = STRIKES[f.strike], name = 'strike' + f.strike;
    return [name, Math.min(ANIM[name].length - 1, t < s.start && f.strike < 5 ? 0 : t <= s.active + .04 ? 1 : 2)];
  }
  if (f.mode === 'carried') return ['carried', Math.floor(t * 15) % 8];
  if (f.mode === 'down' && t < TUMBLE) return ['carried', (2 + Math.floor(t / TUMBLE * 8)) % 8];
  if (f.mode === 'tuck') return ['roll', (1 + Math.floor(t / TUCK.time * 4)) % 4];
  if (f.mode === 'tumble') return ['tumble', Math.floor(t * 12) % 4];
  if (f.mode === 'dive') {
    const deg = Math.atan2(f.vy, Math.abs(f.vx)) * 180 / Math.PI;
    return ['dive', Math.max(0, Math.min(DIVE_TILTS.length - 1, Math.round((deg - DIVE_TILTS[0]) / 7.5)))];
  }
  if (f.mode === 'climb') return ['climb', Math.floor(f.y / 9) & 1];
  if (f.mode !== 'move') return [f.mode, 0];
  if (isFalling(world, f)) return ['falling', Math.floor(world.tick / 5) % 4];
  if (!f.grounded) return [f.vy < 0 ? 'jump' : 'fall', 0];
  if (f.crouch) return Math.abs(f.vx) > 5 ? ['sneak', Math.floor(world.tick / 9) & 1] : ['crouch', 0];
  if (Math.abs(f.vx) > 12) return [f.sprint ? 'sprint' : 'run', Math.floor(world.tick * Math.abs(f.vx) / 135 / 4.2) % 8];
  return ['idle', Math.floor(world.tick / 20) % 4];
}

let prev = world.fighters.map(o => ({ x: o.x, y: o.y }));
const cam = { x: 130, y: 240, wide: 400 };
let shake = 0, acc = 0, last = performance.now(), storm = 4, flashA = 0, broken = [...world.broken];
interface Memory { mode: string; health: number; grounded: boolean; vy: number; splashes: number; guarded: number; x: number; hurt: number }
const memory = new Map<number, Memory>();
const tags = heroes.map(() => { const t = new Text({ text: '', style: { fontFamily: 'Rubik, sans-serif', fontSize: 13, fontWeight: '600', fill: '#e6f6ef', stroke: { color: '#0a1519', width: 4 } } }); t.anchor.set(.5, 1); t.visible = false; app.stage.addChild(t); return t; });

function tick() {
  if (link) { link.game.tick(readInput(0)); if (link.game.world) world = link.game.world; }
  else { prev = world.fighters.map(o => ({ x: o.x, y: o.y })); step(world, [readInput(0), readInput(1)], tuning); }
  for (const b of bits) { b.life -= DT; b.vy += b.g * DT; b.x += b.vx * DT; b.y += b.vy * DT; }
  bits = bits.filter(b => b.life > 0).slice(-300);
}

/** Everyone to draw, from this computer's room or from the server. */
function everyone(now: number, alpha: number): Shown[] {
  if (link) return link.game.frame(now, alpha);
  return world.fighters.map((f, i) => {
    const p = Math.hypot(f.x - prev[i].x, f.y - prev[i].y) > 40 ? f : prev[i];
    return { slot: i, f, x: p.x + (f.x - p.x) * alpha, y: p.y + (f.y - p.y) * alpha, crew: (crew + i) % CREW.length, me: i === 0 };
  });
}

/** Dust, splashes and hit flashes, found by comparing each fighter with the frame before. */
function effects(shown: Shown[], dt: number) {
  for (const slot of memory.keys()) if (!shown.some(s => s.slot === slot)) memory.delete(slot);
  for (const { slot, f, x, y } of shown) {
    const m = memory.get(slot) ?? { mode: f.mode, health: f.health, grounded: f.grounded, vy: 0, splashes: f.splashes, guarded: f.guarded, x, hurt: 0 };
    if (f.splashes > m.splashes) spray(34, m.x, ROOM.sea, ['#8fd6cf', '#e9fbf5', '#2a8188'], 260, 520, 16);
    if (f.health < m.health) { const big = m.health - f.health >= 8; m.hurt = big ? .4 : .22; spray(big ? 16 : 9, x + f.face * 5, y - 15, ['#fff', '#ffd48a', '#ff6b57'], big ? 230 : 150, 400); if (big) shake = .16; }
    if (f.guarded > m.guarded) spray(8, x + f.face * 9, y - 17, ['#8ce0d2', '#fff'], 170, 200, 3);
    if (!m.grounded && f.grounded && m.vy > 200) spray(8, x, y, ['#d8cdb4', '#8d9a94'], 90, 120, 12);
    if (m.mode !== f.mode && f.mode === 'roll') spray(6, x, y, ['#d8cdb4'], 80, 80);
    if (m.mode !== f.mode && f.mode === 'carried') spray(10, x, y - 10, ['#fff', '#ffd48a'], 170, 300);
    if (f.sprint && f.grounded && f.mode === 'move' && Math.random() < dt * 9) spray(2, x - f.face * 5, y, ['#d8cdb4', '#8d9a94'], 50, 60, 3);
    if (f.mode === 'slide' && Math.random() < dt * 20) spray(1, x, y, ['#d8cdb4'], 60, 60);
    memory.set(slot, { mode: f.mode, health: f.health, grounded: f.grounded, vy: f.vy, splashes: f.splashes, guarded: f.guarded, x, hurt: Math.max(0, m.hurt - dt) });
  }
  GLASS.forEach((g, i) => { if (world.broken[i] && !broken[i]) for (let k = 0; k < 5; k++) spray(6, g.x + g.w * k / 5 + 2, g.y + g.h * k / 5, ['#bdf4ef', '#fff', '#5fc4c2'], 190, 560, 6); });
  broken = [...world.broken];
}

function render(now: number, alpha: number, dt: number) {
  const W = app.screen.width, H = app.screen.height;
  const shown = everyone(now, alpha), self = shown.find(s => s.me);
  effects(shown, dt);
  heroes.forEach(h => { h.visible = false; }); tags.forEach(t => { t.visible = false; });
  for (const s of shown) {
    const h = heroes[s.slot], [anim, n] = look(s.f), hurt = memory.get(s.slot)!.hurt;
    h.visible = true; h.texture = frames[s.crew][anim][n]; h.position.set(Math.round(s.x * 4) / 4, Math.round(s.y * 4) / 4 + 1);
    h.scale.x = s.f.mode === 'climb' ? 1 : s.f.face; h.tint = hurt && Math.floor(hurt * 16) % 2 === 0 ? '#ff6b57' : '#ffffff'; h.zIndex = s.me ? 1 : 0;
    h.alpha = s.f.safeT && s.f.mode === 'move' && s.f.safeT % 8 < 4 ? .45 : 1; // cannot be hit yet
  }

  // Camera: close when everyone is together, wide enough for all of them when they spread out
  const x = self?.x ?? cam.x, y = self?.y ?? cam.y + 34, f = self?.f, aspect = W / H;
  const want = 380 + Math.min(1, Math.hypot(f?.vx ?? 0, f?.vy ?? 0) / 330) * 90 + Math.max(0, 200 - y) * .5;
  const near = Math.max(300, Math.min(want, 330 * aspect)), group = link || two ? shown : shown.slice(0, 1);
  const goal = group.length > 1 ? frameAll(group, near, aspect) : { x: x + (f?.face ?? 0) * 26, y: y - 34, wide: near };
  const ease = (r: number) => 1 - Math.exp(-dt * r);
  cam.wide += (goal.wide - cam.wide) * ease(goal.wide > cam.wide ? 5 : 1.6);
  cam.x += (goal.x - cam.x) * ease(4); cam.y += (goal.y - cam.y) * ease(5);
  const z = W / cam.wide, { halfW, halfH, cx, cy } = settle(cam, aspect);
  shake = Math.max(0, shake - dt);
  const rattle = () => still || !shake ? 0 : (Math.random() - .5) * shake * 28 * z / 2;
  view.scale.set(z); view.position.set(Math.round(W / 2 - cx * z + rattle()), Math.round(H / 2 - cy * z + rattle()));
  const k = H / 380 * 1.15;
  for (const [s, p] of [[sky, .1], [rigs, .3]] as const) { s.width = W / k + 2; s.scale.set(k); s.tilePosition.x = -cx * p; s.y = -cy * p * .35 * k; }

  const c = cargo(world.tick - 1 + alpha);
  box.position.set(c.x, c.y);
  cable.clear().moveTo(380, 60).lineTo(c.x + 30, c.y - 12).lineTo(c.x + 3, c.y).moveTo(c.x + 30, c.y - 12).lineTo(c.x + 57, c.y).stroke({ width: 1.5, color: '#0a1519' });
  panes.clear();
  GLASS.forEach((g, n) => { if (world.broken[n]) return; panes.rect(g.x, g.y, g.w, g.h).fill({ color: '#7fe3e0', alpha: .55 }).rect(g.x, g.y, g.w > g.h ? g.w : 1, g.w > g.h ? 1 : g.h).fill('#e9fffb'); if (g.w > g.h) panes.rect(g.x + g.w - 1, g.y - 1, 2, g.h + 2).fill('#e9e6da'); });
  fx.clear(); for (const b of bits) fx.rect(Math.round(b.x), Math.round(b.y), b.size, b.size).fill(b.color);
  for (const s of shown) {
    const up = ['move', 'climb', 'attack', 'block', 'grab', 'hold', 'held', 'hurt'].includes(s.f.mode) ? 36 : 24, mx = Math.round(s.x) - 9, my = Math.round(s.y) - up;
    if (!s.me) {
      fx.rect(mx - 1, my - 1, 20, 4).fill('#0a1519').rect(mx, my, 18 * s.f.health / 100, 2).fill(s.f.health > 35 ? '#5fd38a' : '#ff6b57');
      if (two && !link) fx.rect(mx - 1, my + 2, 20, 3).fill('#0a1519').rect(mx, my + 3, 18 * s.f.energy / 100, 1).fill('#ffa24a');
    }
    if (link) { const t = tags[s.slot]; t.visible = true; t.text = s.me ? 'You' : `Player ${s.slot + 1}`; t.position.set(Math.round(view.x + s.x * z), Math.round(view.y + (s.y - up - (s.me ? -4 : 2)) * z)); }
  }
  const t = still ? 0 : world.tick;
  backSea.tilePosition.x = -t * .22; frontSea.tilePosition.x = t * .4; frontSea.y = ROOM.sea + Math.sin(t / 50) * 2;
  rain.clear();
  if (!still) for (const d of drops) { d.y += dt * d.v * 1.5; d.x -= dt * .16; if (d.y > 1) d.y -= 1; if (d.x < 0) d.x += 1; const rx = cx - halfW + d.x * halfW * 2, ry = cy - halfH + d.y * halfH * 2; rain.rect(rx, ry, 1, 7).fill({ color: '#b9ece8', alpha: .34 }); }
  if (!still && (storm -= dt) < 0) { storm = 6 + Math.random() * 8; flashA = .28; }
  flashA = Math.max(0, flashA - dt * .7);
  flash.clear(); if (flashA) flash.rect(0, 0, W, H).fill({ color: '#d9fff4', alpha: flashA });
  if (f) {
    $('health').style.width = f.health + '%'; $('health').style.background = f.health > 35 ? '#5fd38a' : '#ff6b57';
    $('energy').style.width = f.energy + '%';
  }
  $('who').textContent = CREW[crew].name;
}

app.ticker.add(() => {
  const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; acc += dt;
  while (acc >= DT) { tick(); acc -= DT; }
  render(now, acc / DT, dt);
});
// Handy for automated checks: the live state, read only by convention.
Object.assign(window, { stormdock: { get world() { return world; }, get link() { return link; } } });

// ---------- online ----------
const slow = new SlowLine();
const note = (text: string) => { $('net').textContent = text; };
function showMode() {
  document.body.classList.toggle('online', !!link);
  $('go-online').setAttribute('aria-pressed', String(!!link)); $('go-local').setAttribute('aria-pressed', String(!link));
  $('hint').textContent = link ? 'Click here. Move: W A S D or the arrows. F attack, G block' : 'Click here. Player 1: W A S D, F attack, G block. Player 2: 8 4 5 6, 7 attack, 9 block';
  $('hint').hidden = false;
}
function goLocal() { link?.close(); link = undefined; world = newWorld(); prev = world.fighters.map(o => ({ x: o.x, y: o.y })); memory.clear(); broken = [...world.broken]; two = false; showMode(); }
function goOnline() {
  if (link) return;
  let ws: WebSocket, stop = false, beat = 0;
  const open = () => {
    const say = (m: ToServer) => slow.pass(0, () => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); });
    const game = new NetGame(say); let refused = '';
    note('Connecting...'); memory.clear(); two = false;
    link = { game, say, close: () => { stop = true; clearInterval(beat); ws.close(); } };
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { ws.send(JSON.stringify({ t: 'join', v: VERSION, crew })); };
    ws.onmessage = e => { const text = String(e.data); slow.pass(1, () => {
      const m = JSON.parse(text); game.receive(m, performance.now());
      if (m.t === 'no') refused = m.why === 'full' ? 'The room is full (8 players).' : 'This page is out of date. Refresh it.';
    }); };
    let fixes = 0;
    beat = window.setInterval(() => {
      if (ws.readyState !== ws.OPEN || game.me < 0) return;
      say({ t: 'ping', n: performance.now() });
      const n = game.crews.size, bumps = game.fixes - fixes; fixes = game.fixes;
      note(`You are player ${game.me + 1}. ${n} ${n === 1 ? 'player' : 'players'} here. Delay ${Math.round(game.ping)} ms${bumps ? `, ${bumps} small corrections` : ''}`);
    }, 1000);
    ws.onclose = () => { clearInterval(beat); if (stop) return; note(refused || 'Connection lost. Trying again...'); if (!refused) setTimeout(() => { if (!stop) open(); }, 1500); };
  };
  open(); showMode();
}
$('go-online').onclick = e => { goOnline(); (e.currentTarget as HTMLElement).blur(); };
$('go-local').onclick = e => { goLocal(); (e.currentTarget as HTMLElement).blur(); };
for (const [id, set] of [['delay', (n: number) => { slow.delay = n; }], ['loss', (n: number) => { slow.loss = n / 100; }]] as const)
  $<HTMLInputElement>(id).oninput = e => { const i = e.target as HTMLInputElement; set(Number(i.value)); $(id + '-out').textContent = i.value + (id === 'loss' ? '%' : ' ms'); };
// Online play appears only when this page comes from a Stormdock server
if (location.protocol.startsWith('http')) fetch('info').then(r => r.json()).then(i => { if (i?.game === 'stormdock') { $('modes').hidden = false; goOnline(); } }).catch(() => { /* no server: this computer only */ });
