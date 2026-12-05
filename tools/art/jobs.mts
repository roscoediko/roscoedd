// Writes the picture lists for tools/art/paint.py from the game's own data, so every monster and item gets
// its own art and anything added later is painted on the next run.
//
//   npx tsx tools/art/jobs.mts      -> art/jobs/monsters.json, art/jobs/items.json
//
// Monster tokens: app/data/art/monsters/<family>/<member>.webp (served to the map at /art/...).
// Item icons: app/web/src/icons/items/<slug>.webp (the app's ItemIcon picks them up by the item's name).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PROPS, STOCK_MAPS, FACTION_REWARDS, RENOWN_FACTIONS, PLANS, PLAN_ART, MATERIALS, catalog, itemInfo, recipeOutputs, shopItems, startingGear, isGearRecipe, type GameData } from "../../app/rules/src/index.ts";
import { data } from "../../app/rules/test/fixtures.ts";
import { monsterArtSlug } from "../../app/rules/src/art.ts";


const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const d = data as GameData;
const slugOf = (name: string) => name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
type Job = { id: string; out: string; prompt: string; size?: string; px?: number; crop?: string; quality?: string; cut?: "green" | "magenta" };

// ---------------------------------------------------------------- monster tokens
const TOKEN = "An original creature token for a fantasy virtual tabletop battle map. One single creature, seen from above at a steep "
  + "three-quarter angle as if looking down at the battle map, the whole creature centred and filling about 75% of the frame, "
  + "posed ready to fight. Hand-painted high-fantasy MMO art style, rich colours, strong light from the top left, a crisp silhouette "
  + "that reads at 48 pixels. Plain dark earthy ground under it, fading to near-black at the edges. No border, no ring, no frame, "
  + "no text, no letters, no UI, no watermark. Original design, not copied from any existing game. ";
const monsters: Job[] = [];
const b = (d as any).bestiary;
for (const f of b.families) for (const m of f.members) {
  const variant = f.variants?.[0]?.name;
  const name = m.name.replace(/\{V\}/g, variant ?? "").trim();
  const feats = (m.features ?? []).slice(0, 2).map((x: any) => `${x.name}: ${x.text}`).join(" ");
  const who = `${name}, one of the ${f.name} (${f.flavor}). A ${m.type} that fights as a ${m.role}${m.attack?.name ? `, armed with or attacking with ${m.attack.name}` : ""}. ${feats}`;
  monsters.push({ id: `monsters/${monsterArtSlug(f.id, m.name)}`, out: `app/data/art/monsters/${monsterArtSlug(f.id, m.name)}.webp`, prompt: TOKEN + "The creature: " + who, px: 256, crop: "square", quality: "low" });
}
// Each campaign's named villains get their own tokens (art/<campaign>/<name>.webp).
const villainDir = (planId: string) => (planId === "defias-brotherhood" ? "defias" : planId);
for (const plan of PLANS) for (const ch of plan.chapters) for (const e of ch.encounters) for (const foe of e.foes) {
  if (!foe.name) continue;
  const id = `${villainDir(plan.id)}/${slugOf(foe.name)}`;
  if (monsters.some((j) => j.id === id)) continue;
  const look = PLAN_ART[plan.id]?.villains[slugOf(foe.name)] ?? `${foe.name}, a ${foe.type ?? "humanoid"} villain of the ${plan.title} campaign (${e.name}). Only this one figure, alone: no henchmen, no other people or creatures.`;
  monsters.push({ id, out: `app/data/art/${id}.webp`, prompt: TOKEN + "The creature: " + look, px: 256, crop: "square", quality: "low" });
}

// ---------------------------------------------------------------- item icons
const ICON = "An original inventory icon for a fantasy tabletop RPG app. Square, hand-painted high-fantasy MMO inventory-icon style: rich "
  + "colours, strong rim lighting from the top left, slight three-quarter view, the object centred and filling about 80% of the frame, "
  + "bold and readable when shown at 40 pixels. Dark, softly lit painted backdrop in a tint that suits the item. No border, no frame, "
  + "no text, no letters, no numbers, no watermark, no UI. Original design, not copied from any existing game. ";
const items = new Map<string, { name: string; ref?: string; detail: string }>();
const addItem = (name: string, ref?: string) => {
  if (/^\w+ or (a |an )?\w+$/i.test(name) && !/^robe or vestments$/i.test(name)) return; // a kit choice not yet made
  const slug = slugOf(name);
  if (!slug || items.has(slug)) return;
  items.set(slug, { name, ref, detail: itemInfo(d, { name, ...(ref ? { ref } : {}) }).detail ?? "" });
};
for (const s of shopItems(d)) addItem(s.name.replace(/ \(\d+\)$/, ""), s.ref);
for (const c of catalog(d)) addItem(c.name, c.ref);
for (const m of MATERIALS) addItem(m.name, `mat:${m.id}`);
for (const p of d.professions) for (const r of p.recipes) if (!isGearRecipe(r) && !/^(Chest|Weapon|Cloak|Boots|Gloves|Bracers or Gloves):/.test(r.name)) for (const o of recipeOutputs(d, r)) addItem(o.name, o.ref);
for (const cls of Object.values(d.classes)) for (const kit of ["a"] as const) for (const it of startingGear(cls as any, kit, undefined, d).inventory) addItem(it.name, it.ref);
for (const plan of PLANS) for (const ch of plan.chapters) for (const e of ch.encounters) for (const foe of e.foes) for (const dr of foe.drops ?? []) addItem(dr.name, dr.ref);
// Faction quartermasters' gear: named for the faction, so the icon gets its look.
for (const r of FACTION_REWARDS) {
  const slug = slugOf(r.name);
  if (!slug || items.has(slug)) continue;
  const f = RENOWN_FACTIONS.find((x) => x.id === r.faction)?.name ?? r.faction;
  items.set(slug, { name: r.name, detail: `A ${r.loot.quality} ${r.loot.slot ?? "item"} from the ${f} quartermaster, in ${f}'s colours and style. ${r.loot.text ?? ""}` });
}
const icons: Job[] = [...items.entries()].map(([slug, it]) => ({
  id: `items/${slug}`, out: `app/web/src/icons/items/${slug}.webp`, px: 256, crop: "square", quality: "low",
  prompt: ICON + `The item: ${it.name}. ${it.detail.replace(/\s+/g, " ").slice(0, 400)}`,
}));

// ---------------------------------------------------------------- the Defias campaign: battle maps and handout pictures
const MAP = "An original top-down battle map for a fantasy tabletop roleplaying game, seen from directly overhead (orthographic, no "
  + "perspective), as one continuous scene filling the whole landscape frame edge to edge. Hand-painted high-fantasy MMO art style "
  + "to match painted creature tokens: rich but natural colours, warm light from the top left with soft shadows, readable ground "
  + "textures, clear open floor to stand and fight on, with cover and obstacles placed for a tactical battle. The area is about "
  + "120 by 80 feet. No grid lines, no characters, no creatures, no tokens, no text, no labels, no compass, no frame, no border, no "
  + "UI. Original design, not copied from any existing game. The place: ";
const HANDOUT = "An original illustration for a handout in a fantasy tabletop roleplaying game, hand-painted high-fantasy MMO art "
  + "style, rich colours, warm dramatic light, a close still-life or scene that fills the frame. No readable text, no letters, no words "
  + "(any writing is too small or blurred to read), no watermark, no frame. Original design, not copied from any existing game. It shows: ";
const campaigns: Job[] = PLANS.flatMap((plan) => {
  const art = PLAN_ART[plan.id];
  if (!art) return [];
  const dir = `app/data/campaigns/${plan.id}`;
  const PORTRAIT = "An original fantasy RPG character portrait for a tabletop game's NPC card. Head and shoulders, three-quarter view, "
    + "hand-painted high-fantasy MMO art style, rich colours, warm dramatic lighting, softly painted background that suits "
    + "the setting. No text, no letters, no border, no frame, no watermark. An original character, not copied from any game. The character: ";
  return [
    ...plan.chapters.flatMap((c) => c.npcs).map((n) => ({ id: `${plan.id}-portraits/${n.id}`, out: `${dir}/portraits/${n.id}.webp`, prompt: PORTRAIT + n.look + ".", px: 384, crop: "square", quality: "medium" })),
    ...art.maps.map((m) => ({ id: `${plan.id}-maps/${m.id}`, out: `${dir}/maps/${m.id}.webp`, prompt: MAP + m.scene + ".", size: "1536x1024", px: 1536, quality: "medium" })),
    ...Object.entries(art.handouts).map(([id, what]) => ({ id: `${plan.id}-handouts/${id}`, out: `${dir}/handouts/${id}.webp`, prompt: HANDOUT + what + ".", size: "1536x1024", px: 1024, quality: "medium" })),
  ];
});

mkdirSync(join(ROOT, "art/jobs"), { recursive: true });
// Stock battle maps (any campaign): the same style as the campaign maps, kept with the app's own art.
const stock: Job[] = STOCK_MAPS.map((m) => ({ id: `stock-maps/${m.id}`, out: `app/data/art/stock-maps/${m.id}.webp`, prompt: MAP + m.scene + ".", size: "1536x1024", px: 1536, quality: "medium" }));
// ---------------------------------------------------------------- props (painted on a flat key colour, then cut out)
const KEY = { green: "perfectly flat solid pure chroma-key green (#00FF00)", magenta: "perfectly flat solid pure chroma-key magenta (#FF00FF)" };
const props: Job[] = PROPS.map((p) => {
  const key = p.key ?? "green";
  const wide = p.w / p.h >= 1.5, tall = p.h / p.w >= 1.5;
  const long = Math.max(p.w, p.h);
  return {
    id: `props/${p.id}`, out: `app/data/art/props/${p.id}.webp`, cut: key, quality: "medium",
    size: wide ? "1536x1024" : tall ? "1024x1536" : "1024x1024",
    px: long >= 4 ? 1024 : long >= 2 ? 768 : 512,
    prompt: `A single ${p.desc}. Seen straight down from directly above (top-down orthographic bird's-eye view), a prop for a fantasy `
      + `virtual tabletop battle map${wide ? ", its long side running left to right" : tall ? ", its long side running top to bottom" : ""}. `
      + "Hand-painted high-fantasy MMO art style with rich warm colours, soft light from the top left, crisp edges. The object is "
      + `centred and fills most of the frame, isolated on a ${KEY[key]} background with nothing else around it: no floor, no ground, `
      + `no cast shadow, no border, no text, no letters, no watermark, and no ${key} anywhere on the object. Original design.`,
  };
});
writeFileSync(join(ROOT, "art/jobs/props.json"), JSON.stringify(props, null, 1));
writeFileSync(join(ROOT, "art/jobs/stock-maps.json"), JSON.stringify(stock, null, 1));
writeFileSync(join(ROOT, "art/jobs/campaigns.json"), JSON.stringify(campaigns, null, 1));
writeFileSync(join(ROOT, "art/jobs/monsters.json"), JSON.stringify(monsters, null, 1));
writeFileSync(join(ROOT, "art/jobs/items.json"), JSON.stringify(icons, null, 1));
console.log(`${monsters.length} monster tokens, ${icons.length} item icons, ${campaigns.length} campaign maps and handouts`);
