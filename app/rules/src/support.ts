// Spells and techniques that land on someone else: heals, temporary hit points and buffs.
// The combat page asks "who?" for these, then applies them to that character's sheet.

import type { KnownAbility, Sheet } from "./derive";
import { roll } from "./dice";
import type { Ability, BuffEffects } from "./types";

export interface Support {
  kind: "heal" | "temp" | "buff";
  /** Up to how many targets (Prayer of Healing: the whole party). */
  targets: "one" | "many" | "self";
  /** A fixed amount instead of dice (Lay on Hands: twice your level). */
  fixed?: (level: number) => number;
  /** Buff details applied to the target. */
  effects?: (rank: number, dice: string | null) => BuffEffects;
}

const BY_ID: Record<string, Support> = {
  "power-word-fortitude": { kind: "buff", targets: "one", effects: (r) => ({ hpMax: [3, 6, 9][r - 1] }) },
  "renew": { kind: "buff", targets: "one", effects: (_r, dice) => ({ tick: dice ?? "2d6", ticksLeft: 4 }) },
  "divine-spirit": { kind: "buff", targets: "one", effects: () => ({ spiritRegen: 2 }) },
  "power-infusion": { kind: "buff", targets: "one" },
  "prayer-of-healing": { kind: "heal", targets: "many" },
  "lay-on-hands": { kind: "heal", targets: "one", fixed: (l) => 2 * l },
};

export function supportOf(a: Ability): Support | null {
  if (BY_ID[a.id]) return BY_ID[a.id];
  const t = a.text;
  if (/^You regain \*\*/i.test(t)) return { kind: "heal", targets: "self" };
  if (/creature you can see regains/i.test(t)) return { kind: "heal", targets: "one" };
  if (/creature you can see gains temporary hit points/i.test(t)) return { kind: "temp", targets: "one" };
  return null;
}

/** The most a dice expression can show ("3d8 + 3" -> 27). Words after the dice are ignored; "per Combo Point" counts 5. */
export function maxOfDice(dice: string): number {
  const expr = (dice.match(/^[\dd+\s-]+/i)?.[0] ?? "").trim().replace(/[+-]\s*$/, "").trim();
  if (!/\d*d\d+/.test(expr)) return 0;
  const full = /per Combo Point/i.test(dice) ? expr.replace(/^(\d*)d/, (_m, n) => `${Number(n || 1) * 5}d`) : expr;
  try { return Math.max(0, roll(full, () => 0.999999).total); } catch { return 0; }
}

/**
 * What one cast of a support ability may do when it lands, so the server can check what a client sends:
 * the ability as the caster knows it, and the most it can heal or shield (null for a buff, whose effects come
 * from the ability itself). Null when the caster doesn't know it or it isn't a heal or a buff.
 */
export function supportCast(sheet: Sheet, level: number, abilityId: string): { known: KnownAbility; support: Support; max: number | null } | null {
  const known = sheet.abilities.find((k) => k.ability.id === abilityId);
  const support = known ? supportOf(known.ability) : null;
  if (!known || !support) return null;
  if (support.kind === "buff") return { known, support, max: null };
  // Gear "of Healing" adds to each healing roll (the combat page adds it to the dice too).
  const max = support.fixed ? support.fixed(level) : maxOfDice(known.dice ?? "") + (support.kind === "heal" ? sheet.healBonus : 0);
  return { known, support, max };
}
