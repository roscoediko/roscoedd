import { mkdtempSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadGameData } from "@azeroth/rules";
import { createApp } from "../src/api";
import { BOOK_PARTS, toXhtml } from "../src/book";
import { Store } from "../src/store";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../../data");
const read = (p: string) => JSON.parse(readFileSync(join(dataDir, p), "utf8"));
const data = loadGameData({
  rules: read("rules.json"), races: read("races.json"), backgrounds: read("backgrounds.json"), items: read("items.json"), bestiary: read("bestiary.json"),
  classIndex: read("classes/index.json"), classes: ["warrior"].map((c) => read(`classes/${c}.json`)),
});

let server: Server;
let base = "";
beforeAll(async () => {
  const app = createApp(new Store(mkdtempSync(join(tmpdir(), "azeroth-book-"))), data, "/nonexistent");
  server = createServer(app.handle);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://localhost:${(server.address() as any).port}`;
});
afterAll(() => server.close());

const req = (path: string, token?: string, method = "GET", body?: unknown) =>
  fetch(base + "/api" + path, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body ? JSON.stringify(body) : undefined });
const register = async (name: string) => (await (await req("/register", undefined, "POST", { name, pin: "1234" })).json()) as { token: string; account: { id: string } };

/** The files inside a zip (enough of a reader to check our own EPUB). */
function unzip(buf: Buffer): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) {
    const method = buf.readUInt16LE(i + 8), size = buf.readUInt32LE(i + 18), nameLen = buf.readUInt16LE(i + 26), extra = buf.readUInt16LE(i + 28);
    const name = buf.subarray(i + 30, i + 30 + nameLen).toString("utf8");
    const body = buf.subarray(i + 30 + nameLen + extra, i + 30 + nameLen + extra + size);
    out.set(name, method === 8 ? inflateRawSync(body) : Buffer.from(body));
    i += 30 + nameLen + extra + size;
  }
  return out;
}

describe("the rulebook", () => {
  let dm = "", player = "", playerId = "";
  it("needs an account", async () => {
    dm = (await register("Dungeon Master")).token;
    const p = await register("Player One");
    player = p.token; playerId = p.account.id;
    expect((await req("/book")).status).toBe(401);
  });

  it("players get the player's chapters; the DM's chapters stay hidden", async () => {
    const b = await (await req("/book", player)).json();
    expect(b.full).toBe(false);
    const headers = b.parts.map((p: any) => p.header);
    expect(headers).toContain("Core Rules");
    expect(headers).toContain("Classes · Mage");
    expect(headers).toContain("The World of Azeroth");
    expect(headers).not.toContain("Bestiary");
    expect(headers).not.toContain("Monsters of Azeroth");
    expect(b.parts.every((p: any) => !p.dmOnly)).toBe(true);
    expect(headers).not.toContain("The Defias Brotherhood");
    expect(JSON.stringify(b)).not.toMatch(/<h1 id=\\"p\d+\\">Chapter (9|10):|For the DM&#39;s eyes only/);
    // Every heading has an id for the contents list and search.
    const core = b.parts.find((p: any) => p.header === "Core Rules");
    expect(core.sections.length).toBeGreaterThan(10);
    for (const s of core.sections) expect(core.html).toContain(`id="${s.id}"`);
  });

  it("the DM gets everything, campaign guides included", async () => {
    const b = await (await req("/book", dm)).json();
    expect(b.full).toBe(true);
    const headers = b.parts.map((p: any) => p.header);
    expect(headers).toEqual(expect.arrayContaining(["Bestiary", "Monsters of Azeroth", "The Defias Brotherhood"]));
    expect(b.parts.length).toBeGreaterThanOrEqual(BOOK_PARTS.length);
    expect(JSON.stringify(b)).toMatch(/<h1 id=\\"p\d+\\">Chapter (9|10):/); // the same check the players' book passes
  });

  it("only the DM can flag a player for the DM's chapters, and can take it back", async () => {
    expect((await req(`/accounts/${playerId}/book`, player, "POST", { full: true })).status).toBe(403);
    const on = await (await req(`/accounts/${playerId}/book`, dm, "POST", { full: true })).json();
    expect(on.account.fullBook).toBe(true);
    let b = await (await req("/book", player)).json();
    expect(b.full).toBe(true);
    expect(b.parts.map((p: any) => p.header)).toContain("Bestiary");
    // The DM sees the flag in the account list.
    const list = await (await req("/characters", dm)).json();
    expect(list.accounts.find((a: any) => a.id === playerId).fullBook).toBe(true);
    await req(`/accounts/${playerId}/book`, dm, "POST", { full: false });
    b = await (await req("/book", player)).json();
    expect(b.full).toBe(false);
    expect(b.parts.map((p: any) => p.header)).not.toContain("Bestiary");
    expect((await req(`/accounts/nobody/book`, dm, "POST", { full: true })).status).toBe(404);
  });

  it("the book's version changes with the edition, so a saved copy knows to refresh", async () => {
    const p = await (await req("/book", player)).json(), d = await (await req("/book", dm)).json();
    expect(p.version).not.toBe(d.version);
  });

  it("downloads as a valid EPUB: the player's guide for players, the full book for the DM", async () => {
    const res = await req("/book.epub", player);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/epub+zip");
    expect(res.headers.get("content-disposition")).toContain("players-guide.epub");
    const buf = Buffer.from(await res.arrayBuffer());
    // The "mimetype" entry comes first and is stored, so readers can recognise the file.
    expect(buf.subarray(30, 38).toString()).toBe("mimetype");
    expect(buf.readUInt16LE(8)).toBe(0);
    const files = unzip(buf);
    expect(files.get("mimetype")!.toString()).toBe("application/epub+zip");
    expect(files.get("META-INF/container.xml")!.toString()).toContain("OEBPS/content.opf");
    const opf = files.get("OEBPS/content.opf")!.toString();
    // Everything the package lists is in the file.
    for (const [, href] of opf.matchAll(/href="([^"]+)"/g)) expect(files.has(`OEBPS/${href}`)).toBe(true);
    const all = [...files.entries()].filter(([n]) => n.endsWith(".xhtml")).map(([, b]) => b.toString()).join("\n");
    expect(all).toContain("Core Rules");
    expect(all).not.toMatch(/<h1 id="p\d+">Chapter (9|10):/);
    // XHTML: no unclosed empty elements.
    expect(all).not.toMatch(/<(br|hr|img|input)(\s[^>]*)?(?<!\/)>/);

    const full = unzip(Buffer.from(await (await req("/book.epub", dm)).arrayBuffer()));
    const fullText = [...full.entries()].filter(([n]) => n.endsWith(".xhtml")).map(([, b]) => b.toString()).join("\n");
    expect(fullText).toMatch(/<h1 id="p\d+">Chapter 10: Monsters/);
    // The campaign guide's NPC portraits go in as pictures.
    expect([...full.keys()].some((n) => /OEBPS\/img\d+\.webp$/.test(n))).toBe(true);
  });

  it("makes marked's HTML into XHTML", () => {
    expect(toXhtml('<p>a<br>b</p><hr><img src="x.png" alt="y"><input type="checkbox" checked="" disabled="">'))
      .toBe('<p>a<br />b</p><hr /><img src="x.png" alt="y" /><input type="checkbox" checked="checked" disabled="disabled" />');
  });
});
