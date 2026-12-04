// Art on demand, with a stand-in painter (no OpenAI calls): the DM's key, item icons, battle maps, and portraits.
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
const calls: { key: string; prompt: string; size: string; quality: string }[] = [];
let failNext = false;
const fakePainter = (key: string) => async (prompt: string, o: { size: string; quality: string }) => {
  calls.push({ key, prompt, ...o });
  if (failNext) { failNext = false; const { PaintError } = await import("../src/paint"); throw new PaintError("OpenAI's safety filter turned that picture down. Try describing it differently."); }
  return Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]);
};
const root = mkdtempSync(join(tmpdir(), "azeroth-paint-"));
let server: Server, base = "";
beforeAll(async () => {
  server = createServer(createApp(new Store(root), data, "/nonexistent", undefined, fakePainter as never).handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
});
afterAll(() => server.close());
async function call(path: string, token?: string, method = "GET", body?: unknown) {
  const res = await fetch(base + "/api" + path, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json() };
}
const hero = { name: "Thrall's Cousin", race: "orc", classId: "warrior", level: 3, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 }, kit: "a" };

describe("art on demand", () => {
  let dm = "", pl = "", id = "";
  it("needs the DM's key, which only the DM sets, stays on the laptop and never goes to players", async () => {
    dm = (await call("/register", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    pl = (await call("/register", undefined, "POST", { name: "Pl", pin: "1234" })).json.token;
    id = (await call("/characters", pl, "POST", hero)).json.character.id;
    expect((await call("/art/item", dm, "POST", { name: "Gromash's Tusk" })).json.error).toMatch(/OpenAI key/);
    expect((await call("/art/key", pl, "POST", { key: "sk-test-1234567890abc" })).status).toBe(403);
    expect((await call("/art/key", dm, "POST", { key: "hello" })).status).toBe(400);
    expect((await call("/art/key", dm, "POST", { key: "sk-test-1234567890abc" })).json.hasKey).toBe(true);
    expect((await call("/art/status", dm)).json).toEqual({ hasKey: true, portraitCap: 3 });
    expect((await call("/art/status", pl)).status).toBe(403);
    expect(JSON.parse(readFileSync(join(root, "secrets.json"), "utf8")).openai).toBe("sk-test-1234567890abc");
  });
  it("paints an icon for an item by name: every copy of it uses the picture", async () => {
    expect((await call("/art/item", pl, "POST", { name: "Gromash's Tusk" })).status).toBe(403);
    const r = (await call("/art/item", dm, "POST", { name: "Gromash's Tusk", detail: "A carved boar tusk on a leather thong." })).json;
    expect(r.slug).toBe("gromashs-tusk");
    expect(r.image).toMatch(/^[a-f0-9]+\.webp$/);
    expect(calls.at(-1)).toMatchObject({ key: "sk-test-1234567890abc", size: "1024x1024", quality: "low" });
    expect(calls.at(-1)!.prompt).toMatch(/inventory icon.*Gromash's Tusk\. A carved boar tusk/);
    expect((await call("/art/items", pl)).json.art).toEqual({ "gromashs-tusk": r.image });
  });
  it("paints a battle map from a description (landscape, medium quality)", async () => {
    expect((await call("/art/map", dm, "POST", { description: "cave" })).status).toBe(400);
    const r = (await call("/art/map", dm, "POST", { description: "A quilboar kraal of thorny brambles around a mud pit, with huts of hide" })).json;
    expect(r).toMatchObject({ width: 1536, height: 1024 });
    expect(calls.at(-1)).toMatchObject({ size: "1536x1024", quality: "medium" });
    expect(calls.at(-1)!.prompt).toMatch(/top-down battle map.*quilboar kraal/);
  });
  it("players ask for a portrait; the DM approves and it's painted onto the sheet", async () => {
    const r = await call("/art/portrait", pl, "POST", { characterId: id, description: "Green skin, a braided black topknot, scarred jaw, iron shoulder plates" });
    expect(r.json).toEqual({ requested: true });
    const n = calls.length;
    expect(calls.length).toBe(n); // nothing painted yet
    const reqs = (await call("/art/requests", dm)).json.requests;
    expect(reqs).toHaveLength(1);
    expect(reqs[0]).toMatchObject({ characterName: "Thrall's Cousin", byName: "Pl" });
    const ok = (await call(`/art/requests/${reqs[0].id}`, dm, "POST", { approve: true })).json;
    expect(ok.approved).toBe(true);
    expect(ok.character.portrait).toMatch(/\.webp$/);
    expect(calls.at(-1)!.prompt).toMatch(/portrait.*Thrall's Cousin, a Orc Warrior adventurer\. Green skin/i);
    expect((await call("/art/requests", dm)).json.requests).toEqual([]);
  });
  it("a refused request paints nothing; a failed one is kept to try again; players are capped", async () => {
    await call("/art/portrait", pl, "POST", { characterId: id, description: "Another look, with a wolf pelt cloak" });
    let reqs = (await call("/art/requests", dm)).json.requests;
    const n = calls.length;
    await call(`/art/requests/${reqs[0].id}`, dm, "POST", { approve: false });
    expect(calls.length).toBe(n);
    await call("/art/portrait", pl, "POST", { characterId: id, description: "Another look, with a wolf pelt cloak" });
    reqs = (await call("/art/requests", dm)).json.requests;
    failNext = true;
    const bad = await call(`/art/requests/${reqs[0].id}`, dm, "POST", { approve: true });
    expect(bad.status).toBe(502);
    expect(bad.json.error).toMatch(/safety filter/);
    expect((await call("/art/requests", dm)).json.requests).toHaveLength(1);
    // Two more painted (3 in all): then the player is capped; the DM isn't.
    await call(`/art/requests/${reqs[0].id}`, dm, "POST", { approve: true });
    await call("/art/portrait", pl, "POST", { characterId: id, description: "Third look, war paint" });
    await call(`/art/requests/${(await call("/art/requests", dm)).json.requests[0].id}`, dm, "POST", { approve: true });
    expect((await call("/art/portrait", pl, "POST", { characterId: id, description: "A fourth try please" })).status).toBe(409);
    expect((await call("/art/portrait", dm, "POST", { characterId: id, description: "The DM's own version" })).status).toBe(200);
  });
});
