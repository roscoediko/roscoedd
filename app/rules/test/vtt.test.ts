import { describe, expect, it } from "vitest";
import { defaultGrid, distanceFeet, freeSquares, snap, tokensForEncounter, upsert, emptyEncounter, type Scene } from "../src";

const scene = (): Scene => ({ id: "s", name: "S", width: 700, height: 420, grid: defaultGrid(), tokens: [] });

describe("tabletop helpers", () => {
  it("snaps to whole squares and keeps big tokens on the map", () => {
    expect(snap(scene(), 3.4, 2.6)).toEqual({ x: 3, y: 3 });
    expect(snap(scene(), 50, -4, 2)).toEqual({ x: 8, y: 0 }); // 10 × 6 squares
  });
  it("counts every square as 5 feet, diagonals too", () => {
    expect(distanceFeet({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(20);
    expect(distanceFeet({ x: 0, y: 0 }, { x: 6, y: 0 }, 10)).toBe(60);
  });
  it("finds free squares around a point, skipping taken ones", () => {
    const s = scene();
    s.tokens.push({ id: "t", name: "T", x: 5, y: 3, size: 1, layer: "objects", kind: "object", color: "#000000" });
    const spots = freeSquares(s, { x: 5, y: 3 }, 9);
    expect(spots).toHaveLength(9);
    expect(spots).not.toContainEqual({ x: 5, y: 3 });
    expect(new Set(spots.map((p) => `${p.x},${p.y}`)).size).toBe(9);
  });
  it("makes tokens for the fight: hidden monsters on the GM layer, nobody twice", () => {
    let e = upsert(emptyEncounter(), { key: "c1", name: "Ana", init: 10, characterId: "c1" });
    e = upsert(e, { key: "m-1", name: "Wolf", init: 5, monster: { hidden: true } as never });
    const s = scene();
    const add = tokensForEncounter(s, e, { x: 2, y: 2 });
    expect(add.map((t) => [t.name, t.layer, t.kind])).toEqual([["Ana", "objects", "character"], ["Wolf", "gm", "monster"]]);
    s.tokens.push(...add.map((t, i) => ({ ...t, id: String(i) })));
    expect(tokensForEncounter(s, e, { x: 2, y: 2 })).toEqual([]);
  });
});
