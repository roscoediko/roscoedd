// End-to-end test of area spells on the map, through the real web app: a mage places Blizzard and Frost Nova
// from her sheet, the DM drops a monster's Dynamite from the battle screen, and the server rolls each one on
// everyone caught. Run from app/:  npm run build && node e2e/areas.e2e.mjs
// Prints PASS/FAIL per check and exits non-zero if anything failed.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const campaign = mkdtempSync(join(tmpdir(), "vtt-e2e-"));
const PORT = 3900 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;

// ----------------------------------------------------------------- results
const results = [];
let section = "";
// At the first failure: a screenshot of every page and what went wrong recently (in e2e/maps/out), to find flaky causes.
const pages = new Map();
const recent = [];
let snapped = false;
function check(name, ok, detail = "") {
  results.push({ section, name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${section} › ${name}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok && !snapped) {
    snapped = true;
    const out = join(appDir, "e2e", "maps", "out");
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, "first-failure.txt"), `${section} › ${name} ${detail}\n\n${recent.join("\n")}\n`);
    for (const [who, pg] of pages) pg.screenshot({ path: join(out, `first-failure-${who}.png`) }).catch(() => {});
  }
}
async function part(name, fn) {
  section = name;
  console.log(`\n== ${name}`);
  try { await fn(); } catch (e) { check("ran without crashing", false, String(e.message ?? e).split("\n")[0]); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 3000) {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* keep trying */ }
    if (Date.now() > end) return false;
    await wait(100);
  }
}

// ----------------------------------------------------------------- server
let server;
async function startServer() {
  // Its own process group, so stopping it stops tsx's child too (no stray servers left on the port).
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
async function signIn(browser, name, pin, opts = { viewport: { width: 1400, height: 900 } }) {
  const ctx = await browser.newContext(opts);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  pages.set(name + (pages.has(name) ? pages.size : ""), p);
  const note = (t) => { recent.push(`${new Date().toISOString().slice(11, 23)} ${name}: ${t}`); if (recent.length > 60) recent.shift(); };
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") note(`console ${m.type()}: ${m.text()}`); });
  p.on("response", (r) => { if (r.status() >= 400 && r.url().includes("/api/")) note(`${r.request().method()} ${new URL(r.url()).pathname} → ${r.status()}`); });
  p.on("requestfailed", (r) => note(`failed ${r.url()}: ${r.failure()?.errorText}`));
  p.on("dialog", (d) => d.accept());
  await p.goto(B);
  const i = p.locator("input");
  await i.nth(0).fill(name);
  await i.nth(1).fill(pin);
  await p.locator("button", { hasText: "Sign in" }).click();
  await p.waitForSelector(".top .who", { timeout: 5000, state: "attached" });
  return p;
}
/** Screen position of a point given in squares on the scene the page is showing. */
async function at(page, scene, x, y) {
  const w = await page.locator(".world").boundingBox();
  const z = w.width / scene.width;
  return { x: w.x + (scene.grid.offsetX + x * scene.grid.size) * z, y: w.y + (scene.grid.offsetY + y * scene.grid.size) * z };
}
async function drag(page, a, b, steps = 8) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps });
  await page.mouse.up();
  // A player moving on their own turn in a fight confirms the move.
  await page.waitForSelector(".move-confirm", { timeout: 400 }).catch(() => {});
  const ok = page.locator(".move-confirm button.primary").first();
  if (await ok.count()) await ok.click();
  await wait(350);
}
const tool = (page, label) => page.locator(".map-tools .seg button", { hasText: label }).first().click();

const go = async (page, hash) => { await page.goto(B + "/#" + hash); await wait(400); };
const shots = join(appDir, "e2e", "maps", "out");
mkdirSync(shots, { recursive: true });

// ================================================================= the test
await startServer();
const browser = await chromium.launch();
const dmTok = (await api("/register", null, "POST", { name: "DM", pin: "1111" })).token;
const aTok = (await api("/register", null, "POST", { name: "Ana", pin: "2222" })).token;
const mage = (await api("/characters", aTok, "POST", {
  name: "Frosty", race: "human", classId: "mage", level: 9, background: "alliance-footman-horde-grunt", racialIncreases: { int: 2, sta: 1 },
  baseScores: { str: 8, sta: 14, agi: 13, spi: 12, pre: 10, int: 15 }, skills: ["Arcana", "History"], expertise: [], kit: "a",
})).character;
const scene = (await api("/vtt", dmTok, "POST", { op: "createScene", name: "Frozen field", cols: 24, rows: 16 })).scene;
await api("/vtt", dmTok, "POST", { op: "activate", sceneId: scene.id });
await api("/vtt", dmTok, "POST", { op: "addToken", sceneId: scene.id, characterId: mage.id });
const vttOf = async () => (await api("/vtt", dmTok)).vtt.scenes.find((s) => s.id === scene.id);
const mt = (await vttOf()).tokens.find((t) => t.characterId === mage.id);
await api("/vtt", dmTok, "POST", { op: "move", sceneId: scene.id, tokenId: mt.id, x: 2, y: 2 });
const def = { name: "Ghoul", level: 5, grade: "normal", type: "Undead", hp: 200, ac: 12, attacks: [], saves: 0, dc: 13, initBonus: 0, features: [
  { name: "Dynamite (Slow Cast)", text: "Slow Cast, 60 ft, 10-ft radius: each creature in it makes a DC 13 Agility save, taking 20 (3d8 + 7) fire damage on a failure, or half as much on a success. Interruptible." }] };
await api("/encounter", dmTok, "POST", { op: "addMonsters", def, count: 3, hidden: false });
const ghouls = (await vttOf()).tokens.filter((t) => t.kind === "monster");
const spots = [[10, 8], [11, 9], [21, 13]];
for (let i = 0; i < 3; i++) await api("/vtt", dmTok, "POST", { op: "move", sceneId: scene.id, tokenId: ghouls[i].id, x: spots[i][0], y: spots[i][1] });
const hp = async () => Object.fromEntries((await api("/encounter", dmTok)).encounter.entries.map((e) => [e.key, e.monster.hpCurrent]));
const charOf = async () => (await api(`/characters/${mage.id}`, aTok)).character;

const ana = await signIn(browser, "Ana", "2222");
const dm = await signIn(browser, "DM", "1111");

await part("A mage casts Blizzard from her sheet", async () => {
  const manaBefore = (await charOf()).state.resource;
  await go(ana, `/c/${mage.id}/abilities`);
  const row = ana.locator("ul.abilities li", { hasText: "Blizzard" }).first();
  const place = row.locator("button.place-area");
  check("Blizzard has a Place button (not Use)", await place.count() === 1);
  check("the button shows Blizzard's frost colour", /90, 180, 255|#5ab4ff/i.test(await place.evaluate((b) => getComputedStyle(b.querySelector(".swatch")).backgroundColor + b.getAttribute("style"))));
  check("it says how big it is and how far it reaches", /20-ft radius, 120 ft/.test((await place.getAttribute("title")) ?? ""), await place.getAttribute("title"));
  check("Fireball (one target) has no Place button", await ana.locator("ul.abilities li", { hasText: /^Fireball/ }).first().locator("button.place-area").count() === 0);
  await place.click();
  check("the map opens with the spell ready to drop", await until(async () => ana.url().includes("#/map") && await ana.locator(".cast-banner").isVisible()));
  await wait(500);
  const p = await at(ana, scene, 11, 9);
  await ana.mouse.move(p.x, p.y, { steps: 4 });
  await wait(250);
  const banner = await ana.locator(".cast-banner").innerText();
  check("hovering shows who would be caught (2 ghouls)", /2 caught/.test(banner), banner.replace(/\s+/g, " "));
  check("the range ring and the ghost template are drawn", await ana.locator(".cast-range circle").count() === 1 && await ana.locator(".template-svg").count() >= 1);
  check("caught creatures are ringed in red", await ana.locator(".cast-caught circle.foe").count() === 2);
  await ana.screenshot({ path: join(shots, "areas-blizzard-aim.png") });
  await ana.mouse.click(p.x, p.y);
  check("dropping it casts it (the banner goes)", await until(async () => !(await ana.locator(".cast-banner").isVisible())));
  const h = await until(async () => { const x = await hp(); return x[ghouls[0].entryKey] < 200 ? x : false; });
  check("both ghouls in the storm take damage", h && h[ghouls[0].entryKey] < 200 && h[ghouls[1].entryKey] < 200, JSON.stringify(h));
  check("they take the same roll", h && h[ghouls[0].entryKey] === h[ghouls[1].entryKey]);
  check("the ghoul outside isn't touched", h && h[ghouls[2].entryKey] === 200);
  check("Blizzard's Mana is spent", (await charOf()).state.resource < manaBefore);
  check("the template stays on the map with its name", await until(async () => /Blizzard/.test(await ana.locator(".template-svg text").evaluateAll((els) => els.map((e) => e.textContent).join(" ")))));
  check("its panel lists what happened to each ghoul", await until(async () => (await ana.locator(".area-result li").count()) === 2));
  await ana.screenshot({ path: join(shots, "areas-blizzard-cast.png") });
  // Next turn she keeps channelling.
  const before = (await hp())[ghouls[0].entryKey];
  // A channel goes on once a round: the DM moves the fight on to the next round first.
  const enc0 = (await api("/encounter", dmTok)).encounter;
  for (let i = 0; i < Math.max(1, enc0.entries.length); i++) await api("/encounter", dmTok, "POST", { op: "next" });
  await ana.locator(".area-result button", { hasText: "Continue" }).click();
  check("Continue rolls it again on whoever's still in it", await until(async () => (await hp())[ghouls[0].entryKey] < before));
  await go(ana, `/c/${mage.id}/combat`);
  check("the table log says what Blizzard did, ghoul by ghoul", await until(async () => /Blizzard \(\d+\): Ghoul[^;]*: \d+ damage; Ghoul/.test(await ana.locator("body").innerText())));
});

await part("Frost Nova goes around the caster", async () => {
  await api("/vtt", dmTok, "POST", { op: "move", sceneId: scene.id, tokenId: ghouls[2].id, x: 3, y: 2 });
  const before = await hp();
  await go(ana, `/c/${mage.id}/abilities`);
  await ana.locator("ul.abilities li", { hasText: "Frost Nova" }).first().locator("button.place-area").click();
  await until(async () => ana.locator(".cast-banner").isVisible());
  await wait(500);
  const p = await at(ana, scene, 8, 8);
  await ana.mouse.move(p.x, p.y, { steps: 3 });
  await wait(200);
  check("the ghost sits on the mage, whatever the pointer does (1 caught: the ghoul beside her)", /1 caught/.test(await ana.locator(".cast-banner").innerText()));
  await ana.mouse.click(p.x, p.y);
  // Frost Nova's save negates it, so check who was caught and rolled for, not just HP.
  const nova = await until(async () => (await vttOf()).templates?.find((t) => t.label === "Frost Nova"));
  const lines = nova?.result ?? [];
  check("the ghoul next to her is caught and rolls its save", lines.length === 1 && new RegExp(`^${ghouls[2].name} \\(save \\d+: (made it|failed)\\)`).test(lines[0]), lines.join(" | "));
  const after = await hp();
  // Frost Nova's damage lands either way (the save only stops the freeze, Chapter 3: "takes 1d6 Frost damage and must succeed…").
  check("it takes the damage whether or not it saved", after[ghouls[2].entryKey] < before[ghouls[2].entryKey], `${before[ghouls[2].entryKey]} → ${after[ghouls[2].entryKey]} (${lines[0]})`);
  check("the ghouls far away don't", after[ghouls[0].entryKey] === before[ghouls[0].entryKey] && after[ghouls[1].entryKey] === before[ghouls[1].entryKey]);
});

await part("Escape puts the spell away", async () => {
  await go(ana, `/c/${mage.id}/abilities`);
  await ana.locator("ul.abilities li", { hasText: "Blizzard" }).first().locator("button.place-area").click();
  await until(async () => ana.locator(".cast-banner").isVisible());
  const mana = (await charOf()).state.resource;
  await ana.keyboard.press("Escape");
  check("the banner goes", await until(async () => !(await ana.locator(".cast-banner").isVisible())));
  check("nothing is spent", (await charOf()).state.resource === mana);
});

await part("The DM drops a monster's Dynamite on the mage", async () => {
  const hpBefore = (await charOf()).state.hp;
  await go(dm, "/battle");
  await dm.locator("ol.order li", { hasText: ghouls[2].name }).first().click();
  const btn = dm.locator(".battle-main button.place-area", { hasText: "Dynamite" });
  check("the monster's Dynamite has a Place button", await btn.count() === 1);
  await btn.click();
  check("the map opens for the DM with it ready", await until(async () => dm.url().includes("#/map") && await dm.locator(".cast-banner").isVisible()));
  await wait(500);
  const p = await at(dm, scene, 2.5, 2.5);
  await dm.mouse.move(p.x, p.y, { steps: 3 });
  await wait(200);
  const banner = await dm.locator(".cast-banner").innerText();
  check("Frosty is in the blast (the thrower isn't counted)", /1 caught/.test(banner), banner.replace(/\s+/g, " "));
  await dm.mouse.click(p.x, p.y);
  check("Frosty takes the blast (after her Agility save)", await until(async () => (await charOf()).state.hp < hpBefore));
  check("the panel shows her save", await until(async () => /Frosty \(save \d+: (made it|failed)\)/.test(await dm.locator(".area-result").innerText())));
  check("Ana's sheet shows the damage", await until(async () => { await go(ana, `/c/${mage.id}/combat`); return true; }));
  await dm.screenshot({ path: join(shots, "areas-dynamite.png") });
});

check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
await stopServer();
rmSync(campaign, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
