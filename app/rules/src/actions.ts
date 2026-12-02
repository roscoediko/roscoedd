// Combat and rest actions. Each takes a character and returns a new one (never mutates),
// plus an error message when the action isn't allowed. The server applies them and syncs everyone.

import { derive, type Sheet } from "./derive";
import { roll } from "./dice";
import type { Character, CombatState, GameData } from "./types";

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
    hitDiceSpent: 0, deathSaves: { successes: 0, failures: 0 }, conditions: [],
    stance: undefined, turn: 0, log: [],
  };
}

const capResource = (c: Character, s: Sheet) => {
  c.state.resource = Math.max(0, Math.min(s.resource.max, c.state.resource));
};

// ----------------------------------------------------------------- abilities

export function useAbility(orig: Character, data: GameData, abilityId: string, opts: { extra?: number; target?: string } = {}): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const known = sheet.abilities.find((k) => k.ability.id === abilityId);
  if (!known) return fail(orig, "You don't know that ability at this level.");
  const a = known.ability;
  if ((c.state.cooldowns[a.id] ?? 0) > 0) return fail(orig, `${a.name} is on cooldown.`);

  // Per-rest limits: either the ability's own use, or a shared tracker (Desperate Measures).
  const limitId = a.sharedLimit ?? (a.perRest ? a.id : null);
  if (limitId) {
    const max = a.sharedLimit ? sheet.trackers.find((t) => t.id === a.sharedLimit)?.max ?? 1 : 1;
    if ((c.state.used[limitId] ?? 0) >= max)
      return fail(orig, `${a.sharedLimit ? "Your Desperate Measure is" : a.name + " is"} spent until a ${a.perRest ?? "long"} rest.`);
  }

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

  const parts = [a.name];
  if (known.dice) parts.push(`(${known.dice})`);
  if (cost) parts.push(`for ${cost} ${sheet.resource.name}`);
  if (spent) parts.push(`with ${spent} Combo Point${spent > 1 ? "s" : ""}`);
  return done(c, `${c.name} uses ${parts.join(" ")}.`);
}

/** Limited features that aren't abilities: Grit, Indomitable Will, Unbreakable, Stroke of Luck. */
export function useTracker(orig: Character, data: GameData, trackerId: string): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  const t = sheet.trackers.find((x) => x.id === trackerId);
  if (!t) return fail(orig, "You don't have that feature.");
  if ((c.state.used[t.id] ?? 0) >= t.max) return fail(orig, `${t.name} is spent until a ${t.reset} rest.`);
  c.state.used[t.id] = (c.state.used[t.id] ?? 0) + 1;
  let extra = "";
  if (t.id === "grit") {
    const r = roll(`${c.level >= 11 ? 2 : 1}d10 + ${c.level}`);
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

export function startCombat(orig: Character, data: GameData): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  c.state.inCombat = true;
  c.state.turn = 1;
  c.state.cooldowns = {};
  c.state.manaSpentThisTurn = false;
  c.state.comboPoints = 0;
  c.state.comboTarget = "";
  if (sheet.resource.kind === "rage") c.state.resource = c.level >= 20 ? 4 : 1; // Warlord: 4 at 20th
  if (sheet.resource.kind === "energy") c.state.resource = sheet.resource.max;
  if (c.classId === "warrior" && !c.state.stance) c.state.stance = "battle";
  capResource(c, sheet);
  return done(c, `${c.name} rolls initiative.`);
}

/**
 * End your turn: cooldowns tick and the next turn's regeneration is applied
 * (Energy +6; Mana by Spirit Regeneration, halved with Spiritual Flow after spending Mana).
 */
export function endTurn(orig: Character, data: GameData): Result {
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
    const regen = Math.max(1, sheet.mods.spi);
    const flow = c.classId === "priest"; // Spiritual Flow, 1st level
    if (!c.state.manaSpentThisTurn) c.state.resource += regen;
    else if (flow) c.state.resource += Math.max(1, Math.floor(regen / 2));
  }
  capResource(c, sheet);
  gained = c.state.resource - before;
  c.state.manaSpentThisTurn = false;
  c.state.turn += 1;
  c.state.stanceChanged = false;
  return done(c, `${c.name} ends the turn${gained ? ` (+${gained} ${sheet.resource.name})` : ""}.`);
}

export function endCombat(orig: Character, data: GameData): Result {
  const c = clone(orig);
  const sheet = derive(c, data);
  c.state.inCombat = false;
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
    c.state.resource = Math.min(c.state.resource, 2); // Rage above 2 is lost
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
  // Warrior Rage from damage is a manual button: the once-per-creature-turn limit depends on who hit you.
  let note = "";
  if (c.state.hp === 0) {
    const unbreakable = sheet.trackers.find((t) => t.id === "unbreakable");
    note = unbreakable && (c.state.used.unbreakable ?? 0) < unbreakable.max ? " (Unbreakable is available)" : " and drops to 0 HP";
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
  opts: { hitDice?: number; drank?: boolean; rng?: () => number } = {},
): Result {
  let c = clone(orig);
  c = endCombat(c, data).character;
  const sheet = derive(c, data);
  const dice = Math.max(0, Math.min(opts.hitDice ?? 0, sheet.hitDiceMax - c.state.hitDiceSpent));
  let healed = 0;
  for (let i = 0; i < dice; i++) healed += Math.max(0, roll(`1d${sheet.hitDie}`, opts.rng).total + sheet.mods.sta);
  c.state.hitDiceSpent += dice;
  const before = c.state.hp;
  c.state.hp = Math.min(sheet.hpMax, c.state.hp + healed);
  if (sheet.resource.kind === "mana")
    c.state.resource = opts.drank ? sheet.resource.max : Math.min(sheet.resource.max, c.state.resource + Math.floor(sheet.resource.max / 2));
  resetUses(c, data, sheet, "short");
  c.state.deathSaves = { successes: 0, failures: 0 };
  const parts = [`${c.name} takes a short rest`];
  if (dice) parts.push(`spends ${dice} Hit ${dice === 1 ? "Die" : "Dice"} for ${c.state.hp - before} HP`);
  if (sheet.resource.kind === "mana") parts.push(opts.drank ? "drinks (full Mana)" : "no drink (half Mana)");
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
  resetUses(c, data, sheet, "long");
  return done(c, `${c.name} takes a long rest.`);
}
