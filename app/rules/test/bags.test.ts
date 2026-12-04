import { describe, expect, it } from "vitest";
import { addItem, equip, arrange, bagDef, buy, buyBag, cellsFor, equipBag, material, moveCell, shardLimit, unequipBag, type Character } from "../src";
import { data, make } from "./fixtures";

const empty = (): Character => ({ ...make("hunter", 5, {}), inventory: [], money: 100000 });
const give = (c: Character, name: string, qty: number, ref?: string, loot?: any) => { addItem(c, { name, qty, ...(ref ? { ref } : {}), ...(loot ? { loot } : {}) }); return c; };

describe("bags", () => {
  it("the backpack has 16 slots; goods stack 20 per slot, gear one per piece", () => {
    const c = give(give(empty(), "Minor Healing Potion", 45, "potion-heal:minor"), "Dagger", 2, "weapon:dagger");
    const a = arrange(c, data);
    expect(a.total).toBe(16);
    expect(a.used).toBe(3 + 2);
    expect(a.counts.slice(0, 3)).toEqual([20, 20, 5]);
    expect(cellsFor(data, c.inventory[1])).toBe(2);
  });
  it("throwing knives and arrows stack 20 per slot; a magic throwing knife and other weapons don't", () => {
    const c = give(give(give(give(empty(), "Throwing Knife", 25, "weapon:throwing-knife"), "Rough arrow", 45, "ammo:rough-arrow"), "Dart", 3, "weapon:dart"), "Javelin", 2, "weapon:javelin");
    give(c, "Throwing Knife", 5, "weapon:throwing-knife");
    expect(c.inventory.find((i) => i.ref === "weapon:throwing-knife")?.qty).toBe(30);
    const knives = c.inventory.find((i) => i.ref === "weapon:throwing-knife")!;
    expect(cellsFor(data, knives)).toBe(2);
    expect(cellsFor(data, c.inventory.find((i) => i.ref === "ammo:rough-arrow")!)).toBe(3);
    expect(cellsFor(data, c.inventory.find((i) => i.ref === "weapon:dart")!)).toBe(1);
    expect(cellsFor(data, c.inventory.find((i) => i.ref === "weapon:javelin")!)).toBe(2);
    expect(cellsFor(data, { uid: "x", name: "Keen Throwing Knife", qty: 2, ref: "weapon:throwing-knife", loot: { slot: "ranged" } as any })).toBe(2);
    const a = arrange(c, data);
    expect(a.used).toBe(2 + 3 + 1 + 2);
    expect(a.overflow.length).toBe(0);
    // Wielding one knife leaves the rest of the stack in the bag.
    const r = equip(c, data, knives.uid);
    expect(r.error).toBeUndefined();
    expect(r.character.inventory.find((i) => i.ref === "weapon:throwing-knife")?.qty).toBe(29);
  });
  it("finds bags by ref and by name, including crafted ones", () => {
    expect(bagDef(data, { name: "x", ref: "bag:woolen-bag" })?.slots).toBe(8);
    expect(bagDef(data, { name: "Woolen Bag" })?.slots).toBe(8);
    expect(bagDef(data, { name: "Mooncloth Bag (16 slots)" })?.slots).toBe(16);
    expect(bagDef(data, { name: "Light Quiver" })?.holds).toBe("arrow");
    expect(bagDef(data, { name: "Bag of holding nonsense" })).toBeUndefined();
  });
  it("buying a bag puts it on; four bag slots; the bag adds its slots", () => {
    let c = empty();
    c = buyBag(c, data, "bag:woolen-bag").character;
    expect(c.equipment.bags?.filter(Boolean).length).toBe(1);
    expect(c.inventory.length).toBe(0);
    expect(arrange(c, data).total).toBe(24);
    for (let i = 0; i < 3; i++) c = buyBag(c, data, "bag:small-brown-pouch").character;
    expect(arrange(c, data).total).toBe(16 + 8 + 18);
    c = buyBag(c, data, "bag:silk-bag").character; // no free slot: into the inventory
    expect(c.inventory.some((i) => i.ref === "bag:silk-bag")).toBe(true);
    expect(equipBag(c, data, c.inventory[0].uid).error).toMatch(/All 4 bag slots/);
    const swapped = equipBag(c, data, c.inventory[0].uid, 1).character; // replaces a pouch, which comes back out
    expect(swapped.equipment.bags![1]!.name).toBe("Silk bag");
    expect(swapped.inventory.some((i) => i.ref === "bag:small-brown-pouch")).toBe(true);
  });
  it("buying refuses when the bags are full; a bag still fits into a free bag slot", () => {
    let c = give(empty(), "Rations", 20 * 16, "food:x");
    expect(arrange(c, data).used).toBe(16);
    expect(buy(c, data, "potion-heal:minor", 1).error).toMatch(/bags are full/);
    c = buyBag(c, data, "bag:linen-bag").character;
    expect(buy(c, data, "potion-heal:minor", 1).error).toBeUndefined();
  });
  it("drag: move to an empty slot, or swap", () => {
    let c = give(give(empty(), "Rope", 1), "Torch", 3);
    let a = arrange(c, data);
    const [rope, torch] = [a.cells[0], a.cells[1]];
    c = moveCell(c, data, 0, 10).character;
    a = arrange(c, data);
    expect([a.cells[0], a.cells[10]]).toEqual([null, rope]);
    c = moveCell(c, data, 1, 10).character;
    a = arrange(c, data);
    expect([a.cells[1], a.cells[10]]).toEqual([rope, torch]);
    expect(moveCell(c, data, 1, 99).error).toMatch(/doesn't exist/);
    expect(moveCell(c, data, 1, 10).message).toBeUndefined(); // no log line
  });
  it("special bags hold only their kind, and get it first", () => {
    let c = buyBag(empty(), data, "bag:light-quiver").character;
    c = give(c, "Rough arrow", 50, "ammo:rough-arrow");
    c = give(c, "Rope", 1);
    const a = arrange(c, data);
    const quiver = a.containers.find((k) => k.holds === "arrow")!;
    expect(a.cells.slice(quiver.start, quiver.start + 3).every((u) => u === c.inventory[0].uid)).toBe(true);
    expect(a.cells.slice(0, 16).filter(Boolean).length).toBe(1); // only the rope in the backpack
    expect(moveCell(c, data, a.cells.indexOf(c.inventory[1].uid), quiver.start + 3).error).toMatch(/only holds arrows/);
  });
  it("herbs go in an herb pouch", () => {
    let c = buyBag(empty(), data, "bag:herb-pouch").character;
    addItem(c, material("peacebloom", 5));
    const a = arrange(c, data);
    expect(a.cells[16]).toBe(c.inventory[0].uid);
  });
  it("can't take off a bag whose things wouldn't fit", () => {
    let c = buyBag(empty(), data, "bag:woolen-bag").character;
    c = give(c, "Rations", 20 * 20, "food:x");
    expect(arrange(c, data).overflow.length).toBe(0);
    expect(unequipBag(c, data, 0).error).toMatch(/too full/);
    const light = buyBag(empty(), data, "bag:woolen-bag").character;
    const off = unequipBag(light, data, 0);
    expect(off.error).toBeUndefined();
    expect(off.character.inventory[0].ref).toBe("bag:woolen-bag");
  });
  it("overflow: loot beyond the slots is listed, not lost", () => {
    const c = give(empty(), "Rations", 20 * 18, "food:x");
    const a = arrange(c, data);
    expect(a.overflow[0].cells).toBe(2);
    expect(a.counts.slice(0, 16).every((n) => n === 20)).toBe(true);
  });
  it("a soul pouch in a bag slot raises the Soul Shard limit and takes no grid slots", () => {
    const c = buyBag({ ...empty(), classId: "warlock" }, data, "bag:soul-pouch").character;
    expect(shardLimit(c)).toBe(10);
    expect(arrange(c, data).total).toBe(16);
  });
});
