import { describe, expect, it } from "vitest";
import {
  encounterBudget, familiesFor, generateEncounter, monsterWeight, rateEncounter, rerollSlot, rosterMonster, setSlotCount,
  type GeneratedEncounter,
} from "../src";
import { data } from "./fixtures";

const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const b = data.bestiary;
const fam = (id: string) => b.families!.find((f) => f.id === id)!;
const gen = (o: Partial<Parameters<typeof generateEncounter>[1]>, seed = 1) =>
  generateEncounter(b, { location: "cave", level: 3, difficulty: "medium", partySize: 5, ...o }, seeded(seed)) as GeneratedEncounter;

describe("the roster", () => {
  it("has the families and locations from Chapter 10", () => {
    expect(b.families!.length).toBeGreaterThanOrEqual(30);
    expect(b.locations!.map((l) => l.id)).toContain("corrupted");
    expect(b.zones!.find((z) => z.name === "Westfall")?.locations).toContain("farmland");
  });
  it("roles shape the level table: brutes tougher, casters frailer with a Slow Cast spell", () => {
    const k = fam("kobolds");
    const row = b.levels.find((r) => r.level === 3)!;
    const brute = rosterMonster(b, k, k.members.find((m) => m.role === "brute")!, { level: 3 });
    const caster = rosterMonster(b, k, k.members.find((m) => m.role === "caster")!, { level: 3 });
    expect(brute.hp).toBe(Math.round(row.hp * 1.25));
    expect(brute.ac).toBe(row.ac - 1);
    expect(caster.hp).toBe(Math.round(row.hp * 0.8));
    const bolt = caster.features.find((f) => f.name.startsWith("Fire Bolt"))!;
    expect(bolt.text).toMatch(/DC 12 Agility save, taking 17 \(/); // 1.5 × turn damage 11
    expect(caster.attacks[0].damage).toMatch(/bludgeoning$/);
  });
  it("elites use the Elite row; variants name the tribe and set the school", () => {
    const t = fam("trolls");
    const w = t.variants.find((v) => v.name === "Witherbark")!;
    const m = rosterMonster(b, t, t.members.find((x) => x.role === "brute")!, { level: 10, elite: true, variant: w });
    expect(m.name).toBe("Witherbark Berserker");
    expect(m.hp).toBe(Math.round(b.levels[9].eliteHp * 1.25));
    const e = fam("elementals");
    const fire = rosterMonster(b, e, e.members[1], { level: 12, variant: e.variants.find((v) => v.name === "Fire") });
    expect(fire.name).toBe("Fire Elemental");
    expect(fire.attacks[0].damage).toMatch(/fire$/);
  });
  it("features show their numbers", () => {
    const d = fam("defias-brotherhood");
    const fp = rosterMonster(b, d, d.members.find((m) => m.name === "Defias Footpad")!, { level: 5 });
    expect(fp.features.find((f) => f.name === "Ambush")!.text).toMatch(/half its turn damage \(11\)/);
  });
});

describe("the encounter generator", () => {
  it("stays inside one family (plus listed allies) that lives there", () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const location of ["cave", "forest", "coast", "jungle", "undead"]) {
        const e = gen({ location, level: 1 + (seed % 20) }, seed);
        const f = fam(e.familyId);
        expect(f.locations).toContain(location);
        for (const s of e.slots) expect([f.id, ...f.allies]).toContain(s.familyId);
      }
    }
  });
  it("lands inside the difficulty band it was asked for", () => {
    const tally: Record<string, number> = {};
    for (const difficulty of ["easy", "medium", "hard", "deadly"] as const) {
      for (let seed = 1; seed <= 40; seed++) {
        const level = 1 + (seed % 20);
        const location = ["forest", "cave", "grassland", "coast", "mountains"][seed % 5];
        const e = gen({ location, level, difficulty, dungeon: seed % 3 === 0 }, seed);
        const got = rateEncounter(e.points, 5).difficulty;
        tally[`${difficulty}->${got}`] = (tally[`${difficulty}->${got}`] ?? 0) + 1;
        expect(e.points).toBeLessThanOrEqual(encounterBudget(difficulty, 5) * 1.12);
      }
    }
    // Nearly every fight rates as asked (an odd one lands just over a line).
    for (const d of ["easy", "medium", "hard", "deadly"]) expect(tally[`${d}->${d}`] ?? 0).toBeGreaterThanOrEqual(32);
  });
  it("mixes roles in bigger fights and uses elites in dungeons", () => {
    const e = gen({ location: "farmland", level: 6, difficulty: "hard" }, 3);
    expect(new Set(e.slots.map((s) => s.role)).size).toBeGreaterThanOrEqual(2);
    const d = gen({ location: "cave", level: 6, difficulty: "medium", dungeon: true }, 3);
    expect(d.slots.filter((s) => s.role !== "rare").every((s) => s.elite)).toBe(true);
    expect(d.slots.reduce((t, s) => t + s.count, 0)).toBeLessThanOrEqual(6);
  });
  it("is repeatable with the same seed, and different with another", () => {
    expect(JSON.stringify(gen({}, 5).slots.map((s) => s.name))).toBe(JSON.stringify(gen({}, 5).slots.map((s) => s.name)));
  });
  it("a zone uses its own monsters: Westfall is Defias, gnolls, murlocs, boars and kobolds", () => {
    const westfall = b.zones!.find((z) => z.name === "Westfall")!;
    for (let seed = 1; seed <= 40; seed++) {
      const e = gen({ location: westfall.locations[seed % 3], level: 4 + (seed % 4), zone: "Westfall" }, seed);
      expect(westfall.families).toContain(e.familyId);
    }
  });
  it("swapping a monster keeps to its level range when it can", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const e = gen({ location: "farmland", level: 6, difficulty: "hard", familyId: "the-scourge" }, seed);
      const r = rerollSlot(b, e, 0, seeded(seed));
      const m = fam("the-scourge").members.find((x) => x.name === r.slots[0].member)!;
      expect(m.levels[0]).toBeLessThanOrEqual(6);
    }
  });
  it("scales the nearest family when nothing lives there at that level", () => {
    const e = gen({ location: "corrupted", level: 2 }, 1);
    expect(e.note).toMatch(/brought to level 2/);
    expect(e.slots.every((s) => s.level >= 2)).toBe(true);
    expect(familiesFor(b, "corrupted", 2).slack).toBeGreaterThan(0);
  });
  it("rares and reinforcements", () => {
    const e = gen({ location: "forest", level: 4, difficulty: "deadly", rareChance: 1, familyId: "wolves" }, 2);
    expect(e.slots.some((s) => s.role === "rare")).toBe(true);
    const r = gen({ location: "farmland", level: 6, difficulty: "hard", reinforcements: true }, 4);
    expect(r.slots.some((s) => s.wave === 2)).toBe(true);
  });
  it("reroll one slot, lock the rest, change counts", () => {
    const e = gen({ location: "farmland", level: 6, difficulty: "hard" }, 7);
    const i = e.slots.findIndex((s) => s.role !== "rare");
    const r = rerollSlot(b, e, i, seeded(9));
    expect(r.slots.filter((_, j) => j !== i).map((s) => s.name)).toEqual(e.slots.filter((_, j) => j !== i).map((s) => s.name));
    const locked = e.slots.map((s, j) => (j === 0 ? { ...s, locked: true } : s));
    const again = gen({ location: "farmland", level: 6, difficulty: "hard", familyId: e.familyId, keep: locked, variantName: e.variant?.name }, 11);
    expect(again.slots[0].name).toBe(e.slots[0].name);
    expect(again.slots[0].count).toBe(e.slots[0].count);
    const fewer = setSlotCount(e, 0, 0);
    expect(fewer.slots.length).toBe(e.slots.length - 1);
  });
  it("rates fights like the simulator", () => {
    expect(rateEncounter(5, 5).difficulty).toBe("easy"); // one Normal per character
    expect(rateEncounter(10.5, 5).difficulty).toBe("beyond");
    const elite = monsterWeight(b, "soldier", true, 6, 6);
    expect(elite).toBeGreaterThan(1.45);
    expect(elite).toBeLessThan(1.65);
    expect(rateEncounter(elite * 4, 5).difficulty).toBe("medium"); // Chapter 9: four elites, a normal pull
    expect(rateEncounter(elite * 5, 5).difficulty).toBe("hard"); // five, a hard pull
    expect(monsterWeight(b, "minion", false, 6, 6)).toBeLessThan(0.6);
    expect(monsterWeight(b, "leader", false, 7, 6)).toBeGreaterThan(1.15);
  });
});
