// The table log is saved (a reload or a restart keeps it), fights name what fell, and the session recap drafts a
// "Previously on…" from the log since the last recap, which the DM edits and shows to everyone as a handout.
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
const dir = mkdtempSync(join(tmpdir(), "azeroth-recap-"));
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

describe("session recap", () => {
  it("the log is saved: it's there after a restart, and anyone signed in can read it", async () => {
    await call("/characters", ana, "POST", hero("Garr"));
    const log = (await call("/log", ana)).json.log.map((l: any) => l.text);
    expect(log.some((t: string) => /created Garr/.test(t))).toBe(true);
    expect(new Store(dir).readLog().some((l) => /created Garr/.test(l.text))).toBe(true);
    expect((await call("/log")).status).toBe(401);
  });

  it("ending a fight names what fell, and the recap tells the story", async () => {
    const def = { name: "Razormane Hunter", level: 3, grade: "normal", type: "Humanoid", hp: 20, ac: 12, attacks: [], saves: 0, dc: 13, initBonus: 0, features: [] };
    await call("/encounter", dm, "POST", { op: "addMonsters", def, count: 2, hidden: false });
    await call("/encounter", dm, "POST", { op: "addMonsters", def: { ...def, name: "Kolkar Scout" }, count: 1, hidden: false });
    const enc = (await call("/encounter", dm)).json.encounter;
    for (const x of enc.entries.filter((e: any) => e.monster && e.name !== "Kolkar Scout")) await call("/encounter", dm, "POST", { op: "monster", key: x.key, hp: 0 });
    await call("/encounter", dm, "POST", { op: "end" });
    const log = (await call("/log", dm)).json.log.map((l: any) => l.text);
    expect(log).toContain("The party defeats 2 × Razormane Hunter."); // the scout got away
    const garr = (await call("/characters", ana)).json.characters[0];
    await call("/loot/give", dm, "POST", { items: [{ characterId: garr.id, item: { name: "Bristlehide Boots", qty: 1 } }] });
    const d = (await call("/recaps/draft", dm)).json;
    expect(d.title).toBe("Previously on Main campaign…");
    expect(d.text).toMatch(/Battles: 2 × Razormane Hunter\./);
    expect(d.text).toMatch(/Treasure: Garr got Bristlehide Boots\./);
    expect((await call("/recaps/draft", ana)).status).toBe(403);
  });

  it("saving and showing makes a handout everyone sees; the next draft only covers what's new", async () => {
    const d = (await call("/recaps/draft", dm)).json;
    const text = d.text + "\n\nThe scout escaped toward the Barrens.";
    const r = (await call("/recaps", dm, "POST", { title: "Previously: The Kraal", text, from: d.from, to: d.to, show: true })).json.recap;
    const seen = (await call("/handouts", ana)).json.handouts.find((h: any) => h.title === "Previously: The Kraal");
    expect(seen?.text).toBe(text);
    expect((await call("/recaps", dm)).json.recaps.map((x: any) => x.id)).toEqual([r.id]);
    const next = (await call("/recaps/draft", dm)).json;
    expect(next.text).not.toMatch(/Razormane|Bristlehide/);
    expect(next.text).not.toMatch(/Previously: The Kraal/); // showing the recap isn't news for the next one
    // Editing it and showing it again updates the same handout.
    await call(`/recaps/${r.id}`, dm, "POST", { text: "Shorter." });
    await call(`/recaps/${r.id}/show`, dm, "POST", {});
    const hs = (await call("/handouts", ana)).json.handouts.filter((h: any) => h.title === "Previously: The Kraal");
    expect(hs.map((h: any) => h.text)).toEqual(["Shorter."]);
    expect((await call(`/recaps/${r.id}`, dm, "DELETE")).status).toBe(200);
    expect((await call("/recaps", dm)).json.recaps).toEqual([]);
  });

  it("the journal: players read the recaps that were shown; the DM sees them all", async () => {
    const shown = (await call("/recaps", dm, "POST", { title: "Previously: Shown", text: "Told at the table.", show: true })).json.recap;
    await call("/recaps", dm, "POST", { title: "Previously: Draft", text: "Not yet." });
    const pj = (await call("/journal", ana)).json;
    expect(pj.entries.map((e: any) => e.title)).toEqual(["Previously: Shown"]);
    expect(pj.entries[0].text).toBe("Told at the table.");
    const dj = (await call("/journal", dm)).json;
    expect(dj.entries.map((e: any) => e.title)).toEqual(["Previously: Draft", "Previously: Shown"]);
    expect(dj.entries.find((e: any) => e.title === "Previously: Draft").shown).toBe(false);
    expect((await call("/journal")).status).toBe(401);
    expect(shown.id).toBeTruthy();
  });

  it("players' journal shows what was read out, not later edits the DM hasn't shown", async () => {
    const r = (await call("/recaps", dm, "POST", { title: "Previously: Edited", text: "Public recap.", show: true })).json.recap;
    await call(`/recaps/${r.id}`, dm, "POST", { text: "DRAFT: the mayor is secretly the villain" });
    const mine = (await call("/journal", ana)).json.entries.find((e: any) => e.id === r.id);
    expect(mine.text).toBe("Public recap.");
    expect((await call("/journal", dm)).json.entries.find((e: any) => e.id === r.id).text).toMatch(/DRAFT/);
    await call(`/recaps/${r.id}/show`, dm, "POST", {});
    expect((await call("/journal", ana)).json.entries.find((e: any) => e.id === r.id).text).toMatch(/DRAFT/);
  });

  it("an old log is trimmed, keeping the newest lines", () => {
    const s = new Store(mkdtempSync(join(tmpdir(), "azeroth-log-")));
    for (let i = 0; i < 6100; i++) s.appendLog({ at: i, from: "x", text: `line ${i}` });
    const l = s.readLog();
    expect(l.length).toBeLessThanOrEqual(6000);
    expect(l.at(-1)!.text).toBe("line 6099");
    expect(l.length).toBeGreaterThanOrEqual(5000);
  });
});
