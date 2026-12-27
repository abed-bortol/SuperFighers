// The effects on the graphics card: thousands of small pieces in one go, and a lighting pass over the finished picture.
import { Buffer, BufferUsage, Container, Geometry, Mesh, RenderTexture, Shader, Texture, UniformGroup, type Renderer } from 'pixi.js';
import type { Box, GameMap } from '../../shared/map.ts';
import { LAMPS, FLOODS, canvas } from './scene.ts';
import { groom, joint, rotate, smooth, turn, type Quat, type Surface, type V3 } from './optics.ts';

const VERTEX_HEAD = 'uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;';
const shaderOf = (name: string, vertex: string, fragment: string, resources: Record<string, unknown>) => Shader.from({ gl: { name, vertex, fragment }, resources });

/** Instancing: one small square, drawn once for each piece with its own place, size, colour and turn (a quaternion). */
export class Swarm {
  private static STRIDE = 12;
  readonly mesh: Mesh<Geometry, Shader>;
  private data: Float32Array; private buffer: Buffer; private geometry: Geometry; private n = 0;
  constructor(readonly most: number) {
    this.data = new Float32Array(most * Swarm.STRIDE);
    this.buffer = new Buffer({ data: this.data, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST, label: 'pieces' });
    const own = (offset: number, format: 'float32x2' | 'float32x4') => ({ buffer: this.buffer, format, offset: offset * 4, stride: Swarm.STRIDE * 4, instance: true });
    this.geometry = new Geometry({ attributes: { aPosition: { buffer: new Float32Array([-.5, -.5, .5, -.5, .5, .5, -.5, .5]), format: 'float32x2' }, aPlace: own(0, 'float32x2'), aSize: own(2, 'float32x2'), aColor: own(4, 'float32x4'), aTurn: own(8, 'float32x4') }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]), instanceCount: 0 });
    this.mesh = new Mesh({ geometry: this.geometry, shader: shaderOf('swarm', `
      in vec2 aPosition; in vec2 aPlace; in vec2 aSize; in vec4 aColor; in vec4 aTurn; out vec4 vColor; ${VERTEX_HEAD}
      vec3 turned(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
      void main() {
        vec2 p = aPlace + turned(aTurn, vec3(aPosition * aSize, 0.0)).xy;
        float face = abs(turned(aTurn, vec3(0.0, 0.0, 1.0)).z);
        vColor = vec4(aColor.rgb * mix(0.55, 1.0, face), 1.0) * aColor.a;
        gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(p, 1.0)).xy, 0.0, 1.0);
      }`, 'in vec4 vColor; out vec4 finalColor; void main() { finalColor = vColor; }', {}) });
    this.mesh.visible = false;
  }
  clear() { this.n = 0; }
  /** x and y are the middle. */
  add(x: number, y: number, w: number, h: number, color: number, alpha = 1, q?: Quat) {
    if (this.n >= this.most) return; const d = this.data, i = this.n++ * Swarm.STRIDE;
    d[i] = x; d[i + 1] = y; d[i + 2] = w; d[i + 3] = h; d[i + 4] = (color >> 16) / 255; d[i + 5] = (color >> 8 & 255) / 255; d[i + 6] = (color & 255) / 255; d[i + 7] = alpha;
    d[i + 8] = q ? q[0] : 0; d[i + 9] = q ? q[1] : 0; d[i + 10] = q ? q[2] : 0; d[i + 11] = q ? q[3] : 1;
  }
  send() { this.mesh.visible = this.n > 0; this.geometry.instanceCount = this.n; if (this.n) this.buffer.update(this.n * Swarm.STRIDE * 4); }
  get count() { return this.n; }
}
const numbers = new Map<string, number>();
/** '#abc' or '#aabbcc' as a number. */
export function rgb(c: string) { let n = numbers.get(c); if (n === undefined) { const h = c.slice(1); n = parseInt(h.length === 3 ? [...h].map(x => x + x).join('') : h, 16); numbers.set(c, n); } return n; }

export interface Light { x: number; y: number; reach: number; color: V3; /** A beam: its direction, and the cosine of its half width. */ beam?: [number, number, number] }
const LIGHTS = 20, BOXES = 48, LW = 640, LH = 400;

/** What every surface is made of: red how rough, green how much metal, blue how much it shines by itself. */
const materials = (map: number, m: GameMap) => canvas(m.w, m.h, g => {
  const put = (b: Box, rough: number, metal: number, glow = 0) => { g.fillStyle = `rgb(${rough * 255 | 0},${metal * 255 | 0},${glow * 255 | 0})`; g.fillRect(Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)); };
  put({ x: 0, y: 0, w: m.w, h: m.h }, .8, .05);
  for (const b of m.solids) { const look = b.look ?? 'block'; if (look === 'deck' || look === 'pipe' || look === 'container') put(b, look === 'pipe' ? .28 : .42, .85); else put(b, look === 'wood' ? .7 : look === 'block' ? .62 : .92, 0); }
  for (const b of m.platforms) put(b, .35, .8); for (const b of m.ladders) put(b, .4, .7); for (const b of m.glass) put(b, .1, .1);
  for (const [x, y] of LAMPS[map]) put({ x: x - 3, y: y + 11, w: 7, h: 2 }, .5, 0, 1); for (const [x, y] of FLOODS[map]) put({ x: x - 5, y: y + 4, w: 10, h: 3 }, .5, 0, 1);
});

const QUAD = () => new Geometry({ attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) });
const QUAD_VERTEX = `in vec2 aPosition; out vec2 vUV; ${VERTEX_HEAD} void main() { vUV = aPosition; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0); }`;

/** Ray traced light: from every art pixel a ray goes to each lamp. If something solid is in between, there is shadow. */
const RAYS = `precision highp float; in vec2 vUV; out vec4 finalColor;
  uniform vec4 uLights[${LIGHTS}]; uniform vec4 uColors[${LIGHTS}]; uniform vec4 uBeams[${LIGHTS}]; uniform vec4 uBoxes[${BOXES}]; uniform vec4 uView; uniform vec4 uCount;
  float open(vec2 p, vec2 l) {
    vec2 d = l - p; d += vec2(equal(d, vec2(0.0))) * 1e-4; vec2 inv = 1.0 / d;
    for (int i = 0; i < ${BOXES}; i++) {
      if (float(i) >= uCount.y) break; vec4 b = uBoxes[i];
      if (all(greaterThanEqual(p, b.xy)) && all(lessThanEqual(p, b.zw))) continue; // on this thing itself
      if (all(greaterThanEqual(l, b.xy)) && all(lessThanEqual(l, b.zw))) continue; // the light is held in front of it
      vec2 a = (b.xy - p) * inv, c = (b.zw - p) * inv, lo = min(a, c), hi = max(a, c); float from = max(lo.x, lo.y), to = min(hi.x, hi.y);
      if (from < to && to > 0.0 && from < 1.0) return 0.0;
    }
    return 1.0;
  }
  void main() {
    vec2 p = uView.xy + (floor(vUV * vec2(${LW}.0, ${LH}.0)) + 0.5) * uView.z; vec3 sum = vec3(0.0); float core = 0.0;
    for (int i = 0; i < ${LIGHTS}; i++) {
      if (float(i) >= uCount.x) break; vec4 l = uLights[i]; vec2 d = p - l.xy; float r = length(d); if (r >= l.z) continue;
      float k = 1.0 - r / l.z, a = k * k; vec4 b = uBeams[i];
      if (b.w > 0.0) a = k * smoothstep(b.z, mix(b.z, 1.0, 0.35), dot(d, b.xy) / max(r, 0.001));
      if (a <= 0.002) continue; vec2 side = vec2(-d.y, d.x) / max(r, 0.001) * 2.5; // two rays, for a soft edge
      sum += uColors[i].rgb * a * 0.5 * (open(p, l.xy + side) + open(p, l.xy - side)); core += exp(-r * r / (l.z * l.z * 0.012)) * step(0.0, -b.w);
    }
    finalColor = vec4(sum * 0.25, min(1.0, core)); // a quarter, so that bright places fit in the picture
  }`;

/** The last pass: materials, reflections, volumetric light, glow and the film curve. */
const FINISH = `precision highp float; in vec2 vUV; out vec4 finalColor;
  uniform sampler2D uScene; uniform sampler2D uRays; uniform sampler2D uStuff;
  uniform vec4 uLights[${LIGHTS}]; uniform vec4 uColors[${LIGHTS}]; uniform vec4 uBeams[${LIGHTS}]; uniform vec4 uView; uniform vec4 uCount; uniform vec4 uCamera; uniform vec4 uLook; uniform vec4 uMap; uniform vec4 uAir;
  vec3 linear(vec3 c) { return pow(c, vec3(2.2)); }
  float tall(vec2 uv) { vec3 c = texture(uScene, uv).rgb; return dot(c, vec3(0.3, 0.59, 0.11)); }
  vec3 aces(vec3 v) {
    v = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v;
    v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
    return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * v, 0.0, 1.0);
  }
  void main() {
    vec2 uv = vUV, p = uCamera.xy + vUV * uCamera.zw; float wet = 0.0; // p: the place in the map
    float under = p.y - uLook.x - 9.0;
    if (under > 0.0 && uLook.x > 0.0) { // water mirrors what stands above it, more at a flat angle (Fresnel)
      vec2 q = vec2(p.x + sin(under * 0.55 + uLook.y * 1.7) * (1.0 + under * 0.05), uLook.x + 4.0 - under * 1.25); vec2 m = (q - uCamera.xy) / uCamera.zw;
      if (m.y > 0.0 && m.x > 0.0 && m.x < 1.0) wet = 0.42 * exp(-under * 0.022) * smoothstep(0.0, 0.06, m.y) * (0.75 + 0.25 * sin(under * 1.3 - uLook.y * 2.0)), uv = m;
    }
    vec3 own = linear(texture(uScene, vUV).rgb); if (wet > 0.0) own = mix(own, linear(texture(uScene, uv).rgb), wet);
    vec2 one = 1.0 / uCamera.zw; // one art pixel
    vec3 n = normalize(vec3((tall(vUV - vec2(one.x, 0.0)) - tall(vUV + vec2(one.x, 0.0))) * 1.5, (tall(vUV - vec2(0.0, one.y)) - tall(vUV + vec2(0.0, one.y))) * 1.5, 1.0));
    vec2 at = p / uMap.xy; vec4 stuff = all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0))) ? texture(uStuff, at) : vec4(0.9, 0.0, 0.0, 1.0);
    float rough = max(0.12, stuff.r * uMap.z), metal = stuff.g;
    // PBR: how much each lamp gives to a matt surface and how much it mirrors (GGX, Schlick, Smith)
    vec3 even = vec3(0.0), matt = vec3(0.0), shine = vec3(0.0), f0 = mix(vec3(0.04), own * 1.6 + 0.05, metal); float a2 = rough * rough * rough * rough, k = (rough + 1.0) * (rough + 1.0) / 8.0;
    for (int i = 0; i < ${LIGHTS}; i++) {
      if (float(i) >= uCount.x) break; vec2 d = uLights[i].xy - p; float r = length(d), reach = uLights[i].z; if (r >= reach) continue;
      float f = 1.0 - r / reach, a = f * f; vec4 b = uBeams[i]; if (b.w > 0.0) a = f * smoothstep(b.z, mix(b.z, 1.0, 0.35), dot(-d, b.xy) / max(r, 0.001));
      vec3 l = normalize(vec3(d, 26.0)), h = normalize(l + vec3(0.0, 0.0, 1.0)), c = uColors[i].rgb * a; float nl = max(dot(n, l), 0.0), nh = max(dot(n, h), 0.0), q = nh * nh * (a2 - 1.0) + 1.0;
      even += c; matt += c * nl; shine += c * nl * (f0 + (1.0 - f0) * pow(1.0 - h.z, 5.0)) * (a2 / (3.1416 * q * q)) / (4.0 * (nl * (1.0 - k) + k) * (n.z * (1.0 - k) + k));
    }
    vec4 rays = texture(uRays, (p - uView.xy) / (uView.z * vec2(${LW}.0, ${LH}.0))); vec3 light = rays.rgb * 4.0;
    vec3 seen = clamp(light / max(even, vec3(0.001)), 0.0, 1.0);
    vec3 color = own * (uLook.z + matt * seen * (1.0 - 0.45 * metal) * 1.5) + min(shine, vec3(2.0)) * seen * 0.55;
    float bright = max(own.r, max(own.g, own.b)); color += own * (smoothstep(0.62, 1.0, bright) * 0.45 + stuff.b * 1.6); // emission
    float fog = 0.75 + 0.25 * sin(p.x * 0.031 + uLook.y * 0.35) * sin(p.y * 0.043 - uLook.y * 0.22 + p.x * 0.012);
    color += light * uAir.rgb * uAir.a * fog + light * rays.a * 0.35; // light in the air, and the glow around its source
    // lift the shadows a little before the film curve and the whites after it, so nobody hides in the dark
    color = pow(max(color, vec3(0.0)), vec3(0.8)) * uLook.w; color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 1.14); color = min(vec3(1.0), aces(max(color, vec3(0.0))) * 1.4); finalColor = vec4(pow(color, vec3(1.0 / 2.2)), 1.0);
  }`;

export interface Look { ambient: number; air: V3; fog: number; wet: boolean }
/** Lights the finished picture. `scene` is everything in the map, drawn first into a picture of its own. */
export class Post {
  readonly mesh: Mesh<Geometry, Shader>;
  private rays: Mesh<Geometry, Shader>; private picture = RenderTexture.create({ width: 16, height: 16 }); private field = RenderTexture.create({ width: LW, height: LH, scaleMode: 'linear' });
  private stuff: Texture[] = []; private group: UniformGroup; private box = new Container();
  private lights = new Float32Array(LIGHTS * 4); private colors = new Float32Array(LIGHTS * 4); private beams = new Float32Array(LIGHTS * 4); private boxes = new Float32Array(BOXES * 4);
  private view = new Float32Array(4); private count = new Float32Array(4); private camera = new Float32Array(4); private look = new Float32Array(4); private map = new Float32Array(4); private air = new Float32Array(4);
  constructor(private renderer: Renderer) {
    const v4 = (value: Float32Array, size?: number) => ({ value, type: 'vec4<f32>' as const, ...(size ? { size } : {}) });
    this.group = new UniformGroup({ uLights: v4(this.lights, LIGHTS), uColors: v4(this.colors, LIGHTS), uBeams: v4(this.beams, LIGHTS), uBoxes: v4(this.boxes, BOXES), uView: v4(this.view), uCount: v4(this.count), uCamera: v4(this.camera), uLook: v4(this.look), uMap: v4(this.map), uAir: v4(this.air) });
    this.rays = new Mesh({ geometry: QUAD(), shader: shaderOf('rays', QUAD_VERTEX, RAYS, { light: this.group }) }); this.rays.scale.set(LW, LH); this.rays.blendMode = 'none'; this.box.addChild(this.rays);
    this.mesh = new Mesh({ geometry: QUAD(), shader: shaderOf('finish', QUAD_VERTEX, FINISH, { light: this.group, uScene: this.picture.source, uRays: this.field.source, uStuff: Texture.WHITE.source }) });
  }
  draw(scene: Container, W: number, H: number, map: number, m: GameMap, look: Look, cam: { x: number; y: number; w: number; h: number }, lights: Light[], things: Box[], sea: number, now: number) {
    if (this.picture.width !== W || this.picture.height !== H) this.picture.resize(W, H);
    this.renderer.render({ container: scene, target: this.picture, clear: true, clearColor: '#071a21' });
    const zoom = Math.max(1, Math.ceil(Math.max((cam.w + 4) / LW, (cam.h + 4) / LH))), inView = (x: number, y: number, r: number) => x + r > cam.x && x - r < cam.x + cam.w && y + r > cam.y && y - r < cam.y + cam.h;
    this.view.set([Math.floor(cam.x / zoom) * zoom, Math.floor(cam.y / zoom) * zoom, zoom, 0]);
    let n = 0; for (const l of lights) if (n < LIGHTS && inView(l.x, l.y, l.reach)) { this.lights.set([l.x, l.y, l.reach, 0], n * 4); this.colors.set(l.color, n * 4); this.beams.set(l.beam ? [...l.beam, 1] : [0, 0, 0, 0], n * 4); n++; }
    let b = 0; for (const q of things) if (b < BOXES && inView(q.x + q.w / 2, q.y + q.h / 2, 120 + Math.max(q.w, q.h) / 2)) this.boxes.set([q.x, q.y, q.x + q.w, q.y + q.h], b++ * 4);
    this.count.set([n, b, 0, 0]); this.camera.set([cam.x, cam.y, cam.w, cam.h]); this.look.set([sea, now / 1000, look.ambient, 1.04]); this.map.set([m.w, m.h, look.wet ? .6 : 1, 0]); this.air.set([...look.air, look.fog]);
    this.group.update();
    this.mesh.shader!.resources.uStuff = (this.stuff[map] ??= (() => { const t = Texture.from(materials(map, m)); t.source.scaleMode = 'nearest'; return t; })()).source;
    this.renderer.render({ container: this.box, target: this.field, clear: true });
    this.mesh.scale.set(W, H); return { lights: n, boxes: b };
  }
}

// ---------- cloth ----------
const COLS = 4, ROWS = 5;
/** A cloak: a coarse net of points that hangs, swings and drags, made round by subdivision and then drawn in art pixels. */
export class Cloak {
  private p: V3[] = []; private o: V3[] = []; private time = 0; private rest = 0; private at: [number, number] = [1e6, 0];
  private faces = Array.from({ length: (COLS - 1) * (ROWS - 1) }, (_, i) => { const c = i % (COLS - 1), r = Math.floor(i / (COLS - 1)), a = r * COLS + c; return [a, a + 1, a + COLS + 1, a + COLS] as [number, number, number, number]; });
  /** x and y: the shoulders. `drop`: how long it hangs. */
  move(x: number, y: number, face: number, drop: number, wind: number, dt: number) {
    // Always in steps of a 60th of a second, so it hangs the same on fast and slow computers
    this.rest = Math.min(.1, this.rest + dt); const n = Math.floor(this.rest * 60 + 1e-6); this.rest -= n / 60; const [fx, fy] = this.at; this.at = [x, y]; const near = Math.hypot(fx - x, fy - y) < 45;
    if (!n && this.p.length && near) { const dx = x - fx, dy = y - fy; for (let i = 0; i < COLS; i++) { this.p[i][0] += dx; this.p[i][1] += dy; } }
    for (let i = 1; i <= Math.max(n, this.p.length && near ? 0 : 1); i++) this.step(near ? fx + (x - fx) * i / n : x, near ? fy + (y - fy) * i / n : y, face, drop, wind);
  }
  private step(x: number, y: number, face: number, drop: number, wind: number) {
    const top = (c: number): V3 => [x - face * (4.5 - c * 1.6), y, 0];
    if (!this.p.length || Math.hypot(this.p[0][0] - x, this.p[0][1] - y) > 45) { this.p = Array.from({ length: COLS * ROWS }, (_, i) => { const t = top(i % COLS); return [t[0], t[1] + Math.floor(i / COLS) * drop / (ROWS - 1), 0]; }); this.o = this.p.map(v => [...v] as V3); }
    const step = 1 / 60; this.time += step; const gap = drop / (ROWS - 1);
    this.p.forEach((v, i) => {
      const c = i % COLS, r = Math.floor(i / COLS); if (!r) { const t = top(c); this.o[i] = [...t]; v[0] = t[0]; v[1] = t[1]; return; }
      const vx = (v[0] - this.o[i][0]) * .88, vy = (v[1] - this.o[i][1]) * .88; this.o[i] = [...v];
      v[0] += vx + (-face * 60 + wind + Math.sin(this.time * 5 + r + c * .7) * 50) * step * step * r * .5; v[1] += vy + 620 * step * step; v[2] = Math.sin(this.time * 4 + c * 1.9 - r * .8) * r * .55;
    });
    for (let k = 0; k < 6; k++) for (let i = COLS; i < this.p.length; i++) {
      const pull = (j: number, want: number, share: number) => { const a = this.p[i], b = this.p[j], dx = a[0] - b[0], dy = a[1] - b[1], d = Math.hypot(dx, dy) || 1, s = (d - want) / d; a[0] -= dx * s * share; a[1] -= dy * s * share; if (j >= COLS) { b[0] += dx * s * (1 - share); b[1] += dy * s * (1 - share); } };
      pull(i - COLS, gap, i < COLS * 2 ? 1 : .6); if (i % COLS) pull(i - 1, 1.6 + Math.floor(i / COLS) * .35, .5);
    }
    for (let i = COLS; i < this.p.length; i++) { const v = this.p[i], over = (v[0] - x) * face - (i % COLS - 2); if (over > 0) v[0] -= over * face; } // it stays behind the body
  }
  draw(to: Swarm, floor: number, main: number, dark: number, ink: number, alpha: number) {
    let s: Surface = { points: this.p, faces: this.faces }; for (let i = 0; i < 3; i++) s = smooth(s);
    const cells = new Map<number, number>(), id = (x: number, y: number) => (x + 4096) * 16384 + y + 4096, spot = (i: number) => { const X = i / 16384 | 0; return [X - 4096, i - X * 16384 - 4096]; };
    for (const f of s.faces) {
      const [a, b, , d] = f.map(i => s.points[i]), c = s.points[f[2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
      const nx = uy * wz - uz * wy, nz = ux * wy - uy * wx, fold = Math.abs(nx) / (Math.hypot(nx, nz) || 1), x = Math.floor((a[0] + b[0] + c[0] + d[0]) / 4), y = Math.min(floor - 1, Math.floor((a[1] + b[1] + c[1] + d[1]) / 4)); cells.set(id(x, y), fold > .45 ? dark : main);
    }
    const rim = new Set<number>(); for (const i of cells.keys()) for (const j of [i - 1, i + 1, i - 16384, i + 16384]) if (!cells.has(j)) rim.add(j);
    for (const i of rim) { const [x, y] = spot(i); to.add(x + .5, y + .5, 1, 1, ink, alpha); } for (const [i, c] of cells) { const [x, y] = spot(i); to.add(x + .5, y + .5, 1, 1, c, alpha); }
  }
}

// ---------- gulls ----------
/** Wing feathers grow from four guides: short at the body, long at the tip. */
const FEATHERS = groom([{ at: 0, long: 3.2, lean: .05 }, { at: .4, long: 4, lean: .2 }, { at: .75, long: 5.4, lean: .7 }, { at: 1, long: 6.5, lean: 1.25 }], 15, .25);
interface Gull { x: number; y: number; vx: number; vy: number; t: number; size: number; scared: number }
interface Loose { x: number; y: number; vy: number; t: number; seed: number }
/** Gulls over the sea. They only look nice: nothing in the game touches them. */
export class Gulls {
  private birds: Gull[] = []; private loose: Loose[] = [];
  constructor(count: number, private m: GameMap) { for (let i = 0; i < count; i++) this.birds.push({ x: m.w * (i + .5) / count, y: 30 + (i * 37) % 70, vx: (i % 2 ? -1 : 1) * (24 + i * 5), vy: 0, t: i * 1.7, size: .8 + (i % 3) * .15, scared: 0 }); }
  boom(x: number, y: number) { for (const b of this.birds) if (Math.hypot(b.x - x, b.y - y) < 260) { b.scared = 2.5; b.vx = Math.sign(b.x - x || 1) * Math.abs(b.vx); for (let i = 0; i < 3; i++) this.loose.push({ x: b.x + i * 3 - 3, y: b.y, vy: 10, t: 0, seed: i + b.t }); } }
  draw(to: Swarm, dt: number) {
    for (const b of this.birds) {
      b.scared = Math.max(0, b.scared - dt); const hurry = b.scared ? 3 : 1; b.t += dt * (b.scared ? 2.4 : 1); b.x += b.vx * hurry * dt; b.y += (Math.sin(b.t * .7) * 5 - (b.scared ? 26 : 0) + (b.y < 10 ? 12 : 0)) * dt;
      if (b.x > this.m.w + 160) b.vx = -Math.abs(b.vx); if (b.x < -160) b.vx = Math.abs(b.vx);
      const glide = !b.scared && Math.sin(b.t * .55) > .2, beat = glide ? .18 + Math.sin(b.t * 2) * .06 : Math.sin(b.t * 9) * .85, dir = Math.sign(b.vx), z = b.size;
      const part = (v: V3, w: number, h: number, c: number, q: Quat) => to.add(b.x + v[0] * z, b.y + v[1] * z, w * z, h * z, c, 1, q);
      for (const side of [-1, 1]) {
        const flap = turn([1, 0, 0], side * (beat + .95)), far = side < 0; // the wing beats around the body; the camera looks from the side and a little from below
        const elbow = joint([0, 0], [11.5, 0], 5.5, 7, glide ? -1 : 1);
        for (const f of FEATHERS) {
          const u = f.at * 2, bone: [number, number] = u < 1 ? [elbow[0] * u, elbow[1] * u] : [elbow[0] + (11.5 - elbow[0]) * (u - 1), elbow[1] * (2 - u)], root = rotate(flap, [-bone[1] * .5 + 1, 0, bone[0] * side]), tip = rotate(flap, [-Math.cos(f.lean) * f.long - bone[1] * .5 + 1, 0, (bone[0] + Math.sin(f.lean) * f.long) * side]);
          const dx = (tip[0] - root[0]) * dir, dy = tip[1] - root[1], long = Math.max(1, Math.hypot(dx, dy)), q = turn([0, 0, 1], Math.atan2(dy, dx)), mid: V3 = [(root[0] + tip[0]) / 2 * dir, (root[1] + tip[1]) / 2 - 1, 0];
          part(mid, long, 1.3, f.at > .82 ? 0x39464f : far ? 0x8fa0aa : 0xc3d0d6, q); if (f.at <= .82) part([mid[0], mid[1] - .5, 0], long * .6, .5, far ? 0xa9b8c0 : 0xf2f7f8, q); // vane and shaft
        }
      }
      const flat = turn([0, 0, 1], 0); part([0, 0, 0], 9, 3, 0xf2f7f8, flat); part([-5 * dir, .3, 0], 4, 1.6, 0xd3dde1, flat); part([4.5 * dir, -1, 0], 3.4, 3, 0xffffff, flat); part([7 * dir, -.6, 0], 2.2, 1, 0xffb13d, flat); part([5 * dir, -1.5, 0], .9, .9, 0x10181c, flat);
    }
    for (const f of this.loose) { f.t += dt; f.y += f.vy * dt; const x = f.x + Math.sin(f.t * 2.4 + f.seed) * 7; to.add(x, f.y, 5, 1.4, 0xf2f7f8, Math.max(0, 1 - f.t / 5), turn([.4, 1, .8], Math.sin(f.t * 2.4 + f.seed) * 1.3)); }
    this.loose = this.loose.filter(f => f.t < 5);
  }
}
