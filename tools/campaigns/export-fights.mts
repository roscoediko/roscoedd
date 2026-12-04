// Exports a planned campaign's fights for the balance simulator (tools/sim/campaign_check.py): each monster's
// stat block (as the app builds it) and its role. Usage: npx tsx export-fights.mts > fights.json
import { DEFIAS, planEncounterGroups, ratePlanEncounter, roll } from "../../app/rules/src/index.ts";
import { data } from "../../app/rules/test/fixtures.ts";

const b = (data as any).bestiary;
const avg = (dice: string) => { let t = 0; for (let i = 0; i < 400; i++) t += roll(dice.replace(/ [a-z]+$/i, ""), Math.random).total; return t / 400; };
const roleOf = (member?: string) => { for (const f of b.families) { const m = f.members.find((x: any) => x.name === member); if (m) return m.role; } return "rare"; };
const out = [];
for (const ch of DEFIAS.chapters) for (const e of ch.encounters) {
  // The party: the level of the fight's regular foes (a named boss can be a level above them).
  const level = Math.max(1, ...(e.foes.some((f) => f.member) ? e.foes.filter((f) => f.member) : e.foes).map((f) => f.level));
  const groups = planEncounterGroups(b, e);
  const monsters = groups.flatMap((g, i) => Array.from({ length: g.count }, () => {
    const a = g.def.attacks[0];
    const per = avg(a.damage);
    return { name: g.def.name, hp: g.def.hp, ac: g.def.ac, atk: a.bonus, attacks: a.count, per, turn: per * a.count, save: g.def.saves, dc: g.def.dc, role: e.foes[i].member ? roleOf(e.foes[i].member) : "rare" };
  }));
  out.push({ chapter: ch.title, id: e.id, name: e.name, level, rated: ratePlanEncounter(b, e, level).difficulty, monsters });
}
console.log(JSON.stringify(out));
