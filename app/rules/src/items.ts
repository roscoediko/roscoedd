// Consumables and buffs (Chapter 5 Cooking and First Aid, Chapter 6 Food and Drink and Potions).

import { gearRef } from "./inventory";
import type { BuffEffects, GameData, InventoryItem } from "./types";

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

/** Accepts old saves (plain strings like "4 rations of water") and new item stacks. */
export function normalizeInventory(raw: unknown, data?: GameData): InventoryItem[] {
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
        };
      }
      return null;
    })
    .filter((x): x is InventoryItem => !!x && x.qty > 0)
    .slice(0, 200);
}

/** Starting-kit items that are really food or drink ("rations of water"). */
function guessRef(name: string, data: GameData): string | undefined {
  const exact = catalog(data).find((c) => c.name.toLowerCase() === name.toLowerCase());
  if (exact) return exact.ref;
  const gear = gearRef(data, name);
  if (gear) return gear;
  const ammo = (data.items.ammo ?? []).find((a) => a.name.toLowerCase() === name.toLowerCase().replace(/s$/, ""));
  if (ammo) return `ammo:${ammo.id}`;
  if (/water/i.test(name)) return `drink:${data.items.drink.find((d) => d.tier === 1)?.id}`;
  if (/ration/i.test(name)) return `food:${data.items.food.find((f) => f.tier === 1)?.id}`;
  return undefined;
}
