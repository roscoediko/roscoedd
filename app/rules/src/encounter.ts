// The initiative tracker: who's in the fight, in what order, and whose turn it is.

export interface EncounterEntry {
  key: string; // character id, or "m-..." for a monster the DM added
  name: string;
  init: number;
  characterId?: string;
}

export interface Encounter {
  active: boolean;
  round: number;
  turn: number; // index into entries
  /** Someone has taken a turn: before that, the order just follows initiative from the top. */
  started?: boolean;
  entries: EncounterEntry[];
}

export const emptyEncounter = (): Encounter => ({ active: false, round: 1, turn: 0, entries: [] });

const sorted = (entries: EncounterEntry[]) => [...entries].sort((a, b) => b.init - a.init || a.name.localeCompare(b.name));

/** Add or update someone's initiative, keeping whoever's turn it is still current. */
export function upsert(e: Encounter, entry: EncounterEntry): Encounter {
  const current = e.entries[e.turn]?.key;
  const entries = sorted([...e.entries.filter((x) => x.key !== entry.key), entry]);
  const turn = e.active && e.started && current ? Math.max(0, entries.findIndex((x) => x.key === current)) : 0;
  return { active: true, started: e.active && e.started, round: e.active ? e.round : 1, turn, entries };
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
  return { ...e, turn, round, started: true };
}

export const current = (e: Encounter) => (e.active ? e.entries[e.turn] : undefined);
