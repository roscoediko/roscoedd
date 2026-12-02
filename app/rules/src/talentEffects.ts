// What talents change on the sheet and combat page, hand-written from the talent text (Chapter 4).
// Talents not listed here still show their full rule text; the table applies them.

import type { Character } from "./types";

export interface TalentEffects {
  hpPerLevel: number;
  ac: number;
  acVsMelee: number;
  initiative: number;
  meleeAttack: number;
  maxResource: number;
  /** Extra damage on weapon hits, by kind of weapon. */
  damageTwoHanded: number;
  damageOneHanded: number;
  damageAll: number;
  /** Ability id -> change to its cost (negative is cheaper), with a floor. */
  cost: Record<string, { delta: number; min: number }>;
  /** Bonus-action spells cost this much less (minimum 1). */
  bonusActionSpellCost: number;
  /** Ability id -> extra uses between rests. */
  extraUses: Record<string, number>;
  /** Ability id -> flat bonus added to its dice. */
  diceBonus: Record<string, number>;
  /** Ability id -> extra Rage it gives when used. */
  rageGain: Record<string, number>;
  /** Abilities taken out of a shared limit (Improved Shield Wall). */
  ownLimit: Record<string, "short" | "long">;
  /** Rage kept when changing stance (2 normally). */
  stanceKeep: number;
  angerManagement: boolean;
  relentlessStrikes: boolean;
  openerBonusCombo: number;
  meditationFull: boolean;
  /** Meditation rank 1: extra Mana from Spirit Regeneration on turns you spent none. */
  restfulRegen: number;
  innerFireAc: number;
}

const blank = (): TalentEffects => ({
  hpPerLevel: 0, ac: 0, acVsMelee: 0, initiative: 0, meleeAttack: 0, maxResource: 0,
  damageTwoHanded: 0, damageOneHanded: 0, damageAll: 0, cost: {}, bonusActionSpellCost: 0, extraUses: {}, diceBonus: {},
  rageGain: { charge: 2, bloodrage: 3, revenge: 1 }, ownLimit: {}, stanceKeep: 2, angerManagement: false,
  relentlessStrikes: false, openerBonusCombo: 0, meditationFull: false, restfulRegen: 0, innerFireAc: 0,
});

type Rule = (e: TalentEffects, rank: number, c: Character, pb: number) => void;
const cheaper = (ids: string[], per: number, min: number): Rule => (e, r) => {
  for (const id of ids) e.cost[id] = { delta: (e.cost[id]?.delta ?? 0) - per * r, min };
};

const RULES: Record<string, Rule> = {
  // Warrior
  "deflection": (e) => { e.acVsMelee += 1; },
  "toughness": (e, r) => { e.hpPerLevel += r; },
  "anticipation": (e, _r, _c, pb) => { e.initiative += pb; },
  "improved-heroic-strike": (e, r) => { e.diceBonus["heroic-strike"] = r; },
  "improved-thunder-clap": cheaper(["thunder-clap"], 1, 1),
  "improved-shield-block": (e) => { e.cost["shield-block"] = { delta: -99, min: 0 }; },
  "improved-execute": (e) => { e.cost["execute"] = { delta: -1, min: 1 }; },
  "improved-sunder-armor": () => {},
  "improved-charge": (e, r) => { e.rageGain.charge += r; },
  "improved-bloodrage": (e, r) => { e.rageGain.bloodrage += r; },
  "improved-berserker-rage": (e, r) => { e.rageGain["berserker-rage"] = (e.rageGain["berserker-rage"] ?? 0) + 2 * r; },
  "improved-revenge": (e, r) => { e.diceBonus["revenge"] = 2 * r; },
  "tactical-mastery": (e, r) => { e.stanceKeep = 2 + 2 * r; },
  "anger-management": (e) => { e.angerManagement = true; },
  "two-handed-weapon-specialization": (e, r) => { e.damageTwoHanded += r; },
  "one-handed-weapon-specialization": (e, r) => { e.damageOneHanded += r; },
  "improved-shield-wall": (e) => { e.ownLimit["shield-wall"] = "short"; },
  // Rogue
  "lightning-reflexes": (e, _r, c) => { if (!c.equipment.armor || /leather|robe|padded/i.test(c.equipment.armor)) e.ac += 1; },
  "precision": (e) => { e.meleeAttack += 1; },
  "vigor": (e) => { e.maxResource += 2; },
  "improved-sinister-strike": cheaper(["sinister-strike"], 1, 2),
  "dirty-deeds": cheaper(["cheap-shot", "garrote"], 1, 0),
  "elusiveness": (e) => { e.extraUses["vanish"] = 1; },
  "improved-eviscerate": () => {},
  "aggression": (e, r) => { e.diceBonus["sinister-strike"] = (e.diceBonus["sinister-strike"] ?? 0) + 2 * r; e.diceBonus["eviscerate"] = (e.diceBonus["eviscerate"] ?? 0) + 2 * r; },
  "serrated-blades": (e, r) => { e.damageAll += r; },
  "relentless-strikes": (e) => { e.relentlessStrikes = true; },
  "initiative": (e) => { e.openerBonusCombo += 1; },
  "opportunity": (e, r) => { for (const id of ["backstab", "ambush", "garrote"]) e.diceBonus[id] = (e.diceBonus[id] ?? 0) + 2 * r; },
  // Priest
  "improved-healing": cheaper(["lesser-heal", "heal", "greater-heal"], 1, 1),
  "mental-agility": (e) => { e.bonusActionSpellCost = 1; },
  "mental-strength": (e, r) => { e.maxResource += 3 * r; },
  "improved-inner-fire": (e) => { e.innerFireAc += 1; },
  "meditation": (e, r) => { e.restfulRegen = 1; if (r >= 2) e.meditationFull = true; },
  "improved-mind-blast": cheaper(["mind-blast"], 1, 1),
  "improved-prayer-of-healing": cheaper(["prayer-of-healing"], 3, 1),
  "improved-psychic-scream": (e) => { e.extraUses["psychic-scream"] = 1; },
  "improved-fade": (e) => { e.extraUses["fade"] = 1; },
};

/** Which talents the app applies by itself (the rest are applied at the table). */
export const AUTOMATED_TALENTS = new Set(Object.keys(RULES).filter((k) => !["improved-sunder-armor", "improved-eviscerate"].includes(k)));

export function talentEffects(c: Character, pb: number): TalentEffects {
  const e = blank();
  for (const [id, rank] of Object.entries(c.talents ?? {})) if (rank > 0) RULES[id]?.(e, rank, c, pb);
  return e;
}
