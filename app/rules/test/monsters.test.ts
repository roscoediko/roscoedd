import { describe, expect, it } from "vitest";
import { average, averageToDice, buildMonster, exampleMonsters, publicEncounter, spawn, upsert, emptyEncounter } from "../src";
import { data } from "./fixtures";

describe("monsters", () => {
  it("averages become sensible dice", () => {
    for (const a of [4, 6, 9, 11, 13, 15, 19, 24, 33]) expect(Math.abs(average(averageToDice(a)) - a)).toBeLessThanOrEqual(1);
  });
  it("builds from the Chapter 9 table", () => {
    const n = buildMonster(data.bestiary, { name: "Gnoll", level: 5, grade: "normal" });
    expect([n.hp, n.ac, n.attacks[0].bonus, n.attacks[0].count, n.dc]).toEqual([78, 13, 5, 2, 13]);
    const e = buildMonster(data.bestiary, { name: "Gnoll", level: 5, grade: "elite" });
    expect([e.hp, e.ac, e.attacks[0].bonus]).toEqual([156, 15, 7]);
    const boss = buildMonster(data.bestiary, { name: "Hogger", level: 4, grade: "boss", partySize: 3 });
    expect([boss.hp, boss.ac, boss.attacks[0].count]).toEqual([258, 16, 3]);
    expect(boss.features.map((f) => f.name)).toContain("Enrage");
  });
  it("example monsters come from the bestiary, with the table's DC when none is listed", () => {
    const ex = exampleMonsters(data.bestiary);
    const kobold = ex.find((m) => m.name === "Kobold Laborer")!;
    expect([kobold.hp, kobold.dc, kobold.attacks[0].damage]).toEqual([16, 12, "1d6 + 2 bludgeoning"]);
    expect(ex.find((m) => m.name === "Gnoll Brute")!.attacks[0].count).toBe(2);
  });
  it("spawns numbered copies; players never see monster stats or hidden monsters", () => {
    const def = buildMonster(data.bestiary, { name: "Gnoll", level: 3, grade: "normal" });
    const [a, b2] = spawn(def, 2, { rng: () => 0.5 });
    expect([a.name, b2.name, a.monster.hpCurrent]).toEqual(["Gnoll 1", "Gnoll 2", 34]);
    let e = upsert(emptyEncounter(), a);
    e = upsert(e, { ...b2, monster: { ...b2.monster, hidden: true } });
    a.monster.hpCurrent = 10;
    const pub = publicEncounter(upsert(e, a));
    expect(pub.entries).toHaveLength(1);
    expect(pub.entries[0]).not.toHaveProperty("monster");
    expect((pub.entries[0] as any).status).toBe("bloodied");
  });
  it("a group's named drops come once, on the first copy, not once per monster", () => {
    const def = { ...buildMonster(data.bestiary, { name: "Defias Footpad", level: 3, grade: "normal" }), drops: [{ name: "Payroll Chest", qty: 1 }] };
    const xs = spawn(def, 3);
    expect(xs.map((x) => x.monster.drops?.length ?? 0)).toEqual([1, 0, 0]);
    expect(def.drops).toHaveLength(1); // the saved encounter keeps its drops for next time
  });
});
