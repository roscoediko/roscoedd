// Shops: named merchants the DM opens (a blacksmith, a general store, an alchemist) instead of one shop for everything.
// Each shop stocks items from the catalog (Chapter 6), at its own prices and stock; the DM opens it for the party.

import { shopItems, type ShopItem } from "./inventory";
import type { GameData } from "./types";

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
}

/** An item as a shop sells it: its price there and how many are left. */
export interface ShopWare extends ShopItem { listPrice: number; stock?: number }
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
  return shop.items.flatMap((it) => {
    const s = all.get(it.ref);
    if (!s) return [];
    const price = it.price ?? Math.max(1, Math.round((s.price * shop.markup) / 100));
    return [{ ...s, listPrice: s.price, price, ...(it.stock != null ? { stock: it.stock } : {}) }];
  });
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
