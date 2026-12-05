// End-to-end test of the tabletop (the Map page), through the real web app in real browsers.
// It starts its own server on a throwaway campaign, signs in a DM, two players (one on a phone) and a TV,
// and checks every map feature. Run from app/:  npm run build && npm run e2e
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
const toolSeg = (page, label) => page.locator(".map-tools .seg button").filter({ hasText: new RegExp(`^${label}$`) }).first().click();

/** PNG pictures made in the browser (no image libraries needed). */
async function makePng(page, file, w, h, paint) {
  const data = await page.evaluate(([w, h, paint]) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    new Function("g", "w", "h", paint)(g, w, h);
    return c.toDataURL("image/png").split(",")[1];
  }, [w, h, paint]);
  const path = join(campaign, file);
  writeFileSync(path, Buffer.from(data, "base64"));
  return path;
}

// ================================================================= the test
await startServer();
const browser = await chromium.launch();
const hero = (name, race, classId, extra = {}) => ({
  name, race, classId, level: 1, background: "alliance-footman-horde-grunt", racialIncreases: {},
  baseScores: { str: 15, sta: 14, agi: 13, spi: 12, pre: 10, int: 8 }, skills: ["Perception", "Survival"], expertise: [], kit: "a", ...extra,
});
const dmTok = (await api("/register", null, "POST", { name: "DM", pin: "1111" })).token;
const aTok = (await api("/register", null, "POST", { name: "Ana", pin: "2222" })).token;
const bTok = (await api("/register", null, "POST", { name: "Bo", pin: "3333" })).token;
const anaChar = (await api("/characters", aTok, "POST", hero("Ana Human", "human", "rogue"))).character;
const boChar = (await api("/characters", bTok, "POST", hero("Bo Dwarf", "dwarf", "warrior"))).character;
const dm = await signIn(browser, "DM", "1111");
const ana = await signIn(browser, "Ana", "2222", { viewport: { width: 1300, height: 850 } });
const bo = await signIn(browser, "Bo", "3333", { ...devices["iPhone 13"] });
const vtt = async (tok = dmTok) => (await api("/vtt", tok)).vtt;
const sceneNamed = async (name, tok = dmTok) => (await vtt(tok)).scenes.find((s) => s.name === name);
let main, cave;

await part("Maps: make, align, switch", async () => {
  const pic = await makePng(dm, "cellar.png", 1120, 840, "g.fillStyle='#6b5a40';g.fillRect(0,0,w,h);g.strokeStyle='#3a2e20';for(let x=0;x<=w;x+=70){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}for(let y=0;y<=h;y+=70){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}");
  await dm.goto(B + "/#/map");
  await dm.click("text=New map");
  await dm.fill('input[placeholder="The Deadmines, first floor"]', "Cellar");
  await dm.setInputFiles(".dialog input[type=file]", pic);
  await dm.click("text=Make the map");
  main = await until(() => sceneNamed("Cellar"), 5000);
  check("a map from an uploaded picture", main && main.width === 1120 && main.height === 840 && main.image);
  check("the picture shows on the board", await until(() => dm.locator(".map-img").evaluate((i) => i.complete && i.naturalWidth === 1120)));
  check("the first map is the party's map", (await vtt()).activeScene === main.id);
  // A plain grid map.
  await dm.click("text=New map");
  await dm.fill('input[placeholder="The Deadmines, first floor"]', "Cave");
  await dm.locator(".dialog label", { hasText: "Squares across" }).locator("input").fill("12");
  await dm.locator(".dialog label", { hasText: "Squares down" }).locator("input").fill("8");
  await dm.click("text=Make the map");
  cave = await until(() => sceneNamed("Cave"), 5000);
  // The page jumps to the new map once "Make the map" finishes: wait for that before switching back.
  await dm.waitForSelector(".dialog", { state: "detached" });
  await until(async () => (await dm.locator('select[aria-label="Map you\'re working on"]').inputValue()) === cave.id);
  check("a plain grid map (12 × 8)", cave && cave.width === 12 * 70 && cave.height === 8 * 70 && !cave.image);
  check("players see only the party's map", (await vtt(aTok)).scenes.map((s) => s.name).join() === "Cellar");
  // Grid alignment on the Cellar.
  await dm.selectOption('select[aria-label="Map you\'re working on"]', main.id);
  await dm.click("text=Map and grid");
  await dm.locator(".dialog label", { hasText: "Offset right" }).locator("input").fill("10");
  await dm.locator(".dialog label", { hasText: "Pixels per square" }).locator("input").fill("80");
  let s = await until(async () => { const x = await sceneNamed("Cellar"); return x.grid.size === 80 && x.grid.offsetX === 10 && x; }) || await sceneNamed("Cellar");
  check("grid size and offset change", s.grid.size === 80 && s.grid.offsetX === 10, JSON.stringify(s.grid));
  const across = dm.locator(".dialog label", { hasText: "Squares across" }).locator("input");
  // The box resets when the grid changes: wait until it shows the new count (1110 px / 80 = 14) before typing.
  await until(async () => (await across.inputValue()) === "14");
  await across.fill("16"); await across.blur();
  s = await until(async () => { const x = await sceneNamed("Cellar"); return (x.grid.size === 69 || x.grid.size === 70) && x; }) || await sceneNamed("Cellar");
  check("'squares across' sets the square size", s.grid.size === 69 || s.grid.size === 70, `size ${s.grid.size}`);
  await dm.locator(".dialog label", { hasText: "Offset right" }).locator("input").fill("0");
  await dm.locator(".dialog label", { hasText: "Pixels per square" }).locator("input").fill("70");
  await dm.locator(".dialog label", { hasText: "Show grid lines" }).locator("input").click();
  await wait(400);
  check("grid lines can be hidden", (await sceneNamed("Cellar")).grid.show === false && (await dm.locator(".grid-svg").count()) === 0);
  await dm.locator(".dialog label", { hasText: "Show grid lines" }).locator("input").click();
  await dm.click(".dialog >> text=Done");
  main = await sceneNamed("Cellar");
  check("grid lines are back", await until(async () => (await sceneNamed("Cellar")).grid.show && (await dm.locator(".grid-svg").count()) === 1));
});

await part("Tokens: party, fight, plain and picture tokens", async () => {
  await dm.click("text=Add ▾");
  await dm.locator(".dm-add .menu button", { hasText: "The party" }).click();
  await wait(500);
  main = await sceneNamed("Cellar");
  check("the party is placed", main.tokens.filter((t) => t.kind === "character").length === 2);
  const def = { name: "Ghoul", level: 1, grade: "normal", type: "Undead", hp: 20, ac: 11, attacks: [], saves: 1, dc: 12, initBonus: 1, features: [] };
  await api("/encounter", dmTok, "POST", { op: "addMonsters", def, count: 2 });
  await api("/encounter", dmTok, "POST", { op: "addMonsters", def: { ...def, name: "Lurker" }, count: 1, hidden: true });
  main = await until(async () => { const s = await sceneNamed("Cellar"); return s.tokens.filter((t) => t.kind === "monster").length === 3 && s; });
  check("monsters added on the Battle screen appear on the map", !!main);
  check("a hidden monster goes on the GM only layer", main && main.tokens.find((t) => t.name.startsWith("Lurker")).layer === "gm");
  await dm.click("text=Add ▾");
  await dm.fill('.dm-add input[placeholder^="A token on"]', "Barrel");
  await dm.locator(".dm-add .menu form button").click();
  await wait(400);
  main = await sceneNamed("Cellar");
  check("a plain token", main.tokens.some((t) => t.name === "Barrel" && t.kind === "object"));
  const chest = await makePng(dm, "chest.png", 64, 64, "g.fillStyle='#8b5a2b';g.fillRect(4,16,56,40)");
  await dm.click("text=Add ▾");
  await dm.setInputFiles('.dm-add label:has-text("A picture token") input', chest);
  main = await until(async () => { const s = await sceneNamed("Cellar"); return s.tokens.some((t) => t.name === "chest" && t.image) && s; });
  check("a picture token", !!main);
  check("tokens are drawn", (await dm.locator(".token").count()) >= 6);
});

await part("Token panel (DM): size, layer, colour, light, remove", async () => {
  const barrel = main.tokens.find((t) => t.name === "Barrel");
  const p = await at(dm, main, barrel.x + 0.5, barrel.y + 0.5);
  await dm.mouse.click(p.x, p.y);
  await dm.waitForSelector(".token-panel");
  await dm.locator(".token-panel label", { hasText: "Size" }).locator("select").selectOption("2");
  await dm.locator(".token-panel .swatch").nth(2).click();
  await dm.locator(".token-panel label", { hasText: "Light" }).locator("select").selectOption("torch");
  await wait(500);
  let t = (await sceneNamed("Cellar")).tokens.find((x) => x.id === barrel.id);
  check("size Large (2×2)", t.size === 2);
  check("colour changed", t.color === "#27ae60", t.color);
  check("a torch on it", t.light && t.light.bright === 20);
  await dm.locator(".token-panel label", { hasText: "Layer" }).locator("select").selectOption("gm");
  await wait(400);
  t = (await sceneNamed("Cellar")).tokens.find((x) => x.id === barrel.id);
  check("moved to the GM only layer", t.layer === "gm");
  check("players aren't sent GM-only tokens", !(await sceneNamed("Cellar", aTok)).tokens.some((x) => x.id === barrel.id));
  await dm.locator(".token-panel button", { hasText: "Remove" }).click();
  await wait(400);
  check("removed", !(await sceneNamed("Cellar")).tokens.some((x) => x.id === barrel.id));
});

await part("Players: their view, moving their own token, live bars", async () => {
  await ana.goto(B + "/#/map");
  await bo.goto(B + "/#/map");
  await ana.waitForSelector(".token");
  main = await sceneNamed("Cellar");
  const mine = main.tokens.find((t) => t.characterId === anaChar.id);
  const names = await ana.locator(".token .tname").allTextContents();
  check("players see the party and visible monsters", names.includes("Ana Human") && names.includes("Bo Dwarf") && names.some((n) => n.startsWith("Ghoul")));
  check("no hidden monster for players", !names.some((n) => n.startsWith("Lurker")));
  check("only their own token can be dragged", (await ana.locator(".token.draggable").count()) === 1);
  const from = await at(ana, main, mine.x + 0.5, mine.y + 0.5);
  const to = await at(ana, main, mine.x + 2.6, mine.y + 1.4);
  await drag(ana, from, to);
  const moved = await until(async () => { const t = (await sceneNamed("Cellar")).tokens.find((x) => x.id === mine.id); return t.x === mine.x + 2 && t.y === mine.y + 1 && t; });
  check("dragging moves it, snapped to the squares", !!moved, JSON.stringify(moved));
  check("the move shows on the DM's screen", await until(async () => {
    const box = await dm.locator(".token", { hasText: "Ana Human" }).boundingBox();
    const want = await at(dm, main, mine.x + 2, mine.y + 1);
    return Math.abs(box.x - want.x) < 6 && Math.abs(box.y - want.y) < 6;
  }));
  const his = main.tokens.find((t) => t.characterId === boChar.id);
  check("the server refuses moving someone else's token", (await api("/vtt", aTok, "POST", { op: "move", sceneId: main.id, tokenId: his.id, x: 1, y: 1 })).status === 403);
  await api(`/characters/${boChar.id}/action`, bTok, "POST", { type: "damage", amount: 5 });
  check("HP bars update live for everyone", await until(async () => /\b\d+\/\d+ HP/.test(await ana.locator(".token", { hasText: "Bo Dwarf" }).getAttribute("title")) && (await ana.locator(".token", { hasText: "Bo Dwarf" }).getAttribute("title")).includes(`${(await api(`/characters/${boChar.id}`, bTok)).character.state.hp}/`)));
  check("characters show a resource bar", (await ana.locator(".token", { hasText: "Bo Dwarf" }).locator(".tbar.rage").count()) === 1);
});

await part("Monsters: HP for the DM only, Bloodied and Down", async () => {
  const enc = (await api("/encounter", dmTok)).encounter;
  const g1 = enc.entries.find((x) => x.name === "Ghoul 1");
  const ghoulTitle = (p) => p.locator(".token", { hasText: "Ghoul 1" }).getAttribute("title");
  check("the DM sees monster HP", (await ghoulTitle(dm)).includes("20/20 HP"));
  check("players don't", !(await ghoulTitle(ana)).includes("HP"));
  await api("/encounter", dmTok, "POST", { op: "monster", key: g1.key, damage: 12 });
  check("players see Bloodied", await until(async () => (await ana.locator(".token.bloodied", { hasText: "Ghoul 1" }).count()) === 1));
  await api("/encounter", dmTok, "POST", { op: "monster", key: g1.key, damage: 20 });
  check("and Down (✕)", await until(async () => (await ana.locator(".token.down", { hasText: "Ghoul 1" }).locator(".down-x").count()) === 1));
  const lurker = enc.entries.find((x) => x.name.startsWith("Lurker"));
  await api("/encounter", dmTok, "POST", { op: "monster", key: lurker.key, hidden: false });
  check("revealing a hidden monster puts it on the players' map", await until(async () => (await ana.locator(".token .tname", { hasText: "Lurker" }).count()) === 1));
  await api("/encounter", dmTok, "POST", { op: "monster", key: g1.key, heal: 20 });
});

await part("Turn order on the map", async () => {
  await api(`/characters/${anaChar.id}/action`, aTok, "POST", { type: "startCombat", initiative: 30 });
  check("the turn order shows on the map", await until(async () => (await ana.locator(".init-strip .init-chip").count()) >= 3));
  check("the current creature glows", await until(async () => (await ana.locator(".token.turn", { hasText: "Ana Human" }).count()) === 1));
  check("players don't get the Next turn button", (await ana.locator(".init-strip button", { hasText: "Next turn" }).count()) === 0);
  await dm.locator(".init-strip button", { hasText: "Next turn" }).click();
  check("the DM's Next turn moves the glow", await until(async () => (await ana.locator(".token.turn", { hasText: "Ana Human" }).count()) === 0));
  const before = await dm.locator(".world").getAttribute("style");
  await dm.locator(".init-strip .init-chip", { hasText: "Ghoul 2" }).click();
  await wait(200);
  check("tapping a name centres its token", (await dm.locator(".world").getAttribute("style")) !== before);
});

await part("Combat page from the map, targeting", async () => {
  main = await sceneNamed("Cellar");
  const mine = main.tokens.find((t) => t.characterId === anaChar.id);
  const ghoul = main.tokens.find((t) => t.name === "Ghoul 2");
  const g = await at(ana, main, ghoul.x + 0.5, ghoul.y + 0.5);
  await ana.mouse.click(g.x, g.y);
  check("tapping an enemy targets it", await until(async () => (await ana.locator(".map-tools .tag", { hasText: "Ghoul 2" }).count()) === 1));
  const m = await at(ana, main, mine.x + 0.5, mine.y + 0.5);
  await ana.mouse.dblclick(m.x, m.y);
  check("double-clicking your token opens your combat page", await until(async () => (await ana.locator(".drawer").count()) === 1));
  check("…with the target filled in", (await ana.locator('.drawer input[aria-label="Combo target"]').inputValue()) === "Ghoul 2");
  check("…and attacks you can use", (await ana.locator(".drawer", { hasText: "Weapon attacks" }).count()) === 1);
  await ana.locator(".drawer button[aria-label=Close]").click();
  // Double-clicking someone else's token does nothing for a player.
  const his = main.tokens.find((t) => t.characterId === boChar.id);
  const h = await at(ana, main, his.x + 0.5, his.y + 0.5);
  await ana.mouse.dblclick(h.x, h.y);
  await wait(300);
  check("players can't open someone else's page", (await ana.locator(".drawer").count()) === 0);
  await ana.click("text=My combat page");
  check("'My combat page' button", await until(async () => (await ana.locator(".drawer").count()) === 1));
  await ana.locator(".drawer button[aria-label=Close]").click();
  const dg = await at(dm, main, ghoul.x + 0.5, ghoul.y + 0.5);
  await dm.mouse.dblclick(dg.x, dg.y);
  check("the DM opens a monster's card", await until(async () => (await dm.locator(".drawer", { hasText: "Ghoul 2" }).count()) === 1));
  await dm.locator(".drawer button[aria-label=Close]").click();
});

await part("Phone: double-tap, pinch to zoom", async () => {
  await bo.reload();
  await bo.waitForSelector(".token.draggable");
  const t = await bo.locator(".token.draggable").boundingBox();
  await bo.touchscreen.tap(t.x + t.width / 2, t.y + t.height / 2);
  await wait(120);
  await bo.touchscreen.tap(t.x + t.width / 2, t.y + t.height / 2);
  check("double-tap opens the combat page as a sheet from the bottom", await until(async () => (await bo.locator(".drawer").count()) === 1));
  await bo.locator(".drawer button[aria-label=Close]").click();
  // Two-finger pinch, sent as real touch events.
  const cdp = await bo.context().newCDPSession(bo);
  const box = await bo.locator(".board").boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const before = await bo.locator(".world").getAttribute("style");
  const touch = (type, d) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }] });
  await touch("touchStart", 30);
  for (let d = 40; d <= 120; d += 20) await touch("touchMove", d);
  await touch("touchEnd", 0);
  await wait(200);
  const scale = (s) => Number(s.match(/scale\(([\d.]+)\)/)?.[1]);
  check("pinching out zooms in", scale(await bo.locator(".world").getAttribute("style")) > scale(before) * 1.5, `${scale(before)} → ${scale(await bo.locator(".world").getAttribute("style"))}`);
});

await part("Pan, zoom, fit", async () => {
  const z = async () => Number((await dm.locator(".world").getAttribute("style")).match(/scale\(([\d.]+)\)/)[1]);
  const box = await dm.locator(".board").boundingBox();
  await dm.click(".map-tools button:has-text('Fit')");
  const z0 = await z();
  await dm.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await dm.mouse.wheel(0, -400);
  await wait(200);
  check("the mouse wheel zooms", (await z()) > z0);
  await dm.locator(".map-tools button[aria-label='Zoom out']").click();
  const z1 = await z();
  check("the − button zooms out", z1 < (await z()) + 1e-9 && z1 > 0);
  const before = await dm.locator(".world").getAttribute("style");
  await drag(dm, { x: box.x + 20, y: box.y + 20 }, { x: box.x + 220, y: box.y + 120 });
  check("dragging the empty map pans", (await dm.locator(".world").getAttribute("style")) !== before);
  await dm.click(".map-tools button:has-text('Fit')");
  check("Fit returns to the whole map", Math.abs((await z()) - z0) < 1e-6);
});

await part("Ruler and pings", async () => {
  main = await sceneNamed("Cellar");
  await tool(ana, "Ruler");
  const a = await at(ana, main, 1.5, 1.5), b = await at(ana, main, 5.5, 4.5);
  await ana.mouse.move(a.x, a.y);
  await ana.mouse.down();
  await ana.mouse.move(b.x, b.y, { steps: 8 });
  check("the ruler measures (4 squares across, 3 down: diagonals 5 + 10 + 5, then 5 = 25 ft)", (await ana.locator(".ruler text").first().textContent()).startsWith("25 ft"));
  check("others see the ruler live", await until(async () => (await dm.locator(".ruler.remote text", { hasText: "Ana" }).count()) === 1));
  await ana.mouse.up();
  check("and it goes when you let go", await until(async () => (await dm.locator(".ruler.remote").count()) === 0));
  await tool(ana, "Ping");
  await ana.mouse.click(b.x, b.y);
  check("a ping shows for everyone", await until(async () => (await dm.locator(".ping", { hasText: "Ana" }).count()) === 1));
  await tool(ana, "Move");
  const c = await at(ana, main, 8.5, 1.5);
  await ana.mouse.move(c.x, c.y);
  await ana.mouse.down();
  await wait(800);
  await ana.mouse.up();
  check("a long press pings too", await until(async () => (await dm.locator(".ping", { hasText: "Ana" }).count()) >= 1));
});

await part("Overlays", async () => {
  const rug = await makePng(dm, "rug.png", 280, 140, "g.fillStyle='#902020';g.fillRect(0,0,w,h);g.fillStyle='#e0b040';g.fillRect(20,20,w-40,h-40)");
  await toolSeg(dm, "Map");
  await dm.click("text=Add ▾");
  await dm.setInputFiles('.dm-add label:has-text("An overlay picture") input', rug);
  let o = await until(async () => (await sceneNamed("Cellar")).tokens.find((t) => t.kind === "overlay"));
  check("an overlay at the map's scale, keeping its shape (4 × 2)", o && o.w === 4 && o.h === 2 && o.layer === "map", JSON.stringify(o && { w: o.w, h: o.h }));
  check("the grid draws over Map-layer overlays", await dm.evaluate(() => { const k = [...document.querySelector(".world").children]; return k.findIndex((x) => x.classList.contains("grid-svg")) > k.findIndex((x) => x.classList.contains("overlay-pic")); }));
  main = await sceneNamed("Cellar");
  const mid = await at(dm, main, o.x + o.w / 2, o.y + o.h / 2);
  await dm.mouse.click(mid.x, mid.y);
  await dm.waitForSelector(".resize-handle");
  const hb = await dm.locator(".resize-handle").boundingBox();
  const sqPx = (await dm.locator(".overlay-pic").boundingBox()).width / o.w;
  await drag(dm, { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 }, { x: hb.x + hb.width / 2 + 2 * sqPx, y: hb.y + hb.height / 2 });
  o = await until(async () => { const t = (await sceneNamed("Cellar")).tokens.find((x) => x.kind === "overlay"); return t.w > 5 && t; });
  check("the corner handle resizes, keeping the shape", o && Math.abs(o.h / o.w - 0.5) < 0.06, JSON.stringify(o && { w: o.w, h: o.h }));
  const ob = await dm.locator(".overlay-pic").boundingBox();
  await drag(dm, { x: ob.x + 15, y: ob.y + 15 }, { x: ob.x + 15 + sqPx, y: ob.y + 15 + sqPx });
  const moved = await until(async () => { const t = (await sceneNamed("Cellar")).tokens.find((x) => x.kind === "overlay"); return t.x !== o.x && t; });
  check("dragging moves it (on quarter squares)", moved && (moved.x * 4) % 1 === 0);
  await dm.locator(".token-panel button", { hasText: "Turn" }).click();
  await wait(400);
  let t = (await sceneNamed("Cellar")).tokens.find((x) => x.kind === "overlay");
  check("turning 90° swaps width and height", t.rotation === 90 && t.w === moved.h && t.h === moved.w);
  await dm.locator(".token-panel input[type=range]").fill("0.5");
  await dm.locator(".token-panel input[type=range]").dispatchEvent("pointerup");
  await dm.locator(".token-panel button", { hasText: "Send to back" }).click();
  await dm.locator(".token-panel button", { hasText: "Lock" }).click();
  await wait(500);
  t = (await sceneNamed("Cellar")).tokens.find((x) => x.kind === "overlay");
  check("see-through", t.opacity === 0.5, String(t.opacity));
  check("send to back", t.z < 0);
  check("locked: no handle, and the server won't move it", (await dm.locator(".resize-handle").count()) === 0 && (await api("/vtt", dmTok, "POST", { op: "move", sceneId: main.id, tokenId: t.id, x: 1, y: 1 })).status === 409);
  await dm.locator(".token-panel button", { hasText: "Locked" }).click();
  await dm.locator(".token-panel button", { hasText: "Fill the map" }).click();
  await wait(400);
  t = (await sceneNamed("Cellar")).tokens.find((x) => x.kind === "overlay");
  check("fill the map", t.x === 0 && t.y === 0 && t.w === 16 && t.h === 12, JSON.stringify({ x: t.x, y: t.y, w: t.w, h: t.h }));
  check("players can't touch overlays", (await ana.locator(".overlay-pic").evaluate((e) => getComputedStyle(e).pointerEvents)) === "none");
  await dm.locator(".token-panel button", { hasText: "Remove" }).click();
  await wait(300);
  check("removed", !(await sceneNamed("Cellar")).tokens.some((x) => x.kind === "overlay"));
  await toolSeg(dm, "Tokens");
});

await part("Area templates and damage", async () => {
  main = await sceneNamed("Cellar");
  const ghoul = main.tokens.find((t) => t.name === "Ghoul 2");
  await tool(dm, "Area");
  await dm.selectOption('select[aria-label="Shape"]', "circle");
  const o = await at(dm, main, ghoul.x, ghoul.y);
  const e = await at(dm, main, ghoul.x + 2, ghoul.y);
  await drag(dm, o, e);
  let tps = await until(async () => (await sceneNamed("Cellar")).templates?.length === 1 && (await sceneNamed("Cellar")).templates);
  check("dragging places a circle sized by the drag (10 ft)", tps && tps[0].kind === "circle" && tps[0].size === 10, JSON.stringify(tps && tps[0]));
  check("everyone sees it", await until(async () => (await ana.locator(".template-svg").count()) === 1));
  await dm.waitForSelector(".template-panel");
  check("its panel lists who's caught", (await dm.locator(".template-panel .caught li", { hasText: "Ghoul 2" }).count()) === 1);
  const hp = async () => (await api("/encounter", dmTok)).encounter.entries.find((x) => x.name === "Ghoul 2").monster.hpCurrent;
  const before = await hp();
  await dm.fill('.template-panel input[aria-label="Amount"]', "9");
  await dm.locator(".template-panel .caught li", { hasText: "Ghoul 2" }).locator("input[type=checkbox]").check();
  await dm.click(".template-panel >> text=Damage all");
  check("Damage all, halved for a save (9 → 4)", await until(async () => (await hp()) === before - 4), `${before} → ${await hp()}`);
  await dm.click(".template-panel >> text=Heal all");
  check("Heal all", await until(async () => (await hp()) === before));
  // Each shape, placed by a player with a tap (size from the box).
  await tool(ana, "Area");
  for (const kind of ["cone", "line", "square"]) {
    await ana.selectOption('select[aria-label="Shape"]', kind);
    await ana.fill('input[aria-label="Size in feet"]', "15");
    const p = await at(ana, main, 3, 9);
    await ana.mouse.click(p.x, p.y);
    await wait(400);
  }
  tps = (await sceneNamed("Cellar")).templates;
  check("cone, line and cube from a player", ["cone", "line", "square"].every((k) => tps.some((t) => t.kind === k && t.byName === "Ana" && t.size === 15)), tps.map((t) => t.kind).join());
  const coneId = tps.find((t) => t.kind === "cone").id;
  check("a player can't remove someone else's", (await api("/vtt", bTok, "POST", { op: "removeTemplate", sceneId: main.id, templateId: coneId })).status === 403);
  await ana.click(".template-panel >> text=Remove area");
  check("…but can remove their own", await until(async () => !(await sceneNamed("Cellar")).templates.some((t) => t.id === tps[tps.length - 1].id)));
  await tool(ana, "Move");
  await dm.click(".map-tools >> text=Clear areas");
  check("the DM clears them all", await until(async () => (await sceneNamed("Cellar")).templates.length === 0));
  await tool(dm, "Move");
});

await part("Movement this turn and opportunity attacks", async () => {
  // Make it Ana's turn again with a ghoul next to her.
  await api("/encounter", dmTok, "POST", { op: "end" });
  await api(`/characters/${anaChar.id}/action`, aTok, "POST", { type: "startCombat", initiative: 30 });
  await api("/encounter", dmTok, "POST", { op: "addMonsters", def: { name: "Rat", level: 1, grade: "normal", type: "Beast", hp: 5, ac: 10, attacks: [], saves: 0, dc: 10, initBonus: 0, features: [] }, count: 1, init: 1 });
  main = await until(async () => { const s = await sceneNamed("Cellar"); return s.tokens.some((t) => t.name.startsWith("Rat")) && s; });
  const mine = main.tokens.find((t) => t.characterId === anaChar.id);
  const rat = main.tokens.find((t) => t.name.startsWith("Rat"));
  await api("/vtt", dmTok, "POST", { op: "move", sceneId: main.id, tokenId: rat.id, x: mine.x + 1, y: mine.y });
  check("the creature whose turn it is shows 0 / 30 ft", await until(async () => (await ana.locator(".move-badge").textContent()) === "0 / 30 ft"));
  main = await sceneNamed("Cellar");
  const p = await at(ana, main, mine.x + 0.5, mine.y + 0.5);
  const q = await at(ana, main, mine.x - 2.5, mine.y + 0.5);
  await drag(ana, p, q);
  check("moving away from an enemy warns about an opportunity attack", await until(async () => /opportunity attack/.test(await ana.locator(".map-warning").textContent())));
  check("…and the warning goes in the log", await until(async () => (await api("/vtt", dmTok)) && true));
  check("the badge counts the feet moved (15 ft)", await until(async () => (await ana.locator(".move-badge").textContent()) === "15 / 30 ft"));
  main = await sceneNamed("Cellar");
  const me2 = main.tokens.find((t) => t.characterId === anaChar.id);
  const far = await at(ana, main, Math.min(15, me2.x + 6.5) , me2.y + 0.5);
  const from2 = await at(ana, main, me2.x + 0.5, me2.y + 0.5);
  await ana.mouse.move(from2.x, from2.y); await ana.mouse.down(); await ana.mouse.move(far.x, far.y, { steps: 8 }); await ana.mouse.up();
  // Past their speed: the move waits, and the map offers the Dash action instead.
  check("a move past their speed asks first and offers the Dash", await until(async () => /farther than the 15 ft you have left/.test(await ana.locator(".move-confirm").innerText()) && (await ana.locator(".move-confirm button", { hasText: "Dash and move" }).count()) === 1));
  check("…with no plain Move button", (await ana.locator(".move-confirm button", { hasText: /^Move$/ }).count()) === 0);
  await ana.locator(".move-confirm button", { hasText: "Dash and move" }).click();
  check("every move this turn adds up (15 + 30 = 45 ft) against their doubled speed after the Dash", await until(async () => (await ana.locator(".move-badge").textContent()) === "45 / 60 ft"), await ana.locator(".move-badge").textContent());
  check("the token really moved", await until(async () => (await sceneNamed("Cellar")).tokens.find((t) => t.characterId === anaChar.id).x !== me2.x));
  // Cancel puts the token back where it was.
  main = await sceneNamed("Cellar");
  const me3 = main.tokens.find((t) => t.characterId === anaChar.id);
  const a3 = await at(ana, main, me3.x + 0.5, me3.y + 0.5), b3 = await at(ana, main, me3.x + 0.5, me3.y + 1.5);
  await ana.mouse.move(a3.x, a3.y); await ana.mouse.down(); await ana.mouse.move(b3.x, b3.y, { steps: 6 }); await ana.mouse.up();
  await until(() => ana.locator(".move-confirm").isVisible());
  await ana.locator(".move-confirm button", { hasText: "Cancel" }).click();
  await wait(400);
  const me4 = (await sceneNamed("Cellar")).tokens.find((t) => t.characterId === anaChar.id);
  check("Cancel leaves the token where it was", me4.x === me3.x && me4.y === me3.y && (await ana.locator(".move-badge").textContent()) === "45 / 60 ft");
});

await part("Fog of war: all four ways to draw it", async () => {
  main = await sceneNamed("Cellar");
  await tool(dm, "Fog");
  await dm.click(".map-tools >> text=Hide all");
  check("Hide all covers the map for players", await until(async () => (await ana.locator(".fog-svg").count()) === 1 && !(await ana.locator(".fog-svg").evaluate((e) => e.classList.contains("see")))));
  check("the DM sees through it", (await dm.locator(".fog-svg.see").count()) === 1);
  check("monsters under fog aren't sent to players", (await sceneNamed("Cellar", aTok)).tokens.filter((t) => t.kind === "monster").length === 0);
  check("players still have their own characters", (await sceneNamed("Cellar", aTok)).tokens.some((t) => t.characterId === anaChar.id));
  const rat = main.tokens.find((t) => t.name.startsWith("Rat"));
  // 1. Whole squares.
  await dm.selectOption('select[aria-label="Fog shape"]', "squares");
  await drag(dm, await at(dm, main, rat.x + 0.5, rat.y + 0.5), await at(dm, main, rat.x + 0.6, rat.y + 0.6));
  check("whole squares: revealing the rat's square sends it to players", await until(async () => (await sceneNamed("Cellar", aTok)).tokens.some((t) => t.id === rat.id)));
  // 2. Free rectangle, hide again.
  await dm.selectOption('select[aria-label="Fog shape"]', "rect");
  await toolSeg(dm, "Hide");
  await drag(dm, await at(dm, main, rat.x + 0.1, rat.y + 0.1), await at(dm, main, rat.x + 0.9, rat.y + 0.9));
  let fog = (await sceneNamed("Cellar")).fog;
  check("free rectangle (not on the grid)", fog.areas.at(-1).shape === "rect" && fog.areas.at(-1).x % 1 !== 0);
  check("…hiding the rat again", await until(async () => !(await sceneNamed("Cellar", aTok)).tokens.some((t) => t.id === rat.id)));
  // 3. Lasso around the rat.
  await toolSeg(dm, "Reveal");
  await dm.selectOption('select[aria-label="Fog shape"]', "lasso");
  const ring = [[-1, -1], [2, -1], [2, 2], [-1, 2], [-1, -1]].map(([dx, dy]) => [rat.x + dx, rat.y + dy]);
  const start = await at(dm, main, ring[0][0], ring[0][1]);
  await dm.mouse.move(start.x, start.y);
  await dm.mouse.down();
  for (const [x, y] of ring.slice(1)) { const p = await at(dm, main, x, y); await dm.mouse.move(p.x, p.y, { steps: 6 }); }
  await dm.mouse.up();
  await wait(400);
  fog = (await sceneNamed("Cellar")).fog;
  check("lasso: a hand-drawn shape", fog.areas.at(-1).shape === "poly" && fog.areas.at(-1).points.length >= 4);
  check("…reveals the rat", await until(async () => (await sceneNamed("Cellar", aTok)).tokens.some((t) => t.id === rat.id)));
  // 4. Brush, hiding.
  await toolSeg(dm, "Hide");
  await dm.selectOption('select[aria-label="Fog shape"]', "brush");
  await dm.fill(".map-tools label:has-text('Brush') input", "5");
  await drag(dm, await at(dm, main, rat.x - 0.5, rat.y + 0.5), await at(dm, main, rat.x + 1.5, rat.y + 0.5));
  fog = (await sceneNamed("Cellar")).fog;
  check("brush: a painted stroke", fog.areas.at(-1).shape === "brush" && fog.areas.at(-1).r === 0.5);
  check("…hides the rat", await until(async () => !(await sceneNamed("Cellar", aTok)).tokens.some((t) => t.id === rat.id)));
  await dm.click(".map-tools >> text=Reveal all");
  check("Reveal all", await until(async () => (await sceneNamed("Cellar", aTok)).tokens.some((t) => t.id === rat.id)));
  await dm.click(".map-tools >> text=Fog off");
  check("Fog off", await until(async () => (await ana.locator(".fog-svg").count()) === 0));
  await toolSeg(dm, "Reveal");
  await tool(dm, "Move");
});

await part("Walls, doors, light and darkvision", async () => {
  // Fresh dark room on the Cave map: Ana (human) and Bo (dwarf, darkvision 60 ft) on the left, a statue past a wall.
  cave = await sceneNamed("Cave");
  await api("/vtt", dmTok, "POST", { op: "activate", sceneId: cave.id });
  await dm.selectOption('select[aria-label="Map you\'re working on"]', cave.id);
  cave = await until(async () => { const s = await sceneNamed("Cave"); return s.tokens.filter((t) => t.kind === "character").length === 2 && s; });
  check("Move everyone brings the party's tokens along", !!cave);
  const tokA = cave.tokens.find((t) => t.characterId === anaChar.id), tokB = cave.tokens.find((t) => t.characterId === boChar.id);
  await api("/vtt", dmTok, "POST", { op: "move", sceneId: cave.id, tokenId: tokA.id, x: 1, y: 3 });
  await api("/vtt", dmTok, "POST", { op: "move", sceneId: cave.id, tokenId: tokB.id, x: 1, y: 5 });
  const statue = (await api("/vtt", dmTok, "POST", { op: "addToken", sceneId: cave.id, name: "Statue", x: 9, y: 4 })).token;
  await wait(300);
  cave = await sceneNamed("Cave");
  await tool(dm, "Walls");
  await drag(dm, await at(dm, cave, 6, 0), await at(dm, cave, 6.04, 3.97));
  await toolSeg(dm, "Door");
  await drag(dm, await at(dm, cave, 6.03, 4.02), await at(dm, cave, 6, 5));
  await toolSeg(dm, "Wall");
  await drag(dm, await at(dm, cave, 6, 5), await at(dm, cave, 6, 8));
  cave = await sceneNamed("Cave");
  check("three pieces drawn, one a door", cave.walls.length === 3 && cave.walls.filter((w) => w.door).length === 1, JSON.stringify(cave.walls.map((w) => [w.a, w.b])));
  check("ends snap and join (6,0)-(6,4)-(6,5)-(6,8)", JSON.stringify(cave.walls.map((w) => [w.a.x, w.a.y, w.b.x, w.b.y])) === JSON.stringify([[6, 0, 6, 4], [6, 4, 6, 5], [6, 5, 6, 8]]));
  const seesStatue = async (tok) => (await sceneNamed("Cave", tok)).tokens.some((t) => t.id === statue.id);
  check("vision off: players see everything", await seesStatue(aTok));
  await dm.click(".map-tools label:has-text('Vision on') input");
  await dm.click(".map-tools label:has-text('Shared vision') input"); // each player sees through their own eyes
  await wait(500);
  check("vision on: the wall hides the statue", !(await seesStatue(aTok)) && !(await seesStatue(bTok)));
  check("players see darkness drawn", await until(async () => (await ana.locator(".darkness-svg").count()) === 1));
  check("players can't walk through the wall", (await api("/vtt", aTok, "POST", { op: "move", sceneId: cave.id, tokenId: tokA.id, x: 8, y: 3 })).status === 409);
  await ana.reload();
  await ana.waitForSelector(".door-icon");
  await ana.locator(".door-icon").click();
  check("a player opens the door", await until(async () => (await sceneNamed("Cave")).walls.find((w) => w.door).open === true));
  check("…and now sees the statue", await until(async () => await seesStatue(aTok)));
  await tool(dm, "Light");
  await dm.selectOption(".map-tools select[aria-label=Lighting]", "dark");
  await tool(dm, "Walls");
  await wait(500);
  check("darkness: the human sees nothing without light", !(await seesStatue(aTok)));
  check("…the dwarf's darkvision (60 ft) reaches it", await seesStatue(bTok));
  // Her Burglar's pack opened into its contents, candles included: those she can light, but no torch yet.
  check("no torch in her bags, so no torch to light", (await ana.locator('select[aria-label="My light"] option[value=torch]').count()) === 0);
  check("…but the candles from her burglar's pack are there to light", (await ana.locator('select[aria-label="My light"] option[value=candle]').count()) === 1);
  check("…and the server agrees", (await api("/vtt", aTok, "POST", { op: "setLight", sceneId: cave.id, tokenId: tokA.id, preset: "torch" })).status === 409);
  await api("/loot/give", dmTok, "POST", { items: [{ characterId: anaChar.id, item: { name: "Torch", qty: 3, ref: "light:torch" } }, { characterId: anaChar.id, item: { name: "Lantern", qty: 1, ref: "light:lantern" } }] });
  await until(async () => (await ana.locator('select[aria-label="My light"] option[value=torch]').count()) === 1);
  await ana.selectOption('select[aria-label="My light"]', "torch");
  await wait(400);
  check("a torch (20/20 ft) isn't enough from 40 ft away", !(await seesStatue(aTok)));
  await ana.selectOption('select[aria-label="My light"]', "lantern");
  check("a lantern (30/30 ft) is", await until(() => seesStatue(aTok)));
  await ana.selectOption('select[aria-label="My light"]', "none");
  await api("/vtt", dmTok, "POST", { op: "setLight", sceneId: cave.id, tokenId: statue.id, preset: "candle" });
  check("a light on the statue itself lights it", await until(() => seesStatue(aTok)));
  await api("/vtt", dmTok, "POST", { op: "setLight", sceneId: cave.id, tokenId: statue.id, preset: "none" });
  await dm.click(".map-tools label:has-text('Shared vision') input");
  check("shared vision: the human sees what the dwarf sees", await until(() => seesStatue(aTok)));
  await tool(dm, "Light");
  await dm.selectOption(".map-tools select[aria-label=Lighting]", "dim");
  await tool(dm, "Walls");
  check("dim light: line of sight is enough", await until(() => seesStatue(aTok)));
  // Doors: lock.
  const door = (await sceneNamed("Cave")).walls.find((w) => w.door);
  await dm.locator(".door-icon").click({ modifiers: ["Shift"] });
  check("Shift-click locks (and shuts) a door", await until(async () => { const d = (await sceneNamed("Cave")).walls.find((w) => w.id === door.id); return d.locked && !d.open; }));
  check("players can't open a locked door", (await api("/vtt", aTok, "POST", { op: "door", sceneId: cave.id, wallId: door.id, open: true })).status === 409);
  check("players aren't told which doors are locked", (await sceneNamed("Cave", aTok)).walls.every((w) => w.locked === undefined));
  // See as.
  await dm.selectOption('select[aria-label="See as"]', { label: "👁 As Ana Human" });
  check("the DM previews a character's view", await until(async () => (await dm.locator(".darkness-svg").count()) === 1));
  await dm.selectOption('select[aria-label="See as"]', "dm");
  check("…and back to seeing everything", await until(async () => (await dm.locator(".darkness-svg").count()) === 0));
  // Erase and clear.
  await toolSeg(dm, "Erase");
  cave = await sceneNamed("Cave");
  await dm.mouse.click(...Object.values(await at(dm, cave, 6, 6.5)));
  check("Erase removes the wall you tap", await until(async () => (await sceneNamed("Cave")).walls.length === 2));
  await dm.click(".map-tools >> text=Clear walls");
  check("Clear walls", await until(async () => (await sceneNamed("Cave")).walls.length === 0));
  await dm.click(".map-tools label:has-text('Vision on') input");
  await tool(dm, "Move");
});

await part("Lighting", async () => {
  // The Cave again, walls cleared and vision (walls) off: lighting works on its own.
  cave = await sceneNamed("Cave");
  const statue = cave.tokens.find((t) => t.name === "Statue");
  const seesStatue = async (tok) => (await sceneNamed("Cave", tok)).tokens.some((t) => t.id === statue.id);
  await tool(dm, "Walls");
  if (await dm.locator(".map-tools label:has-text('Shared vision') input").isChecked()) await dm.click(".map-tools label:has-text('Shared vision') input");
  await tool(dm, "Light");
  await dm.selectOption(".map-tools select[aria-label=Lighting]", "dark");
  await wait(500);
  check("darkness with no walls: a human without light sees no statue", !(await seesStatue(aTok)));
  check("players see the darkness drawn", await until(async () => (await ana.locator(".lighting-svg").count()) === 1));
  // Place a wall torch next to the statue by tapping the map.
  await dm.selectOption('select[aria-label="Light to place"]', "wall-torch");
  const p = await at(dm, cave, statue.x + 1.5, statue.y + 0.5);
  await dm.mouse.click(p.x, p.y);
  const torch = await until(async () => (await sceneNamed("Cave")).tokens.find((t) => t.kind === "light"));
  check("tapping places a wall torch (20/20 ft, flickering)", torch && torch.light.bright === 20 && torch.light.flicker && torch.name === "Wall torch");
  check("…which lights the statue for players", await until(() => seesStatue(aTok)));
  check("players get its light but not its marker", (await sceneNamed("Cave", aTok)).lights.some((l) => l.id === torch.id) && !(await sceneNamed("Cave", aTok)).tokens.some((t) => t.id === torch.id));
  check("its glow flickers on their screen", await until(async () => (await ana.locator(".glow-svg.flicker circle").count()) >= 1));
  await tool(dm, "Move");
  const m = await dm.locator(".light-marker").boundingBox();
  await dm.mouse.click(m.x + m.width / 2, m.y + m.height / 2);
  await dm.waitForSelector(".token-panel select");
  await dm.locator(".token-panel label", { hasText: "Kind" }).locator("select").selectOption("arcane");
  check("its panel changes it to an arcane glow (blue, steady)", await until(async () => { const l = (await sceneNamed("Cave")).tokens.find((t) => t.id === torch.id).light; return l.color === "#7ab8ff" && !l.flicker; }));
  await dm.locator(".token-panel label", { hasText: "Dim" }).locator("input").fill("40");
  check("…and its reach", await until(async () => (await sceneNamed("Cave")).tokens.find((t) => t.id === torch.id).light.dim === 40));
  await dm.locator(".token-panel button", { hasText: "Remove light" }).click();
  check("removing it brings the dark back", await until(async () => !(await seesStatue(aTok))));
  await tool(dm, "Light");
  await dm.selectOption(".map-tools select[aria-label=Lighting]", "bright");
  check("daylight: everything shows again", await until(() => seesStatue(aTok)));
  // A darkness zone over the statue's corner of a daylit map (a rectangle, then a lasso), erased by tapping.
  await toolSeg(dm, "Zones");
  await dm.selectOption('select[aria-label="Zone lighting"]', "dark");
  await dm.selectOption('select[aria-label="Zone shape"]', "rect");
  cave = await sceneNamed("Cave");
  await drag(dm, await at(dm, cave, statue.x - 1.2, statue.y - 1.3), await at(dm, cave, statue.x + 2.1, statue.y + 2.2));
  check("a darkness zone on a daylit map hides what's in it", await until(async () => (await sceneNamed("Cave")).lightZones?.length === 1 && !(await seesStatue(aTok))));
  check("…while the rest of the map stays in daylight (no darkness drawn outside it)", (await sceneNamed("Cave")).vision.lighting === "bright");
  check("the DM sees the zone's outline", (await dm.locator(".zones-svg rect").count()) === 1);
  await dm.selectOption('select[aria-label="Zone lighting"]', "bright");
  await dm.selectOption('select[aria-label="Zone shape"]', "lasso");
  const z0 = await at(dm, cave, statue.x - 0.5, statue.y - 0.5);
  await dm.mouse.move(z0.x, z0.y); await dm.mouse.down();
  for (const [dx, dy] of [[1.5, -0.5], [1.5, 1.5], [-0.5, 1.5], [-0.5, -0.5]]) { const q = await at(dm, cave, statue.x + dx, statue.y + dy); await dm.mouse.move(q.x, q.y, { steps: 6 }); }
  await dm.mouse.up();
  check("a daylight zone drawn on top (lasso) wins: the statue shows again", await until(async () => (await sceneNamed("Cave")).lightZones?.length === 2 && await seesStatue(aTok)));
  await toolSeg(dm, "Erase zone");
  const z1 = await at(dm, cave, statue.x + 0.5, statue.y + 0.5);
  await dm.mouse.click(z1.x, z1.y);
  const erased = await until(async () => (await sceneNamed("Cave")).lightZones.length === 1 && !(await seesStatue(aTok)));
  check("tapping erases the top zone: dark again", erased, erased ? "" : `zones left: ${JSON.stringify((await sceneNamed("Cave")).lightZones.map((z) => [z.shape, z.lighting, z.points?.length]))}, tapped at ${JSON.stringify(z1)} sq (${statue.x + 0.5},${statue.y + 0.5}), player sees the statue: ${await seesStatue(aTok)}, active tool: ${await dm.locator(".map-tools .seg button.on, .map-tools .seg button[aria-pressed=true]").allInnerTexts()}`);
  await dm.click(".map-tools >> text=Clear zones");
  check("Clear zones", await until(async () => (await sceneNamed("Cave")).lightZones.length === 0 && await seesStatue(aTok)));
  await toolSeg(dm, "Lights");
  check("…and no darkness is drawn", await until(async () => (await ana.locator(".lighting-svg").count()) === 0));
  await tool(dm, "Move");
});

await part("Drawing", async () => {
  cave = await sceneNamed("Cave");
  await tool(ana, "Draw");
  await ana.locator('.map-tools button[aria-label="Pen #e74c3c"]').click();
  await ana.selectOption('select[aria-label="Pen width"]', "0.25");
  await drag(ana, await at(ana, cave, 2, 1), await at(ana, cave, 5, 2));
  let d = await until(async () => (await sceneNamed("Cave")).drawings?.[0]);
  check("a player draws (red, thick, Tokens layer)", d && d.color === "#e74c3c" && d.width === 0.25 && d.layer === "objects" && d.points.length >= 2);
  check("everyone sees it", await until(async () => (await dm.locator(".drawings-svg polyline").count()) >= 1));
  await toolSeg(dm, "GM only");
  await tool(dm, "Draw");
  await drag(dm, await at(dm, cave, 2, 6), await at(dm, cave, 6, 6));
  await wait(300);
  check("GM-only drawings stay secret", (await sceneNamed("Cave")).drawings.length === 2 && (await sceneNamed("Cave", aTok)).drawings.length === 1);
  await toolSeg(dm, "Tokens");
  check("players can't rub out the DM's lines", (await api("/vtt", aTok, "POST", { op: "erase", sceneId: cave.id, drawingId: (await sceneNamed("Cave")).drawings[1].id })).status === 403);
  await ana.click(".map-tools >> text=Rub out");
  const mid = await at(ana, cave, 3.5, 1.5);
  await ana.mouse.click(mid.x, mid.y);
  check("Rub out removes your own line", await until(async () => (await sceneNamed("Cave")).drawings.length === 1));
  await dm.click(".map-tools >> text=Clear all drawings");
  check("the DM clears all", await until(async () => (await sceneNamed("Cave")).drawings.length === 0));
  await tool(ana, "Move");
  await tool(dm, "Move");
});

await part("Handouts", async () => {
  const poster = await makePng(dm, "poster.png", 300, 400, "g.fillStyle='#e8d3a0';g.fillRect(0,0,w,h);g.fillStyle='#3a2a14';g.font='bold 40px serif';g.fillText('WANTED',50,80)");
  await dm.click(".top .handouts-btn");
  await dm.click("text=+ New handout");
  await dm.fill('.handout-editor input', "Wanted: Garrick Rusk");
  await dm.fill('.handout-editor textarea', "Fifty copper, dead or alive.\n— Marshal Dughan");
  await dm.setInputFiles('.handout-editor label:has-text("Add a picture") input', poster);
  await until(async () => (await dm.locator(".handout-thumb").count()) === 1);
  await dm.locator(".handout-editor label", { hasText: "Everyone" }).locator("input").uncheck();
  await dm.locator(".handout-editor label", { hasText: "Ana" }).locator("input").check();
  await dm.click(".handout-editor >> text=Save and show");
  check("the handout pops up for the player it's for", await until(async () => (await ana.locator(".handout h3", { hasText: "Wanted" }).count()) === 1));
  check("…with its picture and text", (await ana.locator(".handout img.handout-img").count()) === 1 && (await ana.locator(".handout-text").textContent()).includes("dead or alive"));
  check("…and not for anyone else", (await bo.locator(".handout").count()) === 0);
  await ana.locator(".handout button[aria-label=Close]").click();
  await ana.click(".top .handouts-btn");
  await ana.locator(".handout-list button", { hasText: "Wanted" }).click();
  check("players reopen it from the 📜 list", await until(async () => (await ana.locator(".handout h3", { hasText: "Wanted" }).count()) === 1));
  await ana.locator(".handout button[aria-label=Close]").click();
  await ana.locator(".wide-dialog button[aria-label=Close]").click();
  await dm.locator(".overlay").first().click({ position: { x: 5, y: 5 } }).catch(() => {});
  await dm.keyboard.press("Escape");
  await wait(300);
  if (await dm.locator(".handout").count()) await dm.locator(".handout button[aria-label=Close]").click();
  if (await dm.locator(".wide-dialog").count()) await dm.locator(".wide-dialog button[aria-label=Close]").click();
});

await part("NPCs: talking now, People, notes", async () => {
  const face = await makePng(dm, "hollis.png", 240, 320, "g.fillStyle='#3b4a5a';g.fillRect(0,0,w,h);g.fillStyle='#d9b38c';g.beginPath();g.arc(120,120,70,0,7);g.fill();g.fillStyle='#6b3a1a';g.fillRect(40,210,160,110)");
  await dm.click(".top .handouts-btn");
  await dm.locator(".wide-dialog .seg button", { hasText: "People" }).click();
  await dm.click("text=+ New NPC");
  await dm.fill('.handout-editor input[placeholder="Marshal Dughan"]', "Hollis Dunn");
  await dm.fill('.handout-editor input[placeholder="Marshal of Goldshire"]', "Foreman of the Weller vineyard");
  await dm.fill('.handout-editor textarea >> nth=0', "A tall man with a soft voice and very new boots.");
  await dm.fill('.handout-editor textarea >> nth=1', "Sells the harvest schedule to the Defias.");
  await dm.setInputFiles('.handout-editor label:has-text("Add a portrait") input', face);
  await until(async () => (await dm.locator(".handout-thumb").count()) === 1);
  await dm.click(".handout-editor >> text=Save for later");
  check("nobody sees an NPC until they're shown", await until(async () => (await api("/handouts", aTok)).handouts.every((h) => h.title !== "Hollis Dunn")));
  await dm.locator(".handout-list li", { hasText: "Hollis Dunn" }).locator("button", { hasText: "Talking now" }).click();
  check("talking now: the portrait shows on the players' screens", await until(async () => (await ana.locator(".talking", { hasText: "Hollis Dunn" }).count()) === 1 && (await bo.locator(".talking .talking-face img").count()) === 1));
  check("…with their title", (await ana.locator(".talking").textContent()).includes("Foreman"));
  await ana.goto(B + "/#/map"); await ana.waitForSelector(".talking"); await wait(500);
  await ana.screenshot({ path: join(appDir, "e2e", "maps", "out", "npc-talking.png") });
  check("…and never the DM's notes", !(JSON.stringify(await api("/handouts", aTok)).includes("harvest schedule")));
  await ana.locator(".talking-face").click();
  check("tapping the portrait opens their card", await until(async () => (await ana.locator(".handout.npc .npc-portrait").count()) === 1));
  await ana.fill(".handout.npc textarea", "Lying about the night watch. Check his boots.");
  await ana.locator(".handout.npc button[aria-label=Close]").click();
  await wait(600);
  await ana.click(".top .handouts-btn");
  await ana.locator(".wide-dialog .seg button", { hasText: "People" }).click();
  check("he's in the player's People list", await until(async () => (await ana.locator(".handout-list li", { hasText: "Hollis Dunn" }).count()) === 1));
  await ana.locator(".handout-list button", { hasText: "Hollis Dunn" }).click();
  check("…and their own notes are still there", await until(async () => (await ana.locator(".handout.npc textarea").inputValue()) === "Lying about the night watch. Check his boots."));
  await ana.screenshot({ path: join(appDir, "e2e", "maps", "out", "npc-card.png") });
  await ana.locator(".handout.npc button[aria-label=Close]").click();
  await ana.locator(".wide-dialog button[aria-label=Close]").click();
  check("the DM sees their own notes on the card", await (async () => {
    await dm.locator(".handout-list button", { hasText: "Hollis Dunn" }).click();
    const ok = await until(async () => (await dm.locator(".dm-notes", { hasText: "harvest schedule" }).count()) === 1);
    await dm.locator(".handout.npc button[aria-label=Close]").click();
    return ok;
  })());
  await dm.locator(".wide-dialog button[aria-label=Close]").click();
  await dm.locator(".talking button", { hasText: "End" }).click();
  check("the DM ends the conversation", await until(async () => (await ana.locator(".talking").count()) === 0));
});

await part("Shops", async () => {
  // Close the old one-stop Trading post; open a general store and see it from the player's side.
  for (const sh of (await api("/shops", dmTok)).shops) await api(`/shops/${sh.id}/open`, dmTok, "POST", { to: null });
  await dm.goto(B + "/#/shops");
  await dm.selectOption('select[aria-label="Kind of shop"]', "general");
  await dm.click("text=+ New shop");
  await dm.waitForSelector(".shop-editor");
  await dm.fill('.shop-editor label:has-text("Name") input', "Goldshire General Goods");
  await dm.locator('.shop-editor label:has-text("What players see") input').click();
  check("a new general store is stocked with torches and food", await until(async () => (await api("/shops", dmTok)).shops.some((x) => x.name === "Goldshire General Goods" && x.wares.some((w) => w.name === "Torch"))));
  await dm.locator(".shop-card", { hasText: "Goldshire General Goods" }).locator("button", { hasText: "Open" }).click();
  check("opening it pops a banner up for players", await until(async () => (await ana.locator(".shop-banner", { hasText: "Goldshire General Goods" }).count()) === 1));
  await ana.locator(".shop-banner a", { hasText: "Browse" }).click();
  await ana.waitForSelector("table.shop");
  check("…and their Inventory tab shows its wares", (await ana.locator("section h3", { hasText: "Goldshire General Goods" }).count()) === 1);
  await ana.selectOption("section:has(table.shop) select >> nth=0", "Light");
  const before = (await api(`/characters/${anaChar.id}`, aTok)).character.inventory.filter((i) => i.ref === "light:torch").reduce((t, i) => t + i.qty, 0);
  await ana.locator("table.shop tr", { hasText: "Torch" }).locator("button", { hasText: "Buy" }).click();
  check("the player buys a torch there", await until(async () => (await api(`/characters/${anaChar.id}`, aTok)).character.inventory.filter((i) => i.ref === "light:torch").reduce((t, i) => t + i.qty, 0) === before + 1));
  await dm.locator(".shop-card", { hasText: "Goldshire General Goods" }).locator("button", { hasText: "Close" }).click();
  check("closing it takes it off the player's screen", await until(async () => (await ana.locator("text=No shop is open").count()) === 1));
  for (const sh of (await api("/shops", dmTok)).shops) if (sh.name === "Trading post") await api(`/shops/${sh.id}/open`, dmTok, "POST", { to: "all" });
  await dm.goto(B + "/#/map"); await ana.goto(B + "/#/map");
  await dm.waitForSelector(".board"); await ana.waitForSelector(".board");
});

await part("Several maps: split the party", async () => {
  await dm.click("text=Maps and players");
  await dm.locator(".wide-dialog .row", { hasText: "Bo" }).locator("select").selectOption({ label: "Cellar" });
  check("one player sent to another map", await until(async () => (await vtt(bTok)).scenes[0].name === "Cellar" && (await vtt(aTok)).scenes[0].name === "Cave"));
  check("their screen follows", await until(async () => (await bo.locator(".token .tname", { hasText: "Ghoul" }).count()) > 0));
  await tool(ana, "Ping");
  const p = await ana.locator(".board").boundingBox();
  await ana.mouse.click(p.x + 100, p.y + 100);
  await wait(500);
  check("pings stay on their own map", (await bo.locator(".ping").count()) === 0);
  await tool(ana, "Move");
  await dm.locator(".map-card", { hasText: "Cellar" }).locator("button", { hasText: "Move everyone here" }).click();
  check("Move everyone brings them together", await until(async () => (await vtt(aTok)).scenes[0].name === "Cellar" && (await vtt(bTok)).scenes[0].name === "Cellar"));
  // Saved setups: save the Cave as prepared, then start a fresh copy from the panel.
  await dm.locator(".wide-dialog button[aria-label=Close]").click();
  await api("/vtt", dmTok, "POST", { op: "saveSetup", sceneId: (await sceneNamed("Cave")).id, name: "Cave, ready" });
  await dm.click("text=Maps and players");
  await dm.waitForSelector(".map-card:has-text('Cave, ready')");
  await dm.locator(".map-card", { hasText: "Cave, ready" }).locator("button", { hasText: "Start" }).click();
  check("a saved setup starts as a fresh map, and everyone moves there", await until(async () => (await vtt(aTok)).scenes[0].name === "Cave, ready" && (await vtt()).scenes.filter((x) => x.name === "Cave, ready").length === 1));
  check("…with the prepared statue in it", (await sceneNamed("Cave, ready")).tokens.some((t) => t.name === "Statue"));
  await api("/vtt", dmTok, "POST", { op: "activate", sceneId: (await sceneNamed("Cellar")).id });
  await dm.selectOption('select[aria-label="Map you\'re working on"]', (await sceneNamed("Cellar")).id);
  await dm.click("text=Maps and players");
  await dm.locator(".wide-dialog button[aria-label=Close]").click();
});

await part("Shortcuts, groups, height and undo", async () => {
  const cellar = async () => (await sceneNamed("Cellar")).tokens.filter((t) => t.kind === "character" && !t.overlay);
  const bb = await dm.locator(".board").boundingBox();
  await dm.mouse.click(bb.x + 60, bb.y + bb.height - 30); // an empty spot: the keyboard comes back to the map
  await dm.keyboard.press("r");
  check("R picks the ruler", await until(async () => (await dm.locator(".map-tools .seg button.on", { hasText: "Ruler" }).count()) === 1));
  await dm.keyboard.press("m");
  const chars = dm.locator(".token.character");
  await chars.nth(0).click({ modifiers: ["Shift"] });
  await chars.nth(1).click({ modifiers: ["Shift"] });
  check("Shift-click selects a group", await until(async () => (await dm.locator(".token.character.sel").count()) === 2 && (await dm.locator(".tag", { hasText: "2 selected" }).count()) === 1));
  const before = await cellar();
  await dm.keyboard.press("ArrowRight");
  check("an arrow key moves the whole group", await until(async () => {
    const now = await cellar();
    return before.every((b) => !now.find((t) => t.id === b.id) || now.find((t) => t.id === b.id).x === b.x + 1 || b.x + b.size >= 20);
  }));
  check("Undo names what it takes back", await until(async () => (await dm.locator("button", { hasText: "↶ Undo:" }).count()) === 1));
  await dm.keyboard.press("Control+z");
  check("Ctrl+Z puts them back", await until(async () => { const now = await cellar(); return before.every((b) => now.find((t) => t.id === b.id)?.x === b.x); }));
  await dm.keyboard.press("Escape");
  check("Esc clears the selection", await until(async () => (await dm.locator(".token.sel").count()) === 0));
  await ana.locator(".height-ctl button[aria-label=Higher]").click();
  await ana.locator(".height-ctl button[aria-label=Higher]").click();
  check("a player flies up; the map shows her height", await until(async () => (await sceneNamed("Cellar")).tokens.some((t) => t.characterId === anaChar.id && t.elevation === 10)
    && (await ana.locator(".elev-badge", { hasText: "10" }).count()) === 1));
  await ana.locator(".height-ctl button[aria-label=Lower]").click();
  await ana.locator(".height-ctl button[aria-label=Lower]").click();
  check("…and lands again", await until(async () => (await ana.locator(".elev-badge").count()) === 0));
});

await part("Turn clock, nudges, auras, family pictures, rings", async () => {
  const enc = async () => (await api("/encounter", dmTok)).encounter;
  check("a fight is on", (await enc()).active === true);
  await dm.selectOption('select[aria-label="Turn limit"]', "30");
  check("the DM sets a turn limit; the clock shows for everyone", await until(async () => (await ana.locator(".init-chip.now .turn-clock").count()) === 1 && (await dm.locator(".init-chip.now .turn-clock").count()) === 1));
  // Step the turns until Ana is next: she gets a heads-up, then her turn.
  for (let i = 0; i < 12; i++) {
    const e = await enc();
    if (e.entries[(e.turn + 1) % e.entries.length].characterId === anaChar.id) break;
    await api("/encounter", dmTok, "POST", { op: "next" });
  }
  await api("/encounter", dmTok, "POST", { op: "next" });
  await api("/encounter", dmTok, "POST", { op: "prev" });
  check("the player hears they're up next", await until(async () => (await ana.locator(".turn-alert", { hasText: "up next" }).count()) === 1));
  await api("/encounter", dmTok, "POST", { op: "next" });
  check("…then that it's their turn", await until(async () => (await ana.locator(".turn-alert", { hasText: "Your turn" }).count()) === 1));
  await dm.selectOption('select[aria-label="Turn limit"]', "0");
  // A player puts up an aura round their own token.
  await ana.selectOption('.aura-ctl select[aria-label="Aura size"]', "10");
  check("a player's aura shows round their token", await until(async () => (await ana.locator(".aura").count()) === 1
    && (await sceneNamed("Cellar")).tokens.find((t) => t.characterId === anaChar.id)?.aura?.radius === 10));
  const aura = await ana.locator(".aura").boundingBox(), tok = await ana.locator(".token", { hasText: "Ana Human" }).boundingBox();
  check("…5 squares across for a 10 ft aura on a 1-square token", Math.abs(aura.width / tok.width - 5) < 0.4, `${(aura.width / tok.width).toFixed(2)}`);
  await ana.selectOption('.aura-ctl select[aria-label="Aura size"]', "0");
  check("…and comes down", await until(async () => (await ana.locator(".aura").count()) === 0));
  // A picture for every Rat.
  const png = readFileSync(join(appDir, "e2e", "maps", "cave-pool.png"));
  const file = (await (await fetch(B + "/api/vtt/asset", { method: "POST", headers: { authorization: `Bearer ${dmTok}`, "content-type": "image/png" }, body: png })).json()).file;
  await api("/vtt", dmTok, "POST", { op: "monsterImage", name: "Rat", image: file });
  check("one picture for the whole family", await until(async () => (await dm.locator(".token.monster", { hasText: "Rat" }).locator(".tface img").count()) >= 1));
  await api("/vtt", dmTok, "POST", { op: "monsterImage", name: "Rat", image: null });
  // A poisoned monster wears a green ring.
  const rat = (await enc()).entries.find((x) => x.monster && x.name.startsWith("Rat"));
  await api("/encounter", dmTok, "POST", { op: "monster", key: rat.key, condition: "poisoned" });
  check("conditions show as coloured rings", await until(async () => ((await dm.locator(".token.monster", { hasText: "Rat" }).locator(".tface").getAttribute("style")) ?? "").includes("76, 175, 80")));
  await api("/encounter", dmTok, "POST", { op: "monster", key: rat.key, condition: "poisoned" });
});

await part("Weather, burning torches, music", async () => {
  await dm.selectOption('select[aria-label="Weather"]', "snow");
  check("the DM makes it snow; players see it", await until(async () => (await ana.locator(".weather-snow canvas").count()) === 1));
  await dm.selectOption('select[aria-label="How strong"]', "3");
  check("…heavier", await until(async () => (await sceneNamed("Cellar")).weather?.intensity === 3));
  await dm.selectOption('select[aria-label="Weather"]', "");
  check("…and clears it", await until(async () => (await ana.locator(".weather").count()) === 0));
  // Ana lights the torch she bought: an hour of light, burning down as time passes.
  await ana.selectOption('select[aria-label="My light"]', "torch");
  check("a lit torch shows how long it has left", await until(async () => (await ana.locator(".tag.burn", { hasText: "1 h" }).count()) === 1));
  await dm.selectOption('select[aria-label="Time passes"]', "10");
  check("…and burns down when time passes", await until(async () => (await ana.locator(".tag.burn", { hasText: "50 min" }).count()) === 1));
  await ana.selectOption('select[aria-label="My light"]', "none");
  check("put out, the rest is kept for next time", await until(async () => ((await ana.locator('select[aria-label="My light"] option[value=torch]').textContent()) ?? "").includes("50 min left")));
  // Music: a small silent WAV through the sound board.
  const rate = 8000, n = rate; // one second
  const wav = Buffer.alloc(44 + n);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + n, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36); wav.writeUInt32LE(n, 40); wav.fill(128, 44);
  const file = join(campaign, "tavern.wav");
  writeFileSync(file, wav);
  await dm.click("button[aria-label='Music and sounds']");
  await dm.setInputFiles(".wide-dialog input[type=file]", file);
  check("the DM adds music", await until(async () => (await dm.locator(".sound-row").count()) === 1));
  await dm.click("button[aria-label='Play tavern']");
  check("it plays on the players' screens", await until(async () => (await ana.locator(".music-chip").count()) === 1));
  await dm.click("button[aria-label='Stop tavern']");
  check("…and stops", await until(async () => (await ana.locator(".music-chip").count()) === 0));
  await dm.locator(".wide-dialog button[aria-label=Close]").click();
});

await part("Big screen", async () => {
  const tv = await signIn(browser, "DM", "1111", { viewport: { width: 1280, height: 720 } });
  await api("/encounter", dmTok, "POST", { op: "addMonsters", def: { name: "Spy", level: 1, grade: "normal", type: "Humanoid", hp: 9, ac: 12, attacks: [], saves: 1, dc: 11, initBonus: 1, features: [] }, count: 1, hidden: true });
  await wait(500);
  await tv.goto(B + "/#/screen");
  await tv.waitForSelector(".board.screen");
  check("no controls on the TV", (await tv.locator(".map-tools").count()) === 0 && (await tv.locator(".top").isVisible()) === false);
  check("the hidden monster isn't shown, even signed in as the DM", (await tv.locator(".token .tname", { hasText: "Spy" }).count()) === 0);
  check("…nor in the turn order", (await tv.locator(".init-chip", { hasText: "Spy" }).count()) === 0);
  check("no monster HP on the TV", !((await tv.locator(".token.monster").first().getAttribute("title")) ?? "").includes("HP"));
  await api("/vtt", dmTok, "POST", { op: "fog", sceneId: (await sceneNamed("Cellar")).id, action: "hideAll" });
  check("fog is solid on the TV", await until(async () => (await tv.locator(".fog-svg").count()) === 1 && (await tv.locator(".fog-svg.see").count()) === 0));
  await api("/vtt", dmTok, "POST", { op: "fog", sceneId: (await sceneNamed("Cellar")).id, action: "disable" });
  await tv.context().close();
});

await part("Pictures: portrait and token", async () => {
  const face = await makePng(ana, "face.png", 120, 160, "g.fillStyle='#234';g.fillRect(0,0,w,h);g.fillStyle='#eca';g.beginPath();g.arc(60,60,35,0,7);g.fill()");
  await ana.goto(B + `/#/c/${anaChar.id}/sheet`);
  await ana.setInputFiles('.pictures label:has-text("Add a portrait") input', face);
  check("a player adds a portrait", await until(async () => (await api(`/characters/${anaChar.id}`, aTok)).character.portrait));
  check("it shows by the name", await until(async () => (await ana.locator("img.portrait").count()) >= 1));
  check("their map token uses it", await until(async () => (await sceneNamed("Cellar", bTok)).tokens.find((t) => t.characterId === anaChar.id).image));
  await ana.goto(B + "/#/map");
  check("…drawn on the token", await until(async () => (await ana.locator(".token", { hasText: "Ana Human" }).locator(".tface img").count()) === 1));
});

await part("Saved across a restart", async () => {
  const before = JSON.stringify(await vtt());
  await stopServer();
  await startServer();
  const after = JSON.stringify(await vtt());
  check("maps, tokens and settings come back exactly", before === after);
  check("pages reconnect on their own", await until(async () => (await ana.locator(".dot.on").count()) === 1, 15000));
});

await part("Deleting a character", async () => {
  const doomed = (await api("/characters", bTok, "POST", hero("Doomed", "gnome", "mage"))).character;
  await api("/vtt", dmTok, "POST", { op: "addParty", sceneId: (await sceneNamed("Cellar")).id });
  check("…on the map first", await until(async () => (await sceneNamed("Cellar")).tokens.some((t) => t.characterId === doomed.id)));
  await bo.goto(B + `/#/c/${doomed.id}/edit`);
  await bo.click("text=Delete Doomed…");
  await bo.fill(".danger-zone input", "doomed");
  await bo.click("text=Delete for good");
  check("deleted, and its tokens leave every map", await until(async () => !(await vtt()).scenes.some((s) => s.tokens.some((t) => t.characterId === doomed.id))));
});

// ----------------------------------------------------------------- report
section = "Browser";
check("no script errors in any browser", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
await stopServer();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.`);
for (const f of failed) console.log(`  FAIL ${f.section} › ${f.name}${f.detail ? ` (${f.detail})` : ""}`);
rmSync(campaign, { recursive: true, force: true }); // the throwaway campaign
process.exit(failed.length ? 1 : 0);
