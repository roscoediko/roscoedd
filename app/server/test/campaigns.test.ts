// Separate campaigns, and loading a planned campaign (The Defias Brotherhood) chapter by chapter.
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadGameData } from "@azeroth/rules";
import { createApp } from "../src/api";
import { Store } from "../src/store";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../../data");
const read = (p: string) => JSON.parse(readFileSync(join(dataDir, p), "utf8"));
const data = loadGameData({
  rules: read("rules.json"), races: read("races.json"), backgrounds: read("backgrounds.json"), items: read("items.json"), bestiary: read("bestiary.json"),
  classIndex: read("classes/index.json"), classes: ["warrior", "rogue", "priest", "mage", "paladin"].map((c) => read(`classes/${c}.json`)),
});

let server: Server;
let base = "";
const dir = mkdtempSync(join(tmpdir(), "azeroth-campaigns-"));

beforeAll(async () => {
  const app = createApp(new Store(dir), data, join(dir, "no-web"));
  server = createServer(app.handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
  await call("/register", undefined, "POST", { name: "Dm", pin: "1234" });
  await call("/register", undefined, "POST", { name: "Ana", pin: "5678" });
  await call("/register", undefined, "POST", { name: "Bo", pin: "0000" });
});
afterAll(() => server.close());

async function call(path: string, token?: string, method = "GET", body?: unknown) {
  const res = await fetch(base + "/api" + path, {
    method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

const hero = {
  name: "Garr", race: "orc", classId: "warrior", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 },
  equipment: { armor: "plate" }, money: 999999, kit: "a", weapon: "battleaxe", state: { hp: 999 },
};

describe("campaigns", () => {
  it("separate campaigns keep their own characters; logins are shared", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const main = (await call("/characters", ana, "POST", { ...hero, name: "Old Hero" })).json.character;
    expect((await call("/campaigns", ana, "POST", { name: "Test game" })).status).toBe(403);
    const made = (await call("/campaigns", dm, "POST", { name: "Test game" })).json;
    expect((await call("/campaigns", ana)).json.active).toBe(made.id);
    expect((await call("/characters", ana)).json.characters).toEqual([]); // a fresh world, same login
    const fresh = (await call("/characters", ana, "POST", { ...hero, name: "New Hero" })).json.character;
    await call("/campaigns/main/activate", dm, "POST", {});
    expect((await call("/characters", ana)).json.characters.map((c: any) => c.name)).toEqual(["Old Hero"]);
    await call(`/campaigns/${made.id}/activate`, dm, "POST", {});
    expect((await call("/characters", ana)).json.characters.map((c: any) => c.id)).toEqual([fresh.id]);
    expect(main.id).not.toBe(fresh.id);
  });

  it("a planned campaign loads everything hidden; starting a chapter posts its quests and opens its shops", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const list = (await call("/campaigns", dm)).json;
    expect(list.plans.map((p: any) => p.id)).toContain("defias-brotherhood");
    await call("/campaigns", dm, "POST", { plan: "defias-brotherhood" });
    const c = (await call("/campaigns", dm)).json;
    expect(c.plan.title).toBe("The Defias Brotherhood");
    expect(c.plan.chapters.map((x: any) => x.id)).toEqual(["northshire", "goldshire", "stormwind", "westfall", "deadmines"]);
    expect(c.plan.started).toEqual([]);
    expect((await call("/campaigns", ana)).json.plan).toBeUndefined(); // the plan is the DM's
    // NPC cards and handouts are there for the DM, hidden from players until shown.
    const ho = (await call("/handouts", dm)).json.handouts;
    expect(ho.filter((h: any) => h.kind === "npc").length).toBeGreaterThanOrEqual(15);
    expect(ho.find((h: any) => h.title === "Clerk Ambrin Coyle").dmNotes).toMatch(/Brotherhood's man/);
    expect((await call("/handouts", ana)).json.handouts).toEqual([]);
    // Quests wait as drafts; fights are saved encounters with the bosses' treasure.
    const qs = (await call("/quests", dm)).json.quests;
    expect(qs.length).toBeGreaterThan(60);
    expect(qs.every((q: any) => q.status === "draft")).toBe(true);
    expect((await call("/quests", ana)).json.quests).toEqual([]);
    const pre = (await call("/premades", dm)).json.premades;
    const van = pre.find((p: any) => /VanCleef/.test(p.name));
    expect(van.groups[0].def.drops.map((d: any) => d.name)).toContain("VanCleef's Blade");
    expect((await call("/shops", dm)).json.shops.every((s: any) => !s.openFor)).toBe(true);
    // Chapter 1 begins.
    const r = (await call("/campaign/chapters/northshire/start", dm, "POST", {})).json;
    expect(r.quests).toBe(7);
    const seen = (await call("/quests", ana)).json.quests.map((q: any) => q.title);
    expect(seen).toEqual(expect.arrayContaining(["Teeth in the Treeline", "Watchers in the Vines", "The Road to Goldshire"]));
    expect(seen).not.toContain("Trouble at Fargodeep"); // chapter 2
    const shops = (await call("/shops", ana)).json.shops.map((s: any) => s.name);
    expect(shops).toEqual(["Northshire Abbey Stores", "Godric's Armory"]);
    expect((await call("/campaigns", dm)).json.plan.started).toEqual(["northshire"]);
    // The story chain: the Road to Goldshire waits for Watchers in the Vines.
    const road = (await call("/quests", dm)).json.quests.find((q: any) => q.title === "The Road to Goldshire");
    const vines = (await call("/quests", dm)).json.quests.find((q: any) => q.title === "Watchers in the Vines");
    expect(road.requires).toBe(vines.id);
    // Handouts with a painted picture carry it.
    const vmap = (await call("/handouts", dm)).json.handouts.find((h: any) => h.title === "The Vineyard Map");
    expect(vmap.image).toMatch(/^[a-f0-9]+\.webp$/);
    // Each fight with a painted map is a saved setup: the map, its monsters hidden, where the party comes in.
    const setups = (await call("/vtt/setups", dm)).json.setups;
    const vermin = setups.find((x: any) => /Vineyard vermin/.test(x.name));
    expect(vermin).toBeTruthy();
    expect(vermin.monsters).toBeGreaterThanOrEqual(3);
    // Starting it: the map opens, every monster joins the turn order with one linked token on the GM layer.
    const started = (await call("/vtt", dm, "POST", { op: "startSetup", setupId: vermin.id, activate: true })).json;
    const v = (await call("/vtt", dm)).json.vtt;
    const scene = v.scenes.find((x: any) => x.id === started.scene.id);
    const enc = (await call("/encounter", dm)).json.encounter;
    const monsters = enc.entries.filter((x: any) => x.monster);
    expect(monsters.length).toBe(vermin.monsters);
    for (const m of monsters) {
      const toks = scene.tokens.filter((t: any) => t.entryKey === m.key);
      expect(toks.length, m.name).toBe(1);
      expect(toks[0].layer).toBe("gm");
      expect(toks[0].image, m.name).toMatch(/^art:monsters\//); // the painted token
    }
    expect((await call("/vtt", ana)).json.vtt.scenes[0].tokens.some((t: any) => t.kind === "monster")).toBe(false); // hidden from players
    // Taking one out of the turn order takes its token off the map.
    await call("/encounter", dm, "POST", { op: "remove", key: monsters[0].key });
    const after = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === started.scene.id);
    expect(after.tokens.some((t: any) => t.entryKey === monsters[0].key)).toBe(false);
  });
  it("the Burning Blade imports the same way: Horde quests hidden, Valley shops, painted maps, handouts and villain tokens", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    await call("/campaigns", dm, "POST", { plan: "burning-blade" });
    const c = (await call("/campaigns", dm)).json;
    expect(c.plan.title).toBe("The Burning Blade");
    expect(c.plan.chapters.length).toBe(5);
    const qs = (await call("/quests", dm)).json.quests;
    expect(qs.length).toBeGreaterThan(60);
    expect(qs.every((q: any) => q.status === "draft")).toBe(true);
    expect((await call("/quests", ana)).json.quests).toEqual([]);
    const ho = (await call("/handouts", dm)).json.handouts;
    const papers = ho.filter((h: any) => h.kind !== "npc");
    expect(papers.length).toBe(7);
    expect(papers.every((h: any) => /^[a-f0-9]+\.webp$/.test(h.image ?? "")), papers.map((h: any) => h.title).join()).toBe(true);
    const setups = (await call("/vtt/setups", dm)).json.setups;
    expect(setups.length).toBe(20); // every fight has a painted map
    const finale = setups.find((x: any) => /Zharvok/.test(x.name));
    const started = (await call("/vtt", dm, "POST", { op: "startSetup", setupId: finale.id, activate: true })).json;
    const scene = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === started.scene.id);
    const boss = scene.tokens.find((t: any) => /Zharvok/.test(t.name ?? ""));
    expect(boss?.image).toMatch(/^art:burning-blade\/zharvok-emberhand/);
    expect(scene.tokens.filter((t: any) => t.kind === "monster").every((t: any) => t.layer === "gm" && t.image)).toBe(true);
    const r = (await call(`/campaign/chapters/${c.plan.chapters[0].id}/start`, dm, "POST", {})).json;
    expect(r.quests).toBeGreaterThan(0);
    expect((await call("/shops", ana)).json.shops.length).toBeGreaterThanOrEqual(2);
  });
  it("the DM's prep page: tonight's chapter with its fights (and their maps), people, handouts, shops, quests and read-aloud", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    expect((await call("/prep", ana)).status).toBe(403);
    await call("/campaigns", dm, "POST", { plan: "burning-blade" });
    let p = (await call("/prep", dm)).json;
    expect(p.plan.title).toBe("The Burning Blade");
    expect(p.chapters.length).toBe(5);
    expect(p.current).toBe(p.chapters[0].id); // nothing started: chapter 1
    const c1 = p.chapters[0];
    expect(c1.readAloud.length).toBeGreaterThan(40);
    expect(c1.fights.length).toBeGreaterThan(1);
    expect(c1.fights.every((f: any) => f.premadeId && f.setupId && f.readAloud && f.foes)).toBe(true); // every fight has a painted map
    expect(c1.npcs.length).toBeGreaterThan(0);
    expect(c1.shops.every((s: any) => !s.open)).toBe(true);
    expect(c1.quests.every((q: any) => q.status === "draft")).toBe(true);
    // Starting the second chapter makes it tonight's.
    await call(`/campaign/chapters/${p.chapters[1].id}/start`, dm, "POST", {});
    p = (await call("/prep", dm)).json;
    expect(p.current).toBe(p.chapters[1].id);
    expect(p.chapters[1].shops.every((s: any) => s.open)).toBe(true);
    // A campaign of the DM's own: everything prepared, in one list.
    await call("/campaigns", dm, "POST", { name: "Homebrew" });
    const g = (await call("/prep", dm)).json;
    expect(g.plan).toBeNull();
    expect(g.general).toMatchObject({ fights: [], npcs: [], shops: [] });
  });
  for (const [id, title, bossName, bossArt] of [
    ["shadow-in-the-court", "The Shadow in the Court", "Onyxia", "art:shadow-in-the-court/onyxia"],
    ["council-in-the-shadow", "The Council in the Shadow", "Xalvereth", "art:council-in-the-shadow/xalvereth-the-veiled"],
  ] as const) it(`${title} (levels 10-20) imports: hidden drafts, painted handouts, every fight on its map, the villain's token`, async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    await call("/campaigns", dm, "POST", { plan: id });
    const c = (await call("/campaigns", dm)).json;
    expect(c.plan.title).toBe(title);
    const qs = (await call("/quests", dm)).json.quests;
    expect(qs.length).toBeGreaterThan(25);
    expect(qs.every((q: any) => q.status === "draft")).toBe(true);
    expect((await call("/quests", ana)).json.quests).toEqual([]);
    const papers = (await call("/handouts", dm)).json.handouts.filter((h: any) => h.kind !== "npc");
    expect(papers.length).toBeGreaterThan(5);
    expect(papers.every((h: any) => /^[a-f0-9]+\.webp$/.test(h.image ?? "")), papers.map((h: any) => h.title).join()).toBe(true);
    const fights = c.plan.chapters.reduce((t: number, ch: any) => t + ch.fights.length, 0);
    const setups = (await call("/vtt/setups", dm)).json.setups;
    expect(setups.length).toBe(fights); // every fight has its painted map
    const finale = setups.find((x: any) => new RegExp(bossName).test(JSON.stringify(x.name)) ) ?? setups.at(-1);
    const started = (await call("/vtt", dm, "POST", { op: "startSetup", setupId: finale.id, activate: true })).json;
    const scene = (await call("/vtt", dm)).json.vtt.scenes.find((x: any) => x.id === started.scene.id);
    const monsters = scene.tokens.filter((t: any) => t.kind === "monster");
    expect(monsters.length).toBeGreaterThan(0);
    expect(monsters.every((t: any) => t.layer === "gm" && t.image)).toBe(true);
    expect(monsters.some((t: any) => String(t.image).startsWith(bossArt)), monsters.map((t: any) => `${t.name}:${t.image}`).join(" ")).toBe(true);
    await call("/encounter", dm, "POST", { op: "end" });
    const r = (await call(`/campaign/chapters/${c.plan.chapters[0].id}/start`, dm, "POST", {})).json;
    expect(r.quests).toBeGreaterThan(3);
    expect((await call("/shops", ana)).json.shops.length).toBeGreaterThanOrEqual(2);
  }, 30_000); // a whole campaign imported: slower on a busy machine
});
