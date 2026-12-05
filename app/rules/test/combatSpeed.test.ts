import { describe, expect, it } from "vitest";
import { actingNow, advance, emptyEncounter, spawn, turnGroup, turnOptions, upsert, type Encounter, type MonsterDef } from "../src/index";
import { data, make } from "./fixtures";

const def = (name: string, initBonus = 0): MonsterDef => ({ name, level: 2, grade: "normal", type: "Humanoid", hp: 10, ac: 12, attacks: [], saves: 0, dc: 12, initBonus, features: [] } as unknown as MonsterDef);
const fixed = (v: number) => () => (v - 1) / 20 + 0.001; // a d20 that always rolls v

function fight(): Encounter {
  let e = emptyEncounter();
  e = upsert(e, { key: "zuni", name: "Zuni", init: 18, characterId: "zuni" });
  for (const x of spawn(def("Gnoll"), 3, { rng: fixed(12) })) e = upsert(e, x);
  e = upsert(e, { key: "garra", name: "Garra", init: 9, characterId: "garra" });
  for (const x of spawn(def("Kobold"), 2, { rng: fixed(5) })) e = upsert(e, x);
  return e;
}

describe("combat speed-ups", () => {
  it("copies of a monster stay side by side, in number order (Gnoll 2 before Gnoll 10)", () => {
    let e = emptyEncounter();
    for (const x of spawn(def("Gnoll"), 11, { rng: fixed(10) })) e = upsert(e, x);
    expect(e.entries.slice(0, 3).map((x) => x.name)).toEqual(["Gnoll 1", "Gnoll 2", "Gnoll 3"]);
    expect(e.entries.at(-1)!.name).toBe("Gnoll 11");
  });
  it("without grouping, every monster is its own turn", () => {
    let e = fight();
    expect(e.entries.map((x) => x.name)).toEqual(["Zuni", "Gnoll 1", "Gnoll 2", "Gnoll 3", "Garra", "Kobold 1", "Kobold 2"]);
    e = advance(e);
    expect(e.entries[e.turn].name).toBe("Gnoll 1");
    e = advance(e);
    expect(e.entries[e.turn].name).toBe("Gnoll 2");
  });
  it("grouped: the three gnolls are one turn, then Garra; the kobolds; then a new round from Zuni", () => {
    let e: Encounter = { ...fight(), groupTurns: true };
    e = advance(e);
    expect(actingNow(e).map((x) => x.name)).toEqual(["Gnoll 1", "Gnoll 2", "Gnoll 3"]);
    e = advance(e);
    expect(actingNow(e).map((x) => x.name)).toEqual(["Garra"]);
    e = advance(e);
    expect(actingNow(e).map((x) => x.name)).toEqual(["Kobold 1", "Kobold 2"]);
    e = advance(e);
    expect(e.entries[e.turn].name).toBe("Zuni");
    expect(e.round).toBe(2);
    // Back again: to the start of the kobolds' group, then to Garra.
    e = advance(e, -1);
    expect(e.entries[e.turn].name).toBe("Kobold 1");
    expect(e.round).toBe(1);
    e = advance(e, -1);
    expect(e.entries[e.turn].name).toBe("Garra");
  });
  it("heroes are never grouped, even with the same initiative", () => {
    let e = emptyEncounter();
    e = upsert(e, { key: "a", name: "Ana", init: 10, characterId: "a" });
    e = upsert(e, { key: "b", name: "Bo", init: 10, characterId: "b" });
    expect(turnGroup(e.entries[0])).not.toBe(turnGroup(e.entries[1]));
  });
  it("'What can I do?' files shots, stings and combo moves under the action, and leaves out rituals", () => {
    const h = make("hunter", 4, { agi: 16, spi: 12, sta: 12 }, { race: "troll", equipment: { ranged: "shortbow" } });
    h.state.inCombat = true; h.state.resource = 9;
    const o = turnOptions(h, data);
    expect(o.action.map((x) => x.name)).toEqual(expect.arrayContaining(["Arcane Shot", "Serpent Sting"]));
    expect(o.free.map((x) => x.name)).not.toContain("Arcane Shot");
    const m = make("mage", 10, { int: 16 }, { race: "human" });
    m.state.inCombat = true; m.state.resource = 30;
    const mo = turnOptions(m, data);
    expect([...mo.action, ...mo.bonus, ...mo.free].map((x) => x.name).some((n) => /Conjure|Teleport|Portal/.test(n))).toBe(false);
  });
  it("'What can I do?': attacks and affordable abilities by action, bonus action and reaction; spent ones drop out", () => {
    const c = make("warrior", 5, { str: 16, agi: 12, sta: 14 }, { race: "orc", equipment: { mainHand: "longsword", armor: "chain-mail" } });
    c.state.inCombat = true;
    c.state.resource = 30; // plenty of Rage
    let o = turnOptions(c, data);
    expect(o.action.some((x) => x.attack)).toBe(true);
    expect(o.speed).toBe(30);
    expect(o.bonus.map((x) => x.name)).toContain("Battle Shout");
    expect(o.rider.map((x) => x.name)).toContain("Heroic Strike"); // added to a hit
    expect(o.free.map((x) => x.name)).toContain("Charge"); // part of the move
    expect(o.rider.concat(o.free).every((x) => !["Execute", "Disarm"].includes(x.name))).toBe(true); // Strikes are attacks, not extras
    // With the action spent, nothing that needs it is offered.
    c.state.economy = { action: true, bonus: false, reaction: false };
    o = turnOptions(c, data);
    expect(o.action).toEqual([]);
    expect(o.rider).toEqual([]); // no attack left to add them to
    expect(o.used.action).toBe(true);
    // With no Rage, abilities that cost Rage aren't offered.
    c.state.economy = { action: false, bonus: false, reaction: false };
    c.state.resource = 0;
    const broke = turnOptions(c, data);
    expect(broke.action.filter((x) => !x.attack).every((x) => !/Rage/.test(x.cost))).toBe(true);
  });
});
