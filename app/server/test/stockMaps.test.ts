// Stock battle maps: the DM picks one of the 25 ready-made maps and it becomes a new scene with its picture.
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
const dir = mkdtempSync(join(tmpdir(), "azeroth-stock-"));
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
describe("stock battle maps", () => {
  it("the DM adds a stock map: a new 1536 × 1024 scene with a 64px grid and its own copy of the picture", async () => {
    const r = await call("/vtt", dm, "POST", { op: "createStockScene", mapId: "campsite-night" });
    expect(r.status).toBe(200);
    const s = r.json.scene;
    expect(s.name).toBe("Campsite at night");
    expect([s.width, s.height, s.grid.size]).toEqual([1536, 1024, 64]);
    expect(s.image).toMatch(/^[a-f0-9]+\.webp$/);
    const pic = await fetch(base + "/media/" + s.image + "?t=" + dm);
    expect(pic.status).toBe(200);
    const original = readFileSync(join(dataDir, "art/stock-maps/campsite-night.webp"));
    expect(Buffer.from(await pic.arrayBuffer()).equals(original)).toBe(true);
    const vtt = (await call("/vtt", dm)).json.vtt;
    expect(vtt.scenes.some((x: any) => x.id === s.id)).toBe(true);
    expect(vtt.activeScene).toBe(s.id); // the first map becomes the party's map
  });
  it("a second one doesn't move the party unless asked, and can take its own name", async () => {
    const before = (await call("/vtt", dm)).json.vtt.activeScene;
    const r = await call("/vtt", dm, "POST", { op: "createStockScene", mapId: "inn-common-room", name: "The Scarlet Raven" });
    expect(r.json.scene.name).toBe("The Scarlet Raven");
    expect((await call("/vtt", dm)).json.vtt.activeScene).toBe(before);
    const moved = await call("/vtt", dm, "POST", { op: "createStockScene", mapId: "crypt", activate: true });
    expect((await call("/vtt", dm)).json.vtt.activeScene).toBe(moved.json.scene.id);
  });
  it("players can't add them, and an unknown or crafted id is refused", async () => {
    expect((await call("/vtt", ana, "POST", { op: "createStockScene", mapId: "crypt" })).status).toBe(403);
    expect((await call("/vtt", dm, "POST", { op: "createStockScene", mapId: "nope" })).status).toBe(404);
    expect((await call("/vtt", dm, "POST", { op: "createStockScene", mapId: "../monsters/kobold" })).status).toBe(404);
    expect((await call("/vtt", dm, "POST", { op: "createStockScene" })).status).toBe(404);
  });
});
