import { describe, expect, it } from "vitest";
import { decodeExplored, encodeExplored, exploreFrom, EXPLORE_RES, type Explored, blocked, canSee, inPolygon, sightPolygon, type Viewer, type Wall, defaultGrid, distanceFeet, diagonals, fogged, freeSquares, leavesReach, distance3d, placeToken, monsterSpeed, overlaySize, raceSpeed, snap, snapOverlay, templateCells, tokenFogged, tokensInTemplate, type Template, tokensForEncounter, upsert, emptyEncounter, type Scene } from "../src";

const scene = (): Scene => ({ id: "s", name: "S", width: 700, height: 420, grid: defaultGrid(), tokens: [] });

describe("tabletop helpers", () => {
  it("snaps to whole squares and keeps big tokens on the map", () => {
    expect(snap(scene(), 3.4, 2.6)).toEqual({ x: 3, y: 3 });
    expect(snap(scene(), 50, -4, 2)).toEqual({ x: 8, y: 0 }); // 10 × 6 squares
  });
  it("counts straight squares as 5 ft; diagonals go 5, 10, 5, 10", () => {
    expect(distanceFeet({ x: 0, y: 0 }, { x: 6, y: 0 })).toBe(30);
    expect(distanceFeet({ x: 0, y: 0 }, { x: 0, y: 6 }, 10)).toBe(60);
    expect([1, 2, 3, 4].map((n) => distanceFeet({ x: 0, y: 0 }, { x: n, y: n }))).toEqual([5, 15, 20, 30]);
    expect(distanceFeet({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(25); // 3 diagonals (5 + 10 + 5) and 1 straight
    // The count carries on through the turn: after one diagonal, the next costs 10.
    expect(distanceFeet({ x: 0, y: 0 }, { x: 1, y: 1 }, 5, 1)).toBe(10);
    expect(distanceFeet({ x: 0, y: 0 }, { x: 2, y: 2 }, 5, 1)).toBe(15);
    expect(diagonals({ x: 0, y: 0 }, { x: 3, y: -2 })).toBe(2);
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

describe("overlays", () => {
  it("start at the map's scale, keep the picture's shape, and are no wider than the map", () => {
    expect(overlaySize(scene(), 280, 140)).toEqual({ w: 4, h: 2 }); // 70 px squares
    expect(overlaySize(scene(), 7000, 3500)).toEqual({ w: 10, h: 5 });
  });
  it("sit on quarter squares and keep part of themselves on the map", () => {
    expect(snapOverlay(scene(), 2.3, 1.13, 3, 2)).toEqual({ x: 2.25, y: 1.25 });
    expect(snapOverlay(scene(), -10, 50, 3, 2)).toEqual({ x: -2.5, y: 5.5 });
  });
});

describe("area templates", () => {
  const big = (): Scene => ({ id: "s", name: "S", width: 1400, height: 1400, grid: defaultGrid(), tokens: [] });
  const tp = (kind: Template["kind"], size: number, angle = 0): Template => ({ id: "t", kind, x: 10, y: 10, size, angle, color: "#000000", by: "", byName: "" });
  it("a 10 ft radius covers the 12 squares whose centres are within 2 squares", () => {
    expect(templateCells(big(), tp("circle", 10))).toHaveLength(12);
    expect(templateCells(big(), tp("circle", 20))).toHaveLength(52);
  });
  it("a 15 ft cone points the way it's aimed and widens to its length", () => {
    // From the middle of a square's edge: 3 squares out, 3 wide at the end (half a square or more counts).
    const right = templateCells(big(), { ...tp("cone", 15), y: 10.5 });
    expect(right).toEqual(expect.arrayContaining([{ x: 10, y: 10 }, { x: 11, y: 10 }, { x: 12, y: 9 }, { x: 12, y: 10 }, { x: 12, y: 11 }]));
    expect(right.every((c) => c.x >= 10 && c.x <= 12)).toBe(true);
    const down = templateCells(big(), { ...tp("cone", 15, 90), x: 10.5 });
    expect(down.every((c) => c.y >= 10)).toBe(true);
    expect(templateCells(big(), tp("cone", 15, 45))).toHaveLength(6); // diagonal from a corner
  });
  it("a 30 ft line is 6 squares long and 1 wide; a 10 ft cube is 2 × 2", () => {
    expect(templateCells(big(), { ...tp("line", 30), y: 10.5 })).toHaveLength(6);
    expect(templateCells(big(), tp("square", 10, 135))).toEqual(expect.arrayContaining([{ x: 8, y: 10 }, { x: 9, y: 11 }]));
    expect(templateCells(big(), tp("square", 10, 135))).toHaveLength(4);
  });
  it("finds the creatures inside, counting every square of a big one", () => {
    const s = big();
    s.tokens = [
      { id: "a", name: "A", x: 11, y: 10, size: 1, layer: "objects", kind: "monster", color: "#000000" },
      { id: "b", name: "B", x: 13, y: 8, size: 2, layer: "objects", kind: "character", color: "#000000" },
      { id: "c", name: "C", x: 1, y: 1, size: 1, layer: "objects", kind: "monster", color: "#000000" },
      { id: "d", name: "Rug", x: 9, y: 9, size: 1, layer: "map", kind: "object", color: "#000000" },
    ];
    expect(tokensInTemplate(s, tp("circle", 20), s.tokens).map((t) => t.name)).toEqual(["A", "B"]);
  });
});

describe("fog, reach and speed", () => {
  it("fog hides everything until revealed; later areas win", () => {
    const s = scene();
    expect(fogged(s, 1, 1)).toBe(false);
    s.fog = { enabled: true, areas: [{ x: 0, y: 0, w: 4, h: 4, reveal: true }, { x: 2, y: 2, w: 1, h: 1, reveal: false }] };
    expect([fogged(s, 1.5, 1.5), fogged(s, 2.5, 2.5), fogged(s, 6.5, 1.5)]).toEqual([false, true, true]);
    expect(tokenFogged(s, { id: "t", name: "T", x: 3, y: 3, size: 2, layer: "objects", kind: "monster", color: "#000000" })).toBe(false); // one square shows
    expect(tokenFogged(s, { id: "t", name: "T", x: 6, y: 1, size: 1, layer: "objects", kind: "monster", color: "#000000" })).toBe(true);
  });
  it("warns when you leave an enemy's reach, not when you stay next to it", () => {
    const me = { id: "me", name: "Me", x: 5, y: 5, size: 1, layer: "objects" as const, kind: "character" as const, color: "#000000" };
    const wolf = { id: "w", name: "Wolf", x: 6, y: 5, size: 1, layer: "objects" as const, kind: "monster" as const, color: "#000000" };
    const dead = { ...wolf, id: "d", name: "Dead", x: 4, y: 5, status: "down" };
    expect(leavesReach(me, me, { x: 2, y: 5 }, [me, wolf, dead]).map((t) => t.name)).toEqual(["Wolf"]);
    expect(leavesReach(me, me, { x: 6, y: 6 }, [me, wolf])).toEqual([]);
  });
  it("height: a flyer out of reach draws no attack; the ruler counts the climb", () => {
    const me = { id: "me", name: "Me", x: 5, y: 5, size: 1, layer: "objects" as const, kind: "character" as const, color: "#000000", elevation: 30 };
    const wolf = { id: "w", name: "Wolf", x: 6, y: 5, size: 1, layer: "objects" as const, kind: "monster" as const, color: "#000000" };
    expect(leavesReach(me, me, { x: 2, y: 5 }, [me, wolf])).toEqual([]);
    expect(leavesReach({ ...me, elevation: 5 }, me, { x: 2, y: 5 }, [me, wolf])).toHaveLength(1);
    expect(distance3d({ x: 0, y: 0, elevation: 30 }, { x: 2, y: 0 })).toBe(30);
    expect(distance3d({ x: 0, y: 0, elevation: 5 }, { x: 4, y: 0 })).toBe(20);
  });
  it("free placement keeps twentieths of a square; normal tokens snap", () => {
    const t = { id: "t", name: "T", x: 0, y: 0, size: 1, layer: "objects" as const, kind: "object" as const, color: "#000000" };
    expect(placeToken(scene(), t, 3.43, 2.61)).toEqual({ x: 3, y: 3 });
    expect(placeToken(scene(), { ...t, free: true }, 3.43, 2.61)).toEqual({ x: 3.45, y: 2.6 });
    expect(placeToken(scene(), { ...t, free: true }, 30, -1)).toEqual({ x: 9, y: 0 });
  });
  it("reads speeds", () => {
    expect(monsterSpeed({ features: [{ name: "Ambush", text: "Speed 40 ft. It starts hidden." }] })).toBe(40);
    expect(monsterSpeed({})).toBe(30);
    expect(raceSpeed("30 feet")).toBe(30);
  });
});

describe("hand-drawn fog", () => {
  it("lasso shapes and brush strokes reveal only what they cover; free rectangles aren't tied to squares", () => {
    const s = scene();
    s.fog = { enabled: true, areas: [
      { shape: "poly", x: 0, y: 0, w: 0, h: 0, points: [{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 1, y: 4 }], reveal: true },
      { shape: "brush", x: 0, y: 0, w: 0, h: 0, points: [{ x: 6, y: 1 }, { x: 9, y: 1 }], r: 0.5, reveal: true },
      { shape: "rect", x: 2.25, y: 4.5, w: 1.5, h: 0.75, reveal: true },
    ] };
    expect([fogged(s, 1.5, 1.5), fogged(s, 3.5, 3.5)]).toEqual([false, true]); // inside / outside the triangle
    expect([fogged(s, 7.5, 1.2), fogged(s, 7.5, 2)]).toEqual([false, true]); // on / off the stroke
    expect([fogged(s, 3, 5), fogged(s, 2, 5)]).toEqual([false, true]);
  });
});

describe("walls, light and sight", () => {
  const wall = (ax: number, ay: number, bx: number, by: number, extra = {}): Wall => ({ id: `${ax}${ay}${bx}${by}`, a: { x: ax, y: ay }, b: { x: bx, y: by }, ...extra });
  it("walls block sight; open doors don't", () => {
    const walls = [wall(5, 0, 5, 10)];
    expect(blocked({ x: 2, y: 5 }, { x: 8, y: 5 }, walls)).toBe(true);
    expect(blocked({ x: 2, y: 5 }, { x: 4, y: 5 }, walls)).toBe(false);
    expect(blocked({ x: 2, y: 5 }, { x: 8, y: 5 }, [wall(5, 0, 5, 10, { door: true, open: true })])).toBe(false);
  });
  it("in the dark you need light or darkvision; in daylight, a clear line is enough", () => {
    const me: Viewer = { at: { x: 1.5, y: 1.5 }, darkvision: 0 };
    const elf: Viewer = { at: { x: 1.5, y: 1.5 }, darkvision: 12 };
    const far = { x: 9.5, y: 1.5 };
    expect(canSee(far, [me], [], [], "bright")).toBe(true);
    expect(canSee(far, [me], [], [], "dark")).toBe(false);
    expect(canSee(far, [elf], [], [], "dark")).toBe(true);
    expect(canSee(far, [me], [{ at: { x: 9, y: 2 }, range: 4 }], [], "dark")).toBe(true); // a torch there
    expect(canSee(far, [me], [{ at: { x: 9, y: 2 }, range: 4 }], [wall(5, 0, 5, 10)], "dark")).toBe(false); // but a wall between
  });
  it("the sight polygon stops at walls and stays round in the open", () => {
    const poly = sightPolygon({ x: 5, y: 5 }, [wall(7, 0, 7, 10)], { w: 20, h: 10 });
    expect(inPolygon({ x: 6.5, y: 5 }, poly)).toBe(true);
    expect(inPolygon({ x: 8, y: 5 }, poly)).toBe(false);
    const round = sightPolygon({ x: 10, y: 5 }, [], { w: 20, h: 20 }, 3);
    expect(inPolygon({ x: 12.5, y: 5 }, round)).toBe(true);
    expect(inPolygon({ x: 12.4, y: 7.4 }, round)).toBe(false);
  });
});

describe("explored areas", () => {
  it("remembers what the viewers saw, and keeps it after they move on", () => {
    const s: Scene = { id: "s", name: "S", width: 700, height: 420, grid: defaultGrid(), tokens: [], vision: { enabled: false, lighting: "dark", shared: true } };
    const torch = (x: number, y: number) => ({ id: "t", name: "T", x, y, size: 1, layer: "objects" as const, kind: "light" as const, color: "#000000", light: { bright: 5, dim: 0 } });
    s.tokens = [torch(1, 1)];
    const first = exploreFrom(s, undefined, [{ at: { x: 1.5, y: 1.5 }, darkvision: 0 }])!;
    const seen = (x: Explored, px: number, py: number) => decodeExplored(x, x.w, x.h)[Math.floor(py * EXPLORE_RES) * x.w + Math.floor(px * EXPLORE_RES)] === 1;
    expect(seen(first, 1.5, 1.5)).toBe(true);
    expect(seen(first, 8.5, 4.5)).toBe(false);
    // The torch moves away: the first spot is still remembered, the new one is added.
    s.tokens = [torch(8, 4)];
    const second = exploreFrom(s, first, [{ at: { x: 8.5, y: 4.5 }, darkvision: 0 }])!;
    expect(seen(second, 1.5, 1.5)).toBe(true);
    expect(seen(second, 8.5, 4.5)).toBe(true);
    expect(exploreFrom(s, second, [{ at: { x: 8.5, y: 4.5 }, darkvision: 0 }])).toBeNull(); // nothing new
  });
  it("round-trips the bits", () => {
    const cells = new Uint8Array([1, 0, 0, 1, 1, 1, 0]);
    expect([...decodeExplored(encodeExplored(cells, 7, 1), 7, 1)]).toEqual([...cells]);
  });
});

describe("batch B: family pictures, auras, the turn clock", async () => {
  const { monsterFamily, cleanAura, vttView, advance } = await import("../src");
  it("monster families come from the name", () => {
    expect(monsterFamily("Ghoul 2")).toBe("ghoul");
    expect(monsterFamily("Defias Thug #12")).toBe("defias thug");
    expect(monsterFamily("Hogger")).toBe("hogger");
  });
  it("a monster without its own picture uses its family's", () => {
    const s = scene();
    s.tokens.push({ id: "a", name: "Ghoul 1", x: 0, y: 0, size: 1, layer: "objects", kind: "monster", color: "#000000" });
    s.tokens.push({ id: "b", name: "Ghoul 2", x: 1, y: 0, size: 1, layer: "objects", kind: "monster", color: "#000000", image: "own.png" });
    const v = { activeScene: "s", scenes: [s], monsterImages: { ghoul: "ghoul.png" } };
    const toks = vttView(v, emptyEncounter(), () => undefined, true).scenes[0].tokens;
    expect(toks.map((t) => t.image)).toEqual(["ghoul.png", "own.png"]);
    expect(vttView(v, emptyEncounter(), () => undefined, false, "p").monsterImages).toBeUndefined();
  });
  it("auras are tidied: 5 ft steps, a real colour, none at 0", () => {
    expect(cleanAura({ radius: 12, color: "#ABCDEF", label: "  Devotion Aura " })).toEqual({ radius: 10, color: "#abcdef", label: "Devotion Aura" });
    expect(cleanAura({ radius: 10, color: "red" })?.color).toMatch(/^#/);
    expect(cleanAura({ radius: 0 })).toBeUndefined();
    expect(cleanAura(null)).toBeUndefined();
  });
  it("each turn starts the clock", () => {
    let e = upsert(emptyEncounter(), { key: "a", name: "A", init: 15 });
    expect(e.turnAt).toBeGreaterThan(0);
    e = upsert({ ...e, timer: 60 }, { key: "b", name: "B", init: 10 });
    expect(e.timer).toBe(60);
    const before = e.turnAt!;
    e = advance({ ...e, turnAt: before - 5000 });
    expect(e.turnAt!).toBeGreaterThanOrEqual(before);
  });
});

describe("batch C: weather and burning lights", async () => {
  const { cleanWeather, burnKey, burnText, LIGHT_BURN } = await import("../src");
  it("weather is one of the kinds, light to heavy; a storm brings lightning", () => {
    expect(cleanWeather({ kind: "snow", intensity: 7 })).toEqual({ kind: "snow", intensity: 3 });
    expect(cleanWeather({ kind: "storm" })).toEqual({ kind: "storm", intensity: 2, lightning: true });
    expect(cleanWeather({ kind: "lava rain" })).toBeUndefined();
  });
  it("torches and candles burn an hour; a lantern six hours of oil, hood up or down", () => {
    expect(LIGHT_BURN.torch.minutes).toBe(60);
    expect(LIGHT_BURN.lantern).toMatchObject({ minutes: 360, fuel: "flask-of-oil" });
    expect(burnKey("hooded-lantern")).toBe("lantern");
    expect(burnKey("wall-torch")).toBeUndefined();
    expect([burnText(42.3), burnText(60), burnText(310)]).toEqual(["43 min", "1 h", "5 h 10 min"]);
  });
});
