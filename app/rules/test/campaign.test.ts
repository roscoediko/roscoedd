import { describe, expect, it } from "vitest";
import { DEFIAS, PLANS, SHOP_TEMPLATES, PLAN_ART, QUEST_LIBRARY, buildLibraryQuest, cleanQuest, itemInfo, normalizeInventory, planEncounterGroups, generateLoot, questSide } from "../src";
import { data } from "./fixtures";

const b = (data as any).bestiary;
const monsterNames: string[] = b.families.flatMap((f: any) => f.members.map((m: any) => m.name));
/** A villain's key in its plan's art: the slug of its name. */
const slugOf = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

it("both planned campaigns are registered, with their art", () => {
  expect(PLANS.map((p) => p.id)).toEqual(expect.arrayContaining(["defias-brotherhood", "burning-blade"]));
  for (const p of PLANS) expect(PLAN_ART[p.id], p.id).toBeTruthy();
  expect(new Set(PLANS.map((p) => p.id)).size).toBe(PLANS.length);
});

describe.each(PLANS.map((p) => [p.title, p] as const))("%s campaign plan", (_title, plan) => {
  const art = PLAN_ART[plan.id];
  const fights = plan.chapters.flatMap((c) => c.encounters);

  it("every chapter is complete: overview, scenes, NPCs with secrets and looks, quests, an ending", () => {
    expect(plan.chapters.length).toBeGreaterThanOrEqual(5);
    for (const ch of plan.chapters) {
      expect(ch.overview.length, ch.id).toBeGreaterThan(200);
      expect(ch.scenes.length, ch.id).toBeGreaterThanOrEqual(3);
      expect(ch.npcs.length, ch.id).toBeGreaterThanOrEqual(2);
      for (const n of ch.npcs) for (const k of ["name", "role", "description", "voice", "dmNotes", "look"] as const) expect(n[k].length, `${n.id}.${k}`).toBeGreaterThan(k === "name" || k === "role" ? 2 : 10);
      expect(ch.library.length + ch.story.length, ch.id).toBeGreaterThan(0);
      expect(ch.ending.length, ch.id).toBeGreaterThan(20);
      for (const s of ch.shops) expect(SHOP_TEMPLATES.some((t) => t.id === s.kind), `${s.id}: ${s.kind}`).toBe(true);
    }
    for (const key of ["chapters", "npcs", "handouts", "encounters", "shops"] as const) {
      const ids = key === "chapters" ? plan.chapters.map((c) => c.id) : plan.chapters.flatMap((c) => (c[key] as { id: string }[]).map((x) => x.id));
      expect(new Set(ids).size, key).toBe(ids.length);
    }
  });
  it("every library quest it lists exists; story quests chain in order and count real creatures", () => {
    const story = plan.chapters.flatMap((c) => c.story);
    const all = new Map([...QUEST_LIBRARY, ...story].map((s) => [s.id, s]));
    for (const c of plan.chapters) for (const id of c.library) expect(QUEST_LIBRARY.some((q) => q.id === id), id).toBe(true);
    for (const s of story) {
      if (s.requires) expect(all.has(s.requires), `${s.id} requires ${s.requires}`).toBe(true);
      for (const o of s.objectives) if (o.kind === "kill") expect(monsterNames.some((n) => n.toLowerCase().includes(o.target!.toLowerCase())), `${s.id}: ${o.target}`).toBe(true);
      const q = cleanQuest(buildLibraryQuest(s, data), "x");
      expect(q.rewards.money, s.id).toBeGreaterThan(0);
    }
  });
  it("story quests pay the renown of the plan's own side (a Horde plan pays a Horde city)", () => {
    // A plan is for one side: every quest it posts (from the library or its own) pays that side or a neutral order.
    const library = plan.chapters.flatMap((c) => c.library).map((id) => QUEST_LIBRARY.find((q) => q.id === id)!);
    const sides = new Set([...library, ...plan.chapters.flatMap((c) => c.story)].map(questSide).filter((x) => x !== "Neutral"));
    expect(sides.size, "a plan's quests are all from one side").toBe(1);
    const side = [...sides][0];
    for (const q of library) expect([side, "Neutral"], q.id).toContain(questSide(q));
    // Story quests pay the plan's side, or a neutral order that works with both (the Cenarion Circle, Timbermaw...).
    for (const s of plan.chapters.flatMap((c) => c.story)) expect([side, "Neutral"], s.id).toContain(questSide(s));
    if (plan.id === "burning-blade") {
      expect(side).toBe("Horde");
      for (const s of plan.chapters.flatMap((c) => c.story)) expect(["orgrimmar", "thunder-bluff", "undercity", "darkspear"], s.id).toContain(s.faction);
    }
  });
  it("every planned fight builds from the bestiary, and bosses drop their named treasure", () => {
    let drops = 0;
    for (const e of fights) {
      const groups = planEncounterGroups(b, e);
      expect(groups.length, e.id).toBe(e.foes.length);
      for (const g of groups) {
        expect(g.def.hp, `${e.id}: ${g.def.name}`).toBeGreaterThan(0);
        for (const d of g.def.drops ?? []) { drops++; expect(itemInfo(data, normalizeInventory([d], data)[0]).detail.length, d.name).toBeGreaterThan(10); }
      }
    }
    expect(drops).toBeGreaterThanOrEqual(15);
    // Bosses have their own abilities, each with a balance estimate.
    const bosses = fights.flatMap((e) => e.foes).filter((f) => f.features?.length);
    expect(bosses.length).toBeGreaterThanOrEqual(6);
    for (const f of bosses) for (const x of f.features!) expect(x.sim, `${f.member ?? f.name}: ${x.name}`).toBeTruthy();
  });
  it("every fight has a battle map, and the maps fit the grid", () => {
    for (const e of fights) {
      const m = art.encounterMaps[e.id];
      expect(m, e.id).toBeTruthy();
      expect(art.maps.some((x) => x.id === m), `${e.id}: ${m}`).toBe(true);
    }
    const ids = art.maps.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of art.maps) {
      expect(m.scene.length, m.id).toBeGreaterThan(40);
      for (const p of [m.party, m.foes]) { expect(p.x, m.id).toBeLessThan(24); expect(p.y, m.id).toBeLessThan(16); }
    }
  });
  it("every handout has a picture prompt", () => {
    for (const h of plan.chapters.flatMap((c) => c.handouts)) expect(art.handouts[h.id]?.length, h.id).toBeGreaterThan(20);
  });
  it("every chapter and every fight has text to read aloud", () => {
    for (const ch of plan.chapters) expect(art.readAloud[ch.id]?.length, ch.id).toBeGreaterThan(40);
    for (const e of fights) expect(art.readAloud[e.id]?.length, e.id).toBeGreaterThan(40);
  });
  it("every named foe that isn't in the Bestiary has a look for its token", () => {
    for (const f of fights.flatMap((e) => e.foes)) if (f.name) expect(art.villains[slugOf(f.name)], f.name).toBeTruthy();
  });
});

it("a boss's drops land in the loot pile with the random loot", () => {
  const van = planEncounterGroups(b, DEFIAS.chapters.find((c) => c.id === "deadmines")!.encounters.find((e) => e.id === "dm-vancleef")!)[0].def;
  const pile = generateLoot(data, [{ name: van.name, level: van.level, grade: van.grade as never, type: van.type, drops: van.drops }], 4, () => 0.5);
  expect(pile.items.map((i) => i.name)).toEqual(expect.arrayContaining(["VanCleef's Blade", "Cape of the Brotherhood", "Mason's Signet"]));
});
