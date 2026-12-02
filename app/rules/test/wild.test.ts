import { describe, expect, it } from "vitest";
import {
  buy, derive, endCombat, endTurn, mendPet, revivePet, setAspect, shift, startCombat, startingGear, takeDamage, tamePet, useAbility, weaponAttack, companionHp,
} from "../src";
import { data, make } from "./fixtures";

describe("hunter", () => {
  it("Mana from Spirit; techniques rank at 5th/11th (they cost Mana); costs by rank", () => {
    const h = make("hunter", 5, { spi: 14 });
    const s = derive(h, data);
    expect(s.resource.max).toBe(10 + 2);
    const arcane = s.abilities.find((k) => k.ability.id === "arcane-shot")!;
    expect([arcane.rank, arcane.cost, arcane.dice]).toEqual([2, 3, "2d6"]);
  });
  it("starting kit: bow equipped, 60 rough arrows in the bags", () => {
    const g = startingGear(data.classes.hunter, "a", undefined, data);
    expect(g.equipment.ranged).toBe("shortbow");
    expect(g.inventory.find((i) => i.ref === "ammo:rough-arrow")?.qty).toBe(60);
  });
  it("Archery +1, Hawk +damage, ammo quality; arrows are spent and half come back", () => {
    let h = { ...make("hunter", 9, { agi: 16 }, { equipment: { ranged: "shortbow" } }), money: 10000 };
    h = buy(h, data, "ammo:razor-arrow", 1).character; // 20 razor arrows, +2
    let bow = derive(h, data).attacks.find((a) => a.slot === "ranged")!;
    expect([bow.bonus, bow.damage]).toEqual([3 + 4 + 1, "1d6 + 5 piercing"]);
    h = startCombat(h, data).character;
    h = setAspect(h, "hawk").character;
    bow = derive(h, data).attacks.find((a) => a.slot === "ranged")!;
    expect(bow.damage).toBe("1d6 + 8 piercing"); // +3 Hawk at 9th
    for (let i = 0; i < 4; i++) h = weaponAttack(h, data, "Shortbow", true, "ranged").character;
    expect(h.inventory.find((i) => i.ref === "ammo:razor-arrow")!.qty).toBe(16);
    h = endCombat(h, data).character;
    expect(h.inventory.find((i) => i.ref === "ammo:razor-arrow")!.qty).toBe(18);
  });
  it("Aspects: one at a time until 14th", () => {
    let h = startCombat(make("hunter", 7, {}), data).character;
    h = setAspect(h, "monkey").character;
    h = endTurn(h, data).character;
    h = setAspect(h, "hawk").character;
    expect(h.state.aspects).toEqual(["hawk"]);
    const m = make("hunter", 2, {});
    m.state.aspects = ["monkey"];
    expect(derive(m, data).acVsMelee).toBe(1);
  });
  it("pets: tame a wolf, its stats follow the type table; mend and revive", () => {
    let h = make("hunter", 9, { agi: 16 });
    h = tamePet(h, data, "wolf", "Fang").character;
    const p = derive(h, data).companion!;
    expect([p.name, p.ac, p.hpMax, p.attack!.bonus, p.attack!.damage]).toEqual(["Fang", 17, 59, 7, "2d8 + 2 slashing"]);
    h = companionHp(h, data, -100).character;
    expect(h.state.companion?.hp).toBe(0);
    expect(mendPet(h, data, 5).error).toMatch(/dead/);
    h = revivePet(h, data).character;
    expect(h.state.companion!.hp).toBe(29);
  });
});

describe("druid", () => {
  it("Cat Form: AC 16 or better, +2 HP per level, Energy and claws", () => {
    let d = make("druid", 3, { agi: 14, sta: 12 }, { equipment: { armor: "leather-armor" } });
    const hp = derive(d, data).hpMax;
    d = shift(d, data, "cat").character;
    const s = derive(d, data);
    expect([s.ac, s.hpMax - hp, s.formResource?.kind, s.formResource?.max]).toEqual([16, 6, "energy", 10]);
    expect(s.attacks.map((a) => a.name)).toEqual(["Claws", "Claws (extra)"]);
    expect(d.state.formResource).toBe(10); // full outside combat
    expect(useAbility(d, data, "wrath").error).toMatch(/can't cast/);
  });
  it("Bear Form: AC 18 (19 at 5th), +3 HP per level, Rage from hits and damage", () => {
    let d = startCombat(make("druid", 5, {}), data).character;
    d = shift(d, data, "bear").character;
    expect(derive(d, data).ac).toBe(19);
    expect(d.state.formResource).toBe(0);
    d = weaponAttack(d, data, "Claws", true).character;
    d = takeDamage(d, data, 3).character;
    expect(d.state.formResource).toBe(2);
    expect(useAbility(d, data, "demoralizing-roar").error).toMatch(/bonus action/); // shifting used it
    d = endTurn(d, data).character;
    expect(useAbility(d, data, "demoralizing-roar").error).toBeUndefined();
    expect(useAbility(shift(d, data, null).character, data, "demoralizing-roar").error).toMatch(/Bear Form/);
  });
  it("shifting costs 2 Mana and a bonus action; leaving is free; Cat techniques rank at 9th/15th", () => {
    let d = startCombat(make("druid", 9, {}), data).character;
    const mana = d.state.resource;
    d = shift(d, data, "cat").character;
    expect(d.state.resource).toBe(mana - 2);
    expect(shift(d, data, "bear").error).toMatch(/bonus action/);
    d = shift(d, data, null).character;
    expect(d.state.form).toBeUndefined();
    const rake = derive(make("druid", 9, {}), data).abilities.find((k) => k.ability.id === "rake")!;
    expect([rake.rank, rake.dice]).toEqual([2, "2d4"]);
  });
});
