// Derived character sheet: everything computed from a character's choices and the game data.
// Nothing here is stored; when a rule changes in the chapters, every sheet follows.

import { classRules, type Tracker } from "./classes";
import { ARMOR_SPELLS } from "./armorSpells";
import { companionSheet, type CompanionSheet } from "./companions";
import { formById } from "./forms";
import { hawkBonus } from "./aspects";
import { boonDice, findBoon, weaponExtras } from "./boons";
import { talentEffects, type TalentEffects } from "./talentEffects";
import { gearBonuses, wornGear } from "./gear";
import { findTalent, talentAbility } from "./talents";
import { racialAttackBonus, racialInfo, racialSpecialization, racialTrackers, weaponProficient, type RacialInfo } from "./racial";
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
  attacks: { slot?: string; name: string; bonus: number; damage: string; properties: string[] }[];
  abilities: KnownAbility[];
  trackers: Tracker[];
  stances: { id: string; name: string; text: string; ac?: number }[];
  talentEffects: TalentEffects;
  companion: (CompanionSheet & { hp: number; name?: string }) | null;
  /** The Rage or Energy of a druid form (Bear, Cat), next to Mana. */
  formResource: { kind: "rage" | "energy"; name: string; max: number } | null;
  form: string | null;
  /** +AC against melee only (Deflection, Aspect of the Monkey). */
  acVsMelee: number;
  /** Empowered Spells: add your casting modifier to one damage roll of your damaging spells. */
  spellDamageBonus: number;
  /** Gear "of Healing": added to each healing roll. */
  healBonus: number;
  /** Racial senses, resistances and reminders (Chapter 3). */
  racial: RacialInfo;
}

/** Ability scores. `withGear: false` gives the scores before gear (for the 20 limit on Ability Score Improvements). */
export function abilityScores(c: Character, withGear = true): Scores {
  const s = { ...c.baseScores };
  for (const id of ABILITY_IDS) s[id] += c.racialIncreases[id] ?? 0;
  for (const asi of c.asi) {
    if (asi.level > c.level) continue;
    for (const id of ABILITY_IDS) s[id] = Math.min(20, s[id] + (asi.increases[id] ?? 0));
  }
  if (!withGear) return s;
  // Gear (Chapter 6): at most +2 to each score in total, and up to 22.
  const gear = gearBonuses(c).scores;
  for (const id of ABILITY_IDS) if (gear[id]) s[id] = Math.max(s[id], Math.min(22, s[id] + gear[id]!));
  // Buffs that raise scores (Well Fed: +1 Strength).
  for (const b of c.state?.buffs ?? []) if (b.effects?.str) s.str += b.effects.str;
  // Hunter 20th level, Master Hunter: Agility +2, to a maximum of 22. Druid talent Living Spirit: Spirit +1 per rank (max 22).
  if (c.classId === "hunter" && c.level >= 20) s.agi = Math.min(22, s.agi + 2);
  if (c.talents?.["living-spirit"]) s.spi = Math.min(22, s.spi + c.talents["living-spirit"]);
  if (c.classId === "hunter" && c.talents?.["lightning-reflexes"]) s.agi = Math.min(22, s.agi + c.talents["lightning-reflexes"]);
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
  const e = fx ?? talentEffects(c, data.rules.proficiencyBonus[String(c.level)]);
  // Chapter 2: Mana abilities rank at 5th/11th; Rage and Energy techniques at 9th/15th.
  const rankOf = (a: Ability) => {
    const res = a.cost?.resource;
    const [r2, r3] = res === "rage" || res === "energy" || (!res && a.kind === "technique" && c.classId !== "hunter") ? [9, 15] : [5, 11];
    return c.level >= r3 ? 3 : c.level >= r2 ? 2 : 1;
  };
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
    const rank = rankOf(orig);
    // Improved Shield Wall and similar: the ability gets its own limit instead of a shared one.
    let a = e.ownLimit[orig.id] ? { ...orig, sharedLimit: undefined, perRest: e.ownLimit[orig.id] } : orig;
    if (e.noCooldown.includes(a.id)) a = { ...a, cooldown: false };
    if (e.actionOverride[a.id]) a = { ...a, action: e.actionOverride[a.id] };
    let cost = a.cost ? atRank(a.cost.byRank, rank) : null;
    if (cost != null && e.cost[a.id]) cost = Math.max(e.cost[a.id].min, cost + e.cost[a.id].delta);
    if (cost != null && e.bonusActionSpellCost && a.kind === "spell" && a.action === "Bonus Action") cost = Math.max(1, cost - e.bonusActionSpellCost);
    if (cost != null && cost > 0 && a.school && e.schoolCost[a.school]) cost = Math.max(1, cost + e.schoolCost[a.school]);
    if (cost != null && cost > 0 && a.type && e.typeCost[a.type]) cost = Math.max(1, cost + e.typeCost[a.type]);
    // Warrior 18th level, Commanding Presence: Battle Shout and Demoralizing Shout cost no Rage.
    if (c.classId === "warrior" && c.level >= 18 && (a.id === "battle-shout" || a.id === "demoralizing-shout")) cost = 0;
    let dice = withModifiers(atRank(a.ranks, rank), a.text, mods);
    // Hunter 17th level, Deadly Aim: Hunter's Mark deals 2d8 instead of 1d8.
    if (c.classId === "hunter" && c.level >= 17 && a.id === "hunter-s-mark") dice = "2d8";
    if (a.id === "judgement") {
      const seal = findBoon(c, data, "seal", c.state?.seal);
      const jd = seal?.judgementDice?.[Math.min(rank, seal.judgementDice.length) - 1] ?? null;
      dice = jd ? `${jd}${c.level >= 20 ? " + 2d8" : ""}` : null;
    }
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

  // Hit points: full hit die + Stamina at 1st, then the hit die (or half the die + 1) + Stamina per level (minimum 1 per level).
  // A level with a rolled hit die (Level up) uses the roll; the rest take the average (Chapter 4: "1d10 (or 6)").
  let levelHp = 0;
  for (let L = 2; L <= c.level; L++) levelHp += Math.max(1, (c.hpRolls?.[String(L)] ?? cls.hitDie / 2 + 1) + mods.sta);
  const buffs = c.state?.buffs ?? [];
  const hpMax = Math.max(1, cls.hitDie + mods.sta) + levelHp + (buffs.some((b) => b.effects?.hpMaxPB) ? pb : 0) + fx.hpPerLevel * c.level
    + buffs.reduce((t, b) => t + (b.effects?.hpMax ?? 0), 0)
    // Imp's Blood Pact: +PB + 1 maximum HP for the warlock while the Imp is out (allies get it as a buff).
    + (c.classId === "warlock" && c.state?.companion?.id === "imp" && !buffs.some((b) => b.id === "blood-pact") ? pb + 1 + fx.bloodPactBonus : 0)
    + druidFormHp(c)
    // Warrior 13th level, Veteran: +level hit points.
    + (c.classId === "warrior" && c.level >= 13 ? c.level : 0)
    // Enchanting: Chest Health.
    + gearBonuses(c).hpMax
    // Tauren Endurance (Chapter 3): +1 hit point, and +1 more at every level.
    + (c.race === "tauren" ? c.level : 0);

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
  // Night elf Quickness (Chapter 3): +1 AC while not wearing heavy armor.
  if (c.race === "night-elf" && armor?.type !== "Heavy") acParts.push({ label: "Quickness", value: 1 });
  if (c.equipment.quality?.chest) acParts.push({ label: "Armor quality", value: c.equipment.quality.chest });
  const gear = gearBonuses(c);
  if (gear.ac) acParts.push({ label: "Gear", value: gear.ac });
  const stance = rules.stances?.(c.level).find((s) => s.id === c.state.stance);
  if (stance?.ac) acParts.push({ label: stance.name, value: stance.ac });
  if (fx.ac) acParts.push({ label: "Talents", value: fx.ac });
  if (gear.broken.ac) acParts.push({ label: "Broken gear", value: -1 });
  const buffAc = (c.state?.buffs ?? []).reduce((t, b) => t + (b.effects?.ac ?? 0), 0);
  if (buffAc) acParts.push({ label: "Buffs", value: buffAc });
  // Druid forms: a form AC (or your normal AC plus a bonus, if higher), plus magic armor bonuses and form talents.
  const form = c.classId === "druid" ? formById(c.state?.form) : undefined;
  if (form) {
    const quality = c.equipment.quality?.chest ?? 0;
    const normal = acParts.reduce((t, p) => t + p.value, 0) - quality - gear.ac;
    const base = form.ac(c.level, normal);
    acParts.length = 0;
    acParts.push({ label: form.name, value: base });
    if (quality) acParts.push({ label: "Armor quality", value: quality });
    if (gear.ac) acParts.push({ label: "Gear", value: gear.ac });
    if (form.id !== "travel" && form.id !== "aquatic" && c.talents?.["thick-hide"]) acParts.push({ label: "Thick Hide", value: 1 });
    if ((form.id === "bear" || form.id === "dire-bear") && c.level >= 20) acParts.push({ label: "Archdruid", value: 1 });
  }
  const ac = acParts.reduce((t, p) => t + p.value, 0);

  const saves = Object.fromEntries(
    ABILITY_IDS.map((id) => {
      const proficient = cls.saves.includes(id);
      return [id, { proficient, bonus: mods[id] + (proficient ? pb : 0) }];
    }),
  ) as Sheet["saves"];

  const skills = data.rules.abilities.flatMap((ab) =>
    ab.skills.map((name) => {
      // Tauren Cultivation (Chapter 3): proficient in Nature.
      const proficient = c.skills.includes(name) || (c.race === "tauren" && name === "Nature");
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
      // A shaman's imbued weapon can use Spirit for attack and damage.
      const imbued = !ranged && c.classId === "shaman" && !!c.state?.imbue;
      // Finesse (SRD) lets any weapon use the better of Strength and Agility, ranged ones too (throwing knife, dart).
      const ab = finesse ? Math.max(mods.str, mods.agi, imbued ? mods.spi : -99) : ranged ? mods.agi : Math.max(mods.str, imbued ? mods.spi : -99);
      const [dice, ...type] = w.damage.split(" ");
      // Off-hand (two-weapon) attacks don't add a positive ability modifier to damage, unless Dual Wield Specialization.
      const dws = c.talents?.["dual-wield-specialization"] ?? 0;
      const twoHanded = w.properties.some((p) => /two-handed/i.test(p));
      const talentDmg = ranged ? 0 : fx.damageAll + (twoHanded ? fx.damageTwoHanded : fx.damageOneHanded);
      const innerFire = c.state?.conditions.includes("inner-fire") && !ranged ? 1 : 0;
      const magic = weaponBonus + gear.weapon[slot];
      const bonus = (slot === "offHand" ? (dws >= 1 ? ab : Math.min(0, ab)) + (dws >= 2 ? 1 : 0) : ab) + magic + gear.damage[slot] + talentDmg + innerFire;
      // Hunter: Archery (+1 to hit with ranged weapons), Aspect of the Hawk, and ammunition quality.
      const archery = ranged && cls.features.some((f) => f.id === "archery" && f.levels[0] <= c.level) ? 1 : 0;
      const hawk = ranged && c.state?.aspects?.includes("hawk") ? hawkBonus(c.level) : 0;
      const ammo = ranged ? bestAmmo(c, data, w) : undefined;
      const total = bonus + hawk + (ammo?.bonus ?? 0) + (ranged ? fx.rangedDamage : 0);
      const extras = slot === "offHand" ? [] : weaponExtras(c, data, !ranged);
      const crusader = c.state?.seal === "crusader" ? 1 : 0;
      return {
        slot: slot as string,
        name: (() => { const n = wornGear(c).find((g) => g.slot === slot)?.item.name ?? w.name; return slot === "offHand" ? `${n} (off hand)` : n; })(),
        // Proficiency only with weapons your class or race knows (Chapter 4 tables; Chapter 3 specializations).
        bonus: ab + (weaponProficient(c, w) ? pb : 0) + magic + attackBuff + crusader - gear.broken.attack[slot as "mainHand"] + (ranged ? archery + fx.rangedAttack : fx.meleeAttack)
          // Dwarf Gun Specialization (Chapter 3): +1 to attack rolls with firearms.
          + racialAttackBonus(c, w),
        damage: `${dice}${total ? (total > 0 ? ` + ${total}` : ` - ${-total}`) : ""} ${type.join(" ")}${extras.map((x) => ` + ${x}`).join("")}`.trim(),
        properties: [
          ...w.properties,
          ...(ammo ? [`${ammo.name} (${ammo.qty})`] : []),
          ...(weaponProficient(c, w) ? [] : ["Not proficient"]),
          ...(racialSpecialization(c.race, w) && c.race !== "dwarf" ? ["Reroll 1s on damage"] : []),
        ],
      };
    });
  // In Bear or Cat Form your claws replace your weapons (1d8, Strength, Agility or Spirit: the best).
  if (form?.resource) {
    attacks.length = 0;
    const ab = Math.max(mods.str, mods.agi, mods.spi);
    const clawDmg = ab + weaponBonus + (c.talents?.["natural-weapons"] ?? 0) + (c.talents?.["predatory-strikes"] ?? 0);
    attacks.push({ slot: "mainHand", name: "Claws", bonus: ab + pb + weaponBonus + attackBuff, damage: `1d8 + ${clawDmg} slashing`, properties: form.resource === "rage" ? ["Mastery: Sap"] : [] });
    if (form.resource === "energy") attacks.push({ slot: "offHand", name: "Claws (extra)", bonus: ab + pb + weaponBonus + attackBuff, damage: `1d8${weaponBonus ? ` + ${weaponBonus}` : ""} slashing`, properties: ["Extra attack, no modifier"] });
  } else if (form && form.id === "travel") attacks.length = 0;

  // Wands (Wand Training): spell attack with your casting ability, no Mana.
  const wand = data.items.wands.find((w) => w.id === c.equipment.ranged);
  if (wand) {
    const m = mods[rules.castingAbility];
    const extra = fx.wandAddsMod ? m : fx.wandDamage ?? 0;
    attacks.push({ slot: "wand", name: wand.name, bonus: pb + m + (fx.wandBonus ?? 0), damage: wand.damage.replace(/^(\d+d\d+)/, `$1${extra ? ` + ${extra}` : ""}`), properties: [`Range ${wand.range}`, "Wand"] });
  }

  const usedTrackers = [...rules.trackers(c), ...racialTrackers(c, pb)];

  // Companion (demon or pet).
  const compDef = c.state?.companion ? cls.companions?.find((d) => d.id === c.state.companion!.id) : undefined;
  const rank = rankAt(c.classId, c.level);
  const companion: (CompanionSheet & { hp: number; name?: string }) | null = compDef
    ? {
        ...companionSheet(compDef, c.level, pb, rank, c.classId === "warlock" ? pb + mods.int : pb + mods.agi, {
          // Lord of Demons (Warlock 20) and Pack Leader (Hunter 18): +level HP and +1d8 damage.
          hp: ((c.classId === "warlock" && c.level >= 20) || (c.classId === "hunter" && c.level >= 18) ? c.level : 0) + fx.companionHp,
          dice: (c.classId === "warlock" && c.level >= 20) || (c.classId === "hunter" && c.level >= 18) ? "1d8" : undefined,
          flat: fx.companionDamage + (fx.companionExtraDie[`${compDef.id}-flat`] ?? 0) + (c.state?.aspects?.includes("beast") ? 1 : 0)
            // Orc Command (Chapter 3): +1 damage for creatures under your control.
            + (c.race === "orc" ? 1 : 0),
          extraDie: fx.companionExtraDie[compDef.id] ?? 0,
          ac: fx.companionAc,
        }),
        hp: c.state.companion!.hp,
        name: c.state.companion!.name,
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
    initiative: mods.agi + fx.initiative + (c.race === "goblin" ? 1 : 0), // Time Is Money
    resource: {
      kind: rules.resource,
      name: rules.resourceName,
      max: rules.maxResource(c, cls, (a) => mods[a], (a) => scores[a]) + fx.maxResource
        // Gnome Expansive Mind (Chapter 3): Mana maximum + proficiency bonus.
        + (c.race === "gnome" && rules.resource === "mana" ? pb : 0),
    },
    dc: 8 + pb + mods[rules.castingAbility],
    spellAttack: pb + mods[rules.castingAbility],
    attacks,
    abilities: knownAbilities(c, data, fx),
    talentEffects: fx,
    companion,
    formResource: form?.resource ? { kind: form.resource, name: form.resource === "rage" ? "Rage" : "Energy", max: 10 } : null,
    form: form?.id ?? null,
    acVsMelee: fx.acVsMelee + (c.state?.aspects?.includes("monkey") ? 1 : 0),
    spellDamageBonus: (cls.features.some((f) => f.id === "empowered-spells") ? mods[rules.castingAbility] : 0) + gear.spell,
    healBonus: gear.heal,
    trackers: usedTrackers,
    racial: racialInfo(c, pb, mods),
    stances: rules.stances?.(c.level) ?? [],
  };
}

/** Extra hit points in a druid form: Cat 2 × level, Bear 3 × level, Dire Bear 4 × level (Archdruid and Heart of the Wild add more). */
function druidFormHp(c: Character): number {
  if (c.classId !== "druid") return 0;
  const form = formById(c.state?.form);
  if (!form) return 0;
  const bear = form.id === "bear" || form.id === "dire-bear";
  return form.hpPerLevel * c.level + (bear && c.level >= 20 ? c.level : 0) + (bear ? (c.talents?.["heart-of-the-wild"] ?? 0) * c.level : 0);
}

/** The best ammunition in the bags for this weapon (arrows for bows and crossbows, bullets for guns), usable at your level. */
export function bestAmmo(c: Character, data: GameData, w: { id: string; properties: string[] }) {
  const bullets = w.properties.some((p) => /bullets/i.test(p));
  if (!w.properties.some((p) => /Ammunition/i.test(p))) return undefined;
  return c.inventory
    .map((i) => ({ i, a: (data.items.ammo ?? []).find((x) => `ammo:${x.id}` === i.ref) }))
    .filter((x) => x.a && x.a.kind === (bullets ? "bullet" : "arrow") && x.a.level <= c.level && x.i.qty > 0)
    .sort((x, y) => y.a!.bonus - x.a!.bonus)
    .map((x) => ({ uid: x.i.uid, name: x.a!.name, bonus: x.a!.bonus, qty: x.i.qty, kind: x.a!.kind }))[0];
}
