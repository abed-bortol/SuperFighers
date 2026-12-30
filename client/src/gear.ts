// Pixel art for weapons and things that break or fly. Rows of letters, one letter per pixel.
import { canvas } from './scene.ts';
const INK = '#0a1519';
const P: Record<string, string> = { k: '#22343b', K: '#39434a', m: '#8b979d', q: '#6f7d4a', Q: '#4c5733', s: '#5f6b72', S: '#a9b4b8', w: '#e9f1ee', o: '#ff7a2f', O: '#bf4d17', y: '#ffc62e', Y: '#d08a14', r: '#d9483b', R: '#8f2826', t: '#2fa79b', T: '#1c746e', b: '#8a5a34', B: '#5f3b22', g: '#7fe3e0', d: '#2b211d', n: '#c08b4c', h: '#2fae62' };
export interface Art { cv: HTMLCanvasElement; /** Where the hand holds it, 0 to 1. */ ax: number; ay: number }
function art(rows: string[], hx: number, hy: number): Art {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length, at = (x: number, y: number) => P[rows[y]?.[x] ?? '.'];
  return { ax: (hx + 1.5) / (w + 2), ay: (hy + 1.5) / (h + 2), cv: canvas(w + 2, h + 2, g => {
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) { const c = at(x, y) ?? (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? INK : undefined); if (c) { g.fillStyle = c; g.fillRect(x + 1, y + 1, 1, 1); } }
  }) };
}
/** By item kind: 1-8 guns, 9-11 throwables, 12 the wrench, 13 the bandage, 14 the medkit. */
export const GEAR: (Art | undefined)[] = [undefined,
  art(['.mmmmmmmm', '.ssssssmK', '.KKKKK...', '.KK.K....', 'KKK......'], 1, 3),
  art(['.....mmmmmm...', 'KKKKssssssssKK', 'K..KKKKKKKKK..', 'KK.KK..mK.....', '...KK..mK.....', '.......mK.....'], 4, 3),
  art(['..wwwwwwwwww', '.mssSSsssssm', '.msSSSs.....', 'bbKKKK......', 'bb..........', 'BB..........'], 1, 4),
  art(['.....mmmmmmmmmmmmw', 'bb.sssssKKKKKKKKK.', 'bbbbsssK.nnnnnn...', 'BBBBbb...bbbbbb...', '....b.............'], 5, 3),
  art(['.......KKggKKK.........', '.........K..K..........', 'KKK..mmmmmmmmmmmmssssssw', 'KKKKKKKKKKssssKK........', 'KKKK..KK..KK............', '......KK................'], 6, 4),
  art(['K..............KKrr..', 'KKqqqqqqqqqqqqqKrrrrr', 'KKQQQQqqqQQQQQQKRRRRR', 'K....KK...KK...KKRR..', '.....KK...KK.........'], 5, 3),
  art(['...rrrrrr..........', '..rwwrrrrr......oo.', 'KKrrrrrrrRmmmmmmKKy', '..RRRRRRRRssssssKK.', '..KK.......KK......', '..KK.......KK......'], 3, 4),
  art(['.......KK....m.....', 'KKK.mmmmmmmmmmmm...', 'KKKKssssssssnnnSSSSw', 'KKK.KKKKKKKKbbb....', 'K..KK..mK..........', '...KK..mK..........', '........mK.........'], 4, 4),
  art(['..mmmm.', 'ww.KK.m', 'wwqqqQm', '.qnqqqQ', '.qqqqqQ', '.KKKKKK', '.qqqqQQ', '..qqQQ.'], 3, 4),
  art(['.kkkk.', 'kkSkkk', 'kSkkkk', 'kkkkok', 'kkkkkk', '.kkkk.'], 3, 3),
  art(['.nn.', '.ww.', '.tt.', 'tgtt', 'tgtT', 'tgtT', 'tttT', 'tTTT'], 2, 4),
  art(['.ss.........', 'ss.rrrrrrrrr', 's..rRRRRRRRR', 'ss.r........', '.ss.........'], 9, 1),
  art(['.wwwww...', 'wSwwwSw..', 'wwwhwww..', 'wwhhhww..', 'wwwhwww..', 'wSwwwSwww', '.wwwwwSSw'], 4, 3),
  art(['....KKKK....', '....K..K....', 'wwwwwwwwwwww', 'wwwwwhhwwwww', 'wwwhhhhhhwww', 'wwwhhhhhhwww', 'wwwwwhhwwwww', 'SSSSSSSSSSSS'], 6, 1),
];
/** How far the end of the barrel is from the grip. */
export const barrel = (kind: number) => { const a = GEAR[kind]!; return a.cv.width * (1 - a.ax) - 1; };
const bullet = (row: string) => art([row], row.length - 1, 0);
/** By entry of SHOTS. */
export const FLYING: Art[] = [
  bullet('nyw'), bullet('ny'), bullet('nyyww'), bullet('nnyyywwww'), art(['K.....rr', 'KKqqqqrrr', 'K.....RR'], 4, 1), bullet('yw'),
  { ...GEAR[9]!, ax: .5, ay: .5 }, { ...GEAR[10]!, ax: .5, ay: .5 }, { ...GEAR[11]!, ax: .5, ay: .5 }, bullet('nyyw'),
];
const R = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
export const crate = () => canvas(18, 18, g => {
  R(g, 0, 0, 18, 18, '#5f4326'); R(g, 1, 1, 16, 16, '#c08b4c'); R(g, 3, 3, 12, 12, '#96683a');
  for (let i = 3; i < 15; i++) R(g, i, i, 2, 1, '#dcab6b'); R(g, 1, 1, 16, 1, '#e8c088');
});
/** White numbers, 5 wide and 7 high, one row of bits after the other. */
const DIGITS = ['01110 10001 10001 10001 10001 10001 01110', '00110 01110 00110 00110 00110 00110 01111', '01110 11011 00011 00110 01100 11000 11111', '11110 00011 00011 01110 00011 00011 11110', '00011 00111 01011 11011 11111 00011 00011', '11111 11000 11110 00011 00011 11011 01110', '01110 11000 11000 11110 11011 11011 01110', '11111 00011 00110 00110 01100 01100 01100', '01110 11011 11011 01110 11011 11011 01110', '01110 11011 11011 01111 00011 00011 01110'].map(d => d.split(' '));
/** A fire barrel with its number on it. */
export const drum = (n: number) => canvas(14, 24, g => {
  R(g, 1, 0, 12, 24, INK); R(g, 0, 1, 14, 22, INK); R(g, 1, 1, 12, 22, '#d9483b'); R(g, 2, 1, 2, 22, '#ff7c66'); R(g, 11, 1, 2, 22, '#a82e26');
  for (const y of [4, 19]) { R(g, 1, y, 12, 1, '#f4ead0'); R(g, 11, y, 2, 1, '#c4b793'); R(g, 1, y + 1, 12, 1, '#8c1f18'); } R(g, 2, 1, 10, 1, '#ff9d86'); R(g, 1, 22, 12, 1, '#8c1f18');
  R(g, 3, 7, 8, 11, '#8c1f18'); DIGITS[n % 10].forEach((row, y) => [...row].forEach((b, x) => { if (+b) R(g, 4 + x + (x > 4 ? 1 : 0), 9 + y, 1, 1, '#ffffff'); })); });
