// Phone check: every page a player uses, at phone size (iPhone 13, 390×844, touch), as the player and as the DM.
// No page may scroll sideways; nothing may stick out past the screen edge. Shots: reports/phone/.
// Run from app/ after npm run build: node e2e/phone.e2e.mjs

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const shots = join(appDir, "..", "reports", "phone");
mkdirSync(shots, { recursive: true });
const campaign = mkdtempSync(join(tmpdir(), "phone-e2e-"));
const PORT = 3700 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  (${detail})` : ""}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 5000) { const end = Date.now() + ms; for (;;) { try { const v = await fn(); if (v) return v; } catch { /* again */ } if (Date.now() > end) return false; await wait(100); } }
const server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(appDir, "server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaign }, stdio: "ignore", detached: true });
const bail = () => { try { process.kill(-server.pid); } catch { /* gone */ } };
process.on("exit", bail);
if (!(await until(async () => (await fetch(B)).ok, 20000))) throw new Error("server didn't start");
const api = async (path, tok, method = "GET", body) => { const r = await fetch(B + "/api" + path, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };

// A table with something on every page: a level 14 hero with gear, a shop and a quartermaster open, a quest, a handout, a recap.
const dm = await api("/register", undefined, "POST", { name: "Dungeon Master", pin: "1234" });
const pl = await api("/register", undefined, "POST", { name: "Thrakka", pin: "1234" });
const data = await api("/data");
const { character: hero } = await api("/characters", pl.token, "POST", {
  name: "Thrakka Bloodhoof-Stormcaller", race: "orc", classId: "shaman", level: 14, background: data.backgrounds[0].id,
  baseScores: { str: 14, agi: 10, sta: 14, int: 10, spi: 15, pre: 8 }, racialIncreases: { str: 2, sta: 1 }, kit: "a",
});
await api(`/characters/${hero.id}`, dm.token, "PUT", { ...(await api(`/characters/${hero.id}`, dm.token)).character, money: 500000 });
for (const [kind, faction] of [["general", "orgrimmar"], ["quartermaster", "orgrimmar"], ["stable"]]) {
  const s = (await api("/shops", dm.token, "POST", { kind })).shop;
  if (faction) await api("/shops", dm.token, "POST", { id: s.id, faction });
  await api(`/shops/${s.id}/open`, dm.token, "POST", { to: "all" });
}
await api("/party/location", dm.token, "POST", { pointId: "crossroads" });
await api("/campaigns", dm.token, "POST", {}); // (a second campaign for the DM's list)
await api("/campaigns/main/activate", dm.token, "POST", {});
await api("/recaps", dm.token, "POST", { title: "Previously on the Main campaign…", text: "The party reached the Crossroads, fought off a Razormane raid on the gate, and Thrakka won the Bracers of the Ox on a roll. A wind rider waits to carry them north.", show: true });

const browser = await chromium.launch();
const errors = [];
async function phone(token) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  await ctx.addInitScript((t) => localStorage.setItem("azeroth.token", t), token);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  return p;
}
/** What sticks out past the right edge (or makes the page scroll sideways). */
async function overflow(p) {
  return p.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const scroll = document.documentElement.scrollWidth - W;
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      // Inside a sideways scroller (wide tables, the tab strip) is fine: that's its job.
      let inside = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (/(auto|scroll|hidden)/.test(cs.overflowX) && a.scrollWidth > a.clientWidth - 1) { inside = true; break; }
        if (/(auto|scroll|hidden)/.test(cs.overflowX)) { inside = true; break; }
      }
      if (inside || getComputedStyle(el).position === "fixed" && r.right <= W + 1) continue;
      if (r.right > W + 1 || r.left < -1) out.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""} [${Math.round(r.left)}–${Math.round(r.right)}] "${(el.textContent ?? "").trim().slice(0, 30)}"`);
    }
    // Only the outermost offenders.
    return { scroll, out: out.slice(0, 6) };
  });
}
async function page(p, name, path, after) {
  await p.goto(`${B}/#${path}`);
  await wait(700);
  if (after) await after(p);
  await wait(300);
  const o = await overflow(p);
  await p.screenshot({ path: join(shots, `${name}.png`), fullPage: true });
  check(`${name}: no sideways scrolling`, o.scroll <= 1 && !o.out.length, `scroll ${o.scroll}px; ${o.out.join(" | ")}`);
}

const P = await phone(pl.token), D = await phone(dm.token);
// Close the recap pop-up first, as a player would.
await P.goto(`${B}/#/`); await wait(800);
const close = P.locator(".dialog.handout button[aria-label='Close']"); if (await close.isVisible().catch(() => false)) await close.click();
await D.goto(`${B}/#/`); await wait(800);
const dclose = D.locator(".dialog.handout button[aria-label='Close']"); if (await dclose.isVisible().catch(() => false)) await dclose.click();

for (const [name, path] of [["p01-home", "/"], ["p02-combat", `/c/${hero.id}/combat`], ["p03-abilities", `/c/${hero.id}/abilities`], ["p04-talents", `/c/${hero.id}/talents`],
  ["p05-rest", `/c/${hero.id}/rest`], ["p06-inventory", `/c/${hero.id}/inventory`], ["p07-downtime", `/c/${hero.id}/downtime`], ["p08-travel", `/c/${hero.id}/travel`],
  ["p09-quests", `/c/${hero.id}/quests`], ["p10-sheet", `/c/${hero.id}/sheet`], ["p11-features", `/c/${hero.id}/features`], ["p12-journal", "/journal"], ["p13-rules", "/rules"], ["p14-map", "/map"]])
  await page(P, name, path);
// The shop with the quartermaster picked.
await page(P, "p15-quartermaster", `/c/${hero.id}/inventory`, async (p) => {
  const sel = p.locator("select[aria-label='Shop']");
  if (await sel.isVisible().catch(() => false)) { const opts = await sel.locator("option").allInnerTexts(); const q = opts.find((o) => /quartermaster/i.test(o)); if (q) await sel.selectOption({ label: q }); }
  await p.locator("table.shop").scrollIntoViewIfNeeded().catch(() => {});
});
// A loot roll card and the turn banner, on top of the sheet.
await api("/loot/rolls", dm.token, "POST", { item: { name: "Bracers of the Ox", qty: 1, loot: { quality: "uncommon", slot: "hands", value: 800, text: "+1 Strength." } }, characterIds: [hero.id] });
await api(`/characters/${hero.id}/action`, pl.token, "POST", { type: "startCombat", initiative: 18 });
await api("/encounter", dm.token, "POST", { op: "addMonster", name: "Razormane Raider", init: 5 });
await page(P, "p16-roll-and-turn", `/c/${hero.id}/combat`, async (p) => { await until(() => p.locator(".loot-roll").isVisible(), 5000); await until(() => p.locator(".turn-alert").isVisible(), 5000); });
check("the loot roll card fits on the screen", await P.locator(".loot-roll").evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }).catch(() => false));
const tb = await P.locator(".turn-alert").evaluate((el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, w: innerWidth }; }).catch((e) => ({ err: String(e).slice(0, 120) }));
check("the turn banner fits on the screen", tb.l >= 0 && tb.r <= tb.w, JSON.stringify(tb));
const tabs = await P.locator("nav.tabs a").count();
const hidden = await P.locator("nav.tabs a").evaluateAll((as) => as.filter((a) => { const r = a.getBoundingClientRect(); return r.right > innerWidth || r.left < 0; }).map((a) => a.textContent));
check(`all ${tabs} sheet tabs show on the screen (none hidden off to the side)`, !hidden.length, hidden.join(", "));
await P.locator(".loot-roll button", { hasText: /^Need$/ }).click().catch(() => {});
await api("/encounter", dm.token, "POST", { op: "end" });

// The DM on a phone too (they mostly use the laptop, but sometimes walk around with a phone).
for (const [name, path] of [["d01-party", "/"], ["d02-battle", "/battle"], ["d03-shops", "/shops"], ["d04-campaign", "/campaign"], ["d05-quests", "/quests"], ["d06-journal", "/journal"]])
  await page(D, name, path);

const hiddenNav = await D.locator(".top-nav a").evaluateAll((as) => as.filter((a) => { const r = a.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).map((a) => a.textContent));
check("every link in the DM's top menu shows on a phone", !hiddenNav.length, hiddenNav.join(", "));
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
bail();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
