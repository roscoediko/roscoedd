import { describe, expect, it } from "vitest";
import {
  QUEST_LIBRARY, buildLibraryQuest, cleanQuest, completeQuest, acceptQuest, creditKill, itemInfo, libraryChain, rosterMonster,
  arrange, repairInventory, setObjective, startingGear, unpack, normalizeInventory, type Quest,
} from "../src";
import { data, make } from "./fixtures";

const b = (data as any).bestiary;
// Every name a monster can carry in a fight: "{V} Elemental" is "Air Elemental", "Water Elemental"... (or plain "Elemental").
const monsterNames: string[] = b.families.flatMap((f: any) => f.members.flatMap((m: any) => m.name.includes("{V}")
  ? [m.name.replace(/\{V\}\s*/g, "").trim(), ...(f.variants ?? []).map((v: any) => m.name.replace(/\{V\}/g, v.name))]
  : [m.name]));
const FALLBACK = /No special rules/;

describe("starting packs hold real things", () => {
  it("an Explorer's pack becomes a bedroll, mess kit, tinderbox, waterskin and rope, each with a description", () => {
    const g = startingGear(data.classes.warrior, "a", "longsword", data);
    const names = g.inventory.map((i) => i.name);
    expect(names).not.toContain("Explorer's pack");
    for (const n of ["Bedroll", "Mess kit", "Tinderbox", "Waterskin", "Hempen rope (50 ft)"]) expect(names).toContain(n);
    for (const it of g.inventory) expect(FALLBACK.test(itemInfo(data, it).detail), it.name).toBe(false);
  });
  it("the emptied pack is worn as a 6-slot bag, so a new character's bags have room", () => {
    for (const cls of Object.values(data.classes)) {
      const g = startingGear(cls, "a", undefined, data);
      const c = make(cls.id, 1, {}, { equipment: g.equipment, inventory: g.inventory });
      const a = arrange(c, data);
      expect(a.overflow.length, cls.id).toBe(0);
      expect(a.total - a.used, `${cls.id} free slots`).toBeGreaterThanOrEqual(5);
    }
    expect(startingGear(data.classes.rogue, "a", undefined, data).equipment.bags?.[0]?.name).toBe("Burglar's pack (empty)");
  });
  it("every class's kit opens its pack; candles become real candles that light", () => {
    for (const cls of Object.values(data.classes)) {
      const g = startingGear(cls, "a", undefined, data);
      expect(g.inventory.some((i) => /'s pack$/i.test(i.name)), cls.id).toBe(false);
      for (const it of g.inventory) if (!/ or /.test(it.name)) expect(FALLBACK.test(itemInfo(data, it).detail), `${cls.id}: ${it.name}`).toBe(false);
    }
    const rogue = startingGear(data.classes.rogue, "a", undefined, data);
    expect(rogue.inventory.find((i) => i.name === "Candle")?.ref).toBe("light:candle");
  });
  it("a pack already in the bags can be unpacked", () => {
    const c = make("warrior", 1, {}, { inventory: normalizeInventory(["Explorer's pack"], data) });
    const r = unpack(c, data, c.inventory[0].uid);
    expect(r.error).toBeUndefined();
    expect(r.character.inventory.map((i) => i.name).sort()).toEqual(["Bedroll", "Explorer's pack (empty)", "Hempen rope (50 ft)", "Mess kit", "Tinderbox", "Waterskin"]);
    expect(r.character.inventory.find((i) => /empty/.test(i.name))?.ref).toBe("bag:small-brown-pouch");
    expect(unpack(r.character, data, r.character.inventory.find((i) => /empty/.test(i.name))!.uid).error).toMatch(/isn't a pack/);
  });
  it("gear saved without its catalog link gets it back (so it shows its picture and can be equipped)", () => {
    const c = make("warrior", 1, {}, { inventory: [{ uid: "a", name: "Chain mail", qty: 1 }, { uid: "b", name: "Throwing knives", qty: 4 }, { uid: "c", name: "Odd trinket", qty: 1 }] });
    expect(repairInventory(c, data)).toBe(true);
    expect(c.inventory.map((i) => i.ref)).toEqual(["armor:chain-mail", "weapon:throwing-knife", undefined]);
    expect(repairInventory(c, data)).toBe(false);
  });
});

describe("quest rewards", () => {
  it("every quest offers three pieces of gear, green or better, one per role, different from quest to quest", () => {
    const built = QUEST_LIBRARY.map((s) => buildLibraryQuest(s, data));
    for (const q of built) {
      expect(q.rewards.choice, q.title).toHaveLength(3);
      expect(q.rewards.choice!.every((c) => c.loot && c.loot.quality !== "common" && c.loot.slot), q.title).toBe(true);
      expect(new Set(q.rewards.choice!.map((c) => c.loot!.slot)).size, q.title).toBe(3);
    }
    const level2 = built.filter((q) => q.level === 2).map((q) => q.rewards.choice!.map((c) => c.name).join("|"));
    expect(new Set(level2).size).toBe(level2.length); // no two level-2 quests offer the same gear
  });
});

describe("the quest library (Alliance, around Stormwind; the Horde's has its own tests)", () => {
  it("has plenty of quests in every zone, every kind, with unique ids", () => {
    expect(QUEST_LIBRARY.length).toBeGreaterThanOrEqual(100);
    expect(new Set(QUEST_LIBRARY.map((q) => q.id)).size).toBe(QUEST_LIBRARY.length);
    for (const z of ["Elwynn Forest", "Westfall", "Redridge Mountains", "Duskwood", "Stormwind City"]) expect(QUEST_LIBRARY.filter((q) => q.zone === z).length, z).toBeGreaterThanOrEqual(15);
    for (const t of ["kill", "drop", "gather", "craft", "travel", "reputation", "chain", "class", "dungeon"]) expect(QUEST_LIBRARY.some((q) => q.type === t), t).toBe(true);
    for (const q of QUEST_LIBRARY) if (q.requires) expect(QUEST_LIBRARY.some((x) => x.id === q.requires), `${q.id} requires ${q.requires}`).toBe(true);
  });
  it("every kill objective names a creature in the bestiary, so fights count it", () => {
    const bad: string[] = [];
    for (const q of QUEST_LIBRARY) for (const o of q.objectives) if (o.kind === "kill" && !monsterNames.some((n) => n.toLowerCase().includes(o.target!.toLowerCase())))
      bad.push(`${q.id}: ${o.target}`);
    expect(bad).toEqual([]);
  });
  it("every collect objective names a real item (so it's counted in the bags and described)", () => {
    const bad: string[] = [];
    for (const q of QUEST_LIBRARY) for (const o of q.objectives) if (o.kind === "collect") {
      const it = normalizeInventory([`1 ${o.target}`], data)[0];
      if (FALLBACK.test(itemInfo(data, it).detail)) bad.push(`${q.id}: ${o.target}`);
    }
    expect(bad).toEqual([]);
  });
  it("every quest builds: rewards scale with level, gear choices suit three roles, reward items are real", () => {
    for (const s of QUEST_LIBRARY) {
      const q = cleanQuest(buildLibraryQuest(s, data), "x");
      expect(q.title, s.id).toBe(s.title);
      expect(q.objectives.length, s.id).toBe(s.objectives.length);
      expect(q.rewards.money, s.id).toBeGreaterThan(0);
      expect(q.rewards.renown[0]?.faction, s.id).toBe(s.faction ?? "stormwind");
      for (const it of q.rewards.choice) expect(FALLBACK.test(itemInfo(data, { ...it }).detail), `${s.id}: ${it.name}`).toBe(false);
      if (s.level >= 3 && !s.reward) expect(q.rewards.choice.map((i) => i.loot?.quality), s.id).toEqual(["uncommon", "uncommon", "uncommon"]);
    }
    // The same quest builds the same rewards every time (a preview matches what's posted).
    const one = QUEST_LIBRARY.find((s) => s.id === "elw-jasperlode")!;
    expect(buildLibraryQuest(one, data).rewards).toEqual(buildLibraryQuest(one, data).rewards);
    // A dungeon pays rare gear and 3 marks.
    const dm = buildLibraryQuest(QUEST_LIBRARY.find((s) => s.id === "wf-deadmines-2")!, data);
    expect(dm.rewards.choice.every((i) => i.loot?.quality === "rare")).toBe(true);
    expect(dm.rewards.renown[0].marks).toBe(3);
  });
  it("chains come together, in order", () => {
    expect(libraryChain("wf-cipher").map((s) => s.id)).toEqual(["wf-volunteers", "wf-red-bandanas", "wf-overseers", "wf-cipher", "wf-moonbrook-secret", "wf-deadmines-1", "wf-deadmines-2"]);
    expect(libraryChain("elw-teeth-treeline").map((s) => s.id)).toEqual(["elw-teeth-treeline"]);
  });
  it("a library quest plays through: kills from fights count, turn-in pays", () => {
    const s = QUEST_LIBRARY.find((x) => x.id === "elw-candles-vineyard")!;
    const q: Quest = cleanQuest(buildLibraryQuest(s, data), "q");
    let c = acceptQuest(make("paladin", 1, {}), q).character;
    for (let i = 0; i < 8; i++) c = creditKill(c, [q], "Kobold Vermin " + (i + 1))!.character;
    const r = completeQuest(c, data, q, { choice: 0 });
    expect(r.error).toBeUndefined();
    // The chosen gear (choice 0: the tank's piece), plus the quest's bundle of supplies.
    expect(r.character.inventory.some((i) => i.name === q.rewards.choice![0].name && i.loot?.quality === "uncommon")).toBe(true);
    for (const it of q.rewards.items) expect(r.character.inventory.find((i) => i.name === it.name)?.qty).toBeGreaterThanOrEqual(it.qty);
    expect(r.character.money).toBe(c.money + q.rewards.money);
  });
  it("class quests are only for their class", () => {
    const s = QUEST_LIBRARY.find((x) => x.id === "sw-class-mage")!;
    const q = cleanQuest(buildLibraryQuest(s, data), "q");
    expect(acceptQuest(make("warrior", 2, {}), q).error).toMatch(/another class/);
    expect(acceptQuest(make("mage", 2, {}), q).error).toBeUndefined();
    expect(setObjective).toBeTypeOf("function");
    expect(rosterMonster).toBeTypeOf("function");
  });
});
