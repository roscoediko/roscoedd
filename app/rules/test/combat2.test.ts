import { describe, expect, it } from "vitest";
import {
  advance, derive, emptyEncounter, endTurn, receive, removeEntry, startCombat, supportOf, tickBuff, toggleEconomy, upsert, useAbility,
} from "../src";
import { data, make } from "./fixtures";

describe("action economy", () => {
  it("a second bonus action is blocked until End turn", () => {
    let c = startCombat(make("priest", 5, { spi: 16 }), data).character;
    c = useAbility(c, data, "power-word-shield").character;
    expect(c.state.economy?.bonus).toBe(true);
    expect(useAbility(c, data, "renew").error).toMatch(/bonus action/);
    expect(useAbility(toggleEconomy(c, "bonus").character, data, "renew").error).toBeUndefined();
    c = endTurn(c, data).character;
    expect(useAbility(c, data, "renew").error).toBeUndefined();
  });
  it("reaction comes back at End turn without a tracker, and is kept with one", () => {
    let c = startCombat(make("rogue", 5, {}), data).character;
    c = useAbility(c, data, "kick", { hit: true }).character;
    expect(c.state.economy?.reaction).toBe(true);
    expect(endTurn(c, data, { keepReaction: true }).character.state.economy?.reaction).toBe(true);
    expect(endTurn(c, data).character.state.economy?.reaction).toBe(false);
  });
});

describe("limits", () => {
  it("Charge once per combat", () => {
    let c = startCombat(make("warrior", 3, {}), data).character;
    c = useAbility(c, data, "charge").character;
    expect(useAbility(c, data, "charge").error).toMatch(/once per combat/);
  });
  it("Openers need Stealth, and reveal you", () => {
    const lvl = data.classes.rogue.abilities.find((a) => a.id === "cheap-shot")!.level!;
    let c = startCombat(make("rogue", lvl, {}), data).character;
    expect(useAbility(c, data, "cheap-shot", { hit: true }).error).toMatch(/Stealth/);
    c.state.conditions.push("stealthed");
    c = useAbility(c, data, "cheap-shot", { hit: false, target: "orc" }).character;
    expect(c.state.comboPoints).toBe(2);
    expect(c.state.conditions).not.toContain("stealthed");
  });
});

describe("support spells", () => {
  it("knows which spells land on someone else", () => {
    const k = (id: string) => supportOf(derive(make("priest", 12, {}), data).abilities.find((x) => x.ability.id === id)!.ability);
    expect(k("lesser-heal")?.kind).toBe("heal");
    expect(k("power-word-shield")?.kind).toBe("temp");
    expect(k("power-word-fortitude")?.kind).toBe("buff");
    expect(k("desperate-prayer")?.targets).toBe("self");
    expect(k("prayer-of-healing")?.targets).toBe("many");
    expect(k("smite")).toBeNull();
  });
  it("Fortitude raises max and current HP; Renew ticks down", () => {
    let w = make("warrior", 5, {});
    const max = derive(w, data).hpMax;
    w = receive(w, data, "Mira", { kind: "buff", name: "Power Word: Fortitude", id: "power-word-fortitude", effects: { hpMax: 6 } }).character;
    expect([derive(w, data).hpMax, w.state.hp]).toEqual([max + 6, max + 6]);
    w.state.hp = 10;
    w = receive(w, data, "Mira", { kind: "buff", name: "Renew", id: "renew", effects: { tick: "3d6", ticksLeft: 2 } }).character;
    w = tickBuff(w, data, "renew", 7).character;
    w = tickBuff(w, data, "renew", 5).character;
    expect(w.state.hp).toBe(22);
    expect(w.state.buffs.some((b) => b.id === "renew")).toBe(false);
  });
});

describe("initiative tracker", () => {
  it("orders by initiative, advances, wraps rounds, keeps the current turn when someone joins", () => {
    let e = upsert(emptyEncounter(), { key: "a", name: "Brakka", init: 12, characterId: "a" });
    e = upsert(e, { key: "m1", name: "Gnoll", init: 15 });
    expect(e.entries.map((x) => x.name)).toEqual(["Gnoll", "Brakka"]);
    e = advance(e);
    expect(e.entries[e.turn].name).toBe("Brakka");
    e = upsert(e, { key: "b", name: "Vex", init: 20, characterId: "b" });
    expect(e.entries[e.turn].name).toBe("Brakka");
    e = advance(e);
    expect([e.round, e.entries[e.turn].name]).toEqual([2, "Vex"]);
    e = removeEntry(e, "b");
    expect(e.entries[e.turn].name).toBe("Gnoll");
  });
});

describe("rest in steps and riders", () => {
  it("spend Hit Dice and eat separately", async () => {
    const { spendHitDice, eat } = await import("../src");
    let c = make("warrior", 4, { sta: 14 });
    c.state.hp = 5;
    c = spendHitDice(c, data, 2, 13).character;
    expect([c.state.hp, c.state.hitDiceSpent]).toEqual([18, 2]);
    c.inventory = [{ uid: "j", name: "Tough jerky", qty: 1, ref: "food:tough-jerky" }];
    c = eat(c, data, "j", 7).character;
    expect([c.state.hp, c.inventory.length]).toEqual([25, 0]);
    expect(spendHitDice(startCombat(c, data).character, data, 1).error).toMatch(/combat/);
  });
  it("a Rider uses the action (part of the Attack action) without blocking", () => {
    let c = startCombat(make("warrior", 3, {}), data).character;
    c.state.resource = 3;
    c = useAbility(c, data, "heroic-strike").character;
    expect(c.state.economy?.action).toBe(true);
    expect(useAbility(c, data, "heroic-strike").error).toBeUndefined();
  });
});
