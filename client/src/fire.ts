// Fire: flames, smoke and the stream of the flamethrower, worked out for every art pixel by the graphics card.
import { Buffer, BufferUsage, Container, Geometry, Mesh, RenderTexture, Shader, Texture, UniformGroup, type Renderer } from 'pixi.js';
import { MAPS } from '../../shared/map.ts';
import { chance, flyDrop, spurt, type Drop, type Fire, type Prop } from '../../shared/arms.ts';
import { DT, type World } from '../../shared/sim.ts';
import { FUEL } from '../../shared/weapons.ts';
import { SIZE, FOOT } from './fighters.ts';
import type { Swarm } from './effects.ts';
import { embers } from './char.ts';

const HEAD = 'uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;';
/** Moving noise, and the five colors of a flame from its cool edge to its hot heart. */
const HEAT = `#version 300 es
  precision highp float; precision highp int;
  float dice(ivec2 p) { uint h = uint(p.x + 1) * 374761393u ^ uint(p.y + 7) * 668265263u; h = (h ^ (h >> 13)) * 1274126177u; return float(h ^ (h >> 16)) / 4294967296.0; }
  float noise(vec2 p) { vec2 f = fract(p), u = f * f * (3.0 - 2.0 * f); ivec2 i = ivec2(floor(p)); return mix(mix(dice(i), dice(i + ivec2(1, 0)), u.x), mix(dice(i + ivec2(0, 1)), dice(i + ivec2(1, 1)), u.x), u.y); }
  float rough(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + vec2(7.0, 3.0)) * 0.3 + noise(p * 4.3 + vec2(1.0, 9.0)) * 0.15; }
  vec4 paint(float heat) {
    if (heat < 0.05) return vec4(0.0);
    vec3 c = heat < 0.2 ? vec3(0.561, 0.122, 0.063) : heat < 0.4 ? vec3(0.851, 0.259, 0.102) : heat < 0.62 ? vec3(1.0, 0.518, 0.153) : heat < 0.86 ? vec3(1.0, 0.773, 0.271) : vec3(1.0, 0.953, 0.769);
    float a = heat < 0.2 ? 0.8 : 1.0; return vec4(c * a, a);
  }`;

const BED = 0, SHINE = 2, SMOKE = 3;
const PIECES = `${HEAT}
  in vec2 vAt; flat in vec4 vA; flat in vec4 vB; out vec4 finalColor; uniform float uTime;
  void main() {
    vec2 p = floor(vAt) + 0.5; float t = uTime; int kind = int(vA.x);
    if (kind == ${BED}) { // vA: base, height, less heat. vB: from x, to x, seed
      float up = vA.y - p.y, tall = vA.z, edge = clamp(min(p.x - vB.x, vB.y - p.x) / 7.0 + 0.25, 0.0, 1.0); if (up < 0.0 || edge <= 0.02) discard;
      t += vB.z; float x = p.x + (noise(vec2(p.y * 0.09 + t * 1.3, 3.0 + floor(vB.x / 90.0))) - 0.5) * up * 0.55;
      float u = up / max(3.0, tall * (0.45 + 1.05 * noise(vec2(x * 0.17, t * 1.7))) * sqrt(edge));
      finalColor = paint(1.0 - u * 0.88 + (rough(vec2(x * 0.2, p.y * 0.12 + t * 4.2)) - 0.5) * (0.85 + u * 1.45) - (1.0 - edge) * 0.35 - vA.w);
    } else {
      float r = length(p - vA.yz) / vA.w; if (r >= 1.0) discard;
      finalColor = kind == ${SHINE} ? vec4(vec3(1.0, 0.53, 0.16) * (1.0 - r) * vB.x, 0.0) : vec4(vec3(0.29, 0.33, 0.345) * vB.x, vB.x); // shine only adds light
    }
  }`;

/** Many flames, puffs and shines in one go. */
class Pieces {
  private static STRIDE = 12; private static MOST = 420;
  readonly mesh: Mesh<Geometry, Shader>;
  private data = new Float32Array(Pieces.MOST * Pieces.STRIDE); private buffer: Buffer; private geometry: Geometry; private n = 0;
  constructor(clock: UniformGroup) {
    this.buffer = new Buffer({ data: this.data, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label: 'fire' });
    const own = (offset: number, format: 'float32x4') => ({ buffer: this.buffer, format, offset: offset * 4, stride: Pieces.STRIDE * 4, instance: true });
    this.geometry = new Geometry({ attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' }, aBox: own(0, 'float32x4'), aA: own(4, 'float32x4'), aB: own(8, 'float32x4') }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]), instanceCount: 0 });
    this.mesh = new Mesh({ geometry: this.geometry, shader: Shader.from({ gl: { name: 'fire', vertex: `#version 300 es
      in vec2 aPosition; in vec4 aBox; in vec4 aA; in vec4 aB; out vec2 vAt; flat out vec4 vA; flat out vec4 vB; ${HEAD}
      void main() { vAt = aBox.xy + aPosition * aBox.zw; vA = aA; vB = aB; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(vAt, 1.0)).xy, 0.0, 1.0); }`, fragment: PIECES }, resources: { clock } }) });
    this.mesh.visible = false;
  }
  clear() { this.n = 0; }
  private add(...v: number[]) { if (this.n < Pieces.MOST) this.data.set(v, this.n++ * Pieces.STRIDE); }
  bed(x0: number, x1: number, base: number, tall: number, less = 0, seed = 0) { const high = Math.ceil(tall * 2.6); this.add(x0, base - high, x1 - x0, high, BED, base, tall, less, x0, x1, seed, 0); }
  disc(kind: typeof SHINE | typeof SMOKE, x: number, y: number, r: number, strong: number) { this.add(x - r, y - r, r * 2, r * 2, kind, x, y, r, strong, 0, 0, 0); }
  send() { this.mesh.visible = this.n > 0; this.geometry.instanceCount = this.n; if (this.n) this.buffer.update(this.n * Pieces.STRIDE * 4); }
}

/** Flames that follow the shape of a burning fighter: what is above a part of the body burns. */
const BODY = `${HEAT}
  in vec2 vAt; out vec4 finalColor; uniform sampler2D uBody; uniform vec4 uHero; uniform vec4 uPlace; uniform vec4 uBurn; // uHero: x, y, face, turn. uPlace: picture size, foot. uBurn: time, reach, in front, seed
  bool on(vec2 p) {
    vec2 d = p - uHero.xy; float c = cos(uHero.w), s = sin(uHero.w); d = vec2(c * d.x + s * d.y, c * d.y - s * d.x); d.x *= uHero.z; d += uPlace.yz * uPlace.x;
    return d.x > 0.0 && d.y > 0.0 && d.x < uPlace.x && d.y < uPlace.x && texture(uBody, d / uPlace.x).a > 0.5;
  }
  void main() {
    vec2 p = floor(vAt) + 0.5; float t = uBurn.x, seed = uBurn.w, heat = 0.0;
    for (float k = 0.0; k <= uBurn.y; k += 2.0) { float sway = (noise(vec2((p.y + k) * 0.12 + t * 2.2, seed)) - 0.5) * k * 0.9 + k * 0.32 * uHero.z; if (on(p + vec2(sway, k))) { heat = 1.0 - k / uBurn.y; break; } }
    if (heat <= 0.0) discard;
    heat = heat * 1.05 + (rough(vec2(p.x * 0.22 + seed, p.y * 0.13 + t * 4.6)) - 0.5) * 1.5 - (uBurn.z > 0.5 ? 0.62 : 0.1);
    if (uBurn.z > 0.5) heat = min(0.72, heat - clamp((uHero.y - 7.0 - p.y) / 9.0, 0.0, 1.0) * 0.75); // in front only the legs burn, so the fighter stays in sight
    finalColor = paint(heat);
  }`;
class Body {
  readonly mesh: Mesh<Geometry, Shader>; private hero = new Float32Array(4); private burn = new Float32Array(4); private group: UniformGroup;
  constructor(private front: number) {
    this.group = new UniformGroup({ uHero: { value: this.hero, type: 'vec4<f32>' }, uPlace: { value: new Float32Array([SIZE, FOOT.x, FOOT.y, 0]), type: 'vec4<f32>' }, uBurn: { value: this.burn, type: 'vec4<f32>' } });
    this.mesh = new Mesh({ geometry: new Geometry({ attributes: { aPosition: { buffer: new Float32Array([-32, -66, 32, -66, 32, 12, -32, 12]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) }), shader: Shader.from({ gl: { name: 'burning', vertex: `#version 300 es
      in vec2 aPosition; out vec2 vAt; uniform vec4 uHero; ${HEAD}
      void main() { vAt = uHero.xy + aPosition; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(vAt, 1.0)).xy, 0.0, 1.0); }`, fragment: BODY }, resources: { fire: this.group, uBody: Texture.WHITE.source } }) });
    this.mesh.visible = false;
  }
  show(o: Burning, t: number) {
    this.mesh.visible = true; this.hero.set([o.x, o.y, o.face, o.turn]); this.burn.set([t, (this.front ? 10 : 20) * (o.burn > 1 ? 1 : .7), this.front, this.front ? 8 : 2]); this.group.update(); this.mesh.shader!.resources.uBody = o.texture.source;
  }
}

/** A burning fighter as drawn: the picture, where its feet are, which way it looks and how it is turned. */
export interface Burning { slot: number; x: number; y: number; face: number; turn: number; burn: number; texture: Texture }
/** Someone who died on fire and lies on the floor. t: seconds since then. */
export interface Remains { x: number; y: number; t: number }
/** Someone firing the flamethrower: where the fuel comes out, and which way. */
export interface Stream { slot: number; x: number; y: number; ux: number; uy: number }

/** A little flame in the air. `heat` 1 to 0; `cool`: how much of it goes in a second. */
interface Puff extends Drop { heat: number; cool: number; size: number }
const LW = 640, LH = 400, MOST = 900;
/** Flames that fly by themselves. All of them are first drawn into one picture of warmth, where they melt together; then that picture is painted as fire. */
class Cloud {
  readonly mesh: Mesh<Geometry, Shader>; puffs: Puff[] = [];
  private data = new Float32Array(MOST * 8); private buffer: Buffer; private geometry: Geometry; private warm: Mesh<Geometry, Shader>; private box = new Container();
  private field = RenderTexture.create({ width: LW, height: LH, scaleMode: 'linear' }); private view = new Float32Array(4); private more = new Float32Array(4); private group: UniformGroup; private rest = 0;
  constructor(private renderer: Renderer) {
    this.buffer = new Buffer({ data: this.data, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label: 'puffs' });
    const own = (offset: number) => ({ buffer: this.buffer, format: 'float32x4' as const, offset: offset * 4, stride: 32, instance: true }), quad = () => ({ buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' as const });
    this.geometry = new Geometry({ attributes: { aPosition: quad(), aPuff: own(0), aWay: own(4) }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]), instanceCount: 0 });
    this.warm = new Mesh({ geometry: this.geometry, shader: Shader.from({ gl: { name: 'warmth', vertex: `#version 300 es
      in vec2 aPosition; in vec4 aPuff; in vec4 aWay; out vec2 vIn; flat out float vHeat; ${HEAD}
      void main() { vIn = aPosition * 2.0 - 1.0; vHeat = aPuff.w; vec2 side = vec2(-aWay.y, aWay.x), p = aPuff.xy + (aWay.xy * vIn.x * aWay.z + side * vIn.y) * aPuff.z; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(p, 1.0)).xy, 0.0, 1.0); }`, fragment: `#version 300 es
      precision highp float; in vec2 vIn; flat in float vHeat; out vec4 finalColor; void main() { float r = dot(vIn, vIn); if (r >= 1.0) discard; float k = (1.0 - r) * (1.0 - r) * 0.34; finalColor = vec4(k, k * vHeat, 0.0, 0.0); }` }, resources: {} }) });
    this.warm.blendMode = 'add'; this.box.addChild(this.warm);
    this.group = new UniformGroup({ uView: { value: this.view, type: 'vec4<f32>' }, uMore: { value: this.more, type: 'vec4<f32>' } });
    this.mesh = new Mesh({ geometry: new Geometry({ attributes: { aPosition: quad() }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) }), shader: Shader.from({ gl: { name: 'cloud', vertex: `#version 300 es
      in vec2 aPosition; out vec2 vAt; uniform vec4 uView; ${HEAD}
      void main() { vAt = uView.xy + aPosition * uView.zw; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(vAt, 1.0)).xy, 0.0, 1.0); }`, fragment: `${HEAT}
      in vec2 vAt; out vec4 finalColor; uniform sampler2D uField; uniform vec4 uView; uniform vec4 uMore; // uMore: time
      vec2 warm(vec2 p) { return texture(uField, (p - uView.xy) / uView.zw).rg; }
      void main() {
        vec2 p = floor(vAt) + 0.5; float t = uMore.x, thick = 0.0, heat = 0.0;
        for (float k = 0.0; k < 13.0; k += 3.0) { // flames lick up from what burns
          vec2 w = warm(p + vec2((noise(vec2(p.x * 0.09, (p.y + k) * 0.11 + t * 3.0)) - 0.5) * (3.0 + k * 0.9), k)); float d = w.r * (1.0 - k / 17.0); if (d > thick) { thick = d; heat = w.g / max(w.r, 0.004) - k * 0.016; }
        }
        if (thick < 0.03) discard;
        float n = rough(vec2(p.x * 0.19, p.y * 0.14 + t * 4.4)) - 0.5;
        finalColor = paint(smoothstep(0.03, 0.75, thick + n * 0.3) * (0.4 + 0.42 * clamp(heat, 0.0, 1.0)) + n * 1.05 * smoothstep(0.0, 0.3, thick) - 0.04);
      }` }, resources: { cloud: this.group, uField: this.field.source } }) });
    this.mesh.visible = false;
  }
  /** Drops leave the gun one after the other, also between two pictures, so the stream has no gaps. */
  spurt(s: Stream, dt: number) {
    for (this.rest += dt * 150; this.rest >= 1; this.rest--) {
      const a = (Math.random() + Math.random() - 1) * FUEL.angle * 1.5 * Math.PI / 180, c = Math.cos(a), k = Math.sin(a), p: Puff = { ...spurt(s.x, s.y, [s.ux * c - s.uy * k, s.ux * k + s.uy * c], FUEL.speed * (.76 + Math.random() * .24)), heat: 1, cool: .3 + Math.random() ** 2 * .9, size: .8 + Math.random() * .5 };
      const late = Math.random() * dt; p.x += p.vx * late; p.y += p.vy * late; this.puffs.push(p);
    }
  }
  private owed = 0;
  draw(w: World, now: number, dt: number, view: { x: number; y: number; w: number; h: number }) {
    for (this.owed = Math.min(.1, this.owed + dt); this.owed >= DT; this.owed -= DT) this.puffs = this.puffs.filter(p => { const end = flyDrop(w, p); p.heat -= p.cool * DT * (p.low ? 2.2 : 1); return !end?.over && p.heat > 0; });
    if (this.puffs.length > MOST) this.puffs.splice(0, this.puffs.length - MOST);
    const n = this.puffs.length; this.mesh.visible = n > 0; if (!n) return;
    this.puffs.forEach((p, i) => { const v = Math.hypot(p.vx, p.vy) || 1, out = p.t / 60, r = (3.2 + Math.min(1, out * 2.4) * 6.5) * p.size * Math.min(1, .35 + p.heat * 2), x = p.x + p.vx * this.owed, y = p.y + p.vy * this.owed - (p.low ? 2 : 0); this.data.set([x, y, r, p.heat, p.vx / v, p.vy / v, 1 + Math.min(1.1, v / 330), 0], i * 8); });
    this.geometry.instanceCount = n; this.buffer.update(n * 32);
    const zoom = Math.max(1, Math.ceil(Math.max((view.w + 4) / LW, (view.h + 4) / LH))), x0 = Math.floor(view.x / zoom) * zoom, y0 = Math.floor(view.y / zoom) * zoom;
    this.warm.scale.set(1 / zoom); this.warm.position.set(-x0 / zoom, -y0 / zoom); this.renderer.render({ container: this.box, target: this.field, clear: true, clearColor: [0, 0, 0, 0] });
    this.view.set([x0, y0, LW * zoom, LH * zoom]); this.more[0] = now / 1000 % 900; this.group.update();
  }
}

/** Fires beside each other burn as one. Those going out get smaller. */
export function beds(fires: readonly Pick<Fire, 'x' | 'y' | 't'>[]) {
  const out: { x0: number; x1: number; y: number; big: number }[] = [];
  for (const q of [...fires].sort((a, b) => Math.round(a.y / 3) - Math.round(b.y / 3) || a.x - b.x)) {
    const big = Math.min(1, q.t / 40), last = out.at(-1), half = 3 + 5 * big;
    if (last && Math.abs(last.y - q.y) < 4 && q.x - half <= last.x1 + 3) { last.x1 = Math.max(last.x1, q.x + half); last.big = Math.max(last.big, big); } else out.push({ x0: q.x - half, x1: q.x + half, y: q.y, big });
  }
  return out;
}

export class Flames {
  /** Behind the fighters, and in front of them. */ readonly back = new Container(); readonly front = new Container();
  private clock = new UniformGroup({ uTime: { value: 0, type: 'f32' } });
  private a = new Pieces(this.clock); private b = new Pieces(this.clock); private bodies: [Body, Body][];
  private cloud: Cloud;
  constructor(players: number, renderer: Renderer) {
    this.cloud = new Cloud(renderer);
    this.bodies = Array.from({ length: players }, () => [new Body(0), new Body(1)]); this.back.addChild(this.a.mesh, this.cloud.mesh, ...this.bodies.map(q => q[0].mesh)); this.front.addChild(...this.bodies.map(q => q[1].mesh), this.b.mesh);
  }
  private smoke(x: number, y: number, n: number, t: number, rise: number, spread: number, thick = 1) { for (let i = 0; i < n; i++) { const k = (t * .55 + i / n + chance(i, Math.round(x / 40))) % 1; this.a.disc(SMOKE, Math.round(x + (chance(i, 3) - .5) * spread + Math.sin(k * 5 + i) * 3), Math.round(y - k * rise), 1.5 + k * 4, .2 * thick * Math.sin(k * Math.PI)); } }
  private embers(to: Swarm, x: number, y: number, w: number, n: number, t: number, rise: number, push = 0) { for (let i = 0; i < n; i++) { const k = (t * (.6 + chance(i, 1) * .6) + chance(i, 2)) % 1; to.add(Math.round(x + chance(i, 5) * w + Math.sin(k * 7 + i) * 2.5 + push * k) + .5, Math.round(y - k * rise * (.6 + chance(i, 8) * .6)) + .5, 1, 1, k < .4 ? 0xffe08a : k < .75 ? 0xff9a35 : 0xd9421a, 1 - k * k); } }
  /** `lit`: the lighting pass is on and adds most of the shine by itself. */
  draw(w: World, view: { x: number; y: number; w: number; h: number }, fires: Fire[], props: Prop[], map: number, burning: Burning[], streams: Stream[], now: number, dt: number, still: boolean, lit: boolean, sparks: Swarm, bodies: Remains[] = []) {
    const t = still ? 3 : now / 1000 % 900, glow = lit ? .45 : 1; this.clock.uniforms.uTime = t; this.a.clear(); this.b.clear();
    const floors = [...MAPS[map].solids, ...MAPS[map].platforms];
    for (const q of beds(fires)) {
      // Flames do not stand out over the edge of what they burn on
      const under = floors.filter(b => Math.abs(b.y - q.y) < 4 && b.x < q.x1 + 1 && b.x + b.w > q.x0 - 1); if (under.length) { q.x0 = Math.max(q.x0, Math.min(...under.map(b => b.x)) - 2); q.x1 = Math.min(q.x1, Math.max(...under.map(b => b.x + b.w)) + 2); if (q.x1 - q.x0 < 6) continue; }
      const wide = q.x1 - q.x0, tall = (16 + Math.min(6, wide / 10)) * (.35 + .65 * q.big), mid = (q.x0 + q.x1) / 2, parts = Math.min(6, Math.ceil(wide / 60));
      for (let i = 0; i < parts; i++) this.a.disc(SHINE, q.x0 + wide * (i + .5) / parts, q.y - 7, 34, .3 * glow * q.big);
      if (!still) { this.smoke(mid, q.y - tall, Math.min(7, 2 + Math.round(wide / 14)), t, 34, wide * .6); this.embers(sparks, q.x0 + 4, q.y - 8, wide - 8, Math.min(16, 3 + Math.round(wide / 7)), t, 34); }
      this.a.bed(q.x0, q.x1, q.y, tall); this.b.bed(q.x0, q.x1, q.y, tall * .38, .1, 40);
      const box = MAPS[map].props.findIndex((p, i) => !p.drum && props[i]?.hp > 0 && Math.abs(props[i].y - q.y) < 3 && mid > props[i].x && mid < props[i].x + p.w);
      if (box >= 0) this.b.bed(props[box].x - 1, props[box].x + 11, props[box].y + MAPS[map].props[box].h, 10, .12, 4); // it burns at the foot of the crate too
    }
    for (const [i, two] of this.bodies.entries()) { const o = burning.find(q => q.slot === i); for (const q of two) if (o) q.show(o, t); else q.mesh.visible = false; if (!o) continue;
      this.a.disc(SHINE, o.x, o.y - 17, 34, .34 * glow); if (!still) { this.smoke(o.x - 6 * o.face, o.y - 35, 5, t + i, 20, 10); this.embers(sparks, o.x - 10, o.y - 25, 18, 10, t + i, 32, -8 * o.face); } }
    // Those who died on fire burn on for a moment, then only smoke
    for (const o of bodies) {
      const { burned, fire, hot } = embers(o.t); if (fire > .05) { this.a.disc(SHINE, o.x, o.y - 8, 38, .4 * fire * glow); this.a.bed(o.x - 24, o.x + 24, o.y, 24 * Math.sqrt(fire)); this.b.bed(o.x - 22, o.x + 22, o.y, 9 * fire, .12, 6); } else if (hot > .1) this.a.disc(SHINE, o.x, o.y - 6, 24, .2 * hot * glow);
      const thick = burned * Math.max(0, Math.min(1, 1.3 - o.t * .12)); if (!still && thick > .03) this.smoke(o.x, o.y - 12, 8, t, 36, 26, thick * 1.6); if (!still && hot > .15) this.embers(sparks, o.x - 18, o.y - 8, 36, Math.round(10 * hot), t, 26);
    }
    for (const s of streams) { this.cloud.spurt(s, dt); this.a.disc(SHINE, s.x, s.y, 9, .7); }
    this.cloud.draw(w, still ? 3000 : now, dt, view); const puffs = this.cloud.puffs;
    for (let i = 0; i < puffs.length; i += 16) { const p = puffs[i]; this.a.disc(SHINE, p.x, p.y, 34, .2 * glow * p.heat); if (!still && i % 32 === 0) this.embers(sparks, p.x - 8, p.y + 2, 16, 3, t + i, 22); }
    // A drum on fire, about to explode
    MAPS[map].props.forEach((d, i) => { const p = props[i]; if (!d.drum || !p || p.fuse <= 0) return; const mid = p.x + d.w / 2; this.a.disc(SHINE, mid, p.y + 4, 30, .34 * glow); this.a.bed(p.x - 3, p.x + d.w + 3, p.y + d.h, 27, 0, i); this.b.bed(p.x - 2, p.x + d.w + 2, p.y + 2, 13, 0, 9 + i); this.b.bed(p.x - 2, p.x + d.w + 2, p.y + d.h, 9, .1, 5 + i); if (!still) this.embers(sparks, p.x, p.y + 4, d.w, 6, t + i, 28); });
    this.a.send(); this.b.send();
  }
  /** Where flames are in the air, to light the place. */ get flying() { return this.cloud.puffs; }
  /** A new round or map: nothing burns any more. */ reset() { this.cloud.puffs = []; }
}
