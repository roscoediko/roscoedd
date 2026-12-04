// Builds a planned campaign's DM guide from the same plan the app loads (app/rules/src/plans/), so the book and the
// app always agree: every scene, NPC (with portrait and secrets), quest (with its rewards), handout, shop and fight
// (with its difficulty, the simulator's results and its treasure).
//
//   cd tools/book && npx tsx campaign-guide.mts      -> campaigns/the-defias-brotherhood.md, dist/the-defias-brotherhood.{html,pdf}

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import { PLANS, PLAN_ART, QUEST_LIBRARY, questSide, buildLibraryQuest, formatMoney, planEncounterGroups, ratePlanEncounter, RENOWN_FACTIONS, type CampaignPlan, type QuestSeed } from "../../app/rules/src/index.ts";
import { data } from "../../app/rules/test/fixtures.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const require = createRequire(import.meta.url);
const b = (data as any).bestiary;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The simulator's results for each fight (reports/sim/campaign_<id>.md), if it has been run. */
function simResults(plan: CampaignPlan): Map<string, { win: string; cost: string; down: string }> {
  const f = join(ROOT, "reports", "sim", `campaign_${plan.id}.md`);
  const out = new Map<string, { win: string; cost: string; down: string }>();
  if (!existsSync(f)) return out;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const c = line.split("|").map((x) => x.trim());
    if (c.length >= 9 && /%$/.test(c[5])) out.set(c[2], { win: c[5], cost: c[6], down: c[7] });
  }
  return out;
}

const DIFF: Record<string, string> = { trivial: "Trivial", easy: "Easy", medium: "Medium", hard: "Hard", deadly: "Deadly", beyond: "Beyond deadly" };

/** A painted picture for the plan (a handout's or a battle map), as a path from campaigns/, if it exists. */
function planPic(plan: CampaignPlan, kind: "handouts" | "maps", id: string): string | null {
  const rel = `app/data/campaigns/${plan.id}/${kind}/${id}.webp`;
  return existsSync(join(ROOT, rel)) ? `../${rel}` : null;
}

export function guideMarkdown(plan: CampaignPlan, portraitPath: (npcId: string) => string | null): string {
  const sim = simResults(plan);
  const art = PLAN_ART[plan.id];
  const L: string[] = [];
  const p = (s = "") => L.push(s);
  p(`# ${plan.title}`); p();
  p(`*${plan.tagline}*`); p();
  p(`An adventure for **four heroes of levels ${plan.levels}**, about ${plan.sessions}. Written for *Heroes of Azeroth* (a Classic World of Warcraft conversion for D&D 5.5E) and its companion app, which loads the whole campaign: NPCs, quests, handouts, shops and fights.`); p();
  p("## The adventure in brief"); p(); p(plan.summary); p();
  p("## Background"); p(); p(plan.background); p();
  p("## The truth behind it all"); p(); p("*For the DM's eyes only. The players uncover this piece by piece.*"); p();
  for (const s of plan.secrets.split("\n")) p(s); p();
  p("## Running the campaign"); p();
  for (const r of plan.running) p(`- ${r}`); p();
  p("### Using the companion app"); p();
  p("- **Load it:** on the DM's **Campaign** page, under *Campaigns planned in advance*, choose **Start this campaign**. It becomes its own campaign (your other games are kept), with every NPC, handout, quest, shop and fight in place but hidden.");
  p("- **Pick the party:** on the Party page, tick **In party** for the heroes playing. Quests then post to them, and rests and loot go to them.");
  p("- **Start each chapter** when the party gets there (Campaign page): its quests go on the board and its shops open. Show its NPCs and handouts from 📜 **Handouts** as the heroes meet them; NPC cards carry their portrait, and your notes stay hidden.");
  p("- **Run its fights** from the **Battle** screen: each chapter's fights are saved encounters, and bosses drop their named treasure into the loot window alongside the random loot.");
  const horde = plan.chapters.some((ch) => ch.story.some((q) => questSide(q) === "Horde"));
  p(`- **More to do:** the **Quest library** (Quests page) has over a hundred more quests ${horde ? "around Orgrimmar, Thunder Bluff and the Barrens" : "around Stormwind"}, filtered to the party's levels.`);
  p();

  for (const ch of plan.chapters) {
    p(`## ${ch.title}`); p(); p(`*${ch.levels}*`); p();
    p(ch.overview); p();
    if (art?.readAloud[ch.id]) { p(`> **Read aloud:** *${art.readAloud[ch.id]}*`); p(); }
    p("### Scenes"); p();
    for (const s of ch.scenes) { p(`**${s.title}.** ${s.text}`); p(); }
    if (ch.npcs.length) {
      p("### People"); p();
      for (const n of ch.npcs) {
        const img = portraitPath(n.id);
        if (img) { p(`![${n.name}](${img})`); p(); }
        p(`#### ${n.name}`); p(); p(`*${n.role} · ${n.where}*`); p();
        p(n.description); p();
        p(`**How to play:** ${n.voice}`); p();
        p(`**Secrets:** ${n.dmNotes}`); p();
      }
    }
    const seeds: QuestSeed[] = [...ch.story, ...ch.library.map((id) => QUEST_LIBRARY.find((q) => q.id === id)!)];
    if (seeds.length) {
      p("### Quests"); p();
      p("The story quests come first; the rest are side work from the Quest Library. Rewards are what the app pays when a hero turns the quest in.");
      p();
      p("| Quest | Level | Giver | What to do | Rewards |"); p("|---|---|---|---|---|");
      for (const s of seeds) {
        const q = buildLibraryQuest(s, data);
        const r = q.rewards;
        const parts = [
          r.money ? formatMoney(r.money) : "",
          ...r.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`),
          r.choice.length ? `choice of ${r.choice.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(" / ")}` : "",
          ...r.renown.map((x) => `+${x.marks} ${RENOWN_FACTIONS.find((f) => f.id === x.faction)?.name}`),
        ].filter(Boolean);
        const tags = [ch.story.includes(s) ? "**story**" : "", s.group ? "group" : "", s.repeatable ? "repeatable" : "", s.classes ? s.classes.join("/") + " only" : ""].filter(Boolean).join(", ");
        p(`| ${s.title}${tags ? ` (${tags})` : ""} | ${s.level} | ${s.giver} | ${s.summary} | ${parts.join("; ")} |`);
      }
      p();
      for (const s of ch.story) {
        p(`**${s.title}** (story). *"${s.text.replace(/\n/g, " ")}"* When it's done: *"${s.completion.replace(/\n/g, " ")}"*`); p();
      }
    }
    if (ch.handouts.length) {
      p("### Handouts"); p();
      for (const h of ch.handouts) {
        p(`#### ${h.title}`); p();
        const pic = planPic(plan, "handouts", h.id);
        if (pic) { p(`![Handout: ${h.title}](${pic})`); p(); }
        for (const line of h.text.split("\n")) p(`> ${line}`);
        p();
        if (h.dmNotes) { p(`*DM's note:* ${h.dmNotes}`); p(); }
      }
    }
    if (ch.shops.length) {
      p("### Shops"); p();
      for (const s of ch.shops) p(`- **${s.name}**${s.description ? `: ${s.description}` : ""}`);
      p();
    }
    if (ch.encounters.length) {
      p("### Fights"); p();
      p("Difficulty is the app's rating for four heroes at the fight's level. *Simulated* is how 60 simulated four-hero parties fared: how often they won, and how much of their health it cost.");
      p();
      p("| Fight | Foes | Difficulty | Simulated | Treasure |"); p("|---|---|---|---|---|");
      for (const e of ch.encounters) {
        const lvl = Math.max(1, ...(e.foes.some((f) => f.member) ? e.foes.filter((f) => f.member) : e.foes).map((f) => f.level));
        const rate = ratePlanEncounter(b, e, lvl);
        const s = sim.get(e.name);
        const foes = e.foes.map((f) => `${f.count > 1 ? `${f.count} × ` : ""}${f.member ?? f.name} (level ${f.level}${f.grade && f.grade !== "normal" ? `, ${f.grade}` : ""})`).join(", ");
        const loot = e.foes.flatMap((f) => (f.drops ?? []).map((d) => `${d.name}${d.loot ? ` (${d.loot.quality})` : ""}`)).join(", ");
        p(`| ${e.name} | ${foes} | ${DIFF[rate.difficulty]} | ${s ? `${s.win} won, ${s.cost} health` : "—"} | ${loot || "random loot"} |`);
      }
      p();
      for (const e of ch.encounters) {
        p(`#### ${e.name}`); p();
        const mapId = art?.encounterMaps[e.id];
        const pic = mapId ? planPic(plan, "maps", mapId) : null;
        if (pic) { p(`![Battle map: ${art?.maps.find((m) => m.id === mapId)?.title}](${pic})`); p(); }
        if (art?.readAloud[e.id]) { p(`> **Read aloud:** *${art.readAloud[e.id]}*`); p(); }
        p(e.notes); p();
        for (const f of e.foes) for (const x of f.features ?? []) {
          const dc = planEncounterGroups(b, { ...e, foes: [f] })[0].def.dc;
          p(`- **${f.name ?? f.member}: ${x.name}.** ${x.text.replace(/\{DC\}/g, String(dc))}`);
        }
        if (e.foes.some((f) => f.features?.length)) p();
        if (pic) { p("*In the app:* the battle map is a saved setup (Map, *Saved setups*): start it and the foes wait on the GM layer, in the turn order, until you reveal them."); p(); }
      }
    }
    p("### How the chapter ends"); p(); p(ch.ending); p();
  }
  p("## After the campaign"); p(); p(plan.sequel); p();
  p("## Appendix: named treasure"); p();
  p("| Item | Quality | Found | What it does |"); p("|---|---|---|---|");
  for (const ch of plan.chapters) for (const e of ch.encounters) for (const f of e.foes) for (const d of f.drops ?? []) {
    const l = d.loot;
    const stats = [l?.weapon ? `+${l.weapon} weapon` : "", l?.ac ? `+${l.ac} AC` : "", ...Object.entries(l?.scores ?? {}).map(([k, v]) => `+${v} ${k.toUpperCase()}`), l?.spell ? `+${l.spell} spell damage` : "", l?.text ?? ""].filter(Boolean).join("; ");
    p(`| ${d.name} | ${l?.quality ?? "common"} | ${e.name} (${f.member ?? f.name}) | ${stats} |`);
  }
  p();
  return L.join("\n");
}

// ----------------------------------------------------------------- write it
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop()!)) {
  // npx tsx campaign-guide.mts [plan id]: one plan, or every plan.
  for (const plan of PLANS.filter((x) => !process.argv[2] || x.id === process.argv[2])) {
  const name = slug(plan.title);
  const portraits = join(ROOT, "app", "data", "campaigns", plan.id, "portraits");
  mkdirSync(join(ROOT, "campaigns"), { recursive: true });
  // The Markdown guide (for the repo): portraits by relative path.
  const md = guideMarkdown(plan, (id) => (existsSync(join(portraits, `${id}.webp`)) ? `../app/data/campaigns/${plan.id}/portraits/${id}.webp` : null));
  writeFileSync(join(ROOT, "campaigns", `${name}.md`), md);
  // The printable guide: portraits inlined, the rulebook's styles, printed to PDF by Chromium.
  const html = guideMarkdown(plan, (id) => { const f = join(portraits, `${id}.webp`); return existsSync(f) ? `data:image/webp;base64,${readFileSync(f).toString("base64")}` : null; });
  const css = readFileSync(join(HERE, "book.css"), "utf8");
  const page = `<!doctype html><html><head><meta charset="utf-8"><title>${plan.title}</title><style>${css}
    .guide img { float: right; clear: right; width: 30mm; height: 30mm; object-fit: cover; border-radius: 4px; margin: 1mm 0 2mm 4mm; border: 1px solid #8a6b3e; }
    .guide h3 { clear: both; } .guide table { font-size: 8.5pt; clear: both; }</style></head><body class="guide"><main>${marked.parse(html)}</main></body></html>`;
  mkdirSync(join(HERE, "dist"), { recursive: true });
  writeFileSync(join(HERE, "dist", `${name}.html`), page);
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const pg = await browser.newPage();
  await pg.setContent(page, { waitUntil: "load" });
  await pg.pdf({ path: join(HERE, "dist", `${name}.pdf`), format: "Letter", printBackground: true, margin: { top: "16mm", bottom: "16mm", left: "16mm", right: "16mm" } });
  await browser.close();
  writeFileSync(join(HERE, "dist", `${name}-page.html`), guidePage(plan, html));
  console.log(`wrote campaigns/${name}.md and tools/book/dist/${name}.pdf (+ ${name}-page.html)`);
  }
}

/** The published page: the guide with its road map on top, portraits inlined, every table scrollable on a phone. */
export function guidePage(plan: CampaignPlan, md: string): string {
  const sim = simResults(plan);
  const route = plan.chapters.map((ch) => ({
    t: ch.title.replace(/^(Chapter \d+|Interlude): /, ""), k: ch.title.split(":")[0], lv: ch.levels.split(" (")[0],
    q: ch.story.length + ch.library.length, n: ch.npcs.length,
    f: ch.encounters.map((e) => ({ name: e.name, cost: Number((sim.get(e.name)?.cost ?? "0").replace("%", "")), win: sim.get(e.name)?.win ?? "" })),
  }));
  let body = marked.parse(md) as string;
  body = body.replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, "</table></div>");
  body = body.replace(/<h1>.*?<\/h1>\s*<p><em>.*?<\/em><\/p>\s*<p>.*?<\/p>/s, ""); // the header below replaces the title block
  const toc = plan.chapters.map((c) => `<a href="#${slug(c.title)}">${c.title.split(":")[0]}</a>`).join("");
  body = body.replace(/<h2>(.*?)<\/h2>/g, (_m, t) => `<h2 id="${slug(t.replace(/<[^>]+>/g, ""))}">${t}</h2>`);
  // The Horde's campaigns wear Orgrimmar's colours: blood red and iron, with fel green for the cult.
  const horde = plan.chapters.some((ch) => ch.story.some((q) => questSide(q) === "Horde"));
  const palette = (html: string) => (horde ? html
    .replace("--blue:light-dark(#1d3a8a,#2c4fb0)", "--blue:light-dark(#8a1c12,#e0574d)")
    .replace("--band:light-dark(#18306f,#141f45)", "--band:light-dark(#3a0f0b,#1e0807)")
    .replace("--red:light-dark(#b3241b,#e0574d)", "--red:light-dark(#3f7d24,#6fc24a)") : html);
  return palette(`<title>${plan.title}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=Alegreya:ital,wght@0,400;0,600;0,700;1,400&family=Alegreya+Sans:wght@400;600&display=swap" rel="stylesheet">
<style>
/* VOICE everyday: a DM's adventure book, read and run from
   IDEA a printed adventure module from Stormwind's world: royal blue and gold, Defias red for danger
   PICTURE the road from Northshire to the Deadmines: five stations, each fight's simulated cost rising to the finale
   COLOUR ground paper white, ink near-black; Stormwind blue band, gold rules, Defias red for danger
   TYPE Cinzel (carved capitals, display) + Alegreya (book text) + Alegreya Sans (tables)
   LAYOUT laptop: blue band with title left, verdict and stats right, road map full width beneath; phone: stacked, road turns vertical */
:root{color-scheme:light dark;--bg:light-dark(#fbf9f4,#12141c);--ink:light-dark(#1c1a17,#ece6da);--mute:light-dark(#5d564b,#a9a294);--blue:light-dark(#1d3a8a,#2c4fb0);--band:light-dark(#18306f,#141f45);--gold:light-dark(#b8862a,#d9a841);--red:light-dark(#b3241b,#e0574d);--line:light-dark(#e3dccd,#2c3040);--zebra:light-dark(#f4efe4,#1a1d28)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 Alegreya,Georgia,serif;overflow-x:clip}
.band{padding-block:clamp(28px,4vw,56px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.top{background:var(--band);color:#f4ecd8;margin-top:calc(-1*env(safe-area-inset-top,0px));padding-top:calc(env(safe-area-inset-top,0px) + 2.5rem);border-bottom:4px solid var(--gold)}
.top .in{max-width:1240px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:28px 48px;align-items:end}
.top h1{font:800 clamp(34px,5vw,56px)/1.05 Cinzel,serif;letter-spacing:-.01em;margin:0 0 10px;color:#fff}
.top .tag{font-size:19px;font-style:italic;color:#e6d6ae;margin:0}
.top .verdict{font-size:17px;margin:0;color:#f4ecd8}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:16px}
.stats div{border-top:2px solid var(--gold);padding-top:6px}.stats b{display:block;font:700 28px/1.1 Cinzel,serif;color:#fff;white-space:nowrap}.stats span{font:14px "Alegreya Sans",sans-serif;color:#d9cba8}
.road{max-width:1240px;margin:28px auto 0;position:relative;min-height:300px}
.road svg{position:absolute;inset:0;width:100%;height:100%}
.road svg text{font-family:"Alegreya Sans",sans-serif;font-size:14px;paint-order:stroke;stroke:var(--band);stroke-width:4px}
nav.toc{max-width:1240px;margin:0 auto;display:flex;flex-wrap:wrap;gap:6px 18px;font:600 15px "Alegreya Sans",sans-serif}
nav.toc a{color:var(--blue);text-decoration:none;border-bottom:2px solid var(--gold)}
main{max-width:1240px;margin:0 auto}
main>*{max-width:760px}main>.scroll{max-width:none}
h2{font:700 clamp(26px,3vw,34px)/1.15 Cinzel,serif;color:var(--blue);margin:2.2em 0 .4em;padding-top:.5em;border-top:3px solid var(--gold);max-width:none}
h3{font:700 21px/1.25 Cinzel,serif;margin:1.6em 0 .4em;color:var(--ink)}
h4{font:700 19px/1.3 Alegreya,serif;margin:1.4em 0 .1em;clear:right}
main img{float:right;width:132px;height:132px;object-fit:cover;border-radius:6px;border:2px solid var(--gold);margin:.3em 0 .6em 18px}
blockquote{margin:1em 0;padding:12px 18px;border-left:4px solid var(--red);background:var(--zebra);font-style:italic}
main img[alt^="Battle map"]{float:none;display:block;width:100%;height:auto;max-width:760px;border-radius:8px;margin:.6em 0}
main img[alt^="Handout:"]{float:right;width:min(320px,45%);height:auto;border-radius:6px}
blockquote p{margin:.3em 0}
.scroll{overflow-x:auto;margin:1em 0;clear:both}
table{border-collapse:collapse;width:100%;font:15px/1.4 "Alegreya Sans",sans-serif}
th{text-align:left;border-bottom:2px solid var(--red);padding:8px 10px;white-space:nowrap}
td{border-bottom:1px solid var(--line);padding:8px 10px;vertical-align:top}
tr:nth-child(even) td{background:var(--zebra)}
ul,ol{padding-left:1.3em}li{margin:.25em 0}
strong{font-weight:700}
.foot{max-width:1240px;margin:3em auto 0;color:var(--mute);font:14px "Alegreya Sans",sans-serif;border-top:1px solid var(--line);padding-top:12px}
.stats b{font-size:clamp(22px,3vw,28px)}
@media(max-width:820px){.top .in{grid-template-columns:minmax(0,1fr)}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.road{min-height:560px}main img{width:96px;height:96px}}
@media(max-width:600px){table{font-size:13px}th,td{padding:6px 5px}}
</style>
<header class="band top">
  <div class="in">
    <div><h1>${plan.title}</h1><p class="tag">${plan.tagline}</p></div>
    <div><p class="verdict">A complete adventure for four heroes, levels ${plan.levels}: from Northshire Abbey to VanCleef's hidden warship, ready to load into the companion app.</p>
      <div class="stats"><div><b>${plan.chapters.length}</b><span>chapters</span></div><div><b>${route.reduce((a, r) => a + r.q, 0)}</b><span>quests</span></div><div><b>${route.reduce((a, r) => a + r.n, 0)}</b><span>NPCs</span></div><div><b>${route.reduce((a, r) => a + r.f.length, 0)}</b><span>planned fights</span></div></div>
    </div>
  </div>
  <div class="road" id="road" role="img" aria-label="The road from Northshire to the Deadmines: five chapters, with each fight's simulated cost to the party rising to the VanCleef finale"></div>
</header>
<div class="band" style="padding-block:18px 0"><nav class="toc">${toc}<a href="#appendix-named-treasure">Treasure</a></nav></div>
<main class="band" style="padding-top:8px">${body}</main>
<div class="band" style="padding-top:0"><p class="foot">Generated from the campaign plan the app loads (app/rules/src/plans/defias.ts). Fight results: tools/sim/campaign_check.py, 60 simulated four-hero parties per fight.</p></div>
<script>
{
  const R = ${JSON.stringify(route)};
  const el = document.getElementById("road");
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight, vertical = W < 640;
    const gold = getComputedStyle(document.documentElement).getPropertyValue("--gold").trim() || "#d9a841";
    let s = "";
    if (!vertical) {
      const pad = Math.min(110, W * 0.09), y = H - 92, step = (W - 2 * pad) / (R.length - 1), top = 30, maxH = y - top - 34;
      s += '<path d="M' + pad + ' ' + y + R.map((_, i) => ' L' + (pad + i * step) + ' ' + y).join("") + '" stroke="' + gold + '" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round" fill="none"/>';
      R.forEach((r, i) => {
        const x = pad + i * step, n = Math.max(1, r.f.length), bw = Math.min(14, (step * 0.62) / n);
        r.f.forEach((f, j) => {
          const h = Math.max(3, (f.cost / 50) * maxH), bx = x - (n * bw) / 2 + j * bw;
          const finale = f.cost >= 35;
          s += '<rect x="' + (bx + 1) + '" y="' + (y - 18 - h) + '" width="' + (bw - 2) + '" height="' + h + '" rx="2" fill="' + (finale ? "#e0574d" : "#9fb3ea") + '"><title>' + f.name + ": " + f.cost + "% of the party's health, " + f.win + ' won</title></rect>';
        });
        s += '<circle cx="' + x + '" cy="' + y + '" r="11" fill="' + gold + '"/><circle cx="' + x + '" cy="' + y + '" r="5" fill="#18306f"/>';
        s += '<text x="' + x + '" y="' + (y + 32) + '" text-anchor="middle" fill="#fff" font-weight="600">' + r.t + '</text>';
        s += '<text x="' + x + '" y="' + (y + 52) + '" text-anchor="middle" fill="#d9cba8">' + r.lv + ' · ' + r.q + ' quests</text>';
      });
      s += '<text x="' + pad + '" y="' + 18 + '" fill="#d9cba8">Each bar: one planned fight, by the share of the party' + "'" + 's health it costs (simulated). Red: the big ones.</text>';
    } else {
      const x = 34, top = 26, step = (H - top - 30) / (R.length - 1);
      s += '<path d="M' + x + ' ' + top + ' L' + x + ' ' + (top + step * (R.length - 1)) + '" stroke="' + gold + '" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>';
      R.forEach((r, i) => {
        const y = top + i * step;
        s += '<circle cx="' + x + '" cy="' + y + '" r="10" fill="' + gold + '"/>';
        s += '<text x="' + (x + 22) + '" y="' + (y - 4) + '" fill="#fff" font-weight="600">' + r.t + '</text>';
        s += '<text x="' + (x + 22) + '" y="' + (y + 15) + '" fill="#d9cba8">' + r.lv + ' · ' + r.q + ' quests</text>';
        r.f.forEach((f, j) => { const w = Math.max(3, (f.cost / 50) * (W - x - 40)); s += '<rect x="' + (x + 22) + '" y="' + (y + 24 + j * 7) + '" width="' + w + '" height="5" rx="2" fill="' + (f.cost >= 35 ? "#e0574d" : "#9fb3ea") + '"/>'; });
      });
    }
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '">' + s + "</svg>";
  };
  const ro = new ResizeObserver(draw); ro.observe(el);
}
</script>`);
}
