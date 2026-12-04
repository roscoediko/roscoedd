// Talents (Chapter 2 rules, Chapter 4 trees): points, tier gates, validation, example builds,
// talents that grant new abilities, and the talent effects the sheet applies automatically.

import type { Ability, ClassData, Talent, TalentTree } from "./types";

/** Points available: 1 at 2nd level and at every level after (19 at 20th). */
export const talentPoints = (level: number) => Math.max(0, Math.min(19, level - 1));

/** Points needed in a tree to open each tier: 0, 3, 6, 9, 12. */
export const tierRequirement = (tree: TalentTree, tier: number) => tree.tiers.find((t) => t.tier === tier)?.points ?? 0;

export function findTalent(cls: ClassData, id: string): { tree: TalentTree; tier: number; talent: Talent } | undefined {
  for (const tree of cls.talentTrees)
    for (const t of tree.tiers) {
      const talent = t.talents.find((x) => x.id === id);
      if (talent) return { tree, tier: t.tier, talent };
    }
  return undefined;
}

export const pointsIn = (tree: TalentTree, talents: Record<string, number>, belowTier = 99) =>
  tree.tiers.filter((t) => t.tier < belowTier).reduce((sum, t) => sum + t.talents.reduce((s, x) => s + (talents[x.id] ?? 0), 0), 0);

export const pointsSpent = (talents: Record<string, number>) => Object.values(talents).reduce((a, b) => a + Math.max(0, b), 0);

/** Problems with a talent allocation, in plain words (empty when it's legal). */
export function talentProblems(cls: ClassData, level: number, talents: Record<string, number>): string[] {
  const out: string[] = [];
  const spent = pointsSpent(talents);
  if (spent > talentPoints(level)) out.push(`${spent} talent points spent, but level ${level} has ${talentPoints(level)}.`);
  for (const [id, rank] of Object.entries(talents)) {
    if (!rank) continue;
    const f = findTalent(cls, id);
    if (!f) { out.push(`Unknown talent "${id}".`); continue; }
    if (rank < 0 || rank > f.talent.ranks) out.push(`${f.talent.name} has ${f.talent.ranks} rank${f.talent.ranks > 1 ? "s" : ""}.`);
    const need = tierRequirement(f.tree, f.tier);
    if (pointsIn(f.tree, talents, f.tier) < need)
      out.push(`${f.talent.name} needs ${need} points in ${f.tree.name} below tier ${f.tier}.`);
  }
  return out;
}

export function canAddRank(cls: ClassData, level: number, talents: Record<string, number>, id: string): boolean {
  const f = findTalent(cls, id);
  if (!f) return false;
  if ((talents[id] ?? 0) >= f.talent.ranks) return false;
  if (pointsSpent(talents) >= talentPoints(level)) return false;
  return pointsIn(f.tree, talents, f.tier) >= tierRequirement(f.tree, f.tier);
}

/** Removing a rank is allowed if every higher talent still meets its tier gate. */
export function canRemoveRank(cls: ClassData, level: number, talents: Record<string, number>, id: string): boolean {
  if (!(talents[id] > 0)) return false;
  const next = { ...talents, [id]: talents[id] - 1 };
  return talentProblems(cls, level, next).length === 0;
}

// ----------------------------------------------------------------- example builds

/** Talent names in a build ("Sword Specialization") don't always match the tree ("Weapon Specialization"). */
function matchTalent(tree: TalentTree, name: string): Talent | undefined {
  const all = tree.tiers.flatMap((t) => t.talents);
  const lower = name.toLowerCase();
  return all.find((t) => t.name.toLowerCase() === lower)
    ?? all.find((t) => /specialization$/i.test(name) && t.name === "Weapon Specialization" && /^(sword|mace|axe|dagger|fist)/i.test(name))
    ?? all.find((t) => t.name.toLowerCase().includes(lower));
}

/**
 * Turn a build line ("13 Arms (Mortal Strike), 6 Fury (Cruelty, ...)") into talent picks in leveling order:
 * the main tree first, tier by tier, filling each tier just enough to open the next one.
 */
export function buildOrder(cls: ClassData, picks: string): string[] {
  const order: string[] = [];
  // Tree names can be several words ("Beast Mastery") or shortened ("Feral" for "Feral Combat").
  for (const m of picks.matchAll(/(\d+)\s+([A-Za-z' ]+?)\s*\(([^)]*)\)/g)) {
    const budget = Number(m[1]);
    const name = m[2].toLowerCase();
    const tree = cls.talentTrees.find((t) => t.name.toLowerCase() === name)
      ?? cls.talentTrees.find((t) => t.name.toLowerCase().startsWith(name + " "));
    if (!tree) continue;
    // Talent id -> [ranks needed now, ranks wanted in the end]. A named talent gets at least 1 rank on the way
    // and is topped up to full ranks once the tree's capstone path is paid for.
    const wanted = new Map<string, [number, number]>();
    for (const raw of m[3].split(",").map((x) => x.trim()).filter(Boolean)) {
      const one = raw.match(/^(\d+) ranks? of (.+)$/i);
      const t = matchTalent(tree, one ? one[2] : raw);
      if (t) wanted.set(t.id, one ? [Number(one[1]), Number(one[1])] : [1, t.ranks]);
    }
    const got: Record<string, number> = {};
    const spent = () => Object.values(got).reduce((a, b) => a + b, 0);
    const owed = () => [...wanted].reduce((t, [id, [need]]) => t + Math.max(0, need - (got[id] ?? 0)), 0);
    const take = (t: Talent, upTo: number, cap: () => number) => {
      while ((got[t.id] ?? 0) < upTo && spent() < cap()) {
        got[t.id] = (got[t.id] ?? 0) + 1;
        order.push(t.id);
      }
    };
    const tiers = [...tree.tiers].sort((a, b) => a.tier - b.tier);
    for (let i = 0; i < tiers.length; i++) {
      // Named talents in this tier: full ranks if that still leaves room for the others, else what's needed.
      for (const t of tiers[i].talents) {
        const w = wanted.get(t.id);
        if (!w) continue;
        take(t, w[0], () => budget);
        take(t, w[1], () => budget - owed());
      }
      // Open the next tier if something we want is above: fill with other talents from this tier or below,
      // one rank at a time, only up to what the next tier needs.
      const next = tiers[i + 1];
      const wantAbove = tiers.slice(i + 1).some((x) => x.talents.some((t) => wanted.has(t.id)));
      if (next && wantAbove)
        for (const fill of tiers.slice(0, i + 1).reverse().flatMap((x) => x.talents))
          if (!wanted.has(fill.id)) take(fill, fill.ranks, () => Math.min(next.points, budget - owed()));
    }
    // Top up named talents, then leftover points lowest tiers first.
    for (const t of tiers.flatMap((x) => x.talents)) if (wanted.has(t.id)) take(t, wanted.get(t.id)![1], () => budget);
    // Leftover points: lowest tiers first.
    for (const fill of tiers.flatMap((x) => x.talents)) take(fill, fill.ranks, () => budget);
  }
  return order;
}

/** The talents of a build at a given level (only as many points as the level gives). */
export function buildTalents(cls: ClassData, picks: string, level: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of buildOrder(cls, picks).slice(0, talentPoints(level))) out[id] = (out[id] ?? 0) + 1;
  return out;
}

// ----------------------------------------------------------------- talents that give abilities

const ACTIONS = ["Bonus Action", "Action", "Reaction", "Slow Cast"];
const TYPES = ["Strike", "Builder", "Finisher", "Opener", "Rider"];

/** "*Strike, 3 Rage, any stance.* Make a melee..." -> an Ability the combat page can use. */
export function talentAbility(talent: Talent, cls: ClassData): Ability | null {
  const m = talent.text.match(/^\*([^*]+)\*\s*([\s\S]*)$/);
  if (!m) return null;
  const meta = m[1].trim().replace(/\.$/, "");
  const parts = meta.split(/\s*[·,;]\s*/);
  const action = ACTIONS.find((a) => parts.some((p) => p.startsWith(a))) ?? null;
  if (!action && !/Rage|Energy|Mana/.test(meta)) return null;
  let cost: Ability["cost"];
  const res = meta.match(/(\d+)\s*(Rage|Energy)/);
  if (res) cost = { resource: res[2].toLowerCase() as "rage" | "energy", byRank: [Number(res[1])] };
  // Spell meta says "Mana 3 / 4 / 5"; technique meta (Hunter shots, Seal of Command) says "3 / 5 / 7 Mana" or "4 Mana".
  const mana = meta.match(/Mana (\d[\d\s/]*)/);
  const amounts = mana?.[1] ?? meta.match(/(\d+(?:\s*\/\s*\d+)*)\s*Mana\b/)?.[1];
  if (amounts) cost = { resource: "mana", byRank: amounts.split("/").map((x) => Number(x.trim())).filter((x) => !Number.isNaN(x)), perRound: /per round/.test(meta) };
  const text = m[2].trim();
  const dice = text.match(/\*\*(\d+d\d+(?:\s*\+\s*\d+)?)\*\*/);
  return {
    id: talent.id,
    name: talent.name,
    kind: cls.id === "priest" || mana ? "spell" : "technique",
    meta: [meta, "Talent"],
    text,
    action,
    type: TYPES.find((t) => parts[0] === t),
    cost,
    cooldown: /\bCooldown\b/.test(meta),
    perRest: /until you finish a long rest/i.test(text) ? "long" : /until you finish a short or long rest/i.test(text) ? "short" : null,
    ranks: dice ? [dice[1]] : undefined,
    level: null,
  };
}
