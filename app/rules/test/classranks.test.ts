import { describe, expect, it } from "vitest";
import { buildTalents, derive, levelUpPreview, startCombat, talentAbility, talentPoints, useAbility } from "../src";
import { data, make } from "./fixtures";

const dice = (classId: string, level: number, id: string, extra = {}) =>
  derive(make(classId, level, {}, extra), data).abilities.find((k) => k.ability.id === id)?.dice;

describe("class abilities at higher levels", () => {
  it("Eviscerate and Rupture keep rolling per Combo Point at Rank II and III", () => {
    expect(dice("rogue", 8, "eviscerate")).toBe("1d4 per Combo Point");
    expect(dice("rogue", 9, "eviscerate")).toBe("1d8 per Combo Point");
    expect(dice("rogue", 15, "eviscerate")).toBe("1d10 per Combo Point");
    expect(dice("rogue", 9, "rupture")).toBe("1d6 per Combo Point");
    expect(dice("rogue", 15, "rupture")).toBe("1d8 per Combo Point");
  });

  it("druid compact '(II x, III y)' ranks are read", () => {
    expect(dice("druid", 15, "claw")).toBe("3d6");
    expect(dice("druid", 15, "shred")).toBe("6d6");
    expect(dice("druid", 9, "ravage")).toBe("6d6");
    expect(dice("druid", 9, "ferocious-bite")).toBe("1d8 per Combo Point");
    expect(dice("druid", 15, "ferocious-bite")).toBe("1d10 per Combo Point");
    expect(dice("druid", 15, "rip")).toBe("1d8 per Combo Point");
    expect(dice("druid", 11, "entangling-roots")).toBe("3d4");
    expect(dice("druid", 11, "thorns")).toBe("3d4");
    expect(dice("druid", 11, "tranquility")).toBe("3d6");
    // Any ability whose text gives Rank II/III dice has them in its ranks.
    for (const cls of Object.values(data.classes))
      for (const a of cls.abilities)
        if (/\*\((?:II|III) \d*d\d/.test(a.text)) expect(a.ranks?.slice(1).some((r) => r != null), `${cls.id} ${a.id}`).toBe(true);
  });

  it("every example build spends all its talent points at 20th level", () => {
    for (const cls of Object.values(data.classes))
      for (const b of cls.builds ?? []) {
        const spent = Object.values(buildTalents(cls, b.picks, 20)).reduce((a, n) => a + n, 0);
        expect(spent, `${cls.id} ${b.name}`).toBe(talentPoints(20));
      }
    const feral = data.classes.druid.builds!.find((b) => b.name === "Feral Tank/Cat")!;
    expect(buildTalents(data.classes.druid, feral.picks, 20)["leader-of-the-pack"]).toBe(1);
    const bm = data.classes.hunter.builds!.find((b) => b.name === "Beast Master")!;
    expect(buildTalents(data.classes.hunter, bm.picks, 20)["bestial-wrath"]).toBe(1);
  });

  it("talent abilities with Mana in their meta cost Mana ('4 Mana' as well as 'Mana 4')", () => {
    for (const cls of Object.values(data.classes))
      for (const t of cls.talentTrees.flatMap((x) => x.tiers.flatMap((y) => y.talents))) {
        const meta = t.text.match(/^\*([^*]+)\*/)?.[1] ?? "";
        if (!/\d\s*Mana\b|Mana \d/.test(meta)) continue;
        const a = talentAbility(t, cls);
        expect(a?.cost?.resource, `${cls.id} ${t.id}`).toBe("mana");
        expect(a!.cost!.byRank.every((n) => n != null && n > 0), `${cls.id} ${t.id}`).toBe(true);
      }
    const h = make("hunter", 11, {}, { talents: { "aimed-shot": 1 } });
    const aimed = derive(h, data).abilities.find((k) => k.ability.id === "aimed-shot")!;
    expect(aimed.cost).toBe(7);
    const r = useAbility(h, data, "aimed-shot");
    expect(r.character.state.resource).toBe(h.state.resource - 7);
  });

  it("Commanding Presence: the shouts cost no Rage from 18th level", () => {
    let w = make("warrior", 18, {});
    w = startCombat(w, data).character;
    w.state.resource = 0;
    for (const id of ["battle-shout", "demoralizing-shout"]) {
      expect(derive(w, data).abilities.find((k) => k.ability.id === id)?.cost).toBe(0);
      expect(useAbility(w, data, id).error).toBeUndefined();
    }
    expect(derive(make("warrior", 17, {}), data).abilities.find((k) => k.ability.id === "battle-shout")?.cost).toBe(1);
  });

  it("Hunter's Mark: plain dice at Rank III, 2d8 with Deadly Aim", () => {
    expect(dice("hunter", 16, "hunter-s-mark")).toBe("1d8");
    expect(dice("hunter", 17, "hunter-s-mark")).toBe("2d8");
  });

  it("Inferno brings the Infernal as a companion", () => {
    const w = make("warlock", 17, { int: 16 });
    w.state.soulShards = 1;
    const r = useAbility(w, data, "inferno");
    expect(r.error).toBeUndefined();
    const sheet = derive(r.character, data);
    expect(sheet.companion?.def.id).toBe("infernal");
    expect(sheet.companion?.hp).toBe(sheet.companion?.hpMax);
    expect(sheet.companion!.hpMax).toBeGreaterThanOrEqual(12 * 17);
  });

  it("druid Rank II Techniques (Bear, Cat) is one level-up feature with text", () => {
    for (const from of [8, 14]) {
      const f = levelUpPreview(make("druid", from, {}), data)!.features;
      expect(f).toHaveLength(1);
      expect(f[0].name).toMatch(/^Rank III? Techniques \(Bear, Cat\)$/);
      expect(f[0].text).toMatch(/rise to Rank III?:/);
    }
  });
});
