// Quick reference (players) and DM screen: short printable sheets that summarise the rulebook.
// Tables with numbers (the Monster Table, zones) come straight from app/data, which the exporter builds from the
// chapters, so they can't drift from the book.
//
//   node refs.mjs            -> dist/quick-reference.pdf, dist/dm-screen.pdf
//   node refs.mjs --print    -> white pages

import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const DIST = join(HERE, "dist");
const PRINT = process.argv.includes("--print");
const require = createRequire(import.meta.url);
const bestiary = JSON.parse(readFileSync(join(ROOT, "app/data/bestiary.json"), "utf8"));
const font = (f) => `file://${join(HERE, "node_modules/@fontsource", f)}`;
const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);

const css = (landscape, title) => `
@font-face { font-family: "Garamond"; src: url("${font("eb-garamond/files/eb-garamond-latin-400-normal.woff2")}"); font-weight: 400; }
@font-face { font-family: "Garamond"; src: url("${font("eb-garamond/files/eb-garamond-latin-400-italic.woff2")}"); font-weight: 400; font-style: italic; }
@font-face { font-family: "Garamond"; src: url("${font("eb-garamond/files/eb-garamond-latin-700-normal.woff2")}"); font-weight: 700; }
@font-face { font-family: "Cinzel"; src: url("${font("cinzel/files/cinzel-latin-700-normal.woff2")}"); font-weight: 700; }
@page { size: Letter ${landscape ? "landscape" : "portrait"}; margin: .42in .4in .45in; background: ${PRINT ? "#fff" : "#fbf5e6"};
  @bottom-center { content: "${title} · page " counter(page); font-family: "Cinzel"; font-size: 7pt; color: #7a5a2a; } }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: "Garamond", Georgia, serif; font-size: ${landscape ? 9.4 : 9.6}pt; line-height: 1.22; color: #22180e; }
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0 .18in; align-items: start; }
.grid .span2 { grid-column: span 2; }
.grid .span3 { grid-column: span 3; }
h1 { font-family: "Cinzel"; color: #7b1d12; font-size: 15pt; margin: 0 0 4px; border-bottom: 2px solid #c9a35a; padding-bottom: 2px; column-span: all; }
h1 small { font-family: "Garamond"; font-weight: 400; font-style: italic; font-size: 9pt; color: #6b5a45; margin-left: 8px; }
.cols { columns: ${landscape ? 3 : 3}; column-gap: .22in; }
.page { break-after: page; }
.page:last-child { break-after: auto; }
.box { break-inside: avoid; margin: 0 0 7px; }
h2 { font-family: "Cinzel"; font-size: 9pt; color: #fff; background: #7b1d12; margin: 0 0 3px; padding: 2px 6px; }
p { margin: 0 0 3px; }
ul { margin: 0 0 3px; padding-left: 12px; } li { margin: 0 0 1.5px; }
table { width: 100%; border-collapse: collapse; margin: 0 0 3px; }
th { text-align: left; font-weight: 700; border-bottom: 1px solid #7b1d12; padding: 1px 3px; }
td { padding: 1px 3px; vertical-align: top; }
tbody tr:nth-child(odd) td { background: rgba(201, 163, 90, .2); }
.num td, .num th { text-align: center; } .num td:first-child, .num th:first-child { text-align: left; }
.span { column-span: all; }
b { font-weight: 700; }
.muted { color: #6b5a45; font-style: italic; }
`;

const box = (title, body) => `<div class="box"><h2>${title}</h2>${body}</div>`;
const table = (head, rows, cls = "") => `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const CONDITIONS = [
  ["Blinded", "Can't see; fails sight checks. Its attacks have disadvantage; attacks against it have advantage."],
  ["Charmed", "Can't attack the charmer; the charmer has advantage on social checks with it."],
  ["Deafened", "Can't hear; fails hearing checks."],
  ["Exhaustion", "Each level: −2 to d20 tests and −5 ft speed. Level 6 is death. A long rest removes 1."],
  ["Frightened", "Disadvantage on checks and attacks while it can see the source; can't move closer to it."],
  ["Grappled", "Speed 0. Disadvantage on attacks against anyone but the grappler."],
  ["Incapacitated", "No actions, bonus actions or reactions; loses Concentration."],
  ["Invisible", "Can't be seen. Its attacks have advantage; attacks against it have disadvantage."],
  ["Paralyzed", "Incapacitated, speed 0, fails Str and Agi saves. Attacks against it have advantage; hits within 5 ft are crits."],
  ["Poisoned", "Disadvantage on attack rolls and ability checks."],
  ["Prone", "Crawl or spend half your speed to stand. Disadvantage on attacks; melee attacks against it have advantage, ranged disadvantage."],
  ["Restrained", "Speed 0. Disadvantage on attacks and Agi saves; attacks against it have advantage."],
  ["Stunned", "Incapacitated, fails Str and Agi saves; attacks against it have advantage."],
  ["Unconscious", "Incapacitated, prone, drops what it holds; attacks have advantage and hits within 5 ft are crits."],
  ["<b>Taunted</b>", "Disadvantage on attacks against anyone but the taunter; must move to stay in its reach. One taunter at a time."],
  ["<b>Locked Out</b>", "After an interrupt: can't cast spells of that school until the end of its next turn."],
];

// ------------------------------------------------------------------ player quick reference

function quickRef() {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Quick Reference</title><style>${css(false, "Heroes of Azeroth · Quick Reference")}</style></head><body>
<div class="page"><div class="cols">
<h1>Quick Reference <small>Heroes of Azeroth · for players</small></h1>
${box("Your turn", `<ul>
<li><b>Move</b> up to your speed, split around your action. On a grid: 5 ft a square; <b>diagonals 5, 10, 5, 10…</b> for the whole turn.</li>
<li><b>Areas spare allies:</b> no friendly fire. Area spells and abilities only affect the caster's foes (monsters too).</li>
<li><b>One action:</b> Attack, cast a spell, <b>Shoot</b> a wand, Dash, Disengage, Dodge, Help, Hide, Ready, Use an object.</li>
<li><b>One bonus action</b> if something gives you one (potions, many techniques).</li>
<li><b>One reaction</b> per round (opportunity attack, Kick, Pummel, Shield Block…).</li></ul>`)}
${box("Spell timing", `<ul>
<li><b>Slow Cast:</b> start it with your action and pay the cost; it goes off at the <b>start of your next turn</b>, if you kept Concentration and nobody interrupted it.</li>
<li><b>Channeled:</b> Concentration; use your action each later turn and pay again to keep going.</li>
<li><b>Cooldown:</b> can't use it again until after the end of your next turn.</li>
<li><b>Interrupts</b> (Pummel, Kick, Counterspell, Earth Shock): the spell fails, its cost is spent, and the caster is <b>Locked Out</b> of that school until the end of its next turn.</li></ul>`)}
${box("Resources", `<p><b>Mana</b> (casters)</p><ul>
<li><b>Five-second rule:</b> at the start of your turn, if you spent no Mana last turn, regain your Spirit modifier (min 1).</li>
<li><b>Drink</b> during a short rest (your tier or higher): all Mana back. No drink: half.</li>
<li>Long rest: all Mana. At 0: use a wand or a weapon.</li></ul>
<p><b>Rage</b> (warriors, bears)</p><ul>
<li>+1 when you roll initiative, +1 per weapon hit, +1 once on each other creature's turn when it damages you.</li>
<li>Drops to 0 when combat ends.</li></ul>
<p><b>Energy and Combo Points</b> (rogues, cats)</p><ul>
<li>Energy: max 10, +6 at the start of each turn; full when you roll initiative or out of combat.</li>
<li>Combo Points: max 5, on <b>one</b> creature; finishers spend them all. Lost when combat ends or the target dies or moves 60+ ft away.</li></ul>`)}
${box("Ranks", table(["", "Rank I", "Rank II", "Rank III"], [
  ["Spells (Mana)", "1–4", "5–10", "11–20"], ["Techniques (Rage, Energy)", "1–8", "9–14", "15–20"]], "num") + `<p>You can cast a lower rank of a spell for its lower cost (downranking).</p>`)}
${box("Combat extras", `<ul>
<li><b>Bloodied:</b> at half HP or fewer. The GM tells you when a monster is.</li>
<li><b>Critical range</b> never wider than <b>18–20</b>.</li>
<li><b>Weapon damage buffs</b> (Battle Shout, Blessing of Might, Trueshot Aura…) don't stack: only the largest each turn.</li>
<li><b>Minor resistance:</b> reduce that school's damage by your proficiency bonus, once per turn.</li>
<li><b>In combat</b> from initiative until no hostile creature is aware of you, or a minute passes without hostilities.</li></ul>`)}
${box("Damage schools", table(["School", "Covers"], [
  ["<b>Physical</b>", "Weapons, claws, falling (bludgeoning, piercing, slashing)"], ["<b>Arcane</b>", "Raw magic (5.5E force)"], ["<b>Fire</b>", "Flame, lava, fel fire"],
  ["<b>Frost</b>", "Ice and cold"], ["<b>Holy</b>", "The Light (radiant)"], ["<b>Nature</b>", "Lightning, poison, acid, thunder"], ["<b>Shadow</b>", "Death, curses, the mind (necrotic, psychic)"]]))}
${box("Resting", `<ul>
<li><b>Short rest, 10 minutes:</b> spend Hit Dice; food adds its bonus to the HP you recover; a drink refills Mana.</li>
<li><b>Long rest, 8 hours:</b> all HP, all Mana, half your Hit Dice back.</li>
<li><b>Rested</b> (optional): a long rest at an inn or capital gives 50% more XP from creatures for the next day.</li></ul>`)}
${box("Consumables", `<ul>
<li><b>Potion:</b> a bonus action; <b>one per combat</b> (Healthstones don't count).</li>
<li><b>Elixirs and flasks:</b> one active at a time. <b>Well Fed:</b> one at a time.</li>
<li><b>Weapon coatings:</b> one per weapon (stone, oil or poison).</li>
<li><b>Wands:</b> anyone with Mana can <b>Shoot</b> (an action, a ranged spell attack, no Mana).</li></ul>`)}
${box("Conditions", table(["", ""], CONDITIONS.map(([a, b]) => [a.startsWith("<") ? a : `<b>${a}</b>`, b])))}
${box("Bags and money", `<ul>
<li>Backpack: <b>16 slots</b>; up to <b>4 bags</b> add more. Goods stack <b>20 per slot</b>; each piece of gear takes a slot; equipped gear takes none.</li>
<li>Quivers and ammo pouches hold only arrows or bullets; herb and enchanting pouches hold only those materials.</li>
<li><b>100 copper = 1 silver; 100 silver = 1 gold.</b> Merchants buy at a quarter of the price.</li></ul>`)}
${box("Professions", table(["Rank", "Level", "Fee", "Tier, DC"], [
  ["Apprentice", "1st", "10c", "I, DC 10"], ["Journeyman", "5th", "5s", "II, DC 13"], ["Expert", "9th", "50s", "III, DC 16"], ["Artisan", "14th", "2g + quest", "IV, DC 19"]]) + `<ul>
<li><b>Practice marks:</b> succeed at your rank's tier to earn one (max 1 per profession per day). Five marks, the level and the fee: train the next rank.</li>
<li><b>Gathering</b> (herbs, ore, fish): once per long rest, or at each node the GM places. <b>Skinning:</b> once per fight.</li>
<li><b>Crafting gear:</b> one work session per long rest; three per downtime day.</li>
<li><b>Durability:</b> armor and weapons have 5 pips. A hit has a 15% chance to cost a worn piece a pip; a natural 1 costs your weapon one; dying costs every piece 2. At 0 it's broken: no bonuses, −1 AC or −1 to attack. Repair at an armorer or smith.</li>
<li><b>Take 10</b> on basic recipes at your rank when not rushed. ★ recipes are always rolled (DC +2).</li></ul>`)}
${box("Making a character (Chapter 2)", `<ol>
<li><b>Race</b> (Chapter 3): faction, ability increases, racial traits.</li>
<li><b>Class</b> (Chapter 4). Optional Classic restrictions limit some pairs.</li>
<li><b>Ability scores</b> (15, 14, 13, 12, 10, 8, or point buy), then racial increases.</li>
<li><b>Background</b> (Chapter 5): two skills, a tool or language, some gear.</li>
<li><b>Professions:</b> one primary at 1st level, a second at 3rd, plus Cooking, First Aid and Fishing.</li>
<li><b>Equipment</b> from your class and background.</li></ol>
<p><b>Abilities:</b> Strength, Agility (Dex), Stamina (Con), Intellect, Spirit (Wis), Presence (Cha).</p>`)}
${box("The classes", table(["Class", "Resource", "Main ability", "Armor"], [
  ["Warrior", "Rage", "Strength", "Heavy, shields"], ["Paladin", "Mana", "Str and Spirit", "Heavy, shields"], ["Hunter", "Mana", "Agility", "Medium"],
  ["Rogue", "Energy, Combo Points", "Agility", "Light"], ["Priest", "Mana", "Spirit", "Cloth"], ["Shaman", "Mana", "Spirit", "Medium, shields"],
  ["Mage", "Mana", "Intellect", "Cloth"], ["Warlock", "Mana", "Intellect", "Cloth"], ["Druid", "Mana; Rage or Energy in forms", "Spirit", "Light"]]) +
  `<p><b>Talents:</b> 1 point per level from 2nd (19 in all). Tiers open at 0, 3, 6, 9 and 12 points in a tree.</p>`)}
${box("Levels and the world", table(["Level", "Classic", "Prof.", "Where"], [
  ["1–3", "3–9", "+2", "Starting zones"], ["4–6", "12–18", "+2/+3", "Westfall, the Barrens, the Deadmines"], ["7–9", "21–27", "+3/+4", "Redridge, Stonetalon"],
  ["10–12", "30–36", "+4", "Scarlet Monastery, Arathi"], ["13–15", "39–45", "+5", "Stranglethorn, Zul'Farrak"], ["16–18", "48–54", "+5/+6", "Un'Goro, Blackrock Depths"],
  ["19–20", "57–60", "+6", "Molten Core, Onyxia"]]) + `<p>Mounts at 14th level (20g training + 10g mount).</p>`)}
</div></div>
</body></html>`;
}

// ------------------------------------------------------------------ DM screen

function dmScreen() {
  const L = bestiary.levels;
  const monsterRows = L.map((r) => [r.level, r.hp, r.ac, sign(r.attack), `${r.attacks} × ${r.damage}`, r.attacks * r.damage, sign(r.saves), r.dc, r.eliteHp, r.eliteAc, sign(r.eliteAttack), sign(r.eliteSaves), r.eliteDc]);
  const zones = bestiary.zones.map((z) => [`${z.levels[0]}–${z.levels[1]}`, z.name, z.locations.join(", ")]);
  const half = Math.ceil(zones.length / 2);
  const col = (...boxes) => `<div>${boxes.join("")}</div>`;
  const cond = (rows) => table(["", ""], rows.map(([a, b]) => [a.startsWith("<") ? a : `<b>${a}</b>`, b]));
  return `<!doctype html><html><head><meta charset="utf-8"><title>DM Screen</title><style>${css(true, "Heroes of Azeroth · DM Screen")}</style></head><body>
<div class="page">
<h1>Monsters and Encounters <small>DM screen · Chapters 9 and 10</small></h1>
<div class="grid">
<div class="span2">${box("The Monster Table (Chapter 9)", table(["Lvl", "HP", "AC", "Atk", "Attacks", "Turn", "Sv", "DC", "Elite HP", "AC", "Atk", "Sv", "DC"], monsterRows, "num") + `<p class="muted">Turn = attacks × damage. Elite columns: ×2 HP, +2 AC, attack, saves and DC.</p>`)}
${box("Grades", table(["Grade", "Changes"], [
  ["<b>Normal</b>", "The table. A fair solo fight at the same level."], ["<b>Elite</b>", "× 2 HP; +2 AC, attack, saves and DC"],
  ["<b>Rare elite</b>", "As Elite, × 1.5 damage, +1 attack, 1 Legendary Resistance, an Uncommon or better drop"], ["<b>Boss</b>", "See the Boss Template (panel 2)"]]))}</div>
${col(box("Encounter budget (Chapter 10)", `<p>Add up what each monster <b>counts as</b>; divide by the number of characters.</p>` + table(["Per character", "Difficulty", "A party of five loses"], [
  ["up to 1", "<b>Easy</b>", "about a tenth of its HP"], ["up to 1⅓", "<b>Medium</b>", "about a fifth"], ["up to 1⅔", "<b>Hard</b>", "about a third"],
  ["up to 1⅞", "<b>Deadly</b>", "about half; 1 fight in 6 goes badly"], ["over 2", "<i>Beyond</i>", "parties start losing"]]) +
  `<p>Party of three: 90%; of four: 95%. A dungeon <b>day</b>: three pulls and a boss, short rests between; about four Elites per pull for five (five is a hard pull).</p>`),
  box("What a monster counts as", table(["Role", "HP", "AC", "Counts"], [
  ["Brute", "+25%", "−1", "1.1"], ["Soldier", "−15%", "+2", "1"], ["Skirmisher", "−10%", "—", "1"], ["Archer", "−15%", "—", "1"], ["Caster", "−20%", "−1", "1.1"],
  ["Healer", "−15%", "—", "1"], ["Minion", "−50%", "−1", "½"], ["Leader", "+1 level", "+1", "1¼"], ["Rare", "Rare elite", "", "2½"]]) +
  `<p><b>Elite:</b> × 1½. <b>Each level above the party:</b> about +15% (below: −15%). Leaders: <b>Rally</b>, allies within 30 ft +1 to hit.</p>`))}
${col(box("Monster spells", `<p class="muted">All Slow Casts, interruptible (except Ward).</p>` + table(["Spell", "Effect"], [
  ["<b>Bolt</b>", "60 ft, one target, Agi save: 1½ × turn damage, half on a success"], ["<b>Blast</b>", "60 ft, 10-ft radius, Agi save: ¾ × turn damage, half on a success"],
  ["<b>Hex</b>", "60 ft, one target, Spirit save: ½ × turn damage and a condition until the end of its next turn"], ["<b>Heal</b>", "40 ft, an ally regains 1½ × turn damage; Cooldown"],
  ["<b>Ward</b>", "Bonus action, once per fight: an ally gains temp HP = turn damage"]])),
  box("Difficulty colors", table(["Color", "Monster level", "Meaning"], [
  ["Grey", "5+ below", "Trivial"], ["Green", "2–4 below", "Easy"], ["Yellow", "within 1", "Fair fight"], ["Orange", "2–3 above", "Dangerous alone"], ["Red", "4+ above", "Deadly alone"], ["Skull", "boss or 10+", "Bring a group"]])),
  box("Converting an SRD monster", `<ul><li><b>Level</b> ≈ 2 × CR + 1 (CR ¼ to 4); use that row.</li><li>Rescale damage dice to the row's average.</li><li>Recharge → once per short rest or Cooldown; big spells → Slow Casts.</li><li>Fiend → Demon, Dragon → Dragonkin, Construct → Mechanical; damage types → schools.</li></ul>`))}
</div></div>

<div class="page">
<h1>Running the Game <small>DM screen · Chapters 5, 6, 8 and 9</small></h1>
<div class="grid">
${col(box("Boss Template", `<ul>
<li><b>HP:</b> Elite HP × characters (min × 1.5). <b>AC, attack, saves, DC:</b> Elite +1.</li>
<li><b>Attacks:</b> one per character (min 2), each about 80% of an Elite attack.</li>
<li><b>Signature (every third turn):</b> Slow Cast area spell, Agi save, 1½ × one attack's damage (half on a success). Every other cast is <b>Unstoppable</b>.</li>
<li><b>Bloodied:</b> +1 attack per turn; a phase change: new ability, adds or terrain.</li>
<li><b>Enrage</b> at round 12: double damage.</li>
<li>Immune to Polymorph, Sap, Fear, Seduction; stuns end at the start of its next turn.</li>
<li>Optional: 1 Legendary Resistance per 5 character levels (raid bosses).</li></ul>`),
  box("Difficulty classes", table(["Task", "DC"], [["Very easy", "5"], ["Easy", "10"], ["Medium", "15"], ["Hard", "20"], ["Very hard", "25"], ["Nearly impossible", "30"]], "num")))}
${col(box("Professions", table(["Zone tier (levels)", "DC"], [["I (1–4)", "10"], ["II (5–8)", "13"], ["III (9–13)", "16"], ["IV (14–20)", "19"]], "num") + `<ul>
<li>★ recipes: DC +2, always rolled.</li>
<li><b>Gathering:</b> once per long rest in the wild, or at each node you place. Skinning: once per fight.</li>
<li><b>Crafting gear:</b> one session per long rest; <b>3 per downtime day</b>.</li>
<li><b>Durability</b> (the app rolls it): a hit 15% → one worn piece −1 pip (chest most often); natural 1 → weapon −1; death → all −2; acid, fire, traps: your call. Broken (0): no bonuses, −1 AC or attack.</li>
<li>Practice marks: max 1 per profession per day; 5 to train.</li></ul>`),
  box("Renown (Chapter 8)", table(["Renown Score", "Standing"], [["−10 or lower", "Hated"], ["−9 to −4", "Hostile"], ["−3 to −1", "Unfriendly"], ["0 to 2", "Neutral"], ["3 to 7", "Friendly"], ["8 to 15", "Honored"], ["16 to 25", "Revered"], ["26+", "Exalted"]], "num") +
  `<p>Each reputation mark adds 1. Start: own city 8, faction cities 3, the other faction −4; druid, shaman, mage orders 3. Honored: 10% discount. Each standing from Friendly gives the faction's perk.</p>`))}
${col(box("Loot per session", table(["Level", "Typical drops"], [
  ["1–2", "Grey and white items, coins"], ["3–5", "1 green per character every 1–2 sessions"], ["6–9", "Greens from quests; 1 blue per dungeon boss"],
  ["10–13", "1–2 greens per character; 1 blue per boss; ★ recipes"], ["14–19", "Blues from dungeons; occasional world-drop epic"], ["20", "Tier 0 from dungeons; epics from raids"]]) +
  `<p>Uncommon from 3rd, Rare from 6th, Epic from 14th. A quest offers 2–3 items (one per role) or coins.</p>`),
  box("Coins per character per session", table(["Levels", "Coins"], [["1–3", "20c"], ["4–6", "1s"], ["7–9", "5s"], ["10–13", "20s"], ["14–16", "50s"], ["17–20", "1g+"]], "num")))}
${col(box("Prices and services", table(["Item or service", "Cost"], [
  ["Riding + racial mount (14th)", "20g + 10g"], ["Epic riding + mount (20th)", "100g + 50g"], ["Flight, per leg", "5c–1s"], ["Repair, per pip", "2c common to 2s epic, × tier"],
  ["Talent reset", "1g, 5g, then 10g"], ["Merchants buy at", "¼ of the price"]])),
  box("Rests", `<ul><li><b>Short rest, 10 min:</b> Hit Dice; food adds HP; a drink refills Mana (half without).</li><li><b>Long rest, 8 h:</b> all HP and Mana, half Hit Dice.</li><li>Potions: one per combat. Elixirs, flasks, Well Fed: one at a time.</li></ul>`),
  box("Leveling", table(["Level", "Classic", "Where"], [["1–3", "3–9", "Starting zones"], ["4–6", "12–18", "Westfall, the Barrens"], ["7–9", "21–27", "Redridge, Stonetalon"], ["10–12", "30–36", "Scarlet Monastery, Arathi"], ["13–15", "39–45", "Stranglethorn, Zul'Farrak"], ["16–18", "48–54", "Un'Goro, Blackrock Depths"], ["19–20", "57–60", "Molten Core, Onyxia"]])))}
</div></div>

<div class="page">
<h1>Zones and Conditions <small>DM screen · Chapters 2 and 10</small></h1>
<div class="grid">
${col(box("Zones (1)", table(["Levels", "Zone", "Locations"], zones.slice(0, half))))}
${col(box("Zones (2)", table(["Levels", "Zone", "Locations"], zones.slice(half))))}
<div class="span2">${box("Conditions", cond(CONDITIONS))}</div>
</div></div>
</body></html>`;
}

async function print(html, out) {
  const { chromium } = require(require.resolve("playwright", { paths: [process.cwd(), HERE, "/opt/node22/lib/node_modules", "/usr/local/lib/node_modules", "/usr/lib/node_modules"] }));
  const htmlPath = out.replace(/\.pdf$/, ".html");
  writeFileSync(htmlPath, html);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`file://${htmlPath}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  await browser.close();
}

mkdirSync(DIST, { recursive: true });
const suffix = PRINT ? "-print" : "";
await print(quickRef(), join(DIST, `quick-reference${suffix}.pdf`));
await print(dmScreen(), join(DIST, `dm-screen${suffix}.pdf`));
console.log("wrote", join(DIST, `quick-reference${suffix}.pdf`), join(DIST, `dm-screen${suffix}.pdf`));
