// Gaining a level: what the next level brings (for the Level up window) and applying it.
// Chapter 4 class tables give the features; Chapter 2 gives Ranks; hit points are the hit die
// (rolled, or the average) + Stamina modifier.

import { abilityScores, derive, type KnownAbility } from "./derive";
import { talentPoints } from "./talents";
import { ABILITY_IDS, type AbilityId, type Boon, type Character, type CompanionDef, type GameData, type Scores } from "./types";

export interface LevelUpPreview {
  from: number;
  to: number;
  hitDie: number;
  /** The average roll ("or 6" for a d10). */
  average: number;
  staMod: number;
  pb: { from: number; to: number };
  /** Class features gained at the new level, with their text. */
  features: { name: string; text: string }[];
  /** Abilities learned at the new level. */
  newAbilities: KnownAbility[];
  /** Abilities that go up a Rank. */
  rankUps: { name: string; from: number; to: number; dice: string | null }[];
  boons: Boon[];
  companions: CompanionDef[];
  /** Class table columns that change (Max Rage, Base Mana, Combo Points...). */
  columns: { name: string; from: string; to: string }[];
  resource: { name: string; from: number; to: number };
  talentPoints: number;
  /** An Ability Score Improvement at the new level. */
  asi: boolean;
  scores: Scores;
}

// Generic table entries that the window shows its own way (abilities, ASI, talent points).
const SKIP = /^(techniques|spells|ability score improvement|talents?|talent points?)$/i;

export function levelUpPreview(c: Character, data: GameData): LevelUpPreview | null {
  if (c.level >= 20) return null;
  const cls = data.classes[c.classId];
  const to = c.level + 1;
  const next: Character = { ...c, level: to };
  const now = derive(c, data);
  const then = derive(next, data);
  const row = (L: number) => cls.levels.find((l) => l.level === L);
  const features = (row(to)?.features ?? [])
    .filter((n) => !SKIP.test(n.trim()))
    .map((name) => {
      const base = name.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();
      const f = cls.features.find((x) => x.name.toLowerCase() === base) ?? cls.features.find((x) => x.name.toLowerCase().startsWith(base));
      // "Rank II Techniques (Bear, Cat)" has no feature section: the rank-ups are listed under it in the window.
      const rank = name.match(/^Rank (II|III) (Spells|Techniques|Poisons)/i);
      const forms = name.match(/\(([^)]*)\)/)?.[1];
      const rankText = rank ? `Your ${rank[2].toLowerCase()}${forms ? ` (${forms})` : ""} rise to Rank ${rank[1]}: stronger dice, and sometimes a higher cost (Chapter 2).` : "";
      return { name, text: f?.text ?? rankText };
    });
  const before = new Map(now.abilities.map((k) => [k.ability.id, k]));
  const newAbilities = then.abilities.filter((k) => !before.has(k.ability.id));
  const rankUps = then.abilities
    .filter((k) => before.has(k.ability.id) && before.get(k.ability.id)!.rank !== k.rank)
    .map((k) => ({ name: k.ability.name, from: before.get(k.ability.id)!.rank, to: k.rank, dice: k.dice }));
  const cols = row(to)?.columns ?? {};
  const prev = row(c.level)?.columns ?? {};
  const columns = Object.keys(cols)
    .filter((k) => cols[k] !== prev[k] && !/talent/i.test(k))
    .map((k) => ({ name: k, from: prev[k] ?? "", to: cols[k] }));
  return {
    from: c.level,
    to,
    hitDie: cls.hitDie,
    average: cls.hitDie / 2 + 1,
    staMod: now.mods.sta,
    pb: { from: now.proficiencyBonus, to: then.proficiencyBonus },
    features,
    newAbilities,
    rankUps,
    boons: (cls.boons ?? []).filter((b) => b.level === to),
    companions: (cls.companions ?? []).filter((x) => x.level === to),
    columns,
    resource: { name: now.resource.name, from: now.resource.max, to: then.resource.max },
    talentPoints: talentPoints(to) - talentPoints(c.level),
    asi: !!cls.features.find((f) => f.id === "ability-score-improvement")?.levels.includes(to),
    scores: abilityScores(c, false),
  };
}

export interface LevelUpChoice {
  /** The hit die roll (1 to the die size). Leave out to take the average. */
  hpRoll?: number;
  /** The Ability Score Improvement: +2 to one score or +1 to two. */
  asi?: Partial<Scores>;
}

/** The character one level higher. Throws an Error with a plain-words reason when the choice isn't legal. */
export function applyLevelUp(c: Character, data: GameData, choice: LevelUpChoice): Character {
  const p = levelUpPreview(c, data);
  if (!p) throw new Error(`${c.name} is already 20th level.`);
  const hpRolls = { ...(c.hpRolls ?? {}) };
  delete hpRolls[String(p.to)];
  if (choice.hpRoll != null) {
    const r = Number(choice.hpRoll);
    if (!Number.isInteger(r) || r < 1 || r > p.hitDie) throw new Error(`The hit die roll must be from 1 to ${p.hitDie}.`);
    hpRolls[String(p.to)] = r;
  }
  const asi = c.asi.filter((a) => a.level !== p.to);
  if (p.asi) {
    const inc: Partial<Scores> = {};
    let total = 0;
    for (const id of ABILITY_IDS) {
      const v = Math.trunc(Number(choice.asi?.[id] ?? 0));
      if (v < 0 || v > 2) throw new Error("An Ability Score Improvement is +2 to one score or +1 to two.");
      if (!v) continue;
      if (p.scores[id as AbilityId] + v > 20) throw new Error(`That would take ${id.toUpperCase()} above 20.`);
      inc[id as AbilityId] = v;
      total += v;
    }
    if (total !== 2) throw new Error("Pick your Ability Score Improvement: +2 to one score or +1 to two.");
    asi.push({ level: p.to, increases: inc });
  }
  const before = derive(c, data).hpMax;
  const next: Character = { ...c, level: p.to, hpRolls, asi, pendingLevels: Math.max(0, (c.pendingLevels ?? 0) - 1) };
  const after = derive(next, data).hpMax;
  // You gain the new hit points (your damage stays); Hit Dice grow with the level.
  next.state = { ...c.state, hp: Math.min(after, Math.max(0, c.state.hp + (after - before))) };
  return next;
}

/**
 * Problems with the ability score choices a player sends when making or editing a character (the DM may set
 * anything). Chapter 3: the race gives +2 to one score and +1 to a different one, and no score goes above 20.
 * Chapter 2: an Ability Score Improvement comes only at the class's ASI levels and is +2 to one score or +1
 * to two, the same as Level up checks.
 */
export function scoreChoiceProblems(c: Pick<Character, "classId" | "level" | "baseScores" | "racialIncreases" | "asi">, data: GameData): string[] {
  const out: string[] = [];
  const racial = ABILITY_IDS.map((id) => c.racialIncreases[id] ?? 0).filter((v) => v);
  if (racial.some((v) => v !== 1 && v !== 2) || racial.filter((v) => v === 2).length > 1 || racial.filter((v) => v === 1).length > 1)
    out.push("Your race gives +2 to one score and +1 to a different one.");
  const over = ABILITY_IDS.find((id) => (c.baseScores[id] ?? 0) + (c.racialIncreases[id] ?? 0) > 20);
  if (over) out.push(`${over.toUpperCase()} can't go above 20.`);
  const levels = data.classes[c.classId]?.features.find((f) => f.id === "ability-score-improvement")?.levels.filter((l) => l <= c.level) ?? [];
  const seen = new Set<number>();
  for (const a of c.asi) {
    if (!levels.includes(a.level) || seen.has(a.level)) { out.push(`There's no Ability Score Improvement at level ${a.level} for this character.`); continue; }
    seen.add(a.level);
    const vals = ABILITY_IDS.map((id) => a.increases[id] ?? 0);
    if (vals.some((v) => v < 0 || v > 2) || vals.reduce((t, v) => t + v, 0) !== 2)
      out.push(`The Ability Score Improvement at level ${a.level} is +2 to one score or +1 to two.`);
  }
  return out;
}
