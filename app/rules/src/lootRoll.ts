// Need / Greed / Pass (Chapter 8, sharing loot): the item goes up for rolls, each hero chooses, the app rolls.
// Need beats Greed; within the winning choice the highest d100 takes it, ties roll again. If everyone passes,
// the item stays with the DM.

import type { InventoryItem } from "./types";

export type RollChoice = "need" | "greed" | "pass";

export interface LootRoll {
  id: string;
  /** The item as it would go into bags (name, qty, ref or loot details). */
  item: Omit<InventoryItem, "uid">;
  /** The heroes who may roll, and what each chose (missing: not chosen yet). */
  heroes: { id: string; name: string; owner: string }[];
  choices: Record<string, RollChoice>;
  openedAt: number;
  /** Once rolled: every roll, best first, and who won (none if everyone passed). */
  result?: { rolls: { id: string; name: string; choice: RollChoice; roll: number }[]; winner?: string; winnerName?: string };
}

export const CHOICE_LABEL: Record<RollChoice, string> = { need: "Need", greed: "Greed", pass: "Pass" };

/** Has every hero chosen? */
export const allChosen = (r: LootRoll) => r.heroes.every((h) => r.choices[h.id]);

/**
 * Roll it: unchosen heroes count as passing. `rng` gives a number in [0, 1). `canTake` lets the caller skip a
 * winner who can't take it (full bags): the next best roll gets it.
 */
export function resolveLootRoll(r: LootRoll, rng: () => number = Math.random, canTake: (id: string) => boolean = () => true): NonNullable<LootRoll["result"]> {
  const d100 = () => 1 + Math.floor(rng() * 100);
  const rank = (c: RollChoice) => (c === "need" ? 2 : c === "greed" ? 1 : 0);
  const rolls = r.heroes.map((h) => {
    const choice = r.choices[h.id] ?? "pass";
    return { id: h.id, name: h.name, choice, roll: choice === "pass" ? 0 : d100(), tie: 0 };
  });
  // Ties within the same choice roll again (only to order them; the shown roll stays the first).
  for (;;) {
    const keyOf = (x: (typeof rolls)[number]) => `${rank(x.choice)}:${x.roll}:${x.tie}`;
    const seen = new Map<string, number>();
    for (const x of rolls) if (x.choice !== "pass") seen.set(keyOf(x), (seen.get(keyOf(x)) ?? 0) + 1);
    const tied = rolls.filter((x) => x.choice !== "pass" && seen.get(keyOf(x))! > 1);
    if (!tied.length) break;
    for (const x of tied) x.tie = x.tie * 101 + d100();
  }
  rolls.sort((a, b) => rank(b.choice) - rank(a.choice) || b.roll - a.roll || b.tie - a.tie);
  const win = rolls.find((x) => x.choice !== "pass" && canTake(x.id));
  return { rolls: rolls.map(({ tie: _t, ...x }) => x), ...(win ? { winner: win.id, winnerName: win.name } : {}) };
}

/** One line for the table log. */
export function lootRollLine(r: LootRoll): string {
  const res = r.result;
  if (!res) return "";
  const parts = res.rolls.map((x) => (x.choice === "pass" ? `${x.name} passes` : `${x.name} (${CHOICE_LABEL[x.choice]}) ${x.roll}`));
  return `Need/Greed for ${r.item.name}: ${parts.join(", ")}. ${res.winnerName ? `${res.winnerName} wins it!` : "Everyone passed; it stays with the DM."}`;
}
