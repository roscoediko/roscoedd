import { describe, expect, it } from "vitest";
import {
  changeShards, companionHp, derive, endTurn, longRest, spendHitDice, startCombat, startingGear, summon, useAbility, useItem,
} from "../src";
import { data, make } from "./fixtures";

describe("mage", () => {
  it("Mana from Intellect (Base + 2 + Int); Frost Armor sets AC 13 + Agi; Archmage adds the Int score", () => {
    let m = make("mage", 1, { int: 16, agi: 14 }, { equipment: { armor: "robe-or-vestments" } });
    expect(derive(m, data).resource.max).toBe(10 + 2 + 3);
    m = useAbility(m, data, "frost-armor").character;
    expect(derive(m, data).ac).toBe(15);
    expect(derive(make("mage", 20, { int: 20 }), data).resource.max).toBe(48 + 2 + 5 + 20);
  });
  it("one armor spell at a time", () => {
    let m = make("mage", 12, {});
    m = useAbility(m, data, "frost-armor").character;
    m = useAbility(m, data, "mage-armor").character;
    expect(m.state.conditions).toEqual(["mage-armor"]);
  });
  it("Evocation refills half the Mana", () => {
    let m = startCombat(make("mage", 3, { int: 16 }), data).character;
    m.state.resource = 0;
    m = useAbility(m, data, "evocation").character;
    expect(m.state.resource).toBe(Math.floor(derive(m, data).resource.max / 2));
  });
  it("Conjure Water makes tier-matched drinks that vanish at a long rest", () => {
    let m = make("mage", 5, {});
    m = useAbility(m, data, "conjure-food-conjure-water", { variant: "water" }).character;
    const w = m.inventory.find((i) => i.conjured)!;
    expect([w.name, w.qty, w.ref]).toEqual(["Conjured water", 6, "drink:melon-juice"]);
    expect(longRest(m, data).character.inventory.some((i) => i.conjured)).toBe(false);
  });
  it("wands are spell attacks with your casting ability", () => {
    const m = make("mage", 1, { int: 16 }, { equipment: { ranged: "apprentice-s-wand" } });
    const w = derive(m, data).attacks.find((a) => /wand/i.test(a.name))!;
    expect(w.bonus).toBe(2 + 3);
  });
});

describe("warlock", () => {
  it("Demon Skin, then Demon Armor at 7th (variant picker)", () => {
    let w = make("warlock", 5, { agi: 14 });
    expect(useAbility(w, data, "demon-skin-demon-armor", { variant: "demon-armor" }).error).toBeTruthy();
    w = useAbility(w, data, "demon-skin-demon-armor", { variant: "demon-skin" }).character;
    expect(derive(w, data).ac).toBe(14);
    const w7 = useAbility(make("warlock", 7, { agi: 14 }), data, "demon-skin-demon-armor", { variant: "demon-armor" }).character;
    expect(derive(w7, data).ac).toBe(16);
  });
  it("Life Tap turns HP into Mana, up to twice PB", () => {
    let w = startCombat(make("warlock", 5, { sta: 14 }), data).character;
    w.state.resource = 0;
    const hp = w.state.hp;
    w = useAbility(w, data, "life-tap", { amount: 99 }).character;
    expect([hp - w.state.hp, w.state.resource]).toEqual([6, 6]);
  });
  it("Imp is free with Blood Pact; Voidwalker costs a Soul Shard and 4 Mana", () => {
    let w = make("warlock", 5, { int: 16 });
    const base = derive(w, data).hpMax;
    w = summon(w, data, "imp").character;
    expect(derive(w, data).hpMax).toBe(base + 4); // PB 3 + 1
    expect(summon(w, data, "voidwalker").error).toMatch(/Soul Shard/);
    w = changeShards(w, 1).character;
    w = summon(w, data, "voidwalker").character;
    const s = derive(w, data).companion!;
    expect([s.def.name, s.hpMax, s.ac, w.state.soulShards]).toEqual(["Voidwalker", 45, 16, 0]);
    expect(s.attack!.damage).toBe("1d12 + 3 bludgeoning"); // Rank II at 5th
    w = companionHp(w, data, -100).character;
    expect(w.state.companion).toBeUndefined();
  });
  it("Healthstones need a shard and heal once per short rest", () => {
    let w = make("warlock", 5, { int: 16 });
    expect(useAbility(w, data, "create-healthstone").error).toMatch(/Soul Shard/);
    w = changeShards(w, 1).character;
    w = useAbility(w, data, "create-healthstone").character;
    const stone = w.inventory.find((i) => i.name === "Healthstone")!;
    expect(stone.ref).toBe("healthstone:6d6 + 3");
    w.state.hp = 1;
    w = useItem(w, data, stone.uid).character;
    expect(w.state.hp).toBeGreaterThan(1);
  });
  it("Demon Skin adds 1 HP per Hit Die", () => {
    let w = make("warlock", 3, { sta: 10 });
    w = useAbility(w, data, "demon-skin-demon-armor").character;
    w.state.hp = 1;
    w = spendHitDice(w, data, 2, 6).character;
    expect(w.state.hp).toBe(1 + 6 + 2);
  });
  it("starting kit equips a wand", () => {
    expect(startingGear(data.classes.warlock, "a", undefined, data).equipment.ranged).toBe("apprentice-s-wand");
  });
  it("Spirit regeneration: no Spiritual Flow for warlocks", () => {
    let w = startCombat(make("warlock", 3, { spi: 14 }), data).character;
    w = useAbility(w, data, "shadow-bolt").character;
    const before = w.state.resource;
    expect(endTurn(w, data).character.state.resource).toBe(before);
  });
});
