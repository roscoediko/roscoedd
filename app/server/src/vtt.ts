// The tabletop on the server: scenes and tokens, picture uploads, and live updates.
// The DM builds scenes and places anything; players move their own character's token on the active scene.

import { createReadStream, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname } from "node:path";
import {
  defaultGrid, derive, LAYERS, snap, TOKEN_COLORS, tokensForEncounter, vttView, freeSquares,
  type Character, type Encounter, type GameData, type Layer, type Scene, type Token, type VttState,
} from "@azeroth/rules";
import { newId, type Account, type Store } from "./store";

export class VttError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const MAX_UPLOAD = 15 * 1024 * 1024;
const ASSET_MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };

const int = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
const color = (v: unknown, fallback: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
const layer = (v: unknown, fallback: Layer): Layer => (LAYERS.some((l) => l.id === v) ? (v as Layer) : fallback);
const name = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 40) : fallback);

interface Deps {
  data: GameData;
  store: Store;
  /** Send to every connected viewer: (account) => message, or undefined to skip them. */
  broadcast(build: (acc: Account) => unknown): void;
  pushLog(text: string, from: string): void;
}

export function createVtt({ data, store, broadcast, pushLog }: Deps) {
  const bars = (id: string) => {
    const c = store.getCharacter(id);
    if (!c) return undefined;
    const s = derive(c, data);
    return {
      hp: c.state.hp, hpMax: s.hpMax, tempHp: c.state.tempHp,
      resource: { value: c.state.resource, max: s.resource.max, kind: s.resource.kind },
      conditions: c.state.conditions, owner: c.owner,
    };
  };
  const viewFor = (acc: Account) => vttView(store.getVtt(), store.getEncounter(), bars, acc.role === "dm");

  // Many changes can land at once (a party rest saves every character): send one update.
  let queued = false;
  function push() {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      broadcast((acc) => ({ type: "vtt", vtt: viewFor(acc) }));
    }, 30);
  }

  function save(v: VttState) {
    store.saveVtt(v);
    push();
  }

  const sceneOf = (v: VttState, id: unknown) => {
    const s = v.scenes.find((x) => x.id === id);
    if (!s) throw new VttError(404, "That map is gone.");
    return s;
  };
  const tokenOf = (s: Scene, id: unknown) => {
    const t = s.tokens.find((x) => x.id === id);
    if (!t) throw new VttError(404, "That token is gone.");
    return t;
  };

  /** Everyone in the fight gets a token on the active map (near the middle of it, or of the party). */
  function placeEncounter(e: Encounter, sceneId?: string, near?: { x: number; y: number }) {
    const v = store.getVtt();
    const s = v.scenes.find((x) => x.id === (sceneId ?? v.activeScene));
    if (!s) return 0;
    const party = s.tokens.filter((t) => t.kind === "character");
    const at = near ?? (party.length
      ? { x: party.reduce((a, t) => a + t.x, 0) / party.length, y: party.reduce((a, t) => a + t.y, 0) / party.length }
      : { x: (s.width / s.grid.size) / 2, y: (s.height / s.grid.size) / 2 });
    const add = tokensForEncounter(s, e, at);
    if (!add.length) return 0;
    s.tokens.push(...add.map((t) => ({ ...t, id: newId() })));
    save(v);
    return add.length;
  }

  /** Called after the initiative tracker changes: hidden monsters live on the GM layer, revealed ones on Tokens. */
  function onEncounter(e: Encounter, placeNew: boolean) {
    const v = store.getVtt();
    let changed = false;
    for (const s of v.scenes) for (const t of s.tokens) {
      const m = t.entryKey ? e.entries.find((x) => x.key === t.entryKey)?.monster : undefined;
      if (!m) continue;
      const want: Layer = m.hidden ? "gm" : t.layer === "gm" ? "objects" : t.layer;
      if (want !== t.layer) { t.layer = want; changed = true; }
      if (m.name !== t.name) { t.name = m.name; changed = true; }
    }
    if (changed) save(v);
    if (placeNew) placeEncounter(e);
    push();
  }

  async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
    const chunks: Buffer[] = [];
    let n = 0;
    for await (const chunk of req) {
      n += chunk.length;
      if (n > limit) throw new VttError(413, "That picture is too big (15 MB at most).");
      chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks);
  }

  /** Map and token pictures. Image tags can't send a header, so the sign-in token comes in the address. */
  function serveAsset(req: IncomingMessage, res: ServerResponse, file: string): boolean {
    const url = new URL(req.url ?? "/", "http://x");
    if (!store.byToken(url.searchParams.get("t") ?? undefined)) { res.writeHead(401); res.end(); return true; }
    const path = store.assetPath(file);
    if (!path) { res.writeHead(404); res.end(); return true; }
    res.writeHead(200, { "content-type": ASSET_MIME[extname(path)] ?? "application/octet-stream", "content-length": statSync(path).size, "cache-control": "private, max-age=31536000, immutable" });
    createReadStream(path).pipe(res);
    return true;
  }

  async function handle(acc: Account, req: IncomingMessage, path: string, method: string, body: () => Promise<any>): Promise<unknown | undefined> {
    if (path === "/api/vtt" && method === "GET") return { vtt: viewFor(acc) };
    if (path === "/api/vtt/asset" && method === "POST") {
      if (acc.role !== "dm") throw new VttError(403, "Only the DM uploads pictures.");
      const ext = IMAGE_TYPES[String(req.headers["content-type"] ?? "").split(";")[0]];
      if (!ext) throw new VttError(400, "Use a PNG, JPEG, WebP or GIF picture.");
      const bytes = await readBody(req, MAX_UPLOAD);
      if (!bytes.length) throw new VttError(400, "That file is empty.");
      return { file: store.saveAsset(bytes, ext) };
    }
    if (path !== "/api/vtt" || method !== "POST") return undefined;

    const b = await body();
    const v = store.getVtt();
    const dm = acc.role === "dm";
    const dmOnly = () => { if (!dm) throw new VttError(403, "Only the DM can do that."); };

    switch (b.op) {
      // ----- players: move your own character
      case "move": {
        const s = sceneOf(v, b.sceneId);
        const t = tokenOf(s, b.tokenId);
        if (!dm) {
          const c = t.characterId ? store.getCharacter(t.characterId) : undefined;
          if (!c || c.owner !== acc.id || s.id !== v.activeScene || t.layer !== "objects") throw new VttError(403, "You can only move your own token.");
        }
        Object.assign(t, snap(s, Number(b.x), Number(b.y), t.size));
        save(v);
        return { ok: true };
      }
      // ----- the DM's scenes
      case "createScene": {
        dmOnly();
        const image = typeof b.image === "string" && store.assetPath(b.image) ? b.image : undefined;
        const grid = defaultGrid();
        // A plain grid without a picture: 30 by 20 squares unless told otherwise.
        const width = image ? int(b.width, 50, 20000, 1400) : int(b.cols, 5, 200, 30) * grid.size;
        const height = image ? int(b.height, 50, 20000, 1000) : int(b.rows, 5, 200, 20) * grid.size;
        const s: Scene = { id: newId(), name: name(b.name, "New map"), image, width, height, grid, tokens: [] };
        v.scenes.push(s);
        if (!v.activeScene) v.activeScene = s.id;
        save(v);
        return { scene: s };
      }
      case "updateScene": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        if (b.name != null) s.name = name(b.name, s.name);
        if (b.grid && typeof b.grid === "object") {
          const g = b.grid;
          s.grid = {
            size: int(g.size ?? s.grid.size, 10, 400, s.grid.size),
            offsetX: int(g.offsetX ?? s.grid.offsetX, 0, 400, 0),
            offsetY: int(g.offsetY ?? s.grid.offsetY, 0, 400, 0),
            feet: int(g.feet ?? s.grid.feet, 1, 100, 5),
            show: g.show == null ? s.grid.show : !!g.show,
          };
          s.grid.offsetX %= s.grid.size;
          s.grid.offsetY %= s.grid.size;
        }
        save(v);
        return { ok: true };
      }
      case "deleteScene": {
        dmOnly();
        sceneOf(v, b.sceneId);
        v.scenes = v.scenes.filter((x) => x.id !== b.sceneId);
        if (v.activeScene === b.sceneId) v.activeScene = v.scenes[0]?.id ?? null;
        save(v);
        return { ok: true };
      }
      case "activate": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        v.activeScene = s.id;
        save(v);
        pushLog(`The map changes to ${s.name}.`, acc.name);
        return { ok: true };
      }
      // ----- the DM's tokens
      case "addToken": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const c = typeof b.characterId === "string" ? store.getCharacter(b.characterId) : undefined;
        if (c && s.tokens.some((t) => t.characterId === c.id)) throw new VttError(409, `${c.name} is already on this map.`);
        const size = int(b.size, 1, 6, 1);
        const at = b.x == null ? freeSquares(s, { x: s.width / s.grid.size / 2, y: s.height / s.grid.size / 2 }, 1)[0] : snap(s, Number(b.x), Number(b.y), size);
        const t: Token = {
          id: newId(), name: c ? c.name : name(b.name, "Token"), ...at, size,
          layer: layer(b.layer, "objects"), kind: c ? "character" : "object",
          ...(c ? { characterId: c.id } : {}), color: color(b.color, c ? TOKEN_COLORS[1] : TOKEN_COLORS[7]),
          ...(typeof b.image === "string" && store.assetPath(b.image) ? { image: b.image } : {}),
        };
        s.tokens.push(t);
        save(v);
        return { token: t };
      }
      case "updateToken": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const t = tokenOf(s, b.tokenId);
        const p = b.patch ?? {};
        if (p.name != null) t.name = name(p.name, t.name);
        if (p.size != null) t.size = int(p.size, 1, 6, t.size);
        if (p.layer != null) t.layer = layer(p.layer, t.layer);
        if (p.color != null) t.color = color(p.color, t.color);
        if (p.image === null) delete t.image;
        else if (typeof p.image === "string" && store.assetPath(p.image)) t.image = p.image;
        Object.assign(t, snap(s, p.x ?? t.x, p.y ?? t.y, t.size));
        save(v);
        return { ok: true };
      }
      case "removeToken": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        s.tokens = s.tokens.filter((t) => t.id !== b.tokenId);
        save(v);
        return { ok: true };
      }
      case "placeEncounter": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const n = placeEncounter(store.getEncounter(), s.id, b.x == null ? undefined : { x: Number(b.x), y: Number(b.y) });
        return { placed: n };
      }
      case "addParty": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const missing = store.characterList().filter((c) => !s.tokens.some((t) => t.characterId === c.id));
        const spots = freeSquares(s, b.x == null ? { x: s.width / s.grid.size / 2, y: s.height / s.grid.size / 2 } : { x: Number(b.x), y: Number(b.y) }, missing.length);
        missing.forEach((c, i) => s.tokens.push({ id: newId(), name: c.name, ...spots[i], size: 1, layer: "objects", kind: "character", characterId: c.id, color: TOKEN_COLORS[1 + (i % 6)] }));
        save(v);
        return { placed: missing.length };
      }
      case "clearMonsters": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const live = new Set(store.getEncounter().entries.map((x) => x.key));
        s.tokens = s.tokens.filter((t) => t.kind !== "monster" || (t.entryKey && live.has(t.entryKey)));
        save(v);
        return { ok: true };
      }
      default: throw new VttError(400, "Unknown map action.");
    }
  }

  /** Pings and the ruler: passed straight on to the others looking at that map. */
  function relay(acc: Account, msg: any) {
    const v = store.getVtt();
    const sceneId = String(msg.sceneId ?? "");
    if (!v.scenes.some((s) => s.id === sceneId)) return;
    const pt = (p: any) => (p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)) ? { x: Number(p.x), y: Number(p.y) } : null);
    const out = msg.type === "ping"
      ? { type: "ping", sceneId, from: acc.name, at: pt(msg.at) }
      : { type: "ruler", sceneId, from: acc.name, a: pt(msg.a), b: pt(msg.b) };
    if (msg.type === "ping" && !out.at) return;
    // A map the players can't see (the DM preparing one) only goes to the DM.
    broadcast((viewer) => (viewer.id === acc.id ? undefined : viewer.role === "dm" || sceneId === v.activeScene ? out : undefined));
  }

  return { handle, serveAsset, push, onEncounter, placeEncounter, relay };
}

export type Vtt = ReturnType<typeof createVtt>;
export type { Character };
