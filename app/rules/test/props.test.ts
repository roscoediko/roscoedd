// The prop library: a few hundred painted top-down pieces (doors, traps, chests, racks, tents, trees...) the DM drops
// onto a map, resizes and turns to any angle. Doors are real doors, traps start hidden, fires give light.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PROPS, PROP_CATEGORIES, prop, propDoorLine, propImage, searchProps, snapAngle } from "../src";

const ROOT = join(__dirname, "../../..");

describe("prop library", () => {
  it("has a few hundred props, each with its own id and name, in categories of at least ten", () => {
    expect(PROPS.length).toBeGreaterThanOrEqual(300);
    expect(new Set(PROPS.map((p) => p.id)).size).toBe(PROPS.length);
    expect(new Set(PROPS.map((p) => p.name)).size).toBe(PROPS.length);
    for (const c of PROP_CATEGORIES) expect(PROPS.filter((p) => p.category === c).length, c).toBeGreaterThanOrEqual(10);
    for (const p of PROPS) {
      expect(p.id).toMatch(/^[a-z0-9-]+$/);
      expect(p.w, p.id).toBeGreaterThan(0);
      expect(p.h, p.id).toBeGreaterThan(0);
      expect(p.w * 4 % 1, p.id).toBe(0); // quarter squares
      expect(p.h * 4 % 1, p.id).toBe(0);
      expect(p.desc.length, p.id).toBeGreaterThan(10);
    }
  });
  it("covers what was asked for: doors, tents, traps, weapons and racks, chests", () => {
    for (const id of ["wooden-door", "double-doors", "portcullis", "small-tent", "large-tent", "bear-trap", "spike-pit", "sword-rack", "spear-rack", "longsword", "wooden-chest", "open-chest-with-gold", "campfire", "barrel", "crate"])
      expect(prop(id), id).toBeTruthy();
    expect(PROPS.filter((p) => p.door).length).toBeGreaterThanOrEqual(10);
    expect(PROPS.filter((p) => p.trap).length).toBeGreaterThanOrEqual(10);
    expect(PROPS.filter((p) => p.light).length).toBeGreaterThanOrEqual(20);
    // every trap is in the Traps category and every door in Doors and gates
    for (const p of PROPS.filter((x) => x.trap)) expect(p.category).toBe("Traps");
    for (const p of PROPS.filter((x) => x.door)) expect(p.category).toBe("Doors and gates");
  });
  it("lights are sensible: fires flicker, sizes in feet", () => {
    expect(prop("campfire")!.light).toMatchObject({ bright: 20, dim: 20, flicker: true });
    for (const p of PROPS.filter((x) => x.light)) {
      expect(p.light!.bright + p.light!.dim, p.id).toBeGreaterThan(0);
      expect(p.light!.color, p.id).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
  it("search matches names, categories and tags, every word", () => {
    expect(searchProps("door").some((p) => p.id === "wooden-door")).toBe(true);
    expect(searchProps("trap").every((p) => p.trap || /trap/i.test(p.name + (p.tags ?? "")))).toBe(true);
    expect(searchProps("horde").some((p) => p.id === "horde-banner")).toBe(true);
    expect(searchProps("armory").length).toBeGreaterThanOrEqual(5);
    expect(searchProps("iron door").map((p) => p.id)).toContain("iron-door");
    expect(searchProps("").length).toBe(PROPS.length);
    expect(searchProps("zzzz")).toEqual([]);
  });
  it("angles snap to 15° unless free, and stay within 0–360", () => {
    expect(snapAngle(7)).toBe(0);
    expect(snapAngle(8)).toBe(15);
    expect(snapAngle(-15)).toBe(345);
    expect(snapAngle(372)).toBe(15);
    expect(snapAngle(37.26, true)).toBe(37.3);
    expect(snapAngle(360)).toBe(0);
  });
  it("a door prop's door runs along its length through its middle, and turns with it", () => {
    expect(propDoorLine({ x: 2, y: 3, w: 2, h: 0.5, rotation: 0 })).toEqual({ a: { x: 2, y: 3.25 }, b: { x: 4, y: 3.25 } });
    expect(propDoorLine({ x: 2, y: 3, w: 2, h: 0.5, rotation: 90 })).toEqual({ a: { x: 3, y: 2.25 }, b: { x: 3, y: 4.25 } });
    const d = propDoorLine({ x: 0, y: 0, w: 2, h: 0.5, rotation: 45 });
    expect(Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y)).toBeCloseTo(2, 1);
    expect(d.b.x - d.a.x).toBeCloseTo(d.b.y - d.a.y, 1);
  });
  it("pictures ship with the app", () => {
    expect(propImage("crate")).toBe("art:props/crate");
    const missing = PROPS.filter((p) => !existsSync(join(ROOT, "app/data/art/props", `${p.id}.webp`))).map((p) => p.id);
    expect(missing, "paint them: npx tsx tools/art/jobs.mts && python3 tools/art/paint.py art/jobs/props.json").toEqual([]);
  });
});
