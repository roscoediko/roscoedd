// Vendor prices by reputation, proven with real purchases: faction shops give 10/15/20% off at Honored/Revered/
// Exalted and refuse anyone below Neutral; goblins always get 10% off (Best Deals), or the faction discount if better.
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
const dir = mkdtempSync(join(tmpdir(), "azeroth-prices-"));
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
const hero = (name: string, race = "orc", faction?: string) => ({
  name, race, ...(faction ? { faction } : {}), classId: "warrior", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 }, kit: "a",
});

describe("vendor prices by reputation", () => {
  const ids: Record<string, string> = {};
  const shops: Record<string, any> = {};
  const MONEY = 10_000_000;
  beforeAll(async () => {
    for (const [name, race, faction] of [["Hal", "human"], ["Dorn", "dwarf"], ["Grizzle", "goblin", "Alliance"], ["Thrag", "orc"]] as const)
      ids[name] = (await call("/characters", ana, "POST", { ...hero(name, race, faction), racialIncreases: { str: 2, sta: 1 } })).json.character.id;
    for (const f of ["none", "stormwind", "steamwheedle", "orgrimmar"]) {
      const s = (await call("/shops", dm, "POST", { kind: "general" })).json.shop;
      await call("/shops", dm, "POST", { id: s.id, name: `Shop ${f}`, ...(f !== "none" ? { faction: f } : {}) });
      await call(`/shops/${s.id}/open`, dm, "POST", { to: "all" });
      shops[f] = (await call("/shops", ana)).json.shops.find((x: any) => x.id === s.id);
    }
  });
  // A ware dear enough that 10/15/20% are clearly different coins.
  const ware = (f: string) => shops[f].wares.filter((w: any) => !/^(rep|ride|mount|bag):/.test(w.ref)).sort((a: any, b: any) => b.price - a.price)[0];
  async function buy(who: string, f: string, ref = ware(f).ref, type = "buy") {
    const c = store.getCharacter(ids[who])!;
    store.saveCharacter({ ...c, money: MONEY, inventory: [] });
    const r = await call(`/characters/${ids[who]}/action`, ana, "POST", { type, ref, qty: 1, shopId: shops[f].id });
    return r.status === 200 ? { paid: MONEY - r.json.character.money } : { error: r.json.error };
  }
  const pct = (f: string, p: number, ref?: string) => Math.max(1, Math.round(((ref ? shops[f].wares.find((w: any) => w.ref === ref) : ware(f)).price * p) / 100));

  it("a shop with no faction: list price, but a goblin pays 10% less (Best Deals)", async () => {
    expect(await buy("Hal", "none")).toEqual({ paid: pct("none", 100) });
    expect(await buy("Grizzle", "none")).toEqual({ paid: pct("none", 90) });
  });
  it("Stormwind's shop: Honored human 10% off, Friendly dwarf list price, Friendly goblin still 10% (Best Deals), Hostile orc refused", async () => {
    expect(await buy("Hal", "stormwind")).toEqual({ paid: pct("stormwind", 90) });
    expect(await buy("Dorn", "stormwind")).toEqual({ paid: pct("stormwind", 100) });
    expect(await buy("Grizzle", "stormwind")).toEqual({ paid: pct("stormwind", 90) });
    expect((await buy("Thrag", "stormwind")).error).toMatch(/Stormwind won't trade with you \(Hostile\)/);
  });
  it("raising standing raises the discount: Revered 15%, Exalted 20%", async () => {
    await call(`/characters/${ids.Dorn}/action`, dm, "POST", { type: "renown", faction: "stormwind", marks: 13 }); // 3 → 16
    expect(await buy("Dorn", "stormwind")).toEqual({ paid: pct("stormwind", 85) });
    await call(`/characters/${ids.Dorn}/action`, dm, "POST", { type: "renown", faction: "stormwind", marks: 10 }); // → 26
    expect(await buy("Dorn", "stormwind")).toEqual({ paid: pct("stormwind", 80) });
  });
  it("a goblin Exalted with the shop's faction gets 20%: the better discount wins, they don't stack", async () => {
    await call(`/characters/${ids.Grizzle}/action`, dm, "POST", { type: "renown", faction: "stormwind", marks: 23 }); // 3 → 26
    expect(await buy("Grizzle", "stormwind")).toEqual({ paid: pct("stormwind", 80) });
  });
  it("the Steamwheedle Cartel's shop: the goblin is Honored (10%), the human Neutral (list price)", async () => {
    expect(await buy("Grizzle", "steamwheedle")).toEqual({ paid: pct("steamwheedle", 90) });
    expect(await buy("Hal", "steamwheedle")).toEqual({ paid: pct("steamwheedle", 100) });
  });
  it("Orgrimmar's shop: an Alliance goblin is only Neutral there, so they can still trade (10%); a human is refused", async () => {
    expect(await buy("Grizzle", "orgrimmar")).toEqual({ paid: pct("orgrimmar", 90) });
    expect(await buy("Thrag", "orgrimmar")).toEqual({ paid: pct("orgrimmar", 90) }); // an orc, Honored at home
    expect((await buy("Hal", "orgrimmar")).error).toMatch(/won't trade with you \(Hostile\)/);
  });
  it("bags go through the same prices (a goblin's bag is 10% off; a Hostile hero can't buy one)", async () => {
    const bag = shops.none.wares.find((w: any) => w.ref.startsWith("bag:"));
    expect(bag, "the general store sells a bag").toBeTruthy();
    expect(await buy("Grizzle", "none", bag.ref, "buyBag")).toEqual({ paid: pct("none", 90, bag.ref) });
    expect(await buy("Hal", "none", bag.ref, "buyBag")).toEqual({ paid: pct("none", 100, bag.ref) });
    const swBag = shops.stormwind.wares.find((w: any) => w.ref === bag.ref);
    expect((await buy("Thrag", "stormwind", swBag.ref, "buyBag")).error).toMatch(/won't trade/);
  });
  it("selling to a shop that won't trade with you is refused too", async () => {
    const c = store.getCharacter(ids.Thrag)!;
    store.saveCharacter({ ...c, inventory: [{ uid: "x1", name: "Linen Cloth", qty: 5, ref: "mat:linen-cloth" } as any] });
    const r = await call(`/characters/${ids.Thrag}/action`, ana, "POST", { type: "sell", uid: "x1", qty: 1, shopId: shops.stormwind.id });
    expect(r.status).toBe(409);
    expect(r.json.error).toMatch(/won't trade/);
  });
});
