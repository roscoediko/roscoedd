// Racial traits (Chapter 3) that the sheet and the combat page act on. The trait text itself comes from
// data/races.json; this file holds the numbers: limited uses, what using one does, weapon specializations,
// senses, resistances and the advantages a player should remember.

import type { Tracker } from "./classes";
import type { Character } from "./types";

/** Limited racial traits, shown with the class's limited features. */
export function racialTrackers(c: Character, pb: number): Tracker[] {
  const t = (id: string, name: string, max: number, reset: "short" | "long"): Tracker => ({ id: `racial-${id}`, name, max, reset, raceTrait: name });
  switch (c.race) {
    case "human": return [
      { ...t("heroic-inspiration", "Heroic Inspiration", 1, "long"), raceTrait: "The Human Spirit" },
      t("perception", "Perception", 1, "long"),
    ];
    case "dwarf": return [t("stoneform", "Stoneform", 1, "short"), t("treasure-finding", "Treasure Finding", 1, "long")];
    case "night-elf": return [t("shadowmeld", "Shadowmeld", pb, "long")];
    case "gnome": return [t("escape-artist", "Escape Artist", pb, "long")];
    case "orc": return [t("blood-fury", "Blood Fury", 1, "short")];
    case "undead": return [t("will-of-the-forsaken", "Will of the Forsaken", 1, "short"), t("cannibalize", "Cannibalize", 1, "short")];
    case "tauren": return [t("war-stomp", "War Stomp", 1, "short")];
    case "troll": return [t("berserking", "Berserking", 1, "short")];
    case "goblin": return [t("rocket-jump", "Rocket Jump", pb, "long"), t("rocket-barrage", "Rocket Barrage", 1, "short")];
    case "skyborne": return [
      t("walk-on-air", "Walk on Air", 1, "short"),
      // High Order (Alliance) read the ley lines; Windshapers (Horde) call the wind.
      c.faction === "Horde" ? { ...t("skysight", "Skysight", 1, "short"), raceTrait: "Skysight (Windshapers only)" } : { ...t("read-ley-line", "Read Ley Line", 1, "long"), raceTrait: "Read Ley Line (High Order only)" },
    ];
    default: return [];
  }
}

/** What using a racial trait does to the character: a buff, conditions it ends, and a line for the log. */
export function racialUse(id: string, c: Character, pb: number, staMod: number):
  { buff?: { id: string; name: string; text: string; ac?: number }; ends?: string[]; adds?: string[]; log?: string } {
  switch (id) {
    case "racial-heroic-inspiration": return { log: "spends Heroic Inspiration (reroll one d20 they just rolled)" };
    case "racial-perception": return { buff: { id: "racial-perception", name: "Perception", text: "1 minute: advantage on Perception to find hidden creatures; creatures within 15 ft can't stay Invisible or hidden from you without total cover." }, log: "sharpens their senses (Perception)" };
    case "racial-stoneform": return { buff: { id: "stoneform", name: "Stoneform", text: "1 minute: +1 AC and immune to Poisoned.", ac: 1 }, ends: ["poisoned"], log: "uses Stoneform (+1 AC; poison, disease and bleeding end)" };
    case "racial-treasure-finding": return { buff: { id: "treasure-finding", name: "Treasure Finding", text: "10 minutes: you know the direction of hoards, gems or locked chests within 120 feet." }, log: "attunes to treasure" };
    case "racial-shadowmeld": return { adds: ["invisible"], log: "Shadowmelds (Invisible until they move, act or take damage)" };
    case "racial-escape-artist": return { ends: ["grappled", "restrained"], log: "slips free (Escape Artist)" };
    case "racial-blood-fury": return { buff: { id: "blood-fury", name: "Blood Fury", text: `1 minute: once on each of your turns, a hit with an attack or damaging spell deals +${pb} damage. Healing you receive is halved.` }, log: `uses Blood Fury (+${pb} damage once per turn; healing halved)` };
    case "racial-will-of-the-forsaken": return { ends: ["charmed", "frightened"], log: "uses Will of the Forsaken" };
    case "racial-cannibalize": return { log: "cannibalizes a corpse: spend up to two Hit Dice now (short-rest healing)" };
    case "racial-war-stomp": return { log: `War Stomps: creatures of their choice within 5 ft make a DC ${8 + staMod + pb} Stamina save or are Stunned until the start of their next turn` };
    case "racial-rocket-jump": return { log: "fires their belt rockets and leaps up to 20 ft (no opportunity attacks)" };
    case "racial-rocket-barrage": {
      const dice = c.level >= 14 ? "4d6" : c.level >= 7 ? "3d6" : "2d6";
      const intMod = Math.floor(((c.baseScores.int ?? 10) + (c.racialIncreases?.int ?? 0) - 10) / 2);
      return { log: `fires a Rocket Barrage: one creature within 30 ft makes a DC ${8 + intMod + pb} Agility save, ${dice} Fire damage (half on a success)` };
    }
    case "racial-walk-on-air": return { buff: { id: "walk-on-air", name: "Walk on Air", text: "Drifting down at 60 ft per round: no falling damage." }, log: "drifts on the wind (Walk on Air)" };
    case "racial-read-ley-line": return { buff: { id: "read-ley-line", name: "Read Ley Line", text: "1 minute (10 near a ley line): at the start of each of your turns, regain 1 HP and 1 Mana." }, log: "reads the ley lines (+1 HP and +1 Mana each turn for a minute)" };
    case "racial-skysight": return { buff: { id: "skysight", name: "Skysight", text: "1 minute: +10 ft speed; you see through mist, fog and smoke." }, log: "calls an elemental blessing (Skysight: +10 ft speed)" };
    case "racial-berserking": return { buff: { id: "berserking", name: "Berserking", text: "This turn: one extra action, only to Attack (one attack), Dash, Disengage, Hide, Utilize, or cast a Rank I spell." }, log: "goes Berserking (an extra action this turn)" };
    default: return {};
  }
}

// ----------------------------------------------------------------- weapons

const SWORDS = ["shortsword", "longsword", "greatsword", "rapier", "scimitar"];
const MACES = ["club", "greatclub", "light-hammer", "mace", "morningstar", "warhammer", "maul", "flail"];
const AXES = ["handaxe", "battleaxe", "greataxe", "throwing-axe"];
const BOWS = ["shortbow", "longbow"];
const FIREARMS = ["blunderbuss", "rifle", "hand-cannon"];

interface WeaponLike { id: string; category: string; properties: string[] }
const thrown = (w: WeaponLike) => w.properties.some((p) => /^Thrown/.test(p));
const twoHanded = (w: WeaponLike) => w.properties.some((p) => /two-handed/i.test(p));
const simple = (w: WeaponLike) => /simple/i.test(w.category);

/** Class weapon proficiencies (Chapter 4 class tables), as weapon ids. */
function classProficient(classId: string, w: WeaponLike): boolean {
  switch (classId) {
    case "warrior": case "paladin": case "hunter": return true;
    case "druid": return simple(w);
    case "rogue": return simple(w) || w.properties.some((p) => /^(Finesse|Light)/.test(p)) || w.id === "fist-weapon"
      || BOWS.includes(w.id) || /crossbow/.test(w.id) || FIREARMS.includes(w.id);
    case "shaman": return simple(w) || ["battleaxe", "handaxe", "flail", "mace", "morningstar", "warhammer", "fist-weapon"].includes(w.id);
    case "priest": return w.id === "dagger" || w.id === "quarterstaff" || (MACES.includes(w.id) && !twoHanded(w));
    case "mage": case "warlock": return w.id === "dagger" || w.id === "quarterstaff" || (SWORDS.includes(w.id) && !twoHanded(w));
    default: return true;
  }
}

/** The racial weapon specialization that covers this weapon, if any (proficiency, and reroll 1s on damage). */
export function racialSpecialization(race: string, w: WeaponLike): string | null {
  if (race === "human" && (SWORDS.includes(w.id) || MACES.includes(w.id))) return "Sword and Mace Specialization";
  if (race === "orc" && AXES.includes(w.id)) return "Axe Specialization";
  if (race === "troll" && (BOWS.includes(w.id) || thrown(w))) return "Bow and Throwing Specialization";
  if (race === "dwarf" && FIREARMS.includes(w.id)) return "Gun Specialization";
  return null;
}

/** Proficient with this weapon (class or race)? Without proficiency you don't add your proficiency bonus to hit. */
export function weaponProficient(c: Character, w: WeaponLike): boolean {
  return classProficient(c.classId, w) || racialSpecialization(c.race, w) != null;
}

/** +1 to hit with firearms (Dwarf Gun Specialization). */
export const racialAttackBonus = (c: Character, w: WeaponLike) => (c.race === "dwarf" && FIREARMS.includes(w.id) ? 1 : 0);

// ----------------------------------------------------------------- reminders

export interface RacialInfo {
  senses: string[];
  resistances: string[];
  /** Advantages and riders to remember at the table. */
  notes: string[];
}

export function racialInfo(c: Character, pb: number, mods: Record<string, number>): RacialInfo {
  const dark = ["dwarf", "night-elf", "gnome", "undead"].includes(c.race) ? ["Darkvision 60 ft"] : [];
  const res: Record<string, string[]> = { dwarf: ["Frost"], "night-elf": ["Nature"], gnome: ["Arcane"], undead: ["Shadow"], tauren: ["Nature"] };
  const notes: Record<string, string[]> = {
    human: ["Advantage on Presence checks to influence Alliance factions (Diplomacy)", "Reroll 1s on sword and mace damage dice"],
    dwarf: ["+1 to hit with firearms (Gun Specialization)"],
    "night-elf": ["Advantage on death saves (Wisp Spirit)"],
    gnome: ["Advantage on Intellect saves (Expansive Mind)", "Proficient with tinker's tools; double proficiency on Engineering checks"],
    orc: ["Advantage on saves to avoid or end Stunned (Hardiness)", "Reroll 1s on axe damage dice", "Your pet or demon gets +1 damage (Command)"],
    undead: ["Holds breath for 1 hour", "Not affected by effects that target only Undead"],
    tauren: [`War Stomp save DC ${8 + mods.sta + pb}`, "Counts as Large for carrying; advantage to end Grappled (Powerful Build)", "Advantage on Herbalism gathering checks (Cultivation)"],
    troll: ["Regeneration: +1 HP at the start of your turn while Bloodied", "Beast Slaying: +1d4 damage to a Beast once per turn; advantage tracking Beasts", "Reroll 1s on bow and thrown damage dice"],
    goblin: ["Best Deals: 10% off at every merchant", "+1 to Initiative (Time Is Money)", "Backpack holds 20 slots (Pack Hobgoblin)", `Rocket Barrage save DC ${8 + mods.int + pb}`],
    skyborne: ["Elemental Insight: +1d4 damage to an Elemental once per turn; advantage on Arcana and Nature checks about Elementals", "Walk on Air: cross up to 10 ft of empty air as part of your move"],
  };
  return { senses: dark, resistances: (res[c.race] ?? []).map((r) => `${r} (minor)`), notes: notes[c.race] ?? [] };
}

/** Troll Regeneration: +1 HP at the start of your turn while Bloodied (half HP or less) and above 0. */
export function regeneration(c: Character, hpMax: number): number {
  return c.race === "troll" && c.state.hp > 0 && c.state.hp <= Math.floor(hpMax / 2) && c.state.hp < hpMax ? 1 : 0;
}
