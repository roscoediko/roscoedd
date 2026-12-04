// Loot after a fight, following the GM guidelines: coins (Chapter 8, Money), drops by level and grade
// (Chapter 8 Loot Guidelines, Chapter 9 Grades), item quality and suffixes (Chapter 6), cloth from
// humanoids (Chapter 5) and the odd potion. The DM reviews the pile and hands it out.

import { CLOTH_BY_TIER } from "./materials";
import { newUid } from "./items";
import { parsePrice } from "./inventory";
import { material, tierForLevel } from "./professions";
import type { AbilityId, GameData, GearSlot, InventoryItem, LootProps, Quality, Scores } from "./types";

type MonsterDropList = NonNullable<import("./monsters").MonsterDef["drops"]>;

export interface LootSource {
  /** Named treasure it always drops. */
  drops?: MonsterDropList;
  name?: string;
  level: number;
  grade: "normal" | "elite" | "rare" | "boss";
  type?: string;
}

export type LootDrop = Omit<InventoryItem, "uid"> & { id: string; from?: string };
export interface LootPile {
  coins: number;
  items: LootDrop[];
}

type Rng = () => number;
const pick = <T>(rng: Rng, xs: readonly T[]): T => xs[Math.floor(rng() * xs.length) % xs.length];
const between = (rng: Rng, lo: number, hi: number) => lo + (hi - lo) * rng();

/** Chapter 8, Money: coins per character per session, in copper. */
export function sessionCoins(level: number): number {
  return level <= 3 ? 20 : level <= 6 ? 100 : level <= 9 ? 500 : level <= 13 ? 2000 : level <= 16 ? 5000 : 10000;
}
/** How much of a session one monster is: a day is about 18 elites and a boss (Chapter 9, Building Encounters). */
const WEIGHT = { normal: 1, elite: 2, rare: 4, boss: 6 } as const;
const DAY_WEIGHT = 42;
/** Coins carried, by creature type: beasts and elementals carry little. */
const COIN_MULT: Record<string, number> = { humanoid: 1, dragonkin: 1, giant: 0.8, undead: 0.6, demon: 0.6, mechanical: 0.5, beast: 0.3, elemental: 0.3 };
const JUNK_CHANCE: Record<string, number> = { beast: 0.6, humanoid: 0.35, undead: 0.4, elemental: 0.1, mechanical: 0.25 };
const JUNK: Record<string, string[]> = {
  beast: ["Broken fang", "Torn hide scrap", "Cracked claw", "Matted fur", "Splintered tusk", "Gnawed bone"],
  humanoid: ["Frayed belt", "Chipped dagger", "Torn pouch", "Bent spoon", "Dull whetstone", "Cracked pottery", "Moth-eaten gloves"],
  undead: ["Tarnished locket", "Brittle bone", "Grave dust", "Rotting flesh", "Rusted buckle"],
  demon: ["Fel ash", "Scorched horn", "Cracked fel stone"],
  elemental: ["Dull elemental shard", "Smoldering ash"],
  mechanical: ["Bent gear", "Snapped spring", "Scrap metal", "Blown fuse"],
  dragonkin: ["Cracked scale", "Chipped dragon tooth"],
  giant: ["Huge flint shard", "Giant's toenail clipping"],
};
/** Greens per character per session (Chapter 8 Loot Guidelines; quests give the rest). */
function greensPerSession(level: number): number {
  return level <= 2 ? 0 : level <= 5 ? 0.67 : level <= 9 ? 0.5 : level <= 13 ? 1.5 : 1;
}

export function generateLoot(data: GameData, sources: LootSource[], partySize: number, rng: Rng = Math.random): LootPile {
  const party = Math.max(1, Math.min(10, partySize));
  const items: LootDrop[] = [];
  let coins = 0;
  const add = (d: Omit<LootDrop, "id">) => items.push({ id: newUid(), ...d });
  for (const m of sources) {
    for (const d of m.drops ?? []) add({ ...d, from: m.name });
    const L = Math.max(1, Math.min(20, Math.trunc(m.level) || 1));
    const type = (m.type ?? "humanoid").toLowerCase();
    const w = WEIGHT[m.grade] ?? 1;
    const from = m.name;
    coins += Math.round((sessionCoins(L) / 8) * w * (COIN_MULT[type] ?? 0.6) * between(rng, 0.5, 1.5));
    // Grey junk to sell.
    if (rng() < (JUNK_CHANCE[type] ?? 0.3)) {
      add({ name: pick(rng, JUNK[type] ?? JUNK.humanoid), qty: 1, from, loot: { quality: "poor", value: Math.max(4, Math.round((sessionCoins(L) / 5) * between(rng, 0.5, 1.5))) } });
    }
    // The odd healing potion.
    if (rng() < (w >= 2 ? 0.15 : 0.08)) {
      const p = [...data.items.potions].filter((x) => x.level <= L).pop();
      if (p) add({ name: `${p.name} Healing Potion`, qty: 1, ref: `potion-heal:${p.id}`, from });
    }
    // Gear.
    const quality = rollQuality(m, L, party, rng);
    if (quality) {
      const g = makeGear(data, quality, L, rng);
      add({ ...g, ...(g.loot ? { loot: { ...g.loot, level: L } } : {}), from });
    }
  }
  // Cloth from humanoids (Chapter 5, Cloth): 1d4 for each one, of the zone's tier; tougher Tier III foes carry mageweave.
  const humanoids = sources.filter((m) => (m.type ?? "humanoid").toLowerCase() === "humanoid");
  if (humanoids.length) {
    const top = Math.max(...humanoids.map((m) => m.level));
    const t = CLOTH_BY_TIER[tierForLevel(top)];
    const id = t.better && t.better !== "felcloth" && top >= 12 ? t.better : t.main;
    add({ ...material(id, humanoids.reduce((n) => n + 1 + Math.floor(rng() * 4), 0)), from: undefined });
  }
  return { coins, items };
}

/** What quality of gear (if any) a monster drops. */
function rollQuality(m: LootSource, L: number, party: number, rng: Rng): Quality | null {
  const w = WEIGHT[m.grade] ?? 1;
  const green = L >= 3 ? "uncommon" : "common";
  if (m.grade === "boss") {
    // Every boss drops something: a blue from 6th level, sometimes an epic from 14th.
    if (L >= 14 && rng() < (L >= 20 ? 0.15 : 0.05)) return "epic";
    return L >= 6 ? "rare" : green;
  }
  if (m.grade === "rare") return L >= 6 && rng() < 0.4 ? "rare" : green; // a guaranteed Uncommon or better drop
  if (L >= 14 && rng() < (0.3 * party * w) / DAY_WEIGHT) return "rare";
  if (L <= 2) return rng() < (0.3 * party * w) / DAY_WEIGHT ? "common" : null;
  return rng() < Math.min(0.9, (greensPerSession(L) * party * w) / DAY_WEIGHT) ? "uncommon" : null;
}

// ------------------------------------------------------------------ making an item

const ADJ = [
  ["Rough", "Worn", "Sturdy", "Bandit's", "Sentry's", "Ridge", "Fine", "Polished", "Scout's"],
  ["Raider's", "Glimmering", "Brigade", "Durable", "Thick", "Battleworn", "Ranger's", "Mercenary's"],
  ["Embossed", "Valorous", "Twilight", "Hibernal", "Imposing", "Righteous", "Ornate", "Knight's"],
  ["Champion's", "Masterwork", "Celestial", "Mystical", "Exalted", "Ancient", "Grand", "Warleader's"],
];
const PIECES: Partial<Record<GearSlot, string[]>> = {
  head: ["Helm", "Cap", "Hood", "Circlet"], shoulders: ["Pauldrons", "Mantle", "Shoulderpads", "Spaulders"],
  wrists: ["Bracers", "Cuffs", "Wristguards"], hands: ["Gauntlets", "Gloves", "Handwraps"], waist: ["Belt", "Girdle", "Sash"],
  legs: ["Leggings", "Legguards", "Pants"], feet: ["Boots", "Sabatons", "Sandals"], neck: ["Amulet", "Pendant", "Choker"],
  back: ["Cloak", "Cape", "Drape"], ring: ["Ring", "Band", "Signet"], trinket: ["Charm", "Idol", "Talisman"],
};
const ACCESSORIES = Object.keys(PIECES) as GearSlot[];

/** Chapter 6, Suffixes. */
const SUFFIXES: { name: string; abilities?: AbilityId[]; spell?: true; heal?: true }[] = [
  { name: "of the Bear", abilities: ["str", "sta"] }, { name: "of the Tiger", abilities: ["agi", "str"] },
  { name: "of the Monkey", abilities: ["agi", "sta"] }, { name: "of the Eagle", abilities: ["int", "sta"] },
  { name: "of the Owl", abilities: ["int", "spi"] }, { name: "of the Whale", abilities: ["sta", "spi"] },
  { name: "of the Gorilla", abilities: ["str", "int"] }, { name: "of the Boar", abilities: ["str", "spi"] },
  { name: "of the Falcon", abilities: ["agi", "int"] }, { name: "of the Wolf", abilities: ["agi", "spi"] },
  { name: "of Strength", abilities: ["str"] }, { name: "of Agility", abilities: ["agi"] }, { name: "of Stamina", abilities: ["sta"] },
  { name: "of Intellect", abilities: ["int"] }, { name: "of Spirit", abilities: ["spi"] }, { name: "of Command", abilities: ["pre"] },
  { name: "of Sorcery", spell: true }, { name: "of Healing", heal: true },
];

const POINTS: Partial<Record<Quality, number>> = { uncommon: 1, rare: 2, epic: 3 };
/** Listed price, in copper: a few sessions' coins for a blue, a lot more for an epic. */
function gearValue(q: Quality, L: number): number {
  const m = sessionCoins(L);
  return Math.round(m * ({ common: 1, uncommon: 2, rare: 8, epic: 30, legendary: 100, poor: 0.2 }[q] ?? 1));
}

function suffix(rng: Rng, points: number): { name: string; props: Partial<LootProps> } {
  const pool = points >= 3 ? SUFFIXES.filter((s) => (s.abilities?.length ?? 0) !== 1) : SUFFIXES;
  const s = pick(rng, pool);
  if (s.spell) return { name: s.name, props: { spell: points } };
  if (s.heal) return { name: s.name, props: { heal: points } };
  const [a, b] = s.abilities!;
  const scores: Partial<Scores> = {};
  if (!b) scores[a] = Math.min(2, points);
  else if (points === 1) scores[rng() < 0.5 ? a : b] = 1;
  else if (points === 2) { scores[a] = 1; scores[b] = 1; }
  else { scores[a] = 2; scores[b] = 1; }
  return { name: s.name, props: { scores } };
}

/** One piece of gear of the given quality (Chapter 6: a weapon gets +N, a chest or shield +AC, or gear points). */
export function makeGear(data: GameData, quality: Quality, level: number, rng: Rng = Math.random): Omit<LootDrop, "id"> {
  const L = Math.max(1, Math.min(20, level));
  const adj = pick(rng, ADJ[Math.min(3, Math.floor((L - 1) / 5))]);
  const points = POINTS[quality] ?? 0;
  const bonus = points; // +1 / +2 / +3 weapon; chest and shield +AC is one less
  const r = rng();
  const value = gearValue(quality, L);
  // Common (white) gear is a plain shop item.
  if (quality === "common") {
    const pool = [...data.items.weapons.filter((w) => parsePrice(w.price) != null).map((w) => ({ name: w.name, ref: `weapon:${w.id}` })),
      ...data.items.armor.filter((a) => a.type !== "Shield" && parsePrice(a.price) != null).map((a) => ({ name: a.name, ref: `armor:${a.id}` }))];
    const p = pick(rng, pool);
    return { name: p.name, qty: 1, ref: p.ref };
  }
  if (r < 0.3) {
    const w = pick(rng, data.items.weapons);
    const ranged = /ranged/i.test(w.category);
    const base: LootProps = { quality, slot: ranged ? "ranged" : "mainHand", value };
    // "Fist weapon (claws, knuckles)" in the weapon table: on a dropped item, just "Fist weapon".
    const wn = w.name.replace(/\s*\(.*\)$/, "");
    if (rng() < 0.5) return { name: `${adj} ${wn}`, qty: 1, ref: `weapon:${w.id}`, loot: { ...base, weapon: bonus } };
    const s = suffix(rng, points);
    return { name: `${adj} ${wn} ${s.name}`, qty: 1, ref: `weapon:${w.id}`, loot: { ...base, ...s.props } };
  }
  if (r < 0.5) {
    const shield = r >= 0.45;
    const a = shield ? data.items.armor.find((x) => x.id === "shield") : pick(rng, data.items.armor.filter((x) => x.type !== "Shield"));
    if (a) {
      const base: LootProps = { quality, slot: shield ? "shield" : "chest", value };
      // "Robe or vestments" in the armor table; on a dropped item, just "Robe".
      const piece = shield ? "Shield" : a.name.replace(/ or .*$/, "");
      if (points >= 2 && rng() < 0.5) return { name: `${adj} ${piece}`, qty: 1, ref: `armor:${a.id}`, loot: { ...base, ac: points - 1 } };
      const s = suffix(rng, points);
      return { name: `${adj} ${piece} ${s.name}`, qty: 1, ref: `armor:${a.id}`, loot: { ...base, ...s.props } };
    }
  }
  const slot = pick(rng, ACCESSORIES);
  const piece = pick(rng, PIECES[slot]!);
  const base: LootProps = { quality, slot, value };
  // "of Defense": +1 AC for 2 points (Rare or better, not the Chest).
  if (points >= 2 && rng() < 0.2) return { name: `${adj} ${piece} of Defense`, qty: 1, loot: { ...base, ac: 1, ...(points === 3 ? suffix(rng, 1).props : {}) } };
  const s = suffix(rng, points);
  return { name: `${adj} ${piece} ${s.name}`, qty: 1, loot: { ...base, ...s.props } };
}
