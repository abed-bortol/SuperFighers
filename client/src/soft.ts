// Looks for the five arenas of software. All drawn here, letters too.
import type { GameMap } from '../../shared/map.ts';
import { R, canvas, stripes } from './brush.ts';
import type { Theme } from './themes.ts';
type G = CanvasRenderingContext2D; type P = [number, number];
const INK = '#0a0d16'; let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
const disc = (g: G, x: number, y: number, r: number, c: string) => { for (let k = -Math.floor(r); k <= r; k++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - k * k))); R(g, x - w, y + k, w * 2, 1, c); } };
const line = (g: G, x0: number, y0: number, x1: number, y1: number, c: string, s = 1) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; for (let i = 0; i <= n; i++) R(g, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, s, s, c); };
const box = (g: G, x: number, y: number, w: number, h: number, c: string, hi?: string, lo?: string) => { R(g, x, y, w, h, INK); R(g, x + 1, y + 1, w - 2, h - 2, c); if (hi) R(g, x + 1, y + 1, w - 2, 1, hi); if (lo) R(g, x + 1, y + h - 2, w - 2, 1, lo); };

// Letters, 5 high. Each row is a number, the widest bit is on the left
const W5 = 'MWN', FONT: Record<string, string> = {
  A: '75755', B: '65656', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', I: '72227', J: '11157', K: '55655', L: '44447', O: '75557', P: '75744', Q: '75573', R: '65655', S: '74717', T: '72222', U: '55557', V: '55552', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', '(': '24442', ')': '21112', '{': '32623', '}': '62326', '[': '64446', ']': '31113', '<': '12421', '>': '42124', '=': '07070', '+': '02720', '-': '00700', '.': '00002', ',': '00024', ';': '02024', ':': '02020', '!': '22202', '?': '71202', '/': '11244', '*': '05250', _: '00007', "'": '22000', '"': '55000', '#': '57575', $: '36763', '%': '51245', '&': '25257', '|': '22222', '~': '03600', ' ': '00000',
};
const WIDE: Record<string, number[]> = { M: [17, 27, 21, 17, 17], W: [17, 17, 21, 27, 17], N: [17, 25, 21, 19, 17] };
const C: Record<string, string> = { w: '#d8dee9', k: '#ff79c6', f: '#62e8a0', s: '#f4e07a', n: '#c49cff', b: '#6fd0ff', o: '#ffb06a', r: '#ff6b6b', c: '#6b7a99' };
/** Writes text. `k changes the color to one of C. */
function say(g: G, x: number, y: number, s: string, size = 1, c = C.w, dim?: string) {
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '`') { i++; c = dim ?? C[s[i]]; continue; } const ch = s[i].toUpperCase(), n = W5.includes(ch) ? 5 : 3, rows = WIDE[ch] ?? [...(FONT[ch] ?? FONT['?'])].map(Number);
    rows.forEach((v, r) => { for (let k = 0; k < n; k++) if (v >> n - 1 - k & 1) R(g, x + k * size, y + r * size, size, size, c); }); x += (n + 1) * size;
  } return x;
}
const wide = (s: string, size = 1) => [...s.replace(/`./g, '')].reduce((a, ch) => a + ((W5.includes(ch.toUpperCase()) ? 5 : 3) + 1) * size, 0);
const CODE = ['`kconst `bme `w= `kawait `ffindPlayer`w(`s"abed"`w);', '`kif `w(!me.ready) `kreturn `onull`w;', '`kfor `w(`klet `bi `w= `o0`w; i < `o8`w; i++) {', '  `ffight`w(players[i]);', '}', '`c// todo: fix this later', '`kexport function `fdodge`w(speed) {', '  `kreturn `wspeed * `o2`w;', '`ktry `w{ `fdeploy`w(); }', '`kcatch `w(e) { `fblame`w(e); }', '`kwhile `w(alive) `fjump`w();', '`ktype `bHero `w= { hp: `onumber `w};'];
/** A screen with code on it. */
function screen(g: G, x: number, y: number, w: number, h: number, n: number, c = '#101626') {
  box(g, x, y, w, h, '#2a3040', '#5a6478'); R(g, x + 3, y + 3, w - 6, h - 6, c); seed = 31 + n * 97;
  for (let k = y + 5; k < y + h - 6; k += 3) { let q = x + 5 + Math.floor(rnd() * 3) * 4; while (q < x + w - 9) { const l = Math.min(3 + rnd() * 11, x + w - 5 - q); R(g, q, k, l, 1, pick([C.k, C.f, C.b, C.s, C.w, C.c])); q += l + 2; if (rnd() > .7) break; } }
}

// ---------- server room ----------
/** One tall cabinet full of servers. */
function rack(g: G, x: number, y: number, w: number, h: number, n: number, dark = false) {
  seed = 11 + n * 131; box(g, x, y, w, h, dark ? '#141c2c' : '#232c3e', dark ? '#26324a' : '#56657f'); R(g, x + 4, y + 4, w - 8, h - 8, dark ? '#0a101c' : '#0c121e');
  for (let k = y + 6; k < y + h - 12; k += 10) {
    R(g, x + 5, k, w - 10, 8, dark ? '#18223a' : '#2c3850'); R(g, x + 5, k, w - 10, 1, dark ? '#233152' : '#4a5b7c'); if (rnd() > .8) { for (let q = x + 8; q < x + w - 12; q += 4) R(g, q, k + 2, 2, 5, dark ? '#0e1526' : '#151d2e'); continue; }
    for (let i = 0; i < 4; i++) R(g, x + 8 + i * 4, k + 3, 2, 2, pick(dark ? ['#1f6a58', '#2a5a8a', '#233152'] : ['#4dffa8', '#4dffa8', '#4dc8ff', '#ffc04d', '#1f2a40'])); for (let q = x + 26; q < x + w - 9; q += 3) R(g, q, k + 3, 1, 3, dark ? '#0e1526' : '#111827');
  }
}
const cable = (g: G, x0: number, y0: number, x1: number, y1: number, sag: number, c: string) => { for (let i = 0; i <= 60; i++) { const k = i / 60; R(g, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag, 2, 2, c); } };
// ---------- motherboard ----------
function trace(g: G, pts: P[], c: string, s = 2) { pts.slice(1).forEach((p, i) => line(g, pts[i][0], pts[i][1], p[0], p[1], c, s)); for (const p of [pts[0], pts[pts.length - 1]]) { disc(g, p[0] + 1, p[1] + 1, 4, c); disc(g, p[0] + 1, p[1] + 1, 2, '#0c3a2c'); } }
function can(g: G, x: number, y: number, w: number, h: number, c: string, hi: string) { box(g, x, y - h, w, h, c, hi); R(g, x + 2, y - h + 2, 2, h - 4, hi); R(g, x + w - 5, y - h + 1, 3, h - 2, '#dfe6f0'); R(g, x + 1, y - h + 1, w - 2, 3, '#c8d0dc'); }
const fan = () => canvas(132, 132, g => { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; for (let d = 14; d < 60; d++) { const q = a + d * .012; for (let k = 0; k < 9 + d * .24; k++) { const t = q + k / d * 1; R(g, 66 + Math.cos(t) * d, 66 + Math.sin(t) * d, 2, 2, k < 3 ? '#8fa6c8' : k > 6 + d * .2 ? '#2a3650' : '#4d6188'); } } } disc(g, 66, 66, 17, INK); disc(g, 66, 66, 15, '#39486a'); disc(g, 66, 66, 10, '#62e8a0'); disc(g, 66, 66, 7, '#1c2740'); });
// ---------- branches ----------
const LANES: [number, string, string, string][] = [[145, '#b884ff', '#5a3a94', 'feature'], [250, '#4dc0ff', '#1f5f94', 'develop'], [355, '#4fe090', '#1f7a4c', 'main'], [460, '#ff9a4d', '#94501f', 'hotfix']];
const commit = (g: G, x: number, y: number, c: string, lo: string) => { disc(g, x, y, 11, INK); disc(g, x, y, 10, c); disc(g, x, y, 6, '#12182a'); disc(g, x, y, 3, lo); };
function curve(g: G, x0: number, y0: number, x1: number, y1: number, c: string) { for (let i = 0; i <= 160; i++) { const k = i / 160, e = k * k * (3 - 2 * k); R(g, x0 + (x1 - x0) * k - 2, y0 + (y1 - y0) * e - 2, 5, 5, c); } }

const towers = (g: G, base: number, c: string, lights: string[], low: number, high: number, wideness: number, end = 480) => { for (let x = 0; x < end;) { const w = Math.min(end - x, wideness * (.6 + rnd() * .8)), h = low + rnd() * (high - low); R(g, x, base - h, w, h + 260, c); for (let y = base - h + 6; y < base + 120; y += 8) for (let k = 4; k < w - 4; k += 7) if (rnd() > .7) R(g, x + k, y, 3, 3, pick(lights)); x += w; } };
type SoftName = 'rack' | 'code' | 'chip' | 'branch' | 'office';
const rest = { weather: 'none' as const, drop: '' };
export const SOFT_THEMES: Record<SoftName, Theme> = {
  rack: { ...rest, sky: ['#070c18', '#09101e', '#0b1424', '#0d182c', '#0f1c34', '#11203c'], glow: '#a8e0ff', water: [['#a8f8ff', '#2ab8e8', '#0e4a78'], ['#2a90c8', '#14507a', '#0a2a48']], splash: ['#d8ffff', '#4dd8ff', '#1a78b0'],
    far: g => { for (let i = 0; i < 8; i++) rack(g, i * 60, 40, 54, 360, i, true); R(g, 0, 20, 480, 8, '#18223a'); },
    slab: { main: '#56657f', hi: '#b8cce8', lo: '#2a3448', line: '#414e66' }, thin: ['#4dd8ff', '#2a4a6a'], ground: ['#56657f', '#b8cce8', '#2a3448', '#1a2232'] },
  code: { ...rest, sky: ['#1a1030', '#22143c', '#2c1a4a', '#3a2058', '#4a2866', '#5c3074'], glow: '#d8c8ff', water: [['#ff9a9a', '#e03c4c', '#6a1424'], ['#b02c3c', '#701828', '#3c0c18']], splash: ['#ffd0d0', '#ff6b6b', '#a02030'],
    far: g => { seed = 3; for (let i = 0; i < 60; i++) say(g, rnd() * 470, rnd() * 360, pick(['0', '1', '{', '}', ';', '/', '<', '>']), 2, pick(['#3a2460', '#4a2c74', '#33205a'])); },
    slab: { main: '#262b40', hi: '#8f9cc8', lo: '#161a2a', line: '#262b40' }, thin: ['#ff79c6', '#4a2c58'], ground: ['#262b40', '#8f9cc8', '#1c2032', '#12151f'] },
  chip: { ...rest, sky: ['#04140f', '#051a13', '#062017', '#07261b', '#082c1f', '#093223'], glow: '#d0ffb8', water: [['#fff8b0', '#ffc83c', '#a0620c'], ['#c88a1c', '#7a4c10', '#3c2608']], splash: ['#fffbd0', '#ffd84d', '#d0861c'],
    far: g => { seed = 17; for (let i = 0; i < 26; i++) { const x = rnd() * 440, y = rnd() * 330, l = 20 + rnd() * 50; R(g, x, y, l, 2, '#0e4634'); line(g, x + l, y, x + l + 16, y + 16, '#0e4634', 2); disc(g, x, y + 1, 3, '#146048'); } },
    slab: { main: '#20242e', hi: '#6a7488', lo: '#0e1016', line: '#2c313e' }, thin: ['#ffe27a', '#8a6a1c'], ground: ['#20242e', '#6a7488', '#14161e', '#0c0e14'] },
  branch: { ...rest, sky: ['#0c1020', '#0e1326', '#10162c', '#121932', '#141c38', '#161f3e'], glow: '#d8e4ff',
    far: g => { for (let x = 0; x < 480; x += 24) R(g, x, 0, 1, 400, '#18203c'); for (let y = 0; y < 400; y += 24) R(g, 0, y, 480, 1, '#18203c'); },
    slab: { main: '#3a4668', hi: '#a8b8e0', lo: '#222a44', line: '#303a58' }, thin: ['#e8eeff', '#4a5678'], ground: ['#3a4668', '#a8b8e0', '#222a44', '#161c30'] },
  office: { ...rest, sky: ['#0c0e2a', '#121538', '#1a1c48', '#262658', '#383066', '#503a70'], glow: '#ffdca0',
    far: g => { seed = 41; towers(g, 250, '#1a1a44', ['#5a5aa8', '#7a70c0'], 50, 150, 34); towers(g, 310, '#10112e', ['#ffd98a', '#8fd6ff'], 60, 150, 46); },
    slab: { main: '#8a6a50', hi: '#e8c8a0', lo: '#4a3628', line: '#6e5440' }, thin: ['#f0d0a0', '#7a5638'], ground: ['#6a6078', '#a89cb8', '#4a4258', '#2e283a'] },
};

export const SOFT_BEHIND: Record<string, (g: G, m: GameMap) => void> = {
  'Server Room': g => {
    R(g, 0, 0, 900, 540, '#0e1626'); for (let y = 0; y < 540; y += 45) R(g, 0, y, 900, 1, '#162036'); for (let x = 0; x < 900; x += 60) R(g, x, 0, 1, 540, '#162036');
    for (let i = 0; i < 13; i++) rack(g, 10 + i * 68, 60, 60, 100, 40 + i, true); for (let i = 0; i < 4; i++) { rack(g, 330 + i * 62, 272, 54, 110, 60 + i, true); }
    for (const [x, y, n, h] of [[18, 364, 4, 96], [610, 364, 4, 96], [132, 262, 2, 93], [632, 262, 2, 93], [12, 156, 2, 94], [764, 156, 2, 94]]) for (let i = 0; i < n; i++) rack(g, x + i * 64, y, 58, h, x + i + y);
    for (const y of [20, 34]) { R(g, 0, y, 900, 9, INK); R(g, 0, y + 1, 900, 7, y > 30 ? '#2a6a9a' : '#8a3a4a'); R(g, 0, y + 2, 900, 2, y > 30 ? '#6ab8e8' : '#d87a8a'); for (let x = 40; x < 900; x += 130) R(g, x, y - 2, 8, 13, '#56657f'); }
    for (const [a, b, c, d, s, k] of [[150, 46, 320, 46, 60, '#ffb04d'], [300, 46, 450, 46, 74, '#4dffa8'], [450, 46, 600, 46, 70, '#4dc8ff'], [590, 46, 760, 46, 56, '#ff6ab0'], [312, 470, 380, 412, 26, '#4dc8ff'], [519, 412, 588, 470, 26, '#ffb04d']] as [number, number, number, number, number, string][]) cable(g, a, b, c, d, s, k);
    box(g, 396, 156, 108, 52, '#141c2c', '#56657f'); say(g, 403, 163, 'uptime', 2, '#6b7a99'); say(g, 403, 179, '`f99.9%', 4);
    R(g, 314, 472, 272, 68, '#0c2a44'); for (const x of [314, 582]) R(g, x, 472, 4, 68, '#56657f');
  },
  'Dark Mode': g => {
    box(g, 20, 52, 860, 480, '#171b2a', '#5a6488'); R(g, 21, 53, 858, 18, '#242a40'); ['#ff6b6b', '#f4c04d', '#4fe090'].forEach((c, i) => disc(g, 34 + i * 14, 62, 4, c));
    for (const [x, s, on] of [[100, 'fight.ts', 1], [196, 'dodge.ts', 0], [292, 'bugs.ts', 0]] as const) { R(g, x, 55, 92, 16, on ? '#171b2a' : '#1e2336'); if (on) R(g, x, 55, 92, 2, '#ff79c6'); say(g, x + 10, 59, s, 2, on ? '#d8dee9' : '#6b7a99'); }
    R(g, 21, 71, 32, 461, '#131724'); for (let i = 0; i < 25; i++) { const y = 80 + i * 16; say(g, i < 9 ? 41 : 33, y, String(i + 1), 2, '#3c4664'); seed = i * 13 + 7; const s = CODE[(i * 5 + 2) % CODE.length]; if (i % 7 !== 6) say(g, 66 + (i % 3) * 24 + (i % 4 === 1 ? 330 : 0), y, s, 2, '#2b3350', '#2b3350'); }
    R(g, 846, 71, 33, 461, '#131724'); for (let y = 78; y < 470; y += 3) { seed = y * 7 + 3; let q = 850 + Math.floor(rnd() * 3) * 3; while (q < 874) { const l = 2 + rnd() * 8; R(g, q, y, Math.min(l, 875 - q), 1, pick(['#8a4a78', '#3f8a68', '#3f7a9a', '#8a8050', '#4a5470'])); q += l + 2; if (rnd() > .6) break; } } g.globalAlpha = .14; R(g, 846, 150, 33, 90, '#fff'); g.globalAlpha = 1;
    R(g, 53, 484, 793, 48, '#0c0e16'); R(g, 53, 484, 793, 1, '#5a6488'); say(g, 62, 490, '`f$ `wnpm run fight   `r8 errors  `s3 warnings  `c0 sleep', 2);
  },
  Motherboard: g => {
    R(g, 0, 0, 900, 540, '#0c3a2c'); for (let x = 12; x < 900; x += 24) for (let y = 12; y < 540; y += 24) R(g, x, y, 1, 1, '#14523e'); const t = '#1c7a58', u = '#2a9a70';
    for (let i = 0; i < 7; i++) { trace(g, [[330, 190 + i * 14], [290 - i * 6, 190 + i * 14], [240 - i * 6, 140 + i * 14], [20 + i * 9, 140 + i * 14]], i % 2 ? t : u); trace(g, [[568, 190 + i * 14], [608 + i * 6, 190 + i * 14], [658 + i * 6, 140 + i * 14], [878 - i * 9, 140 + i * 14]], i % 2 ? u : t); trace(g, [[390 + i * 18, 306], [390 + i * 18, 400], [330 + i * 38, 440 + i % 2 * 10], [330 + i * 38, 520]], i % 2 ? t : u); trace(g, [[390 + i * 18, 150], [390 + i * 18, 90], [300 + i * 48, 40], [300 + i * 48, 10]], i % 2 ? u : t); }
    for (let i = 0; i < 5; i++) { trace(g, [[20, 400 + i * 10], [100, 400 + i * 10], [140, 380 + i * 10], [250 - i * 8, 380 + i * 10]], t, 1); trace(g, [[880, 400 + i * 10], [800, 400 + i * 10], [760, 380 + i * 10], [650 + i * 8, 380 + i * 10]], t, 1); }
    box(g, 352, 132, 196, 196, '#c8b070', '#fff0b0', '#7a6428'); for (let k = 0; k < 20; k++) { for (const x of [346, 548]) R(g, x, 138 + k * 9.4, 6, 4, '#ffe27a'); R(g, 358 + k * 9.4, 126, 4, 6, '#ffe27a'); R(g, 358 + k * 9.4, 328, 4, 6, '#ffe27a'); } box(g, 372, 152, 156, 156, '#20283a', '#6a7aa0'); disc(g, 450, 230, 74, INK); disc(g, 450, 230, 72, '#151c2c');
    for (const [x, k] of [[36, 0], [64, 1], [806, 0], [834, 1]]) { box(g, x, 40, 20, 96, k ? '#2a4a9a' : '#9a2a5a', '#ffffff'); for (let i = 0; i < 4; i++) box(g, x + 4, 46 + i * 21, 12, 16, '#14161e', '#5a6478'); for (let i = 0; i < 8; i++) R(g, x + 18, 46 + i * 11, 4, 5, '#ffe27a'); }
    for (const [x, y, w, h] of [[150, 355, 16, 34], [172, 355, 16, 34], [194, 355, 16, 28], [690, 355, 16, 34], [712, 355, 16, 28], [60, 460, 22, 44], [88, 460, 22, 44], [790, 460, 22, 44], [818, 460, 22, 44]]) can(g, x, y, w, h, '#2a4a8a', '#7aa0e8');
    for (const [x, y, s] of [[186, 196, 'GPU'], [652, 196, 'SSD']] as const) { box(g, x, y, 64, 44, '#1a1d26', '#5a6478'); for (let i = 0; i < 9; i++) { R(g, x + 4 + i * 6.5, y - 4, 3, 4, '#d8dee9'); R(g, x + 4 + i * 6.5, y + 44, 3, 4, '#d8dee9'); } say(g, x + 14, y + 16, s, 3, '#8f9cb8'); disc(g, x + 7, y + 7, 2, '#5a6478'); }
    say(g, 384, 341, 'CPU 0', 2, '#d0ffe0'); say(g, 36, 142, 'RAM', 2, '#d0ffe0'); say(g, 818, 142, 'RAM', 2, '#d0ffe0'); for (const [x, y] of [[14, 14], [886, 14], [14, 526], [886, 526]]) { disc(g, x, y, 9, '#c8d0dc'); disc(g, x, y, 5, '#04140f'); }
  },
  'Merge Conflict': g => {
    R(g, 0, 0, 450, 540, '#0f2030'); R(g, 450, 0, 450, 540, '#2a1626'); for (let y = 30; y < 530; y += 18) for (const [x, c, d] of [[10, '#1a3a44', '+'], [462, '#46203a', '-']] as const) { seed = y * 3 + x; say(g, x, y, d, 2, c === '#1a3a44' ? '#2a6a5a' : '#8a3450'); let q = x + 20 + Math.floor(rnd() * 3) * 14; while (q < x + 400) { const l = 14 + rnd() * 60; R(g, q, y + 2, Math.min(l, x + 420 - q), 6, c); q += l + 8; if (rnd() > .72) break; } }
    for (let y = 0; y < 540; y += 12) R(g, 449, y, 2, 7, '#f4e07a'); say(g, 30, 40, '<<<<<<< yours', 4, '#4fe0a0'); const t = 'theirs >>>>>>>'; say(g, 872 - wide(t, 4), 40, t, 4, '#ff6b8a');
    for (const [y, c] of LANES) R(g, 0, y + 4, 900, 5, c); curve(g, 210, 361, 330, 256, LANES[1][1]); curve(g, 30, 256, 120, 151, LANES[0][1]); curve(g, 640, 151, 760, 256, LANES[0][1]); curve(g, 560, 256, 680, 361, LANES[1][1]); curve(g, 60, 361, 150, 466, LANES[3][1]); curve(g, 620, 466, 800, 361, LANES[3][1]);
  },
  'Night Deploy': g => {
    R(g, 0, 0, 900, 540, '#3a3048'); for (let y = 0; y < 540; y += 15) R(g, 0, y, 900, 1, '#342a42'); R(g, 0, 387, 900, 93, '#332a40'); R(g, 0, 282, 900, 93, '#3c3250');
    const view = (x: number, y: number, w: number, h: number) => { const c = canvas(w, h, q => { ['#10123a', '#1c1c50', '#302a66', '#4c3a78'].forEach((k, i) => R(q, 0, i * h / 4, w, h / 4 + 1, k)); seed = x * 3 + 7; towers(q, h, '#1a1a44', ['#7a70c0', '#8fd6ff'], h * .3, h * .8, 24, w); towers(q, h, '#0e0f2a', ['#ffd98a', '#ffb765'], h * .1, h * .5, 32, w); }); box(g, x - 3, y - 3, w + 6, h + 6, '#8a7a98', '#d0c0dc'); g.drawImage(c, x, y); for (let k = x + 60; k < x + w - 10; k += 62) R(g, k, y, 3, h, '#8a7a98'); };
    view(130, 30, 236, 110); view(534, 30, 236, 110); view(26, 186, 90, 64); view(784, 186, 90, 64);
    const desk = (x: number, y: number, n: number, w = 92, top = true) => { if (top) { R(g, x, y - 30, w, 4, '#c89868'); R(g, x, y - 30, w, 1, '#f0d0a0'); } for (const k of [3, w - 7]) R(g, x + k, y - 26, 4, 26, '#6a4a34'); for (let i = 0; i < 2; i++) { const q = x + 6 + i * 42; R(g, q + 16, y - 34, 6, 4, '#5a6478'); screen(g, q, y - 60, 38, 26, n + i); } R(g, x + w - 6, y - 36, 5, 6, '#e85a5a'); };
    desk(112, 480, 1, 92, false); desk(702, 480, 5, 92, false); desk(60, 375, 9); desk(736, 375, 13); desk(184, 375, 17); desk(618, 375, 29, 92); desk(112, 270, 21); desk(690, 270, 25);
    for (const [x, y] of [[226, 480], [664, 480]]) { box(g, x - 8, y - 26, 18, 16, '#4a5ab0', '#8a9af0'); R(g, x, y - 10, 2, 7, '#8a94a8'); R(g, x - 7, y - 3, 16, 2, '#8a94a8'); }
    // Whiteboard, sticky notes, sign, coffee
    box(g, 240, 404, 46, 40, '#eef2f8', '#ffffff'); box(g, 246, 410, 12, 8, '#6fd0ff'); box(g, 268, 410, 12, 8, '#ffb06a'); box(g, 257, 428, 12, 8, '#62e8a0'); line(g, 258, 414, 268, 414, '#5a6478'); line(g, 252, 418, 262, 428, '#5a6478'); line(g, 274, 418, 264, 428, '#5a6478');
    box(g, 616, 398, 60, 46, '#5a4a68', '#a894b8'); seed = 9; for (let i = 0; i < 3; i++) { R(g, 620 + i * 18, 402, 16, 2, ['#ff6b6b', '#f4e07a', '#62e8a0'][i]); for (let j = 0; j < 4 - i; j++) R(g, 622 + i * 18, 407 + j * 9, 12, 7, pick(['#f4e07a', '#ff9ad0', '#8fd6ff', '#a8f0b8'])); }
    g.globalAlpha = .75; R(g, 406, 92, 88, 388, '#2a4a68'); g.globalAlpha = 1; for (const x of [406, 490]) { R(g, x, 92, 4, 388, '#a8b8d0'); R(g, x + 1, 92, 1, 388, '#e8f4ff'); } for (let y = 130; y < 480; y += 38) R(g, 406, y, 88, 2, '#5a7a98');
    box(g, 376, 53, 148, 39, '#14161e', '#5a6478'); const a = 'days without bugs'; say(g, 450 - wide(a) / 2, 59, a, 1, '#d8dee9'); say(g, 444, 68, '0', 4, '#ff4d4d'); for (const x of [396, 500]) R(g, x, 0, 2, 53, '#5a6478');
    const shelf = (x: number, y: number) => { box(g, x, y - 34, 26, 34, '#a83a3a', '#f08a7a'); R(g, x + 4, y - 28, 18, 8, '#14161e'); say(g, x + 6, y - 27, 'java', 1, '#f4e07a'); R(g, x + 6, y - 16, 14, 12, '#14161e'); R(g, x + 10, y - 9, 6, 5, '#fff'); }; shelf(300, 480); shelf(566, 480);
    for (const [x, y] of [[268, 165], [660, 165], [26, 480], [862, 480]]) { box(g, x - 7, y - 12, 14, 12, '#c8683c', '#f0a070'); for (const [p, q] of [[-10, -28], [-4, -34], [3, -33], [9, -27], [0, -26]]) { line(g, x, y - 12, x + p, y + q, '#2f8a5a', 3); R(g, x + p, y + q, 4, 3, '#6fd890'); } }
  },
};
/** The floors themselves: chips, lines of code, branches. */
const floors = (m: GameMap) => m.solids.filter(b => b.h === 12);
const EDITOR: Record<string, string> = { '60,460': '`kwhile `w(me.hp > `o0`w) { `ffight`w(); }  `c// ok', '540,460': '`kreturn `s"winner"`w; `c// i hope so', '120,355': '`kif `w(bug) `fcallItFeature`w(bug);', '493,355': '`kawait `fcoffee`w(`o3`w);', '60,250': '`kconst `bhp `w= `o100`w;', '300,250': '`ktry `w{', '510,250': '`w} `kcatch `w{', '680,250': '`c// do not touch', '160,145': '`kfunction `fjump`w(high) {', '510,145': '`kimport `bhero `kfrom `s"me"' };
const SPAN: Record<string, number> = { '60,460': 310, '540,460': 300, '120,355': 297, '493,355': 217, '60,250': 180, '300,250': 100, '510,250': 110, '680,250': 170, '160,145': 240, '510,145': 230 };
export const SOFT_DECOR: Record<string, (g: G, m: GameMap) => void> = {
  'Server Room': (g, m) => { for (const b of floors(m)) for (let x = b.x + 8; x < b.x + b.w - 6; x += 12) { R(g, x, b.y + 5, 6, 2, '#1a2232'); if (x % 5 === 0) R(g, x, b.y + 9, 2, 1, '#4dffa8'); } for (const x of [300, 586]) stripes(g, x, 463, 14, 5); },
  'Dark Mode': (g, m) => { // one line of code on each floor, also over the openings for ladders
    for (const k in EDITOR) { const [x, y] = k.split(',').map(Number), w = SPAN[k]; R(g, x, y, w, 12, '#2c3350'); R(g, x, y, w, 1, '#aab8f0'); R(g, x, y + 11, w, 1, '#12151f'); say(g, x + 6, y + 1, EDITOR[k], 2); for (const l of m.ladders) if (l.y === y && l.x > x - 7 && l.x < x + w) R(g, Math.max(x, l.x - 6), y, 34, 1, '#ff79c6'); }
  },
  Motherboard: (g, m) => { for (const b of floors(m)) { box(g, b.x, b.y, b.w, 12, '#262b38', '#8a96b0'); R(g, b.x + 1, b.y, b.w - 2, 1, '#aab4cc'); for (let x = b.x + 6; x < b.x + b.w - 6; x += 10) { R(g, x, b.y + 12, 4, 5, '#ffe27a'); R(g, x + 3, b.y + 12, 1, 5, '#a07a1c'); } disc(g, b.x + 6, b.y + 6, 2, '#5a6478'); const s = `IC-${100 + b.x + b.y}`; if (b.w > 60) say(g, b.x + b.w / 2 - 12, b.y + 4, s, 1, '#9aa6c0'); } },
  'Merge Conflict': (g, m) => {
    for (const b of floors(m)) { const l = LANES.find(q => q[0] === b.y)!; R(g, b.x, b.y, b.w, 12, INK); R(g, b.x, b.y, b.w, 11, l[2]); R(g, b.x, b.y, b.w, 7, l[1]); R(g, b.x, b.y, b.w, 2, '#ffffff'); }
    m.solids.forEach((b, i) => { const l = LANES.find(q => q[0] === b.y)!; if (b.w < 60) return; const x = b.x + b.w / 2; commit(g, x, b.y + 15, l[1], l[2]); seed = i * 77777 + 54321; rnd(); rnd(); const s = Array.from({ length: 5 }, () => pick([...'0123456789abcdef'])).join(''); say(g, x + 15, b.y + 16, s, 1, l[1]); });
    for (const [y, c, lo, s] of LANES) { const w = wide(s, 2) + 10, x = y === 145 ? 104 : y === 355 ? 130 : 6; box(g, x, y + 16, w, 16, lo, c); say(g, x + 6, y + 19, s, 2, '#ffffff'); }
  },
  'Night Deploy': g => { for (const [x, y, w] of [[14, 375, 316], [570, 375, 316], [14, 270, 236], [650, 270, 236]]) R(g, x, y + 12, w, 2, '#2a2234'); },
};
export const SOFT_LIGHTS: Record<string, [number, number, number, string, number][]> = {
  'Server Room': [[450, 500, 220, '#3cc0f0', .9], [110, 410, 120, '#40e0a0', .35], [790, 410, 120, '#40e0a0', .35]], 'Dark Mode': [[450, 500, 330, '#f04058', .6], [450, 200, 330, '#a080f0', .5]], Motherboard: [[450, 230, 190, '#70f0b0', .8], [450, 520, 300, '#ffc040', .7]],
  'Merge Conflict': [[200, 200, 260, '#50e0b0', .5], [700, 200, 260, '#f06090', .5]], 'Night Deploy': [[450, 50, 120, '#ff5040', .6], [158, 434, 70, '#70b0ff', .6], [748, 434, 70, '#70b0ff', .6], [160, 230, 70, '#70b0ff', .5], [738, 230, 70, '#70b0ff', .5]],
};
export const SOFT_LAMPS: Record<string, P[]> = { 'Server Room': [[90, 262], [810, 262]], 'Dark Mode': [], Motherboard: [], 'Merge Conflict': [], 'Night Deploy': [[60, 387], [180, 387], [720, 387], [840, 387], [60, 282], [840, 282], [180, 177], [320, 177], [580, 177], [720, 177]] };
export const SOFT_MOVERS = { Motherboard: [{ x: 450, y: 230, spin: 5, art: fan }] };
export const SOFT_LOOKS = {
  rack: { main: '#2a90c8', hi: '#a8f0ff', lo: '#144a6a', rope: '#8fb0d0' }, code: { main: '#d8dee9', hi: '#ffffff', lo: '#8f9cc8', rope: '#5a6488' }, chip: { main: '#c89a2c', hi: '#fff0a0', lo: '#7a5a14', rope: '#ffe27a', two: true }, branch: { main: '#f4e07a', hi: '#ffffff', lo: '#a08a2c', rope: '#f4e07a' }, office: { main: '#5a6a88', hi: '#d0e0f8', lo: '#2e3850', rope: '#c8d4e8', two: true },
};
