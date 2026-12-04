// Damaged save files, campaign switches, and requests that are still arriving while something else changes.
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request, type Server } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadGameData, MAX_INVENTORY } from "@azeroth/rules";
import { createApp } from "../src/api";
import { Store } from "../src/store";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../../data");
const read = (p: string) => JSON.parse(readFileSync(join(dataDir, p), "utf8"));
const data = loadGameData({
  rules: read("rules.json"), races: read("races.json"), backgrounds: read("backgrounds.json"), items: read("items.json"), bestiary: read("bestiary.json"),
  classIndex: read("classes/index.json"), classes: ["warrior", "rogue", "priest"].map((c) => read(`classes/${c}.json`)),
});

const hero = {
  name: "Garr", race: "orc", classId: "warrior", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 },
  equipment: { armor: "plate" }, kit: "a", weapon: "battleaxe",
};

/** A folder with one saved character in it (made through a real Store, then the Store is dropped). */
function campaignWithHero() {
  const dir = mkdtempSync(join(tmpdir(), "azeroth-robust-"));
  const s = new Store(dir);
  const { account } = s.register("Dm", "1234");
  const c = { id: "abc123", owner: account.id, name: "Keeper", race: "orc", classId: "warrior", level: 1, background: data.backgrounds[0].id,
    baseScores: hero.baseScores, racialIncreases: {}, asi: [], skills: [], equipment: {}, money: 5, inventory: [], state: { hp: 10, buffs: [] } } as any;
  s.saveCharacter(c);
  return { dir, s, c };
}
const truncate = (f: string) => { const t = readFileSync(f, "utf8"); writeFileSync(f, t.slice(0, Math.floor(t.length / 2))); };
const corrupted = (dir: string, name: string) => readdirSync(dir).filter((f) => f.startsWith(`${name}.corrupt-`));

describe("damaged save files", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});

  it("a truncated character sheet is set aside; the server still starts with everyone else", () => {
    const { dir, s, c } = campaignWithHero();
    s.saveCharacter({ ...c, id: "def456", name: "Broken" });
    truncate(join(dir, "characters", "def456.json"));
    const again = new Store(dir);
    expect(again.characterList().map((x) => x.name)).toEqual(["Keeper"]);
    expect(corrupted(join(dir, "characters"), "def456.json")).toEqual(["def456.json.corrupt-1"]);
    expect(existsSync(join(dir, "characters", "def456.json"))).toBe(false); // nothing loads (or saves over) it
  });

  it("a truncated accounts file doesn't stop the server; it is kept aside", () => {
    const { dir } = campaignWithHero();
    truncate(join(dir, "accounts.json"));
    expect(() => new Store(dir)).not.toThrow();
    expect(corrupted(dir, "accounts.json")).toHaveLength(1);
  });

  it("damaged quests, maps and fights are moved aside, not saved over as empty", () => {
    const { dir } = campaignWithHero();
    const s = new Store(dir);
    s.saveQuests([{ id: "q1", title: "Kobolds" } as any]);
    s.saveVtt({ scenes: [{ id: "s1", name: "Mine" }] } as any);
    for (const f of ["quests.json", "vtt.json"]) truncate(join(dir, f));
    const again = new Store(dir);
    expect(again.getQuests()).toEqual([]);
    expect(again.getVtt().scenes).toEqual([]);
    again.saveQuests([{ id: "q2", title: "New" } as any]);
    // The damaged originals are still there to fix by hand.
    expect(readFileSync(join(dir, "quests.json.corrupt-1"), "utf8")).toContain("\"q1\"");
    expect(readFileSync(join(dir, "vtt.json.corrupt-1"), "utf8")).toMatch(/"scenes"/);
  });

  it("a damaged shops.json doesn't turn into a Trading post open to everyone", () => {
    const { dir, s } = campaignWithHero();
    s.saveShops([{ id: "own", name: "Ogg's Smithy" } as any]);
    truncate(join(dir, "shops.json"));
    createApp(new Store(dir), data, join(dir, "no-web"));
    expect(JSON.parse(readFileSync(join(dir, "shops.json"), "utf8"))).toEqual([]);
    expect(readFileSync(join(dir, "shops.json.corrupt-1"), "utf8")).toContain("\"own\"");
    // And on the next start it stays that way (no shops), rather than seeding one.
    createApp(new Store(dir), data, join(dir, "no-web"));
    expect(JSON.parse(readFileSync(join(dir, "shops.json"), "utf8"))).toEqual([]);
  });

  it("a damaged campaigns.json is rebuilt from the campaign folders, so a new campaign doesn't hide the others", () => {
    const { dir, s } = campaignWithHero();
    const second = s.createCampaign("Second");
    s.switchTo(second);
    truncate(join(dir, "campaigns.json"));
    const again = new Store(dir);
    expect(again.campaigns().list.map((x) => x.id)).toEqual(["main", second]);
    again.createCampaign("Third");
    expect(new Store(dir).campaigns().list.map((x) => x.id)).toContain(second);
    expect(() => again.switchTo(second)).not.toThrow();
    expect(corrupted(dir, "campaigns.json")).toHaveLength(1);
  });

  it("switching to a campaign with a damaged sheet works, and the server restarts on it", () => {
    const { dir, s, c } = campaignWithHero();
    const second = s.createCampaign("Second");
    s.switchTo(second);
    truncate(join(dir, "characters", `${c.id}.json`));
    s.switchTo("main");
    expect(s.activeCampaign().id).toBe("main");
    expect(() => new Store(dir)).not.toThrow();
  });

  it("a campaign that can't be loaded leaves the table where it was", () => {
    const { dir, s } = campaignWithHero();
    const second = s.createCampaign("Second");
    // Its characters folder is a file: loading it fails.
    const charDir = join(dir, "campaigns", second, "characters");
    rmSync(charDir, { recursive: true });
    writeFileSync(charDir, "oops");
    expect(() => s.switchTo(second)).toThrow();
    expect(s.activeCampaign().id).toBe("main");
    expect(s.characterList().map((x) => x.name)).toEqual(["Keeper"]);
    expect(new Store(dir).activeCampaign().id).toBe("main");
  });

  it("a big inventory isn't cut to 200 on restart", () => {
    const { dir, s, c } = campaignWithHero();
    s.saveCharacter({ ...c, inventory: Array.from({ length: 270 }, (_, i) => ({ uid: `u${i}`, name: `Trophy ${i}`, qty: 1 })) });
    expect(new Store(dir).getCharacter(c.id)!.inventory).toHaveLength(270);
  });
});

// ----- over HTTP
let server: Server;
let base = "";
let store: Store;
const dir = mkdtempSync(join(tmpdir(), "azeroth-robust-http-"));
let dm = "", ana = "";

beforeAll(async () => {
  store = new Store(dir);
  const app = createApp(store, data, join(dir, "no-web"));
  server = createServer(app.handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
  dm = (await call("/register", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
  ana = (await call("/register", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
});
afterAll(() => server.close());

async function call(path: string, token?: string, method = "GET", body?: unknown) {
  const res = await fetch(base + "/api" + path, {
    method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

/** A request on bad Wi-Fi: the headers arrive at once, the body only when `finish` is called. */
async function slow(path: string, token: string, body: unknown) {
  const text = JSON.stringify(body);
  const req = request(base + "/api" + path, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-length": Buffer.byteLength(text) } });
  const answer = new Promise<{ status: number; json: any }>((res, rej) => {
    req.on("response", (r) => { let d = ""; r.on("data", (x) => (d += x)); r.on("end", () => res({ status: r.statusCode!, json: JSON.parse(d) })); });
    req.on("error", rej);
  });
  req.write(text.slice(0, 3));
  await new Promise((r) => setTimeout(r, 50)); // the server has the request and is waiting for the rest
  return { finish: () => { req.end(text.slice(3)); return answer; } };
}

describe("campaign switches", () => {
  it("map undo doesn't reach into the previous campaign", async () => {
    const scene = (await call("/vtt", dm, "POST", { op: "createScene", name: "Main campaign map", cols: 10, rows: 10 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "updateScene", sceneId: scene, name: "Main-only secret map" });
    expect((await call("/vtt/undo", dm)).json.next).not.toBeNull();
    const made = (await call("/campaigns", dm, "POST", { name: "Second" })).json.id;
    expect((await call("/vtt/undo", dm)).json.next).toBeNull();
    expect((await call("/vtt", dm, "POST", { op: "undo" })).status).toBe(409);
    expect((await call("/vtt", dm)).json.vtt.scenes).toEqual([]);
    await call("/campaigns/main/activate", dm, "POST", {});
    expect((await call("/vtt/undo", dm)).json.next).toBeNull(); // nor from the other one back into Main
    expect(made).toBeTruthy();
  });

  it("music and the NPC being talked to stop on a switch", async () => {
    store.playing = { id: "x", name: "Tavern", file: "abc.mp3", volume: 1, startedAt: 1 };
    store.talking = "someone";
    const made = (await call("/campaigns", dm, "POST", { name: "Quiet" })).json.id;
    expect((await call("/sounds", ana)).json.playing).toBeNull();
    expect(store.talking).toBeNull();
    store.playing = { id: "y", name: "Battle", file: "def.mp3", volume: 1, startedAt: 1 };
    await call("/campaigns/main/activate", dm, "POST", {});
    expect((await call("/sounds", ana)).json.playing).toBeNull();
    expect(made).toBeTruthy();
  });
});

describe("requests still arriving", () => {
  it("a slow player action doesn't undo the DM's loot", async () => {
    const id = (await call("/characters", ana, "POST", { ...hero, name: "Slowpoke" })).json.character.id;
    const before = (await call(`/characters/${id}`, ana)).json.character.money;
    const act = await slow(`/characters/${id}/action`, ana, { type: "economy" });
    expect((await call("/loot/give", dm, "POST", { coins: [{ characterId: id, amount: 500 }] })).status).toBe(200);
    expect((await act.finish()).status).toBe(200);
    expect((await call(`/characters/${id}`, ana)).json.character.money).toBe(before + 500);
  });

  it("a slow action doesn't bring back a character the DM just deleted", async () => {
    const id = (await call("/characters", ana, "POST", { ...hero, name: "Doomed" })).json.character.id;
    const act = await slow(`/characters/${id}/action`, ana, { type: "damage", amount: 1 });
    expect((await call(`/characters/${id}`, dm, "DELETE")).status).toBe(200);
    expect((await act.finish()).status).toBe(404);
    expect((await call("/characters", dm)).json.characters.map((c: any) => c.name)).not.toContain("Doomed");
    expect(existsSync(join(dir, "characters", `${id}.json`))).toBe(false);
  });

  it("a slow action doesn't copy its character into the campaign the DM switched to", async () => {
    const id = (await call("/characters", ana, "POST", { ...hero, name: "MainHero" })).json.character.id;
    const act = await slow(`/characters/${id}/action`, ana, { type: "damage", amount: 3 });
    const other = (await call("/campaigns", dm, "POST", { name: "Other" })).json.id;
    expect((await act.finish()).status).toBe(404);
    expect((await call("/characters", dm)).json.characters).toEqual([]);
    expect(existsSync(join(dir, "campaigns", other, "characters", `${id}.json`))).toBe(false);
    await call("/campaigns/main/activate", dm, "POST", {});
  });

  it("loot past the stack limit is refused, not cut later", async () => {
    const id = (await call("/characters", ana, "POST", { ...hero, name: "Packrat" })).json.character.id;
    const c = store.getCharacter(id)!;
    store.saveCharacter({ ...c, inventory: Array.from({ length: MAX_INVENTORY }, (_, i) => ({ uid: `u${i}`, name: `Trophy ${i}`, qty: 1 })) });
    const r = await call("/loot/give", dm, "POST", { items: [{ characterId: id, item: { name: "One too many", qty: 1 } }, { characterId: id, item: { name: "Trophy 3", qty: 1 } }] });
    expect(r.json.error).toMatch(/Packrat/);
    const inv = store.getCharacter(id)!.inventory;
    expect(inv).toHaveLength(MAX_INVENTORY);
    expect(inv.find((x) => x.name === "Trophy 3")!.qty).toBe(2); // stacking onto what you have still works
  });
});
