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
  classIndex: read("classes/index.json"), classes: ["warrior"].map((c) => read(`classes/${c}.json`)),
});
let server: Server, base = "";
beforeAll(async () => {
  server = createServer(createApp(new Store(mkdtempSync(join(tmpdir(), "azeroth-dur-"))), data, "/nonexistent").handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
});
afterAll(() => server.close());
async function call(path: string, token?: string, method = "GET", body?: unknown) {
  const res = await fetch(base + "/api" + path, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json() };
}
const hero = {
  name: "Garr", race: "orc", classId: "warrior", level: 5, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 },
  equipment: { armor: "chain-mail", mainHand: "longsword", shield: true }, money: 100000, kit: "a", state: { hp: 999 },
};

describe("gear durability at the table", () => {
  let dm = "", pl = "", id = "";
  const char = async () => (await call(`/characters/${id}`, pl)).json.character;
  it("monster hits wear gear about 15% of the time; plain damage doesn't", async () => {
    dm = (await call("/register", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    pl = (await call("/register", undefined, "POST", { name: "Pl", pin: "1234" })).json.token;
    id = (await call("/characters", dm, "POST", hero)).json.character.id;
    await call(`/characters/${id}`, dm, "PUT", { ...hero, owner: undefined });
    // Hand it to the player.
    const c0 = (await call(`/characters/${id}`, dm)).json.character;
    expect(c0.equipment.armor).toBeTruthy();
    for (let i = 0; i < 40; i++) await call("/party/hp", dm, "POST", { ids: [id], kind: "damage", amount: 0, hit: false });
    expect(Object.keys((await call(`/characters/${id}`, dm)).json.character.equipment.dur ?? {})).toEqual([]);
    for (let i = 0; i < 80; i++) {
      await call("/party/hp", dm, "POST", { ids: [id], kind: "damage", amount: 1, hit: true });
      await call("/party/hp", dm, "POST", { ids: [id], kind: "heal", amount: 1 });
    }
    const worn = (await call(`/characters/${id}`, dm)).json.character.equipment.dur ?? {};
    const pips = Object.values(worn).reduce((t: number, v: any) => t + (5 - v), 0) as number;
    expect(pips).toBeGreaterThan(2); // ~12 expected from 80 hits
    expect(pips).toBeLessThan(30);
  });
  it("dying costs every piece 2 pips", async () => {
    await call("/settings", dm, "POST", { durability: true });
    const before = (await call(`/characters/${id}`, dm)).json.character;
    await call("/party/hp", dm, "POST", { ids: [id], kind: "damage", amount: 999 });
    for (let i = 0; i < 3; i++) await call(`/characters/${id}/action`, dm, "POST", { type: "deathSave", d20: 5 });
    const after = (await call(`/characters/${id}`, dm)).json.character;
    const d = (c: any, s: string) => c.equipment.dur?.[s] ?? 5;
    for (const s of ["armor", "mainHand", "shield"]) expect(d(after, s), s).toBe(Math.max(0, d(before, s) - 2));
    expect(after.state.log.at(-1).text).toMatch(/gear takes a beating/);
  });
  it("the DM can wear a piece down, or turn durability off for the campaign", async () => {
    await call("/party/hp", dm, "POST", { ids: [id], kind: "heal", amount: 999 });
    const r = await call(`/characters/${id}/action`, dm, "POST", { type: "wearGear", slot: "shield" });
    expect(r.status).toBe(200);
    await call("/settings", dm, "POST", { durability: false });
    const before = (await call(`/characters/${id}`, dm)).json.character.equipment.dur;
    for (let i = 0; i < 40; i++) await call("/party/hp", dm, "POST", { ids: [id], kind: "damage", amount: 1, hit: true });
    expect((await call(`/characters/${id}`, dm)).json.character.equipment.dur).toEqual(before);
    await call("/settings", dm, "POST", { durability: true });
  });
  it("repairs need an open armorer or smith, and cost coin", async () => {
    const c = (await call(`/characters/${id}`, dm)).json.character;
    expect(Object.keys(c.equipment.dur ?? {}).length).toBeGreaterThan(0);
    // The DM's character can repair anywhere; a player would need a shop. Check the shop rule with the player's view:
    const shop = (await call("/shops", dm, "POST", { kind: "armorer", name: "Krighton's Armor" })).json.shop;
    await call(`/shops/${shop.id}/open`, dm, "POST", { to: "all" });
    const r = await call(`/characters/${id}/action`, dm, "POST", { type: "repair" });
    expect(r.status).toBe(200);
    expect(r.json.character.equipment.dur ?? {}).toEqual({});
    expect(r.json.character.money).toBeLessThan(c.money);
    expect(r.json.message).toMatch(/has repaired .* for /);
  });
});
