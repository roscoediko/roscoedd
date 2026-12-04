// A whole run through a planned campaign in the real app: a party of four Alliance heroes plays "The Defias
// Brotherhood" from 1st to 10th level. For every chapter the DM starts it; the heroes take every quest the
// chapter posts, fill the objectives (real kills in the initiative tracker for kill quests, items in the bags
// for gather and craft quests, the rest ticked at the table), and turn them in, each taking the reward that suits
// their role; then the chapter's planned fights are loaded, won and looted (the loot window's own roll, shared
// round the table) and the heroes put on what fits, shop for potions, see the handouts and level up as the guide says.
// Fight balance is the simulator's job (tools/sim/campaign_check.py); this checks everything around the fights.
//
// Run from app/ (needs a web build):  npx tsx e2e/campaign-run.e2e.mjs
// Writes reports/campaigns/defias-brotherhood-run.md and prints PASS/FAIL per check.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFIAS, QUEST_LIBRARY, generateLoot, rosterMonster, formatMoney } from "../rules/src/index.ts";
import { data } from "../rules/test/fixtures.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const campaign = mkdtempSync(join(tmpdir(), "campaign-run-"));
const PORT = 3980 + Math.floor(Math.random() * 15);
const B = `http://localhost:${PORT}`;
const out = join(appDir, "..", "reports", "campaigns");
mkdirSync(join(out, "img"), { recursive: true });

const results = [];
let section = "";
const check = (name, ok, detail = "") => { results.push({ section, name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${section} › ${name}${!ok && detail ? `  (${detail})` : ""}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 4000) { const end = Date.now() + ms; for (;;) { try { const v = await fn(); if (v) return v; } catch {} if (Date.now() > end) return false; await wait(100); } }
const api = async (path, tok, method = "GET", body) => {
  const r = await fetch(B + "/api" + path, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
};

// ----------------------------------------------------------------- server
const server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(appDir, "server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaign }, stdio: "ignore", detached: true });
// However the run ends (even a crash), its server goes with it.
const stop = () => { try { process.kill(-server.pid); } catch { /* already gone */ } };
process.on("exit", stop);
process.on("uncaughtException", (e) => { console.error(e); stop(); process.exit(1); });
process.on("unhandledRejection", (e) => { console.error(e); stop(); process.exit(1); });
if (!(await until(async () => (await fetch(B)).ok, 25000))) throw new Error("server didn't start");

// ----------------------------------------------------------------- the party
const dm = (await api("/register", null, "POST", { name: "DM", pin: "1111" })).token;
const PARTY = [
  { player: "Ana", pin: "2001", role: "tank", name: "Bram Ironsworn", race: "human", classId: "warrior", weapon: "longsword", scores: { str: 15, sta: 14, agi: 13, spi: 10, pre: 12, int: 8 }, primary: "str", skills: ["Athletics", "Perception"] },
  { player: "Bo", pin: "2002", role: "healer", name: "Hilda Stonebrew", race: "dwarf", classId: "priest", scores: { spi: 15, sta: 14, int: 13, pre: 12, agi: 10, str: 8 }, primary: "spi", skills: ["Insight", "Religion"] },
  { player: "Cy", pin: "2003", role: "damage", name: "Pip Cogspark", race: "gnome", classId: "mage", scores: { int: 15, sta: 14, agi: 13, spi: 12, pre: 10, str: 8 }, primary: "int", skills: ["Arcana", "History"] },
  { player: "Di", pin: "2004", role: "damage", name: "Lyra Shadowleaf", race: "night-elf", classId: "rogue", scores: { agi: 15, sta: 14, str: 13, spi: 12, pre: 10, int: 8 }, primary: "agi", skills: ["Stealth", "Acrobatics"] },
];
const tok = {}, chars = {};
for (const p of PARTY) tok[p.player] = (await api("/register", null, "POST", { name: p.player, pin: p.pin })).token;

section = "Loading the campaign";
const made = await api("/campaigns", dm, "POST", { plan: DEFIAS.id });
check("the DM starts The Defias Brotherhood as a new campaign", made.status === 200);
for (const p of PARTY) {
  const r = await api("/characters", tok[p.player], "POST", { name: p.name, race: p.race, classId: p.classId, level: 1, background: "alliance-footman-horde-grunt", racialIncreases: {}, baseScores: p.scores, skills: p.skills, expertise: [], kit: "a", ...(p.weapon ? { weapon: p.weapon } : {}) });
  chars[p.player] = r.character;
  check(`${p.name} (${p.race} ${p.classId}) is made`, !!r.character, r.error);
}
await api("/party/roster", dm, "POST", { ids: PARTY.map((p) => chars[p.player].id) });
const npcs = (await api("/handouts", dm)).handouts.filter((h) => h.kind === "npc");
check("every NPC is ready, hidden, most with a painted portrait", npcs.length >= 19 && (await api("/handouts", tok.Ana)).handouts.length === 0, `${npcs.length} NPCs, ${npcs.filter((h) => h.image).length} with portraits`);

// ----------------------------------------------------------------- helpers
const getChar = async (p) => (await api(`/characters/${chars[p.player].id}`, tok[p.player])).character;
const act = (p, body) => api(`/characters/${chars[p.player].id}/action`, tok[p.player], "POST", body);
const ledger = Object.fromEntries(PARTY.map((p) => [p.player, { items: [], coins: 0, quests: 0, upgrades: [] }]));
const chapterLog = [];
const memberFor = (target, level) => {
  const t = target.toLowerCase();
  let best = null;
  for (const f of data.bestiary.families) for (const m of f.members) if (m.name.toLowerCase().includes(t)) {
    const fits = m.levels[0] <= level && level <= m.levels[1];
    if (!best || (fits && !best.fits)) best = { f, m, fits };
  }
  return best;
};
/** A fight in the initiative tracker: every monster in it is struck down (the kill credit is the app's own). */
async function fight(defs) {
  await api("/encounter", dm, "POST", { op: "end" });
  for (const p of PARTY) await act(p, { type: "startCombat", initiative: 10 + Math.floor(Math.random() * 10) });
  for (const { def, count } of defs) await api("/encounter", dm, "POST", { op: "addMonsters", def, count, hidden: false });
  const e = (await api("/encounter", dm)).encounter;
  const mons = e.entries.filter((x) => x.monster);
  for (const m of mons) await api("/encounter", dm, "POST", { op: "monster", key: m.key, damage: 9999 });
  const after = (await api("/encounter", dm)).encounter;
  await api("/encounter", dm, "POST", { op: "end" });
  return after.entries.filter((x) => x.monster);
}
/** The loot window: the app's own roll for these monsters, shared round the table. */
async function loot(monsters, label) {
  const pile = generateLoot(data, monsters.map((x) => ({ name: x.monster.name, level: x.monster.level, grade: x.monster.grade, type: x.monster.type, ...(x.monster.drops ? { drops: x.monster.drops } : {}) })), PARTY.length);
  const items = [], coins = [];
  pile.items.forEach((d, i) => {
    const p = PARTY[i % PARTY.length];
    const { id: _id, from: _f, ...item } = d;
    items.push({ characterId: chars[p.player].id, item });
    ledger[p.player].items.push({ name: d.name, quality: d.loot?.quality ?? "common", from: label });
  });
  const share = Math.floor(pile.coins / PARTY.length);
  for (const p of PARTY) { coins.push({ characterId: chars[p.player].id, amount: share }); ledger[p.player].coins += share; }
  await api("/loot/give", dm, "POST", { items, coins });
  return pile;
}
/** Put on anything that fills an empty slot or beats what's there (more bonus points). */
const points = (l) => (l?.weapon ?? 0) * 2 + (l?.ac ?? 0) * 2 + Object.values(l?.scores ?? {}).reduce((a, b) => a + b, 0) + (l?.spell ?? 0) + (l?.heal ?? 0);
async function equipUpgrades(p) {
  const c = await getChar(p);
  const worn = c.equipment.worn ?? {};
  for (const it of c.inventory.filter((i) => i.loot?.slot && ["uncommon", "rare", "epic"].includes(i.loot.quality))) {
    let slot = it.loot.slot;
    if (["mainHand", "offHand", "ranged", "shield", "chest"].includes(slot)) {
      // Weapons and armor only for who can use them well: the tank takes shields and mail, casters wands, the rogue blades.
      if (slot === "shield" && p.classId !== "warrior") continue;
      if (slot === "chest" && !(p.classId === "warrior" ? /mail|plate|scale|chain|banded|brigandine/i.test(it.name) : p.classId === "rogue" ? /leather|hide/i.test(it.name) : /robe/i.test(it.name))) continue;
      if (slot === "ranged" && !((p.classId === "mage" || p.classId === "priest") ? /wand/i.test(it.name) || it.ref?.startsWith("wand:") : false)) continue;
      if (slot === "mainHand" && !(p.classId === "rogue" ? /dagger|sword|rapier|blade|cutlass|scimitar/i.test(it.name) : p.classId === "warrior" ? /sword|axe|mace|hammer|blade|cutlass|scimitar|cudgel/i.test(it.name) : /staff|mace|wand/i.test(it.name))) continue;
      if (slot === "chest") slot = "armor";
    }
    const now = slot === "ring" ? (worn.ring && worn.ring2 ? worn.ring : undefined) : worn[slot === "armor" ? "chest" : slot];
    if (now && points(now.loot) >= points(it.loot)) continue;
    const r = await act(p, { type: "equip", uid: it.uid, ...(slot === "armor" ? {} : { slot }) });
    if (r.status === 200) ledger[p.player].upgrades.push(`${it.name} (${it.loot.quality})`);
  }
}

// ----------------------------------------------------------------- the chapters
const LEVEL_AFTER = { northshire: 2, goldshire: 4, stormwind: 4, westfall: 7, deadmines: 10 };
const story = DEFIAS.chapters.flatMap((c) => c.story);
const seedOf = (q) => QUEST_LIBRARY.find((s) => s.id === q.libraryId) ?? story.find((s) => s.id === q.libraryId);
const browser = await chromium.launch();
const dmPage = await (await browser.newContext({ viewport: { width: 1300, height: 900 } })).newPage();
const signIn = async (page, name, pin) => { await page.goto(B); const i = page.locator("input"); await i.nth(0).fill(name); await i.nth(1).fill(pin); await page.locator("button", { hasText: "Sign in" }).click(); await page.waitForSelector(".top .who", { state: "attached" }); };
await signIn(dmPage, "DM", "1111");
const anaPage = await (await browser.newContext({ viewport: { width: 1300, height: 900 } })).newPage();
await signIn(anaPage, "Ana", "2001");

for (const ch of DEFIAS.chapters) {
  section = ch.title;
  const before = Object.fromEntries(await Promise.all(PARTY.map(async (p) => [p.player, await getChar(p)])));
  if (ch.id === "northshire") {
    // The first chapter is started the way a DM would: the Start chapter button on the Campaign page.
    await dmPage.goto(B + "/#/campaign"); await wait(800);
    await dmPage.screenshot({ path: join(out, "img", "01-campaign-page.png"), fullPage: true });
    await dmPage.locator(".chapter", { hasText: ch.title }).locator("button", { hasText: "Start chapter" }).click();
    check("the DM starts chapter 1 from the Campaign page", await until(async () => (await api("/campaigns", dm)).plan.started.includes(ch.id)));
    check("its quests reach the players' boards", await until(async () => (await api("/quests", tok.Ana)).quests.length === ch.library.length + ch.story.length));
  } else {
    const start = await api(`/campaign/chapters/${ch.id}/start`, dm, "POST", {});
    check(`the chapter starts (${start.quests} quests posted, ${start.shops} shops open)`, start.quests === ch.library.length + ch.story.length, JSON.stringify(start));
  }
  // Show the chapter's handouts to everyone, and the NPCs as the party meets them.
  const hos = (await api("/handouts", dm)).handouts;
  for (const h of hos.filter((x) => ch.handouts.some((y) => y.title === x.title) || ch.npcs.some((n) => n.name === x.title)))
    await api(`/handouts/${h.id}/show`, dm, "POST", {});
  check("its handouts and NPCs are shown to the players", (await api("/handouts", tok.Ana)).handouts.length >= hos.filter((x) => ch.npcs.some((n) => n.name === x.title) || ch.handouts.some((y) => y.title === x.title)).length);
  if (ch.id === "goldshire") {
    // A player opens the handouts: Marshal Dughan's card, with his portrait.
    await anaPage.goto(`${B}/#/`); await wait(600);
    // The handouts the DM just showed pop up on her screen: she reads and closes them first.
    for (let i = 0; i < 12 && (await anaPage.locator(".overlay").count()); i++) {
      const close = anaPage.locator(".overlay button[aria-label=Close], .overlay button:has-text('Close'), .overlay button:has-text('✕')").first();
      if (await close.count()) await close.click().catch(() => {}); else await anaPage.keyboard.press("Escape");
      await wait(200);
    }
    await anaPage.locator(".handouts-btn").first().click();
    const dlg = anaPage.locator("[role=dialog][aria-label=Handouts]");
    await dlg.locator("button", { hasText: "People" }).click(); // the People-we've-met tab
    await dlg.locator("button", { hasText: "Marshal Dughan" }).first().click();
    const pic = anaPage.locator("img.npc-portrait");
    check("a player sees Marshal Dughan's card with his portrait", await until(async () => (await pic.count()) > 0 && (await pic.first().evaluate((i) => i.naturalWidth)) > 100));
    await anaPage.screenshot({ path: join(out, "img", "02-npc-card.png") });
  }

  // Quests: take everything available, fill it, turn it in; repeat while the chapter's chains open new steps.
  const doneHere = new Set();
  for (let round = 0; round < 8; round++) {
    const qs = (await api("/quests", dm)).quests.filter((q) => q.status === "posted" && seedOf(q));
    const now = Object.fromEntries(await Promise.all(PARTY.map(async (p) => [p.player, await getChar(p)])));
    // A quest is open while someone who can take it hasn't done it, and its chain's last step is done.
    const open = qs.filter((q) => {
      const takers = PARTY.filter((p) => !q.classes || q.classes.includes(p.classId));
      return !doneHere.has(q.id) && takers.length && takers.some((p) => now[p.player].quests?.[q.id]?.status !== "done")
        && (!q.requires || takers.every((p) => now[p.player].quests?.[q.requires]?.status === "done"));
    });
    if (!open.length) break;
    for (const q of open) {
      const takers = PARTY.filter((p) => !q.classes || q.classes.includes(p.classId));
      for (const p of takers) await api(`/characters/${chars[p.player].id}/quest`, tok[p.player], "POST", { op: "accept", questId: q.id });
      // Kill objectives: a real fight with that many of the creature.
      const kills = q.objectives.filter((o) => o.kind === "kill");
      if (kills.length) {
        const defs = kills.map((o) => { const b = memberFor(o.target, q.level); return { def: rosterMonster(data.bestiary, b.f, b.m, { level: Math.max(b.m.levels[0], Math.min(b.m.levels[1], q.level)), partySize: 4 }), count: o.need }; });
        const fallen = await fight(defs);
        await loot(fallen, q.title);
      }
      for (const p of takers) {
        // Gathered or crafted items: the hero brings them (a profession's work, or the market's).
        const gives = q.objectives.filter((o) => o.kind === "collect").map((o) => ({ characterId: chars[p.player].id, item: `${o.need} ${o.target}` }));
        if (gives.length) await api("/loot/give", dm, "POST", { items: gives });
        for (const o of q.objectives.filter((x) => x.kind === "other")) await api(`/characters/${chars[p.player].id}/quest`, tok[p.player], "POST", { op: "objective", questId: q.id, objectiveId: o.id, value: o.need });
        const choice = q.rewards.choice.length ? Math.min(q.rewards.choice.length - 1, { tank: 0, healer: 1, damage: 2 }[p.role]) : undefined;
        const r = await api(`/characters/${chars[p.player].id}/quest`, tok[p.player], "POST", { op: "turnIn", questId: q.id, choice });
        if (r.status === 200) {
          ledger[p.player].quests++;
          for (const it of [...q.rewards.items, ...(choice != null ? [q.rewards.choice[choice]] : [])]) ledger[p.player].items.push({ name: it.name, quality: it.loot?.quality ?? "common", from: `quest: ${q.title}` });
          ledger[p.player].coins += q.rewards.money;
        } else check(`${p.name} turns in ${q.title}`, false, r.error);
      }
      doneHere.add(q.id);
    }
  }
  // Class quests only count for classes in the party.
  const forParty = [...ch.library.map((id) => QUEST_LIBRARY.find((s) => s.id === id)), ...ch.story].filter((s) => !s.classes || PARTY.some((p) => s.classes.includes(p.classId))).length;
  check(`every quest the chapter posted for this party was completed (${doneHere.size} of ${forParty})`, doneHere.size === forParty);

  // The planned fights, with their treasure.
  const premades = (await api("/premades", dm)).premades.filter((x) => ch.encounters.some((e) => x.name.endsWith(e.name)));
  const treasure = [];
  for (const pm of premades) {
    await api("/encounter", dm, "POST", { op: "end" });
    await api("/encounter", dm, "POST", { op: "loadPremade", id: pm.id, hidden: false });
    const e = (await api("/encounter", dm)).encounter;
    for (const m of e.entries.filter((x) => x.monster)) await api("/encounter", dm, "POST", { op: "monster", key: m.key, damage: 9999 });
    const fallen = (await api("/encounter", dm)).encounter.entries.filter((x) => x.monster);
    const pile = await loot(fallen, pm.name);
    treasure.push(...pile.items.filter((i) => fallen.some((f) => f.monster.drops?.some((d) => d.name === i.name))).map((i) => i.name));
    await api("/encounter", dm, "POST", { op: "end" });
  }
  const named = ch.encounters.flatMap((e) => e.foes.flatMap((f) => (f.drops ?? []).map((d) => d.name)));
  check(`every boss dropped its named treasure (${named.length})`, named.every((n) => treasure.includes(n)), named.filter((n) => !treasure.includes(n)).join(", "));

  // Shopping, upgrades, and the levels the guide gives.
  for (const p of PARTY) {
    const shops = (await api("/shops", tok[p.player])).shops;
    const potion = shops.flatMap((s) => s.wares.map((w) => ({ s, w }))).find((x) => /Healing Potion/.test(x.w.name));
    if (potion) await act(p, { type: "buy", ref: potion.w.ref, shopId: potion.s.id, qty: 2 });
    await equipUpgrades(p);
  }
  const target = LEVEL_AFTER[ch.id];
  const now = (await getChar(PARTY[0])).level;
  for (let L = now; L < target; L++) {
    await api("/party/levelup", dm, "POST", {});
    for (const p of PARTY) {
      const r = await api(`/characters/${chars[p.player].id}/levelup`, tok[p.player], "POST", { asi: { [p.primary]: 2 } });
      if (r.status !== 200) await api(`/characters/${chars[p.player].id}/levelup`, tok[p.player], "POST", { asi: { sta: 2 } });
    }
  }
  const after = Object.fromEntries(await Promise.all(PARTY.map(async (p) => [p.player, await getChar(p)])));
  check(`everyone reaches level ${target}`, PARTY.every((p) => after[p.player].level === target), PARTY.map((p) => after[p.player].level).join(","));
  chapterLog.push({
    title: ch.title, quests: doneHere.size, fights: premades.length, treasure,
    party: PARTY.map((p) => ({
      name: p.name, level: after[p.player].level, coins: after[p.player].money - before[p.player].money,
      greens: after[p.player].inventory.filter((i) => i.loot?.quality === "uncommon").length + Object.values(after[p.player].equipment.worn ?? {}).filter((i) => i?.loot?.quality === "uncommon").length,
      blues: after[p.player].inventory.filter((i) => i.loot?.quality === "rare").length + Object.values(after[p.player].equipment.worn ?? {}).filter((i) => i?.loot?.quality === "rare").length,
      stormwind: after[p.player].renown?.stormwind ?? 0,
    })),
  });
  if (ch.id === "westfall") {
    await anaPage.goto(`${B}/#/c/${chars.Ana.id}/quests`); await wait(800);
    await anaPage.screenshot({ path: join(out, "img", "03-quest-log-westfall.png"), fullPage: true });
  }
}

// ----------------------------------------------------------------- the end
section = "The end of the campaign";
const finals = Object.fromEntries(await Promise.all(PARTY.map(async (p) => [p.player, await getChar(p)])));
const letterDone = (await api("/quests", tok.Ana)).quests.find((q) => q.title === "The Letter in VanCleef's Coat");
check("The Letter in VanCleef's Coat is turned in (the campaign's last quest)", finals.Ana.quests?.[letterDone?.id]?.status === "done");
check("everyone ends at 10th level", PARTY.every((p) => finals[p.player].level === 10));
for (const p of PARTY) {
  const f = finals[p.player];
  const worn = Object.values(f.equipment.worn ?? {}).filter(Boolean);
  check(`${p.name} wears at least 4 magic items by the end`, worn.filter((i) => ["uncommon", "rare", "epic"].includes(i.loot?.quality)).length >= 4, worn.map((i) => i.name).join(", "));
  check(`${p.name} is Honored or better with Stormwind`, (f.renown?.stormwind ?? 0) >= 8, String(f.renown?.stormwind));
}
check("VanCleef's Blade dropped", Object.values(ledger).some((l) => l.items.some((i) => i.name === "VanCleef's Blade")));
await anaPage.goto(`${B}/#/c/${chars.Ana.id}/inventory`); await wait(800);
await anaPage.screenshot({ path: join(out, "img", "04-bram-inventory-end.png"), fullPage: true });
await anaPage.goto(`${B}/#/c/${chars.Ana.id}/sheet`); await wait(600);
await anaPage.screenshot({ path: join(out, "img", "05-bram-sheet-end.png"), fullPage: true });
const people = (await api("/handouts", dm)).handouts.find((h) => h.title === "Edwin VanCleef");
if (people) { await api("/talking", dm, "POST", { id: people.id }).catch(() => {}); }

await browser.close();
try { process.kill(-server.pid); } catch { server.kill(); }
rmSync(campaign, { recursive: true, force: true });

// ----------------------------------------------------------------- the report
const q = (l, k) => l.items.filter((i) => i.quality === k).length;
const lines = [
  "# The Defias Brotherhood: a run through the campaign", "",
  "A party of four Alliance heroes played the whole campaign in the app, from 1st to 10th level: every quest each chapter posts, every planned fight, the loot window's own rolls shared round the table, shopping, upgrades and level ups. "
  + "Fights here are won outright (the app's systems are what's being tested); how hard each one is comes from the balance simulator, below.", "",
  `**${results.filter((r) => r.ok).length} of ${results.length} checks passed.**`, "",
  "## The party", "", "| Hero | Race and class | Role | Quests done | Coins earned | Items gained (green / blue) | Upgrades worn |", "|---|---|---|---|---|---|---|",
  ...PARTY.map((p) => { const l = ledger[p.player]; return `| ${p.name} | ${p.race} ${p.classId} | ${p.role} | ${l.quests} | ${formatMoney(l.coins)} | ${l.items.length} (${q(l, "uncommon")} / ${q(l, "rare")}) | ${l.upgrades.length} |`; }),
  "", "## Chapter by chapter", "",
  "| Chapter | Quests | Planned fights | Level after | Coins (each) | Greens held (each) | Blues held (each) | Stormwind renown |", "|---|---|---|---|---|---|---|---|",
  ...chapterLog.map((c) => `| ${c.title} | ${c.quests} | ${c.fights} | ${c.party[0].level} | ${c.party.map((x) => formatMoney(Math.max(0, x.coins))).join(" / ")} | ${c.party.map((x) => x.greens).join(" / ")} | ${c.party.map((x) => x.blues).join(" / ")} | ${c.party[0].stormwind} |`),
  "", "## Named treasure found", "",
  ...chapterLog.filter((c) => c.treasure.length).map((c) => `- **${c.title}:** ${c.treasure.join(", ")}`),
  "", "## What each hero wore at the end", "",
  ...PARTY.map((p) => `- **${p.name}:** ${Object.values(finals[p.player].equipment.worn ?? {}).filter(Boolean).map((i) => `${i.name}${i.loot ? ` (${i.loot.quality})` : ""}`).join(", ") || "starting gear"}`),
  "", "## Checks", "",
  ...results.map((r) => `- ${r.ok ? "✅" : "❌"} ${r.section} › ${r.name}${!r.ok && r.detail ? ` (${r.detail})` : ""}`),
  "", "## Screenshots", "", "![Campaign page](img/01-campaign-page.png)", "![An NPC card](img/02-npc-card.png)", "![Quest log in Westfall](img/03-quest-log-westfall.png)", "![Inventory at the end](img/04-bram-inventory-end.png)", "",
];
writeFileSync(join(out, "defias-brotherhood-run.md"), lines.join("\n"));
writeFileSync(join(out, "defias-brotherhood-run.json"), JSON.stringify({ results, ledger, chapterLog }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
