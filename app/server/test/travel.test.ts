// Getting around and reputation rewards through the app: faction shops (discounts, no trade below Neutral, the
// quartermaster by standing), the stable (riding, mounts), where the party is, flights and the Hearthstone.
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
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
const dir = mkdtempSync(join(tmpdir(), "azeroth-travel-"));
let store: Store;
let dm = "", ana = "", bo = "";

beforeAll(async () => {
  store = new Store(dir);
  const app = createApp(store, data, join(dir, "no-web"));
  server = createServer(app.handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
  dm = (await call("/register", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
  ana = (await call("/register", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
  bo = (await call("/register", undefined, "POST", { name: "Bo", pin: "0000" })).json.token;
});
afterAll(() => server.close());

async function call(path: string, token?: string, method = "GET", body?: unknown) {
  const res = await fetch(base + "/api" + path, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}
async function download(path: string, token: string) {
  const res = await fetch(base + "/api" + path, { headers: { authorization: `Bearer ${token}` } });
  return { status: res.status, type: res.headers.get("content-type"), name: res.headers.get("content-disposition"), buf: Buffer.from(await res.arrayBuffer()) };
}
async function restore(buf: Buffer | null, token: string, from?: string) {
  const res = await fetch(base + "/api/backup/restore" + (from ? `?from=${from}` : ""), { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/zip" }, body: buf ?? undefined });
  return { status: res.status, json: await res.json() };
}
const hero = (name: string, race = "orc") => ({
  name, race, classId: "warrior", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 }, kit: "a",
});

const act = async (tok: string, id: string, a: any) => call(`/characters/${id}/action`, tok, "POST", a);
const setChar = async (id: string, patch: any) => { const c = store.getCharacter(id)!; store.saveCharacter({ ...c, ...patch }); };
async function shop(kind: string, faction?: string) {
  const s = (await call("/shops", dm, "POST", { kind })).json.shop;
  if (faction) await call("/shops", dm, "POST", { id: s.id, faction });
  await call(`/shops/${s.id}/open`, dm, "POST", { to: "all" });
  return (await call("/shops", ana)).json.shops.find((x: any) => x.id === s.id);
}

describe("reputation rewards and travel in the app", () => {
  let garr: any, tauren: any;
  beforeAll(async () => {
    garr = (await call("/characters", ana, "POST", hero("Garr"))).json.character;
    tauren = (await call("/characters", bo, "POST", hero("Moo", "tauren"))).json.character;
  });

  it("a faction's merchants give Honored heroes 10% off; others pay list", async () => {
    const s = await shop("general", "orgrimmar");
    const w = s.wares.find((x: any) => x.price >= 100);
    await setChar(garr.id, { money: 100000 });
    await setChar(tauren.id, { money: 100000 });
    const r1 = await act(ana, garr.id, { type: "buy", ref: w.ref, qty: 1, shopId: s.id }); // orcs start Honored with Orgrimmar
    expect(r1.status, r1.json.error).toBe(200);
    expect(r1.json.character.money).toBe(100000 - Math.round(w.price * 0.9));
    const r2 = await act(bo, tauren.id, { type: "buy", ref: w.ref, qty: 1, shopId: s.id }); // tauren: Friendly
    expect(r2.json.character.money).toBe(100000 - w.price);
  });

  it("below Neutral a faction won't trade at all", async () => {
    const s = await shop("general", "stormwind");
    const r = await act(ana, garr.id, { type: "buy", ref: s.wares[0].ref, qty: 1, shopId: s.id });
    expect(r.status).toBe(409);
    expect(r.json.error).toMatch(/Stormwind won't trade with you \(Hostile\)/);
  });

  it("the quartermaster sells each piece at its standing", async () => {
    const s = await shop("quartermaster", "orgrimmar");
    expect(s.wares.map((w: any) => w.standing)).toEqual(["Friendly", "Honored", "Revered", "Exalted"]);
    const honored = s.wares.find((w: any) => w.standing === "Honored");
    const revered = s.wares.find((w: any) => w.standing === "Revered");
    await setChar(garr.id, { money: 10_000_000 });
    const ok = await act(ana, garr.id, { type: "buy", ref: honored.ref, qty: 1, shopId: s.id });
    expect(ok.status, ok.json.error).toBe(200);
    const got = ok.json.character.inventory.find((i: any) => i.name === honored.name);
    expect(got.loot.quality).toBe("rare");
    expect(Object.keys(got.loot.scores ?? {}).length + (got.loot.ac ?? 0)).toBeGreaterThan(0);
    const no = await act(ana, garr.id, { type: "buy", ref: revered.ref, qty: 1, shopId: s.id });
    expect(no.json.error).toMatch(/Needs Revered with Orgrimmar/);
  });

  it("the stable: riding at 14th, then your race's mount; mounted you move 60 ft and a hit knocks you off", async () => {
    const s = await shop("stable");
    await setChar(garr.id, { level: 14, money: 40 * 10000 });
    expect((await act(ana, garr.id, { type: "buy", ref: "mount:timber-wolf", qty: 1, shopId: s.id })).json.error).toMatch(/Apprentice Riding/);
    expect((await act(ana, garr.id, { type: "buy", ref: "ride:1", qty: 1, shopId: s.id })).status).toBe(200);
    const w = await act(ana, garr.id, { type: "buy", ref: "mount:timber-wolf", qty: 1, shopId: s.id });
    expect(w.status, w.json.error).toBe(200);
    expect(w.json.character.money).toBe(10 * 10000);
    expect((await act(ana, garr.id, { type: "buy", ref: "mount:brown-kodo", qty: 1, shopId: s.id })).json.error).toMatch(/Exalted with Thunder Bluff/);
    const m = await act(ana, garr.id, { type: "mount" });
    expect(m.json.character.state.mounted).toBe("timber-wolf");
    const hit = await act(ana, garr.id, { type: "damage", amount: 3 });
    expect(hit.json.character.state.mounted).toBeUndefined();
    expect(hit.json.message).toMatch(/knocked from their Timber Wolf \(took damage\)/);
  });

  it("the DM says where the party is: everyone learns that flight master; the party flies and pays", async () => {
    await call("/party/roster", dm, "POST", { ids: [garr.id, tauren.id] });
    expect((await act(ana, garr.id, { type: "fly", to: "crossroads" })).json.error).toMatch(/hasn't said which town/);
    expect((await call("/party/location", ana, "POST", { pointId: "orgrimmar" })).status).toBe(403);
    await call("/party/location", dm, "POST", { pointId: "crossroads" });
    const flights = async (id: string, tok: string) => (await call(`/characters/${id}`, tok)).json.character.travel?.flights ?? [];
    expect(await flights(garr.id, ana)).toContain("crossroads");
    expect(await flights(tauren.id, bo)).toContain("crossroads");
    await call("/party/location", dm, "POST", { pointId: "orgrimmar" });
    // The tauren has never been to Orgrimmar's flight master before now (it's learned on arrival), so both can fly.
    await setChar(garr.id, { money: 1000 });
    await setChar(tauren.id, { money: 1000 });
    const f = await call("/party/fly", dm, "POST", { to: "crossroads" });
    expect(f.status, f.json.error).toBe(200);
    expect(f.json.flown).toBe(2);
    expect((await call("/settings", ana)).json.location).toBe("crossroads");
    expect((await call(`/characters/${garr.id}`, ana)).json.character.money).toBe(1000 - 19);
    // A player flies on their own from where the party is.
    const solo = await act(ana, garr.id, { type: "fly", to: "orgrimmar" });
    expect(solo.json.message).toMatch(/flies from The Crossroads to Orgrimmar/);
  });

  it("the Hearthstone binds where the party is, and works once per long rest", async () => {
    const b = await act(bo, tauren.id, { type: "bindHearth" });
    expect(b.json.message).toMatch(/bound to the inn at The Crossroads/);
    expect((await act(bo, tauren.id, { type: "useHearth" })).json.message).toMatch(/returns to the inn at The Crossroads/);
    expect((await act(bo, tauren.id, { type: "useHearth" })).json.error).toMatch(/cooling down/);
    await act(bo, tauren.id, { type: "longRest" });
    expect((await act(bo, tauren.id, { type: "useHearth" })).status).toBe(200);
  });

  it("spending Mana on anything (a paladin's Seal here) knocks a mounted hero off, whichever route it came through", async () => {
    const pal = (await call("/characters", bo, "POST", { ...hero("Brightmane", "human"), classId: "paladin" })).json.character;
    const full = store.getCharacter(pal.id)!;
    store.saveCharacter({ ...full, level: 14, travel: { riding: 1, mounts: ["brown-horse"] }, state: { ...full.state, mounted: "brown-horse", resource: 30 } });
    const r = await act(bo, pal.id, { type: "seal", id: "righteousness" });
    expect(r.status, r.json.error).toBe(200);
    expect(r.json.character.state.resource).toBeLessThan(30); // it cost Mana…
    expect(r.json.character.state.mounted).toBeUndefined(); // …so they're off the horse
  });

  it("players can't hand themselves travel by editing their sheet", async () => {
    const c = (await call(`/characters/${garr.id}`, ana)).json.character;
    await call(`/characters/${garr.id}`, ana, "PUT", { ...c, travel: { riding: 2, mounts: ["swift-timber-wolf"], flights: ["gadgetzan"] } });
    const after = (await call(`/characters/${garr.id}`, ana)).json.character;
    expect(after.travel.riding).toBe(1);
    expect(after.travel.mounts).toEqual(["timber-wolf"]);
  });
});
