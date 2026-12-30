// The small tools every picture is painted with.
export const canvas = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); return c;
};
export const R = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
export const windowAt = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, lit = false) => {
  R(g, x, y, w, h, '#0a1519'); R(g, x + 2, y + 2, w - 4, h - 4, lit ? '#e0a94e' : '#1f5f69'); R(g, x + w / 2 - 1, y + 2, 2, h - 4, '#0a1519');
  R(g, x + 4, y + 4, 6, 2, lit ? '#fff0b8' : '#7fd0cf'); R(g, x + 4, y + 7, 3, 1, lit ? '#fff0b8' : '#7fd0cf');
};
export const stripes = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => { R(g, x, y, w, h, '#ffc62e'); for (let i = 0; i < w; i++) for (let k = 0; k < h; k++) if ((i + k) % 8 < 4) R(g, x + i, y + k, 1, 1, '#1a1412'); };
export const rail = (g: CanvasRenderingContext2D, x: number, y: number, w: number) => { for (let k = 0; k <= w; k += 14) R(g, x + k, y - 13, 1, 13, '#31565c'); R(g, x, y - 13, w + 1, 1, '#5f9296'); R(g, x, y - 7, w + 1, 1, '#31565c'); };
