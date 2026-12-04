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
});

await part("No page errors", async () => { check("no uncaught errors in the browser", errors.length === 0, errors.slice(0, 3).join(" | ")); });
await browser.close();
bail();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
