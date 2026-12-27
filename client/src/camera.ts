// Chooses what the camera should show.
import { ROOM } from '../../shared/map.ts';

type Room = { w: number; h: number };
export interface Point { x: number; y: number }
const EDGE = 75; // free space kept around the outermost fighters

/** Close when everyone is together, wide enough for all of them when they spread out. */
export function frameAll(points: Point[], near: number, aspect: number, room: Room = ROOM) {
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
  const most = Math.max(room.w + 140, (room.h + 60) * aspect);
  return {
    x: (left + right) / 2, y: (top + bottom) / 2 - 34,
    wide: Math.min(most, Math.max(near, right - left + EDGE * 2, (bottom - top + EDGE * 2) * aspect)),
  };
}

/** Keep the view inside the room, or centred when it is wider than the room. */
export function settle(cam: Point & { wide: number }, aspect: number, room: Room = ROOM) {
  const halfW = cam.wide / 2, halfH = halfW / aspect;
  return { halfW, halfH,
    cx: cam.wide > room.w ? room.w / 2 : Math.max(halfW, Math.min(room.w - halfW, cam.x)),
    cy: Math.min(room.h - halfH, cam.y) };
}
