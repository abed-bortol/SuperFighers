// Pixel art for weapons and things that break or fly. Rows of letters, one letter per pixel.
import { canvas } from './scene.ts';
const INK = '#0a1519';
const P: Record<string, string> = { k: '#22343b', s: '#8fa3a8', S: '#5a6c72', w: '#e9f1ee', o: '#ff7a2f', O: '#bf4d17', y: '#ffc62e', Y: '#d08a14', r: '#d9483b', R: '#8f2826', t: '#2fa79b', T: '#1c746e', b: '#8a5a34', B: '#5f3b22', g: '#7fe3e0', d: '#2b211d', n: '#c08b4c' };
export interface Art { cv: HTMLCanvasElement; /** Where the hand holds it, 0 to 1. */ ax: number; ay: number }
function art(rows: string[], hx: number, hy: number): Art {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length, at = (x: number, y: number) => P[rows[y]?.[x] ?? '.'];
  return { ax: (hx + 1.5) / (w + 2), ay: (hy + 1.5) / (h + 2), cv: canvas(w + 2, h + 2, g => {
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) { const c = at(x, y) ?? (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? INK : undefined); if (c) { g.fillStyle = c; g.fillRect(x + 1, y + 1, 1, 1); } }
  }) };
}
/** By item kind: 1-6 guns, 7-9 throwables, 10 the wrench. */
export const GEAR: (Art | undefined)[] = [undefined,
  art(['.ooooooo', 'ooooooow', 'bbO.....', 'bb......'], 1, 2),
  art(['..yy.......', 'sssssssssss', 'yyyyySSSwww', '.bbSS......', '.bb.yy.....', '....yy.....'], 2, 3),
  art(['.........yy', '.......yyyY', 'bbtttyyyyYY', 'bbtTTyyyyYY', '.b.....yyyY', '.........yy'], 2, 3),
  art(['....SSSS.........', 'bbbTTTTTTTTsssssw', 'bbbttttttTT......', 'bb..b............'], 4, 2),
  art(['.rrrr......', 'rrwrrrsssss', 'rrrrrrSSSSw', '.RRR.b.....', '.....b.....'], 5, 3),
  art(['...kkkkkkkk.', 'bbtttttttkkk', 'bbttgtttttkk', '.bTTTTTTTkk.', '..b.rr......', '..b.rr......'], 2, 4),
  art(['..y..', '..s..', '.rrr.', 'rrrrr', 'ryyyr', 'rrrrr', '.RRR.'], 2, 4),
  art(['.kkkk.', 'kkSkkk', 'kSkkkk', 'kkkkok', 'kkkkkk', '.kkkk.'], 3, 3),
  art(['.nn.', '.ww.', '.tt.', 'tgtt', 'tgtT', 'tgtT', 'tttT', 'tTTT'], 2, 4),
  art(['.ss.........', 'ss.rrrrrrrrr', 's..rRRRRRRRR', 'ss.r........', '.ss.........'], 9, 1),
];
/** By entry of SHOTS. */
export const FLYING: Art[] = [
  art(['.y.', 'ywy', '.y.'], 1, 1), art(['wsy'], 1, 0), art(['bbSSSSSsssw', '........sw.'], 8, 0), art(['.kkk.', 'ktttk', 'ktgtk', 'ktttk', '.kkk.'], 2, 2),
  { ...GEAR[7]!, ax: .5, ay: .5 }, { ...GEAR[8]!, ax: .5, ay: .5 }, { ...GEAR[9]!, ax: .5, ay: .5 },
];
const R = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
export const crate = () => canvas(18, 18, g => {
  R(g, 0, 0, 18, 18, '#5f4326'); R(g, 1, 1, 16, 16, '#c08b4c'); R(g, 3, 3, 12, 12, '#96683a');
  for (let i = 3; i < 15; i++) R(g, i, i, 2, 1, '#dcab6b'); R(g, 1, 1, 16, 1, '#e8c088');
});
export const drum = () => canvas(11, 20, g => { R(g, 0, 0, 11, 20, INK); R(g, 1, 1, 9, 18, '#d9483b'); R(g, 1, 7, 9, 3, '#f4ead0'); R(g, 1, 1, 2, 18, '#ff7c66'); });
