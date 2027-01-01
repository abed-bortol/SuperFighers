// Five arenas from the world of software: a server room, a code editor, a motherboard, a tree of branches and an office at night.
import { at, crate, drum, floor, ladder, thin } from './arenas.ts';
import { lift, opened } from './depths.ts';
import type { GameMap } from './map.ts';

export const serverRoom: GameMap = opened({
  name: 'Server Room', theme: 'rack', w: 900, h: 540, sea: 500,
  starts: [{ x: 60, y: 460 }, { x: 840, y: 460, face: -1 }, { x: 250, y: 355 }, { x: 650, y: 355, face: -1 }, { x: 60, y: 250 }, { x: 840, y: 250, face: -1 }, { x: 430, y: 250 }, { x: 470, y: 250, face: -1 }],
  partner: { x: 110, y: 460, face: -1 },
  solids: [floor(0, 460, 314), floor(586, 460, 314), floor(120, 355, 166), floor(614, 355, 166), floor(0, 250, 190), floor(710, 250, 190), floor(390, 250, 120)],
  platforms: [thin(380, 408, 140), thin(190, 250, 60), thin(650, 250, 60), thin(150, 145, 160), thin(590, 145, 160), thin(390, 145, 120)],
  ladders: [ladder(140, 355), ladder(748, 355), ladder(160, 250), ladder(728, 250), ladder(170, 145), ladder(718, 145)],
  glass: [], hatches: [], loads: [lift(322, 50, 40, 130, 464, .4), lift(528, 50, 40, 130, 464, .4 + Math.PI)],
  props: [crate(190, 460), crate(208, 460, 9), crate(199, 442), crate(690, 460, 10), crate(266, 355), crate(616, 355, 9), crate(20, 250), crate(862, 250, 11), drum(260, 460), drum(640, 460), drum(440, 145)],
  spots: [at(240, 460), at(740, 460), at(450, 408), at(210, 355), at(690, 355), at(480, 250)],
});

export const darkMode: GameMap = opened({
  name: 'Dark Mode', theme: 'code', w: 900, h: 540, sea: 508,
  starts: [{ x: 90, y: 460 }, { x: 810, y: 460, face: -1 }, { x: 330, y: 355 }, { x: 600, y: 355, face: -1 }, { x: 100, y: 250 }, { x: 820, y: 250, face: -1 }, { x: 340, y: 145 }, { x: 600, y: 145, face: -1 }],
  partner: { x: 200, y: 460, face: -1 },
  solids: [floor(60, 460, 310), floor(540, 460, 300), floor(120, 355, 297), floor(493, 355, 217), floor(60, 250, 180), floor(300, 250, 100), floor(510, 250, 110), floor(680, 250, 170), floor(160, 145, 240), floor(510, 145, 230)],
  platforms: [thin(710, 355, 100), thin(240, 250, 60), thin(620, 250, 60)],
  ladders: [ladder(140, 355), ladder(660, 355), ladder(200, 250), ladder(540, 250), ladder(770, 250), ladder(180, 145), ladder(700, 145)],
  glass: [], hatches: [], loads: [lift(427, 56, 60, 110, 464, 1.2)],
  props: [crate(280, 460), crate(298, 460, 9), crate(740, 460, 10), crate(360, 355), crate(520, 355, 9), crate(350, 250), crate(570, 250, 11), crate(370, 145), drum(240, 460), drum(580, 460), drum(800, 250)],
  spots: [at(210, 460), at(690, 460), at(260, 355), at(590, 355), at(740, 250), at(270, 145)],
});

export const motherboard: GameMap = opened({
  name: 'Motherboard', theme: 'chip', w: 900, h: 540, sea: 512,
  starts: [{ x: 50, y: 460 }, { x: 850, y: 460, face: -1 }, { x: 180, y: 355 }, { x: 710, y: 355, face: -1 }, { x: 50, y: 250 }, { x: 850, y: 250, face: -1 }, { x: 400, y: 355 }, { x: 510, y: 355, face: -1 }],
  partner: { x: 110, y: 460, face: -1 },
  solids: [floor(20, 460, 240), floor(330, 460, 240), floor(640, 460, 240), floor(60, 355, 170), floor(340, 355, 220), floor(670, 355, 170), floor(20, 250, 150), floor(730, 250, 150), floor(90, 145, 166), floor(644, 145, 166)],
  platforms: [thin(330, 250, 56), thin(514, 250, 56), thin(334, 145, 232)],
  ladders: [ladder(80, 355), ladder(800, 355), ladder(444, 355), ladder(140, 250), ladder(748, 250), ladder(110, 145), ladder(778, 145)],
  glass: [], hatches: [], loads: [lift(266, 58, 40, 120, 464, 2), lift(576, 58, 40, 120, 464, 2 + Math.PI)],
  props: [crate(160, 460), crate(178, 460, 9), crate(169, 442), crate(700, 460, 10), crate(350, 355), crate(530, 355, 9), crate(826, 250), crate(500, 145, 11), drum(220, 460), drum(660, 460), drum(210, 145)],
  spots: [at(130, 460), at(760, 460), at(400, 460), at(130, 355), at(760, 355), at(430, 145)],
});

export const mergeConflict: GameMap = opened({
  name: 'Merge Conflict', theme: 'branch', w: 900, h: 540, sea: 515,
  starts: [{ x: 50, y: 460 }, { x: 850, y: 460, face: -1 }, { x: 220, y: 355 }, { x: 680, y: 355, face: -1 }, { x: 60, y: 250 }, { x: 840, y: 250, face: -1 }, { x: 260, y: 145 }, { x: 640, y: 145, face: -1 }],
  partner: { x: 160, y: 460, face: -1 },
  solids: [floor(0, 460, 230), floor(290, 460, 320), floor(670, 460, 230), floor(80, 355, 240), floor(580, 355, 240), floor(0, 250, 200), floor(260, 250, 150), floor(490, 250, 150), floor(700, 250, 200), floor(100, 145, 200), floor(600, 145, 200)],
  platforms: [thin(230, 460, 60), thin(610, 460, 60), thin(200, 250, 60), thin(640, 250, 60), thin(340, 145, 60), thin(500, 145, 60)],
  ladders: [ladder(100, 355), ladder(788, 355), ladder(290, 250), ladder(598, 250), ladder(170, 145), ladder(718, 145)],
  glass: [], hatches: [], loads: [lift(419, 62, 50, 110, 444, .2)],
  props: [crate(180, 460), crate(198, 460, 9), crate(690, 460, 10), crate(400, 460), crate(482, 460, 9), crate(190, 355), crate(760, 355), crate(520, 250, 11), crate(380, 250), drum(340, 460), drum(560, 460), drum(270, 145)],
  spots: [at(130, 460), at(760, 460), at(450, 460), at(250, 355), at(660, 355), at(680, 145)],
});

export const nightDeploy: GameMap = opened({
  name: 'Night Deploy', theme: 'office', w: 900, h: 540, sea: 532,
  starts: [{ x: 60, y: 480 }, { x: 840, y: 480, face: -1 }, { x: 60, y: 375 }, { x: 840, y: 375, face: -1 }, { x: 60, y: 270 }, { x: 840, y: 270, face: -1 }, { x: 300, y: 165 }, { x: 600, y: 165, face: -1 }],
  partner: { x: 240, y: 480, face: -1 },
  solids: [{ x: 0, y: 480, w: 900, h: 60, look: 'ground' }, { x: 0, y: 0, w: 14, h: 480 }, { x: 886, y: 0, w: 14, h: 480 }, floor(14, 375, 316), floor(570, 375, 316), floor(14, 270, 236), floor(650, 270, 236), floor(120, 165, 250), floor(530, 165, 250)],
  platforms: [thin(110, 450, 96), thin(700, 450, 96), thin(330, 375, 64), thin(506, 375, 64), thin(250, 270, 60), thin(590, 270, 60)],
  ladders: [ladder(290, 375), ladder(598, 375), ladder(220, 270), ladder(668, 270), ladder(140, 165), ladder(748, 165)],
  glass: [], hatches: [], loads: [lift(417, 66, 92, 140, 468, .7, .4)],
  props: [crate(340, 480), crate(358, 480, 9), crate(520, 480, 10), crate(24, 375), crate(850, 375, 9), crate(30, 270), crate(350, 165, 11), crate(540, 165), drum(250, 480), drum(650, 480), drum(700, 165)],
  spots: [at(80, 480), at(820, 480), at(200, 375), at(700, 375), at(120, 270), at(770, 270)],
});
