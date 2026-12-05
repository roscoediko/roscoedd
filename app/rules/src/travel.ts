// Getting around (Chapters 6 and 8): flight paths, riding and mounts, and the Hearthstone.
// Flight points are the Classic ones, placed on a rough 0–100 map of each continent: a flight costs 5c plus 1c
// per map unit (5c to 1s, as Chapter 6 says). You must visit a flight master once before you can fly there.
// Riding is learned at 14th (Apprentice, 60 ft) and 20th level (Journeyman, 70 ft); warlocks and paladins get
// class mounts free. Another race's mount needs Exalted with that race's city (Chapter 8).

import { heroSide, renownOf, standingOf } from "./renown";
import type { Character, GameData } from "./types";

export type Continent = "eastern" | "kalimdor";
export interface FlightPoint { id: string; name: string; zone: string; continent: Continent; side: "Alliance" | "Horde" | "Neutral"; x: number; y: number }

const fp = (id: string, name: string, zone: string, continent: Continent, side: FlightPoint["side"], x: number, y: number): FlightPoint => ({ id, name, zone, continent, side, x, y });
export const FLIGHT_POINTS: FlightPoint[] = [
  // Eastern Kingdoms
  fp("stormwind", "Stormwind", "Elwynn Forest", "eastern", "Alliance", 40, 78), fp("sentinel-hill", "Sentinel Hill", "Westfall", "eastern", "Alliance", 34, 84),
  fp("lakeshire", "Lakeshire", "Redridge Mountains", "eastern", "Alliance", 50, 78), fp("darkshire", "Darkshire", "Duskwood", "eastern", "Alliance", 44, 84),
  fp("ironforge", "Ironforge", "Dun Morogh", "eastern", "Alliance", 46, 62), fp("thelsamar", "Thelsamar", "Loch Modan", "eastern", "Alliance", 54, 62),
  fp("menethil", "Menethil Harbor", "Wetlands", "eastern", "Alliance", 46, 52), fp("refuge-pointe", "Refuge Pointe", "Arathi Highlands", "eastern", "Alliance", 56, 42),
  fp("southshore", "Southshore", "Hillsbrad Foothills", "eastern", "Alliance", 46, 40), fp("aerie-peak", "Aerie Peak", "The Hinterlands", "eastern", "Alliance", 58, 36),
  fp("morgans-vigil", "Morgan's Vigil", "Burning Steppes", "eastern", "Alliance", 50, 72), fp("nethergarde", "Nethergarde Keep", "Blasted Lands", "eastern", "Alliance", 56, 88),
  fp("chillwind", "Chillwind Camp", "Western Plaguelands", "eastern", "Alliance", 46, 30),
  fp("undercity", "Undercity", "Tirisfal Glades", "eastern", "Horde", 40, 24), fp("sepulcher", "The Sepulcher", "Silverpine Forest", "eastern", "Horde", 34, 32),
  fp("tarren-mill", "Tarren Mill", "Hillsbrad Foothills", "eastern", "Horde", 52, 38), fp("hammerfall", "Hammerfall", "Arathi Highlands", "eastern", "Horde", 62, 42),
  fp("revantusk", "Revantusk Village", "The Hinterlands", "eastern", "Horde", 66, 40), fp("kargath", "Kargath", "Badlands", "eastern", "Horde", 56, 68),
  fp("flame-crest", "Flame Crest", "Burning Steppes", "eastern", "Horde", 52, 72), fp("stonard", "Stonard", "Swamp of Sorrows", "eastern", "Horde", 58, 84),
  fp("gromgol", "Grom'gol Base Camp", "Stranglethorn Vale", "eastern", "Horde", 38, 92),
  fp("booty-bay", "Booty Bay", "Stranglethorn Vale", "eastern", "Neutral", 40, 98), fp("thorium-point", "Thorium Point", "Searing Gorge", "eastern", "Neutral", 46, 68),
  fp("lights-hope", "Light's Hope Chapel", "Eastern Plaguelands", "eastern", "Neutral", 62, 26),
  // Kalimdor
  fp("rutheran", "Rut'theran Village", "Teldrassil", "kalimdor", "Alliance", 30, 14), fp("auberdine", "Auberdine", "Darkshore", "kalimdor", "Alliance", 34, 24),
  fp("astranaar", "Astranaar", "Ashenvale", "kalimdor", "Alliance", 38, 38), fp("stonetalon-peak", "Stonetalon Peak", "Stonetalon Mountains", "kalimdor", "Alliance", 30, 44),
  fp("nijels-point", "Nijel's Point", "Desolace", "kalimdor", "Alliance", 30, 54), fp("theramore", "Theramore", "Dustwallow Marsh", "kalimdor", "Alliance", 60, 70),
  fp("feathermoon", "Feathermoon Stronghold", "Feralas", "kalimdor", "Alliance", 24, 72), fp("thalanaar", "Thalanaar", "Feralas", "kalimdor", "Alliance", 40, 70),
  fp("talonbranch", "Talonbranch Glade", "Felwood", "kalimdor", "Alliance", 46, 26),
  fp("orgrimmar", "Orgrimmar", "Durotar", "kalimdor", "Horde", 66, 44), fp("crossroads", "The Crossroads", "The Barrens", "kalimdor", "Horde", 56, 54),
  fp("thunder-bluff", "Thunder Bluff", "Mulgore", "kalimdor", "Horde", 46, 62), fp("camp-taurajo", "Camp Taurajo", "The Barrens", "kalimdor", "Horde", 54, 66),
  fp("sun-rock", "Sun Rock Retreat", "Stonetalon Mountains", "kalimdor", "Horde", 36, 48), fp("splintertree", "Splintertree Post", "Ashenvale", "kalimdor", "Horde", 54, 38),
  fp("zoramgar", "Zoram'gar Outpost", "Ashenvale", "kalimdor", "Horde", 32, 36), fp("shadowprey", "Shadowprey Village", "Desolace", "kalimdor", "Horde", 22, 60),
  fp("freewind", "Freewind Post", "Thousand Needles", "kalimdor", "Horde", 50, 74), fp("mojache", "Camp Mojache", "Feralas", "kalimdor", "Horde", 34, 72),
  fp("brackenwall", "Brackenwall Village", "Dustwallow Marsh", "kalimdor", "Horde", 58, 66), fp("valormok", "Valormok", "Azshara", "kalimdor", "Horde", 66, 32),
  fp("bloodvenom", "Bloodvenom Post", "Felwood", "kalimdor", "Horde", 46, 22),
  fp("ratchet", "Ratchet", "The Barrens", "kalimdor", "Neutral", 66, 58), fp("gadgetzan", "Gadgetzan", "Tanaris", "kalimdor", "Neutral", 58, 88),
  fp("marshals-refuge", "Marshal's Refuge", "Un'Goro Crater", "kalimdor", "Neutral", 44, 86), fp("cenarion-hold", "Cenarion Hold", "Silithus", "kalimdor", "Neutral", 32, 90),
  fp("everlook", "Everlook", "Winterspring", "kalimdor", "Neutral", 58, 18), fp("moonglade", "Nighthaven", "Moonglade", "kalimdor", "Neutral", 52, 14),
];
export const flightPoint = (id?: string) => FLIGHT_POINTS.find((p) => p.id === id);

/** A character's home flight point, known from the start. */
const HOME_FP: Record<string, string> = { human: "stormwind", dwarf: "ironforge", gnome: "ironforge", "night-elf": "rutheran", orc: "orgrimmar", troll: "orgrimmar", tauren: "thunder-bluff", undead: "undercity", goblin: "booty-bay" };
/** A Skyborne hero arrives at their side's capital. */
const homeFlight = (c: Character) => HOME_FP[c.race] ?? (c.race === "skyborne" ? (c.faction === "Horde" ? "orgrimmar" : "stormwind") : undefined);

export interface TravelState {
  /** Riding skill: 1 Apprentice (60 ft), 2 Journeyman (70 ft). */
  riding?: 1 | 2;
  /** Mount ids owned. */
  mounts?: string[];
  /** Flight points discovered. */
  flights?: string[];
  /** The flight point (town) whose inn the Hearthstone is bound to. */
  hearth?: string;
  /** Used since the last long rest. */
  hearthUsed?: boolean;
  /** Riding was learned free as a warlock or paladin: it only counts while the hero is one. */
  freeRiding?: boolean;
}

export interface MountDef { id: string; name: string; race?: string; cls?: string; epic?: boolean; price: number }
const G = 10000;
export const RIDING = [
  { rank: 1 as const, name: "Apprentice Riding", level: 14, price: 20 * G, speed: 60 },
  { rank: 2 as const, name: "Journeyman Riding", level: 20, price: 100 * G, speed: 70 },
];
export const MOUNTS: MountDef[] = [
  { id: "brown-horse", name: "Brown Horse", race: "human", price: 10 * G }, { id: "swift-palomino", name: "Swift Palomino", race: "human", epic: true, price: 50 * G },
  { id: "gray-ram", name: "Gray Ram", race: "dwarf", price: 10 * G }, { id: "swift-gray-ram", name: "Swift Gray Ram", race: "dwarf", epic: true, price: 50 * G },
  { id: "striped-nightsaber", name: "Striped Nightsaber", race: "night-elf", price: 10 * G }, { id: "swift-frostsaber", name: "Swift Frostsaber", race: "night-elf", epic: true, price: 50 * G },
  { id: "red-mechanostrider", name: "Red Mechanostrider", race: "gnome", price: 10 * G }, { id: "swift-green-mechanostrider", name: "Swift Green Mechanostrider", race: "gnome", epic: true, price: 50 * G },
  { id: "timber-wolf", name: "Timber Wolf", race: "orc", price: 10 * G }, { id: "swift-timber-wolf", name: "Swift Timber Wolf", race: "orc", epic: true, price: 50 * G },
  { id: "red-skeletal-horse", name: "Red Skeletal Horse", race: "undead", price: 10 * G }, { id: "purple-skeletal-warhorse", name: "Purple Skeletal Warhorse", race: "undead", epic: true, price: 50 * G },
  { id: "brown-kodo", name: "Brown Kodo", race: "tauren", price: 10 * G }, { id: "great-brown-kodo", name: "Great Brown Kodo", race: "tauren", epic: true, price: 50 * G },
  { id: "emerald-raptor", name: "Emerald Raptor", race: "troll", price: 10 * G }, { id: "swift-blue-raptor", name: "Swift Blue Raptor", race: "troll", epic: true, price: 50 * G },
  { id: "goblin-trike", name: "Goblin Trike", race: "goblin", price: 10 * G }, { id: "goblin-turbo-trike", name: "Goblin Turbo-Trike", race: "goblin", epic: true, price: 50 * G },
  { id: "galestrider", name: "Galestrider", race: "skyborne", price: 10 * G }, { id: "swift-galestrider", name: "Swift Galestrider", race: "skyborne", epic: true, price: 50 * G },
  { id: "felsteed", name: "Felsteed", cls: "warlock", price: 0 }, { id: "dreadsteed", name: "Dreadsteed", cls: "warlock", epic: true, price: 0 },
  { id: "warhorse", name: "Warhorse", cls: "paladin", price: 0 }, { id: "charger", name: "Charger", cls: "paladin", epic: true, price: 0 },
];
export const mountDef = (id?: string) => MOUNTS.find((m) => m.id === id);
/** The city whose Exalted standing lets other races of the faction buy that race's mounts. */
const RACE_CITY: Record<string, string> = { human: "stormwind", dwarf: "ironforge", "night-elf": "darnassus", gnome: "gnomeregan", orc: "orgrimmar", undead: "undercity", tauren: "thunder-bluff", troll: "darkspear", goblin: "steamwheedle" };
const RACE_NAME: Record<string, string> = { human: "Stormwind", dwarf: "Ironforge", "night-elf": "Darnassus", gnome: "Gnomeregan Exiles", orc: "Orgrimmar", undead: "Undercity", tauren: "Thunder Bluff", troll: "Darkspear Trolls", goblin: "the Steamwheedle Cartel" };

type R = { character: Character; error?: string; message?: string };
const classFree = (c: Pick<Character, "classId">) => c.classId === "warlock" || c.classId === "paladin";
const fail = (c: Character, error: string): R => ({ character: c, error });
const done = (c: Character, message: string): R => {
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
};
const coins = (cp: number) => {
  const g = Math.floor(cp / 10000), s = Math.floor((cp % 10000) / 100), c = cp % 100;
  return [g && `${g}g`, s && `${s}s`, (c || (!g && !s)) && `${c}c`].filter(Boolean).join(" ");
};
const sideOf = (c: Character, data: GameData) => heroSide(c, data);

/** A character's travel, with what they start with (their home flight point). */
export function travelOf(c: Character): Required<Pick<TravelState, "mounts" | "flights">> & TravelState {
  const t = c.travel ?? {};
  const home = homeFlight(c);
  // A class mount is only yours while you're of that class; riding learned free as one goes with it.
  const mounts = (t.mounts ?? []).filter((id) => { const m = mountDef(id); return !m?.cls || m.cls === c.classId; });
  const riding = t.freeRiding && !classFree(c) ? undefined : t.riding;
  return { ...t, riding, mounts, flights: [...new Set([...(home ? [home] : []), ...(t.flights ?? [])])] };
}
/** Can this character use that flight master (their side's, or a neutral one)? */
export const canUseFlight = (c: Character, data: GameData, p: FlightPoint) => p.side === "Neutral" || p.side === sideOf(c, data);
/** What a flight between two points costs (5c to 1s by distance); null across the sea. */
export function flightCost(from: FlightPoint, to: FlightPoint): number | null {
  if (from.continent !== to.continent || from.id === to.id) return null;
  return Math.max(5, Math.min(100, Math.round(5 + Math.hypot(from.x - to.x, from.y - to.y))));
}

/** Talk to a flight master: you can fly here from now on. */
export function discoverFlight(orig: Character, data: GameData, pointId: string): R {
  const p = flightPoint(pointId);
  if (!p) return fail(orig, "No such flight point.");
  if (!canUseFlight(orig, data, p)) return fail(orig, `The flight master at ${p.name} won't serve the ${sideOf(orig, data)}.`);
  const t = travelOf(orig);
  if (t.flights.includes(p.id)) return { character: orig };
  const c = structuredClone(orig);
  c.travel = { ...t, flights: [...t.flights, p.id] };
  return done(c, `${c.name} learns the flight path to ${p.name}.`);
}
/** Fly from one known flight point to another, paying the flight master. */
export function fly(orig: Character, data: GameData, fromId: string, toId: string): R & { cost?: number } {
  const from = flightPoint(fromId), to = flightPoint(toId);
  if (!from || !to) return fail(orig, "No such flight point.");
  const t = travelOf(orig);
  if (!t.flights.includes(from.id)) return fail(orig, `${orig.name} hasn't found the flight master at ${from.name} yet.`);
  if (!t.flights.includes(to.id)) return fail(orig, `${orig.name} doesn't know the way to ${to.name}: visit its flight master first.`);
  if (!canUseFlight(orig, data, to) || !canUseFlight(orig, data, from)) return fail(orig, "That flight master won't carry you.");
  const cost = flightCost(from, to);
  if (cost == null) return fail(orig, from.continent !== to.continent ? `${to.name} is across the sea: take a boat or zeppelin.` : "You're already there.");
  if (orig.state.inCombat) return fail(orig, "Not in the middle of a fight.");
  if (orig.money < cost) return fail(orig, `The flight costs ${coins(cost)}; you have ${coins(orig.money)}.`);
  const c = structuredClone(orig);
  c.money -= cost;
  c.state.mounted = undefined;
  return { ...done(c, `${c.name} flies from ${from.name} to ${to.name} (${coins(cost)}).`), cost };
}

/** Bind the Hearthstone to the inn in this town. */
export function bindHearth(orig: Character, pointId: string): R {
  const p = flightPoint(pointId);
  if (!p) return fail(orig, "Bind it at an inn in a town.");
  const c = structuredClone(orig);
  c.travel = { ...travelOf(c), hearth: p.id };
  return done(c, `${c.name}'s Hearthstone is now bound to the inn at ${p.name}.`);
}
/** Use the Hearthstone: 1 minute, then you're at your inn. Once per long rest. */
export function useHearth(orig: Character): R {
  const t = travelOf(orig);
  const p = flightPoint(t.hearth);
  if (!p) return fail(orig, "Your Hearthstone isn't bound to an inn yet: bind it at an innkeeper.");
  if (t.hearthUsed) return fail(orig, "Your Hearthstone is cooling down: it's ready again after a long rest.");
  if (orig.state.inCombat) return fail(orig, "You can't hearth out of a fight (it takes a minute, and damage interrupts it).");
  const c = structuredClone(orig);
  c.travel = { ...t, hearthUsed: true };
  c.state.mounted = undefined;
  return done(c, `${c.name} uses their Hearthstone and returns to the inn at ${p.name}.`);
}

// ----------------------------------------------------------------- riding

/** Why a character can't learn this riding rank (null if they can). Class mounts make it free. */
export function ridingLock(c: Character, rank: 1 | 2): string | null {
  const r = RIDING[rank - 1];
  if (c.level < r.level) return `Needs level ${r.level}.`;
  const have = travelOf(c).riding ?? 0;
  if (have >= rank) return "Already learned.";
  if (have < rank - 1) return `Learn ${RIDING[rank - 2].name} first.`;
  return null;
}
export function learnRiding(orig: Character, rank: 1 | 2, price?: number): R {
  const lock = ridingLock(orig, rank);
  if (lock) return fail(orig, lock);
  const r = RIDING[rank - 1];
  const cost = classFree(orig) ? 0 : price ?? r.price;
  if (orig.money < cost) return fail(orig, `${r.name} costs ${coins(cost)}; you have ${coins(orig.money)}.`);
  const c = structuredClone(orig);
  c.money -= cost;
  const t = travelOf(c);
  c.travel = { ...t, riding: rank, freeRiding: cost === 0 && classFree(c) ? true : undefined };
  // Warlocks and paladins learn their class mount with it.
  const free = MOUNTS.find((m) => m.cls === c.classId && !!m.epic === (rank === 2));
  if (free && !t.mounts.includes(free.id)) c.travel.mounts = [...t.mounts, free.id];
  return done(c, `${c.name} learns ${r.name}${cost ? ` for ${coins(cost)}` : ""}${free ? ` and is granted a ${free.name}` : ""}.`);
}
/** Why a character can't buy this mount (null if they can). */
export function mountLock(c: Character, data: GameData, m: MountDef): string | null {
  const t = travelOf(c);
  if (t.mounts.includes(m.id)) return "Already yours.";
  if (m.cls) return m.cls === c.classId ? `Comes with ${m.epic ? "Journeyman" : "Apprentice"} Riding.` : `Only for ${m.cls === "warlock" ? "warlocks" : "paladins"}.`;
  if ((t.riding ?? 0) < (m.epic ? 2 : 1)) return `Needs ${m.epic ? "Journeyman" : "Apprentice"} Riding.`;
  if (m.race && m.race !== c.race) {
    // Galestriders answer only to the Skyborne; goblins sell their trikes to anyone the Cartel honours.
    if (m.race === "skyborne") return "Only the Skyborne can ride a Galestrider.";
    const mine = sideOf(c, data);
    const theirs = data.races.find((r) => r.id === m.race)?.faction;
    if (theirs !== "Either" && mine !== theirs) return "Not sold to your faction.";
    const city = RACE_CITY[m.race];
    if (standingOf(renownOf(c, data)[city] ?? 0) !== "Exalted") return `Needs Exalted with ${RACE_NAME[m.race]}.`;
  }
  return null;
}
export function buyMount(orig: Character, data: GameData, mountId: string, price?: number): R {
  const m = mountDef(mountId);
  if (!m) return fail(orig, "No such mount.");
  const lock = mountLock(orig, data, m);
  if (lock) return fail(orig, lock);
  const cost = price ?? m.price;
  if (orig.money < cost) return fail(orig, `The ${m.name} costs ${coins(cost)}; you have ${coins(orig.money)}.`);
  const c = structuredClone(orig);
  c.money -= cost;
  const t = travelOf(c);
  c.travel = { ...t, mounts: [...t.mounts, m.id] };
  return done(c, `${c.name} buys a ${m.name} for ${coins(cost)}.`);
}
/** Summon a mount (an action): you move at riding speed, and can't attack or cast until you dismount. */
export function mountUp(orig: Character, mountId?: string): R {
  const t = travelOf(orig);
  if (!t.riding) return fail(orig, "You haven't learned to ride yet (14th level).");
  const owned = t.mounts.map(mountDef).filter((m): m is MountDef => !!m);
  // Pick the best one: an epic mount when you can ride it.
  const m = (mountId ? owned.find((x) => x.id === mountId) : undefined) ?? owned.filter((x) => !x.epic || t.riding === 2).sort((a, b) => Number(!!b.epic) - Number(!!a.epic))[0];
  if (!m) return fail(orig, "You don't have a mount yet.");
  if (m.epic && t.riding !== 2) return fail(orig, "Epic mounts need Journeyman Riding.");
  const c = structuredClone(orig);
  c.state.mounted = m.id;
  return done(c, `${c.name} summons their ${m.name}.`);
}
export function dismount(orig: Character, why = ""): R {
  if (!orig.state.mounted) return { character: orig };
  const c = structuredClone(orig);
  const m = mountDef(c.state.mounted);
  c.state.mounted = undefined;
  return done(c, `${c.name} ${why ? `is knocked from their ${m?.name ?? "mount"} (${why})` : `dismounts`}.`);
}
/** Speed in feet while mounted (null when on foot). */
export function mountedSpeed(c: Character): number | null {
  const m = mountDef(c.state.mounted);
  if (!m) return null;
  return m.epic && (travelOf(c).riding ?? 0) >= 2 ? RIDING[1].speed : RIDING[0].speed;
}
