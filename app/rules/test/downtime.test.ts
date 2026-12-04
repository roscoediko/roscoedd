import { describe, expect, it } from "vitest";
import { addRenown, bandOf, doDowntime, giveDowntime, perksAt, petTrickLimit, renownOf, RENOWN_FACTIONS, standingOf, startingRenown, type Character } from "../src";
import { data, make } from "./fixtures";

const withDays = (c: Character, days: number) => giveDowntime(c, days).character;
const roll = (total: number, nat = 10) => ({ total, nat });

describe("downtime (Chapter 5)", () => {
  it("results fall in four bands around the DC", () => {
    expect([bandOf(6, 6, 12), bandOf(8, 8, 12), bandOf(12, 12, 12), bandOf(22, 15, 12)]).toEqual(["setback", "failure", "success", "great"]);
    expect(bandOf(25, 1, 12)).toBe("setback"); // a natural 1
    expect(bandOf(9, 20, 12)).toBe("great"); // a natural 20
  });
  it("the GM gives days; activities spend them, and can't overspend", () => {
    let c = make("warrior", 3, {});
    expect(doDowntime(c, data, "work", {}, roll(15)).error).toMatch(/downtime/);
    c = withDays(c, 5);
    expect(c.downtime!.days).toBe(5);
    c = doDowntime(c, data, "research", { text: "Who leads the Defias?" }, roll(15)).character;
    expect(c.downtime!.days).toBe(3);
    expect(c.downtime!.log.at(-1)).toMatchObject({ activity: "Research", days: 2, roll: { dc: 15, band: "success" } });
  });
  it("work pays 2c, 5c or 10c × level; a setback pays nothing", () => {
    const c = withDays(make("warrior", 3, {}, { money: 0 }), 5);
    expect(doDowntime(c, data, "work", {}, roll(4)).character.money).toBe(0);
    expect(doDowntime(c, data, "work", {}, roll(10)).character.money).toBe(6);
    expect(doDowntime(c, data, "work", {}, roll(12)).character.money).toBe(15);
    expect(doDowntime(c, data, "work", {}, roll(23)).character.money).toBe(30);
  });
  it("reputation: 1 mark, 2 on a great success, once per faction per 5 days", () => {
    let c = withDays(make("rogue", 2, {}), 10);
    c = doDowntime(c, data, "reputation", { faction: "Stormwind" }, roll(13)).character;
    expect(renownOf(c, data).stormwind).toBe(9); // a human starts Honored (8) with Stormwind
    expect(doDowntime(c, data, "reputation", { faction: "Stormwind" }, roll(25)).error).toMatch(/5 downtime days/);
    c = doDowntime(c, data, "reputation", { faction: "Ironforge" }, roll(25)).character;
    expect([renownOf(c, data).stormwind, renownOf(c, data).ironforge]).toEqual([9, 5]); // Ironforge from Friendly (3)
    c = doDowntime(c, data, "work", {}, roll(12)).character; // 5 days since Stormwind now
    expect(doDowntime(c, data, "reputation", { faction: "Stormwind" }, roll(13)).error).toBeUndefined();
  });
  it("the Auction House sells for 40%, 60% or 90%, after a 5% deposit", () => {
    const belt = { uid: "b1", name: "Fine Belt", qty: 1, loot: { quality: "uncommon" as const, slot: "waist" as const, value: 1000 } };
    const c = withDays(make("mage", 3, {}, { money: 100, inventory: [belt] }), 2);
    const sold = doDowntime(c, data, "auction", { items: ["b1"] }, roll(13)).character;
    expect(sold.money).toBe(100 - 50 + 600);
    expect(sold.inventory.some((i) => i.uid === "b1")).toBe(false);
    const flop = doDowntime(c, data, "auction", { items: ["b1"] }, roll(3)).character;
    expect([flop.money, flop.inventory.some((i) => i.uid === "b1")]).toEqual([50, true]);
  });
  it("gambling: lose it, lose half, win half, win double; stakes up to 20c × level", () => {
    const c = withDays(make("rogue", 2, {}, { money: 100 }), 5);
    expect(doDowntime(c, data, "gamble", { stake: 41 }, roll(12)).error).toMatch(/Stake/);
    expect([4, 9, 12, 25].map((t) => doDowntime(c, data, "gamble", { stake: 40 }, roll(t)).character.money)).toEqual([60, 80, 120, 180]);
  });
  it("the arena: an entry fee; a prize; a setback leaves you Bruised", () => {
    const c = withDays(make("warrior", 2, {}, { money: 100 }), 5);
    expect(doDowntime(c, data, "arena", {}, roll(13)).character.money).toBe(100 - 10 + 30);
    const great = doDowntime(c, data, "arena", {}, roll(25)).character;
    expect([great.money, renownOf(great, data).steamwheedle, renownOf(great, data).bloodsail]).toEqual([100 - 10 + 60, 1, -1]); // rivals
    const out = doDowntime(c, data, "arena", {}, roll(2)).character;
    expect(out.state.buffs.some((b) => b.name === "Bruised")).toBe(true);
    expect(out.state.hitDiceSpent).toBe(1);
  });
  it("carousing and an inn make you Rested; recovering gives back Hit Dice and ends a lingering effect", () => {
    const c = withDays(make("priest", 3, {}, { money: 100 }), 5);
    expect(doDowntime(c, data, "inn").character.state.buffs.map((b) => b.name)).toEqual(["Rested"]);
    expect(doDowntime(c, data, "carouse", {}, roll(14)).character.state.buffs.map((b) => b.name)).toContain("Rested");
    const hurt = { ...c, state: { ...c.state, hitDiceSpent: 3, conditions: ["poisoned"] } };
    const rec = doDowntime(hurt, data, "recover", { condition: "poisoned" }).character;
    expect([rec.state.hitDiceSpent, rec.state.conditions, rec.downtime!.days]).toEqual([0, [], 3]);
  });
  it("crafting gives three work sessions; gathering three tries", () => {
    const c = withDays(make("warrior", 3, {}, { professions: [{ id: "mining", rank: 1, marks: 0 }, { id: "blacksmithing", rank: 1, marks: 0 }] }), 5);
    expect(doDowntime(c, data, "craft").character.craftSessions).toBe(4);
    const g = doDowntime(c, data, "gather", { profession: "mining" }).character;
    expect(g.professions!.find((p) => p.id === "mining")!.nodes).toBe(3);
    expect(doDowntime(c, data, "gather", { profession: "herbalism" }).error).toBeTruthy();
  });
  it("class activities: a hunter's pet learns tricks (DC 12, then 15); others can't", () => {
    expect(petTrickLimit(1)).toBe(1);
    expect(petTrickLimit(10)).toBe(3);
    const base = make("hunter", 5, {});
    base.state.companion = { id: "wolf", hp: 30 };
    const h = withDays(base, 6);
    let r = doDowntime(h, data, "pet", { trick: "dash" }, roll(12));
    expect(r.character.downtime!.petTricks).toEqual(["dash"]);
    r = doDowntime(r.character, data, "pet", { trick: "prowl" }, roll(13));
    expect(r.character.downtime!.petTricks).toEqual(["dash"]); // 13 misses the second trick's DC 15
    expect(doDowntime(withDays(make("mage", 3, {}), 5), data, "pet", { trick: "dash" }, roll(20)).error).toMatch(/hunter/);
  });
  it("learning takes 10 days at 1 silver a day", () => {
    let c = withDays(make("rogue", 2, {}, { money: 2000 }), 10);
    for (let i = 0; i < 10; i++) c = doDowntime(c, data, "learn", { text: "Thalassian" }).character;
    expect(c.money).toBe(1000);
    expect(c.downtime!.log.at(-1)!.text).toMatch(/proficient with Thalassian/);
  });
});

describe("renown (Chapter 8)", () => {
  it("starts from race and class: own city Honored, faction cities Friendly, the other side Hostile, the class order Friendly", () => {
    const r = startingRenown({ race: "tauren", classId: "shaman" }, data);
    expect([r["thunder-bluff"], r.orgrimmar, r.stormwind, r["earthen-ring"]]).toEqual([8, 3, -4, 3]);
    expect(startingRenown({ race: "gnome", classId: "mage" }, data)).toMatchObject({ gnomeregan: 8, ironforge: 3, undercity: -4, "kirin-tor": 3 });
    expect(startingRenown({ race: "night-elf", classId: "druid" }, data)["cenarion-circle"]).toBe(3);
  });
  it("standings and perks by score", () => {
    expect([-12, -5, -1, 0, 3, 8, 16, 26].map(standingOf)).toEqual(["Hated", "Hostile", "Unfriendly", "Neutral", "Friendly", "Honored", "Revered", "Exalted"]);
    const ironforge = RENOWN_FACTIONS.find((f) => f.id === "ironforge")!;
    expect(perksAt(ironforge, 8)).toEqual([ironforge.perks[0], ironforge.perks[1]]);
  });
  it("marks add up; a new standing is announced; rivals lose what you gain", () => {
    let c = make("warrior", 1, {});
    let r = addRenown(c, data, "steamwheedle", 3);
    expect(r.message).toMatch(/Friendly, new standing/);
    c = r.character;
    expect([renownOf(c, data).steamwheedle, renownOf(c, data).bloodsail]).toEqual([3, -3]);
    expect(addRenown(c, data, "nobody", 1).error).toBeTruthy();
  });
});
