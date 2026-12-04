import { describe, expect, it } from "vitest";
import { HORDE_QUESTS } from "../src/questLibraryHorde";
import { QUEST_LIBRARY, buildLibraryQuest, cleanQuest, guessRef, libraryChain, materialByName, questSide } from "../src";
import { data } from "./fixtures";

const b = (data as any).bestiary;
/** Every name a monster can carry in a fight: each member, and each "{V}" member with every variant (or none). */
const monsterNames = new Set<string>(
  b.families.flatMap((f: any) => f.members.flatMap((m: any) =>
    m.name.includes("{V}")
      ? [m.name.replace(/\{V\}\s*/g, "").trim(), ...(f.variants ?? []).map((v: any) => m.name.replace(/\{V\}/g, v.name))]
      : [m.name])),
);
const HORDE_FACTIONS = ["orgrimmar", "thunder-bluff", "darkspear", "undercity"];
const ZONES = ["Durotar", "Mulgore", "Orgrimmar", "Thunder Bluff", "The Barrens"];

describe("the Horde quest library (Durotar, Mulgore, Orgrimmar, Thunder Bluff, the Barrens)", () => {
  it("has about a hundred quests, in every Horde zone, of every kind", () => {
    expect(HORDE_QUESTS.length).toBeGreaterThanOrEqual(95);
    for (const z of ZONES) expect(HORDE_QUESTS.filter((q) => q.zone === z).length, z).toBeGreaterThanOrEqual(10);
    for (const q of HORDE_QUESTS) expect(ZONES, q.id).toContain(q.zone);
    for (const t of ["kill", "drop", "gather", "craft", "travel", "reputation", "chain", "class", "dungeon"]) expect(HORDE_QUESTS.some((q) => q.type === t), t).toBe(true);
    expect(HORDE_QUESTS.some((q) => q.repeatable)).toBe(true);
    expect(HORDE_QUESTS.some((q) => q.group)).toBe(true);
    for (const q of HORDE_QUESTS) expect(q.level, q.id).toBeGreaterThanOrEqual(1), expect(q.level, q.id).toBeLessThanOrEqual(10);
  });
  it("every Horde quest pays a Horde faction, and counts as the Horde's", () => {
    for (const q of HORDE_QUESTS) {
      expect(HORDE_FACTIONS, q.id).toContain(q.faction);
      expect(questSide(q), q.id).toBe("Horde");
      expect(q.id, q.id).toMatch(/^(dur|mul|org|tb|bar)-[a-z0-9-]+$/);
    }
    expect(HORDE_QUESTS.filter((q) => q.zone === "Mulgore" || q.zone === "Thunder Bluff").every((q) => q.faction === "thunder-bluff")).toBe(true);
    expect(HORDE_QUESTS.filter((q) => q.zone === "Orgrimmar").every((q) => q.faction === "orgrimmar")).toBe(true);
    expect(QUEST_LIBRARY.filter((q) => questSide(q) === "Alliance").every((q) => !q.faction)).toBe(true);
  });
  it("every kill and drop names a Bestiary monster exactly, so fights count it", () => {
    const bad: string[] = [];
    for (const q of HORDE_QUESTS) for (const o of q.objectives) if (o.kind === "kill" && !monsterNames.has(o.target!)) bad.push(`${q.id}: ${o.target}`);
    expect(bad).toEqual([]);
  });
  it("every collect names a material or a catalog item", () => {
    const bad: string[] = [];
    for (const q of HORDE_QUESTS) for (const o of q.objectives) if (o.kind === "collect" && !materialByName(o.target!) && !guessRef(o.target!, data)) bad.push(`${q.id}: ${o.target}`);
    expect(bad).toEqual([]);
  });
  it("ids are unique across the whole library, and chains link up", () => {
    expect(new Set(QUEST_LIBRARY.map((q) => q.id)).size).toBe(QUEST_LIBRARY.length);
    for (const q of HORDE_QUESTS) if (q.requires) expect(HORDE_QUESTS.some((x) => x.id === q.requires), `${q.id} requires ${q.requires}`).toBe(true);
    for (const q of HORDE_QUESTS.filter((x) => x.type === "chain" || x.type === "dungeon")) expect(q.chain, q.id).toBeTruthy();
    expect(libraryChain("dur-blade-skull-rock").map((s) => s.id)).toEqual(["dur-blade-valley", "dur-blade-skull-rock", "dur-blade-gazzuz"]);
    expect(libraryChain("org-rfc-2").map((s) => s.id)).toEqual(["org-rfc-1", "org-rfc-2", "org-rfc-3"]);
  });
  it("every Horde quest builds, paying its own faction's renown", () => {
    for (const s of HORDE_QUESTS) {
      const q = cleanQuest(buildLibraryQuest(s, data), "x");
      expect(q.title, s.id).toBe(s.title);
      expect(q.objectives.length, s.id).toBe(s.objectives.length);
      expect(q.rewards.money, s.id).toBeGreaterThan(0);
      expect(q.rewards.choice, s.id).toHaveLength(3);
      expect(q.rewards.renown[0]?.faction, s.id).toBe(s.faction);
    }
    const rfc = buildLibraryQuest(HORDE_QUESTS.find((s) => s.id === "org-rfc-3")!, data);
    expect(rfc.rewards.choice.every((i) => i.loot?.quality === "rare")).toBe(true);
    expect(rfc.rewards.renown[0]).toEqual({ faction: "orgrimmar", marks: 3 });
    const wc = HORDE_QUESTS.find((s) => s.id === "bar-wc-3")!;
    expect(wc.group && wc.reward === "dungeon" && wc.level >= 8).toBe(true);
  });
  it("class quests are only for their class", () => {
    const classes = new Set(HORDE_QUESTS.flatMap((q) => q.classes ?? []));
    for (const c of classes) expect(Object.keys(data.classes), c).toContain(c);
    expect(HORDE_QUESTS.filter((q) => q.type === "class").every((q) => q.classes?.length)).toBe(true);
  });
});
