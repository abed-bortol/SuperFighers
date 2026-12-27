// The maths behind the effects, without any drawing: sky light, film colours, turning in 3D, bending arms, smooth cloth and feathers.
export type V3 = [number, number, number];
export type Quat = [x: number, y: number, z: number, w: number];

// ---------- quaternion rotation ----------
export const turn = (axis: V3, angle: number): Quat => { const l = Math.hypot(...axis) || 1, s = Math.sin(angle / 2) / l; return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
/** First b, then a. */
export const both = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export function rotate(q: Quat, v: V3): V3 {
  const x = 2 * (q[1] * v[2] - q[2] * v[1]), y = 2 * (q[2] * v[0] - q[0] * v[2]), z = 2 * (q[0] * v[1] - q[1] * v[0]);
  return [v[0] + q[3] * x + q[1] * z - q[2] * y, v[1] + q[3] * y + q[2] * x - q[0] * z, v[2] + q[3] * z + q[0] * y - q[1] * x];
}

// ---------- inverse kinematics ----------
/** Where the elbow or knee goes when a limb of two bones reaches from a to b. `side` picks the way it bends. Too far away: stretched straight. */
export function joint(a: [number, number], b: [number, number], upper: number, lower: number, side: 1 | -1): [number, number] {
  const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 1e-6;
  if (far >= upper + lower) { const k = upper / (upper + lower); return [a[0] + dx * k, a[1] + dy * k]; }
  const d = Math.max(far, Math.abs(upper - lower) + 1e-6), along = (upper * upper - lower * lower + d * d) / (2 * d), out = Math.sqrt(Math.max(0, upper * upper - along * along)) * side;
  return [a[0] + dx / far * along - dy / far * out, a[1] + dy / far * along + dx / far * out];
}

// ---------- subdivision surface ----------
export interface Surface { points: V3[]; faces: [number, number, number, number][] }
/** One Catmull-Clark step: every four-sided face becomes four, and the shape gets rounder. */
export function smooth({ points, faces }: Surface): Surface {
  const mid = (ps: V3[]): V3 => { const s: V3 = [0, 0, 0]; for (const p of ps) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; } return [s[0] / ps.length, s[1] / ps.length, s[2] / ps.length]; };
  const centers = faces.map(f => mid(f.map(i => points[i]))), edges = new Map<string, { a: number; b: number; faces: number[]; id: number }>(), key = (a: number, b: number) => a < b ? `${a},${b}` : `${b},${a}`;
  faces.forEach((f, n) => f.forEach((a, i) => { const b = f[(i + 1) % 4], k = key(a, b), e = edges.get(k); if (e) e.faces.push(n); else edges.set(k, { a, b, faces: [n], id: points.length + edges.size }); }));
  const around = points.map(() => ({ faces: [] as number[], mids: [] as V3[], rim: [] as V3[] }));
  faces.forEach((f, n) => f.forEach(i => around[i].faces.push(n)));
  for (const e of edges.values()) { const m = mid([points[e.a], points[e.b]]); for (const i of [e.a, e.b]) { around[i].mids.push(m); if (e.faces.length === 1) around[i].rim.push(m); } }
  const moved = points.map((p, i): V3 => {
    const { faces: fs, mids, rim } = around[i], n = fs.length; if (!n) return p;
    if (rim.length) return n === 1 ? p : [0, 1, 2].map(k => (rim[0][k] + rim[1][k] + 2 * p[k]) / 4) as V3; // corners stay, borders follow the border
    const F = mid(fs.map(q => centers[q])), R = mid(mids); return [0, 1, 2].map(k => (F[k] + 2 * R[k] + (n - 3) * p[k]) / n) as V3;
  });
  const onEdges = [...edges.values()].map(e => e.faces.length === 1 ? mid([points[e.a], points[e.b]]) : mid([points[e.a], points[e.b], centers[e.faces[0]], centers[e.faces[1]]])), first = points.length + edges.size;
  return { points: [...moved, ...onEdges, ...centers], faces: faces.flatMap((f, n) => f.map((a, i): [number, number, number, number] => [a, edges.get(key(a, f[(i + 1) % 4]))!.id, first + n, edges.get(key(f[(i + 3) % 4], a))!.id])) };
}

// ---------- feather groom ----------
/** A guide feather: where it grows on the wing (0 at the body, 1 at the tip), its length and how far it leans outwards. */
export interface Guide { at: number; long: number; lean: number }
/** Many feathers from a few guides: everything between two guides is blended, with a little disorder. */
export function groom(guides: Guide[], count: number, mess = 0): Guide[] {
  return Array.from({ length: count }, (_, i) => {
    const at = count === 1 ? 0 : i / (count - 1), n = Math.max(1, guides.findIndex(g => g.at >= at)), a = guides[n - 1], b = guides[n], t = (at - a.at) / (b.at - a.at || 1), odd = Math.sin(i * 12.9898) * mess;
    return { at, long: a.long + (b.long - a.long) * t + odd, lean: a.lean + (b.lean - a.lean) * t + odd * .1 };
  });
}

// ---------- Rayleigh scattering ----------
/** Air scatters short waves far more: one over the wavelength to the fourth power. Red, green, blue, per metre at sea level. */
export const SCATTER = [680, 550, 440].map(nm => 5.8e-6 * (680 / nm) ** 4) as V3;
const EARTH = 6.36e6, AIR = 6.42e6, THIN = 8000;
/** Sky colour, not yet limited to 0..1, looking `up` degrees above the horizon with the sun `sun` degrees high and `side` degrees away. */
export function rayleigh(up: number, sun: number, side = 40): V3 {
  const rad = Math.PI / 180, view: V3 = [Math.cos(up * rad), Math.sin(up * rad), 0], s: V3 = [Math.cos(sun * rad) * Math.cos(side * rad), Math.sin(sun * rad), Math.cos(sun * rad) * Math.sin(side * rad)];
  const leave = (h: number, dy: number) => { const r = EARTH + h, b = r * dy; return -b + Math.sqrt(Math.max(0, b * b - r * r + AIR * AIR)); };
  const depth = (h: number, dy: number) => { const len = leave(h, dy), n = 16; let sum = 0; for (let i = 0; i < n; i++) { const t = (i + .5) / n * len, r = EARTH + h; sum += Math.exp(-(Math.sqrt(r * r + t * t + 2 * r * t * dy) - EARTH) / THIN) * len / n; } return sum; };
  const cos = view[0] * s[0] + view[1] * s[1], phase = 3 / (16 * Math.PI) * (1 + cos * cos), len = leave(0, view[1]), n = 32, out: V3 = [0, 0, 0]; let seen = 0;
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n * len, h = Math.sqrt(EARTH * EARTH + t * t + 2 * EARTH * t * view[1]) - EARTH, thick = Math.exp(-h / THIN) * len / n; seen += thick;
    const sunlit = depth(h, s[1]); for (let k = 0; k < 3; k++) out[k] += thick * Math.exp(-SCATTER[k] * (seen + sunlit));
  }
  return out.map((v, k) => v * SCATTER[k] * phase * 20) as V3;
}

// ---------- ACES tone mapping ----------
/** The film curve used in cinema (the common short version of the ACES reference): bright light rolls off softly instead of turning flat white. */
export function aces([r, g, b]: V3): V3 {
  const x = [.59719 * r + .35458 * g + .04823 * b, .076 * r + .90834 * g + .01566 * b, .0284 * r + .13383 * g + .83777 * b].map(v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081));
  return [1.60475 * x[0] - .53108 * x[1] - .07367 * x[2], -.10208 * x[0] + 1.10813 * x[1] - .00605 * x[2], -.00327 * x[0] - .07276 * x[1] + 1.07602 * x[2]].map(v => Math.min(1, Math.max(0, v))) as V3;
}
/** A sky seen through that film, as a colour for the screen. */
export const skyColor = (up: number, sun: number, bright = 1): V3 => aces(rayleigh(up, sun).map(v => v * bright) as V3).map(v => Math.round(255 * v ** (1 / 2.2))) as V3;
