// Demons and pets (Chapter 4, Companion rules in Chapter 2): stats computed from the owner's level and PB.

import type { CompanionDef } from "./types";

/** "8 × L + 5", "13 + PB", "½PB" evaluated for an owner. */
export function evalFormula(expr: string, level: number, pb: number): number {
  const js = expr
    .replace(/½\s*PB/g, `${Math.floor(pb / 2)}`)
    .replace(/PB/g, `${pb}`)
    .replace(/\bL\b/g, `${level}`)
    .replace(/×/g, "*")
    .replace(/[^\d+*\-() ]/g, "");
  if (!js.trim()) return 0;
  // Only digits and + - * ( ) remain: safe to evaluate.
  // eslint-disable-next-line no-new-func
  return Math.floor(Number(Function(`"use strict"; return (${js});`)()) || 0);
}

export interface CompanionSheet {
  def: CompanionDef;
  ac: number;
  hpMax: number;
  attack: { name: string; bonus: number; damage: string } | null;
}

/**
 * A companion's numbers. `attackBonus` is the owner's (spell attack for demons; PB + Agility for pets).
 * `extraHp`/`extraDice` come from capstones (Lord of Demons: +L HP and +1d8).
 */
export function companionSheet(def: CompanionDef, level: number, pb: number, rank: number, attackBonus: number,
  extra: { hp?: number; dice?: string; flat?: number; extraDie?: number; ac?: number } = {}): CompanionSheet {
  const a = def.attack;
  const plus = (a?.plus ? evalFormula(a.plus, level, pb) : 0) + (extra.flat ?? 0);
  const base = a ? (a.ranks[Math.min(rank, a.ranks.length) - 1] ?? a.ranks[0]) : "";
  const dice = extra.extraDie ? base.replace(/^(\d+)d/, (_m, n) => `${Number(n) + extra.extraDie!}d`) : base;
  return {
    def,
    ac: evalFormula(def.ac, level, pb) + (extra.ac ?? 0),
    hpMax: evalFormula(def.hp, level, pb) + (extra.hp ?? 0),
    attack: a ? {
      name: a.name,
      bonus: attackBonus,
      damage: `${dice}${plus ? ` + ${plus}` : ""}${extra.dice ? ` + ${extra.dice}` : ""} ${a.type.toLowerCase()}`.trim(),
    } : null,
  };
}
