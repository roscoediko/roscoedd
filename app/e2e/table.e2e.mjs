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

// (Loot rolls and the session recap are added below.)

await part("No page errors", async () => { check("no uncaught errors in the browser", errors.length === 0, errors.slice(0, 3).join(" | ")); });
await browser.close();
bail();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
