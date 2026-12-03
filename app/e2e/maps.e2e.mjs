// Battle-map test: every picture in e2e/maps goes through the real app the way a DM would use it.
// Upload, a ~20-square grid with the lines hidden, darkness, lights dropped on the map's own glowing
// features (lava, pools, crystals, fungus), fog covering everything with a hand-drawn lasso around the party,
// a player with a torch, and a monster lurking in the dark. Checks what the player is (and isn't) sent,
// and how smooth zooming stays. Screenshots go to e2e/maps/out/.
// Run from app/:  npm run build && npm run e2e:maps

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const mapsDir = join(here, "maps"), outDir = join(mapsDir, "out");
const maps = readdirSync(mapsDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
if (!maps.length) { console.log("No maps in e2e/maps: add some battle map pictures first."); process.exit(0); }
mkdirSync(outDir, { recursive: true });
const campaign = mkdtempSync(join(tmpdir(), "maps-e2e-"));
const PORT = 3990 + Math.floor(Math.random() * 9), B = `http://localhost:${PORT}`;
const server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(here, "../server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaign }, stdio: "ignore", detached: true });
for (let k = 0; k < 100; k++) { try { if ((await fetch(B)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 200)); }

let failed = 0;
const ok = (name, cond, extra = "") => { if (!cond) failed++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); };
const api = async (p, tok, method = "GET", body) => (await fetch(B + "/api" + p, { method, headers: tok ? { authorization: `Bearer ${tok}` } : {}, body: body ? JSON.stringify(body) : undefined })).json();
const dmTok = (await api("/register", null, "POST", { name: "DM", pin: "1111" })).token;
const aTok = (await api("/register", null, "POST", { name: "Ana", pin: "2222" })).token;
const ana = (await api("/characters", aTok, "POST", { name: "Ana", race: "human", classId: "rogue", level: 1, background: "alliance-footman-horde-grunt", racialIncreases: {}, baseScores: { str: 15, sta: 14, agi: 13, spi: 12, pre: 10, int: 8 }, skills: ["Perception", "Survival"], expertise: [], kit: "a" })).character;
await api("/loot/give", dmTok, "POST", { items: [{ characterId: ana.id, item: { name: "Torch", qty: 5, ref: "light:torch" } }] });

const browser = await chromium.launch();
const errors = [];
async function login(name, pin) {
  const p = await (await browser.newContext({ viewport: { width: 1400, height: 950 } })).newPage();
  p.on("dialog", (d) => d.accept()); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(B); const i = p.locator("input"); await i.nth(0).fill(name); await i.nth(1).fill(pin);
  await p.locator("button", { hasText: "Sign in" }).click(); await p.waitForSelector(".top .who", { state: "attached" }); return p;
}
const dm = await login("DM", "1111"), pl = await login("Ana", "2222");
await dm.goto(B + "/#/map"); await pl.goto(B + "/#/map");

/** In the browser: the map's glowing spots (by colour) and a patch of open floor near the middle of it. */
const analyse = (page, url) => page.evaluate(async (url) => {
  const img = new Image(); img.src = url; await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight, w = Math.floor(W / 4), h = Math.floor(H / 4);
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, bins = new Map(), floor = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), v = mx, s = mx ? (mx - mn) / mx : 0;
    let hue = 0; if (mx !== mn) hue = mx === r ? 60 * (((gg - b) / (mx - mn)) % 6) : mx === gg ? 60 * ((b - r) / (mx - mn) + 2) : 60 * ((r - gg) / (mx - mn) + 4); if (hue < 0) hue += 360;
    if (v > 0.5 && s > 0.5) { const kind = hue < 50 || hue > 340 ? "lava" : hue > 80 && hue < 170 ? "fungus" : hue < 250 ? "arcane" : "crystal"; const k = `${Math.floor(x / 10)},${Math.floor(y / 10)},${kind}`; bins.set(k, (bins.get(k) ?? 0) + 1); }
    else if (v > 0.12 && v < 0.6 && s < 0.35) floor.add(`${x},${y}`);
  }
  const lights = [];
  for (const [k, n] of [...bins].sort((a, b) => b[1] - a[1])) {
    if (n < 4 || lights.length >= 24) break;
    const [bx, by, kind] = k.split(","); const X = (bx * 10 + 5) * 4, Y = (by * 10 + 5) * 4;
    if (lights.every((L) => Math.hypot(X - L.x, Y - L.y) > 110)) lights.push({ x: X, y: Y, kind });
  }
  const good = [...floor].map((s) => s.split(",").map(Number)).filter(([x, y]) => [-4, 0, 4].every((dx) => [-4, 0, 4].every((dy) => floor.has(`${x + dx},${y + dy}`))));
  const mx = good.reduce((t, p) => t + p[0], 0) / (good.length || 1), my = good.reduce((t, p) => t + p[1], 0) / (good.length || 1);
  const f = good.sort((a, b) => (a[0] - mx) ** 2 + (a[1] - my) ** 2 - (b[0] - mx) ** 2 - (b[1] - my) ** 2)[0] ?? [w / 2, h / 2];
  return { W, H, lights, floor: { x: f[0] * 4, y: f[1] * 4 } };
}, url);

for (const file of maps) {
  const name = file.replace(/\.[^.]+$/, "");
  console.log(`\n== ${file}`);
  await dm.click("text=New map"); await dm.fill('input[placeholder="The Deadmines, first floor"]', name);
  await dm.setInputFiles(".dialog input[type=file]", join(mapsDir, file));
  const t0 = Date.now(); await dm.click("text=Make the map");
  let sc;
  for (let k = 0; k < 60 && !sc; k++) { sc = (await api("/vtt", dmTok)).vtt.scenes.find((s) => s.name === name); if (!sc) await new Promise((r) => setTimeout(r, 100)); }
  ok("uploads", !!sc, `${Date.now() - t0} ms`);
  if (!sc) continue;
  const m = await analyse(dm, `/media/${sc.image}?t=${dmTok}`);
  ok("loads at full size", m.W === sc.width && m.H === sc.height, `${m.W}×${m.H}, ${m.lights.length} glowing spots found`);
  await api("/vtt", dmTok, "POST", { op: "updateScene", sceneId: sc.id, grid: { size: m.W / 20, offsetX: 0, offsetY: 0, show: false } });
  await api("/vtt", dmTok, "POST", { op: "activate", sceneId: sc.id });
  await dm.selectOption('select[aria-label="Map you\'re working on"]', sc.id);
  sc = (await api("/vtt", dmTok)).vtt.scenes.find((s) => s.id === sc.id);
  const g = sc.grid.size, fx = m.floor.x / g, fy = m.floor.y / g;
  const me = sc.tokens.find((t) => t.characterId === ana.id);
  await api("/vtt", dmTok, "POST", { op: "move", sceneId: sc.id, tokenId: me.id, x: fx - 0.5, y: fy - 0.5 });
  const lurker = (await api("/vtt", dmTok, "POST", { op: "addToken", sceneId: sc.id, name: "Lurker", x: Math.min(19, fx + 9), y: fy })).token;
  const preset = { lava: "lava", arcane: "arcane", crystal: "crystal", fungus: "fungus" };
  for (const L of m.lights) await api("/vtt", dmTok, "POST", { op: "addLight", sceneId: sc.id, preset: preset[L.kind], x: L.x / g, y: L.y / g });
  await api("/vtt", dmTok, "POST", { op: "vision", sceneId: sc.id, lighting: "dark" });
  await api("/vtt", dmTok, "POST", { op: "fog", sceneId: sc.id, action: "hideAll" });
  await dm.locator(".map-tools .seg button", { hasText: "Fog" }).click();
  await dm.selectOption('select[aria-label="Fog shape"]', "lasso");
  const wb = await dm.locator(".world").boundingBox(), z = wb.width / m.W, P = (x, y) => ({ x: wb.x + x * g * z, y: wb.y + y * g * z });
  let p = P(fx + 6, fy); await dm.mouse.move(p.x, p.y); await dm.mouse.down();
  for (let k = 1; k <= 36; k++) { const a = (k / 36) * Math.PI * 2, r = 6 + Math.sin(k * 1.7) * 0.4; p = P(fx + r * Math.cos(a), fy + r * Math.sin(a)); await dm.mouse.move(p.x, p.y); }
  await dm.mouse.up(); await dm.waitForTimeout(500);
  await dm.locator(".map-tools .seg button", { hasText: "Move" }).click();
  // Auto-walls from the picture, through the Walls tool's panel with its suggested setting.
  await dm.locator(".map-tools .seg button", { hasText: "Walls" }).click();
  await dm.click("text=✨ Auto-walls");
  await dm.waitForFunction(() => /\d+ walls/.test(document.querySelector(".auto-walls")?.textContent ?? ""), null, { timeout: 20000 });
  await dm.waitForTimeout(800); // the suggested setting arrives, then a fresh preview
  await dm.waitForFunction(() => /\d+ walls/.test(document.querySelector(".auto-walls")?.textContent ?? ""), null, { timeout: 20000 });
  await dm.screenshot({ path: join(outDir, `${name}-walls.png`) });
  await dm.click("text=Add these walls");
  await dm.waitForFunction(() => !document.querySelector(".auto-walls"), null, { timeout: 20000 });
  await dm.locator(".map-tools .seg button", { hasText: "Move" }).click();
  const walled = (await api("/vtt", dmTok)).vtt.scenes.find((s) => s.id === sc.id);
  ok("auto-walls traced the cave and turned vision on", walled.walls.length > 20 && walled.vision.enabled, `${walled.walls.length} walls`);
  const seen = async () => (await api("/vtt", aTok)).vtt.scenes[0];
  ok("fog drawn by hand (lasso)", (await api("/vtt", dmTok)).vtt.scenes.find((s) => s.id === sc.id).fog.areas.at(-1).shape === "poly");
  ok("in the dark with no torch, the lurker isn't sent", !(await seen()).tokens.some((t) => t.id === lurker.id));
  await pl.waitForTimeout(400);
  await pl.selectOption('select[aria-label="My light"]', "torch"); await pl.waitForTimeout(800);
  ok("the player's torch lights them", (await seen()).lights.some((l) => l.id === me.id));
  const all = (await api("/vtt", dmTok)).vtt.scenes.find((s) => s.id === sc.id).lights.filter((l) => l.id !== me.id);
  const sent = new Set((await seen()).lights.map((l) => l.id)), dist = (l) => Math.hypot(l.at.x - fx, l.at.y - fy);
  const inside = all.filter((l) => dist(l) < 5.4), outside = all.filter((l) => dist(l) > 6.6);
  ok("glows in the revealed area are sent; those under fog aren't", inside.every((l) => sent.has(l.id)) && outside.every((l) => !sent.has(l.id)), `${inside.length} revealed, ${outside.length} under fog`);
  ok("the lurker 45 ft away stays in the dark", !(await seen()).tokens.some((t) => t.id === lurker.id));
  await pl.screenshot({ path: join(outDir, `${name}-player.png`) });
  await dm.screenshot({ path: join(outDir, `${name}-dm.png`) });
  // Time the player's zoom on its own (at the table the DM's screen is a different device).
  await dm.goto(B + "/#/");
  const step = await pl.evaluate(async () => {
    const board = document.querySelector(".board"), r = board.getBoundingClientRect(), t = [];
    for (let k = 0; k < 16; k++) { const t0 = performance.now(); board.dispatchEvent(new WheelEvent("wheel", { deltaY: k % 2 ? 120 : -120, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, cancelable: true })); await new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))); t.push(performance.now() - t0); }
    return Math.round(t.sort((a, b) => a - b)[8]);
  });
  ok("zooming stays smooth (under 60 ms a step, even without a graphics card)", step < 60, `${step} ms with ${(await seen()).lights.length} lights`);
  await pl.selectOption('select[aria-label="My light"]', "none");
  await dm.goto(B + "/#/map"); await dm.waitForSelector(".board");
}
ok("no script errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await browser.close();
try { process.kill(-server.pid); } catch { server.kill(); } // the whole group: no stray server left behind
rmSync(campaign, { recursive: true, force: true });
console.log(`\n${failed ? `${failed} failed` : "All passed"}. Screenshots: e2e/maps/out/`);
process.exit(failed ? 1 : 0);
