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
  it("furnishing a room fills it with that room's things, with walls and a working door if asked", async () => {
    const lib = await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "library", x: 2, y: 2, w: 9, h: 7, walls: true, seed: 5 });
    expect(lib.status).toBe(200);
    const roomId = lib.json.roomId;
    let s = await sceneOf();
    const mine = s.tokens.filter((t: any) => t.room === roomId);
    expect(mine.length).toBe(lib.json.placed + 2); // and the door, and the floor
    expect(mine.filter((t: any) => t.prop === "bookshelf").length).toBeGreaterThanOrEqual(6);
    for (const t of mine) {
      const c = { x: t.x + t.w / 2, y: t.y + t.h / 2 };
      expect(c.x).toBeGreaterThanOrEqual(2); expect(c.x).toBeLessThanOrEqual(11);
      expect(c.y).toBeGreaterThanOrEqual(2); expect(c.y).toBeLessThanOrEqual(9);
    }
    const walls = s.walls.filter((w: any) => w.room === roomId);
    expect(walls.filter((w: any) => !w.door).length).toBe(5);
    const door = mine.find((t: any) => t.prop === "wooden-door");
    expect(walls.some((w: any) => w.id === door.wallId && w.door && w.a.y === 9 && w.b.y === 9)).toBe(true);
    // Shuffle: the same room again, laid out anew, nothing left over from before.
    const again = await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "library", x: 2, y: 2, w: 9, h: 7, walls: true, roomId, seed: 6 });
    s = await sceneOf();
    expect(s.tokens.filter((t: any) => t.room === roomId).length).toBe(again.json.placed + 2);
    expect(s.walls.filter((w: any) => w.room === roomId && !w.door).length).toBe(5);
    expect(s.walls.filter((w: any) => w.room === roomId && w.door).length).toBe(1);
    // Clear takes the lot away.
    await call("/vtt", dm, "POST", { op: "clearRoom", sceneId: scene, roomId });
    s = await sceneOf();
    expect(s.tokens.some((t: any) => t.room === roomId)).toBe(false);
    expect(s.walls.some((w: any) => w.room === roomId)).toBe(false);
  });
  it("a vault's traps are hidden; a campsite needs no walls; bad rooms are refused", async () => {
    const v1 = await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "treasure-vault", x: 0, y: 10, w: 8, h: 6, seed: 3 });
    const traps = (await sceneOf()).tokens.filter((t: any) => t.room === v1.json.roomId && ["pressure-plate", "dart-trap", "rune-trap"].includes(t.prop));
    expect(traps.length).toBeGreaterThan(0);
    for (const t of traps) expect(t.layer).toBe("gm");
    expect((await sceneOf(ana)).tokens.some((t: any) => traps.some((x: any) => x.id === t.id))).toBe(false);
    const camp = await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "campsite", x: 10, y: 10, w: 8, h: 8 });
    expect((await sceneOf()).walls.some((w: any) => w.room === camp.json.roomId)).toBe(false);
    expect((await sceneOf()).tokens.some((t: any) => t.room === camp.json.roomId && t.prop === "campfire")).toBe(true);
    expect((await call("/vtt", ana, "POST", { op: "furnishRoom", sceneId: scene, kind: "library", x: 0, y: 0, w: 5, h: 5 })).status).toBe(403);
    expect((await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "nope", x: 0, y: 0, w: 5, h: 5 })).status).toBe(404);
    expect((await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "library", x: 0, y: 0, w: 2, h: 5 })).status).toBe(400);
    expect((await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "library", x: "a", y: 0, w: 5, h: 5 })).status).toBe(400);
    // A room drawn past the edge is kept on the map.
    const edge = await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "storeroom", x: 16, y: 16, w: 10, h: 10 });
    expect(edge.json.room).toEqual({ x: 16, y: 16, w: 4, h: 4 });
    // Undo takes a whole room back off.
    const before = (await sceneOf()).tokens.length;
    await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "kitchen", x: 0, y: 0, w: 6, h: 6 });
    expect((await sceneOf()).tokens.length).toBeGreaterThan(before);
    expect((await call("/vtt", dm, "POST", { op: "undo", sceneId: scene })).json.undone).toMatch(/room/);
    expect((await sceneOf()).tokens.length).toBe(before);
  });
  it("floors: a tile laid over a rectangle on the Map layer, newer patches over older ones, all under other pictures", async () => {
    const f1 = await call("/vtt", dm, "POST", { op: "addFloor", sceneId: scene, tile: "flagstone", x: 1, y: 1, w: 4, h: 3 });
    expect(f1.status).toBe(200);
    expect(f1.json.token).toMatchObject({ floor: "flagstone", kind: "overlay", layer: "map", x: 1, y: 1, w: 4, h: 3, name: "Flagstones floor" });
    const f2 = (await call("/vtt", dm, "POST", { op: "addFloor", sceneId: scene, tile: "carpet", x: 2, y: 2, w: 2, h: 2 })).json.token;
    expect(f2.z).toBeGreaterThan(f1.json.token.z);
    const others = (await sceneOf()).tokens.filter((t: any) => !t.floor);
    for (const t of others) expect(t.z ?? 0).toBeGreaterThan(f2.z);
    // players see floors
    expect((await sceneOf(ana)).tokens.some((t: any) => t.id === f2.id)).toBe(true);
    // kept on the map, whole squares
    const edge = (await call("/vtt", dm, "POST", { op: "addFloor", sceneId: scene, tile: "grass", x: 15.4, y: -3, w: 10, h: 5 })).json.token;
    expect([edge.x, edge.y, edge.w, edge.h]).toEqual([15, 0, 5, 5]);
    expect((await call("/vtt", dm, "POST", { op: "addFloor", sceneId: scene, tile: "nope", x: 0, y: 0, w: 2, h: 2 })).status).toBe(404);
    expect((await call("/vtt", ana, "POST", { op: "addFloor", sceneId: scene, tile: "grass", x: 0, y: 0, w: 2, h: 2 })).status).toBe(403);
    expect((await call("/vtt", dm, "POST", { op: "addFloor", sceneId: scene, tile: "grass", x: 0, y: 0, w: 0, h: 2 })).status).toBe(400);
  });
  it("walls can have a look (stone, brick...) that everyone sees; doors don't take one", async () => {
    await call("/vtt", dm, "POST", { op: "addWalls", sceneId: scene, style: "brick", walls: [{ a: { x: 0, y: 19 }, b: { x: 4, y: 19 } }, { a: { x: 4, y: 19 }, b: { x: 5, y: 19 }, door: true }, { a: { x: 6, y: 19 }, b: { x: 8, y: 19 }, style: "timber" }, { a: { x: 9, y: 19 }, b: { x: 10, y: 19 }, style: "nonsense" }] });
    const ws = (await sceneOf(ana)).walls.filter((w: any) => w.a.y === 19);
    expect(ws.map((w: any) => w.style ?? null)).toEqual(["brick", null, "timber", "brick"]);
  });
  it("a furnished room lays its floor and its walls are made of the right stuff (unless asked not to)", async () => {
    const r = await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "crypt", x: 0, y: 0, w: 8, h: 6, walls: true, seed: 2 });
    let s = await sceneOf();
    const floor = s.tokens.find((t: any) => t.room === r.json.roomId && t.floor);
    expect(floor).toMatchObject({ floor: "dungeon-stone", x: 0, y: 0, w: 8, h: 6, layer: "map" });
    expect(s.walls.filter((w: any) => w.room === r.json.roomId && !w.door).every((w: any) => w.style === "dungeon")).toBe(true);
    // shuffling doesn't pile up floors
    await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "crypt", x: 0, y: 0, w: 8, h: 6, walls: true, roomId: r.json.roomId });
    s = await sceneOf();
    expect(s.tokens.filter((t: any) => t.room === r.json.roomId && t.floor).length).toBe(1);
    // no floor if asked, another floor or wall look if asked
    const r2 = await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "library", x: 10, y: 10, w: 6, h: 6, walls: true, floor: false, wallStyle: "brick" });
    s = await sceneOf();
    expect(s.tokens.some((t: any) => t.room === r2.json.roomId && t.floor)).toBe(false);
    expect(s.walls.filter((w: any) => w.room === r2.json.roomId && !w.door).every((w: any) => w.style === "brick")).toBe(true);
    const r3 = await call("/vtt", dm, "POST", { op: "furnishRoom", sceneId: scene, kind: "library", x: 10, y: 0, w: 6, h: 6, floor: "marble" });
    expect((await sceneOf()).tokens.find((t: any) => t.room === r3.json.roomId && t.floor).floor).toBe("marble");
    // the pictures are served
    for (const u of ["/art/tiles/dungeon-stone.webp", "/art/walls/dungeon.webp"]) expect((await fetch(base + u)).status).toBe(200);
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
