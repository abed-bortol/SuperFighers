import { expect, it } from 'vitest';
import { MAPS } from '../shared/map.ts';
import { frameAll, settle } from '../client/src/camera.ts';

it('keeps every fighter in view, anywhere in the room and on any screen shape', () => {
  for (const room of MAPS) for (const aspect of [1.2, 1.6, 1.95, 2.8]) for (let i = 0; i < 3000; i++) {
    const n = 2 + i % 7, points = Array.from({ length: n }, () => ({ x: 5 + Math.random() * (room.w - 10), y: 60 + Math.random() * (Math.min(room.h - 6, room.sea + 20) - 60) }));
    const v = settle(frameAll(points, 380, aspect, room), aspect, room);
    // feet and head both visible; one check per picture keeps this quick
    const lost = points.filter(p => !(Math.abs(p.x - v.cx) <= v.halfW && p.y <= v.cy + v.halfH && p.y - 27 >= v.cy - v.halfH));
    if (lost.length) expect.fail(`${room.name}, ${aspect}: ${JSON.stringify(lost)}`);
  }
});
it('zooms in when fighters are close and out when they are far apart', () => {
  const wide = (gap: number) => frameAll([{ x: 100, y: 290 }, { x: 100 + gap, y: 290 }], 380, 1.9).wide;
  expect(wide(40)).toBe(380); expect(wide(600)).toBeGreaterThan(700);
});
