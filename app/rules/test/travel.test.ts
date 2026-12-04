import { describe, expect, it } from "vitest";
import { data, make } from "./fixtures";
const makeChar = (o: { race: string; classId: string; level: number }) => make(o.classId, o.level, {}, { race: o.race, name: "Tester" });
import {
  FLIGHT_POINTS, MOUNTS, FACTION_REWARDS, bindHearth, buyMount, buyReward, discoverFlight, dismount, factionDiscount, factionPrice, factionTrades,
  flightCost, flightPoint, fly, learnRiding, longRest, mountLock, mountUp, mountedSpeed, rewardLock, rewardRef, travelOf, useHearth, addItem,
} from "../src/index";

const orc = (over: any = {}) => ({ ...makeChar({ race: "orc", classId: "warrior", level: 14 }), money: 100 * 10000, ...over });

describe("flight paths", () => {
  it("every flight costs 5c to 1s, only within a continent", () => {
    for (const a of FLIGHT_POINTS) for (const b of FLIGHT_POINTS) {
      const c = flightCost(a, b);
      if (a.continent !== b.continent || a.id === b.id) expect(c).toBeNull();
      else { expect(c!).toBeGreaterThanOrEqual(5); expect(c!).toBeLessThanOrEqual(100); }
    }
    expect(flightCost(flightPoint("orgrimmar")!, flightPoint("crossroads")!)).toBe(19);
  });
  it("you know your home flight point; you must visit others before flying there", () => {
    const c = orc();
    expect(travelOf(c).flights).toEqual(["orgrimmar"]);
    expect(fly(c, data, "orgrimmar", "crossroads").error).toMatch(/visit its flight master/);
    const d = discoverFlight(c, data, "crossroads").character;
    const r = fly(d, data, "orgrimmar", "crossroads");
    expect(r.error).toBeUndefined();
    expect(r.character.money).toBe(c.money - 19);
    expect(r.message).toMatch(/flies from Orgrimmar to The Crossroads \(19c\)/);
  });
  it("Alliance flight masters won't serve the Horde; neutral ones serve both; no flying across the sea", () => {
    const c = orc();
    expect(discoverFlight(c, data, "astranaar").error).toMatch(/won't serve the Horde/);
    expect(discoverFlight(c, data, "ratchet").error).toBeUndefined();
    const d = discoverFlight(c, data, "undercity").character;
    expect(fly(d, data, "orgrimmar", "undercity").error).toMatch(/across the sea/);
  });
});

describe("the Hearthstone", () => {
  it("bind at an inn, use it once, ready again after a long rest", () => {
    const c = orc();
    expect(useHearth(c).error).toMatch(/isn't bound/);
    const b = bindHearth(c, "crossroads").character;
    const u = useHearth(b);
    expect(u.message).toMatch(/returns to the inn at The Crossroads/);
    expect(useHearth(u.character).error).toMatch(/cooling down/);
    expect(useHearth(longRest(u.character, data).character).error).toBeUndefined();
  });
});

describe("riding and mounts", () => {
  it("riding at 14th (20g, 60 ft), Journeyman at 20th (100g, 70 ft)", () => {
    expect(learnRiding(orc({ level: 13 }), 1).error).toMatch(/level 14/);
    const r = learnRiding(orc(), 1);
    expect(r.character.money).toBe(80 * 10000);
    expect(travelOf(r.character).riding).toBe(1);
    expect(learnRiding(r.character, 2).error).toMatch(/level 20/);
    expect(learnRiding(orc({ level: 20 }), 2).error).toMatch(/Apprentice Riding first/);
  });
  it("a mount needs riding; your own race's mount is for sale; another race's needs Exalted with its city", () => {
    const c = learnRiding(orc(), 1).character;
    expect(mountLock(orc(), data, MOUNTS.find((m) => m.id === "timber-wolf")!)).toMatch(/Apprentice Riding/);
    const w = buyMount(c, data, "timber-wolf");
    expect(w.error).toBeUndefined();
    expect(w.character.money).toBe(70 * 10000);
    expect(buyMount(c, data, "brown-kodo").error).toMatch(/Exalted with Thunder Bluff/);
    expect(buyMount({ ...c, renown: { "thunder-bluff": 26 } }, data, "brown-kodo").error).toBeUndefined();
    expect(buyMount(c, data, "brown-horse").error).toMatch(/Not sold to your faction/);
  });
  it("mounted, you move at 60 ft (70 on an epic mount with Journeyman); dismounting returns you to foot", () => {
    let c = buyMount(learnRiding(orc(), 1).character, data, "timber-wolf").character;
    expect(mountedSpeed(c)).toBeNull();
    c = mountUp(c).character;
    expect(c.state.mounted).toBe("timber-wolf");
    expect(mountedSpeed(c)).toBe(60);
    let e = learnRiding({ ...c, level: 20, money: 200 * 10000 }, 2).character;
    e = buyMount(e, data, "swift-timber-wolf").character;
    e = mountUp(e).character; // picks the best one
    expect(e.state.mounted).toBe("swift-timber-wolf");
    expect(mountedSpeed(e)).toBe(70);
    expect(dismount(e, "took damage").message).toMatch(/knocked from their Swift Timber Wolf/);
    expect(mountedSpeed(dismount(e).character)).toBeNull();
  });
  it("warlocks and paladins get their class mount free with riding", () => {
    const w = learnRiding({ ...makeChar({ race: "undead", classId: "warlock", level: 14 }), money: 0 }, 1);
    expect(w.error).toBeUndefined();
    expect(travelOf(w.character).mounts).toEqual(["felsteed"]);
    expect(mountUp(w.character).character.state.mounted).toBe("felsteed");
  });
});

describe("found by the review", () => {
  it("riding learned free as a paladin doesn't survive switching class; class mounts follow the class", () => {
    let c = { ...makeChar({ race: "human", classId: "paladin", level: 20 }), money: 0 };
    c = learnRiding(c, 1).character;
    c = learnRiding(c, 2).character;
    expect(travelOf(c).riding).toBe(2);
    const w = { ...c, classId: "warrior" };
    expect(travelOf(w).riding).toBeUndefined();
    expect(travelOf(w).mounts).toEqual([]);
    expect(mountUp(w).error).toMatch(/haven't learned to ride/);
    expect(learnRiding(w, 1).error).toMatch(/costs 20g/); // they can learn it again, paying this time
    const paid = learnRiding({ ...w, money: 20 * 10000 }, 1).character;
    expect(travelOf(paid).riding).toBe(1);
  });
  it("a long rest takes you out of the saddle", () => {
    const c = mountUp(buyMount(learnRiding(orc(), 1).character, data, "timber-wolf").character).character;
    expect(c.state.mounted).toBe("timber-wolf");
    expect(longRest(c, data).character.state.mounted).toBeUndefined();
  });
  it("a quartermaster's piece needs room in the bags, like any purchase", () => {
    let c = orc();
    const honored = FACTION_REWARDS.find((r) => r.faction === "orgrimmar" && r.standing === "Friendly")!;
    for (let i = 0; i < 40; i++) addItem(c, { name: `Junk Ring ${i}`, qty: 1, loot: { quality: "poor", slot: "ring", value: 1 } });
    const r = buyReward(c, data, rewardRef(honored), undefined, (x, it) => addItem(x, it));
    expect(r.error).toMatch(/bags are full/);
    expect(r.character.money).toBe(c.money);
  });
});

describe("reputation rewards", () => {
  it("discounts: 10% Honored, 15% Revered, 20% Exalted; no trade below Neutral", () => {
    expect([2, 8, 16, 26].map(factionDiscount)).toEqual([0, 10, 15, 20]);
    expect(factionTrades(-1)).toBe(false);
    expect(factionTrades(0)).toBe(true);
    const c = orc(); // orcs start Honored with Orgrimmar, Friendly with the other Horde cities
    expect(factionPrice(c, data, "orgrimmar", 1000)).toBe(900);
    expect(factionPrice(c, data, "thunder-bluff", 1000)).toBe(1000);
    expect(factionPrice(c, data, undefined, 1000)).toBe(1000);
  });
  it("every faction has four rewards, one per standing, within the loot system's bonus budget", () => {
    const budget = { uncommon: 1, rare: 2, epic: 3 } as Record<string, number>;
    const byFaction = new Map<string, string[]>();
    for (const r of FACTION_REWARDS) {
      byFaction.set(r.faction, [...(byFaction.get(r.faction) ?? []), r.standing]);
      const pts = (r.loot.weapon ?? 0) + (r.loot.ac ?? 0) + (r.loot.spell ?? 0) + (r.loot.heal ?? 0) + Object.values(r.loot.scores ?? {}).reduce((t, v) => t + (v ?? 0), 0);
      expect(pts, r.name).toBeLessThanOrEqual(budget[r.loot.quality]);
      expect(pts, r.name).toBeGreaterThan(0);
      expect(r.loot.slot, r.name).toBeTruthy();
    }
    expect(byFaction.size).toBe(16);
    for (const [, st] of byFaction) expect(st).toEqual(["Friendly", "Honored", "Revered", "Exalted"]);
    expect(new Set(FACTION_REWARDS.map(rewardRef)).size).toBe(FACTION_REWARDS.length);
  });
  it("the quartermaster sells by standing, at the discount", () => {
    const c = orc();
    const honored = FACTION_REWARDS.find((r) => r.faction === "orgrimmar" && r.standing === "Honored")!;
    const revered = FACTION_REWARDS.find((r) => r.faction === "orgrimmar" && r.standing === "Revered")!;
    expect(rewardLock(c, data, honored)).toBeNull();
    expect(rewardLock(c, data, revered)).toMatch(/Needs Revered with Orgrimmar \(you're Honored\)/);
    const b = buyReward(c, data, rewardRef(honored), undefined, (x, it) => addItem(x, it));
    expect(b.error).toBeUndefined();
    expect(b.character.money).toBe(c.money - Math.round(honored.price * 0.9));
    expect(b.character.inventory.find((i) => i.name === honored.name)?.loot?.quality).toBe("rare");
    expect(buyReward(c, data, rewardRef(revered)).error).toMatch(/Needs Revered/);
  });
});
