// HTTP API and live sync. Every change to a character goes through here, is saved, and is pushed
// over WebSocket to its owner and to the DM. Log lines go to everyone at the table.

import { existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import {
  arrange, buyBag, equipBag, unequipBag, moveCell,
  applyLevelUp, addItem, WORN_SLOTS, formatMoney,
  chooseProfession, advanceProfession, gather, smelt, craft, startProject, workProject, abandonProject, learnRecipe, disenchant, recipeForItem, grantNode, giveDowntime, doDowntime, addRenown,
  ABILITY_IDS, addComboPoints, changeStance, deathSave, derive, endCombat, endTurn, freshState, gainResource,
  heal, longRest, setTempHp, startingGear, useItem, removeBuff, addBuff, clearBuffs, weaponAttack, normalizeInventory, MAX_INVENTORY, setTalents, respec, talentProblems,
  advance, current, derive as deriveSheet, emptyEncounter, receive, removeEntry, startTurn, tickBuff, toggleEconomy, upsert,
  spendHitDice, eat, lookup, tierFor, buy, sell, newShop, openTo, shopBuys, shopItems, shopView, shopWares, discard, equip, unequip, publicEncounter, spawn, CONDITIONS,
  summon, dismissCompanion, companionHp, changeShards, shift, setAspect, tamePet, mendPet, revivePet,
  setSeal, setAura, bless, placeTotem, setImbue, auraBuff, totemBuffs, totemTicks,
  type Encounter, type MonsterDef, type PremadeEncounter, shortRest, startCombat, takeDamage, toggleCondition, useAbility, useTracker,
  cleanLoot, scoreChoiceProblems, supportCast, type Character, type GameData, type Result, unpack, repairInventory,
  wearFromHit, wearWeapon, wearFromDeath, wearGear, repair, repairBill,
  allChosen, lootRollLine, resolveLootRoll, type LootRoll, buildRecap, actingNow, turnGroup, roll,
  warePrice, wareLock, buyReward, mountDef, learnRiding, buyMount, mountUp, dismount, discoverFlight, fly, bindHearth, useHearth, flightPoint, canUseFlight, RENOWN_FACTIONS,
  PLANS, PLAN_ART, MAP_COLS, MAP_ROWS, builtInMonsterArt, defaultGrid, TOKEN_COLORS, planEncounterGroups, type CampaignPlan, QUEST_LIBRARY, buildLibraryQuest, libraryChain, acceptQuest, abandonQuest, cleanQuest, completeQuest, creditKill, publicQuest, requestTurnIn, setObjective, type Quest,
} from "@azeroth/rules";
import { newId, publicAccount, type Account, type Handout, type Recap, type PortraitRequest, type SceneSetup, type Sound, type Store } from "./store";
import { createVtt, VttError } from "./vtt";
import { bookFor, bookLoader, epub, type Book } from "./book";
import { builtInArt, serveArt } from "./art";
import { BackupError } from "./backup";
import { qrSvg, type JoinInfo } from "./join";
import { ICON_STYLE, MAP_STYLE, PORTRAIT_STYLE, PaintError, imageExt, openAiPainter, type Painter } from "./paint";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const defaultBook = bookLoader(join(REPO, "chapters"), join(REPO, "campaigns"));

/** Campaigns planned in advance, and where their portraits live. */
// Planned campaigns (and their art) come from the rules package's registry.
const PLAN_ASSETS = resolve(dirname(fileURLToPath(import.meta.url)), "../../data/campaigns");

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};

async function body(req: IncomingMessage): Promise<any> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1_000_000) throw new HttpError(413, "Too much data.");
  }
  let value: unknown;
  try { value = raw ? JSON.parse(raw) : {}; } catch { throw new HttpError(400, "Bad JSON."); }
  // Every route reads fields off an object: `null`, a number or a list would crash it with a TypeError.
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "Bad JSON: send an object.");
  return value;
}

/** Login throttling: failed tries per account name and per address within a window. */
const LOGIN_WINDOW = 15 * 60_000;
const LOGIN_MAX = { name: 5, address: 20 };

const num = (v: unknown, min: number, max: number, name: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${name} must be a whole number from ${min} to ${max}.`);
  return n;
};
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 100) : []);

/** Keep only the fields a player chooses; derived numbers and live state are the server's. */
function sanitizeChoices(input: any, data: GameData): Omit<Character, "id" | "owner" | "state" | "equipment" | "money" | "inventory"> {
  if (!data.classes[input.classId]) throw new HttpError(400, "That class isn't available yet.");
  if (!data.races.some((r) => r.id === input.race)) throw new HttpError(400, "Unknown race.");
  if (!data.backgrounds.some((b) => b.id === input.background)) throw new HttpError(400, "Unknown background.");
  const scores = (o: any, min: number, max: number, partial: boolean) => {
    const out: any = {};
    for (const id of ABILITY_IDS) {
      if (partial && (o?.[id] == null || o[id] === 0)) continue;
      out[id] = num(o?.[id], min, max, id.toUpperCase());
    }
    return out;
  };
  // A free people's hero (goblin, Skyborne) chooses a side; everyone else takes their race's.
  const either = data.races.find((r) => r.id === input.race)?.faction === "Either";
  if (either && input.faction !== "Alliance" && input.faction !== "Horde") throw new HttpError(400, "Choose your side: Alliance or Horde.");
  return {
    name: String(input.name ?? "").trim().slice(0, 60) || "Unnamed hero",
    race: input.race,
    ...(either ? { faction: input.faction as "Alliance" | "Horde" } : {}),
    classId: input.classId,
    level: num(input.level, 1, 20, "Level"),
    background: input.background,
    baseScores: scores(input.baseScores, 3, 20, false),
    racialIncreases: scores(input.racialIncreases ?? {}, -2, 2, true),
    asi: (Array.isArray(input.asi) ? input.asi : []).slice(0, 10).map((a: any) => ({
      level: num(a.level, 1, 20, "ASI level"), increases: scores(a.increases ?? {}, -2, 2, true),
    })),
    // Background skills are always on the sheet, however the character was made.
    skills: [...new Set([...data.backgrounds.find((b) => b.id === input.background)!.skills, ...strList(input.skills)])],
    expertise: strList(input.expertise),
    talents: cleanTalents(input.talents),
    notes: String(input.notes ?? "").slice(0, 20_000),
  };
}

/** Gear, coins and items: set by the starting kit, and afterwards only by the DM. */
function sanitizeGear(input: any, data: GameData): Pick<Character, "equipment" | "money" | "inventory"> {
  const eq = input.equipment ?? {};
  const str = (v: unknown) => (typeof v === "string" && v.length < 80 ? v : undefined);
  return {
    equipment: {
      armor: str(eq.armor), shield: !!eq.shield, mainHand: str(eq.mainHand), offHand: str(eq.offHand), ranged: str(eq.ranged),
      quality: { chest: num(eq.quality?.chest ?? 0, 0, 5, "Armor bonus"), weapon: num(eq.quality?.weapon ?? 0, 0, 5, "Weapon bonus") },
      worn: Object.fromEntries(
        ["mainHand", "offHand", "ranged", "armor", "shield", ...WORN_SLOTS.map((w) => w.id)]
          .map((k) => [k, eq.worn?.[k] ? normalizeInventory([eq.worn[k]], data)[0] : undefined])
          .filter(([, v]) => v),
      ),
      bags: Array.isArray(eq.bags) ? eq.bags.slice(0, 4).map((b: unknown) => (b ? normalizeInventory([b], data)[0] ?? null : null)) : undefined,
    },
    money: num(input.money ?? 0, 0, 100_000_000, "Money"),
    inventory: normalizeInventory(input.inventory, data),
  };
}

/** Buff effects from a request, clamped to sane values. */
function cleanEffects(e: any) {
  if (!e || typeof e !== "object") return undefined;
  const int = (v: unknown, max: number) => (v == null ? undefined : Math.min(max, Math.abs(Math.trunc(Number(v) || 0))));
  return {
    hpMax: int(e.hpMax, 50), spiritRegen: int(e.spiritRegen, 10), tempHpOnInit: int(e.tempHpOnInit, 30), attack: int(e.attack, 5), str: int(e.str, 4),
    hpMaxPB: e.hpMaxPB ? true : undefined,
    tick: typeof e.tick === "string" && /^[\dd+\s-]+$/.test(e.tick) ? e.tick.slice(0, 20) : undefined,
    ticksLeft: int(e.ticksLeft, 10),
  };
}

/** A monster stat block from the DM's screen, kept to sane sizes. */
function cleanMonster(m: any): MonsterDef {
  if (!m || typeof m !== "object") throw new HttpError(400, "Missing monster.");
  const int = (v: unknown, lo: number, hi: number, d: number) => Math.max(lo, Math.min(hi, Math.trunc(Number(v)) || d));
  const str = (v: unknown, n: number) => String(v ?? "").slice(0, n);
  const dice = (v: unknown) => (/^[\dd+\s-]+[a-z ]*$/i.test(String(v ?? "")) ? String(v).slice(0, 40) : "1d6");
  return {
    name: str(m.name, 40).trim() || "Monster",
    level: int(m.level, 1, 20, 1),
    grade: ["normal", "elite", "rare", "boss"].includes(m.grade) ? m.grade : "normal",
    type: str(m.type, 20) || "Humanoid",
    hp: int(m.hp, 1, 9999, 10), ac: int(m.ac, 1, 40, 12), saves: int(m.saves, -5, 20, 0), dc: int(m.dc, 1, 40, 12),
    initBonus: int(m.initBonus, -5, 20, 0),
    attacks: (Array.isArray(m.attacks) ? m.attacks : []).slice(0, 6).map((a: any) => ({
      name: str(a?.name, 60) || "Attack", bonus: int(a?.bonus, -5, 30, 0), damage: dice(a?.damage), count: int(a?.count, 1, 10, 1),
    })),
    features: (Array.isArray(m.features) ? m.features : []).slice(0, 16).map((f: any) => ({ name: str(f?.name, 60), text: str(f?.text, 600) })),
    notes: str(m.notes, 1000),
    ...(Array.isArray(m.drops) && m.drops.length ? { drops: m.drops.slice(0, 6).map((d: any) => ({
      name: str(d?.name, 80).trim() || "Treasure", qty: int(d?.qty, 1, 99, 1),
      ...(typeof d?.ref === "string" ? { ref: d.ref.slice(0, 80) } : {}), ...(d?.loot ? { loot: cleanLoot(d.loot) } : {}),
    })) } : {}),
  };
}

const cleanTalents = (t: any): Record<string, number> =>
  Object.fromEntries(Object.entries(t && typeof t === "object" ? t : {}).filter(([k, v]) => typeof k === "string" && Number.isInteger(v)).slice(0, 80)) as Record<string, number>;

/** Apply one table action to a character. */
/** A profession check from a request: take 10, or a rolled total and the natural d20. */
const check = (a: any) => ({
  take10: !!a.take10,
  total: a.total == null ? undefined : Math.max(-20, Math.min(60, Math.trunc(Number(a.total) || 0))),
  natural: a.natural == null ? undefined : Math.max(1, Math.min(20, Math.trunc(Number(a.natural) || 1))),
});

function applyAction(c: Character, data: GameData, a: any, acc: Account): Result {
  const n = (v: unknown) => Math.max(-999, Math.min(999, Math.trunc(Number(v) || 0)));
  switch (a?.type) {
    case "useAbility": return useAbility(c, data, String(a.abilityId), {
      extra: n(a.extra), hit: a.hit === undefined ? undefined : !!a.hit, target: typeof a.target === "string" ? a.target.slice(0, 40) : undefined,
      variant: typeof a.variant === "string" ? a.variant.slice(0, 40) : undefined, amount: a.amount == null ? undefined : Math.abs(n(a.amount)),
    });
    case "summon": return summon(c, data, String(a.companionId));
    case "dismiss": return dismissCompanion(c);
    case "companionHp": return companionHp(c, data, n(a.delta));
    case "shards": return changeShards(c, n(a.delta) >= 0 ? 1 : -1);
    case "attack": return weaponAttack(c, data, String(a.weapon ?? "weapon"), !!a.hit, typeof a.slot === "string" ? a.slot : undefined);
    case "shift": return shift(c, data, typeof a.formId === "string" && a.formId ? a.formId : null);
    case "aspect": return setAspect(c, String(a.id));
    case "tame": return tamePet(c, data, String(a.familyId), typeof a.name === "string" ? a.name : undefined);
    case "mendPet": return mendPet(c, data, Math.abs(n(a.total)));
    case "revivePet": return revivePet(c, data);
    case "seal": return setSeal(c, data, String(a.id));
    case "aura": return setAura(c, data, typeof a.id === "string" && a.id ? a.id : null);
    case "totem": return placeTotem(c, data, String(a.id));
    case "imbue": return setImbue(c, data, String(a.id));
    case "useItem": return useItem(c, data, String(a.uid));
    case "unpack": return unpack(c, data, String(a.uid));
    case "tickBuff": return tickBuff(c, data, String(a.buffId), Math.abs(n(a.amount)));
    case "economy": return toggleEconomy(c, a.slot === "bonus" ? "bonus" : a.slot === "reaction" ? "reaction" : "action");
    case "setTalents": return setTalents(c, data, cleanTalents(a.talents), { allowRemove: acc.role === "dm" });
    case "respec": return respec(c, { free: acc.role === "dm" && !!a.free });
    case "removeBuff": return removeBuff(c, String(a.buffId));
    case "addBuff":
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM adds buffs.");
      return addBuff(c, String(a.name ?? ""), String(a.text ?? ""), {
        id: typeof a.buffId === "string" ? a.buffId.slice(0, 40) : undefined, effects: cleanEffects(a.effects),
        source: a.source === "food" ? "food" : a.source === "spell" ? "spell" : "dm",
      });
    case "spendHitDice": return spendHitDice(c, data, Math.abs(n(a.count)), a.total == null ? undefined : Math.abs(n(a.total)));
    case "equipBag": return equipBag(c, data, String(a.uid), a.slot == null ? undefined : n(a.slot));
    case "unequipBag": return unequipBag(c, data, n(a.slot));
    case "moveCell": return moveCell(c, data, n(a.from), n(a.to));
    case "discard": return discard(c, String(a.uid), Math.abs(n(a.qty)) || 1);
    case "equip": return equip(c, data, String(a.uid), ["mainHand", "offHand", "ranged", ...WORN_SLOTS.map((w) => w.id)].includes(a.slot) ? a.slot : undefined);
    case "unequip":
      if (!["mainHand", "offHand", "ranged", "armor", "shield", ...WORN_SLOTS.map((w) => w.id)].includes(a.slot)) throw new HttpError(400, "Unknown slot.");
      return unequip(c, data, a.slot);
    case "eat": return eat(c, data, String(a.uid), a.total == null ? undefined : Math.abs(n(a.total)));
    // Professions (Chapter 5). Check totals come from the roll window, like every other roll.
    case "chooseProfession": return chooseProfession(c, data, String(a.profession), typeof a.replace === "string" ? a.replace : undefined);
    case "advanceProfession": return advanceProfession(c, data, String(a.profession));
    case "gather": return gather(c, data, String(a.profession), {
      tier: a.tier == null ? undefined : n(a.tier), creatureLevel: a.creatureLevel == null ? undefined : n(a.creatureLevel), extra: n(a.extra),
      node: typeof a.node === "string" ? a.node.slice(0, 60) : undefined, ...check(a),
    });
    case "smelt": return smelt(c, data, String(a.bar ?? ""), n(a.qty));
    case "craft": return craft(c, data, String(a.profession), String(a.recipeId), {
      ...check(a), output: typeof a.output === "string" ? a.output.slice(0, 80) : undefined,
      slot: typeof a.slot === "string" ? a.slot : undefined, ability: typeof a.ability === "string" ? a.ability : undefined,
    });
    case "startProject": return startProject(c, data, String(a.profession), String(a.recipeId), {
      base: String(a.base ?? ""), name: typeof a.name === "string" ? a.name.slice(0, 60) : undefined, suffix: typeof a.suffix === "string" ? a.suffix : undefined,
      plusWeapon: !!a.plusWeapon, bonus: ["weapon", "ac", "suffix"].includes(a.bonus) ? a.bonus : undefined,
    });
    case "workProject": return workProject(c, data, String(a.projectId), check(a));
    case "abandonProject": return abandonProject(c, String(a.projectId));
    case "learnRecipe": {
      // Players learn a ★ recipe from a recipe item in their bags; the DM can also teach one directly.
      const item = c.inventory.find((i) => i.uid === a.uid);
      if (!item || recipeForItem(c, data, item)?.recipe.id !== String(a.recipeId)) throw new HttpError(400, "Learn a ★ recipe from a recipe item in your bags.");
      return learnRecipe(c, data, String(a.recipeId), item.uid);
    }
    case "teachRecipe":
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can teach a ★ recipe.");
      return learnRecipe(c, data, String(a.recipeId));
    case "grantDowntime":
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can grant downtime.");
      return giveDowntime(c, a.days == null ? 1 : n(a.days));
    case "renown":
      // The DM awards (or takes away) reputation marks with a faction (Chapter 8).
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM awards reputation.");
      return addRenown(c, data, String(a.faction), n(a.marks));
    case "downtime": {
      // A downtime activity (Chapter 5); the check is rolled on the player's screen.
      const o = a.options && typeof a.options === "object" ? a.options : {};
      const opts = {
        profession: typeof o.profession === "string" ? o.profession : undefined,
        text: typeof o.text === "string" ? o.text.slice(0, 200) : undefined,
        faction: typeof o.faction === "string" ? o.faction : undefined,
        items: Array.isArray(o.items) ? o.items.map(String).slice(0, 5) : undefined,
        stake: o.stake == null ? undefined : n(o.stake),
        trick: typeof o.trick === "string" ? o.trick : undefined,
        condition: typeof o.condition === "string" ? o.condition : undefined,
      };
      const roll = a.total == null ? undefined : { total: n(a.total), nat: n(a.nat) };
      return doDowntime(c, data, String(a.activity), opts, roll);
    }
    case "grantNode":
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can place a gathering node.");
      return grantNode(c, data, String(a.profession));
    case "disenchant": return disenchant(c, data, String(a.uid));
    case "useTracker": return useTracker(c, data, String(a.trackerId), { total: a.total == null ? undefined : Math.abs(n(a.total)) });
    case "startCombat": return startCombat(c, data, { initiative: a.initiative == null ? undefined : n(a.initiative) });
    case "endTurn": return endTurn(c, data, { keepReaction: !!a.keepReaction });
    case "endCombat": return endCombat(c, data);
    case "changeStance": return changeStance(c, data, String(a.stanceId));
    case "gainResource": return gainResource(c, data, n(a.amount), String(a.reason ?? "").slice(0, 40));
    case "combo": return addComboPoints(c, n(a.amount), String(a.target ?? "").slice(0, 40));
    case "damage": return takeDamage(c, data, Math.abs(n(a.amount)));
    case "heal": return heal(c, data, Math.abs(n(a.amount)));
    case "tempHp": return setTempHp(c, Math.abs(n(a.amount)));
    case "deathSave": return deathSave(c, Math.max(1, Math.min(20, n(a.d20))));
    case "condition": return toggleCondition(c, String(a.condition).slice(0, 30));
    case "shortRest": return shortRest(c, data, {
      hitDice: Math.abs(n(a.hitDice)), drank: !!a.drank,
      food: typeof a.food === "string" ? a.food : undefined, drink: typeof a.drink === "string" ? a.drink : undefined,
    });
    case "longRest": return longRest(c, data);
    default: throw new HttpError(400, "Unknown action.");
  }
}

/** Session zero: things only the table can settle (the DM ticks them off). */
const SZ_MANUAL = [
  { id: "join", label: "Everyone has opened the app on their phone and added it to the home screen", note: "Print or show the join sheet; with Tailscale, the https address works offline too." },
  { id: "alerts", label: "Everyone has tapped the bell 🔔 to turn on turn alerts", note: "A chime, a buzz and a banner when it's their turn." },
  { id: "need", label: "You've agreed what counts as Need", note: "The classic rule: Need only what you'll equip right away (Chapter 8, Sharing Loot)." },
  { id: "durability", label: "You've agreed on gear durability", note: "On: hits and deaths wear gear down and it needs repairs. Switch it in Table rules." },
  { id: "safety", label: "You've talked about what's off the table", note: "Lines (never in the game) and veils (happens off-screen). Agree on a way to pause a scene." },
  { id: "expect", label: "Everyone knows how often you'll play and how long", note: "And what happens to a hero when a player can't make it." },
];

const TRAVEL = new Set(["mount", "dismount", "useHearth", "bindHearth", "discoverFlight", "fly"]);

/** Sound files the DM can upload. */
const AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/ogg": "ogg", "audio/opus": "opus", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav",
  "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "m4a", "audio/webm": "weba",
};

export function createApp(store: Store, data: GameData, webDir: string, loadBook: () => Book = defaultBook, painterFor: (key: string) => Painter = openAiPainter,
  joinInfo: () => JoinInfo = () => ({ wifi: [], vpn: [] })) {
  // New items (loot, crafting, buying) get a bag slot the moment they arrive, so nothing shifts around later.
  store.beforeSave = (c) => {
    c.bagCells = arrange(c, data).cells;
    // Taking damage or spending Mana, Rage or Energy (casting, abilities, totems...) knocks a hero off their mount,
    // whichever route it came through (the sheet, the map, a party heal or blessing).
    const prev = c.state.mounted ? store.getCharacter(c.id) : undefined;
    if (prev?.state.mounted && (c.state.hp < prev.state.hp || c.state.resource < prev.state.resource)) {
      const m = c.state.mounted;
      c.state.mounted = undefined;
      queueMicrotask(() => pushLog(`${c.name} is knocked from their ${mountDef(m)?.name ?? "mount"}.`, "Table"));
    }
  };
  // Items saved without their catalog link (older versions, gear given by name) get it back.
  for (const c of store.characterList()) if (repairInventory(c, data)) store.saveCharacter(c);
  // Campaigns from before shops: the old one-stop shop becomes a "Trading post" with everything, open if it was.
  // A brand-new campaign starts with no shops: the DM makes them.
  if (!store.getShops()) {
    if (store.characterList().length) {
      const tp = newShop(data, newId(), "trading-post", "Trading post");
      tp.openFor = store.getSettings().shopOpen ? "all" : null;
      store.saveShops([tp]);
    } else store.saveShops([]);
  }
  const sockets = new Set<{ ws: WebSocket; account: Account; token: string }>();
  /** A heal or buff cast (its cost paid) that hasn't landed yet: character id -> ability id. /support uses it up. */
  const pendingCasts = new Map<string, string>();
  /** Failed logins (times) per "name:<name>" and "address:<ip>", so a 4-digit PIN can't be guessed by trying them all. */
  const failedLogins = new Map<string, number[]>();
  const recentFails = (key: string) => {
    const list = (failedLogins.get(key) ?? []).filter((t) => t > Date.now() - LOGIN_WINDOW);
    if (list.length) failedLogins.set(key, list); else failedLogins.delete(key);
    return list;
  };

  const send = (ws: WebSocket, msg: unknown) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(msg));
  const canSee = (acc: Account, c: Character) => acc.role === "dm" || c.owner === acc.id;
  function pushCharacter(c: Character) {
    for (const s of sockets) if (canSee(s.account, c)) send(s.ws, { type: "character", character: c });
    vtt.push(); // token bars follow the sheet
  }
  function pushDeleted(c: Character) {
    for (const s of sockets) if (canSee(s.account, c)) send(s.ws, { type: "deleted", id: c.id });
  }
  function pushLog(text: string, from: string) {
    const at = Date.now();
    try { store.appendLog({ at, from, text }); } catch (e) { console.error("Couldn't save the log line:", e); }
    for (const s of sockets) send(s.ws, { type: "log", at, from, text });
  }
  // Need / Greed / Pass rolls open right now (they end when everyone has chosen, or the DM rolls them).
  const lootRolls = new Map<string, LootRoll>();
  /** Would this item fit in the hero's bags? */
  const fits = (c: Character, item: LootRoll["item"]) => {
    const t = structuredClone(c);
    const before = t.inventory.length;
    addItem(t, item);
    return !(t.inventory.length > before && t.inventory.length > MAX_INVENTORY);
  };
  /** Session zero: what the app can see is ready, and what the DM ticks off by hand. */
  function sessionZero() {
    const s = store.getSettings();
    const players = store.listAccounts().filter((a) => a.role === "player");
    const chars = store.characterList();
    const without = players.filter((p) => !chars.some((c) => c.owner === p.id)).map((p) => p.name);
    const plan = store.getPlanState();
    const auto = [
      { id: "players", label: "Players have signed up", done: players.length > 0, note: players.length ? players.map((p) => p.name).join(", ") : "Nobody yet: share the join sheet." },
      { id: "heroes", label: "Every player has made a hero", done: players.length > 0 && !without.length, note: without.length ? `Still to make one: ${without.join(", ")}.` : `${chars.length} hero${chars.length === 1 ? "" : "es"}.` },
      { id: "campaign", label: "A campaign is ready", done: !!plan || store.getQuests().length > 0, note: plan ? `${PLANS.find((x) => x.id === plan.plan)?.title ?? plan.plan}${plan.started.length ? `, ${plan.started.length} chapter(s) started` : ", chapter 1 not started yet"}.` : "Load a planned campaign below, or post your own quests." },
      { id: "location", label: "You've said where the party starts", done: !!s.location, note: s.location ? `At ${flightPoint(s.location)?.name}.` : "Pick the town in Where is the party?" },
      { id: "backup", label: "You've downloaded a backup", done: !!s.lastBackupAt, note: s.lastBackupAt ? `Last one ${new Date(s.lastBackupAt).toLocaleDateString()}.` : "Backups card, below." },
    ];
    const done = new Set(s.sessionZero ?? []);
    return { auto, manual: SZ_MANUAL.map((m) => ({ ...m, done: done.has(m.id) })), durability: s.durability !== false };
  }
  /** Show a recap to everyone, as a handout (made once, then shown again with the latest text). */
  function showRecap(r: Recap, by: string) {
    const list = store.getHandouts();
    let h = r.handout ? list.find((x) => x.id === r.handout) : undefined;
    if (!h) { h = { id: newId(), title: r.title, text: r.text, to: "all", kind: "handout" }; list.push(h); }
    h.title = r.title; h.text = r.text; h.shownAt = Date.now();
    store.saveHandouts(list);
    const recaps = store.getRecaps();
    const saved = recaps.find((x) => x.id === r.id);
    if (saved && saved.handout !== h.id) { saved.handout = h.id; r.handout = h.id; store.saveRecaps(recaps); }
    for (const s of sockets) send(s.ws, { type: "handout", handout: handoutFor(s.account, h) });
    pushLog(`${by} reads the recap: ${r.title}`, by);
  }
  function finishLootRoll(r: LootRoll): LootRoll {
    if (r.result || !lootRolls.has(r.id)) return r; // already rolled: never twice
    lootRolls.delete(r.id);
    r.result = resolveLootRoll(r, Math.random, (id) => { const c = store.getCharacter(id); return !!c && fits(c, r.item); });
    if (r.result.winner) {
      const c = structuredClone(store.getCharacter(r.result.winner)!);
      addItem(c, structuredClone(r.item));
      store.saveCharacter(c);
      pushCharacter(c);
    }
    for (const sock of sockets) send(sock.ws, { type: "lootRollDone", roll: r });
    pushLog(lootRollLine(r), "Loot");
    return r;
  }
  const vtt = createVtt({
    data, store, pushLog,
    setEncounter: (e) => setEncounter(e, true, false),
    saveCharacter: (c) => { store.saveCharacter(c); pushCharacter(c); },
    broadcast(build) { for (const s of sockets) { const m = build(s.account); if (m !== undefined) send(s.ws, m); } },
  });

  // ----- initiative tracker
  const encounterFor = (acc: Account, e: Encounter) => ({ ...(acc.role === "dm" ? e : publicEncounter(e)), now: Date.now() });
  function pushEncounter(e: Encounter) {
    for (const s of sockets) send(s.ws, { type: "encounter", encounter: encounterFor(s.account, e) });
  }
  function setEncounter(e: Encounter, announce = true, placeTokens = false) {
    const prevEnc = store.getEncounter();
    const before = current(prevEnc)?.key;
    // Quest credit: every monster that just dropped counts for the party's kill objectives.
    // Once per monster: one healed back up (or its HP fixed) and dropped again isn't a second kill.
    const fallen = e.entries.filter((x) => x.monster && !x.monster.credited && x.monster.hpCurrent <= 0 && (prevEnc.entries.find((y) => y.key === x.key)?.monster?.hpCurrent ?? 0) > 0);
    for (const x of fallen) x.monster!.credited = true;
    if (fallen.length) creditKills(fallen.map((x) => x.monster!.name), e);
    store.saveEncounter(e);
    pushEncounter(e);
    vtt.onEncounter(e, placeTokens);
    const now = current(e);
    if (announce && now && now.key !== before) {
      const group = actingNow(e);
      pushLog(`Round ${e.round}: ${group.length > 1 ? `${now.name.replace(/ \d+$/, "")} ×${group.length}` : now.name}'s turn.`, "Table");
      if (now.characterId) {
        const ch = store.getCharacter(now.characterId);
        if (ch) { const r = startTurn(ch, data); store.saveCharacter(r.character); pushCharacter(r.character); if (r.message) pushLog(r.message, ch.name); }
      }
    }
  }
  /** Put (or take off) one character's party buff on everyone else. */
  function syncPartyBuffs(source: Character, prefix: string, buffs: { buff: import("@azeroth/rules").Buff; self: boolean }[]) {
    for (const ch of partyChars()) {
      const keep = ch.state.buffs.filter((b) => !b.id.startsWith(prefix));
      const add = buffs.filter((x) => x.self || ch.id !== source.id).map((x) => x.buff);
      const before = JSON.stringify(ch.state.buffs);
      const next = { ...ch, state: { ...ch.state, buffs: [...keep, ...add] } };
      if (JSON.stringify(next.state.buffs) !== before) {
        // Devotion and Fortitude-like buffs change AC/HP: keep HP within the new maximum.
        next.state.hp = Math.min(next.state.hp, deriveSheet(next, data).hpMax);
        store.saveCharacter(next);
        pushCharacter(next);
      }
    }
  }
  /** Auras and totems follow the paladin's and shaman's sheets; totems tick at the end of the shaman's turn. */
  function partyEffects(c: Character, a: any) {
    if (c.classId === "paladin" && ["aura", "longRest"].includes(a?.type)) {
      const ab = auraBuff(c, data);
      syncPartyBuffs(c, `aura:${c.id}`, ab ? [ab] : []);
    }
    if (c.classId === "shaman" && ["totem", "endCombat", "longRest", "shortRest"].includes(a?.type))
      syncPartyBuffs(c, `totem:${c.id}:`, totemBuffs(c, data).map((t) => ({ buff: t.buff, self: true })));
    if (c.classId === "shaman" && a?.type === "endTurn") {
      const { heal: h, mana } = totemTicks(c, data);
      if (h || mana) {
        for (const ch of partyChars()) {
          if (!ch.state.buffs.some((b) => b.id === `totem:${c.id}:Water`)) continue;
          const s2 = deriveSheet(ch, data);
          const next = structuredClone(ch);
          if (h) next.state.hp = Math.min(s2.hpMax, next.state.hp + h);
          if (mana && s2.resource.kind === "mana") next.state.resource = Math.min(s2.resource.max, next.state.resource + mana);
          store.saveCharacter(next);
          pushCharacter(next);
        }
        pushLog(`${c.name}'s ${h ? "Healing Stream" : "Mana Spring"} Totem: +${h || mana} ${h ? "HP" : "Mana"} to the party.`, "Table");
      }
    }
  }

  /** Keep the tracker in step with what players do on their own sheets. */
  function afterAction(c: Character, a: any) {
    partyEffects(c, a);
    const e = store.getEncounter();
    if (a?.type === "startCombat" && a.initiative != null) setEncounter(upsert(e, { key: c.id, name: c.name, init: Number(a.initiative), characterId: c.id }), true, true);
    else if (a?.type === "endTurn" && current(e)?.characterId === c.id) setEncounter(advance(e));
    else if (a?.type === "endCombat" && e.entries.some((x) => x.key === c.id)) setEncounter(removeEntry(e, c.id), false);
  }
  // ----- shops
  const shopsFor = (acc: Account) => (store.getShops() ?? []).filter((s) => acc.role === "dm" || openTo(s, acc.id));
  function pushShops() { for (const s of sockets) send(s.ws, { type: "shops" }); }
  /**
   * Buying and selling happen in a shop that's open to you: its prices, its stock, and only what it sells
   * (or buys). The DM can buy anything at list price without a shop (handing out gear).
   */
  /** Getting around: flights from where the party is, the Hearthstone, mounts (Chapters 6 and 8). */
  function travel(c: Character, a: any, acc: Account): Result {
    const here = store.getSettings().location;
    const dm = acc.role === "dm";
    switch (a.type) {
      case "mount": return mountUp(c, typeof a.mountId === "string" ? a.mountId : undefined);
      case "dismount": return dismount(c);
      case "useHearth": return useHearth(c);
      case "bindHearth": {
        const at = dm && typeof a.pointId === "string" ? a.pointId : here;
        if (!at) throw new HttpError(409, "Your DM hasn't said which town the party is in yet.");
        return bindHearth(c, at);
      }
      case "discoverFlight": {
        const at = dm && typeof a.pointId === "string" ? a.pointId : here;
        if (!at) throw new HttpError(409, "Your DM hasn't said which town the party is in yet.");
        return discoverFlight(c, data, at);
      }
      case "fly": {
        const from = dm && typeof a.from === "string" ? a.from : here;
        if (!from) throw new HttpError(409, "Your DM hasn't said which town the party is in yet.");
        return fly(c, data, from, String(a.to ?? ""));
      }
    }
    throw new HttpError(400, "Unknown action.");
  }

  function trade(c: Character, a: any, acc: Account): Result {
    const n = (v: unknown) => Math.max(-999, Math.min(999, Math.trunc(Number(v) || 0)));
    const shops = shopsFor(acc);
    const shop = a.shopId ? shops.find((s) => s.id === a.shopId)
      : a.type === "sell" ? shops.find((s) => openTo(s, acc.id) || acc.role === "dm")
      : shops.find((s) => (acc.role === "dm" || openTo(s, acc.id)) && s.items.some((i) => i.ref === a.ref));
    if (a.type === "sell") {
      const it = c.inventory.find((i) => i.uid === a.uid);
      if (!shop && acc.role !== "dm") throw new HttpError(409, "No shop is open: your DM opens one when you're at a merchant.");
      const refused = shop && acc.role !== "dm" ? wareLock(c, data, shop, "") : null;
      if (refused) throw new HttpError(409, refused);
      if (shop && it && !shopBuys(data, shop, it.ref) && acc.role !== "dm") throw new HttpError(409, `${shop.name} doesn't buy that.`);
      return sell(c, data, String(a.uid), Math.abs(n(a.qty)) || 1);
    }
    if (!shop) {
      if (acc.role !== "dm") throw new HttpError(409, "That isn't for sale in any open shop. Your DM opens a shop when you're at a merchant.");
      return a.type === "buy" ? buy(c, data, String(a.ref), Math.abs(n(a.qty)) || 1) : buyBag(c, data, String(a.ref));
    }
    const ware = shopWares(data, shop).find((w) => w.ref === a.ref);
    if (!ware) throw new HttpError(409, `${shop.name} doesn't sell that.`);
    const qty = a.type === "buyBag" || /^(rep|ride|mount):/.test(String(a.ref)) ? 1 : Math.min(99, Math.abs(n(a.qty)) || 1);
    if (ware.stock != null && ware.stock < qty) throw new HttpError(409, ware.stock ? `${shop.name} only has ${ware.stock} left.` : `${shop.name} is sold out of that.`);
    // Faction shops (Chapter 8): no trade below Neutral, rewards by standing, a discount from Honored up.
    const lock = wareLock(c, data, shop, ware.ref);
    if (lock) throw new HttpError(409, lock);
    const price = warePrice(c, data, shop, ware);
    const r = ware.ref.startsWith("rep:") ? buyReward(c, data, ware.ref, price, (x, it) => addItem(x, it))
      : ware.ref.startsWith("ride:") ? learnRiding(c, ware.ref === "ride:2" ? 2 : 1, price)
      : ware.ref.startsWith("mount:") ? buyMount(c, data, ware.ref.slice(6), price)
      : a.type === "buy" ? buy(c, data, ware.ref, qty, price) : buyBag(c, data, ware.ref, price);
    if (!r.error && ware.stock != null) {
      const list = store.getShops() ?? [];
      const it = list.find((s) => s.id === shop.id)?.items.find((i) => i.ref === ware.ref);
      if (it && it.stock != null) { it.stock = Math.max(0, it.stock - qty); store.saveShops(list); pushShops(); }
    }
    return r;
  }

  // ----- durability (Chapter 6): the app rolls wear as things happen; the DM can turn it off for a campaign
  const durabilityOn = () => store.getSettings().durability !== false;
  const dead = (c: Character) => c.state.deathSaves.failures >= 3;
  /** After a change: dying wears every piece; a natural 1 on an attack wears that weapon. Returns the character and what happened. */
  function wearAfter(before: Character, after: Character, a: any): { character: Character; notes: string[] } {
    let c = after;
    const notes: string[] = [];
    if (!durabilityOn()) return { character: c, notes };
    if (a?.type === "attack" && Number(a.natural) === 1) {
      const slot = ["mainHand", "offHand", "ranged"].includes(a.slot) ? a.slot : "mainHand";
      const r = wearWeapon(c, data, slot);
      if (r) { c = r.character; notes.push(r.message!); }
    }
    if (!dead(before) && dead(c)) { const r = wearFromDeath(c, data); c = r.character; notes.push(r.message!); }
    return { character: c, notes };
  }
  /** Repairs: at an open armorer, weaponsmith, blacksmith, general store or trading post; or free, by a crafter. */
  function repairAction(c: Character, a: any, acc: Account): Result {
    const slots = Array.isArray(a.slots) ? a.slots.map(String).slice(0, 12) : undefined;
    if (a.free) return repair(c, data, { slots, free: true });
    const fixers = ["armorer", "weaponsmith", "blacksmith", "general", "trading-post"];
    const shop = shopsFor(acc).find((s) => fixers.includes(s.kind) && (acc.role === "dm" || openTo(s, acc.id)));
    if (!shop && acc.role !== "dm") throw new HttpError(409, "Repairs need an armorer, weaponsmith or general store: your DM opens one when you're in town.");
    return repair(c, data, { slots });
  }

  /** Paint one picture with the DM's key; saved in the campaign's pictures. */
  async function paintAsset(prompt: string, size: "1024x1024" | "1536x1024", quality: "low" | "medium"): Promise<string> {
    const key = store.getOpenAiKey();
    if (!key) throw new HttpError(409, "Add your OpenAI key on the Campaign page first (Art on demand).");
    try {
      const img = await painterFor(key)(prompt, { size, quality });
      return store.saveAsset(img, imageExt(img));
    } catch (e) {
      if (e instanceof PaintError) throw new HttpError(502, e.message);
      throw new HttpError(502, `Couldn't reach OpenAI: ${(e as Error).message}`);
    }
  }
  const slugOf = (name: string) => name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const PORTRAIT_CAP = 3;
  async function paintPortrait(c: Character, description: string) {
    const race = data.races.find((r) => r.id === c.race)?.name ?? c.race;
    const cls = data.classes[c.classId]?.name ?? c.classId;
    const img = await paintAsset(`${PORTRAIT_STYLE}${c.name}, a ${race} ${cls} adventurer. ${description}`, "1024x1024", "low");
    const fresh = store.getCharacter(c.id)!;
    const up = { ...fresh, portrait: img, portraitPaints: (fresh.portraitPaints ?? 0) + 1 };
    store.saveCharacter(up);
    pushCharacter(up);
    return up;
  }
  /** A handout as one viewer sees it: players never get the DM's notes, but do get their own. */
  function handoutFor(viewer: Account, h: Handout) {
    const { dmNotes, ...rest } = h;
    const myNote = store.getNotes()[viewer.id]?.[h.id];
    return viewer.role === "dm" ? { ...h, ...(myNote ? { myNote } : {}) } : { ...rest, ...(myNote ? { myNote } : {}) };
  }
  const partyList = () => store.characterList().map((c) => {
    const s = deriveSheet(c, data);
    return { id: c.id, name: c.name, classId: c.classId, level: c.level, hp: c.state.hp, hpMax: s.hpMax, tempHp: c.state.tempHp, owner: c.owner };
  });

  function auth(req: IncomingMessage): Account {
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    const acc = store.byToken(token);
    if (!acc) throw new HttpError(401, "Please sign in.");
    return acc;
  }
  /** The party the DM has picked for this campaign (everyone, until the DM picks or if none of them is left). */
  function partyChars(): Character[] {
    const ids = store.getSettings().party;
    const all = store.characterList();
    const picked = ids?.length ? all.filter((c) => ids.includes(c.id)) : [];
    return picked.length ? picked : all;
  }
  /** Who party quests are posted to: the picked party's players, or everyone when there's no (living) roster. */
  function partyAudience(): Quest["to"] {
    const ids = store.getSettings().party;
    const picked = store.characterList().filter((c) => ids?.includes(c.id));
    return picked.length ? [...new Set(picked.map((c) => c.owner))] : "all";
  }
  /** Kill objectives: the characters in the fight (or everyone, if no one rolled initiative) get the credit. */
  function creditKills(names: string[], e: Encounter) {
    const quests = store.getQuests();
    if (!quests.length) return;
    const inFight = e.entries.map((x) => x.characterId).filter(Boolean) as string[];
    const who = inFight.length ? inFight : partyChars().map((c) => c.id);
    for (const id of who) {
      let c = store.getCharacter(id);
      if (!c || !c.quests) continue;
      const lines: string[] = [];
      for (const n of names) { const r = creditKill(c, quests, n); if (r) { c = r.character; lines.push(r.message!); } }
      if (lines.length) { store.saveCharacter(c); pushCharacter(c); pushLog(`Quest progress: ${lines.join(" · ")}`, "Table"); }
    }
  }
  /** Who may see a quest: the DM, or players it's posted to. */
  const questFor = (acc: Pick<Account, "id" | "role">, q: Quest) => acc.role === "dm" || (q.status !== "draft" && (q.to === "all" || q.to.includes(acc.id)));
  function pushQuests(posted?: Quest) {
    for (const s of sockets) {
      send(s.ws, { type: "quests" });
      if (posted && s.account.role !== "dm" && questFor(s.account, posted)) send(s.ws, { type: "questPosted", title: posted.title });
    }
  }

  /**
   * Load a planned campaign into the (new, empty) active campaign: NPC cards with their portraits, handouts,
   * quests (drafts until their chapter starts), shops (closed) and the chapters' fights as saved encounters.
   */
  /** A fight's battle map as a saved setup (only for plans with painted maps: the Defias Brotherhood). */
  function planSetup(plan: CampaignPlan, e: CampaignPlan["chapters"][number]["encounters"][number], groups: { def: MonsterDef; count: number }[], mapAssets: Map<string, string>): SceneSetup | null {
    const art = PLAN_ART[plan.id];
    const map = art?.maps.find((m) => m.id === art.encounterMaps[e.id]);
    const file = map && join(PLAN_ASSETS, plan.id, "maps", `${map.id}.webp`);
    if (!map || !file || !existsSync(file)) return null;
    if (!mapAssets.has(map.id)) mapAssets.set(map.id, store.saveAsset(readFileSync(file), "webp"));
    const size = 64; // 1536 × 1024 pixels: 24 × 16 squares of 5 feet
    const grid = { ...defaultGrid(), size };
    const scene = { name: `${map.title}: ${e.name}`, image: mapAssets.get(map.id)!, width: MAP_COLS * size, height: MAP_ROWS * size, grid, walls: [], lightZones: [], drawings: [] } as unknown as SceneSetup["scene"];
    // The monsters stand around the foes' spot, nearest squares first, never on top of each other.
    const spots: { x: number; y: number }[] = [];
    for (let r = 0; spots.length < 60 && r < 8; r++)
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = map.foes.x + dx, y = map.foes.y + dy;
        if (x >= 0 && y >= 0 && x < MAP_COLS && y < MAP_ROWS && (dx + dy) % 2 === 0) spots.push({ x, y });
      }
    const monsters: SceneSetup["monsters"] = [];
    for (const g of groups) for (let i = 0; i < g.count; i++) {
      const at = spots[monsters.length] ?? map.foes;
      const big = /ogre|giant|shredder|golem/i.test(g.def.name) || g.def.grade === "boss" ? 2 : 1;
      const image = builtInMonsterArt(data, g.def.name, builtInArt());
      monsters.push({ def: g.def, x: at.x, y: at.y, size: big, color: TOKEN_COLORS[0], hidden: true, ...(image ? { image } : {}) });
    }
    return { id: newId(), name: `${plan.title}: ${e.name}`, savedAt: Date.now(), scene, tokens: [], monsters, partyAt: map.party };
  }

  function importPlan(plan: CampaignPlan) {
    const st: NonNullable<ReturnType<Store["getPlanState"]>> = { plan: plan.id, started: [], ids: {} };
    const handouts = store.getHandouts(), shops = store.getShops() ?? [], premades = store.getPremades(), quests = store.getQuests(), setups = store.getSetups();
    const mapAssets = new Map<string, string>(); // one copy of each map picture, shared by the fights on it
    const questIds = new Map<string, string>();
    const portraits = join(PLAN_ASSETS, plan.id, "portraits");
    for (const ch of plan.chapters) {
      const ids = { quests: [] as string[], handouts: [] as string[], shops: [] as string[], premades: [] as string[], setups: [] as string[] };
      for (const n of ch.npcs) {
        const file = join(portraits, `${n.id}.webp`);
        const image = existsSync(file) ? store.saveAsset(readFileSync(file), "webp") : undefined;
        const h: Handout = { id: newId(), kind: "npc", title: n.name, role: n.role, text: `${n.description}\n\nFound: ${n.where}.`, to: "all",
          dmNotes: `How to play: ${n.voice}\n\nSecrets: ${n.dmNotes}`, ...(image ? { image } : {}) };
        handouts.push(h); ids.handouts.push(h.id);
      }
      for (const x of ch.handouts) {
        // The handout's picture (the map drawn on the vineyard scrap, the strongbox of silver), when it has one.
        const pic = join(PLAN_ASSETS, plan.id, "handouts", `${x.id}.webp`);
        const image = existsSync(pic) ? store.saveAsset(readFileSync(pic), "webp") : undefined;
        const h: Handout = { id: newId(), kind: "handout", title: x.title, text: x.text, to: "all", ...(x.dmNotes ? { dmNotes: x.dmNotes } : {}), ...(image ? { image } : {}) };
        handouts.push(h); ids.handouts.push(h.id);
      }
      for (const sh of ch.shops) {
        const shop = { ...newShop(data, newId(), sh.kind, sh.name), ...(sh.description ? { description: sh.description } : {}), ...(sh.faction ? { faction: sh.faction } : {}) };
        shops.push(shop); ids.shops.push(shop.id);
      }
      for (const e of ch.encounters) {
        const aloud = PLAN_ART[plan.id]?.readAloud[e.id];
        const p = { id: newId(), name: `${ch.title.split(":")[0]}: ${e.name}`, notes: aloud ? `Read aloud: "${aloud}"\n\n${e.notes}` : e.notes, groups: planEncounterGroups(data.bestiary as never, e) };
        premades.push(p); ids.premades.push(p.id);
        // Its battle map, as a saved setup: the painted map, its monsters waiting on the GM layer (each linked to the
        // turn order when the DM starts it), and where the party comes in.
        const setup = planSetup(plan, e, p.groups, mapAssets);
        if (setup) { setups.push(setup); ids.setups.push(setup.id); }
      }
      for (const seed of [...ch.library.map((id) => QUEST_LIBRARY.find((q) => q.id === id)!), ...ch.story]) {
        const id = newId();
        questIds.set(seed.id, id);
        quests.push(cleanQuest({ ...buildLibraryQuest(seed, data), status: "draft", to: "all" }, id));
        ids.quests.push(id);
      }
      st.ids[ch.id] = ids;
    }
    // Chains: each step requires the campaign's copy of the step before it.
    for (const q of quests) {
      const seed = [...QUEST_LIBRARY, ...plan.chapters.flatMap((c) => c.story)].find((x) => x.id === q.libraryId);
      if (seed?.requires && questIds.has(seed.requires)) q.requires = questIds.get(seed.requires);
    }
    store.saveHandouts(handouts); store.saveShops(shops); store.savePremades(premades); store.saveQuests(quests); store.saveSetups(setups);
    store.savePlanState(st);
  }

  /** Move the whole table: the map undo history, music and "talking now" stay with the old campaign. */
  function switchCampaign(id: string) {
    store.switchTo(id);
    vtt.resetCampaign();
    lootRolls.clear(); // rolls belong to the old campaign's heroes
    for (const s of sockets) { send(s.ws, { type: "music", playing: null }); send(s.ws, { type: "talking", npc: null }); }
  }

  // Character routes read the request body first and only then look the character up: the body can take a
  // while to arrive, and a copy taken before it would undo the DM's loot or damage, bring back a deleted
  // character, or save it into another campaign after a switch.
  function owned(acc: Account, id: string): Character {
    const c = store.getCharacter(id);
    if (!c || !canSee(acc, c)) throw new HttpError(404, "Character not found.");
    return c;
  }

  async function api(req: IncomingMessage, res: ServerResponse, path: string) {
    const method = req.method ?? "GET";
    const json = (status: number, value: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(value));
    };

    if (path === "/api/register" && method === "POST") {
      const b = await body(req);
      try {
        const { account, token } = store.register(String(b.name ?? ""), String(b.pin ?? ""));
        return json(200, { token, account: publicAccount(account) });
      } catch (e) { throw new HttpError(400, (e as Error).message); }
    }
    if (path === "/api/login" && method === "POST") {
      const b = await body(req);
      const name = String(b.name ?? "");
      // Checked before the PIN, so even the right PIN doesn't get in while locked (or it could still be found).
      const keys = [`name:${name.trim().toLowerCase()}`, `address:${req.socket.remoteAddress ?? "?"}`];
      const locked = [recentFails(keys[0]), recentFails(keys[1])].map((l, i) => (l.length >= [LOGIN_MAX.name, LOGIN_MAX.address][i] ? l[0] + LOGIN_WINDOW : 0));
      const until = Math.max(...locked);
      if (until) throw new HttpError(429, `Too many wrong PINs. Try again in ${Math.ceil((until - Date.now()) / 60_000)} minute(s).`);
      try {
        const { account, token } = store.login(name, String(b.pin ?? ""));
        failedLogins.delete(keys[0]); // the address count stays: it can't be reset by signing in to your own account
        return json(200, { token, account: publicAccount(account) });
      } catch (e) {
        for (const k of keys) failedLogins.set(k, [...recentFails(k), Date.now()]);
        if (failedLogins.size > 10_000) for (const k of [...failedLogins.keys()]) recentFails(k); // forget old misses (made-up names)
        throw new HttpError(401, (e as Error).message);
      }
    }
    if (path === "/api/data" && method === "GET") return json(200, data);

    const acc = auth(req);
    if (path === "/api/me") return json(200, { account: publicAccount(acc) });
    if (path === "/api/logout" && method === "POST") {
      const token = req.headers.authorization!.replace(/^Bearer /, "");
      store.logout(token);
      // A signed-out phone stops getting the live sheet, map and log at once.
      for (const s of sockets) if (s.token === token) { sockets.delete(s); s.ws.close(4001, "Signed out"); }
      return json(200, {});
    }
    // ----- painting on demand, with the DM's own OpenAI key (kept on this laptop; players never see it)
    const dmOnly = () => { if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that."); };
    if (path === "/api/art/status" && method === "GET") { dmOnly(); return json(200, { hasKey: !!store.getOpenAiKey(), portraitCap: PORTRAIT_CAP }); }
    if (path === "/api/art/key" && method === "POST") {
      dmOnly();
      const b = await body(req);
      const key = typeof b.key === "string" ? b.key.trim().slice(0, 300) : "";
      if (key && !/^sk-[\w-]{10,}$/.test(key)) throw new HttpError(400, "That doesn't look like an OpenAI key (they start with sk-).");
      store.setOpenAiKey(key || null);
      return json(200, { hasKey: !!key });
    }
    if (path === "/api/art/items" && method === "GET") return json(200, { art: store.getItemArt() });
    if (path === "/api/art/item" && method === "POST") {
      // An icon for an item the DM made up (or any item without its own picture): every copy of that name uses it.
      dmOnly();
      const b = await body(req);
      const name = typeof b.name === "string" ? b.name.trim().slice(0, 80) : "";
      if (!name) throw new HttpError(400, "Which item?");
      const detail = typeof b.detail === "string" ? b.detail.slice(0, 400) : "";
      const image = await paintAsset(`${ICON_STYLE}${name}. ${detail}`, "1024x1024", "low");
      const art = { ...store.getItemArt(), [slugOf(name)]: image };
      store.saveItemArt(art);
      for (const s of sockets) send(s.ws, { type: "itemArt", art });
      return json(200, { slug: slugOf(name), image });
    }
    if (path === "/api/art/map" && method === "POST") {
      // A battle map from a description: the client then makes it a scene (Map, New map).
      dmOnly();
      const b = await body(req);
      const description = typeof b.description === "string" ? b.description.trim().slice(0, 600) : "";
      if (description.length < 10) throw new HttpError(400, "Describe the place in a sentence or two.");
      const image = await paintAsset(`${MAP_STYLE}${description}.`, "1536x1024", "medium");
      return json(200, { image, width: 1536, height: 1024 });
    }
    if (path === "/api/art/portrait" && method === "POST") {
      // A painted portrait for a hero: the DM paints at once; a player asks, and the DM approves (it costs their key).
      const b = await body(req);
      const c = owned(acc, String(b.characterId ?? ""));
      const description = typeof b.description === "string" ? b.description.trim().slice(0, 500) : "";
      if (description.length < 5) throw new HttpError(400, "Describe your hero: their look, clothes, anything that stands out.");
      if (acc.role === "dm") return json(200, { character: await paintPortrait(c, description) });
      if ((c.portraitPaints ?? 0) >= PORTRAIT_CAP) throw new HttpError(409, `${c.name} has had ${PORTRAIT_CAP} portraits painted already. Ask your DM for another.`);
      const list = store.getPortraitRequests().filter((r) => r.characterId !== c.id);
      const r: PortraitRequest = { id: newId(), characterId: c.id, characterName: c.name, by: acc.id, byName: acc.name, description, at: Date.now() };
      store.savePortraitRequests([...list, r]);
      for (const s of sockets) if (s.account.role === "dm") send(s.ws, { type: "portraitRequest", request: r });
      pushLog(`${acc.name} would like a painted portrait for ${c.name}. (DM: approve it on the Campaign page.)`, acc.name);
      return json(200, { requested: true });
    }
    if (path === "/api/art/requests" && method === "GET") { dmOnly(); return json(200, { requests: store.getPortraitRequests() }); }
    const pr = path.match(/^\/api\/art\/requests\/([a-f0-9]+)$/);
    if (pr && method === "POST") {
      dmOnly();
      const b = await body(req);
      const r = store.getPortraitRequests().find((x) => x.id === pr[1]);
      if (!r) throw new HttpError(404, "That request is gone.");
      store.savePortraitRequests(store.getPortraitRequests().filter((x) => x.id !== r.id));
      const c = store.getCharacter(r.characterId);
      if (!b.approve || !c) { pushLog(`No portrait for ${r.characterName} this time.`, acc.name); return json(200, { approved: false }); }
      try {
        const up = await paintPortrait(c, r.description);
        pushLog(`${up.name}'s portrait is painted.`, acc.name);
        return json(200, { approved: true, character: up });
      } catch (e) {
        store.savePortraitRequests([...store.getPortraitRequests(), r]); // keep it to try again
        throw e;
      }
    }
    // The rulebook: the player's chapters for everyone, the DM's chapters for the DM and players the DM flags.
    const fullBook = acc.role === "dm" || !!acc.fullBook;
    if (path === "/api/book" && method === "GET") return json(200, bookFor(loadBook(), fullBook));
    if (path === "/api/book.epub" && method === "GET") {
      const file = epub(bookFor(loadBook(), fullBook));
      res.writeHead(200, {
        "content-type": "application/epub+zip", "content-length": file.length, "cache-control": "no-store",
        "content-disposition": `attachment; filename="${fullBook ? "heroes-of-azeroth-complete" : "heroes-of-azeroth-players-guide"}.epub"`,
      });
      return res.end(file);
    }
    const bookFlag = path.match(/^\/api\/accounts\/([\w-]+)\/book$/);
    if (bookFlag && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const b = await body(req);
      try { return json(200, { account: store.setFullBook(bookFlag[1], !!b.full) }); }
      catch (e) { throw new HttpError(404, (e as Error).message); }
    }
    if (path === "/api/characters" && method === "GET") {
      const list = store.characterList().filter((c) => canSee(acc, c));
      return json(200, { characters: list, accounts: acc.role === "dm" ? store.listAccounts() : [publicAccount(acc)] });
    }
    if (path === "/api/characters" && method === "POST") {
      const b = await body(req);
      const choices = sanitizeChoices(b, data);
      const gear = startingGear(data.classes[choices.classId], b.kit === "b" ? "b" : "a", typeof b.weapon === "string" ? b.weapon : undefined, data);
      const c = { ...choices, ...gear, id: newId(), owner: acc.id } as Character;
      if (acc.role !== "dm") { const p = scoreChoiceProblems(c, data); if (p.length) throw new HttpError(400, p[0]); }
      const problems = talentProblems(data.classes[c.classId], c.level, c.talents);
      if (problems.length) throw new HttpError(400, problems[0]);
      c.state = freshState(c, data);
      store.saveCharacter(c);
      pushCharacter(c);
      pushLog(`${acc.name} created ${c.name}, level ${c.level} ${data.classes[c.classId].name}.`, acc.name);
      return json(200, { character: c });
    }
    // Shops: the DM keeps them and opens them; players see the ones open to them.
    if (path === "/api/shops" && method === "GET") return json(200, { shops: shopsFor(acc).map((s) => shopView(data, s)) });
    if (path === "/api/shops" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM runs the shops.");
      const b = await body(req);
      const list = store.getShops() ?? [];
      let shop = list.find((s) => s.id === b.id);
      if (!shop) { shop = newShop(data, newId(), String(b.kind ?? "custom"), typeof b.name === "string" ? b.name.slice(0, 60) : undefined); list.push(shop); }
      else {
        const refs = new Set(shopItems(data).map((s) => s.ref));
        if (typeof b.name === "string" && b.name.trim()) shop.name = b.name.trim().slice(0, 60);
        if (typeof b.description === "string") shop.description = b.description.slice(0, 500);
        if (b.keeper === null) delete shop.keeper; else if (typeof b.keeper === "string" && store.getHandouts().some((h) => h.id === b.keeper)) shop.keeper = b.keeper;
        if (b.markup != null) shop.markup = Math.max(10, Math.min(1000, Math.round(Number(b.markup) || 100)));
        if (typeof b.buysAll === "boolean") shop.buysAll = b.buysAll;
        if (b.faction === null || b.faction === "") delete shop.faction;
        else if (typeof b.faction === "string" && RENOWN_FACTIONS.some((f) => f.id === b.faction)) shop.faction = b.faction;
        if (Array.isArray(b.items)) shop.items = b.items.filter((i: any) => refs.has(i?.ref)).slice(0, 500).map((i: any) => ({
          ref: i.ref,
          ...(i.price != null && i.price !== "" ? { price: Math.max(1, Math.min(10_000_000, Math.round(Number(i.price) || 1))) } : {}),
          ...(i.stock != null && i.stock !== "" ? { stock: Math.max(0, Math.min(9999, Math.round(Number(i.stock) || 0))) } : {}),
        }));
      }
      store.saveShops(list);
      pushShops();
      return json(200, { shop: shopView(data, shop) });
    }
    const sh = path.match(/^\/api\/shops\/([a-f0-9]+)(\/open)?$/);
    if (sh) {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM runs the shops.");
      const list = store.getShops() ?? [];
      const shop = list.find((s) => s.id === sh[1]);
      if (!shop) throw new HttpError(404, "That shop is gone.");
      if (sh[2] && method === "POST") {
        const b = await body(req);
        const players = new Set(store.listAccounts().filter((a) => a.role === "player").map((a) => a.id));
        shop.openFor = b.to === "all" ? "all" : Array.isArray(b.to) && b.to.length ? b.to.map(String).filter((id: string) => players.has(id)) : null;
        store.saveShops(list);
        pushShops();
        if (shop.openFor) {
          for (const s of sockets) if (openTo(shop, s.account.id)) send(s.ws, { type: "shopOpened", id: shop.id, name: shop.name });
          pushLog(`${shop.name} is open${shop.openFor === "all" ? "" : ` for ${shop.openFor.map((id) => store.accountName(id)).join(", ")}`}.`, acc.name);
        } else pushLog(`${shop.name} closes.`, acc.name);
        return json(200, { shop: shopView(data, shop) });
      }
      if (!sh[2] && method === "DELETE") {
        store.saveShops(list.filter((s) => s.id !== shop.id));
        pushShops();
        return json(200, {});
      }
    }
    // Handouts: the DM writes them and shows them; players see the ones shown to them.
    const forMe = (h: Handout) => acc.role === "dm" || (h.shownAt && (h.to === "all" || h.to.includes(acc.id)));
    // ----- the table log (saved, so a reload or a new phone catches up) and session recaps (the DM's journal)
    if (path === "/api/log" && method === "GET") {
      const all = store.readLog();
      return json(200, { log: all.slice(-200) });
    }
    // The journal: every recap the DM has shown, for everyone to read back (the DM sees all of them).
    if (path === "/api/journal" && method === "GET") {
      // Players read what was read out (the shown handout), not later edits the DM hasn't shown yet.
      const hs = new Map(store.getHandouts().filter((h) => h.shownAt).map((h) => [h.id, h]));
      const entries = store.getRecaps().flatMap((r) => {
        const h = r.handout ? hs.get(r.handout) : undefined;
        if (acc.role === "dm") return [{ id: r.id, title: r.title, text: r.text, at: r.at, shown: !!h }];
        if (!h || !(h.to === "all" || h.to.includes(acc.id))) return [];
        return [{ id: r.id, title: h.title, text: h.text, at: r.at, shown: true }];
      }).reverse();
      return json(200, { campaign: store.activeCampaign().name, entries });
    }
    if (path === "/api/recaps" && method === "GET") { dmOnly(); return json(200, { recaps: store.getRecaps() }); }
    if (path === "/api/recaps/draft" && method === "GET") {
      dmOnly();
      const last = store.getRecaps().reduce((t, r) => Math.max(t, r.to), 0);
      const lines = store.readLog(last + 1);
      const campaign = store.activeCampaign().name;
      return json(200, { text: buildRecap(lines, { campaign: campaign === "Main campaign" ? undefined : campaign, heroes: store.characterList().map((c) => c.name) }), from: lines[0]?.at ?? Date.now(), to: lines.at(-1)?.at ?? Date.now(), lines: lines.length, title: `Previously on ${campaign}…` });
    }
    if (path === "/api/recaps" && method === "POST") {
      dmOnly();
      const b = await body(req);
      const text = String(b.text ?? "").trim().slice(0, 20_000);
      if (!text) throw new HttpError(400, "Write the recap first.");
      const r: Recap = { id: newId(), title: String(b.title ?? "").trim().slice(0, 120) || "Previously…", text, at: Date.now(),
        from: Number(b.from) || 0, to: Math.min(Date.now(), Number(b.to) || Date.now()) };
      store.saveRecaps([...store.getRecaps(), r]);
      if (b.show) showRecap(r, acc.name);
      return json(200, { recap: r });
    }
    const rc = path.match(/^\/api\/recaps\/([a-f0-9]+)(\/show)?$/);
    if (rc) {
      dmOnly();
      const list = store.getRecaps();
      const r = list.find((x) => x.id === rc[1]);
      if (!r) throw new HttpError(404, "That recap is gone.");
      if (rc[2] && method === "POST") { showRecap(r, acc.name); return json(200, { recap: r }); }
      if (!rc[2] && method === "POST") {
        const b = await body(req);
        if (typeof b.title === "string" && b.title.trim()) r.title = b.title.trim().slice(0, 120);
        if (typeof b.text === "string" && b.text.trim()) r.text = b.text.trim().slice(0, 20_000);
        store.saveRecaps(list);
        return json(200, { recap: r });
      }
      if (!rc[2] && method === "DELETE") { store.saveRecaps(list.filter((x) => x !== r)); return json(200, {}); }
    }
    // ----- session zero: how players join (addresses and a QR code), and the DM's checklist
    if (path === "/api/join" && method === "GET") {
      const j = joinInfo();
      const host = String(req.headers.host ?? "");
      // The address this page was opened at works too, unless it's the laptop's own "localhost".
      const here = host && !/^(localhost|127\.|\[::1\])/.test(host) ? `${req.headers["x-forwarded-proto"] === "https" ? "https" : "http"}://${host}` : undefined;
      const best = j.secure ?? j.wifi[0] ?? here ?? j.vpn[0];
      const s = store.getSettings();
      return json(200, { best, secure: j.secure, wifi: j.wifi, vpn: j.vpn, qr: best ? qrSvg(best) : null, campaign: store.activeCampaign().name, durability: s.durability !== false });
    }
    // The DM looks after logins: a new PIN for a player who forgot theirs, and handing a hero to another player.
    const pinM = path.match(/^\/api\/accounts\/([a-f0-9]+)\/pin$/);
    if (pinM && method === "POST") {
      dmOnly();
      const b = await body(req);
      const target = store.listAccounts().find((a) => a.id === pinM[1]);
      if (!target) throw new HttpError(404, "No such player.");
      if (target.role === "dm") throw new HttpError(409, "The DM's own PIN can't be reset from the app.");
      try { store.resetPin(target.id, String(b.pin ?? "")); } catch (e) { throw new HttpError(400, (e as Error).message); }
      for (const sock of [...sockets]) if (sock.account.id === target.id) sock.ws.close();
      pushLog(`${acc.name} set a new PIN for ${target.name}.`, acc.name);
      return json(200, {});
    }
    const ownM = path.match(/^\/api\/characters\/([a-f0-9]+)\/owner$/);
    if (ownM && method === "POST") {
      dmOnly();
      const b = await body(req);
      const c = store.getCharacter(ownM[1]);
      const to = store.listAccounts().find((a) => a.id === b.accountId);
      if (!c) throw new HttpError(404, "Character not found.");
      if (!to) throw new HttpError(404, "No such player.");
      const moved = { ...c, owner: to.id };
      store.saveCharacter(moved);
      for (const sock of sockets) if (sock.account.id === c.owner && sock.account.id !== to.id) send(sock.ws, { type: "deleted", id: c.id }); // off the old player's list
      pushCharacter(moved);
      pushLog(`${acc.name} handed ${c.name} to ${to.name}.`, acc.name);
      return json(200, { character: moved });
    }
    if (path === "/api/session-zero" && method === "GET") { dmOnly(); return json(200, sessionZero()); }
    if (path === "/api/session-zero" && method === "POST") {
      dmOnly();
      const b = await body(req);
      const ids = new Set(SZ_MANUAL.map((x) => x.id));
      const next = { ...store.getSettings(), sessionZero: strList(b.done).filter((x) => ids.has(x)) };
      store.saveSettings(next);
      return json(200, sessionZero());
    }
    // ----- backups: the whole table in one file; automatic daily copies kept on this laptop
    if (path === "/api/backup" && method === "GET") {
      dmOnly();
      const buf = store.backup();
      store.saveSettings({ ...store.getSettings(), lastBackupAt: Date.now() });
      res.writeHead(200, { "content-type": "application/zip", "content-length": buf.length, "cache-control": "no-store",
        "content-disposition": `attachment; filename="heroes-of-azeroth-backup-${new Date().toISOString().slice(0, 10)}.zip"` });
      res.end(buf);
      return;
    }
    if (path === "/api/backups" && method === "GET") { dmOnly(); return json(200, { backups: store.listBackups() }); }
    const kept = path.match(/^\/api\/backups\/([a-z0-9-]+\.zip)$/);
    if (kept && method === "GET") {
      dmOnly();
      const f = store.backupFile(kept[1]);
      if (!f) throw new HttpError(404, "That backup is gone.");
      res.writeHead(200, { "content-type": "application/zip", "content-length": statSync(f).size, "content-disposition": `attachment; filename="${kept[1]}"` });
      res.end(readFileSync(f));
      return;
    }
    if (path === "/api/backup/restore" && method === "POST") {
      dmOnly();
      const from = new URL(req.url ?? "/", "http://x").searchParams.get("from");
      let buf: Buffer;
      if (from) {
        const f = store.backupFile(from);
        if (!f) throw new HttpError(404, "That backup is gone.");
        buf = readFileSync(f);
      } else {
        const chunks: Buffer[] = [];
        let n = 0;
        for await (const c of req) { n += (c as Buffer).length; if (n > 1024 ** 3) throw new HttpError(413, "That file is too big to be a backup (1 GB at most)."); chunks.push(c as Buffer); }
        if (!n) throw new HttpError(400, "Choose a backup file.");
        buf = Buffer.concat(chunks);
      }
      const token = req.headers.authorization?.replace(/^Bearer /, "") ?? "";
      let r;
      try { r = store.restore(buf, { name: acc.name, token }); } catch (e) { if (e instanceof BackupError) throw new HttpError(400, e.message); throw e; }
      vtt.resetCampaign();
      lootRolls.clear();
      // Everyone else reconnects with the restored logins (an account the backup doesn't have is signed out).
      for (const sock of [...sockets]) if (sock.token !== token) { sockets.delete(sock); try { sock.ws.close(); } catch { /* gone */ } }
      for (const sock of sockets) { send(sock.ws, { type: "music", playing: null }); send(sock.ws, { type: "talking", npc: null }); send(sock.ws, { type: "campaign" }); }
      if (r.signedIn) pushLog(`${acc.name} put back a backup from ${new Date(Number(r.manifest.at) || Date.now()).toLocaleString()}.`, "Table");
      return json(200, { signedIn: r.signedIn, undo: r.undo, at: r.manifest.at });
    }
    // ----- separate campaigns, and campaigns planned in advance (The Defias Brotherhood)
    if (path === "/api/campaigns" && method === "GET") {
      const c = store.campaigns();
      const plan = store.getPlanState();
      const p = plan && PLANS.find((x) => x.id === plan.plan);
      return json(200, {
        ...c, plans: PLANS.map((x) => ({ id: x.id, title: x.title, tagline: x.tagline, levels: x.levels, sessions: x.sessions })),
        ...(p && acc.role === "dm" ? { plan: { id: p.id, title: p.title, started: plan!.started, chapters: p.chapters.map((ch) => ({ id: ch.id, title: ch.title, levels: ch.levels, overview: ch.overview, ...(PLAN_ART[p.id]?.readAloud[ch.id] ? { readAloud: PLAN_ART[p.id].readAloud[ch.id] } : {}),
          quests: plan!.ids[ch.id]?.quests.length ?? 0, npcs: ch.npcs.map((n) => n.name), handouts: ch.handouts.map((h) => h.title), shops: ch.shops.map((x) => x.name), fights: ch.encounters.map((e) => e.name), ending: ch.ending })) } } : {}),
      });
    }
    if (path === "/api/campaigns" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM makes campaigns.");
      const b = await body(req);
      const plan = typeof b.plan === "string" ? PLANS.find((x) => x.id === b.plan) : undefined;
      if (b.plan && !plan) throw new HttpError(404, "No such planned campaign.");
      const id = store.createCampaign(String(b.name ?? plan?.title ?? "New campaign"), plan?.id);
      switchCampaign(id);
      if (plan) importPlan(plan);
      pushLog(`${acc.name} starts a new campaign: ${store.activeCampaign().name}.`, "Table");
      for (const sock of sockets) send(sock.ws, { type: "campaign" });
      return json(200, { id });
    }
    const cs = path.match(/^\/api\/campaigns\/([a-z0-9]+)\/(activate|rename)$/);
    if (cs && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM switches campaigns.");
      const b = await body(req);
      if (cs[2] === "rename") { store.renameCampaign(cs[1], String(b.name ?? "")); for (const sock of sockets) send(sock.ws, { type: "campaigns" }); return json(200, {}); }
      try { switchCampaign(cs[1]); } catch (e) { throw new HttpError(404, (e as Error).message); }
      for (const c of store.characterList()) if (repairInventory(c, data)) store.saveCharacter(c);
      for (const sock of sockets) send(sock.ws, { type: "campaign" });
      return json(200, {});
    }
    // ----- the DM's prep page: tonight's chapter (fights with their maps, people, handouts, shops, quests, read-aloud)
    if (path === "/api/prep" && method === "GET") {
      dmOnly();
      const handouts = store.getHandouts(), shops = store.getShops() ?? [], quests = store.getQuests(), setups = store.getSetups(), premades = store.getPremades();
      const npc = (h: Handout) => ({ id: h.id, title: h.title, role: h.role ?? "", shown: !!h.shownAt, image: h.image });
      const doc = (h: Handout) => ({ id: h.id, title: h.title, shown: !!h.shownAt, image: h.image });
      const shop = (x: { id: string; name: string; openFor: unknown }) => ({ id: x.id, name: x.name, open: !!x.openFor });
      const quest = (q: { id: string; title: string; status: string }) => ({ id: q.id, title: q.title, status: q.status });
      const recaps = store.getRecaps();
      const last = recaps.at(-1);
      const lastRecap = last ? { id: last.id, title: last.title, at: last.at } : null;
      const st = store.getPlanState();
      const plan = st && PLANS.find((x) => x.id === st.plan);
      if (!st || !plan) {
        // A campaign of the DM's own: everything prepared, in one place.
        return json(200, {
          plan: null, lastRecap,
          general: {
            fights: [...setups.map((x) => ({ name: x.name, setupId: x.id })), ...premades.filter((p) => !setups.some((x) => x.name === p.name)).map((p) => ({ name: p.name, premadeId: p.id }))],
            npcs: handouts.filter((h) => h.kind === "npc").map(npc), handouts: handouts.filter((h) => h.kind !== "npc").map(doc),
            shops: shops.map(shop), quests: quests.filter((q) => q.status !== "closed").map(quest),
          },
        });
      }
      const art = PLAN_ART[plan.id];
      const chapters = plan.chapters.map((ch) => {
        const ids = st.ids[ch.id] ?? { quests: [], handouts: [], shops: [], premades: [], setups: [] };
        const mine = <T extends { id: string }>(list: T[], keep: string[]) => list.filter((x) => keep.includes(x.id));
        const chHandouts = mine(handouts, ids.handouts);
        return {
          id: ch.id, title: ch.title, levels: ch.levels, started: st.started.includes(ch.id), overview: ch.overview, readAloud: art?.readAloud[ch.id] ?? "",
          fights: ch.encounters.map((e, i) => {
            const setup = mine(setups, ids.setups ?? []).find((x) => x.name === `${plan.title}: ${e.name}`);
            return { name: e.name, readAloud: art?.readAloud[e.id] ?? "", notes: e.notes, premadeId: ids.premades[i], setupId: setup?.id,
              foes: e.foes.map((f) => `${f.count > 1 ? `${f.count} × ` : ""}${f.name ?? f.member ?? "?"}`).join(", ") };
          }),
          npcs: chHandouts.filter((h) => h.kind === "npc").map(npc), handouts: chHandouts.filter((h) => h.kind !== "npc").map(doc),
          shops: mine(shops, ids.shops).map(shop), quests: mine(quests, ids.quests).map(quest), ending: ch.ending,
        };
      });
      // Tonight: the last chapter started, or the first one if none has begun.
      const current = [...chapters].reverse().find((c) => c.started)?.id ?? chapters[0]?.id;
      return json(200, { plan: { id: plan.id, title: plan.title }, chapters, current, lastRecap });
    }
    const chs = path.match(/^\/api\/campaign\/chapters\/([a-z0-9-]+)\/start$/);
    if (chs && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM starts chapters.");
      const st = store.getPlanState();
      const plan = st && PLANS.find((x) => x.id === st.plan);
      const ch = plan?.chapters.find((x) => x.id === chs[1]);
      if (!st || !plan || !ch) throw new HttpError(404, "No such chapter in this campaign.");
      const ids = st.ids[ch.id];
      const to = partyAudience();
      const qs = store.getQuests().map((q) => (ids.quests.includes(q.id) && q.status === "draft" ? { ...q, status: "posted" as const, to } : q));
      store.saveQuests(qs);
      store.saveShops((store.getShops() ?? []).map((x) => (ids.shops.includes(x.id) ? { ...x, openFor: "all" as const } : x)));
      if (!st.started.includes(ch.id)) st.started.push(ch.id);
      store.savePlanState(st);
      pushLog(`${ch.title} begins.`, "Table");
      const posted = qs.filter((q) => ids.quests.includes(q.id));
      for (const sock of sockets) {
        send(sock.ws, { type: "quests" });
        send(sock.ws, { type: "shops" });
        if (sock.account.role !== "dm" && posted.some((q) => questFor(sock.account, q))) send(sock.ws, { type: "questPosted", title: `${ch.title}: ${posted.length} quests` });
      }
      return json(200, { quests: posted.length, shops: ids.shops.length });
    }
    // ----- quests: the DM's quest board; players see the ones posted to them
    if (path === "/api/quests" && method === "GET") {
      const mine = store.characterList().filter((c) => acc.role === "dm" || c.owner === acc.id);
      const list = store.getQuests().filter((q) => questFor(acc, q) || mine.some((c) => c.quests?.[q.id]));
      return json(200, { quests: acc.role === "dm" ? list : list.map(publicQuest) });
    }
    if (path === "/api/quests" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM writes quests.");
      const b = await body(req);
      const all = store.getQuests();
      const prev = typeof b.id === "string" ? all.find((q) => q.id === b.id) : undefined;
      const q = cleanQuest(b, prev?.id ?? newId(), prev);
      store.saveQuests(prev ? all.map((x) => (x.id === q.id ? q : x)) : [...all, q]);
      const nowPosted = q.status === "posted" && prev?.status !== "posted";
      if (nowPosted) pushLog(`A new quest is on the board: ${q.title}${q.giver ? ` (from ${q.giver})` : ""}.`, "Table");
      pushQuests(nowPosted ? q : undefined);
      return json(200, { quest: q });
    }
    // The Quest Library: activate ready-made quests (a chain comes with all its steps, in order).
    if (path === "/api/quests/library" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM adds quests.");
      const b = await body(req);
      const ids: string[] = (Array.isArray(b.ids) ? b.ids.map(String) : []).slice(0, 200);
      const status = b.status === "draft" ? "draft" : "posted";
      const to: Quest["to"] = b.to === "party" ? partyAudience() : "all";
      const all = store.getQuests();
      const have = new Map(all.filter((q) => q.libraryId).map((q) => [q.libraryId!, q.id]));
      const seeds = [...new Set(ids.flatMap((id) => libraryChain(id).map((s) => s.id)))].map((id) => QUEST_LIBRARY.find((s) => s.id === id)!).filter(Boolean);
      const added: Quest[] = [];
      for (const s of seeds) {
        if (have.has(s.id)) continue;
        const id = newId();
        have.set(s.id, id);
        added.push(cleanQuest({ ...buildLibraryQuest(s, data), status, to }, id));
      }
      // Chains: each step requires the campaign's copy of the step before it.
      for (const q of added) {
        const seed = QUEST_LIBRARY.find((s) => s.id === q.libraryId)!;
        if (seed.requires && have.has(seed.requires)) q.requires = have.get(seed.requires);
      }
      // Later steps already on the board (their earlier step was deleted, then added again) follow the new copy.
      const newIds = new Map(added.map((q) => [q.libraryId!, q.id]));
      for (const q of all) {
        const seed = q.libraryId ? QUEST_LIBRARY.find((s) => s.id === q.libraryId) : undefined;
        if (seed?.requires && newIds.has(seed.requires)) q.requires = newIds.get(seed.requires);
      }
      store.saveQuests([...all, ...added]);
      if (added.length && status === "posted") pushLog(`${added.length} new quest${added.length > 1 ? "s are" : " is"} on the board${added.length <= 3 ? `: ${added.map((q) => q.title).join(", ")}` : ""}.`, "Table");
      for (const sock of sockets) {
        send(sock.ws, { type: "quests" });
        if (added.length && status === "posted" && sock.account.role !== "dm" && added.some((q) => questFor(sock.account, q)))
          send(sock.ws, { type: "questPosted", title: added.length === 1 ? added[0].title : `${added.length} new quests` });
      }
      return json(200, { added: added.length, quests: added });
    }
    const qd = path.match(/^\/api\/quests\/([a-f0-9]+)$/);
    if (qd && method === "DELETE") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const all = store.getQuests();
      const gone = all.find((q) => q.id === qd[1]);
      // Steps that came after it now come after whatever it needed (or nothing), or nobody could ever take them.
      store.saveQuests(all.filter((q) => q.id !== qd[1]).map((q) => {
        if (!gone || q.requires !== gone.id) return q;
        const { requires: _r, ...rest } = q;
        return gone.requires ? { ...rest, requires: gone.requires } : rest;
      }));
      pushQuests();
      return json(200, {});
    }
    // A character's quests: accept, abandon, tick an objective, turn in (or ask the DM to sign it off).
    const cq = path.match(/^\/api\/characters\/([a-f0-9]+)\/quest$/);
    if (cq && method === "POST") {
      const b = await body(req);
      const c = owned(acc, cq[1]);
      const q = store.getQuests().find((x) => x.id === b.questId);
      const owner = store.listAccounts().find((a) => a.id === c.owner);
      if (!q || (acc.role !== "dm" && !questFor(acc, q) && !c.quests?.[q.id])) throw new HttpError(404, "That quest isn't on your board.");
      if (b.op === "accept" && acc.role === "dm" && owner && !questFor(owner, q)) throw new HttpError(409, "That quest isn't posted to this player.");
      const choice = b.choice == null ? undefined : Math.trunc(Number(b.choice));
      const r =
        b.op === "accept" ? acceptQuest(c, q)
        : b.op === "abandon" ? abandonQuest(c, q)
        : b.op === "objective" ? setObjective(c, q, String(b.objectiveId), Number(b.value) || 0)
        : b.op === "turnIn" ? (q.turnIn === "dm" && acc.role !== "dm" ? requestTurnIn(c, q, choice) : completeQuest(c, data, q, { choice, force: acc.role === "dm" && !!b.force }))
        : null;
      if (!r) throw new HttpError(400, "Unknown quest action.");
      if (r.error) return json(409, { error: r.error });
      store.saveCharacter(r.character);
      pushCharacter(r.character);
      if (r.message && b.op !== "objective") pushLog(r.message, acc.name);
      return json(200, { character: r.character, message: r.message });
    }
    if (path === "/api/handouts" && method === "GET") return json(200, { handouts: store.getHandouts().filter(forMe).map((h) => handoutFor(acc, h)) });
    if (path === "/api/talking" && method === "GET") {
      const h = store.talking ? store.getHandouts().find((x) => x.id === store.talking) : undefined;
      return json(200, { npc: h && forMe(h) ? handoutFor(acc, h) : null });
    }
    if (path === "/api/talking" && method === "POST") {
      // Talking now: the NPC's portrait in a corner of every screen it's for (it joins their People list too).
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const b = await body(req);
      const list = store.getHandouts();
      const h = b.id ? list.find((x) => x.id === b.id) : undefined;
      if (b.id && !h) throw new HttpError(404, "That NPC is gone.");
      store.talking = h?.id ?? null;
      if (h && !h.shownAt) { h.shownAt = Date.now(); store.saveHandouts(list); }
      for (const s of sockets) {
        const show = h && (s.account.role === "dm" || h.to === "all" || h.to.includes(s.account.id));
        send(s.ws, { type: "talking", npc: show ? handoutFor(s.account, h) : null });
        if (show) send(s.ws, { type: "handout", handout: handoutFor(s.account, h), quiet: true });
      }
      if (h) pushLog(`The party is talking to ${h.title}${h.role ? `, ${h.role}` : ""}.`, acc.name);
      return json(200, {});
    }
    // ----- sounds: the DM's music (loops for everyone) and effects (play once), from their own files
    if (path === "/api/sounds" && method === "GET") {
      return json(200, { sounds: acc.role === "dm" ? store.getSounds() : [], playing: store.playing });
    }
    if (path === "/api/sounds/upload" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM adds sounds.");
      const ext = AUDIO_TYPES[String(req.headers["content-type"] ?? "").split(";")[0]];
      if (!ext) throw new HttpError(400, "Use an MP3, OGG, WAV, M4A or WebM sound file.");
      const chunks: Buffer[] = [];
      let n = 0;
      for await (const c of req) { n += (c as Buffer).length; if (n > 60 * 1024 * 1024) throw new HttpError(413, "That sound is too big (60 MB at most)."); chunks.push(c as Buffer); }
      if (!n) throw new HttpError(400, "That file is empty.");
      const q = new URL(req.url ?? "/", "http://x").searchParams;
      const kind = q.get("kind") === "effect" ? "effect" : "music";
      const sound: Sound = { id: newId(), name: (q.get("name") ?? "").trim().replace(/\.[a-z0-9]+$/i, "").slice(0, 60) || "Sound", file: store.saveAsset(Buffer.concat(chunks), ext), kind, volume: kind === "music" ? 0.5 : 0.8 };
      store.saveSounds([...store.getSounds(), sound]);
      return json(200, { sound });
    }
    const snd = path.match(/^\/api\/sounds\/([a-f0-9]+)$/);
    if (snd && (method === "POST" || method === "DELETE")) {
      // Rename, change its kind or volume, or delete.
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM changes sounds.");
      const list = store.getSounds();
      const x = list.find((s) => s.id === snd[1]);
      if (!x) throw new HttpError(404, "That sound is gone.");
      if (method === "DELETE") {
        store.saveSounds(list.filter((s) => s !== x));
        if (store.playing?.id === x.id) { store.playing = null; for (const s of sockets) send(s.ws, { type: "music", playing: null }); }
        return json(200, {});
      }
      const b = await body(req);
      if (typeof b.name === "string" && b.name.trim()) x.name = b.name.trim().slice(0, 60);
      if (b.kind === "music" || b.kind === "effect") x.kind = b.kind;
      if (b.volume != null) x.volume = Math.max(0, Math.min(1, Number(b.volume) || 0));
      store.saveSounds(list);
      // Turning the playing track up or down changes it for everyone at once.
      if (store.playing?.id === x.id && b.volume != null) { store.playing = { ...store.playing, volume: x.volume }; for (const s of sockets) send(s.ws, { type: "music", playing: store.playing }); }
      return json(200, { sound: x });
    }
    if (path === "/api/sounds/play" && method === "POST") {
      // Music: start a track for everyone (or stop it). Effects: play once on every screen.
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM plays sounds.");
      const b = await body(req);
      const x = b.id ? store.getSounds().find((s) => s.id === b.id) : undefined;
      if (b.id && !x) throw new HttpError(404, "That sound is gone.");
      if (x?.kind === "effect") {
        for (const s of sockets) send(s.ws, { type: "sfx", file: x.file, volume: x.volume, name: x.name });
        return json(200, {});
      }
      store.playing = x ? { id: x.id, name: x.name, file: x.file, volume: x.volume, startedAt: Date.now() } : null;
      for (const s of sockets) send(s.ws, { type: "music", playing: store.playing });
      return json(200, { playing: store.playing });
    }
    const note = path.match(/^\/api\/handouts\/([a-f0-9]+)\/note$/);
    if (note && method === "POST") {
      // A player's own notes on a handout or NPC they've been shown.
      const h = store.getHandouts().find((x) => x.id === note[1]);
      if (!h || !forMe(h)) throw new HttpError(404, "That handout isn't yours to see.");
      const b = await body(req);
      const all = store.getNotes();
      all[acc.id] = { ...(all[acc.id] ?? {}), [h.id]: String(b.text ?? "").slice(0, 5000) };
      store.saveNotes(all);
      return json(200, { note: all[acc.id][h.id] });
    }
    if (path === "/api/handouts" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM writes handouts.");
      const b = await body(req);
      const list = store.getHandouts();
      const old = list.find((h) => h.id === b.id);
      const players = new Set(store.listAccounts().filter((a) => a.role === "player").map((a) => a.id));
      const h: Handout = {
        id: old?.id ?? newId(),
        title: String(b.title ?? "").trim().slice(0, 80) || "Handout",
        text: String(b.text ?? "").slice(0, 5000),
        ...(b.kind === "npc" ? { kind: "npc" as const } : {}),
        ...(typeof b.role === "string" && b.role.trim() ? { role: b.role.trim().slice(0, 80) } : {}),
        ...(typeof b.dmNotes === "string" && b.dmNotes.trim() ? { dmNotes: b.dmNotes.slice(0, 5000) } : {}),
        ...(typeof b.image === "string" && store.assetPath(b.image) ? { image: b.image } : {}),
        to: Array.isArray(b.to) ? b.to.map(String).filter((id: string) => players.has(id)) : "all",
        ...(old?.shownAt ? { shownAt: old.shownAt } : {}),
      };
      if (Array.isArray(h.to) && !h.to.length) throw new HttpError(400, "Pick who gets it (or everyone).");
      store.saveHandouts([...list.filter((x) => x.id !== h.id), h]);
      // The DM's list updates at once (players hear nothing until it's shown).
      for (const s of sockets) if (s.account.role === "dm") send(s.ws, { type: "handout", handout: handoutFor(s.account, h), quiet: true });
      return json(200, { handout: h });
    }
    const ho = path.match(/^\/api\/handouts\/([a-f0-9]+)(\/show)?$/);
    if (ho) {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const list = store.getHandouts();
      const h = list.find((x) => x.id === ho[1]);
      if (!h) throw new HttpError(404, "That handout is gone.");
      if (ho[2] && method === "POST") {
        h.shownAt = Date.now();
        store.saveHandouts(list);
        for (const s of sockets) if (s.account.role === "dm" || h.to === "all" || h.to.includes(s.account.id)) send(s.ws, { type: "handout", handout: handoutFor(s.account, h) });
        const names = h.to === "all" ? "everyone" : h.to.map((id) => store.accountName(id)).join(", ");
        pushLog(`${acc.name} shows a handout to ${names}: ${h.title}.`, acc.name);
        return json(200, { handout: h });
      }
      if (!ho[2] && method === "DELETE") {
        store.saveHandouts(list.filter((x) => x.id !== h.id));
        if (store.talking === h.id) { store.talking = null; for (const s of sockets) send(s.ws, { type: "talking", npc: null }); }
        for (const s of sockets) send(s.ws, { type: "handoutGone", id: h.id });
        return json(200, {});
      }
    }
    // The tabletop (maps and tokens).
    if (path.startsWith("/api/vtt")) {
      const r = await vtt.handle(acc, req, path, method, () => body(req));
      if (r !== undefined) return json(200, r);
    }
    if (path === "/api/party" && method === "GET") return json(200, { party: partyList() });
    if (path === "/api/settings" && method === "GET") return json(200, store.getSettings());
    if (path === "/api/settings" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can change that.");
      const b = await body(req);
      const prev = store.getSettings();
      const next = { ...prev, ...(b.shopOpen !== undefined ? { shopOpen: !!b.shopOpen } : {}), ...(b.durability !== undefined ? { durability: !!b.durability } : {}) };
      store.saveSettings(next);
      for (const s of sockets) send(s.ws, { type: "settings", settings: next });
      if (b.shopOpen !== undefined) pushLog(next.shopOpen ? "The shop is open." : "The shop is closed.", acc.name);
      if (b.durability !== undefined) pushLog(next.durability ? "Gear durability is on: gear wears down and needs repairs." : "Gear durability is off.", acc.name);
      return json(200, next);
    }
    // Where the party is (a flight point): everyone in the party who can use its flight master learns it.
    if (path === "/api/party/location" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM moves the party.");
      const b = await body(req);
      const p = b.pointId ? flightPoint(String(b.pointId)) : undefined;
      if (b.pointId && !p) throw new HttpError(400, "No such town.");
      const next = { ...store.getSettings(), location: p?.id };
      if (!p) delete next.location;
      store.saveSettings(next);
      for (const s of sockets) send(s.ws, { type: "settings", settings: next });
      if (p) {
        pushLog(`The party arrives at ${p.name} (${p.zone}).`, acc.name);
        for (const ch of partyChars()) {
          if (!canUseFlight(ch, data, p)) continue;
          const r = discoverFlight(ch, data, p.id);
          if (r.message) { store.saveCharacter(r.character); pushCharacter(r.character); pushLog(r.message, "Table"); }
        }
      }
      return json(200, { location: p?.id ?? null });
    }
    // The DM flies the whole party: each hero pays their own fare; anyone who can't (unknown path, no coin) is listed.
    if (path === "/api/party/fly" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM moves the party.");
      const b = await body(req);
      const from = store.getSettings().location;
      const to = flightPoint(String(b.to ?? ""));
      if (!from || !to) throw new HttpError(400, "Set where the party is, and pick where it's flying.");
      const stuck: string[] = [];
      const flown: Character[] = [];
      for (const ch of partyChars()) {
        const r = fly(ch, data, from, to.id);
        if (r.error) { stuck.push(`${ch.name}: ${r.error}`); continue; }
        flown.push(r.character);
      }
      if (stuck.length && !b.force) return json(409, { error: `Not everyone can make that flight. ${stuck.join(" ")}`, stuck });
      for (const ch of flown) { store.saveCharacter(ch); pushCharacter(ch); }
      const next = { ...store.getSettings(), location: to.id };
      store.saveSettings(next);
      for (const s of sockets) send(s.ws, { type: "settings", settings: next });
      pushLog(`The party flies to ${to.name}${flown.length ? ` (${flown.map((x) => x.name).join(", ")} paid their fares)` : ""}.`, acc.name);
      return json(200, { flown: flown.length, stuck });
    }
    // The DM picks which characters are this campaign's party (players may have others).
    if (path === "/api/party/roster" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM picks the party.");
      const b = await body(req);
      const ids = (Array.isArray(b.ids) ? b.ids.map(String) : []).filter((id: string) => store.getCharacter(id)).slice(0, 12);
      const next = { ...store.getSettings(), party: ids };
      store.saveSettings(next);
      for (const s of sockets) send(s.ws, { type: "settings", settings: next });
      pushLog(ids.length ? `The party: ${ids.map((id: string) => store.getCharacter(id)!.name).join(", ")}.` : "No party picked: everyone counts.", acc.name);
      return json(200, next);
    }
    if (path === "/api/encounter" && method === "GET") return json(200, { encounter: encounterFor(acc, store.getEncounter()) });
    // Premade encounters (DM only).
    if (path === "/api/premades") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM sees encounters.");
      if (method === "GET") return json(200, { premades: store.getPremades() });
      if (method === "POST") {
        const b = await body(req);
        const p: PremadeEncounter = {
          id: typeof b.id === "string" && /^[a-f0-9]+$/.test(b.id) ? b.id : newId(),
          name: String(b.name ?? "").trim().slice(0, 60) || "Encounter",
          notes: String(b.notes ?? "").slice(0, 2000),
          groups: (Array.isArray(b.groups) ? b.groups : []).slice(0, 12).map((g: any) => ({ def: cleanMonster(g?.def), count: Math.max(1, Math.min(20, Math.trunc(Number(g?.count)) || 1)) })),
        };
        store.savePremades([...store.getPremades().filter((x) => x.id !== p.id), p]);
        return json(200, { premade: p });
      }
    }
    const pre = path.match(/^\/api\/premades\/([a-f0-9]+)$/);
    if (pre && method === "DELETE") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      store.savePremades(store.getPremades().filter((x) => x.id !== pre[1]));
      return json(200, {});
    }
    if (path === "/api/encounter" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM runs the initiative tracker.");
      const b = await body(req);
      // "Everyone roll initiative!": a prompt on the phone of each player whose hero isn't in the fight yet.
      if (b.op === "callInitiative") {
        const inFight = new Set(store.getEncounter().entries.map((x) => x.characterId).filter(Boolean));
        const waiting = partyChars().filter((c) => !inFight.has(c.id));
        for (const sock of sockets) {
          const mine = waiting.filter((c) => c.owner === sock.account.id).map((c) => c.id);
          if (mine.length) send(sock.ws, { type: "rollInitiative", characterIds: mine });
        }
        pushLog("Roll initiative!", acc.name);
        return json(200, { asked: waiting.map((c) => c.name) });
      }
      let e = store.getEncounter();
      const name = String(b.name ?? "").trim().slice(0, 40);
      switch (b.op) {
        case "addMonster":
          if (!name) throw new HttpError(400, "Give the monster a name.");
          e = upsert(e, { key: `m-${newId()}`, name, init: Math.trunc(Number(b.init) || 0) });
          break;
        case "setInit": {
          const x = e.entries.find((y) => y.key === b.key);
          if (x) e = upsert(e, { ...x, init: Math.trunc(Number(b.init) || 0) });
          break;
        }
        case "remove": e = removeEntry(e, String(b.key)); vtt.removeEntryTokens([String(b.key)]); break; // its token goes too
        case "addMonsters": {
          for (const x of spawn(cleanMonster(b.def), Number(b.count) || 1, { hidden: !!b.hidden, sameInit: b.sameInit !== false })) e = upsert(e, x);
          break;
        }
        case "loadPremade": {
          const p = store.getPremades().find((x) => x.id === b.id);
          if (!p) throw new HttpError(404, "Encounter not found.");
          for (const g of p.groups) for (const x of spawn(g.def, g.count, { hidden: !!b.hidden })) e = upsert(e, x);
          pushLog(`${acc.name} starts "${p.name}".`, acc.name);
          break;
        }
        case "monster": {
          const x = e.entries.find((y) => y.key === b.key && y.monster);
          if (!x?.monster) throw new HttpError(404, "Monster not found.");
          const m = x.monster;
          if (b.damage != null) m.hpCurrent = Math.max(0, m.hpCurrent - Math.abs(Math.trunc(Number(b.damage) || 0)));
          if (b.heal != null) m.hpCurrent = Math.min(m.hp, m.hpCurrent + Math.abs(Math.trunc(Number(b.heal) || 0)));
          if (b.hp != null) m.hpCurrent = Math.max(0, Math.min(m.hp, Math.trunc(Number(b.hp) || 0)));
          if (typeof b.hidden === "boolean") m.hidden = b.hidden;
          if (typeof b.notes === "string") m.notes = b.notes.slice(0, 1000);
          if (typeof b.condition === "string" && CONDITIONS.some((c) => c.id === b.condition))
            m.conditions = m.conditions.includes(b.condition) ? m.conditions.filter((c) => c !== b.condition) : [...m.conditions, b.condition];
          if (typeof b.name === "string" && b.name.trim()) { m.name = b.name.trim().slice(0, 40); x.name = m.name; }
          break;
        }
        case "next": { const r = e.round; e = advance(e, 1); if (e.round > r) vtt.passTime(0.1); break; } // a round is 6 seconds
        // The turn clock: a limit in seconds (0 = none); "restart" starts this turn's clock again.
        case "timer": {
          if (b.seconds != null) { const t = Math.max(0, Math.min(600, Math.round(Number(b.seconds) || 0))); if (t) e.timer = t; else delete e.timer; }
          if (b.restart) e.turnAt = Date.now();
          break;
        }
        case "prev": e = advance(e, -1); break;
        // Copies of the same monster act as one turn (the DM runs them together).
        case "groupTurns": {
          e = { ...e, groupTurns: !!b.on };
          if (!b.on) delete e.groupTurns;
          else if (e.active) { const g = turnGroup(e.entries[e.turn]); const first = e.entries.findIndex((x) => turnGroup(x) === g); if (first >= 0) e = { ...e, turn: first }; }
          break;
        }
        // Roll for the party's heroes who haven't rolled yet (a player who's away, or to get going).
        case "rollMissing": {
          const missing = partyChars().filter((ch) => !e.entries.some((x) => x.characterId === ch.id));
          for (const ch of missing) {
            const init = roll(`1d20 + ${deriveSheet(ch, data).initiative}`).total;
            const r = startCombat(ch, data, { initiative: init });
            store.saveCharacter(r.character);
            pushCharacter(r.character);
            e = upsert(e, { key: ch.id, name: ch.name, init, characterId: ch.id });
            pushLog(`${ch.name} rolls initiative: ${init} (rolled by ${acc.name}).`, "Table");
          }
          break;
        }
        case "end": {
          for (const x of e.entries) {
            const ch = x.characterId && store.getCharacter(x.characterId);
            if (ch && ch.state.inCombat) { const r = endCombat(ch, data); store.saveCharacter(r.character); pushCharacter(r.character); }
          }
          // Name what fell (the session recap reads this line).
          const fallen = new Map<string, number>();
          for (const x of e.entries) if (x.monster && x.monster.hpCurrent <= 0) {
            const base = x.monster.name.replace(/ \d+$/, ""); // "Razormane Hunter 2" counts as a Razormane Hunter
            fallen.set(base, (fallen.get(base) ?? 0) + 1);
          }
          e = { ...emptyEncounter(), ...(e.timer ? { timer: e.timer } : {}) }; // the turn limit carries over to the next fight
          pushLog(`${acc.name} ends the fight.`, acc.name);
          if (fallen.size) pushLog(`The party defeats ${[...fallen].map(([n, k]) => (k > 1 ? `${k} × ${n}` : n)).join(", ")}.`, "Table");
          break;
        }
        default: throw new HttpError(400, "Unknown tracker action.");
      }
      setEncounter(e, ["next", "prev", "addMonster", "addMonsters", "loadPremade"].includes(b.op), ["addMonster", "addMonsters", "loadPremade"].includes(b.op));
      return json(200, { encounter: encounterFor(acc, e) });
    }
    // DM: the whole party rests. Short rest: each character drinks the best drink of their tier from their bags
    // (if any); Hit Dice and food are then spent on each player's Rest tab. Long rest: everything back.
    if (path === "/api/party/rest" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const b = await body(req);
      for (const ch of partyChars()) {
        let r;
        if (b.kind === "long") r = longRest(ch, data);
        else {
          const drink = ch.inventory
            .map((i) => ({ i, info: lookup(data, i.ref) }))
            .filter((x) => x.info?.kind === "drink" && (x.info.tier ?? 1) >= tierFor(ch.level))
            .sort((x, y) => (x.info!.tier ?? 1) - (y.info!.tier ?? 1))[0];
          r = shortRest(ch, data, { drink: deriveSheet(ch, data).resource.kind === "mana" ? drink?.i.uid : undefined });
        }
        store.saveCharacter(r.character);
        pushCharacter(r.character);
      }
      vtt.passTime(b.kind === "long" ? 8 * 60 : 60); // lights burn through the rest
      pushLog(b.kind === "long" ? `${acc.name}: the party takes a long rest.` : `${acc.name}: the party takes a short rest. Spend Hit Dice and eat on your Rest tab.`, acc.name);
      for (const s of sockets) send(s.ws, { type: "rest", kind: b.kind === "long" ? "long" : "short" });
      return json(200, {});
    }
    // ----- Need / Greed / Pass: the DM puts an item up for rolls; each player chooses for their heroes; the app rolls
    if (path === "/api/loot/rolls" && method === "GET") return json(200, { rolls: [...lootRolls.values()] });
    if (path === "/api/loot/rolls" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM puts loot up for rolls.");
      const b = await body(req);
      const item = normalizeInventory([b.item], data)[0];
      if (!item) throw new HttpError(400, "Which item?");
      const ids = strList(b.characterIds);
      const heroes = (ids.length ? ids.map((id) => store.getCharacter(id)).filter((c): c is Character => !!c) : partyChars())
        .map((c) => ({ id: c.id, name: c.name, owner: c.owner }));
      if (!heroes.length) throw new HttpError(400, "No one to roll.");
      const { uid: _uid, ...rest } = item;
      const r: LootRoll = { id: newId(), item: rest, heroes, choices: {}, openedAt: Date.now() };
      lootRolls.set(r.id, r);
      for (const sock of sockets) send(sock.ws, { type: "lootRoll", roll: r });
      pushLog(`${r.item.name} is up for rolls: Need, Greed or Pass.`, acc.name);
      return json(200, { roll: r });
    }
    const lr = path.match(/^\/api\/loot\/rolls\/([a-f0-9]+)(\/finish)?$/);
    if (lr && method === "POST") {
      if (!lootRolls.has(lr[1])) throw new HttpError(404, "That roll is over.");
      if (lr[2]) {
        const r = lootRolls.get(lr[1])!;
        if (acc.role !== "dm") throw new HttpError(403, "Only the DM can roll it now.");
        return json(200, { roll: finishLootRoll(r) });
      }
      const b = await body(req);
      // Look again now the body is in: another choice (or the DM) may have finished the roll meanwhile.
      const r = lootRolls.get(lr[1]);
      if (!r || r.result) throw new HttpError(404, "That roll is over.");
      const hero = r.heroes.find((h) => h.id === b.characterId);
      if (!hero) throw new HttpError(404, "That hero isn't rolling for this.");
      const owner = store.getCharacter(hero.id)?.owner ?? hero.owner; // a hero handed to another player since
      if (acc.role !== "dm" && owner !== acc.id) throw new HttpError(403, "Choose for your own hero.");
      if (b.choice !== "need" && b.choice !== "greed" && b.choice !== "pass") throw new HttpError(400, "Need, Greed or Pass?");
      r.choices[hero.id] = b.choice;
      if (allChosen(r)) return json(200, { roll: finishLootRoll(r) });
      for (const sock of sockets) send(sock.ws, { type: "lootRoll", roll: r });
      return json(200, { roll: r });
    }
    // DM: hand out loot. Each item goes into a character's bags; coins are added to their purse.
    if (path === "/api/loot/give" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const b = await body(req);
      const changed = new Map<string, Character>();
      const lines = new Map<string, string[]>();
      const full = new Set<string>();
      // Ids are strings: String() on an object with a broken toString would throw.
      const get = (id: unknown) => (typeof id !== "string" ? null : changed.get(id) ?? structuredClone(store.getCharacter(id) ?? null));
      for (const g of (Array.isArray(b.items) ? b.items : []).slice(0, 100)) {
        const ch = get(g?.characterId);
        const item = normalizeInventory([g?.item], data)[0];
        if (!ch || !item) continue;
        const { uid: _uid, ...rest } = item;
        const stacks = ch.inventory.length;
        addItem(ch, rest);
        // Past the limit a saved inventory would be cut on the next edit: refuse a new stack instead.
        if (ch.inventory.length > stacks && ch.inventory.length > MAX_INVENTORY) { ch.inventory.pop(); full.add(ch.name); continue; }
        changed.set(ch.id, ch);
        lines.set(ch.id, [...(lines.get(ch.id) ?? []), `${item.qty > 1 ? `${item.qty} × ` : ""}${item.name}`]);
      }
      for (const g of (Array.isArray(b.coins) ? b.coins : []).slice(0, 20)) {
        const ch = get(g?.characterId);
        const amount = Math.max(0, Math.min(10_000_000, Math.trunc(Number(g?.amount) || 0)));
        if (!ch || !amount) continue;
        ch.money += amount;
        changed.set(ch.id, ch);
        lines.set(ch.id, [...(lines.get(ch.id) ?? []), formatMoney(amount)]);
      }
      for (const ch of changed.values()) {
        store.saveCharacter(ch);
        pushCharacter(ch);
        pushLog(`Loot: ${ch.name} gets ${lines.get(ch.id)!.join(", ")}.`, acc.name);
      }
      return json(200, { characters: changed.size, ...(full.size ? { error: `${[...full].join(", ")} can't carry that many different items; some loot wasn't given.` } : {}) });
    }
    // DM: grant a level to the party (or to the ticked characters). Players then take it with Level up.
    if (path === "/api/party/downtime" && method === "POST") {
      // Downtime days for the party (Chapter 5): they spend them on the Downtime tab.
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const b = await body(req);
      const ids: string[] | null = Array.isArray(b.ids) && b.ids.length ? b.ids.map(String).slice(0, 20) : null;
      const days = Math.max(1, Math.min(30, Math.trunc(Number(b.days) || 1)));
      const names: string[] = [];
      for (const ch of partyChars()) {
        if (ids && !ids.includes(ch.id)) continue;
        const up = giveDowntime(ch, days).character;
        store.saveCharacter(up);
        pushCharacter(up);
        names.push(ch.name);
      }
      if (names.length) pushLog(`${acc.name} grants ${days === 1 ? "a day" : `${days} days`} of downtime: ${names.join(", ")}. Spend them on the Downtime tab.`, acc.name);
      return json(200, { granted: names.length });
    }
    if (path === "/api/party/levelup" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const b = await body(req);
      const ids: string[] | null = Array.isArray(b.ids) && b.ids.length ? b.ids.map(String).slice(0, 20) : null;
      const names: string[] = [];
      for (const ch of partyChars()) {
        if (ids && !ids.includes(ch.id)) continue;
        if (ch.level + (ch.pendingLevels ?? 0) >= 20) continue;
        const up = { ...ch, pendingLevels: (ch.pendingLevels ?? 0) + 1 };
        store.saveCharacter(up);
        pushCharacter(up);
        names.push(ch.name);
      }
      if (names.length) pushLog(`${acc.name} granted a level: ${names.join(", ")} can level up.`, acc.name);
      return json(200, { granted: names.length });
    }
    // A character's pictures: portrait (sheet) and token. Owner or DM; null removes one.
    const pic = path.match(/^\/api\/characters\/([a-f0-9]+)\/pictures$/);
    if (pic && method === "POST") {
      const b = await body(req);
      const c = owned(acc, pic[1]);
      const next = { ...c };
      for (const key of ["portrait", "tokenImage"] as const) {
        if (b[key] === null) delete next[key];
        else if (typeof b[key] === "string") {
          if (!store.assetPath(b[key])) throw new HttpError(400, "Upload the picture first.");
          next[key] = b[key];
        }
      }
      store.saveCharacter(next);
      pushCharacter(next);
      return json(200, { character: next });
    }
    // Take a level: the hit die roll (or the average) and any Ability Score Improvement.
    const lu = path.match(/^\/api\/characters\/([a-f0-9]+)\/levelup$/);
    if (lu && method === "POST") {
      const b = await body(req);
      const c = owned(acc, lu[1]);
      if (acc.role !== "dm" && !(c.pendingLevels ?? 0)) throw new HttpError(403, "Your DM hasn't granted a level yet.");
      let up: Character;
      try {
        up = applyLevelUp(c, data, { hpRoll: b.hpRoll == null || b.hpRoll === "" ? undefined : Number(b.hpRoll), asi: b.asi && typeof b.asi === "object" ? b.asi : undefined });
      } catch (e) {
        throw new HttpError(400, (e as Error).message);
      }
      store.saveCharacter(up);
      pushCharacter(up);
      const gain = derive(up, data).hpMax - derive(c, data).hpMax;
      pushLog(`${c.name} reached level ${up.level}! (+${gain} HP${b.hpRoll != null && b.hpRoll !== "" ? `, rolled ${b.hpRoll}` : ", average"})`, acc.name);
      return json(200, { character: up });
    }
    // The engineer's Field Repair Bot: everyone's gear within 10 ft (the party), once per long rest.
    const bot = path.match(/^\/api\/characters\/([a-f0-9]+)\/repair-bot$/);
    if (bot && method === "POST") {
      const eng = owned(acc, bot[1]);
      if (!eng.inventory.some((i) => /^Field Repair Bot$/i.test(i.name))) throw new HttpError(409, "You need a Field Repair Bot in your bags.");
      if (eng.state.used["field-repair-bot"]) throw new HttpError(409, "The bot is recharging: once per long rest.");
      let n = 0;
      for (const p of partyChars()) {
        const r = repair(p.id === eng.id ? eng : p, data, { bot: true });
        if (r.error) continue;
        store.saveCharacter(r.character); pushCharacter(r.character); n++;
      }
      const me = store.getCharacter(eng.id)!;
      me.state.used = { ...me.state.used, "field-repair-bot": 1 };
      store.saveCharacter(me); pushCharacter(me);
      pushLog(`${eng.name}'s Field Repair Bot clanks into action: ${n ? `gear repaired for ${n} hero${n > 1 ? "es" : ""}` : "nothing needed fixing"}.`, acc.name);
      return json(200, { repaired: n });
    }
    // DM: damage or heal several characters at once (area attacks).
    if (path === "/api/party/hp" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      const b = await body(req);
      const amount = Math.abs(Math.trunc(Number(b.amount) || 0));
      const ids: string[] = Array.isArray(b.ids) ? b.ids.map(String).slice(0, 20) : [];
      for (const id of ids) {
        const ch = store.getCharacter(id);
        if (!ch) continue;
        let r = b.kind === "heal" ? heal(ch, data, amount) : takeDamage(ch, data, amount);
        if (b.kind !== "heal" && amount > 0 && r.character.state.mounted) { const d = dismount(r.character, "took damage"); r = { ...r, character: d.character, message: `${r.message} ${d.message}` }; }
        // A hit from a monster's attack can wear a piece of the hero's gear (15%).
        if (b.kind !== "heal" && b.hit && durabilityOn() && amount > 0) {
          const w = wearFromHit(r.character, data);
          if (w) r = { ...r, character: w.character, message: `${r.message} ${w.message}` };
        }
        store.saveCharacter(r.character);
        pushCharacter(r.character);
        if (r.message) pushLog(r.message, acc.name);
      }
      return json(200, {});
    }
    // Paladin Blessings: one creature (1 Mana), or everyone with a Greater Blessing (18th level, 4 Mana).
    const bl = path.match(/^\/api\/characters\/([a-f0-9]+)\/bless$/);
    if (bl && method === "POST") {
      const b = await body(req);
      const pal = owned(acc, bl[1]);
      const greater = !!b.greater;
      const targets: string[] = greater ? partyChars().map((x) => x.id) : (Array.isArray(b.targets) ? b.targets.map(String).slice(0, 1) : []);
      if (!targets.length) throw new HttpError(400, "Pick who to bless.");
      // You can keep Blessings on Spirit modifier + 1 creatures (Greater Blessings aren't limited from 17th, Aura Mastery).
      const limit = Math.max(1, deriveSheet(pal, data).mods.spi + 1);
      const holding = store.characterList().filter((x) => x.state.buffs.some((y) => y.id === `blessing:${pal.id}`) && !targets.includes(x.id)).length;
      if (!greater && holding + targets.length > limit) throw new HttpError(409, `You can keep Blessings on ${limit} creature${limit > 1 ? "s" : ""} at a time. Let one end first.`);
      const { result, buff } = bless(pal, data, String(b.id), greater);
      if (result.error || !buff) return json(409, { error: result.error });
      store.saveCharacter(result.character);
      pushCharacter(result.character);
      if (result.message) pushLog(result.message, acc.name);
      for (const id of targets) {
        const t = store.getCharacter(id);
        if (!t) continue;
        const r = receive(t.id === pal.id ? result.character : t, data, pal.name, { kind: "buff", name: buff.name, text: buff.text, id: buff.id, effects: buff.effects });
        store.saveCharacter(r.character);
        pushCharacter(r.character);
      }
      return json(200, {});
    }
    // A heal or buff from one character lands on others (anyone may be the target; the caster must be yours).
    // It must be a heal or buff the caster knows and has just cast (paid for with useAbility): what it does, its
    // name, its buff and its largest amount come from that ability, not from the request.
    const sup = path.match(/^\/api\/characters\/([a-f0-9]+)\/support$/);
    if (sup && method === "POST") {
      const b = await body(req);
      const caster = owned(acc, sup[1]); // read after the body arrives, so nothing that changed meanwhile is undone
      const abilityId = typeof b.abilityId === "string" ? b.abilityId : typeof b.buffId === "string" ? b.buffId : "";
      const cast = supportCast(deriveSheet(caster, data), caster.level, abilityId);
      if (!cast) throw new HttpError(400, `${caster.name} doesn't know a heal or buff like that.`);
      const a = cast.known.ability;
      if (pendingCasts.get(caster.id) !== a.id) throw new HttpError(409, `Cast ${a.name} first: it lands once each time you cast it.`);
      pendingCasts.delete(caster.id);
      const kind = cast.support.kind;
      const all: string[] = Array.isArray(b.targets) ? b.targets.map(String) : [];
      const ids = cast.support.targets === "self" ? [caster.id] : all.slice(0, cast.support.targets === "one" ? 1 : 10);
      const amount = Math.min(cast.max ?? 0, Math.abs(Math.trunc(Number(b.amount) || 0)));
      const effects = cast.support.effects?.(cast.known.rank, cast.known.dice);
      const out: Character[] = [];
      for (const id of ids) {
        const target = store.getCharacter(id);
        if (!target) continue;
        const r = receive(target, data, caster.name, {
          kind, name: a.name, amount, text: a.text.replace(/\*/g, "").slice(0, 400), id: a.id, effects,
        });
        store.saveCharacter(r.character);
        pushCharacter(r.character);
        if (r.message) pushLog(r.message, acc.name);
        out.push(r.character);
      }
      return json(200, { characters: out });
    }
    // DM: end every food buff at the table (Well Fed lasts 1 hour).
    if (path === "/api/party/clear-food" && method === "POST") {
      if (acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
      let n = 0;
      for (const ch of partyChars()) {
        const r = clearBuffs(ch, "food");
        if (r.character !== ch) {
          store.saveCharacter(r.character);
          pushCharacter(r.character);
          n++;
        }
      }
      pushLog(`${acc.name} ended Well Fed for everyone${n ? ` (${n} character${n > 1 ? "s" : ""})` : ""}.`, acc.name);
      return json(200, { cleared: n });
    }
    const m = path.match(/^\/api\/characters\/([a-f0-9]+)(\/action)?$/);
    if (m) {
      const b = m[2] && method === "POST" || !m[2] && method === "PUT" ? await body(req) : undefined;
      const c = owned(acc, m[1]);
      if (m[2] && method === "POST") {
        const a = b;
        // With the initiative tracker running, your reaction comes back when your turn starts, not at End turn.
        const enc = store.getEncounter();
        if (a?.type === "endTurn") a.keepReaction = enc.active && enc.entries.some((x) => x.characterId === c.id);
        if (a?.type === "wearGear" && acc.role !== "dm") throw new HttpError(403, "Only the DM can do that.");
        let r = ["buy", "sell", "buyBag"].includes(a?.type) ? trade(c, a, acc)
          : TRAVEL.has(a?.type) ? travel(c, a, acc)
          : a?.type === "repair" ? repairAction(c, a, acc)
          : a?.type === "wearGear" ? wearGear(c, data, typeof a.slot === "string" ? a.slot : undefined, Number(a.pips) || 1)
          : applyAction(c, data, a, acc);
        if (r.error) return json(409, { error: r.error, character: c });
        // Attacking, casting or taking damage knocks you off your mount (Chapter 6, Riding rules).
        if (r.character.state.mounted && ["attack", "useAbility", "damage"].includes(a.type)) {
          const d = dismount(r.character, a.type === "damage" ? "took damage" : a.type === "attack" ? "attacked" : "cast a spell");
          r = { ...r, character: d.character, message: [r.message, d.message].filter(Boolean).join(" ") };
        }
        const worn = wearAfter(c, r.character, a);
        if (worn.notes.length) r = { ...r, character: worn.character, message: [r.message, ...worn.notes].filter(Boolean).join(" ") };
        // A heal or buff just paid for: it may now land on its targets once (/support).
        if (a.type === "useAbility" && supportCast(deriveSheet(c, data), c.level, String(a.abilityId))) pendingCasts.set(c.id, String(a.abilityId));
        store.saveCharacter(r.character);
        pushCharacter(r.character);
        if (r.message) pushLog(r.message, acc.name);
        afterAction(r.character, a);
        return json(200, { character: r.character, message: r.message });
      }
      if (!m[2] && method === "PUT") {
        const updated = { ...c, ...sanitizeChoices(b, data), ...(acc.role === "dm" ? sanitizeGear(b, data) : {}) } as Character;
        if (data.races.find((r) => r.id === updated.race)?.faction !== "Either") delete updated.faction; // a race with its own side
        if (acc.role !== "dm") updated.talents = c.talents; // players spend points on the Talents tab
        if (acc.role !== "dm") updated.level = c.level; // players gain levels with Level up, once the DM grants one
        // Players can't hand themselves extra increases; scores they haven't touched (older sheets) are left alone.
        const scoresOf = (x: Character) => JSON.stringify([x.classId, x.baseScores, x.racialIncreases, x.asi]);
        if (acc.role !== "dm" && scoresOf(updated) !== scoresOf(c)) {
          const p = scoreChoiceProblems(updated, data);
          if (p.length) throw new HttpError(400, p[0]);
        }
        if (updated.classId !== c.classId) updated.talents = {};
        const problems = talentProblems(data.classes[updated.classId], updated.level, updated.talents);
        if (problems.length) throw new HttpError(400, `${problems[0]} Lower the talents first (Talents tab), then the level.`);
        updated.state.hp = Math.min(updated.state.hp, derive(updated, data).hpMax);
        store.saveCharacter(updated);
        pushCharacter(updated);
        return json(200, { character: updated });
      }
      if (!m[2] && method === "DELETE") {
        store.deleteCharacter(c.id);
        pendingCasts.delete(c.id);
        // Off the party roster too, so the roster never lists characters that are gone.
        const settings = store.getSettings();
        if (settings.party?.includes(c.id)) {
          const next = { ...settings, party: settings.party.filter((id) => id !== c.id) };
          store.saveSettings(next);
          for (const s of sockets) send(s.ws, { type: "settings", settings: next });
        }
        pushDeleted(c);
        pushLog(`${acc.name} deleted ${c.name}.`, acc.name);
        const e = store.getEncounter();
        if (e.entries.some((x) => x.characterId === c.id)) setEncounter(removeEntry(e, c.id), false);
        vtt.forgetCharacter(c.id);
        return json(200, {});
      }
      if (!m[2] && method === "GET") return json(200, { character: c });
    }
    throw new HttpError(404, "Not found.");
  }

  function serveStatic(res: ServerResponse, path: string) {
    const root = resolve(webDir);
    let file = resolve(join(root, normalize(decodeURIComponent(path))));
    if (!file.startsWith(root)) file = join(root, "index.html");
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, "index.html"); // single-page app
    if (!existsSync(file)) {
      res.writeHead(503, { "content-type": "text/plain" });
      return res.end("The web app isn't built yet. Run: npm run build");
    }
    const immutable = file.includes(`${join(root, "assets")}`);
    res.writeHead(200, {
      "content-type": MIME[extname(file)] ?? "application/octet-stream",
      "cache-control": immutable ? "public, max-age=31536000, immutable" : "no-cache",
    });
    res.end(readFileSync(file));
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    try {
      const asset = path.match(/^\/media\/([a-f0-9]+\.(?:png|jpe?g|webp|gif|mp3|ogg|oga|wav|m4a|opus|weba))$/);
      if (asset) vtt.serveAsset(req, res, asset[1]);
      else if (path.startsWith("/art/") && serveArt(res, path)) return;
      else if (path.startsWith("/api/")) await api(req, res, path);
      else serveStatic(res, path);
    } catch (e) {
      const status = e instanceof HttpError || e instanceof VttError ? e.status : 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: status === 500 ? "Something went wrong on the server." : (e as Error).message }));
    }
  }

  const wss = new WebSocketServer({ noServer: true });
  function upgrade(req: IncomingMessage, socket: any, head: Buffer) {
    const url = new URL(req.url ?? "/", "http://x");
    const token = url.searchParams.get("token") ?? "";
    const account = url.pathname === "/ws" ? store.byToken(token || undefined) : undefined;
    if (!account) return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => {
      const entry = { ws, account, token };
      sockets.add(entry);
      ws.on("close", () => sockets.delete(entry));
      ws.on("error", () => sockets.delete(entry)); // a phone going to sleep mustn't take the server down
      ws.on("message", (raw) => {
        // Table chat / dice results shared with everyone.
        try {
          const msg = JSON.parse(String(raw));
          if (msg.type === "log" && typeof msg.text === "string") pushLog(msg.text.slice(0, 300), account.name);
          if (msg.type === "ping" || msg.type === "ruler") vtt.relay(account, msg);
        } catch { /* ignore */ }
      });
      send(ws, { type: "hello", account: publicAccount(account) });
    });
  }

  return { handle, upgrade };
}
