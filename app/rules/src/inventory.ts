// Bags, gear and shopping (Chapter 6): buy at the listed price, sell at a quarter, equip and unequip.

import { RETIRED_SLOTS } from "./types";
import { SUPPLIES, materialDetail, materialRef } from "./materials";
import { catalog, emptyPack, guessRef, newUid, normalizeInventory, packContents } from "./items";
import { lootSummary } from "./gear";
import { materialInfo, recipeOutputs, parseMaterials, RANK_NAMES } from "./professions";
import { arrange, bagDef } from "./bags";
import type { Character, GameData, InventoryItem, WornSlot } from "./types";

/** "7g 50s", "25c", "2s" -> copper. Prices that aren't for sale ("Drop", "Raid drop") are null. */
export function parsePrice(price: string | undefined): number | null {
  if (!price) return null;
  let total = 0;
  let found = false;
  for (const m of price.matchAll(/(\d+)\s*(g|s|c)\b/g)) {
    found = true;
    total += Number(m[1]) * (m[2] === "g" ? 10000 : m[2] === "s" ? 100 : 1);
  }
  return found ? total : null;
}

export interface ShopItem {
  ref: string;
  name: string;
  group: string;
  price: number; // copper
  detail: string;
  /** Sold in stacks (ammunition: 20). */
  stack?: number;
}

/** Everything a general merchant sells: gear from Chapter 6 and food, drink and potions. */
export function shopItems(data: GameData): ShopItem[] {
  const i = data.items;
  const priceOf = (ref: string): number | null => {
    const [kind, id] = ref.split(":");
    if (kind === "food") return parsePrice(i.food.find((x) => x.id === id)?.price);
    if (kind === "drink") return parsePrice(i.drink.find((x) => x.id === id)?.price);
    if (kind === "potion-heal" || kind === "potion-mana") return parsePrice(i.potions.find((x) => x.id === id)?.price);
    return null;
  };
  const consumables = catalog(data)
    .map((c) => ({ ref: c.ref, name: c.name, group: c.kind === "food" || c.kind === "drink" ? "Food and drink" : c.kind.startsWith("potion") ? "Potions" : "Other", price: priceOf(c.ref), detail: c.detail }))
    .filter((x): x is ShopItem => x.price != null);
  const weapons = i.weapons.map((w) => ({ ref: `weapon:${w.id}`, name: w.name, group: "Weapons", price: parsePrice(w.price), detail: weaponDetail(w) }));
  const armor = i.armor.map((a) => ({ ref: `armor:${a.id}`, name: a.name, group: "Armor", price: parsePrice(a.price), detail: armorDetail(a) }));
  const wands = i.wands.map((w) => ({ ref: `wand:${w.id}`, name: w.name, group: "Wands", price: parsePrice(w.price), detail: `Wand (${w.quality}): ${w.damage}, range ${w.range}` }));
  const ammo = (i.ammo ?? []).map((a) => ({ ref: `ammo:${a.id}`, name: `${a.name} (20)`, group: "Ammunition", price: parsePrice(a.pricePer20), stack: 20,
    detail: `${a.kind === "arrow" ? "Arrows (bows, crossbows)" : "Bullets (guns)"}, Tier ${a.tier}: +${a.bonus} damage. Level ${a.level}+. Half your arrows come back after a fight.` }));
  const bags = (i.bags ?? []).map((b) => ({ ref: `bag:${b.id}`, name: b.name, group: "Bags", price: parsePrice(b.price ?? undefined), detail: bagText(b) }));
  const lights = (i.lights ?? []).map((l) => ({ ref: `light:${l.id}`, name: l.name, group: "Light", price: parsePrice(l.price), detail: lightText(l) }));
  // A trade supplies merchant: vials, thread, flux, salt, spices, coal and wood for crafters (Chapter 5, Vendor supplies).
  const supplies = SUPPLIES.map((m) => ({ ref: materialRef(m.id), name: m.name, group: "Trade supplies", price: m.price, detail: materialDetail(m) }));
  return [...consumables, ...[...weapons, ...armor, ...wands, ...ammo, ...bags, ...lights].filter((x): x is ShopItem => x.price != null), ...supplies];
}

/** "Torch: bright light 20 ft, dim light 20 ft more. Burns 1 hour." */
export const lightText = (l: NonNullable<GameData["items"]["lights"]>[number]) =>
  l.bright || l.dim ? `Light: bright light ${l.bright} ft, dim light ${l.dim} ft more. Burns ${l.burns}. Light it from the map (💡).` : `Fuel: ${l.burns}.`;

/** "Bag: 8 slots", "Quiver: holds 4 stacks of arrows", "Soul bag: holds 10 Soul Shards". */
export const bagText = (b: NonNullable<GameData["items"]["bags"]>[number]) =>
  b.holds === "soul" ? `Soul bag: carry up to ${b.slots} Soul Shards. Goes in a bag slot.`
    : b.holds === "arrow" || b.holds === "bullet" ? `${b.holds === "arrow" ? "Quiver" : "Ammo pouch"}: ${b.slots} slots, ${b.holds}s only (20 per slot). Goes in a bag slot.`
    : b.holds ? `${b.holds === "herb" ? "Herb" : "Enchanting"} pouch: ${b.slots} slots, ${b.holds === "herb" ? "herbs" : "enchanting materials"} only. Goes in a bag slot.`
    : `Bag: ${b.slots} slots. Goes in one of your four bag slots.`;
const weaponDetail = (w: GameData["items"]["weapons"][number]) =>
  `${w.category} weapon: ${w.damage}${w.properties.length ? ` · ${w.properties.join(", ")}` : ""} · Mastery: ${w.mastery}`;
const armorDetail = (a: GameData["items"]["armor"][number]) =>
  a.type === "Shield" ? `Shield: +${a.acBonus} AC` : `${a.type} armor: AC ${a.baseAc}${a.addAgi ? (a.agiMax != null ? ` + Agility (max ${a.agiMax})` : " + Agility") : ""}${a.stealthDisadvantage ? " · Stealth disadvantage" : ""}`;

/** What any item is: rules for consumables, stats for gear, price if it has one. */
export function itemInfo(data: GameData, item: { name: string; ref?: string; conjured?: boolean; loot?: InventoryItem["loot"] }): { detail: string; price: number | null; slot?: "weapon" | "armor" | "shield" | "wand" | "gear" } {
  if (item.loot) return lootInfo(data, item as InventoryItem);
  // No catalog link? Look the name up the way a starting kit does ("Tough jerky", "Herbs I", "Chain mail").
  const ref = item.ref ?? gearRef(data, item.name) ?? guessRef(item.name, data);
  const mat = ref ? materialInfo(ref) : null;
  if (mat) return { detail: mat.detail, price: mat.price };
  const am = ref?.match(/^ammo:(.+)$/);
  if (am) {
    const a = (data.items.ammo ?? []).find((x) => x.id === am[1]);
    if (a) return { detail: `${a.kind === "arrow" ? "Arrows" : "Bullets"}, Tier ${a.tier}: +${a.bonus} damage to ranged hits. Half your arrows come back after a fight.`, price: Math.round((parsePrice(a.pricePer20) ?? 0) / 20) };
  }
  const bag = bagDef(data, item);
  if (bag) return { detail: bagText(bag), price: parsePrice(bag.price ?? undefined) ?? (bag.slots * 100) };
  const sp = ref?.match(/^(gem|healthstone):(.+)$/);
  if (sp) return { detail: sp[1] === "gem" ? `Bonus action: crush it to regain ${sp[2]} Mana. Once per short rest.` : `Bonus action: crush it to regain ${sp[2]} hit points. Once per short rest. Crumbles after 8 hours.`, price: null };
  if (item.conjured) return { detail: `${catalog(data).find((c) => c.ref === ref)?.detail ?? "Conjured"}. Conjured: vanishes at your next long rest.`, price: null };
  const shop = ref ? shopItems(data).find((s) => s.ref === ref) : undefined;
  const cat = ref ? catalog(data).find((c) => c.ref === ref) : undefined;
  // Wands that only drop (Wand of [school], Epic wand) aren't in shops: their stats come from the wand table.
  const wandId = ref?.match(/^wand:(.+)$/)?.[1];
  const wand = !shop && wandId ? data.items.wands.find((w) => w.id === wandId) : undefined;
  if (wand) return { detail: `${wand.quality} wand: ${wand.damage}, range ${wand.range}. Shoot it as an action (a ranged spell attack); it costs no Mana. ${/drop/i.test(wand.price) ? "Found, not bought." : ""}`.trim(), price: parsePrice(wand.price), slot: "wand" };
  if (!shop && !cat) {
    const known = gearNote(item.name) ?? craftedInfo(data, item.name);
    if (known) return known;
  }
  const slot = ref?.startsWith("weapon:") ? "weapon" : ref === "armor:shield" ? "shield" : ref?.startsWith("armor:") ? "armor" : ref?.startsWith("wand:") ? "wand" : undefined;
  return {
    detail: shop?.detail ?? cat?.detail ?? "Adventuring gear. No special rules: ask your DM what it can do.",
    price: shop?.price ?? null,
    slot,
  };
}

const SLOT_NAMES: Record<string, string> = {
  head: "Head", shoulders: "Shoulders", chest: "Chest", wrists: "Wrists", hands: "Hands", waist: "Waist", legs: "Legs", feet: "Feet",
  neck: "Neck", back: "Back", ring: "Ring", trinket: "Trinket", mainHand: "Weapon", offHand: "Off hand", ranged: "Ranged", shield: "Shield",
};
const QUALITY_NAMES: Record<string, string> = { poor: "Poor", common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary" };

/** A dropped item: its quality, slot, base item and bonuses. */
function lootInfo(data: GameData, item: InventoryItem): ReturnType<typeof itemInfo> {
  const l = item.loot!;
  const base = item.ref ? itemInfo(data, { name: item.name, ref: item.ref }) : undefined;
  const parts = [
    `${QUALITY_NAMES[l.quality]}${l.slot ? ` · ${SLOT_NAMES[l.slot]}` : ""}`,
    base && base.slot ? base.detail : "",
    lootSummary(l),
    l.text ?? "",
    !l.slot && l.quality === "poor" ? "Junk: sell it to a merchant." : "",
  ].filter(Boolean);
  const slot = base?.slot ?? (l.slot && !["mainHand", "offHand", "ranged", "chest", "shield"].includes(l.slot) ? "gear" : undefined);
  return { detail: parts.join(". ").replace(/\.\./g, "."), price: l.value || null, slot };
}

/** "Daggers", "Throwing knives", "Chain mail" -> the gear they are. */
export function gearRef(data: GameData, name: string): string | undefined {
  const n = name.toLowerCase().trim();
  const singular = n.replace(/ves$/, "fe").replace(/s$/, "");
  const w = data.items.weapons.find((x) => [n, singular].includes(x.name.toLowerCase()) || [n, singular].includes(x.name.toLowerCase().replace(/ \(.*\)$/, "")));
  if (w) return `weapon:${w.id}`;
  const a = data.items.armor.find((x) => [n, singular].includes(x.name.toLowerCase()));
  if (a) return `armor:${a.id}`;
  const wand = data.items.wands.find((x) => [n, singular].includes(x.name.toLowerCase()));
  return wand ? `wand:${wand.id}` : undefined;
}

type R = { character: Character; error?: string; message?: string };
const clone = (c: Character) => structuredClone(c);
const fail = (c: Character, error: string): R => ({ character: c, error });
const done = (c: Character, message: string): R => {
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
};
const money = (cp: number) => {
  const g = Math.floor(cp / 10000), s = Math.floor((cp % 10000) / 100), c = cp % 100;
  return [g && `${g}g`, s && `${s}s`, (c || (!g && !s)) && `${c}c`].filter(Boolean).join(" ");
};

export function addItem(c: Character, item: Omit<InventoryItem, "uid">) {
  // Gear never stacks; goods stack with the same goods (plain with plain, loot with loot of the same name).
  // Conjured food and water share the real drink's ref but vanish at a long rest: bought or looted goods stay apart.
  const same = item.loot?.slot ? undefined
    : item.dur != null ? undefined
    : c.inventory.find((i) => !i.loot?.slot && i.dur == null && !!i.loot === !!item.loot && !!i.conjured === !!item.conjured
      && (item.ref && !item.loot ? i.ref === item.ref : i.name === item.name));
  if (same) same.qty += item.qty;
  else c.inventory.push({ uid: newUid(), ...item });
}
function removeQty(c: Character, uid: string, qty: number) {
  c.inventory = c.inventory.map((i) => (i.uid === uid ? { ...i, qty: i.qty - qty } : i)).filter((i) => i.qty > 0);
}

/** Buy from a merchant: at the list price, or at a shop's own price. */
export function buy(orig: Character, data: GameData, ref: string, qty = 1, price?: number): R {
  const item = shopItems(data).find((s) => s.ref === ref);
  if (!item) return fail(orig, "The merchant doesn't sell that.");
  const n = Math.max(1, Math.min(99, Math.trunc(qty)));
  const cost = (price ?? item.price) * n;
  if (orig.money < cost) return fail(orig, `That costs ${money(cost)}; you have ${money(orig.money)}.`);
  const c = clone(orig);
  c.money -= cost;
  addItem(c, { name: item.stack ? item.name.replace(/ \(\d+\)$/, "") : item.name, qty: n * (item.stack ?? 1), ref: item.ref });
  const over = (x: Character) => arrange(x, data).overflow.reduce((t, o) => t + o.cells, 0);
  if (over(c) > over(orig)) return fail(orig, "Your bags are full. Make room, or buy a bag first.");
  c.bagCells = arrange(c, data).cells;
  return done(c, `${c.name} buys ${n > 1 ? `${n} × ` : ""}${item.name} for ${money(cost)}.`);
}

/** Vendors pay a quarter of the listed price. */
export function sell(orig: Character, data: GameData, uid: string, qty = 1): R {
  const it = orig.inventory.find((i) => i.uid === uid);
  if (!it) return fail(orig, "That item isn't in your bags.");
  const { price } = itemInfo(data, it);
  if (price == null) return fail(orig, `No merchant price for ${it.name}. Ask your DM what it's worth.`);
  const n = Math.max(1, Math.min(it.qty, Math.trunc(qty)));
  const gain = Math.floor((price * n) / 4);
  const c = clone(orig);
  removeQty(c, uid, n);
  c.money += gain;
  return done(c, `${c.name} sells ${n > 1 ? `${n} × ` : ""}${it.name} for ${money(gain)}.`);
}

export function discard(orig: Character, uid: string, qty = 1): R {
  const it = orig.inventory.find((i) => i.uid === uid);
  if (!it) return fail(orig, "That item isn't in your bags.");
  const n = Math.max(1, Math.min(it.qty, Math.trunc(qty)));
  const c = clone(orig);
  removeQty(c, uid, n);
  return done(c, `${c.name} drops ${n > 1 ? `${n} × ` : ""}${it.name}.`);
}

type Slot = "mainHand" | "offHand" | "ranged" | "armor" | "shield";
const ACCESSORY = new Set<string>(["head", "shoulders", "wrists", "hands", "waist", "legs", "feet", "neck", "back", "ring", "trinket"]);

/** The item to give back when a slot is emptied: the dropped gear worn there, or the plain item. */
function slotItem(c: Character, data: GameData, slot: Slot): Omit<InventoryItem, "uid"> | undefined {
  const id = slot === "shield" ? (c.equipment.shield ? "shield" : undefined) : c.equipment[slot];
  if (!id) return undefined;
  const worn = c.equipment.worn?.[slot];
  const wornId = worn?.ref?.split(":")[1];
  if (worn && (slot === "shield" || wornId === id)) {
    const { uid: _u, ...rest } = worn;
    return { ...rest, qty: 1 };
  }
  const isArmor = slot === "armor" || slot === "shield";
  const wand = data.items.wands.find((x) => x.id === id);
  const name = isArmor ? data.items.armor.find((x) => x.id === id)?.name : wand?.name ?? data.items.weapons.find((x) => x.id === id)?.name;
  return { name: name ?? id, qty: 1, ref: `${isArmor ? "armor" : wand ? "wand" : "weapon"}:${id}` };
}

/** Durability travels with the item: taken off, its pips go on the item; put on, they go on the slot. */
function takeDur(c: Character, slot: string): number | undefined {
  const d = c.equipment.dur?.[slot];
  if (d == null) return undefined;
  const dur = { ...c.equipment.dur };
  delete dur[slot];
  c.equipment = { ...c.equipment, dur };
  return d;
}
function putDur(c: Character, slot: string, d: number | undefined) {
  const dur = { ...(c.equipment.dur ?? {}) };
  if (d == null || d >= 5) delete dur[slot]; else dur[slot] = d;
  c.equipment = { ...c.equipment, dur };
}
const withDur = <T extends object>(it: T, d: number | undefined): T => (d == null ? (({ dur: _d, ...rest }: any) => rest)(it) : { ...it, dur: d });

/** Put gear from the bags on. Whatever was in that slot goes back into the bags. */
export function equip(orig: Character, data: GameData, uid: string, slot?: Slot | WornSlot): R {
  const it = orig.inventory.find((i) => i.uid === uid);
  if (!it) return fail(orig, "That item isn't in your bags.");
  // Accessories (rings, cloaks, boots...): one per slot, two rings and two trinkets.
  if (it.loot?.slot && ACCESSORY.has(it.loot.slot)) {
    const c = clone(orig);
    const worn = { ...(c.equipment.worn ?? {}) };
    const kind = RETIRED_SLOTS[it.loot.slot] ?? it.loot.slot; // an old Bracers counts as Hands
    let at: WornSlot = kind as WornSlot;
    if (kind === "ring" || kind === "trinket") {
      const a = `${kind}1` as WornSlot, b = `${kind}2` as WornSlot;
      at = slot === a || slot === b ? slot : !worn[a] ? a : !worn[b] ? b : a;
    }
    const old = worn[at];
    const oldDur = takeDur(c, at);
    if (old) addItem(c, withDur({ ...old, qty: 1 }, oldDur));
    removeQty(c, uid, 1);
    worn[at] = withDur({ ...it, qty: 1 }, undefined);
    c.equipment = { ...c.equipment, worn };
    putDur(c, at, it.dur);
    return done(c, `${c.name} puts on ${it.name}.`);
  }
  const ref = it.ref ?? gearRef(data, it.name);
  const kind = itemInfo(data, { name: it.name, ref }).slot;
  if (!kind || kind === "gear" || !ref) return fail(orig, `${it.name} isn't something you wear or wield.`);
  const id = ref.split(":")[1];
  const c = clone(orig);
  let target: Slot;
  if (kind === "wand") target = "ranged";
  else if (kind === "armor") target = "armor";
  else if (kind === "shield") target = "shield";
  else {
    const w = data.items.weapons.find((x) => x.id === id)!;
    const ranged = /ranged/i.test(w.category);
    // A dropped weapon replaces the main-hand weapon (or the ranged one); plain spares go to the off hand.
    target = slot === "mainHand" || slot === "offHand" || slot === "ranged" ? slot : ranged ? "ranged" : it.loot || !c.equipment.mainHand ? "mainHand" : "offHand";
    if (target === "offHand" && c.equipment.shield) return fail(orig, "Your off hand holds a shield. Take it off first.");
  }
  if (target === "shield" && c.equipment.offHand) return fail(orig, "Your off hand holds a weapon. Take it off first.");
  // Return what was there.
  const old = slotItem(c, data, target);
  const oldDur = takeDur(c, target);
  if (old) addItem(c, withDur(old, oldDur));
  removeQty(c, uid, 1);
  putDur(c, target, it.dur);
  if (target === "shield") c.equipment.shield = true;
  else c.equipment[target] = id;
  const worn = { ...(c.equipment.worn ?? {}) };
  if (it.loot) worn[target] = withDur({ ...it, ref, qty: 1 }, undefined);
  else delete worn[target];
  c.equipment.worn = worn;
  return done(c, `${c.name} equips ${it.loot ? it.name : it.name.replace(/s$/, "")}.`);
}

export function unequip(orig: Character, data: GameData, slot: Slot | WornSlot): R {
  const c = clone(orig);
  const worn = { ...(c.equipment.worn ?? {}) };
  if (!["mainHand", "offHand", "ranged", "armor", "shield"].includes(slot)) {
    const it = worn[slot];
    if (!it) return fail(orig, "Nothing there.");
    addItem(c, withDur({ ...it, qty: 1 }, takeDur(c, slot)));
    delete worn[slot];
    c.equipment.worn = worn;
    return done(c, `${c.name} takes off ${it.name}.`);
  }
  const s = slot as Slot;
  const item = slotItem(c, data, s);
  if (!item) return fail(orig, "Nothing there.");
  addItem(c, withDur(item, takeDur(c, s)));
  if (s === "shield") c.equipment.shield = false;
  else c.equipment[s] = undefined;
  delete worn[s];
  c.equipment.worn = worn;
  return done(c, `${c.name} takes off ${item.name}.`);
}

// ----------------------------------------------------------------- what other items are
// Starting-kit gear and class reagents (Chapter 4 Starting Equipment; Chapter 6, Reagents). Described in our words.
const GEAR_NOTES: { match: RegExp; detail: string; price?: string }[] = [
  { match: /^explorer'?s pack$/i, detail: "Travel gear in one bundle: a bedroll, a mess kit, a tinderbox, a waterskin and 50 feet of rope. Food, drink and torches are separate items in your bags.", price: "10s" },
  { match: /^burglar'?s pack$/i, detail: "A rogue's bundle: a crowbar, a hammer and pitons, a bag of ball bearings, string and a bell, candles, a tinderbox and 50 feet of rope.", price: "16s" },
  { match: /^priest'?s pack$/i, detail: "A blanket, candles, a tinderbox, an alms box, incense and a censer, spare vestments and a waterskin.", price: "19s" },
  { match: /^scholar'?s pack$/i, detail: "A book of lore, a bottle of ink and a pen, parchment, a little bag of sand and a small knife.", price: "40s" },
  { match: /^thieves'? tools$/i, detail: "Lock picks, a small file and a mirror on a handle. If you're proficient, add your proficiency bonus to checks to pick a lock or disarm a trap.", price: "25s" },
  { match: /^holy symbol$/i, detail: "An emblem of the Light (an amulet, a tabard badge or a small reliquary). A focus for your prayers; it has no rules of its own.", price: "5s" },
  { match: /mistletoe/i, detail: "A sprig of mistletoe: a druid's focus, a sign of the Cenarion way. It has no rules of its own." },
  { match: /totem pouch|^earth totem$/i, detail: "A pouch holding your Earth Totem, the focus a shaman calls totems through. Part of your kit; it has no rules of its own." },
  { match: /^bedroll$/i, detail: "A rolled blanket and sleeping pad for nights on the road.", price: "1s" },
  { match: /^blanket$/i, detail: "A thick wool blanket.", price: "5c" },
  { match: /^mess kit$/i, detail: "A tin cup, a small pot and a plate that nest together, with a spoon.", price: "2c" },
  { match: /^tinderbox$/i, detail: "Flint, steel and tinder. Lights a torch, lantern, candle or campfire: an action for a torch, about a minute for a fire.", price: "5c" },
  { match: /^waterskin$/i, detail: "A leather skin that holds a day's water.", price: "2c" },
  { match: /hempen rope/i, detail: "50 feet of hempen rope. Bursting it takes a DC 17 Strength check; cutting it takes a few moments with a blade.", price: "1s" },
  { match: /^crowbar$/i, detail: "Using it gives advantage on Strength checks where leverage helps (forcing a door, prying open a crate).", price: "2s" },
  { match: /^hammer \(tool\)$/i, detail: "A small hammer for driving pitons and nails. Not a weapon.", price: "1s" },
  { match: /^pitons?$/i, detail: "Iron spikes to hammer into rock or wood: anchors for a rope, or a wedge to hold a door shut.", price: "5c" },
  { match: /^ball bearings$/i, detail: "A pouch of a thousand tiny steel balls. As an action, scatter them over a 10-foot square: anyone who moves through it makes a DC 10 Agility save or falls Prone (moving at half speed avoids it).", price: "1s" },
  { match: /^string/i, detail: "Ten feet of strong twine: a tripwire, a snare, a way to tie a bell to a door.", price: "1c" },
  { match: /^bell$/i, detail: "A small brass bell. Tie it to a door or a tripwire and you'll hear when someone comes.", price: "1s" },
  { match: /^alms box$/i, detail: "A small locked box for donations to the Light.", price: "5s" },
  { match: /^incense$/i, detail: "A block of sweet incense, burned at prayers and rites.", price: "1c" },
  { match: /^censer$/i, detail: "A brass censer on a chain, for burning incense at services.", price: "1s" },
  { match: /^vestments$/i, detail: "Clean ceremonial robes for leading prayers. Not armor.", price: "1s" },
  { match: /^book of lore$/i, detail: "A well-thumbed history of the Eastern Kingdoms. Reading the right chapter can remind you of a name, a place or an old war.", price: "25s" },
  { match: /^ink$/i, detail: "A one-ounce bottle of black ink.", price: "10s" },
  { match: /^ink pen$/i, detail: "A wooden pen with a steel nib.", price: "2c" },
  { match: /^parchment$/i, detail: "A sheet of good parchment for letters, maps and notes.", price: "1s" },
  { match: /^little bag of sand$/i, detail: "Fine sand to dry wet ink.", price: "1c" },
  { match: /^small knife$/i, detail: "A small knife for cutting quills and string. Too small to fight with.", price: "2c" },
  { match: /^flash powder$/i, detail: "Reagent: the rogue's Vanish uses one.", price: "25c" },
  { match: /^blinding powder$/i, detail: "Reagent: the rogue's Blind uses one.", price: "25c" },
  { match: /poison reagent/i, detail: "Reagent: one dose for the rogue's Poisons.", price: "5s" },
  { match: /^runes? of teleportation$/i, detail: "Reagent: the mage's Teleport uses one.", price: "10s" },
  { match: /^runes? of portals$/i, detail: "Reagent: the mage's Portal uses one.", price: "20s" },
  { match: /^ankh$/i, detail: "Reagent: the shaman's Reincarnation uses one.", price: "2s" },
  { match: /^maple seed$/i, detail: "Reagent: the druid's Rebirth uses one.", price: "5s" },
  { match: /^infernal stone$/i, detail: "Reagent: the warlock's Inferno uses one.", price: "50s" },
];
function gearNote(name: string): ReturnType<typeof itemInfo> | null {
  const g = GEAR_NOTES.find((x) => x.match.test(name.trim()));
  return g ? { detail: g.detail, price: parsePrice(g.price) } : null;
}

/** Things professions make or use (Chapter 5): the recipe's own text says what they are. */
const craftIndex = new WeakMap<GameData, { made: Map<string, string>; used: Map<string, string> }>();
function craftedInfo(data: GameData, name: string): ReturnType<typeof itemInfo> | null {
  let idx = craftIndex.get(data);
  if (!idx) {
    idx = { made: new Map(), used: new Map() };
    const strip = (t: string) => t.replace(/\*/g, "").trim();
    for (const p of data.professions ?? []) for (const r of p.recipes ?? []) {
      const what = `Made by ${p.name} (${RANK_NAMES[r.rank] ?? "recipe"}${r.star ? ", ★ rare recipe" : ""}). ${strip(r.effect)}`;
      for (const o of [...recipeOutputs(data, r), { name: r.name }]) if (!idx.made.has(o.name.toLowerCase())) idx.made.set(o.name.toLowerCase(), what);
      for (const n of parseMaterials(r.materials ?? "", p.id, data).items.filter((x) => !x.ref)) {
        const k = n.name.toLowerCase();
        if (!idx.used.has(k)) idx.used.set(k, `A crafting material: ${p.name} uses it for ${r.name}. Find it as loot or buy it where your DM says.`);
      }
    }
    craftIndex.set(data, idx);
  }
  const k = name.toLowerCase().trim();
  const made = idx.made.get(k) ?? idx.made.get(k.replace(/s$/, ""));
  if (made) return { detail: made, price: null };
  const used = idx.used.get(k);
  return used ? { detail: used, price: null } : null;
}

/** Open a pack in the bags: it becomes what's inside (an Explorer's pack: bedroll, mess kit, tinderbox...). */
export function unpack(orig: Character, data: GameData, uid: string): R {
  const it = orig.inventory.find((i) => i.uid === uid);
  const inside = it && packContents(it.name);
  if (!it || !inside) return fail(orig, "That isn't a pack.");
  const c = clone(orig);
  const pack = c.inventory.find((i) => i.uid === uid)!;
  pack.qty -= 1;
  c.inventory = c.inventory.filter((i) => i.qty > 0);
  for (const x of normalizeInventory(inside.map(([q, n]) => (q > 1 ? `${q} ${n}` : n)), data)) { const { uid: _u, ...rest } = x; addItem(c, rest); }
  // What's left is an empty pack: a 6-slot bag to put on.
  const { uid: _p, ...bag } = emptyPack(it.name);
  addItem(c, bag);
  return done(c, `${c.name} unpacks the ${it.name}: ${inside.map(([q, n]) => (q > 1 ? `${q} ${n}` : n)).join(", ")}.`);
}
