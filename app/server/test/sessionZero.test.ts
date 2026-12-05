// Session zero: how players join (addresses and a QR code), the DM's checklist, and looking after logins (a new PIN,
// handing a hero to another player).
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
const dir = mkdtempSync(join(tmpdir(), "azeroth-zero-"));
let store: Store;
let dm = "", ana = "", bo = "";

beforeAll(async () => {
  store = new Store(dir);
  const app = createApp(store, data, join(dir, "no-web"), undefined, undefined, () => ({ wifi: ["http://192.168.1.20:3000"], vpn: [], secure: undefined }));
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

describe("session zero", () => {
  it("the join info: the best address and a QR code of it, for anyone signed in", async () => {
    const j = (await call("/join", ana)).json;
    expect(j.best).toBe("http://192.168.1.20:3000");
    expect(j.qr).toMatch(/^<svg [^>]*viewBox="0 0 \d+ \d+"/);
    expect(j.durability).toBe(true);
    expect((await call("/join")).status).toBe(401);
  });

  it("the checklist sees what's ready, and keeps what the DM ticks", async () => {
    expect((await call("/session-zero", ana)).status).toBe(403);
    let sz = (await call("/session-zero", dm)).json;
    const auto = (id: string) => sz.auto.find((x: any) => x.id === id);
    expect(auto("players").done).toBe(true);
    expect(auto("heroes").done).toBe(false);
    expect(auto("heroes").note).toMatch(/Ana, Bo/);
    await call("/characters", ana, "POST", hero("Garr"));
    await call("/characters", bo, "POST", hero("Vex"));
    sz = (await call("/session-zero", dm)).json;
    expect(auto("heroes").done).toBe(true);
    expect(auto("backup").done).toBe(false);
    await fetch(base + "/api/backup", { headers: { authorization: `Bearer ${dm}` } }).then((r) => r.arrayBuffer());
    sz = (await call("/session-zero", dm)).json;
    expect(auto("backup").done).toBe(true);
    sz = (await call("/session-zero", dm, "POST", { done: ["need", "safety", "made-up"] })).json;
    expect(sz.manual.filter((m: any) => m.done).map((m: any) => m.id)).toEqual(["need", "safety"]);
  });

  it("the DM sets a new PIN for a player who forgot theirs; the old one stops working", async () => {
    const anaId = (await call("/characters", dm)).json.accounts.find((a: any) => a.name === "Ana").id;
    expect((await call(`/accounts/${anaId}/pin`, bo, "POST", { pin: "1111" })).status).toBe(403);
    expect((await call(`/accounts/${anaId}/pin`, dm, "POST", { pin: "12" })).status).toBe(400);
    expect((await call(`/accounts/${anaId}/pin`, dm, "POST", { pin: "4321" })).status).toBe(200);
    expect((await call("/characters", ana)).status).toBe(401); // signed out everywhere
    expect((await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).status).not.toBe(200);
    ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "4321" })).json.token;
    expect((await call("/characters", ana)).json.characters.map((c: any) => c.name)).toEqual(["Garr"]);
  });

  it("the DM hands a hero to another player", async () => {
    const garr = (await call("/characters", ana)).json.characters[0];
    const boId = (await call("/characters", dm)).json.accounts.find((a: any) => a.name === "Bo").id;
    expect((await call(`/characters/${garr.id}/owner`, ana, "POST", { accountId: boId })).status).toBe(403);
    expect((await call(`/characters/${garr.id}/owner`, dm, "POST", { accountId: boId })).status).toBe(200);
    expect((await call("/characters", ana)).json.characters).toEqual([]);
    expect((await call("/characters", bo)).json.characters.map((c: any) => c.name).sort()).toEqual(["Garr", "Vex"]);
  });
  it("the free peoples: a goblin or Skyborne hero must choose a side, and keeps it", async () => {
    const base = { ...hero("Grizzle"), race: "goblin", classId: "rogue", racialIncreases: { int: 2, agi: 1 } };
    expect((await call("/characters", bo, "POST", base)).status).toBe(400);
    const g = (await call("/characters", bo, "POST", { ...base, faction: "Alliance" })).json.character;
    expect(g.faction).toBe("Alliance");
    const s = (await call("/characters", bo, "POST", { ...hero("Aelith"), race: "skyborne", classId: "mage", faction: "Alliance", racialIncreases: { agi: 2, int: 1 } })).json.character;
    expect(s.faction).toBe("Alliance");
    // A hero changed to a race with its own side drops the choice.
    const full = (await call(`/characters/${g.id}`, bo)).json.character;
    const human = (await call(`/characters/${g.id}`, bo, "PUT", { ...full, race: "human", racialIncreases: { str: 2, sta: 1 } })).json.character;
    expect(human.faction).toBeUndefined();
  });
});
