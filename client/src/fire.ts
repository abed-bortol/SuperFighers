// Fire: flames, smoke and the stream of the flamethrower, worked out for every art pixel by the graphics card.
import { Buffer, BufferUsage, Container, Geometry, Mesh, Shader, Texture, UniformGroup } from 'pixi.js';
import { MAPS } from '../../shared/map.ts';
import { chance } from '../../shared/arms.ts';
import type { Fire, Prop } from '../../shared/arms.ts';
import { FLAME } from '../../shared/weapons.ts';
import { SIZE, FOOT } from './fighters.ts';
import type { Swarm } from './effects.ts';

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

const BED = 0, STREAM = 1, SHINE = 2, SMOKE = 3;
const PIECES = `${HEAT}
  in vec2 vAt; flat in vec4 vA; flat in vec4 vB; out vec4 finalColor; uniform float uTime;
  void main() {
    vec2 p = floor(vAt) + 0.5; float t = uTime; int kind = int(vA.x);
    if (kind == ${BED}) { // vA: base, height, less heat. vB: from x, to x, seed
      float up = vA.y - p.y, tall = vA.z, edge = clamp(min(p.x - vB.x, vB.y - p.x) / 7.0 + 0.25, 0.0, 1.0); if (up < 0.0 || edge <= 0.02) discard;
      t += vB.z; float x = p.x + (noise(vec2(p.y * 0.09 + t * 1.3, 3.0 + floor(vB.x / 90.0))) - 0.5) * up * 0.55;
      float u = up / max(3.0, tall * (0.45 + 1.05 * noise(vec2(x * 0.17, t * 1.7))) * sqrt(edge));
      finalColor = paint(1.0 - u * 0.88 + (rough(vec2(x * 0.2, p.y * 0.12 + t * 4.2)) - 0.5) * (0.85 + u * 1.45) - (1.0 - edge) * 0.35 - vA.w);
    } else if (kind == ${STREAM}) { // one piece of its way. vA: start, how far along that is. vB: direction, length, where the front is
      vec2 d = p - vA.yz; float on = dot(d, vB.xy); if (on < -3.0 || on > vB.z + 3.0) discard;
      float a = vA.w + on, s = min(a / ${FLAME.straight * 2}.0, 0.8), falls = clamp(a / ${FLAME.straight * 2}.0 - 1.0, 0.0, 1.0), wide = (1.3 + s * 13.0 * (1.0 - 0.25 * s)) * (1.0 - 0.4 * falls), side = dot(d, vec2(-vB.y, vB.x)), sway = (noise(vec2(a * 0.05 - t * 5.0, 5.0)) - 0.5) * 11.0 * s;
      finalColor = paint(1.32 - abs(side - sway) / wide * (0.75 + 0.35 * s) - s * s * s * 0.8 - smoothstep(vB.w - 26.0, vB.w + 4.0, a) * 0.8 + (rough(vec2(a * 0.11 - t * 11.0, side * 0.17 + t)) - 0.5) * (0.4 + s * 1.7));
    } else {
      float r = length(p - vA.yz) / vA.w; if (r >= 1.0) discard;
      finalColor = kind == ${SHINE} ? vec4(vec3(1.0, 0.53, 0.16) * (1.0 - r) * vB.x, 0.0) : vec4(vec3(0.29, 0.33, 0.345) * vB.x, vB.x); // shine only adds light
    }
  }`;

/** Many flames, puffs and shines in one go. */
class Pieces {
  private static STRIDE = 12; private static MOST = 1100;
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
  /** One piece of a stream, `far` along its way. The stream has got as far as `front`. */
  stream(x: number, y: number, ex: number, ey: number, far: number, front: number) { const l = Math.hypot(ex - x, ey - y); if (l < .1) return; const m = 20; this.add(Math.min(x, ex) - m, Math.min(y, ey) - m, Math.abs(ex - x) + m * 2, Math.abs(ey - y) + m * 2, STREAM, x, y, far, (ex - x) / l, (ey - y) / l, l, front); }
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
/** Someone firing the flamethrower: the way of the fuel, whether something stops it, and how much of the way is still inside the gun. */
export interface Stream { slot: number; at: [number, number][]; stopped: boolean; inside: number }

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
  private jets = new Map<number, Stream & { /** How far the first and the last fuel is, in steps. */ front: number; back: number }>();
  constructor(players: number) {
    this.bodies = Array.from({ length: players }, () => [new Body(0), new Body(1)]); this.back.addChild(this.a.mesh, ...this.bodies.map(q => q[0].mesh)); this.front.addChild(...this.bodies.map(q => q[1].mesh), this.b.mesh);
  }
  private smoke(x: number, y: number, n: number, t: number, rise: number, spread: number) { for (let i = 0; i < n; i++) { const k = (t * .55 + i / n + chance(i, Math.round(x / 40))) % 1; this.a.disc(SMOKE, Math.round(x + (chance(i, 3) - .5) * spread + Math.sin(k * 5 + i) * 3), Math.round(y - k * rise), 1.5 + k * 4, .2 * Math.sin(k * Math.PI)); } }
  private embers(to: Swarm, x: number, y: number, w: number, n: number, t: number, rise: number, push = 0) { for (let i = 0; i < n; i++) { const k = (t * (.6 + chance(i, 1) * .6) + chance(i, 2)) % 1; to.add(Math.round(x + chance(i, 5) * w + Math.sin(k * 7 + i) * 2.5 + push * k) + .5, Math.round(y - k * rise * (.6 + chance(i, 8) * .6)) + .5, 1, 1, k < .4 ? 0xffe08a : k < .75 ? 0xff9a35 : 0xd9421a, 1 - k * k); } }
  /** `lit`: the lighting pass is on and adds most of the shine by itself. */
  draw(fires: Fire[], props: Prop[], map: number, burning: Burning[], streams: Stream[], now: number, dt: number, still: boolean, lit: boolean, sparks: Swarm) {
    const t = still ? 3 : now / 1000 % 900, glow = lit ? .45 : 1; this.clock.uniforms.uTime = t; this.a.clear(); this.b.clear();
    for (const q of beds(fires)) {
      const wide = q.x1 - q.x0, tall = (16 + Math.min(6, wide / 10)) * (.35 + .65 * q.big), mid = (q.x0 + q.x1) / 2, parts = Math.min(6, Math.ceil(wide / 60));
      for (let i = 0; i < parts; i++) this.a.disc(SHINE, q.x0 + wide * (i + .5) / parts, q.y - 7, 34, .3 * glow * q.big);
      if (!still) { this.smoke(mid, q.y - tall, Math.min(7, 2 + Math.round(wide / 14)), t, 34, wide * .6); this.embers(sparks, q.x0 + 4, q.y - 8, wide - 8, Math.min(16, 3 + Math.round(wide / 7)), t, 34); }
      this.a.bed(q.x0, q.x1, q.y, tall); this.b.bed(q.x0, q.x1, q.y, tall * .38, .1, 40);
      const box = MAPS[map].props.findIndex((p, i) => !p.drum && props[i]?.hp > 0 && Math.abs(props[i].y - q.y) < 3 && mid > props[i].x && mid < props[i].x + p.w);
      if (box >= 0) this.b.bed(props[box].x - 1, props[box].x + 11, props[box].y + MAPS[map].props[box].h, 10, .12, 4); // it burns at the foot of the crate too
    }
    for (const [i, two] of this.bodies.entries()) { const o = burning.find(q => q.slot === i); for (const q of two) if (o) q.show(o, t); else q.mesh.visible = false; if (!o) continue;
      this.a.disc(SHINE, o.x, o.y - 17, 34, .34 * glow); if (!still) { this.smoke(o.x - 6 * o.face, o.y - 35, 5, t + i, 20, 10); this.embers(sparks, o.x - 10, o.y - 25, 18, 10, t + i, 32, -8 * o.face); } }
    // The stream shoots out, and after the last shot it leaves the gun and the rest flies on to the ground
    for (const s of streams) { const j = this.jets.get(s.slot); this.jets.set(s.slot, { ...s, front: Math.min(s.at.length + 20, (j && !j.back ? j.front : 8 + s.inside) + dt * FLAME.speed), back: 0 }); }
    for (const [slot, j] of this.jets) {
      const last = j.at.length - 1; if (!streams.some(s => s.slot === slot)) { j.back = Math.max(j.back, j.inside) + dt * FLAME.speed; j.front = Math.min(last + 20, j.front + dt * FLAME.speed); if (j.back >= last) { this.jets.delete(slot); continue; } }
      const from = Math.max(j.inside, Math.floor(j.back)), end = Math.min(last, Math.floor(j.front)), front = j.stopped && end === last ? 1e6 : (end - j.inside) * 2; if (end <= from) continue;
      for (let n = from; n < end; n += 4) { const [x, y] = j.at[n], [ex, ey] = j.at[Math.min(end, n + 4)]; this.a.stream(x, y, ex, ey, (n - j.inside) * 2, front); }
      for (let n = from + 12; n < end; n += 28) { const [x, y] = j.at[n]; this.a.disc(SHINE, x, y, 38, .2 * glow); if (!still) this.embers(sparks, x - 14, y + 4, 28, 4, t + n, 24, 14 * Math.sign(j.at[last][0] - j.at[0][0])); }
      if (!j.back) this.a.disc(SHINE, ...j.at[from], 9, .7); if (!still) { const [x, y] = j.at[Math.floor(from + (end - from) * .75)]; this.smoke(x, y - 6, 6, t, 30, 40); }
    }
    // A drum on fire, about to explode
    MAPS[map].props.forEach((d, i) => { const p = props[i]; if (!d.drum || !p || p.fuse <= 0) return; const mid = p.x + d.w / 2; this.a.disc(SHINE, mid, p.y + 4, 30, .34 * glow); this.a.bed(p.x - 3, p.x + d.w + 3, p.y + d.h, 27, 0, i); this.b.bed(p.x - 2, p.x + d.w + 2, p.y + 2, 13, 0, 9 + i); this.b.bed(p.x - 2, p.x + d.w + 2, p.y + d.h, 9, .1, 5 + i); if (!still) this.embers(sparks, p.x, p.y + 4, d.w, 6, t + i, 28); });
    this.a.send(); this.b.send();
  }
  /** A new round or map: nothing burns any more. */ reset() { this.jets.clear(); }
}
