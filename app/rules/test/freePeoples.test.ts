import { describe, expect, it } from "vitest";
import {
  backpackSlots, buyMount, derive, heroSide, learnRiding, MOUNTS, mountLock, renownOf, startingRenown, travelOf, warePrice,
} from "../src/index";
import { racialTrackers } from "../src/racial";
import { data, make } from "./fixtures";

const goblin = (side: "Alliance" | "Horde" = "Alliance", over: any = {}) => make("rogue", 5, { agi: 14, int: 15 }, { race: "goblin", faction: side, ...over });
const sky = (side: "Alliance" | "Horde" = "Alliance", over: any = {}) => make("mage", 5, { int: 15, agi: 14 }, { race: "skyborne", faction: side, ...over });

describe("the free peoples (goblins and the Skyborne)", () => {
  it("are in the race data as either-side peoples, with four backgrounds each", () => {
    for (const id of ["goblin", "skyborne"]) {
      const r = data.races.find((x) => x.id === id)!;
      expect(r.faction).toBe("Either");
      expect(data.backgrounds.filter((b) => b.race === id)).toHaveLength(4);
    }
    expect(data.races.find((x) => x.id === "skyborne")!.speed).toBe("35 feet");
  });
  it("count as the side they chose", () => {
    expect(heroSide(goblin("Alliance"), data)).toBe("Alliance");
    expect(heroSide(sky("Horde"), data)).toBe("Horde");
    expect(heroSide(make("warrior", 1, {}, { race: "orc", faction: "Alliance" as never }), data)).toBe("Horde"); // a race with its own side ignores it
  });
  it("goblins start Honored with the Cartel, Friendly with their side, Neutral with the other; the Skyborne Friendly with their side", () => {
    const g = startingRenown(goblin("Alliance"), data);
    expect(g.steamwheedle).toBe(8);
    expect(g.stormwind).toBe(3);
    expect(g.orgrimmar).toBe(0);
    const s = startingRenown(sky("Alliance"), data);
    expect(s.stormwind).toBe(3);
    expect(s.orgrimmar).toBe(-4);
    expect(renownOf(sky("Horde"), data).orgrimmar).toBe(3);
  });
  it("Best Deals: goblins pay 10% less, or the faction discount if it's better", () => {
    const g = goblin();
    expect(warePrice(g, data, {}, { ref: "weapon:dagger", price: 1000 })).toBe(900);
    expect(warePrice(make("rogue", 5, {}, { race: "human" }), data, {}, { ref: "weapon:dagger", price: 1000 })).toBe(1000);
    // Exalted with the shop's faction (20%) beats Best Deals.
    expect(warePrice({ ...g, renown: { stormwind: 26 } }, data, { faction: "stormwind" }, { ref: "weapon:dagger", price: 1000 })).toBe(800);
  });
  it("Time Is Money (+1 initiative) and Pack Hobgoblin (a 20-slot backpack)", () => {
    const g = goblin(), h = make("rogue", 5, { agi: 14, int: 15 }, { race: "human" });
    expect(derive(g, data).initiative).toBe(derive(h, data).initiative + 1 + (derive(g, data).mods.agi - derive(h, data).mods.agi));
    expect(backpackSlots(g)).toBe(20);
    expect(backpackSlots(h)).toBe(16);
  });
  it("their limited traits: Rocket Jump and Rocket Barrage; Walk on Air and Read Ley Line (High Order) or Skysight (Windshapers)", () => {
    expect(racialTrackers(goblin(), 3).map((t) => [t.name, t.max])).toEqual([["Rocket Jump", 3], ["Rocket Barrage", 1]]);
    expect(racialTrackers(sky("Alliance"), 3).map((t) => t.name)).toEqual(["Walk on Air", "Read Ley Line"]);
    expect(racialTrackers(sky("Horde"), 3).map((t) => t.name)).toEqual(["Walk on Air", "Skysight"]);
  });
  it("travel: goblins know Booty Bay; the Skyborne arrive at their side's capital", () => {
    expect(travelOf(goblin()).flights).toEqual(["booty-bay"]);
    expect(travelOf(sky("Alliance")).flights).toEqual(["stormwind"]);
    expect(travelOf(sky("Horde")).flights).toEqual(["orgrimmar"]);
  });
  it("mounts: a goblin trike for goblins (others need Exalted with the Cartel); Galestriders only for the Skyborne", () => {
    const rider = (c: any) => learnRiding({ ...c, level: 14, money: 100 * 10000 }, 1).character;
    expect(buyMount(rider(goblin()), data, "goblin-trike").error).toBeUndefined();
    expect(buyMount(rider(sky()), data, "galestrider").error).toBeUndefined();
    const human = rider(make("warrior", 14, {}, { race: "human" }));
    expect(mountLock(human, data, MOUNTS.find((m) => m.id === "goblin-trike")!)).toMatch(/Exalted with the Steamwheedle Cartel/);
    expect(mountLock({ ...human, renown: { steamwheedle: 26 } }, data, MOUNTS.find((m) => m.id === "goblin-trike")!)).toBeNull();
    expect(mountLock(human, data, MOUNTS.find((m) => m.id === "galestrider")!)).toMatch(/Only the Skyborne/);
  });
});
