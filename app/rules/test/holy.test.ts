import { describe, expect, it } from "vitest";
import {
  shift,
  auraBuff, bless, derive, endCombat, endTurn, placeTotem, receive, setAura, setImbue, setSeal, startCombat, startingGear, supportOf, totemBuffs, totemTicks, useAbility,
} from "../src";
import { data, make } from "./fixtures";

describe("paladin", () => {
  it("Mana from Spirit (Base − 6 + Spi); kit with shield; Holy Strikes from 9th", () => {
    const p = make("paladin", 9, { spi: 14, str: 16 }, { equipment: { mainHand: "longsword" } });
    expect(derive(p, data).resource.max).toBe(Number(data.classes.paladin.levels[8].columns["Base Mana"]) - 6 + 2);
    // Levels 1-2: the base part is at least 3, so Holy Light (3 Mana) is always castable.
    expect([1, 2, 3, 4].map((L) => derive(make("paladin", L, { spi: 12 }), data).resource.max)).toEqual([4, 4, 4, 5]);
    expect(derive(make("paladin", 1, { spi: 8 }), data).resource.max).toBe(2); // Spirit still counts
    expect(derive(p, data).attacks[0].damage).toBe("1d8 + 3 slashing + 1d8 holy");
    expect(startingGear(data.classes.paladin, "a", "warhammer", data).equipment).toMatchObject({ shield: true, mainHand: "warhammer" });
  });
  it("Judgement flow", () => {
    let p = startCombat(make("paladin", 5, { str: 16 }, { equipment: { mainHand: "longsword" } }), data).character;
    expect(useAbility(p, data, "judgement").error).toMatch(/Seal/);
    p = setSeal(p, data, "righteousness").character;
    expect(derive(p, data).attacks[0].damage).toBe("1d8 + 3 slashing + 1d6 holy");
    expect(derive(p, data).abilities.find((k) => k.ability.id === "judgement")!.dice).toBe("3d6");
    p = endTurn(p, data).character;
    p = useAbility(p, data, "judgement").character;
    expect(p.state.seal).toBeUndefined();
  });
  it("Devotion Aura: +1 AC to allies, not the paladin", () => {
    let p = make("paladin", 3, {});
    p = setAura(p, data, "devotion").character;
    const a = auraBuff(p, data)!;
    expect(a.self).toBe(false);
    const w = make("warrior", 3, {});
    const withAura = receive(w, data, p.name, { kind: "buff", name: a.buff.name, id: a.buff.id, effects: a.buff.effects }).character;
    expect(derive(withAura, data).ac - derive(w, data).ac).toBe(1);
  });
  it("Blessing of Wisdom: regen even after spending Mana; Lay on Hands is twice the level", () => {
    const p = make("paladin", 5, {});
    const { buff } = bless(p, data, "wisdom");
    let pr = startCombat(make("priest", 5, { spi: 10 }), data).character;
    pr = receive(pr, data, p.name, { kind: "buff", name: buff!.name, id: buff!.id, effects: buff!.effects }).character;
    pr = useAbility(pr, data, "lesser-heal").character;
    const before = pr.state.resource;
    expect(endTurn(pr, data).character.state.resource - before).toBe(2 + 1); // Wisdom II +2, Spiritual Flow half of 1 (min 1)
    const loh = derive(make("paladin", 6, {}), data).abilities.find((k) => k.ability.id === "lay-on-hands")!;
    expect(supportOf(loh.ability)?.fixed?.(6)).toBe(12);
  });
});

describe("shaman", () => {
  it("totems: one per element, buffs for the party, Healing Stream ticks; cleared after the fight", () => {
    let s = startCombat(make("shaman", 7, {}), data).character;
    s = placeTotem(s, data, "stoneskin").character;
    s = endTurn(s, data).character;
    s = placeTotem(s, data, "healing-stream").character;
    expect(Object.keys(s.state.totems!).sort()).toEqual(["Earth", "Water"]);
    expect(totemBuffs(s, data).map((t) => t.buff.name).sort()).toEqual(["Healing Stream Totem", "Stoneskin Totem"]);
    expect(totemTicks(s, data).heal).toBe(2);
    expect(endCombat(s, data).character.state.totems).toEqual({});
  });
  it("imbues: Rockbiter adds damage and lets the weapon use Spirit; Shocks share a Cooldown", () => {
    let s = startCombat(make("shaman", 7, { str: 10, spi: 16 }, { equipment: { mainHand: "mace" } }), data).character;
    s = setImbue(s, data, "rockbiter").character;
    const mace = derive(s, data).attacks[0];
    expect([mace.bonus, mace.damage]).toEqual([3 + 3, "1d6 + 3 bludgeoning + 1d6 physical"]);
    s = endTurn(s, data).character;
    s = useAbility(s, data, "earth-shock", { hit: true }).character;
    s = endTurn(s, data).character;
    expect(useAbility(s, data, "frost-shock").error).toMatch(/cooldown/i);
  });
});

describe("balance pass", () => {
  it("Warrior Veteran (13th): +level HP and +PB on the first hit", () => {
    const w12 = derive(make("warrior", 12, {}), data).hpMax;
    const w = make("warrior", 13, { str: 16 }, { equipment: { mainHand: "longsword" } });
    const s = derive(w, data);
    expect(s.hpMax - w12).toBeGreaterThan(13 + 5);
    expect(s.attacks[0].damage).toBe("1d8 + 3 slashing + 5 veteran");
  });
  it("Dire Bear adds 4 x level", () => {
    let d = make("druid", 14, {});
    const base = derive(d, data).hpMax;
    d = shift(d, data, "dire-bear").character;
    expect(derive(d, data).hpMax - base).toBe(56);
  });
});
