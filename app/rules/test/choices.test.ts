// What a player may send for a character's scores, and what one cast of a heal or buff may do when it lands.
import { describe, expect, it } from "vitest";
import { derive, maxOfDice, scoreChoiceProblems, supportCast } from "../src";
import { data, make } from "./fixtures";

describe("ability score choices", () => {
  const base = { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 };
  const ok = (extra: object) => scoreChoiceProblems({ ...make("warrior", 8, base), ...extra }, data);
  it("racial increases are +2 to one score and +1 to a different one", () => {
    expect(ok({ racialIncreases: { str: 2, sta: 1 } })).toEqual([]);
    expect(ok({ racialIncreases: { str: 2 } })).toEqual([]);
    expect(ok({ racialIncreases: { str: 2, agi: 2, sta: 2, int: 2, spi: 2, pre: 2 } })).toHaveLength(1);
    expect(ok({ racialIncreases: { str: 1, agi: 1, sta: 1 } })).toHaveLength(1);
    expect(ok({ racialIncreases: { str: -2, sta: 1 } })).toHaveLength(1);
    expect(ok({ baseScores: { ...base, str: 20 }, racialIncreases: { str: 2 } })[0]).toMatch(/STR can't go above 20/);
  });
  it("ASIs only at the class's ASI levels reached, once each, +2 in total", () => {
    expect(ok({ asi: [{ level: 4, increases: { str: 2 } }, { level: 8, increases: { str: 1, sta: 1 } }] })).toEqual([]);
    expect(ok({ asi: [{ level: 3, increases: { str: 2 } }] })[0]).toMatch(/level 3/);
    expect(ok({ asi: [{ level: 12, increases: { str: 2 } }] })[0]).toMatch(/level 12/); // not 12th level yet
    expect(ok({ asi: [{ level: 4, increases: { str: 2 } }, { level: 4, increases: { sta: 2 } }] })).toHaveLength(1);
    expect(ok({ asi: [{ level: 4, increases: { str: 2, agi: 2, sta: 2 } }] })).toHaveLength(1);
    expect(ok({ asi: [{ level: 4, increases: { str: 3, agi: -1 } }] })).toHaveLength(1);
  });
});

describe("support casts", () => {
  it("the most a dice expression can show", () => {
    expect([maxOfDice("3d8 + 3"), maxOfDice("2d8 + 2d4"), maxOfDice("1d4 per Combo Point"), maxOfDice("3"), maxOfDice("")]).toEqual([27, 24, 20, 0, 0]);
  });
  it("comes from an ability the caster knows: heals capped by its dice, buffs with no amount", () => {
    const p = make("priest", 6, { spi: 16 });
    const sheet = derive(p, data);
    const heal = supportCast(sheet, p.level, "heal")!;
    expect(heal.support.kind).toBe("heal");
    expect(heal.max).toBe(maxOfDice(heal.known.dice!) + sheet.healBonus);
    expect(heal.max).toBeGreaterThanOrEqual(40); // 5d8 + Spirit
    expect(supportCast(sheet, p.level, "power-word-fortitude")).toMatchObject({ max: null, support: { kind: "buff" } });
    expect(supportCast(sheet, p.level, "greater-heal")).toBeNull(); // not known yet
    expect(supportCast(sheet, p.level, "smite")).toBeNull(); // not a heal or a buff
    const pal = make("paladin", 6, {});
    expect(supportCast(derive(pal, data), pal.level, "lay-on-hands")?.max).toBe(12);
  });
});
