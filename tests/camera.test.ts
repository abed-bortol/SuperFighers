import { expect, it } from 'vitest';
import { MAPS } from '../shared/map.ts';
import { frameAll, settle } from '../client/src/camera.ts';

it('keeps every fighter in view, anywhere in the room and on any screen shape', () => {
  for (const room of MAPS) for (const aspect of [1.2, 1.6, 1.95, 2.8]) for (let i = 0; i < 3000; i++) {
    const n = 2 + i % 7, points = Array.from({ length: n }, () => ({ x: 5 + Math.random() * (room.w - 10), y: 60 + Math.random() * (room.sea - 39) }));
    const v = settle(frameAll(points, 380, aspect, room), aspect, room);
    for (const p of points) {
      expect(Math.abs(p.x - v.cx)).toBeLessThanOrEqual(v.halfW); // feet and head both visible
      expect(p.y).toBeLessThanOrEqual(v.cy + v.halfH); expect(p.y - 27).toBeGreaterThanOrEqual(v.cy - v.halfH);
    }
  }
});
it('zooms in when fighters are close and out when they are far apart', () => {
  const wide = (gap: number) => frameAll([{ x: 100, y: 290 }, { x: 100 + gap, y: 290 }], 380, 1.9).wide;
  expect(wide(40)).toBe(380); expect(wide(600)).toBeGreaterThan(700);
});
