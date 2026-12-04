// Durability (Chapter 6): equipped gear wears down in play and is repaired for coin, or free by a crafter.
// The app rolls all of it: a hit has a 15% chance to cost one worn piece a pip; a natural 1 costs your weapon a
// pip; dying costs every equipped piece 2 pips. At 0 pips a piece is broken: no bonuses, −1 AC or −1 to attack.

import { DURABLE_SLOTS, MAX_DUR, durOf, slotFilled } from "./gear";
import { tierForLevel } from "./professions";
import type { Character, GameData, Quality } from "./types";

type R = { character: Character; error?: string; message?: string };
type Rng = () => number;
const clone = (c: Character) => structuredClone(c);
const done = (c: Character, message: string): R => {
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
};

/** The chance a hit wears one of your worn pieces. */
export const WEAR_ON_HIT = 0.15;
/** Which worn piece a hit wears, by how exposed it is. */
const HIT_WEIGHT: Record<string, number> = { armor: 3, shield: 2, head: 1, back: 1, hands: 1, legs: 1, feet: 1 };

const LABEL: Record<string, string> = { armor: "chest armor", shield: "shield", mainHand: "weapon", offHand: "off-hand weapon", ranged: "ranged weapon", head: "head piece", back: "cloak", hands: "gloves", legs: "leg armor", feet: "boots" };
/** The item's name in a slot, for messages. */
export function slotItemName(c: Character, data: GameData, slot: string): string {
  const worn = c.equipment.worn?.[slot as never] as { name?: string } | undefined;
  if (worn?.name) return worn.name;
  const eq = c.equipment as Record<string, unknown>;
  if (slot === "armor") return data.items.armor.find((a) => a.id === eq.armor)?.name ?? "armor";
  if (slot === "shield") return "Shield";
  const id = eq[slot] as string | undefined;
  return data.items.weapons.find((w) => w.id === id)?.name ?? data.items.wands.find((w) => w.id === id)?.name ?? LABEL[slot] ?? slot;
}

function setDur(c: Character, slot: string, n: number) {
  const dur = { ...(c.equipment.dur ?? {}) };
  if (n >= MAX_DUR) delete dur[slot]; else dur[slot] = Math.max(0, n);
  c.equipment = { ...c.equipment, dur };
}
/** Take pips from one slot; says what happened. */
function wear(c: Character, data: GameData, slot: string, pips: number): string {
  const before = durOf(c, slot);
  if (!slotFilled(c, slot) || before === 0) return "";
  const after = Math.max(0, before - pips);
  setDur(c, slot, after);
  const name = slotItemName(c, data, slot);
  return after === 0 ? `${name} breaks!` : `${name} is worn (${after}/${MAX_DUR}).`;
}

/** A hit landed: 15% chance one worn piece (chest armor most often) loses a pip. */
export function wearFromHit(orig: Character, data: GameData, rng: Rng = Math.random): R | null {
  if (rng() >= WEAR_ON_HIT) return null;
  const slots = Object.keys(HIT_WEIGHT).filter((s) => slotFilled(orig, s) && durOf(orig, s) > 0);
  if (!slots.length) return null;
  let r = rng() * slots.reduce((t, s) => t + HIT_WEIGHT[s], 0);
  let pick = slots[0];
  for (const s of slots) { r -= HIT_WEIGHT[s]; if (r < 0) { pick = s; break; } }
  const c = clone(orig);
  return done(c, `${c.name}'s ${wear(c, data, pick, 1)}`);
}
/** A natural 1 on an attack: that weapon loses a pip. */
export function wearWeapon(orig: Character, data: GameData, slot: "mainHand" | "offHand" | "ranged" = "mainHand"): R | null {
  if (!slotFilled(orig, slot) || durOf(orig, slot) === 0) return null;
  const c = clone(orig);
  return done(c, `${c.name} fumbles: ${wear(c, data, slot, 1)}`);
}
/** Dying: every equipped piece loses 2 pips (Classic's death penalty). */
export function wearFromDeath(orig: Character, data: GameData): R {
  const c = clone(orig);
  const notes = DURABLE_SLOTS.map((s) => wear(c, data, s, 2)).filter(Boolean);
  return done(c, `${c.name}'s gear takes a beating in death${notes.length ? `: ${notes.join(" ")}` : "."}`);
}
/** The DM's call (acid, fire, a trap, a brutal fight): one piece, or a random worn one, loses pips. */
export function wearGear(orig: Character, data: GameData, slot?: string, pips = 1, rng: Rng = Math.random): R {
  const options = DURABLE_SLOTS.filter((s) => slotFilled(orig, s) && durOf(orig, s) > 0);
  const pick = slot && options.includes(slot as never) ? slot : options[Math.floor(rng() * options.length)];
  if (!pick) return { character: orig, error: `${orig.name} has nothing left to wear down.` };
  const c = clone(orig);
  return done(c, `${c.name}'s ${wear(c, data, pick, Math.max(1, Math.min(MAX_DUR, Math.trunc(pips))))}`);
}

// ----------------------------------------------------------------- repair

/** Copper per pip, by quality, at Tier I (times the item's tier). */
export const REPAIR_PER_PIP: Record<Quality, number> = { poor: 2, common: 2, uncommon: 10, rare: 50, epic: 200, legendary: 500 };
/** What it costs to repair one slot fully. */
export function repairCost(c: Character, slot: string): number {
  const missing = MAX_DUR - durOf(c, slot);
  if (!missing || !slotFilled(c, slot)) return 0;
  const worn = c.equipment.worn?.[slot as never] as { loot?: { quality: Quality; level?: number } } | undefined;
  const q = worn?.loot?.quality ?? "common";
  const tier = tierForLevel(worn?.loot?.level ?? c.level);
  return missing * REPAIR_PER_PIP[q] * tier;
}
/** Everything that needs repairing, and the total. */
export function repairBill(c: Character, data: GameData): { slots: { slot: string; name: string; dur: number; cost: number }[]; total: number } {
  const slots = DURABLE_SLOTS.filter((s) => slotFilled(c, s) && durOf(c, s) < MAX_DUR)
    .map((s) => ({ slot: s, name: slotItemName(c, data, s), dur: durOf(c, s), cost: repairCost(c, s) }));
  return { slots, total: slots.reduce((t, s) => t + s.cost, 0) };
}

/** What a crafter can repair for free (Journeyman): smiths mail, plate, weapons and shields; leatherworkers leather and mail. */
export function canRepairFree(c: Character, data: GameData, slot: string): boolean {
  const rank = (id: string) => c.professions?.find((p) => p.id === id)?.rank ?? 0;
  const smith = rank("blacksmithing") >= 2, lw = rank("leatherworking") >= 2;
  if (!smith && !lw) return false;
  if (slot === "mainHand" || slot === "offHand" || slot === "ranged" || slot === "shield") return smith;
  const worn = c.equipment.worn?.[slot as never] as { ref?: string } | undefined;
  const armorId = slot === "armor" ? c.equipment.armor : worn?.ref?.startsWith("armor:") ? worn.ref.slice(6) : undefined;
  const type = data.items.armor.find((a) => a.id === armorId)?.type;
  if (type === "Heavy") return smith;
  if (type === "Medium") return smith || lw;
  if (type === "Light") return lw;
  return lw; // cloaks, gloves, boots and the like: leatherwork
}

/**
 * Repair equipped gear: at a merchant for coin (`paid`), or a crafter's own free repairs (`free`: only what their
 * profession covers). `slots` defaults to everything worn down.
 */
export function repair(orig: Character, data: GameData, opts: { slots?: string[]; free?: boolean; bot?: boolean }): R {
  const bill = repairBill(orig, data);
  let todo = bill.slots.filter((s) => !opts.slots?.length || opts.slots.includes(s.slot));
  if (opts.free && !opts.bot) todo = todo.filter((s) => canRepairFree(orig, data, s.slot));
  if (!todo.length) return { character: orig, error: opts.free ? "Nothing here you can repair yourself (Journeyman Blacksmithing or Leatherworking)." : "Nothing needs repairing." };
  const cost = opts.free || opts.bot ? 0 : todo.reduce((t, s) => t + s.cost, 0);
  if (orig.money < cost) return { character: orig, error: `Repairs cost ${coins(cost)}; you have ${coins(orig.money)}.` };
  const c = clone(orig);
  c.money -= cost;
  for (const s of todo) setDur(c, s.slot, MAX_DUR);
  return done(c, `${c.name} ${opts.free || opts.bot ? "repairs" : "has repaired"} ${todo.map((s) => s.name).join(", ")}${cost ? ` for ${coins(cost)}` : opts.bot ? " (the Field Repair Bot)" : " (free: their own craft)"}.`);
}
const coins = (cp: number) => {
  const g = Math.floor(cp / 10000), s = Math.floor((cp % 10000) / 100), cc = cp % 100;
  return [g && `${g}g`, s && `${s}s`, (cc || (!g && !s)) && `${cc}c`].filter(Boolean).join(" ");
};
