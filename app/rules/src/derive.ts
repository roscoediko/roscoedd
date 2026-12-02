// Derived character sheet: everything computed from a character's choices and the game data.
// Nothing here is stored; when a rule changes in the chapters, every sheet follows.

import { classRules, type Tracker } from "./classes";
import { ARMOR_SPELLS } from "./armorSpells";
import { companionSheet, type CompanionSheet } from "./companions";
import { talentEffects, type TalentEffects } from "./talentEffects";
import { findTalent, talentAbility } from "./talents";
import { ABILITY_IDS, type Ability, type AbilityId, type Character, type GameData, type Scores } from "./types";

export const modifier = (score: number) => Math.floor((score - 10) / 2);

export interface KnownAbility {
  ability: Ability;
  rank: number; // 1-3
  cost: number | null;
  dice: string | null;
  maxUses: number | null; // per-rest abilities
  /** Makes a weapon attack: the app asks "hit or miss?". */
  attack: boolean;
  /** Makes a spell attack (Fireball, Shadow Bolt, Smite): rolled with your spell attack bonus. */
  spellAttack: boolean;
  /** Combo Points it gives, and whether only on a hit. */
  combo: { amount: number; onHit: boolean } | null;
}

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3 };

/** Read "On a hit, ... you gain 1 Combo Point" / "Hit or miss, you gain 2" / "Either way..." from the rule text. */
export function comboRule(text: string): KnownAbility["combo"] {
  for (const sentence of text.split(/(?<=\.)\s+/)) {
    const m = sentence.match(/you gain (\d+|one|two|three) (?:extra )?Combo Points?/i);
    if (!m) continue;
    const amount = Number(m[1]) || WORDS[m[1].toLowerCase()];
    return { amount, onHit: /on a hit/i.test(sentence) && !/hit or miss|either way/i.test(sentence) };
  }
  return null;
}

export const isAttack = (text: string) => /\bmake (?:a|one) (?:melee |ranged )?weapon attack/i.test(text);

export interface AcPart { label: string; value: number }

export interface Sheet {
  scores: Scores;
  mods: Scores;
  proficiencyBonus: number;
  hpMax: number;
  hitDie: number;
  hitDiceMax: number;
  ac: number;
  acParts: AcPart[];
  saves: Record<AbilityId, { bonus: number; proficient: boolean }>;
  skills: { name: string; ability: AbilityId; bonus: number; proficient: boolean; expertise: boolean }[];
  initiative: number;
  resource: { kind: string; name: string; max: number };
  dc: number;
  spellAttack: number;
  attacks: { name: string; bonus: number; damage: string; properties: string[] }[];
  abilities: KnownAbility[];
  trackers: Tracker[];
  stances: { id: string; name: string; text: string; ac?: number }[];
  talentEffects: TalentEffects;
  companion: (CompanionSheet & { hp: number }) | null;
  /** Empowered Spells: add your casting modifier to one damage roll of your damaging spells. */
  spellDamageBonus: number;
}

export function abilityScores(c: Character): Scores {
  const s = { ...c.baseScores };
  for (const id of ABILITY_IDS) s[id] += c.racialIncreases[id] ?? 0;
  for (const asi of c.asi) {
    if (asi.level > c.level) continue;
    for (const id of ABILITY_IDS) s[id] = Math.min(20, s[id] + (asi.increases[id] ?? 0));
  }
  // Buffs that raise scores (Well Fed: +1 Strength).
  for (const b of c.state?.buffs ?? []) if (b.effects?.str) s.str += b.effects.str;
  // Warrior 20th level, Warlord: Strength and Stamina +4, to a maximum of 24.
  if (c.classId === "warrior" && c.level >= 20) {
    s.str = Math.min(24, s.str + 4);
    s.sta = Math.min(24, s.sta + 4);
  }
  return s;
}

/** Rank (1-3) for an ability at this character level. */
export function rankAt(classId: string, level: number): number {
  const [r2, r3] = classRules(classId).rankLevels;
  return level >= r3 ? 3 : level >= r2 ? 2 : 1;
}

/** Highest non-null value at or below the rank (costs and dice don't always list every rank). */
function atRank<T>(values: (T | null)[] | undefined, rank: number): T | null {
  if (!values) return null;
  for (let i = Math.min(rank, values.length) - 1; i >= 0; i--) if (values[i] != null) return values[i];
  return null;
}

const ABILITY_WORDS: Record<string, AbilityId> = { strength: "str", agility: "agi", stamina: "sta", intellect: "int", spirit: "spi", presence: "pre" };

/**
 * Put the ability modifier into the dice the way the rule text says: "**3d8** + your Spirit modifier" rolls
 * 3d8 + 3, and "4 + your Strength modifier" becomes "4 + 3".
 */
export function withModifiers(dice: string | null, text: string, mods: Scores): string | null {
  if (!dice) return dice;
  const word = /(?:your )?(Strength|Agility|Stamina|Intellect|Spirit|Presence) modifier/i;
  const inDice = dice.match(word);
  if (inDice) return dice.replace(word, String(mods[ABILITY_WORDS[inDice[1].toLowerCase()]])).replace(/\+ -/g, "- ");
  const after = text.match(/\*\*[^*]+\*\*\s*\+\s*your (Strength|Agility|Stamina|Intellect|Spirit|Presence) modifier/i);
  if (after && /d\d/.test(dice)) {
    const m = mods[ABILITY_WORDS[after[1].toLowerCase()]];
    return m ? `${dice} ${m > 0 ? "+" : "-"} ${Math.abs(m)}` : dice;
  }
  return dice;
}

export function knownAbilities(c: Character, data: GameData, fx?: TalentEffects): KnownAbility[] {
  const cls = data.classes[c.classId];
  const mods = Object.fromEntries(ABILITY_IDS.map((id) => [id, modifier(abilityScores(c)[id])])) as Scores;
  const rank = rankAt(c.classId, c.level);
  const e = fx ?? talentEffects(c, data.rules.proficiencyBonus[String(c.level)]);
  // Talents that give a new ability (Mortal Strike, Hemorrhage, Shadowform...).
  const fromTalents = Object.entries(c.talents ?? {})
    .filter(([, r]) => r > 0)
    .map(([id]) => findTalent(cls, id))
    .map((f) => (f ? talentAbility(f.talent, cls) : null))
    .filter((a): a is Ability => !!a);
  return [
    ...cls.abilities
      .filter((a) => a.level != null && a.level <= c.level)
      .filter((a) => !a.races || a.races.includes(c.race))
      .filter((a) => !/-stance$/.test(a.id)), // stances are the stance buttons, not techniques
    ...fromTalents,
  ].map((orig) => {
    // Improved Shield Wall and similar: the ability gets its own limit instead of a shared one.
    let a = e.ownLimit[orig.id] ? { ...orig, sharedLimit: undefined, perRest: e.ownLimit[orig.id] } : orig;
    if (e.noCooldown.includes(a.id)) a = { ...a, cooldown: false };
    if (e.actionOverride[a.id]) a = { ...a, action: e.actionOverride[a.id] };
    let cost = a.cost ? atRank(a.cost.byRank, rank) : null;
    if (cost != null && e.cost[a.id]) cost = Math.max(e.cost[a.id].min, cost + e.cost[a.id].delta);
    if (cost != null && e.bonusActionSpellCost && a.kind === "spell" && a.action === "Bonus Action") cost = Math.max(1, cost - e.bonusActionSpellCost);
    if (cost != null && cost > 0 && a.school && e.schoolCost[a.school]) cost = Math.max(1, cost + e.schoolCost[a.school]);
    let dice = withModifiers(atRank(a.ranks, rank), a.text, mods);
    if (dice && e.diceBonus[a.id]) dice = `${dice} + ${e.diceBonus[a.id]}`;
    return {
      ability: a,
      rank,
      cost,
      dice,
      maxUses: a.perRest && !a.sharedLimit ? 1 + (e.extraUses[a.id] ?? 0) : null,
      attack: isAttack(a.text),
      spellAttack: /\bmake an? (?:ranged |melee )?spell attack/i.test(a.text),
      combo: a.kind === "technique" && a.type !== "Finisher" ? comboRule(a.text) : null,
    };
  });
}

export function derive(c: Character, data: GameData): Sheet {
  const cls = data.classes[c.classId];
  const rules = classRules(c.classId);
  const scores = abilityScores(c);
  const mods = Object.fromEntries(ABILITY_IDS.map((id) => [id, modifier(scores[id])])) as Scores;
  const pb = data.rules.proficiencyBonus[String(c.level)];
  const fx = talentEffects(c, pb);

  // Hit points: full hit die + Stamina at 1st, then half the die + 1 + Stamina per level (minimum 1 per level).
  const perLevel = Math.max(1, cls.hitDie / 2 + 1 + mods.sta);
  const buffs = c.state?.buffs ?? [];
  const hpMax = Math.max(1, cls.hitDie + mods.sta) + perLevel * (c.level - 1) + (buffs.some((b) => b.effects?.hpMaxPB) ? pb : 0) + fx.hpPerLevel * c.level
    + buffs.reduce((t, b) => t + (b.effects?.hpMax ?? 0), 0)
    // Imp's Blood Pact: +PB + 1 maximum HP for the warlock while the Imp is out (allies get it as a buff).
    + (c.classId === "warlock" && c.state?.companion?.id === "imp" && !buffs.some((b) => b.id === "blood-pact") ? pb + 1 + fx.bloodPactBonus : 0);

  // Armor Class.
  const acParts: AcPart[] = [];
  const armor = c.equipment.armor ? data.items.armor.find((a) => a.id === c.equipment.armor) : undefined;
  // Armor spells (Inner Fire, Frost/Ice/Mage Armor, Demon Skin/Armor) replace your base AC while unarmored.
  const armorSpell = c.state.conditions.map((id) => ({ id, spell: ARMOR_SPELLS[id] })).find((x) => x.spell && x.spell.classId === c.classId);
  if (armorSpell && (!armor || armor.type === "Cloth")) {
    acParts.push({ label: armorSpell.spell.name, value: armorSpell.spell.base(c.level) + (armorSpell.id === "inner-fire" ? fx.innerFireAc : 0) + fx.armorSpellAc });
    acParts.push({ label: "Agility", value: mods.agi });
  } else if (armor && armor.baseAc != null) {
    acParts.push({ label: armor.name, value: armor.baseAc });
    if (armor.addAgi) acParts.push({ label: "Agility", value: armor.agiMax != null ? Math.min(armor.agiMax, mods.agi) : mods.agi });
  } else {
    acParts.push({ label: "Unarmored", value: 10 });
    acParts.push({ label: "Agility", value: mods.agi });
  }
  if (c.equipment.shield) acParts.push({ label: "Shield", value: 2 });
  if (c.equipment.quality?.chest) acParts.push({ label: "Armor quality", value: c.equipment.quality.chest });
  const stance = rules.stances?.(c.level).find((s) => s.id === c.state.stance);
  if (stance?.ac) acParts.push({ label: stance.name, value: stance.ac });
  if (fx.ac) acParts.push({ label: "Talents", value: fx.ac });
  const ac = acParts.reduce((t, p) => t + p.value, 0);

  const saves = Object.fromEntries(
    ABILITY_IDS.map((id) => {
      const proficient = cls.saves.includes(id);
      return [id, { proficient, bonus: mods[id] + (proficient ? pb : 0) }];
    }),
  ) as Sheet["saves"];

  const skills = data.rules.abilities.flatMap((ab) =>
    ab.skills.map((name) => {
      const proficient = c.skills.includes(name);
      const expertise = c.expertise.includes(name);
      return { name, ability: ab.id, proficient, expertise, bonus: mods[ab.id] + (expertise ? 2 * pb : proficient ? pb : 0) };
    }),
  );

  // Weapon attacks: Strength for melee, Agility for ranged, the better of the two for Finesse.
  const weaponBonus = c.equipment.quality?.weapon ?? 0;
  const attackBuff = buffs.reduce((t, b) => t + (b.effects?.attack ?? 0), 0);
  const attacks = (["mainHand", "offHand", "ranged"] as const)
    .map((slot) => ({ slot, w: data.items.weapons.find((x) => x.id === c.equipment[slot]) }))
    .filter((x): x is { slot: "mainHand" | "offHand" | "ranged"; w: NonNullable<typeof x.w> } => !!x.w)
    .map(({ slot, w }) => {
      const finesse = w.properties.some((p) => p.startsWith("Finesse"));
      const ranged = w.category.toLowerCase().includes("ranged");
      const ab = ranged ? mods.agi : finesse ? Math.max(mods.str, mods.agi) : mods.str;
      const [dice, ...type] = w.damage.split(" ");
      // Off-hand (two-weapon) attacks don't add a positive ability modifier to damage, unless Dual Wield Specialization.
      const dws = c.talents?.["dual-wield-specialization"] ?? 0;
      const twoHanded = w.properties.some((p) => /two-handed/i.test(p));
      const talentDmg = ranged ? 0 : fx.damageAll + (twoHanded ? fx.damageTwoHanded : fx.damageOneHanded);
      const innerFire = c.state?.conditions.includes("inner-fire") && !ranged ? 1 : 0;
      const bonus = (slot === "offHand" ? (dws >= 1 ? ab : Math.min(0, ab)) + (dws >= 2 ? 1 : 0) : ab) + weaponBonus + talentDmg + innerFire;
      return {
        name: slot === "offHand" ? `${w.name} (off hand)` : w.name,
        bonus: ab + pb + weaponBonus + attackBuff + (ranged ? 0 : fx.meleeAttack),
        damage: `${dice}${bonus ? (bonus > 0 ? ` + ${bonus}` : ` - ${-bonus}`) : ""} ${type.join(" ")}`.trim(),
        properties: w.properties,
      };
    });

  // Wands (Wand Training): spell attack with your casting ability, no Mana.
  const wand = data.items.wands.find((w) => w.id === c.equipment.ranged);
  if (wand) {
    const m = mods[rules.castingAbility];
    const extra = fx.wandAddsMod ? m : fx.wandDamage ?? 0;
    attacks.push({ name: wand.name, bonus: pb + m + (fx.wandBonus ?? 0), damage: wand.damage.replace(/^(\d+d\d+)/, `$1${extra ? ` + ${extra}` : ""}`), properties: [`Range ${wand.range}`, "Wand"] });
  }

  const usedTrackers = rules.trackers(c);

  // Companion (demon or pet).
  const compDef = c.state?.companion ? cls.companions?.find((d) => d.id === c.state.companion!.id) : undefined;
  const rank = rankAt(c.classId, c.level);
  const companion: (CompanionSheet & { hp: number }) | null = compDef
    ? {
        ...companionSheet(compDef, c.level, pb, rank, c.classId === "warlock" ? pb + mods.int : pb + mods.agi, {
          hp: (c.classId === "warlock" && c.level >= 20 ? c.level : 0) + fx.companionHp,
          dice: c.classId === "warlock" && c.level >= 20 ? "1d8" : undefined,
          flat: fx.companionDamage + (fx.companionExtraDie[`${compDef.id}-flat`] ?? 0),
          extraDie: fx.companionExtraDie[compDef.id] ?? 0,
        }),
        hp: c.state.companion!.hp,
      }
    : null;
  return {
    scores,
    mods,
    proficiencyBonus: pb,
    hpMax,
    hitDie: cls.hitDie,
    hitDiceMax: c.level,
    ac,
    acParts,
    saves,
    skills,
    initiative: mods.agi + fx.initiative,
    resource: {
      kind: rules.resource,
      name: rules.resourceName,
      max: rules.maxResource(c, cls, (a) => mods[a], (a) => scores[a]) + fx.maxResource,
    },
    dc: 8 + pb + mods[rules.castingAbility],
    spellAttack: pb + mods[rules.castingAbility],
    attacks,
    abilities: knownAbilities(c, data, fx),
    talentEffects: fx,
    companion,
    spellDamageBonus: cls.features.some((f) => f.id === "empowered-spells") ? mods[rules.castingAbility] : 0,
    trackers: usedTrackers,
    stances: rules.stances?.(c.level) ?? [],
  };
}
