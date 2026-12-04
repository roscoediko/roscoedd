// Exports a planned campaign's fights for the balance simulator (tools/sim/campaign_check.py): each monster's
// stat block (as the app builds it) and its role. Usage: npx tsx export-fights.mts > fights.json
import { PLANS, planEncounterGroups, ratePlanEncounter, roll } from "../../app/rules/src/index.ts";
import { data } from "../../app/rules/test/fixtures.ts";

const b = (data as any).bestiary;
const avg = (dice: string) => { let t = 0; for (let i = 0; i < 400; i++) t += roll(dice.replace(/ [a-z]+$/i, ""), Math.random).total; return t / 400; };
const roleOf = (member?: string) => { for (const f of b.families) { const m = f.members.find((x: any) => x.name === member); if (m) return m.role; } return "rare"; };
const out = [];
// npx tsx export-fights.mts [plan id] (default: the Defias Brotherhood)
const plan = PLANS.find((p) => p.id === (process.argv[2] ?? "defias-brotherhood"))!;
for (const ch of plan.chapters) for (const e of ch.encounters) {
  // The party: the level of the fight's regular foes (a named boss can be a level above them).
  const level = Math.max(1, ...(e.foes.some((f) => f.member) ? e.foes.filter((f) => f.member) : e.foes).map((f) => f.level));
  const groups = planEncounterGroups(b, e);
  const monsters = groups.flatMap((g, i) => Array.from({ length: g.count }, () => {
    const a = g.def.attacks[0];
    const per = avg(a.damage);
    // A boss's own abilities, as the simulator counts them: extra damage a round, extra hit points' worth.
    const sim = (e.foes[i].features ?? []).reduce((t, f) => ({ damage: t.damage + (f.sim?.damage ?? 0), hp: t.hp + (f.sim?.hp ?? 0) }), { damage: 0, hp: 0 });
    return { name: g.def.name, hp: g.def.hp + sim.hp, ac: g.def.ac, atk: a.bonus, attacks: a.count, per: per + sim.damage / a.count, turn: per * a.count + sim.damage, save: g.def.saves, dc: g.def.dc, role: e.foes[i].member ? roleOf(e.foes[i].member) : "rare", ...(sim.damage || sim.hp ? { abilities: sim } : {}) };
  }));
  out.push({ chapter: ch.title, id: e.id, name: e.name, level, rated: ratePlanEncounter(b, e, level).difficulty, monsters });
}
console.log(JSON.stringify(out));
