// Chooses what the camera should show.
import { ROOM } from '../../shared/map.ts';

export interface Point { x: number; y: number }
const EDGE = 75; // free space kept around the outermost fighters

/** Close when everyone is together, wide enough for all of them when they spread out. */
export function frameAll(points: Point[], near: number, aspect: number) {
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const most = Math.max(900, 440 * aspect);
  return {
    x: (left + right) / 2, y: (top + bottom) / 2 - 34,
    wide: Math.min(most, Math.max(near, right - left + EDGE * 2, (bottom - top + EDGE * 2) * aspect)),
  };
}

/** Keep the view inside the room, or centred when it is wider than the room. */
export function settle(cam: Point & { wide: number }, aspect: number) {
  const halfW = cam.wide / 2, halfH = halfW / aspect;
  return { halfW, halfH,
    cx: cam.wide > ROOM.w ? ROOM.w / 2 : Math.max(halfW, Math.min(ROOM.w - halfW, cam.x)),
    cy: Math.min(ROOM.h - halfH, cam.y) };
}
