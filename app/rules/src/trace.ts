// Auto-walls: trace the edge between open floor and solid rock in a map picture.
// The web app samples the picture into a grid of "open" cells; this turns that grid into wall segments:
// marching squares finds the edges, they're chained into lines, and the lines are simplified.

import type { Pt } from "./vision";

/**
 * The outline between open (true) and closed (false) cells, as polylines in cell units
 * (a cell's corner is at whole numbers). The picture's border counts as closed.
 */
export function traceOutlines(open: boolean[], w: number, h: number): Pt[][] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && open[y * w + x];
  // Marching squares over the corners between cells: each corner square looks at the 4 cells around it.
  const segs: [Pt, Pt][] = [];
  for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) {
    const tl = at(x - 1, y - 1), tr = at(x, y - 1), br = at(x, y), bl = at(x - 1, y);
    const code = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
    if (code === 0 || code === 15) continue;
    // Edge midpoints of this corner square (in cell units: the corner square spans x-0.5..x+0.5).
    const T = { x, y: y - 0.5 }, R = { x: x + 0.5, y }, Bm = { x, y: y + 0.5 }, L = { x: x - 0.5, y };
    const add = (a: Pt, b: Pt) => segs.push([a, b]);
    switch (code) {
      case 1: case 14: add(L, Bm); break;
      case 2: case 13: add(Bm, R); break;
      case 3: case 12: add(L, R); break;
      case 4: case 11: add(T, R); break;
      case 6: case 9: add(T, Bm); break;
      case 7: case 8: add(L, T); break;
      case 5: add(L, T); add(Bm, R); break; // saddles: two separate edges
      case 10: add(T, R); add(L, Bm); break;
    }
  }
  return chain(segs);
}

/** Join segments that share ends into polylines. */
function chain(segs: [Pt, Pt][]): Pt[][] {
  const key = (p: Pt) => `${p.x},${p.y}`;
  const ends = new Map<string, number[]>();
  segs.forEach(([a, b], i) => { for (const p of [a, b]) ends.set(key(p), [...(ends.get(key(p)) ?? []), i]); });
  const used = new Uint8Array(segs.length);
  const lines: Pt[][] = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const line = [segs[i][0], segs[i][1]];
    // Grow from the tail, then from the head.
    for (const atEnd of [true, false]) {
      for (;;) {
        const tip = atEnd ? line[line.length - 1] : line[0];
        const next = (ends.get(key(tip)) ?? []).find((j) => !used[j]);
        if (next == null) break;
        used[next] = 1;
        const [a, b] = segs[next];
        const other = key(a) === key(tip) ? b : a;
        if (atEnd) line.push(other); else line.unshift(other);
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Douglas–Peucker: drop points that lie within `tol` of the straight line between their neighbours. */
export function simplifyLine(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  const closed = pts[0].x === pts[pts.length - 1].x && pts[0].y === pts[pts.length - 1].y;
  // A closed loop is split at its farthest point so both halves simplify cleanly.
  if (closed) {
    let far = 0, best = -1;
    for (let i = 1; i < pts.length - 1; i++) { const d = Math.hypot(pts[i].x - pts[0].x, pts[i].y - pts[0].y); if (d > best) { best = d; far = i; } }
    const a = simplifyLine(pts.slice(0, far + 1), tol), b = simplifyLine(pts.slice(far), tol);
    return [...a.slice(0, -1), ...b];
  }
  const [s, e] = [pts[0], pts[pts.length - 1]];
  let idx = 0, max = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const len = Math.hypot(e.x - s.x, e.y - s.y);
    const d = len ? Math.abs((e.x - s.x) * (s.y - p.y) - (s.x - p.x) * (e.y - s.y)) / len : Math.hypot(p.x - s.x, p.y - s.y);
    if (d > max) { max = d; idx = i; }
  }
  if (max <= tol) return [s, e];
  return [...simplifyLine(pts.slice(0, idx + 1), tol).slice(0, -1), ...simplifyLine(pts.slice(idx), tol)];
}

const lineLength = (pts: Pt[]) => pts.reduce((t, p, i) => (i ? t + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);

/**
 * Walls from a grid of open cells: outlines traced, specks shorter than `minLength` (cells) dropped,
 * simplified to within `tolerance` (cells), and scaled by `scale` (cells → squares).
 */
export function wallsFromMask(open: boolean[], w: number, h: number, opts: { tolerance: number; minLength: number; scale: number; offset?: Pt }): { a: Pt; b: Pt }[] {
  const off = opts.offset ?? { x: 0, y: 0 };
  const out: { a: Pt; b: Pt }[] = [];
  for (const line of traceOutlines(open, w, h)) {
    if (lineLength(line) < opts.minLength) continue;
    const s = simplifyLine(line, opts.tolerance);
    for (let i = 1; i < s.length; i++) {
      const a = { x: Math.round((s[i - 1].x * opts.scale + off.x) * 100) / 100, y: Math.round((s[i - 1].y * opts.scale + off.y) * 100) / 100 };
      const b = { x: Math.round((s[i].x * opts.scale + off.x) * 100) / 100, y: Math.round((s[i].y * opts.scale + off.y) * 100) / 100 };
      if (a.x !== b.x || a.y !== b.y) out.push({ a, b });
    }
  }
  return out;
}

/**
 * Which cells are open floor, from RGBA pixels: a cell is rock when it's darker than `threshold` (0–1).
 * Small holes and specks are cleaned up (a cell takes the majority of its 3 × 3 neighbourhood).
 */
export function openCells(rgba: Uint8ClampedArray | number[], w: number, h: number, threshold: number): boolean[] {
  const raw: boolean[] = new Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2], a = rgba[i * 4 + 3];
    const v = (Math.max(r, g, b) / 255) * (a / 255);
    raw[i] = v > threshold;
  }
  const out: boolean[] = new Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, k = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      k++; if (raw[yy * w + xx]) n++;
    }
    out[y * w + x] = n * 2 > k;
  }
  return out;
}
