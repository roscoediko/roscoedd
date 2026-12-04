// Hand-written class rules: what the chapters say in prose that the parser can't turn into numbers.
// Each value cites the chapter rule it implements. Everything else (abilities, costs, ranks, text)
// comes from app/data, generated from chapters/.

import { emptyPack, normalizeInventory, packContents, unpackNames } from "./items";
import type { AbilityId, Character, ClassData, GameData } from "./types";

export type ResourceKind = "rage" | "energy" | "mana";

/** A limited-use feature shown on the combat page ("Grit 1/1", "Desperate Measures 0/1"). */
export interface Tracker {
  id: string;
  name: string;
  max: number;
  reset: "short" | "long";
  /** Abilities that spend this tracker (shared limits like Desperate Measures). */
  abilities?: string[];
  /** Class feature whose text explains it (and its "improved-" upgrade, if learned). */
  featureId?: string;
  /** Racial trait whose text explains it (Chapter 3). */
  raceTrait?: string;
}

export interface ClassRules {
  resource: ResourceKind;
  resourceName: string;
  /** Maximum resource. Chapter 4 class tables and the resource sections. */
  maxResource(c: Character, cls: ClassData, mod: (a: AbilityId) => number, score: (a: AbilityId) => number): number;
  /** Ability used for technique save DCs or spellcasting. */
  castingAbility: AbilityId;
  /** Ranks for this class's abilities: Mana spells at 5th/11th; Rage and Energy techniques at 9th/15th (Chapter 2). */
  rankLevels: [number, number];
  /** Features with limited uses (abilities with "once per rest" are added automatically). */
  trackers(c: Character): Tracker[];
  /** Spirit Regeneration also works (at half) on turns after spending Mana (Priest, Shaman). */
  spiritualFlow?: boolean;
  /** Stances (Warrior). */
  stances?(level: number): { id: string; name: string; text: string; ac?: number }[];
}

const tableColumn = (cls: ClassData, level: number, col: string) =>
  Number(cls.levels.find((l) => l.level === level)?.columns[col] ?? 0);

export const CLASS_RULES: Record<string, ClassRules> = {
  // Chapter 4, Warrior: Rage, Stances, Grit, Desperate Measures, Indomitable Will, Unbreakable.
  warrior: {
    resource: "rage",
    resourceName: "Rage",
    maxResource: (c, cls) => tableColumn(cls, c.level, "Max Rage"),
    castingAbility: "str",
    rankLevels: [9, 15],
    trackers: (c) => {
      const t: Tracker[] = [{ id: "grit", name: "Grit", max: c.level >= 11 ? 2 : 1, reset: "short", featureId: "grit" }];
      if (c.level >= 7)
        t.push({ id: "desperate-measures", name: "Desperate Measures", max: 1, reset: "long",
                 abilities: ["retaliation", "shield-wall", "recklessness"], featureId: "desperate-measures" });
      if (c.level >= 9)
        t.push({ id: "indomitable-will", name: "Indomitable Will", max: c.level >= 17 ? 3 : c.level >= 13 ? 2 : 1, reset: "long", featureId: "indomitable-will" });
      if (c.level >= 14) t.push({ id: "unbreakable", name: "Unbreakable", max: 1, reset: "long", featureId: "unbreakable" });
      return t;
    },
    stances: (level) => [
      { id: "battle", name: "Battle Stance", text: "A balanced stance for opening and controlling fights." },
      ...(level >= 4 ? [{ id: "defensive", name: "Defensive Stance", text: "+1 AC. Gain Rage from damage twice per creature's turn.", ac: 1 }] : []),
      ...(level >= 10 ? [{ id: "berserker", name: "Berserker Stance", text: "Crit on 19–20. Attacks against you get +1." }] : []),
    ],
  },
  // Chapter 4, Rogue: Energy (max 10, +6 per turn, full at initiative), Combo Points (max 5), Stroke of Luck.
  rogue: {
    resource: "energy",
    resourceName: "Energy",
    maxResource: (c) => (c.level >= 20 ? 12 : 10),
    castingAbility: "agi",
    rankLevels: [9, 15],
    trackers: (c) => (c.level >= 18 ? [{ id: "stroke-of-luck", name: "Stroke of Luck", max: 1, reset: "short", featureId: "stroke-of-luck" }] : []),
  },
  // Chapter 4, Priest: Mana = Base Mana + Spirit modifier (+ Spirit score at 20th, High Priest).
  priest: {
    resource: "mana",
    resourceName: "Mana",
    maxResource: (c, cls, mod, score) =>
      tableColumn(cls, c.level, "Base Mana") + mod("spi") + (c.level >= 20 ? score("spi") : 0),
    castingAbility: "spi",
    rankLevels: [5, 11],
    trackers: () => [],
    spiritualFlow: true,
  },
  // Chapter 4, Mage: Mana = Base Mana + 2 + Intellect modifier (+ Intellect score at 20th, Archmage).
  mage: {
    resource: "mana",
    resourceName: "Mana",
    maxResource: (c, cls, mod, score) => tableColumn(cls, c.level, "Base Mana") + 2 + mod("int") + (c.level >= 20 ? score("int") : 0),
    castingAbility: "int",
    rankLevels: [5, 11],
    trackers: (c) => (c.level >= 2 ? [{ id: "conjured-refreshment", name: "Conjured Refreshment", max: 1, reset: "long", featureId: "conjured-refreshment" }] : []),
  },
  // Chapter 4, Hunter: Mana = Base Mana + Spirit modifier; techniques use Agility for DCs; pets rank at 9th/15th.
  hunter: {
    resource: "mana",
    resourceName: "Mana",
    maxResource: (c, cls, mod) => tableColumn(cls, c.level, "Base Mana") + mod("spi"),
    castingAbility: "agi",
    rankLevels: [9, 15],
    trackers: () => [],
  },
  // Chapter 4, Druid: Mana = Base Mana + Spirit modifier (+ Spirit score at 20th, Archdruid); forms add Rage or Energy.
  druid: {
    resource: "mana",
    resourceName: "Mana",
    maxResource: (c, cls, mod, score) => tableColumn(cls, c.level, "Base Mana") + mod("spi") + (c.level >= 20 ? score("spi") : 0),
    castingAbility: "spi",
    rankLevels: [5, 11],
    trackers: () => [],
  },
  // Chapter 4, Paladin: Mana = Base Mana − 6 (minimum 3) + Spirit modifier (+ Spirit score at 20th, Avatar of the Light).
  paladin: {
    resource: "mana",
    resourceName: "Mana",
    maxResource: (c, cls, mod, score) => Math.max(0, Math.max(3, tableColumn(cls, c.level, "Base Mana") - 6) + mod("spi")) + (c.level >= 20 ? score("spi") : 0),
    castingAbility: "spi",
    rankLevels: [5, 11],
    trackers: () => [],
  },
  // Chapter 4, Shaman: Mana = Base Mana + Spirit modifier (+ Spirit score at 20th, Farseer); Spiritual Flow; Reincarnation.
  shaman: {
    resource: "mana",
    resourceName: "Mana",
    maxResource: (c, cls, mod, score) => tableColumn(cls, c.level, "Base Mana") + mod("spi") + (c.level >= 20 ? score("spi") : 0),
    castingAbility: "spi",
    rankLevels: [5, 11],
    trackers: (c) => (c.level >= 10 ? [{ id: "reincarnation", name: "Reincarnation", max: 1, reset: "long", featureId: "reincarnation" }] : []),
    spiritualFlow: true,
  },
  // Chapter 4, Warlock: as the Mage (Lord of Demons adds the Intellect score at 20th); Soul Shards; demons.
  warlock: {
    resource: "mana",
    resourceName: "Mana",
    maxResource: (c, cls, mod, score) => tableColumn(cls, c.level, "Base Mana") + mod("int") + (c.level >= 20 ? score("int") : 0),
    castingAbility: "int",
    rankLevels: [5, 11],
    trackers: () => [],
  },
};

export function classRules(classId: string): ClassRules {
  const r = CLASS_RULES[classId];
  if (!r) throw new Error(`Class ${classId} isn't available in the app yet`);
  return r;
}

// ----------------------------------------------------------------- starting gear (Chapter 4, Starting Equipment)

/** What Kit A equips. `choices` lists the "X or Y" weapon picks. */
export const STARTING_EQUIPMENT: Record<string, { equipment: Character["equipment"]; choices?: { slot: "mainHand"; options: string[] } }> = {
  warrior: { equipment: { armor: "chain-mail", shield: true, mainHand: "longsword", ranged: "throwing-knife" },
             choices: { slot: "mainHand", options: ["longsword", "battleaxe"] } },
  rogue: { equipment: { armor: "leather-armor", mainHand: "shortsword", offHand: "dagger", ranged: "throwing-knife" } },
  priest: { equipment: { armor: "robe-or-vestments", mainHand: "mace", ranged: "apprentice-s-wand" } },
  mage: { equipment: { armor: "robe-or-vestments", mainHand: "quarterstaff", ranged: "apprentice-s-wand" } },
  warlock: { equipment: { armor: "robe-or-vestments", mainHand: "dagger", ranged: "apprentice-s-wand" } },
  hunter: { equipment: { armor: "leather-armor", mainHand: "handaxe", ranged: "shortbow" } },
  druid: { equipment: { armor: "leather-armor", mainHand: "quarterstaff" } },
  paladin: { equipment: { armor: "chain-mail", shield: true, mainHand: "longsword" }, choices: { slot: "mainHand", options: ["longsword", "warhammer"] } },
  shaman: { equipment: { armor: "leather-armor", shield: true, mainHand: "mace" } },
};

/** Kit A (gear and a few coins) or Kit B (coins to spend later). */
export function startingGear(cls: ClassData, kit: "a" | "b", weapon?: string, data?: GameData): Pick<Character, "equipment" | "money" | "inventory"> {
  const k = cls.startingKit;
  if (!k) return { equipment: {}, money: 0, inventory: [] };
  if (kit === "b") return { equipment: {}, money: k.b.money, inventory: [] };
  const def = STARTING_EQUIPMENT[cls.id] ?? { equipment: {} };
  const equipment = { ...def.equipment };
  if (def.choices && weapon && def.choices.options.includes(weapon)) equipment[def.choices.slot] = weapon;
  // Equipped pieces (armor, shield, the weapons in hand) are worn, not carried in the bags.
  const worn = [equipment.armor, equipment.mainHand, equipment.ranged, equipment.shield ? "shield" : undefined].filter(Boolean)
    .map((x) => String(x).replace(/-s-/g, "'s ").replace(/-/g, " "));
  const names = k.a.items
    .map((i) => (/ or /.test(i) && weapon ? weapon[0].toUpperCase() + weapon.slice(1).replace(/-/g, " ") : i))
    .filter((i) => !worn.some((w) => i.toLowerCase() === w || (w === "robe or vestments" && /^robe$/i.test(i))));
  // (Wands like "Apprentice's wand" match by name; a starting dagger the warlock wields isn't also in the bags.)
  // "Quiver with 60 rough arrows (or ...)" is 60 arrows.
  const ammoNames = names.map((n) => {
    const m = n.match(/(\d+) (rough arrows|light shot)/i);
    return m ? `${m[1]} ${m[2].toLowerCase().startsWith("rough") ? "Rough arrow" : "Light shot"}` : n.replace(/\s*\(or [^)]*\)/, "");
  });
  const inventory = normalizeInventory(unpackNames(ammoNames), data);
  // The emptied pack is worn as a bag (6 slots), so its contents leave the backpack room to spare.
  const pack = ammoNames.find((n) => packContents(n.replace(/^\d+\s+/, "")));
  if (pack) equipment.bags = [emptyPack(pack), null, null, null];
  return { equipment, money: k.a.money, inventory };
}

export function formatMoney(copper: number): string {
  const g = Math.floor(copper / 10000), s = Math.floor((copper % 10000) / 100), c = copper % 100;
  return [g && `${g}g`, s && `${s}s`, (c || (!g && !s)) && `${c}c`].filter(Boolean).join(" ");
}
