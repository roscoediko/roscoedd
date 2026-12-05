// Shops: named merchants the DM opens (a blacksmith, a general store, an alchemist) instead of one shop for everything.
// Each shop stocks items from the catalog (Chapter 6), at its own prices and stock; the DM opens it for the party.

import { shopItems, type ShopItem } from "./inventory";
import { FACTION_REWARDS, factionPrice, factionScore, factionTrades, rewardByRef, rewardLock, rewardRef } from "./factionShop";
import { RENOWN_FACTIONS, standingOf } from "./renown";
import { MOUNTS, RIDING, mountDef, mountLock, ridingLock } from "./travel";
import type { Character, GameData, LootProps } from "./types";

export interface ShopStock {
  ref: string;
  /** Copper; overrides the list price and markup. */
  price?: number;
  /** How many are left; unlimited when missing. */
  stock?: number;
}

export interface Shop {
  id: string;
  name: string;
  /** The template it started from. */
  kind: string;
  description?: string;
  /** An NPC card (handout id) for the shopkeeper's portrait. */
  keeper?: string;
  /** Percent of the list price (100 = list price, 120 = 20% dearer). */
  markup: number;
  /** Buys anything at a quarter of its value (as in WoW); otherwise only what it sells. */
  buysAll: boolean;
  items: ShopStock[];
  /** Who can shop here now: everyone, chosen players, or nobody (closed). */
  openFor: "all" | string[] | null;
  /** The faction it belongs to (Chapter 8): discounts at Honored and up, no trade below Neutral; a quartermaster sells its rewards. */
  faction?: string;
}

/** An item as a shop sells it: its price there and how many are left. */
export interface ShopWare extends ShopItem { listPrice: number; stock?: number; /** A quartermaster's reward: its gear. */ loot?: LootProps; /** The standing it needs. */ standing?: string }
export interface ShopView extends Omit<Shop, "items"> { wares: ShopWare[] }

const weapon = (data: GameData, ref: string) => data.items.weapons.find((w) => `weapon:${w.id}` === ref);
const armor = (data: GameData, ref: string) => data.items.armor.find((a) => `armor:${a.id}` === ref);
const isRanged = (data: GameData, s: ShopItem) => /ranged/i.test(weapon(data, s.ref)?.category ?? "");

/** Shop templates: which catalog items each kind of merchant stocks. */
export const SHOP_TEMPLATES: { id: string; name: string; description: string; stocks: (s: ShopItem, data: GameData) => boolean }[] = [
  { id: "general", name: "General goods", description: "Food and drink, torches and lanterns, bags, arrows and shot.",
    stocks: (s) => ["Food and drink", "Light"].includes(s.group) || (s.group === "Bags" && !/quiver|pouch/i.test(s.name)) || (s.group === "Ammunition" && s.price <= 20) },
  { id: "blacksmith", name: "Blacksmith", description: "Melee weapons, mail and plate, shields.",
    stocks: (s, d) => (s.group === "Weapons" && !isRanged(d, s)) || (s.group === "Armor" && ["Medium", "Heavy", "Shield"].includes(armor(d, s.ref)?.type ?? "")) },
  { id: "weaponsmith", name: "Weaponsmith", description: "Every weapon, melee and ranged.", stocks: (s) => s.group === "Weapons" },
  { id: "armorer", name: "Armorer", description: "Armor of every kind, and shields.", stocks: (s) => s.group === "Armor" },
  { id: "bowyer", name: "Bowyer and gunsmith", description: "Bows, crossbows, guns, ammunition, quivers and pouches.",
    stocks: (s, d) => isRanged(d, s) || s.group === "Ammunition" || (s.group === "Bags" && /quiver|pouch/i.test(s.name) && !/herb|enchant|soul/i.test(s.name)) },
  { id: "tailor", name: "Tailor and leatherworker", description: "Cloth and leather armor, bags and pouches.",
    stocks: (s, d) => (s.group === "Armor" && ["Cloth", "Light"].includes(armor(d, s.ref)?.type ?? "")) || s.group === "Bags" },
  { id: "alchemist", name: "Alchemist", description: "Healing and mana potions.", stocks: (s) => s.group === "Potions" },
  { id: "innkeeper", name: "Innkeeper", description: "Food and drink.", stocks: (s) => s.group === "Food and drink" },
  { id: "arcane", name: "Arcane goods", description: "Wands, candles and lanterns.", stocks: (s) => s.group === "Wands" || s.group === "Light" },
  { id: "trade-supplies", name: "Trade supplies", description: "Vials, thread, flux, salt, spices, coal and wood for crafters.", stocks: (s) => s.group === "Trade supplies" },
  { id: "trading-post", name: "Trading post", description: "A bit of everything.", stocks: () => true },
  { id: "quartermaster", name: "Faction quartermaster", description: "Gear for those the faction honors: pick the faction, and each piece unlocks at Friendly, Honored, Revered or Exalted.", stocks: () => false },
  { id: "stable", name: "Riding trainer and stable", description: "Riding lessons from 14th level, and mounts.", stocks: () => false },
  { id: "custom", name: "Empty (stock it yourself)", description: "", stocks: () => false },
];

/** A new shop from a template, closed. */
export function newShop(data: GameData, id: string, kind: string, name?: string): Shop {
  const t = SHOP_TEMPLATES.find((x) => x.id === kind) ?? SHOP_TEMPLATES[SHOP_TEMPLATES.length - 1];
  return {
    id, name: name?.trim() || t.name, kind: t.id, description: t.description, markup: 100, buysAll: true,
    items: shopItems(data).filter((s) => t.stocks(s, data)).map((s) => ({ ref: s.ref })),
    openFor: null,
  };
}

/** What a shop sells and for how much. Items no longer in the catalog are skipped. */
export function shopWares(data: GameData, shop: Shop): ShopWare[] {
  const all = new Map(shopItems(data).map((s) => [s.ref, s]));
  const at = (price: number) => Math.max(1, Math.round((price * shop.markup) / 100));
  const extra: ShopWare[] = [];
  if (shop.kind === "quartermaster" && shop.faction) for (const r of FACTION_REWARDS.filter((x) => x.faction === shop.faction))
    extra.push({ ref: rewardRef(r), name: r.name, group: `${r.standing} rewards`, price: at(r.price), listPrice: r.price, detail: rewardDetail(r.loot), loot: r.loot, standing: r.standing });
  if (shop.kind === "stable") {
    for (const r of RIDING) extra.push({ ref: `ride:${r.rank}`, name: r.name, group: "Riding", price: at(r.price), listPrice: r.price, detail: `From ${r.level}th level. Mounted speed ${r.speed} ft. Warlocks and paladins learn it free, with their class mount.` });
    for (const m of MOUNTS.filter((x) => x.race)) extra.push({ ref: `mount:${m.id}`, name: m.name, group: m.epic ? "Epic mounts" : "Mounts", price: at(m.price), listPrice: m.price, detail: `${m.epic ? "Epic (Journeyman Riding, 70 ft)" : "Apprentice Riding, 60 ft"}. Other races of the faction need Exalted with its city.` });
  }
  return [...extra, ...shop.items.flatMap((it) => {
    const s = all.get(it.ref);
    if (!s) return [];
    const price = it.price ?? Math.max(1, Math.round((s.price * shop.markup) / 100));
    return [{ ...s, listPrice: s.price, price, ...(it.stock != null ? { stock: it.stock } : {}) }];
  })];
}

/** A quartermaster reward's bonuses, in a line. */
function rewardDetail(l: LootProps): string {
  const ab: Record<string, string> = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" };
  const parts = [
    ...Object.entries(l.scores ?? {}).map(([k, v]) => `+${v} ${ab[k] ?? k}`),
    l.weapon ? `+${l.weapon} attack and damage` : "", l.ac ? `+${l.ac} AC` : "", l.spell ? `+${l.spell} spell damage` : "", l.heal ? `+${l.heal} healing` : "",
  ].filter(Boolean);
  return [`${l.slot ? l.slot[0].toUpperCase() + l.slot.slice(1) : "Gear"}, ${l.quality}`, parts.join(", "), l.text ?? ""].filter(Boolean).join(". ").replace(/\.\./g, ".");
}

/** What this character pays for a ware in this shop (the faction discount; free class riding). */
export function warePrice(c: Character, data: GameData, shop: Pick<Shop, "faction">, ware: Pick<ShopWare, "ref" | "price">): number {
  if (ware.ref.startsWith("ride:") && (c.classId === "warlock" || c.classId === "paladin")) return 0;
  const p = factionPrice(c, data, shop.faction, ware.price);
  // Goblins always get the Cartel price: 10% off, or the faction's discount if that's better (Best Deals).
  return c.race === "goblin" ? Math.min(p, Math.max(1, Math.round(ware.price * 0.9))) : p;
}
/** Why this character can't buy a ware here (null if they can). */
export function wareLock(c: Character, data: GameData, shop: Pick<Shop, "faction">, ref: string): string | null {
  if (shop.faction) {
    const score = factionScore(c, data, shop.faction);
    if (!factionTrades(score)) return `${RENOWN_FACTIONS.find((f) => f.id === shop.faction)?.name ?? "They"} won't trade with you (${standingOf(score)}).`;
  }
  if (ref.startsWith("rep:")) { const r = rewardByRef(ref); return r ? rewardLock(c, data, r) : "Not for sale."; }
  if (ref.startsWith("ride:")) return ridingLock(c, Number(ref.slice(5)) === 2 ? 2 : 1);
  if (ref.startsWith("mount:")) { const m = mountDef(ref.slice(6)); return m ? mountLock(c, data, m) : "Not for sale."; }
  return null;
}

export const shopView = (data: GameData, shop: Shop): ShopView => {
  const { items: _i, ...rest } = shop;
  return { ...rest, wares: shopWares(data, shop) };
};

/** Is this shop open to that player? */
export const openTo = (shop: Shop, accountId: string) => shop.openFor === "all" || (Array.isArray(shop.openFor) && shop.openFor.includes(accountId));

/** Will this shop buy an item (with this catalog ref)? */
export function shopBuys(data: GameData, shop: Shop, ref: string | undefined): boolean {
  if (shop.buysAll) return true;
  return !!ref && shop.items.some((i) => i.ref === ref);
}
