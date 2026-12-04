import { describe, expect, it } from "vitest";
import { type Character, MAX_INVENTORY, addItem, longRest, buy, derive, equip, itemInfo, normalizeInventory, parsePrice, sell, startingGear, unequip } from "../src";
import { data, make } from "./fixtures";

describe("inventory", () => {
  it("keeps a packrat's 270 different stacks; only a request past the sanity limit is cut", () => {
    const many = Array.from({ length: 270 }, (_, i) => ({ name: `Trophy ${i}`, qty: 1 }));
    expect(normalizeInventory(many)).toHaveLength(270);
    expect(normalizeInventory(Array.from({ length: MAX_INVENTORY + 5 }, (_, i) => `Trophy ${i}`))).toHaveLength(MAX_INVENTORY);
    expect(normalizeInventory(Array.from({ length: MAX_INVENTORY + 5 }, (_, i) => `Trophy ${i}`), undefined, Infinity)).toHaveLength(MAX_INVENTORY + 5);
  });
  it("reads Chapter 6 prices", () => {
    expect([parsePrice("7g 50s"), parsePrice("25c"), parsePrice("Raid drop")]).toEqual([75000, 25, null]);
  });
  it("buys at the listed price and sells at a quarter", () => {
    let c = { ...make("rogue", 3, {}), money: 10000 };
    c = buy(c, data, "potion-heal:minor", 2).character;
    expect(c.money).toBe(10000 - 50);
    const uid = c.inventory.find((i) => i.ref === "potion-heal:minor")!.uid;
    c = sell(c, data, uid, 2).character;
    expect(c.money).toBe(10000 - 50 + 12);
    expect(buy({ ...c, money: 0 }, data, "armor:plate").error).toMatch(/costs/);
  });
  it("kit gear in the bags is recognised (daggers, throwing knives)", () => {
    const g = startingGear(data.classes.rogue, "a", undefined, data);
    const daggers = g.inventory.find((i) => /dagger/i.test(i.name))!;
    expect(daggers.ref).toBe("weapon:dagger");
    expect(itemInfo(data, daggers).detail).toMatch(/1d4 piercing/);
  });
  it("equip puts gear on and returns what was there", () => {
    let c = { ...make("warrior", 3, {}, { equipment: { armor: "chain-mail", mainHand: "longsword" } }), money: 200000 };
    c = buy(c, data, "armor:plate").character;
    c = equip(c, data, c.inventory.find((i) => i.ref === "armor:plate")!.uid).character;
    expect(c.equipment.armor).toBe("plate");
    expect(c.inventory.some((i) => i.ref === "armor:chain-mail")).toBe(true);
    expect(derive(c, data).ac).toBe(18);
    c = unequip(c, data, "mainHand").character;
    expect(c.equipment.mainHand).toBeUndefined();
    expect(c.inventory.some((i) => i.ref === "weapon:longsword")).toBe(true);
  });
  it("bought drinks don't merge into a mage's conjured water, so they survive the long rest", () => {
    let c: Character = { ...make("rogue", 5, {}), money: 10000, inventory: [] };
    c.inventory.push({ uid: "cw", name: "Conjured water", qty: 6, ref: "drink:melon-juice", conjured: true });
    c = buy(c, data, "drink:melon-juice", 4).character;
    expect(c.inventory.map((i) => [i.name, i.qty, !!i.conjured])).toEqual([["Conjured water", 6, true], ["Melon juice", 4, false]]);
    addItem(c, { name: "Conjured water", qty: 2, ref: "drink:melon-juice", conjured: true });
    expect(c.inventory.find((i) => i.conjured)?.qty).toBe(8);
    c = longRest(c, data).character;
    expect(c.inventory.map((i) => `${i.qty} ${i.name}`)).toEqual(["4 Melon juice"]);
  });
});
