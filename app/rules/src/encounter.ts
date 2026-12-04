// The initiative tracker: who's in the fight, in what order, and whose turn it is.

import type { MonsterState } from "./monsters";

export interface EncounterEntry {
  key: string; // character id, or "m-..." for a monster the DM added
  name: string;
  init: number;
  characterId?: string;
  /** Monsters the DM runs from the battle screen have a full stat block. */
  monster?: MonsterState;
}

export interface Encounter {
  active: boolean;
  round: number;
  turn: number; // index into entries
  /** Someone has taken a turn: before that, the order just follows initiative from the top. */
  started?: boolean;
  entries: EncounterEntry[];
  /** When the current turn began (ms since 1970, the laptop's clock), for the turn clock. */
  turnAt?: number;
  /** The DM's turn limit in seconds; the clock goes red after it. Missing or 0: no limit. */
  timer?: number;
  /** The laptop's clock when this was sent, so phones with a wrong clock still count right. */
  now?: number;
}

export const emptyEncounter = (): Encounter => ({ active: false, round: 1, turn: 0, entries: [] });

const sorted = (entries: EncounterEntry[]) => [...entries].sort((a, b) => b.init - a.init || a.name.localeCompare(b.name));

/** Add or update someone's initiative, keeping whoever's turn it is still current. */
export function upsert(e: Encounter, entry: EncounterEntry): Encounter {
  const current = e.entries[e.turn]?.key;
  const entries = sorted([...e.entries.filter((x) => x.key !== entry.key), entry]);
  const turn = e.active && e.started && current ? Math.max(0, entries.findIndex((x) => x.key === current)) : 0;
  return { active: true, started: e.active && e.started, round: e.active ? e.round : 1, turn, entries,
    turnAt: e.active && e.turnAt ? e.turnAt : Date.now(), ...(e.timer ? { timer: e.timer } : {}) };
}

export function removeEntry(e: Encounter, key: string): Encounter {
  const current = e.entries[e.turn]?.key;
  const entries = e.entries.filter((x) => x.key !== key);
  let turn = entries.findIndex((x) => x.key === current);
  if (turn < 0) turn = Math.min(e.turn, Math.max(0, entries.length - 1));
  return { ...e, entries, turn, active: entries.length > 0 };
}

/** Next turn; wraps to a new round. */
export function advance(e: Encounter, dir: 1 | -1 = 1): Encounter {
  if (!e.entries.length) return e;
  let turn = e.turn + dir;
  let round = e.round;
  if (turn >= e.entries.length) { turn = 0; round += 1; }
  if (turn < 0) { turn = e.entries.length - 1; round = Math.max(1, round - 1); }
  return { ...e, turn, round, started: true, turnAt: Date.now() };
}

export const current = (e: Encounter) => (e.active ? e.entries[e.turn] : undefined);

/**
 * What players see of the fight: names and order, never monster stats. Hidden monsters are left out;
 * a monster shows as Bloodied at half HP (the DM tells players that) and Down at 0.
 */
export function publicEncounter(e: Encounter): Encounter & { entries: (EncounterEntry & { status?: "bloodied" | "down" })[] } {
  const current = e.entries[e.turn];
  const entries = e.entries
    .filter((x) => !x.monster?.hidden)
    .map((x) => {
      if (!x.monster) return x;
      const m = x.monster;
      const status = m.hpCurrent <= 0 ? "down" as const : m.hpCurrent <= m.hp / 2 ? "bloodied" as const : undefined;
      return { key: x.key, name: x.name, init: x.init, status };
    });
  // Keep "whose turn" right after hiding: a hidden monster's turn shows as the DM's.
  const turn = current && !current.monster?.hidden ? entries.findIndex((x) => x.key === current.key) : -1;
  return { ...e, turn: turn < 0 ? -1 : turn, entries };
}
