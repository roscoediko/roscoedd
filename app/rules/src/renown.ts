// Renown (Chapter 8): a score with each faction, raised by reputation marks. The score sets the standing
// (Hated to Exalted); each standing from Friendly up gives that faction's perk. Characters start Honored with
// their own race's city, Friendly with their faction's other cities, Hostile with the other faction's, and
// druids, shamans and mages start Friendly with their order.

import type { Character, GameData } from "./types";

export interface FactionDef {
  id: string;
  name: string;
  side: "Alliance" | "Horde" | "Neutral";
  /** Perks at Friendly, Honored, Revered, Exalted (Chapter 8, Faction Perks). */
  perks: [string, string, string, string];
  rival?: string;
}

export const RENOWN_FACTIONS: FactionDef[] = [
  { id: "stormwind", name: "Stormwind", side: "Alliance", perks: ["Learn Common, or Weaver's tools", "Tailoring work sessions count double", "A Blessing of the Light: once, add 1d4 to a saving throw", "A squad of Stormwind soldiers, or an SI:7 agent"] },
  { id: "ironforge", name: "Ironforge", side: "Alliance", perks: ["Learn Dwarvish, or Smith's or Mason's tools", "Blacksmithing work sessions count double", "A dwarven relic weapon or armor on loan (return it, or lose 1d4 renown)", "A squad of Ironforge mountaineers"] },
  { id: "darnassus", name: "Darnassus", side: "Alliance", perks: ["Learn Darnassian, or the herbalism kit", "Herbalism: one extra material on a success", "A blessing of Elune: once, advantage on a Spirit saving throw", "A Sentinel captain and three scouts"] },
  { id: "gnomeregan", name: "Gnomeregan Exiles", side: "Alliance", perks: ["Learn Gnomish, or Tinker's tools", "Engineering work sessions count double", "A prototype gadget: once, cast any Rank I spell of your choice (the GM picks the side effect)", "A gnomish battle-tank crew of three"] },
  { id: "orgrimmar", name: "Orgrimmar", side: "Horde", perks: ["Learn Orcish, or Leatherworker's tools", "Leatherworking work sessions count double", "A blessing of the ancestors: once, add 1d4 to an attack roll", "A wolf-rider squad of four grunts"] },
  { id: "undercity", name: "Undercity", side: "Horde", perks: ["Learn Gutterspeak, or Alchemist's supplies", "Alchemy work sessions count double", "An apothecary's draught: once, an extra potion of your tier in a fight", "Two deathguards and a dark ranger"] },
  { id: "thunder-bluff", name: "Thunder Bluff", side: "Horde", perks: ["Learn Taur-ahe, or the herbalism kit", "Herbalism: one extra material on a success", "Charm of An'she: once, advantage on a Stamina saving throw", "A tauren brave war party of four"] },
  { id: "darkspear", name: "Darkspear Trolls", side: "Horde", perks: ["Learn Zandali, or Religion", "Fishing: one extra fish on a success", "A charm of the loa: once, regain 1d8 + level hit points as a bonus action", "A shadow hunter and three headhunters"] },
  { id: "steamwheedle", name: "Steamwheedle Cartel", side: "Neutral", rival: "bloodsail", perks: ["Learn Goblin, or Alchemist's supplies", "Auction House: no deposit, and sales get +10%", "A goblin contraption: once, a free Engineering explosive of your tier", "A cartel captain and six bruisers"] },
  { id: "bloodsail", name: "Bloodsail Buccaneers", side: "Neutral", rival: "steamwheedle", perks: ["A pirate's welcome in Bloodsail coves", "Pirate fences buy loot at a third of its price", "A Bloodsail crew member sails with you for one quest", "A Bloodsail ship and crew for one voyage"] },
  { id: "argent-dawn", name: "Argent Dawn", side: "Neutral", perks: ["Advantage on saves against Charmed from Undead", "A long rest at Light's Hope: one free Rank I heal (as Lesser Heal) within 7 days", "Immunity to disease from the Scourge", "An Argent crusader and four squires"] },
  { id: "cenarion-circle", name: "Cenarion Circle", side: "Neutral", perks: ["Learn Druidic, or Nature", "A long rest in a Circle sanctuary ends one poison or disease", "Advantage on saves against spells for one quest", "A druid of the claw and three wardens"] },
  { id: "earthen-ring", name: "Earthen Ring", side: "Neutral", perks: ["Learn Kalimag (Elemental)", "Untainted elementals are Friendly to you", "Once, summon a minor elemental to fight for 1 minute", "An Earthen Ring farseer"] },
  { id: "kirin-tor", name: "Kirin Tor", side: "Neutral", perks: ["Learn any language a mage could teach", "A favor: an archmage identifies a magic item or answers one Arcana question", "A favor: a portal to any capital you've visited", "An archmage's aid for one adventure"] },
  { id: "thorium", name: "Thorium Brotherhood", side: "Neutral", perks: ["Learn Smith's tools", "Fire resistance recipes; Blacksmithing at Thorium Point counts double", "A fire-proofed cloak: minor resistance to Fire for one quest", "Two Thorium smiths who craft for you at no fee"] },
  { id: "timbermaw", name: "Timbermaw Hold", side: "Neutral", perks: ["Safe passage through the Timbermaw tunnels", "Furbolg traders and ★ recipes", "A furbolg guide for one quest", "A Timbermaw war band of four"] },
];

export const STANDINGS: { name: string; min: number }[] = [
  { name: "Hated", min: -Infinity }, { name: "Hostile", min: -9 }, { name: "Unfriendly", min: -3 }, { name: "Neutral", min: 0 },
  { name: "Friendly", min: 3 }, { name: "Honored", min: 8 }, { name: "Revered", min: 16 }, { name: "Exalted", min: 26 },
];
export const standingOf = (score: number) => [...STANDINGS].reverse().find((s) => score >= s.min)!.name;
/** The perks a score unlocks, Friendly first. */
export const perksAt = (f: FactionDef, score: number) => f.perks.filter((_p, i) => score >= [3, 8, 16, 26][i]);
/** Score needed for the next standing (null at Exalted). */
export const nextStanding = (score: number) => STANDINGS.find((s) => s.min > score) ?? null;

const HOME: Record<string, string> = {
  human: "stormwind", dwarf: "ironforge", "night-elf": "darnassus", gnome: "gnomeregan",
  orc: "orgrimmar", undead: "undercity", tauren: "thunder-bluff", troll: "darkspear",
};
const ORDER: Record<string, string> = { druid: "cenarion-circle", shaman: "earthen-ring", mage: "kirin-tor" };

/** The hero's side: their race's faction, or the side a free people's hero (goblin, Skyborne) chose (Chapter 3). */
export function heroSide(c: Pick<Character, "race" | "faction">, data: GameData): "Alliance" | "Horde" | undefined {
  const f = data.races.find((r) => r.id === c.race)?.faction;
  if (f === "Alliance" || f === "Horde") return f;
  return c.faction;
}

/** Chapter 8, Starting Renown (and Chapter 3: goblins start Honored with the Cartel, Neutral with the other side). */
export function startingRenown(c: Pick<Character, "race" | "classId" | "faction">, data: GameData): Record<string, number> {
  const side = heroSide(c, data);
  const out: Record<string, number> = {};
  for (const f of RENOWN_FACTIONS) {
    if (f.side === "Neutral") continue;
    out[f.id] = f.id === HOME[c.race] ? 8 : f.side === side ? 3 : c.race === "goblin" ? 0 : -4;
  }
  if (c.race === "goblin") out.steamwheedle = 8;
  if (ORDER[c.classId]) out[ORDER[c.classId]] = 3;
  return out;
}

/** A character's renown: their own scores over the starting ones. */
export function renownOf(c: Character, data: GameData): Record<string, number> {
  return { ...startingRenown(c, data), ...(c.renown ?? {}) };
}

/** Earn (or lose) marks with a faction; a rival faction loses as many as you earn. */
export function addRenown(orig: Character, data: GameData, factionId: string, marks: number): { character: Character; error?: string; message?: string } {
  const f = RENOWN_FACTIONS.find((x) => x.id === factionId || x.name === factionId);
  if (!f) return { character: orig, error: "Unknown faction." };
  const m = Math.trunc(marks);
  if (!m) return { character: orig };
  const c = structuredClone(orig);
  const r = renownOf(c, data);
  const before = r[f.id] ?? 0;
  r[f.id] = before + m;
  let rivalText = "";
  if (f.rival && m > 0) {
    const rv = RENOWN_FACTIONS.find((x) => x.id === f.rival)!;
    r[rv.id] = (r[rv.id] ?? 0) - m;
    rivalText = ` (${rv.name}: ${r[rv.id]}, ${standingOf(r[rv.id])})`;
  }
  c.renown = r;
  const now = standingOf(r[f.id]);
  const rose = now !== standingOf(before);
  return { character: c, message: `${c.name} ${m > 0 ? "earns" : "loses"} ${Math.abs(m)} renown with ${f.name}: ${r[f.id]} (${now}${rose ? ", new standing!" : ""})${rivalText}.` };
}
