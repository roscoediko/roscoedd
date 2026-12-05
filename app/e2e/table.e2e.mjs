// End-to-end check of the table's safety net and extras: backups (download, put back, the daily copies),
// Need/Greed/Pass loot rolls, and the session recap. Run from app/ after npm run build: node e2e/table.e2e.mjs.
// Shots: reports/table/.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const shots = join(appDir, "..", "reports", "table");
mkdirSync(shots, { recursive: true });
const campaign = mkdtempSync(join(tmpdir(), "table-e2e-"));
const PORT = 3800 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;
const results = [];
let section = "";
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${section} › ${name}${!ok && detail ? `  (${detail})` : ""}`); };
async function part(name, fn) { section = name; console.log(`\n== ${name}`); try { await fn(); } catch (e) { check("ran without crashing", false, String(e.message ?? e).split("\n")[0]); } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 5000) { const end = Date.now() + ms; for (;;) { try { const v = await fn(); if (v) return v; } catch { /* again */ } if (Date.now() > end) return false; await wait(100); } }
const server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(appDir, "server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaign }, stdio: "ignore", detached: true });
const bail = () => { try { process.kill(-server.pid); } catch { /* gone */ } };
process.on("exit", bail);
if (!(await until(async () => (await fetch(B)).ok, 20000))) throw new Error("server didn't start");
const api = async (path, tok, method = "GET", body) => { const r = await fetch(B + "/api" + path, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };

const dm = await api("/register", undefined, "POST", { name: "Dungeon Master", pin: "1234" });
const players = [];
for (const [name, race, classId, inc] of [["Zuni", "troll", "hunter", { agi: 2, sta: 1 }], ["Garra", "orc", "warrior", { str: 2, sta: 1 }], ["Moonhoof", "tauren", "druid", { spi: 2, sta: 1 }]]) {
  const acc = await api("/register", undefined, "POST", { name, pin: "1234" });
  const data = players.length ? undefined : await api("/data");
  const bg = (data ?? players[0].data).backgrounds[0].id;
  const { character } = await api("/characters", acc.token, "POST", {
    name: `${name} the Bold`, race, classId, level: 3, background: bg,
    baseScores: { str: 14, agi: 14, sta: 14, int: 10, spi: 12, pre: 8 }, racialIncreases: inc, kit: "a",
  });
  players.push({ name, token: acc.token, hero: character, data: data ?? players[0].data });
}
const errors = [];
const browser = await chromium.launch();
async function page(token) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript((t) => localStorage.setItem("azeroth.token", t), token);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  return p;
}
const D = await page(dm.token);
const P = await Promise.all(players.map((x) => page(x.token)));

await part("Backups", async () => {
  await D.goto(`${B}/#/campaign`);
  const card = D.locator("section.card.backups");
  check("the Campaign page has Backups", await until(() => card.isVisible(), 8000));
  const [dl] = await Promise.all([D.waitForEvent("download"), card.locator("button", { hasText: "Download a backup" }).click()]);
  const file = join(campaign, "..", `table-e2e-backup-${PORT}.zip`);
  await dl.saveAs(file);
  check("Download a backup saves a zip named for today", /^heroes-of-azeroth-backup-\d{4}-\d{2}-\d{2}\.zip$/.test(dl.suggestedFilename()) && statSync(file).size > 1000, dl.suggestedFilename());
  const zipped = readFileSync(file);
  check("the zip holds the accounts and every character file", zipped.includes(Buffer.from("accounts.json")) && players.every((x) => zipped.includes(Buffer.from(`characters/${x.hero.id}.json`))));
  await D.screenshot({ path: join(shots, "01-backups.png") });
  // Something goes wrong: a hero is deleted.
  await api(`/characters/${players[0].hero.id}`, players[0].token, "DELETE");
  check("(the hero is gone)", !(await api("/characters", dm.token)).characters.some((c) => c.name === "Zuni the Bold"));
  await card.locator("input[aria-label='Backup file']").setInputFiles(file);
  check("putting it back reloads the page", await until(() => D.locator("section.card.backups").isVisible(), 10000));
  check("the deleted hero is back", (await api("/characters", dm.token)).characters.some((c) => c.name === "Zuni the Bold"));
  check("the DM is still signed in", (await api("/backups", dm.token)).status === 200);
  check("players are still signed in", (await api("/characters", players[0].token)).status === 200);
  await D.locator("summary", { hasText: "Copies kept on this laptop" }).click();
  check("a 'Before a restore' copy is kept to undo it", await until(() => D.locator(".backup-row", { hasText: "Before a restore" }).isVisible()));
  await D.screenshot({ path: join(shots, "02-backups-kept.png") });
  const bad = join(campaign, "..", `table-e2e-bad-${PORT}.zip`);
  require("node:fs").writeFileSync(bad, "hello");
  await D.locator("input[aria-label='Backup file']").setInputFiles(bad);
  check("a file that isn't a backup is refused with a clear message", await until(() => D.locator("section.card.backups p", { hasText: /isn't a zip|backup/ }).last().isVisible()));
  check("and nothing changed", (await api("/characters", dm.token)).characters.length === 3);
});

await part("Need / Greed / Pass", async () => {
  await D.goto(`${B}/#/battle`);
  await D.locator("button", { hasText: /^Loot$/ }).click();
  const dlg = D.locator(".dialog.loot");
  check("the DM's Loot window opens", await until(() => dlg.isVisible(), 8000));
  await dlg.locator("summary", { hasText: "Add an item" }).click();
  await dlg.locator("input[aria-label='Item name']").fill("Bracers of the Ox");
  await dlg.locator("input[aria-label='What it does']").fill("+1 Strength.");
  await dlg.locator("button", { hasText: "Add to the pile" }).click();
  const row = dlg.locator("ul.bags li", { hasText: "Bracers of the Ox" });
  await row.locator("button", { hasText: "Roll" }).click();
  check("the DM sees the party rolling", await until(() => row.locator("text=The party is rolling").isVisible()));
  for (const p of P) await p.goto(`${B}/#/`);
  const cards = P.map((p) => p.locator(".loot-roll[aria-label='Roll for Bracers of the Ox']"));
  check("it pops up for every player", (await Promise.all(cards.map((c) => until(() => c.isVisible(), 8000)))).every(Boolean));
  await P[0].screenshot({ path: join(shots, "03-need-greed-player.png") });
  await cards[0].locator("button", { hasText: /^Greed$/ }).click();
  check("a player who chose waits for the others", await until(() => cards[0].locator("text=You chose").isVisible()));
  check("the DM sees who chose what", await until(() => D.locator(".loot-roll li", { hasText: "Zuni the Bold: Greed" }).isVisible()));
  await D.screenshot({ path: join(shots, "04-need-greed-dm.png") });
  await cards[1].locator("button", { hasText: /^Need$/ }).click();
  await cards[2].locator("button", { hasText: /^Pass$/ }).click();
  const won = P[1].locator(".loot-roll.done", { hasText: "Garra the Bold wins Bracers of the Ox" });
  check("when everyone has chosen it rolls, and Need beats Greed", await until(() => won.isVisible(), 8000));
  check("every player sees the rolls", await until(() => P[2].locator(".loot-roll.done", { hasText: /Garra the Bold Need \d+ · Zuni the Bold Greed \d+ · Moonhoof the Bold passed/ }).isVisible()));
  const bags = async (i) => (await api(`/characters/${players[i].hero.id}`, players[i].token)).character.inventory.map((x) => x.name);
  check("the item is in the winner's bags, and no one else's", (await bags(1)).includes("Bracers of the Ox") && !(await bags(0)).includes("Bracers of the Ox"));
  check("it leaves the DM's loot pile", await until(async () => (await row.count()) === 0));
  await P[1].screenshot({ path: join(shots, "05-need-greed-won.png") });
  // The DM rolls it now for a player who's away from the table.
  await dlg.locator("input[aria-label='Item name']").fill("Spare Copper Ring");
  await dlg.locator("button", { hasText: "Add to the pile" }).click();
  await dlg.locator("ul.bags li", { hasText: "Spare Copper Ring" }).locator("button", { hasText: "Roll" }).click();
  await until(() => cards[0].page().locator(".loot-roll[aria-label='Roll for Spare Copper Ring']").isVisible(), 8000);
  await P[2].locator(".loot-roll[aria-label='Roll for Spare Copper Ring'] button", { hasText: /^Greed$/ }).click();
  await D.locator(".loot-roll[aria-label='Roll for Spare Copper Ring'] button", { hasText: "Roll now" }).click();
  check("Roll now: the ones who didn't choose pass, and it's rolled", await until(() => P[2].locator(".loot-roll.done", { hasText: "Moonhoof the Bold wins Spare Copper Ring" }).isVisible(), 8000));
  check("…into the winner's bags", (await bags(2)).includes("Spare Copper Ring"));
});

await part("Session recap", async () => {
  // A fight: two gnolls fall, one runs.
  const def = { name: "Gnoll Brute", level: 3, grade: "normal", type: "Humanoid", hp: 20, ac: 12, attacks: [], saves: 0, dc: 13, initBonus: 0, features: [] };
  await api("/encounter", dm.token, "POST", { op: "addMonsters", def, count: 3, hidden: false });
  const enc = (await api("/encounter", dm.token)).encounter;
  for (const x of enc.entries.filter((e) => e.monster).slice(0, 2)) await api("/encounter", dm.token, "POST", { op: "monster", key: x.key, hp: 0 });
  await api("/encounter", dm.token, "POST", { op: "end" });
  // The log is saved: a player who reloads still sees what happened.
  await P[0].reload();
  check("the table log survives a reload", await until(async () => (await P[0].locator("body").innerText()).includes("Need/Greed for Bracers of the Ox"), 8000));
  await D.keyboard.press("Escape").catch(() => {});
  await D.goto(`${B}/#/campaign`);
  const card = D.locator("section.card.recap");
  check("the Campaign page has Session recap", await until(() => card.isVisible(), 8000));
  await card.locator("button", { hasText: "Write this session's recap" }).click();
  const box = card.locator("textarea[aria-label='Recap text']");
  check("it drafts a recap from the log", await until(() => box.isVisible()));
  const draft = await box.inputValue();
  check("…with the fight", /Battles: 2 × Gnoll Brute\./.test(draft), draft);
  check("…the treasure won on rolls", /Garra the Bold won Bracers of the Ox on a roll/.test(draft) && /Moonhoof the Bold won Spare Copper Ring on a roll/.test(draft), draft);
  check("…and none of the dice noise", !/to hit|Round \d/.test(draft));
  await box.fill(draft + "\n\nOne gnoll fled east, toward the Crossroads.");
  await card.locator("input[aria-label='Recap title']").fill("Previously: Bracers and Gnolls");
  await D.screenshot({ path: join(shots, "06-recap-draft.png") });
  await card.locator("button", { hasText: "Save and show everyone" }).click();
  const shown = await Promise.all(P.map((p) => until(() => p.locator("text=Previously: Bracers and Gnolls").first().isVisible(), 8000)));
  check("Save and show everyone: it pops up for every player", shown.every(Boolean));
  check("…with the DM's own words", await until(async () => (await P[1].locator("body").innerText()).includes("One gnoll fled east")));
  await P[1].screenshot({ path: join(shots, "07-recap-player.png") });
  const dmView = D.locator(".dialog.handout[aria-label='Previously: Bracers and Gnolls']");
  check("the DM sees it as the players do", await until(() => dmView.isVisible(), 8000));
  await dmView.locator("button[aria-label='Close']").click();
  await card.locator("summary", { hasText: "The journal (1 recap)" }).click();
  check("it's kept in the journal", await until(() => card.locator(".recap-entry", { hasText: "Previously: Bracers and Gnolls" }).isVisible()));
  await card.locator("button", { hasText: "Write this session's recap" }).click();
  await until(() => box.isVisible());
  check("the next draft starts after the last recap", !(await box.inputValue()).includes("Gnoll Brute"));
  await card.locator("button", { hasText: "Cancel" }).click();
  await D.screenshot({ path: join(shots, "08-recap-journal.png") });
  // Players read it and close it.
  for (const p of P) { const x = p.locator(".dialog.handout button[aria-label='Close']"); if (await x.isVisible().catch(() => false)) await x.click(); }
  // …and can read it back any time in the Journal.
  await P[2].locator("a.nav-link", { hasText: "Journal" }).click();
  check("players can read every shown recap in the Journal", await until(() => P[2].locator(".journal-entry", { hasText: "Previously: Bracers and Gnolls" }).locator("text=One gnoll fled east").isVisible(), 8000));
  await P[2].screenshot({ path: join(shots, "13-journal.png") });
});

await part("Reputation rewards", async () => {
  // Garra is an orc: Honored with Orgrimmar from the start.
  const q = (await api("/shops", dm.token, "POST", { kind: "quartermaster" })).shop;
  await api("/shops", dm.token, "POST", { id: q.id, faction: "orgrimmar", name: "Orgrimmar Quartermaster" });
  await api(`/shops/${q.id}/open`, dm.token, "POST", { to: "all" });
  const G = P[1];
  await api(`/characters/${players[1].hero.id}`, dm.token, "PUT", { ...(await api(`/characters/${players[1].hero.id}`, dm.token)).character, money: 500000 });
  await G.goto(`${B}/#/c/${players[1].hero.id}/inventory`);
  await until(() => G.locator("select[aria-label='Shop']").isVisible(), 8000).then(async (has) => { if (has) await G.locator("select[aria-label='Shop']").selectOption({ label: "Orgrimmar Quartermaster" }); });
  check("the shop says where the hero stands, and the discount", await until(() => G.locator(".faction-note", { hasText: /Orgrimmar merchant: you're Honored \(8\), 10% off/ }).isVisible(), 8000));
  const groups = await G.locator("select:has(option:text('Honored rewards'))").first().locator("option").allInnerTexts();
  check("rewards are grouped by standing", ["Friendly rewards", "Honored rewards", "Revered rewards", "Exalted rewards"].every((g) => groups.includes(g)), groups.join());
  await G.locator("input[aria-label='Search the shop']").fill("Signet");
  const row = G.locator("table.shop tr", { hasText: "Warsong Signet" });
  check("the Honored piece shows its discounted price", await until(() => row.locator("s").isVisible()));
  await G.locator("input[aria-label='Search the shop']").fill("Kor'kron");
  check("a Revered piece says what it needs", await until(() => G.locator("table.shop tr", { hasText: "Kor'kron Gauntlets" }).locator(".ware-lock", { hasText: "Needs Revered with Orgrimmar (you're Honored)" }).isVisible()));
  await G.locator("input[aria-label='Search the shop']").fill("Signet");
  await row.locator("button", { hasText: "Buy" }).click();
  check("buying it puts the rare ring in the bags", await until(async () => (await api(`/characters/${players[1].hero.id}`, players[1].token)).character.inventory.some((i) => i.name === "Warsong Signet" && i.loot?.quality === "rare")));
  await G.screenshot({ path: join(shots, "09-quartermaster.png") });
  // A Stormwind merchant won't deal with the Horde.
  const sw = (await api("/shops", dm.token, "POST", { kind: "general" })).shop;
  await api("/shops", dm.token, "POST", { id: sw.id, faction: "stormwind", name: "Stormwind General Store" });
  await api(`/shops/${sw.id}/open`, dm.token, "POST", { to: "all" });
  await G.reload();
  await until(() => G.locator("select[aria-label='Shop']").isVisible(), 8000);
  await G.locator("select[aria-label='Shop']").selectOption({ label: "Stormwind General Store" });
  check("a hostile faction's shop won't trade", await until(() => G.locator(".faction-note", { hasText: "won't trade with you" }).isVisible()) && await until(async () => (await G.locator("table.shop .ware-lock", { hasText: "Stormwind won't trade with you (Hostile)" }).count()) > 0));
  await api(`/shops/${sw.id}/open`, dm.token, "POST", { to: null });
});

await part("Riding and mounts", async () => {
  const G = P[1], id = players[1].hero.id;
  const st = (await api("/shops", dm.token, "POST", { kind: "stable" })).shop;
  await api("/shops", dm.token, "POST", { id: st.id, name: "Ogunaro's Stable" });
  await api(`/shops/${st.id}/open`, dm.token, "POST", { to: "all" });
  await api(`/characters/${id}`, dm.token, "PUT", { ...(await api(`/characters/${id}`, dm.token)).character, level: 14, money: 400000 });
  await G.goto(`${B}/#/c/${id}/inventory`);
  await until(() => G.locator("select[aria-label='Shop']").isVisible(), 8000);
  await G.locator("select[aria-label='Shop']").selectOption({ label: "Ogunaro's Stable" });
  await G.locator("input[aria-label='Search the shop']").fill("Timber Wolf");
  check("a mount needs riding first", await until(() => G.locator("table.shop tr", { hasText: /^Timber Wolf/ }).first().locator(".ware-lock", { hasText: "Needs Apprentice Riding" }).isVisible()));
  await G.locator("input[aria-label='Search the shop']").fill("Apprentice Riding");
  await G.locator("table.shop tr", { hasText: "Apprentice Riding" }).locator("button", { hasText: "Buy" }).click();
  await G.locator("input[aria-label='Search the shop']").fill("Timber Wolf");
  const wolf = G.locator("table.shop tr", { hasText: "Timber Wolf" }).filter({ hasNotText: "Swift" });
  await until(() => wolf.locator("button", { hasText: "Buy" }).isVisible());
  await wolf.locator("button", { hasText: "Buy" }).click();
  await G.locator("input[aria-label='Search the shop']").fill("Kodo");
  check("another race's mount needs Exalted with its city", await until(() => G.locator("table.shop .ware-lock", { hasText: "Needs Exalted with Thunder Bluff" }).first().isVisible()));
  const c = (await api(`/characters/${id}`, players[1].token)).character;
  check("riding (20g) and a wolf (10g) are learned and bought", c.travel?.riding === 1 && c.travel?.mounts?.includes("timber-wolf") && c.money === 100000, JSON.stringify(c.travel) + c.money);
  await G.goto(`${B}/#/c/${id}/travel`);
  await G.locator("button", { hasText: "Ride your Timber Wolf" }).click();
  check("the Travel tab shows the hero riding at 60 ft", await until(() => G.locator(".travel", { hasText: "You're riding your Timber Wolf (60 ft)" }).isVisible()));
  await api(`/characters/${id}/action`, players[1].token, "POST", { type: "damage", amount: 2 });
  check("a hit knocks them off", await until(async () => !(await api(`/characters/${id}`, players[1].token)).character.state.mounted));
});

await part("Flight paths and the Hearthstone", async () => {
  const G = P[1], id = players[1].hero.id;
  await D.goto(`${B}/#/campaign`);
  const card = D.locator("section.card.party-travel");
  check("the DM has a 'Where is the party?' card", await until(() => card.isVisible(), 8000));
  await card.locator("select[aria-label='Where the party is']").selectOption("crossroads");
  check("arriving teaches the party that flight master", await until(async () => (await api(`/characters/${id}`, players[1].token)).character.travel?.flights?.includes("crossroads")));
  await G.goto(`${B}/#/c/${id}/travel`);
  check("players see where the party is", await until(() => G.locator(".travel", { hasText: "The party is at The Crossroads" }).isVisible(), 8000));
  const before = (await api(`/characters/${id}`, players[1].token)).character.money;
  await G.locator(".flight-list li", { hasText: "Orgrimmar" }).locator("button", { hasText: "Fly" }).click();
  check("flying to Orgrimmar costs 19c", await until(async () => (await api(`/characters/${id}`, players[1].token)).character.money === before - 19));
  await G.locator("button", { hasText: "Bind it to the inn at The Crossroads" }).click();
  check("the Hearthstone binds to the inn here", await until(() => G.locator(".travel", { hasText: "Bound to the inn at The Crossroads" }).isVisible()));
  await G.locator("button", { hasText: "Use Hearthstone" }).click();
  check("using it puts it on cooldown until a long rest", await until(() => G.locator(".travel .tag", { hasText: "cooling down" }).isVisible()));
  await G.screenshot({ path: join(shots, "10-travel.png"), fullPage: true });
  await card.locator("select[aria-label='Fly the party to']").selectOption("orgrimmar");
  for (const x of players) await api(`/characters/${x.hero.id}`, dm.token, "PUT", { ...(await api(`/characters/${x.hero.id}`, dm.token)).character, money: 5000 });
  await card.locator("button", { hasText: /^Fly/ }).click();
  check("the DM flies the party: the ones who know the way pay their fares", await until(() => card.locator("p", { hasText: /Flown: \d+ hero/ }).isVisible(), 8000));
  check("…and the party is now in Orgrimmar", (await api("/settings", dm.token)).location === "orgrimmar");
  await D.screenshot({ path: join(shots, "11-party-travel.png") });
});

await part("Your-turn alerts", async () => {
  const [Z, , M] = P;
  for (const p of [Z, M]) { await p.goto(`${B}/#/`); await p.evaluate(() => { window.__buzz = []; navigator.vibrate = (x) => { window.__buzz.push(x); return true; }; }); }
  await api(`/characters/${players[0].hero.id}/action`, players[0].token, "POST", { type: "startCombat", initiative: 20 });
  await api(`/characters/${players[2].hero.id}/action`, players[2].token, "POST", { type: "startCombat", initiative: 15 });
  await api("/encounter", dm.token, "POST", { op: "addMonster", name: "Gnoll Lookout", init: 10 });
  const enc = (await api("/encounter", dm.token)).encounter;
  check("(the fight is on, Zuni first)", enc.active && enc.entries[enc.turn]?.characterId === players[0].hero.id, JSON.stringify({ active: enc.active, turn: enc.turn }));
  const zb = Z.locator(".turn-alert.turn", { hasText: "Your turn, Zuni the Bold!" });
  check("it's Zuni's turn: a banner", await until(() => zb.isVisible(), 8000));
  check("…that lets clicks through to the map and sheet under it", (await zb.evaluate((el) => getComputedStyle(el).pointerEvents)) === "none");
  check("…the phone buzzes", (await Z.evaluate(() => window.__buzz.length)) > 0);
  check("…and the tab's title says so", /^⚔ Your turn!/.test(await Z.title()));
  check("Moonhoof is told they're up next", await until(() => M.locator(".turn-alert.next", { hasText: "Moonhoof the Bold" }).isVisible(), 8000));
  await Z.screenshot({ path: join(shots, "12-your-turn.png") });
  await api(`/characters/${players[0].hero.id}/action`, players[0].token, "POST", { type: "endTurn" });
  check("when Zuni ends their turn it's Moonhoof's", await until(() => M.locator(".turn-alert.turn", { hasText: "Your turn, Moonhoof the Bold!" }).isVisible(), 8000));
  check("…and Zuni's banner and title go back", await until(async () => !(await zb.isVisible()) && !/^⚔/.test(await Z.title())));
  check("Moonhoof's banner steps aside after a few seconds; the title still says it's their turn", await until(async () => (await M.locator(".turn-alert").count()) === 0, 11000) && /^⚔ Your turn!/.test(await M.title()));
  // A hidden monster acts next: players see no one's turn, so Moonhoof's "your turn" must not linger.
  const hiddenDef = { name: "Lurking Gnoll", level: 3, grade: "normal", type: "Humanoid", hp: 20, ac: 12, attacks: [], saves: 0, dc: 13, initBonus: 0, features: [] };
  await api("/encounter", dm.token, "POST", { op: "addMonsters", def: hiddenDef, count: 1, hidden: true });
  const lurk = (await api("/encounter", dm.token)).encounter.entries.find((e) => e.name.startsWith("Lurking Gnoll"));
  await api("/encounter", dm.token, "POST", { op: "setInit", key: lurk.key, init: 12 });
  await api(`/characters/${players[2].hero.id}/action`, players[2].token, "POST", { type: "endTurn" });
  check("when a hidden monster acts, the last player's 'your turn' goes away", await until(async () => !/^⚔/.test(await M.title()), 6000));
  await api("/encounter", dm.token, "POST", { op: "end" });
  check("ending the fight clears the alerts", await until(async () => (await M.locator(".turn-alert").count()) === 0));
});

await part("Session zero", async () => {
  await D.goto(`${B}/#/campaign`);
  const card = D.locator("section.card.session-zero");
  check("the Campaign page has the session-zero checklist", await until(() => card.isVisible(), 8000));
  check("it sees players have signed up and made heroes", await until(() => card.locator("li.done", { hasText: "Every player has made a hero" }).isVisible()) && await card.locator("li.done", { hasText: "Players have signed up" }).isVisible());
  const need = card.getByLabel("You've agreed what counts as Need");
  await need.check();
  await D.reload();
  check("ticking an item by hand sticks", await until(() => D.locator("section.card.session-zero").getByLabel("You've agreed what counts as Need").isChecked(), 8000));
  await D.locator("section.card.session-zero summary", { hasText: "Players and logins" }).click();
  await D.locator(`select[aria-label='Hand ${players[2].hero.name} to another player']`).selectOption({ label: "Zuni" });
  check("the DM can hand a hero to another player", await until(async () => (await api("/characters", players[0].token)).characters.some((c) => c.name === players[2].hero.name)));
  await api(`/characters/${players[2].hero.id}/owner`, dm.token, "POST", { accountId: (await api("/characters", players[2].token)).accounts?.find?.((a) => a.name === "Moonhoof")?.id ?? (await api("/characters", dm.token)).accounts.find((a) => a.name === "Moonhoof").id });
  await D.screenshot({ path: join(shots, "14-session-zero.png") });
  await D.locator("section.card.session-zero a", { hasText: "Join sheet" }).click();
  const sheet = D.locator(".join-sheet");
  check("the join sheet opens", await until(() => sheet.locator(".js-qr svg").isVisible(), 8000));
  const url = (await sheet.locator(".js-url").innerText()).trim();
  check("it shows an address players can reach (not localhost)", /^https?:\/\/(?!localhost)/.test(url), url);
  // Read the QR code back, the way a phone camera would.
  await D.addScriptTag({ path: process.env.JSQR ?? "" }).catch(() => {});
  const decoded = await D.evaluate(async () => {
    if (!window.jsQR) return "(no decoder)";
    const svg = document.querySelector(".js-qr svg").outerHTML;
    const img = new Image();
    img.src = "data:image/svg+xml;base64," + btoa(svg);
    await img.decode();
    const c = document.createElement("canvas"); c.width = c.height = 400;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0, 400, 400);
    return window.jsQR(g.getImageData(0, 0, 400, 400).data, 400, 400)?.data ?? "(unreadable)";
  });
  if (process.env.JSQR) check("the QR code scans to that address", decoded === url, `${decoded} vs ${url}`);
  else console.log("SKIP  Session zero › the QR code scans to that address (set JSQR to the path of jsQR.js to check it)");
  check("…and the table's rules are on it (durability as set)", /Gear durability:\s*on/.test(await sheet.innerText()));
  await D.emulateMedia({ media: "print" });
  check("printing hides the app around it", !(await D.locator(".top").isVisible()) && !(await D.locator(".print-actions").isVisible()));
  check("…and prints the sheet itself: QR code, address, steps and rules", await sheet.locator(".js-qr svg").isVisible() && await sheet.locator(".js-url").isVisible() && await sheet.locator(".js-steps").isVisible() && await sheet.locator(".js-rules").isVisible());
  await D.pdf({ path: join(shots, "join-sheet.pdf"), format: "A4", printBackground: true });
  await D.emulateMedia({ media: "screen" });
  await D.screenshot({ path: join(shots, "15-join-sheet.png"), fullPage: true });
});

await part("Combat speed-ups", async () => {
  await api("/encounter", dm.token, "POST", { op: "end" });
  await D.goto(`${B}/#/battle`);
  await D.locator("button", { hasText: "Everyone roll initiative" }).click();
  const call0 = P[0].locator(".init-call");
  check("Everyone roll initiative: a prompt on each player's phone", await until(() => call0.isVisible(), 8000) && await until(() => P[1].locator(".init-call").isVisible()));
  await call0.locator("button", { hasText: /^Roll$/ }).click();
  await P[0].locator("button", { hasText: "Roll for me" }).click();
  await P[0].locator("button", { hasText: "Done" }).click().catch(() => {});
  check("tapping Roll puts the hero in the turn order (and the prompt goes)", await until(async () => (await api("/encounter", dm.token)).encounter.entries.some((x) => x.characterId === players[0].hero.id), 8000) && await until(async () => !(await call0.isVisible())));
  await D.locator("button", { hasText: "Roll for the rest" }).click();
  check("Roll for the rest: everyone else joins too", await until(async () => players.every(async () => true) && (await api("/encounter", dm.token)).encounter.entries.filter((x) => x.characterId).length === 3, 8000));
  const gnoll = { name: "Gnoll Raider", level: 3, grade: "normal", type: "Humanoid", hp: 20, ac: 12, attacks: [{ name: "Spear", bonus: 4, damage: "1d8+2", reach: 5 }], saves: 0, dc: 13, initBonus: 0, features: [] };
  await api("/encounter", dm.token, "POST", { op: "addMonsters", def: gnoll, count: 3, hidden: false });
  await D.locator("label", { hasText: "Group identical monsters" }).locator("input").check();
  // Step to the gnolls' turn.
  for (let i = 0; i < 6; i++) { const e = (await api("/encounter", dm.token)).encounter; if (e.entries[e.turn]?.monster) break; await api("/encounter", dm.token, "POST", { op: "next" }); }
  check("grouped: the DM runs all three gnolls on one turn", await until(() => D.locator(".group-note", { hasText: "Gnoll Raider ×3" }).isVisible(), 8000) && (await D.locator(".battle-main .card", { hasText: "Gnoll Raider" }).count()) >= 3);
  await D.screenshot({ path: join(shots, "17-grouped-turn.png") });
  // Step to Zuni's turn: their sheet says what they can still do.
  for (let i = 0; i < 6; i++) { const e = (await api("/encounter", dm.token)).encounter; if (e.entries[e.turn]?.characterId === players[0].hero.id) break; await api("/encounter", dm.token, "POST", { op: "next" }); }
  await P[0].goto(`${B}/#/c/${players[0].hero.id}/combat`);
  const help = P[0].locator(".what-can-i-do");
  check("on their turn, 'What can I do?' is open with their move and options", await until(() => help.locator("details[open]").isVisible(), 8000) && /Move up to \d+ ft/.test(await help.innerText()) && /Attack: /.test(await help.innerText()));
  await P[0].screenshot({ path: join(shots, "18-what-can-i-do.png"), fullPage: true });
  await api("/encounter", dm.token, "POST", { op: "end" });
  check("when the fight ends, the old 'Roll initiative!' prompt is gone", await until(async () => (await P[1].locator(".init-call").count()) === 0 && (await P[2].locator(".init-call").count()) === 0, 6000));
});

await part("The free peoples: a goblin and a Skyborne", async () => {
  // Built through the real form, as a new player would.
  async function make(p, { name, race, cls, side, scores }) {
    await p.goto(`${B}/#/new`);
    await p.fill('input[placeholder="Character name"]', name);
    await p.locator(".chips button.chip", { has: p.locator("span", { hasText: new RegExp(`^${race}`) }) }).first().click();
    const picker = p.locator(".side-pick");
    const shown = await until(() => picker.isVisible(), 4000);
    if (side) await picker.locator("label", { hasText: side }).click();
    await p.locator(".chips button.chip", { hasText: new RegExp(`^${cls}`) }).first().click();
    for (const [ability, v] of Object.entries(scores)) await p.locator(".fields.six label", { hasText: ability }).locator("select").selectOption(String(v));
    const skills = p.locator("section.card", { has: p.locator("h3", { hasText: /^Skills/ }) }).locator("button.chip:not(.on)");
    for (let i = 0; i < 8 && !/#\/c\/[a-f0-9]+/.test(p.url()); i++) {
      await p.locator("button.primary", { hasText: "Create character" }).click();
      if (await until(() => /#\/c\/[a-f0-9]+/.test(p.url()), 1200)) break;
      const err = await p.locator("p.error").first().textContent().catch(() => "");
      if (/Expertise/i.test(err ?? "")) await p.locator("h4", { hasText: /^Expertise/ }).locator("xpath=following-sibling::div[contains(@class,'chips')][1]").locator("button.chip:not(.on)").first().click();
      else if (/skill/i.test(err ?? "")) await skills.first().click(); else { console.log("   form says:", err, "| summary:", (await p.locator(".summary").textContent().catch(() => "")).replace(/\s+/g, " ").slice(0, 200)); break; }
    }
    const id = p.url().match(/#\/c\/([a-f0-9]+)/)?.[1];
    return { shown, c: id ? (await api(`/characters/${id}`, dm.token)).character : null };
  }
  const standard = { Strength: 8, Agility: 15, Stamina: 13, Intellect: 14, Spirit: 12, Presence: 10 };
  const g = await make(P[0], { name: "Grizzle Sparkwrench", race: "Goblin", cls: "Rogue", side: "Alliance", scores: standard });
  check("choosing Goblin asks which side they're on", g.shown);
  check("a goblin rogue for the Alliance is made", g.c?.race === "goblin" && g.c?.faction === "Alliance", JSON.stringify(g.c && { race: g.c.race, faction: g.c.faction }));
  await P[0].goto(`${B}/#/c/${g.c.id}/inventory`);
  check("the goblin's backpack holds 20 (Pack Hobgoblin)", await until(() => P[0].locator(".bagtile", { hasText: "20 slots" }).isVisible(), 6000));
  // Best Deals on screen: a goblin sees 10% off at a plain shop, struck-through list price and all, and on bags.
  const cg = (await api("/shops", dm.token, "POST", { kind: "general" })).shop;
  await api("/shops", dm.token, "POST", { id: cg.id, name: "Cartel Goods" });
  await api(`/shops/${cg.id}/open`, dm.token, "POST", { to: "all" });
  await api(`/characters/${g.c.id}`, dm.token, "PUT", { ...(await api(`/characters/${g.c.id}`, dm.token)).character, money: 100000 });
  await P[0].goto(`${B}/#/c/${g.c.id}/inventory`);
  await until(() => P[0].locator("select[aria-label='Shop']").isVisible(), 8000);
  await P[0].locator("select[aria-label='Shop']").selectOption({ label: "Cartel Goods" });
  const ware = (await api("/shops", players[0].token)).shops.find((x) => x.id === cg.id).wares.filter((w) => !w.ref.startsWith("bag:")).sort((a, b) => b.price - a.price)[0];
  await P[0].locator("input[aria-label='Search the shop']").fill(ware.name);
  const priceCell = P[0].locator("table.shop tr", { hasText: ware.name }).first().locator("td.price");
  const want = (cp) => { const g = Math.floor(cp / 10000), s = Math.floor((cp % 10000) / 100), c = cp % 100; return [g && `${g}g`, s && `${s}s`, (c || (!g && !s)) && `${c}c`].filter(Boolean).join(" "); };
  check("a goblin sees the Cartel price (10% off, list price struck through)", await until(async () => { const t = await priceCell.innerText(); return t.includes(want(Math.round(ware.price * 0.9))) && (await priceCell.locator("s").count()) === 1; }, 6000), await priceCell.innerText().catch(() => ""));
  const before = (await api(`/characters/${g.c.id}`, dm.token)).character.money;
  await P[0].locator("table.shop tr", { hasText: ware.name }).first().locator("button", { hasText: "Buy" }).click();
  check("…and is charged exactly that", await until(async () => (await api(`/characters/${g.c.id}`, dm.token)).character.money === before - Math.round(ware.price * 0.9), 6000));
  await P[0].goto(`${B}/#/c/${g.c.id}/combat`);
  check("Rocket Jump and Rocket Barrage are on the sheet", await until(async () => /Rocket Jump/.test(await P[0].locator("body").innerText()) && /Rocket Barrage/.test(await P[0].locator("body").innerText()), 6000));
  await P[0].screenshot({ path: join(shots, "19-goblin.png") });
  const s = await make(P[1], { name: "Aelith Windcrest", race: "Skyborne", cls: "Mage", side: "Alliance", scores: { ...standard, Agility: 14, Intellect: 15 } });
  check("a Skyborne mage of the High Order (Alliance) is made", s.c?.race === "skyborne" && s.c?.faction === "Alliance");
  await P[1].goto(`${B}/#/c/${s.c.id}/combat`);
  check("Walk on Air and Read Ley Line are on the sheet (not the Windshapers' Skysight)", await until(async () => { const t = await P[1].locator("body").innerText(); return /Walk on Air/.test(t) && /Read Ley Line/.test(t) && !/Skysight/.test(t); }, 6000));
  await P[1].goto(`${B}/#/c/${s.c.id}/travel`);
  await P[1].locator("summary", { hasText: "Flight paths you know" }).click();
  check("the Skyborne arrive knowing Stormwind's flight master", await until(async () => /Stormwind/.test(await P[1].locator("details", { hasText: "Flight paths you know" }).innerText()), 6000));
  await P[1].screenshot({ path: join(shots, "20-skyborne.png"), fullPage: true });
});

await part("Tonight: the DM's prep page", async () => {
  await api("/campaigns", dm.token, "POST", { plan: "burning-blade" }); // a planned campaign (the table moves to it)
  await wait(3000); // every screen reloads into the new campaign
  await D.goto(`${B}/#/prep`);
  await D.reload();
  const head = D.locator(".prep-head");
  check("Tonight is in the DM's menu and opens on chapter 1", await until(() => head.locator("select[aria-label='Chapter']").isVisible(), 10000) && /Valley of Trials/.test(await head.locator("select[aria-label='Chapter'] option:checked").innerText()));
  check("the chapter's read-aloud is there", await until(() => D.locator(".read-aloud").first().isVisible()));
  const fights = D.locator(".prep-fight");
  check("its fights are listed, each ready on its map", await until(async () => (await fights.count()) >= 2 && (await fights.locator("button", { hasText: "Start on its map" }).count()) === (await fights.count()), 8000), `${await fights.count()} fights`);
  check("…with the people, handouts, shops and quests", await until(async () => await D.locator(".prep h3", { hasText: "People" }).isVisible() && await D.locator(".prep h3", { hasText: "Shops" }).isVisible() && await D.locator(".prep h3", { hasText: "Quests" }).isVisible(), 8000));
  await D.screenshot({ path: join(shots, "16-prep.png"), fullPage: true });
  await D.locator(".prep-head button", { hasText: "Start the session" }).click();
  check("Start the session begins the chapter: its quests are posted and its shops open", await until(async () => (await api("/quests", players[0].token)).quests?.length > 0 && (await api("/shops", players[0].token)).shops?.length > 0, 8000));
  await fights.first().locator("button", { hasText: "Start on its map" }).click();
  check("starting a fight opens its map with the monsters in the turn order, hidden", await until(() => D.url().includes("#/map"), 8000) && await until(async () => { const e = (await api("/encounter", dm.token)).encounter; return e.entries.some((x) => x.monster) && e.entries.filter((x) => x.monster).every((x) => x.monster.hidden); }, 8000));
});

await part("Stock battle maps", async () => {
  await D.goto(`${B}/#/map`);
  await until(() => D.locator("button", { hasText: /Maps/ }).first().isVisible(), 8000);
  await D.locator("button", { hasText: /Maps/ }).first().click();
  await D.locator("summary", { hasText: "Stock battle maps" }).click();
  const cards = D.locator(".map-card.stock");
  check("the DM sees all 25 stock maps, grouped, each with its picture", await until(async () => (await cards.count()) === 25, 6000) && (await D.locator(".stock-maps h4").count()) === 4, `${await cards.count()} cards`);
  const loaded = await until(() => D.evaluate(() => [...document.querySelectorAll(".map-card.stock img")].every((i) => { i.loading = "eager"; return i.complete && i.naturalWidth >= 1000; })), 15000);
  check("every thumbnail loads (1536 wide)", loaded);
  await D.screenshot({ path: join(shots, "21-stock-maps.png"), fullPage: true });
  const before = (await api("/vtt", dm.token)).vtt.scenes.length;
  await D.locator(".map-card.stock[data-stock='campsite-night'] button", { hasText: "Use this map" }).click();
  check("Use this map adds the campsite as a new map and opens it", await until(async () => { const v = (await api("/vtt", dm.token)).vtt; return v.scenes.length === before + 1 && v.scenes.some((x) => x.name === "Campsite at night" && x.image && x.grid.size === 64); }, 8000));
  check("…and the DM is now working on it, drawn with its picture", await until(async () => /Campsite at night/.test(await D.locator("select[aria-label=\"Map you're working on\"] option:checked").innerText()), 8000), await D.locator("select[aria-label=\"Map you're working on\"] option:checked").innerText());
  const camp = (await api("/vtt", dm.token)).vtt.scenes.find((x) => x.name === "Campsite at night");
  check("…the picture on the table is the campsite's", await until(() => D.evaluate((img) => [...document.querySelectorAll(".map-page img")].some((i) => i.src.includes(img) && i.naturalWidth === 1536), camp.image), 8000));
  await D.screenshot({ path: join(shots, "22-stock-campsite.png") });
});

await part("Props on the map", async () => {
  const sc = (await api("/vtt", dm.token, "POST", { op: "createScene", name: "Prop hall", cols: 16, rows: 12 })).scene.id;
  await api("/vtt", dm.token, "POST", { op: "activate", sceneId: sc });
  const sceneNow = async () => (await api("/vtt", dm.token)).vtt.scenes.find((x) => x.id === sc);
  await wait(1500);
  await D.goto(`${B}/#/map`);
  await D.reload();
  const lib = D.locator("button", { hasText: "🧰 Props" });
  await until(() => lib.isVisible(), 8000);
  await lib.click();
  const tiles = D.locator(".prop-tile");
  check("the prop library lists a few hundred props", await until(async () => (await tiles.count()) >= 300, 6000), `${await tiles.count()}`);
  await D.evaluate(() => document.querySelectorAll(".prop-tile img").forEach((i) => { i.loading = "eager"; }));
  check("every thumbnail loads", await until(() => D.evaluate(() => [...document.querySelectorAll(".prop-tile img")].every((i) => i.complete && i.naturalWidth > 100)), 30000));
  await D.screenshot({ path: join(shots, "23-prop-library.png") });
  const search = D.locator("input[aria-label='Search props']");
  await search.fill("door");
  check("searching narrows it (doors)", await until(async () => { const n = await tiles.count(); return n >= 10 && n < 40 && await D.locator(".prop-tile[data-prop='wooden-door']").isVisible(); }));

  await D.locator(".prop-tile[data-prop='wooden-door']").click();
  const door = async () => (await sceneNow()).tokens.find((t) => t.prop === "wooden-door");
  check("clicking places it in the middle of the screen, with a real door in the walls", await until(async () => { const t = await door(); const s = await sceneNow(); return t && s.walls.some((w) => w.id === t.wallId && w.door); }, 6000));
  const pic = D.locator(".prop-pic[data-prop='wooden-door']");
  check("…and selects it, with the turn and size handles", await until(() => pic.locator(".rotate-handle").isVisible()) && await pic.locator(".resize-handle").isVisible());
  await D.keyboard.press("]");
  check("] turns it 15°", await until(async () => (await door()).rotation === 15));
  // Drag the turn handle round to the right of the door's centre: that points its top to the right (90°).
  const b = await pic.boundingBox();
  const c = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const hb = await pic.locator(".rotate-handle").boundingBox();
  await D.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await D.mouse.down();
  await D.mouse.move(c.x + 60, c.y - 80, { steps: 4 });
  await D.mouse.move(c.x + 160, c.y + 2, { steps: 6 });
  check("…the handle shows the angle while turning", await D.locator(".rotate-angle").isVisible());
  await D.mouse.up();
  check("dragging the handle turns it, snapping to 15° (90°)", await until(async () => (await door()).rotation === 90), String((await door()).rotation));
  check("…and its door turns with it", await until(async () => { const t = await door(); const w = (await sceneNow()).walls.find((x) => x.id === t.wallId); return Math.abs(w.a.x - w.b.x) < 0.01 && Math.abs(Math.abs(w.a.y - w.b.y) - t.w) < 0.01; }));
  // Resize from the corner handle, out along its length.
  const rb = await pic.locator(".resize-handle").boundingBox();
  const before = await door();
  await D.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2);
  await D.mouse.down();
  await D.mouse.move(rb.x + rb.width / 2 + 4, rb.y + rb.height / 2 + 45, { steps: 6 });
  await D.mouse.up();
  check("the corner handle resizes it about its centre, keeping its shape", await until(async () => { const t = await door(); return t.w > before.w && Math.abs(t.h / t.w - before.h / before.w) < 0.13 && Math.abs((t.x + t.w / 2) - (before.x + before.w / 2)) < 0.3; }), JSON.stringify(await door()));
  await D.locator(".token-panel button", { hasText: "Open the door" }).click();
  check("Open the door opens it, and the picture swings open", await until(async () => { const t = await door(); return (await sceneNow()).walls.find((x) => x.id === t.wallId).open; }) && await until(() => D.locator(".prop-pic.door-open[data-prop='wooden-door']").isVisible()));
  await wait(500); // the swing animates
  await D.screenshot({ path: join(shots, "24-prop-door.png") });

  // Drag one from the library onto the map.
  await search.fill("chest");
  const board = D.locator(".board");
  const bb = await board.boundingBox();
  await D.locator(".prop-tile[data-prop='wooden-chest']").dragTo(board, { targetPosition: { x: Math.min(450, bb.width / 3), y: 120 } });
  check("dragging a prop from the library drops it on the map", await until(async () => (await sceneNow()).tokens.some((t) => t.prop === "wooden-chest"), 6000));

  // A trap: hidden from the players until revealed.
  await search.fill("bear trap");
  await D.locator(".prop-tile[data-prop='bear-trap']").click();
  check("a trap goes on the GM-only layer", await until(async () => (await sceneNow()).tokens.find((t) => t.prop === "bear-trap")?.layer === "gm"));
  await search.fill("campfire");
  await D.locator(".prop-tile[data-prop='campfire']").click();
  check("a campfire gives off light", await until(async () => (await sceneNow()).tokens.find((t) => t.prop === "campfire")?.light?.bright === 20));
  const Pm = P[0];
  await Pm.goto(`${B}/#/map`);
  await Pm.reload();
  check("players see the props (the door, the chest)", await until(async () => await Pm.locator(".prop-pic[data-prop='wooden-door'] img").isVisible() && await Pm.locator(".prop-pic[data-prop='wooden-chest'] img").isVisible(), 10000));
  check("…but not the hidden trap", (await Pm.locator(".prop-pic[data-prop='bear-trap']").count()) === 0);
  const trap = (await sceneNow()).tokens.find((t) => t.prop === "bear-trap");
  await api("/vtt", dm.token, "POST", { op: "updateToken", sceneId: sc, tokenId: trap.id, patch: { layer: "objects" } });
  check("once revealed, the players see it", await until(() => Pm.locator(".prop-pic[data-prop='bear-trap'] img").isVisible(), 8000));
  await Pm.screenshot({ path: join(shots, "25-props-player.png") });
});

await part("Furnish a room", async () => {
  const sc = (await api("/vtt", dm.token)).vtt.activeScene;
  const sceneNow = async () => (await api("/vtt", dm.token)).vtt.scenes.find((x) => x.id === sc);
  // A clean map for it.
  await D.keyboard.press("Escape");
  const lib = D.locator("button", { hasText: "🧰 Props" });
  if (!(await D.locator(".prop-library").isVisible())) await lib.click();
  await D.locator(".rooms summary").click();
  await D.locator("select[aria-label='Kind of room']").selectOption("library");
  check("the room picker describes the room", /Bookshelves/.test(await D.locator(".rooms").innerText()));
  await D.locator(".rooms button", { hasText: "Draw the room on the map" }).click();
  check("…then asks you to drag it out on the map", await until(() => D.locator(".room-bar", { hasText: "Drag out the library" }).isVisible()));
  // Drag out a 6 × 5 room from square (1,1) on the board.
  const world = D.locator(".world");
  const wb = await world.boundingBox();
  const sz = wb.width / 16; // the Prop hall is 16 squares wide
  const at = (x, y) => ({ x: wb.x + (x + 0.5) * sz, y: wb.y + (y + 0.5) * sz });
  const a = at(1, 1), b = at(9, 6);
  await D.mouse.move(a.x, a.y);
  await D.mouse.down();
  await D.mouse.move(b.x, b.y, { steps: 8 });
  check("dragging shows the room's outline and size", await D.locator(".room-draft").isVisible() && /9 × 6/.test(await D.locator(".room-draft text").textContent()));
  await D.mouse.up();
  const roomTokens = async () => (await sceneNow()).tokens.filter((t) => t.room);
  check("letting go furnishes it: bookshelves on the walls, a table with chairs, and a door in the near wall", await until(async () => {
    const ts = await roomTokens();
    return ts.filter((t) => t.prop === "bookshelf").length >= 4 && ts.some((t) => t.prop === "chair") && ts.some((t) => t.prop === "wooden-door" && t.wallId);
  }, 8000), (await roomTokens()).map((t) => t.prop).join(","));
  check("…with walls round it", (await sceneNow()).walls.filter((w) => w.room && !w.door).length === 5);
  check("…a wooden floor under it and stone walls you can see", await until(async () => await D.locator(".floor-pic[data-floor='wood-planks']").isVisible() && (await D.locator(".wall-art[data-style='stone']").count()) === 5));
  check("everything sits inside the room", (await roomTokens()).every((t) => { const c = { x: t.x + t.w / 2, y: t.y + t.h / 2 }; return c.x >= 1 && c.x <= 10 && c.y >= 1 && c.y <= 7; }));
  const bar = D.locator(".room-bar", { hasText: "Library" });
  check("a bar offers Shuffle, Clear and Done", await until(() => bar.isVisible()) && await bar.locator("button", { hasText: "Shuffle" }).isVisible());
  await wait(600);
  await D.screenshot({ path: join(shots, "26-furnished-library.png") });
  const first = (await roomTokens()).map((t) => `${t.prop}@${t.x},${t.y}`).sort().join("|");
  await bar.locator("button", { hasText: "Shuffle" }).click();
  check("Shuffle lays it out again differently (no leftovers)", await until(async () => {
    const ts = await roomTokens();
    return ts.length > 5 && ts.map((t) => `${t.prop}@${t.x},${t.y}`).sort().join("|") !== first && (await sceneNow()).walls.filter((w) => w.room && !w.door).length === 5;
  }, 8000));
  await D.locator(".room-bar button", { hasText: "Clear" }).click();
  check("Clear takes the room away, walls and all", await until(async () => (await roomTokens()).length === 0 && !(await sceneNow()).walls.some((w) => w.room), 8000));
  // Another kind: a tavern, no walls.
  if (!(await D.locator(".prop-library").isVisible())) await lib.click();
  if (!(await D.locator("select[aria-label='Kind of room']").isVisible())) await D.locator(".rooms summary").click();
  await D.locator("select[aria-label='Kind of room']").selectOption("tavern");
  await D.locator(".rooms label", { hasText: "Add walls" }).locator("input").uncheck();
  await D.locator(".rooms button", { hasText: "Draw the room on the map" }).click();
  await D.mouse.move(a.x, a.y); await D.mouse.down(); await D.mouse.move(b.x, b.y, { steps: 8 }); await D.mouse.up();
  check("a tavern gets its bar and tables with stools; without walls none are drawn", await until(async () => {
    const ts = await roomTokens();
    return ts.some((t) => t.prop === "bar-counter") && ts.some((t) => t.prop === "stool") && !(await sceneNow()).walls.some((w) => w.room);
  }, 8000), (await roomTokens()).map((t) => t.prop).join(",") + " " + (await D.locator(".room-bar").allInnerTexts()).join("|"));
  await D.locator(".room-bar button", { hasText: "Done" }).click();
  check("Done keeps it (the things stay ordinary props)", await until(async () => !(await D.locator(".room-bar").isVisible()) && (await roomTokens()).length > 5));
});

await part("Floors and wall looks", async () => {
  const sc = (await api("/vtt", dm.token)).vtt.activeScene;
  const sceneNow = async () => (await api("/vtt", dm.token)).vtt.scenes.find((x) => x.id === sc);
  if (await D.locator(".room-bar button", { hasText: "Done" }).isVisible()) await D.locator(".room-bar button", { hasText: "Done" }).click();
  const lib = D.locator("button", { hasText: "🧰 Props" });
  if (!(await D.locator(".prop-library").isVisible())) await lib.click();
  await D.locator(".floors summary").click();
  check("the floor picker shows every floor as a swatch", (await D.locator(".floor-swatch").count()) >= 15);
  await D.locator(".floor-swatch[data-tile='cobblestone']").click();
  await D.locator(".floors button", { hasText: "Draw it on the map" }).click();
  check("…then asks you to drag out patches", await until(() => D.locator(".room-bar", { hasText: "cobblestones" }).isVisible()));
  const world = D.locator(".world");
  const wb = await world.boundingBox();
  const sz = wb.width / 16;
  const at = (x, y) => ({ x: wb.x + (x + 0.5) * sz, y: wb.y + (y + 0.5) * sz });
  for (const [a, b] of [[at(11, 1), at(14, 3)], [at(11, 4), at(12, 5)]]) {
    await D.mouse.move(a.x, a.y); await D.mouse.down(); await D.mouse.move(b.x, b.y, { steps: 6 }); await D.mouse.up();
  }
  const cobbles = async () => (await sceneNow()).tokens.filter((t) => t.floor === "cobblestone");
  check("each drag lays a patch of floor (two patches)", await until(async () => (await cobbles()).length === 2, 6000), JSON.stringify((await cobbles()).map((t) => [t.x, t.y, t.w, t.h])));
  check("…sized to the squares dragged over", (await cobbles()).some((t) => t.x === 11 && t.y === 1 && t.w === 4 && t.h === 3));
  check("…and drawn on the map, repeating", await until(async () => (await D.locator(".floor-pic[data-floor='cobblestone']").count()) === 2) &&
    /tiles\/cobblestone/.test(await D.locator(".floor-pic[data-floor='cobblestone']").first().evaluate((el) => getComputedStyle(el).backgroundImage)));
  await D.locator(".room-bar button", { hasText: "Done" }).click();
  // A wall with a look, from the Walls tool.
  await D.locator(".map-tools button", { hasText: "Walls" }).click();
  check("on a plain map new walls are stone by default", (await D.locator("select[aria-label='Wall look']").inputValue()) === "stone");
  await D.locator("select[aria-label='Wall look']").selectOption("brick");
  const w0 = at(11, 7), w1 = at(15, 7);
  await D.mouse.move(w0.x - sz / 2, w0.y - sz / 2); await D.mouse.down(); await D.mouse.move(w1.x - sz / 2, w1.y - sz / 2, { steps: 6 }); await D.mouse.up();
  check("drawing a wall gives it that look", await until(async () => (await sceneNow()).walls.some((w) => w.style === "brick"), 6000));
  check("…drawn as brick on the map", await until(() => D.locator(".wall-art[data-style='brick']").isVisible()));
  await D.locator(".map-tools button", { hasText: "Move" }).click();
  await wait(500);
  await D.screenshot({ path: join(shots, "27-floors-walls.png") });
  const Pm = P[0];
  await Pm.goto(`${B}/#/map`);
  await Pm.reload();
  check("players see the floors and the walls' looks", await until(async () => (await Pm.locator(".floor-pic[data-floor='cobblestone']").count()) === 2 && await Pm.locator(".wall-art[data-style='brick']").isVisible() && await Pm.locator(".floor-pic[data-floor='wood-planks'], .floor-pic").first().isVisible(), 10000));
  await Pm.screenshot({ path: join(shots, "28-floors-player.png") });
});

await part("No page errors", async () => { check("no uncaught errors in the browser", errors.length === 0, errors.slice(0, 3).join(" | ")); });
await browser.close();
bail();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
