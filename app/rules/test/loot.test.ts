import { describe, expect, it } from "vitest";
import { derive, equip, generateLoot, gearBonuses, makeGear, sell, unequip, addItem, type InventoryItem, type LootSource } from "../src";
import { data, make } from "./fixtures";

// A seeded random so drops are repeatable.
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe("loot", () => {
  it("coins over a day match the Chapter 8 money guideline", () => {
    // A day: three fights of six elites and a boss. Five characters, 8th level: about 5s each per session.
    const day: LootSource[] = [...Array(18)].map(() => ({ level: 8, grade: "elite" as const, type: "humanoid" }));
    day.push({ level: 8, grade: "boss", type: "humanoid" });
    let total = 0;
    const rng = seeded(7);
    for (let i = 0; i < 50; i++) total += generateLoot(data, day, 5, rng).coins;
    const perChar = total / 50 / 5;
    expect(perChar).toBeGreaterThan(300);
    expect(perChar).toBeLessThan(800);
  });
  it("bosses always drop gear: blue from 6th level", () => {
    const rng = seeded(3);
    for (let i = 0; i < 20; i++) {
      const pile = generateLoot(data, [{ level: 7, grade: "boss", type: "humanoid", name: "Edwin" }], 5, rng);
      expect(pile.items.some((x) => x.loot?.quality === "rare" && x.from === "Edwin")).toBe(true);
    }
    const low = generateLoot(data, [{ level: 4, grade: "boss" }], 5, seeded(2));
    expect(low.items.some((x) => x.loot?.quality === "uncommon")).toBe(true);
  });
  it("humanoids drop cloth of the level's tier", () => {
    const pile = generateLoot(data, [{ level: 6, grade: "normal", type: "humanoid" }, { level: 6, grade: "normal", type: "humanoid" }], 4, seeded(5));
    const cloth = pile.items.find((x) => x.ref === "mat:wool-cloth")!; // Tier II: wool, 1d4 for each humanoid
    expect(cloth.qty).toBeGreaterThanOrEqual(2);
    expect(cloth.qty).toBeLessThanOrEqual(8);
    expect(generateLoot(data, [{ level: 12, grade: "elite", type: "humanoid" }], 4, seeded(5)).items.some((x) => x.ref === "mat:mageweave-cloth")).toBe(true);
    expect(generateLoot(data, [{ level: 6, grade: "normal", type: "beast" }], 4, seeded(5)).items.some((x) => /cloth/i.test(x.name))).toBe(false);
  });
  it("gear follows Chapter 6: +N weapons, +AC chests, gear points within the quality", () => {
    const rng = seeded(11);
    for (let i = 0; i < 300; i++) {
      const q = (["uncommon", "rare", "epic"] as const)[i % 3];
      const pts = { uncommon: 1, rare: 2, epic: 3 }[q];
      const g = makeGear(data, q, 15, rng).loot!;
      const sc = Object.values(g.scores ?? {}).reduce((a, b) => a + b!, 0);
      expect(g.quality).toBe(q);
      if (g.weapon) expect(g.weapon).toBe(pts);
      if (g.ac && (g.slot === "chest" || g.slot === "shield")) expect(g.ac).toBe(pts - 1);
      expect(sc + (g.spell ?? 0) + (g.heal ?? 0) + (g.weapon ?? 0) + 2 * (g.slot !== "chest" && g.slot !== "shield" ? g.ac ?? 0 : 0) + ((g.slot === "chest" || g.slot === "shield") && g.ac ? g.ac + 1 : 0)).toBeLessThanOrEqual(pts);
    }
  });
});

describe("dropped gear on the sheet", () => {
  const give = (c: ReturnType<typeof make>, item: Omit<InventoryItem, "uid">) => { addItem(c, item); return c.inventory[c.inventory.length - 1].uid; };
  it("a magic weapon adds to attack and damage, and comes back intact", () => {
    const w = make("warrior", 5, { str: 16 }, { equipment: { mainHand: "longsword" } });
    const before = derive(w, data).attacks[0];
    const uid = give(w, { name: "Ridge Longsword", qty: 1, ref: "weapon:longsword", loot: { quality: "rare", slot: "mainHand", value: 800, weapon: 2 } });
    let c = equip(w, data, uid).character;
    const after = derive(c, data).attacks.find((a) => a.slot === "mainHand")!;
    expect(after.bonus).toBe(before.bonus + 2);
    expect(after.damage).toMatch(/\+ 5/);
    expect(c.inventory.some((i) => i.name === "Longsword")).toBe(true); // the old sword went to the bags
    c = unequip(c, data, "mainHand").character;
    expect(c.inventory.find((i) => i.name === "Ridge Longsword")?.loot?.weapon).toBe(2);
  });
  it("accessories: two rings, ability bonuses capped at +2, AC from of Defense", () => {
    const c0 = make("mage", 5, { int: 16 });
    const r1 = give(c0, { name: "Band of the Owl", qty: 1, loot: { quality: "rare", slot: "ring", value: 1, scores: { int: 1, spi: 1 } } });
    const r2 = give(c0, { name: "Signet of Intellect", qty: 1, loot: { quality: "rare", slot: "ring", value: 1, scores: { int: 2 } } });
    const cl = give(c0, { name: "Cloak of Defense", qty: 1, loot: { quality: "rare", slot: "back", value: 1, ac: 1 } });
    let c = equip(c0, data, r1).character;
    c = equip(c, data, r2).character;
    c = equip(c, data, cl).character;
    expect(Object.keys(c.equipment.worn!).sort()).toEqual(["back", "ring1", "ring2"]);
    expect(gearBonuses(c).scores).toEqual({ int: 2, spi: 1 });
    expect(derive(c, data).scores.int).toBe(derive(c0, data).scores.int + 2);
    expect(derive(c, data).ac).toBe(derive(c0, data).ac + 1);
    c = unequip(c, data, "ring2").character;
    expect(c.inventory.some((i) => i.name === "Signet of Intellect")).toBe(true);
  });
  it("sells at a quarter of its value; gear doesn't stack", () => {
    const c0 = make("rogue", 3, {});
    const a = give(c0, { name: "Broken fang", qty: 1, loot: { quality: "poor", value: 40 } });
    give(c0, { name: "Broken fang", qty: 1, loot: { quality: "poor", value: 40 } });
    expect(c0.inventory.find((i) => i.uid === a)!.qty).toBe(2);
    give(c0, { name: "Rough Belt of the Monkey", qty: 1, loot: { quality: "uncommon", slot: "waist", value: 40, scores: { agi: 1 } } });
    give(c0, { name: "Rough Belt of the Monkey", qty: 1, loot: { quality: "uncommon", slot: "waist", value: 40, scores: { agi: 1 } } });
    expect(c0.inventory.filter((i) => i.name === "Rough Belt of the Monkey").length).toBe(2);
    const r = sell(c0, data, a, 2);
    expect(r.character.money - c0.money).toBe(20);
  });
});

describe("ten gear slots", () => {
  it("loot never makes shoulders, wrists, waist or neck pieces", async () => {
    const { makeGear } = await import("../src");
    let seed = 7; const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 400; i++) expect(["shoulders", "wrists", "waist", "neck"]).not.toContain(makeGear(data, "uncommon", 5, rng).loot?.slot);
  });
  it("old pieces fold in: bracers count as hands, amulets as trinkets; worn ones move to their new slot", async () => {
    const { repairInventory, derive, equip, make: _m } = await import("../src") as any;
    const c: any = { ...make("rogue", 5, {}), inventory: [{ uid: "b", name: "Bracers of the Tiger", qty: 1, loot: { quality: "uncommon", slot: "wrists", value: 1, scores: { agi: 1 } } }] };
    c.equipment = { ...c.equipment, worn: { neck: { uid: "n", name: "Pendant of Stamina", qty: 1, loot: { quality: "uncommon", slot: "neck", value: 1, scores: { sta: 1 } } } } };
    const sta = derive({ ...c, equipment: { ...c.equipment, worn: {} } }, data).scores.sta;
    expect(repairInventory(c, data)).toBe(true);
    expect(c.inventory[0].loot.slot).toBe("hands");
    expect(c.equipment.worn.neck).toBeUndefined();
    expect(c.equipment.worn.trinket1.name).toBe("Pendant of Stamina");
    expect(derive(c, data).scores.sta).toBe(sta + 1); // still counts
    const r = equip(c, data, "b");
    expect(r.character.equipment.worn.hands?.name).toBe("Bracers of the Tiger");
  });
});
