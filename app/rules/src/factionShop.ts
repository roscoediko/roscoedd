// Reputation rewards (Chapter 8): what standing buys. A shop can belong to a faction: its merchants give 10% off
// at Honored, 15% at Revered and 20% at Exalted, and won't trade with anyone below Neutral. A faction's
// quartermaster sells its own gear, each piece locked behind a standing (Friendly to Exalted).

import { RENOWN_FACTIONS, renownOf, standingOf } from "./renown";
import type { Character, GameData, LootProps, Scores } from "./types";
import { arrange } from "./bags";

export const REWARD_STANDINGS = ["Friendly", "Honored", "Revered", "Exalted"] as const;
export type RewardStanding = (typeof REWARD_STANDINGS)[number];
const MIN: Record<RewardStanding, number> = { Friendly: 3, Honored: 8, Revered: 16, Exalted: 26 };

/** Percent off at a faction's merchants for this score. */
export const factionDiscount = (score: number) => (score >= 26 ? 20 : score >= 16 ? 15 : score >= 8 ? 10 : 0);
/** Below Neutral, a faction's merchants won't deal with you. */
export const factionTrades = (score: number) => score >= 0;
/** A character's score with a faction. */
export const factionScore = (c: Character, data: GameData, factionId: string) => renownOf(c, data)[factionId] ?? 0;
/** The price this character pays at a faction's shop (list price when the shop has no faction). */
export function factionPrice(c: Character, data: GameData, factionId: string | undefined, price: number) {
  if (!factionId) return price;
  const d = factionDiscount(factionScore(c, data, factionId));
  return Math.max(1, Math.round((price * (100 - d)) / 100));
}

export interface FactionReward { id: string; faction: string; standing: RewardStanding; name: string; price: number; loot: LootProps }

type P = Omit<LootProps, "quality" | "value" | "level"> & { quality?: LootProps["quality"] };
const LEVEL: Record<RewardStanding, number> = { Friendly: 6, Honored: 10, Revered: 14, Exalted: 18 };
const PRICE: Record<RewardStanding, number> = { Friendly: 8000, Honored: 30000, Revered: 120000, Exalted: 400000 };
/** Quality by standing, with the loot system's bonus budget (1 point uncommon, 2 rare, 3 epic). */
const Q: Record<RewardStanding, LootProps["quality"]> = { Friendly: "uncommon", Honored: "rare", Revered: "rare", Exalted: "epic" };
const s = (x: Partial<Scores>) => x;
const slug = (n: string) => n.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** One faction's four rewards: Friendly, Honored, Revered, Exalted. */
function four(faction: string, items: [string, P][]): FactionReward[] {
  return items.map(([name, p], i) => {
    const standing = REWARD_STANDINGS[i];
    const { quality, ...props } = p;
    return { id: slug(name), faction, standing, name, price: PRICE[standing], loot: { quality: quality ?? Q[standing], value: PRICE[standing], level: LEVEL[standing], ...props } };
  });
}

export const FACTION_REWARDS: FactionReward[] = [
  ...four("stormwind", [["Cloak of the Stormwind Guard", { slot: "back", scores: s({ sta: 1 }) }], ["Lion's Crest Signet", { slot: "ring", scores: s({ str: 1, pre: 1 }) }],
    ["Gauntlets of the Royal Guard", { slot: "hands", ac: 1, scores: s({ str: 1 }) }], ["Blade of the Alliance", { slot: "mainHand", weapon: 2, scores: s({ str: 1 }), text: "A Stormwind longsword. Use as a longsword." }]]),
  ...four("ironforge", [["Mountaineer's Boots", { slot: "feet", scores: s({ sta: 1 }) }], ["Bronzebeard Band", { slot: "ring", scores: s({ sta: 1, str: 1 }) }],
    ["Helm of the Great Forge", { slot: "head", ac: 1, scores: s({ sta: 1 }) }], ["Hammer of the Thane", { slot: "mainHand", weapon: 2, scores: s({ sta: 1 }), text: "A dwarven warhammer. Use as a warhammer." }]]),
  ...four("darnassus", [["Sentinel's Cloak", { slot: "back", scores: s({ agi: 1 }) }], ["Moonwell Pendant", { slot: "trinket", scores: s({ spi: 1, int: 1 }) }],
    ["Leggings of the Moonglow", { slot: "legs", scores: s({ agi: 1, spi: 1 }) }], ["Bow of the Silver Moon", { slot: "ranged", weapon: 2, scores: s({ agi: 1 }), text: "A night elf longbow. Use as a longbow." }]]),
  ...four("gnomeregan", [["Tinker's Work Gloves", { slot: "hands", scores: s({ int: 1 }) }], ["Clockwork Ring", { slot: "ring", scores: s({ int: 1, agi: 1 }) }],
    ["Goggles of the Exile", { slot: "head", scores: s({ int: 2 }) }], ["Gyromatic Charm", { slot: "trinket", spell: 1, scores: s({ int: 1 }), text: "Use (once per long rest): +2 AC until the start of your next turn." }]]),
  ...four("orgrimmar", [["Grunt's Cloak", { slot: "back", scores: s({ str: 1 }) }], ["Warsong Signet", { slot: "ring", scores: s({ str: 1, sta: 1 }) }],
    ["Kor'kron Gauntlets", { slot: "hands", ac: 1, scores: s({ str: 1 }) }], ["Axe of the Warchief's Guard", { slot: "mainHand", weapon: 2, scores: s({ str: 1 }), text: "An orcish battleaxe. Use as a battleaxe." }]]),
  ...four("undercity", [["Deathguard Boots", { slot: "feet", scores: s({ sta: 1 }) }], ["Apothecary's Ring", { slot: "ring", scores: s({ int: 1, sta: 1 }) }],
    ["Dark Ranger's Hood", { slot: "head", scores: s({ agi: 1, int: 1 }) }], ["Royal Apothecary's Vial", { slot: "trinket", heal: 1, scores: s({ spi: 1 }), text: "Use (once per long rest): drink it to regain 2d8 + your level hit points." }]]),
  ...four("thunder-bluff", [["Bluffwatcher's Cloak", { slot: "back", scores: s({ sta: 1 }) }], ["Earthmother's Ring", { slot: "ring", scores: s({ spi: 1, sta: 1 }) }],
    ["Plainstrider Leggings", { slot: "legs", scores: s({ agi: 1, sta: 1 }) }], ["Totem of the Bloodhoof", { slot: "trinket", heal: 1, scores: s({ sta: 1 }), text: "Use (once per long rest): you and allies within 10 ft gain 5 temporary hit points." }]]),
  ...four("darkspear", [["Headhunter's Wraps", { slot: "hands", scores: s({ agi: 1 }) }], ["Voodoo Bone Charm", { slot: "trinket", scores: s({ int: 1, spi: 1 }) }],
    ["Shadow Hunter's Mask", { slot: "head", scores: s({ agi: 1, spi: 1 }) }], ["Darkspear Glaive", { slot: "mainHand", weapon: 2, scores: s({ agi: 1 }), text: "A troll glaive. Use as a glaive." }]]),
  ...four("steamwheedle", [["Bruiser's Boots", { slot: "feet", scores: s({ str: 1 }) }], ["Cartel Coin Ring", { slot: "ring", scores: s({ pre: 2 }) }],
    ["Goblin Rocket Gloves", { slot: "hands", scores: s({ agi: 1 }), text: "Use (once per long rest): a rocket blast, 2d6 fire to one creature within 30 ft (Agility save half)." }], ["Baron's Pocket Watch", { slot: "trinket", scores: s({ pre: 1, int: 1 }), text: "Use (once per long rest): reroll one initiative roll." }]]),
  ...four("bloodsail", [["Bloodsail Bandana", { slot: "head", scores: s({ agi: 1 }) }], ["Buccaneer's Ring", { slot: "ring", scores: s({ agi: 1, pre: 1 }) }],
    ["Admiral's Boots", { slot: "feet", scores: s({ agi: 1, sta: 1 }) }], ["Captain's Cutlass", { slot: "mainHand", weapon: 2, scores: s({ agi: 1 }), text: "A pirate's cutlass. Use as a scimitar." }]]),
  ...four("argent-dawn", [["Argent Defender's Cloak", { slot: "back", scores: s({ sta: 1 }) }], ["Seal of the Dawn", { slot: "trinket", scores: s({ spi: 1 }), text: "+1 to attack rolls against Undead." }],
    ["Argent Crusader's Helm", { slot: "head", ac: 1, scores: s({ sta: 1 }) }], ["Blessed Argent Mace", { slot: "mainHand", weapon: 2, scores: s({ spi: 1 }), text: "A blessed mace. Use as a mace. Deals radiant damage to Undead." }]]),
  ...four("cenarion-circle", [["Wardens' Leggings", { slot: "legs", scores: s({ spi: 1 }) }], ["Band of the Circle", { slot: "ring", scores: s({ spi: 1, int: 1 }) }],
    ["Gloves of the Moonkin", { slot: "hands", spell: 1, scores: s({ int: 1 }) }], ["Staff of the Cenarion", { slot: "mainHand", weapon: 1, heal: 1, scores: s({ spi: 1 }), text: "A druid's staff. Use as a quarterstaff." }]]),
  ...four("earthen-ring", [["Farseer's Boots", { slot: "feet", scores: s({ spi: 1 }) }], ["Ring of the Elements", { slot: "ring", scores: s({ int: 1, sta: 1 }) }],
    ["Earthen Ring Helm", { slot: "head", ac: 1, scores: s({ spi: 1 }) }], ["Totem of the Four Winds", { slot: "trinket", spell: 1, heal: 1, scores: s({ spi: 1 }) }]]),
  ...four("kirin-tor", [["Apprentice's Mantle", { slot: "back", scores: s({ int: 1 }) }], ["Violet Signet", { slot: "ring", scores: s({ int: 1, spi: 1 }) }],
    ["Gloves of the Violet Citadel", { slot: "hands", spell: 1, scores: s({ int: 1 }) }], ["Archmage's Focus", { slot: "trinket", spell: 2, scores: s({ int: 1 }) }]]),
  ...four("thorium", [["Thorium Smith's Gloves", { slot: "hands", scores: s({ str: 1 }) }], ["Thorium Ring", { slot: "ring", scores: s({ sta: 1, str: 1 }), text: "Minor resistance to Fire." }],
    ["Fireproof Cloak", { slot: "back", ac: 1, scores: s({ sta: 1 }), text: "Minor resistance to Fire." }], ["Dark Iron Warhammer", { slot: "mainHand", weapon: 2, text: "Use as a warhammer. +1d4 fire damage on a hit." }]]),
  ...four("timbermaw", [["Furbolg Pelt Cloak", { slot: "back", scores: s({ sta: 1 }) }], ["Timbermaw Bead Necklace", { slot: "trinket", scores: s({ spi: 1, sta: 1 }) }],
    ["Deadwood Ritual Totem", { slot: "trinket", spell: 1, scores: s({ spi: 1 }), quality: "rare" }], ["Timbermaw Brawler's Gloves", { slot: "hands", ac: 1, scores: s({ str: 1, sta: 1 }) }]]),
];
export const rewardRef = (r: FactionReward) => `rep:${r.faction}:${r.id}`;
export const rewardByRef = (ref: string) => FACTION_REWARDS.find((r) => rewardRef(r) === ref);
/** A faction's quartermaster stock. */
export const rewardsOf = (factionId: string) => FACTION_REWARDS.filter((r) => r.faction === factionId);

/** Why a character can't buy this reward (null if they can). */
export function rewardLock(c: Character, data: GameData, r: FactionReward): string | null {
  const score = factionScore(c, data, r.faction);
  if (score >= MIN[r.standing]) return null;
  const f = RENOWN_FACTIONS.find((x) => x.id === r.faction);
  return `Needs ${r.standing} with ${f?.name ?? r.faction} (you're ${standingOf(score)}).`;
}

type R = { character: Character; error?: string; message?: string };
/** Buy a quartermaster's reward (price after the faction discount, which the caller works out). */
export function buyReward(orig: Character, data: GameData, ref: string, price?: number, addItem?: (c: Character, item: { name: string; qty: number; loot: LootProps }) => void): R {
  const r = rewardByRef(ref);
  if (!r) return { character: orig, error: "The quartermaster doesn't sell that." };
  const lock = rewardLock(orig, data, r);
  if (lock) return { character: orig, error: lock };
  const cost = price ?? factionPrice(orig, data, r.faction, r.price);
  if (orig.money < cost) return { character: orig, error: `${r.name} costs ${cost >= 10000 ? `${(cost / 10000).toFixed(cost % 10000 ? 2 : 0)}g` : `${cost}c`}; you don't have enough.` };
  const c = structuredClone(orig);
  c.money -= cost;
  addItem?.(c, { name: r.name, qty: 1, loot: structuredClone(r.loot) });
  // Like any purchase: it has to fit in the bags.
  const over = (x: Character) => arrange(x, data).overflow.reduce((t, o) => t + o.cells, 0);
  if (addItem && over(c) > over(orig)) return { character: orig, error: "Your bags are full. Make room, or buy a bag first." };
  if (addItem) c.bagCells = arrange(c, data).cells;
  const message = `${c.name} buys ${r.name} from the quartermaster.`;
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
}
