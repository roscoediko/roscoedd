import { describe, expect, it } from "vitest";
import {
  buildOrder, buildTalents, canAddRank, derive, findTalent, respec, setTalents, startCombat, talentPoints, talentProblems, useAbility,
} from "../src";
import { data, make } from "./fixtures";

describe("talent rules", () => {
  it("1 point at 2nd level and each level after", () => {
    expect([1, 2, 10, 20].map(talentPoints)).toEqual([0, 1, 9, 19]);
  });
  it("tiers open at 3/6/9/12 points in the tree", () => {
    const cls = data.classes.warrior;
    expect(canAddRank(cls, 20, {}, "mortal-strike")).toBe(false);
    expect(canAddRank(cls, 20, {}, "tactical-mastery")).toBe(false);
    expect(canAddRank(cls, 20, { "improved-heroic-strike": 2, deflection: 1 }, "tactical-mastery")).toBe(true);
    expect(talentProblems(cls, 3, { "improved-heroic-strike": 2, deflection: 1 })).toHaveLength(1); // 3 points at level 3 (2 available)
  });
  it("every example build is legal at every level and names real talents", () => {
    for (const id of ["warrior", "rogue", "priest"]) {
      const cls = data.classes[id];
      for (const b of cls.builds) {
        const order = buildOrder(cls, b.picks);
        expect(order.length, `${b.name} has 19 picks`).toBe(19);
        for (let lvl = 1; lvl <= 20; lvl++) expect(talentProblems(cls, lvl, buildTalents(cls, b.picks, lvl)), `${b.name} @${lvl}`).toEqual([]);
        // The build's named talents are all there at 20th.
        const at20 = buildTalents(cls, b.picks, 20);
        for (const m of b.picks.matchAll(/\(([^)]*)\)/g))
          for (const raw of m[1].split(",")) {
            const name = raw.trim().replace(/^\d+ ranks? of /, "");
            const t = cls.talentTrees.flatMap((x) => x.tiers.flatMap((y) => y.talents)).find((x) => x.name === name || (/Specialization$/.test(name) && x.name === "Weapon Specialization"));
            expect(t, `${b.name}: ${name}`).toBeTruthy();
            expect(at20[t!.id], `${b.name}: ${name}`).toBeGreaterThan(0);
          }
      }
    }
  });
});

describe("talent effects", () => {
  it("Toughness adds HP per level; Vigor and Mental Strength raise the pool", () => {
    const w = make("warrior", 10, {});
    expect(derive({ ...w, talents: { toughness: 2 } }, data).hpMax - derive(w, data).hpMax).toBe(20);
    expect(derive({ ...make("rogue", 15, {}), talents: { vigor: 1 } }, data).resource.max).toBe(12);
    const p = make("priest", 10, {});
    expect(derive({ ...p, talents: { "mental-strength": 2 } }, data).resource.max - derive(p, data).resource.max).toBe(6);
  });
  it("cost talents: Improved Sinister Strike, Improved Healing", () => {
    const ss = (t: Record<string, number>) => derive({ ...make("rogue", 5, {}), talents: t }, data).abilities.find((k) => k.ability.id === "sinister-strike")!.cost;
    expect([ss({}), ss({ "improved-sinister-strike": 1 }), ss({ "improved-sinister-strike": 2 })]).toEqual([4, 3, 2]);
    const heal = derive({ ...make("priest", 10, {}), talents: { "improved-healing": 2 } }, data).abilities.find((k) => k.ability.id === "heal")!;
    expect(heal.cost).toBe(5);
  });
  it("talent abilities appear: Mortal Strike is a 3-Rage attack", () => {
    // A tier-5 talent needs 12 points in its tree first: 13 points, so 14th level.
    const c = { ...make("warrior", 14, {}), talents: buildTalents(data.classes.warrior, data.classes.warrior.builds[0].picks, 14) };
    const ms = derive(c, data).abilities.find((k) => k.ability.id === "mortal-strike")!;
    expect(ms.cost).toBe(3);
    expect(ms.attack).toBe(true);
    const sf = derive({ ...make("priest", 14, {}), talents: buildTalents(data.classes.priest, data.classes.priest.builds[2].picks, 14) }, data)
      .abilities.find((k) => k.ability.id === "shadowform");
    expect(sf?.ability.action).toBe("Bonus Action");
  });
  it("Tactical Mastery keeps more Rage; Charge gives 2 Rage (+1 per Improved Charge)", () => {
    let c = startCombat({ ...make("warrior", 10, {}), talents: { "improved-heroic-strike": 2, deflection: 1, "tactical-mastery": 2, "improved-charge": 1 } }, data).character;
    c = useAbility(c, data, "charge").character;
    expect(c.state.resource).toBe(1 + 3);
  });
  it("Dual Wield Specialization adds the modifier to off-hand damage", () => {
    const c = make("rogue", 10, { agi: 16 }, { equipment: { mainHand: "shortsword", offHand: "dagger" } });
    expect(derive(c, data).attacks[1].damage).toBe("1d4 piercing");
    expect(derive({ ...c, talents: { "dual-wield-specialization": 1 } }, data).attacks[1].damage).toBe("1d4 + 3 piercing");
  });
});

describe("Meditation", () => {
  it("rank 1: +1 Mana on turns with no Mana spent; rank 2: full regen after spending", async () => {
    const { endTurn, startCombat, useAbility } = await import("../src");
    const med = { "unbreakable-will": 1, "wand-specialization": 2, "improved-power-word-shield": 2, martyrdom: 1 };
    let c = startCombat({ ...make("priest", 10, { spi: 16 }), talents: { ...med, meditation: 1 } }, data).character; // Spi +3
    c.state.resource = 0;
    expect(endTurn(c, data).character.state.resource).toBe(4);
    c.state.resource = 10;
    c = useAbility(c, data, "lesser-heal").character;
    const before = c.state.resource;
    expect(endTurn(c, data).character.state.resource - before).toBe(1); // half of 3 with Spiritual Flow
    const c2 = { ...c, talents: { ...med, meditation: 2 } };
    expect(endTurn(c2, data).character.state.resource - before).toBe(3);
  });
});

describe("spending and respec", () => {
  it("players add ranks; taking them back is a respec with a fee", () => {
    let c = make("warrior", 5, {});
    c = setTalents(c, data, { "improved-heroic-strike": 1 }).character;
    expect(c.talents).toEqual({ "improved-heroic-strike": 1 });
    expect(setTalents(c, data, {}).error).toMatch(/respec/);
    expect(setTalents(c, data, { "mortal-strike": 1, "improved-heroic-strike": 1 }).error).toBeTruthy();
    expect(respec(c).error).toMatch(/gold/);
    c.money = 70000;
    c = respec(c).character;
    expect([c.money, c.talents, c.respecs]).toEqual([60000, {}, 1]);
    expect(respec(c).character.money).toBe(10000); // second time: 5 gold
  });
  it("findTalent knows which tree and tier", () => {
    expect(findTalent(data.classes.rogue, "hemorrhage")?.tree.name).toBe("Subtlety");
  });
});
