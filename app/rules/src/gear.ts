// Dropped gear on the sheet (Chapter 6): what's worn, and its bonuses within the gear caps.
// Gear can raise each ability score by at most +2 (up to 22); AC, attack, spell damage and
// healing bonuses from gear can total at most +3 each.

import { ABILITY_IDS, RETIRED_SLOTS, type Character, type InventoryItem, type Scores, type WornSlot } from "./types";

export const WORN_SLOTS: { id: WornSlot; label: string }[] = [
  { id: "head", label: "Head" }, { id: "back", label: "Back" }, { id: "hands", label: "Hands" }, { id: "legs", label: "Legs" },
  { id: "feet", label: "Feet" }, { id: "ring1", label: "Ring" }, { id: "ring2", label: "Ring" }, { id: "trinket1", label: "Trinket" },
  { id: "trinket2", label: "Trinket" },
];

/** Durability (Chapter 6): equipped items that wear down, with 5 pips each. Rings and trinkets don't wear. */
export const MAX_DUR = 5;
export const DURABLE_SLOTS = ["armor", "shield", "mainHand", "offHand", "ranged", "head", "back", "hands", "legs", "feet"] as const;
const ARMOR_SLOTS = new Set(["armor", "shield", "head", "back", "hands", "legs", "feet"]);
/** Is something in that slot? */
export function slotFilled(c: Character, slot: string): boolean {
  const eq = c.equipment;
  if (slot === "armor") return !!eq.armor;
  if (slot === "shield") return !!eq.shield;
  if (slot === "mainHand" || slot === "offHand" || slot === "ranged") return !!eq[slot];
  return !!eq.worn?.[slot as WornSlot];
}
/** Pips left on the item in a slot. */
export const durOf = (c: Character, slot: string) => Math.max(0, Math.min(MAX_DUR, c.equipment.dur?.[slot] ?? MAX_DUR));
export const isBroken = (c: Character, slot: string) => slotFilled(c, slot) && durOf(c, slot) === 0;

/** Gear that counts: accessories, plus magic weapons and armor still in the slot they were equipped to. */
export function wornGear(c: Character): { slot: WornSlot; item: InventoryItem }[] {
  const worn = c.equipment.worn ?? {};
  const eq = c.equipment;
  return (Object.entries(worn) as [WornSlot, InventoryItem | undefined][])
    .filter((e): e is [WornSlot, InventoryItem] => !!e[1]?.loot)
    .filter(([slot]) => !isBroken(c, slot)) // a broken item gives no bonuses
    .filter(([slot, item]) => {
      const id = item.ref?.split(":")[1];
      if (slot === "armor") return !!id && eq.armor === id;
      if (slot === "shield") return !!eq.shield;
      if (slot === "mainHand" || slot === "offHand" || slot === "ranged") return !!id && eq[slot] === id;
      return !(slot in RETIRED_SLOTS); // shoulders, wrists, waist, neck: folded into the ten (moved on load)
    })
    .map(([slot, item]) => ({ slot, item }));
}

export interface GearBonuses {
  scores: Partial<Scores>;
  ac: number;
  weapon: { mainHand: number; offHand: number; ranged: number };
  /** Damage only (Enchanting: Striking). */
  damage: { mainHand: number; offHand: number; ranged: number };
  spell: number;
  heal: number;
  /** Maximum hit points (Enchanting: Chest Health). */
  hpMax: number;
  /** Broken gear (Chapter 6, Durability): −1 AC if any armor piece is broken, −1 to attack with a broken weapon. */
  broken: { ac: number; attack: { mainHand: number; offHand: number; ranged: number }; slots: string[] };
}

export function gearBonuses(c: Character): GearBonuses {
  const scores: Partial<Scores> = {};
  let ac = 0, spell = 0, heal = 0, hpMax = 0;
  const weapon = { mainHand: 0, offHand: 0, ranged: 0 };
  const damage = { mainHand: 0, offHand: 0, ranged: 0 };
  for (const { slot, item } of wornGear(c)) {
    const l = item.loot!;
    for (const id of ABILITY_IDS) if (l.scores?.[id]) scores[id] = (scores[id] ?? 0) + l.scores[id]!;
    ac += l.ac ?? 0;
    spell += l.spell ?? 0;
    heal += l.heal ?? 0;
    if (l.weapon && (slot === "mainHand" || slot === "offHand" || slot === "ranged")) weapon[slot] = Math.min(3, l.weapon);
    const e = l.enchant;
    if (e) {
      for (const id of ABILITY_IDS) if (e.scores?.[id]) scores[id] = (scores[id] ?? 0) + e.scores[id]!;
      hpMax += e.hpMax ?? 0;
      if (e.damage && (slot === "mainHand" || slot === "offHand" || slot === "ranged")) damage[slot] = e.damage;
    }
  }
  for (const id of ABILITY_IDS) if (scores[id]) scores[id] = Math.min(2, scores[id]!);
  const slots = DURABLE_SLOTS.filter((s) => isBroken(c, s));
  const broken = {
    ac: slots.some((s) => ARMOR_SLOTS.has(s)) ? 1 : 0,
    attack: { mainHand: slots.includes("mainHand") ? 1 : 0, offHand: slots.includes("offHand") ? 1 : 0, ranged: slots.includes("ranged") ? 1 : 0 },
    slots,
  };
  return { scores, ac: Math.min(3, ac), weapon, damage, spell: Math.min(3, spell), heal: Math.min(3, heal), hpMax, broken };
}

/** "+1 Strength, +1 Stamina", "+2 to attack and damage", "+1 AC"... */
export function lootSummary(l: NonNullable<InventoryItem["loot"]>): string {
  const NAMES: Record<string, string> = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" };
  return [
    l.weapon ? `+${l.weapon} to attack and damage rolls` : "",
    l.ac ? `+${l.ac} AC` : "",
    ...Object.entries(l.scores ?? {}).filter(([, v]) => v).map(([k, v]) => `+${v} ${NAMES[k]}`),
    l.spell ? `+${l.spell} to spell damage rolls` : "",
    l.heal ? `+${l.heal} to healing rolls` : "",
    l.enchant ? `Enchanted: ${l.enchant.name} (${l.enchant.text})` : "",
  ].filter(Boolean).join(", ");
}
