import { describe, expect, it } from "vitest";
import { DEFIAS, QUEST_LIBRARY, buildLibraryQuest, cleanQuest, itemInfo, normalizeInventory, planEncounterGroups, generateLoot } from "../src";
import { data } from "./fixtures";

const b = (data as any).bestiary;
const monsterNames: string[] = b.families.flatMap((f: any) => f.members.map((m: any) => m.name));

describe("The Defias Brotherhood campaign plan", () => {
  it("every chapter is complete: overview, scenes, NPCs with secrets and looks, quests, an ending", () => {
    expect(DEFIAS.chapters.length).toBeGreaterThanOrEqual(5);
    for (const ch of DEFIAS.chapters) {
      expect(ch.overview.length, ch.id).toBeGreaterThan(200);
      expect(ch.scenes.length, ch.id).toBeGreaterThanOrEqual(3);
      expect(ch.npcs.length, ch.id).toBeGreaterThanOrEqual(2);
      for (const n of ch.npcs) for (const k of ["name", "role", "description", "voice", "dmNotes", "look"] as const) expect(n[k].length, `${n.id}.${k}`).toBeGreaterThan(k === "name" || k === "role" ? 2 : 10);
      expect(ch.library.length + ch.story.length, ch.id).toBeGreaterThan(0);
      expect(ch.ending.length, ch.id).toBeGreaterThan(20);
    }
    const ids = DEFIAS.chapters.flatMap((c) => c.npcs.map((n) => n.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("every library quest it lists exists; story quests chain in order and count real creatures", () => {
    const story = DEFIAS.chapters.flatMap((c) => c.story);
    const all = new Map([...QUEST_LIBRARY, ...story].map((s) => [s.id, s]));
    for (const c of DEFIAS.chapters) for (const id of c.library) expect(QUEST_LIBRARY.some((q) => q.id === id), id).toBe(true);
    for (const s of story) {
      if (s.requires) expect(all.has(s.requires), `${s.id} requires ${s.requires}`).toBe(true);
      for (const o of s.objectives) if (o.kind === "kill") expect(monsterNames.some((n) => n.toLowerCase().includes(o.target!.toLowerCase())), `${s.id}: ${o.target}`).toBe(true);
      const q = cleanQuest(buildLibraryQuest(s, data), "x");
      expect(q.rewards.money, s.id).toBeGreaterThan(0);
    }
  });
  it("every planned fight builds from the bestiary, and bosses drop their named treasure", () => {
    let drops = 0;
    for (const c of DEFIAS.chapters) for (const e of c.encounters) {
      const groups = planEncounterGroups(b, e);
      expect(groups.length, e.id).toBe(e.foes.length);
      for (const g of groups) {
        expect(g.def.hp, `${e.id}: ${g.def.name}`).toBeGreaterThan(0);
        for (const d of g.def.drops ?? []) { drops++; expect(itemInfo(data, normalizeInventory([d], data)[0]).detail.length, d.name).toBeGreaterThan(10); }
      }
    }
    expect(drops).toBeGreaterThanOrEqual(15);
    // A boss's drops land in the loot pile with the random loot.
    const van = planEncounterGroups(b, DEFIAS.chapters.find((c) => c.id === "deadmines")!.encounters.find((e) => e.id === "dm-vancleef")!)[0].def;
    const pile = generateLoot(data, [{ name: van.name, level: van.level, grade: van.grade as never, type: van.type, drops: van.drops }], 4, () => 0.5);
    expect(pile.items.map((i) => i.name)).toEqual(expect.arrayContaining(["VanCleef's Blade", "Cape of the Brotherhood", "Mason's Signet"]));
  });
});
