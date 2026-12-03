import { describe, expect, it } from "vitest";
import { openCells, simplifyLine, traceOutlines, wallsFromMask, blocked, type Wall } from "../src";

const grid = (rows: string[]) => ({ open: rows.join("").split("").map((c) => c === "."), w: rows[0].length, h: rows.length });

describe("auto-walls", () => {
  it("a square room is traced as one closed outline, simplified to its 4 sides", () => {
    const g = grid(["######", "#....#", "#....#", "#....#", "######"]);
    const lines = traceOutlines(g.open, g.w, g.h);
    expect(lines).toHaveLength(1);
    const walls = wallsFromMask(g.open, g.w, g.h, { tolerance: 0.3, minLength: 1, scale: 1 });
    expect(walls.length).toBeLessThanOrEqual(8);
    // The walls enclose the room: from inside, the outside can't be seen.
    const ws: Wall[] = walls.map((w, i) => ({ id: String(i), ...w }));
    expect(blocked({ x: 3, y: 2.5 }, { x: 3, y: -2 }, ws)).toBe(true);
    expect(blocked({ x: 2, y: 2.5 }, { x: 4, y: 2.5 }, ws)).toBe(false);
  });
  it("a pillar inside a room gets its own outline; specks are dropped", () => {
    const g = grid(["#########", "#.......#", "#..##...#", "#..##...#", "#.......#", "#.....#.#", "#.......#", "#########"]);
    expect(traceOutlines(g.open, g.w, g.h)).toHaveLength(3);
    const walls = wallsFromMask(g.open, g.w, g.h, { tolerance: 0.3, minLength: 6, scale: 1 });
    const ws: Wall[] = walls.map((w, i) => ({ id: String(i), ...w }));
    expect(blocked({ x: 1.5, y: 3 }, { x: 6.5, y: 3 }, ws)).toBe(true); // the pillar is a wall
    expect(blocked({ x: 5.5, y: 4.5 }, { x: 7.5, y: 5.5 }, ws)).toBe(false); // the 1-cell speck was dropped
  });
  it("simplifies a straight wiggle-free line to its ends", () => {
    expect(simplifyLine([{ x: 0, y: 0 }, { x: 1, y: 0.05 }, { x: 2, y: 0 }, { x: 3, y: 0.02 }], 0.1)).toEqual([{ x: 0, y: 0 }, { x: 3, y: 0.02 }]);
  });
  it("reads open floor from pixels by brightness, cleaning up stray pixels", () => {
    const w = 5, h = 5, px: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const floor = x > 0 && x < 4 && y > 0 && y < 4 && !(x === 2 && y === 2); // a dark speck in the middle
      px.push(...(floor ? [120, 110, 100, 255] : [5, 5, 5, 255]));
    }
    const open = openCells(px, w, h, 0.15);
    expect(open[2 * w + 2]).toBe(true); // the speck is cleaned up
    expect(open[0]).toBe(false);
  });
});
