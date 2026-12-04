// Every item and every monster has its own painted art. When something new is added (an item, a material, a
// recipe, a monster) this fails until it's painted: npx tsx tools/art/jobs.mts, then python3 tools/art/paint.py art/jobs/*.json
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFIAS_ENCOUNTER_MAPS, DEFIAS_HANDOUT_ART, DEFIAS_MAPS, DEFIAS, monsterArtSlug } from "../src";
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
  // Only the Defias Brotherhood is painted so far: The Burning Blade's maps and handouts are painted by the main session
  // (its prompts are checked in campaign.test.ts). Loop over PLANS here once every plan's art is on disk.
  it("every Defias fight has a battle map, and every handout a picture", () => {
    for (const ch of DEFIAS.chapters) {
      for (const e of ch.encounters) {
        const m = DEFIAS_ENCOUNTER_MAPS[e.id];
        expect(m, e.id).toBeTruthy();
        expect(DEFIAS_MAPS.some((x) => x.id === m)).toBe(true);
        expect(existsSync(join(ROOT, "app/data/campaigns/defias-brotherhood/maps", `${m}.webp`)), m).toBe(true);
      }
      for (const h of ch.handouts) {
        expect(DEFIAS_HANDOUT_ART[h.id], h.id).toBeTruthy();
        expect(existsSync(join(ROOT, "app/data/campaigns/defias-brotherhood/handouts", `${h.id}.webp`)), h.id).toBe(true);
      }
    }
  });
});
