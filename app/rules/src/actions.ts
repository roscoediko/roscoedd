// Combat and rest actions. Each takes a character and returns a new one (never mutates),
// plus an error message when the action isn't allowed. The server applies them and syncs everyone.

import { derive, type Sheet } from "./derive";
import { roll } from "./dice";
import { lookup, newUid, tierFor, wellFedEffects } from "./items";
import { findTalent, talentProblems } from "./talents";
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

const capResource = (c: Character, s: Sheet) => {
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

export function useAbility(orig: Character, data: GameData, abilityId: string, opts: { extra?: number; target?: string; hit?: boolean } = {}): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const known = sheet.abilities.find((k) => k.ability.id === abilityId);
  if (!known) return fail(orig, "You don't know that ability at this level.");
  const a = known.ability;
  if ((c.state.cooldowns[a.id] ?? 0) > 0) return fail(orig, `${a.name} is on cooldown.`);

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

  // Resource cost; "2+ Rage" techniques may spend more.
  const cost = (known.cost ?? 0) + (a.cost?.more ? Math.max(0, opts.extra ?? 0) : 0);
  if (cost > c.state.resource) return fail(orig, `Not enough ${sheet.resource.name} (${a.name} costs ${cost}).`);

  // Finishers need and spend all Combo Points.
  let spent = 0;
  if (a.type === "Finisher") {
    if (c.state.comboPoints < 1) return fail(orig, `${a.name} needs at least 1 Combo Point.`);
    spent = c.state.comboPoints;
    c.state.comboPoints = 0;
    c.state.comboTarget = "";
  }

  c.state.resource -= cost;
  if (sheet.resource.kind === "mana" && cost > 0) c.state.manaSpentThisTurn = true;
  if (a.cooldown) c.state.cooldowns[a.id] = 2; // usable again after the end of your next turn
  if (limitId) c.state.used[limitId] = (c.state.used[limitId] ?? 0) + 1;
  if (a.id === "inner-fire" && !c.state.conditions.includes("inner-fire")) c.state.conditions.push("inner-fire");
  if (c.state.inCombat && slot) c.state.economy = { ...eco, [slot]: true };
  // Strikes and Riders are part of the Attack action: they use your action too (not blocked: Extra Attack).
  else if (c.state.inCombat && (known.attack || a.type === "Rider")) c.state.economy = { ...eco, action: true };
  if (/only once per combat/i.test(a.text)) c.state.combatUses = { ...(c.state.combatUses ?? {}), [a.id]: 1 };
  // Attacking from Stealth reveals you (Improved Sap keeps you hidden after Sap).
  if (a.type === "Opener" && !(a.id === "sap" && (c.talents?.["improved-sap"] ?? 0) > 0))
    c.state.conditions = c.state.conditions.filter((x) => x !== "stealthed");

  const fx = sheet.talentEffects;
  // Rage from the technique itself (Charge 2, Bloodrage 3, Revenge 1, plus talents).
  const rageGain = sheet.resource.kind === "rage" ? fx.rageGain[a.id] ?? 0 : 0;
  c.state.resource += rageGain;
  if (a.id === "bloodrage") c.state.hp = Math.max(0, c.state.hp - c.level);
  // Relentless Strikes: a finisher refunds 1 Energy per Combo Point spent.
  if (spent && fx.relentlessStrikes) c.state.resource += spent;
  const hit = known.attack ? opts.hit !== false : undefined;
  if (hit && sheet.resource.kind === "rage") c.state.resource += 1; // hitting with a weapon builds Rage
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
  if (hit && sheet.resource.kind === "rage") tail += " (+1 Rage)";
  if (gained) tail += ` (+${gained} Combo Point${gained > 1 ? "s" : ""} on ${c.state.comboTarget})`;
  return done(c, `${c.name} uses ${parts.join(" ")}${tail}.`);
}

/** A plain weapon attack: a hit builds 1 Rage for Warriors. The dice are rolled at the table or with the roller. */
export function weaponAttack(orig: Character, data: GameData, weapon: string, hit: boolean): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  if (hit && sheet.resource.kind === "rage" && c.state.inCombat) c.state.resource += 1;
  if (c.state.inCombat) c.state.economy = { ...(c.state.economy ?? freshEconomy()), action: true };
  capResource(c, sheet);
  return done(c, `${c.name} attacks with ${weapon.slice(0, 40)}: ${hit ? "hit" : "miss"}${hit && sheet.resource.kind === "rage" && c.state.inCombat ? " (+1 Rage)" : ""}.`);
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
  if (sheet.resource.kind === "mana") {
    const regen = Math.max(1, sheet.mods.spi) + c.state.buffs.reduce((t, b) => t + (b.effects?.spiritRegen ?? 0), 0);
    const flow = c.classId === "priest"; // Spiritual Flow, 1st level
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
  if (sheet.resource.kind === "energy") c.state.resource = sheet.resource.max;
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
  if (sheet.resource.kind === "rage" && c.state.inCombat && amount > 0) {
    c.state.resource = Math.min(sheet.resource.max, c.state.resource + 1);
    note = " (+1 Rage)";
  }
  if (c.state.hp === 0) {
    const unbreakable = sheet.trackers.find((t) => t.id === "unbreakable");
    note += unbreakable && (c.state.used.unbreakable ?? 0) < unbreakable.max ? " (Unbreakable is available)" : " and drops to 0 HP";
  }
  return done(c, `${c.name} takes ${amount} damage${absorbed ? ` (${absorbed} to temp HP)` : ""}${note}.`);
}

export function heal(orig: Character, data: GameData, amount: number): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const before = c.state.hp;
  c.state.hp = Math.min(sheet.hpMax, c.state.hp + Math.max(0, amount));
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
  resetUses(c, data, sheet, "long");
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

/** Your turn starts (initiative tracker): your reaction comes back. */
export function startTurn(orig: Character): Result {
  const c = clone(orig);
  c.state.economy = { ...(c.state.economy ?? freshEconomy()), reaction: false };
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
    c.state.hp = Math.min(sheet.hpMax, c.state.hp + amt);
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
