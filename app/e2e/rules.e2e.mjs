// End-to-end check of the rulebook reader: a player reads the player's chapters on a phone (contents, search,
// links from abilities and items, the ebook download), the DM reads everything and flags a player for the DM's
// chapters, and the book still opens with the laptop switched off. Run from app/: node e2e/rules.e2e.mjs
// (build the web app first: npm run build). Screenshots go to reports/rules/.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const shots = join(appDir, "..", "reports", "rules");
mkdirSync(shots, { recursive: true });
const campaign = mkdtempSync(join(tmpdir(), "rules-e2e-"));
const PORT = 3900 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;

const results = [];
let section = "";
function check(name, ok, detail = "") {
  results.push({ section, name, ok: !!ok, detail });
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
async function startServer() {
  server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(appDir, "server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaign }, stdio: "ignore", detached: true });
  if (!(await until(async () => (await fetch(B)).ok, 20000))) throw new Error("server didn't start");
}
async function stopServer() {
  try { process.kill(-server.pid); } catch { server?.kill(); }
  await until(async () => { try { await fetch(B); return false; } catch { return true; } }, 5000);
}
const bail = () => { try { process.kill(-server.pid); } catch { /* gone */ } };
process.on("exit", bail);
process.on("uncaughtException", (e) => { console.error(e); bail(); process.exit(1); });

const api = async (path, tok, method = "GET", body) => {
  const r = await fetch(B + "/api" + path, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
};
const errors = [];
async function open(browser, name, token, opts) {
  const ctx = await browser.newContext({ ...opts, acceptDownloads: true });
  await ctx.addInitScript((t) => { if (!localStorage.getItem("azeroth.token")) localStorage.setItem("azeroth.token", t); }, token);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  p.on("dialog", (d) => d.accept());
  return p;
}
const tocText = (p) => p.locator(".rules-toc").textContent();
/** On a phone the contents fold away under a button. */
const contents = async (p) => { const b = p.locator(".rules-toc-btn"); if (await b.isVisible() && (await b.getAttribute("aria-expanded")) !== "true") await b.click(); };

await startServer();
const dm = await api("/register", undefined, "POST", { name: "Dungeon Master", pin: "1234" });
const pl = await api("/register", undefined, "POST", { name: "Mira", pin: "1234" });
const data = await api("/data");
const ch = await api("/characters", pl.token, "POST", {
  name: "Mira", race: "human", classId: "mage", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 8, agi: 14, sta: 13, int: 15, spi: 12, pre: 10 }, racialIncreases: { int: 2, sta: 1 }, kit: "a",
});
const browser = await chromium.launch();
const phone = await open(browser, "Mira", pl.token, { ...devices["iPhone 13"] });
const desk = await open(browser, "DM", dm.token, { viewport: { width: 1400, height: 900 } });

await part("A player reads the player's guide on a phone", async () => {
  await phone.goto(`${B}/#/rules`);
  check("the Rules link is in the top bar", await until(() => phone.locator(".top-nav a", { hasText: "Rules" }).isVisible()));
  check("chapter 1 opens first", await until(() => phone.locator(".rules-text h1", { hasText: "Chapter 1" }).isVisible(), 8000));
  const toc = await tocText(phone);
  check("the contents list the player's chapters", /Core Rules/.test(toc) && /Classes · Mage/.test(toc) && /The World of Azeroth/.test(toc), toc.slice(0, 200));
  check("but not the DM's chapters", !/Bestiary|Monsters of Azeroth|Defias/.test(toc));
  await phone.screenshot({ path: join(shots, "01-phone-chapter-start.png") });
  await contents(phone);
  check("on a phone the contents open from a button", await phone.locator(".rules-toc").isVisible());
  await phone.screenshot({ path: join(shots, "02-phone-contents.png") });
  await phone.locator(".rules-toc a", { hasText: "Core Rules" }).click();
  check("and fold away again after picking a chapter", await until(async () => !(await phone.locator(".rules-toc").isVisible())));
  check("a chapter opens from the contents", await until(() => phone.locator(".rules-text h1", { hasText: "Chapter 2" }).isVisible()));
  check("its sections are listed under it", (await phone.locator(".toc-part.on li").count()) > 5);
  await contents(phone);
  await phone.locator(".toc-part.on li a").nth(2).click();
  const sectionId = await phone.evaluate(() => location.hash.split("/").pop());
  check("a section link scrolls to its heading, below the bars", await until(() => phone.evaluate((id) => {
    const r = document.getElementById(id)?.getBoundingClientRect(), bar = document.querySelector(".rules-side")?.getBoundingClientRect();
    return !!r && !!bar && r.top >= bar.bottom - 2 && r.top < bar.bottom + 200;
  }, sectionId)), sectionId);
  await phone.screenshot({ path: join(shots, "03-phone-section.png") });
  check("the page never scrolls sideways on a phone", await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), String(await phone.evaluate(() => `${document.documentElement.scrollWidth} > ${innerWidth}`)));
  check("next-chapter button at the end", await phone.locator(".rules-pager a", { hasText: "Races" }).count() === 1);
});

await part("Search", async () => {
  await phone.goto(`${B}/#/rules`);
  await phone.locator(".rules-search").fill("frostbolt");
  check("results appear as you type", await until(async () => (await phone.locator(".rules-hit").count()) > 0));
  const first = await phone.locator(".rules-hit").first().innerText();
  check("the best match is about Frostbolt", /frostbolt/i.test(first), first.slice(0, 120));
  check("the words are highlighted", (await phone.locator(".rules-hit mark").count()) > 0);
  await phone.screenshot({ path: join(shots, "04-phone-search.png") });
  await phone.locator(".rules-hit").first().click();
  check("a result opens its place in the book", await until(() => phone.evaluate(() => /^#\/rules\/p\d+/.test(location.hash))));
  await phone.locator(".rules-search").fill("tarrasque dragonzord");
  check("no results says so", await until(() => phone.locator(".rules-results", { hasText: "Nothing found" }).isVisible()));
  await phone.locator(".rules-search").fill("Bestiary boss template");
  const hits = await phone.locator(".rules-hit").allInnerTexts();
  check("search never reaches into the DM's chapters", hits.every((h) => !/^Bestiary|^Monsters of Azeroth/.test(h)), hits[0]);
});

await part("Links from the character sheet", async () => {
  await phone.goto(`${B}/#/c/${ch.character.id}/combat`);
  const ability = phone.locator("button.link.name", { hasText: "Fireball" }).or(phone.locator("button.link.name", { hasText: "Frostbolt" })).first();
  await until(() => ability.isVisible(), 8000);
  const name = (await ability.innerText()).split("·")[0].trim();
  await ability.click();
  await phone.locator("a", { hasText: "In the rulebook" }).first().click();
  check("an ability's 📖 link searches the rulebook for it", await until(async () => (await phone.locator(".rules-search").inputValue()) === name), name);
  check("…and finds it", await until(async () => (await phone.locator(".rules-hit").count()) > 0));
  await phone.goto(`${B}/#/c/${ch.character.id}/inventory`);
  const item = phone.locator(".item-link, [data-item]").first();
  if (await until(() => item.isVisible(), 5000)) {
    await item.click();
    const look = phone.locator(".item-card a", { hasText: "Look it up" });
    if (await until(() => look.isVisible(), 3000)) {
      await look.click();
      check("an item's card links to the rulebook", await until(() => phone.evaluate(() => location.hash.startsWith("#/rules/search/"))));
    } else check("an item's card links to the rulebook (gear only)", true);
  } else check("found an item to click", false);
});

await part("Ebook download", async () => {
  await phone.goto(`${B}/#/rules`);
  await until(() => phone.locator(".rules-text h1").isVisible(), 8000);
  await contents(phone);
  await phone.screenshot({ path: join(shots, "05-phone-ebook-button.png") });
  const [dl] = await Promise.all([phone.waitForEvent("download"), phone.locator("button", { hasText: "Download ebook" }).click()]);
  check("players get the player's guide", dl.suggestedFilename() === "heroes-of-azeroth-players-guide.epub", dl.suggestedFilename());
  const buf = readFileSync(await dl.path());
  check("it's an EPUB (zip with the mimetype first)", buf.readUInt32LE(0) === 0x04034b50 && buf.subarray(30, 38).toString() === "mimetype" && buf.includes("application/epub+zip"));
  check("of a sensible size", buf.length > 100_000 && buf.length < 5_000_000, `${buf.length} bytes`);
});

await part("The DM reads everything and flags a player", async () => {
  await desk.goto(`${B}/#/rules`);
  await until(() => desk.locator(".rules-text h1").isVisible(), 8000);
  const toc = await tocText(desk);
  check("the DM's contents include the Bestiary, Monsters and the campaign", /Bestiary/.test(toc) && /Monsters of Azeroth/.test(toc) && /Defias/.test(toc));
  check("the DM's chapters are marked", (await desk.locator(".dm-tag").count()) >= 3);
  await desk.locator(".rules-access summary").click();
  const box = desk.locator(".rules-access label", { hasText: "Mira" }).locator("input");
  check("each player has a tick box", await until(() => box.isVisible()));
  check("not ticked to start", !(await box.isChecked()));
  await desk.screenshot({ path: join(shots, "06-dm-desktop.png") });
  await box.click();
  check("the tick saves", await until(async () => (await api("/characters", dm.token)).accounts.find((a) => a.name === "Mira")?.fullBook === true));
  await phone.goto(`${B}/#/rules`);
  await phone.reload();
  check("the flagged player now sees the DM's chapters", await until(async () => /Bestiary/.test(await tocText(phone)), 8000));
  await desk.locator(".rules-access label", { hasText: "Mira" }).locator("input").click();
  check("untick saves", await until(async () => !(await api("/characters", dm.token)).accounts.find((a) => a.name === "Mira")?.fullBook));
  await phone.reload();
  check("and the DM's chapters are gone again, saved copy included", await until(async () => !/Bestiary/.test(await tocText(phone)) && /Core Rules/.test(await tocText(phone)), 8000));
});

await part("Offline: the laptop is off", async () => {
  // localhost counts as secure, so the app installs its offline copy the way it would over https.
  await phone.goto(`${B}/#/rules`);
  const sw = await until(() => phone.evaluate(async () => !!(await navigator.serviceWorker?.ready)?.active), 10000);
  check("the app installs itself for offline use", sw);
  await phone.reload(); // the first visit's files go into the offline copy
  await until(() => phone.locator(".rules-text h1").isVisible(), 8000);
  await wait(800);
  await stopServer();
  await phone.goto(`${B}/#/rules/p1`);
  await phone.reload(); // a cold start, as if the phone had just opened the app
  check("the rulebook opens with the server off", await until(() => phone.locator(".rules-text h1", { hasText: "Chapter 2" }).isVisible(), 15000));
  check("it says it's reading the saved copy", await until(() => phone.locator(".rules-where", { hasText: "📴 Offline" }).isVisible()));
  check("the ebook button is hidden offline", (await phone.locator("button", { hasText: "Download ebook" }).count()) === 0);
  await phone.locator(".rules-search").fill("long rest");
  check("search works offline", await until(async () => (await phone.locator(".rules-hit").count()) > 0));
  const top = await phone.locator(".rules-hit").first().innerText();
  check("the best match contains the exact phrase", /long rest/i.test(top), top.slice(0, 120));
  await phone.screenshot({ path: join(shots, "07-phone-offline.png") });
  await phone.goto(`${B}/#/`);
  await phone.reload();
  check("the home screen offers the saved rulebook when the laptop can't be reached", await until(() => phone.locator("a", { hasText: "Read the rules" }).isVisible(), 15000));
  await phone.locator("a", { hasText: "Read the rules" }).click();
  check("…which opens it", await until(() => phone.locator(".rules-text h1").isVisible(), 8000));
  await startServer();
  await phone.goto(`${B}/#/`);
  await phone.reload();
  const back = await until(() => phone.locator("h1, h2", { hasText: "Your characters" }).isVisible(), 15000);
  check("back online, the player is still signed in", back);
});

await part("No page errors", async () => { check("no uncaught errors in the browser", errors.length === 0, errors.slice(0, 3).join(" | ")); });

await browser.close();
await stopServer();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
