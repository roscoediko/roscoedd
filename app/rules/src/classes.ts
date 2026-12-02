// Hand-written class rules: what the chapters say in prose that the parser can't turn into numbers.
// Each value cites the chapter rule it implements. Everything else (abilities, costs, ranks, text)
// comes from app/data, generated from chapters/.

import type { AbilityId, Character, ClassData } from "./types";

export type ResourceKind = "rage" | "energy" | "mana";

/** A limited-use feature shown on the combat page ("Grit 1/1", "Desperate Measures 0/1"). */
export interface Tracker {
  id: string;
  name: string;
  max: number;
  reset: "short" | "long";
  /** Abilities that spend this tracker (shared limits like Desperate Measures). */
  abilities?: string[];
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
      const t: Tracker[] = [{ id: "grit", name: "Grit", max: c.level >= 11 ? 2 : 1, reset: "short" }];
      if (c.level >= 7)
        t.push({ id: "desperate-measures", name: "Desperate Measures", max: 1, reset: "long",
                 abilities: ["retaliation", "shield-wall", "recklessness"] });
      if (c.level >= 9)
        t.push({ id: "indomitable-will", name: "Indomitable Will", max: c.level >= 17 ? 3 : c.level >= 13 ? 2 : 1, reset: "long" });
      if (c.level >= 14) t.push({ id: "unbreakable", name: "Unbreakable", max: 1, reset: "long" });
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
    trackers: (c) => (c.level >= 18 ? [{ id: "stroke-of-luck", name: "Stroke of Luck", max: 1, reset: "short" }] : []),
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
  },
};

export function classRules(classId: string): ClassRules {
  const r = CLASS_RULES[classId];
  if (!r) throw new Error(`Class ${classId} isn't available in the app yet`);
  return r;
}
