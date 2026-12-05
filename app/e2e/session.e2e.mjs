// A full game session played through the real app in real browsers: a DM and a party of players.
// Characters are made on the character form; a fight runs on the map, players acting from their combat
// pages beside the board and the DM from the Battle screen; then loot and gear, a shop, two levels with
// talents in one spec, a second fight at level 3, and handouts. Numbers are checked against the rulebook.
//
// Run from app/:  npm run build && CAMPAIGN=1 node e2e/session.e2e.mjs
//   CAMPAIGN 1-3: the Horde party (Warrior, Hunter, Shaman, Warlock), one talent tree each per campaign.
//   CAMPAIGN 4-6: the second party (Druid, Mage, Paladin, Priest, Rogue), likewise.
// Screenshots and results go to ../reports/playtest/campaign-N/.

import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const CAMPAIGN = Number(process.env.CAMPAIGN ?? 1);
// Written to a scratch folder while running, then copied into reports/ when the session ends.
const finalDir = join(appDir, "..", "reports", "playtest", `campaign-${CAMPAIGN}`);
const outDir = mkdtempSync(join(tmpdir(), `campaign-${CAMPAIGN}-`));
const imgDir = join(outDir, "img");
mkdirSync(imgDir, { recursive: true });
const campaignDir = mkdtempSync(join(tmpdir(), "session-"));
const PORT = 4100 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;
const STOP = process.env.STOP ?? "";

// ----------------------------------------------------------------- results and the table log
const results = [];
const log = [];
let section = "";
function check(name, ok, detail = "") {
  results.push({ section, name, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${section} › ${name}${detail ? `  (${detail})` : ""}`);
  return !!ok;
}
const same = (name, got, want) => check(name, String(got) === String(want), `app ${got}, rules ${want}`);
const say = (t) => { log.push({ section, t }); console.log(`   · ${t}`); };
async function part(name, fn) {
  section = name;
  console.log(`\n== ${name}`);
  try { await fn(); } catch (e) { check("ran without crashing", false, String(e.message ?? e).split("\n")[0]); await shotAll("crash"); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 5000) {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* keep trying */ }
    if (Date.now() > end) return false;
    await wait(100);
  }
}
let shots = 0;
const shotList = [];
async function shot(page, name, opts = {}) {
  const file = `${String(++shots).padStart(2, "0")}-${name}.jpg`;
  await page.screenshot({ path: join(imgDir, file), type: "jpeg", quality: 70, ...opts }).catch(() => {});
  shotList.push({ section, file });
  return file;
}
async function shotAll(tag) { for (const [who, p] of Object.entries(pages)) await shot(p, `${tag}-${who}`); }

// ----------------------------------------------------------------- server
let server;
async function startServer() {
  server = spawn("npx", ["tsx", "src/main.ts"], { cwd: join(appDir, "server"), env: { ...process.env, PORT: String(PORT), CAMPAIGN: campaignDir }, stdio: "ignore", detached: true });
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

// ================================================================= the parties
// Standard array (15, 14, 13, 12, 10, 8) plus the race's usual +2/+1. `want` is worked out by hand from
// Chapters 3, 4 and 6: level 1 HP, AC with kit A, the resource bar, and level 3 HP and resource
// (hit points taking the average each level).
const HORDE = [
  {
    player: "Maya", pin: "1001", name: "Durgha Bloodfist", staMod: 2, race: "Orc", cls: "Warrior", classId: "warrior",
    scores: { Strength: 15, Stamina: 14, Agility: 13, Spirit: 12, Presence: 10, Intellect: 8 },
    background: "wolf-rider-of-durotar", skills: ["Athletics", "Intimidation"],
    // Orc +2 Str +1 Sta. Warrior 10 + Sta (+2); +6 + 2 a level. Chain mail 16 + shield 2. Rage 6.
    want: { hp: 12, ac: 18, res: "0 / 6 Rage", hp3: 28, res3: "/ 6 Rage" },
    trees: ["Arms", "Fury", "Protection"], role: "melee", weapon: "Longsword", rider: "Heroic Strike",
    // Chapter 6: banded mail AC 17 (Str 15), with the shield 19.
    buy: { item: "Banded mail", price: 20000, armor: { base: 17, cap: 0, extra: 0 } },
    spells1: [], spells3: [],
  },
  {
    player: "Jon", pin: "1002", name: "Zal'tik", manaAb: ["spi", 1], staMod: 2, race: "Troll", cls: "Hunter", classId: "hunter",
    scores: { Agility: 15, Stamina: 14, Spirit: 13, Strength: 12, Presence: 10, Intellect: 8 },
    background: "echo-isles-headhunter", skills: ["Perception", "Survival", "Nature"],
    // Troll +2 Agi +1 Sta. Hunter 8 + Sta (+2); +5 + 2 a level. Leather 11 + 3. Mana 6 / 8 + Spi 1.
    want: { hp: 10, ac: 14, res: "7 / 7 Mana", hp3: 24, res3: "/ 9 Mana" },
    trees: ["Beast Mastery", "Marksmanship", "Survival"], role: "ranged", weapon: "Shortbow", spiMod: 1,
    pet: { family: "wolf", name: "Grrlok" }, spells1: [], spells3: ["Arcane Shot"],
    // Chain shirt: 13 + Agi (max 2).
    buy: { item: "Chain shirt", price: 5000, armor: { base: 13, cap: 2, extra: 0 } },
  },
  {
    player: "Rosa", pin: "1003", name: "Halona Windtotem", manaAb: ["spi", 2], staMod: 3, race: "Tauren", cls: "Shaman", classId: "shaman", phone: true,
    scores: { Spirit: 15, Stamina: 14, Strength: 13, Agility: 12, Presence: 10, Intellect: 8 },
    background: "seer-of-elder-rise", skills: ["Medicine", "Perception"],
    // Tauren +2 Sta +1 Str, Endurance +1 HP a level. Shaman 8 + Sta (+3) + 1; +5 + 3 + 1 a level.
    // Leather 11 + 1 + shield 2. Mana 10 / 14 + Spi 2.
    want: { hp: 12, ac: 14, res: "12 / 12 Mana", hp3: 30, res3: "/ 16 Mana" },
    trees: ["Elemental", "Enhancement", "Restoration"], role: "healer", weapon: "Mace", spiMod: 2,
    heal: "Healing Wave", totem: true, spells1: ["Lightning Bolt"], spells3: ["Earth Shock", "Lightning Bolt"],
    // Chain shirt: 13 + Agi (max 2) + shield 2.
    buy: { item: "Chain shirt", price: 5000, armor: { base: 13, cap: 2, extra: 0 } },
  },
  {
    player: "Kai", pin: "1004", name: "Edric Vane", manaAb: ["int", 3], staMod: 2, race: "Undead", cls: "Warlock", classId: "warlock",
    scores: { Intellect: 15, Stamina: 14, Spirit: 13, Agility: 12, Presence: 10, Strength: 8 },
    background: "risen-noble-of-lordaeron", skills: ["Arcana", "Deception"],
    // Undead +2 Int +1 Spi. Warlock 6 + Sta (+2); +4 + 2 a level. Robe 10 + 1. Mana 10 / 14 + Int 3.
    want: { hp: 8, ac: 11, res: "13 / 13 Mana", hp3: 20, res3: "/ 17 Mana" },
    trees: ["Affliction", "Demonology", "Destruction"], role: "caster", weapon: "Apprentice's wand", spiMod: 2,
    demon: "Imp", spells1: ["Shadow Bolt"], spells3: ["Immolate", "Shadow Bolt"],
    // Lesser magic wand: 1d8 Arcane instead of 1d6.
    buy: { item: "Lesser magic wand", price: 5000, attack: "1d8" },
  },
];
const PARTY = CAMPAIGN <= 3 ? HORDE : (await import("./session-party2.mjs")).PARTY2;
const specOf = (pc) => pc.trees[(CAMPAIGN - 1) % 3];

// ----------------------------------------------------------------- browsers
const errors = [];
const tokens = {};
const pages = {};
async function signUp(browser, name, pin, opts) {
  const ctx = await browser.newContext(opts ?? { viewport: { width: 1360, height: 900 } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  p.on("dialog", (d) => d.accept(d.type() === "prompt" ? d.defaultValue() : undefined));
  await p.goto(B);
  await p.locator("button.link").click();
  const i = p.locator("form input");
  await i.nth(0).fill(name);
  await i.nth(1).fill(pin);
  await p.locator("button", { hasText: "Create account" }).click();
  await p.waitForSelector(".top .who", { timeout: 8000, state: "attached" });
  tokens[name] = await p.evaluate(() => localStorage.getItem("azeroth.token"));
  pages[name] = p;
  return p;
}
const go = async (page, hash) => { await page.goto(B + "/#" + hash); await wait(300); };
const dlg = (p) => p.locator(".overlay .dialog").last();
async function rollDice(p) {
  await dlg(p).locator("button.primary.big.wide").click();
  const total = Number(await dlg(p).locator(".total").textContent());
  await dlg(p).locator("button", { hasText: "Done" }).click();
  return total;
}
async function at(page, scene, x, y) {
  const w = await page.locator(".world").boundingBox();
  const z = w.width / scene.width;
  return { x: w.x + (scene.grid.offsetX + x * scene.grid.size) * z, y: w.y + (scene.grid.offsetY + y * scene.grid.size) * z };
}

await startServer();
const browser = await chromium.launch();
const dm = await signUp(browser, "Dungeon Master", "9999");
const dmTok = tokens["Dungeon Master"];
const P = {};
for (const pc of PARTY) P[pc.player] = await signUp(browser, pc.player, pc.pin, pc.phone ? { ...devices["iPhone 13"] } : undefined);
const chars = {};
const getChar = async (pc) => (await api(`/characters/${chars[pc.player].id}`, tokens[pc.player])).character;
const encounter = async () => (await api("/encounter", dmTok)).encounter;
const vtt = async (tok = dmTok) => (await api("/vtt", tok)).vtt;
const byChar = (pc) => (c) => c.id === chars[pc.player]?.id;
/** What the player's combat page says: [hp, hpMax], resource, AC. */
async function bars(pc, scope) {
  const hp = (await scope.locator(".bar.hp").first().textContent()).match(/(\d+) \/ (\d+) HP/);
  const res = (await scope.locator(".bar.slim").first().textContent()).trim();
  return { hp: Number(hp?.[1]), hpMax: Number(hp?.[2]), res, resNow: Number(res.split(" / ")[0]) };
}

// ================================================================= session zero
await part("Making the characters", async () => {
  say(`Campaign ${CAMPAIGN}: ${PARTY.map((pc) => `${pc.name} (${pc.race} ${pc.cls}, ${specOf(pc)})`).join(", ")}.`);
  check("the first account is the DM", (await dm.locator(".top .who").textContent()).includes("DM"));
  for (const pc of PARTY) {
    const p = P[pc.player];
    await go(p, "/new");
    await p.fill('input[placeholder="Character name"]', pc.name);
    await p.locator(".chips button.chip", { has: p.locator("span", { hasText: new RegExp(`^${pc.race}`) }) }).first().click();
    await p.locator(".chips button.chip", { hasText: new RegExp(`^${pc.cls}`) }).first().click();
    for (const [ability, v] of Object.entries(pc.scores)) await p.locator(".fields.six label", { hasText: ability }).locator("select").selectOption(String(v));
    await p.locator("section.card", { has: p.locator("h3", { hasText: "Background" }) }).locator("select").selectOption(pc.background);
    for (const s of pc.skills) await p.locator("section.card", { has: p.locator("h3", { hasText: /^Skills/ }) }).locator("button.chip", { hasText: new RegExp(`^${s}$`) }).click();
    for (const s of pc.expertise ?? []) await p.locator("h4", { hasText: /^Expertise/ }).locator("xpath=following-sibling::div[contains(@class,'chips')][1]").locator("button.chip", { hasText: new RegExp(`^${s}$`) }).click();
    if (pc.kitWeapon) await p.locator(".kits + .chips button.chip", { hasText: pc.kitWeapon }).click();
    say(`${pc.player} builds ${(await p.locator(".summary").textContent()).replace(/\s+/g, " ").trim()}`);
    await p.locator("button.primary", { hasText: "Create character" }).click();
    const err = await p.locator("p.error").first().textContent({ timeout: 800 }).catch(() => "");
    if (err) check(`${pc.name}: the form accepts the choices`, false, err);
    await until(async () => /#\/c\/[a-f0-9]+\/combat/.test(p.url()), 6000);
    const id = p.url().match(/#\/c\/([a-f0-9]+)/)?.[1];
    chars[pc.player] = (await api(`/characters/${id}`, tokens[pc.player])).character;
    check(`${pc.name} is created`, !!chars[pc.player]);
  }
});

await part("Checking each sheet against the rulebook (level 1)", async () => {
  for (const pc of PARTY) {
    const p = P[pc.player];
    await go(p, `/c/${chars[pc.player].id}/combat`);
    const b = await bars(pc, p);
    same(`${pc.name}: HP`, b.hpMax, pc.want.hp);
    same(`${pc.name}: AC`, (await p.locator(".ac-pill").first().textContent()).replace("AC ", ""), pc.want.ac);
    same(`${pc.name}: resource`, b.res, pc.want.res);
    const limited = (await p.locator("details", { hasText: "Limited features" }).innerText().catch(() => "")).replace(/\s+/g, " ");
    say(`${pc.name}'s limited features: ${limited.replace("Limited features", "").trim() || "(none)"}`);
    await go(p, `/c/${chars[pc.player].id}/sheet`);
    writeFileSync(join(outDir, `sheet-${pc.classId}-L1.txt`), (await p.locator("main, .app").first().innerText()));
    await shot(p, `sheet-${pc.classId}`);
  }
});
if (STOP === "chars") await finish();

// ================================================================= the map and the fight
let scene;
await part("Setting up the map", async () => {
  await go(dm, "/map");
  await dm.click("text=New map");
  await dm.fill('input[placeholder="The Deadmines, first floor"]', "Thornhill Cave");
  await dm.setInputFiles(".dialog input[type=file]", join(appDir, "e2e", "maps", "forest-cave.png"));
  await dm.click("text=Make the map");
  await dm.waitForSelector(".dialog", { state: "detached" });
  scene = await until(async () => (await vtt()).scenes.find((s) => s.name === "Thornhill Cave"));
  await dm.click("text=Map and grid");
  const px = dm.locator(".dialog label", { hasText: "Pixels per square" }).locator("input");
  await px.fill("50");
  await until(async () => (await vtt()).scenes[0].grid.size === 50);
  await dm.locator(".dialog button", { hasText: "Done" }).click();
  await dm.locator("button", { hasText: "Add ▾" }).click();
  await dm.locator(".menu button", { hasText: "The party" }).click();
  scene = await until(async () => { const s = (await vtt()).scenes[0]; return s.tokens.filter((t) => t.kind === "character").length === PARTY.length && s; });
  check("the party is on the map", !!scene);
  // The party gathers in the forest below the cave mouth.
  const spots = [[6, 15], [4, 16], [5, 17], [7, 17], [3, 15]];
  for (const [i, pc] of PARTY.entries()) {
    const t = scene.tokens.find((x) => x.characterId === chars[pc.player].id);
    await api("/vtt", dmTok, "POST", { op: "move", sceneId: scene.id, tokenId: t.id, x: spots[i][0], y: spots[i][1] });
  }
  scene = (await vtt()).scenes[0];
  for (const pc of PARTY) { await go(P[pc.player], "/map"); await P[pc.player].waitForSelector(".board"); }
  check("every player sees the map and the whole party", await until(async () => {
    for (const pc of PARTY) if ((await P[pc.player].locator(".token.character").count()) !== PARTY.length) return false;
    return true;
  }, 8000));
  await shot(dm, "map-party");
});

/** Open the player's combat page beside the map. */
async function drawer(pc) {
  const p = P[pc.player];
  if (!(await p.locator(".drawer").count())) {
    await p.locator("button", { hasText: "My combat page" }).click();
    await p.waitForSelector(".drawer");
  }
  return p.locator(".drawer");
}

await part("Before the fight: pets, demons and buffs", async () => {
  for (const pc of PARTY) {
    const d = await drawer(pc);
    if (pc.pet) {
      await d.locator("summary", { hasText: "Tame a beast" }).click();
      await d.locator(".companion select, details select").first().selectOption(pc.pet.family);
      await d.locator('input[aria-label="Pet name"]').fill(pc.pet.name);
      await d.locator("button", { hasText: "Tame" }).click();
      const c = await until(async () => { const c = await getChar(pc); return c.state.companion && c; });
      check(`${pc.name} tames a ${pc.pet.family}`, !!c, c ? JSON.stringify(c.state.companion).slice(0, 120) : "");
      say(`${pc.name} tames ${pc.pet.name}: ${(await d.locator(".companion, section", { hasText: pc.pet.name }).first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 200)}`);
    }
    if (pc.demon) {
      const before = await bars(pc, d);
      await d.locator("button.chip", { hasText: `Summon ${pc.demon}` }).click();
      const c = await until(async () => { const c = await getChar(pc); return c.state.companion && c; });
      check(`${pc.name} summons the ${pc.demon}`, !!c);
      // Blood Pact: the Imp adds proficiency bonus + 1 (3) to maximum hit points.
      const after = await until(async () => { const b = await bars(pc, d); return b.hpMax !== before.hpMax && b; }, 3000) || await bars(pc, d);
      same(`${pc.name}: Blood Pact raises max HP by 3`, after.hpMax - before.hpMax, 3);
      say(`${pc.name} summons the ${pc.demon}: ${(await d.locator("section", { hasText: pc.demon }).first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 200)}`);
    }
    if (pc.preBuff) {
      const before = await bars(pc, d);
      const row = d.locator("ul.abilities li", { hasText: pc.preBuff }).first();
      await row.locator("button").last().click();
      const after = await until(async () => { const b = await bars(pc, d); return b.resNow !== before.resNow && b; }, 3000);
      check(`${pc.name} casts ${pc.preBuff} before the fight`, !!after, after ? `${before.res} → ${after.res}` : "no change");
      if (pc.preBuffAc) same(`${pc.name}'s AC under ${pc.preBuff}`, (await d.locator(".ac-pill").first().textContent()).replace("AC ", ""), pc.preBuffAc);
    }
    await shot(P[pc.player], `prep-${pc.classId}`);
  }
});

const monsters = async () => (await encounter()).entries.filter((x) => x.monster);
const living = async () => (await monsters()).filter((x) => x.monster.hpCurrent > 0);

async function generateFight(level, label) {
  await go(dm, "/battle");
  // A Horde party starts in Durotar; the second party in Elwynn Forest (then the zone for their level).
  const zoneSel = dm.locator(".encgen label", { hasText: "Zone" }).locator("select");
  const zones = await zoneSel.locator("option").allTextContents();
  const want = CAMPAIGN <= 3 ? "Durotar" : "Elwynn Forest"; // the starting zones cover levels 1-3
  await zoneSel.selectOption({ label: zones.find((z) => z.startsWith(want)) ?? zones[1] });
  const zone = await dm.locator(".encgen label", { hasText: "Zone" }).locator("select option:checked").textContent();
  await dm.locator(".encgen label", { hasText: "Party level" }).locator("input").fill(String(level));
  await dm.locator(".encgen label", { hasText: "Party size" }).locator("input").fill(String(PARTY.length));
  await dm.locator(".encgen button", { hasText: /Generate encounter|New encounter/ }).click();
  await dm.waitForSelector(".encgen button:has-text('Add to initiative')");
  const rating = (await dm.locator(".encgen").innerText()).match(/(Easy|Medium|Hard|Deadly) · [\d.]+ of [\d.]+/)?.[0] ?? "";
  await shot(dm, `encounter-${label}`);
  await dm.locator(".encgen button", { hasText: "Add to initiative" }).click();
  // Wait for all of them ("Added N monsters to the fight").
  const added = Number((await until(async () => (await dm.locator(".encgen").innerText()).match(/Added (\d+) monsters/)?.[1], 8000)) || 1);
  const ms = await until(async () => { const m = await monsters(); return m.length >= added && m; }, 8000) || await monsters();
  // New monsters wait on the GM layer: the DM reveals them as the fight starts.
  const reveal = dm.locator("button", { hasText: "Reveal all monsters" });
  check(`${label}: new monsters start hidden (GM layer), with a Reveal all button`, await until(() => reveal.isVisible(), 4000) && (await monsters()).every((m) => m.monster.hidden));
  await reveal.click();
  check(`${label}: Reveal all shows them to the players`, await until(async () => (await monsters()).every((m) => !m.monster.hidden), 6000));
  say(`${label}: the DM generates a fight in ${zone}, rated ${rating || "?"}: ${ms.length} monsters.`);
  check(`${label}: the monsters join the turn order`, ms.length > 0, ms.map((m) => `${m.name} (HP ${m.monster.hp}, AC ${m.monster.ac})`).join(", "));
  for (const m of ms) say(`${m.name}: level ${m.monster.level} ${m.monster.grade}, HP ${m.monster.hp}, AC ${m.monster.ac}, attacks ${m.monster.attacks.map((a) => `${a.name} +${a.bonus} ${a.damage}`).join("; ")}`);
  // Monsters on the map: placed by the app, then the DM sets them at the cave mouth.
  scene = await until(async () => { const s = (await vtt()).scenes[0]; return s.tokens.filter((t) => t.kind === "monster").length >= ms.length && s; }, 4000);
  if (!scene) {
    await go(dm, "/map");
    await dm.locator("button", { hasText: "Add ▾" }).click();
    await dm.locator(".menu button", { hasText: "The fight" }).click();
    scene = await until(async () => { const s = (await vtt()).scenes[0]; return s.tokens.filter((t) => t.kind === "monster").length >= ms.length && s; });
  }
  check(`${label}: monster tokens are on the map`, !!scene);
  const toks = scene.tokens.filter((t) => t.kind === "monster");
  for (const [i, t] of toks.entries()) await api("/vtt", dmTok, "POST", { op: "move", sceneId: scene.id, tokenId: t.id, x: 8 + (i % 4), y: 11 + Math.floor(i / 4) });
  scene = (await vtt()).scenes[0];
  return ms;
}

async function rollInitiatives(label) {
  for (const pc of PARTY) {
    const d = await drawer(pc);
    const p = P[pc.player];
    await d.locator("button", { hasText: "Roll initiative" }).click();
    const total = await rollDice(p);
    say(`${pc.name} rolls initiative: ${total}`);
    await until(async () => (await getChar(pc)).state.inCombat);
  }
  const e = await encounter();
  check(`${label}: everyone is in the turn order`, PARTY.every((pc) => e.entries.some((x) => x.characterId === chars[pc.player].id)));
  const inits = e.entries.map((x) => x.init);
  check(`${label}: the order runs from highest initiative down`, inits.every((v, i) => i === 0 || inits[i - 1] >= v), e.entries.map((x) => `${x.name} ${x.init}`).join(", "));
  say(`Turn order: ${e.entries.map((x) => `${x.name} ${x.init}`).join(", ")}`);
  const w = PARTY.find((pc) => pc.classId === "warrior");
  if (w) same(`${label}: ${w.name} gains 1 Rage for rolling initiative`, (await getChar(w)).state.resource, 1);
}

/** The DM puts damage on a monster from the Battle screen. */
async function damageMonster(m, amount) {
  if (dm.url().indexOf("#/battle") < 0) await go(dm, "/battle");
  await dm.locator("ol.order li", { hasText: m.name }).first().click();
  await dm.locator(".battle-main input[aria-label=Amount]").first().fill(String(amount));
  await dm.locator(".battle-main button.danger", { hasText: "Damage" }).first().click();
  const want = Math.max(0, m.monster.hpCurrent - amount);
  const now = await until(async () => { const x = (await encounter()).entries.find((y) => y.key === m.key); return x.monster.hpCurrent === want && x; });
  check(`${m.name} takes ${amount} (${m.monster.hpCurrent} → ${want} HP)`, !!now);
  if (want === 0) say(`${m.name} is down.`);
}

/** A player's attack window: roll to hit, the DM says hit or miss from the monster's AC, then damage. */
async function attackWindow(pc, m, opts = {}) {
  const p = P[pc.player];
  const box = dlg(p);
  await box.locator("button", { hasText: "Roll to hit" }).click();
  const total = Number(await box.locator(".total").textContent());
  const nat = Number(await box.locator(".die").first().textContent());
  const hit = nat !== 1 && (nat === 20 || total >= m.monster.ac);
  await box.locator("button", { hasText: hit ? "Hit" : "Miss" }).click();
  if (!hit) { await until(async () => !(await p.locator(".overlay .dialog").count()), 4000); say(`${pc.name}${opts.who ? `'s ${opts.who}` : ""} attacks ${m.name}: ${total} vs AC ${m.monster.ac}, miss.`); return { hit, dmg: 0 }; }
  // Wait for the hit to be saved: the window then asks for damage, or closes (an attack that deals none).
  await until(async () => (await box.locator("button", { hasText: "Roll damage" }).count()) > 0 || !(await p.locator(".overlay .dialog").count()), 4000);
  if (!(await box.locator("button", { hasText: "Roll damage" }).count())) { say(`${pc.name} hits ${m.name} (${total}).`); return { hit, dmg: 0 }; }
  let rider = "";
  if (opts.rider) {
    const chip = box.locator("button.chip", { hasText: opts.rider });
    if (await chip.count()) { await chip.click(); rider = opts.rider; }
  }
  const expr = (await box.locator(".expr").textContent()).trim();
  await box.locator("button", { hasText: "Roll damage" }).click();
  const dmg = Number(await box.locator(".total").textContent());
  await box.locator("button", { hasText: "Done" }).click();
  say(`${pc.name}${opts.who ? `'s ${opts.who}` : ""} hits ${m.name}: ${total}${nat === 20 ? " (natural 20)" : ""} vs AC ${m.monster.ac}, ${dmg} damage (${expr}${rider ? `, with ${rider}` : ""}).`);
  return { hit, dmg, rider, crit: nat === 20 };
}

const resOf = async (pc) => (await getChar(pc)).state.resource;
const turnStarts = {}; // player → { res, hp } at the end of their last turn, for start-of-turn checks

async function playerTurn(pc, round, label) {
  const p = P[pc.player];
  // Round 1 of the first fight: move up toward the cave on the map first (2 squares diagonally: 5 + 10 = 15 ft).
  if (round === 1 && label === "Fight 1" && (await getChar(pc)).state.hp > 0) {
    if (await p.locator(".drawer").count()) await p.locator(".drawer button[aria-label=Close]").first().click();
    await p.locator("button", { hasText: "Fit" }).first().click().catch(() => {});
    await wait(200);
    // On a phone the token can sit below the bottom of the screen: bring it into view before dragging it.
    await p.locator(".token", { hasText: pc.name }).first().scrollIntoViewIfNeeded().catch(() => {});
    await p.evaluate(() => window.scrollBy(0, 150)).catch(() => {});
    await wait(150);
    const s = (await vtt(tokens[pc.player])).scenes[0];
    const t = s.tokens.find((x) => x.characterId === chars[pc.player].id);
    const a = await at(p, s, t.x + 0.5, t.y + 0.5), b = await at(p, s, t.x + 2.5, t.y - 1.5);
    await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 8 }); await p.mouse.up();
    // On their turn in a fight, the move waits for the player to confirm it, showing what's left of their speed.
    const ask = await until(() => p.locator(".move-confirm").isVisible(), 3000);
    check(`${pc.name}: the map asks to confirm the move`, ask && /Move .* 15 ft\?/.test(await p.locator(".move-confirm").innerText()), ask ? (await p.locator(".move-confirm").innerText()).slice(0, 120) : "no prompt");
    if (ask) await p.locator(".move-confirm button", { hasText: /^Move$/ }).click();
    const moved = await until(async () => { const x = (await vtt(tokens[pc.player])).scenes[0].tokens.find((y) => y.id === t.id); return x.x === t.x + 2 && x.y === t.y - 2 && x; });
    check(`${pc.name} moves 2 squares diagonally on the map`, !!moved, moved ? "" : await shot(p, `move-fail-${pc.classId}`));
    const ft = await until(async () => (await p.locator(".token", { hasText: pc.name }).locator(".move-badge").first().textContent()) || false, 2000);
    same(`${pc.name}: the map counts 15 ft for two diagonal squares (5 + 10)`, String(ft).match(/(\d+) \//)?.[1], 15);
  }
  const d = await drawer(pc);
  let c = await getChar(pc);
  // Start of turn: Mana comes back (Spirit Regeneration), a Troll regenerates while Bloodied.
  const last = turnStarts[pc.player];
  if (last) {
    const sheetMax = Number((await d.locator(".bar.slim").first().textContent()).match(/\/ (\d+)/)?.[1]);
    if (/Energy/.test(pc.want.res)) same(`${label}: ${pc.name} regains 6 Energy at the start of the turn`, c.state.resource, Math.min(sheetMax, last.res + 6));
    if (/Mana/.test(pc.want.res)) {
      const spi = pc.spiMod ?? 1;
      const full = Math.max(1, spi);
      const want = last.spent ? (pc.classId === "shaman" || pc.classId === "priest" ? Math.max(1, Math.floor(full / 2)) : 0) : full;
      same(`${label}: ${pc.name}'s Mana at the start of the turn (${last.spent ? "spent Mana last turn" : "didn't spend Mana"})`, c.state.resource, Math.min(sheetMax, last.res + want));
    }
    // Troll Regeneration: the table log says so as the turn starts (allies may have healed them meanwhile).
    // Chapter 3: "if you are Bloodied but have at least 1 hit point" as the turn starts. Damage or healing since their
    // last turn counts, so judge by the HP the turn started with (now, less the 1 HP if they regenerated).
    const regenLine = pc.race === "Troll" ? c.state.log.find((l) => l.at >= last.at - 1000 && /regenerates 1 HP \(Troll Regeneration\)/.test(l.text)) : undefined;
    const startHp = c.state.hp - (regenLine ? 1 : 0);
    if (pc.race === "Troll" && startHp > 0 && startHp <= last.hpMax / 2) {
      // The character's own log since their last turn ended (the on-screen log keeps only recent lines, so counting it misleads).
      const line = regenLine;
      check(`${label}: ${pc.name} regenerates 1 HP at the start of the turn while Bloodied`, !!line, (c.state.log.slice(-4).map((l) => l.text).join(" | ")).slice(0, 200));
    }
  }
  if (c.state.hp <= 0) {
    await d.locator("button", { hasText: "Roll death save" }).click();
    const t = await rollDice(p);
    say(`${pc.name} is down and rolls a death save: ${t}.`);
    const cDown = await getChar(pc);
    await d.locator("button", { hasText: "End turn" }).click();
    turnStarts[pc.player] = { at: Date.now(), res: cDown.state.resource, spent: false, hp: cDown.state.hp, hpMax: (last?.hpMax ?? 0) };
    await wait(300);
    return;
  }
  const targets = await living();
  if (!targets.length) return;
  const m = targets[0];
  const before = await bars(pc, d);
  const resStart = c.state.resource;
  let spent = false;

  if (round === 1 && label === "Fight 1") {
    if (pc.totem) {
      const chip = d.locator(".boons", { has: d.locator("h4", { hasText: "Earth totem" }) }).locator("button.chip").first();
      if (await chip.count()) {
        const r0 = await resOf(pc);
        const name = (await chip.textContent()).trim();
        await chip.click();
        const r1 = await until(async () => { const r = await resOf(pc); return r !== r0 && r; }, 3000);
        check(`${pc.name} plants ${name} (costs Mana)`, r1 !== false, `${r0} → ${r1}`);
        say(`${pc.name} plants ${name}: Mana ${r0} → ${r1}.`);
        spent = true;
      }
    }
  }

  // A healer heals whoever is hurt (at half HP or less).
  if (pc.heal) {
    const party = await Promise.all(PARTY.map(async (x) => ({ x, c: await getChar(x) })));
    const hurt = party.filter(({ c: y }) => y.state.hp <= 0.5 * hpMaxOf[y.id]).sort((a, b) => a.c.state.hp - b.c.state.hp)[0];
    const healBtn = d.locator("ul.abilities li", { hasText: pc.heal }).first().locator("button", { hasText: "Cast on…" });
    if (hurt && (!(await healBtn.count()) || await healBtn.isDisabled())) say(`${pc.name} would heal ${hurt.x.name}, but can't cast ${pc.heal} (${(await bars(pc, d)).res}).`);
    else if (hurt) {
      const row = d.locator("ul.abilities li", { hasText: pc.heal }).first();
      const r0 = await resOf(pc);
      const hp0 = hurt.c.state.hp;
      await row.locator("button", { hasText: "Cast on…" }).click();
      await dlg(p).locator("button.target", { hasText: hurt.x.name }).click();
      await dlg(p).locator("button.primary", { hasText: "Cast" }).click();
      const healed = await rollDice(p);
      const after = await until(async () => { const y = await getChar(hurt.x); return y.state.hp !== hp0 && y; });
      check(`${pc.name}'s ${pc.heal} heals ${hurt.x.name} for ${healed}`, after && after.state.hp === Math.min(hpMaxOf[hurt.c.id], hp0 + healed), after ? `${hp0} → ${after.state.hp} (max ${hpMaxOf[hurt.c.id]})` : "no change");
      const r1 = await resOf(pc);
      say(`${pc.name} casts ${pc.heal} on ${hurt.x.name}: +${healed} HP (${hp0} → ${after?.state.hp}); Mana ${r0} → ${r1}.`);
      const hpEnd = (await getChar(pc)).state.hp;
      await d.locator("button", { hasText: "End turn" }).click();
      turnStarts[pc.player] = { at: Date.now(), res: r1, spent: r1 < resStart, hp: hpEnd, hpMax: before.hpMax };
      await wait(300);
      return;
    }
  }

  // Attack: a spell or technique if there's Mana for it, else the weapon.
  let done = false;
  for (const spell of (round === 1 && label === "Fight 1" ? pc.spells1 : label === "Fight 2" ? pc.spells3 : pc.spells1) ?? []) {
    const row = d.locator("ul.abilities li", { hasText: spell }).first();
    const btn = row.locator("button.primary", { hasText: /^(Cast|Attack)$/ });
    if (!(await btn.count()) || await btn.isDisabled()) continue;
    const r0 = await resOf(pc);
    await btn.click();
    if (!(await dlg(p).count())) continue;
    const res = await attackWindow(pc, m, {});
    const r1 = await resOf(pc);
    const costTag = (await row.locator(".tag").filter({ hasText: /\d+ (Mana|Energy|Rage)/ }).first().textContent().catch(() => "0 Mana")).trim();
    const cost = Number(costTag.match(/\d+/)?.[0] ?? 0);
    const kind = costTag.replace(/[\d+ ]/g, "");
    // Mana is spent hit or miss; a technique's Energy too (a Builder's combo point only on a hit).
    same(`${label}: ${pc.name}'s ${spell} costs ${cost} ${kind}${res.hit ? "" : " (a miss still costs it)"}`, r0 - r1, cost);
    if (res.dmg) await damageMonster(m, res.dmg);
    spent = true;
    done = true;
    break;
  }
  if (!done) {
    const w = d.locator(".attack", { hasText: pc.weapon }).first();
    await w.locator("button", { hasText: "Attack" }).click();
    const r0 = await resOf(pc);
    const res = await attackWindow(pc, m, { rider: pc.rider });
    if (pc.classId === "warrior") {
      const riderCost = res.rider ? 1 : 0;
      const r1 = await resOf(pc);
      same(`${label}: ${pc.name}'s Rage after a ${res.hit ? "hit" : "miss"}${res.rider ? ` with ${res.rider}` : ""}`, r1, Math.min(6, r0 + (res.hit ? 1 : 0)) - riderCost);
    }
    if (res.dmg) await damageMonster(m, res.dmg);
  }
  // A pet or demon attacks too.
  if (pc.pet || pc.demon) {
    const after = await living();
    const c2 = await getChar(pc);
    if (after.length && c2.state.companion) {
      const btn = d.locator(".companion button.primary, section button.primary.small").filter({ hasNotText: "Attack" }).first();
      if (await btn.count()) {
        const name = (await btn.textContent()).trim();
        await btn.click();
        if (await dlg(p).count()) {
          const r = await attackWindow(pc, after[0], { who: name });
          if (r.dmg) await damageMonster(after[0], r.dmg);
        }
      }
    }
  }
  // Read before ending the turn: the app gives Spirit Regeneration as the turn ends.
  const cEnd = await getChar(pc);
  await d.locator("button", { hasText: "End turn" }).click();
  turnStarts[pc.player] = { at: Date.now(), res: cEnd.state.resource, spent: cEnd.state.resource < resStart, hp: cEnd.state.hp, hpMax: before.hpMax };
  await wait(300);
}

const hpMaxOf = {};
async function monsterTurn(entry, label) {
  await go(dm, "/battle");
  if (entry.monster.hpCurrent <= 0) { await dm.locator("button", { hasText: "Next turn ▶" }).click(); return; }
  await dm.locator("ol.order li", { hasText: entry.name }).first().click();
  // Mostly the warrior (or whoever's in front); sometimes someone else.
  const alive = [];
  for (const pc of PARTY) { const c = await getChar(pc); if (c.state.hp > 0) alive.push({ pc, c }); }
  if (alive.length) {
    const tank = alive.find((x) => x.pc.role === "melee" || x.pc.role === "tank");
    const pick = tank && Math.random() < 0.6 ? tank : alive[Math.floor(Math.random() * alive.length)];
    await dm.locator(".battle-main .attack button", { hasText: "Attack" }).first().click();
    const box = dlg(dm);
    await box.locator("select").selectOption(pick.c.id);
    for (let n = 0; n < 4; n++) {
      if (!(await box.count())) break;
      await box.locator("button", { hasText: "Roll to hit" }).click();
      const total = Number(await box.locator(".total").textContent());
      if (await box.locator("button", { hasText: "Roll damage" }).count()) {
        const c0 = await getChar(pick.pc);
        await box.locator("button", { hasText: "Roll damage" }).click();
        const dmg = Number(await box.locator("strong.big").textContent());
        await box.locator("button.danger", { hasText: "Apply" }).click();
        const want = Math.max(0, c0.state.hp + (c0.state.tempHp ?? 0) - dmg);
        const c1 = await until(async () => { const c = await getChar(pick.pc); return c.state.hp + (c.state.tempHp ?? 0) !== c0.state.hp + (c0.state.tempHp ?? 0) && c; });
        check(`${label}: ${entry.name} hits ${pick.pc.name} for ${dmg}; it lands on their sheet`, c1 && Math.min(c1.state.hp + (c1.state.tempHp ?? 0), 999) === Math.max(0, want) || (c1 && c1.state.hp === 0), c1 ? `${c0.state.hp} → ${c1.state.hp}` : "no change");
        say(`${entry.name} hits ${pick.pc.name}: ${total} to hit, ${dmg} damage (${c0.state.hp} → ${c1?.state.hp} HP).`);
        if (pick.pc.classId === "warrior" && c1) same(`${label}: ${pick.pc.name} gains 1 Rage from being damaged`, c1.state.resource, Math.min(6, c0.state.resource + 1));
        if (c1 && c1.state.hp === 0) say(`${pick.pc.name} drops to 0 HP!`);
      } else {
        say(`${entry.name} attacks ${pick.pc.name}: ${total}, miss.`);
        await box.locator("button", { hasText: /Done|Next attack/ }).first().click().catch(() => {});
      }
      if (!(await box.locator("button", { hasText: "Roll to hit" }).count())) break;
    }
    if (await dlg(dm).count()) await dlg(dm).locator("button[aria-label=Close]").click().catch(() => {});
  }
  await dm.locator("button", { hasText: "Next turn ▶" }).click();
}

async function fight(label, maxRounds) {
  for (const pc of PARTY) hpMaxOf[chars[pc.player].id] = (await bars(pc, await drawer(pc))).hpMax;
  let guard = 0;
  for (;;) {
    const e = await encounter();
    if (!(await living()).length) { say(`All the monsters are down in round ${e.round}.`); break; }
    if (e.round > maxRounds || ++guard > 60) { say(`The DM calls it after round ${e.round - 1}; the rest flee.`); break; }
    const now = e.entries[e.turn];
    const turn0 = `${e.round}:${e.turn}`;
    if (now.characterId) {
      const pc = PARTY.find((x) => chars[x.player].id === now.characterId);
      await playerTurn(pc, e.round, label);
    } else await monsterTurn(now, label);
    if (!(await until(async () => { const x = await encounter(); return `${x.round}:${x.turn}` !== turn0; }, 4000))) {
      check(`${label}: the turn moves on after ${now.name}`, false);
      await go(dm, "/battle");
      await dm.locator("button", { hasText: "Next turn ▶" }).click();
    }
    if (e.round === 1 && e.turn === 0) await shot(dm, `${label}-round1`.replace(" ", ""));
  }
  // Players see monsters as Bloodied or Down, never their HP.
  const pv = (await api("/encounter", tokens[PARTY[0].player])).encounter;
  check(`${label}: players never get monster HP`, pv.entries.every((x) => !x.monster));
  const dead = pv.entries.filter((x) => x.status === "down").length;
  check(`${label}: players see the fallen monsters as Down`, dead === (await monsters()).filter((m) => m.monster.hpCurrent <= 0).length, `${dead} down`);
  await shot(P[PARTY[0].player], `${label}-end`.replace(" ", ""));
  await shot(dm, `${label}-dm-end`.replace(" ", ""));
}

let fight1 = [];
await part("Fight 1 (level 1)", async () => {
  fight1 = await generateFight(1, "Fight 1");
  await rollInitiatives("Fight 1");
  await fight("Fight 1", 6);
});
if (STOP === "fight") await finish();

// ================================================================= loot and gear
/** After a fight, the DM clears the fallen monsters' tokens off the map. */
async function clearDead() {
  await go(dm, "/map");
  await dm.locator("button", { hasText: "Add ▾" }).click();
  const clear = dm.locator(".menu button", { hasText: /^Clear \d+ monster token/ });
  if (await clear.count()) {
    const label = await clear.textContent();
    await clear.click();
    check(`the DM clears the fallen monsters off the map (${label.match(/\d+/)[0]})`, await until(async () => !(await vtt()).scenes[0].tokens.some((t) => t.kind === "monster")));
  } else await dm.locator("button", { hasText: "Add ▾" }).click();
}

await part("Loot", async () => {
  await go(dm, "/battle");
  await dm.locator("button", { hasText: "End fight" }).click();
  await dm.waitForSelector(".dialog.loot");
  for (const pc of PARTY) check(`${pc.name} leaves combat`, await until(async () => !(await getChar(pc)).state.inCombat));
  const w = PARTY.find((pc) => pc.classId === "warrior");
  if (w) same(`${w.name}'s Rage drops to 0 when combat ends`, (await getChar(w)).state.resource, 0);
  const loot = dm.locator(".dialog.loot");
  // One extra piece for each player from the quick-add buttons, so everyone gets something to wear.
  await loot.locator("summary", { hasText: "Add an item" }).click();
  for (const pc of PARTY) await loot.locator("button", { hasText: /^Uncommon$/ }).first().click();
  const rows = loot.locator("select[aria-label^='Who gets']");
  const n = await rows.count();
  const items = [];
  for (let i = 0; i < n; i++) {
    const pc = PARTY[i % PARTY.length];
    await rows.nth(i).selectOption(chars[pc.player].id);
    const label = (await rows.nth(i).getAttribute("aria-label")).replace("Who gets ", "");
    items.push({ pc, name: label });
  }
  const coins = Number(await loot.locator("input[aria-label='Coins in copper']").inputValue());
  await shot(dm, "loot");
  const money0 = Object.fromEntries(await Promise.all(PARTY.map(async (pc) => [pc.player, (await getChar(pc)).money])));
  await loot.locator("button.primary.big", { hasText: "Give out" }).click();
  await until(async () => (await loot.innerText()).includes("Handed out"));
  await loot.locator("button[aria-label=Close]").click();
  say(`The loot: ${items.map((x) => `${x.name} → ${x.pc.name}`).join("; ")}; ${coins}c in coins.`);
  for (const it of items) check(`${it.pc.name} gets the ${it.name}`, await until(async () => (await getChar(it.pc)).inventory.some((i) => i.name === it.name)));
  const gained = (await Promise.all(PARTY.map(async (pc) => (await getChar(pc)).money - money0[pc.player]))).reduce((a, b) => a + b, 0);
  check("the coins are split between the party (within a copper or two of rounding)", Math.abs(gained - coins) <= PARTY.length, `${gained}c of ${coins}c`);
  globalThis.lootItems = items;
  await clearDead();
});

await part("Equipping the new gear", async () => {
  for (const it of globalThis.lootItems ?? []) {
    const pc = it.pc;
    const p = P[pc.player];
    const c0 = await getChar(pc);
    const item = c0.inventory.find((i) => i.name === it.name);
    if (!item?.loot?.slot) { say(`${it.name} isn't something to wear (${item?.loot ? "no slot" : "not gear"}).`); continue; }
    if (["mainHand", "offHand", "ranged"].includes(item.loot.slot)) { say(`${pc.name} keeps the ${it.name} in their bags to sell (they stick with their own weapon).`); continue; }
    await go(p, `/c/${c0.id}/sheet`);
    const scores0 = await p.locator(".scores, .ability-scores").first().innerText().catch(() => "");
    const ac0 = Number((await p.locator("text=/Armor Class \\d+/").first().textContent()).match(/\d+/)[0]);
    await go(p, `/c/${c0.id}/inventory`);
    const slot = p.locator(`.slot.filled[aria-label^="${it.name}"]`).first();
    await slot.click();
    const btn = p.locator(".item-panel button", { hasText: /^(Wear|Equip)$/ }).first();
    if (!(await btn.count())) { check(`${pc.name} can put on the ${it.name}`, false, await p.locator(".item-panel").innerText().catch(() => "no panel")); continue; }
    await btn.click();
    const c1 = await until(async () => { const c = await getChar(pc); return JSON.stringify(c.equipment) !== JSON.stringify(c0.equipment) && c; });
    check(`${pc.name} puts on the ${it.name} (${item.loot.slot})`, !!c1);
    await go(p, `/c/${c0.id}/sheet`);
    const ac1 = Number((await p.locator("text=/Armor Class \\d+/").first().textContent()).match(/\d+/)[0]);
    const scoreText = Object.entries(item.loot.scores ?? {}).map(([k, v]) => `+${v} ${k}`).join(", ");
    say(`${pc.name} wears ${it.name} (${item.loot.quality} ${item.loot.slot}${scoreText ? `, ${scoreText}` : ""}${item.loot.armor ? `, armor +${item.loot.armor}` : ""}): AC ${ac0} → ${ac1}.`);
    if (item.loot.armor) same(`${pc.name}'s AC goes up by the item's armor`, ac1 - ac0, item.loot.armor);
    for (const [ab, v] of Object.entries(item.loot.scores ?? {})) {
      const name = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" }[ab];
      const before = Number(scores0.match(new RegExp(`${name}\\s+[+-]\\d+\\s+(\\d+)`))?.[1]);
      const after = Number((await p.locator(".scores, .ability-scores").first().innerText().catch(() => "")).match(new RegExp(`${name}\\s+[+-]\\d+\\s+(\\d+)`))?.[1]);
      if (before && after) same(`${pc.name}'s ${name} goes up by ${v} from the ${it.name}`, after - before, Math.min(v, 20 - before));
    }
    if (ac1 < ac0) {
      // Worse armor than what they had: back to the old one (it went into the bags).
      const oldName = (await getChar(pc)).inventory.find((i) => i.ref === `armor:${c0.equipment.armor}`)?.name;
      say(`${it.name} is worse than ${pc.name}'s ${oldName} (AC ${ac0} → ${ac1}), so they swap back.`);
      await go(p, `/c/${c0.id}/inventory`);
      await p.locator(`.slot.filled[aria-label^="${oldName}"]`).first().click();
      await p.locator(".item-panel button", { hasText: /^(Wear|Equip)$/ }).first().click();
      const back = await until(async () => (await getChar(pc)).equipment.armor === c0.equipment.armor);
      check(`${pc.name} puts the ${oldName} back on`, !!back);
      await go(p, `/c/${c0.id}/sheet`);
      same(`${pc.name}'s AC is back`, Number((await p.locator("text=/Armor Class \\d+/").first().textContent()).match(/\d+/)[0]), ac0);
    }
    await shot(p, `equip-${pc.classId}`);
  }
});

await part("Shopping for new gear", async () => {
  // The DM hands out 10 gold from a quest reward, split between the party, through the loot window.
  await go(dm, "/battle");
  await dm.locator("button", { hasText: /^Loot$/ }).click();
  const loot = dm.locator(".dialog.loot");
  await loot.locator("input[aria-label='Coins in copper']").fill("100000");
  const money0 = Object.fromEntries(await Promise.all(PARTY.map(async (pc) => [pc.player, (await getChar(pc)).money])));
  await loot.locator("button.primary.big", { hasText: "Give out" }).click();
  await until(async () => (await loot.innerText()).includes("Handed out"));
  await loot.locator("button[aria-label=Close]").click();
  for (const pc of PARTY) {
    const got = await until(async () => { const m = (await getChar(pc)).money - money0[pc.player]; return m > 0 && m; });
    same(`${pc.name} gets a share of the 10 gold reward`, got, Math.floor(100000 / PARTY.length));
  }
  // Three shops open in town: an armorer, arcane goods and a general store.
  await go(dm, "/shops");
  check("a new campaign starts with no shops (the DM makes them)", (await api("/shops", dmTok)).shops.length === 0);
  for (const [kind, name] of [["armorer", "Armorer"], ["arcane", "Arcane goods"], ["general", "General goods"]]) {
    await dm.locator("select[aria-label='Kind of shop']").selectOption(kind);
    await dm.locator("button", { hasText: "+ New shop" }).click();
    await dm.waitForSelector(`.shop-card:has-text("${name}")`);
    await dm.locator(".shop-card", { hasText: name }).locator("button", { hasText: /^Open$/ }).click();
    await until(async () => (await api("/shops", tokens[PARTY[0].player])).shops.some((x) => x.name === name));
  }
  check("three shops are open", await until(async () => (await api("/shops", tokens[PARTY[0].player])).shops.length === 3));
  for (const pc of PARTY) check(`${pc.name} sees the shops open`, await until(async () => (await P[pc.player].locator(".shop-banner").count()) > 0));
  await shot(dm, "shops");
  for (const pc of PARTY) {
    const p = P[pc.player];
    // Pick the shop on the Inventory tab, search for the item, and find its row.
    const buyRow = async (name, shopName) => {
      await go(p, `/c/${chars[pc.player].id}/inventory`);
      const pick = p.locator("select[aria-label=Shop]");
      if (await pick.count()) await pick.selectOption({ label: shopName });
      await p.locator("input[aria-label='Search the shop']").fill(name);
      return p.locator("table.shop tr", { hasText: name }).filter({ has: p.locator("button", { hasText: "Buy" }) }).first();
    };
    // Everyone stocks up on a torch.
    let c0 = await getChar(pc);
    let row = await buyRow("Torch", "General goods");
    await row.locator("button", { hasText: "Buy" }).click();
    let c1 = await until(async () => { const c = await getChar(pc); return c.money !== c0.money && c; });
    same(`${pc.name} buys a torch for 1c`, c1 ? c0.money - c1.money : "none", 1);
    // And an upgrade.
    if (!pc.buy) continue;
    c0 = await getChar(pc);
    row = await buyRow(pc.buy.item, /wand/i.test(pc.buy.item) ? "Arcane goods" : "Armorer");
    if (!(await row.count())) { check(`${pc.name} finds a ${pc.buy.item} in the shops`, false); continue; }
    await shot(p, `shop-${pc.classId}`);
    await row.locator("button", { hasText: "Buy" }).click();
    c1 = await until(async () => { const c = await getChar(pc); return c.money !== c0.money && c; });
    same(`${pc.name} buys a ${pc.buy.item} for its Chapter 6 price`, c1 ? c0.money - c1.money : "none", pc.buy.price);
    const item = c1?.inventory.find((i) => i.name === pc.buy.item);
    if (!item) { check(`${pc.name} has the ${pc.buy.item} in their bags`, false); continue; }
    await go(p, `/c/${c0.id}/inventory`);
    await p.locator(`.slot.filled[aria-label^="${pc.buy.item}"]`).first().click();
    await p.locator(".item-panel button", { hasText: /^(Wear|Equip)$/ }).first().click();
    const c2 = await until(async () => { const c = await getChar(pc); return JSON.stringify(c.equipment) !== JSON.stringify(c1.equipment) && c; });
    check(`${pc.name} puts on the ${pc.buy.item}`, !!c2);
    await go(p, `/c/${c0.id}/combat`);
    if (pc.buy.armor) {
      // Chapter 6: the armor's base + Agility (up to its cap) + shield or Quickness, with Agility from their gear now.
      await go(p, `/c/${c0.id}/sheet`);
      const agi = Number((await p.locator("main, .app").first().innerText()).match(/Agility\s+([+-]\d+)\s+\d+/)?.[1]);
      const a = pc.buy.armor;
      // A shield (+2, more if it's a magic one from the loot) counts too, whether they started with it or found it.
      const shield = c2?.equipment.shield ? 2 + (c2.equipment.worn?.shield?.loot?.ac ?? 0) : 0;
      const want = a.base + Math.min(agi, a.cap) + a.extra + shield;
      await go(p, `/c/${c0.id}/combat`);
      same(`${pc.name}'s AC in the ${pc.buy.item} (${a.base} + Agility ${Math.min(agi, a.cap)}${a.extra ? ` + ${a.extra}` : ""}${shield ? ` + shield ${shield}` : ""})`, (await p.locator(".ac-pill").first().textContent()).replace("AC ", ""), want);
    }
    if (pc.buy.attack) check(`${pc.name}'s wand now deals ${pc.buy.attack}`, (await p.locator(".attack", { hasText: pc.buy.item }).innerText()).includes(pc.buy.attack), await p.locator(".card", { hasText: "Weapon attacks" }).innerText());
    say(`${pc.name} buys and puts on a ${pc.buy.item} (${pc.buy.price / 100}s).`);
  }
  for (const pc of PARTY) {
    await go(P[pc.player], `/c/${chars[pc.player].id}/inventory`);
    await shot(P[pc.player], `bags-${pc.classId}`, { fullPage: true });
  }
  await go(dm, "/shops");
  for (let i = 0; i < 3; i++) await dm.locator(".shop-card button", { hasText: "Close" }).first().click().catch(() => {});
});

// ================================================================= leveling up
async function levelUp(pc, to) {
  const p = P[pc.player];
  const c0 = await getChar(pc);
  await go(p, `/c/${c0.id}/combat`);
  await p.locator("button", { hasText: /^Level up/ }).click();
  const box = dlg(p);
  const gains = (await box.innerText()).replace(/\s+/g, " ");
  await box.locator("button", { hasText: /^Take \d+$/ }).click();
  await box.locator("button.primary.big", { hasText: "level" }).click();
  await until(async () => (await getChar(pc)).level === to);
  if (await dlg(p).count()) await dlg(p).locator("button", { hasText: "Done" }).click().catch(() => {});
  say(`${pc.name} reaches level ${to}: ${gains.slice(gains.indexOf("What you gain"), gains.indexOf("What you gain") + 220)}`);
  // A talent point in this campaign's tree.
  const tree = specOf(pc);
  await go(p, `/c/${c0.id}/talents`);
  await p.locator("nav.tabs").last().locator("a", { hasText: new RegExp(`^${tree}`) }).click();
  const add = p.locator("button[aria-label^='Add a rank of']:enabled").first();
  const tname = (await add.getAttribute("aria-label")).replace("Add a rank of ", "");
  await add.click();
  await p.locator("button.primary", { hasText: "Learn talents" }).click();
  const c1 = await until(async () => { const c = await getChar(pc); return Object.values(c.talents ?? {}).reduce((a, b) => a + b, 0) === to - 1 && c; });
  check(`${pc.name} learns ${tname} (${tree})`, !!c1, JSON.stringify(c1?.talents ?? {}));
  const text = (await p.locator(".talents").first().innerText().catch(() => "")).replace(/\s+/g, " ");
  say(`${pc.name} takes ${tname} in ${tree}.`);
  return { tname, text };
}

await part("Leveling up to 3, with talents in one spec", async () => {
  for (const to of [2, 3]) {
    await go(dm, "/");
    await dm.locator("button", { hasText: "Grant a level (everyone)" }).click();
    for (const pc of PARTY) await until(async () => ((await getChar(pc)).pendingLevels ?? 0) > 0);
    for (const pc of PARTY) await levelUp(pc, to);
  }
  for (const pc of PARTY) {
    const p = P[pc.player];
    await go(p, `/c/${chars[pc.player].id}/combat`);
    const b = await bars(pc, p);
    // The Imp's Blood Pact is still out for a warlock.
    const pact = pc.demon ? 3 : 0;
    // Gear with Stamina adds its modifier change once per level.
    await go(p, `/c/${chars[pc.player].id}/sheet`);
    const staNow = Number((await p.locator("main, .app").first().innerText()).match(/Stamina\s+([+-]\d+)\s+\d+/)?.[1]);
    const gearSta = (staNow - (pc.staMod ?? staNow)) * 3;
    same(`${pc.name}: level 3 HP (average each level${gearSta ? `, +${gearSta} from Stamina on their gear` : ""})`, b.hpMax, pc.want.hp3 + pact + gearSta);
    // Gear with the Mana ability (Spirit or Intellect) adds its modifier change to the maximum.
    let want3 = pc.want.res3;
    if (pc.manaAb) {
      const sheetText = await (async () => { await go(p, `/c/${chars[pc.player].id}/sheet`); return (await p.locator("main, .app").first().innerText()); })();
      const name = { spi: "Spirit", int: "Intellect" }[pc.manaAb[0]];
      const modNow = Number(sheetText.match(new RegExp(`${name}\\s+([+-]\\d+)\\s+\\d+`))?.[1]);
      const n0 = Number(pc.want.res3.match(/\d+/)[0]) + (modNow - pc.manaAb[1]);
      want3 = pc.want.res3.replace(/\d+/, String(n0));
    }
    check(`${pc.name}: level 3 ${pc.want.res3.split(" ").pop()} maximum${want3 !== pc.want.res3 ? " (with gear)" : ""}`, b.res.endsWith(want3), `app ${b.res}, rules …${want3}`);
    await go(p, `/c/${chars[pc.player].id}/sheet`);
    writeFileSync(join(outDir, `sheet-${pc.classId}-L3.txt`), (await p.locator("main, .app").first().innerText()));
    await go(p, `/c/${chars[pc.player].id}/talents`);
    await shot(p, `talents-${pc.classId}`);
  }
  await api("/party/rest", dmTok, "POST", { kind: "long" });
});

await part("Fight 2 (level 3)", async () => {
  for (const pc of PARTY) { await go(P[pc.player], "/map"); await P[pc.player].waitForSelector(".board"); delete turnStarts[pc.player]; }
  await generateFight(3, "Fight 2");
  await rollInitiatives("Fight 2");
  await fight("Fight 2", 5);
  await go(dm, "/battle");
  await dm.locator("button", { hasText: "End fight" }).click();
  if (await until(async () => (await dm.locator(".dialog.loot").count()) > 0, 3000)) await dm.locator(".dialog.loot button[aria-label=Close]").click();
  await clearDead();
});

// ================================================================= downtime and renown
const HOME_CITY = { Human: "Stormwind", Dwarf: "Ironforge", "Night Elf": "Darnassus", Gnome: "Gnomeregan Exiles", Orc: "Orgrimmar", Undead: "Undercity", Tauren: "Thunder Bluff", Troll: "Darkspear Trolls" };
const ORDER = { Druid: "Cenarion Circle", Shaman: "Earthen Ring", Mage: "Kirin Tor" };
await part("Downtime and renown", async () => {
  await go(dm, "/");
  await dm.locator("button", { hasText: "Downtime (everyone)" }).click(); // the prompt is answered with its default, 5
  for (const pc of PARTY) same(`${pc.name} gets 5 downtime days`, await until(async () => (await getChar(pc)).downtime?.days) || 0, 5);
  for (const pc of PARTY) {
    const p = P[pc.player];
    const id = chars[pc.player].id;
    await go(p, `/c/${id}/downtime`);
    await p.waitForSelector("table.renown");
    // Chapter 8: Honored (8) with your own race's city; your class's order Friendly (3).
    const home = p.locator("table.renown tr", { hasText: HOME_CITY[pc.race] });
    check(`${pc.name} starts Honored (8) with ${HOME_CITY[pc.race]}`, (await home.innerText()).replace(/\s+/g, " ").includes("Honored 8"), await home.innerText());
    if (ORDER[pc.cls]) {
      const ord = p.locator("table.renown tr", { hasText: ORDER[pc.cls] });
      check(`${pc.name} starts Friendly (3) with the ${ORDER[pc.cls]}`, (await ord.innerText()).replace(/\s+/g, " ").includes("Friendly 3"), await ord.innerText());
    }
    await shot(p, `downtime-${pc.classId}`, { fullPage: true });
    const doIt = async (name, setup) => {
      const card = p.locator(".activity", { has: p.locator(".activity-head strong", { hasText: new RegExp(`^${name}$`) }) });
      await card.locator(".activity-head").click();
      if (setup) await setup(card);
      const c0 = await getChar(pc);
      const btn = card.locator("button.primary");
      const rolls = /^Roll/.test(await btn.innerText());
      await btn.click();
      if (rolls) await rollDice(p);
      const c1 = await until(async () => { const c = await getChar(pc); return (c.downtime?.log.length ?? 0) > (c0.downtime?.log.length ?? 0) && c; });
      if (!c1) { check(`${pc.name}: ${name} is done`, false, (await p.locator("p.error").first().textContent().catch(() => "")) || "nothing happened"); return null; }
      const e = c1.downtime.log.at(-1);
      say(`${pc.name}, downtime: ${name}${e.roll ? ` (${e.roll.total} vs DC ${e.roll.dc}: ${e.roll.band})` : ""}. ${e.text}`);
      return { c0, c1, e };
    };
    // Work for pay (Chapter 5): 0, 2c, 5c or 10c × level by result.
    let r = await doIt("Work for pay");
    if (r) {
      same(`${pc.name}: a day's work spends 1 day`, r.c0.downtime.days - r.c1.downtime.days, 1);
      same(`${pc.name}: wages for a ${r.e.roll.band}`, r.c1.money - r.c0.money, { setback: 0, failure: 2, success: 5, great: 10 }[r.e.roll.band] * 3);
    }
    // Errands for a faction: 1 mark on a success, 2 on a great one.
    const faction = "Argent Dawn";
    r = await doIt("Earn reputation", (card) => card.locator("select[aria-label=Faction]").selectOption(faction));
    if (r) {
      same(`${pc.name}: errands take 2 days`, r.c0.downtime.days - r.c1.downtime.days, 2);
      same(`${pc.name}: renown with the ${faction} for a ${r.e.roll.band}`, (r.c1.renown?.["argent-dawn"] ?? 0) - (r.c0.renown?.["argent-dawn"] ?? 0), { setback: 0, failure: 0, success: 1, great: 2 }[r.e.roll.band]);
    }
    // Something for their class.
    if (pc.pet) {
      r = await doIt("Train your pet", (card) => card.locator("select[aria-label=Trick]").selectOption("dash"));
      if (r) check(`${pc.name}'s pet learns Dash on a success (DC 12)`, ["success", "great"].includes(r.e.roll.band) ? r.c1.downtime.petTricks?.includes("dash") : !r.c1.downtime.petTricks?.includes("dash"), r.e.roll.band);
    } else if (["Priest", "Paladin", "Shaman", "Druid"].includes(pc.cls)) {
      r = await doIt("Commune");
      if (r) check(`${pc.name}: communing on a great success Blesses them`, (r.e.roll.band === "great") === r.c1.state.buffs.some((b) => b.name === "Blessed"), r.e.roll.band);
    } else {
      r = await doIt("Stay at an inn");
      if (r) check(`${pc.name} is Rested after a night at the inn`, r.c1.state.buffs.some((b) => b.name === "Rested"));
    }
  }
  // The DM awards a mark for a quest: the score and standing update for the player.
  const pc = PARTY[0];
  await go(dm, `/c/${chars[pc.player].id}/downtime`);
  const row = dm.locator("table.renown tr", { hasText: HOME_CITY[pc.race] });
  const before = (await getChar(pc)).renown?.[Object.keys((await getChar(pc)).renown ?? {}).find((k) => k) ?? ""] ;
  await row.locator("button[aria-label^=Raise]").click();
  check(`the DM awards ${pc.name} a mark with ${HOME_CITY[pc.race]} (8 → 9)`, await until(async () => (await P[pc.player].locator("table.renown tr", { hasText: HOME_CITY[pc.race] }).innerText()).replace(/\s+/g, " ").includes("Honored 9")));
  await shot(P[pc.player], "downtime-after", { fullPage: true });
});

// ================================================================= handouts and NPCs
await part("Handouts and an NPC", async () => {
  await dm.locator("button[aria-label=Handouts]").click();
  await dm.locator(".wide-dialog button", { hasText: "+ New handout" }).click();
  await dm.locator(".handout-editor input").first().fill("A bloodstained map");
  await dm.locator(".handout-editor textarea").first().fill("Scrawled in charcoal: the Razormane hoard lies past the third bend, under the fallen tree.");
  await dm.locator(".handout-editor textarea").nth(1).fill("True: 40 silver and a quest item.");
  await dm.locator(".handout-editor button", { hasText: "Save and show" }).click();
  // The DM sees it pop up too, with their private notes: close it.
  if (await until(async () => (await dm.locator(".handout h3", { hasText: "A bloodstained map" }).count()) > 0, 3000)) {
    check("the DM's copy shows their private notes", (await dm.locator(".handout").innerText()).includes("40 silver"));
    await dm.locator(".handout button[aria-label=Close]").click();
  }
  for (const pc of PARTY) check(`${pc.name} sees the handout pop up`, await until(async () => (await P[pc.player].locator(".handout h3", { hasText: "A bloodstained map" }).count()) === 1));
  check("players never see the DM's notes", !(await P[PARTY[0].player].locator(".handout").innerText()).includes("40 silver"));
  await shot(P[PARTY[0].player], "handout");
  const first = P[PARTY[0].player];
  await first.locator(".handout textarea").fill("The third bend... the one with the wolf skulls?");
  await first.locator(".handout button[aria-label=Close]").click();
  for (const pc of PARTY.slice(1)) await P[pc.player].locator(".handout button[aria-label=Close]").click().catch(() => {});
  // An NPC with a portrait, then Talking now.
  await dm.locator(".wide-dialog .seg button", { hasText: "People" }).click();
  await dm.locator(".wide-dialog button", { hasText: "+ New NPC" }).click();
  const png = join(campaignDir, "npc.png");
  writeFileSync(png, Buffer.from(await dm.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#6b3a1a"; g.fillRect(0, 0, 200, 200); g.fillStyle = "#e8c07a"; g.beginPath(); g.arc(100, 90, 50, 0, 7); g.fill(); return c.toDataURL("image/png").split(",")[1]; }), "base64"));
  await dm.locator(".handout-editor input").first().fill("Grizzled Kargath");
  await dm.locator(".handout-editor input").nth(1).fill("Razor Hill quartermaster");
  await dm.locator(".handout-editor textarea").first().fill("An old grunt with one tusk. Pays for quilboar tusks.");
  await dm.setInputFiles(".handout-editor input[type=file]", png);
  await dm.waitForSelector(".handout-editor .handout-thumb");
  await dm.locator(".handout-editor button", { hasText: "Save for later" }).click();
  await dm.locator(".handout-list li", { hasText: "Grizzled Kargath" }).locator("button", { hasText: "Talking now" }).click();
  for (const pc of PARTY) check(`${pc.name} sees who they're talking to`, await until(async () => (await P[pc.player].locator(".talking", { hasText: "Grizzled Kargath" }).count()) === 1));
  await shot(P[PARTY[1].player], "npc-talking");
  await dm.locator(".wide-dialog button[aria-label=Close]").click().catch(() => {});
  await dm.locator(".talking button", { hasText: "End" }).click();
  const p0 = P[PARTY[0].player];
  await go(p0, `/c/${chars[PARTY[0].player].id}/combat`);
  await p0.locator("button[aria-label=Handouts]").click();
  check(`${PARTY[0].name}'s player still has the handout and their note`, await until(async () => (await p0.locator(".handout-list li", { hasText: "A bloodstained map" }).locator(".muted", { hasText: "✎" }).count()) === 1));
  await p0.locator(".wide-dialog .seg button", { hasText: "People" }).click();
  check("…and Kargath in their People list", (await p0.locator(".handout-list li", { hasText: "Grizzled Kargath" }).count()) === 1);
  await shot(p0, "people");
});

await finish();

// ================================================================= end
async function finish() {
  section = "Browser";
  check("no script errors in any browser", errors.length === 0, errors.slice(0, 3).join(" | "));
  const failed = results.filter((r) => !r.ok);
  const party = PARTY.map((pc) => ({ name: pc.name, race: pc.race, cls: pc.cls, spec: specOf(pc), player: pc.player }));
  writeFileSync(join(outDir, "results.json"), JSON.stringify({ campaign: CAMPAIGN, party, results, log, errors, shots: shotList }, null, 2));
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed.`);
  for (const f of failed) console.log(`  FAIL ${f.section} › ${f.name}${f.detail ? ` (${f.detail})` : ""}`);
  await browser.close();
  await stopServer();
  rmSync(finalDir, { recursive: true, force: true });
  cpSync(outDir, finalDir, { recursive: true });
  rmSync(outDir, { recursive: true, force: true });
  if (!process.env.KEEP) rmSync(campaignDir, { recursive: true, force: true });
  process.exit(0);
}
