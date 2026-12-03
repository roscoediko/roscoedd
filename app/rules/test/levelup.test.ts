import { describe, expect, it } from "vitest";
import { applyLevelUp, derive, levelUpPreview } from "../src";
import { data, make } from "./fixtures";

describe("level up", () => {
  it("shows what the next level brings", () => {
    const w = make("warrior", 3, { sta: 14 });
    const p = levelUpPreview(w, data)!;
    expect([p.from, p.to, p.hitDie, p.average, p.asi, p.talentPoints]).toEqual([3, 4, 10, 6, true, 1]);
    expect(p.features.map((f) => f.name)).toContain("Defensive Stance");
    const v = levelUpPreview(make("warrior", 12, {}), data)!;
    expect(v.features.find((f) => f.name === "Veteran")?.text).toMatch(/hit point maximum/i);
    const priest = levelUpPreview(make("priest", 4, {}), data)!;
    expect(priest.rankUps.length).toBeGreaterThan(0);
    expect(priest.resource.to).toBeGreaterThan(priest.resource.from);
    expect(levelUpPreview(make("warlock", 3, {}), data)!.companions.map((c) => c.name)).toEqual(["Voidwalker"]);
    expect(levelUpPreview(make("mage", 20, {}), data)).toBeNull();
  });
  it("adds the rolled or average hit die + Stamina, keeping damage taken", () => {
    const w = make("warrior", 2, { sta: 14 });
    const max = derive(w, data).hpMax;
    w.state.hp = max - 5;
    const avg = applyLevelUp(w, data, {});
    expect(derive(avg, data).hpMax).toBe(max + 6 + 2);
    expect(avg.state.hp).toBe(max - 5 + 8);
    const rolled = applyLevelUp(w, data, { hpRoll: 1 });
    expect(derive(rolled, data).hpMax).toBe(max + 1 + 2);
    expect(rolled.hpRolls).toEqual({ "3": 1 });
    expect(() => applyLevelUp(w, data, { hpRoll: 11 })).toThrow(/1 to 10/);
  });
  it("needs a legal Ability Score Improvement at ASI levels", () => {
    const w = make("warrior", 3, { str: 16 });
    expect(() => applyLevelUp(w, data, {})).toThrow(/Ability Score Improvement/);
    expect(() => applyLevelUp(w, data, { asi: { str: 1 } })).toThrow(/\+2 to one/);
    const up = applyLevelUp(w, data, { asi: { str: 1, sta: 1 } });
    expect(up.level).toBe(4);
    expect(derive(up, data).scores.str).toBe(derive(w, data).scores.str + 1);
  });
  it("uses up a level the DM granted", () => {
    const w = { ...make("rogue", 1, {}), pendingLevels: 2 };
    expect(applyLevelUp(w, data, {}).pendingLevels).toBe(1);
  });
});
