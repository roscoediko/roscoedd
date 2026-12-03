// Auto-walls: read the map picture in the browser and trace walls where open floor meets dark rock.

import { openCells, wallsFromMask, type Pt, type SceneView } from "@azeroth/rules";
import { mediaUrl } from "./api";

export interface AutoWallOptions {
  /** Anything darker than this (0–1) is rock. */
  threshold: number;
  /** How closely the walls follow the edge, in squares (smaller is more detailed, with more walls). */
  detail: number;
  /** Ignore outlines shorter than this, in squares (specks, rubble). */
  minLength: number;
}

const pictures = new Map<string, Promise<HTMLImageElement>>();
function picture(file: string) {
  if (!pictures.has(file)) pictures.set(file, new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error("Couldn't read the map picture."));
    img.src = mediaUrl(file);
  }));
  return pictures.get(file)!;
}

/** Walls (in squares) traced from the scene's picture. */
export async function traceWalls(scene: SceneView, opts: AutoWallOptions): Promise<{ a: Pt; b: Pt }[]> {
  if (!scene.image) return [];
  const img = await picture(scene.image);
  const g = scene.grid;
  // About 5 cells per square, and no more than ~350 across, so tracing stays quick on big maps.
  const cellPx = Math.max(2, g.size / 5, Math.max(img.naturalWidth, img.naturalHeight) / 350);
  const w = Math.max(1, Math.round(img.naturalWidth / cellPx)), h = Math.max(1, Math.round(img.naturalHeight / cellPx));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h); // shrinking averages each cell's pixels
  const open = openCells(ctx.getImageData(0, 0, w, h).data, w, h, opts.threshold);
  const sx = img.naturalWidth / w; // picture pixels per cell
  const perCell = sx / g.size; // squares per cell
  return wallsFromMask(open, w, h, {
    tolerance: opts.detail / perCell,
    minLength: opts.minLength / perCell,
    scale: perCell,
    offset: { x: -g.offsetX / g.size, y: -g.offsetY / g.size },
  });
}

/**
 * A good starting "rock is darker than" for this picture: half the brightness of its darkest floor
 * (the 10th percentile of everything that isn't black), kept between 2% and 15%.
 */
export async function suggestThreshold(scene: SceneView): Promise<number> {
  if (!scene.image) return 0.05;
  const img = await picture(scene.image);
  const w = Math.max(1, Math.round(img.naturalWidth / 4)), h = Math.max(1, Math.round(img.naturalHeight / 4));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const vals: number[] = [];
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.max(d[i], d[i + 1], d[i + 2]) / 255) * (d[i + 3] / 255);
    if (v > 0.015) vals.push(v);
  }
  if (!vals.length) return 0.05;
  vals.sort((a, b) => a - b);
  return Math.round(Math.max(0.02, Math.min(0.15, vals[Math.floor(vals.length * 0.1)] / 2)) * 100) / 100;
}
