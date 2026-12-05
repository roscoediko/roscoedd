// Combat speed-ups: calling for initiative, rolling for heroes who haven't, and grouped monster turns.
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
const dir = mkdtempSync(join(tmpdir(), "azeroth-speed-"));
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

describe("combat speed-ups", () => {
  let garr: any, vex: any;
  const gnoll = { name: "Gnoll", level: 2, grade: "normal", type: "Humanoid", hp: 12, ac: 12, attacks: [], saves: 0, dc: 12, initBonus: 0, features: [] };
  beforeAll(async () => {
    garr = (await call("/characters", ana, "POST", hero("Garr"))).json.character;
    vex = (await call("/characters", bo, "POST", hero("Vex"))).json.character;
  });

  it("Everyone roll initiative: the DM asks the heroes not in the fight yet", async () => {
    expect((await call("/encounter", ana, "POST", { op: "callInitiative" })).status).toBe(403);
    await call(`/characters/${garr.id}/action`, ana, "POST", { type: "startCombat", initiative: 15 });
    const r = await call("/encounter", dm, "POST", { op: "callInitiative" });
    expect(r.json.asked).toEqual(["Vex"]);
  });

  it("Roll for the rest: heroes who haven't rolled join the turn order", async () => {
    await call("/encounter", dm, "POST", { op: "rollMissing" });
    const e = (await call("/encounter", dm)).json.encounter;
    expect(e.entries.map((x: any) => x.name).sort()).toEqual(["Garr", "Vex"]);
    expect((await call(`/characters/${vex.id}`, bo)).json.character.state.inCombat).toBe(true);
    expect((await call("/log", dm)).json.log.some((l: any) => /^Vex rolls initiative: \d+ \(rolled by Dm\)/.test(l.text))).toBe(true);
  });

  it("grouped turns: three gnolls are one turn, announced together", async () => {
    await call("/encounter", dm, "POST", { op: "addMonsters", def: gnoll, count: 3, hidden: false });
    await call("/encounter", dm, "POST", { op: "groupTurns", on: true });
    let e = (await call("/encounter", dm)).json.encounter;
    expect(e.groupTurns).toBe(true);
    const order = e.entries.map((x: any) => x.name);
    // Step through a whole round: the gnolls take one step between them.
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) { e = (await call("/encounter", dm, "POST", { op: "next" })).json.encounter; seen.push(e.entries[e.turn].name); }
    expect(seen.filter((n) => /^Gnoll/.test(n))).toEqual(["Gnoll 1"]);
    expect(order.filter((n: string) => /^Gnoll/.test(n))).toEqual(["Gnoll 1", "Gnoll 2", "Gnoll 3"]);
    expect((await call("/log", dm)).json.log.some((l: any) => /Gnoll ×3's turn\.$/.test(l.text))).toBe(true);
    // Turned off: one at a time again.
    await call("/encounter", dm, "POST", { op: "groupTurns", on: false });
    expect((await call("/encounter", dm)).json.encounter.groupTurns).toBeUndefined();
    await call("/encounter", dm, "POST", { op: "end" });
  });
});
