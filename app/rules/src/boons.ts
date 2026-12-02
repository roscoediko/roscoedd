// Paladin Seals, Auras and Blessings; Shaman Totems and Weapon Imbues (Chapter 4 tables).
// Auras, Blessings and Totems also land on other characters as buffs: the server does that part.

import type { Boon, Buff, Character, GameData } from "./types";

export const boonRank = (level: number) => (level >= 11 ? 3 : level >= 5 ? 2 : 1);
const atRank = <T,>(list: T[] | null | undefined, rank: number): T | undefined => (list?.length ? list[Math.min(rank, list.length) - 1] : undefined);

export function boonsFor(c: Character, data: GameData, kind?: Boon["kind"]): Boon[] {
  return (data.classes[c.classId]?.boons ?? []).filter((b) => b.level <= c.level && (!kind || b.kind === kind));
}
export const findBoon = (c: Character, data: GameData, kind: Boon["kind"], id?: string) =>
  id ? (data.classes[c.classId]?.boons ?? []).find((b) => b.kind === kind && b.id === id) : undefined;
export const boonCost = (b: Boon, level: number) => atRank(b.mana, boonRank(level)) ?? 0;
export const boonDice = (b: Boon, level: number) => atRank(b.dice, boonRank(level));

type R = { character: Character; error?: string; message?: string };
const clone = (c: Character) => structuredClone(c);
const fail = (c: Character, error: string): R => ({ character: c, error });
const done = (c: Character, message: string): R => {
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
};

/** Pay for a boon: Mana and (in combat) the bonus action. */
function pay(c: Character, cost: number, what: string): string | null {
  if (c.state.resource < cost) return `${what} costs ${cost} Mana.`;
  const eco = c.state.economy ?? { action: false, bonus: false, reaction: false };
  if (c.state.inCombat && eco.bonus) return "You've already used your bonus action this turn.";
  c.state.resource -= cost;
  if (cost) c.state.manaSpentThisTurn = true;
  if (c.state.inCombat) c.state.economy = { ...eco, bonus: true };
  return null;
}

/** Paladin: place a Seal on your weapon (one at a time). */
export function setSeal(orig: Character, data: GameData, id: string): R {
  const b = findBoon(orig, data, "seal", id);
  if (!b || b.level > orig.level) return fail(orig, "You don't know that Seal yet.");
  const c = clone(orig);
  const err = pay(c, boonCost(b, c.level), b.name);
  if (err) return fail(orig, err);
  c.state.seal = b.id;
  return done(c, `${c.name} places ${b.name}.`);
}

/** Paladin: change Aura (bonus action, no Mana), or drop it. */
export function setAura(orig: Character, data: GameData, id: string | null): R {
  const c = clone(orig);
  if (!id) { c.state.aura = undefined; return done(c, `${c.name} lowers their Aura.`); }
  const b = findBoon(orig, data, "aura", id);
  if (!b || b.level > orig.level) return fail(orig, "You don't know that Aura yet.");
  const err = pay(c, 0, b.name);
  if (err) return fail(orig, err);
  c.state.aura = b.id;
  return done(c, `${c.name} radiates ${b.name}.`);
}

/** The buff an Aura puts on the party. Devotion skips the paladin unless Improved Devotion Aura. */
export function auraBuff(paladin: Character, data: GameData): { buff: Buff; self: boolean } | null {
  const b = findBoon(paladin, data, "aura", paladin.state.aura);
  if (!b) return null;
  const dice = boonDice(b, paladin.level);
  const text = b.effect.replace(/\*\*\d+d\d+\*\*(?: \*\([^)]*\)\*)?/, dice ?? "");
  return {
    buff: { id: `aura:${paladin.id}`, name: b.name, text: `${text} (${paladin.level >= 17 ? 60 : 30} ft)`, source: "spell", from: paladin.name,
      effects: b.id === "devotion" ? { ac: 1 } : undefined },
    self: b.id !== "devotion" || (paladin.talents?.["improved-devotion-aura"] ?? 0) > 0,
  };
}

/** Paladin: a Blessing on one creature (1 Mana), or on everyone (Greater Blessing, 18th level, 4 Mana). */
export function bless(orig: Character, data: GameData, id: string, greater = false): { result: R; buff?: Buff } {
  const b = findBoon(orig, data, "blessing", id);
  if (!b || b.level > orig.level) return { result: fail(orig, "You don't know that Blessing yet.") };
  if (greater && orig.level < 18) return { result: fail(orig, "Greater Blessings come at 18th level.") };
  const c = clone(orig);
  const err = pay(c, greater ? 4 : 1, b.name);
  if (err) return { result: fail(orig, err) };
  const dice = boonDice(b, c.level);
  const rank = boonRank(c.level);
  const buff: Buff = {
    id: `blessing:${c.id}`, name: greater ? `Greater ${b.name}` : b.name,
    text: `${b.effect.replace(/\*\*\d+d\d+\*\*(?: \*\([^)]*\)\*)?/, dice ?? "")} (${greater ? "1 hour" : "10 minutes"})`, source: "spell", from: c.name,
    effects: b.id === "wisdom" ? { regenAlways: rank } : undefined,
  };
  return { result: done(c, `${c.name} gives ${buff.name}.`), buff };
}

/** Shaman: place a totem (one per element). */
export function placeTotem(orig: Character, data: GameData, id: string): R {
  const b = findBoon(orig, data, "totem", id);
  if (!b || b.level > orig.level) return fail(orig, "You don't know that totem yet.");
  const c = clone(orig);
  const err = pay(c, boonCost(b, c.level), b.name);
  if (err) return fail(orig, err);
  c.state.totems = { ...(c.state.totems ?? {}), [b.element ?? "Earth"]: b.id };
  return done(c, `${c.name} places ${b.name}.`);
}

export function totemBuffs(shaman: Character, data: GameData): { element: string; buff: Buff }[] {
  return Object.entries(shaman.state.totems ?? {}).flatMap(([element, id]) => {
    const b = findBoon(shaman, data, "totem", id);
    if (!b) return [];
    const dice = boonDice(b, shaman.level);
    return [{ element, buff: {
      id: `totem:${shaman.id}:${element}`, name: b.name,
      text: `${b.effect.replace(/\*\*\+?(\d+d\d+|\d+)\*\*(?: \*\([^)]*\)\*)?/, dice ?? "$1")} (${shaman.level >= 20 ? 60 : 30} ft, 1 minute)`, source: "spell" as const, from: shaman.name,
    } }];
  });
}

/** Healing Stream and Mana Spring tick at the start of the shaman's turn: what they give. */
export function totemTicks(shaman: Character, data: GameData): { heal: number; mana: number } {
  const t = shaman.state.totems ?? {};
  const heal = t.Water === "healing-stream" ? Number(boonDice(findBoon(shaman, data, "totem", "healing-stream")!, shaman.level) ?? 0) : 0;
  const mana = t.Water === "mana-spring" ? Number(boonDice(findBoon(shaman, data, "totem", "mana-spring")!, shaman.level) ?? 0) : 0;
  return { heal, mana };
}

/** Shaman: imbue your weapon (bonus action, 1 Mana, 10 minutes). */
export function setImbue(orig: Character, data: GameData, id: string): R {
  const b = findBoon(orig, data, "imbue", id);
  if (!b || b.level > orig.level) return fail(orig, "You don't know that imbue yet.");
  const c = clone(orig);
  const err = pay(c, 1, b.name);
  if (err) return fail(orig, err);
  c.state.imbue = b.id;
  return done(c, `${c.name} casts ${b.name}.`);
}

/** Extra damage on your weapon hits from Seals, Holy Strikes and imbues: "+ 1d4 holy". */
export function weaponExtras(c: Character, data: GameData, melee: boolean): string[] {
  const out: string[] = [];
  // Warrior 13th level, Veteran: +PB on the first weapon hit each turn.
  if (c.classId === "warrior" && c.level >= 13) out.push(`${data.rules.proficiencyBonus[String(c.level)]} veteran`);
  const seal = findBoon(c, data, "seal", c.state.seal);
  if (seal?.id === "righteousness") out.push(`${boonDice(seal, c.level)} holy`);
  if (melee && c.classId === "paladin" && c.level >= 9) out.push(`${c.level >= 20 ? 3 : c.level >= 14 ? 2 : 1}d8 holy`);
  const imbue = findBoon(c, data, "imbue", c.state.imbue);
  if (melee && imbue?.dice) out.push(`${boonDice(imbue, c.level)} ${imbue.id === "flametongue" ? "fire" : imbue.id === "frostbrand" ? "frost" : "physical"}`);
  return out;
}

