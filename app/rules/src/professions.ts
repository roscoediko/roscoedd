// Professions (Chapter 5, Part 2): ranks and practice marks, gathering, smelting, crafting consumables,
// gear projects, ★ recipes, disenchanting and enchantments.

import { abilityScores, modifier } from "./derive";
import { addItem } from "./inventory";
import { newUid } from "./items";
import { WORN_SLOTS } from "./gear";
import { MATERIALS, NODES, PRIZED_FINDS, SKINS, DISENCHANT, SMELTING, SMELT_BATCH, materialById, materialByName, materialByRef, materialDetail, materialItem, materialRef, type MaterialDef } from "./materials";
import type { AbilityId, Character, CraftProject, GameData, GearSlot, InventoryItem, LootProps, ProfessionDef, ProfessionState, Quality, RecipeDef, Scores, WornSlot } from "./types";

type R = { character: Character; error?: string; message?: string };
type Rng = () => number;
const clone = (c: Character) => structuredClone(c);
const fail = (c: Character, error: string): R => ({ character: c, error });
const done = (c: Character, message: string): R => {
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
};
const d = (n: number, rng: Rng) => 1 + Math.floor(rng() * n);

export const RANK_NAMES = ["", "Apprentice", "Journeyman", "Expert", "Artisan"];
export const ROMAN = ["", "I", "II", "III", "IV"];
/** Minimum level for each rank, trainer fees (copper) and tier DCs. */
export const RANK_LEVEL = [0, 1, 5, 9, 14];
export const RANK_FEE = [0, 10, 500, 5000, 20000];
export const TIER_DC = [0, 10, 13, 16, 19];
/** Zone tier for a level (Chapter 5, Zone Tiers). */
export const tierForLevel = (level: number) => (level <= 4 ? 1 : level <= 8 ? 2 : level <= 13 ? 3 : 4);

// ----------------------------------------------------------------- materials (named Classic goods: see materials.ts)

export const matRef = materialRef;
export const matName = (id: string) => materialById(id)?.name ?? id;
/** An inventory item of a material, by id ("copper-bar"). */
export function material(id: string, qty: number): Omit<InventoryItem, "uid"> {
  const m = materialById(id);
  if (!m) throw new Error(`No material ${id}`);
  return materialItem(m, qty);
}
/** "mat:copper-bar" -> what it is, for item details. */
export function materialInfo(ref: string): { detail: string; price: number } | null {
  const m = materialByRef(ref);
  return m ? { detail: materialDetail(m), price: m.price } : null;
}
const countRef = (c: Character, ref: string) => c.inventory.filter((i) => i.ref === ref).reduce((t, i) => t + i.qty, 0);
function takeRef(c: Character, ref: string, qty: number) {
  let left = qty;
  c.inventory = c.inventory.map((i) => {
    if (i.ref !== ref || left <= 0) return i;
    const n = Math.min(left, i.qty);
    left -= n;
    return { ...i, qty: i.qty - n };
  }).filter((i) => i.qty > 0);
}
/** A named item in the bags ("Black Lotus", "Shard", "Arcanite Bar"). */
const findNamed = (c: Character, name: string) => {
  const n = name.toLowerCase().replace(/s$/, "");
  // Never gear: a finished Mooncloth Robe isn't Mooncloth.
  return c.inventory.filter((i) => !i.ref?.startsWith("mat:") && !i.loot?.slot && !/^(weapon|armor):/.test(i.ref ?? "") && i.name.toLowerCase().includes(n));
};

// ----------------------------------------------------------------- the professions a character has

export const profDef = (data: GameData, id: string) => data.professions.find((p) => p.id === id);
const SECONDARY = ["cooking", "first-aid", "fishing"];

/** Primaries chosen, then the three secondaries (Apprentice until trained). */
export function professionsOf(c: Character, data: GameData): (ProfessionState & { def: ProfessionDef })[] {
  const own = c.professions ?? [];
  const list = [...own.filter((p) => !SECONDARY.includes(p.id)),
    ...SECONDARY.map((id) => own.find((p) => p.id === id) ?? { id, rank: 1, marks: 0 })];
  return list.map((p) => ({ ...p, def: profDef(data, p.id)! })).filter((p) => p.def);
}
const stateOf = (c: Character, data: GameData, id: string) => professionsOf(c, data).find((p) => p.id === id);
function putState(c: Character, s: ProfessionState) {
  const own = c.professions ?? [];
  const keep: ProfessionState = { id: s.id, rank: s.rank, marks: s.marks, marked: s.marked, gathered: s.gathered, nodes: s.nodes };
  for (const k of Object.keys(keep) as (keyof ProfessionState)[]) if (keep[k] === undefined || keep[k] === false || (k === "nodes" && !keep[k])) delete keep[k];
  c.professions = own.some((p) => p.id === s.id) ? own.map((p) => (p.id === s.id ? keep : p)) : [...own, keep];
}
/** Profession check bonus: ability modifier + proficiency bonus (it counts as a tool proficiency). */
export function professionBonus(c: Character, data: GameData, id: string): number {
  const def = profDef(data, id);
  if (!def) return 0;
  const pb = data.rules.proficiencyBonus[String(c.level)];
  // Gnome Engineering Specialist (Chapter 3): double proficiency on Engineering checks.
  return modifier(abilityScores(c)[def.ability as AbilityId]) + pb + (c.race === "gnome" && id === "engineering" ? pb : 0);
}
/** Primary professions allowed: one at 1st level, two from 3rd. */
export const primarySlots = (level: number) => (level >= 3 ? 2 : 1);

export function chooseProfession(orig: Character, data: GameData, id: string, replace?: string): R {
  const def = profDef(data, id);
  if (!def || def.kind === "secondary") return fail(orig, "Pick a primary profession.");
  const c = clone(orig);
  let prim = (c.professions ?? []).filter((p) => !SECONDARY.includes(p.id));
  if (prim.some((p) => p.id === id)) return fail(orig, `You already have ${def.name}.`);
  if (replace) prim = prim.filter((p) => p.id !== replace);
  if (prim.length >= primarySlots(c.level))
    return fail(orig, c.level < 3 ? "You get your second primary profession at 3rd level." : "You already have two primary professions. Unlearn one first.");
  c.professions = [...prim, { id, rank: 1, marks: 0 }, ...(c.professions ?? []).filter((p) => SECONDARY.includes(p.id))];
  return done(c, `${c.name} learns ${def.name} (Apprentice).${replace ? ` (Unlearned ${profDef(data, replace)?.name}.)` : ""}`);
}

/** Train the next rank: 5 marks, the level, and the trainer's fee (secondaries pay a tenth). */
export function advanceProfession(orig: Character, data: GameData, id: string): R {
  const p = stateOf(orig, data, id);
  if (!p) return fail(orig, "You don't have that profession.");
  if (p.rank >= 4) return fail(orig, `${p.def.name} is already Artisan.`);
  const next = p.rank + 1;
  if (p.marks < 5) return fail(orig, `You need 5 practice marks (you have ${p.marks}).`);
  if (orig.level < RANK_LEVEL[next]) return fail(orig, `${RANK_NAMES[next]} needs level ${RANK_LEVEL[next]}.`);
  const fee = p.def.kind === "secondary" ? RANK_FEE[next] / 10 : RANK_FEE[next];
  if (orig.money < fee) return fail(orig, `The trainer's fee is ${coins(fee)}; you have ${coins(orig.money)}.`);
  const c = clone(orig);
  c.money -= fee;
  putState(c, { ...p, rank: next, marks: 0 });
  return done(c, `${c.name} trains ${p.def.name} to ${RANK_NAMES[next]} (${coins(fee)}).`);
}
const coins = (cp: number) => {
  const g = Math.floor(cp / 10000), s = Math.floor((cp % 10000) / 100), cc = cp % 100;
  return [g && `${g}g`, s && `${s}s`, (cc || (!g && !s)) && `${cc}c`].filter(Boolean).join(" ");
};
/** A practice mark for work at your rank's tier, at most one per profession per day. */
function mark(c: Character, data: GameData, id: string, tier: number, always = false): string {
  const p = stateOf(c, data, id)!;
  if (tier !== p.rank || p.marks >= 5 || (p.marked && !always)) return "";
  putState(c, { ...p, marks: p.marks + 1, marked: true });
  return ` Practice mark ${p.marks + 1}/5.`;
}
/** A long rest is a new day for practice marks. */
export function resetProfessionDay(c: Character): Character {
  const out = c.professions?.some((p) => p.marked || p.gathered) ? { ...c, professions: c.professions.map((p) => ({ ...p, marked: false, gathered: false })) } : c;
  // A long rest gives a work session; unused downtime sessions carry over.
  return sessionsLeft(out) >= 1 ? out : { ...out, craftSessions: 1 };
}

/** Crafting work sessions left: one per long rest, three per downtime day. */
export const sessionsLeft = (c: Character) => c.craftSessions ?? 1;
export const DOWNTIME_SESSIONS = 3;
/** DM: a day of downtime sets work sessions to exactly three per day (leftovers don't add on). */
export function grantDowntime(orig: Character, days = 1): R {
  const n = Math.max(1, Math.min(7, Math.trunc(days)));
  const c = clone(orig);
  c.craftSessions = DOWNTIME_SESSIONS * n;
  return done(c, `${c.name} gets ${n === 1 ? "a day" : `${n} days`} of downtime: ${c.craftSessions} work session${c.craftSessions === 1 ? "" : "s"} to spend.`);
}

/** Gathering professions limited to once per long rest (skinning is once per fight instead). */
export const LIMITED_GATHER = ["herbalism", "mining", "fishing"];
/** Can this character gather now? Says why not. */
export function canGather(c: Character, id: string): { ok: boolean; node: boolean; why?: string } {
  if (!LIMITED_GATHER.includes(id)) return { ok: true, node: false };
  const p = c.professions?.find((x) => x.id === id) ?? { id, rank: 1, marks: 0 } as ProfessionState;
  if (!p.gathered) return { ok: true, node: false };
  if ((p.nodes ?? 0) > 0) return { ok: true, node: true };
  return { ok: false, node: false, why: "You've already gathered since your last long rest. The DM can place a node for another try." };
}
/** DM: place a node (ore vein, herb patch, fishing pool) for one extra gather. */
export function grantNode(orig: Character, data: GameData, id: string): R {
  if (!LIMITED_GATHER.includes(id)) return fail(orig, "Nodes are for herbalism, mining and fishing.");
  const p = stateOf(orig, data, id);
  if (!p) return fail(orig, `${orig.name} doesn't know ${profDef(data, id)?.name ?? id}.`);
  const c = clone(orig);
  const { def: _def, ...st } = p;
  putState(c, { ...st, nodes: (st.nodes ?? 0) + 1 });
  const what = id === "mining" ? "an ore vein" : id === "herbalism" ? "a herb patch" : "a fishing pool";
  return done(c, `The DM places ${what} for ${c.name}.`);
}

// ----------------------------------------------------------------- gathering

export interface CheckRoll {
  /** The check total (d20 + bonus), from digital dice or the player's own roll. */
  total?: number;
  natural?: number;
  /** Take 10 instead of rolling (only when allowed). */
  take10?: boolean;
}

/** The veins, herb patches or waters of a zone tier (Chapter 5, Gathering). */
export const gatherNodes = (id: string, tier: number) => (NODES as Record<string, typeof NODES.mining>)[id]?.[tier] ?? [];
function pickNode(id: string, tier: number, name: string | undefined, rng: Rng) {
  const list = gatherNodes(id, tier);
  const named = name ? list.find((n) => n.name.toLowerCase() === name.toLowerCase()) : undefined;
  if (named) return named;
  let r = rng() * list.reduce((t, n) => t + n.weight, 0);
  for (const n of list) { r -= n.weight; if (r < 0) return n; }
  return list[0];
}
const pick = <T,>(list: T[], rng: Rng) => list[Math.floor(rng() * list.length)];

/**
 * Gather: ore, herbs, leather (skinning) or fish, by name. Herbs, ore and fish use the zone's tier and a node
 * (the GM names it, or one is rolled); skinning uses the creature's level. You can gather a tier no higher than your rank.
 */
export function gather(orig: Character, data: GameData, id: string, opts: CheckRoll & { tier?: number; creatureLevel?: number; extra?: number; node?: string }, rng: Rng = Math.random): R {
  const p = stateOf(orig, data, id);
  if (!p || !["herbalism", "mining", "skinning", "fishing"].includes(id)) return fail(orig, "That isn't a gathering profession you have.");
  const tier = id === "skinning" ? tierForLevel(opts.creatureLevel ?? orig.level) : Math.max(1, Math.min(4, Math.trunc(opts.tier ?? tierForLevel(orig.level))));
  if (tier > p.rank) return fail(orig, `Tier ${ROMAN[tier]} needs ${RANK_NAMES[tier]} ${p.def.name}.`);
  const may = canGather(orig, id);
  if (!may.ok) return fail(orig, may.why!);
  if (opts.total == null) return fail(orig, "Roll the check first.");
  const total = Math.trunc(opts.total);
  const nat = opts.natural ?? 0;
  const dc = TIER_DC[tier];
  const c = clone(orig);
  if (LIMITED_GATHER.includes(id)) {
    const { def: _def, ...st } = p;
    putState(c, may.node ? { ...st, nodes: (st.nodes ?? 1) - 1 } : { ...st, gathered: true });
  }
  const got: string[] = [];
  const give = (mid: string, n: number) => { if (n > 0) { addItem(c, material(mid, n)); got.push(`${n} ${matName(mid)}`); } };
  const pb = data.rules.proficiencyBonus[String(c.level)];
  const success = total >= dc && nat !== 1;
  const by5 = success && total >= dc + 5;
  const prized = (key: string) => {
    if (success && tier === 4 && p.rank >= 4 && (total >= dc + 10 || nat === 20)) { give(PRIZED_FINDS[key], 1); got[got.length - 1] += " (a prized find!)"; }
  };
  if (id === "skinning") {
    const sk = SKINS[tier];
    const heavy = tier === 2 && (opts.creatureLevel ?? 0) >= 7;
    if (!success) give("ruined-leather-scraps", d(4, rng));
    else {
      give(heavy ? sk.extraLeather! : sk.leather, d(4, rng) + d(4, rng) + pb + 2 * Math.max(0, Math.min(10, Math.trunc(opts.extra ?? 0))));
      if (by5) { give(heavy ? "heavy-hide" : sk.hide, 1); give(pick(sk.rare, rng), 1); }
      prized("skinning");
    }
    give(sk.meat, d(2, rng)); // Apprentice perk: meat for Cooking
    return done(c, `${c.name} skins (${total} vs DC ${dc}${success ? "" : ", failed"}): ${got.join(", ")}.${success ? mark(c, data, id, tier) : ""}`);
  }
  const node = pickNode(id, tier, opts.node, rng);
  const at = `${node.name}, ${total} vs DC ${dc}`;
  if (id === "fishing") {
    if (!success) return done(c, `${c.name} fishes (${at}): nothing bites.`);
    give(node.main, d(4, rng) + d(4, rng));
    for (const x of node.extra ?? []) give(x.id, x.fixed ?? Array.from({ length: x.d4 ?? 1 }, () => d(4, rng)).reduce((t, v) => t + v, 0));
    if (by5 && node.rare.length) give(pick(node.rare, rng), 1);
    if (nat === 20) got.push("and something special (a crate, a rare fish… or a boot: ask your DM)");
    return done(c, `${c.name} fishes (${at}): ${got.join(", ")}.${mark(c, data, id, tier)}`);
  }
  if (!success) give(node.main, 1);
  else {
    give(node.main, d(4, rng) + d(4, rng) + pb + (id === "mining" && p.rank >= 4 ? 2 : 0)); // Artisan miners: Deep Vein
    for (const x of node.extra ?? []) give(x.id, x.fixed ?? Array.from({ length: x.d4 ?? 1 }, () => d(4, rng)).reduce((t, v) => t + v, 0));
    if (by5 && node.rare.length) { give(pick(node.rare, rng), 1); got[got.length - 1] += " (a rare find)"; }
    prized(id);
  }
  return done(c, `${c.name} ${id === "mining" ? "mines" : "gathers herbs"} (${at}${success ? "" : ", failed"}): ${got.join(", ")}.${success ? mark(c, data, id, tier) : ""}`);
}

/** What this miner can smelt now, and how many bars the ingredients in their bags would make. */
export function smeltOptions(c: Character, data: GameData) {
  const p = stateOf(c, data, "mining");
  if (!p) return [];
  return SMELTING.filter((r) => r.rank <= p.rank && !r.where).map((r) => ({
    ...r, name: matName(r.bar),
    canMake: Math.min(SMELT_BATCH, Math.min(...r.ingredients.map((x) => Math.floor(countRef(c, matRef(x.id)) / x.qty))) * r.makes),
  }));
}
/** Mining: smelt bars from ore (and alloys from bars), up to 20 bars a batch, at or below your rank. */
export function smelt(orig: Character, data: GameData, barId: string, qty: number): R {
  const p = stateOf(orig, data, "mining");
  if (!p) return fail(orig, "Only miners can smelt.");
  const r = SMELTING.find((x) => x.id === barId || x.bar === barId);
  if (!r) return fail(orig, "That isn't something you can smelt.");
  if (r.rank > p.rank) return fail(orig, `${matName(r.bar)} needs ${RANK_NAMES[r.rank]} Mining.`);
  const want = Math.max(1, Math.min(SMELT_BATCH, Math.trunc(qty)));
  const runs = Math.ceil(want / r.makes);
  const short = r.ingredients.filter((x) => countRef(orig, matRef(x.id)) < x.qty * runs);
  if (short.length) return fail(orig, `You need ${short.map((x) => `${x.qty * runs - countRef(orig, matRef(x.id))} more ${matName(x.id)}`).join(" and ")}.`);
  const c = clone(orig);
  for (const x of r.ingredients) takeRef(c, matRef(x.id), x.qty * runs);
  addItem(c, material(r.bar, runs * r.makes));
  return done(c, `${c.name} smelts ${runs * r.makes} ${matName(r.bar)}${r.makes > 1 ? "s" : ""} from ${r.ingredients.map((x) => `${x.qty * runs} ${matName(x.id)}`).join(" and ")}${r.where ? ` at ${r.where}` : ""}.`);
}

// ----------------------------------------------------------------- recipes

export interface Requirement {
  qty: number;
  name: string;
  /** A material or catalog item: counted by its ref. Without one, any item of that name counts. */
  ref?: string;
  /** Materials that can stand in ("Bronze Bars can replace Copper Bars"). */
  alt?: string[];
}
export interface Requirements {
  items: Requirement[];
  coins: number;
}

/** Bronze is the other Tier I smithing metal: it can stand in for copper. */
const STANDS_IN: Record<string, string[]> = { "mat:copper-bar": ["mat:bronze-bar"] };

/** "1 Peacebloom + 1 Silverleaf + 1 Empty Vial", "12 Copper Bars + 3 Rough Grinding Stones" -> what's needed. */
export function parseMaterials(text: string, _profession?: string, data?: GameData): Requirements {
  const out: Requirements = { items: [], coins: 0 };
  for (const raw of text.replace(/\*/g, "").split(/\s\+\s/)) {
    const part = raw.trim().replace(/\s*\((?:Alchemy|Blacksmithing|Enchanting|Engineering|Leatherworking|Tailoring|Mining|Cooking)\)$/, "");
    if (!part || /^—$/.test(part) || /by size/i.test(part)) continue;
    const cm = part.match(/^(\d+)\s*(c|s|g)$/);
    if (cm) { out.coins += Number(cm[1]) * (cm[2] === "g" ? 10000 : cm[2] === "s" ? 100 : 1); continue; }
    const nm = part.match(/^(\d+)\s+(.+)$/);
    const qty = nm ? Number(nm[1]) : 1, name = (nm ? nm[2] : part).trim();
    const m = materialByName(name);
    if (m) { const ref = materialRef(m.id); out.items.push({ qty, name: m.name, ref, ...(STANDS_IN[ref] ? { alt: STANDS_IN[ref] } : {}) }); continue; }
    const ref = data ? catalogRef(data, name) : undefined;
    out.items.push({ qty, name, ...(ref ? { ref } : {}) });
  }
  return out;
}
/** A recipe ingredient that's an item from the catalog ("1 Minor Healing Potion"). */
function catalogRef(data: GameData, name: string): string | undefined {
  const n = name.toLowerCase();
  const p = data.items.potions.find((x) => n === `${x.name.toLowerCase()} healing potion` || n === `${x.name.toLowerCase()} mana potion`);
  if (p) return `potion-${/mana/.test(n) ? "mana" : "heal"}:${p.id}`;
  return undefined;
}
const haveOf = (c: Character, r: Requirement) => r.ref
  ? [r.ref, ...(r.alt ?? [])].reduce((t, ref) => t + countRef(c, ref), 0)
  : findNamed(c, r.name).reduce((t, i) => t + i.qty, 0);
/** Can the character pay these? Lists what's missing. */
export function missing(c: Character, req: Requirements): string[] {
  const out: string[] = [];
  for (const r of req.items) {
    const have = haveOf(c, r);
    if (have < r.qty) out.push(`${r.qty - have} more ${r.name}${r.alt ? ` (or ${r.alt.map((a) => materialByRef(a)?.name ?? a).join(", ")})` : ""}`);
  }
  if (c.money < req.coins) out.push(coins(req.coins - c.money));
  return out;
}
/** Take the materials (a failed craft can ruin a fraction of them). Returns what was used, for a project. */
function pay(c: Character, req: Requirements, fraction = 1): CraftProject["committed"] {
  const used: CraftProject["committed"] = [];
  for (const r of req.items) {
    let left = Math.ceil(r.qty * fraction);
    if (r.ref) {
      for (const ref of [r.ref, ...(r.alt ?? [])]) {
        const n = Math.min(left, countRef(c, ref));
        if (n) { takeRef(c, ref, n); used.push({ ref, name: materialByRef(ref)?.name ?? r.name, qty: n }); left -= n; }
      }
      continue;
    }
    if (fraction < 1) continue; // rare named things aren't ruined by a failed batch
    for (const it of findNamed(c, r.name)) {
      const n = Math.min(left, it.qty);
      c.inventory = c.inventory.map((i) => (i.uid === it.uid ? { ...i, qty: i.qty - n } : i)).filter((i) => i.qty > 0);
      left -= n;
      if (!left) break;
    }
  }
  if (fraction >= 1) c.money -= req.coins;
  return used;
}

/** Recipes the character can use: basic ones up to their rank, plus ★ and specialization recipes learned. */
export function knownRecipes(c: Character, data: GameData, id: string): RecipeDef[] {
  const p = stateOf(c, data, id);
  if (!p) return [];
  return p.def.recipes.filter((r) => r.rank <= p.rank && ((!r.star && !r.spec) || (c.recipes ?? []).includes(r.id)));
}
/** Is it gear (a project) rather than a consumable? */
export const isGearRecipe = (r: RecipeDef) => r.bySize || (r.star && /\b(Rare|Epic) (items?|set|robe|greataxe|plate|mail|leather)|\bRare items\b|\bEpic\b|helm|breastplate|robe|gauntlets|leggings|vestments/i.test(`${r.name} ${r.effect}`)
  && !/potion|flask|stone|charge|dragonling|device|cloaking/i.test(r.name) && !(/bag/i.test(r.name) && !/robe|gear/i.test(r.name)));
/**
 * A gear recipe that also makes a bag ("Linen gear (Common), Linen Bag (6 slots)", "Mooncloth Robe, Mooncloth Bag (16)"):
 * the bag is crafted at once like a consumable, with its own materials when the recipe lists them.
 */
export function bagOf(r: RecipeDef): { name: string; materials: string } | null {
  const m = r.name.match(/\b([A-Z][a-z]+ Bag)\s*\((\d+)(?: slots)?\)/);
  if (!m || !isGearRecipe(r)) return null;
  return { name: `${m[1]} (${m[2]} slots)`, materials: r.materials.match(/\(bag: ([^)]+)\)/)?.[1] ?? r.materials };
}
/** Enchantments are put on a piece of gear. */
export const enchantSlot = (r: RecipeDef): string | null => r.name.match(/^(Chest|Weapon|Cloak|Boots|Bracers or Gloves):/)?.[1] ?? null;

/** What a consumable recipe can make: potions, bandages, food and ammunition link to the app's items. */
export function recipeOutputs(data: GameData, r: RecipeDef): { name: string; ref?: string; per?: number }[] {
  const i = data.items;

  if (/Potions?$/.test(r.name) && /Healing|Mana/.test(r.name)) {
    const kinds = [/Healing/.test(r.name) && "heal", /Mana/.test(r.name) && "mana"].filter(Boolean) as string[];
    return i.potions.filter((p) => new RegExp(`\\b${p.name}\\b`).test(r.name))
      .flatMap((p) => kinds.map((k) => ({ name: `${p.name} ${k === "heal" ? "Healing" : "Mana"} Potion`, ref: `potion-${k}:${p.id}` })));
  }
  if (i.bandages.length && /^(Heavy )?(Linen|Wool|Silk|Mageweave|Runecloth)\b/.test(r.name)) {
    const found = r.name.split("/").map((n) => n.trim()).map((n) => i.bandages.find((b) => b.name.toLowerCase() === `${n.toLowerCase()} bandage`))
      .filter(Boolean).map((b) => ({ name: b!.name, ref: `bandage:${b!.id}` }));
    if (found.length) return found; // "Woolen Bag (8)" also starts with Wool: not a bandage
  }
  const cooked = r.name.split(",").map((n) => i.cooked.find((f) => f.name.toLowerCase() === n.trim().toLowerCase())).filter(Boolean);
  if (cooked.length) return cooked.map((f) => ({ name: f!.name, ref: `cooked:${f!.id}` }));
  // Parts and components ("Bolt of Linen Cloth", "Rough Blasting Powder", "Transmute: Arcanite Bar") are materials.
  const mat = materialByName(r.name.replace(/^Transmute:\s*/, "").replace(/\s*\(.*?\)\s*/g, "").trim());
  if (mat) return [{ name: mat.name, ref: materialRef(mat.id) }];
  const ammo = r.name.split("/").map((n) => (i.ammo ?? []).find((a) => a.name.toLowerCase().startsWith(n.trim().toLowerCase().split(" ")[0]) && a.name.toLowerCase().includes(n.trim().toLowerCase().split(" ").pop()!.replace(/s$/, ""))))
    .filter(Boolean);
  if (ammo.length && /shot|slug|shell|arrow/i.test(r.name)) return ammo.map((a) => ({ name: a!.name, ref: `ammo:${a!.id}`, per: 20 }));
  const wands = r.name.split("/").map((n) => i.wands.find((w) => w.name.toLowerCase().startsWith(n.trim().toLowerCase().replace(/ magic wand$/, "")) && /magic wand/i.test(w.name))).filter(Boolean);
  if (wands.length && /Wand/.test(r.name)) return wands.map((w) => ({ name: w!.name, ref: `wand:${w!.id}` }));
  // Everything else: split "A / B" into its choices.
  const first = r.name.replace(/\s*\(.*?\)\s*/g, " ").trim();
  const parts = first.split(" / ").map((x) => x.trim());
  if (parts.length > 1) {
    const firstWords = parts[0].split(" ");
    const lastWords = parts[parts.length - 1].split(" ");
    // "Fire / Frost / Arcane Protection Potion": the name is shared at the end ("Fire Protection Potion").
    if (firstWords.length === 1 && lastWords.length > 1 && !lastWords.slice(1).join(" ").toLowerCase().includes(parts[0].toLowerCase()))
      return parts.map((x) => ({ name: x.split(" ").length === 1 ? `${x} ${lastWords.slice(1).join(" ")}` : x }));
    // "Lesser Mana Oil / Brilliant": the name is shared at the start.
    return parts.map((x, n) => ({ name: n > 0 && x.split(" ").length === 1 && firstWords.length > 1 ? `${firstWords.slice(0, -1).join(" ")} ${x}` : x }));
  }
  return [{ name: first }];
}

/** A consumable check: lower tiers succeed; your tier rolls (or takes 10); ★ always rolls at DC + 2. */
function resolveCheck(c: Character, data: GameData, p: ProfessionState & { def: ProfessionDef }, tier: number, star: boolean, roll: CheckRoll) {
  const dc = TIER_DC[tier] + (star ? 2 : 0);
  if (tier < p.rank && !star) return { auto: true, dc, total: 99, nat: 0, margin: 99 };
  if (roll.take10 && star) return null;
  const total = roll.take10 ? 10 + professionBonus(c, data, p.id) : roll.total;
  if (total == null) return null;
  return { auto: false, dc, total, nat: roll.take10 ? 0 : roll.natural ?? 0, margin: total - dc };
}

/** Craft a batch of a consumable (Chapter 5, Crafting Consumables). */
export function craft(orig: Character, data: GameData, id: string, recipeId: string, opts: CheckRoll & { output?: string; slot?: string; ability?: AbilityId }, rng: Rng = Math.random): R {
  const p = stateOf(orig, data, id);
  const r = knownRecipes(orig, data, id).find((x) => x.id === recipeId);
  if (!p || !r) return fail(orig, "You don't know that recipe.");
  const bag = bagOf(r);
  if (isGearRecipe(r) && !(bag && opts.output === bag.name)) return fail(orig, "That's gear: start it as a project.");
  const req = parseMaterials(bag ? bag.materials : r.materials, id, data);
  const short = missing(orig, req);
  if (short.length) return fail(orig, `You need ${short.join(", ")}.`);
  const ench = enchantSlot(r);
  let target: WornSlot | undefined;
  if (ench) {
    target = enchantTarget(orig, ench, opts.slot);
    if (!target) return fail(orig, `Pick a ${ench.toLowerCase()} item you're wearing to enchant.`);
  }
  const chk = resolveCheck(orig, data, p, r.rank, r.star, opts);
  if (!chk) return fail(orig, r.star ? "★ recipes must be rolled." : "Roll the check first.");
  const c = clone(orig);
  const head = `${c.name} crafts ${r.name}${chk.auto ? "" : ` (${chk.total} vs DC ${chk.dc})`}`;
  if (chk.nat === 1 || chk.margin < 0) {
    if (chk.nat === 1 || chk.margin <= -5) {
      pay(c, req, 0.5);
      return done(c, `${head}: failed. Half the materials are ruined.`);
    }
    return done(c, `${head}: failed, but the materials are kept.`);
  }
  pay(c, req);
  let note = "";
  if (ench && target) {
    note = applyEnchant(c, data, target, r, opts.ability);
  } else {
    const outs = bag ? [{ name: bag.name } as { name: string; ref?: string; per?: number }] : recipeOutputs(data, r);
    const out = outs.find((o) => o.name === opts.output) ?? outs[0];
    let n = r.yield * (chk.nat === 20 ? 2 : 1);
    if (id === "alchemy" && p.rank >= 2 && d(6, rng) === 6) { n += 1; note = " (Journeyman perk: one extra)"; }
    const item: Omit<InventoryItem, "uid"> = out.ref ? { name: out.name, qty: n * (out.per ?? 1), ref: out.ref }
      : { name: out.name, qty: n, loot: { quality: bag && r.star ? "rare" : "common", value: 0, text: bag ? `A ${bag.name.match(/\d+/)![0]}-slot bag.` : r.effect } };
    addItem(c, item);
    note = `: ${item.qty} × ${out.name}${chk.nat === 20 ? " (natural 20: double batch!)" : ""}${note}`;
  }
  return done(c, `${head}${note}.${mark(c, data, id, r.rank)}`);
}

// ----------------------------------------------------------------- enchantments

const ENCHANT_SLOTS: Record<string, WornSlot[]> = { Chest: ["armor"], Weapon: ["mainHand", "offHand", "ranged"], Cloak: ["back"], Boots: ["feet"], "Bracers or Gloves": ["wrists", "hands"] };
function enchantTarget(c: Character, kind: string, slot?: string): WornSlot | undefined {
  const allowed = ENCHANT_SLOTS[kind] ?? [];
  const has = (s: WornSlot) => (s === "armor" ? !!c.equipment.armor : s === "mainHand" || s === "offHand" || s === "ranged" ? !!c.equipment[s] : !!c.equipment.worn?.[s]);
  const pick = allowed.find((s) => s === slot && has(s)) ?? (slot ? undefined : allowed.find(has));
  return pick;
}
/** Put the enchantment on the worn item (a plain item becomes a tracked one). One enchantment per item. */
function applyEnchant(c: Character, data: GameData, slot: WornSlot, r: RecipeDef, ability?: AbilityId): string {
  const worn = { ...(c.equipment.worn ?? {}) };
  let item = worn[slot];
  const baseId = slot === "armor" ? c.equipment.armor : slot === "mainHand" || slot === "offHand" || slot === "ranged" ? c.equipment[slot] : undefined;
  const isWand = baseId && data.items.wands.some((w) => w.id === baseId);
  const baseRef = slot === "armor" ? `armor:${baseId}` : baseId ? `${isWand ? "wand" : "weapon"}:${baseId}` : undefined;
  if (!item || (baseRef && item.ref !== baseRef)) {
    const name = data.items.armor.find((a) => `armor:${a.id}` === baseRef)?.name ?? data.items.weapons.find((w) => `weapon:${w.id}` === baseRef)?.name
      ?? data.items.wands.find((w) => `wand:${w.id}` === baseRef)?.name ?? "Gear";
    item = { uid: newUid(), name, qty: 1, ref: baseRef, loot: { quality: "common", value: 0, slot: slot === "armor" ? "chest" : (slot as GearSlot) } };
  }
  const name = r.name.replace(/^[^:]+:\s*/, "");
  const e: NonNullable<LootProps["enchant"]> = { name, text: r.effect };
  const hp = r.effect.match(/Maximum hit points \+(\d+)/i);
  if (hp) e.hpMax = Number(hp[1]);
  const dmg = r.effect.match(/^\+(\d+) weapon damage/i);
  if (dmg) e.damage = Number(dmg[1]);
  if (/to that ability score/i.test(r.effect) || /Strength, Agility, Stamina, Intellect or Spirit/.test(r.name)) {
    const ab = ability && ["str", "agi", "sta", "int", "spi"].includes(ability) ? ability : "sta";
    e.scores = { [ab]: 1 } as Partial<Scores>;
    e.name = `${name.split(":")[0].replace(/Strength, Agility, Stamina, Intellect or Spirit/, ({ str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit" } as Record<string, string>)[ab])}`;
  }
  const old = item.loot?.enchant?.name;
  worn[slot] = { ...item, loot: { ...(item.loot ?? { quality: "common", value: 0 }), enchant: e } };
  c.equipment = { ...c.equipment, worn };
  return `: ${item.name} now has ${e.name}${old ? ` (replacing ${old})` : ""}`;
}

// ----------------------------------------------------------------- gear projects

export type Size = "small" | "medium" | "large";
export const SIZE_COST: Record<Size, number> = { small: 1, medium: 2, large: 3 };
const ACC_SIZE: Record<string, Size> = { wrists: "small", hands: "small", waist: "small", feet: "small", ring: "small", head: "medium", shoulders: "medium", legs: "medium", back: "medium", neck: "small", trinket: "small" };
/** Materials by Size: MU and coins for each rank's by-size gear. */
/** Materials by Size (Chapter 5): each gear family's materials for a small, medium and large piece. */
export const GEAR_BY_SIZE: Record<string, { rank: number; quality: Quality; mats: [string, string, string]; value: [number, number, number] }> = {
  copper: { rank: 1, quality: "common", value: [50, 100, 150], mats: ["4 Copper Bars + 1 Rough Grinding Stone", "8 Copper Bars + 2 Rough Grinding Stones", "12 Copper Bars + 3 Rough Grinding Stones"] },
  iron: { rank: 2, quality: "uncommon", value: [1500, 2500, 4000], mats: ["6 Iron Bars + 1 Heavy Grinding Stone", "10 Iron Bars + 1 Steel Bar + 2 Heavy Grinding Stones", "14 Iron Bars + 2 Steel Bars + 2 Heavy Grinding Stones"] },
  mithril: { rank: 3, quality: "uncommon", value: [6000, 10000, 15000], mats: ["8 Mithril Bars + 1 Solid Grinding Stone", "12 Mithril Bars + 2 Solid Grinding Stones", "16 Mithril Bars + 3 Solid Grinding Stones"] },
  thorium: { rank: 4, quality: "uncommon", value: [10000, 20000, 30000], mats: ["10 Thorium Bars + 1 Dense Grinding Stone", "16 Thorium Bars + 2 Dense Grinding Stones", "20 Thorium Bars + 3 Dense Grinding Stones"] },
  "light leather": { rank: 1, quality: "common", value: [50, 100, 150], mats: ["4 Light Leather + 1 Coarse Thread", "6 Light Leather + 2 Coarse Thread", "8 Light Leather + 1 Cured Light Hide + 2 Coarse Thread"] },
  "medium leather": { rank: 2, quality: "uncommon", value: [1500, 2500, 4000], mats: ["6 Medium Leather + 1 Fine Thread", "8 Medium Leather + 1 Cured Medium Hide + 2 Fine Thread", "10 Heavy Leather + 2 Cured Heavy Hides + 2 Fine Thread"] },
  "thick leather": { rank: 3, quality: "uncommon", value: [6000, 10000, 15000], mats: ["8 Thick Leather + 1 Silken Thread", "10 Thick Leather + 1 Cured Thick Hide + 2 Silken Thread", "14 Thick Leather + 2 Cured Thick Hides + 2 Silken Thread"] },
  "rugged leather": { rank: 4, quality: "uncommon", value: [10000, 20000, 30000], mats: ["8 Rugged Leather + 1 Rune Thread", "12 Rugged Leather + 1 Cured Rugged Hide + 2 Rune Thread", "16 Rugged Leather + 2 Cured Rugged Hides + 2 Rune Thread"] },
  linen: { rank: 1, quality: "common", value: [50, 100, 150], mats: ["2 Bolts of Linen Cloth + 1 Coarse Thread", "3 Bolts of Linen Cloth + 2 Coarse Thread", "4 Bolts of Linen Cloth + 3 Coarse Thread"] },
  woolen: { rank: 2, quality: "uncommon", value: [1500, 2500, 4000], mats: ["2 Bolts of Woolen Cloth + 1 Fine Thread", "3 Bolts of Woolen Cloth + 2 Fine Thread", "4 Bolts of Woolen Cloth + 2 Fine Thread + 1 Gray Dye"] },
  mageweave: { rank: 3, quality: "uncommon", value: [6000, 10000, 15000], mats: ["2 Bolts of Silk Cloth + 1 Silken Thread", "3 Bolts of Mageweave + 2 Silken Thread", "4 Bolts of Mageweave + 2 Heavy Silken Thread"] },
  runecloth: { rank: 4, quality: "uncommon", value: [10000, 20000, 30000], mats: ["3 Bolts of Runecloth + 1 Rune Thread", "4 Bolts of Runecloth + 1 Rune Thread", "5 Bolts of Runecloth + 2 Rune Thread"] },
  goggles: { rank: 2, quality: "uncommon", value: [2500, 2500, 2500], mats: ["2 Bronze Tubes + 4 Medium Leather + 1 Moss Agate", "2 Bronze Tubes + 4 Medium Leather + 1 Moss Agate", "2 Bronze Tubes + 4 Medium Leather + 1 Moss Agate"] },
};
/** A by-size recipe's family: "by size (Copper)". */
export const gearFamily = (r: RecipeDef) => {
  const key = r.materials.match(/by size \(([^)]+)\)/i)?.[1]?.toLowerCase();
  return key && GEAR_BY_SIZE[key] ? GEAR_BY_SIZE[key] : GEAR_BY_SIZE[["", "copper", "iron", "mithril", "thorium"][r.rank]];
};
/** What a by-size piece costs to make. */
export const sizeMaterials = (r: RecipeDef, size: Size) => gearFamily(r).mats[["small", "medium", "large"].indexOf(size)];
const SUFFIX_POINTS: Record<string, AbilityId[]> = {
  "of the Bear": ["str", "sta"], "of the Tiger": ["agi", "str"], "of the Monkey": ["agi", "sta"], "of the Eagle": ["int", "sta"], "of the Owl": ["int", "spi"],
  "of the Whale": ["sta", "spi"], "of the Gorilla": ["str", "int"], "of the Boar": ["str", "spi"], "of the Falcon": ["agi", "int"], "of the Wolf": ["agi", "spi"],
  "of Strength": ["str"], "of Agility": ["agi"], "of Stamina": ["sta"], "of Intellect": ["int"], "of Spirit": ["spi"], "of Command": ["pre"],
};
/** The suffixes a crafter can put on Uncommon gear: the fixed ones in their recipes up to their rank. */
export function craftSuffixes(c: Character, data: GameData, id: string): string[] {
  const text = knownRecipes(c, data, id).filter((r) => r.bySize).map((r) => r.name + " " + r.effect).join(" ");
  const found = [...text.matchAll(/of (?:the )?[A-Z][a-z]+/g)].map((m) => m[0]).filter((s) => s in SUFFIX_POINTS || /of (Healing|Sorcery)/.test(s));
  const list = [...new Set(found)];
  return list.length ? list : Object.keys(SUFFIX_POINTS);
}
/** What a by-size recipe can make: weapons for smiths; armor by type; accessories and cloaks. */
export function craftBases(data: GameData, id: string, r: RecipeDef): { key: string; name: string; size: Size; slot: GearSlot; ref?: string }[] {
  const out: { key: string; name: string; size: Size; slot: GearSlot; ref?: string }[] = [];
  const armorTypes: Record<string, string[]> = { blacksmithing: ["Medium", "Heavy"], leatherworking: /mail/i.test(r.name) ? ["Medium"] : ["Light"], tailoring: ["Cloth"], engineering: [] };
  if (id === "blacksmithing")
    // Apprentice copper and bronze: maces, axes and other hammered weapons only.
    for (const w of data.items.weapons.filter((x) => !/ranged/i.test(x.category) && (r.rank > 1 || /mace|axe|hammer|club|flail|morningstar|pick|maul/i.test(x.name))))
      out.push({ key: `weapon:${w.id}`, name: w.name, ref: `weapon:${w.id}`, slot: "mainHand", size: w.properties.some((p) => /two-handed/i.test(p)) ? "large" : "medium" });
  // Smiths don't make hide, and Apprentice smiths make mail but not plate.
  const smithSkip = (aid: string) => id === "blacksmithing" && (aid === "hide" || (r.rank === 1 && aid === "plate"));
  for (const a of data.items.armor.filter((x) => (armorTypes[id] ?? []).includes(x.type) && !smithSkip(x.id)))
    out.push({ key: `armor:${a.id}`, name: a.name, ref: `armor:${a.id}`, slot: "chest", size: "large" });
  if (id === "blacksmithing") out.push({ key: "armor:shield", name: "Shield", ref: "armor:shield", slot: "shield", size: "medium" });
  const acc = id === "engineering" ? ["head"] : id === "tailoring" || id === "leatherworking" ? ["head", "shoulders", "wrists", "hands", "waist", "legs", "feet", "back"] : ["head", "shoulders", "wrists", "hands", "waist", "legs", "feet"];
  for (const s of acc) out.push({ key: `slot:${s}`, name: WORN_SLOTS.find((w) => w.id === s)?.label ?? s, slot: s as GearSlot, size: ACC_SIZE[s] });
  return out;
}

export interface ProjectChoice {
  base: string; // a craftBases key
  name?: string;
  suffix?: string;
  /** Smiths' Uncommon weapons can be +1 instead of a suffix. */
  plusWeapon?: boolean;
  /** ★ gear: Rare/Epic bonus choice when the recipe doesn't fix one. */
  bonus?: "weapon" | "ac" | "suffix";
}

/** Start a gear project: commit the materials and track progress (Chapter 5, Crafting Gear). */
export function startProject(orig: Character, data: GameData, id: string, recipeId: string, ch: ProjectChoice): R {
  const p = stateOf(orig, data, id);
  const r = knownRecipes(orig, data, id).find((x) => x.id === recipeId);
  if (!p || !r || !isGearRecipe(r)) return fail(orig, "You don't know that gear recipe.");
  const base = craftBases(data, id, r).find((b) => b.key === ch.base) ?? (r.star ? starBase(data, ch.base) : undefined);
  if (!base) return fail(orig, "Pick what to make.");
  let req: Requirements, cost: number, quality: Quality, value: number;
  const props: Partial<LootProps> = {};
  let suffixName = "";
  if (r.bySize) {
    const row = gearFamily(r);
    const i = ["small", "medium", "large"].indexOf(base.size);
    req = parseMaterials(row.mats[i], id, data);
    cost = SIZE_COST[base.size];
    quality = row.quality;
    value = row.value[i];
    if (quality === "uncommon") {
      if (ch.plusWeapon && base.slot === "mainHand" && /\+1 weapons/.test(r.name + r.effect)) props.weapon = 1;
      else {
        const sfx = craftSuffixes(orig, data, id).includes(ch.suffix ?? "") ? ch.suffix! : craftSuffixes(orig, data, id)[0];
        Object.assign(props, suffixProps(sfx, 1));
        suffixName = ` ${sfx}`;
      }
    }
  } else {
    req = parseMaterials(r.materials, id, data);
    const epic = /\bEpic\b/i.test(r.effect) || /raid materials/i.test(r.materials);
    cost = epic ? 15 : 5;
    quality = epic ? "epic" : "rare";
    value = epic ? 0 : r.rank >= 4 ? 50000 : 20000;
    const pts = epic ? 3 : 2;
    const fixed = starBonuses(r.effect);
    if (Object.keys(fixed).length) Object.assign(props, fixed);
    else if (ch.bonus === "weapon" && (base.slot === "mainHand" || base.slot === "ranged")) props.weapon = pts;
    else if (ch.bonus === "ac" && (base.slot === "chest" || base.slot === "shield")) props.ac = pts - 1;
    else {
      const sfx = ch.suffix && ch.suffix in SUFFIX_POINTS ? ch.suffix : "of the Bear";
      Object.assign(props, suffixProps(sfx, pts));
      suffixName = ` ${sfx}`;
    }
    if (/set|\+1 to weapon attack/i.test(r.effect) && !props.text) props.text = r.effect;
    if (props.text) props.text = props.text.replace(/,? or an? \d+-slot bag/i, ""); // the bag is its own craft
  }
  const short = missing(orig, req);
  if (short.length) return fail(orig, `You need ${short.join(", ")}.`);
  const c = clone(orig);
  const committed = pay(c, req);
  const baseName = base.name.replace(/ or vestments$/i, "").replace(/ \(.*\)$/, ""); // "Robe or vestments" → "Robe"
  const name = (ch.name?.trim() || `${defaultMaterialWord(r)} ${baseName}${suffixName}`).slice(0, 60);
  const output: Omit<InventoryItem, "uid"> = quality === "common" && base.ref
    ? { name, qty: 1, ref: base.ref }
    : { name, qty: 1, ...(base.ref ? { ref: base.ref } : {}), loot: { quality, value, slot: base.slot, level: RANK_LEVEL[r.rank] + 2, ...props } };
  const proj: CraftProject = { id: newUid(), profession: id, recipeId: r.id, name, tier: r.bySize ? gearFamily(r).rank : r.rank, star: r.star, cost, progress: 0, output, committed, sessions: 0 };
  c.projects = [...(c.projects ?? []), proj];
  return done(c, `${c.name} starts crafting ${name} (${cost} progress needed).`);
}
function defaultMaterialWord(r: RecipeDef): string {
  const w = r.name.match(/^(Copper and bronze|Iron|Mithril and Truesilver|Thorium|Light leather|Uncommon leather|Uncommon mail|Rugged leather|Linen|Woolen|Silk and mageweave|Runecloth|Engineer's)/i)?.[1] ?? "";
  return ({ "copper and bronze": "Copper", "mithril and truesilver": "Mithril", "light leather": "Light Leather", "uncommon leather": "Tanned", "uncommon mail": "Scaled", "rugged leather": "Rugged", "silk and mageweave": "Mageweave", "engineer's": "Engineer's" } as Record<string, string>)[w.toLowerCase()] ?? (w ? w[0].toUpperCase() + w.slice(1) : "Crafted");
}
function suffixProps(sfx: string, points: number): Partial<LootProps> {
  if (sfx === "of Healing") return { heal: points };
  if (sfx === "of Sorcery") return { spell: points };
  const [a, b] = SUFFIX_POINTS[sfx] ?? ["sta"];
  if (!b) return { scores: { [a]: Math.min(2, points) } };
  if (points === 1) return { scores: { [a]: 1 } };
  if (points === 2) return { scores: { [a]: 1, [b]: 1 } };
  return { scores: { [a]: 2, [b]: 1 } };
}
/** Bonuses a ★ recipe spells out ("+2 Strength", "+2 AC", "+3", "+1 spell damage"). */
function starBonuses(effect: string): Partial<LootProps> {
  const out: Partial<LootProps> = {};
  const names: Record<string, AbilityId> = { strength: "str", agility: "agi", stamina: "sta", intellect: "int", spirit: "spi" };
  const scores: Partial<Scores> = {};
  for (const m of effect.matchAll(/\+(\d) (Strength|Agility|Stamina|Intellect|Spirit)\b/gi)) scores[names[m[2].toLowerCase()]] = Number(m[1]);
  // "2 gear points of Spirit and Intellect": spend the points like a suffix, first ability first.
  const gp = effect.match(/(\d) gear points? of (Strength|Agility|Stamina|Intellect|Spirit)(?: and (Strength|Agility|Stamina|Intellect|Spirit))?/i);
  if (gp && !Object.keys(scores).length) {
    const [pts, a, b] = [Number(gp[1]), names[gp[2].toLowerCase()], gp[3] ? names[gp[3].toLowerCase()] : undefined];
    if (!b) scores[a] = Math.min(2, pts);
    else { scores[a] = pts >= 3 ? 2 : 1; if (pts >= 2) scores[b] = 1; }
  }
  if (Object.keys(scores).length) out.scores = scores;
  const ac = effect.match(/\+(\d) AC/);
  if (ac) out.ac = Number(ac[1]);
  const wpn = effect.match(/(?:greataxe|weapon|sword|mace|hammer|axe), \+(\d)/i);
  if (wpn) out.weapon = Number(wpn[1]);
  const sp = effect.match(/\+(\d) spell damage/);
  if (sp) out.spell = Number(sp[1]);
  const hl = effect.match(/\+(\d) healing/);
  if (hl) out.heal = Number(hl[1]);
  if (Object.keys(out).length || /Use|Chance|set/i.test(effect)) out.text = effect;
  return out;
}
function starBase(data: GameData, key: string): { key: string; name: string; size: Size; slot: GearSlot; ref?: string } | undefined {
  const [kind, id] = key.split(":");
  if (kind === "weapon") { const w = data.items.weapons.find((x) => x.id === id); return w && { key, name: w.name, ref: key, slot: /ranged/i.test(w.category) ? "ranged" : "mainHand", size: "large" }; }
  if (kind === "armor") { const a = data.items.armor.find((x) => x.id === id); return a && { key, name: a.name, ref: key, slot: a.type === "Shield" ? "shield" : "chest", size: "large" }; }
  if (kind === "slot") return { key, name: WORN_SLOTS.find((w) => w.id === id)?.label ?? id, slot: id as GearSlot, size: "medium" };
  return undefined;
}

/** One work session on a project. Lower-tier recipes give +2 automatically; basic recipes can take 10; ★ must roll. */
export function workProject(orig: Character, data: GameData, projectId: string, roll: CheckRoll): R {
  const proj = (orig.projects ?? []).find((x) => x.id === projectId);
  if (!proj) return fail(orig, "No such project.");
  const p = stateOf(orig, data, proj.profession);
  if (!p) return fail(orig, "You no longer have that profession.");
  if (sessionsLeft(orig) < 1) return fail(orig, "No work sessions left. You get one each long rest, or three for a day of downtime (ask your DM).");
  let gain: number, how: string;
  if (proj.tier < p.rank && !proj.star) { gain = 2; how = "an easy recipe for you"; }
  else {
    if (roll.take10 && proj.star) return fail(orig, "★ recipes must be rolled.");
    const dc = TIER_DC[proj.tier] + (proj.star ? 2 : 0);
    const total = roll.take10 ? 10 + professionBonus(orig, data, p.id) : roll.total;
    if (total == null) return fail(orig, "Roll the check first.");
    const nat = roll.take10 ? 0 : roll.natural ?? 0;
    const m = total - dc;
    gain = nat === 20 ? 3 : nat === 1 || m <= -5 ? -1 : m < 0 ? 0 : m >= 5 ? 2 : 1;
    how = `${total} vs DC ${dc}${nat === 20 ? ", natural 20" : nat === 1 ? ", natural 1" : ""}`;
  }
  const c = clone(orig);
  c.craftSessions = sessionsLeft(orig) - 1;
  const left = ` (${c.craftSessions} session${c.craftSessions === 1 ? "" : "s"} left)`;
  const progress = Math.max(0, proj.progress + gain);
  const label = gain > 0 ? `+${gain}` : gain < 0 ? "setback, −1" : "+0";
  if (progress >= proj.cost) {
    c.projects = (c.projects ?? []).filter((x) => x.id !== proj.id);
    addItem(c, proj.output);
    return done(c, `${c.name} works on ${proj.name} (${how}): ${label}. Finished! ${proj.name} is in the bags.${mark(c, data, proj.profession, proj.tier, true)}${left}`);
  }
  c.projects = (c.projects ?? []).map((x) => (x.id === proj.id ? { ...x, progress, sessions: x.sessions + 1 } : x));
  return done(c, `${c.name} works on ${proj.name} (${how}): ${label}, ${progress}/${proj.cost}.${left}`);
}

/** Give up: half the committed materials come back. */
export function abandonProject(orig: Character, projectId: string): R {
  const proj = (orig.projects ?? []).find((x) => x.id === projectId);
  if (!proj) return fail(orig, "No such project.");
  const c = clone(orig);
  c.projects = (c.projects ?? []).filter((x) => x.id !== projectId);
  for (const m of proj.committed) if (Math.floor(m.qty / 2)) addItem(c, { name: m.name, ref: m.ref, qty: Math.floor(m.qty / 2) });
  return done(c, `${c.name} abandons ${proj.name}; half the materials come back.`);
}

// ----------------------------------------------------------------- recipes from drops; disenchanting

const RECIPE_ITEM = /^(Recipe|Pattern|Plans|Formula|Schematic|Manual):\s*(.+)$/i;
/** A "Recipe: …" item in the bags that matches a ★ recipe of a profession you have. */
export function recipeForItem(c: Character, data: GameData, item: { name: string }): { prof: ProfessionDef; recipe: RecipeDef } | null {
  const m = item.name.match(RECIPE_ITEM);
  if (!m) return null;
  // "Formula: Enchant Weapon - Crusader" and "Formula: Weapon: Crusader" both name ★ Weapon: Crusader.
  const norm = (t: string) => t.toLowerCase().replace(/\benchant\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  const want = norm(m[2]);
  if (!want) return null;
  for (const p of professionsOf(c, data))
    for (const r of p.def.recipes) {
      const full = norm(r.name), head = norm(r.name.split(" (")[0]);
      if ((r.star || r.spec) && (full.includes(want) || want.includes(head))) return { prof: p.def, recipe: r };
    }
  return null;
}
export function learnRecipe(orig: Character, data: GameData, recipeId: string, fromUid?: string): R {
  const all = professionsOf(orig, data).flatMap((p) => p.def.recipes.map((r) => ({ p, r })));
  const hit = all.find((x) => x.r.id === recipeId);
  if (!hit) return fail(orig, "None of your professions uses that recipe.");
  if ((orig.recipes ?? []).includes(recipeId)) return fail(orig, `You already know ${hit.r.name}.`);
  const c = clone(orig);
  c.recipes = [...(c.recipes ?? []), recipeId];
  if (fromUid) c.inventory = c.inventory.map((i) => (i.uid === fromUid ? { ...i, qty: i.qty - 1 } : i)).filter((i) => i.qty > 0);
  return done(c, `${c.name} learns ★ ${hit.r.name} (${hit.p.def.name}${hit.r.rank > hit.p.rank ? `, usable at ${RANK_NAMES[hit.r.rank]}` : ""}).`);
}

export function disenchant(orig: Character, data: GameData, uid: string, rng: Rng = Math.random): R {
  const p = stateOf(orig, data, "enchanting");
  if (!p) return fail(orig, "Only enchanters can disenchant.");
  const it = orig.inventory.find((i) => i.uid === uid);
  const q = it?.loot?.quality;
  if (!it || !q || !["uncommon", "rare", "epic"].includes(q) || !it.loot?.slot) return fail(orig, "Only Uncommon or better gear can be disenchanted.");
  const tier = tierForLevel(it.loot.level ?? orig.level);
  if (tier > p.rank) return fail(orig, `That item is Tier ${ROMAN[tier]}: it needs ${RANK_NAMES[tier]} Enchanting.`);
  const need = q === "uncommon" ? 1 : q === "rare" ? 3 : 4;
  if (p.rank < need) return fail(orig, `${q === "rare" ? "Rare" : "Epic"} items need ${RANK_NAMES[need]} Enchanting.`);
  const c = clone(orig);
  c.inventory = c.inventory.map((i) => (i.uid === uid ? { ...i, qty: i.qty - 1 } : i)).filter((i) => i.qty > 0);
  // Armor and accessories give dust; weapons give essences (Classic's rule of thumb).
  const weapon = ["mainHand", "offHand", "ranged"].includes(it.loot.slot) || /^weapon:/.test(it.ref ?? "");
  const de = DISENCHANT[tier];
  const [id, n] = q === "uncommon" ? (weapon ? [de.essence, d(2, rng)] : [de.dust, d(4, rng)]) : q === "rare" ? [de.shard, 1] : ["nexus-crystal", 1];
  addItem(c, material(id, n));
  const got = `${n} ${matName(id)}`;
  return done(c, `${c.name} disenchants ${it.name}: ${got}.`);
}
