// Quests through the server: the DM writes and posts them, players take them, fights and bags fill the objectives, turn-in pays.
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
  classIndex: read("classes/index.json"), classes: ["warrior", "rogue", "priest", "mage"].map((c) => read(`classes/${c}.json`)),
});

let server: Server;
let base = "";
const dir = mkdtempSync(join(tmpdir(), "azeroth-quests-"));

beforeAll(async () => {
  const app = createApp(new Store(dir), data, join(dir, "no-web"));
  server = createServer(app.handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
  await call("/register", undefined, "POST", { name: "Dm", pin: "1234" });
  await call("/register", undefined, "POST", { name: "Ana", pin: "5678" });
  await call("/register", undefined, "POST", { name: "Bo", pin: "0000" });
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

describe("quests", () => {
  it("draft, post, take, fill (kills from the fight, items from the bags), turn in: items, coins and reputation land", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const bo = (await call("/login", undefined, "POST", { name: "Bo", pin: "0000" })).json.token;
    const anaId = (await call("/me", ana)).json.account.id;
    const war = (await call("/characters", ana, "POST", { ...hero, name: "Durgha" })).json.character;
    const bob = (await call("/characters", bo, "POST", { ...hero, name: "Bob" })).json.character;
    const q = {
      title: "Kobold Camp Cleanup", giver: "Marshal McBride", zone: "Elwynn Forest", level: 3, text: "Kobolds!", summary: "Kill 2 Kobold Vermin, bring 3 Candles.",
      objectives: [{ id: "k", text: "Kobold Vermin slain", kind: "kill", target: "Kobold Vermin", need: 2 }, { id: "c", text: "Candle", kind: "collect", target: "Candle", need: 3 }],
      rewards: { money: 12345, items: [{ name: "Linen bag", qty: 1 }], choice: [{ name: "Longsword", ref: "weapon:longsword", qty: 1 }, { name: "Bracers of the Footman", qty: 1, loot: { quality: "uncommon", value: 300, slot: "wrists" } }], renown: [{ faction: "stormwind", marks: 2 }] },
      status: "draft", to: [anaId], dmNotes: "The camp boss is a secret rare.",
    };
    expect((await call("/quests", ana, "POST", q)).status).toBe(403);
    const made = (await call("/quests", dm, "POST", q)).json.quest;
    expect((await call("/quests", ana)).json.quests).toEqual([]); // a draft
    await call("/quests", dm, "POST", { ...made, status: "posted" });
    const seen = (await call("/quests", ana)).json.quests;
    expect(seen.map((x: any) => x.title)).toEqual(["Kobold Camp Cleanup"]);
    expect(seen[0].dmNotes).toBeUndefined();
    expect((await call("/quests", bo)).json.quests).toEqual([]); // posted to Ana only
    expect((await call(`/characters/${bob.id}/quest`, bo, "POST", { op: "accept", questId: made.id })).status).toBe(404);
    expect((await call(`/characters/${war.id}/quest`, ana, "POST", { op: "accept", questId: made.id })).status).toBe(200);
    expect((await call(`/characters/${war.id}/quest`, ana, "POST", { op: "turnIn", questId: made.id, choice: 1 })).json.error).toMatch(/aren't done/);

    // A fight: two Kobold Vermin drop with Durgha in the initiative order.
    await call(`/characters/${war.id}/action`, ana, "POST", { type: "startCombat", initiative: 12 });
    const def = { name: "Kobold Vermin", level: 1, grade: "normal", type: "Humanoid", hp: 8, ac: 11, attacks: [], saves: 0, dc: 10, initBonus: 0, features: [] };
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 3, hidden: false });
    const mons = (await call("/encounter", dm)).json.encounter.entries.filter((x: any) => x.monster);
    await call("/encounter", dm, "POST", { op: "monster", key: mons[0].key, damage: 20 });
    await call("/encounter", dm, "POST", { op: "monster", key: mons[0].key, damage: 5 }); // already down: no double credit
    await call("/encounter", dm, "POST", { op: "monster", key: mons[1].key, damage: 3 }); // hurt, not down
    let c = (await call(`/characters/${war.id}`, ana)).json.character;
    expect(c.quests[made.id].progress.k).toBe(1);
    await call("/encounter", dm, "POST", { op: "monster", key: mons[1].key, damage: 20 });
    c = (await call(`/characters/${war.id}`, ana)).json.character;
    expect(c.quests[made.id].progress.k).toBe(2);
    expect((await call(`/characters/${bob.id}`, bo)).json.character.quests).toBeUndefined();

    // Candles from the loot; then turn in with the bracers.
    await call("/loot/give", dm, "POST", { items: [{ characterId: war.id, item: "4 Candle" }] });
    const before = (await call(`/characters/${war.id}`, ana)).json.character;
    const r = await call(`/characters/${war.id}/quest`, ana, "POST", { op: "turnIn", questId: made.id, choice: 1 });
    expect(r.status).toBe(200);
    const after = r.json.character;
    expect(after.money).toBe(before.money + 12345);
    expect(after.inventory.find((i: any) => i.name === "Candle").qty).toBe(1);
    expect(after.inventory.find((i: any) => /linen bag/i.test(i.name)).ref).toBe("bag:linen-bag");
    expect(after.inventory.find((i: any) => i.name === "Bracers of the Footman").loot.quality).toBe("uncommon");
    expect(after.renown.stormwind).toBe(-4 + 2); // an orc starts at -4 with an Alliance city; the quest adds 2
    expect(after.quests[made.id].status).toBe("done");
    expect((await call(`/characters/${war.id}/quest`, ana, "POST", { op: "accept", questId: made.id })).json.error).toMatch(/already done/);
  });

  it("a quest the DM signs off: the player asks, the DM completes it", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const war = (await call("/characters", ana)).json.characters[0];
    const made = (await call("/quests", dm, "POST", { title: "Report to Goldshire", level: 2, status: "posted", to: "all", turnIn: "dm",
      objectives: [{ id: "t", text: "Speak to Marshal Dughan", kind: "other", need: 1 }], rewards: { money: 500, level: true } })).json.quest;
    await call(`/characters/${war.id}/quest`, ana, "POST", { op: "accept", questId: made.id });
    await call(`/characters/${war.id}/quest`, ana, "POST", { op: "objective", questId: made.id, objectiveId: "t", value: 1 });
    const ask = (await call(`/characters/${war.id}/quest`, ana, "POST", { op: "turnIn", questId: made.id })).json.character;
    expect(ask.quests[made.id]).toMatchObject({ status: "active", requested: { at: expect.any(Number) } });
    const ok = (await call(`/characters/${war.id}/quest`, dm, "POST", { op: "turnIn", questId: made.id })).json.character;
    expect(ok.quests[made.id].status).toBe("done");
    expect(ok.pendingLevels).toBe(1);
    expect((await call(`/quests/${made.id}`, ana, "DELETE")).status).toBe(403);
    expect((await call(`/quests/${made.id}`, dm, "DELETE")).status).toBe(200);
  });

  it("the DM picks the party; library quests activate for it (a story brings every step, chained)", async () => {
    const dm = (await call("/login", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
    const ana = (await call("/login", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
    const bo = (await call("/login", undefined, "POST", { name: "Bo", pin: "0000" })).json.token;
    const anaId = (await call("/me", ana)).json.account.id;
    const war = (await call("/characters", ana)).json.characters[0];
    const bob = (await call("/characters", bo)).json.characters[0];
    expect((await call("/party/roster", ana, "POST", { ids: [war.id] })).status).toBe(403);
    expect((await call("/party/roster", dm, "POST", { ids: [war.id, "nope"] })).json.party).toEqual([war.id]);
    // Party-wide actions use the party: a level for "everyone" goes to Durgha, not to Bob's other character.
    const bobLevels = (await call(`/characters/${bob.id}`, bo)).json.character.pendingLevels ?? 0;
    await call("/party/levelup", dm, "POST", {});
    expect((await call(`/characters/${bob.id}`, bo)).json.character.pendingLevels ?? 0).toBe(bobLevels);
    expect((await call(`/characters/${war.id}`, ana)).json.character.pendingLevels).toBeGreaterThan(0);

    expect((await call("/quests/library", ana, "POST", { ids: ["wf-cipher"] })).status).toBe(403);
    const r = (await call("/quests/library", dm, "POST", { ids: ["wf-cipher"], to: "party" })).json;
    expect(r.added).toBe(7); // the whole Defias story, Volunteers Wanted to the Deadmines
    const qs = (await call("/quests", dm)).json.quests.filter((q: any) => q.libraryId);
    const byLib = Object.fromEntries(qs.map((q: any) => [q.libraryId, q]));
    expect(byLib["wf-red-bandanas"].requires).toBe(byLib["wf-volunteers"].id);
    expect(byLib["wf-deadmines-2"].requires).toBe(byLib["wf-deadmines-1"].id);
    expect(byLib["wf-volunteers"].to).toEqual([anaId]);
    expect(byLib["wf-deadmines-2"].rewards.choice.every((i: any) => i.loot.quality === "rare")).toBe(true);
    expect((await call("/quests", bo)).json.quests.some((q: any) => q.libraryId)).toBe(false); // not in the party
    expect((await call("/quests/library", dm, "POST", { ids: ["wf-volunteers"] })).json.added).toBe(0); // already in
    // Durgha takes the first step; the second only opens once it's done.
    expect((await call(`/characters/${war.id}/quest`, ana, "POST", { op: "accept", questId: byLib["wf-red-bandanas"].id })).json.error).toMatch(/Finish the quest before/);
    expect((await call(`/characters/${war.id}/quest`, ana, "POST", { op: "accept", questId: byLib["wf-volunteers"].id })).status).toBe(200);
  });
});
