// Area spells on the map: every ability, talent, totem and monster feature that covers an area (Blizzard,
// Flamestrike, Consecration, Magma Totem, a kobold's Dynamite...) is read here into one shape: what it looks
// like on the map (shape, size, colour by school), whom it affects, the save, and the dice. The map then lets
// the caster drop it, and the server rolls it once and applies it to everyone caught.

import type { KnownAbility } from "./derive";
import type { Boon } from "./types";
import type { MonsterDef } from "./monsters";
import type { TemplateKind } from "./vtt";
import { roll as rollDice } from "./dice";

export interface AreaSpell {
  name: string;
  school: string;
  /** Colour on the map, by school. */
  color: string;
  shape: TemplateKind;
  /** Radius for a circle, length for a cone or line, side for a square (feet). */
  size: number;
  /** Centred on the caster, or placed at a point within range. */
  origin: "self" | "point";
  range?: number;
  /** Who it touches: enemies only ("of your choice", "hostile"), everyone in it, or allies (healing). */
  targets: "enemies" | "all" | "allies";
  save?: { ability: "str" | "agi" | "sta" | "int" | "spi" | "pre"; dc: number; half: boolean };
  /** Damage dice, rolled once for everyone caught. */
  dice?: string;
  /** Healing dice for allies in it (Holy Nova, Prayer of Healing, Tranquility). */
  heal?: string;
  /** A condition caught creatures get (on a failed save, if there is one). */
  condition?: string;
  /** Only affects these creature types (Turn Undead, Holy Wrath). */
  only?: string[];
  /** Stays on the map: channeled or lingering. "Continue" applies it again. */
  lasting: boolean;
  /** The rule text, for the panel. */
  text: string;
}

export const SCHOOL_COLORS: Record<string, string> = {
  frost: "#5ab4ff", fire: "#ff7a2a", arcane: "#c77dff", shadow: "#8a4dd6", holy: "#ffd75a", nature: "#6fd36b",
  physical: "#c9c2b5", discipline: "#f3e9b0", restoration: "#7fe0a8", elemental: "#ffb347",
};
export const schoolColor = (school: string) => SCHOOL_COLORS[school.toLowerCase()] ?? "#e67e22";
const SCHOOLS = ["Frost", "Fire", "Arcane", "Shadow", "Holy", "Nature", "Physical"];
const ABILITY: Record<string, AreaSpell["save"] extends infer S ? S extends { ability: infer A } ? A : never : never> = {
  strength: "str", agility: "agi", stamina: "sta", intellect: "int", spirit: "spi", presence: "pre",
};
const CONDITIONS = ["Frightened", "Stunned", "Taunted", "Charmed", "Prone", "Restrained", "Blinded", "Incapacitated", "Poisoned", "Paralyzed", "Deafened"];
const strip = (t: string) => t.replace(/\*/g, "");

/** Shape and size from a header ("Self (10-ft radius)", "120 ft (20-ft-radius area)", "Self (30-ft cone)") or the text. */
function shapeOf(meta: string, text: string): Pick<AreaSpell, "shape" | "size" | "origin" | "range"> | null {
  const all = `${meta} ${text}`;
  const self = /\bSelf\b/.test(meta);
  const range = Number(meta.match(/(\d+) ft(?! ?\()/)?.[1] ?? meta.match(/^(?:.*?)(\d+) ft/)?.[1] ?? 0) || undefined;
  let m = all.match(/(\d+)-(?:ft|foot)[- ]radius/i);
  if (m) return { shape: "circle", size: Number(m[1]), origin: self ? "self" : "point", range: self ? undefined : range };
  m = all.match(/(\d+)-(?:ft|foot) cone/i);
  if (m) return { shape: "cone", size: Number(m[1]), origin: "self" };
  m = all.match(/(\d+)-(?:ft|foot) line/i);
  if (m) return { shape: "line", size: Number(m[1]), origin: "self" };
  m = all.match(/(\d+)-(?:ft|foot) (?:cube|square)/i);
  if (m) return { shape: "square", size: Number(m[1]), origin: "point", range };
  // "each creature (of your choice) within 10 feet of you": a circle around the caster.
  m = text.match(/\b(?:each|every|all)\b[^.]{0,40}within (\d+) f(?:ee)?t of (?:you|it|the impact|that point)/i);
  if (m) return { shape: "circle", size: Number(m[1]), origin: /of you/i.test(m[0]) ? "self" : "point", range };
  return null;
}

function rest(text: string): Pick<AreaSpell, "targets" | "save" | "condition" | "only"> & { saveAbility?: string } {
  const t = strip(text);
  const save = t.match(/(?:make|makes|succeed on) an? (?:DC \d+ )?(Strength|Agility|Stamina|Intellect|Spirit|Presence) sav(?:e|ing throw)/i);
  const cond = CONDITIONS.find((c) => new RegExp(`\\b(?:be|is|are|becomes?|falls?)\\s+(?:${c})\\b`, "i").test(t) || new RegExp(`\\bTaunted\\b`).test(t) && c === "Taunted");
  const only = [...new Set([...t.matchAll(/\bEach (Undead|Demon)\b|\b(Undead) and (Demon)s?\b|\bEach (Undead)\b/g)].flatMap((m) => m.slice(1).filter(Boolean)))];
  const heals = /regains?/i.test(t);
  const hurts = /takes?\b[^.]*damage|damage/i.test(t);
  const targets: AreaSpell["targets"] = heals && !hurts ? "allies" : /of your choice|hostile|enem/i.test(t) || only.length || cond === "Taunted" || heals ? "enemies" : "all";
  return {
    targets,
    ...(cond ? { condition: cond } : {}),
    ...(only.length ? { only } : {}),
    saveAbility: save ? ABILITY[save[1].toLowerCase()] : undefined,
  };
}

/** A player's ability (spell, technique or talent ability), at its current rank. Null if it isn't an area. */
export function areaOfAbility(k: KnownAbility, dc: number): AreaSpell | null {
  const a = k.ability;
  const meta = a.meta.join(" · ");
  const text = strip(a.text);
  const sh = shapeOf(meta, text);
  if (!sh) return null;
  // Effects that ride on your damage (Vampiric Embrace) aren't areas you place.
  if (/whenever you deal/i.test(text)) return null;
  // Attacks against a few creatures (Multi-Shot, Swipe, Whirlwind) are rolled one by one, not as an area.
  if (/make (?:a|one) (?:ranged|melee)? ?(?:weapon |spell )?attack against each/i.test(text)) return null;
  // "As Fear, but it affects each creature of your choice...": Fear's Spirit save and Frightened.
  const r = /^As Fear\b/i.test(text) ? { ...rest(text), condition: "Frightened", saveAbility: "spi" } : rest(text);
  const school = SCHOOLS.find((s) => a.meta.some((m) => m.toLowerCase().startsWith(s.toLowerCase()))) ?? (/Frost|Fire|Arcane|Shadow|Holy|Nature/.exec(text)?.[0] ?? "Physical");
  const heals = /regains?/i.test(text);
  const hurts = /takes?[^.]*damage|damage[^.]*(?:or half|on a fail)/i.test(text);
  const healDice = heals ? text.match(/regains? (\d+d\d+(?: \+ your \w+ modifier)?)/i)?.[1] : undefined;
  return {
    name: a.name, school, color: schoolColor(school), ...sh, ...r,
    ...(r.saveAbility ? { save: { ability: r.saveAbility as never, dc, half: /half as much/i.test(text) } } : {}),
    // The first dice are the hit (Flamestrike's "5d6 / 3d6" also lists the flames left burning).
    ...(hurts && k.dice ? { dice: k.dice.split(" / ")[0] } : {}),
    ...(heals && !hurts && k.dice ? { heal: k.dice } : heals && healDice ? { heal: healDice.replace(/ \+ your \w+ modifier/i, "") } : {}),
    lasting: /Channeled|each time you continue|for (?:\d+|three) rounds|consecrated/i.test(`${meta} ${text}`),
    text: a.text,
  };
}

/** A totem with an area (Magma, Fire Nova, Stoneclaw), at the shaman's rank. */
export function areaOfBoon(b: Boon, rank: number, dc: number): AreaSpell | null {
  if (b.kind !== "totem") return null;
  const text = strip(b.effect);
  const m = text.match(/within (\d+) ft/i);
  if (!m || !/each hostile creature/i.test(text)) return null;
  const r = rest(text);
  const dice = b.dice?.[Math.min(rank, b.dice.length) - 1] ?? text.match(/(\d+d\d+)/)?.[1];
  const school = b.element === "Fire" ? "Fire" : b.element === "Water" ? "Frost" : "Nature";
  return {
    name: b.name, school, color: schoolColor(school), shape: "circle", size: Number(m[1]), origin: "point", range: 5, ...r,
    ...(r.saveAbility ? { save: { ability: r.saveAbility as never, dc, half: /half/i.test(text) } } : {}),
    ...(dice && /damage/i.test(text) ? { dice } : {}),
    lasting: true, text: b.effect,
  };
}

/** A monster's area feature (a blast spell, a breath, Dynamite...). The numbers are in its text. */
export function areaOfMonsterFeature(f: MonsterDef["features"][number]): AreaSpell | null {
  const text = strip(f.text);
  // "each creature within 30 ft makes a Spirit save" (a roar, a stomp): around the monster. Not "within 5 ft of the target".
  const around = text.match(/\beach (?:other )?(?:creature|enemy)[^.]{0,30}?within (\d+) f(?:ee)?t\b(?! of (?:the|its|that) target)/i);
  const shape = shapeOf(text.split(":")[0], text) ?? (around ? { shape: "circle" as const, size: Number(around[1]), origin: "self" as const } : null);
  if (!shape) return null;
  // "within 5 ft of it": around the monster itself.
  const sh = /within \d+ f(?:ee)?t of (?:it|him|her)\b/i.test(text) ? { ...shape, origin: "self" as const } : shape;
  const r = rest(text);
  const dc = Number(text.match(/DC (\d+)/)?.[1] ?? 12);
  // Dice ("7 (2d6)") or a flat number ("fire damage equal to its turn damage (44)").
  const dice = text.match(/\d+ \((\d+d\d+(?: [+-] \d+)?)\)/)?.[1] ?? text.match(/(\d+d\d+(?: [+-] \d+)?)/)?.[1]
    ?? (/damage/i.test(text) ? [...text.matchAll(/\((\d+)\)/g)].at(-1)?.[1] : undefined); // "(44) ÷ 2 (22)": the last
  // "(Agility save for half)"
  const halfSave = text.match(/\((Strength|Agility|Stamina|Intellect|Spirit|Presence) save for half\)/i);
  const school = SCHOOLS.find((s) => new RegExp(`\\b${s}\\b`, "i").test(text)) ?? "Physical";
  const heals = /regains?/i.test(text) && !/damage/i.test(text);
  return {
    name: f.name.replace(/ \((?:Slow Cast|ward)\)$/, ""), school, color: schoolColor(school), ...sh,
    // A roar or stomp around the monster is aimed at its foes; a bomb thrown at a point hits whoever is there.
    targets: heals ? "allies" : /of its choice|hostile|enem/i.test(text) || (sh.origin === "self" && sh.shape === "circle") ? "enemies" : "all",
    ...(r.condition ? { condition: r.condition } : {}),
    ...(r.saveAbility ? { save: { ability: r.saveAbility as never, dc, half: /half/i.test(text) } } : halfSave ? { save: { ability: ABILITY[halfSave[1].toLowerCase()], dc, half: true } } : {}),
    ...(dice && !heals ? { dice } : {}), ...(dice && heals ? { heal: dice } : {}),
    lasting: /each round|at the start of each|for \d+ rounds|starts its turn/i.test(text), text: f.text,
  };
}


export interface AreaTarget { id: string; name: string; side: "party" | "monsters"; type?: string; saveBonus: number }
export interface AreaOutcome { id: string; name: string; save?: { d20: number; total: number; ok: boolean }; damage?: number; heal?: number; condition?: string }

/**
 * Roll an area once: damage (and healing) dice once for everyone, then each creature caught makes its own
 * save. A success halves the damage (or avoids it, if the spell doesn't halve) and avoids the condition.
 */
export function resolveArea(a: AreaSpell, caster: "party" | "monsters", caught: AreaTarget[], rng: () => number = Math.random): { damage?: number; heal?: number; outcomes: AreaOutcome[] } {
  const damage = a.dice ? rollDice(a.dice, rng).total : undefined;
  const heal = a.heal ? rollDice(a.heal, rng).total : undefined;
  const outcomes: AreaOutcome[] = [];
  for (const t of caught) {
    const ally = t.side === caster;
    const hit = a.targets === "all" || (a.targets === "enemies" ? !ally : ally);
    if (ally && heal != null) { outcomes.push({ id: t.id, name: t.name, heal }); continue; }
    if (!hit || (a.targets === "allies")) continue;
    if (a.only?.length && !a.only.some((x) => (t.type ?? "").toLowerCase().includes(x.toLowerCase()))) continue;
    const o: AreaOutcome = { id: t.id, name: t.name };
    let ok = false;
    if (a.save) {
      const d20 = 1 + Math.floor(rng() * 20);
      ok = d20 + t.saveBonus >= a.save.dc;
      o.save = { d20, total: d20 + t.saveBonus, ok };
    }
    if (damage != null) o.damage = ok ? (a.save?.half ? Math.floor(damage / 2) : 0) : damage;
    if (a.condition && !ok) o.condition = a.condition;
    if (o.damage || o.condition || o.save) outcomes.push(o);
  }
  return { damage, heal, outcomes };
}
