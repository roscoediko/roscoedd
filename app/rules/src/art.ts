// Built-in art that ships with the app: painted tokens for every bestiary monster (app/data/art/monsters/) and the
// campaigns' named villains (app/data/art/<campaign>/). The map uses them when the DM hasn't set a picture.

import type { GameData } from "./types";

const slug = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/\{v\}/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** "trolls", "{V} Headhunter" -> "trolls/headhunter". */
export const monsterArtSlug = (familyId: string, memberName: string) => `${familyId}/${slug(memberName)}`;

const cache = new WeakMap<object, { exact: Map<string, string>; variant: { re: RegExp; path: string }[] }>();
/**
 * The token picture for a monster by name ("Kobold Vermin 2", "Frostmane Headhunter"), as "art:monsters/<family>/<member>",
 * or a campaign villain's ("art:defias/edwin-vancleef") when `available` has it. Undefined when there's none.
 */
export function builtInMonsterArt(data: GameData, name: string, available?: Set<string>): string | undefined {
  const b = (data as any).bestiary;
  if (!b?.families) return undefined;
  let idx = cache.get(b);
  if (!idx) {
    idx = { exact: new Map(), variant: [] };
    for (const f of b.families) for (const m of f.members) {
      const path = `monsters/${monsterArtSlug(f.id, m.name)}`;
      if (/\{V\}/.test(m.name)) idx.variant.push({ re: new RegExp(`^${m.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{V\\\}/g, "[A-Z][\\w'-]*")}$`, "i"), path });
      else idx.exact.set(m.name.toLowerCase(), path);
    }
    cache.set(b, idx);
  }
  const base = name.replace(/\s*#?\d+$/, "").trim();
  const hit = idx.exact.get(base.toLowerCase()) ?? idx.variant.find((v) => v.re.test(base))?.path;
  if (hit && (!available || available.has(hit))) return `art:${hit}`;
  // A campaign's named villain: art/<campaign>/<name>.webp ("defias/edwin-vancleef").
  if (available) for (const key of available) if (!key.startsWith("monsters/") && key.endsWith(`/${slug(base)}`) && key.split("/").length === 2) return `art:${key}`;
  return hit && !available ? `art:${hit}` : undefined;
}
