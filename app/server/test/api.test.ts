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
  rules: read("rules.json"), races: read("races.json"), backgrounds: read("backgrounds.json"), items: read("items.json"),
  classIndex: read("classes/index.json"), classes: ["warrior", "rogue", "priest"].map((c) => read(`classes/${c}.json`)),
});

let server: Server;
let base = "";
const dir = mkdtempSync(join(tmpdir(), "azeroth-"));

beforeAll(async () => {
  const app = createApp(new Store(dir), data, join(dir, "no-web"));
  server = createServer(app.handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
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

describe("server", () => {
  let dm = "", p1 = "", p2 = "", id = "";
  it("first account is the DM", async () => {
    const a = await call("/register", undefined, "POST", { name: "Dm", pin: "1234" });
    const b = await call("/register", undefined, "POST", { name: "Ana", pin: "5678" });
    const c = await call("/register", undefined, "POST", { name: "Bo", pin: "0000" });
    [dm, p1, p2] = [a.json.token, b.json.token, c.json.token];
    expect([a.json.account.role, b.json.account.role]).toEqual(["dm", "player"]);
    expect((await call("/register", undefined, "POST", { name: "ana", pin: "1111" })).status).toBe(400);
    expect((await call("/login", undefined, "POST", { name: "Ana", pin: "0000" })).status).toBe(401);
    expect((await call("/login", undefined, "POST", { name: "ana", pin: "5678" })).status).toBe(200);
  });
  it("creating a character ignores client-sent state", async () => {
    const r = await call("/characters", p1, "POST", hero);
    id = r.json.character.id;
    expect(r.json.character.state.hp).toBe(12 + 2 * 8);
    expect(r.json.character.equipment).toMatchObject({ armor: "chain-mail", mainHand: "battleaxe" });
    expect(r.json.character.money).toBe(40);
  });
  it("only the DM changes gear and coins after creation", async () => {
    const mine = (await call(`/characters/${id}`, p1)).json.character;
    await call(`/characters/${id}`, p1, "PUT", { ...mine, money: 999999 });
    expect((await call(`/characters/${id}`, p1)).json.character.money).toBe(40);
    await call(`/characters/${id}`, dm, "PUT", { ...mine, money: 10000 });
    expect((await call(`/characters/${id}`, p1)).json.character.money).toBe(10000);
  });
  it("players see only their own characters; the DM sees all", async () => {
    expect((await call("/characters", p2)).json.characters).toHaveLength(0);
    expect((await call("/characters", dm)).json.characters).toHaveLength(1);
    expect((await call(`/characters/${id}/action`, p2, "POST", { type: "damage", amount: 5 })).status).toBe(404);
    const r = await call(`/characters/${id}/action`, dm, "POST", { type: "damage", amount: 5 });
    expect(r.json.character.state.hp).toBe(23);
  });
  it("rejects bad input and unknown actions", async () => {
    expect((await call("/characters", p1, "POST", { ...hero, classId: "mage" })).status).toBe(400);
    expect((await call("/characters", p1, "POST", { ...hero, level: 25 })).status).toBe(400);
    expect((await call(`/characters/${id}/action`, p1, "POST", { type: "explode" })).status).toBe(400);
    expect((await call("/characters")).status).toBe(401);
  });
  it("initiative tracker follows the players' sheets", async () => {
    await call(`/characters/${id}/action`, p1, "POST", { type: "startCombat", initiative: 14 });
    await call("/encounter", dm, "POST", { op: "addMonster", name: "Gnoll", init: 18 });
    let e = (await call("/encounter", p2)).json.encounter;
    expect(e.entries.map((x: any) => x.name)).toEqual(["Gnoll", "Garr"]);
    expect(e.turn).toBe(0);
    expect((await call("/encounter", p1, "POST", { op: "next" })).status).toBe(403);
    await call("/encounter", dm, "POST", { op: "next" });
    await call(`/characters/${id}/action`, p1, "POST", { type: "endTurn" });
    e = (await call("/encounter", p1)).json.encounter;
    expect([e.round, e.entries[e.turn].name]).toEqual([2, "Gnoll"]);
    await call("/encounter", dm, "POST", { op: "end" });
    expect((await call(`/characters/${id}`, p1)).json.character.state.inCombat).toBe(false);
  });
  it("a player heals another player's character", async () => {
    const healer = (await call("/characters", p2, "POST", { ...hero, name: "Mira", classId: "priest", kit: "b" })).json.character;
    expect((await call("/party", p2)).json.party.map((x: any) => x.name).sort()).toEqual(["Garr", "Mira"]);
    await call(`/characters/${id}/action`, dm, "POST", { type: "damage", amount: 10 });
    const before = (await call(`/characters/${id}`, p1)).json.character.state.hp;
    await call(`/characters/${healer.id}/support`, p2, "POST", { targets: [id], kind: "heal", name: "Lesser Heal", amount: 6 });
    expect((await call(`/characters/${id}`, p1)).json.character.state.hp).toBe(before + 6);
    // You can only cast from your own character.
    expect((await call(`/characters/${healer.id}/support`, p1, "POST", { targets: [id], kind: "heal", amount: 99 })).status).toBe(404);
  });
  it("saves to disk and reloads", () => {
    const again = new Store(dir);
    expect(again.getCharacter(id)?.state.hp).toBeGreaterThan(0);
  });
});
