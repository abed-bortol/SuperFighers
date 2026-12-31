// Abed. He is not drawn in code like the others: every picture is cut out of the original drawing,
// and movements that are not in it are put together from pieces of those pictures.
import picture from './abed.webp?inline';
import { ANIM } from './fighters.ts';

/** For each look and picture: x, y, width and height in the file, the middle of the body, and where the head starts. */
const META: Record<string, Record<string, number[]>> = {
  Hero: { stand: [0, 0, 60, 107, 28, -1, 1], fight: [150, 0, 66, 103, 31, 0, 0], back: [300, 0, 56, 103, 29, 0, 0], run: [450, 0, 74, 101, 41, 14, 0], punch: [600, 0, 92, 100, 41, 11, 0], kick: [750, 0, 91, 106, 36, 2, 0], jump: [900, 0, 68, 103, 28, 0, -1], dive: [1050, 0, 108, 36, 53, 0, 0], aim: [1200, 0, 81, 102, 30, -2, 0], low: [1350, 0, 69, 97, 35, 9, 0] },
  Dark: { stand: [0, 150, 66, 108, 33, 4, 2], fight: [150, 150, 68, 103, 32, 0, 0], back: [300, 150, 60, 108, 28, 0, 0], run: [450, 150, 77, 105, 42, 15, 1], punch: [600, 150, 93, 103, 42, 11, 0], kick: [750, 150, 93, 109, 35, 2, 0], jump: [900, 150, 70, 103, 27, -3, -2], dive: [1050, 150, 107, 40, 53, 0, 0], aim: [1200, 150, 81, 103, 31, -2, 0], low: [1350, 150, 69, 101, 35, 8, 1] },
  Ultra: { stand: [0, 300, 64, 108, 30, -1, 2], fight: [150, 300, 67, 104, 32, 0, 0], back: [300, 300, 62, 108, 30, 0, 0], run: [450, 300, 81, 104, 46, 18, 0], punch: [600, 300, 94, 104, 43, 11, 0], kick: [750, 300, 94, 108, 37, 0, 0], jump: [900, 300, 69, 102, 29, -1, -1], dive: [1050, 300, 112, 42, 56, 0, 0], aim: [1200, 300, 81, 104, 31, -4, 0], low: [1350, 300, 69, 99, 36, 7, 2] },
  Fire: { stand: [0, 450, 71, 109, 36, 6, 2], fight: [150, 450, 70, 104, 32, 0, 0], back: [300, 450, 67, 109, 34, 0, 0], run: [450, 450, 77, 105, 42, 14, 1], punch: [600, 450, 92, 101, 40, 8, 0], kick: [750, 450, 91, 111, 34, -3, 2], jump: [900, 450, 71, 106, 30, -3, -2], dive: [1050, 450, 107, 42, 51, 0, 0], aim: [1200, 450, 81, 102, 30, -4, -1], low: [1350, 450, 70, 101, 36, 7, 2] },
  Ice: { stand: [0, 600, 67, 111, 31, 2, 2], fight: [150, 600, 71, 106, 33, 0, 0], back: [300, 600, 64, 110, 29, 0, 0], run: [450, 600, 78, 107, 43, 14, 1], punch: [600, 600, 94, 105, 41, 8, 0], kick: [750, 600, 92, 113, 37, 2, 1], jump: [900, 600, 68, 105, 27, -3, 0], dive: [1050, 600, 114, 41, 56, 0, 0], aim: [1200, 600, 78, 106, 30, -4, 0], low: [1350, 600, 70, 100, 36, 9, 1] },
  Shadow: { stand: [0, 750, 66, 109, 33, 4, 1], fight: [150, 750, 70, 106, 32, 0, 0], back: [300, 750, 64, 109, 31, 0, 0], run: [450, 750, 75, 106, 41, 13, 0], punch: [600, 750, 91, 103, 40, 10, 0], kick: [750, 750, 92, 110, 35, 1, 1], jump: [900, 750, 70, 106, 29, 0, 1], dive: [1050, 750, 112, 43, 54, 0, 0], aim: [1200, 750, 81, 105, 30, -3, -1], low: [1350, 750, 70, 101, 36, 9, 0] },
};
export const LOOKS = Object.keys(META);
const sheet = typeof Image === 'function' ? new Image() : undefined as unknown as HTMLImageElement; // tests have no pictures
if (sheet) { sheet.src = picture; await sheet.decode(); }
/** Picture dots for each dot of the game. */
export const FINE = 3;
type Pose = (typeof ANIM)[string][number]; type Box4 = [number, number, number, number]; type V = [number, number];
const names = new Map<Pose, [string, number]>(), D = Math.PI / 180;

/** One frame, `size` game dots wide, with the feet at (fx, fy). Everything is moved or turned pieces of the drawings.
 *  Places in a drawing are counted from its head, so they mean the same in all of them. */
export function abed(look: string, p: Pose, bleeding: boolean, size: number, fx: number, fy: number, z = 1) {
  if (!names.size) for (const [k, ps] of Object.entries(ANIM)) ps.forEach((q, n) => { if (!names.has(q)) names.set(q, [k, n]); });
  const [anim, n] = names.get(p) ?? ['idle', 0], M = META[look];
  const cv = document.createElement('canvas'); cv.width = cv.height = size * z; const g = cv.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.scale(z / FINE, z / FINE); g.translate(fx * FINE, fy * FINE);
  /** A piece of drawing `pic`: the part `b`, with its point `at` put at `to`, turned by `turn` degrees. */
  const put = (pic: string, b: Box4, at: V, to: V, turn = 0, flip = 1) => {
    const [X, Y, w, h, , hx, hy] = M[pic], x0 = Math.max(0, b[0] + hx), y0 = Math.max(0, b[1] + hy), x1 = Math.min(w, b[2] + hx), y1 = Math.min(h, b[3] + hy); if (x1 <= x0 || y1 <= y0) return;
    g.save(); g.translate(to[0], to[1]); g.rotate(turn * D); g.scale(flip, 1); g.drawImage(sheet, X + x0, Y + y0, x1 - x0, y1 - y0, x0 - hx - at[0], y0 - hy - at[1], x1 - x0, y1 - y0); g.restore();
  };
  const around = (x: number, y: number, turn: number, f: () => void) => { g.save(); g.translate(x, y); g.rotate(turn * D); g.translate(-x, -y); f(); g.restore(); };
  /** A whole drawing, as it is. */
  const whole = (pic: string, dy = 0, flip = 1) => { const [X, Y, w, h, mid, hx, hy] = M[pic]; g.save(); g.scale(flip, 1); g.drawImage(sheet, X, Y, w, h, -mid, dy - h, w, h); if (bleeding && pic !== 'low' && pic !== 'back' && pic !== 'dive') put('low', [6, 24, 52, 46], [0, 0], [hx - mid, dy - h + hy]); g.restore(); };

  const LEGS = { low: { b: [-14, 71, 48, 120], at: [21, 71] }, aim: { b: [-3, 69, 51, 120], at: [27, 69] }, run: { b: [-18, 69, 50, 120], at: [25, 69] }, jump: { b: [9, 67, 46, 120], at: [26, 67] } } as unknown as Record<string, { b: Box4; at: V }>;
  const hip = (l: string) => { const [, , , h, , , hy] = M[l]; return -(h - hy - LEGS[l].at[1]); };
  const legs = (l: string, x = 0, y = 0) => put(l, LEGS[l].b, LEGS[l].at, [x, hip(l) + y]);
  const head = (x: number, y: number, turn = 0) => { const pic = bleeding ? 'low' : 'fight'; put(pic, [-3, 43, 49, 48], [28, 47], [x, y], turn); put(pic, [-3, -4, 63, 43], [28, 47], [x, y], turn); };
  /** The body without its front arm, and the front arm: straight ahead at 0 degrees, up at 90. `far`: how much of the sleeve shows. */
  const core = (x: number, y: number, low = false) => { if (!low) put('punch', [-6, 70, 15, 79], [27, 69], [x, y]); put('punch', [low ? 9 : -6, 45, 43, 70], [27, 69], [x, y]); };
  const arm = (x: number, y: number, up: number, from = 45) => put('punch', [from, 36, 90, 62], [from + 2, 49], [x, y], -up);
  const chest = (pic: string, x: number, y: number) => put(pic, [pic === 'run' ? 6 : -16, 45, 72, 70], [pic === 'run' ? 24 : 27, 69], [x, y]);

  /** Legs, body and head, one on the other. `lean` turns everything above the hips. */
  const stand = (l: string, up: () => void, lean = 0, dy = 0) => { legs(l, 0, dy); g.save(); g.translate(0, hip(l) + dy); g.rotate(lean * D); up(); g.restore(); };
  const upper = (a?: number, b?: number, from = 45) => () => { if (b !== undefined) arm(-6, -19, b, from); core(0, 1); head(1, -21); if (a !== undefined) arm(11, -19, a, from); };
  /** Both arms overhead, behind the head. */
  const raised = () => { arm(-11, -36, 96); arm(19, -36, 84); core(0, 1); head(1, -21); };
  const steps = (k: number, lean: number, up: (k: number) => void) => { const l = ['low', 'aim', 'jump', 'run'][k % 4], dy = [0, 0, -2, -3][k % 4]; stand(l, () => up(k), lean, dy); };
  const running = (k: number) => { if (k < 4) { chest('run', 0, 1); head(1, -21); } else { chest('fight', 0, 1); head(1, -21); } };
  /** Knees bent: feet and shins, the body pushed down on them. */
  const crouch = (l: string, a?: number, b?: number, from = 45) => { put(l, [LEGS[l].b[0], 82, LEGS[l].b[2], 120], [LEGS[l].at[0], 82], [-2, -(M[l][3] - M[l][6] - 82)]); if (b !== undefined) arm(-4, -30, b, from); core(-2, -9, true); head(1, -27); if (a !== undefined) arm(9, -28, a, from); };
  const ball = (turn: number) => around(0, -29, turn, () => { put('low', [-14, 80, 48, 120], [21, 80], [-1, -(M.low[3] - M.low[6] - 80)]); core(-3, -8, true); head(-2, -13); });
  const flat = (turn = 0, lift = 0, flip = 1) => around(0, -20, turn, () => whole('dive', lift, flip));

  const deg = (n: number) => n * 15 - 90, long = anim.endsWith('Long'); // aiming goes from straight down to straight up
  switch (anim) {
    case 'idle': if (n < 2) whole('stand'); else { const [X, Y, w, h, mid] = M.stand; g.drawImage(sheet, X, Y + 74, w, h - 74, -mid, 74 - h, w, h - 74); g.drawImage(sheet, X, Y, w, 74, -mid, 2.6 - h, w, 74); if (bleeding) put('low', [6, 24, 52, 46], [0, 0], [M.stand[5] - mid, 2.6 - h + M.stand[6]]); } break;
    case 'guard': whole('fight'); break;
    case 'run': if (n === 3) whole('run'); else steps(n, 0, running); break;
    case 'sprint': steps(n, 9, running); break;
    case 'jump': whole('jump'); break;
    case 'fall': stand('jump', upper(62, 118)); break;
    case 'falling': { const [t, a, b] = [[-12, 50, 150], [-17, 80, 110], [-21, 25, 165], [-17, 65, 130]][n]; around(0, -40, t, () => stand(n % 2 ? 'run' : 'jump', upper(a, b))); break; }
    case 'crouch': crouch('low', -14); break;
    case 'sneak': crouch(n ? 'aim' : 'low', -14); break;
    case 'strike0': if (n === 1) whole('punch'); else whole('fight'); break;
    case 'strike1': if (n === 1) around(0, 0, 4, () => whole('punch')); else if (n) stand('low', upper(-10)); else whole('fight'); break;
    case 'strike2': if (n === 1) whole('kick'); else stand(n ? 'aim' : 'jump', () => { chest('fight', 0, 1); head(1, -21); }, n ? 0 : -6); break;
    case 'strike3': if (n) around(0, -45, -14, () => whole('kick', -6)); else whole('jump'); break;
    case 'strike4': stand('low', upper(8, 24), 12); break;
    case 'grab': stand('low', upper(4, 22), 6); break;
    case 'block': stand('aim', upper(66, 48, 56), -4); break;
    case 'hold': stand('aim', raised); break;
    case 'holdWalk': steps(n, 0, raised); break;
    case 'toss': stand('aim', upper(-8, 146), -6); break;
    case 'hurt': stand('low', upper(-38, 200, 52), -14); break;
    case 'stagger': crouch('low', -62, 236); break;
    case 'aim': case 'aimLong': stand('aim', () => { if (long) arm(3, -14, deg(n)); core(0, 1); head(1, -21, n > 9 ? -7 : n < 3 ? 6 : 0); arm(long ? 4 : 5, -14, deg(n), 56); }); break;
    case 'aimLow': case 'aimLowLong': crouch('low'); if (long) arm(3, -25, deg(n)); arm(5, -25, deg(n), 56); break;
    case 'roll': case 'tumble': ball(n * 90); break;
    case 'spin': around(0, -30, -45 * n, () => { legs('jump', -2, -4); upper(-30, 214, 54); g.translate(0, hip('jump') - 4); upper(-30, 214, 54)(); }); break;
    case 'dive': flat(-35 + n * 7.5); break;
    case 'held': flat(0, 0, n ? -1 : 1); break;
    case 'carried': case 'down': case 'ko': case 'slide': flat(); break;
    case 'climb': whole('back', 0, n ? -1 : 1); break;
    case 'climbAim': whole('back'); arm(12, -47, deg(n), 56); break;
    default: whole('fight');
  }
  return cv;
}
