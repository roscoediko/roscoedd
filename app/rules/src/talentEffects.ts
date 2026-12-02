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
  /** Wand Specialization: bonus to wand damage (rank 2: your casting modifier, set in derive). */
  wandDamage?: number;
  wandBonus?: number;
  wandAddsMod?: boolean;
  /** Extra AC while an armor spell is active (Arcane Resilience, Frost Warding). */
  armorSpellAc: number;
  /** Abilities that lose Cooldown, or change action (Improved Corruption). */
  noCooldown: string[];
  actionOverride: Record<string, string>;
  /** Mana cost changes by spell school ("Frost": −1, min 1). */
  schoolCost: Record<string, number>;
  /** Spiritual Flow from a talent (Arcane Meditation 1), full regen (rank 2), and regen changes (Demonic Embrace −1). */
  flow: boolean;
  regenDelta: number;
  /** Warlock: Life Tap bonus Mana, Healthstone extra dice, Health Funnel multiplier, free summons. */
  lifeTapBonus: number;
  healthstoneDice: number;
  funnelMultiplier: number;
  freeSummon: boolean;
  /** Companion: +HP, +damage, and extra dice per companion id. */
  companionHp: number;
  companionDamage: number;
  companionExtraDie: Record<string, number>;
  bloodPactBonus: number;
  /** Hunter: ranged damage and attack, pet AC, cost changes by technique type (Shot, Sting). */
  rangedDamage: number;
  rangedAttack: number;
  companionAc: number;
  typeCost: Record<string, number>;
  /** Druid: shifting is free; Furor's Rage/Energy on shifting. */
  freeShift: boolean;
  furor: boolean;
}

const blank = (): TalentEffects => ({
  hpPerLevel: 0, ac: 0, acVsMelee: 0, initiative: 0, meleeAttack: 0, maxResource: 0,
  damageTwoHanded: 0, damageOneHanded: 0, damageAll: 0, cost: {}, bonusActionSpellCost: 0, extraUses: {}, diceBonus: {},
  rageGain: { charge: 2, bloodrage: 3, revenge: 1 }, ownLimit: {}, stanceKeep: 2, angerManagement: false,
  relentlessStrikes: false, openerBonusCombo: 0, meditationFull: false, restfulRegen: 0, innerFireAc: 0,
  armorSpellAc: 0, noCooldown: [], actionOverride: {}, schoolCost: {}, flow: false, regenDelta: 0,
  lifeTapBonus: 0, healthstoneDice: 0, funnelMultiplier: 2, freeSummon: false,
  companionHp: 0, companionDamage: 0, companionExtraDie: {}, bloodPactBonus: 0,
  rangedDamage: 0, rangedAttack: 0, companionAc: 0, typeCost: {}, freeShift: false, furor: false,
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
  "wand-specialization": (e, r) => { if (r >= 2) e.wandAddsMod = true; else e.wandDamage = 1; },
  // Mage
  "arcane-mind": (e, r) => { e.maxResource += 3 * r; },
  "arcane-resilience": (e) => { e.armorSpellAc += 1; },
  "frost-warding": (e) => { e.armorSpellAc += 1; },
  "arcane-meditation": (e, r) => { e.flow = true; if (r >= 2) e.meditationFull = true; },
  "improved-arcane-explosion": cheaper(["arcane-explosion"], 1, 1),
  "improved-fireball": (e, r) => { if (r >= 2) cheaper(["fireball"], 1, 1)(e, 1, {} as Character, 0); },
  "improved-frostbolt": (e, r) => { if (r >= 2) cheaper(["frostbolt"], 1, 1)(e, 1, {} as Character, 0); },
  "frost-channeling": (e) => { e.schoolCost["Frost"] = -1; },
  "improved-fire-blast": (e) => { e.noCooldown.push("fire-blast"); },
  "improved-frost-nova": (e) => { e.noCooldown.push("frost-nova"); },
  // Warlock
  "fel-intellect": (e) => { e.maxResource += 3; },
  "demonic-embrace": (e) => { e.hpPerLevel += 1; e.regenDelta -= 1; },
  "improved-life-tap": (e, r) => { e.lifeTapBonus = r; },
  "improved-healthstone": (e, r) => { e.healthstoneDice = r; },
  "improved-health-funnel": (e) => { e.funnelMultiplier = 3; },
  "master-summoner": (e) => { e.freeSummon = true; },
  "fel-stamina": (e, _r, c) => { e.companionHp += c.level; },
  "unholy-power": (e, r) => { e.companionDamage += r; },
  "improved-imp": (e, r) => { e.companionExtraDie["imp-flat"] = r; e.bloodPactBonus = r; },
  "improved-firebolt": (e) => { e.companionExtraDie["imp"] = 1; },
  "improved-lash-of-pain": (e) => { e.companionExtraDie["succubus"] = 1; },
  "improved-succubus": (e) => { e.companionExtraDie["succubus-flat"] = 2; },
  "improved-corruption": (e) => { e.actionOverride["corruption"] = "Bonus Action"; },
  // Hunter (class-specific ids where another class shares the name)
  "hunter:thick-hide": (e) => { e.companionAc += 1; },
  "hunter:lightning-reflexes": () => {}, // Agility, applied to the scores
  "hunter:ferocity": () => {}, // pet critical range: at the table
  "endurance-training": (e, r, c) => { e.companionHp += r * c.level; },
  "unleashed-fury": (e, r) => { e.companionDamage += r; },
  "efficiency": (e) => { e.typeCost["Shot"] = -1; e.typeCost["Sting"] = -1; },
  "improved-arcane-shot": (e) => { e.noCooldown.push("arcane-shot"); },
  "ranged-weapon-specialization": (e, r) => { e.rangedDamage += r; },
  "survivalist": (e) => { e.hpPerLevel += 1; },
  "surefooted": (e) => { e.meleeAttack += 1; e.rangedAttack += 1; },
  // Druid
  "druid:thick-hide": () => {}, // +1 AC in forms, applied in derive
  "druid:ferocity": (e) => { cheaper(["maul", "swipe", "claw", "rake"], 1, 0)(e, 1, {} as Character, 0); },
  "improved-shred": cheaper(["shred"], 2, 0),
  "natural-shapeshifter": (e) => { e.freeShift = true; },
  "furor": (e) => { e.furor = true; },
  "moonglow": cheaper(["wrath", "starfire", "moonfire", "insect-swarm", "hurricane", "entangling-roots", "faerie-fire"], 1, 1),
  "improved-wrath": cheaper(["wrath"], 1, 1),
  "tranquil-spirit": cheaper(["healing-touch", "tranquility"], 1, 1),
  "reflection": (e, r) => { e.flow = true; if (r >= 2) e.meditationFull = true; },
  "improved-healing-touch": (e, r) => { e.diceBonus["healing-touch"] = 2 * r; },
  "improved-rejuvenation": (e, r) => { e.diceBonus["rejuvenation"] = r; },
};

/** Which talents the app applies by itself (the rest are applied at the table). */
export const AUTOMATED_TALENTS = new Set(
  Object.keys(RULES).filter((k) => !["improved-sunder-armor", "improved-eviscerate", "hunter:ferocity"].includes(k)).map((k) => k.replace(/^\w+:/, "")),
);

export function talentEffects(c: Character, pb: number): TalentEffects {
  const e = blank();
  for (const [id, rank] of Object.entries(c.talents ?? {})) if (rank > 0) (RULES[`${c.classId}:${id}`] ?? RULES[id])?.(e, rank, c, pb);
  return e;
}
