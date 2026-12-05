// Every item and every monster has its own painted art. When something new is added (an item, a material, a
// recipe, a monster) this fails until it's painted: npx tsx tools/art/jobs.mts, then python3 tools/art/paint.py art/jobs/*.json
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PLANS, PLAN_ART, monsterArtSlug } from "../src";
import { data } from "./fixtures";

const ROOT = join(__dirname, "../../..");
/** Icons OpenAI's image filter refused three times: they keep their drawn icon (a reworded prompt isn't tried). */
const REFUSED = new Set<string>(); // OpenAI once refused the Rough Copper Bomb; a later run with the same prompt painted it
const jobs = (f: string) => (existsSync(join(ROOT, "art/jobs", f)) ? JSON.parse(readFileSync(join(ROOT, "art/jobs", f), "utf8")) : null);

describe("painted art", () => {
  it("every bestiary monster has a token", () => {
    const missing = (data as any).bestiary.families.flatMap((f: any) => f.members.map((m: any) => monsterArtSlug(f.id, m.name)))
      .filter((s: string) => !existsSync(join(ROOT, "app/data/art/monsters", `${s}.webp`)));
    expect(missing, "paint them: npx tsx tools/art/jobs.mts && python3 tools/art/paint.py art/jobs/monsters.json").toEqual([]);
  });
  it("every item has its own icon", () => {
    const list = jobs("items.json");
    if (!list) return; // the job list is made by tools/art/jobs.mts
    const missing = list.filter((j: any) => !existsSync(join(ROOT, j.out)) && !REFUSED.has(j.id)).map((j: any) => j.id);
    expect(missing, "paint them: python3 tools/art/paint.py art/jobs/items.json").toEqual([]);
  });
  // Every planned campaign's art is painted: a battle map for every fight, a picture for every handout, a token for
  // every named villain.
  for (const plan of PLANS) it(`${plan.title}: every fight has a battle map, every handout a picture, every villain a token`, () => {
    const art = PLAN_ART[plan.id];
    expect(art, plan.id).toBeTruthy();
    for (const ch of plan.chapters) {
      for (const e of ch.encounters) {
        const m = art.encounterMaps[e.id];
        expect(m, e.id).toBeTruthy();
        expect(art.maps.some((x) => x.id === m)).toBe(true);
        expect(existsSync(join(ROOT, `app/data/campaigns/${plan.id}/maps`, `${m}.webp`)), `${plan.id}/${m}`).toBe(true);
      }
      for (const h of ch.handouts) {
        expect(art.handouts[h.id], h.id).toBeTruthy();
        expect(existsSync(join(ROOT, `app/data/campaigns/${plan.id}/handouts`, `${h.id}.webp`)), `${plan.id}/${h.id}`).toBe(true);
      }
    }
    for (const slug of Object.keys(art.villains)) {
      const found = readdirSync(join(ROOT, "app/data/art")).some((d) => existsSync(join(ROOT, "app/data/art", d, `${slug}.webp`)));
      expect(found, `${plan.id}: villain token ${slug}`).toBe(true);
    }
  });
});
