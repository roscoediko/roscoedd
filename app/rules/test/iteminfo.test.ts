import { describe, expect, it } from "vitest";
import { guessRef, catalog, itemInfo, matName, matRef, parseMaterials, recipeOutputs, shopItems, startingGear, STARTING_EQUIPMENT } from "../src";
import { data } from "./fixtures";

// Every item the app can show has a real description: clicking it tells you what it is.
const FALLBACK = /No special rules/;
const described = (it: { name: string; ref?: string }) => { const i = itemInfo(data, it); return !!i.detail && !FALLBACK.test(i.detail); };

describe("every item says what it is", () => {
  it("shop wares, the catalog, every weapon, armor and wand", () => {
    const all = [
      ...shopItems(data), ...catalog(data),
      ...data.items.weapons.map((w) => ({ name: w.name, ref: `weapon:${w.id}` })),
      ...data.items.armor.map((a) => ({ name: a.name, ref: a.type === "Shield" ? "armor:shield" : `armor:${a.id}` })),
      ...data.items.wands.map((w) => ({ name: w.name, ref: `wand:${w.id}` })),
    ];
    expect(all.length).toBeGreaterThan(150);
    expect(all.filter((x) => !described(x)).map((x) => x.name)).toEqual([]);
  });
  it("every class's starting kit (packs, tools, holy symbols, reagents)", () => {
    for (const cls of Object.values(data.classes)) {
      const g = startingGear(cls, "a", STARTING_EQUIPMENT[cls.id]?.choices?.options[0], data);
      expect(g.inventory.filter((x) => !described(x)).map((x) => `${cls.id}: ${x.name}`)).toEqual([]);
    }
  });
  it("the warlock's starting soul pouch is the Soul pouch bag", () => {
    const g = startingGear(data.classes.warlock, "a", undefined, data);
    expect(g.inventory.find((x) => /soul pouch/i.test(x.name))?.ref).toBe("bag:soul-pouch");
  });
  it("everything professions make, and every material they name", () => {
    const bad: string[] = [];
    for (const p of data.professions) for (const r of p.recipes) {
      for (const o of recipeOutputs(data, r)) if (!described(o)) bad.push(`${p.id} makes ${o.name}`);
      for (const n of parseMaterials(r.materials ?? "", p.id, data).items) if (!described({ name: n.name, ref: n.ref })) bad.push(`${p.id} needs ${n.name}`);
    }
    expect(bad).toEqual([]);
  });
  it("split recipe names make whole item names (Rough Weightstone, not just Weightstone)", () => {
    const r = data.professions.find((p) => p.id === "blacksmithing")!.recipes.find((x) => /^Rough Sharpening Stone \//.test(x.name))!;
    expect(recipeOutputs(data, r).map((o) => o.name)).toEqual(["Rough Sharpening Stone", "Rough Weightstone"]);
    expect(itemInfo(data, { name: "Frost Protection Potion" }).detail).toMatch(/Alchemy.*Frost/);
    const av = data.professions.find((p) => p.id === "leatherworking")!.recipes.find((x) => /^Light Quiver/.test(x.name))!;
    expect(recipeOutputs(data, av).map((o) => o.name)).toEqual(["Light Quiver", "Small Ammo Pouch"]);
  });
  it("named items aren't mistaken for kit lamp oil, water or rations; the kit phrases still are", () => {
    const g = (n: string) => guessRef(n, data);
    for (const n of ["Flask of the Titans", "Flask of Supreme Power", "Holy water", "Elixir of Water Breathing", "Watermelon",
      "Declaration of the Regent", "Decoration", "Torch of the Fallen King", "Candle stubs"]) expect(g(n), n).toBeUndefined();
    expect([g("rations of water"), g("Water"), g("Rations"), g("Trail ration"), g("Torches"), g("Flasks of oil"), g("Flask of oil"), g("5 Candles")]).toEqual([
      "drink:refreshing-spring-water", "drink:refreshing-spring-water", "food:tough-jerky", "food:tough-jerky",
      "light:torch", "light:flask-of-oil", "light:flask-of-oil", "light:candle"]);
  });
});
