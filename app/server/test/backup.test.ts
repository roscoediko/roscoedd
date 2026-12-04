// Backups: the whole table in one zip, put back exactly; the OpenAI key never in it; bad files refused untouched.
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadGameData } from "@azeroth/rules";
import { createApp } from "../src/api";
import { Store } from "../src/store";
import { unzip, KEEP_AUTO } from "../src/backup";
import { zip } from "../src/book";
import { WebSocket } from "ws";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../../data");
const read = (p: string) => JSON.parse(readFileSync(join(dataDir, p), "utf8"));
const data = loadGameData({
  rules: read("rules.json"), races: read("races.json"), backgrounds: read("backgrounds.json"), items: read("items.json"), bestiary: read("bestiary.json"),
  classIndex: read("classes/index.json"), classes: ["warrior", "rogue", "priest", "mage", "paladin"].map((c) => read(`classes/${c}.json`)),
});

let server: Server;
let base = "";
const dir = mkdtempSync(join(tmpdir(), "azeroth-backup-"));
let store: Store;
let dm = "", ana = "";

beforeAll(async () => {
  store = new Store(dir);
  const app = createApp(store, data, join(dir, "no-web"));
  server = createServer(app.handle);
  server.on("upgrade", app.upgrade);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
  dm = (await call("/register", undefined, "POST", { name: "Dm", pin: "1234" })).json.token;
  ana = (await call("/register", undefined, "POST", { name: "Ana", pin: "5678" })).json.token;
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

describe("backups", () => {
  it("only the DM can make or put back a backup", async () => {
    expect((await download("/backup", ana)).status).toBe(403);
    expect((await call("/backups", ana)).status).toBe(403);
    expect((await restore(Buffer.from("x"), ana)).status).toBe(403);
  });

  it("a backup holds every campaign, character and picture, but never the OpenAI key", async () => {
    await call("/characters", ana, "POST", hero("Garr"));
    await call("/art/key", dm, "POST", { key: "sk-test-secretsecretsecret" });
    expect(existsSync(join(dir, "secrets.json"))).toBe(true);
    const side = (await call("/campaigns", dm, "POST", { name: "Side story" })).json.id;
    await call("/characters", ana, "POST", hero("Side Hero"));
    store.saveAsset(Buffer.from("not really a picture"), "webp");
    await call(`/campaigns/main/activate`, dm, "POST", {});
    const b = await download("/backup", dm);
    expect(b.status).toBe(200);
    expect(b.type).toBe("application/zip");
    expect(b.name).toMatch(/heroes-of-azeroth-backup-\d{4}-\d{2}-\d{2}\.zip/);
    const files = [...unzip(b.buf).keys()];
    expect(files).toContain("azeroth-backup.json");
    expect(files).toContain("accounts.json");
    expect(files.some((f) => f.startsWith("characters/"))).toBe(true);
    expect(files.some((f) => f.startsWith(`campaigns/${side}/characters/`))).toBe(true);
    expect(files.some((f) => f.startsWith(`campaigns/${side}/assets/`) && f.endsWith(".webp"))).toBe(true);
    expect(files).not.toContain("secrets.json");
    expect(b.buf.includes(Buffer.from("sk-test-secret"))).toBe(false);
  });

  it("putting a backup back brings the table back exactly as it was, and keeps an undo copy", async () => {
    const saved = (await download("/backup", dm)).buf;
    const before = (await call("/characters", ana)).json.characters.map((c: any) => c.name).sort();
    // Things go wrong: a hero is deleted, another is made, the campaign is renamed.
    const garr = (await call("/characters", ana)).json.characters.find((c: any) => c.name === "Garr");
    await call(`/characters/${garr.id}`, ana, "DELETE");
    await call("/characters", ana, "POST", hero("Mistake"));
    expect((await call("/characters", ana)).json.characters.map((c: any) => c.name)).toEqual(["Mistake"]);
    const r = await restore(saved, dm);
    expect(r.status).toBe(200);
    expect(r.json.signedIn).toBe(true); // the DM stays signed in
    expect(r.json.undo).toMatch(/^before-restore-.*\.zip$/);
    expect((await call("/characters", ana)).json.characters.map((c: any) => c.name).sort()).toEqual(before);
    expect((await call("/campaigns", dm)).json.list.map((c: any) => c.name)).toContain("Side story");
    // The key is still on this laptop.
    expect(JSON.parse(readFileSync(join(dir, "secrets.json"), "utf8")).openai).toBe("sk-test-secretsecretsecret");
    // The undo copy is listed and puts the mistake back.
    const kept = (await call("/backups", dm)).json.backups.map((x: any) => x.name);
    expect(kept).toContain(r.json.undo);
    expect((await restore(null, dm, r.json.undo)).status).toBe(200);
    expect((await call("/characters", ana)).json.characters.map((c: any) => c.name)).toEqual(["Mistake"]);
    expect((await restore(saved, dm)).status).toBe(200);
  });

  it("after a restore, everyone else's live connection is closed (they reconnect with the restored logins)", async () => {
    const saved = (await download("/backup", dm)).buf;
    const ws = new WebSocket(base.replace("http", "ws") + `/ws?token=${ana}`);
    await new Promise((res, rej) => { ws.on("open", res); ws.on("error", rej); });
    const closed = new Promise<boolean>((res) => { ws.on("close", () => res(true)); setTimeout(() => res(false), 4000); });
    expect((await restore(saved, dm)).status).toBe(200);
    expect(await closed).toBe(true);
  });

  it("a file that isn't a backup is refused and nothing changes", async () => {
    const names = () => readdirSync(dir).sort();
    const was = names();
    for (const bad of [Buffer.from("hello"), zip([{ name: "notes.txt", data: Buffer.from("hi") }]),
      zip([{ name: "azeroth-backup.json", data: Buffer.from('{"app":"something-else"}') }, { name: "accounts.json", data: Buffer.from("[]") }])]) {
      const r = await restore(bad, dm);
      expect(r.status, r.json.error).toBe(400);
      expect(r.json.error).toMatch(/zip|backup/i);
    }
    expect(names()).toEqual(was);
    expect((await call("/characters", ana)).status).toBe(200);
  });

  it("a backup can't write outside the table's folder", async () => {
    const evil = zip([
      { name: "azeroth-backup.json", data: Buffer.from('{"app":"heroes-of-azeroth","version":1}') },
      { name: "accounts.json", data: readFileSync(join(dir, "accounts.json")) },
      { name: "../escaped.txt", data: Buffer.from("x") },
      { name: "/etc/escaped.txt", data: Buffer.from("x") },
      { name: "secrets.json", data: Buffer.from('{"openai":"sk-planted"}') },
    ]);
    expect((await restore(evil, dm)).status).toBe(200);
    expect(existsSync(join(dir, "..", "escaped.txt"))).toBe(false);
    expect(JSON.parse(readFileSync(join(dir, "secrets.json"), "utf8")).openai).toBe("sk-test-secretsecretsecret");
  });

  it("damaged files the app set aside survive a restore (they're in the backup)", async () => {
    writeFileSync(join(dir, "characters", "deadbeef.json.corrupt-1"), "{ half a sheet");
    const saved = (await download("/backup", dm)).buf;
    expect([...unzip(saved).keys()]).toContain("characters/deadbeef.json.corrupt-1");
    expect((await restore(saved, dm)).status).toBe(200);
    expect(existsSync(join(dir, "characters", "deadbeef.json.corrupt-1"))).toBe(true);
  });

  it("a broken backup (a name that's both a file and a folder) is refused before anything is touched", async () => {
    const before = readdirSync(join(dir, "characters")).sort();
    const bad = zip([
      { name: "azeroth-backup.json", data: Buffer.from('{"app":"heroes-of-azeroth","version":1}') },
      { name: "accounts.json", data: readFileSync(join(dir, "accounts.json")) },
      { name: "characters", data: Buffer.from("x") },
      { name: "characters/h.json", data: Buffer.from("{}") },
    ]);
    const r = await restore(bad, dm);
    expect(r.status).toBe(400);
    expect(r.json.error).toMatch(/both a file and a folder/);
    expect(readdirSync(join(dir, "characters")).sort()).toEqual(before);
    expect((await call("/characters", ana)).status).toBe(200);
  });

  it("a zip cut short is a plain error, not a crash", async () => {
    const good = (await download("/backup", dm)).buf;
    const cut = Buffer.concat([good.subarray(0, 200), good.subarray(good.length - 22)]);
    const r = await restore(cut, dm);
    expect(r.status).toBe(400);
    expect(r.json.error).toMatch(/damaged|zip|backup/i);
  });

  it("an automatic copy is saved once a day, and only the last week's are kept", () => {
    const made: string[] = [];
    for (let d = 1; d <= 10; d++) { const n = store.autoBackup(new Date(Date.UTC(2026, 11, d, 12))); if (n) made.push(n); }
    expect(made.length).toBe(10);
    expect(store.autoBackup(new Date(Date.UTC(2026, 11, 10, 18)))).toBeNull(); // already have today's
    const autos = store.listBackups().filter((b) => b.name.startsWith("auto-")).map((b) => b.name).sort();
    expect(autos.length).toBe(KEEP_AUTO);
    expect(autos[0]).toBe("auto-2026-12-04.zip");
    expect(autos.at(-1)).toBe("auto-2026-12-10.zip");
    // Backups never contain the backups folder.
    expect([...unzip(store.backup()).keys()].some((f) => f.startsWith("backups"))).toBe(false);
  });
});
