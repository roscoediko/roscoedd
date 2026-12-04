// Quests (Chapter 8, Quests): the DM writes them, players take them from the quest board, objectives fill in
// (kills from fights, items from the bags, the rest ticked at the table), and turning one in pays out:
// items straight into the bags, coins, reputation marks with factions, and sometimes a level.

import { addItem } from "./inventory";
import { cleanLoot, normalizeInventory } from "./items";
import { addRenown, RENOWN_FACTIONS } from "./renown";
import type { Character, GameData, InventoryItem, LootProps } from "./types";

export interface QuestObjective {
  id: string;
  /** "Kill 8 Kobold Vermin", "Bring 6 Gold Dust", "Speak to Marshal McBride". */
  text: string;
  /** kill: counts monsters of that name dropped in fights; collect: counts the item in the bags (taken at turn-in); other: ticked by hand. */
  kind: "kill" | "collect" | "other";
  /** The monster or item name to match ("Kobold" matches "Kobold Vermin 2"). */
  target?: string;
  need: number;
}
export interface QuestRewardItem { name: string; ref?: string; qty: number; loot?: LootProps }
export interface QuestRewards {
  /** Coins, in copper. */
  money: number;
  /** Everyone who turns it in gets these. */
  items: QuestRewardItem[];
  /** "Choose one of": the player picks one at turn-in. */
  choice: QuestRewardItem[];
  /** Reputation marks with factions (Chapter 8: 1 for a quest, 2–3 for a finale). */
  renown: { faction: string; marks: number }[];
  /** A milestone: the DM grants a level (the Level up button). */
  level?: boolean;
}
export interface Quest {
  id: string;
  title: string;
  /** Who gives it ("Marshal McBride"), and their NPC card if the DM made one. */
  giver?: string;
  giverNpc?: string;
  zone?: string;
  /** Suggested level: colours it like a quest log (grey, green, yellow, orange, red). */
  level: number;
  /** The story, as the quest giver tells it. */
  text: string;
  /** One line: what to do. */
  summary: string;
  /** What the giver says when it's turned in. */
  completion?: string;
  objectives: QuestObjective[];
  rewards: QuestRewards;
  /** draft: only the DM sees it; posted: on the board; closed: no one new can take it. */
  status: "draft" | "posted" | "closed";
  /** "all", or the account ids who see it. */
  to: "all" | string[];
  /** Turned in by the player at once, or waits for the DM to approve. */
  turnIn: "player" | "dm";
  repeatable?: boolean;
  /** A quest that must be finished first (a chain). */
  requires?: string;
  minLevel?: number;
  /** A group or elite quest: shown with a tag. */
  group?: boolean;
  /** Only these classes can take it (class quests). */
  classes?: string[];
  /** The Quest Library entry it was made from. */
  libraryId?: string;
  /** The DM's notes: never sent to players. */
  dmNotes?: string;
  createdAt: number;
}
export interface QuestProgress {
  status: "active" | "done";
  /** Objective id → count (kill and other; collect counts the bags). */
  progress: Record<string, number>;
  acceptedAt: number;
  doneAt?: number;
  /** Times finished (repeatable quests). */
  times?: number;
  /** Waiting for the DM to approve the turn-in. */
  requested?: { choice?: number; at: number };
}

type R = { character: Character; error?: string; message?: string };
const clone = (c: Character) => structuredClone(c);
const fail = (c: Character, error: string): R => ({ character: c, error });
const done = (c: Character, message: string): R => {
  c.state.log = [...c.state.log.slice(-49), { at: Date.now(), text: message }];
  return { character: c, message };
};
const matches = (target: string | undefined, name: string) => {
  const t = (target ?? "").trim().toLowerCase();
  const n = name.toLowerCase().replace(/\s+\d+$/, "");
  return !!t && (n === t || n.includes(t) || n.replace(/s$/, "") === t.replace(/s$/, ""));
};
/**
 * Collect objectives want that exact item: "Herbs I" is not "Herbs II", and "Linen bandage" is not "Heavy Linen bandage"
 * (a substring match counted, and took at turn-in, the player's better goods). Only plurals are forgiven.
 */
const sameItem = (target: string | undefined, name: string) => {
  const forms = (s: string) => { const x = s.trim().toLowerCase(); return [x, x.replace(/e?s$/, ""), x.replace(/s$/, "")]; };
  const t = forms(target ?? "");
  return !!t[0] && forms(name).some((n) => t.includes(n));
};

/** Quest log colours by the quest's level against yours (Classic-style). */
export function questColor(questLevel: number, level: number): "grey" | "green" | "yellow" | "orange" | "red" {
  const d = questLevel - level;
  return d >= 3 ? "red" : d >= 1 ? "orange" : d >= -1 ? "yellow" : d >= -3 ? "green" : "grey";
}

/** How far along each objective is (collect objectives count the bags right now). */
export function questCounts(c: Character, q: Quest): Record<string, number> {
  const p = c.quests?.[q.id];
  return Object.fromEntries(q.objectives.map((o) => {
    const have = o.kind === "collect"
      ? c.inventory.filter((i) => sameItem(o.target ?? o.text, i.name)).reduce((t, i) => t + i.qty, 0)
      : p?.progress[o.id] ?? 0;
    return [o.id, Math.min(o.need, have)];
  }));
}
export const questComplete = (c: Character, q: Quest) => {
  const n = questCounts(c, q);
  return q.objectives.every((o) => (n[o.id] ?? 0) >= o.need);
};

/** Why this character can't take the quest (null: they can). */
export function cannotAccept(c: Character, q: Quest): string | null {
  const p = c.quests?.[q.id];
  if (q.status !== "posted") return "That quest isn't on the board.";
  if (p?.status === "active") return "You're already on that quest.";
  if (p?.status === "done" && !q.repeatable) return "You've already done that quest.";
  if (q.minLevel && c.level < q.minLevel) return `That quest needs level ${q.minLevel}.`;
  if (q.classes?.length && !q.classes.includes(c.classId)) return "That's a quest for another class.";
  if (q.requires && c.quests?.[q.requires]?.status !== "done") return "Finish the quest before it first.";
  return null;
}

export function acceptQuest(orig: Character, q: Quest): R {
  const why = cannotAccept(orig, q);
  if (why) return fail(orig, why);
  const c = clone(orig);
  const before = c.quests?.[q.id];
  c.quests = { ...(c.quests ?? {}), [q.id]: { status: "active", progress: {}, acceptedAt: Date.now(), times: before?.times } };
  return done(c, `${c.name} accepts the quest: ${q.title}.`);
}

export function abandonQuest(orig: Character, q: Quest): R {
  const p = orig.quests?.[q.id];
  if (p?.status !== "active") return fail(orig, "You're not on that quest.");
  const c = clone(orig);
  const rest = { ...(c.quests ?? {}) };
  if (p.times) rest[q.id] = { ...p, status: "done", progress: {}, requested: undefined }; else delete rest[q.id];
  c.quests = rest;
  return done(c, `${c.name} abandons ${q.title}.`);
}

/** Set a kill or "other" objective by hand (the player or DM at the table). */
export function setObjective(orig: Character, q: Quest, objectiveId: string, value: number): R {
  const p = orig.quests?.[q.id];
  const o = q.objectives.find((x) => x.id === objectiveId);
  if (p?.status !== "active" || !o) return fail(orig, "You're not on that quest.");
  if (o.kind === "collect") return fail(orig, "That one counts what's in your bags.");
  const c = clone(orig);
  const v = Math.max(0, Math.min(o.need, Math.trunc(value)));
  c.quests![q.id] = { ...p, progress: { ...p.progress, [o.id]: v } };
  return { character: c, message: `${c.name}: ${o.text} ${v}/${o.need}.` };
}

/** A monster dropped in a fight: everyone on a quest to kill it gets the credit. */
export function creditKill(orig: Character, quests: Quest[], monsterName: string): R | null {
  let c: Character | null = null;
  const lines: string[] = [];
  for (const q of quests) {
    const p = (c ?? orig).quests?.[q.id];
    if (p?.status !== "active") continue;
    for (const o of q.objectives) {
      if (o.kind !== "kill" || !matches(o.target ?? o.text, monsterName)) continue;
      const have = p.progress[o.id] ?? 0;
      if (have >= o.need) continue;
      c ??= clone(orig);
      const cur = c.quests![q.id];
      c.quests![q.id] = { ...cur, progress: { ...cur.progress, [o.id]: have + 1 } };
      lines.push(`${o.text}: ${have + 1}/${o.need}`);
    }
  }
  return c ? { character: c, message: `${c.name} (${lines.join("; ")})` } : null;
}

/** The items a reward gives, as bag items. */
const toItem = (r: QuestRewardItem, data: GameData): Omit<InventoryItem, "uid"> | null => {
  // A plain name ("Linen bag") is looked up like a starting-kit item, so it becomes the real bag, potion or weapon.
  const raw = r.ref || r.loot ? { uid: "", name: r.name, qty: Math.max(1, r.qty || 1), ref: r.ref, ...(r.loot ? { loot: r.loot } : {}) } : `${Math.max(1, r.qty || 1)} ${r.name}`;
  const it = normalizeInventory([raw], data)[0];
  if (!it) return null;
  const { uid: _u, ...rest } = it;
  return rest;
};

/** What a quest pays, in words ("2 × Linen bag, 1g 50s, +1 Stormwind"). */
export function rewardSummary(q: Quest, choice?: number): string {
  const parts = [
    ...q.rewards.items.map((i) => `${i.qty > 1 ? `${i.qty} × ` : ""}${i.name}`),
    ...(choice != null && q.rewards.choice[choice] ? [q.rewards.choice[choice].name] : []),
    ...(q.rewards.money ? [money(q.rewards.money)] : []),
    ...q.rewards.renown.filter((r) => r.marks).map((r) => `${r.marks > 0 ? "+" : ""}${r.marks} ${RENOWN_FACTIONS.find((f) => f.id === r.faction)?.name ?? r.faction}`),
    ...(q.rewards.level ? ["a level"] : []),
  ];
  return parts.join(", ") || "nothing";
}
const money = (cp: number) => {
  const g = Math.floor(cp / 10000), s = Math.floor((cp % 10000) / 100), c = cp % 100;
  return [g && `${g}g`, s && `${s}s`, c && `${c}c`].filter(Boolean).join(" ") || "0c";
};

/**
 * Turn the quest in: collected items are handed over, then the rewards land (items into the bags, coins,
 * reputation, a level). `force` (the DM) skips the objective check.
 */
export function completeQuest(orig: Character, data: GameData, q: Quest, opts: { choice?: number; force?: boolean } = {}): R {
  const p = orig.quests?.[q.id];
  if (p?.status !== "active") return fail(orig, "You're not on that quest.");
  if (!opts.force && !questComplete(orig, q)) return fail(orig, "The objectives aren't done yet.");
  const choice = opts.choice ?? p.requested?.choice;
  if (q.rewards.choice.length && (choice == null || !q.rewards.choice[choice])) return fail(orig, "Choose your reward first.");
  let c = clone(orig);
  // Hand over what was collected.
  for (const o of q.objectives.filter((x) => x.kind === "collect")) {
    let left = o.need;
    for (const i of c.inventory) {
      if (left <= 0) break;
      if (!sameItem(o.target ?? o.text, i.name)) continue;
      const take = Math.min(i.qty, left);
      i.qty -= take;
      left -= take;
    }
    c.inventory = c.inventory.filter((i) => i.qty > 0);
  }
  for (const r of [...q.rewards.items, ...(choice != null && q.rewards.choice[choice] ? [q.rewards.choice[choice]] : [])]) {
    const it = toItem(r, data);
    if (it) addItem(c, it);
  }
  c.money += Math.max(0, Math.trunc(q.rewards.money || 0));
  const notes: string[] = [];
  for (const rn of q.rewards.renown) {
    const r = addRenown(c, data, rn.faction, rn.marks);
    if (!r.error) { c = r.character; if (r.message) notes.push(r.message); }
  }
  if (q.rewards.level) c.pendingLevels = (c.pendingLevels ?? 0) + 1;
  c.quests![q.id] = { ...c.quests![q.id], status: "done", doneAt: Date.now(), times: (p.times ?? 0) + 1, requested: undefined, progress: {} };
  return done(c, `${c.name} completes ${q.title}! Reward: ${rewardSummary(q, choice)}.${notes.length ? ` ${notes.join(" ")}` : ""}`);
}

/** Ask the DM to approve the turn-in (quests the DM signs off). */
export function requestTurnIn(orig: Character, q: Quest, choice?: number): R {
  const p = orig.quests?.[q.id];
  if (p?.status !== "active") return fail(orig, "You're not on that quest.");
  if (!questComplete(orig, q)) return fail(orig, "The objectives aren't done yet.");
  if (q.rewards.choice.length && (choice == null || !q.rewards.choice[choice])) return fail(orig, "Choose your reward first.");
  const c = clone(orig);
  c.quests![q.id] = { ...p, requested: { choice, at: Date.now() } };
  return done(c, `${c.name} is ready to turn in ${q.title}.`);
}

// ----------------------------------------------------------------- cleaning a quest the DM sends
const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
const int = (v: unknown, lo: number, hi: number, d = 0) => { const x = Math.trunc(Number(v)); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
const rewardItem = (x: any): QuestRewardItem | null => {
  const name = str(x?.name, 80).trim();
  if (!name) return null;
  return { name, qty: int(x?.qty, 1, 999, 1), ...(typeof x?.ref === "string" ? { ref: x.ref.slice(0, 80) } : {}), ...(x?.loot ? { loot: cleanLoot(x.loot) } : {}) };
};
export function cleanQuest(raw: any, id: string, prev?: Quest): Quest {
  const r = raw?.rewards ?? {};
  return {
    id,
    title: str(raw?.title, 80).trim() || "Untitled quest",
    giver: str(raw?.giver, 60).trim() || undefined,
    giverNpc: str(raw?.giverNpc, 40) || undefined,
    zone: str(raw?.zone, 60).trim() || undefined,
    level: int(raw?.level, 1, 20, 1),
    text: str(raw?.text, 4000),
    summary: str(raw?.summary, 300),
    completion: str(raw?.completion, 2000) || undefined,
    objectives: (Array.isArray(raw?.objectives) ? raw.objectives : []).slice(0, 10).map((o: any, n: number) => ({
      id: str(o?.id, 20) || `o${n + 1}`,
      text: str(o?.text, 120).trim() || "Objective",
      kind: ["kill", "collect", "other"].includes(o?.kind) ? o.kind : "other",
      target: str(o?.target, 60).trim() || undefined,
      need: int(o?.need, 1, 999, 1),
    })),
    rewards: {
      money: int(r.money, 0, 100_000_000),
      items: (Array.isArray(r.items) ? r.items : []).slice(0, 10).map(rewardItem).filter(Boolean) as QuestRewardItem[],
      choice: (Array.isArray(r.choice) ? r.choice : []).slice(0, 6).map(rewardItem).filter(Boolean) as QuestRewardItem[],
      renown: (Array.isArray(r.renown) ? r.renown : []).slice(0, 6)
        .filter((x: any) => RENOWN_FACTIONS.some((f) => f.id === x?.faction)).map((x: any) => ({ faction: x.faction, marks: int(x.marks, -10, 10, 1) })),
      ...(r.level ? { level: true } : {}),
    },
    status: ["draft", "posted", "closed"].includes(raw?.status) ? raw.status : "draft",
    to: raw?.to === "all" || !Array.isArray(raw?.to) ? "all" : raw.to.map(String).slice(0, 20),
    turnIn: raw?.turnIn === "dm" ? "dm" : "player",
    ...(raw?.repeatable ? { repeatable: true } : {}),
    ...(typeof raw?.requires === "string" && raw.requires && raw.requires !== id ? { requires: raw.requires.slice(0, 40) } : {}),
    ...(raw?.minLevel ? { minLevel: int(raw.minLevel, 1, 20, 1) } : {}),
    ...(raw?.group ? { group: true } : {}),
    ...(Array.isArray(raw?.classes) && raw.classes.length ? { classes: raw.classes.map(String).slice(0, 9) } : {}),
    ...(typeof raw?.libraryId === "string" ? { libraryId: raw.libraryId.slice(0, 60) } : {}),
    dmNotes: str(raw?.dmNotes, 2000) || undefined,
    createdAt: prev?.createdAt ?? Date.now(),
  };
}

/** A quest as a player sees it: no DM notes. */
export const publicQuest = (q: Quest): Quest => { const { dmNotes: _n, ...rest } = q; return rest; };
