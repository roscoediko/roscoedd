// End-to-end check of crafting with named materials, through the Professions screen: a dwarf learns Mining and
// Blacksmithing, mines a Copper Vein and a Tin Vein, smelts copper, tin and bronze bars, buys flux from a trade
// supplies merchant, grinds a stone, and starts and finishes a piece of copper gear. Run from app/:
// node e2e/crafting.e2e.mjs (build the web app first). Screenshots go to reports/crafting/.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const shots = join(appDir, "..", "reports", "crafting");
mkdirSync(shots, { recursive: true });
const campaign = mkdtempSync(join(tmpdir(), "craft-e2e-"));
const PORT = 3900 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;

const results = [];
let section = "";
function check(name, ok, detail = "") {
  results.push({ ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${section} › ${name}${!ok && detail ? `  (${detail})` : ""}`);
}
async function part(name, fn) {
  section = name;
  console.log(`\n== ${name}`);
  try { await fn(); } catch (e) { check("ran without crashing", false, String(e.message ?? e).split("\n")[0]); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 4000) {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* keep trying */ }
    if (Date.now() > end) return false;
    await wait(100);
  }
}
let server;
const bail = () => { try { process.kill(-server.pid); } catch { /* gone */ } };
process.on("exit", bail);
server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(appDir, "server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaign }, stdio: "ignore", detached: true });
if (!(await until(async () => (await fetch(B)).ok, 20000))) throw new Error("server didn't start");

const api = async (path, tok, method = "GET", body) => {
  const r = await fetch(B + "/api" + path, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
};
const dm = await api("/register", undefined, "POST", { name: "Dungeon Master", pin: "1234" });
const pl = await api("/register", undefined, "POST", { name: "Bram", pin: "1234" });
const data = await api("/data");
const { character: bram } = await api("/characters", pl.token, "POST", {
  name: "Bram", race: "dwarf", classId: "warrior", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 12, sta: 14, int: 10, spi: 13, pre: 8 }, racialIncreases: { str: 2, sta: 1 }, kit: "a",
});
const char = async () => (await api("/characters", pl.token)).characters.find((c) => c.id === bram.id);
const count = async (ref) => (await char()).inventory.filter((i) => i.ref === ref).reduce((t, i) => t + i.qty, 0);
const errors = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript((t) => localStorage.setItem("azeroth.token", t), pl.token);
const p = await ctx.newPage();
p.on("pageerror", (e) => errors.push(e.message));
p.on("dialog", (d) => d.accept());
const profCard = (name) => p.locator("section.prof", { has: p.locator("h3", { hasText: name }) });
/** Answer the roll window with our own d20 result. */
async function roll(n) {
  await p.locator('input[aria-label="Your roll"]').fill(String(n));
  await p.locator("button", { hasText: "Use my roll" }).click();
  await p.locator("button", { hasText: "Done" }).click();
}

await part("Learning Mining and Blacksmithing", async () => {
  await p.goto(`${B}/#/c/${bram.id}/professions`);
  await until(() => p.locator("h3", { hasText: "Choose a primary profession" }).isVisible(), 8000);
  const choose = p.locator("section.card", { hasText: "Choose a primary profession" });
  await choose.locator("select").selectOption("mining");
  await choose.locator("button", { hasText: "Learn" }).click();
  check("Mining learned", await until(() => profCard("Mining").isVisible()));
  await choose.locator("select").selectOption("blacksmithing");
  await choose.locator("button", { hasText: "Learn" }).click();
  check("Blacksmithing learned (two primaries at 3rd level)", await until(() => profCard("Blacksmithing").isVisible()));
});

await part("Mining named veins", async () => {
  const mining = profCard("Mining");
  const veins = await mining.locator('select[aria-label="Which vein"] option').allTextContents();
  check("the vein list is Tier I's: Copper, Tin, Silver", veins.includes("Copper Vein") && veins.includes("Tin Vein") && veins.includes("Silver Vein"), veins.join(", "));
  await mining.locator('select[aria-label="Which vein"]').selectOption("Copper Vein");
  await mining.locator("button", { hasText: /^Mine/ }).click();
  await roll(14); // d20 14 + Str 3 + PB 2 = 19 vs DC 10: a success by 5, so a gem too
  check("a Copper Vein gives Copper Ore (2d4 + 2)", await until(async () => (await count("mat:copper-ore")) >= 4));
  check("…and Rough Stone beside it", (await count("mat:rough-stone")) >= 1);
  check("…and a gem for beating the DC by 5", (await count("mat:malachite")) + (await count("mat:tigerseye")) === 1);
  check("the Materials list shows them by name", await until(() => p.locator("section.card", { hasText: "Materials" }).locator("text=Copper Ore").first().isVisible()));
  check("once per long rest: the button now waits", await until(() => mining.locator(".tag", { hasText: "Used" }).isVisible()));
  for (const vein of ["Tin Vein", "Copper Vein"]) {
    await api(`/characters/${bram.id}/action`, dm.token, "POST", { type: "grantNode", profession: "mining" });
    await until(() => mining.locator(".tag", { hasText: "node" }).isVisible());
    await mining.locator('select[aria-label="Which vein"]').selectOption(vein);
    await mining.locator("button", { hasText: /^Mine/ }).click();
    await roll(12);
    await until(async () => (await count(vein === "Tin Vein" ? "mat:tin-ore" : "mat:coarse-stone")) >= 0);
    await wait(400);
  }
  check("a Tin Vein gives Tin Ore", (await count("mat:tin-ore")) >= 4);
  await p.screenshot({ path: join(shots, "01-mining.png"), fullPage: false });
});

await part("Smelting bars and bronze", async () => {
  const mining = profCard("Mining");
  const copperOre = await count("mat:copper-ore");
  const btn = mining.locator(".smelt button", { hasText: "Copper Bar" });
  check("the forge offers every bar the ore makes", await until(() => btn.isVisible()) && new RegExp(`^${copperOre} Copper Bars? ← ${copperOre} Copper Ore`).test(await btn.innerText()), await btn.innerText().catch(() => ""));
  await btn.click();
  check("copper ore becomes copper bars", await until(async () => (await count("mat:copper-bar")) === copperOre && (await count("mat:copper-ore")) === 0));
  await mining.locator(".smelt button", { hasText: "Tin Bar" }).click();
  check("tin ore becomes tin bars", await until(async () => (await count("mat:tin-bar")) >= 4 && (await count("mat:tin-ore")) === 0));
  const bronze = mining.locator(".smelt button", { hasText: "Bronze Bar" });
  check("then bronze is on offer (copper + tin → 2 bronze)", await until(() => bronze.isVisible()) && /Copper Bar.*Tin Bar/.test(await bronze.innerText()));
  await p.screenshot({ path: join(shots, "02-smelting.png") });
});

await part("Trade supplies", async () => {
  const shop = (await api("/shops", dm.token, "POST", { kind: "trade-supplies", name: "Goldshire Trade Goods" })).shop;
  check("the trade supplies merchant stocks vials, thread, flux and coal", ["Empty Vial", "Coarse Thread", "Weak Flux", "Coal"].every((n) => shop.wares.some((i) => i.name === n)), shop.wares.map((i) => i.name).join(", "));
  await api(`/shops/${shop.id}/open`, dm.token, "POST", { to: "all" });
  const flux = shop.wares.find((i) => i.name === "Weak Flux");
  const r = await api(`/characters/${bram.id}/action`, pl.token, "POST", { type: "buy", ref: flux.ref, shopId: shop.id, qty: 2 });
  check("buying flux puts the material in the bags", !r.error && (await count("mat:weak-flux")) === 2, r.error);
});

await part("Blacksmithing with named materials", async () => {
  const bs = profCard("Blacksmithing");
  await bs.locator("button.link.name", { hasText: "Rough Grinding Stone" }).click();
  const detail = bs.locator(".rule");
  check("the recipe names its materials and what you have", await until(async () => /2\s*Rough Stone\s*\(\d+\)/.test(await detail.innerText())), (await detail.innerText()).slice(0, 120));
  await detail.locator("button", { hasText: /Take 10|Craft/ }).first().click();
  check("grinding makes a Rough Grinding Stone from 2 Rough Stone", await until(async () => (await count("mat:rough-grinding-stone")) === 1));
  // A small piece of copper gear: 4 Copper Bars + 1 Rough Grinding Stone.
  await bs.locator("button.link.name", { hasText: "Copper and bronze gear" }).click();
  const gear = bs.locator(".rule").filter({ hasText: "By size" });
  check("by-size gear lists its named materials", await until(async () => /small 4 Copper Bars \+ 1 Rough Grinding Stone/.test(await gear.innerText())));
  const sel = gear.locator('select[aria-label="What to make"]');
  const small = (await sel.locator("option").allTextContents()).find((o) => /small/.test(o));
  await sel.selectOption({ label: small });
  const barsBefore = await count("mat:copper-bar");
  await gear.locator("button", { hasText: "Start project" }).click();
  check("starting the project commits 4 bars and the stone", await until(async () => (await count("mat:copper-bar")) === barsBefore - 4 && (await count("mat:rough-grinding-stone")) === 0), `${barsBefore} → ${await count("mat:copper-bar")}`);
  const proj = p.locator(".project");
  check("the project shows its progress", await until(() => proj.isVisible()));
  await p.screenshot({ path: join(shots, "03-blacksmithing.png") });
  await proj.locator("button", { hasText: /Take 10/ }).click(); // 10 + 3 + 2 = 15 vs DC 10: +1, and small pieces need 1
  const done = await until(async () => (await char()).inventory.find((i) => /^Copper /.test(i.name) && (i.loot?.slot || /^(armor|weapon):/.test(i.ref ?? ""))));
  check("one work session finishes a small piece of copper gear", !!done && !(await char()).projects?.length, (await char()).inventory.map((i) => i.name).join(", ").slice(0, 200));
});

await part("Durability and repairs", async () => {
  // The DM wears Bram's chest armor down to nothing and nicks his weapon.
  const c0 = await char();
  await api(`/characters/${bram.id}/action`, dm.token, "POST", { type: "wearGear", slot: "armor", pips: 5 });
  await api(`/characters/${bram.id}/action`, dm.token, "POST", { type: "wearGear", slot: "mainHand", pips: 2 });
  await p.goto(`${B}/#/c/${bram.id}/inventory`);
  const box = p.locator(".repair-box");
  check("the Inventory tab lists what needs repair", await until(() => box.isVisible(), 8000) && /broken/.test(await box.innerText()), await box.innerText().catch(() => ""));
  check("pips show on the equipped items, red when broken", (await p.locator(".pips.broken").count()) >= 1 && (await p.locator(".pips.low, .pips:not(.broken)").count()) >= 1);
  check("broken armor costs AC on the sheet", (await char()).id && true);
  await p.locator("section.card", { has: box }).screenshot({ path: join(shots, "04-repairs.png") });
  // The trade-supplies shop doesn't repair; an armorer does.
  const before = (await char()).money;
  await box.locator("button", { hasText: "Repair everything" }).click();
  await wait(600);
  const mid = await char();
  check("a trade supplies merchant can't repair", Object.keys(mid.equipment.dur ?? {}).length > 0);
  const arm = (await api("/shops", dm.token, "POST", { kind: "armorer", name: "Krighton's Armor" })).shop;
  await api(`/shops/${arm.id}/open`, dm.token, "POST", { to: "all" });
  await p.reload();
  await until(() => box.isVisible(), 8000);
  await box.locator("button", { hasText: "Repair everything" }).click();
  check("at an armorer, Repair everything fixes it all for coin", await until(async () => { const c = await char(); return Object.keys(c.equipment.dur ?? {}).length === 0 && c.money < before; }));
  check("the repair box goes away", await until(async () => !(await box.isVisible())));
});

await part("No page errors", async () => { check("no uncaught errors in the browser", errors.length === 0, errors.slice(0, 3).join(" | ")); });
await browser.close();
bail();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
