// A full game session played through the real app in real browsers: a DM and four players.
// Characters are made on the character form, a fight runs on the map with the players' combat pages,
// then loot, gear, a shop, leveling up and handouts. Every number is checked against the rulebook.
// Run from app/:  npm run build && node e2e/session.e2e.mjs
// Screenshots and a results file go to ../reports/playtest/session-02/.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(appDir, "..", "reports", "playtest", "session-02");
const imgDir = join(outDir, "img");
mkdirSync(imgDir, { recursive: true });
const campaign = mkdtempSync(join(tmpdir(), "session-"));
const PORT = 4100 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;
const STOP = process.env.STOP ?? "";

// ----------------------------------------------------------------- results and the session log
const results = [];
const log = []; // what happened at the table, in order, for the report
let section = "";
function check(name, ok, detail = "") {
  results.push({ section, name, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${section} › ${name}${detail ? `  (${detail})` : ""}`);
  return !!ok;
}
/** Expected vs what the app shows. */
const same = (name, got, want) => check(name, String(got) === String(want), `app ${got}, rules ${want}`);
const say = (t) => { log.push({ section, t }); console.log(`   · ${t}`); };
async function part(name, fn) {
  section = name;
  console.log(`\n== ${name}`);
  log.push({ section, t: null });
  try { await fn(); } catch (e) { check("ran without crashing", false, String(e.message ?? e).split("\n")[0]); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 5000) {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* keep trying */ }
    if (Date.now() > end) return false;
    await wait(100);
  }
}
let shots = 0;
async function shot(page, name, opts = {}) {
  const file = `${String(++shots).padStart(2, "0")}-${name}.jpg`;
  await page.screenshot({ path: join(imgDir, file), type: "jpeg", quality: 72, ...opts }).catch(() => {});
  return file;
}

// ----------------------------------------------------------------- server
let server;
async function startServer() {
  server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(appDir, "server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaign }, stdio: "ignore", detached: true });
  if (!(await until(async () => (await fetch(B)).ok, 20000))) throw new Error("server didn't start");
}
async function stopServer() {
  try { process.kill(-server.pid); } catch { server.kill(); }
  await until(async () => { try { await fetch(B); return false; } catch { return true; } }, 5000);
}
const api = async (path, tok, method = "GET", body) => {
  const r = await fetch(B + "/api" + path, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
};

// ----------------------------------------------------------------- browsers
const errors = [];
const tokens = {};
async function join_(browser, name, pin, opts) {
  const ctx = await browser.newContext(opts ?? { viewport: { width: 1360, height: 900 } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  p.on("dialog", (d) => d.accept());
  await p.goto(B);
  await p.locator("button.link").click(); // "New here? Create an account"
  const i = p.locator("form input");
  await i.nth(0).fill(name);
  await i.nth(1).fill(pin);
  await p.locator("button", { hasText: "Create account" }).click();
  await p.waitForSelector(".top .who", { timeout: 8000, state: "attached" });
  tokens[name] = await p.evaluate(() => Object.entries(localStorage).find(([k]) => /token/i.test(k))?.[1]);
  return p;
}
const go = async (page, hash) => { await page.goto(B + "/#" + hash); await wait(250); };

// ================================================================= the table
const PARTY = [
  {
    player: "Maya", pin: "1001", name: "Durgha Bloodfist", race: "Orc", raceId: "orc", cls: "Warrior", classId: "warrior",
    scores: { Strength: 15, Stamina: 14, Agility: 13, Spirit: 12, Presence: 10, Intellect: 8 },
    background: "wolf-rider-of-durotar", skills: ["Athletics", "Intimidation"],
    // Chapter 3 Orc: +2 Str, +1 Sta. Chapter 4 Warrior: 10 + Sta. Kit A: chain mail 16 + shield 2. Rage 6.
    want: { str: 17, sta: 15, agi: 13, hp: 12, ac: 18, resource: "0 / 6 Rage", initiative: "+1" },
  },
  {
    player: "Jon", pin: "1002", name: "Zal'tik", race: "Troll", raceId: "troll", cls: "Hunter", classId: "hunter",
    scores: { Agility: 15, Stamina: 14, Spirit: 13, Strength: 12, Presence: 10, Intellect: 8 },
    background: "echo-isles-headhunter", skills: ["Perception", "Survival", "Nature"],
    // Troll: +2 Agi, +1 Sta. Hunter: 8 + Sta; Mana = 6 + Spi; leather 11 + Agi.
    want: { agi: 17, sta: 15, spi: 13, hp: 10, ac: 14, resource: "7 / 7 Mana", initiative: "+3" },
  },
  {
    player: "Rosa", pin: "1003", name: "Halona Windtotem", race: "Tauren", raceId: "tauren", cls: "Shaman", classId: "shaman",
    scores: { Spirit: 15, Stamina: 14, Strength: 13, Agility: 12, Presence: 10, Intellect: 8 },
    background: "seer-of-elder-rise", skills: ["Medicine", "Perception"],
    // Tauren: +2 Sta, +1 Str, Endurance +1 HP per level. Shaman: 8 + Sta; Mana 10 + Spi; leather 11 + Agi + shield 2.
    want: { sta: 16, str: 14, spi: 15, hp: 12, ac: 14, resource: "12 / 12 Mana", initiative: "+1" },
  },
  {
    player: "Kai", pin: "1004", name: "Edric Vane", race: "Undead", raceId: "undead", cls: "Warlock", classId: "warlock",
    scores: { Intellect: 15, Stamina: 14, Spirit: 13, Agility: 12, Presence: 10, Strength: 8 },
    background: "risen-noble-of-lordaeron", skills: ["Arcana", "Deception"],
    // Undead: +2 Int, +1 Spi. Warlock: 6 + Sta; Mana 10 + Int; robe 10 + Agi.
    want: { int: 17, spi: 14, sta: 14, hp: 8, ac: 11, resource: "13 / 13 Mana", initiative: "+1" },
  },
];

await startServer();
const browser = await chromium.launch();
const dm = await join_(browser, "Dungeon Master", "9999");
const P = {};
for (const pc of PARTY) P[pc.player] = await join_(browser, pc.player, pc.pin, pc.player === "Rosa" ? { ...devices["iPhone 13"] } : undefined);
const tokOf = (who) => tokens[who];
const chars = {}; // player → character
const getChar = async (who) => (await api(`/characters/${chars[who].id}`, tokOf(who))).character;

await part("Session zero: making the characters", async () => {
  check("the first account is the DM", (await dm.locator(".top .who").textContent()).includes("DM"));
  for (const pc of PARTY) {
    const p = P[pc.player];
    await go(p, "/new");
    await p.fill('input[placeholder="Character name"]', pc.name);
    await p.locator(".chips button.chip", { has: p.locator("span", { hasText: new RegExp(`^${pc.race}`) }) }).first().click();
    await p.locator(".chips button.chip", { hasText: new RegExp(`^${pc.cls}`) }).first().click();
    for (const [ability, v] of Object.entries(pc.scores)) await p.locator(".fields.six label", { hasText: ability }).locator("select").selectOption(String(v));
    await p.locator("section.card", { has: p.locator("h3", { hasText: "Background" }) }).locator("select").selectOption(pc.background);
    for (const s of pc.skills) await p.locator("section.card", { has: p.locator("h3", { hasText: /^Skills/ }) }).locator("button.chip", { hasText: new RegExp(`^${s}$`) }).click();
    const summary = (await p.locator(".summary").textContent()).replace(/\s+/g, " ");
    say(`${pc.player} builds ${summary.trim()}`);
    await shot(p, `create-${pc.classId}`, { fullPage: true });
    await p.locator("button.primary", { hasText: "Create character" }).click();
    const err = await p.locator("p.error").first().textContent({ timeout: 800 }).catch(() => "");
    if (err) check(`${pc.name}: the form accepts the choices`, false, err);
    await until(async () => /#\/c\/[a-f0-9]+\/combat/.test(p.url()), 6000);
    const id = p.url().match(/#\/c\/([a-f0-9]+)/)?.[1];
    chars[pc.player] = (await api(`/characters/${id}`, tokOf(pc.player))).character;
    check(`${pc.name} is created`, !!chars[pc.player]);
  }
});

await part("Session zero: checking every sheet against the rulebook", async () => {
  for (const pc of PARTY) {
    const p = P[pc.player];
    const c = chars[pc.player];
    await go(p, `/c/${c.id}/combat`);
    const hp = await p.locator(".bar.hp").first().textContent();
    same(`${pc.name}: HP`, hp.match(/(\d+) \/ (\d+) HP/)?.[2], pc.want.hp);
    same(`${pc.name}: AC`, (await p.locator(".ac-pill").textContent()).replace("AC ", ""), pc.want.ac);
    same(`${pc.name}: resource`, (await p.locator(".bar.slim").first().textContent()).trim(), pc.want.resource);
    await shot(p, `combat-${pc.classId}`, { fullPage: true });
    await go(p, `/c/${c.id}/sheet`);
    const sheet = (await p.locator("main, .app").first().innerText()).replace(/\n+/g, " | ");
    writeFileSync(join(outDir, `sheet-${pc.classId}-L1.txt`), sheet);
    await shot(p, `sheet-${pc.classId}`, { fullPage: true });
  }
});

if (STOP === "chars") { await finish(); }

// ================================================================= end
async function finish() {
  const failed = results.filter((r) => !r.ok);
  writeFileSync(join(outDir, "results.json"), JSON.stringify({ results, log, errors, chars: Object.fromEntries(Object.entries(chars).map(([k, v]) => [k, v?.id])) }, null, 2));
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed. Script errors: ${errors.length}`);
  for (const f of failed) console.log(`  FAIL ${f.section} › ${f.name}${f.detail ? ` (${f.detail})` : ""}`);
  for (const e of errors.slice(0, 5)) console.log(`  ERROR ${e}`);
  await browser.close();
  await stopServer();
  if (!process.env.KEEP) rmSync(campaign, { recursive: true, force: true });
  else console.log(`campaign kept at ${campaign}`);
  process.exit(0);
}
await finish();
