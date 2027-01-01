// Five arenas with elevators: a crystal mine, an airship harbor, the inside of a clock, a station under the sea and a foundry.
import { at, crate, drum, floor, ladder, thin } from './arenas.ts';
import type { GameMap, Load } from './map.ts';

/** An elevator: a thin floor on a cable that goes up and down by itself between two heights. Jump on from below, tap down twice to drop through. */
export const lift = (x: number, w: number, top: number, high: number, low: number, phase: number, speed = .45): Load => ({ x, y: high, w, h: 10, top, swing: 0, rise: low - high, speed, phase });

/** Where a ladder comes up through a floor there is an opening with a thin floor in it. */
export function opened(m: GameMap): GameMap {
  for (const l of m.ladders) {
    const a = l.x - 6, b = l.x + 28;
    m.solids = m.solids.flatMap(s => {
      if (s.y !== l.y || s.x >= b || s.x + s.w <= a) return [s];
      const left = a - s.x, right = s.x + s.w - b, x0 = left < 22 ? s.x : a, x1 = right < 22 ? s.x + s.w : b; m.platforms.push(thin(x0, l.y, x1 - x0));
      return [...(left < 22 ? [] : [{ ...s, w: left }]), ...(right < 22 ? [] : [{ ...s, x: b, w: right }])];
    });
  }
  return m;
}

/** A crystal mine over a lake. When one elevator goes up the other goes down. */
export const crystalDeep: GameMap = opened({
  name: 'Crystal Deep', theme: 'mine', w: 900, h: 540, sea: 502,
  starts: [{ x: 60, y: 470 }, { x: 840, y: 470, face: -1 }, { x: 60, y: 365 }, { x: 840, y: 365, face: -1 }, { x: 170, y: 260 }, { x: 730, y: 260, face: -1 }, { x: 400, y: 155 }, { x: 500, y: 155, face: -1 }],
  partner: { x: 110, y: 470, face: -1 },
  solids: [{ x: 0, y: 470, w: 300, h: 70, look: 'ground' }, { x: 600, y: 470, w: 300, h: 70, look: 'ground' }, { x: 0, y: 365, w: 210, h: 26, look: 'rock' }, { x: 690, y: 365, w: 210, h: 26, look: 'rock' }, { x: 60, y: 260, w: 190, h: 24, look: 'rock' }, { x: 650, y: 260, w: 190, h: 24, look: 'rock' },
    { x: 0, y: 0, w: 900, h: 40, look: 'ground' }, { x: 0, y: 40, w: 16, h: 325, look: 'rock' }, { x: 884, y: 40, w: 16, h: 325, look: 'rock' }],
  platforms: [thin(210, 365, 60), thin(630, 365, 60), thin(400, 300, 100), thin(250, 155, 400), thin(60, 155, 114), thin(726, 155, 114), thin(380, 410, 140)],
  ladders: [ladder(232, 365), ladder(656, 365), ladder(220, 260), ladder(668, 260), ladder(120, 155), ladder(768, 155)],
  glass: [], hatches: [], loads: [lift(310, 64, 62, 170, 474, 0), lift(526, 64, 62, 170, 474, Math.PI)],
  props: [crate(130, 470), crate(148, 470, 9), crate(139, 452), crate(190, 260, 10), crate(700, 260), crate(320, 155, 11), crate(560, 155), crate(780, 470, 9), drum(180, 365), drum(716, 365), drum(440, 300)],
  spots: [at(200, 470), at(700, 470), at(110, 365), at(790, 365), at(450, 410), at(450, 155)],
});

/** An airship at its harbor above the clouds. */
export const cloudHarbor: GameMap = opened({
  name: 'Cloud Harbor', theme: 'sky', w: 900, h: 540, sea: 508,
  starts: [{ x: 60, y: 420 }, { x: 850, y: 440, face: -1 }, { x: 180, y: 315 }, { x: 700, y: 335, face: -1 }, { x: 130, y: 205 }, { x: 750, y: 230, face: -1 }, { x: 720, y: 440, face: -1 }, { x: 760, y: 135, face: -1 }],
  partner: { x: 110, y: 420, face: -1 },
  solids: [floor(20, 420, 270, 'wood'), floor(610, 440, 270, 'wood'), floor(640, 335, 210, 'wood'), floor(680, 230, 150, 'wood'), floor(60, 315, 190, 'wood'), { x: 20, y: 352, w: 10, h: 34 }, { x: 640, y: 347, w: 10, h: 53 }, { x: 820, y: 242, w: 10, h: 53 }],
  platforms: [thin(290, 420, 50), thin(560, 440, 50), thin(380, 384, 140), thin(90, 205, 160), thin(250, 315, 60), thin(600, 335, 40), thin(610, 230, 70), thin(700, 135, 120), thin(335, 230, 190)],
  ladders: [ladder(76, 315), ladder(224, 205, 110), ladder(790, 335), ladder(700, 230), ladder(806, 135, 95)],
  glass: [], hatches: [], loads: [lift(328, 50, 52, 190, 424, .4), lift(512, 46, 52, 140, 444, 3.4, .4)],
  props: [crate(130, 420), crate(148, 420, 9), crate(139, 402), crate(660, 440), crate(740, 335, 10), crate(758, 230, 11), crate(446, 384), crate(730, 135, 9), drum(250, 420), drum(832, 440), drum(110, 315)],
  spots: [at(200, 420), at(690, 440), at(200, 315), at(450, 230), at(760, 335), at(190, 205)],
});

/** Inside a giant clock at midnight. Its two weights are the elevators. */
export const midnightClock: GameMap = opened({
  name: 'Midnight Clock', theme: 'clock', w: 900, h: 540, sea: 520,
  starts: [{ x: 130, y: 460 }, { x: 770, y: 460, face: -1 }, { x: 80, y: 355 }, { x: 790, y: 355, face: -1 }, { x: 60, y: 250 }, { x: 830, y: 250, face: -1 }, { x: 130, y: 145 }, { x: 770, y: 145, face: -1 }],
  partner: { x: 200, y: 460, face: -1 },
  solids: [{ x: 0, y: 0, w: 30, h: 540 }, { x: 870, y: 0, w: 30, h: 540 }, floor(30, 460, 230), floor(640, 460, 230), floor(30, 355, 170), floor(700, 355, 170), floor(30, 250, 120), floor(750, 250, 120), floor(30, 145, 210), floor(660, 145, 210)],
  platforms: [thin(200, 355, 60), thin(640, 355, 60), thin(150, 250, 66), thin(684, 250, 66), thin(300, 410, 300), thin(400, 142, 100), thin(300, 190, 66), thin(534, 190, 66)],
  ladders: [ladder(170, 355), ladder(718, 355), ladder(120, 250), ladder(768, 250), ladder(200, 145), ladder(688, 145)],
  glass: [], hatches: [], loads: [lift(262, 36, 30, 130, 464, .9), lift(602, 36, 30, 130, 464, .9 + Math.PI)],
  props: [crate(60, 460), crate(78, 460, 9), crate(820, 460, 10), crate(46, 355), crate(820, 355, 9), crate(800, 145), crate(64, 145, 11), crate(404, 142), drum(224, 460), drum(664, 460), drum(90, 250)],
  spots: [at(150, 460), at(740, 460), at(380, 410), at(520, 410), at(100, 355), at(450, 142)],
});

/** Glass domes at the bottom of the sea around one long elevator. */
export const abyssStation: GameMap = opened({
  name: 'Abyss Station', theme: 'abyss', w: 900, h: 540, sea: 530,
  starts: [{ x: 160, y: 430 }, { x: 760, y: 430, face: -1 }, { x: 120, y: 325 }, { x: 790, y: 325, face: -1 }, { x: 170, y: 220 }, { x: 750, y: 220, face: -1 }, { x: 360, y: 220 }, { x: 540, y: 220, face: -1 }],
  partner: { x: 210, y: 430, face: -1 },
  solids: [{ x: 0, y: 480, w: 900, h: 60, look: 'ground' }, floor(40, 430, 240), floor(620, 430, 240), floor(40, 325, 240), floor(620, 325, 240), floor(300, 220, 110), floor(490, 220, 110), { x: 40, y: 442, w: 10, h: 38 }, { x: 850, y: 442, w: 10, h: 38 }, floor(120, 220, 120), floor(660, 220, 120)],
  platforms: [thin(280, 430, 130), thin(490, 430, 130), thin(280, 325, 130), thin(490, 325, 130), thin(240, 220, 60), thin(600, 220, 60), thin(300, 115, 300)],
  ladders: [ladder(60, 325), ladder(828, 325), ladder(200, 220), ladder(690, 220), ladder(330, 115), ladder(560, 115)],
  glass: [], hatches: [], loads: [lift(417, 66, 92, 112, 468, .7, .4)],
  props: [crate(110, 430), crate(128, 430, 9), crate(790, 430, 10), crate(90, 325), crate(764, 325, 9), crate(724, 220), crate(380, 115, 11), crate(520, 480), crate(538, 480, 9), drum(190, 430), drum(724, 430), drum(150, 220)],
  spots: [at(240, 430), at(670, 430), at(330, 480), at(160, 325), at(730, 325), at(520, 115)],
});

/** A foundry over a river of lava. */
export const emberFoundry: GameMap = opened({
  name: 'Ember Foundry', theme: 'forge', w: 900, h: 540, sea: 496,
  starts: [{ x: 80, y: 440 }, { x: 820, y: 440, face: -1 }, { x: 110, y: 335 }, { x: 800, y: 335, face: -1 }, { x: 110, y: 230 }, { x: 790, y: 230, face: -1 }, { x: 430, y: 440 }, { x: 500, y: 440, face: -1 }],
  partner: { x: 120, y: 440, face: -1 },
  solids: [{ x: 0, y: 440, w: 240, h: 30 }, { x: 660, y: 440, w: 240, h: 30 }, floor(0, 335, 170), floor(730, 335, 170), { x: 320, y: 440, w: 260, h: 16 }, floor(0, 230, 210), floor(690, 230, 210), { x: 0, y: 0, w: 14, h: 440 }, { x: 886, y: 0, w: 14, h: 440 }],
  platforms: [thin(170, 335, 60), thin(670, 335, 60), thin(340, 330, 220), thin(210, 230, 60), thin(630, 230, 60), thin(20, 125, 150), thin(730, 125, 150), thin(360, 150, 180), thin(306, 184, 50), thin(544, 184, 50)],
  ladders: [ladder(140, 335), ladder(748, 335), ladder(180, 230), ladder(708, 230), ladder(140, 125), ladder(748, 125), ladder(372, 330, 110)],
  glass: [], hatches: [], loads: [lift(242, 58, 40, 150, 444, 1.3), lift(600, 58, 40, 150, 444, 1.3 + Math.PI)],
  props: [crate(30, 440), crate(850, 440, 9), crate(60, 335), crate(836, 335, 10), crate(500, 330), crate(60, 230, 9), crate(826, 230), crate(420, 150, 11), drum(200, 440), drum(700, 440), drum(410, 330), drum(850, 125)],
  spots: [at(170, 440), at(760, 440), at(540, 440), at(450, 330), at(90, 335), at(490, 150)],
});
