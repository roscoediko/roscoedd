// Abuse and cleanup cases: what a player can send the server, malformed requests, logins, and what deleting leaves behind.
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { loadGameData } from "@azeroth/rules";
import { createApp } from "../src/api";
import { Store } from "../src/store";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../../data");
const read = (p: string) => JSON.parse(readFileSync(join(dataDir, p), "utf8"));
const data = loadGameData({
  rules: read("rules.json"), races: read("races.json"), backgrounds: read("backgrounds.json"), items: read("items.json"), bestiary: read("bestiary.json"),
  classIndex: read("classes/index.json"), classes: ["warrior", "rogue", "priest", "mage"].map((c) => read(`classes/${c}.json`)),
});

let server: Server;
let base = "";
let dm = "", ana = "", bo = "", anaId = "";
const dir = mkdtempSync(join(tmpdir(), "azeroth-security-"));

async function call(path: string, token?: string, method = "GET", body?: unknown, raw?: string) {
  const res = await fetch(base + "/api" + path, {
    method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  return { status: res.status, json: await res.json() };
}

beforeAll(async () => {
  const app = createApp(new Store(dir), data, join(dir, "no-web"));
  server = createServer(app.handle);
  server.on("upgrade", app.upgrade);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
  dm = (await call("/register", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
  const a = (await call("/register", undefined, "POST", { name: "Ana", pin: "5678" })).json;
  [ana, anaId] = [a.token, a.account.id];
  bo = (await call("/register", undefined, "POST", { name: "Bo", pin: "0000" })).json.token;
});
afterAll(() => server.close());

const hero = {
  name: "Garr", race: "orc", classId: "warrior", level: 5, background: data.backgrounds[0].id,
  baseScores: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 }, racialIncreases: { str: 2, sta: 1 },
  asi: [{ level: 4, increases: { str: 2 } }], kit: "a", weapon: "battleaxe",
};

describe("bad requests", () => {
  it("a JSON body that isn't an object is a 400, not a crash or a raw TypeError", async () => {
    const c = (await call("/characters", ana, "POST", hero)).json.character;
    for (const [path, method] of [[`/characters/${c.id}`, "PUT"], [`/characters/${c.id}/quest`, "POST"], [`/characters/${c.id}/support`, "POST"], ["/vtt", "POST"], ["/quests", "POST"], ["/loot/give", "POST"]] as const) {
      const token = ["/quests", "/loot/give"].includes(path) ? dm : ana;
      for (const raw of ["null", "5", "[1]"]) expect((await call(path, token, method, undefined, raw)).status, `${method} ${path} ${raw}`).toBe(400);
    }
    const lu = await call(`/characters/${c.id}/levelup`, dm, "POST", undefined, "null");
    expect([lu.status, lu.json.error]).toEqual([400, expect.not.stringMatching(/Cannot read/)]);
    const reg = await call("/register", undefined, "POST", undefined, "null");
    expect([reg.status, reg.json.error]).toEqual([400, expect.not.stringMatching(/Cannot read/)]);
    // An id that isn't a string (an object whose toString isn't a function) is skipped, not a 500.
    expect((await call("/loot/give", dm, "POST", { coins: [{ characterId: { toString: 1 }, amount: 5 }] })).status).toBe(200);
  });
});

describe("players' characters", () => {
  it("racial increases and ASIs are checked for players; the DM may still set anything", async () => {
    const allPlusTwo = { str: 2, agi: 2, sta: 2, int: 2, spi: 2, pre: 2 };
    expect((await call("/characters", ana, "POST", { ...hero, racialIncreases: allPlusTwo })).status).toBe(400);
    const tenAsis = Array.from({ length: 10 }, (_, i) => ({ level: i + 1, increases: allPlusTwo }));
    expect((await call("/characters", ana, "POST", { ...hero, asi: tenAsis })).status).toBe(400);
    expect((await call("/characters", ana, "POST", { ...hero, asi: [{ level: 4, increases: { str: 2, agi: 2 } }] })).status).toBe(400);
    expect((await call("/characters", ana, "POST", { ...hero, asi: [{ level: 8, increases: { str: 2 } }] })).status).toBe(400); // not 8th level yet
    expect((await call("/characters", ana, "POST", { ...hero, baseScores: { ...hero.baseScores, str: 20 } })).status).toBe(400); // 22 Strength
    const ok = await call("/characters", ana, "POST", { ...hero, racialIncreases: { agi: 2, pre: 1 }, asi: [{ level: 4, increases: { str: 1, sta: 1 } }] });
    expect(ok.status).toBe(200);
    const c = ok.json.character;
    const hpBefore = (await call("/party", ana)).json.party.find((x: any) => x.id === c.id).hpMax;
    expect((await call(`/characters/${c.id}`, ana, "PUT", { ...c, racialIncreases: allPlusTwo, asi: tenAsis })).status).toBe(400);
    expect((await call("/party", ana)).json.party.find((x: any) => x.id === c.id).hpMax).toBe(hpBefore);
    expect((await call(`/characters/${c.id}`, ana, "PUT", { ...c, name: "Renamed" })).json.character.name).toBe("Renamed");
    expect((await call(`/characters/${c.id}`, dm, "PUT", { ...c, racialIncreases: { str: 2, agi: 2 } })).status).toBe(200);
    // Scores the player didn't touch (the DM's edit) don't block the player's other edits.
    expect((await call(`/characters/${c.id}`, ana, "PUT", { ...c, racialIncreases: { str: 2, agi: 2 }, notes: "hi" })).status).toBe(200);
  });
});

describe("the map", () => {
  let scene = "", token = "";
  it("a move to a spot that isn't a number is refused and the token stays put", async () => {
    scene = (await call("/vtt", dm, "POST", { op: "createScene", name: "Field", cols: 20, rows: 10 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
    await call("/vtt", dm, "POST", { op: "addParty", sceneId: scene });
    const mine = (await call("/characters", ana)).json.characters.map((c: any) => c.id);
    const tok = () => call("/vtt", dm).then((r) => r.json.vtt.scenes.find((s: any) => s.id === scene).tokens.find((t: any) => mine.includes(t.characterId)));
    token = (await tok()).id;
    expect((await call("/vtt", ana, "POST", { op: "move", sceneId: scene, tokenId: token, x: 3, y: 4 })).status).toBe(200);
    for (const bad of [{ x: "NaN", y: "NaN" }, { x: null }, { x: 2 }, { x: {}, y: 1 }])
      expect((await call("/vtt", ana, "POST", { op: "move", sceneId: scene, tokenId: token, ...bad })).status).toBe(400);
    await call("/vtt", dm, "POST", { op: "moveMany", sceneId: scene, moves: [{ tokenId: token, x: "NaN", y: 1 }] });
    expect(await tok()).toMatchObject({ x: 3, y: 4 });
  });
  it("a player's drawings and areas never push out the DM's", async () => {
    await call("/vtt", dm, "POST", { op: "draw", sceneId: scene, layer: "gm", points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] });
    for (let i = 0; i < 300; i++) expect((await call("/vtt", ana, "POST", { op: "draw", sceneId: scene, points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] })).status).toBe(200);
    let drawings = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).drawings;
    expect(drawings).toHaveLength(300);
    expect(drawings.filter((d: any) => d.layer === "gm")).toHaveLength(1);
    // Bo has no drawings of his own to make room with: refused, nobody else's are erased.
    expect((await call("/vtt", bo, "POST", { op: "draw", sceneId: scene, points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] })).status).toBe(409);
    drawings = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).drawings;
    expect(drawings.filter((d: any) => d.layer === "gm")).toHaveLength(1);

    const dmArea = (await call("/vtt", dm, "POST", { op: "addTemplate", sceneId: scene, kind: "circle", x: 3, y: 3, size: 20 })).json.template.id;
    for (let i = 0; i < 35; i++) expect((await call("/vtt", ana, "POST", { op: "addTemplate", sceneId: scene, kind: "circle", x: 1, y: 1 })).status).toBe(200);
    const templates = (await call("/vtt", dm)).json.vtt.scenes.find((s: any) => s.id === scene).templates;
    expect(templates).toHaveLength(30);
    expect(templates.some((t: any) => t.id === dmArea)).toBe(true);
  }, 20_000); // hundreds of drawings: slower on a busy machine
});

describe("quests and the party", () => {
  it("a deleted character leaves the roster; party quests then go to everyone, not to nobody", async () => {
    const gone = (await call("/characters", bo, "POST", { ...hero, name: "Doomed" })).json.character;
    expect((await call("/party/roster", dm, "POST", { ids: [gone.id] })).json.party).toEqual([gone.id]);
    await call(`/characters/${gone.id}`, bo, "DELETE");
    expect((await call("/settings", dm)).json.party).toEqual([]);
    const r = (await call("/quests/library", dm, "POST", { ids: ["elw-teeth-treeline"], to: "party" })).json;
    expect(r.quests[0].to).toBe("all");
    expect((await call("/quests", ana)).json.quests.map((q: any) => q.libraryId)).toContain("elw-teeth-treeline");
  });
  it("a monster healed back up and dropped again gives kill credit only once", async () => {
    await call("/quests/library", dm, "POST", { ids: ["elw-teeth-treeline"] }); // already there from the test above, unless run alone
    const q = (await call("/quests", dm)).json.quests.find((x: any) => x.libraryId === "elw-teeth-treeline");
    const c = (await call("/characters", ana)).json.characters[0] ?? (await call("/characters", ana, "POST", hero)).json.character;
    expect((await call(`/characters/${c.id}/quest`, ana, "POST", { op: "accept", questId: q.id })).status).toBe(200);
    const def = { name: "Young Wolf", level: 1, grade: "normal", type: "Beast", hp: 10, ac: 11, attacks: [], saves: 0, dc: 10, initBonus: 0, features: [] };
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 1 });
    const key = (await call("/encounter", dm)).json.encounter.entries.find((x: any) => x.monster).key;
    for (const op of [{ damage: 99 }, { hp: 10 }, { damage: 99 }, { heal: 5 }, { damage: 99 }]) await call("/encounter", dm, "POST", { op: "monster", key, ...op });
    const progress = (await call(`/characters/${c.id}`, ana)).json.character.quests[q.id].progress;
    expect(Object.values(progress)).toEqual([1]);
    await call("/encounter", dm, "POST", { op: "end" });
  });
  it("deleting a chain step lets the next step be taken; adding it again from the Library relinks the chain", async () => {
    const r = (await call("/quests/library", dm, "POST", { ids: ["elw-fargo-trouble"] })).json;
    expect(r.added).toBe(3);
    const lib = async () => Object.fromEntries((await call("/quests", dm)).json.quests.filter((q: any) => q.libraryId).map((q: any) => [q.libraryId, q]));
    let byLib = await lib();
    expect(byLib["elw-fargo-candles"].requires).toBe(byLib["elw-fargo-trouble"].id);
    // Deleting the middle step: the last one now comes after the first.
    await call(`/quests/${byLib["elw-fargo-candles"].id}`, dm, "DELETE");
    byLib = await lib();
    expect(byLib["elw-fargo-goldtooth"].requires).toBe(byLib["elw-fargo-trouble"].id);
    // Deleting the first: nothing comes before the rest, so it can be taken.
    await call(`/quests/${byLib["elw-fargo-trouble"].id}`, dm, "DELETE");
    byLib = await lib();
    expect(byLib["elw-fargo-goldtooth"].requires).toBeUndefined();
    const c = (await call("/characters", ana)).json.characters[0] ?? (await call("/characters", ana, "POST", hero)).json.character;
    expect((await call(`/characters/${c.id}/quest`, ana, "POST", { op: "accept", questId: byLib["elw-fargo-goldtooth"].id })).status).toBe(200);
    // Back from the Library: the missing steps come back and the chain is whole again.
    expect((await call("/quests/library", dm, "POST", { ids: ["elw-fargo-trouble"] })).json.added).toBe(2);
    byLib = await lib();
    expect(byLib["elw-fargo-candles"].requires).toBe(byLib["elw-fargo-trouble"].id);
    expect(byLib["elw-fargo-goldtooth"].requires).toBe(byLib["elw-fargo-candles"].id);
  });
});

describe("signing in and out", () => {
  it("logging out closes that device's live connection", async () => {
    const t = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const ws = new WebSocket(`${base.replace("http", "ws")}/ws?token=${t}`);
    await new Promise((r) => ws.once("message", r)); // hello
    const closed = new Promise<number>((r) => ws.once("close", (code) => r(code)));
    expect((await call("/logout", t, "POST", {})).status).toBe(200);
    expect(await closed).toBe(4001);
  });
  it("wrong PINs lock the name for a while (even the right PIN), then the address", async () => {
    for (let i = 0; i < 5; i++) expect((await call("/login", undefined, "POST", { name: "Bo", pin: String(1000 + i) })).status).toBe(401);
    expect((await call("/login", undefined, "POST", { name: "Bo", pin: "0000" })).status).toBe(429);
    expect((await call("/login", undefined, "POST", { name: "bo ", pin: "0000" })).status).toBe(429);
    expect((await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).status).toBe(200); // other names still work
    // A right PIN clears its name's count, but not the address's: 20 misses from one address locks every name.
    for (let i = 0; i < 15; i++) expect((await call("/login", undefined, "POST", { name: `Nobody${i}`, pin: "1111" })).status).toBe(401);
    expect((await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).status).toBe(429);
    expect((await call("/me", dm)).status).toBe(200); // signed-in devices carry on
  });
});
