// Combat and rest actions. Each takes a character and returns a new one (never mutates),
// plus an error message when the action isn't allowed. The server applies them and syncs everyone.

import { racialUse, regeneration } from "./racial";
import { resetProfessionDay } from "./professions";
import { derive, type Sheet } from "./derive";
import { roll } from "./dice";
import { lookup, newUid, tierFor, wellFedEffects } from "./items";
import { findTalent, talentProblems } from "./talents";
import { ARMOR_SPELLS } from "./armorSpells";
import { variantsFor, VARIANTS } from "./variants";
import { classRules } from "./classes";
import { formById, formsFor } from "./forms";
import { ASPECTS, aspectLimit } from "./aspects";
import { bestAmmo } from "./derive";
import { findBoon } from "./boons";
import type { Buff, Character, CombatState, GameData } from "./types";

export interface Result {
  character: Character;
  error?: string;
  /** Short line for the shared log. */
  message?: string;
}

const clone = (c: Character): Character => structuredClone(c);

function done(c: Character, message: string): Result {
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
}
const fail = (c: Character, error: string): Result => ({ character: c, error });

export function freshState(c: Character, data: GameData): CombatState {
  const sheet = derive({ ...c, state: emptyState() }, data);
  return { ...emptyState(), hp: sheet.hpMax, resource: sheet.resource.kind === "rage" ? 0 : sheet.resource.max };
}

export function emptyState(): CombatState {
  return {
    hp: 0, tempHp: 0, resource: 0, comboPoints: 0, comboTarget: "",
    inCombat: false, manaSpentThisTurn: false, cooldowns: {}, used: {},
    hitDiceSpent: 0, deathSaves: { successes: 0, failures: 0 }, conditions: [], buffs: [], potionUsed: false,
    stance: undefined, turn: 0, log: [],
  };
}

/** Which pool holds Rage, Energy or Mana: your main resource, or a druid form's. */
function poolOf(s: Sheet, kind: string | undefined): "resource" | "form" | null {
  if (!kind || kind === s.resource.kind) return "resource";
  if (s.formResource?.kind === kind) return "form";
  return null;
}
/** Add to the pool that holds `kind` (if you have it). Returns true if you had that pool. */
function addPool(c: Character, s: Sheet, kind: string, n: number): boolean {
  const p = poolOf(s, kind);
  if (p === "resource" && s.resource.kind === kind) { c.state.resource += n; return true; }
  if (p === "form") { c.state.formResource = (c.state.formResource ?? 0) + n; return true; }
  return false;
}

const capResource = (c: Character, s: Sheet) => {
  if (s.formResource) c.state.formResource = Math.max(0, Math.min(s.formResource.max, c.state.formResource ?? 0));
  c.state.resource = Math.max(0, Math.min(s.resource.max, c.state.resource));
};

// ----------------------------------------------------------------- abilities

/**
 * Use a spell or technique. For weapon attacks, `hit` says whether it hit: a hit gives Warriors 1 Rage and
 * gives Rogues the Combo Points the technique lists ("on a hit"); "hit or miss" points come either way.
 */
/** Which part of your turn an ability uses. Strikes and riders without an action are part of the Attack action. */
export function slotOf(action: string | null | undefined): "action" | "bonus" | "reaction" | null {
  if (!action) return null;
  if (/^Bonus/.test(action)) return "bonus";
  if (/^Reaction/.test(action)) return "reaction";
  if (/^(Action|Slow Cast)/.test(action)) return "action";
  return null;
}
const SLOT_NAME = { action: "action", bonus: "bonus action", reaction: "reaction" } as const;
export const freshEconomy = () => ({ action: false, bonus: false, reaction: false });

export function useAbility(orig: Character, data: GameData, abilityId: string, opts: { extra?: number; target?: string; hit?: boolean; variant?: string; amount?: number } = {}): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const known = sheet.abilities.find((k) => k.ability.id === abilityId);
  if (!known) return fail(orig, "You don't know that ability at this level.");
  const a = known.ability;
  if ((c.state.cooldowns[a.id] ?? 0) > 0) return fail(orig, `${a.name} is on cooldown.`);
  // Shaman Shocks share one Cooldown.
  const SHOCKS = ["earth-shock", "flame-shock", "frost-shock"];
  if (SHOCKS.includes(a.id) && SHOCKS.some((x) => (c.state.cooldowns[x] ?? 0) > 0)) return fail(orig, "Your Shocks share a Cooldown: wait until after the end of your next turn.");
  if (a.id === "judgement" && !c.state.seal) return fail(orig, "Judgement needs an active Seal. Place one first.");

  // Per-rest limits: either the ability's own use, or a shared tracker (Desperate Measures).
  const limitId = a.sharedLimit ?? (a.perRest ? a.id : null);
  if (limitId) {
    const max = a.sharedLimit ? sheet.trackers.find((t) => t.id === a.sharedLimit)?.max ?? 1 : known.maxUses ?? 1;
    if ((c.state.used[limitId] ?? 0) >= max)
      return fail(orig, `${a.sharedLimit ? "Your Desperate Measure is" : a.name + " is"} spent until a ${a.perRest ?? "long"} rest.`);
  }

  // Action economy: a second bonus action or reaction (or a second spell with your action) is blocked.
  const slot = slotOf(a.action);
  const eco = c.state.economy ?? freshEconomy();
  if (c.state.inCombat && slot && eco[slot] && (slot !== "action" || a.kind === "spell"))
    return fail(orig, `You've already used your ${SLOT_NAME[slot]} this turn. (Tap the marker to free it if that's wrong.)`);
  // Once per combat (Charge).
  if (/only once per combat/i.test(a.text) && c.state.inCombat && (c.state.combatUses?.[a.id] ?? 0) >= 1)
    return fail(orig, `${a.name} works only once per combat.`);
  // Openers are used from Stealth.
  if (a.type === "Opener" && !c.state.conditions.includes("stealthed"))
    return fail(orig, `${a.name} is an Opener: you need to be in Stealth. Mark Stealthed under Conditions first.`);

  // Two spells in one entry: pick the variant (it may have its own level and cost).
  const variants = VARIANTS[a.id];
  const variant = variants ? variantsFor(a.id, c.level).find((v) => v.id === opts.variant) ?? variantsFor(a.id, c.level)[0] : undefined;
  if (variants && opts.variant && variant?.id !== opts.variant) return fail(orig, "You can't cast that one yet.");
  // Soul Shards (Warlock).
  const needsShard = a.meta.some((m) => /1 Soul Shard/i.test(m));
  if (needsShard && (c.state.soulShards ?? 0) < 1) return fail(orig, `${variant?.name ?? a.name} needs a Soul Shard. Drain Soul gives you one.`);

  // Resource cost; "2+ Rage" techniques may spend more.
  const cost = (variant?.cost ?? known.cost ?? 0) + (a.cost?.more ? Math.max(0, opts.extra ?? 0) : 0);
  // Druids: Rage techniques need Bear Form, Energy techniques Cat Form; most forms can't cast spells.
  const costKind = a.cost?.resource;
  const pool = poolOf(sheet, costKind);
  if (cost > 0 && !pool) return fail(orig, `${a.name} uses ${costKind === "rage" ? "Rage: shift into Bear Form" : "Energy: shift into Cat Form"} first.`);
  const form = formById(c.state.form);
  if (c.classId === "druid" && form && a.kind === "spell" && form.spells !== "all" && !(Array.isArray(form.spells) && form.spells.includes(a.id)))
    return fail(orig, `You can't cast ${a.name} in ${form.name}. Leave the form first (free).`);
  const have = pool === "form" ? c.state.formResource ?? 0 : c.state.resource;
  const poolName = pool === "form" ? sheet.formResource!.name : sheet.resource.name;
  if (cost > have) return fail(orig, `Not enough ${poolName} (${a.name} costs ${cost}).`);

  // Finishers need and spend all Combo Points. A finisher that misses is just a missed attack: the points stay.
  let spent = 0;
  if (a.type === "Finisher") {
    if (c.state.comboPoints < 1) return fail(orig, `${a.name} needs at least 1 Combo Point.`);
    const missed = known.attack && opts.hit === false;
    if (!missed) {
      spent = c.state.comboPoints;
      c.state.comboPoints = 0;
      c.state.comboTarget = "";
    }
  }

  if (pool === "form") c.state.formResource = (c.state.formResource ?? 0) - cost;
  else c.state.resource -= cost;
  if (pool === "resource" && sheet.resource.kind === "mana" && cost > 0) c.state.manaSpentThisTurn = true;
  if (a.cooldown) c.state.cooldowns[a.id] = 2; // usable again after the end of your next turn
  if (SHOCKS.includes(a.id)) for (const x of SHOCKS) c.state.cooldowns[x] = 2;
  if (limitId) c.state.used[limitId] = (c.state.used[limitId] ?? 0) + 1;
  if (needsShard) c.state.soulShards = (c.state.soulShards ?? 0) - 1;
  // Armor spells: only one at a time; each is shown as a condition with its AC.
  const armorId = ARMOR_SPELLS[variant?.id ?? ""] ? variant!.id : ARMOR_SPELLS[a.id] ? a.id : null;
  if (armorId) c.state.conditions = [...c.state.conditions.filter((x) => !ARMOR_SPELLS[x]), armorId];
  const special = specialEffects(c, data, sheet, a.id, known.rank, known.dice, variant?.id, opts.amount);
  if (special.error) return fail(orig, special.error);
  if (c.state.inCombat && slot) c.state.economy = { ...eco, [slot]: true };
  // Strikes and Riders are part of the Attack action: they use your action too (not blocked: Extra Attack).
  else if (c.state.inCombat && (known.attack || a.type === "Rider")) c.state.economy = { ...eco, action: true };
  if (/only once per combat/i.test(a.text)) c.state.combatUses = { ...(c.state.combatUses ?? {}), [a.id]: 1 };
  // Attacking from Stealth reveals you (Improved Sap keeps you hidden after Sap).
  if (a.type === "Opener" && !(a.id === "sap" && (c.talents?.["improved-sap"] ?? 0) > 0))
    c.state.conditions = c.state.conditions.filter((x) => x !== "stealthed");

  const fx = sheet.talentEffects;
  // Rage from the technique itself (Charge 2, Bloodrage 3, Revenge 1, plus talents).
  const rageGain = poolOf(sheet, "rage") ? fx.rageGain[a.id] ?? 0 : 0;
  if (rageGain) addPool(c, sheet, "rage", rageGain);
  if (a.id === "bloodrage") c.state.hp = Math.max(0, c.state.hp - c.level);
  // Relentless Strikes: a finisher refunds 1 Energy per Combo Point spent.
  if (spent && fx.relentlessStrikes) addPool(c, sheet, "energy", spent);
  const hit = known.attack ? opts.hit !== false : undefined;
  const rageHit = !!hit && c.state.inCombat && addPool(c, sheet, "rage", 1); // hitting with a weapon builds Rage
  // Shots use ammunition.
  if (known.attack && /ranged weapon attack/i.test(a.text)) spendAmmo(c, data);
  let gained = 0;
  if (known.combo && (hit !== false || !known.combo.onHit)) {
    const target = (opts.target ?? "").trim() || c.state.comboTarget || "target";
    if (target !== c.state.comboTarget) c.state.comboPoints = 0;
    c.state.comboTarget = target;
    const before = c.state.comboPoints;
    c.state.comboPoints = Math.min(5, c.state.comboPoints + known.combo.amount + (a.type === "Opener" ? fx.openerBonusCombo : 0));
    gained = c.state.comboPoints - before;
  }
  capResource(c, sheet);

  const parts = [a.name];
  if (known.dice) parts.push(`(${known.dice})`);
  if (cost) parts.push(`for ${cost} ${sheet.resource.name}`);
  if (spent) parts.push(`with ${spent} Combo Point${spent > 1 ? "s" : ""}`);
  let tail = hit === true ? ": hit" : hit === false ? ": miss" : "";
  if (rageGain) tail += ` (+${rageGain} Rage${a.id === "bloodrage" ? `, −${c.level} HP` : ""})`;
  if (spent && fx.relentlessStrikes) tail += ` (+${spent} Energy, Relentless Strikes)`;
  if (rageHit) tail += " (+1 Rage)";
  if (gained) tail += ` (+${gained} Combo Point${gained > 1 ? "s" : ""} on ${c.state.comboTarget})`;
  if (special.note) tail += ` (${special.note})`;
  if (variant) parts[0] = variant.name;
  return done(c, `${c.name} uses ${parts.join(" ")}${tail}.`);
}

/**
 * Keep a channeled spell going (Blizzard, Rain of Fire, Tranquility...). Chapter 2, Channeled: on a later
 * turn you use your action to continue it and pay its Mana cost again. Not a new cast, so its cooldown,
 * once-per-rest limit and reagents don't apply again.
 */
export function continueChannel(orig: Character, data: GameData, abilityId: string): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const known = sheet.abilities.find((k) => k.ability.id === abilityId);
  if (!known) return fail(orig, "You don't know that ability at this level.");
  const a = known.ability;
  if (!a.meta.some((m) => /Channeled/i.test(m))) return fail(orig, `${a.name} isn't channeled: cast it again instead.`);
  const eco = c.state.economy ?? freshEconomy();
  if (c.state.inCombat && eco.action) return fail(orig, `You've already used your action this turn. (Tap the marker to free it if that's wrong.)`);
  const cost = known.cost ?? 0;
  const pool = poolOf(sheet, a.cost?.resource);
  if (cost > 0 && !pool) return fail(orig, `You can't pay for ${a.name} in this form.`);
  const have = pool === "form" ? c.state.formResource ?? 0 : c.state.resource;
  const poolName = pool === "form" ? sheet.formResource!.name : sheet.resource.name;
  if (cost > have) return fail(orig, `Not enough ${poolName} to continue ${a.name} (it costs ${cost} a round).`);
  if (pool === "form") c.state.formResource = have - cost;
  else c.state.resource -= cost;
  if (pool === "resource" && sheet.resource.kind === "mana" && cost > 0) c.state.manaSpentThisTurn = true;
  if (c.state.inCombat) c.state.economy = { ...eco, action: true };
  return done(c, `${c.name} continues ${a.name}${cost ? ` for ${cost} ${poolName}` : ""}.`);
}

/** What a few spells do to your own sheet: Evocation, Life Tap, conjuring, Healthstones, Health Funnel. */
function specialEffects(c: Character, data: GameData, sheet: Sheet, id: string, rank: number, dice: string | null, variant: string | undefined, amount?: number): { error?: string; note?: string } {
  const pb = sheet.proficiencyBonus;
  const tierItem = <T extends { tier: number }>(list: T[]) => list.find((x) => x.tier === Math.min(3, rank)) ?? list[0];
  switch (id) {
    case "judgement": {
      const seal = findBoon(c, data, "seal", c.state.seal);
      c.state.seal = undefined;
      return { note: `${seal?.name ?? "Seal"}: ${seal?.judgement?.replace(/\*/g, "").replace(/\s*\((II|III)[^)]*\)/g, "") ?? ""}`.trim() };
    }
    case "inferno": {
      // The Infernal fights for you while you concentrate. The app tracks one companion, so it takes the demon's
      // place on the companion card (summon your demon again once the Infernal is gone).
      const def = data.classes[c.classId].companions?.find((d) => d.id === "infernal");
      if (!def) return {};
      const was = c.state.companion ? derive(c, data).companion?.def.name : undefined;
      c.state.companion = { id: def.id, hp: 0 };
      c.state.companion.hp = derive(c, data).companion?.hpMax ?? 1;
      return { note: `the ${def.name} joins you${was && was !== def.name ? ` in place of your ${was}` : ""}` };
    }
    case "lay-on-hands":
      c.state.resource = 0;
      return { note: "all Mana spent" };
    case "evocation": {
      const gain = Math.floor(sheet.resource.max / 2);
      c.state.resource = Math.min(sheet.resource.max, c.state.resource + gain);
      return { note: `+${gain} Mana` };
    }
    case "life-tap": {
      const n = Math.max(0, Math.min(2 * pb, Math.trunc(amount ?? 2 * pb)));
      if (n >= c.state.hp) return { error: "Life Tap would drop you to 0 hit points." };
      const gain = n + sheet.talentEffects.lifeTapBonus;
      c.state.hp -= n;
      c.state.resource = Math.min(sheet.resource.max, c.state.resource + gain);
      return { note: `−${n} HP, +${gain} Mana` };
    }
    case "conjure-food-conjure-water": {
      const water = variant === "water";
      const ref = water ? `drink:${tierItem(data.items.drink).id}` : `food:${tierItem(data.items.food).id}`;
      const name = water ? "Conjured water" : "Conjured bread";
      const qty = 2 * pb;
      const stack = c.inventory.find((i) => i.conjured && i.ref === ref);
      if (stack) stack.qty += qty;
      else c.inventory.push({ uid: newUid(), name, qty, ref, conjured: true });
      return { note: `${qty} ${name.toLowerCase()}, Tier ${["I", "II", "III"][Math.min(3, rank) - 1]}` };
    }
    case "conjure-mana-gem":
      c.inventory = c.inventory.filter((i) => !i.ref?.startsWith("gem:"));
      c.inventory.push({ uid: newUid(), name: "Mana gem", qty: 1, ref: `gem:${dice ?? "3d6"}` });
      return {};
    case "create-healthstone": {
      const m = sheet.mods.int;
      c.inventory = c.inventory.filter((i) => !i.ref?.startsWith("healthstone:"));
      const extra = sheet.talentEffects.healthstoneDice;
      const d = (dice ?? "3d6").replace(/^(\d+)d6/, (_x, k) => `${Number(k) + 3 * extra}d6`);
      // The dice already carry "+ Intellect modifier" from the spell text.
      c.inventory.push({ uid: newUid(), name: "Healthstone", qty: 1, ref: `healthstone:${/[+-]\s*\d+$/.test(d) || !m ? d : `${d} + ${m}`}` });
      return {};
    }
    case "health-funnel": {
      if (!c.state.companion || !sheet.companion) return { error: "You have no demon out." };
      const n = Math.max(0, Math.trunc(amount ?? roll(dice ?? "2d6").total));
      c.state.hp = Math.max(1, c.state.hp - n);
      const k = sheet.talentEffects.funnelMultiplier;
      c.state.companion.hp = Math.min(sheet.companion.hpMax, c.state.companion.hp + k * n);
      return { note: `−${n} HP, demon +${k * n} HP` };
    }
  }
  return {};
}

/** A plain weapon attack: a hit builds 1 Rage for Warriors. The dice are rolled at the table or with the roller. */
export function weaponAttack(orig: Character, data: GameData, weapon: string, hit: boolean, slot?: string): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const rageHit = hit && c.state.inCombat && addPool(c, sheet, "rage", 1);
  if (slot === "ranged") spendAmmo(c, data);
  if (c.state.inCombat) c.state.economy = { ...(c.state.economy ?? freshEconomy()), action: true };
  capResource(c, sheet);
  return done(c, `${c.name} attacks with ${weapon.slice(0, 40)}: ${hit ? "hit" : "miss"}${rageHit ? " (+1 Rage)" : ""}.`);
}

/** Limited features that aren't abilities: Grit, Indomitable Will, Unbreakable, Stroke of Luck. */
export function useTracker(orig: Character, data: GameData, trackerId: string, opts: { total?: number } = {}): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const t = sheet.trackers.find((x) => x.id === trackerId);
  if (!t) return fail(orig, "You don't have that feature.");
  if ((c.state.used[t.id] ?? 0) >= t.max) return fail(orig, `${t.name} is spent until a ${t.reset} rest.`);
  c.state.used[t.id] = (c.state.used[t.id] ?? 0) + 1;
  let extra = "";
  if (t.id === "grit") {
    // The total can come from real dice at the table; otherwise the app rolls.
    const r = opts.total != null ? { total: Math.max(0, opts.total) } : roll(`${c.level >= 11 ? 2 : 1}d10 + ${c.level}`);
    c.state.hp = Math.min(sheet.hpMax, c.state.hp + r.total);
    extra = ` and regains ${r.total} HP`;
  }
  if (t.id.startsWith("racial-")) {
    const use = racialUse(t.id, c, sheet.proficiencyBonus, sheet.mods.sta);
    if (use.buff) {
      const { ac, ...b } = use.buff;
      c.state.buffs = [...c.state.buffs.filter((x) => x.id !== b.id), { ...b, source: "other", effects: ac ? { ac } : undefined }];
    }
    if (use.ends) c.state.conditions = c.state.conditions.filter((x) => !use.ends!.includes(x));
    if (use.adds) c.state.conditions = [...new Set([...c.state.conditions, ...use.adds])];
    return done(c, `${c.name} ${use.log ?? `uses ${t.name}`}.`);
  }
  if (t.id === "unbreakable") {
    c.state.hp = Math.max(c.state.hp, 1);
    c.state.resource += 2;
    capResource(c, sheet);
    extra = ", stays at 1 HP and gains 2 Rage";
  }
  return done(c, `${c.name} uses ${t.name}${extra}.`);
}

// ----------------------------------------------------------------- turns

export function startCombat(orig: Character, data: GameData, opts: { initiative?: number } = {}): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  c.state.inCombat = true;
  c.state.initiative = opts.initiative;
  c.state.economy = freshEconomy();
  c.state.combatUses = {};
  c.state.turn = 1;
  c.state.cooldowns = {};
  c.state.manaSpentThisTurn = false;
  c.state.comboPoints = 0;
  c.state.comboTarget = "";
  if (sheet.resource.kind === "rage") c.state.resource = c.level >= 20 ? 4 : 1; // Warlord: 4 at 20th
  if (sheet.formResource?.kind === "energy") c.state.formResource = sheet.formResource.max; // already in Cat Form: full Energy
  if (sheet.formResource?.kind === "rage") c.state.formResource = (c.state.formResource ?? 0) + 1; // Bear gains Rage like a warrior
  c.state.ammoFired = 0;
  if (sheet.resource.kind === "energy") c.state.resource = sheet.resource.max;
  if (c.classId === "warrior" && !c.state.stance) c.state.stance = "battle";
  c.state.potionUsed = false;
  capResource(c, sheet);
  // Well Fed: temporary hit points when you roll initiative.
  const temp = Math.max(0, ...c.state.buffs.map((b) => b.effects?.tempHpOnInit ?? 0));
  if (temp > c.state.tempHp) c.state.tempHp = temp;
  const init = opts.initiative != null ? ` (${opts.initiative})` : "";
  return done(c, `${c.name} rolls initiative${init}${temp ? ` (+${temp} temp HP from Well Fed)` : ""}.`);
}

/**
 * End your turn: cooldowns tick and the next turn's regeneration is applied
 * (Energy +6; Mana by Spirit Regeneration, halved with Spiritual Flow after spending Mana).
 */
export function endTurn(orig: Character, data: GameData, opts: { keepReaction?: boolean } = {}): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  for (const id of Object.keys(c.state.cooldowns)) {
    c.state.cooldowns[id] -= 1;
    if (c.state.cooldowns[id] <= 0) delete c.state.cooldowns[id];
  }
  let gained = 0;
  const before = c.state.resource;
  if (sheet.resource.kind === "energy") c.state.resource += 6;
  if (sheet.formResource?.kind === "energy" && c.state.inCombat) c.state.formResource = (c.state.formResource ?? 0) + 6;
  if (sheet.resource.kind === "mana") {
    const regen = Math.max(1, (Math.max(1, sheet.mods.spi) + c.state.buffs.reduce((t, b) => t + (b.effects?.spiritRegen ?? 0), 0))
      * (c.classId === "mage" && c.level >= 20 ? 2 : 1) // Archmage: twice as much
      + sheet.talentEffects.regenDelta);
    // Spiritual Flow (Priest, Shaman) or Mage Armor: half regen after spending Mana.
    const flow = !!classRules(c.classId).spiritualFlow || c.state.conditions.includes("mage-armor") || sheet.talentEffects.flow;
    // Blessing of Wisdom: extra regen that works even after spending Mana.
    c.state.resource += c.state.buffs.reduce((t, b) => t + (b.effects?.regenAlways ?? 0), 0);
    if (!c.state.manaSpentThisTurn) c.state.resource += regen + sheet.talentEffects.restfulRegen;
    else if (sheet.talentEffects.meditationFull) c.state.resource += regen;
    else if (flow) c.state.resource += Math.max(1, Math.floor(regen / 2));
  }
  // Anger Management: start your turn with 0 Rage in combat, gain 1.
  if (sheet.resource.kind === "rage" && c.state.inCombat && sheet.talentEffects.angerManagement && c.state.resource === 0) c.state.resource = 1;
  capResource(c, sheet);
  gained = c.state.resource - before;
  c.state.manaSpentThisTurn = false;
  c.state.turn += 1;
  c.state.stanceChanged = false;
  // Action and bonus action come back for your next turn. Your reaction comes back when your turn starts
  // (the initiative tracker does that); without a tracker, it comes back now.
  const eco = c.state.economy ?? freshEconomy();
  c.state.economy = { action: false, bonus: false, reaction: opts.keepReaction ? eco.reaction : false };
  return done(c, `${c.name} ends the turn${gained ? ` (+${gained} ${sheet.resource.name})` : ""}.`);
}

export function endCombat(orig: Character, data: GameData): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  c.state.inCombat = false;
  c.state.potionUsed = false;
  c.state.economy = freshEconomy();
  c.state.combatUses = {};
  c.state.turn = 0;
  c.state.cooldowns = {};
  c.state.comboPoints = 0;
  c.state.comboTarget = "";
  if (sheet.resource.kind === "rage") c.state.resource = 0;
  if (sheet.formResource) c.state.formResource = sheet.formResource.kind === "energy" ? sheet.formResource.max : 0;
  // Half the arrows fired come back after a fight (bullets don't).
  if (c.state.ammoFired && c.state.ammoRef) {
    const back = Math.floor(c.state.ammoFired / 2);
    const stack = c.inventory.find((i) => i.ref === c.state.ammoRef);
    if (back && stack) stack.qty += back;
    else if (back) c.inventory.push({ uid: newUid(), name: data.items.ammo.find((x) => `ammo:${x.id}` === c.state.ammoRef)?.name ?? "Arrow", qty: back, ref: c.state.ammoRef });
  }
  c.state.ammoFired = 0;
  if (sheet.resource.kind === "energy") c.state.resource = sheet.resource.max;
  c.state.totems = {}; // totems last 1 minute: the fight is over
  c.state.seal = undefined; // Seals last 1 minute
  return done(c, `${c.name} is out of combat.`);
}

export function changeStance(orig: Character, data: GameData, stanceId: string): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const st = sheet.stances.find((s) => s.id === stanceId);
  if (!st) return fail(orig, "You don't know that stance.");
  if (c.state.inCombat) {
    if (c.state.stanceChanged) return fail(orig, "You already changed stance this turn.");
    c.state.resource = Math.min(c.state.resource, sheet.talentEffects.stanceKeep); // Rage above 2 is lost (more with Tactical Mastery)
    c.state.stanceChanged = true;
  }
  c.state.stance = st.id;
  return done(c, `${c.name} takes ${st.name}.`);
}

// ----------------------------------------------------------------- resources

export function gainResource(orig: Character, data: GameData, amount: number, reason = ""): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  c.state.resource += amount;
  capResource(c, sheet);
  return done(c, `${c.name} ${amount >= 0 ? "gains" : "loses"} ${Math.abs(amount)} ${sheet.resource.name}${reason ? ` (${reason})` : ""}.`);
}

export function addComboPoints(orig: Character, amount: number, target: string): Result {
  const c = clone(orig);
  if (target && target !== c.state.comboTarget) c.state.comboPoints = 0; // points live on one creature
  c.state.comboTarget = target || c.state.comboTarget;
  c.state.comboPoints = Math.max(0, Math.min(5, c.state.comboPoints + amount));
  return done(c, `${c.name} has ${c.state.comboPoints} Combo Point${c.state.comboPoints === 1 ? "" : "s"}${c.state.comboTarget ? ` on ${c.state.comboTarget}` : ""}.`);
}

// ----------------------------------------------------------------- hit points

export function takeDamage(orig: Character, data: GameData, amount: number): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  let left = Math.max(0, amount);
  const absorbed = Math.min(c.state.tempHp, left);
  c.state.tempHp -= absorbed;
  left -= absorbed;
  c.state.hp = Math.max(0, c.state.hp - left);
  // Warriors gain 1 Rage when a creature damages them (once per creature's turn: one Damage entry per hit).
  let note = "";
  if (c.state.inCombat && amount > 0 && poolOf(sheet, "rage")) {
    addPool(c, sheet, "rage", 1);
    capResource(c, sheet);
    note = " (+1 Rage)";
  }
  // A druid at 0 HP drops out of form.
  if (c.state.hp === 0 && c.state.form) { c.state.form = undefined; c.state.formResource = 0; }
  if (c.state.hp === 0) {
    const unbreakable = sheet.trackers.find((t) => t.id === "unbreakable");
    note += unbreakable && (c.state.used.unbreakable ?? 0) < unbreakable.max ? " (Unbreakable is available)" : " and drops to 0 HP";
  }
  return done(c, `${c.name} takes ${amount} damage${absorbed ? ` (${absorbed} to temp HP)` : ""}${note}.`);
}

/** Blood Fury (orc, Chapter 3): healing you receive is halved while it lasts. */
const healingTaken = (c: Character, amount: number) => (c.state.buffs.some((b) => b.id === "blood-fury") ? Math.floor(amount / 2) : amount);

export function heal(orig: Character, data: GameData, amount: number): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const before = c.state.hp;
  c.state.hp = Math.min(sheet.hpMax, c.state.hp + healingTaken(c, Math.max(0, amount)));
  if (c.state.hp > 0) c.state.deathSaves = { successes: 0, failures: 0 };
  return done(c, `${c.name} regains ${c.state.hp - before} HP.`);
}

/** Temporary hit points don't stack: keep the higher amount. */
export function setTempHp(orig: Character, amount: number): Result {
  const c = clone(orig);
  c.state.tempHp = Math.max(c.state.tempHp, amount);
  return done(c, `${c.name} has ${c.state.tempHp} temporary HP.`);
}

export function deathSave(orig: Character, d20: number): Result {
  const c = clone(orig);
  const ds = c.state.deathSaves;
  if (d20 === 20) {
    c.state.hp = 1;
    c.state.deathSaves = { successes: 0, failures: 0 };
    return done(c, `${c.name} rolls a 20 and is back on their feet with 1 HP.`);
  }
  if (d20 === 1) ds.failures += 2;
  else if (d20 >= 10) ds.successes += 1;
  else ds.failures += 1;
  const status = ds.failures >= 3 ? " and dies" : ds.successes >= 3 ? " and is stable" : "";
  return done(c, `${c.name} rolls ${d20} on a death save${status}.`);
}

export function toggleCondition(orig: Character, condition: string): Result {
  const c = clone(orig);
  const has = c.state.conditions.includes(condition);
  c.state.conditions = has ? c.state.conditions.filter((x) => x !== condition) : [...c.state.conditions, condition];
  return done(c, `${c.name} is ${has ? "no longer " : ""}${condition}.`);
}

// ----------------------------------------------------------------- rests

function resetUses(c: Character, data: GameData, sheet: Sheet, kind: "short" | "long") {
  for (const t of sheet.trackers) if (kind === "long" || t.reset === "short") delete c.state.used[t.id];
  for (const k of sheet.abilities) {
    const a = k.ability;
    if (a.perRest && !a.sharedLimit && (kind === "long" || a.perRest === "short")) delete c.state.used[a.id];
  }
  if (kind === "long") c.state.used = {};
  delete c.state.used["mana-gem"];
  delete c.state.used["healthstone"];
}

/**
 * Short rest (10 minutes). Spend Hit Dice (each heals die + Stamina modifier); drinking restores all Mana,
 * otherwise half the maximum.
 */
export function shortRest(
  orig: Character,
  data: GameData,
  opts: { hitDice?: number; drank?: boolean; food?: string; drink?: string; rng?: () => number } = {},
): Result {
  let c = clone(orig);
  c = endCombat(c, data).character;
  const extra: string[] = [];
  // Eat: food adds its extra HP; cooked food also gives Well Fed.
  const food = opts.food ? c.inventory.find((i) => i.uid === opts.food) : undefined;
  let foodHp = 0;
  if (food) {
    const info = lookup(data, food.ref);
    const tierFood = data.items.food.find((f) => f.tier === (info?.tier ?? 1));
    if (info?.kind === "food" || info?.kind === "cooked") {
      foodHp = roll(data.items.food.find((f) => `food:${f.id}` === food.ref)?.extraHp ?? tierFood?.extraHp ?? "0", opts.rng).total;
      if (info.kind === "cooked") extra.push(applyWellFed(c, data, food.ref!));
      takeOne(c, food.uid);
      extra.push(`eats ${food.name}`);
    }
  }
  // Drink: your tier or higher restores all Mana.
  const drinkItem = opts.drink ? c.inventory.find((i) => i.uid === opts.drink) : undefined;
  let drank = !!opts.drank && !drinkItem;
  if (drinkItem) {
    const info = lookup(data, drinkItem.ref);
    if (info?.kind === "drink") {
      drank = (info.tier ?? 1) >= tierFor(c.level);
      takeOne(c, drinkItem.uid);
      extra.push(`drinks ${drinkItem.name}${drank ? "" : " (too low a tier for full Mana)"}`);
    }
  }
  const sheet = derive(c, data);
  const dice = Math.max(0, Math.min(opts.hitDice ?? 0, sheet.hitDiceMax - c.state.hitDiceSpent));
  let healed = foodHp;
  for (let i = 0; i < dice; i++) healed += Math.max(0, roll(`1d${sheet.hitDie}`, opts.rng).total + sheet.mods.sta);
  c.state.hitDiceSpent += dice;
  const before = c.state.hp;
  c.state.hp = Math.min(sheet.hpMax, c.state.hp + healed);
  if (sheet.resource.kind === "mana")
    c.state.resource = drank ? sheet.resource.max : Math.min(sheet.resource.max, c.state.resource + Math.floor(sheet.resource.max / 2));
  resetUses(c, data, sheet, "short");
  c.state.deathSaves = { successes: 0, failures: 0 };
  const parts = [`${c.name} takes a short rest`];
  parts.push(...extra.filter(Boolean));
  if (c.state.hp > before) parts.push(`regains ${c.state.hp - before} HP`);
  if (sheet.resource.kind === "mana") parts.push(drank ? "full Mana" : "half Mana");
  return done(c, parts.join(", ") + ".");
}

export function longRest(orig: Character, data: GameData): Result {
  let c = clone(orig);
  c = endCombat(c, data).character;
  const sheet = derive(c, data);
  c.state.hp = sheet.hpMax;
  c.state.tempHp = 0;
  c.state.resource = sheet.resource.kind === "rage" ? 0 : sheet.resource.max;
  c.state.hitDiceSpent = Math.max(0, c.state.hitDiceSpent - Math.max(1, Math.floor(sheet.hitDiceMax / 2)));
  c.state.deathSaves = { successes: 0, failures: 0 };
  c.state.conditions = []; // 8 hours: Inner Fire and short effects end
  c.state.buffs = c.state.buffs.filter((b) => b.source !== "food"); // Well Fed lasts 1 hour
  c.inventory = c.inventory.filter((i) => !i.conjured); // conjured food and water vanish
  c = resetProfessionDay(c); // a new day for practice marks
  c.state.seal = undefined; c.state.totems = {}; c.state.imbue = undefined;
  if (c.state.companion && sheet.companion) c.state.companion.hp = sheet.companion.hpMax;
  resetUses(c, data, sheet, "long");
  if (c.travel?.hearthUsed) c.travel = { ...c.travel, hearthUsed: false }; // the Hearthstone is ready again
  c.state.mounted = undefined; // you don't sleep in the saddle
  return done(c, `${c.name} takes a long rest.`);
}

// ----------------------------------------------------------------- items and buffs

function takeOne(c: Character, uid: string) {
  c.inventory = c.inventory.map((i) => (i.uid === uid ? { ...i, qty: i.qty - 1 } : i)).filter((i) => i.qty > 0);
}

/** Only one Well Fed at a time: a new one replaces the old. Returns a log fragment. */
function applyWellFed(c: Character, data: GameData, ref: string): string {
  const cooked = data.items.cooked.find((f) => `cooked:${f.id}` === ref);
  if (!cooked) return "";
  const cosmetic = /^No Well Fed/i.test(cooked.wellFed);
  c.state.buffs = c.state.buffs.filter((b) => b.id !== "well-fed");
  c.state.buffs.push({
    id: "well-fed", name: cosmetic ? `${cooked.name} (just for fun)` : `Well Fed (${cooked.name})`,
    text: cosmetic ? cooked.wellFed.replace(/^No Well Fed\. Instead, /i, "") : `${cooked.wellFed}. Lasts 1 hour.`,
    source: "food", effects: cosmetic ? {} : wellFedEffects(cooked.wellFed),
  });
  return cosmetic ? "" : "is Well Fed";
}

/** Use a consumable from the bags: potions (one per combat), bandages, or cooked food for Well Fed. */
export function useItem(orig: Character, data: GameData, uid: string, opts: { rng?: () => number } = {}): Result {
  const c = clone(orig);
  const item = c.inventory.find((i) => i.uid === uid);
  if (!item) return fail(orig, "That item isn't in your bags.");
  const info = lookup(data, item.ref);
  const sheet = derive(c, data);
  const special = item.ref?.match(/^(gem|healthstone):(.+)$/);
  if (special) {
    const key = special[1] === "gem" ? "mana-gem" : "healthstone";
    if (c.state.used[key]) return fail(orig, `You can use a ${item.name} only once per short rest.`);
    const r = roll(special[2], opts.rng);
    if (key === "mana-gem") c.state.resource = Math.min(sheet.resource.max, c.state.resource + r.total);
    else c.state.hp = Math.min(sheet.hpMax, c.state.hp + r.total);
    c.state.used[key] = 1;
    takeOne(c, uid);
    return done(c, `${c.name} crushes a ${item.name}: +${r.total} ${key === "mana-gem" ? "Mana" : "HP"}.`);
  }
  if (info?.kind === "potion-heal" || info?.kind === "potion-mana") {
    if (c.state.inCombat && c.state.potionUsed) return fail(orig, "You've already had a potion this combat.");
    const p = data.items.potions.find((x) => info.ref.endsWith(`:${x.id}`))!;
    const r = roll((info.kind === "potion-heal" ? p.healing : p.mana).replace(/\s*(HP|Mana)$/i, ""), opts.rng);
    if (info.kind === "potion-heal") c.state.hp = Math.min(sheet.hpMax, c.state.hp + r.total);
    else if (sheet.resource.kind === "mana") c.state.resource = Math.min(sheet.resource.max, c.state.resource + r.total);
    if (c.state.inCombat) c.state.potionUsed = true;
    takeOne(c, uid);
    return done(c, `${c.name} drinks a ${item.name}: +${r.total} ${info.kind === "potion-heal" ? "HP" : "Mana"}.`);
  }
  if (info?.kind === "bandage") {
    const b = data.items.bandages.find((x) => info.ref.endsWith(`:${x.id}`))!;
    const r = roll(b.heals, opts.rng);
    takeOne(c, uid);
    return done(c, `${c.name} applies a ${item.name}: ${r.total} HP at the start of their next turn, unless they take damage first.`);
  }
  if (info?.kind === "cooked") {
    const msg = applyWellFed(c, data, info.ref);
    takeOne(c, uid);
    return done(c, `${c.name} eats ${item.name}${msg ? ` and ${msg}` : ""}.`);
  }
  if (info?.kind === "food" || info?.kind === "drink") return fail(orig, "Eat and drink during a short rest: choose it in the Short rest panel.");
  return fail(orig, `${item.name} can't be used from here. Ask your DM.`);
}

export function removeBuff(orig: Character, buffId: string): Result {
  const c = clone(orig);
  const b = c.state.buffs.find((x) => x.id === buffId);
  if (!b) return fail(orig, "That buff has already ended.");
  c.state.buffs = c.state.buffs.filter((x) => x.id !== buffId);
  return done(c, `${b.name} ends on ${c.name}.`);
}

export function clearBuffs(orig: Character, source: Buff["source"]): Result {
  const c = clone(orig);
  const ended = c.state.buffs.filter((b) => b.source === source);
  if (!ended.length) return { character: orig };
  c.state.buffs = c.state.buffs.filter((b) => b.source !== source);
  return done(c, `${ended.map((b) => b.name).join(", ")} ended on ${c.name}.`);
}

/** The DM adds a buff by hand (Power Word: Fortitude, a blessing, a shrine...). */
export function addBuff(orig: Character, name: string, text: string, opts: { id?: string; effects?: Buff["effects"]; source?: Buff["source"] } = {}): Result {
  const c = clone(orig);
  const n = name.trim().slice(0, 60);
  if (!n) return fail(orig, "Give the buff a name.");
  const id = opts.id ?? `dm-${newUid()}`;
  c.state.buffs = [...c.state.buffs.filter((b) => b.name !== n && b.id !== id), { id, name: n, text: text.trim().slice(0, 400), source: opts.source ?? "dm", effects: opts.effects }];
  return done(c, `${c.name} gains ${n}.`);
}

// ----------------------------------------------------------------- talents

/**
 * Spend talent points. Players can only add ranks (taking points back is a respec at a trainer);
 * the DM can change anything. The allocation must follow the tier rules.
 */
export function setTalents(orig: Character, data: GameData, talents: Record<string, number>, opts: { allowRemove?: boolean } = {}): Result {
  const cls = data.classes[orig.classId];
  const clean = Object.fromEntries(Object.entries(talents).filter(([, r]) => Number.isInteger(r) && r > 0));
  if (!opts.allowRemove)
    for (const [id, r] of Object.entries(orig.talents ?? {}))
      if ((clean[id] ?? 0) < r) return fail(orig, "Taking talent points back is a respec: use Reset talents.");
  const problems = talentProblems(cls, orig.level, clean);
  if (problems.length) return fail(orig, problems[0]);
  const c = clone(orig);
  const added = Object.entries(clean).filter(([id, r]) => r > (orig.talents?.[id] ?? 0)).map(([id]) => findTalent(cls, id)?.talent.name ?? id);
  c.talents = clean;
  return done(c, added.length ? `${c.name} learns ${added.join(", ")}.` : `${c.name}'s talents are updated.`);
}

/** Trainer's fee for a respec: 1 gold the first time, 5 gold the second, 10 gold after that. */
export const respecFee = (respecs: number) => [10000, 50000, 100000][Math.min(respecs, 2)];

export function respec(orig: Character, opts: { free?: boolean } = {}): Result {
  const fee = opts.free ? 0 : respecFee(orig.respecs ?? 0);
  if (orig.money < fee) return fail(orig, `A respec costs ${fee / 10000} gold, and you have less than that.`);
  const c = clone(orig);
  c.money -= fee;
  c.talents = {};
  if (!opts.free) c.respecs = (c.respecs ?? 0) + 1;
  return done(c, `${c.name} resets their talents${fee ? ` (${fee / 10000} gold to the trainer)` : ""}.`);
}

// ----------------------------------------------------------------- turn order and support

/** Your turn starts (initiative tracker): your reaction comes back, and a Bloodied troll regenerates 1 HP. */
export function startTurn(orig: Character, data?: GameData): Result {
  const c = clone(orig);
  c.state.economy = { ...(c.state.economy ?? freshEconomy()), reaction: false };
  const regen = data ? regeneration(c, derive(c, data).hpMax) : 0;
  if (regen) {
    c.state.hp += regen;
    return done(c, `${c.name} regenerates ${regen} HP (Troll Regeneration).`);
  }
  return { character: c };
}

/** Tap a marker to mark a part of your turn used or free. */
export function toggleEconomy(orig: Character, slot: "action" | "bonus" | "reaction"): Result {
  const c = clone(orig);
  const eco = c.state.economy ?? freshEconomy();
  c.state.economy = { ...eco, [slot]: !eco[slot] };
  return { character: c };
}

/**
 * A spell or technique from someone else lands on this character: healing, temporary hit points,
 * or a buff (Power Word: Fortitude, Renew, Divine Spirit...).
 */
export function receive(
  orig: Character,
  data: GameData,
  from: string,
  what: { kind: "heal" | "temp" | "buff"; name: string; amount?: number; text?: string; id?: string; effects?: Buff["effects"] },
): Result {
  let c = clone(orig);
  const amt = Math.max(0, Math.trunc(what.amount ?? 0));
  if (what.kind === "heal") {
    const sheet = derive(c, data);
    const before = c.state.hp;
    c.state.hp = Math.min(sheet.hpMax, c.state.hp + healingTaken(c, amt));
    if (c.state.hp > 0) c.state.deathSaves = { successes: 0, failures: 0 };
    return done(c, `${from}'s ${what.name} heals ${c.name} for ${c.state.hp - before}.`);
  }
  if (what.kind === "temp") {
    c.state.tempHp = Math.max(c.state.tempHp, amt);
    return done(c, `${from}'s ${what.name} gives ${c.name} ${amt} temporary HP.`);
  }
  const id = what.id ?? `spell-${newUid()}`;
  const hpBefore = derive(c, data).hpMax;
  c.state.buffs = [...c.state.buffs.filter((b) => b.id !== id), {
    id, name: what.name.slice(0, 60), text: (what.text ?? "").slice(0, 400), source: "spell", from, effects: what.effects,
  }];
  // Fortitude raises current hit points along with the maximum.
  const gain = derive(c, data).hpMax - hpBefore;
  if (gain > 0) c.state.hp += gain;
  return done(c, `${from} casts ${what.name} on ${c.name}.`);
}

/** One tick of a heal over time (Renew), rolled at the start of the target's turn. */
export function tickBuff(orig: Character, data: GameData, buffId: string, amount: number): Result {
  const c = clone(orig);
  const b = c.state.buffs.find((x) => x.id === buffId);
  if (!b?.effects?.tick) return fail(orig, "That effect has no tick.");
  const sheet = derive(c, data);
  const before = c.state.hp;
  c.state.hp = Math.min(sheet.hpMax, c.state.hp + Math.max(0, Math.trunc(amount)));
  const left = (b.effects.ticksLeft ?? 1) - 1;
  c.state.buffs = left > 0
    ? c.state.buffs.map((x) => (x.id === buffId ? { ...x, effects: { ...x.effects, ticksLeft: left } } : x))
    : c.state.buffs.filter((x) => x.id !== buffId);
  return done(c, `${b.name} heals ${c.name} for ${c.state.hp - before}${left > 0 ? ` (${left} left)` : " (ended)"}.`);
}

// ----------------------------------------------------------------- resting in steps (the Rest tab)

/** Spend Hit Dice during a short rest. `total` is what the dice showed (digital or physical), modifiers included. */
export function spendHitDice(orig: Character, data: GameData, count: number, total?: number, opts: { rng?: () => number } = {}): Result {
  const c = clone(orig);
  if (c.state.inCombat) return fail(orig, "Spend Hit Dice during a rest, not in combat.");
  const sheet = derive(c, data);
  const n = Math.max(0, Math.min(Math.trunc(count), sheet.hitDiceMax - c.state.hitDiceSpent));
  if (!n) return fail(orig, "No Hit Dice left. A long rest restores half of them.");
  let healed = total ?? 0;
  if (total == null) for (let i = 0; i < n; i++) healed += Math.max(0, roll(`1d${sheet.hitDie}`, opts.rng).total + sheet.mods.sta);
  // Demon Skin / Demon Armor: +1 hit point per Hit Die.
  if (c.state.conditions.some((x) => x === "demon-skin" || x === "demon-armor")) healed += n;
  const before = c.state.hp;
  c.state.hp = Math.min(sheet.hpMax, c.state.hp + Math.max(0, healed));
  c.state.hitDiceSpent += n;
  return done(c, `${c.name} spends ${n} Hit ${n === 1 ? "Die" : "Dice"} and regains ${c.state.hp - before} HP.`);
}

/** Eat during a rest: food adds its extra HP; cooked food also gives Well Fed. */
export function eat(orig: Character, data: GameData, uid: string, total?: number, opts: { rng?: () => number } = {}): Result {
  const c = clone(orig);
  const item = c.inventory.find((i) => i.uid === uid);
  const info = lookup(data, item?.ref);
  if (!item || !(info?.kind === "food" || info?.kind === "cooked")) return fail(orig, "That isn't food.");
  const tierFood = data.items.food.find((f) => f.tier === (info.tier ?? 1));
  const dice = data.items.food.find((f) => `food:${f.id}` === item.ref)?.extraHp ?? tierFood?.extraHp ?? "0";
  const hp = total ?? roll(dice, opts.rng).total;
  const sheet = derive(c, data);
  const before = c.state.hp;
  c.state.hp = Math.min(sheet.hpMax, c.state.hp + Math.max(0, hp));
  const fed = info.kind === "cooked" ? applyWellFed(c, data, item.ref!) : "";
  takeOne(c, uid);
  return done(c, `${c.name} eats ${item.name}${c.state.hp > before ? ` and regains ${c.state.hp - before} HP` : ""}${fed ? ` and ${fed}` : ""}.`);
}

// ----------------------------------------------------------------- companions (Warlock demons; Hunter pets)

/** Soul Shards you can carry: 5, or more with a soul pouch (10) or felcloth bag (20). */
export const shardLimit = (c: Character) => {
  const carried = [...c.inventory, ...(c.equipment.bags ?? []).filter((b): b is NonNullable<typeof b> => !!b)];
  return carried.some((i) => /felcloth/i.test(i.name)) ? 20 : carried.some((i) => /soul pouch/i.test(i.name)) ? 10 : 5;
};

export function changeShards(orig: Character, delta: number): Result {
  const c = clone(orig);
  const before = c.state.soulShards ?? 0;
  c.state.soulShards = Math.max(0, Math.min(shardLimit(c), before + Math.trunc(delta)));
  if (c.state.soulShards === before) return fail(orig, delta > 0 ? `You can carry ${shardLimit(c)} Soul Shards.` : "No Soul Shards left.");
  return done(c, `${c.name} ${delta > 0 ? "gains" : "spends"} a Soul Shard (${c.state.soulShards}).`);
}

/** Summon a demon: 4 Mana and a Soul Shard, except the Imp, which is free. A new demon replaces the old one. */
export function summon(orig: Character, data: GameData, companionId: string): Result {
  const cls = data.classes[orig.classId];
  const def = cls.companions?.find((d) => d.id === companionId && d.summon);
  if (!def) return fail(orig, "You can't summon that.");
  if (def.level > orig.level) return fail(orig, `${def.name} comes at ${def.level}th level.`);
  const c = clone(orig);
  const free = def.id === "imp";
  const noMana = derive(c, data).talentEffects.freeSummon;
  if (!free) {
    if (!noMana && c.state.resource < 4) return fail(orig, `Summoning ${def.name} costs 4 Mana.`);
    if ((c.state.soulShards ?? 0) < 1) return fail(orig, `Summoning ${def.name} costs a Soul Shard.`);
    if (!noMana) c.state.resource -= 4;
    c.state.soulShards = (c.state.soulShards ?? 0) - 1;
  }
  c.state.companion = { id: def.id, hp: 0 };
  const sheet = derive(c, data);
  c.state.companion.hp = sheet.companion?.hpMax ?? 1;
  if (sheet.resource.kind === "mana") c.state.manaSpentThisTurn = c.state.manaSpentThisTurn || !free;
  return done(c, `${c.name} summons ${def.name}${free ? "" : " (4 Mana, 1 Soul Shard)"}.`);
}

export function dismissCompanion(orig: Character): Result {
  if (!orig.state.companion) return fail(orig, "No companion out.");
  const c = clone(orig);
  c.state.companion = undefined;
  return done(c, `${c.name}'s companion is dismissed.`);
}

/** Damage (negative) or heal (positive) the companion. At 0 a demon is banished. */
export function companionHp(orig: Character, data: GameData, delta: number): Result {
  if (!orig.state.companion) return fail(orig, "No companion out.");
  const c = clone(orig);
  const sheet = derive(c, data);
  const max = sheet.companion?.hpMax ?? 1;
  const comp = c.state.companion!;
  comp.hp = Math.max(0, Math.min(max, comp.hp + Math.trunc(delta)));
  const name = sheet.companion?.def.name ?? "Companion";
  if (comp.hp === 0) {
    c.state.companion = c.classId === "warlock" ? undefined : comp;
    return done(c, `${name} drops to 0 HP${c.classId === "warlock" ? " and returns to the Twisting Nether" : ""}.`);
  }
  return done(c, `${name} ${delta < 0 ? `takes ${-delta} damage` : `regains ${delta} HP`} (${comp.hp}/${max}).`);
}

// ----------------------------------------------------------------- Hunter: ammunition, Aspects, pets

/** One piece of ammunition per ranged shot, from the best stack you can use. */
function spendAmmo(c: Character, data: GameData) {
  const w = data.items.weapons.find((x) => x.id === c.equipment.ranged);
  if (!w) return;
  const a = bestAmmo(c, data, w);
  if (!a) return;
  c.inventory = c.inventory.map((i) => (i.uid === a.uid ? { ...i, qty: i.qty - 1 } : i)).filter((i) => i.qty > 0);
  if (a.kind === "arrow") {
    c.state.ammoFired = (c.state.ammoFired ?? 0) + 1;
    const id = data.items.ammo.find((x) => x.name === a.name)?.id;
    c.state.ammoRef = id ? `ammo:${id}` : c.state.ammoRef;
  }
}

/** Take on an Aspect (bonus action, 1 Mana), or drop it (free). One at a time; two from 14th level. */
export function setAspect(orig: Character, id: string): Result {
  const asp = ASPECTS.find((x) => x.id === id);
  if (!asp || asp.level > orig.level) return fail(orig, "You don't know that Aspect yet.");
  const c = clone(orig);
  const active = c.state.aspects ?? [];
  if (active.includes(id)) {
    c.state.aspects = active.filter((x) => x !== id);
    return done(c, `${c.name} drops ${asp.name}.`);
  }
  if (c.state.resource < 1) return fail(orig, "An Aspect costs 1 Mana.");
  const eco = c.state.economy ?? freshEconomy();
  if (c.state.inCombat && eco.bonus) return fail(orig, "You've already used your bonus action this turn.");
  c.state.resource -= 1;
  c.state.manaSpentThisTurn = true;
  if (c.state.inCombat) c.state.economy = { ...eco, bonus: true };
  c.state.aspects = [...active, id].slice(-aspectLimit(c.level));
  return done(c, `${c.name} takes on ${asp.name}.`);
}

/** Tame a beast or call your pet (Hunter); give it a name. */
export function tamePet(orig: Character, data: GameData, familyId: string, name?: string): Result {
  if (orig.classId !== "hunter") return summon(orig, data, familyId);
  const def = data.classes.hunter.companions?.find((d) => d.id === familyId);
  if (!def) return fail(orig, "Unknown beast family.");
  const c = clone(orig);
  c.state.companion = { id: def.id, hp: 0, name: (name ?? "").trim().slice(0, 30) || undefined };
  c.state.companion.hp = derive(c, data).companion?.hpMax ?? 1;
  return done(c, `${c.name} tames ${c.state.companion.name ? `${c.state.companion.name} the ${def.name.toLowerCase()}` : `a ${def.name.toLowerCase()}`}.`);
}

/** Mend Pet (2 / 3 / 4 Mana by rank) heals the pet; Revive Pet (4 Mana) brings it back at half HP. */
export function mendPet(orig: Character, data: GameData, total: number): Result {
  const sheet = derive(orig, data);
  if (!orig.state.companion || !sheet.companion) return fail(orig, "No pet with you.");
  if (orig.state.companion.hp <= 0) return fail(orig, "Your pet is dead: Revive Pet first.");
  const cost = orig.level >= 11 ? 4 : orig.level >= 5 ? 3 : 2;
  if (orig.state.resource < cost) return fail(orig, `Mend Pet costs ${cost} Mana.`);
  const c = clone(orig);
  c.state.resource -= cost;
  c.state.manaSpentThisTurn = true;
  c.state.companion!.hp = Math.min(sheet.companion.hpMax, c.state.companion!.hp + Math.max(0, Math.trunc(total)));
  return done(c, `${c.name} mends ${sheet.companion.name ?? sheet.companion.def.name} for ${total} (${cost} Mana).`);
}

export function revivePet(orig: Character, data: GameData): Result {
  const sheet = derive(orig, data);
  if (!orig.state.companion || !sheet.companion) return fail(orig, "No pet to revive.");
  if (orig.state.companion.hp > 0) return fail(orig, "Your pet is alive.");
  if (orig.state.resource < 4) return fail(orig, "Revive Pet costs 4 Mana.");
  const c = clone(orig);
  c.state.resource -= 4;
  const full = (c.talents?.["improved-revive-pet"] ?? 0) > 0;
  c.state.companion!.hp = full ? sheet.companion.hpMax : Math.floor(sheet.companion.hpMax / 2);
  return done(c, `${c.name} revives ${sheet.companion.name ?? sheet.companion.def.name}.`);
}

// ----------------------------------------------------------------- Druid: forms

/** Shift into a form (bonus action, 2 Mana; free with Natural Shapeshifter or at 20th), or leave it (free). */
export function shift(orig: Character, data: GameData, formId: string | null): Result {
  const c = clone(orig);
  if (!formId) {
    if (!c.state.form) return fail(orig, "You're in your normal form.");
    const name = formById(c.state.form)?.name;
    c.state.form = undefined;
    c.state.formResource = 0;
    c.state.comboPoints = 0;
    c.state.comboTarget = "";
    return done(c, `${c.name} leaves ${name}.`);
  }
  const form = formsFor(c.level, c.talents ?? {}).find((f) => f.id === formId);
  if (!form) return fail(orig, "You don't know that form yet.");
  const sheet = derive(c, data);
  const free = sheet.talentEffects.freeShift || c.level >= 20;
  if (!free && c.state.resource < 2) return fail(orig, "Shifting costs 2 Mana.");
  const eco = c.state.economy ?? freshEconomy();
  if (c.state.inCombat && eco.bonus) return fail(orig, "You've already used your bonus action this turn.");
  if (!free) { c.state.resource -= 2; c.state.manaSpentThisTurn = true; }
  if (c.state.inCombat) c.state.economy = { ...eco, bonus: true };
  c.state.form = form.id;
  c.state.comboPoints = 0;
  c.state.comboTarget = "";
  // Rage starts at 0, Energy at 0 in combat (full outside it); Archdruid and Furor give a head start.
  const furor = sheet.talentEffects.furor;
  if (form.resource === "rage") c.state.formResource = Math.max(c.level >= 20 ? 4 : 0, furor ? 3 : 0);
  else if (form.resource === "energy") c.state.formResource = c.state.inCombat ? Math.max(c.level >= 20 ? 6 : 0, furor ? 4 : 0) : 10;
  else c.state.formResource = 0;
  // Keep HP in step with the new maximum (forms add hit points).
  const after = derive(c, data);
  const gain = after.hpMax - sheet.hpMax;
  if (gain > 0) c.state.hp += gain;
  return done(c, `${c.name} shifts into ${form.name}${free ? "" : " (2 Mana)"}.`);
}
