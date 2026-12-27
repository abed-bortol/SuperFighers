// The other maps. Storeys are 105 apart: stepping off one is safe, two are not. A jump reaches about 55 up.
import type { Box, GameMap, Hatch, Solid } from './map.ts';

const thin = (x: number, y: number, w: number): Box => ({ x, y, w, h: 5 });
const floor = (x: number, y: number, w: number, look?: Solid['look']): Solid => ({ x, y, w, h: 12, look });
const ladder = (x: number, y: number, h = 105): Box => ({ x, y, w: 12, h });
const roofGlass = (y: number, ...xs: number[]): Box[] => xs.map(x => ({ x, y: y + 1, w: 40, h: 6 }));
const crate = (x: number, floorY: number, loot?: number) => ({ x, y: floorY - 18, w: 18, h: 18, loot });
const drum = (x: number, floorY: number) => ({ x, y: floorY - 20, w: 11, h: 20, drum: true });
const at = (x: number, y: number, ...kinds: number[]) => ({ x, y, kinds });
/** A wall 16 wide with passages at floor heights `ys`. `side`: -1 when the room is to its right, 1 when it is to its left. `edge`: at the edge of the map, which closes it. */
function wall(x: number, top: number, bottom: number, side: -1 | 1, ys: number[], look?: Solid['look'], edge = false): Solid[] {
  const out: Solid[] = []; let y = top;
  for (const at of [...ys].sort((a, b) => a - b)) { if (at - 34 > y) out.push({ x, y, w: 16, h: at - 34 - y, look }); if (!edge) out.push({ x: side < 0 ? x : x + 12, y: at - 34, w: 4, h: 34, look }); y = at; }
  if (bottom > y) out.push({ x, y, w: 16, h: bottom - y, look }); return out;
}
/** Passages in pairs: what goes in at one comes out at the other. Each is [wall x, floor y, side]. */
type End = [number, number, -1 | 1];
const hatches = (...pairs: [End, End][]): Hatch[] => pairs.flat().map(([x, y, side], i) => ({ x: side < 0 ? x + 11 : x + 5, y, side, to: i ^ 1 }));

/** Very big: a three-storey jail, an open yard with a wind pump, and a shed. */
export const windYard: GameMap = {
  name: 'Wind Yard', theme: 'yard', w: 1400, h: 640, sea: 630, loads: [],
  starts: [{ x: 90, y: 560 }, { x: 1200, y: 560, face: -1 }, { x: 440, y: 455 }, { x: 860, y: 455, face: -1 }, { x: 100, y: 350 }, { x: 1330, y: 350, face: -1 }, { x: 470, y: 245 }, { x: 700, y: 560, face: -1 }],
  partner: { x: 150, y: 560, face: -1 },
  solids: [
    { x: 0, y: 560, w: 1400, h: 80, look: 'ground' }, ...wall(0, 245, 560, -1, [560, 350], undefined, true),
    floor(16, 455, 224), floor(274, 455, 246), floor(16, 350, 304), floor(354, 350, 166), floor(16, 245, 124), floor(220, 245, 180), floor(434, 245, 86),
    { x: 508, y: 257, w: 12, h: 53 }, { x: 508, y: 362, w: 12, h: 53 }, { x: 508, y: 467, w: 12, h: 53 }, { x: 180, y: 467, w: 10, h: 53 }, { x: 370, y: 467, w: 10, h: 53 }, { x: 300, y: 362, w: 10, h: 53 },
    { x: 610, y: 536, w: 60, h: 24, look: 'block' }, { x: 634, y: 512, w: 36, h: 24, look: 'block' }, { x: 1010, y: 520, w: 14, h: 40 },
    floor(1120, 455, 140), { x: 1120, y: 467, w: 10, h: 53 }, floor(1290, 350, 96), ...wall(1384, 200, 560, 1, [560, 350], undefined, true),
  ],
  platforms: [thin(240, 455, 34), thin(320, 350, 34), thin(400, 245, 34), thin(60, 300, 70), thin(110, 405, 64), thin(400, 510, 74), thin(520, 455, 50), thin(770, 455, 184), thin(800, 350, 124), thin(826, 245, 72), thin(1260, 455, 34), thin(1040, 505, 50)],
  ladders: [ladder(246, 455), ladder(326, 350), ladder(406, 245), ladder(850, 455), ladder(876, 350), ladder(846, 245), ladder(1266, 455)],
  glass: [...roofGlass(245, 140, 180), { x: 512, y: 310, w: 4, h: 40 }, { x: 512, y: 520, w: 4, h: 40 }, { x: 1123, y: 520, w: 4, h: 40 }],
  hatches: hatches([[0, 560, -1], [0, 350, -1]], [[1384, 560, 1], [1384, 350, 1]]),
  props: [crate(290, 245), crate(308, 245, 9), crate(299, 227), crate(30, 455, 11), crate(350, 455), crate(480, 350, 10), crate(560, 560), crate(578, 560, 9), crate(569, 542), crate(780, 455), crate(904, 350, 9), crate(930, 560), crate(948, 560), crate(1170, 455, 10), crate(1230, 560),
    drum(24, 245), drum(420, 455), drum(690, 560), drum(800, 560), drum(935, 455), drum(1245, 455), drum(1300, 350)],
  spots: [at(130, 560, 4, 2), at(440, 510, 3, 6), at(330, 560, 12), at(140, 455, 8, 2, 4), at(90, 300, 5, 3), at(230, 350, 9, 10), at(360, 245, 5, 8), at(650, 512, 2, 7), at(800, 455, 11, 9), at(860, 245, 6, 5), at(1064, 505, 10, 11), at(1160, 560, 7, 4), at(1200, 455, 8, 3), at(1340, 350, 4, 6), at(740, 560, 8, 2),
    at(60, 455, 13), at(890, 455, 13), at(1100, 560, 13), at(400, 350, 13), at(60, 245, 14)],
};

/** Very big: two buildings, a deep alley and a billboard with catwalks. */
export const billboard: GameMap = {
  name: 'Billboard Heights', theme: 'city', w: 1180, h: 760, sea: 740,
  starts: [{ x: 120, y: 640 }, { x: 1060, y: 640, face: -1 }, { x: 300, y: 535 }, { x: 860, y: 430, face: -1 }, { x: 285, y: 430 }, { x: 780, y: 325, face: -1 }, { x: 320, y: 325 }, { x: 760, y: 640, face: -1 }],
  partner: { x: 180, y: 640, face: -1 },
  solids: [
    ...wall(40, 378, 700, -1, [640]), { x: 40, y: 378, w: 50, h: 18 }, { x: 56, y: 396, w: 18, h: 34 }, // left block; its stairs come out in the hut on the roof
    floor(56, 430, 64), floor(200, 430, 112), floor(392, 430, 40), floor(466, 430, 34), floor(56, 535, 144), floor(234, 535, 266), { x: 56, y: 640, w: 444, h: 120, look: 'brick' },
    { x: 488, y: 442, w: 12, h: 53 }, { x: 488, y: 547, w: 12, h: 53 }, { x: 330, y: 547, w: 10, h: 53 },
    { x: 640, y: 337, w: 12, h: 53 }, { x: 640, y: 430, w: 490, h: 105, look: 'brick' }, { x: 640, y: 535, w: 12, h: 65 }, { x: 640, y: 640, w: 490, h: 120, look: 'brick' },
    floor(640, 325, 330), floor(1004, 325, 126), ...wall(1114, 220, 430, 1, [325]), ...wall(1114, 535, 640, 1, [640]), { x: 1070, y: 208, w: 60, h: 12 }, { x: 860, y: 535, w: 10, h: 65 },
  ],
  platforms: [thin(432, 430, 34), thin(200, 535, 34), thin(500, 535, 44), thin(500, 640, 34), thin(600, 640, 40), thin(596, 535, 44), thin(590, 430, 50), thin(970, 325, 34), thin(250, 325, 200), thin(270, 235, 160), thin(700, 378, 70), thin(930, 590, 70), thin(90, 590, 70)],
  ladders: [ladder(438, 430), ladder(206, 535), ladder(976, 325), ladder(262, 325), ladder(410, 235, 90)],
  glass: [...roofGlass(430, 120, 160, 312, 352), { x: 492, y: 495, w: 4, h: 40 }, { x: 492, y: 600, w: 4, h: 40 }, { x: 644, y: 390, w: 4, h: 40 }, { x: 644, y: 600, w: 4, h: 40 }],
  loads: [{ x: 520, y: 330, w: 60, h: 16, top: 190, swing: 38, speed: 1, loot: 5, color: 'yellow' }],
  hatches: hatches([[40, 640, -1], [74, 430, -1]], [[1114, 640, 1], [1114, 325, 1]]),
  props: [crate(210, 430), crate(228, 430, 9), crate(219, 412), crate(456, 535, 11), crate(300, 640), crate(318, 640), crate(700, 325), crate(718, 325, 10), crate(1010, 430, 9), crate(1028, 430), crate(690, 640), crate(990, 640, 9), crate(508, 535), drum(384, 325), drum(400, 640), drum(870, 325), drum(700, 430), drum(1080, 640), drum(280, 535)],
  spots: [at(160, 640, 2, 4), at(125, 590, 3, 6), at(440, 640, 9, 10), at(120, 535, 8, 2), at(350, 535, 7, 4), at(480, 430, 10, 11), at(270, 430, 2, 8), at(340, 325, 5, 6), at(350, 235, 6, 5), at(735, 378, 3, 8), at(960, 430, 4, 2), at(1050, 325, 5, 3), at(820, 640, 8, 7), at(965, 590, 12), at(620, 535, 9, 11),
    at(260, 640, 13), at(100, 430, 13), at(800, 430, 13), at(920, 640, 13), at(290, 235, 14)],
};

/** Small and tight: catwalks over flooded pump pits. */
export const pumpHall: GameMap = {
  name: 'Pump Hall', theme: 'pump', w: 760, h: 480, sea: 446,
  starts: [{ x: 60, y: 400 }, { x: 700, y: 400, face: -1 }, { x: 60, y: 295 }, { x: 700, y: 295, face: -1 }, { x: 60, y: 190 }, { x: 700, y: 190, face: -1 }, { x: 330, y: 295 }, { x: 430, y: 190, face: -1 }],
  partner: { x: 200, y: 400, face: -1 },
  solids: [...wall(0, 74, 480, -1, [400, 190], undefined, true), ...wall(744, 74, 480, 1, [400, 190], undefined, true), { x: 0, y: 60, w: 760, h: 14 }, { x: 16, y: 400, w: 250, h: 14 }, { x: 330, y: 400, w: 100, h: 14 }, { x: 494, y: 400, w: 250, h: 14 }, floor(16, 295, 148), floor(596, 295, 148), { x: 100, y: 372, w: 60, h: 12, look: 'pipe' }, { x: 600, y: 372, w: 60, h: 12, look: 'pipe' }],
  platforms: [thin(164, 295, 34), thin(562, 295, 34), thin(230, 295, 300), thin(16, 190, 156), thin(588, 190, 156), thin(290, 190, 180), thin(210, 240, 50), thin(500, 240, 50), thin(355, 345, 50)],
  ladders: [ladder(170, 295), ladder(578, 295), ladder(100, 190), ladder(648, 190), ladder(374, 190)],
  glass: [{ x: 266, y: 401, w: 32, h: 6 }, { x: 298, y: 401, w: 32, h: 6 }, { x: 430, y: 401, w: 32, h: 6 }, { x: 462, y: 401, w: 32, h: 6 }],
  loads: [{ x: 194, y: 130, w: 44, h: 18, top: 74, swing: 20, speed: 1.4, loot: 9, color: 'green' }, { x: 522, y: 130, w: 44, h: 18, top: 74, swing: 20, speed: 1.4, phase: 3, loot: 11, color: 'green' }],
  hatches: hatches([[0, 400, -1], [744, 190, 1]], [[744, 400, 1], [0, 190, -1]]),
  props: [crate(24, 295), crate(718, 295, 9), crate(238, 295, 10), crate(500, 295), crate(332, 400), crate(410, 400, 11), drum(240, 400), drum(510, 400), drum(300, 190), drum(140, 295)],
  spots: [at(130, 400, 13), at(630, 400, 13), at(230, 400, 8, 2), at(535, 400, 4, 7), at(120, 295, 2, 3), at(640, 295, 3, 8), at(380, 400, 6, 5), at(380, 345, 14), at(270, 295, 9, 11), at(450, 295, 10, 9), at(145, 190, 5, 4), at(610, 190, 7, 6), at(340, 190, 12), at(235, 240, 11, 9), at(525, 240, 10, 9)],
};

/** A ship in two halves on a reef at sunset. */
export const wreckReef: GameMap = {
  name: 'Wreck Reef', theme: 'reef', w: 1000, h: 540, sea: 492,
  starts: [{ x: 110, y: 340 }, { x: 840, y: 340, face: -1 }, { x: 150, y: 445 }, { x: 760, y: 445, face: -1 }, { x: 120, y: 235 }, { x: 670, y: 340, face: -1 }, { x: 325, y: 340 }, { x: 480, y: 340, face: -1 }],
  partner: { x: 318, y: 340, face: -1 },
  solids: [
    ...wall(60, 247, 445, -1, [445, 340], 'wood'), floor(60, 235, 120, 'wood'), { x: 168, y: 247, w: 10, h: 53, look: 'wood' }, floor(76, 340, 154, 'wood'), floor(264, 340, 96, 'wood'), { x: 60, y: 445, w: 290, h: 16, look: 'wood' },
    floor(600, 340, 180, 'wood'), floor(814, 340, 126, 'wood'), { x: 610, y: 445, w: 330, h: 16, look: 'wood' }, { x: 870, y: 278, w: 70, h: 12, look: 'wood' }, ...wall(924, 290, 445, 1, [445, 340], 'wood'),
    { x: 420, y: 425, w: 90, h: 115, look: 'rock' }, { x: 540, y: 400, w: 34, h: 140, look: 'rock' }, { x: 376, y: 455, w: 44, h: 85, look: 'rock' },
  ],
  platforms: [thin(230, 340, 34), thin(180, 235, 34), thin(270, 235, 90), thin(430, 340, 100), thin(780, 340, 34), thin(620, 235, 100), thin(630, 130, 70), thin(100, 390, 60), thin(700, 392, 60), thin(832, 304, 34)],
  ladders: [ladder(236, 340), ladder(186, 235), ladder(320, 235), ladder(786, 340), ladder(640, 235), ladder(670, 130)],
  glass: [{ x: 171, y: 300, w: 4, h: 40 }, { x: 873, y: 290, w: 4, h: 50 }],
  loads: [{ x: 420, y: 250, w: 66, h: 18, top: 136, swing: 44, speed: 1, loot: 8, color: 'yellow' }],
  hatches: hatches([[60, 445, -1], [60, 340, -1]], [[924, 445, 1], [924, 340, 1]]),
  props: [crate(270, 340), crate(288, 340, 9), crate(200, 445), crate(218, 445, 11), crate(730, 340, 10), crate(840, 445), crate(858, 445, 9), crate(849, 427), crate(140, 235), drum(330, 445), drum(620, 340), drum(620, 445), drum(70, 235), drum(880, 278)],
  spots: [at(140, 340, 4, 2), at(130, 390, 3, 7), at(290, 445, 8, 2), at(110, 235, 9, 10), at(290, 235, 5, 6), at(445, 425, 7, 4), at(510, 340, 11, 9), at(557, 400, 10, 11), at(700, 445, 2, 8), at(730, 392, 12), at(700, 340, 8, 3), at(690, 235, 9, 10), at(645, 130, 6, 5), at(905, 278, 5, 3), at(100, 445, 13), at(900, 445, 13), at(395, 455, 13), at(690, 130, 14)],
};

/** Snow: a research lab, a radio mast and an ice cliff, with deep cracks between them. */
export const frostStation: GameMap = {
  name: 'Frost Station', theme: 'frost', w: 1060, h: 580, sea: 562,
  starts: [{ x: 120, y: 480 }, { x: 835, y: 480, face: -1 }, { x: 120, y: 375 }, { x: 915, y: 375, face: -1 }, { x: 560, y: 480 }, { x: 990, y: 270, face: -1 }, { x: 110, y: 270 }, { x: 590, y: 375, face: -1 }],
  partner: { x: 180, y: 480, face: -1 },
  solids: [
    { x: 0, y: 480, w: 390, h: 100, look: 'ground' }, { x: 470, y: 480, w: 230, h: 100, look: 'ground' }, { x: 780, y: 480, w: 280, h: 100, look: 'ground' },
    ...wall(60, 282, 480, -1, [480, 375]), floor(76, 375, 164), floor(280, 375, 40), { x: 308, y: 387, w: 12, h: 53 }, floor(60, 270, 140), { x: 188, y: 282, w: 12, h: 53 },
    { x: 884, y: 375, w: 176, h: 71, look: 'rock' }, { x: 896, y: 446, w: 164, h: 34, look: 'rock' }, { x: 884, y: 375, w: 12, h: 71, look: 'rock' },
    { x: 960, y: 270, w: 100, h: 71, look: 'rock' }, { x: 972, y: 341, w: 88, h: 34, look: 'rock' },
  ],
  platforms: [thin(320, 375, 34), thin(200, 270, 34), thin(510, 375, 150), thin(535, 270, 100), thin(550, 165, 70), thin(850, 375, 34), thin(926, 270, 34), thin(100, 430, 60), thin(400, 420, 50), thin(715, 430, 50)],
  ladders: [ladder(326, 375), ladder(206, 270), ladder(530, 375), ladder(610, 270), ladder(566, 165), ladder(856, 375), ladder(932, 270)],
  glass: [...roofGlass(375, 240), { x: 312, y: 440, w: 4, h: 40 }, { x: 192, y: 335, w: 4, h: 40 }],
  loads: [{ x: 400, y: 300, w: 60, h: 24, top: 150, swing: 40, speed: 0.9, loot: 6, color: 'red' }, { x: 730, y: 290, w: 60, h: 24, top: 150, swing: 44, speed: 0.9, phase: 2.4, loot: 4, color: 'blue' }],
  hatches: hatches([[60, 480, -1], [60, 375, -1]], [[880, 480, 1], [956, 375, 1]]),
  props: [crate(20, 480), crate(38, 480, 9), crate(260, 480, 10), crate(290, 375), crate(474, 480), crate(492, 480, 11), crate(483, 462), crate(640, 480, 9), crate(790, 480), crate(1030, 270, 9), crate(70, 270), drum(370, 480), drum(680, 480), drum(645, 375), drum(1010, 270), drum(150, 375)],
  spots: [at(150, 480, 8, 2), at(130, 430, 3, 5), at(350, 480, 9, 10), at(100, 375, 2, 4), at(170, 270, 5, 8), at(425, 420, 11, 9), at(600, 480, 4, 7), at(625, 375, 10, 9), at(560, 270, 8, 3), at(600, 165, 6, 5), at(740, 430, 9, 11), at(840, 480, 7, 2), at(910, 375, 3, 4), at(985, 270, 5, 6), at(660, 480, 12), at(230, 480, 13), at(520, 375, 13), at(940, 375, 13), at(585, 270, 14)],
};

/** Big: desert mesas joined by plank bridges, a mine and a saloon. */
export const redCanyon: GameMap = {
  name: 'Red Canyon', theme: 'canyon', w: 1200, h: 660, sea: 640,
  starts: [{ x: 90, y: 500 }, { x: 1030, y: 500, face: -1 }, { x: 80, y: 290 }, { x: 1010, y: 395, face: -1 }, { x: 560, y: 500 }, { x: 850, y: 500, face: -1 }, { x: 560, y: 395 }, { x: 1010, y: 290, face: -1 }],
  partner: { x: 160, y: 500, face: -1 },
  solids: [
    { x: 0, y: 500, w: 330, h: 160, look: 'ground' }, { x: 470, y: 500, w: 180, h: 160, look: 'ground' }, { x: 800, y: 500, w: 400, h: 160, look: 'ground' }, { x: 0, y: 290, w: 230, h: 105, look: 'ground' }, ...wall(0, 395, 500, -1, [500], 'rock', true),
    floor(900, 395, 220, 'wood'), { x: 900, y: 407, w: 10, h: 53, look: 'wood' }, { x: 1110, y: 407, w: 10, h: 53, look: 'wood' }, floor(940, 290, 140, 'wood'), { x: 940, y: 302, w: 10, h: 53, look: 'wood' }, ...wall(1184, 240, 500, 1, [500], 'rock', true),
  ],
  platforms: [thin(330, 500, 140), thin(650, 500, 150), thin(230, 290, 34), thin(490, 395, 140), thin(510, 290, 100), thin(866, 395, 34), thin(1080, 290, 34), thin(60, 445, 70), thin(960, 450, 70), thin(270, 345, 60), thin(350, 330, 60), thin(1130, 445, 54)],
  ladders: [ladder(236, 290, 210), ladder(500, 395), ladder(590, 290), ladder(872, 395), ladder(1090, 290)],
  glass: [{ x: 903, y: 460, w: 4, h: 40 }, { x: 1113, y: 460, w: 4, h: 40 }, { x: 943, y: 355, w: 4, h: 40 }],
  loads: [{ x: 400, y: 260, w: 44, h: 20, top: 170, swing: 34, speed: 1.1, loot: 9, color: 'yellow' }, { x: 740, y: 330, w: 60, h: 24, top: 170, swing: 46, speed: 0.9, phase: 1.5, loot: 7, color: 'red' }],
  hatches: hatches([[0, 500, -1], [1184, 500, 1]]),
  props: [crate(20, 290), crate(38, 290, 9), crate(29, 272), crate(190, 500), crate(270, 500, 11), crate(610, 500), crate(628, 500, 10), crate(1060, 500), crate(1078, 500, 9), crate(1060, 290), crate(820, 500), drum(210, 500), drum(310, 500), drum(600, 395), drum(1050, 395), drum(1140, 500), drum(480, 500)],
  spots: [at(130, 500, 4, 2), at(95, 445, 3, 8), at(140, 290, 5, 6), at(200, 290, 9, 10), at(300, 345, 11, 9), at(400, 500, 10, 11), at(530, 500, 7, 4), at(560, 290, 6, 5), at(540, 395, 8, 2), at(720, 500, 9, 11), at(880, 395, 3, 2), at(995, 450, 12), at(960, 500, 8, 4), at(980, 290, 5, 3), at(1155, 445, 2, 7), at(60, 500, 13), at(380, 330, 13), at(935, 395, 13), at(1000, 395, 13), at(530, 290, 14)],
};

/** Small and lively: shops, awnings and neon signs in a narrow street. */
export const neonMarket: GameMap = {
  name: 'Neon Market', theme: 'neon', w: 820, h: 470, sea: 460, loads: [{ x: 390, y: 150, w: 44, h: 18, top: 40, swing: 40, speed: 1.2, loot: 10, color: 'yellow' }],
  starts: [{ x: 80, y: 400 }, { x: 740, y: 400, face: -1 }, { x: 60, y: 295 }, { x: 760, y: 295, face: -1 }, { x: 330, y: 400 }, { x: 130, y: 190 }, { x: 690, y: 190, face: -1 }, { x: 480, y: 240, face: -1 }],
  partner: { x: 165, y: 400, face: -1 },
  solids: [{ x: 0, y: 400, w: 820, h: 70, look: 'ground' }, ...wall(0, 110, 400, -1, [400, 190], undefined, true), ...wall(804, 110, 400, 1, [400, 190], undefined, true), floor(16, 295, 194), floor(610, 295, 194), { x: 198, y: 307, w: 12, h: 53 }, { x: 610, y: 307, w: 12, h: 53 }, { x: 380, y: 376, w: 60, h: 24, look: 'block' }],
  platforms: [thin(210, 295, 34), thin(576, 295, 34), thin(16, 190, 164), thin(640, 190, 164), thin(284, 240, 252), thin(256, 345, 74), thin(490, 345, 74), thin(50, 348, 70), thin(700, 348, 70)],
  ladders: [ladder(216, 295), ladder(592, 295), ladder(150, 190), ladder(658, 190)],
  glass: [{ x: 202, y: 360, w: 4, h: 40 }, { x: 614, y: 360, w: 4, h: 40 }],
  hatches: hatches([[0, 400, -1], [0, 190, -1]], [[804, 400, 1], [804, 190, 1]]),
  props: [crate(110, 400), crate(128, 400, 9), crate(290, 400, 11), crate(470, 400), crate(670, 400, 10), crate(30, 295), crate(780, 295, 9), crate(400, 240), drum(180, 295), drum(630, 295), drum(350, 400), drum(500, 400)],
  spots: [at(170, 400, 8, 2), at(85, 348, 3, 4), at(735, 348, 7, 3), at(650, 400, 4, 8), at(410, 376, 6, 5), at(290, 345, 9, 10), at(530, 345, 11, 9), at(110, 295, 2, 7), at(710, 295, 8, 2), at(340, 240, 5, 6), at(90, 190, 10, 11), at(730, 190, 9, 10), at(240, 400, 12), at(560, 400, 13), at(50, 190, 13), at(770, 190, 13), at(470, 240, 14)],
};
