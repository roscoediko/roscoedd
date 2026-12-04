// End-to-end check that every item, wherever the app shows it, can be clicked to see what it is.
// A priest and a warlock get kits, loot, a bag, a torch and a profession; then, on every screen (character
// creation, Combat, Sheet, Inventory, Rest, Downtime and professions, the map, the shops, the DM's gear editor
// and the loot dialog) it clicks every item and checks a real description appears. Run from app/: node e2e/items.e2e.mjs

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
const FALLBACK = /No special rules/;

/** Click every clickable item name (and ⓘ) on the page: each must open the item card with a real description. */
async function sweep(page, where, min = 1, root = page) {
  const links = root.locator(".item-link:visible, .item-info-btn:visible");
  const n = await links.count();
  const bad = [], seen = [];
  for (let i = 0; i < n; i++) {
    const l = links.nth(i);
    const name = ((await l.getAttribute("title")) ?? "").replace(/^What is |\?$/g, "");
    await l.scrollIntoViewIfNeeded().catch(() => {});
    await l.click();
    const card = page.locator(".item-card");
    const open = await until(() => card.isVisible(), 2500);
    const detail = open ? (await card.locator(".item-card-detail").innerText()).trim() : "";
    if (!open || detail.length < 12 || FALLBACK.test(detail)) bad.push(`${name}: ${detail || "no card"}`);
    else seen.push(name);
    if (open) { await card.locator("button[aria-label=Close]").click(); await until(async () => !(await card.isVisible()), 2000); }
  }
  check(`${where}: all ${n} item${n === 1 ? "" : "s"} open a card that says what they are`, n >= min && bad.length === 0, bad.length ? bad.join(" | ") : `only ${n}`);
  return seen;
}
/** Older inline ones: clicking the name opens its rules text right under it. */
async function sweepInline(page, where, selector, min = 1) {
  const btns = page.locator(selector);
  const n = await btns.count();
  const bad = [];
  for (let i = 0; i < n; i++) {
    const b = btns.nth(i);
    const name = (await b.innerText()).trim().split("\n")[0];
    await b.scrollIntoViewIfNeeded().catch(() => {});
    await b.click();
    await wait(150);
    const text = await b.evaluate((el) => {
      for (let p = el.parentElement, k = 0; p && k < 4; p = p.parentElement, k++) { const r = p.querySelector(".rule"); if (r) return r.textContent ?? ""; }
      return "";
    });
    if (text.trim().length < 12 || FALLBACK.test(text)) bad.push(`${name}: ${text.trim() || "nothing shown"}`);
    await b.click().catch(() => {}); // close it again
    await wait(80);
  }
  check(`${where}: all ${n} open their description`, n >= min && bad.length === 0, bad.length ? bad.join(" | ") : `only ${n}`);
}

// ================================================================= the test
await startServer();
const browser = await chromium.launch();
const dmTok = (await api("/register", null, "POST", { name: "DM", pin: "1111" })).token;
const aTok = (await api("/register", null, "POST", { name: "Ana", pin: "2222" })).token;
const bTok = (await api("/register", null, "POST", { name: "Bo", pin: "3333" })).token;
const pc = (name, race, classId, extra = {}) => ({ name, race, classId, level: 5, background: "alliance-footman-horde-grunt", racialIncreases: {},
  baseScores: { str: 10, sta: 14, agi: 12, spi: 15, pre: 10, int: 13 }, skills: ["Insight", "Religion"], expertise: [], kit: "a", ...extra });
const ana = (await api("/characters", aTok, "POST", pc("Anwen", "human", "priest"))).character;
const bo = (await api("/characters", bTok, "POST", pc("Bograz", "orc", "warlock"))).character;
const charOf = async (id, tok) => (await api(`/characters/${id}`, tok)).character;
check("the warlock's starting soul pouch is a real bag", (await charOf(bo.id, bTok)).inventory.some((i) => i.ref === "bag:soul-pouch"));

// Loot, a bag, a torch, materials and a profession for Anwen; a shop for everyone.
await api("/loot/give", dmTok, "POST", { items: [
  { characterId: ana.id, item: { name: "Defias Gauntlets", qty: 1, loot: { quality: "uncommon", value: 450, slot: "hands", scores: { spi: 1 } } } },
  { characterId: ana.id, item: { name: "Gnoll Skull Charm", qty: 1, loot: { quality: "rare", value: 1200, slot: "trinket", text: "Once per day: +2 to a saving throw." } } },
  { characterId: ana.id, item: { name: "Broken Fang", qty: 2, loot: { quality: "poor", value: 15 } } },
  { characterId: ana.id, item: "Linen bag" },
  { characterId: ana.id, item: "2 Torch" },
  { characterId: ana.id, item: "Minor Healing Potion" },
  { characterId: ana.id, item: "3 Tough jerky" },
  { characterId: ana.id, item: { name: "Peacebloom", qty: 4, ref: "mat:peacebloom" } },
] });
let a = await charOf(ana.id, aTok);
const act = (id, tok, body) => api(`/characters/${id}/action`, tok, "POST", body);
await act(ana.id, aTok, { type: "equip", uid: a.inventory.find((i) => i.name === "Defias Gauntlets").uid, slot: "hands" });
a = await charOf(ana.id, aTok);
const bag = a.inventory.find((i) => /linen bag/i.test(i.name));
if (bag) await act(ana.id, aTok, { type: "equipBag", uid: bag.uid });
const prof = await act(ana.id, aTok, { type: "chooseProfession", profession: "alchemy" });
check("set-up: Anwen learns Alchemy", !prof.error, prof.error);
const shop = (await api("/shops", dmTok, "POST", { kind: "general", name: "Crossroads Store" })).shop;
await api(`/shops/${shop.id}/open`, dmTok, "POST", { to: "all" });
const scene = (await api("/vtt", dmTok, "POST", { op: "createScene", name: "Road", cols: 16, rows: 10 })).scene;
await api("/vtt", dmTok, "POST", { op: "activate", sceneId: scene.id });
await api("/vtt", dmTok, "POST", { op: "addToken", sceneId: scene.id, characterId: ana.id });

const p = await signIn(browser, "Ana", "2222");
const dm = await signIn(browser, "DM", "1111");

await part("Making a character", async () => {
  await go(p, "/new");
  await sweep(p, "starting kit A", 3);
});

await part("Combat tab", async () => {
  await go(p, `/c/${ana.id}/combat`);
  await sweep(p, "weapon attacks", 1);
  await p.locator("details.fold summary", { hasText: "Bags" }).click();
  await sweepInline(p, "the Bags list (potions to drink, food to eat)", "details.fold ul.bags button.link.name", 5);
});

await part("Sheet tab", async () => {
  await go(p, `/c/${ana.id}/sheet`);
  const seen = await sweep(p, "what she's wearing and her attacks", 3);
  check("the looted gauntlets she wears are on the list", seen.includes("Defias Gauntlets"), seen.join(", "));
  await sweepInline(p, "coins and items", ".card ul button.link.name", 3);
});

await part("Inventory tab", async () => {
  await go(p, `/c/${ana.id}/inventory`);
  await sweep(p, "bag tiles and the open shop's wares", 10);
  await sweepInline(p, "equipped gear", "button.link.name", 4);
  // The bag grid: every filled slot opens the item panel.
  const cells = p.locator("[data-cell][aria-label]:not([aria-label='Empty slot'])");
  const n = await cells.count();
  const bad = [];
  for (let i = 0; i < n; i++) {
    const cell = cells.nth(i);
    const label = await cell.getAttribute("aria-label");
    await cell.click();
    const panel = p.locator(".item-panel");
    if (!(await until(() => panel.isVisible(), 1500))) { bad.push(`${label}: no panel`); continue; }
    const text = await panel.innerText();
    if (FALLBACK.test(text) || text.length < 20) bad.push(`${label}: ${text.slice(0, 60)}`);
    await panel.locator("button[aria-label=Close]").click();
  }
  check(`bag grid: all ${n} items open a panel that says what they are`, n >= 5 && !bad.length, bad.join(" | ") || `only ${n}`);
});

await part("Rest tab", async () => {
  await go(p, `/c/${ana.id}/rest`);
  await sweep(p, "the drink and food she'd use", 1);
});

await part("The short rest the DM calls", async () => {
  await act(ana.id, aTok, { type: "damage", amount: 5 });
  await go(p, `/c/${ana.id}/combat`);
  await api("/party/rest", dmTok, "POST", { kind: "short" });
  const dlg = p.locator("[role=dialog][aria-label='Short rest']");
  check("the rest window opens on her sheet", await until(() => dlg.isVisible(), 4000));
  await sweep(p, "the drink and food in the rest window", 1, dlg);
  await dlg.locator("button[aria-label=Close]").first().click();
});

await part("On a phone", async () => {
  const phone = await signIn(browser, "Ana", "2222", { ...devices["iPhone 13"] });
  await go(phone, `/c/${ana.id}/inventory`);
  await sweep(phone, "bag tiles and the shop's wares on a phone", 10);
  await phone.context().close();
});

await part("Downtime: auction and professions", async () => {
  await go(p, `/c/${ana.id}/downtime`);
  const auction = p.locator(".activity-head", { hasText: /Auction/i }).first();
  if (await auction.count()) await auction.click();
  await wait(300);
  await sweep(p, "items she could put up for auction, and her materials", 2);
  // Open a recipe: its materials and what it makes.
  const recipe = p.locator(".recipe button.link.name").first();
  if (await recipe.count()) { await recipe.click(); await wait(300); }
  await sweep(p, "a recipe's materials and what it makes", 2);
});

await part("The map", async () => {
  await go(p, "/map");
  const sel = p.locator("select[aria-label='My light']");
  if (await sel.count()) { await sel.selectOption("torch").catch(() => {}); await wait(800); }
  await sweep(p, "the light she carries", 1);
});

await part("The DM's screens", async () => {
  await go(dm, "/shops");
  await dm.locator("button", { hasText: /^Edit$/ }).first().click();
  await wait(300);
  await dm.locator("input[aria-label='Add an item']").fill("potion");
  await wait(300);
  await sweep(dm, "a shop's wares and the catalog search", 10);
  await go(dm, `/c/${ana.id}/edit`);
  await sweep(dm, "the DM's gear editor and item list", 3);
  // Loot after a fight.
  const def = { name: "Gnoll", level: 5, grade: "normal", type: "Humanoid", hp: 20, ac: 12, attacks: [], saves: 0, dc: 13, initBonus: 0, features: [] };
  await api("/encounter", dmTok, "POST", { op: "addMonsters", def, count: 2, hidden: false });
  await go(dm, "/battle");
  await dm.locator("button", { hasText: "End fight" }).click();
  await dm.waitForSelector(".dialog.loot");
  await dm.locator(".dialog.loot summary", { hasText: "Add an item" }).click().catch(() => {});
  await dm.locator(".dialog.loot button", { hasText: /^Uncommon$/ }).first().click().catch(() => {});
  await wait(300);
  await sweepInline(dm, "the loot pile", ".dialog.loot ul.bags button.link.name", 1);
});

await p.screenshot({ path: join(appDir, "e2e", "maps", "out", "items-last.png") });
check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
await stopServer();
rmSync(campaign, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
