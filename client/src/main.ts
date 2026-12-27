import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { GLASS, ROOM, cargo } from '../../shared/map.ts';
import { Btn, DEFAULT_TUNING, DT, TUCK, isFalling, newWorld, step, type Fighter, type Tuning } from '../../shared/sim.ts';
import { ANIM, CREW, DIVE_TILTS, FOOT, drawFrame } from './fighters.ts';
import * as art from './scene.ts';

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
  crew = i; store.set('stormdock-crew', String(i));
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
  KeyS: Btn.down, ArrowDown: Btn.down,
};
// Second player: 4 8 6 5, on the number pad or the top row
const KEYS2: Record<string, number> = {
  Numpad4: Btn.left, Digit4: Btn.left, Numpad6: Btn.right, Digit6: Btn.right, Numpad8: Btn.up, Digit8: Btn.up, Numpad5: Btn.down, Digit5: Btn.down,
};
const down = new Set<string>();
const tapped = [0, 0]; let two = false; // `two`: someone is playing the second fighter
// `tapped` keeps very quick taps that start and end between two game steps
const typing = (e: Event) => e.target instanceof HTMLInputElement;
addEventListener('keydown', e => {
  if (typing(e) || e.ctrlKey || e.metaKey) return;
  if (e.code in KEYS2) { down.add(e.code); if (!e.repeat) tapped[1] |= KEYS2[e.code]; two = true; e.preventDefault(); $('hint').hidden = true; }
  if (e.code in KEYS) { if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return; down.add(e.code); if (!e.repeat) tapped[0] |= KEYS[e.code]; e.preventDefault(); $('hint').hidden = true; }
});
addEventListener('keyup', e => down.delete(e.code));
addEventListener('blur', () => down.clear());
document.addEventListener('visibilitychange', () => down.clear());
const readInput = (p: 0 | 1) => { let b = tapped[p]; tapped[p] = 0; for (const c of down) b |= (p ? KEYS2 : KEYS)[c] ?? 0; return b; };

// ---------- drawing ----------
const world = newWorld();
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
const cable = new Graphics(), box = new Sprite(tex(art.container())), roomArt = new Sprite(tex(art.room())), panes = new Graphics(), fx = new Graphics(), heroes = world.fighters.map(() => new Sprite()), rain = new Graphics();
for (const h of heroes) h.anchor.set(FOOT.x, FOOT.y);
view.addChild(backSea, cable, roomArt, box, panes);
const glowTex = tex(art.glow());
for (const [x, y] of art.LAMPS) { const s = new Sprite(glowTex); s.anchor.set(.5); s.position.set(x, y + 14); s.blendMode = 'add'; view.addChild(s); }
view.addChild(fx, ...[...heroes].reverse(), frontSea, rain); // player 1 on top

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

const f = world.fighters[0];
let prev = world.fighters.map(o => ({ x: o.x, y: o.y })), cam = { x: f.x + 60, y: f.y - 50, wide: 400 }, acc = 0, last = performance.now(), storm = 4, flashA = 0;
const hurtT = world.fighters.map(() => 0);

function tick() {
  prev = world.fighters.map(o => ({ x: o.x, y: o.y }));
  const partner = world.fighters[1], pWas = { health: partner.health, mode: partner.mode };
  const was = { grounded: f.grounded, vy: f.vy, mode: f.mode, splashes: f.splashes, health: f.health, x: f.x, broken: [...world.broken] };
  step(world, [readInput(0), readInput(1)], tuning);
  if (f.splashes > was.splashes) { spray(34, was.x, ROOM.sea, ['#8fd6cf', '#e9fbf5', '#2a8188'], 260, 520, 16); }
  if (f.health < was.health) { hurtT[0] = .5; spray(12, f.x, f.y - 6, ['#ff6b57', '#ffd48a'], 150, 400); }
  if (partner.health < pWas.health) { hurtT[1] = .5; spray(12, partner.x, partner.y - 6, ['#ff6b57', '#ffd48a'], 150, 400); }
  for (const [o, m] of [[f, was.mode], [partner, pWas.mode]] as const) if (o.mode === 'carried' && m !== 'carried') spray(10, o.x, o.y - 10, ['#fff', '#ffd48a'], 170, 300);
  world.fighters.forEach((o, i) => { if (Math.hypot(o.x - prev[i].x, o.y - prev[i].y) > 40) prev[i] = { x: o.x, y: o.y }; }); // respawned
  if (!was.grounded && f.grounded && was.vy > 200) spray(8, f.x, f.y, ['#d8cdb4', '#8d9a94'], 90, 120, 12);
  if (was.mode !== f.mode && f.mode === 'roll') spray(6, f.x, f.y, ['#d8cdb4'], 80, 80);
  if (f.sprint && f.grounded && f.mode === 'move' && world.tick % 7 === 0) spray(2, f.x - f.face * 5, f.y, ['#d8cdb4', '#8d9a94'], 50, 60, 3);
  if (f.mode === 'slide' && world.tick % 3 === 0) spray(1, f.x, f.y, ['#d8cdb4'], 60, 60);
  GLASS.forEach((g, i) => { if (world.broken[i] && !was.broken[i]) for (let k = 0; k < 5; k++) spray(6, g.x + g.w * k / 5 + 2, g.y + g.h * k / 5, ['#bdf4ef', '#fff', '#5fc4c2'], 190, 560, 6); });
  for (const b of bits) { b.life -= DT; b.vy += b.g * DT; b.x += b.vx * DT; b.y += b.vy * DT; }
  bits = bits.filter(b => b.life > 0).slice(-300);
}

function render(alpha: number, dt: number) {
  const W = app.screen.width, H = app.screen.height;
  const pos = world.fighters.map((o, i) => ({ x: prev[i].x + (o.x - prev[i].x) * alpha, y: prev[i].y + (o.y - prev[i].y) * alpha }));
  const { x, y } = pos[0];
  world.fighters.forEach((o, i) => {
    const [anim, n] = look(o), h = heroes[i];
    h.texture = frames[(crew + i) % CREW.length][anim][n]; h.position.set(Math.round(pos[i].x * 4) / 4, Math.round(pos[i].y * 4) / 4 + 1);
    h.scale.x = o.mode === 'climb' ? 1 : o.face;
    hurtT[i] = Math.max(0, hurtT[i] - dt); h.tint = hurtT[i] && Math.floor(hurtT[i] * 16) % 2 === 0 ? '#ff6b57' : '#ffffff';
  });

  // Camera: close when calm, wider when fast or high above the deck
  const want = 380 + Math.min(1, Math.hypot(f.vx, f.vy) / 330) * 90 + Math.max(0, 200 - y) * .5;
  const ease = (r: number) => 1 - Math.exp(-dt * r);
  // With two players the view keeps both of them on screen
  const q = pos[1], gapX = Math.abs(q.x - x) + 150, gapY = Math.abs(q.y - y) + 150;
  const goal = two ? Math.min(900, Math.max(want, gapX, gapY * W / H)) : Math.max(300, Math.min(want, 330 * W / H));
  cam.wide += (goal - cam.wide) * ease(two ? 3 : 1.6);
  cam.x += ((two ? (x + q.x) / 2 : x + f.face * 26) - cam.x) * ease(4); cam.y += ((two ? (y + q.y) / 2 : y) - 34 - cam.y) * ease(5);
  const z = W / cam.wide, halfW = W / z / 2, halfH = H / z / 2;
  const cx = halfW * 2 > ROOM.w ? ROOM.w / 2 : Math.max(halfW, Math.min(ROOM.w - halfW, cam.x)), cy = Math.min(ROOM.h - halfH, cam.y);
  view.scale.set(z); view.position.set(Math.round(W / 2 - cx * z), Math.round(H / 2 - cy * z));
  const k = H / 380 * 1.15;
  for (const [s, p] of [[sky, .1], [rigs, .3]] as const) { s.width = W / k + 2; s.scale.set(k); s.tilePosition.x = -cx * p; s.y = -cy * p * .35 * k; }

  const c = cargo(world.tick - 1 + alpha);
  box.position.set(c.x, c.y);
  cable.clear().moveTo(380, 60).lineTo(c.x + 30, c.y - 12).lineTo(c.x + 3, c.y).moveTo(c.x + 30, c.y - 12).lineTo(c.x + 57, c.y).stroke({ width: 1.5, color: '#0a1519' });
  panes.clear();
  GLASS.forEach((g, n) => { if (world.broken[n]) return; panes.rect(g.x, g.y, g.w, g.h).fill({ color: '#7fe3e0', alpha: .55 }).rect(g.x, g.y, g.w > g.h ? g.w : 1, g.w > g.h ? 1 : g.h).fill('#e9fffb'); if (g.w > g.h) panes.rect(g.x + g.w - 1, g.y - 1, 2, g.h + 2).fill('#e9e6da'); });
  fx.clear(); for (const b of bits) fx.rect(Math.round(b.x), Math.round(b.y), b.size, b.size).fill(b.color);
  const mate = world.fighters[1], mx = Math.round(pos[1].x) - 9, my = Math.round(pos[1].y) - (mate.mode === 'move' ? 36 : 24);
  fx.rect(mx - 1, my - 1, 20, 4).fill('#0a1519').rect(mx, my, 18 * mate.health / 100, 2).fill(mate.health > 35 ? '#5fd38a' : '#ff6b57');
  if (two) fx.rect(mx - 1, my + 2, 20, 3).fill('#0a1519').rect(mx, my + 3, 18 * mate.energy / 100, 1).fill('#ffa24a');
  const t = still ? 0 : world.tick;
  backSea.tilePosition.x = -t * .22; frontSea.tilePosition.x = t * .4; frontSea.y = ROOM.sea + Math.sin(t / 50) * 2;
  rain.clear();
  if (!still) for (const d of drops) { d.y += dt * d.v * 1.5; d.x -= dt * .16; if (d.y > 1) d.y -= 1; if (d.x < 0) d.x += 1; const rx = cx - halfW + d.x * halfW * 2, ry = cy - halfH + d.y * halfH * 2; rain.rect(rx, ry, 1, 7).fill({ color: '#b9ece8', alpha: .34 }); }
  if (!still && (storm -= dt) < 0) { storm = 6 + Math.random() * 8; flashA = .28; }
  flashA = Math.max(0, flashA - dt * .7);
  flash.clear(); if (flashA) flash.rect(0, 0, W, H).fill({ color: '#d9fff4', alpha: flashA });
  $('health').style.width = f.health + '%'; $('health').style.background = f.health > 35 ? '#5fd38a' : '#ff6b57';
  $('energy').style.width = f.energy + '%'; $('who').textContent = CREW[crew].name;
}

app.ticker.add(() => {
  const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now; acc += dt;
  while (acc >= DT) { tick(); acc -= DT; }
  render(acc / DT, dt);
});
// Handy for automated checks: the live state, read only by convention.
Object.assign(window, { stormdock: { world } });
