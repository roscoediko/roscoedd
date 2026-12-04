// Need / Greed / Pass: the DM puts an item up, players choose for their own heroes, the app rolls and hands it over.
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer, request as httpRequest, type Server } from "node:http";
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
const dir = mkdtempSync(join(tmpdir(), "azeroth-rolls-"));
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
const hero = (name: string) => ({
  name, race: "orc", classId: "warrior", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 }, kit: "a",
});

describe("Need / Greed / Pass", () => {
  let garr: any, vex: any;
  const bracers = { name: "Bracers of the Ox", qty: 1, loot: { quality: "uncommon", slot: "hands", value: 800, text: "+1 Strength." } };
  beforeAll(async () => {
    garr = (await call("/characters", ana, "POST", hero("Garr"))).json.character;
    vex = (await call("/characters", bo, "POST", hero("Vex"))).json.character;
  });
  const bags = async (id: string, tok: string) => (await call(`/characters/${id}`, tok)).json.character.inventory.map((i: any) => i.name);

  it("only the DM puts loot up for rolls; players choose only for their own heroes", async () => {
    expect((await call("/loot/rolls", ana, "POST", { item: bracers })).status).toBe(403);
    const r = (await call("/loot/rolls", dm, "POST", { item: bracers })).json.roll;
    expect(r.heroes.map((h: any) => h.name).sort()).toEqual(["Garr", "Vex"]);
    expect((await call("/loot/rolls", bo)).json.rolls.map((x: any) => x.id)).toContain(r.id); // players see open rolls
    expect((await call(`/loot/rolls/${r.id}`, ana, "POST", { characterId: vex.id, choice: "need" })).status).toBe(403);
    expect((await call(`/loot/rolls/${r.id}`, ana, "POST", { characterId: garr.id, choice: "maybe" })).status).toBe(400);
    await call(`/loot/rolls/${r.id}/finish`, dm, "POST", {}); // tidy up
  });

  it("when everyone has chosen, it rolls: Need beats Greed and the item lands in the winner's bags", async () => {
    const r = (await call("/loot/rolls", dm, "POST", { item: bracers, characterIds: [garr.id, vex.id] })).json.roll;
    const first = (await call(`/loot/rolls/${r.id}`, ana, "POST", { characterId: garr.id, choice: "greed" })).json.roll;
    expect(first.result).toBeUndefined(); // still waiting for Vex
    const done = (await call(`/loot/rolls/${r.id}`, bo, "POST", { characterId: vex.id, choice: "need" })).json.roll;
    expect(done.result.winner).toBe(vex.id);
    expect(done.result.rolls[0]).toMatchObject({ name: "Vex", choice: "need" });
    expect(await bags(vex.id, bo)).toContain("Bracers of the Ox");
    expect(await bags(garr.id, ana)).not.toContain("Bracers of the Ox");
    expect((await call("/loot/rolls", dm)).json.rolls.some((x: any) => x.id === r.id)).toBe(false);
    expect((await call(`/loot/rolls/${r.id}`, ana, "POST", { characterId: garr.id, choice: "need" })).status).toBe(404);
  });

  it("choices that were still arriving when the roll finished don't roll it again (no duplicate items)", async () => {
    const r = (await call("/loot/rolls", dm, "POST", { item: { name: "Dupe Gem", qty: 1 }, characterIds: [garr.id] })).json.roll;
    // Three requests start, their bodies held back (headers sent, body not yet)…
    const held = [0, 1, 2].map(() => {
      const body = JSON.stringify({ characterId: garr.id, choice: "need" });
      const req = httpRequest(`${base}/api/loot/rolls/${r.id}`, { method: "POST", headers: { authorization: `Bearer ${ana}`, "content-type": "application/json", "content-length": Buffer.byteLength(body) } });
      const done = new Promise<number>((res) => req.on("response", (x) => { x.resume(); res(x.statusCode ?? 0); }));
      req.flushHeaders();
      return { release: () => req.end(body), done };
    });
    await new Promise((res) => setTimeout(res, 100));
    expect((await call(`/loot/rolls/${r.id}`, ana, "POST", { characterId: garr.id, choice: "need" })).status).toBe(200); // finishes it
    held.forEach((h) => h.release());
    expect(await Promise.all(held.map((h) => h.done))).toEqual([404, 404, 404]);
    expect((await bags(garr.id, ana)).filter((n: string) => n === "Dupe Gem").length).toBe(1);
  });

  it("the DM can roll it now (for a player who's away); unchosen heroes pass; if all pass no one gets it", async () => {
    const r = (await call("/loot/rolls", dm, "POST", { item: { name: "Linen Cloth", qty: 3 }, characterIds: [garr.id, vex.id] })).json.roll;
    await call(`/loot/rolls/${r.id}`, ana, "POST", { characterId: garr.id, choice: "greed" });
    expect((await call(`/loot/rolls/${r.id}/finish`, ana, "POST", {})).status).toBe(403);
    const done = (await call(`/loot/rolls/${r.id}/finish`, dm, "POST", {})).json.roll;
    expect(done.result.winner).toBe(garr.id);
    expect(done.result.rolls.find((x: any) => x.name === "Vex").choice).toBe("pass");
    const r2 = (await call("/loot/rolls", dm, "POST", { item: { name: "Torn Shirt", qty: 1 }, characterIds: [garr.id, vex.id] })).json.roll;
    await call(`/loot/rolls/${r2.id}`, dm, "POST", { characterId: garr.id, choice: "pass" }); // the DM chooses for anyone
    const none = (await call(`/loot/rolls/${r2.id}`, dm, "POST", { characterId: vex.id, choice: "pass" })).json.roll;
    expect(none.result.winner).toBeUndefined();
    expect(await bags(garr.id, ana)).not.toContain("Torn Shirt");
    expect(await bags(vex.id, bo)).not.toContain("Torn Shirt");
  });
});
