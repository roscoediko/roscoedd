// Consumables and buffs (Chapter 5 Cooking and First Aid, Chapter 6 Food and Drink and Potions).

import { RETIRED_SLOTS } from "./types";
import { LEGACY_UNIT, legacyMaterial, materialByName, materialRef } from "./materials";
import { gearRef } from "./inventory";
import type { BuffEffects, Character, GameData, InventoryItem, LootProps, Scores } from "./types";

export type ItemKind = "food" | "drink" | "cooked" | "potion-heal" | "potion-mana" | "bandage" | "other";

export interface CatalogItem {
  ref: string;
  name: string;
  kind: ItemKind;
  tier?: number;
  detail: string;
}

const TIER = ["", "I", "II", "III"];

/** Every item the app knows how to use, for the DM's "give item" list. */
export function catalog(data: GameData): CatalogItem[] {
  const i = data.items;
  return [
    ...i.food.map((f) => ({ ref: `food:${f.id}`, name: f.name, kind: "food" as const, tier: f.tier, detail: `Food, Tier ${TIER[f.tier]}: +${f.extraHp} HP on a short rest` })),
    ...i.drink.map((d) => ({ ref: `drink:${d.id}`, name: d.name, kind: "drink" as const, tier: d.tier, detail: `Drink, Tier ${TIER[d.tier]}: full Mana on a short rest (your tier or higher)` })),
    ...i.cooked.map((f) => ({ ref: `cooked:${f.id}`, name: f.name, kind: "cooked" as const, tier: f.tier, detail: `Cooked food, Tier ${TIER[f.tier]}. Well Fed: ${f.wellFed}` })),
    ...i.potions.map((p) => ({ ref: `potion-heal:${p.id}`, name: `${p.name} Healing Potion`, kind: "potion-heal" as const, detail: `Bonus action: regain ${p.healing}` })),
    ...i.potions.map((p) => ({ ref: `potion-mana:${p.id}`, name: `${p.name} Mana Potion`, kind: "potion-mana" as const, detail: `Bonus action: regain ${p.mana}` })),
    ...i.bandages.map((b) => ({ ref: `bandage:${b.id}`, name: b.name, kind: "bandage" as const, detail: `Action: heals ${b.heals} at the start of your next turn, unless you take damage first` })),
  ];
}

export function lookup(data: GameData, ref?: string): CatalogItem | undefined {
  return ref ? catalog(data).find((c) => c.ref === ref) : undefined;
}

/** Food and drink tier for a character level: I for 1–8, II for 9–14, III for 15–20. */
export const tierFor = (level: number) => (level >= 15 ? 3 : level >= 9 ? 2 : 1);

/** Turn a Well Fed line into effects the sheet applies. Anything else stays as text. */
export function wellFedEffects(text: string): BuffEffects {
  const e: BuffEffects = {};
  let m;
  if ((m = text.match(/\+(\d+) temporary hit points/i))) e.tempHpOnInit = Number(m[1]);
  if ((m = text.match(/Spirit Regeneration \+(\d+)/i))) e.spiritRegen = Number(m[1]);
  if ((m = text.match(/\+(\d+) to weapon attack rolls/i))) e.attack = Number(m[1]);
  if ((m = text.match(/\+(\d+) Strength/i))) e.str = Number(m[1]);
  if (/\+PB maximum hit points/i.test(text)) e.hpMaxPB = true;
  return e;
}

export const newUid = () => Math.random().toString(36).slice(2, 10);

/** Most separate stacks one character may carry: a sanity limit on what a request may send, not a bag size. */
export const MAX_INVENTORY = 1000;

/**
 * Accepts old saves (plain strings like "4 rations of water") and new item stacks. `limit` caps what a request
 * may send; loading a saved character passes Infinity so a big inventory is never cut on restart.
 */
export function normalizeInventory(raw: unknown, data?: GameData, limit = MAX_INVENTORY): InventoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x): InventoryItem | null => {
      if (typeof x === "string") {
        if (!x.trim()) return null;
        const m = x.trim().match(/^(\d+)\s+(?:doses? of\s+)?(.+)$/i);
        const qty = m ? Number(m[1]) : 1;
        const name = (m ? m[2] : x.trim()).replace(/^./, (c) => c.toUpperCase());
        const ref = data ? guessRef(name, data) : undefined;
        // "Rations of water" in a starting kit is the Tier I drink: use the item's real name so stacks merge clearly.
        const real = ref && data && /^(ration|water)/i.test(name) ? lookup(data, ref)?.name : undefined;
        return { uid: newUid(), name: real ?? name, qty, ref };
      }
      if (x && typeof x === "object" && typeof (x as any).name === "string") {
        const it = x as InventoryItem;
        return {
          uid: typeof it.uid === "string" && it.uid ? it.uid.slice(0, 20) : newUid(),
          name: it.name.slice(0, 80),
          qty: Math.max(0, Math.min(999, Math.trunc(Number(it.qty) || 1))),
          ref: typeof it.ref === "string" ? it.ref.slice(0, 80) : undefined,
          ...(it.conjured ? { conjured: true } : {}),
          ...(it.loot ? { loot: cleanLoot(it.loot) } : {}),
        };
      }
      return null;
    })
    .filter((x): x is InventoryItem => !!x && x.qty > 0)
    .slice(0, limit);
}

/** Starting-kit items that are really food or drink ("rations of water"). */
export function guessRef(name: string, data: GameData): string | undefined {
  const exact = catalog(data).find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (exact) return exact.ref;
  const gear = gearRef(data, name);
  if (gear) return gear;
  const ammo = (data.items.ammo ?? []).find((a) => a.name.toLowerCase() === name.toLowerCase().replace(/s$/, ""));
  if (ammo) return `ammo:${ammo.id}`;
  // Crafting materials by name ("Copper Ore", "Peacebloom"), and the old tier names ("Herbs I", "Ore II").
  const mat = materialByName(name.trim());
  if (mat) return materialRef(mat.id);
  const m = name.trim().match(/^(Herbs|Ore|Bars|Leather|Cloth|Dust|Meat|Fish) (IV|III|II|I)$/i);
  if (m) return `mat:${({ herbs: "herb", ore: "ore", bars: "bar", leather: "leather", cloth: "cloth", dust: "dust", meat: "meat", fish: "fish" } as Record<string, string>)[m[1].toLowerCase()]}:${["", "I", "II", "III", "IV"].indexOf(m[2].toUpperCase())}`;
  // Kit food and drink by the whole phrase only: "Holy water", "Watermelon" or "Declaration of the Regent" are not rations.
  const bare = name.trim().replace(/^(a|an|\d+)\s+/i, "");
  if (/^(rations? of |flasks? of |skins? of )?(fresh |clean |spring )?water$/i.test(bare)) return `drink:${data.items.drink.find((d) => d.tier === 1)?.id}`;
  if (/^((trail|iron|travel) )?rations?( of food)?$/i.test(bare)) return `food:${data.items.food.find((f) => f.tier === 1)?.id}`;
  // Bags by name ("Small soul pouch" in the warlock's kit is the Soul pouch).
  const bag = (data.items.bags ?? []).find((b) => [name.toLowerCase(), name.toLowerCase().replace(/^small /, "")].includes(b.name.toLowerCase()));
  if (bag) return `bag:${bag.id}`;
  // Lights by their whole name, singular or plural ("Torches", "Flasks of oil"); not "Flask of the Titans".
  const plurals = (n: string) => { const [w, ...rest] = n.toLowerCase().split(" "); return [w, `${w}s`, `${w}es`].map((x) => [x, ...rest].join(" ")); };
  const light = (data.items.lights ?? []).find((l) => plurals(l.name).includes(bare.toLowerCase()));
  if (light) return `light:${light.id}`;
  return undefined;
}

const QUALITIES = ["poor", "common", "uncommon", "rare", "epic", "legendary"] as const;
const GEAR_SLOTS = ["head", "shoulders", "chest", "wrists", "hands", "waist", "legs", "feet", "neck", "back", "ring", "trinket", "mainHand", "offHand", "ranged", "shield"] as const;

/** Loot properties from a request or a save, kept to sane values. */
export function cleanLoot(raw: unknown): LootProps {
  const l = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const int = (v: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.trunc(Number(v) || 0)));
  const scores: Partial<Scores> = {};
  for (const id of ["str", "agi", "sta", "int", "spi", "pre"] as const) {
    const v = int(l.scores?.[id], 0, 3);
    if (v) scores[id] = v;
  }
  const out: LootProps = {
    quality: QUALITIES.includes(l.quality) ? l.quality : "common",
    value: int(l.value, 0, 100_000_000),
  };
  if (GEAR_SLOTS.includes(l.slot)) out.slot = RETIRED_SLOTS[l.slot] ?? l.slot; // shoulders, wrists, waist, neck fold into the ten
  if (int(l.weapon, 0, 5)) out.weapon = int(l.weapon, 0, 5);
  if (int(l.ac, 0, 5)) out.ac = int(l.ac, 0, 5);
  if (Object.keys(scores).length) out.scores = scores;
  if (int(l.spell, 0, 5)) out.spell = int(l.spell, 0, 5);
  if (int(l.heal, 0, 5)) out.heal = int(l.heal, 0, 5);
  if (typeof l.text === "string" && l.text.trim()) out.text = l.text.trim().slice(0, 600);
  if (int(l.level, 1, 20)) out.level = int(l.level, 1, 20);
  if (l.enchant && typeof l.enchant === "object" && typeof l.enchant.name === "string") {
    const e = l.enchant;
    const es: Partial<Scores> = {};
    for (const id of ["str", "agi", "sta", "int", "spi"] as const) if (int(e.scores?.[id], 0, 1)) es[id] = 1;
    out.enchant = { name: e.name.slice(0, 60), text: String(e.text ?? "").slice(0, 300),
      ...(int(e.hpMax, 0, 15) ? { hpMax: int(e.hpMax, 0, 15) } : {}), ...(int(e.damage, 0, 2) ? { damage: int(e.damage, 0, 2) } : {}),
      ...(Object.keys(es).length ? { scores: es } : {}) };
  }
  return out;
}

// ----------------------------------------------------------------- packs (Chapter 4 starting kits)
/** What's in each pack. A starting kit hands out the contents, not a closed pack. */
export const PACK_CONTENTS: Record<string, [number, string][]> = {
  "explorer's pack": [[1, "Bedroll"], [1, "Mess kit"], [1, "Tinderbox"], [1, "Waterskin"], [1, "Hempen rope (50 ft)"]],
  "burglar's pack": [[1, "Crowbar"], [1, "Hammer (tool)"], [10, "Piton"], [1, "Ball bearings"], [1, "String (10 ft)"], [1, "Bell"], [5, "Candle"], [1, "Tinderbox"], [1, "Hempen rope (50 ft)"]],
  "priest's pack": [[1, "Blanket"], [10, "Candle"], [1, "Tinderbox"], [1, "Alms box"], [2, "Incense"], [1, "Censer"], [1, "Vestments"], [1, "Waterskin"]],
  "scholar's pack": [[1, "Book of lore"], [1, "Ink"], [1, "Ink pen"], [10, "Parchment"], [1, "Little bag of sand"], [1, "Small knife"]],
};
export const packContents = (name: string) => PACK_CONTENTS[name.toLowerCase().replace(/^an? /, "").replace(/’/g, "'")];

/** A pack once emptied: a worn bag big enough for what it held (6 slots, or 8 for the fuller packs). */
export const emptyPack = (name: string): InventoryItem => {
  const n = name.replace(/^\d+\s+/, "");
  const held = packContents(n)?.length ?? 0;
  return { uid: newUid(), name: `${n.replace(/^./, (c) => c.toUpperCase())} (empty)`, qty: 1, ref: held > 6 ? "bag:woolen-bag" : "bag:small-brown-pouch" };
};

/** Kit item names with every pack opened up into what's inside ("Explorer's pack" -> "Bedroll", "Mess kit"...). */
export function unpackNames(names: string[]): string[] {
  const out: string[] = [];
  for (const n of names) {
    const inside = packContents(n.replace(/^\d+\s+/, ""));
    if (!inside) { out.push(n); continue; }
    for (const [qty, item] of inside) out.push(qty > 1 ? `${qty} ${item}` : item);
  }
  return out;
}

/**
 * Items saved without a catalog link (gear given by name, or from an older version of the app) get it back,
 * so they show the right picture and can be equipped, eaten or sold like any other.
 */
export function repairInventory(c: Character, data: GameData): boolean {
  let changed = false;
  for (const it of c.inventory) {
    // Rare finds, shards and the like were loot items before materials had names: they become materials.
    if (it.loot && !it.loot.slot && !it.ref) {
      const mat = materialByName(it.name);
      if (mat) { it.ref = materialRef(mat.id); it.name = mat.name; delete it.loot; changed = true; continue; }
    }
    if (it.ref || it.loot) continue;
    const ref = guessRef(it.name, data);
    if (ref) { it.ref = ref; changed = true; }
  }
  // Ten gear slots (Chapter 6): pieces for shoulders, wrists, waist or neck count as head, hands, legs or a trinket.
  for (const it of c.inventory) if (it.loot?.slot && RETIRED_SLOTS[it.loot.slot]) { it.loot = { ...it.loot, slot: RETIRED_SLOTS[it.loot.slot] }; changed = true; }
  const worn = c.equipment?.worn;
  if (worn) for (const old of Object.keys(RETIRED_SLOTS)) {
    const it = (worn as Record<string, InventoryItem | undefined>)[old];
    if (!it) continue;
    const to = RETIRED_SLOTS[old];
    const moved = it.loot ? { ...it, loot: { ...it.loot, slot: to } } : it;
    const target = (to === "trinket" ? (!worn.trinket1 ? "trinket1" : !worn.trinket2 ? "trinket2" : null) : !(worn as Record<string, unknown>)[to] ? to : null) as keyof typeof worn | null;
    if (target) (worn as Record<string, unknown>)[target] = moved; else c.inventory.push({ ...moved, uid: `${moved.uid ?? "g"}m` });
    delete (worn as Record<string, unknown>)[old];
    changed = true;
  }
  // Old tiered materials ("Ore II", ref mat:ore:2) become their tier's main material, at three to a unit.
  for (const it of c.inventory) {
    const legacy = it.ref?.match(/^mat:(\w+:\d)$/) ? legacyMaterial(it.ref.slice(4)) : undefined;
    if (legacy) { it.ref = materialRef(legacy.id); it.name = legacy.name; it.qty *= LEGACY_UNIT; changed = true; }
  }
  if (changed) {
    // Merge stacks of the same material.
    const seen = new Map<string, InventoryItem>();
    c.inventory = c.inventory.filter((it) => {
      if (!it.ref?.startsWith("mat:") || it.loot) return true;
      const prev = seen.get(it.ref);
      if (prev) { prev.qty += it.qty; return false; }
      seen.set(it.ref, it);
      return true;
    });
  }
  return changed;
}
