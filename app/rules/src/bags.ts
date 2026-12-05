// Bags and Inventory (Chapter 2 optional rule, Chapter 6 bags): the backpack holds 16 slots, and up to four bags
// add more. Stackable goods (ammunition, potions, reagents, food, drink, trade goods) stack 20 per slot; each piece
// of gear takes a slot of its own; equipped gear takes none. Special bags hold one kind of thing: a soul pouch holds
// Soul Shards (the warlock's counter, not slots), an herb or enchanting pouch holds those materials, and a quiver or
// ammo pouch holds arrows or bullets.

import { materialByRef } from "./materials";
import { buy, parsePrice } from "./inventory";
import { newUid } from "./items";
import { formatMoney } from "./classes";
import { shardLimit } from "./actions";
import type { BagDef, BagHolds, Character, GameData, InventoryItem } from "./types";

export const BACKPACK_SLOTS = 16;
/** A goblin's hobgoblin hauls more (Pack Hobgoblin, Chapter 3): 20 slots. */
export const backpackSlots = (c: Pick<Character, "race">) => (c.race === "goblin" ? 20 : BACKPACK_SLOTS);
export const BAG_SLOTS = 4;
export const STACK = 20;

type R = { character: Character; error?: string; message?: string };
const clone = (c: Character) => structuredClone(c);
const fail = (c: Character, error: string): R => ({ character: c, error });
const done = (c: Character, message: string): R => {
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
};

const norm = (s: string) => s.toLowerCase().replace(/\s*\(\d+(?: slots)?\)\s*$/, "").replace(/s$/, "").trim();
/** Is this item a bag, and which? By ref ("bag:woolen-bag"), else by name ("Woolen Bag", "Mooncloth Bag (16 slots)"). */
export function bagDef(data: GameData, item: { name: string; ref?: string }): BagDef | undefined {
  const bags = data.items.bags ?? [];
  const id = item.ref?.match(/^bag:(.+)$/)?.[1];
  if (id) return bags.find((b) => b.id === id);
  if (item.ref) return undefined;
  const n = norm(item.name);
  return bags.find((b) => norm(b.name) === n);
}

/** Throwing weapons sold by the handful: they stack like ammunition. */
export const STACKING_THROWN = new Set(["weapon:throwing-knife", "weapon:dart", "weapon:throwing-axe"]);
/** Gear takes a slot per piece; everything else (ammunition and throwing knives included) stacks 20 per slot. */
export function stacks(data: GameData, item: InventoryItem): boolean {
  if (item.loot?.slot) return false;
  if (STACKING_THROWN.has(item.ref ?? "")) return true;
  if (/^(weapon|armor|wand):/.test(item.ref ?? "") || item.ref === "light:lantern") return false;
  return !bagDef(data, item);
}
export const cellsFor = (data: GameData, item: InventoryItem) => (stacks(data, item) ? Math.ceil(item.qty / STACK) : item.qty);

const HERB_NAMES = /swiftthistle|steelbloom|grave moss|gromsblood|arthas' tears|ghost mushroom|black lotus/i;
const ENCHANT_NAMES = /shard|nexus crystal|dust/i;
/** Can a special bag hold this item? */
export function holds(data: GameData, kind: BagHolds | undefined, item: InventoryItem): boolean {
  if (!kind) return true;
  const ref = item.ref ?? "";
  const mat = materialByRef(ref);
  if (kind === "herb") return mat ? mat.kind === "herb" : !ref && HERB_NAMES.test(item.name);
  if (kind === "enchanting") return mat ? ["dust", "essence", "shard", "crystal"].includes(mat.kind) : !ref && !item.loot?.slot && ENCHANT_NAMES.test(item.name);
  if (kind === "arrow" || kind === "bullet") {
    const a = (data.items.ammo ?? []).find((x) => `ammo:${x.id}` === ref);
    return !!a && a.kind === kind;
  }
  return false; // soul bags hold Soul Shards, which aren't items
}

export interface Container {
  /** "backpack", or the bag slot 0–3. */
  key: "backpack" | number;
  name: string;
  /** Slots in the grid (0 for a soul bag). */
  slots: number;
  /** First cell index in the grid. */
  start: number;
  holds?: BagHolds;
  bag?: InventoryItem;
  def?: BagDef;
}

/** The backpack and each carried bag, with where their cells start. */
export function containers(c: Character, data: GameData): Container[] {
  const out: Container[] = [{ key: "backpack", name: "Backpack", slots: backpackSlots(c), start: 0 }];
  let start = backpackSlots(c);
  (c.equipment.bags ?? []).slice(0, BAG_SLOTS).forEach((bag, i) => {
    if (!bag) return;
    const def = bagDef(data, bag);
    const slots = def?.holds === "soul" ? 0 : def?.slots ?? 0;
    out.push({ key: i, name: bag.name, slots, start, holds: def?.holds, bag, def });
    start += slots;
  });
  return out;
}

export interface Arrangement {
  /** Every cell, in order: the uid of the item there, or null. */
  cells: (string | null)[];
  /** For each cell: the container it belongs to. */
  containerOf: number[];
  containers: Container[];
  /** How many of each item's units sit in each cell. */
  counts: number[];
  /** Items (or parts of stacks) that don't fit. */
  overflow: { item: InventoryItem; cells: number }[];
  used: number;
  total: number;
}

/**
 * Lay the inventory out in the cells: keep each item where the player put it, then fill gaps (special bags first for
 * the things they hold). Whatever doesn't fit is overflow.
 */
export function arrange(c: Character, data: GameData, saved = c.bagCells ?? []): Arrangement {
  const cons = containers(c, data);
  const total = cons.reduce((t, k) => t + k.slots, 0);
  const containerOf: number[] = [];
  cons.forEach((k, i) => { for (let n = 0; n < k.slots; n++) containerOf.push(i); });
  const byUid = new Map(c.inventory.map((i) => [i.uid, i]));
  const need = new Map(c.inventory.map((i) => [i.uid, cellsFor(data, i)]));
  const cells: (string | null)[] = Array(total).fill(null);
  const accepts = (cell: number, item: InventoryItem) => holds(data, cons[containerOf[cell]].holds, item);
  // 1. Keep what's where the player put it.
  for (let i = 0; i < Math.min(saved.length, total); i++) {
    const uid = saved[i];
    const item = uid ? byUid.get(uid) : undefined;
    if (!item || !(need.get(uid!)! > 0) || !accepts(i, item)) continue;
    cells[i] = uid;
    need.set(uid!, need.get(uid!)! - 1);
  }
  // 2. Place the rest: special bags first for what they hold, then the first free general slot.
  const overflow: Arrangement["overflow"] = [];
  for (const item of c.inventory) {
    let left = need.get(item.uid)!;
    const order = [...cells.keys()].sort((a, b) => Number(!cons[containerOf[a]].holds) - Number(!cons[containerOf[b]].holds) || a - b);
    for (const i of order) {
      if (!left) break;
      if (cells[i] === null && accepts(i, item)) { cells[i] = item.uid; left--; }
    }
    if (left) overflow.push({ item, cells: left });
  }
  // 3. Stack sizes per cell: 20 in each, the remainder in the item's last placed cell (overflow holds full stacks).
  const counts = Array(total).fill(0);
  const placed = new Map<string, number>();
  cells.forEach((uid) => { if (uid) placed.set(uid, (placed.get(uid) ?? 0) + 1); });
  const seen = new Map<string, number>();
  cells.forEach((uid, i) => {
    if (!uid) return;
    const item = byUid.get(uid)!;
    if (!stacks(data, item)) { counts[i] = 1; return; }
    const p = placed.get(uid)!, k = (seen.get(uid) ?? 0) + 1;
    seen.set(uid, k);
    const over = overflow.find((o) => o.item.uid === uid)?.cells ?? 0;
    const units = over ? p * STACK : item.qty;
    counts[i] = k < p ? STACK : units - STACK * (p - 1);
  });
  return { cells, containerOf, containers: cons, counts, overflow, used: cells.filter(Boolean).length, total };
}


/** Drag an item from one slot to another: it moves, or swaps with what's there. */
export function moveCell(orig: Character, data: GameData, from: number, to: number): R {
  const a = arrange(orig, data);
  if (![from, to].every((n) => Number.isInteger(n) && n >= 0 && n < a.total)) return fail(orig, "That slot doesn't exist.");
  const uid = a.cells[from];
  if (!uid || from === to) return { character: orig };
  const item = orig.inventory.find((i) => i.uid === uid)!;
  const other = a.cells[to] ? orig.inventory.find((i) => i.uid === a.cells[to]) : undefined;
  const conTo = a.containers[a.containerOf[to]], conFrom = a.containers[a.containerOf[from]];
  if (!holds(data, conTo.holds, item)) return fail(orig, `${conTo.name} only holds ${HOLDS_TEXT[conTo.holds!]}.`);
  if (other && !holds(data, conFrom.holds, other)) return fail(orig, `${conFrom.name} only holds ${HOLDS_TEXT[conFrom.holds!]}.`);
  const c = clone(orig);
  const cells = [...a.cells];
  [cells[from], cells[to]] = [cells[to], cells[from]];
  c.bagCells = cells;
  return { character: c }; // no log line for tidying the bags
}
export const HOLDS_TEXT: Record<BagHolds, string> = {
  soul: "Soul Shards", herb: "herbs", enchanting: "enchanting materials", arrow: "arrows", bullet: "bullets",
};

/** Put a bag from the inventory into a bag slot (the first free one, or the one named; a bag already there comes back out). */
export function equipBag(orig: Character, data: GameData, uid: string, slot?: number): R {
  const it = orig.inventory.find((i) => i.uid === uid);
  if (!it) return fail(orig, "That item isn't in your bags.");
  const def = bagDef(data, it);
  if (!def) return fail(orig, `${it.name} isn't a bag.`);
  const bags = [...(orig.equipment.bags ?? [])];
  while (bags.length < BAG_SLOTS) bags.push(null);
  if (def.holds === "soul" && bags.some((b) => b && bagDef(data, b)?.holds === "soul")) return fail(orig, "You can only carry one soul bag.");
  const at = slot != null && slot >= 0 && slot < BAG_SLOTS ? Math.trunc(slot) : bags.findIndex((b) => !b);
  if (at < 0) return fail(orig, `All ${BAG_SLOTS} bag slots are full. Take one off first.`);
  const c = clone(orig);
  const one: InventoryItem = { ...it, qty: 1 };
  c.inventory = c.inventory.map((i) => (i.uid === uid ? { ...i, qty: i.qty - 1 } : i)).filter((i) => i.qty > 0);
  if (it.qty > 1) one.uid = `${uid}b${Date.now().toString(36).slice(-4)}`;
  const old = bags[at];
  bags[at] = one;
  c.equipment = { ...c.equipment, bags };
  if (old) c.inventory.push(old);
  const r = arrange(c, data);
  if (r.overflow.length > arrange(orig, data).overflow.length) return fail(orig, `Your things wouldn't fit after swapping out ${old!.name}. Make room first.`);
  c.bagCells = r.cells;
  return done(c, `${c.name} puts on ${one.name} (${bagSummary(def)})${old ? `, replacing ${old.name}` : ""}.`);
}

/** Take a bag off: it goes back in the inventory, if everything still fits. */
export function unequipBag(orig: Character, data: GameData, slot: number): R {
  const bags = [...(orig.equipment.bags ?? [])];
  const bag = bags[slot];
  if (!bag) return fail(orig, "That bag slot is empty.");
  const c = clone(orig);
  bags[slot] = null;
  c.equipment = { ...c.equipment, bags };
  c.inventory.push(bag);
  const before = arrange(orig, data).overflow.reduce((t, o) => t + o.cells, 0);
  const r = arrange(c, data);
  if (r.overflow.reduce((t, o) => t + o.cells, 0) > before) return fail(orig, `${bag.name} is too full to take off: there's no room for its contents. Empty it or make room first.`);
  if (bagDef(data, bag)?.holds === "soul" && (c.state.soulShards ?? 0) > shardCapacity(c, data))
    return fail(orig, `Without ${bag.name} you can only carry ${shardCapacity(c, data)} Soul Shards. Spend some first.`);
  c.bagCells = r.cells;
  return done(c, `${c.name} takes off ${bag.name}.`);
}

/** Buy a bag: it goes straight into a free bag slot (so it never needs room in the bags), or into the inventory. */
export function buyBag(orig: Character, data: GameData, ref: string, shopPrice?: number): R {
  const def = bagDef(data, { name: "", ref });
  const price = shopPrice ?? (def?.price ? parsePrice(def.price) : null);
  if (!def || price == null) return fail(orig, "The merchant doesn't sell that bag.");
  if (orig.money < price) return fail(orig, `${def.name} costs ${formatMoney(price)}; you have ${formatMoney(orig.money)}.`);
  const free = (orig.equipment.bags ?? []).filter(Boolean).length < BAG_SLOTS;
  if (!free) return buy(orig, data, ref, 1, price); // all four slots full: it goes in the bags, if there's room
  const c = clone(orig);
  c.money -= price;
  c.inventory.push({ uid: newUid(), name: def.name, qty: 1, ref });
  const e = equipBag(c, data, c.inventory[c.inventory.length - 1].uid);
  if (e.error) return fail(orig, e.error);
  e.character.state.log = e.character.state.log.slice(0, -1);
  return done(e.character, `${c.name} buys ${def.name} for ${formatMoney(price)} and puts it on (${bagSummary(def)}).`);
}
export const bagSummary = (def: BagDef) => (def.holds === "soul" ? `holds ${def.slots} Soul Shards` : `${def.slots} slots${def.holds ? `, ${HOLDS_TEXT[def.holds]} only` : ""}`);

/** Soul Shards a warlock can carry: 5, or a soul bag's capacity. */
export const shardCapacity = (c: Character, _data?: GameData) => shardLimit(c);

/** Room for this many more slots' worth of items? (Buying refuses when the bags are full.) */
export function fits(c: Character, data: GameData): boolean {
  return arrange(c, data).overflow.length === 0;
}

