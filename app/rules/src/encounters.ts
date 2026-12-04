// Chapter 10, Monsters of Azeroth: monster families by location, roles that shape Chapter 9's table, and the
// encounter generator (pick a family that lives there, size the fight with the budget, mix the roles).

import { averageToDice, buildMonster, type BestiaryData, type Grade, type MonsterDef } from "./monsters";

export type Role = "brute" | "soldier" | "skirmisher" | "archer" | "caster" | "healer" | "minion" | "leader" | "rare";
export type Difficulty = "easy" | "medium" | "hard" | "deadly";

export interface RosterSpell { name: string; kind: "bolt" | "blast" | "hex" | "heal" | "ward"; school: string | null; condition: string | null }
export interface RosterMember {
  name: string;
  role: Role;
  levels: [number, number];
  type: string;
  /** Narrows the family's locations; empty means anywhere the family lives. */
  where: string[];
  attack: { name: string; type: string; ranged: boolean } | null;
  spells: RosterSpell[];
  features: { name: string; text: string }[];
}
export interface FamilyVariant { name: string; locations: string[]; levels: [number, number] | null; school: string | null }
export interface MonsterFamily {
  id: string;
  name: string;
  flavor: string;
  locations: string[];
  levels: [number, number];
  /** Family ids that can join its fights. */
  allies: string[];
  variants: FamilyVariant[];
  members: RosterMember[];
  hooks: string[];
}
export interface RosterData {
  locations?: { id: string; name: string; text: string }[];
  zones?: { name: string; levels: [number, number]; locations: string[]; families: string[] }[];
  families?: MonsterFamily[];
}

const ROLE_HP: Record<Role, number> = { brute: 1.25, soldier: 0.85, skirmisher: 0.9, archer: 0.85, caster: 0.8, healer: 0.85, minion: 0.5, leader: 1, rare: 1 };
const ROLE_AC: Record<Role, number> = { brute: -1, soldier: 2, skirmisher: 0, archer: 0, caster: -1, healer: 0, minion: -1, leader: 1, rare: 0 };
/** How each role's damage compares with a plain monster's in the simulator (tools/sim/roles_check.py). */
const ROLE_DAMAGE: Record<Role, number> = { brute: 1, soldier: 1, skirmisher: 1, archer: 1.15, caster: 1.5, healer: 0.5, minion: 0.75, leader: 1.1, rare: 1 };
/** Rounded "Counts as" values for Normal monsters of the party's level (Chapter 10's table; the app computes exact ones). */
export const ROLE_WEIGHT: Record<Role, number> = { brute: 1.1, soldier: 1, skirmisher: 1, archer: 1, caster: 1.1, healer: 1, minion: 0.5, leader: 1.25, rare: 2.5 };
export const ROLE_NAMES: Record<Role, string> = {
  brute: "Brute", soldier: "Soldier", skirmisher: "Skirmisher", archer: "Archer", caster: "Caster", healer: "Healer", minion: "Minion", leader: "Leader", rare: "Rare",
};
/**
 * Per character, in plain Normal monsters of the party's level (Chapter 10). From the simulator: one per character
 * costs a five-person party about an eighth of its hit points, 1.65 about a third, 1.9 about half (and a few losses);
 * past 2 per character, parties start losing (tools/sim/encounter_calib.py, party_size_check.py).
 */
export const PER_CHARACTER: Record<Difficulty, number> = { easy: 1, medium: 4 / 3, hard: 5 / 3, deadly: 15 / 8 };
/** What the generator aims for inside each band. */
const TARGET: Record<Difficulty, number> = { easy: 0.85, medium: 1.2, hard: 1.5, deadly: 1.73 };
export const DIFFICULTY_NAMES: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard", deadly: "Deadly" };
/** Small parties have less slack: three characters use 90% of the budget, four use 95%. */
const partyFactor = (p: number) => (p <= 3 ? 0.9 : p === 4 ? 0.95 : 1);

const SCHOOL_WORD = (s: string) => (["bludgeoning", "piercing", "slashing", "physical"].includes(s) ? (s === "physical" ? "bludgeoning" : s) : s);

/** "Half its turn damage" -> "half its turn damage (11)": features grow with the monster. */
function scaleText(text: string, turn: number): string {
  const n = (f: number) => Math.max(1, Math.round(turn * f));
  return text
    .replace(/(its|his|her) turn damage ÷ 2/g, (_m, p) => `${p} turn damage ÷ 2 (${n(0.5)})`)
    .replace(/half (its|his|her) turn damage/g, (_m, p) => `half ${p} turn damage (${n(0.5)})`)
    .replace(/a quarter of (its|his|her) turn damage/g, (_m, p) => `a quarter of ${p} turn damage (${n(0.25)})`)
    .replace(/1½ × (its|his|her) turn damage/g, (_m, p) => `1½ × ${p} turn damage (${n(1.5)})`)
    .replace(/equal to (its|his|her) turn damage(?! \(\d)/g, (_m, p) => `equal to ${p} turn damage (${n(1)})`)
    .replace(/takes (its|his|her) turn damage(?! \(\d)/g, (_m, p) => `takes ${p} turn damage (${n(1)})`)
    .replace(/bites it for (its|his|her) turn damage(?! \(\d)/g, (_m, p) => `bites it for ${p} turn damage (${n(1)})`)
    .replace(/taking (its|his|her) turn damage(?! \(\d)/g, (_m, p) => `taking ${p} turn damage (${n(1)})`)
    .replace(/Mana equal to (its|the horror's) level/g, (m) => m);
}

/** Display name: "{V} Berserker" -> "Witherbark Berserker". */
export const memberName = (m: RosterMember, variant?: FamilyVariant | null) => (variant ? m.name.replace(/\{V\}/g, variant.name) : m.name.replace(/\{V\}\s*/g, ""));

/**
 * One monster from the roster as a stat block: Chapter 9's row for its level and grade, shaped by its role, with its
 * attack, its spells (numbers worked out from its turn damage) and its features.
 */
export function rosterMonster(b: BestiaryData, fam: MonsterFamily, m: RosterMember, opts: { level: number; elite?: boolean; variant?: FamilyVariant | null; partySize?: number }): MonsterDef {
  const level = Math.max(1, Math.min(20, Math.trunc(opts.level)));
  const grade: Grade = m.role === "rare" ? "rare" : opts.elite ? "elite" : "normal";
  const base = buildMonster(b, { name: memberName(m, opts.variant), level, grade, type: m.type, partySize: opts.partySize });
  const row = b.levels.find((r) => r.level === level)!;
  const per = row.damage * (grade === "rare" ? 1.5 : 1);
  const turn = per * base.attacks[0].count;
  const school = opts.variant?.school ?? null;
  const fill = (t: string | null | undefined) => (t ?? "").replace(/\{school\}/g, school ?? "physical");
  const role = m.role;
  let count = base.attacks[0].count;
  let dmg = per;
  if (role === "minion") { count = Math.max(1, count - 1); dmg = per * 0.75; }
  if (role === "caster" || role === "healer") { count = 1; dmg = per / 2; }
  const atk = m.attack ?? { name: "Attack", type: "bludgeoning", ranged: false };
  const ranged = atk.ranged || role === "archer";
  const attack = {
    name: `${atk.name}${ranged ? " (ranged 80/320 ft)" : ""}${role === "caster" ? " (only when it can't cast)" : ""}`,
    bonus: base.attacks[0].bonus,
    damage: `${averageToDice(dmg)} ${SCHOOL_WORD(fill(atk.type))}`,
    count,
  };
  const dc = base.dc;
  const features: MonsterDef["features"] = [];
  if (role === "skirmisher") features.push({ name: "Skirmisher", text: "Speed 40 ft. Moving away from a creature doesn't provoke its opportunity attacks." });
  if (role === "leader") features.push({ name: "Rally", text: "Each ally within 30 ft that can see it adds 1 to its attack rolls." });
  for (const s of m.spells) {
    const sch = SCHOOL_WORD(fill(s.school ?? ""));
    const d = (f: number) => `${Math.max(1, Math.round(turn * f))} (${averageToDice(turn * f)})`;
    const text = {
      bolt: `Slow Cast, 60 ft: one creature makes a DC ${dc} Agility save, taking ${d(1.5)} ${sch} damage on a failure, or half as much on a success.`,
      blast: `Slow Cast, 60 ft, 10-ft radius: each creature in it makes a DC ${dc} Agility save, taking ${d(0.75)} ${sch} damage on a failure, or half as much on a success.`,
      hex: `Slow Cast, 60 ft: one creature makes a DC ${dc} Spirit save. On a failure it takes ${d(0.5)} ${sch} damage and is ${s.condition ?? "Frightened"} until the end of its next turn.`,
      heal: `Slow Cast, 40 ft, Cooldown: one ally regains ${d(1.5)} hit points.`,
      ward: `Bonus action, once per fight, 30 ft: one ally gains ${Math.max(1, Math.round(turn))} temporary hit points.`,
    }[s.kind];
    features.push({ name: `${s.name} (${s.kind === "ward" ? "ward" : "Slow Cast"})`, text: `${text}${s.kind !== "ward" ? " Interruptible." : ""}` });
  }
  for (const f of m.features) features.push({ name: f.name, text: scaleText(fill(f.text), turn) });
  features.push(...base.features); // Legendary Resistance for rares
  return {
    ...base,
    name: memberName(m, opts.variant),
    hp: Math.max(1, Math.round(base.hp * ROLE_HP[role])),
    ac: base.ac + ROLE_AC[role],
    attacks: [attack],
    features,
    notes: `${ROLE_NAMES[role]} · ${fam.name}${opts.variant ? ` (${opts.variant.name})` : ""}. Turn damage ${Math.round(turn)}.`,
  };
}

/**
 * What one monster counts as, in plain Normal monsters of the party's level: the square root of its toughness (hit
 * points, adjusted 5% per point of AC) times its damage (turn damage, adjusted 5% per point of attack bonus, and by
 * role). The simulator shows fights of the same total cost the party about the same, whatever they're made of.
 */
export function monsterWeight(b: BestiaryData, role: Role, elite: boolean, level: number, partyLevel: number): number {
  const row = (l: number) => b.levels.find((r) => r.level === Math.max(1, Math.min(20, Math.trunc(l))))!;
  const r0 = row(partyLevel), r = row(level);
  const rare = role === "rare";
  const el = elite || rare;
  const hp = (el ? r.eliteHp : r.hp) * ROLE_HP[role];
  const ac = (el ? r.eliteAc : r.ac) + ROLE_AC[role];
  const atk = el ? r.eliteAttack : r.attack;
  let attacks = r.attacks, dmg = r.damage;
  if (rare) { attacks += 1; dmg *= 1.5; }
  if (role === "minion") attacks = Math.max(1, attacks - 1);
  let a = (hp / r0.hp) * Math.pow(1.05, ac - r0.ac);
  if (role === "healer") a *= 1.7; // its healing keeps the others standing
  const bb = ((attacks * dmg) / (r0.attacks * r0.damage)) * Math.pow(1.05, atk - r0.attack) * ROLE_DAMAGE[role];
  return Math.sqrt(a * bb);
}
/** The budget for a fight, in plain Normal monsters of the party's level. */
export function encounterBudget(difficulty: Difficulty, partySize: number, _level?: number): number {
  return PER_CHARACTER[difficulty] * Math.max(1, partySize) * partyFactor(partySize);
}
/** How hard a set of monsters is for this party. */
export function rateEncounter(points: number, partySize: number, _level?: number): { difficulty: Difficulty | "trivial" | "beyond"; perCharacter: number } {
  const per = points / (Math.max(1, partySize) * partyFactor(partySize));
  const difficulty = per < 0.6 ? "trivial" : per <= PER_CHARACTER.easy ? "easy" : per <= PER_CHARACTER.medium ? "medium" : per <= PER_CHARACTER.hard ? "hard" : per <= PER_CHARACTER.deadly ? "deadly" : "beyond";
  return { difficulty, perCharacter: per };
}

// ----------------------------------------------------------------- the generator

export interface EncounterSlot {
  familyId: string;
  /** The roster member's name as written ("{V} Berserker"). */
  member: string;
  name: string;
  role: Role;
  level: number;
  elite: boolean;
  count: number;
  /** Budget points for one of them. */
  weight: number;
  def: MonsterDef;
  locked?: boolean;
  /** 2: arrives at the start of round 3. */
  wave?: 1 | 2;
}
export interface GeneratedEncounter {
  location: string;
  level: number;
  difficulty: Difficulty;
  partySize: number;
  dungeon: boolean;
  familyId: string;
  familyName: string;
  flavor: string;
  variant: FamilyVariant | null;
  slots: EncounterSlot[];
  budget: number;
  points: number;
  hook: string;
  /** Set when nothing lives there at that level and the nearest family was scaled. */
  note?: string;
  seed?: number;
}
export interface EncounterOptions {
  location: string;
  level: number;
  difficulty: Difficulty;
  partySize: number;
  /** Elites, as in a dungeon or group quest. */
  dungeon?: boolean;
  /** Force a family (by id). */
  familyId?: string;
  /** A Chapter 8 zone: only its monster families are used (if any of them live in the location). */
  zone?: string;
  /** Chance that a Rare wanders in (0–1). */
  rareChance?: number;
  /** Part of the budget arrives as a second wave on round 3. */
  reinforcements?: boolean;
  /** Slots to keep (locked) when rerolling. */
  keep?: EncounterSlot[];
  /** Keep this variant (a troll tribe, an element) when rerolling. */
  variantName?: string;
}
type Rng = () => number;
const pick = <T,>(xs: T[], rng: Rng): T => xs[Math.floor(rng() * xs.length)];

const inLevels = (lv: [number, number] | null, L: number, slack: number) => !lv || (L >= lv[0] - slack && L <= lv[1] + slack);
function variantsFor(f: MonsterFamily, loc: string, L: number, slack: number) {
  return f.variants.filter((v) => v.locations.includes(loc) && inLevels(v.levels, L, slack));
}
function membersFor(f: MonsterFamily, loc: string, L: number, slack: number) {
  return f.members.filter((m) => inLevels(m.levels, L, slack) && (!m.where.length || m.where.includes(loc)));
}
/** Does this family fight here at this level (with some slack in the levels)? */
export function familyFits(f: MonsterFamily, loc: string, L: number, slack = 0): boolean {
  if (!f.locations.includes(loc)) return false;
  if (f.variants.length && !variantsFor(f, loc, L, slack).length) return false;
  return membersFor(f, loc, L, slack).filter((m) => m.role !== "rare").length >= 2;
}
/** The families that can fill a fight here, nearest levels first if none fit exactly. */
export function familiesFor(r: RosterData, loc: string, L: number, only?: string[]): { families: MonsterFamily[]; slack: number } {
  const everyone = r.families ?? [];
  const local = only?.length ? everyone.filter((f) => only.includes(f.id) && f.locations.includes(loc)) : [];
  const all = local.length ? local : everyone;
  for (let slack = 0; slack <= 20; slack++) {
    const fs = all.filter((f) => familyFits(f, loc, L, slack));
    if (fs.length) return { families: fs, slack };
  }
  return { families: [], slack: 0 };
}

interface Candidate { fam: MonsterFamily; m: RosterMember; variant: FamilyVariant | null }

function makeSlot(b: BestiaryData, c: Candidate, L: number, elite: boolean, partySize: number, levelUp = 0): EncounterSlot {
  const level = Math.min(20, L + levelUp);
  const def = rosterMonster(b, c.fam, c.m, { level, elite, variant: c.variant, partySize });
  return { familyId: c.fam.id, member: c.m.name, name: def.name, role: c.m.role, level, elite: c.m.role === "rare" ? false : elite, count: 1, weight: monsterWeight(b, c.m.role, elite, level, L), def };
}

/** Roll an encounter: one family (plus its allies, sometimes) that lives here, sized to the budget, roles mixed. */
export function generateEncounter(b: BestiaryData & RosterData, opts: EncounterOptions, rng: Rng = Math.random): GeneratedEncounter | { error: string } {
  const L = Math.max(1, Math.min(20, Math.trunc(opts.level)));
  const loc = opts.location;
  const zoneDef = opts.zone ? (b.zones ?? []).find((z) => z.name === opts.zone) : undefined;
  const { families, slack } = familiesFor(b, loc, L, zoneDef?.families);
  const forced = opts.familyId ? (b.families ?? []).find((f) => f.id === opts.familyId && f.locations.includes(loc)) : undefined;
  const fam = forced ?? (families.length ? pick(families, rng) : undefined);
  if (!fam) return { error: "No monster family lives there." };
  const famSlack = forced ? (familyFits(forced, loc, L) ? 0 : Math.max(slack, 20)) : slack;
  const variants = variantsFor(fam, loc, L, famSlack);
  const keptVariant = opts.variantName ? fam.variants.find((v) => v.name === opts.variantName) : undefined;
  const variant = keptVariant ?? (variants.length ? pick(variants, rng) : fam.variants.length ? pick(fam.variants.filter((v) => v.locations.includes(loc)), rng) ?? null : null);
  const own: Candidate[] = membersFor(fam, loc, L, famSlack).map((m) => ({ fam, m, variant }));
  // Allies that also live here.
  const allyCands: Candidate[] = fam.allies.flatMap((id) => {
    const af = (b.families ?? []).find((f) => f.id === id);
    if (!af || !familyFits(af, loc, L, Math.max(famSlack, 1))) return [];
    const av = variantsFor(af, loc, L, Math.max(famSlack, 1));
    const v = av.length ? av[0] : null;
    return membersFor(af, loc, L, Math.max(famSlack, 1)).filter((m) => m.role !== "rare" && m.role !== "leader").map((m) => ({ fam: af, m, variant: v }));
  });
  const elite = !!opts.dungeon;
  const party = Math.max(1, Math.min(10, Math.trunc(opts.partySize)));
  const budget = encounterBudget(opts.difficulty, party);
  const aim = TARGET[opts.difficulty] * party * partyFactor(party);
  const kept = (opts.keep ?? []).filter((s) => s.locked);
  const mainBudget = opts.reinforcements ? aim * 0.7 : aim;
  const waveBudget = opts.reinforcements ? aim * 0.3 : 0;

  const byRole = (pool: Candidate[], ...roles: Role[]) => pool.filter((c) => roles.includes(c.m.role));
  const build = (target: number, keepSlots: EncounterSlot[], allowSpecial: boolean): EncounterSlot[] => {
    const out: EncounterSlot[] = keepSlots.map((s) => ({ ...s }));
    let total = out.reduce((t, s) => t + s.weight * s.count, 0);
    const add = (c: Candidate | undefined, up = 0) => {
      if (!c) return false;
      const s = makeSlot(b, c, L, elite, party, up);
      if (total + s.weight > Math.max(target * 1.06, Math.min(target * 1.15, budget)) && out.length) return false;
      const same = out.find((x) => x.member === s.member && x.level === s.level && x.familyId === s.familyId && !x.locked);
      if (same) same.count++;
      else out.push(s);
      total += s.weight;
      return true;
    };
    const n1 = monsterWeight(b, "soldier", elite, L, L);
    const expected = target / n1; // roughly how many monsters
    if (allowSpecial) {
      if (opts.rareChance && rng() < opts.rareChance && target >= monsterWeight(b, "rare", false, L, L) * 1.4) add(pick(byRole(own, "rare"), rng));
      const leaderOdds = opts.difficulty === "hard" || opts.difficulty === "deadly" ? 0.85 : 0.5;
      if (expected >= 3.5 && rng() < leaderOdds && !out.some((s) => s.role === "leader")) add(pick(byRole(own, "leader"), rng), L < 20 ? 1 : 0);
      if (expected >= 2.5 && !out.some((s) => s.role === "caster")) add(pick(byRole(own, "caster"), rng));
      if (expected >= 4 && rng() < 0.55 && !out.some((s) => s.role === "healer")) add(pick(byRole(own, "healer"), rng));
      if (expected >= 7 && rng() < 0.4) add(pick(byRole(own, "caster"), rng));
    }
    const front = byRole(own, "brute", "soldier", "skirmisher", "archer");
    const allyFront = byRole(allyCands, "brute", "soldier", "skirmisher", "archer", "minion");
    const useAllies = allyFront.length > 0 && rng() < 0.35;
    let allyLeft = useAllies ? 1 + Math.floor(rng() * 2) : 0;
    let guard = 0;
    while (total + n1 * 0.9 <= target * 1.06 && guard++ < 30) {
      const archers = out.filter((s) => s.role === "archer").reduce((t, s) => t + s.count, 0);
      const count = out.reduce((t, s) => t + s.count, 0);
      let pool = front.length ? front : own.filter((c) => c.m.role !== "rare");
      if (archers >= Math.max(1, Math.ceil(count / 3))) pool = pool.filter((c) => c.m.role !== "archer").length ? pool.filter((c) => c.m.role !== "archer") : pool;
      // Favour members already in the fight a little: real pulls repeat monsters.
      const repeat = out.filter((s) => s.familyId === fam.id && ["brute", "soldier", "skirmisher", "archer"].includes(s.role));
      let c: Candidate;
      if (allyLeft > 0) { c = pick(allyFront, rng); allyLeft--; }
      else if (repeat.length && rng() < 0.45) { const s = pick(repeat, rng); c = pool.find((p) => p.m.name === s.member) ?? pick(pool, rng); }
      else c = pick(pool, rng);
      if (!add(c)) break;
      if (out.reduce((t, s) => t + s.count, 0) >= 12) break;
    }
    // Fill the last half point with minions.
    const minions = byRole(own, "minion");
    while (minions.length && total + monsterWeight(b, "minion", elite, L, L) <= target * 1.05 && out.reduce((t, s) => t + s.count, 0) < 14) {
      if (!add(pick(minions, rng))) break;
    }
    return out;
  };

  let best: EncounterSlot[] = [];
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 40; attempt++) {
    const slots = build(mainBudget, kept, true);
    const pts = slots.reduce((t, s) => t + s.weight * s.count, 0);
    const kinds = new Set(slots.map((s) => s.role)).size;
    const score = Math.abs(pts - mainBudget) / mainBudget + (pts > mainBudget * 1.1 ? 1 : 0) + (pts < mainBudget * 0.75 ? 0.5 : 0) - (kinds >= 2 ? 0.05 : 0);
    if (score < bestScore) { best = slots; bestScore = score; }
    if (score < 0.04) break;
  }
  if (opts.reinforcements) {
    const wave = build(waveBudget, [], false).map((s) => ({ ...s, wave: 2 as const }));
    best.push(...wave);
  }
  const points = best.reduce((t, s) => t + s.weight * s.count, 0);
  const note = famSlack > 0
    ? `Nothing in Chapter 10 lives in this location at level ${L}, so these are ${fam.name} brought to level ${L}.`
    : undefined;
  return {
    location: loc, level: L, difficulty: opts.difficulty, partySize: party, dungeon: elite,
    familyId: fam.id, familyName: fam.name, flavor: fam.flavor, variant: variant ?? null,
    slots: best, budget, points, hook: fam.hooks.length ? pick(fam.hooks, rng) : "", note,
  };
}

/** Swap one slot for a different monster of the same family with about the same weight (role if possible). */
export function rerollSlot(b: BestiaryData & RosterData, enc: GeneratedEncounter, index: number, rng: Rng = Math.random): GeneratedEncounter {
  const s = enc.slots[index];
  if (!s) return enc;
  const fam = (b.families ?? []).find((f) => f.id === s.familyId)!;
  const variant = fam.id === enc.familyId ? enc.variant : variantsFor(fam, enc.location, enc.level, 20)[0] ?? null;
  let pool: RosterMember[] = [];
  for (const slack of [0, 2, 5, 20]) {
    pool = membersFor(fam, enc.location, enc.level, slack).filter((m) => m.name !== s.member && (m.role === "rare") === (s.role === "rare"));
    if (pool.length) break;
  }
  const sameRole = pool.filter((m) => m.role === s.role);
  const similar = pool.filter((m) => Math.abs(ROLE_WEIGHT[m.role] - ROLE_WEIGHT[s.role]) <= 0.25);
  const choices = sameRole.length ? sameRole : similar.length ? similar : pool;
  if (!choices.length) return enc;
  const m = pick(choices, rng);
  const ns = makeSlot(b, { fam, m, variant }, enc.level, s.elite, enc.partySize, s.level - enc.level);
  ns.count = s.role === "minion" && m.role !== "minion" ? Math.max(1, Math.round(s.count / 2)) : m.role === "minion" && s.role !== "minion" ? s.count * 2 : s.count;
  ns.wave = s.wave;
  const slots = enc.slots.map((x, i) => (i === index ? ns : x));
  return { ...enc, slots, points: slots.reduce((t, x) => t + x.weight * x.count, 0) };
}

/** Change how many of one slot (0 removes it). */
export function setSlotCount(enc: GeneratedEncounter, index: number, count: number): GeneratedEncounter {
  const slots = enc.slots.map((s, i) => (i === index ? { ...s, count: Math.max(0, Math.min(20, Math.trunc(count))) } : s)).filter((s) => s.count > 0);
  return { ...enc, slots, points: slots.reduce((t, x) => t + x.weight * x.count, 0) };
}

/** Zone presets (Chapter 10): a zone sets the locations and a level. */
export function zoneFor(r: RosterData, name: string) {
  return (r.zones ?? []).find((z) => z.name === name);
}
