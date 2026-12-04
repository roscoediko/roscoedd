// End-to-end test of quests through the real app: the DM writes a quest in the editor (story, a kill objective,
// items, a choice of rewards, reputation) and posts it; the player gets the notice, accepts it in the quest log,
// the fight counts the kills, and turning it in puts the rewards in the bags. Run from app/: node e2e/quests.e2e.mjs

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
  await wait(350);
}
const tool = (page, label) => page.locator(".map-tools .seg button", { hasText: label }).first().click();

const go = async (page, hash) => { await page.goto(B + "/#" + hash); await wait(500); };
const shots = join(appDir, "e2e", "maps", "out");
mkdirSync(shots, { recursive: true });

await startServer();
const browser = await chromium.launch();
const dmTok = (await api("/register", null, "POST", { name: "DM", pin: "1111" })).token;
const aTok = (await api("/register", null, "POST", { name: "Ana", pin: "2222" })).token;
const ana = (await api("/characters", aTok, "POST", { name: "Anwen", race: "human", classId: "paladin", level: 3, background: "alliance-footman-horde-grunt", racialIncreases: {},
  baseScores: { str: 15, sta: 14, agi: 10, spi: 13, pre: 12, int: 8 }, skills: ["Athletics", "Religion"], expertise: [], kit: "a", weapon: "longsword" })).character;
const charOf = async () => (await api(`/characters/${ana.id}`, aTok)).character;
const dm = await signIn(browser, "DM", "1111");
const p = await signIn(browser, "Ana", "2222");
await go(p, `/c/${ana.id}/combat`);

await part("The DM writes a quest", async () => {
  await go(dm, "/quests");
  check("the DM has a Quests page", await dm.locator("h2", { hasText: "Quests" }).isVisible());
  await dm.locator("button", { hasText: "New quest" }).click();
  const ed = dm.locator(".quest-editor");
  await ed.locator("input[aria-label='Quest title']").fill("Kobold Camp Cleanup");
  await ed.locator("input[aria-label='Quest giver']").fill("Marshal McBride");
  await ed.locator("input[aria-label='Zone']").fill("Elwynn Forest");
  await ed.locator("input[aria-label='Quest level']").fill("3");
  await ed.locator("input[aria-label='Summary']").fill("Kill 2 Kobold Vermin in the Echo Ridge Mine.");
  await ed.locator("textarea[aria-label='Description']").fill("Kobolds have overrun the mine north of the abbey.\nDrive them out, and Stormwind will remember it.");
  await ed.locator("textarea[aria-label='Completion text']").fill("Well fought. The miners can go back to work.");
  await ed.locator("button", { hasText: "+ Objective" }).click();
  await ed.locator("input[aria-label='Objective text']").fill("Kobold Vermin slain");
  check("a kill objective matches its monster from its text", (await ed.locator("input[aria-label='Matches']").inputValue()) === "Kobold Vermin");
  await ed.locator("input[aria-label='How many']").fill("2");
  await ed.locator("input[aria-label='Silver']").fill("75");
  await ed.locator("input[aria-label='Everyone gets: search items']").fill("linen bag");
  await ed.locator(".reward-editor").first().locator("button", { hasText: /^Add$/ }).first().click();
  await ed.locator("input[aria-label='Choose one of: search items']").fill("minor healing");
  await ed.locator(".reward-editor").nth(1).locator("button", { hasText: /^Add$/ }).first().click();
  await ed.locator(".reward-editor").nth(1).locator("summary").click();
  await ed.locator("input[aria-label='Choose one of: new item name']").fill("Bracers of the Footman");
  await ed.locator(".reward-editor").nth(1).locator("select[aria-label='Slot']").selectOption("wrists");
  await ed.locator(".reward-editor").nth(1).locator("input[aria-label='What it does']").fill("+1 Stamina.");
  await ed.locator(".reward-editor").nth(1).locator("button", { hasText: "Add it" }).click();
  await ed.locator("button", { hasText: "+ Reputation" }).click();
  await ed.locator("select[aria-label='Faction']").selectOption("stormwind");
  await ed.locator("textarea[aria-label='DM notes']").fill("The foreman is secretly a Defias spy.");
  check("reward items can be clicked to see what they are (in the editor)", await ed.locator(".reward-tile .item-link").count() === 3);
  await ed.locator("button", { hasText: "Post to the board" }).click();
  check("posted", await until(async () => (await api("/quests", dmTok)).quests?.[0]?.status === "posted"));
  await dm.screenshot({ path: join(shots, "quests-editor.png"), fullPage: true });
});

let qid = "";
await part("The player takes it", async () => {
  check("the player gets a 'new quest' notice", await until(() => p.locator(".quest-banner", { hasText: "Kobold Camp Cleanup" }).isVisible(), 5000));
  await p.locator(".quest-banner a", { hasText: "Quest log" }).click();
  await wait(500);
  check("the Quests tab shows it as available (!)", await p.locator(".quest-row", { hasText: "Kobold Camp Cleanup" }).locator(".quest-mark", { hasText: "!" }).count() === 1);
  check("its level colour is yellow (her level)", await p.locator(".quest-row .qc-yellow").count() === 1);
  const d = p.locator(".quest-detail");
  check("the story, giver and objectives are on the parchment", /Marshal McBride/.test(await d.innerText()) && /overrun the mine/.test(await d.innerText()) && /Kobold Vermin slain: 0\/2/.test(await d.innerText()));
  check("players never see the DM's notes", !/Defias spy/.test(await p.locator("body").innerText()));
  check("rewards: coins, items, a choice, reputation", /75s/.test(await d.innerText()) && /choose one of/i.test(await d.innerText()) && /\+1 Stormwind/.test(await d.innerText()));
  // Every reward can be clicked to see what it is.
  const links = d.locator(".item-link");
  let ok = 0;
  for (let i = 0; i < (await links.count()); i++) {
    await links.nth(i).click();
    const card = p.locator(".item-card");
    if (await until(() => card.isVisible(), 2000) && !/No special rules/.test(await card.innerText())) ok++;
    await card.locator("button[aria-label=Close]").click();
  }
  check("every reward opens its item card", ok === 3, `${ok}/3`);
  await d.locator("button", { hasText: "Accept" }).click();
  check("accepted: it moves to In progress", await until(async () => (await charOf()).quests && Object.values((await charOf()).quests)[0]?.status === "active"));
  qid = Object.keys((await charOf()).quests)[0];
  check("Complete is greyed out until the objectives are done", await until(() => d.locator("button", { hasText: "Complete quest" }).isDisabled()));
  await p.screenshot({ path: join(shots, "quests-log.png"), fullPage: true });
});

await part("The fight counts the kills", async () => {
  await api(`/characters/${ana.id}/action`, aTok, "POST", { type: "startCombat", initiative: 14 });
  const def = { name: "Kobold Vermin", level: 1, grade: "normal", type: "Humanoid", hp: 6, ac: 10, attacks: [], saves: 0, dc: 10, initBonus: 0, features: [] };
  await api("/encounter", dmTok, "POST", { op: "addMonsters", def, count: 2, hidden: false });
  const mons = (await api("/encounter", dmTok)).encounter.entries.filter((x) => x.monster);
  for (const m of mons) await api("/encounter", dmTok, "POST", { op: "monster", key: m.key, damage: 10 });
  check("her quest log shows 2/2", await until(async () => /Kobold Vermin slain: 2\/2/.test(await p.locator(".quest-detail").innerText()), 5000));
  check("the quest is now ready (gold ?)", await p.locator(".quest-row .quest-mark:not(.dim)", { hasText: "?" }).count() === 1);
  await api("/encounter", dmTok, "POST", { op: "end" });
});

await part("Turning it in", async () => {
  const before = await charOf();
  const d = p.locator(".quest-detail");
  check("she must choose a reward first", await d.locator("button", { hasText: "Complete quest" }).isDisabled());
  await d.locator("input[aria-label='Choose Bracers of the Footman']").check();
  await d.locator("button", { hasText: "Complete quest" }).click();
  const after = await until(async () => { const c = await charOf(); return c.quests[qid].status === "done" ? c : false; });
  check("done", !!after);
  check("the coins are added (75s)", after && after.money === before.money + 7500);
  check("the Linen bag goes straight into her bags (a real bag)", after && after.inventory.some((i) => i.ref === "bag:linen-bag"));
  check("her chosen bracers are in her bags (uncommon, wrists)", after && after.inventory.some((i) => i.name === "Bracers of the Footman" && i.loot?.slot === "wrists"));
  check("the potion she didn't choose isn't", after && !after.inventory.some((i) => /healing potion/i.test(i.name) && !before.inventory.some((b) => b.uid === i.uid)));
  check("+1 Stormwind reputation", after && (after.renown?.stormwind ?? 0) === (before.renown?.stormwind ?? 8) + 1, JSON.stringify(after?.renown));
  check("the completion text shows", await until(async () => /miners can go back to work/.test(await d.innerText())));
  await go(p, `/c/${ana.id}/inventory`);
  check("the bracers show on the Inventory tab", await until(() => p.locator("[data-cell][aria-label^='Bracers of the Footman']").isVisible(), 4000));
  await go(dm, "/quests");
  check("the DM sees she's done it", /1 done/.test(await dm.locator(".quest-admin").innerText()));
});

await part("Starting kit: packs opened, gear with its own pictures", async () => {
  // A new warrior: the Explorer's pack comes as its contents, and every piece of gear in the bags has its own picture.
  const w = (await api("/characters", aTok, "POST", { name: "Bram", race: "human", classId: "warrior", level: 1, background: "alliance-footman-horde-grunt", racialIncreases: {},
    baseScores: { str: 15, sta: 14, agi: 13, spi: 10, pre: 12, int: 8 }, skills: ["Athletics", "Perception"], expertise: [], kit: "a", weapon: "longsword" })).character;
  check("no closed pack in the bags", !w.inventory.some((i) => /pack$/i.test(i.name)), w.inventory.map((i) => i.name).join(", "));
  await go(p, `/c/${w.id}/inventory`);
  const pics = await p.locator(".slots [data-cell] image").evaluateAll((els) => els.map((e) => (e.getAttribute("href") || "").split("/").pop()));
  const labels = await p.locator(".slots [data-cell][aria-label]:not([aria-label='Empty slot'])").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  check("bedroll, mess kit, tinderbox, waterskin and rope are in the bags", ["Bedroll", "Mess kit", "Tinderbox", "Waterskin", "Hempen rope (50 ft)"].every((n) => labels.some((l) => l.startsWith(n))), labels.join(", "));
  check("each shows its own painting (no generic sack)", pics.length === labels.length && !pics.some((x) => /^sack/.test(x)), pics.join(", "));
  await p.screenshot({ path: join(shots, "bags-kit.png") });
});

await part("The party and the Quest Library", async () => {
  await go(dm, "/");
  await dm.locator(`input[aria-label='Anwen is in the party']`).click();
  check("the DM picks the party", await until(async () => (await api("/settings", dmTok)).party?.length === 1));
  await go(dm, "/quests");
  await dm.locator("button", { hasText: /^Quest library/ }).click();
  const lib = dm.locator(".quest-library");
  check("the library lists quests that fit the party", await until(async () => (await lib.locator(".library-row").count()) > 10));
  await lib.locator("select[aria-label='Zone']").selectOption("Westfall");
  await lib.locator("input[aria-label='Search the library']").fill("Volunteers");
  const row = lib.locator(".library-row", { hasText: "Volunteers Wanted" });
  await row.locator("button", { hasText: "Preview" }).click();
  check("a preview shows the story, objectives and rewards", /Sentinel Hill/.test(await row.innerText()) && (await row.locator(".reward-tile .item-link").count()) === 3);
  await row.locator("button", { hasText: "Activate" }).click();
  check("activating a story step posts the whole story", await until(async () => (await api("/quests", dmTok)).quests.filter((q) => q.libraryId?.startsWith("wf-")).length >= 7));
  check("the player sees the new quests", await until(() => p.locator(".quest-banner").isVisible(), 5000));
  await go(p, `/c/${ana.id}/quests`);
  check("Volunteers Wanted is available; the rest of the story waits", await until(async () => /Volunteers Wanted/.test(await p.locator(".quest-list").innerText())) && !/The Overseers/.test(await p.locator(".quest-list").innerText()));
  await dm.screenshot({ path: join(shots, "quest-library.png"), fullPage: true });
});

check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
await stopServer();
rmSync(campaign, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
