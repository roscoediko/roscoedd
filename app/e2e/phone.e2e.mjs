// End-to-end checks of the web app on a phone (iPhone 13, 390px wide, touch): nothing makes a page wider than the
// screen, the DM's header stays reachable, area spells aim before they cast on a touch screen, tap targets are
// finger-sized, the "your turn" toast doesn't swallow taps, and a page that lost its connection catches up when it
// reconnects (including a campaign switch). Run from app/:  npm run build && node e2e/phone.e2e.mjs
// Prints PASS/FAIL per check and exits non-zero if anything failed.

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const campaign = mkdtempSync(join(tmpdir(), "phone-e2e-"));
const PORT = Number(process.env.PORT) || 4210 + Math.floor(Math.random() * 10);
const B = `http://localhost:${PORT}`;
const PHONE = { ...devices["iPhone 13"] };

const results = [];
let section = "";
function check(name, ok, detail = "") {
  results.push({ section, name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${section} › ${name}${detail ? `  (${detail})` : ""}`);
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
  try { process.kill(-server.pid); } catch { server.kill(); }
  await until(async () => { try { await fetch(B); return false; } catch { return true; } }, 5000);
}
const api = async (path, tok, method = "GET", body) => {
  const r = await fetch(B + "/api" + path, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
};

const errors = [];
async function signIn(browser, name, pin) {
  const ctx = await browser.newContext(PHONE);
  // Lets the test cut the page's live connection and keep it down (reconnects go nowhere) until it's let back.
  await ctx.addInitScript(() => {
    const W = window.WebSocket;
    window.__ws = [];
    window.__blockWs = false;
    window.WebSocket = class extends W {
      constructor(url, p) { super(window.__blockWs ? "ws://127.0.0.1:9/" : url, p); window.__ws.push(this); }
    };
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  p.on("dialog", (d) => d.accept());
  await p.goto(B);
  const i = p.locator("input");
  await i.nth(0).fill(name);
  await i.nth(1).fill(pin);
  await p.locator("button", { hasText: "Sign in" }).click();
  await p.waitForSelector(".top .who", { timeout: 5000, state: "attached" });
  return p;
}
const go = async (page, hash) => { await page.goto(B + "/#" + hash); await wait(500); };
/** How much wider than the screen the page is (0 when it fits). */
const overflow = (page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
/** Whether a tap at the middle of this element lands on it (nothing on top, and it's on screen). */
const tappable = (loc) => loc.evaluate((el) => {
  const r = el.getBoundingClientRect();
  if (r.right > innerWidth || r.left < 0 || r.bottom > innerHeight || r.top < 0) return false;
  const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return !!hit && (hit === el || el.contains(hit));
});
const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; });

// ================================================================= setup
await startServer();
const browser = await chromium.launch();
const dmTok = (await api("/register", null, "POST", { name: "DM", pin: "1111" })).token;
const aTok = (await api("/register", null, "POST", { name: "Ana", pin: "2222" })).token;
const mage = (await api("/characters", aTok, "POST", {
  name: "Frostyna Longname", race: "human", classId: "mage", level: 9, background: "alliance-footman-horde-grunt", racialIncreases: { int: 2, sta: 1 },
  baseScores: { str: 8, sta: 14, agi: 13, spi: 12, pre: 10, int: 15 }, skills: ["Arcana", "History"], expertise: [], kit: "a",
})).character;
const scene = (await api("/vtt", dmTok, "POST", { op: "createScene", name: "Frozen field", cols: 24, rows: 16 })).scene;
await api("/vtt", dmTok, "POST", { op: "activate", sceneId: scene.id });
await api("/vtt", dmTok, "POST", { op: "addToken", sceneId: scene.id, characterId: mage.id });
const vttOf = async () => (await api("/vtt", dmTok)).vtt.scenes.find((s) => s.id === scene.id);
const mt = (await vttOf()).tokens.find((t) => t.characterId === mage.id);
await api("/vtt", dmTok, "POST", { op: "move", sceneId: scene.id, tokenId: mt.id, x: 2, y: 2 });
const shop = (await api("/shops", dmTok, "POST", { kind: "general", name: "Crossroads Store" })).shop;
const charOf = async () => (await api(`/characters/${mage.id}`, aTok)).character;
/** A fight: the given monsters, the mage joins it (her own Start combat), and the DM moves on until it's her turn. */
async function fightUntilHerTurn(monsters) {
  await api("/encounter", dmTok, "POST", { op: "end" });
  for (const [name, init] of monsters) await api("/encounter", dmTok, "POST", { op: "addMonster", name, init });
  await api(`/characters/${mage.id}/action`, aTok, "POST", { type: "startCombat", initiative: 10 });
  for (let i = 0; i < 6; i++) {
    const e = (await api("/encounter", dmTok)).encounter;
    if (e.active && e.entries[e.turn]?.characterId === mage.id) return e;
    await api("/encounter", dmTok, "POST", { op: "next" });
  }
  return null;
}

const dm = await signIn(browser, "DM", "1111");
const ana = await signIn(browser, "Ana", "2222");

await part("The DM's pages fit a phone and the header stays reachable", async () => {
  for (const route of ["/", "/battle", "/shops", "/campaign", "/quests", "/map"]) {
    await go(dm, route);
    const o = await overflow(dm);
    check(`${route} is no wider than the screen`, o <= 0, `${o}px too wide`);
  }
  await go(dm, "/");
  for (const label of ["Handouts", "Music and sounds", "Mute sounds"]) check(`the ${label} button can be tapped`, await tappable(dm.locator(`.top button[aria-label="${label}"]`)));
  check("Sign out can be tapped", await tappable(dm.locator(".top button", { hasText: "Sign out" })));
  for (const link of ["Map", "Battle", "Shops", "Campaign", "Quests", "Party"]) check(`the ${link} link can be tapped`, await tappable(dm.locator(".top a.nav-link", { hasText: link })));
  const dmTop = (await box(dm.locator(".top"))).h, anaTop = (await box(ana.locator(".top"))).h;
  check("the DM's header takes at most two rows", dmTop <= 130, `${dmTop}px`);
  check("a player's header is one row", anaTop <= 80, `${anaTop}px`);
  await dm.locator(".top a.nav-link", { hasText: "Quests" }).click();
  check("tapping Quests opens it", await until(async () => dm.url().endsWith("#/quests")));
});

await part("Quest Library rows wrap on a phone", async () => {
  await go(dm, "/quests");
  await dm.locator("button", { hasText: "Quest library" }).click();
  await wait(400);
  const o = await overflow(dm);
  check("the library page is no wider than the screen", o <= 0, `${o}px too wide`);
  const worst = await dm.locator(".library-row button", { hasText: "Preview" }).evaluateAll((els) => Math.max(...els.map((e) => e.getBoundingClientRect().right)));
  check("every Preview button is on screen", worst <= 390, `right edge at ${worst}`);
});

await part("The shop editor fits its card", async () => {
  await go(dm, "/shops");
  await dm.locator("button", { hasText: "Edit" }).first().click();
  await wait(400);
  const t = await box(dm.locator("table.shop").first());
  check("the shop's table has rows", (await dm.locator("table.shop tbody tr").count()) > 0);
  const o = await overflow(dm);
  check("the Shops page is no wider than the screen", o <= 0, `${o}px too wide`);
  const x = await box(dm.locator("table.shop tbody tr button[aria-label^='Remove']").first());
  check("each row's remove ✕ is on screen", x.r <= 390 - 16, `✕ right edge at ${x.r}, table right ${t.r}`);
});

await part("The player's sheet doesn't scroll sideways", async () => {
  await go(ana, `/c/${mage.id}/sheet`);
  check("the sheet shows the weapon table", (await ana.locator("table.attacks").count()) === 1);
  const o = await overflow(ana);
  check("the Sheet tab is no wider than the screen", o <= 0, `${o}px too wide`);
  // On the narrowest phones (320px) the weapon table can't fit at all: it scrolls in its card, the page doesn't.
  await ana.setViewportSize({ width: 320, height: 568 });
  await wait(300);
  const o2 = await overflow(ana);
  check("…nor on a 320px phone", o2 <= 0, `${o2}px too wide`);
  await ana.setViewportSize(PHONE.viewport);
});

await part("Tap targets are finger-sized", async () => {
  check("the phone reports a coarse pointer", await ana.evaluate(() => matchMedia("(pointer: coarse)").matches));
  await go(ana, `/c/${mage.id}/sheet`);
  for (const label of ["Handouts", "Mute sounds"]) { const b = await box(ana.locator(`.top button[aria-label="${label}"]`)); check(`${label} is at least 40px`, b.h >= 40 && b.w >= 40, `${b.w}x${b.h}`); }
  const so = await box(ana.locator(".top button", { hasText: "Sign out" }));
  check("Sign out is at least 40px tall", so.h >= 40, `${so.w}x${so.h}`);
  const items = await ana.locator("button.item-link").evaluateAll((els) => Math.min(...els.map((e) => e.getBoundingClientRect().height)));
  check("item names are at least 36px tall", items >= 36, `${items}px`);
  await go(dm, "/quests");
  await dm.locator("button", { hasText: "Quest library" }).click();
  await wait(300);
  const small = await dm.locator("button.small").evaluateAll((els) => Math.min(...els.filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().height)));
  check("small buttons are at least 40px tall", small >= 40, `${small}px`);
  const cb = await dm.locator(".library-row input[type=checkbox]").first().evaluate((e) => e.getBoundingClientRect().width);
  check("checkboxes are at least 20px", cb >= 20, `${cb}px`);
});

await part("Aiming an area spell on a touch screen", async () => {
  await go(ana, `/c/${mage.id}/abilities`);
  await ana.locator("ul.abilities li", { hasText: "Blizzard" }).first().locator("button.place-area").tap();
  check("the map opens with the spell ready", await until(async () => ana.url().includes("#/map") && await ana.locator(".cast-banner").isVisible()));
  await wait(600);
  const banner = await box(ana.locator(".cast-banner"));
  const board = await box(ana.locator(".board"));
  const tools = await box(ana.locator(".map-tools"));
  check("the banner is wide enough to read (not a one-word column)", banner.w >= 300 && banner.h <= 120, `${Math.round(banner.w)}x${Math.round(banner.h)}`);
  check("the banner doesn't cover the map tools", banner.y >= tools.b, `banner top ${banner.y}, tools bottom ${tools.b}`);
  check("the banner sits on the board", banner.y >= board.y && banner.b <= board.b + 1);
  check("the banner tells a touch screen to tap to aim", /tap/i.test(await ana.locator(".cast-banner").innerText()));
  await ana.evaluate(() => scrollTo(0, 0));
  check("zoom + can still be tapped", await tappable(ana.locator("button[aria-label='Zoom in']")));
  const mana = (await charOf()).state.resource;
  const spot = { x: board.x + board.w * 0.5, y: board.y + board.h * 0.3 };
  await ana.touchscreen.tap(spot.x, spot.y);
  await wait(800);
  check("one tap doesn't cast: no Mana spent", (await charOf()).state.resource === mana);
  check("…the banner stays, showing who'd be caught", /caught/.test(await ana.locator(".cast-banner").innerText()));
  check("…with a Cast button", await ana.locator(".cast-banner button", { hasText: /^Cast$/ }).isVisible());
  await ana.touchscreen.tap(spot.x + 3, spot.y + 2);
  check("a second tap on the same spot casts it", await until(async () => (await charOf()).state.resource < mana));
  check("…and the banner goes", await until(async () => !(await ana.locator(".cast-banner").isVisible())));
  // Again, this time aiming with one tap and casting with the button.
  const mana2 = (await charOf()).state.resource;
  await go(ana, `/c/${mage.id}/abilities`);
  await ana.locator("ul.abilities li", { hasText: "Blizzard" }).first().locator("button.place-area").tap();
  await until(async () => ana.locator(".cast-banner").isVisible());
  await wait(600);
  await ana.touchscreen.tap(spot.x, spot.y);
  await wait(500);
  check("aiming again spends nothing", (await charOf()).state.resource === mana2);
  await ana.locator(".cast-banner button", { hasText: /^Cast$/ }).tap();
  check("the Cast button casts it", await until(async () => (await charOf()).state.resource < mana2));
});

await part("The 'your turn' toast doesn't swallow taps", async () => {
  await go(ana, `/c/${mage.id}/combat`);
  check("it's her turn in a fight", await fightUntilHerTurn([["Kobold", 1]]));
  const shown = await until(async () => /Your turn/.test(await ana.locator(".toast").innerText()));
  check("the toast says it's her turn", shown);
  if (shown) {
    const t = await box(ana.locator(".toast"));
    check("it sits at the top, under the header", t.y < 200, `top ${t.y}`);
    const through = await ana.locator(".toast").evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + 20, r.y + r.height / 2);
      return !el.contains(hit);
    });
    check("a tap on it reaches what's underneath", through);
    await ana.locator(".toast button[aria-label='Dismiss']").tap();
    check("its ✕ closes it", await until(async () => (await ana.locator(".toast").count()) === 0));
  }
  await api("/encounter", dmTok, "POST", { op: "end" });
});

await part("A page catches up after its connection drops", async () => {
  await go(ana, `/c/${mage.id}/combat`);
  await until(async () => ana.locator(".dot.on").count());
  await ana.evaluate(() => { window.__blockWs = true; window.__ws.forEach((w) => w.close()); });
  check("the page shows it's offline", await until(async () => (await ana.locator(".dot.off").count()) === 1));
  // While it's away: a fight starts and comes to her turn, the DM posts a quest, opens a shop and shows a handout.
  check("the fight reaches her turn while she's away", await fightUntilHerTurn([["Gnoll", 30], ["Wolf", 2]]));
  await api("/quests", dmTok, "POST", { title: "Missed While Asleep", text: "x", status: "posted", to: "all", objectives: [{ text: "Wake up", need: 1 }] });
  await api(`/shops/${shop.id}/open`, dmTok, "POST", { to: "all" });
  const h = (await api("/handouts", dmTok, "POST", { title: "A note", text: "Hello" })).handout;
  await api(`/handouts/${h.id}/show`, dmTok, "POST");
  const fetched = new Set();
  ana.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/")) fetched.add(u.pathname); });
  await ana.evaluate(() => { window.__blockWs = false; });
  check("it reconnects", await until(async () => (await ana.locator(".dot.on").count()) === 1, 12000));
  await until(async () => fetched.has("/api/quests") && fetched.has("/api/encounter"), 3000);
  for (const p of ["/api/characters", "/api/vtt", "/api/encounter", "/api/settings", "/api/handouts", "/api/talking", "/api/shops", "/api/quests", "/api/sounds"])
    check(`it reloads ${p}`, fetched.has(p), [...fetched].join(" "));
  check("the header shows the handout it missed", await until(async () => (await ana.locator(".top button[aria-label='Handouts'] sup").innerText().catch(() => "")) === "1"));
  check("she's told it's her turn in the fight she missed", await until(async () => /Your turn/.test(await ana.locator(".toast").innerText())));
  // The DM switches campaigns while the page is away: it follows on reconnect.
  await ana.evaluate(() => { window.__marker = 1; window.__blockWs = true; window.__ws.forEach((w) => w.close()); });
  await until(async () => (await ana.locator(".dot.off").count()) === 1);
  const other = await api("/campaigns", dmTok, "POST", { name: "Second campaign" });
  check("the DM made a second campaign", other.status === 200, JSON.stringify(other));
  await ana.evaluate(() => { window.__blockWs = false; });
  check("the page reloads into the new campaign", await until(async () => (await ana.evaluate(() => window.__marker)) === undefined, 15000));
  check("…on the character list", await until(async () => ana.url().endsWith("#/")));
});

check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
await stopServer();
rmSync(campaign, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.`);
process.exit(failed.length ? 1 : 0);
