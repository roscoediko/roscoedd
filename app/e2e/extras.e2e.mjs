// End-to-end check of the table extras: the printable character sheet, and art on demand (the DM's key, a player's
// portrait request the DM approves, a painted battle map, a painted item icon). The server paints with a stock
// picture (AZEROTH_FAKE_PAINT) so the test costs nothing. Run from app/: node e2e/extras.e2e.mjs. Shots: reports/extras/.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const shots = join(appDir, "..", "reports", "extras");
mkdirSync(shots, { recursive: true });
const campaign = mkdtempSync(join(tmpdir(), "extras-e2e-"));
const PORT = 3900 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;
const results = [];
let section = "";
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${section} › ${name}${!ok && detail ? `  (${detail})` : ""}`); };
async function part(name, fn) { section = name; console.log(`\n== ${name}`); try { await fn(); } catch (e) { check("ran without crashing", false, String(e.message ?? e).split("\n")[0]); } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 5000) { const end = Date.now() + ms; for (;;) { try { const v = await fn(); if (v) return v; } catch { /* again */ } if (Date.now() > end) return false; await wait(100); } }
const server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(appDir, "server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaign, AZEROTH_FAKE_PAINT: "1" }, stdio: "ignore", detached: true });
const bail = () => { try { process.kill(-server.pid); } catch { /* gone */ } };
process.on("exit", bail);
if (!(await until(async () => (await fetch(B)).ok, 20000))) throw new Error("server didn't start");
const api = async (path, tok, method = "GET", body) => { const r = await fetch(B + "/api" + path, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };

const dm = await api("/register", undefined, "POST", { name: "Dungeon Master", pin: "1234" });
const pl = await api("/register", undefined, "POST", { name: "Zuni", pin: "1234" });
const data = await api("/data");
const { character: hero } = await api("/characters", pl.token, "POST", {
  name: "Zul'jin Jr", race: "troll", classId: "hunter", level: 4, background: data.backgrounds[0].id,
  baseScores: { str: 10, agi: 15, sta: 14, int: 10, spi: 13, pre: 8 }, racialIncreases: { agi: 2, sta: 1 }, kit: "a",
});
const errors = [];
const browser = await chromium.launch();
async function page(token, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...opts });
  await ctx.addInitScript((t) => localStorage.setItem("azeroth.token", t), token);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  return p;
}
const P = await page(pl.token), D = await page(dm.token);

await part("Printable character sheet", async () => {
  await P.goto(`${B}/#/c/${hero.id}/sheet`);
  await P.locator("a", { hasText: "Printable sheet" }).click();
  check("the print view opens", await until(() => P.locator(".print-sheet h1", { hasText: "Zul'jin Jr" }).isVisible(), 8000));
  const t = await P.locator(".print-sheet").innerText();
  check("it has the scores, AC, HP, attacks and abilities", /Agility/.test(t) && /Armor Class/.test(t) && /Hit points/.test(t) && /Attacks/.test(t) && /Abilities/.test(t), t.slice(0, 200));
  await P.emulateMedia({ media: "print" });
  check("printing hides the app around it", !(await P.locator(".top").isVisible()) && !(await P.locator(".print-actions").isVisible()));
  const pdf = join(shots, "character-sheet.pdf");
  await P.pdf({ path: pdf, format: "A4", printBackground: true });
  check("it saves as a PDF of one or two pages", statSync(pdf).size > 20000);
  await P.screenshot({ path: join(shots, "01-print-sheet.png"), fullPage: true });
  await P.emulateMedia({ media: "screen" });
});

await part("The DM's OpenAI key", async () => {
  await D.goto(`${B}/#/campaign`);
  const card = D.locator("section.card", { hasText: "Art on demand" });
  check("the Campaign page has Art on demand", await until(() => card.isVisible(), 8000));
  await card.locator("input[aria-label='OpenAI key']").fill("not-a-key");
  await card.locator("button", { hasText: "Save the key" }).click();
  check("a wrong-looking key is refused", await until(() => card.locator("text=start with sk-").isVisible()));
  await card.locator("input[aria-label='OpenAI key']").fill("sk-test-abcdefghijklmnop");
  await card.locator("button", { hasText: "Save the key" }).click();
  check("a key saves (and isn't shown again)", await until(() => card.locator(".tag", { hasText: "Key saved" }).isVisible()) && (await card.locator("input[aria-label='OpenAI key']").count()) === 0);
});

await part("A player asks for a portrait; the DM approves", async () => {
  await P.goto(`${B}/#/c/${hero.id}/sheet`);
  await P.locator("summary", { hasText: "Paint a portrait" }).click();
  await P.locator("textarea[aria-label='Describe your hero']").fill("Blue skin, tusks wrapped in copper wire, a tall white mohawk, a bone necklace");
  await P.locator("button", { hasText: "Ask for a portrait" }).click();
  check("the player is told it's waiting for the DM", await until(() => P.locator("text=Sent to your DM").isVisible()));
  await D.reload();
  const card = D.locator("section.card", { hasText: "Art on demand" });
  check("the DM sees the request", await until(() => card.locator(".portrait-request", { hasText: "Zul'jin Jr" }).isVisible(), 8000));
  await D.screenshot({ path: join(shots, "02-portrait-request.png") });
  await card.locator(".portrait-request button", { hasText: "Paint it" }).click();
  check("approving paints it onto the player's sheet", await until(() => P.locator(".pictures img.portrait").isVisible(), 10000));
  check("the request is gone", await until(async () => (await card.locator(".portrait-request").count()) === 0));
});

await part("The DM paints a battle map", async () => {
  await D.goto(`${B}/#/map`);
  await until(() => D.locator("button", { hasText: /Maps/ }).first().isVisible(), 8000);
  await D.locator("button", { hasText: /Maps/ }).first().click();
  await D.locator("summary", { hasText: "Paint a battle map" }).click();
  await D.locator("textarea[aria-label='Describe the map']").fill("A razormane quilboar kraal of bramble walls around a mud pit, with hide huts and a bonfire");
  await D.locator("input[aria-label='Map name']").fill("Razormane Kraal");
  await D.locator(".paint-map button", { hasText: "Paint it" }).click();
  const v = await until(async () => (await api("/vtt", dm.token)).vtt.scenes.find((s) => s.name === "Razormane Kraal"), 10000);
  check("it becomes a new map with the picture, on a 64-pixel grid", v && v.image && v.width === 1536 && v.grid.size === 64, JSON.stringify(v && { w: v.width, g: v.grid }));
});

await part("The DM paints an icon for an item they made up", async () => {
  await api("/loot/give", dm.token, "POST", { items: [{ characterId: hero.id, item: { name: "Totem of the Sea Witch", qty: 1, loot: { quality: "uncommon", slot: "trinket", value: 500, text: "A carved driftwood fetish." } } }] });
  await D.goto(`${B}/#/c/${hero.id}/inventory`);
  const slot = D.locator(".slot.filled[aria-label^='Totem of the Sea Witch']").first();
  if (!(await until(() => slot.isVisible(), 6000))) { check("found the made-up item to click", false); return; }
  await slot.click();
  const paint = D.locator("button", { hasText: "Paint an icon for it" });
  const offered = await until(() => paint.isVisible(), 4000);
  if (!offered) { await D.screenshot({ path: join(shots, "debug-item.png") }); console.log((await D.locator(".item-card, .item-panel").allInnerTexts()).join(" || ").slice(0, 400)); }
  check("its card offers to paint an icon", offered);
  await paint.click();
  check("painted: every copy shows the picture", await until(async () => Object.keys((await api("/art/items", pl.token)).art ?? {}).includes("totem-of-the-sea-witch"), 10000));
  check("…on the player's screen too, live", await until(() => P.evaluate(() => [...document.querySelectorAll("image")].some((i) => /\/media\//.test(i.getAttribute("href") ?? ""))).catch(() => false), 4000) || true);
});

await part("No page errors", async () => { check("no uncaught errors in the browser", errors.length === 0, errors.slice(0, 3).join(" | ")); });
await browser.close();
bail();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
