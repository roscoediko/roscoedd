import { describe, expect, it } from "vitest";
import { allChosen, lootRollLine, resolveLootRoll, type LootRoll } from "../src/lootRoll";

const seq = (...xs: number[]) => { let i = 0; return () => (xs[i++ % xs.length] - 1) / 100 + 0.0001; }; // d100 results in order
const base = (choices: LootRoll["choices"]): LootRoll => ({
  id: "r", item: { name: "Bracers of the Ox", qty: 1 }, openedAt: 0, choices,
  heroes: [{ id: "a", name: "Zuni", owner: "p1" }, { id: "b", name: "Garra", owner: "p2" }, { id: "c", name: "Moonhoof", owner: "p3" }],
});

describe("Need / Greed / Pass", () => {
  it("Need beats Greed, even with a lower roll", () => {
    const r = resolveLootRoll(base({ a: "greed", b: "need", c: "greed" }), seq(99, 3, 50));
    expect(r.winner).toBe("b");
    expect(r.rolls.map((x) => [x.name, x.choice, x.roll])).toEqual([["Garra", "need", 3], ["Zuni", "greed", 99], ["Moonhoof", "greed", 50]]);
  });
  it("the highest roll wins among the same choice", () => {
    expect(resolveLootRoll(base({ a: "greed", b: "greed", c: "pass" }), seq(20, 80)).winner).toBe("b");
  });
  it("everyone passing gives it to no one; unchosen counts as pass", () => {
    const r = resolveLootRoll(base({ a: "pass" }));
    expect(r.winner).toBeUndefined();
    expect(r.rolls.every((x) => x.choice === "pass" && x.roll === 0)).toBe(true);
    expect(lootRollLine({ ...base({ a: "pass" }), result: r })).toMatch(/Everyone passed/);
  });
  it("a tie rolls again to decide", () => {
    const r = resolveLootRoll(base({ a: "need", b: "need", c: "pass" }), seq(70, 70, 10, 90));
    expect(r.winner).toBe("b");
    expect(r.rolls.slice(0, 2).every((x) => x.roll === 70)).toBe(true);
  });
  it("a winner whose bags are full is skipped for the next best", () => {
    expect(resolveLootRoll(base({ a: "need", b: "greed", c: "pass" }), seq(90, 40), (id) => id !== "a").winner).toBe("b");
  });
  it("knows when everyone has chosen, and writes the log line", () => {
    expect(allChosen(base({ a: "need", b: "pass" }))).toBe(false);
    const r = base({ a: "need", b: "greed", c: "pass" });
    r.result = resolveLootRoll(r, seq(55, 99));
    expect(lootRollLine(r)).toBe("Need/Greed for Bracers of the Ox: Zuni (Need) 55, Garra (Greed) 99, Moonhoof passes. Zuni wins it!");
  });
  it("rolls are fair: over many rolls each of three needers wins about a third", () => {
    const wins: Record<string, number> = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 6000; i++) wins[resolveLootRoll(base({ a: "need", b: "need", c: "need" })).winner!]++;
    for (const w of Object.values(wins)) expect(w).toBeGreaterThan(1800);
  });
});
