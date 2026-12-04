// Planned campaigns: a whole adventure in one place (its chapters, NPCs, quests, handouts, shops and fights),
// loaded into a new campaign in the app and published as a DM guide. Chapters start one at a time: starting
// one posts its quests and opens its shops; its NPCs and handouts wait for the DM to show them.

import { monsterWeight, rateEncounter, rosterMonster } from "./encounters";
import { buildMonster } from "./monsters";
import type { BestiaryData, Grade, MonsterDef } from "./monsters";
import type { Role } from "./encounters";
import type { QuestSeed } from "./questLibrary";

export interface PlanNpc {
  id: string;
  name: string;
  /** Title or role ("Marshal of Goldshire"). */
  role: string;
  /** Where to find them. */
  where: string;
  /** What players see on the NPC card. */
  description: string;
  /** How to play them: voice, manner, what they want. */
  voice: string;
  /** Secrets and plot notes: never shown to players. */
  dmNotes: string;
  /** For the portrait painter: what they look like. */
  look: string;
}
export interface PlanHandout { id: string; title: string; text: string; dmNotes?: string }
export interface PlanShop { id: string; kind: string; name: string; description?: string; /** The faction it belongs to (discounts by standing, Chapter 8). */ faction?: string }
/** A boss's own ability, written into its stat block ("{DC}" becomes its save DC). `sim` is how the balance simulator
 *  counts it: average extra damage a round, and extra hit points' worth (adds, healing, damage it avoids). */
export interface PlanFeature { name: string; text: string; sim?: { damage?: number; hp?: number } }
export interface PlanFoe {
  member?: string; name?: string; level: number; count: number; grade?: Grade; type?: string;
  /** Abilities only this foe has, on top of its Bestiary or built ones. */
  features?: PlanFeature[];
  /** Named treasure this foe always drops (a boss's signature item, a payroll chest). */
  drops?: NonNullable<MonsterDef["drops"]>;
}
export interface PlanEncounter { id: string; name: string; notes: string; foes: PlanFoe[] }
export interface PlanScene { title: string; text: string }
export interface PlanChapter {
  id: string;
  title: string;
  levels: string;
  /** For the DM: what this chapter is about. */
  overview: string;
  scenes: PlanScene[];
  npcs: PlanNpc[];
  /** Quest Library ids, and quests written for this campaign. */
  library: string[];
  story: QuestSeed[];
  handouts: PlanHandout[];
  shops: PlanShop[];
  encounters: PlanEncounter[];
  /** How the chapter ends, and how to move on. */
  ending: string;
}
export interface CampaignPlan {
  id: string;
  title: string;
  tagline: string;
  levels: string;
  sessions: string;
  /** The adventure in a nutshell, for the DM. */
  summary: string;
  background: string;
  /** The truth behind it all: what the players uncover over the campaign. */
  secrets: string;
  running: string[];
  chapters: PlanChapter[];
  /** What happens next, after the last chapter. */
  sequel: string;
}

/** A planned fight's monsters: bestiary creatures at a level, or named foes built from the level table. */
export function planEncounterGroups(b: BestiaryData, e: PlanEncounter, partySize = 4): { def: MonsterDef; count: number }[] {
  return e.foes.map((f) => {
    if (f.member) {
      for (const fam of b.families ?? []) {
        const m = fam.members.find((x) => x.name === f.member);
        if (m) return { def: withFeatures({ ...rosterMonster(b, fam, m, { level: f.level, elite: f.grade === "elite", partySize }), ...(f.drops ? { drops: f.drops } : {}) }, f), count: f.count };
      }
      throw new Error(`No ${f.member} in the bestiary`);
    }
    return { def: withFeatures({ ...buildMonster(b, { name: f.name ?? "Foe", level: f.level, grade: f.grade ?? "elite", type: f.type ?? "Humanoid", partySize }), ...(f.drops ? { drops: f.drops } : {}) }, f), count: f.count };
  });
}
/** A plan foe's own abilities go into its stat block, with its save DC filled in. */
function withFeatures(def: MonsterDef, f: PlanFoe): MonsterDef {
  if (!f.features?.length) return def;
  return { ...def, features: [...(def.features ?? []), ...f.features.map((x) => ({ name: x.name, text: x.text.replace(/\{DC\}/g, String(def.dc)) }))] };
}

/** How hard a planned fight is for a party (Chapter 10's budget): bestiary foes by their role, named foes as rares. */
export function ratePlanEncounter(b: BestiaryData, e: PlanEncounter, partyLevel: number, partySize = 4) {
  let points = 0;
  for (const f of e.foes) {
    let role: Role = "rare";
    if (f.member) for (const fam of b.families ?? []) { const m = fam.members.find((x) => x.name === f.member); if (m) role = m.role as Role; }
    const elite = f.grade === "elite" || f.grade === "boss" || !f.member;
    points += monsterWeight(b, role, elite, f.level, partyLevel) * f.count * (f.grade === "boss" ? 1.5 : 1);
  }
  return { ...rateEncounter(points, partySize, partyLevel), points };
}
