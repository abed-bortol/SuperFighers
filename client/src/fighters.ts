// Pixel fighters, drawn in code. Every frame is built from a small skeleton,
// so all crew members share one set of animations.
import { FINE, abed } from './abed.ts';
import { joint } from './optics.ts';
export interface Crew { name: string; role: string; colors: Record<string, string>; coat: 'long' | 'short' | 'cape'; head: string[]; back: string[];
  /** Where the top left of the two heads goes, for heads wider or taller than usual. */
  headAt?: V; backAt?: V;
  /** Lit from the front and above, part by part. */ rich?: boolean;
  /** With a tuft of mane at the end; out of sight when lying on it. */ tail?: boolean;
  /** A long cape with a torn, bright hem. */ torn?: boolean;
  /** The color of the light around the fighter, and of the line a kick leaves. */ glow?: string;
  /** Comes from pictures instead: which look (see abed.ts). */ art?: string }
/** Heads that stand out above the usual height. */
export const isTall = (c: Crew) => !!c.art || (c.headAt?.[1] ?? 0) <= -12;
/** How many picture dots a fighter has for each dot of the game, along one side. */
export const dots = (c: Crew) => c.art ? FINE : 1;
/** A small picture of the face. */
export function facePicture(c: Crew, p: Pose, bleeding = false) {
  if (c.art) return abed(c.art, ANIM.idle[0], bleeding, 24, 10.5, 36, FINE).toDataURL();
  const [x, y, size] = isTall(c) ? [14, 4, 22] : [14, p === ANIM.guard[0] ? 10 : 12, 20], cv = document.createElement('canvas'); cv.width = cv.height = size;
  cv.getContext('2d')!.drawImage(drawFrame(c, p, false, bleeding), -x, -y); return cv.toDataURL();
}

const SKINS = { light: ['#f0b98d', '#c98662'], tan: ['#c98a5b', '#9c6240'], dark: ['#8a5636', '#643a25'] };
const pal = (skin: keyof typeof SKINS, c: Record<string, string>) => ({ s: SKINS[skin][0], d: SKINS[skin][1], e: '#10181c', ...c });

// Colors: s d skin, e eyes, c C coat, p P legs, t trim. Optional: a A arms, w W forearms, r R a cloak on the back, v V gloves, x X shoes, z sole. The rest is up to each head
export const CREW: Crew[] = [
  { name: 'Marlow', role: 'Skipper', coat: 'long',
    colors: pal('light', { h: '#ffc62e', H: '#d08a14', c: '#ffc62e', C: '#d08a14', t: '#fff0c2', p: '#2f4a5a', P: '#213642', b: '#3a2a22' }),
    head: ['..hhhhh...', '.hhhhhhh..', 'hhhhhhhhh.', 'hhhHsssss.', 'hhHssesse.', 'hhHssesse.', 'hhHssssss.', 'HHHhsdds..', '.HHhhh....'],
    back: ['...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.hhhhhhhh.', '.hhhHHhhh.', '.hhhHHhhh.', '.HhhhhhhH.', '..HhhhhH..', '...HHHH...'] },
  { name: 'Brine', role: 'Deep diver', coat: 'short',
    colors: pal('dark', { h: '#e0803a', H: '#a34f24', c: '#b8452f', C: '#7f2b22', t: '#ffd48a', g: '#7fe3e0', G: '#d9fffb', p: '#7f2b22', P: '#5c1f1b' }),
    head: ['..hhhhhh..', '.hhhhhhhh.', 'hhhhhttttt', 'hhhhtgGggt', 'hhhhtGgggt', 'hhhhtggggt', 'HhhhhttttH', '.HHHhhhHH.', '..tttttt..'],
    back: ['..hhhhhh..', '.hhhhhhhh.', 'hhhhhhhhhh', 'hhhhhhhhhh', 'hthhhhhhth', 'hhhhhhhhhh', 'HhhhhhhhhH', '.HHhhhhHH.', '..tttttt..'] },
  { name: 'Sparks', role: 'Welder', coat: 'short',
    colors: pal('tan', { h: '#8fa3a8', H: '#5a6c72', b: '#e2476b', c: '#2fa79b', C: '#1c746e', t: '#b8c7c9', g: '#ffe27a', p: '#1c746e', P: '#13544f' }),
    head: ['..bbbbb...', '.bbbbbbb..', '.bbhhhhhh.', '.sbhhhhhh.', '.sshgggggh', '.sshgggggh', '..dhhhhhh.', '..dHhhhhH.', '...HHHHH..'],
    back: ['..bbbbbb..', '.bbbbbbbb.', '.bbbbbbbb.', '.HHHHHHHH.', '.sssbbsss.', '.sssbbsss.', '.sssbsbss.', '..dssssd..', '...dddd...'] },
  { name: 'Old Gull', role: 'Bosun', coat: 'short',
    colors: pal('light', { h: '#d9483b', H: '#9c2c28', b: '#e9eef0', c: '#e9e6da', C: '#b3b2a8', t: '#2c5f8f', p: '#27394f', P: '#1a2738' }),
    head: ['...hhhhh..', '..hhhhhhh.', '..HHHHHHH.', '..bssssss.', '..bssesse.', '..bbssesse', '..bbbbbbb.', '..bbbbbbb.', '...bbbbb..'],
    back: ['...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.HHHHHHHH.', '.bbbbbbbb.', '.sbbbbbbs.', '.sbbbbbbs.', '..dssssd..', '...dssd...'] },
  { name: 'Kelp', role: 'Net runner', coat: 'cape',
    colors: pal('dark', { b: '#241a1f', t: '#ff9d3b', c: '#55a84a', C: '#357336', p: '#5a4636', P: '#3f3026' }),
    head: ['..bbbbbb..', '.bbbbbbbb.', '.tttttttt.', '.bbssssss.', 'bbbssesse.', 'bb.ssesse.', 'bb.ssssss.', 'bb..sdds..', 'tt........'],
    back: ['..bbbbbb..', '.bbbbbbbb.', '.tttttttt.', '.bbbbbbbb.', '.bbbbbbbb.', '.bbbbbbbb.', '..bbbbbb..', '...bbbb...', '....bb....', '....bb....', '....bb....', '....tt....'] },
  { name: 'Rivet', role: 'Crane boss', coat: 'long',
    colors: pal('tan', { h: '#f4f1e4', H: '#b9b7aa', c: '#ff7a2f', C: '#bf4d17', t: '#f6ff8f', g: '#54c8e8', p: '#3a3f4a', P: '#282c35', b: '#5a2f1c' }),
    head: ['...hhhhh..', '..hhthhhh.', '.hhhthhhh.', '.HHHHHHHHH', '..btttttt.', '..bsggsgg.', '..bssssss.', '..dssdds..', '...dsss...'],
    back: ['...hhhh...', '..hhtthh..', '.hhhtthhh.', '.hhhtthhh.', 'HHHHHHHHHH', '.tttttttt.', '.bbbbbbbb.', '..bssssb..', '...dssd...'] },
  { name: 'Aicha', role: 'Stunt pilot', coat: 'short', headAt: [-9, -9], backAt: [-7, -9],
    colors: pal('light', { s: '#ffdcc4', d: '#e0a48c', e: '#3f94ea', k: '#1c2140', h: '#f8d25c', H: '#c8922c', r: '#d8344a', q: '#f7a3ac', c: '#33407f', C: '#222b5a', t: '#ffcf4a', p: '#33407f', P: '#222b5a', x: '#d8344a', X: '#96233a', v: '#d8344a', V: '#96233a', z: '#f6e3c4' }),
    head: ['.....hhhhhh...', '..hhhhhhhhhhh.', '.hhrhhhhhhhhhh', 'hhHrhhhhhsshhh', 'hh..hhsssssshh', 'hh..hsskssksh.', 'hH..hssessesh.', 'hh..Hsqssssqs.', 'hH...ssssrss..', '.hH...dsss....', '..h...........'],
    back: ['....hhhhhh....', '...hhhhhhhh...', '...hhhhhhhh...', '...hhhrrhhh...', '...hhHhhHhh...', '...hhHhhHhh...', '...HhHhhHhH...', '....sHhhHs....', '.....HhhH.....', '.....HhhH.....', '......hh......', '......hH......'] },
  { name: 'Wissam', role: 'Deck robot', coat: 'short', headAt: [-8, -9], backAt: [-5, -9],
    colors: pal('light', { s: '#e6eaf5', d: '#2f9d90', e: '#4fe0c8', k: '#141625', y: '#ffc268', o: '#f2a03a', O: '#b8702a', w: '#dfe0f0', W: '#a3a4c0', c: '#4fd6c2', C: '#2f9d90', t: '#a4f5e6', a: '#4a4b5e', A: '#34354a', p: '#5b5c70', P: '#3d3e52', x: '#f6f6fc', X: '#b9bacb', z: '#f2a03a' }),
    head: ['....yyyyyyyy.', '...oooooooooo', 'oooooooooooo.', '.OOOOOOOOOOO.', '...wwwwwwwwww', '...wkkkkkkkkw', '...wkeekkeekw', '...wkeekkeekw', '...WkkkkkkkkW', '....WWWWWWWW.'],
    back: ['.yyyyyyyy.', 'oooooooooo', 'oooooooooo', 'OOOOOOOOOO', '.OOOOOOOO.', 'wwwwwwwwww', 'wwwwwwwwww', 'wwwwwwwwww', 'WwwwwwwwwW', '.WWWWWWWW.'] },
  { name: 'Boris', role: 'Dock guard', coat: 'short',
    colors: pal('light', { b: '#4a3a34', B: '#32262a', k: '#2a1f22', m: '#5a443a', c: '#2f8f3c', C: '#1f6630', t: '#ffb02e', j: '#1d4430', J: '#16341f', v: '#2b2f36', V: '#1c1f25', p: '#33363f', P: '#23252c' }),
    head: ['...bbbbb..', '..bbbbbbb.', '.bbbbbbbbs', '.bBsssssss', '.Bsskkkkkk', '.sdsssesse', '..sssssssd', '..dsmmmmmm', '...dsssss.'],
    back: ['...bbbb...', '..bbbbbb..', '.bbbbbbbb.', '.bbbbbbbb.', '.BbbbbbbB.', 'sBBBBBBBBs', '.ssssssss.', '..ssssss..', '..dssssd..'] },
  { name: 'Thor Wissam', role: 'Thunder warrior', coat: 'short',
    colors: pal('light', { h: '#6b4a30', H: '#46301f', m: '#59402b', l: '#f7cfa8', c: '#39414f', C: '#232935', t: '#c99a45', u: '#8ff0ff', a: '#f0b98d', A: '#c98662', w: '#2a2f3b', W: '#1c2029', r: '#c8283a', R: '#861a2b', p: '#2c323e', P: '#1d212a', x: '#4a3a30', X: '#30251f' }),
    head: ['..hhhhhh..', '.hhhhhhhhh', '.hHhhhhhhh', '.HHhssssl.', '.HHsssess.', '.Hdsssess.', '..msssssl.', '..mmmmmmm.', '...mmmmm..'],
    back: ['...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.hhhhhhhh.', '.HhhhhhhH.', '.sHHhhHHs.', '.sHHHHHHs.', '..dssssd..', '...dssd...'] },
  { name: 'Scorpion', role: 'Fire ninja', coat: 'long', headAt: [-5, -10], backAt: [-5, -10],
    colors: pal('tan', { h: '#33292e', H: '#1c1519', k: '#0c0809', K: '#3c3226', g: '#d8941c', e: '#fff27a', d: '#5a3a12', m: '#d6d0bd', M: '#8d8673', c: '#f2b51c', C: '#b87d12', t: '#1d1614', q: '#b3281f', Q: '#7a1814', a: '#3a2b28', A: '#261b1a', w: '#ff8a2a', W: '#c9481a', v: '#ffc04a', V: '#e0701f', p: '#33292b', P: '#231b1e', n: '#a8743a', N: '#744c22', x: '#3a2a24', X: '#251a17', z: '#15100f' }),
    head: ['...hh.....', '..hhhhhh..', '.hhhhhhhh.', '.hhhhhhhgg', '.hhhhggkkk', '.hhhgkekek', '.hhhgkkkkk', '.hhhgmmmmm', '.hhhgmKmKm', '.hhhhgmmm.', 'hhhhhhg...'],
    back: ['....hh....', '...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.hhhHHhhh.', '.hhhHHhhh.', '.hhhHHhhh.', '.hhhHHhhh.', '.HhhhhhhH.', '.hHhhhhHh.', 'hhhhhhhhhh'] },
  { name: 'Tomy', role: 'King of the storm', coat: 'long', rich: true, tail: true, glow: '#ffc83a', headAt: [-10, -16], backAt: [-10, -16],
    colors: { s: '#eeb04e', d: '#bd7a2c', l: '#ffe6b8', q: '#7a3a2a', k: '#6b3a1c', y: '#ffffff', e: '#2a160c', m: '#6b2a1e', h: '#8a4318', H: '#5c2a10', j: '#b8642a', g: '#ffd23a', G: '#d3322f', c: '#7d1f2b', C: '#561420', t: '#ffd23a', a: '#eeb04e', A: '#bd7a2c', W: '#bd7a2c', v: '#eeb04e', V: '#bd7a2c', p: '#f3e6c8', P: '#cdbb94', x: '#ffd23a', X: '#c9982a', z: '#a8741f', r: '#b92336', R: '#7e1424' },
    head: ['.......gs...g...g.', '......sggs.gggssgg', '....hhsggggggggggg', '...hhjhgGggGggGggG', '..hjHhHhhjhHjhh...', '..hhjhjhHsssssss..', '.hjHhjhHsssssssss.', 'HHhhjHjhsskksskks.', 'HjjHHhjhssyessyes.', 'HHhhhhhjsssssslqqq', 'HHjjjhhjsssllllqql', 'HhhHHhHhsslllllmll', 'HHjhhjhhdsllmmmlm.', '.HhHjhjHHdllyllll.', '..HjhHhjHhllllll..', '..HHHjHhHhjdlll...', '...HHhHhHhHhHH....', '....HHHhHHHHH.....', '.......HHH........'],
    back: ['....gss..g..sg....', '....ggsdgggdsgg...', '....ggggggggggg...', '...hggGggGggGgg...', '..hjHhHhhjhHhHhh..', '..hhjhjhHjjhHhjHh.', '.hjHhjhHHHHjhjHhh.', 'HHhhjHjhjHhhHhjHH.', 'HjjHHhjhHhhHjHhhhH', 'HHhhhhhjHHHhjjjHHH', 'HHjjjhhjHhhjjhhhhH', 'HhhHHhHhjhHHhhHHHH', 'HHjhhjhhhHjHhHjhH.', '.HhHjhjHHHhhHhhHH.', '..HjhHhjHhhHhHjhH.', '..HHHjHhHhjhjhHH..', '...HHhHhHhHhHHH...', '....HHHhHHHHHH....', '.......HHH........'] },
  { name: 'Samar', role: 'Dusk warden', coat: 'short', rich: true, torn: true, headAt: [-6, -12], backAt: [-6, -12],
    colors: { s: '#3a4166', d: '#0d0f1c', h: '#2f3a70', H: '#1f264c', j: '#47549a', g: '#d9a45c', k: '#0d0f1c', e: '#ffffff', m: '#3d3672', M: '#292450', u: '#533a88', U: '#38265f', i: '#6f52ae', c: '#3a4368', C: '#272d4a', t: '#e0a34a', T: '#fff0c8', b: '#c98a6a', a: '#39426c', A: '#272d4c', w: '#949db2', W: '#6b7389', v: '#343c5e', V: '#262c47', p: '#414b74', P: '#2d3454', n: '#66708f', N: '#4a526d', x: '#574c5e', X: '#40384a', z: '#231f2c', r: '#30356f', R: '#20244f' },
    head: ['.hh......hh..', '.hgh....hgh..', '.hgghhhhggh..', '..hjjhhhhggg.', '..hjhhhhggkkg', '.hhjhhhggkkkk', '.hhhhhhgkkkkk', '.hhhhhhgeekee', '.HhhhhhgmmmmM', '.HHhhhHggmmmM', '..HHHHHhgmmM.', '.uuiiiuuuuuu.', 'uuuuuiiiuuuuU', '.UUuuuuuuUUU.', '......UuuU...'],
    back: ['.hh.......hh.', '.hhh.....hhh.', '.hhhhhhhhhhh.', '..hhhjjhhhh..', '.hhhjhhhhhhh.', '.hhhjhhhhhhh.', '.hhhhhhhhhhh.', '.hhhhhhhhhHh.', '.HhhhhhhhhHh.', '.HHhhhhhhHHh.', '..HHHHHHHHH..', '.uuiiiuuuuuu.', 'uuuuuiiuuuuuu', 'UuuuuuuuuuuuU', '.UUuuuuuuuUU.'] },
  ...['Hero', 'Dark', 'Ultra', 'Fire', 'Ice', 'Shadow'].map((art): Crew => ({ name: 'Abed ' + art, role: 'Captain', coat: 'short', colors: {}, head: [], back: [], art })),
];

/** Below this much health a fighter bleeds a little from the face. */
export const BLEEDS = 25;
/** Where: a cut and a trickle on the head seen from the side. Column, row, and 1 for the darker red. */
export const CUTS: Record<string, [number, number, 0 | 1][]> = {
  'Marlow': [[4, 3, 0], [4, 4, 0], [4, 5, 1], [4, 6, 0], [7, 6, 1]],
  'Brine': [[6, 3, 0], [5, 4, 0], [6, 4, 1], [5, 5, 0], [6, 6, 1]],
  'Sparks': [[2, 3, 0], [2, 4, 0], [2, 5, 1], [2, 6, 0], [4, 5, 1]],
  'Old Gull': [[4, 3, 0], [4, 4, 0], [4, 5, 1], [4, 6, 0], [4, 7, 1]],
  'Kelp': [[4, 3, 0], [4, 4, 0], [4, 5, 1], [4, 6, 0], [7, 6, 1]],
  'Rivet': [[3, 5, 0], [3, 6, 0], [4, 6, 1], [4, 7, 0], [7, 6, 1]],
  'Aicha': [[6, 4, 0], [6, 5, 0], [6, 6, 1], [5, 7, 0], [9, 7, 1]],
  'Wissam': [[4, 4, 0], [4, 5, 0], [4, 6, 1], [4, 7, 0], [10, 8, 1]],
  'Boris': [[4, 3, 0], [4, 4, 0], [4, 5, 1], [4, 6, 0], [7, 6, 1]],
  'Thor Wissam': [[4, 3, 0], [4, 4, 0], [4, 5, 1], [4, 6, 0], [7, 6, 1]],
  'Scorpion': [[3, 4, 0], [3, 5, 0], [4, 6, 1], [5, 7, 0], [5, 8, 0], [8, 9, 1]],
  'Tomy': [[9, 6, 0], [9, 7, 0], [9, 8, 0], [10, 10, 1], [14, 12, 0]],
  'Samar': [[8, 8, 0], [9, 8, 0], [9, 9, 0], [10, 9, 1], [6, 5, 0], [6, 6, 1]],
};

type V = [number, number];
interface Pose { hip: V; chest: V; head: V; hands: [V, V]; feet: [V, V]; knees?: [V, V]; spin?: 0 | 1 | 2 | 3; pivot?: number; blink?: boolean; back?: boolean; tilt?: number; about?: number; /** How round the back is. */ bend?: number }

const base: Pose = { hip: [0, -9], chest: [0, -17], head: [1, -18], hands: [[5, -11], [-4, -10]], feet: [[3, 0], [-3, 0]] };
const pose = (p: Partial<Pose>): Pose => ({ ...base, ...p });
const lift = (p: Pose, dy: number): Pose => ({ ...p, hip: [p.hip[0], p.hip[1] + dy], chest: [p.chest[0], p.chest[1] + dy], head: [p.head[0], p.head[1] + dy], hands: p.hands.map(h => [h[0], h[1] + dy]) as [V, V] });

const runFrame = (i: number, lean = 0): Pose => {
  const a = i / 8 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), R = Math.round;
  const foot = (q: number): V => [R(Math.sin(q) * 7), -R(Math.max(0, Math.cos(q)) * 5)];
  const knee = (q: number): V => [R(Math.sin(q) * 4 + 2), -5 - R(Math.max(0, Math.cos(q)) * 2)];
  return lift(pose({ chest: [2 + lean, -17 + (lean >> 1)], head: [4 + lean + (lean >> 1), -18 + lean], feet: [foot(a), foot(a + Math.PI)], knees: [knee(a), knee(a + Math.PI)],
    hands: [[R(3 - s * 6), -13 + R(c)], [R(1 + s * 6), -12 - R(c)]] }), -R(Math.abs(c)));
};
const tuck: Pose = pose({ hip: [-2, -5], chest: [1, -10], head: [2, -9], hands: [[5, -4], [3, -3]], feet: [[4, -1], [1, 0]], knees: [[4, -6], [3, -5]], pivot: -7 });

/** Distance from the shoulder to the hand on the grip while aiming. */
export const AIM_HAND = 8;
/** Seen from behind on a ladder, the aiming arm starts this far to the side. */
export const PERCH = 4;
export const DIVE_TILTS = Array.from({ length: 11 }, (_, i) => -35 + i * 7.5);
export const ANIM: Record<string, Pose[]> = {
  idle: [base, base, lift(base, 1), lift(base, 1)],
  run: Array.from({ length: 8 }, (_, i) => runFrame(i)),
  sprint: Array.from({ length: 8 }, (_, i) => runFrame(i, 2)),
  crouch: [pose({ hip: [-2, -5], chest: [1, -10], head: [3, -8], hands: [[7, -6], [4, -5]], feet: [[4, 0], [-4, 0]], knees: [[4, -5], [0, -3]] })],
  sneak: [pose({ hip: [-2, -5], chest: [1, -10], head: [3, -8], hands: [[7, -6], [4, -5]], feet: [[6, 0], [-5, 0]], knees: [[4, -5], [0, -3]] }),
    pose({ hip: [-2, -5], chest: [1, -10], head: [3, -8], hands: [[6, -6], [5, -5]], feet: [[0, 0], [1, -1]], knees: [[3, -5], [3, -4]] })],
  jump: [pose({ hands: [[7, -20], [-6, -16]], feet: [[5, -4], [-4, 0]], knees: [[5, -8], [-1, -4]] })],
  fall: [pose({ hands: [[8, -21], [-8, -21]], feet: [[4, -1], [-5, -3]], knees: [[4, -6], [-1, -5]] })],
  // A dangerous fall: leaning back with arms and legs waving
  falling: ([
    [-12, [[9, -23], [-9, -13]], [[5, -2], [-5, -4]]], [-17, [[10, -17], [-8, -22]], [[6, -4], [-4, -1]]],
    [-21, [[8, -11], [-10, -18]], [[4, -5], [-6, -2]]], [-17, [[9, -18], [-7, -10]], [[6, -2], [-3, -5]]],
  ] as [number, [V, V], [V, V]][]).map(([tilt, hands, feet]) => pose({ tilt, hands, feet, head: [0, -18], knees: [[4, -7], [-3, -6]] })),
  // Strikes: wind up, hit, recover
  strike0: [pose({ hands: [[4, -16], [5, -14]], feet: [[4, 0], [-5, 0]] }), pose({ chest: [3, -17], head: [4, -18], hands: [[14, -17], [4, -13]], feet: [[7, 0], [-5, 0]], knees: [[6, -5], [-2, -4]] }), pose({ chest: [2, -17], head: [3, -18], hands: [[8, -15], [5, -13]], feet: [[6, 0], [-5, 0]] })],
  strike1: [pose({ chest: [1, -17], hands: [[7, -15], [-5, -14]], feet: [[5, 0], [-5, 0]] }), pose({ chest: [5, -16], head: [6, -17], hands: [[3, -12], [16, -17]], feet: [[8, 0], [-6, 0]], knees: [[7, -5], [-2, -4]] }), pose({ chest: [3, -16], head: [4, -17], hands: [[6, -13], [9, -15]], feet: [[7, 0], [-5, 0]] })],
  strike2: [pose({ chest: [-1, -17], head: [0, -18], hands: [[5, -15], [-6, -13]], feet: [[5, -6], [-2, 0]], knees: [[7, -11], [-1, -5]] }), pose({ chest: [-4, -16], head: [-4, -17], hands: [[2, -12], [-10, -15]], feet: [[17, -12], [-2, 0]], knees: [[8, -11], [-1, -5]] }), pose({ chest: [-1, -16], head: [0, -17], hands: [[4, -13], [-7, -13]], feet: [[8, -5], [-2, 0]], knees: [[7, -9], [-1, -5]] })],
  strike3: [pose({ hands: [[5, -20], [-7, -17]], feet: [[6, -5], [-1, -4]], knees: [[7, -9], [3, -7]] }), pose({ chest: [-3, -17], head: [-3, -18], hands: [[3, -21], [-9, -17]], feet: [[13, -4], [1, -4]], knees: [[6, -8], [4, -8]] })],
  strike4: [pose({ chest: [5, -15], head: [7, -15], hands: [[14, -14], [12, -18]], feet: [[8, 0], [-6, 0]], knees: [[7, -5], [-2, -4]] })],
  block: [pose({ chest: [-1, -16], head: [-2, -17], hands: [[7, -21], [6, -15]], feet: [[5, 0], [-6, 0]], knees: [[5, -5], [-4, -4]] })],
  grab: [pose({ chest: [4, -16], head: [5, -17], hands: [[13, -18], [12, -13]], feet: [[7, 0], [-5, 0]], knees: [[6, -5], [-2, -4]] })],
  // Someone lifted overhead: standing, walking, and the one up there kicking
  hold: [pose({ hands: [[6, -27], [-5, -27]], feet: [[5, 0], [-5, 0]], knees: [[4, -5], [-3, -4]] })],
  holdWalk: Array.from({ length: 8 }, (_, i) => ({ ...runFrame(i), hands: [[6, -27], [-5, -27]] as [V, V] })),
  held: [pose({ hands: [[8, -20], [-2, -23]], feet: [[6, -2], [-3, 0]], knees: [[6, -6], [-2, -4]], spin: 3, pivot: -13, blink: true }), pose({ hands: [[5, -24], [6, -14]], feet: [[2, 0], [4, -4]], knees: [[1, -5], [6, -7]], spin: 3, pivot: -13 })],
  hurt: [pose({ chest: [-3, -16], head: [-6, -16], hands: [[5, -11], [-10, -17]], feet: [[4, 0], [-4, 0]], knees: [[4, -5], [-2, -4]], blink: true })],
  // Aiming: one pose for every 15 degrees from straight down to straight up. Hands close, hands apart, then both crouched
  ...Object.fromEntries((['aim', 'aimLong', 'aimLow', 'aimLowLong'] as const).map((name, n) => [name, Array.from({ length: 13 }, (_, i) => {
    const low = n > 1, a = (i * 15 - 90) * Math.PI / 180, y = low ? -8 : -15, hand = (r: number): V => [Math.round(1 + Math.cos(a) * r), Math.round(y - Math.sin(a) * r)];
    const hands: [V, V] = [hand(AIM_HAND), hand(n % 2 ? AIM_HAND + 5 : AIM_HAND - 1)], look = i > 8 ? -1 : 0;
    return low ? pose({ hip: [-2, -5], chest: [0, -10], head: [1 + look, -9], hands, feet: [[4, 0], [-4, 0]], knees: [[4, -5], [0, -3]] })
      : pose({ hands, feet: [[5, 0], [-5, 0]], knees: [[5, -5], [-3, -4]], head: [1 + look, i < 4 ? -17 : -18] });
  })])),
  toss: [pose({ chest: [-1, -17], head: [0, -18], hands: [[-8, -20], [6, -16]], feet: [[6, 0], [-5, 0]], knees: [[5, -5], [-3, -4]] })],
  roll: [0, 1, 2, 3].map(s => ({ ...tuck, spin: s as 0 | 1 | 2 | 3 })),
  // One frame per body angle, from nose up to nose down
  dive: DIVE_TILTS.map(tilt => pose({ hands: [[3, -30], [-1, -29]], feet: [[1, 0], [-2, -1]], spin: 1, pivot: -13, tilt })),
  tumble: [0, 1, 2, 3].map(s => ({ ...tuck, spin: s as 0 | 1 | 2 | 3 })),
  // Taken along by someone's dive: hanging over their shoulder, face down, with a round back
  carried: [pose({ hip: [-1, -8], chest: [0, -15], head: [3, -15], hands: [[8, -14], [7, -17]], feet: [[5, -1], [3, 0]], knees: [[2, -4], [0, -4]], spin: 1, pivot: -13, bend: 2, blink: true })],
  // Knocked through the air: loosely curled, going head over heels
  spin: Array.from({ length: 8 }, (_, i) => pose({ hip: [-2, -6], chest: [1, -13], head: [3, -12], hands: [[7, -6], [5, -4]],
    feet: [[6, -1], [2, 0]], knees: [[6, -7], [4, -6]], tilt: -45 * i, about: 10, blink: true })),
  down: [pose({ hands: [[2, -23], [-4, -8]], feet: [[3, 0], [-3, 0]], spin: 3, pivot: -13, blink: true })],
  ko: [pose({ hands: [[5, -14], [-4, -8]], feet: [[2, 0], [-3, -1]], spin: 1, pivot: -13, blink: true })],
  slide: [pose({ hands: [[4, -29], [-4, -27]], feet: [[2, 0], [-4, -2]], spin: 1, pivot: -13 })],
  // Seen from behind, facing the ladder
  climb: [
    pose({ back: true, head: [0, -18], hands: [[5, -26], [-5, -19]], feet: [[3, 0], [-3, -5]], knees: [[3, -5], [-4, -8]] }),
    pose({ back: true, head: [0, -18], hands: [[5, -19], [-5, -26]], feet: [[3, -5], [-3, 0]], knees: [[4, -8], [-3, -5]] }),
  ],
  // Shooting from a ladder: one hand holds on, the other aims, in the same 13 angles
  climbAim: Array.from({ length: 13 }, (_, i) => { const a = (i * 15 - 90) * Math.PI / 180; return pose({ back: true, head: [0, -18], hands: [[Math.round(PERCH + Math.cos(a) * AIM_HAND), Math.round(-15 - Math.sin(a) * AIM_HAND)], [-5, -24]], feet: [[3, 0], [-3, -4]], knees: [[3, -5], [-4, -8]] }); }),
  stagger: [pose({ hip: [-1, -6], chest: [2, -11], head: [4, -9], hands: [[7, -1], [-5, -4]], feet: [[4, 0], [-5, 0]], knees: [[5, -5], [-1, -3]], blink: true })],
  guard: [pose({ chest: [1, -17], head: [2, -18], hands: [[9, -17], [7, -14]], feet: [[5, 0], [-5, 0]], knees: [[5, -5], [-3, -4]] })],
};

export const SIZE = 48;
const OX = 24, OY = 40, INK = '#0a1519';

/** Rotate the pixels before outlining, so angled bodies stay crisp. */
function tilted(grid: (string | undefined)[], deg: number, about: number) {
  const out: (string | undefined)[] = new Array(SIZE * SIZE), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cx = OX, cy = OY - about;
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    const dx = x - cx, dy = y - cy, X = Math.round(cx + dx * c + dy * s), Y = Math.round(cy - dx * s + dy * c);
    if (X >= 0 && X < SIZE && Y >= 0 && Y < SIZE) out[y * SIZE + x] = grid[Y * SIZE + X];
  }
  return out;
}

/** Poses in which the cloak hangs freely and is drawn as moving cloth instead. */
export const LOOSE = (p: Pose) => !p.back && !p.spin && !p.tilt;
/** Where a cloak is tied, from the feet. */
export const SHOULDER = (p: Pose): V => [p.chest[0], p.chest[1] + 1];
const shades = new Map<string, string>();
/** A color, lighter (by > 0) or darker. */
function tone(hex: string, by: number) {
  let t = shades.get(hex + by); if (t) return t;
  t = '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by)).toString(16).padStart(2, '0'); }).join('');
  shades.set(hex + by, t); return t;
}
/** Light around a finished frame, a curved line at the tip of a kick, and sparks at a fist. */
function shine(g: CanvasRenderingContext2D, color: string, p: Pose) {
  const on = g.getImageData(0, 0, SIZE, SIZE).data, full = (x: number, y: number) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && on[(y * SIZE + x) * 4 + 3] > 0;
  g.fillStyle = color;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (!full(x, y)) {
    const near = (d: number) => full(x - d, y) || full(x + d, y) || full(x, y - d) || full(x, y + d); g.globalAlpha = near(1) ? .45 : near(2) ? .18 : 0; if (g.globalAlpha) g.fillRect(x, y, 1, 1);
  }
  g.globalAlpha = .9;
  if (p === ANIM.strike2[1]) for (let a = -1; a < 1.05; a += .04) g.fillRect(Math.round(26 + Math.cos(a) * 18), Math.round(23 + Math.sin(a) * 17), Math.abs(a) < .6 ? 2 : 1, 1);
  if (p === ANIM.strike0[1] || p === ANIM.strike1[1]) for (const [x, y, w] of [[43, 13, 2], [44, 16, 1], [43, 23, 2], [41, 11, 1], [45, 21, 1]]) g.fillRect(x, y, w, 1);
  g.globalAlpha = 1;
}
/** `fine`: more dots, only for fighters who have them, see dots(). */
export function drawFrame(c: Crew, p: Pose, bare = false, bleeding = false, fine = 1): HTMLCanvasElement {
  if (c.art) return abed(c.art, p, bleeding, SIZE, OX, OY + 1, fine);
  const whole: (string | undefined)[] = new Array(SIZE * SIZE); let grid = whole;
  /** Draw one part of the body, then light its front and top edge and darken the back and bottom one. */
  const part = (draw: () => void) => {
    if (!c.rich) { draw(); return; }
    const layer: (string | undefined)[] = new Array(SIZE * SIZE); grid = layer; draw(); grid = whole;
    layer.forEach((col, i) => { if (col) whole[i] = !layer[i - 1] || !layer[i + SIZE] ? tone(col, -.24) : !layer[i - SIZE] || !layer[i + 1] ? tone(col, .24) : col; });
  };
  const put = (x: number, y: number, col?: string) => {
    if (!col) return;
    let X = Math.round(x), Y = Math.round(y);
    const pv = p.pivot ?? 0;
    for (let i = 0; i < (p.spin ?? 0); i++) { const ry = Y - pv; Y = X + pv; X = -ry; }
    // Horizontal poses rest on the ground instead of on their pivot.
    if ((p.spin === 1 || p.spin === 3) && pv === -13) Y += 8;
    if (X + OX >= 1 && X + OX < SIZE - 1 && Y + OY >= 1 && Y + OY < SIZE - 1) grid[(Y + OY) * SIZE + X + OX] = col;
  };
  const k = c.colors;
  const seg = (a: V, b: V, col: string, w: number) => {
    const n = Math.max(1, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    for (let i = 0; i <= n; i++) for (let u = 0; u < w; u++) for (let v = 0; v < w; v++)
      put(a[0] + (b[0] - a[0]) * i / n + u - (w >> 1), a[1] + (b[1] - a[1]) * i / n + v - (w >> 1), col);
  };
  const leg = (i: 0 | 1, col: string, boot: string) => {
    const f = p.feet[i], ankle: V = [f[0], f[1] - 2];
    const kn = p.knees?.[i] ?? joint([p.hip[0] + (i ? -1 : 1), p.hip[1]], ankle, 4, 4, -1);
    seg([p.hip[0] + (i ? -1 : 1), p.hip[1]], kn, col, 3); seg(kn, ankle, (i ? k.N : k.n) ?? col, 3);
    if (c.torn) for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) put(kn[0] + x, kn[1] + y - 1, k.t); // knee guard
    for (let x = -1; x < 4; x++) for (let y = -2; y < 0; y++) if (x < 3 || y === -1) put(f[0] + x - 1, f[1] + y + 1, y === -1 ? k.z ?? boot : boot);
  };
  // A cloak hangs from the shoulders and trails behind. Seen from behind it covers the body
  const cloak = () => {
    if (!k.r || (bare && LOOSE(p))) return; const top = p.chest[1] + 1, end = Math.min(-2, p.hip[1] + 6), n = Math.max(1, end - top), lean = Math.max(0, p.chest[0] - p.hip[0]);
    if (c.torn) {
      const long = Math.max(4, Math.min(-1, p.hip[1] + 8 - (p.back ? 0 : lean)) - top), wide = p.back ? 7 : 8 + lean * 2, notch = [0, 1, 3, 2]; // blown back when leaning into a run
      const deep = (x: number) => long - notch[Math.abs(x) % 4], left = (y: number) => Math.round(-4 - y / long * (wide - 4)), right = (y: number) => p.back ? -left(y) : 2;
      for (let y = 0; y <= long; y++) for (let x = left(y); x <= right(y); x++) if (y <= deep(x))
        put(p.chest[0] + (p.hip[0] - p.chest[0]) * Math.min(1, y / long * 1.4) + x, top + y, y > 3 && (y === deep(x) || x === left(y) || p.back && x === right(y)) ? k.t : Math.abs(x) % 4 === 3 ? k.R : k.r);
      return;
    }
    for (let y = 0; y <= n; y++) {
      const t = y / n, mid = p.chest[0] + (p.hip[0] - p.chest[0]) * Math.min(1, t * 1.4), from = p.back ? -4 - Math.round(t * 2) : Math.round(-4 - t * (4 + lean)), to = p.back ? 4 + Math.round(t * 2) : 1;
      for (let x = from; x <= to; x++) put(mid + x, top + y, x === from || (p.back ? x === to || (y > 2 && Math.abs(x) === 2) : y > 3 && x === from + 3) ? k.R : k.r);
    }
  };
  const arm = (i: 0 | 1, col: string, hand: string) => {
    const s: V = [p.chest[0] + (i ? -3 : 2), p.chest[1] + 2], h = p.hands[i];
    const el = joint(s, h, 3, 3, 1); // the elbow bends down and back, whatever the hand reaches for
    seg(s, el, col, 3); seg(el, h, (i ? k.W : k.w) ?? col, 3);
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) put(h[0] + x - 1, h[1] + y - 1, hand);
  };
  if (p.back) {
    for (const i of [0, 1] as const) part(() => {
      const side = i ? -1 : 1, s: V = [side * 4, p.chest[1] + 2], h = p.hands[i], el: V = [side * 6, (s[1] + h[1]) / 2 + 1], f = p.feet[i];
      seg(s, el, k.a ?? k.c, 3); seg(el, h, (i ? k.W ?? k.A ?? k.C : k.w ?? k.a ?? k.c), 3);
      for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) put(h[0] + x, h[1] + y, k.v ?? k.s);
      seg([side * 2, p.hip[1]], p.knees![i], i ? k.P : k.p, 3); seg(p.knees![i], [f[0], f[1] - 2], (i ? k.N : k.n) ?? (i ? k.P : k.p), 3);
      for (let x = -1; x < 2; x++) for (let y = -1; y < 1; y++) put(f[0] + x, f[1] + y, y ? k.x ?? '#2b211d' : k.z ?? '#1a1412');
    });
  } else { if (c.tail && !(p.spin === 3 && p.pivot === -13)) part(() => { const [x, y] = p.hip; seg([x - 4, y], [x - 9, y + 2], k.s, 2); seg([x - 9, y + 2], [x - 12, y - 3], k.s, 2); seg([x - 12, y - 4], [x - 13, y - 7], k.h, 3); put(x - 13, y - 9, k.j); }); cloak(); part(() => arm(1, k.A ?? k.C, k.V ?? k.d)); part(() => leg(1, k.P, k.X ?? '#1a1412')); part(() => leg(0, k.p, k.x ?? '#2b211d')); }
  // Coat, chest down past the hips
  const len = p.hip[1] - p.chest[1] + (c.coat === 'long' ? 4 : c.coat === 'cape' ? 2 : 1);
  part(() => { for (let y = 0; y <= len; y++) {
    const t = y / Math.max(1, len), cx = Math.round(p.chest[0] + (p.hip[0] - p.chest[0]) * Math.min(1, t) - (p.bend ?? 0) * Math.sin(Math.PI * t));
    const half = c.coat === 'cape' ? 4 + Math.round(t * 2) : y === 0 ? 3 : 4;
    for (let x = -half; x <= half; x++) {
      let col = p.back ? (Math.abs(x) === half || !x ? k.C : k.c) : x < -1 - Math.round(t) ? k.C : k.c;
      if (c.name === 'Old Gull' && y % 3 === 1) col = k.t;
      if (c.coat === 'long' && y === len - 2) col = k.t;
      if (c.name === 'Brine' && y === Math.round(len * .6)) col = k.t;
      if (c.name === 'Sparks' && !p.back && x === 1 && y < len - 2) col = k.t;
      if (c.name === 'Rivet' && (x === 2 || x === -2) && y < len - 2) col = k.t;
      if (c.name === 'Aicha' && (y < 2 || y === len - 1)) col = p.back || x >= -1 ? k.r : k.X;
      if (c.name === 'Aicha' && !p.back && (y === 4 ? x >= 0 && x < 3 : (y === 3 || y === 5) && x === 1)) col = k.t; // a gold spark
      if (c.name === 'Boris' && !p.back && x > 0 && x < 4) col = y === len - 1 ? k.J : k.j; // open jacket over a dark vest
      if (c.name === 'Boris' && y === 3 && (p.back ? Math.abs(x) < 4 : x < 1)) col = k.t; // reflective band
      if (c.name === 'Thor Wissam') {
        if (y < 2 && Math.abs(x) > 2) col = k.t; // bronze shoulders and belt
        if (y === len - 1) col = x === 1 && !p.back ? k.u : k.t;
        if (!p.back && ((y === 3 && x === 2) || (y === 4 && x > 0 && x < 3) || (y === 5 && x === 1))) col = k.u; // a glowing bolt
      }
      if (c.name === 'Scorpion') {
        const belt = len - 5; col = p.back ? (Math.abs(x) > 2 ? k.C : k.c) : x < -1 ? k.C : k.c;
        if (y === belt || y === belt + 1) col = x === 1 && !p.back ? k.m : k.t; // belt with a buckle
        else if (y > belt) col = p.back ? k.t : x >= 0 && x < 4 ? (x === 3 || y === len ? k.t : y === len - 1 && x === 1 ? k.c : k.q) : x < -2 ? k.P : k.p; // a red cloth in front
        else if (p.back ? !x : x === 3 - y || x === y - 1) col = k.t; // the vest is crossed over the chest
        else if (!p.back && y < 2 && x > 0 && x < 3) col = k.q;
      }
      if (c.name === 'Tomy' && (y === len || y === len - 5 || !p.back && x === 1 && y < len - 5)) col = k.t; // gold edges
      if (c.name === 'Samar') {
        if (y >= len - 1) col = y === len ? k.C : p.back ? k.t : x === 1 || x === 2 ? k.T : x === 0 || x === 3 ? k.C : k.t; // belt with pouches
        else if (!p.back && y > 1 && (x === y - 2 || x === 5 - y)) col = k.b; // crossed straps
      }
      if (c.name === 'Wissam' && !p.back && y === 1 && x > -1 && x < 3) col = k.t;
      if (c.coat === 'cape' && y === len) col = (x & 1) ? undefined! : k.t;
      put(cx + x, p.chest[1] + y, col);
    }
  } });
  if (p.back) cloak();
  const flat = c.rich && p.spin && p.spin !== 2 && p.pivot === -13 ? (p.spin === 1 ? 3 : -3) : 0; // lying down: a big head stays above the floor
  const [ax, ay] = (p.back ? c.backAt : c.headAt) ?? [-5, -8];
  (p.back ? c.back : c.head).forEach((row, r) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const blink = p.blink && ch === 'e' ? k.d : k[ch];
    put(p.head[0] + x + ax - flat, p.head[1] + r + ay, blink);
  }));
  if (bleeding && !p.back) for (const [x, y, dark] of CUTS[c.name]) put(p.head[0] + x + ax - flat, p.head[1] + y + ay, dark ? '#960c1e' : '#dc1430');
  if (!p.back) part(() => arm(0, k.a ?? k.c, k.v ?? k.s));
  if (c.name === 'Samar' && !p.back) for (let x = -1; x < 4; x++) for (let y = 0; y < 3; y++) if (x > -1 && x < 3 || y) put(p.chest[0] + x, p.chest[1] + 1 + y, y === 2 ? k.t : y ? k.h : k.j); // shoulder plate with a gold edge
  if (c.name === 'Scorpion' && !p.back) for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) if (x < 3 || y) put(p.chest[0] + x, p.chest[1] + 1 + y, y ? k.M : k.m); // shoulder plate
  if (c.name === 'Thor Wissam' && !p.back) for (let x = 0; x < 4; x++) for (let y = 0; y < 2; y++) if (x < 3 || y) put(p.chest[0] + x, p.chest[1] + 1 + y, y ? k.C : k.t); // shoulder guard, so the bare arm stands out
  const pix = p.tilt ? tilted(whole, p.tilt, p.about ?? 7) : whole;
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
  const g = cv.getContext('2d')!;
  for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    const i = y * SIZE + x;
    const col = pix[i] ?? (pix[i - 1] || pix[i + 1] || pix[i - SIZE] || pix[i + SIZE] ? INK : undefined);
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  if (c.glow) shine(g, c.glow, p);
  return cv;
}
export const FOOT = { x: OX / SIZE, y: (OY + 1) / SIZE };
