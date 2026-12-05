// Floor tiles and wall textures: every one the app offers is drawn, the right size, and repeats without a seam (the
// jump across a wrapped edge is no bigger than the biggest between neighbouring rows or columns inside). Rooms use real ones.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FLOOR_TILES, ROOM_KINDS, WALL_STYLES, floorTile, wallStyle } from "../src";

const ROOT = join(__dirname, "../../..");
/** Python (with Pillow) measures each picture: its size, and the jump across the wrapped edge against the biggest
 *  jump between neighbouring columns (rows) inside it: a seam would stand out above every inner step. */
const measure = (files: string[]) => JSON.parse(execFileSync("python3", ["-c", `
import sys, json
import numpy as np
from PIL import Image
out = {}
for f in sys.argv[1:]:
    a = np.asarray(Image.open(f).convert("RGB")).astype(float)
    # the biggest step between neighbouring columns (rows) inside the picture
    inner_x = np.abs(np.diff(a, axis=1)).mean(axis=(0, 2)).max()
    inner_y = np.abs(np.diff(a, axis=0)).mean(axis=(1, 2)).max()
    seam_x = np.abs(a[:, 0] - a[:, -1]).mean()
    seam_y = np.abs(a[0] - a[-1]).mean()
    # A jump under 2 levels (of 255) can't be seen, whatever the inner steps (smooth ground, after compression).
    out[f] = {"w": a.shape[1], "h": a.shape[0], "ratio_x": 0 if seam_x < 2 else seam_x / max(inner_x, 1e-6), "ratio_y": 0 if seam_y < 2 else seam_y / max(inner_y, 1e-6)}
print(json.dumps(out))
`, ...files], { encoding: "utf8" }));

describe("floors and walls", () => {
  it("every floor tile is drawn, 512 px square (2 × 2 squares), and repeats without a seam both ways", () => {
    const files = FLOOR_TILES.map((f) => join(ROOT, "app/data/art/tiles", `${f.id}.webp`));
    for (const f of files) expect(existsSync(f), f).toBe(true);
    const m = measure(files);
    for (const f of files) {
      expect([m[f].w, m[f].h], f).toEqual([512, 512]);
      expect(m[f].ratio_x, `${f} left/right seam`).toBeLessThan(1.15);
      expect(m[f].ratio_y, `${f} top/bottom seam`).toBeLessThan(1.15);
    }
  });
  it("every wall texture is drawn, a 512 × 128 strip that repeats along the wall", () => {
    const files = WALL_STYLES.map((w) => join(ROOT, "app/data/art/walls", `${w.id}.webp`));
    for (const f of files) expect(existsSync(f), f).toBe(true);
    const m = measure(files);
    for (const f of files) {
      expect([m[f].w, m[f].h], f).toEqual([512, 128]);
      expect(m[f].ratio_x, `${f} seam`).toBeLessThan(1.15);
    }
  });
  it("every kind of room has a real floor and wall style", () => {
    for (const k of ROOM_KINDS) {
      expect(floorTile(k.floor), `${k.id} floor`).toBeTruthy();
      expect(wallStyle(k.wall), `${k.id} wall`).toBeTruthy();
    }
    expect(new Set(FLOOR_TILES.map((f) => f.id)).size).toBe(FLOOR_TILES.length);
    expect(FLOOR_TILES.length).toBeGreaterThanOrEqual(15);
    expect(WALL_STYLES.length).toBeGreaterThanOrEqual(6);
  });
});
