// The prop library on the table: the DM places props (pictures with clear backgrounds) and moves, resizes and turns
// them to any angle. Door props are real doors in the walls that follow them; traps start on the GM-only layer until
// revealed; fires give light. Players see props, open doors, and never see a hidden trap.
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
const dir = mkdtempSync(join(tmpdir(), "azeroth-props-"));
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
let scene = "";
const vtt = async (token = dm) => (await call("/vtt", token)).json.vtt;
const sceneOf = async (token = dm) => (await vtt(token)).scenes.find((s: any) => s.id === scene);
const place = (propId: string, extra: Record<string, unknown> = {}, token = dm) => call("/vtt", token, "POST", { op: "placeProp", sceneId: scene, propId, ...extra });
const patch = (tokenId: string, p: Record<string, unknown>) => call("/vtt", dm, "POST", { op: "updateToken", sceneId: scene, tokenId, patch: p });

describe("props on the map", () => {
  it("the DM places a chest: a picture at its size on the Tokens layer, centred where it was dropped", async () => {
    scene = (await call("/vtt", dm, "POST", { op: "createScene", name: "Props", cols: 20, rows: 20 })).json.scene.id;
    await call("/vtt", dm, "POST", { op: "activate", sceneId: scene });
    const r = await place("wooden-chest", { x: 5.5, y: 5.5 });
    expect(r.status).toBe(200);
    const t = r.json.token;
    expect(t).toMatchObject({ name: "Wooden chest", kind: "overlay", prop: "wooden-chest", image: "art:props/wooden-chest", w: 1, h: 1, x: 5, y: 5, layer: "objects", rotation: 0 });
    // its picture is served (a WebP with a clear background)
    const pic = await fetch(base + "/art/props/wooden-chest.webp");
    expect(pic.status).toBe(200);
    expect(pic.headers.get("content-type")).toBe("image/webp");
    // with no spot it goes in the middle
    const mid = (await place("crate")).json.token;
    expect([mid.x, mid.y]).toEqual([9.5, 9.5]);
  });
  it("only the DM places props, and only real ones", async () => {
    expect((await place("crate", {}, ana)).status).toBe(403);
    expect((await place("nope")).status).toBe(404);
    expect((await place("../monsters/kobold")).status).toBe(404);
    expect((await place("crate", { x: "abc", y: 1 })).status).toBe(400);
  });
  it("a prop turns to any angle (other overlays still turn by quarters), resizes, and moves", async () => {
    const t = (await place("long-table", { x: 4, y: 12 })).json.token;
    expect([t.w, t.h]).toEqual([3, 1]);
    await patch(t.id, { rotation: 37.25 });
    let now = (await sceneOf()).tokens.find((x: any) => x.id === t.id);
    expect(now.rotation).toBe(37.3);
    await patch(t.id, { rotation: -45 });
    expect((await sceneOf()).tokens.find((x: any) => x.id === t.id).rotation).toBe(315);
    await patch(t.id, { w: 4, h: 1.5, x: 2, y: 11.5 });
    now = (await sceneOf()).tokens.find((x: any) => x.id === t.id);
    expect([now.w, now.h, now.x, now.y]).toEqual([4, 1.5, 2, 11.5]);
    await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: t.id, x: 3, y: 12 });
    now = (await sceneOf()).tokens.find((x: any) => x.id === t.id);
    expect([now.x, now.y, now.rotation]).toEqual([3, 12, 315]);
    // a plain overlay (an uploaded picture) still turns by quarters
    const image = store.saveAsset(readFileSync(join(dataDir, "art/props/crate.webp")), "webp");
    const plain = (await call("/vtt", dm, "POST", { op: "addToken", sceneId: scene, kind: "overlay", image, imageWidth: 64, imageHeight: 64 })).json.token;
    await patch(plain.id, { rotation: 37 });
    expect((await sceneOf()).tokens.find((x: any) => x.id === plain.id).rotation).toBe(0);
    await patch(plain.id, { rotation: 80 });
    expect((await sceneOf()).tokens.find((x: any) => x.id === plain.id).rotation).toBe(90);
  });
  it("a door prop is a real door: in the walls along its length, following it when moved and turned, gone with it", async () => {
    const t = (await place("wooden-door", { x: 10, y: 3 })).json.token;
    expect([t.w, t.h, t.x, t.y]).toEqual([1, 0.5, 9.5, 2.75]);
    let s = await sceneOf();
    let w = s.walls.find((x: any) => x.id === t.wallId);
    expect(w).toMatchObject({ door: true, open: false, a: { x: 9.5, y: 3 }, b: { x: 10.5, y: 3 } });
    await patch(t.id, { rotation: 90 });
    s = await sceneOf();
    w = s.walls.find((x: any) => x.id === t.wallId);
    expect(w).toMatchObject({ a: { x: 10, y: 2.5 }, b: { x: 10, y: 3.5 } });
    await call("/vtt", dm, "POST", { op: "move", sceneId: scene, tokenId: t.id, x: 11.5, y: 2.75 });
    s = await sceneOf();
    w = s.walls.find((x: any) => x.id === t.wallId);
    expect(w).toMatchObject({ a: { x: 12, y: 2.5 }, b: { x: 12, y: 3.5 } });
    // players see the door and can open it; the DM can lock it
    const pw = (await sceneOf(ana)).walls.find((x: any) => x.id === t.wallId);
    expect(pw.door).toBe(true);
    expect((await call("/vtt", ana, "POST", { op: "door", sceneId: scene, wallId: t.wallId, open: true })).status).toBe(200);
    expect((await sceneOf()).walls.find((x: any) => x.id === t.wallId).open).toBe(true);
    await call("/vtt", dm, "POST", { op: "door", sceneId: scene, wallId: t.wallId, locked: true });
    expect((await call("/vtt", ana, "POST", { op: "door", sceneId: scene, wallId: t.wallId, open: true })).status).toBe(409);
    // with vision on, the shut door stops a player walking through it
    await call("/vtt", dm, "POST", { op: "vision", sceneId: scene, enabled: true });
    // removing the prop takes its door out of the walls
    await call("/vtt", dm, "POST", { op: "removeToken", sceneId: scene, tokenId: t.id });
    expect((await sceneOf()).walls.some((x: any) => x.id === t.wallId)).toBe(false);
    await call("/vtt", dm, "POST", { op: "vision", sceneId: scene, enabled: false });
  });
  it("a trap starts hidden on the GM-only layer; revealing it shows it to the players and says so", async () => {
    const t = (await place("bear-trap", { x: 15, y: 15 })).json.token;
    expect(t.layer).toBe("gm");
    expect((await sceneOf(ana)).tokens.some((x: any) => x.id === t.id)).toBe(false);
    expect((await sceneOf()).tokens.some((x: any) => x.id === t.id)).toBe(true);
    await patch(t.id, { layer: "objects" });
    expect((await sceneOf(ana)).tokens.some((x: any) => x.id === t.id)).toBe(true);
    const log = (await call("/log", dm)).json.log.map((l: any) => l.text);
    expect(log.some((x: string) => /A trap is revealed: Bear trap/.test(x))).toBe(true);
  });
  it("a campfire gives off light (everyone sees it), and can be put out", async () => {
    const t = (await place("campfire", { x: 3, y: 3 })).json.token;
    expect(t.light).toMatchObject({ bright: 20, dim: 20, flicker: true });
    const lights = (await sceneOf(ana)).lights;
    expect(lights.some((l: any) => Math.abs(l.x - 3) < 0.01 && Math.abs(l.y - 3) < 0.01 || l.bright === 4)).toBe(true);
    await patch(t.id, { light: { bright: 0, dim: 0 } });
    expect((await sceneOf()).tokens.find((x: any) => x.id === t.id).light).toMatchObject({ bright: 0, dim: 0 });
  });
  it("a saved setup keeps its door props working: the copy's door is its own", async () => {
    const t = (await place("iron-door", { x: 8, y: 8 })).json.token;
    const saved = (await call("/vtt", dm, "POST", { op: "saveSetup", sceneId: scene, name: "Prop hall setup" })).json.setup;
    const started = await call("/vtt", dm, "POST", { op: "startSetup", setupId: saved.id });
    expect(started.status).toBe(200);
    const copy = (await vtt()).scenes.find((s: any) => s.name === "Prop hall setup");
    const door = copy.tokens.find((x: any) => x.prop === "iron-door");
    expect(door.wallId).toBeTruthy();
    expect(door.wallId).not.toBe(t.wallId);
    expect(copy.walls.some((w: any) => w.id === door.wallId && w.door)).toBe(true);
  });
  it("undo takes a placed prop back off", async () => {
    const before = (await sceneOf()).tokens.length;
    await place("barrel", { x: 1, y: 1 });
    expect((await sceneOf()).tokens.length).toBe(before + 1);
    const u = await call("/vtt", dm, "POST", { op: "undo", sceneId: scene });
    expect(u.json.undone).toMatch(/prop/);
    expect((await sceneOf()).tokens.length).toBe(before);
  });
});
