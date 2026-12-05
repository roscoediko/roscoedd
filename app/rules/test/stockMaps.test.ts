// 25 stock battle maps for the encounters that come up anywhere (a night at camp, a tavern brawl, a mine...). Each
// is painted top down and every one has its picture.
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STOCK_MAPS, stockMap } from "../src";

const ROOT = join(__dirname, "../../..");

describe("stock battle maps", () => {
  it("there are 25, each with its own id, name, blurb and scene", () => {
    expect(STOCK_MAPS.length).toBe(25);
    expect(new Set(STOCK_MAPS.map((m) => m.id)).size).toBe(25);
    expect(new Set(STOCK_MAPS.map((m) => m.name)).size).toBe(25);
    expect(new Set(STOCK_MAPS.map((m) => m.scene)).size).toBe(25);
    for (const m of STOCK_MAPS) {
      expect(m.id).toMatch(/^[a-z0-9-]+$/);
      expect(m.blurb.length, m.id).toBeGreaterThan(20);
      expect(m.scene.length, m.id).toBeGreaterThan(60);
    }
    expect(STOCK_MAPS.some((m) => m.id === "campsite-night")).toBe(true);
  });
  it("they are grouped, every group has a few", () => {
    const groups = new Set(STOCK_MAPS.map((m) => m.group));
    expect(groups.size).toBe(4);
    for (const g of groups) expect(STOCK_MAPS.filter((m) => m.group === g).length).toBeGreaterThanOrEqual(4);
  });
  it("stockMap finds by id, and an unknown id is nothing", () => {
    expect(stockMap("crypt")?.name).toBeTruthy();
    expect(stockMap("nope")).toBeUndefined();
  });
  it("every stock map is painted", () => {
    const missing = STOCK_MAPS.filter((m) => !existsSync(join(ROOT, "app/data/art/stock-maps", `${m.id}.webp`))).map((m) => m.id);
    expect(missing, "paint them: npx tsx tools/art/jobs.mts && python3 tools/art/paint.py art/jobs/stock-maps.json").toEqual([]);
    for (const m of STOCK_MAPS) expect(statSync(join(ROOT, "app/data/art/stock-maps", `${m.id}.webp`)).size, m.id).toBeGreaterThan(20_000);
  });
});
