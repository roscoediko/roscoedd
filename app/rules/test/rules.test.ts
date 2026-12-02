import { describe, expect, it } from "vitest";
import {
  addComboPoints, changeStance, derive, endCombat, endTurn, longRest, shortRest, startCombat,
  takeDamage, useAbility, useTracker, setTempHp, rankAt,
} from "../src";
import { data, make } from "./fixtures";

describe("derived stats", () => {
  it("Warrior HP: d10 + Sta at 1st, then 6 + Sta per level", () => {
    expect(derive(make("warrior", 1, { sta: 14 }), data).hpMax).toBe(12);
    expect(derive(make("warrior", 5, { sta: 14 }), data).hpMax).toBe(12 + 4 * 8);
  });
  it("Priest HP uses a d6", () => {
    expect(derive(make("priest", 3, { sta: 12 }), data).hpMax).toBe(7 + 2 * 5);
  });
  it("AC: chain mail + shield + Defensive Stance", () => {
    const c = make("warrior", 4, { agi: 14 }, { equipment: { armor: "chain-mail", shield: true } });
    expect(derive(c, data).ac).toBe(18);
    c.state.stance = "defensive";
    expect(derive(c, data).ac).toBe(19);
  });
  it("AC: medium armor caps Agility at +2; leather adds it all", () => {
    expect(derive(make("rogue", 1, { agi: 18 }, { equipment: { armor: "chain-shirt" } }), data).ac).toBe(15);
    expect(derive(make("rogue", 1, { agi: 18 }, { equipment: { armor: "leather-armor" } }), data).ac).toBe(15);
  });
  it("Inner Fire: 13/15/16 + Agi without armor", () => {
    for (const [lvl, base] of [[1, 13], [9, 15], [15, 16]]) {
      const c = make("priest", lvl, { agi: 14 });
      c.state.conditions.push("inner-fire");
      expect(derive(c, data).ac).toBe(base + 2);
    }
  });
  it("resource maximums follow the class tables", () => {
    expect(derive(make("warrior", 1, {}), data).resource.max).toBe(6);
    expect(derive(make("warrior", 20, {}), data).resource.max).toBe(12);
    expect(derive(make("rogue", 19, {}), data).resource.max).toBe(10);
    expect(derive(make("rogue", 20, {}), data).resource.max).toBe(12);
    expect(derive(make("priest", 1, { spi: 16 }), data).resource.max).toBe(13);
    expect(derive(make("priest", 20, { spi: 20 }), data).resource.max).toBe(48 + 5 + 20);
  });
  it("Warlord adds 4 Strength and Stamina at 20th, max 24", () => {
    const s = derive(make("warrior", 20, { str: 20, sta: 16 }), data).scores;
    expect([s.str, s.sta]).toEqual([24, 20]);
  });
  it("ranks: spells at 5th/11th, techniques at 9th/15th", () => {
    expect([4, 5, 11].map((l) => rankAt("priest", l))).toEqual([1, 2, 3]);
    expect([8, 9, 15].map((l) => rankAt("rogue", l))).toEqual([1, 2, 3]);
  });
  it("abilities by level with rank cost and dice", () => {
    const s = derive(make("rogue", 9, {}), data);
    const ss = s.abilities.find((k) => k.ability.id === "sinister-strike")!;
    expect(ss.dice).toBe("2d6");
    expect(s.abilities.some((k) => k.ability.id === "ambush")).toBe(true);
    const p = derive(make("priest", 1, {}), data);
    expect(p.abilities.some((k) => k.ability.id === "heal")).toBe(false);
    const lh = derive(make("priest", 11, {}), data).abilities.find((k) => k.ability.id === "lesser-heal")!;
    expect(lh.dice).toBe("3d8");
  });

  it("off-hand attacks don't add a positive modifier to damage", () => {
    const s = derive(make("rogue", 1, { agi: 16 }, { equipment: { mainHand: "shortsword", offHand: "dagger" } }), data);
    expect(s.attacks.map((a) => a.damage)).toEqual(["1d6 + 3 piercing", "1d4 piercing"]);
    expect(s.attacks[1].bonus).toBe(5);
  });
});

describe("combat", () => {
  it("Warrior gains 1 Rage at initiative and loses it after combat", () => {
    let c = startCombat(make("warrior", 1, {}), data).character;
    expect(c.state.resource).toBe(1);
    expect(c.state.stance).toBe("battle");
    c = endCombat(c, data).character;
    expect(c.state.resource).toBe(0);
  });
  it("changing stance in combat keeps at most 2 Rage, once per turn", () => {
    let c = make("warrior", 4, {});
    c = startCombat(c, data).character;
    c.state.resource = 5;
    c = changeStance(c, data, "defensive").character;
    expect(c.state.resource).toBe(2);
    expect(changeStance(c, data, "battle").error).toBeTruthy();
    c = endTurn(c, data).character;
    expect(changeStance(c, data, "battle").error).toBeUndefined();
  });
  it("Rogue Energy: full at initiative, +6 per turn, max 10", () => {
    let c = startCombat(make("rogue", 1, {}), data).character;
    expect(c.state.resource).toBe(10);
    c = useAbility(c, data, "sinister-strike").character;
    c = useAbility(c, data, "sinister-strike").character;
    expect(c.state.resource).toBe(2);
    expect(useAbility(c, data, "sinister-strike").error).toMatch(/Not enough/);
    c = endTurn(c, data).character;
    expect(c.state.resource).toBe(8);
    c = endTurn(c, data).character;
    expect(c.state.resource).toBe(10);
  });
  it("Combo Points live on one target, max 5; finishers spend all", () => {
    let c = startCombat(make("rogue", 1, {}), data).character;
    c = addComboPoints(c, 3, "kobold").character;
    c = addComboPoints(c, 4, "kobold").character;
    expect(c.state.comboPoints).toBe(5);
    c = addComboPoints(c, 1, "gnoll").character;
    expect(c.state.comboPoints).toBe(1);
    c = useAbility(c, data, "eviscerate").character;
    expect(c.state.comboPoints).toBe(0);
    expect(useAbility(c, data, "eviscerate").error).toMatch(/Combo Point/);
  });
  it("Priest Mana: Spirit regen when no Mana spent, half with Spiritual Flow", () => {
    let c = startCombat(make("priest", 1, { spi: 16 }), data).character; // +3
    expect(c.state.resource).toBe(13);
    c = useAbility(c, data, "lesser-heal").character;
    expect(c.state.resource).toBe(10);
    c = endTurn(c, data).character;
    expect(c.state.resource).toBe(11); // floor(3/2)
    c = endTurn(c, data).character;
    expect(c.state.resource).toBe(13); // capped
  });
  it("cooldown: usable again after the end of your next turn", () => {
    let c = startCombat(make("priest", 8, { spi: 16 }), data).character;
    c = useAbility(c, data, "mind-blast").character;
    expect(useAbility(c, data, "mind-blast").error).toMatch(/cooldown/);
    c = endTurn(c, data).character;
    expect(useAbility(c, data, "mind-blast").error).toMatch(/cooldown/);
    c = endTurn(c, data).character;
    expect(useAbility(c, data, "mind-blast").error).toBeUndefined();
  });
  it("Desperate Measures share one use per long rest", () => {
    let c = startCombat(make("warrior", 17, {}), data).character;
    c.state.resource = 12;
    c = useAbility(c, data, "retaliation").character;
    expect(useAbility(c, data, "shield-wall").error).toMatch(/Desperate/);
    c = shortRest(c, data).character;
    expect(useAbility(startCombat(c, data).character, data, "shield-wall").error).toMatch(/Desperate/);
    c = longRest(c, data).character;
    c = startCombat(c, data).character;
    c.state.resource = 12;
    expect(useAbility(c, data, "shield-wall").error).toBeUndefined();
  });
  it("Grit: once per short rest, twice from 11th", () => {
    let c = make("warrior", 11, {});
    c.state.hp = 1;
    c = useTracker(c, data, "grit").character;
    expect(c.state.hp).toBeGreaterThanOrEqual(1 + 2 + 11);
    c = useTracker(c, data, "grit").character;
    expect(useTracker(c, data, "grit").error).toBeTruthy();
    c = shortRest(c, data).character;
    expect(useTracker(c, data, "grit").error).toBeUndefined();
  });
  it("damage goes to temp HP first", () => {
    let c = make("warrior", 1, { sta: 14 });
    c = setTempHp(c, 5).character;
    c = takeDamage(c, data, 8).character;
    expect([c.state.tempHp, c.state.hp]).toEqual([0, 9]);
  });
});

describe("rests", () => {
  it("short rest: drink restores all Mana, no drink half", () => {
    let c = make("priest", 5, { spi: 16 });
    const max = derive(c, data).resource.max;
    c.state.resource = 0;
    expect(shortRest(c, data, { drank: true }).character.state.resource).toBe(max);
    expect(shortRest(c, data, { drank: false }).character.state.resource).toBe(Math.floor(max / 2));
  });
  it("short rest spends Hit Dice; long rest restores half of them", () => {
    let c = make("warrior", 6, { sta: 10 });
    c.state.hp = 1;
    c = shortRest(c, data, { hitDice: 4, rng: () => 0.99 }).character;
    expect(c.state.hp).toBe(40); // 1 + 4 × 10, capped at the 40 max
    expect(c.state.hitDiceSpent).toBe(4);
    c = longRest(c, data).character;
    expect(c.state.hitDiceSpent).toBe(1);
    expect(c.state.hp).toBe(derive(c, data).hpMax);
  });
});

describe("starting gear", () => {
  it("Kit A equips the class gear; Kit B gives coins", async () => {
    const { startingGear, formatMoney } = await import("../src");
    const a = startingGear(data.classes.warrior, "a", "battleaxe");
    expect(a.equipment).toMatchObject({ armor: "chain-mail", shield: true, mainHand: "battleaxe" });
    expect(a.money).toBe(40);
    expect(a.inventory).toContain("Battleaxe");
    const b = startingGear(data.classes.warrior, "b");
    expect(formatMoney(b.money)).toBe("1g 50s");
    expect(b.equipment).toEqual({});
  });
});
