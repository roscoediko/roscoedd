// Monsters for the DM's battle screen, built from Chapter 9: the level table, grades, the Boss Template,
// and the example monsters.

import { roll } from "./dice";
import { newUid } from "./items";
import type { RosterData } from "./encounters";

export type Grade = "normal" | "elite" | "rare" | "boss";

export interface MonsterAttack { name: string; bonus: number; damage: string; count: number }

export interface MonsterDef {
  name: string;
  level: number;
  grade: Grade;
  type: string;
  hp: number;
  ac: number;
  saves: number;
  dc: number;
  initBonus: number;
  attacks: MonsterAttack[];
  features: { name: string; text: string }[];
  notes?: string;
  /** Named treasure this creature always drops (a planned campaign's boss loot), on top of the random loot. */
  drops?: { name: string; qty: number; ref?: string; loot?: import("./types").LootProps }[];
}

/** A monster in a fight: its stat block plus what's happened to it. */
export interface MonsterState extends MonsterDef {
  hpCurrent: number;
  conditions: string[];
  hidden?: boolean;
  /** Quest kill credit was given for this one: healed and dropped again, it doesn't count twice. */
  credited?: boolean;
}

export interface LevelRow {
  level: number; hp: number; ac: number; attack: number; attacks: number; damage: number; saves: number; dc: number;
  eliteHp: number; eliteAc: number; eliteAttack: number; eliteSaves: number; eliteDc: number;
}

export interface BestiaryData extends RosterData {
  levels: LevelRow[];
  examples: (Omit<MonsterDef, "initBonus" | "dc"> & { meta: string; dc: number | null })[];
}

/** An average turned into dice the way the SRD does (6 = 1d6 + 2, 13 = 2d8 + 4, 19 = 3d8 + 5). */
export function averageToDice(avg: number): string {
  const a = Math.max(1, Math.round(avg));
  if (a <= 3) return `1d4${a - 2.5 >= 0.5 ? ` + ${Math.round(a - 2.5)}` : ""}`;
  const die = a <= 8 ? 6 : a <= 12 ? 10 : 8;
  const n = Math.max(1, Math.round((a * 0.72) / ((die + 1) / 2)));
  const bonus = Math.round(a - n * ((die + 1) / 2));
  return `${n}d${die}${bonus > 0 ? ` + ${bonus}` : bonus < 0 ? ` - ${-bonus}` : ""}`;
}

/**
 * Build a monster from the table: level, grade (Normal, Elite, Rare elite, Boss) and party size (for bosses).
 */
export function buildMonster(b: BestiaryData, opts: { name: string; level: number; grade: Grade; type?: string; partySize?: number; damageType?: string }): MonsterDef {
  const row = b.levels.find((r) => r.level === Math.max(1, Math.min(20, Math.trunc(opts.level))))!;
  const party = Math.max(1, opts.partySize ?? 5);
  const elite = opts.grade !== "normal";
  let hp = elite ? row.eliteHp : row.hp;
  let ac = elite ? row.eliteAc : row.ac;
  let attack = elite ? row.eliteAttack : row.attack;
  let saves = elite ? row.eliteSaves : row.saves;
  let dc = elite ? row.eliteDc : row.dc;
  let count = row.attacks;
  let perAttack = row.damage;
  const features: MonsterDef["features"] = [];
  if (opts.grade === "rare") {
    perAttack = Math.round(perAttack * 1.5);
    count += 1;
    features.push({ name: "Legendary Resistance (1/day)", text: "When it fails a saving throw, it can choose to succeed instead." });
  }
  if (opts.grade === "boss") {
    hp = Math.round(row.eliteHp * Math.max(1.5, party));
    ac += 1; attack += 1; saves += 1; dc += 1;
    count = Math.max(2, party);
    perAttack = Math.round(perAttack * 0.8);
    features.push(
      { name: "Signature spell (Slow Cast, every third turn)", text: `Each character makes an Agility save (DC ${dc}), taking about ${Math.round(perAttack * 1.5)} damage on a failure, half on a success. Goes off at the start of its next turn. Every other cast is Unstoppable.` },
      { name: "Bloodied", text: "One more attack per turn. A good moment for a phase change: a new ability, adds, or a terrain shift." },
      { name: "Enrage", text: "At round 12, its damage doubles." },
      { name: "Crowd control", text: "Immune to Polymorph, Sap, Fear, Seduction and similar. Stuns last no longer than the start of its next turn." },
    );
  }
  return {
    name: opts.name.trim() || "Monster",
    level: row.level,
    grade: opts.grade,
    type: opts.type ?? "Humanoid",
    hp, ac, saves, dc,
    initBonus: saves,
    attacks: [{ name: "Attack", bonus: attack, damage: `${averageToDice(perAttack)} ${opts.damageType ?? "bludgeoning"}`, count }],
    features,
  };
}

/** The bestiary's example monsters as ready-to-use stat blocks. */
export function exampleMonsters(b: BestiaryData): MonsterDef[] {
  return b.examples.map((e) => {
    const row = b.levels.find((r) => r.level === e.level);
    return {
      name: e.name, level: e.level, grade: e.grade, type: e.type, hp: e.hp, ac: e.ac, saves: e.saves,
      dc: e.dc ?? (e.grade === "normal" ? row?.dc : row?.eliteDc) ?? 12,
      initBonus: e.saves, attacks: e.attacks, features: e.features,
    };
  });
}

/** Put copies of a monster into a fight: "Gnoll" x3 becomes Gnoll 1-3, each with its own initiative and HP. */
export function spawn(def: MonsterDef, count: number, opts: { hidden?: boolean; rng?: () => number; sameInit?: boolean } = {}) {
  const n = Math.max(1, Math.min(20, Math.trunc(count)));
  const shared = roll(`1d20 + ${def.initBonus}`, opts.rng).total;
  return Array.from({ length: n }, (_, i) => {
    const m = structuredClone(def);
    // Named drops belong to the group (one Payroll Chest for three Footpads): only the first copy carries them.
    if (i > 0) delete m.drops;
    return {
      key: `m-${newUid()}`,
      name: n > 1 ? `${def.name} ${i + 1}` : def.name,
      init: opts.sameInit === false ? roll(`1d20 + ${def.initBonus}`, opts.rng).total : shared,
      monster: { ...m, name: n > 1 ? `${def.name} ${i + 1}` : def.name, hpCurrent: def.hp, conditions: [], hidden: !!opts.hidden } as MonsterState,
    };
  });
}

/** A premade encounter: groups of monsters the DM loads in one tap. */
export interface PremadeEncounter {
  id: string;
  name: string;
  notes: string;
  groups: { def: MonsterDef; count: number }[];
}
