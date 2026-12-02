// Spells and techniques that land on someone else: heals, temporary hit points and buffs.
// The combat page asks "who?" for these, then applies them to that character's sheet.

import type { Ability, BuffEffects } from "./types";

export interface Support {
  kind: "heal" | "temp" | "buff";
  /** Up to how many targets (Prayer of Healing: the whole party). */
  targets: "one" | "many" | "self";
  /** A fixed amount instead of dice (Lay on Hands: twice your level). */
  fixed?: (level: number) => number;
  /** Buff details applied to the target. */
  effects?: (rank: number, dice: string | null) => BuffEffects;
}

const BY_ID: Record<string, Support> = {
  "power-word-fortitude": { kind: "buff", targets: "one", effects: (r) => ({ hpMax: [3, 6, 9][r - 1] }) },
  "renew": { kind: "buff", targets: "one", effects: (_r, dice) => ({ tick: dice ?? "2d6", ticksLeft: 4 }) },
  "divine-spirit": { kind: "buff", targets: "one", effects: () => ({ spiritRegen: 2 }) },
  "power-infusion": { kind: "buff", targets: "one" },
  "prayer-of-healing": { kind: "heal", targets: "many" },
  "lay-on-hands": { kind: "heal", targets: "one", fixed: (l) => 2 * l },
};

export function supportOf(a: Ability): Support | null {
  if (BY_ID[a.id]) return BY_ID[a.id];
  const t = a.text;
  if (/^You regain \*\*/i.test(t)) return { kind: "heal", targets: "self" };
  if (/creature you can see regains/i.test(t)) return { kind: "heal", targets: "one" };
  if (/creature you can see gains temporary hit points/i.test(t)) return { kind: "temp", targets: "one" };
  return null;
}
