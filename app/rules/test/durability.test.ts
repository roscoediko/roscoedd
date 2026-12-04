import { describe, expect, it } from "vitest";
import { addItem, derive, durOf, equip, repair, repairBill, repairCost, unequip, wearFromDeath, wearFromHit, wearGear, wearWeapon, canRepairFree, type Character } from "../src";
import { data, make } from "./fixtures";

const fighter = (): Character => {
  const c = { ...make("warrior", 5, { str: 16 }), money: 10000 } as Character;
  c.equipment = { armor: "chain-mail", mainHand: "longsword", shield: true, worn: { head: { uid: "h", name: "Ridge Helm of the Bear", qty: 1, loot: { quality: "uncommon", slot: "head", value: 1500, level: 5, scores: { sta: 1 } } } } };
  return c;
};

describe("durability", () => {
  it("everything worn starts at 5 pips; a broken piece gives no bonuses and costs AC or attack", () => {
    const c = fighter();
    expect(durOf(c, "armor")).toBe(5);
    const ac = derive(c, data).ac, sta = derive(c, data).scores.sta, atk = derive(c, data).attacks[0].bonus;
    let w = wearGear(c, data, "head", 5).character;
    expect(w.state.log.at(-1)!.text).toMatch(/Ridge Helm of the Bear breaks!/);
    expect(derive(w, data).scores.sta).toBe(sta - 1); // the helm's +1 Stamina is gone
    expect(derive(w, data).ac).toBe(ac - 1); // −1 AC while armor is broken
    w = wearGear(w, data, "mainHand", 5).character;
    expect(derive(w, data).attacks[0].bonus).toBe(atk - 1);
  });
  it("a hit wears one worn piece 15% of the time, chest armor most often", () => {
    let seed = 3; const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const counts: Record<string, number> = {};
    let hits = 0, wears = 0;
    for (let i = 0; i < 4000; i++) {
      const r = wearFromHit(fighter(), data, rng);
      hits++;
      if (!r) continue;
      wears++;
      for (const s of ["armor", "shield", "head"]) if (durOf(r.character, s) === 4) counts[s] = (counts[s] ?? 0) + 1;
    }
    expect(wears / hits).toBeGreaterThan(0.12);
    expect(wears / hits).toBeLessThan(0.18);
    expect(counts.armor).toBeGreaterThan(counts.shield);
    expect(counts.shield).toBeGreaterThan(counts.head);
  });
  it("a natural 1 wears the weapon; dying takes 2 pips from everything", () => {
    const c = fighter();
    expect(durOf(wearWeapon(c, data, "mainHand")!.character, "mainHand")).toBe(4);
    const d = wearFromDeath(c, data).character;
    for (const s of ["armor", "shield", "mainHand", "head"]) expect(durOf(d, s), s).toBe(3);
  });
  it("repairs cost per pip by quality and tier; crafters repair their own kind free", () => {
    let c = wearFromDeath(fighter(), data).character; // 2 pips off everything
    expect(repairCost(c, "armor")).toBe(2 * 2 * 2); // common, Tier II (level 5): 2c × 2 pips × tier 2
    expect(repairCost(c, "head")).toBe(2 * 10 * 2); // uncommon, level 5
    const bill = repairBill(c, data);
    expect(bill.slots.map((s) => s.slot).sort()).toEqual(["armor", "head", "mainHand", "shield"]);
    const r = repair(c, data, {});
    expect(r.character.money).toBe(c.money - bill.total);
    expect(repairBill(r.character, data).slots).toEqual([]);
    expect(repair({ ...c, money: 0 }, data, {}).error).toMatch(/cost/);
    // A Journeyman blacksmith fixes mail, weapons and shields free, but not the helm's leather.
    c = { ...c, professions: [{ id: "blacksmithing", rank: 2, marks: 0 }] };
    expect(canRepairFree(c, data, "armor")).toBe(true);
    const free = repair(c, data, { free: true }).character;
    expect(free.money).toBe(c.money);
    expect(durOf(free, "armor")).toBe(5);
    expect(durOf(free, "mainHand")).toBe(5);
  });
  it("durability goes with the item when it's taken off and put back on", () => {
    const c = wearGear(fighter(), data, "head", 3).character;
    const off = unequip(c, data, "head").character;
    const helm = off.inventory.find((i) => i.name === "Ridge Helm of the Bear")!;
    expect(helm.dur).toBe(2);
    expect(off.equipment.dur?.head).toBeUndefined();
    const on = equip(off, data, helm.uid).character;
    expect(durOf(on, "head")).toBe(2);
    // A worn-down spare doesn't merge into a stack of new ones.
    const x = { ...make("rogue", 3, {}), inventory: [] } as Character;
    addItem(x, { name: "Dagger", qty: 1, ref: "weapon:dagger" });
    addItem(x, { name: "Dagger", qty: 1, ref: "weapon:dagger", dur: 1 });
    expect(x.inventory.length).toBe(2);
  });
});
