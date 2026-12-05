// The tabletop on the server: scenes and tokens, picture uploads, and live updates.
// The DM builds scenes and places anything; players move their own character's token on the active scene.

import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join } from "node:path";
import { inArea, mountedSpeed, stockMap, prop as propOf, propImage, propDoorLine, snapAngle, roomKind, furnishRoom, roomWalls, floorTile, wallStyle, type Prop,
  defaultGrid, builtInMonsterArt, derive, distanceFeet, diagonals, placeToken, spawn, upsert, exploreFrom, sceneViewers, sightActive, LAYERS, simplify, wallBetween, LIGHTS, type Pt, type Wall, sceneFor, raceSpeed, TEMPLATE_KINDS, current, overlaySize, snap, snapOverlay, TOKEN_COLORS, tokensForEncounter, vttView, freeSquares, monsterFamily, cleanAura, cleanWeather, burnKey, LIGHT_BURN, type Light,
  areaOfAbility, areaOfBoon, areaOfMonsterFeature, resolveArea, useAbility, continueChannel, placeTotem, takeDamage, heal, toggleCondition, boonRank, findBoon, tokensInTemplate, type AreaSpell, type AreaTarget,
  type Character, type Encounter, type Template, type GameData, type Layer, type Scene, type Token, type VttState,
} from "@azeroth/rules";
import { newId, type Account, type Store } from "./store";
import { ART_DIR, builtInArt } from "./art";

/** Ops that aren't map edits (or are the players' own), so they aren't undone. */
const NO_UNDO = new Set(["time", "fog-noop", "activate", "sendPlayer", "saveSetup", "startSetup", "deleteSetup", "door", "setLight", "draw", "erase", "addTemplate", "removeTemplate", "castArea", "pulseArea"]);
const UNDO_LABEL: Record<string, string> = {
  move: "moving a token", moveMany: "moving tokens", addToken: "adding a token", updateToken: "changing a token", removeToken: "removing a token",
  addWalls: "adding walls", removeWall: "removing a wall", clearWalls: "clearing walls", fog: "fog", addLight: "placing a light",
  createStockScene: "a new map", placeProp: "placing a prop", furnishRoom: "furnishing a room", addFloor: "laying a floor", clearRoom: "clearing a room", addZone: "a lighting zone", removeZone: "removing a zone", removeZoneAt: "removing a zone", clearZones: "clearing zones", updateScene: "map and grid", vision: "vision settings",
  placeEncounter: "placing the fight", addParty: "placing the party", clearMonsters: "clearing monsters", clearTemplates: "clearing areas",
  clearDrawings: "clearing drawings", elevate: "a token's height", aura: "an aura", weather: "the weather", forgetExplored: "forgetting explored areas", deleteScene: "deleting a map",
};

export class VttError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const IMAGE_TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const MAX_UPLOAD = 15 * 1024 * 1024;
const ASSET_MIME: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".oga": "audio/ogg", ".opus": "audio/ogg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".weba": "audio/webm",
};

const int = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
const color = (v: unknown, fallback: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
const layer = (v: unknown, fallback: Layer): Layer => (LAYERS.some((l) => l.id === v) ? (v as Layer) : fallback);
const name = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 40) : fallback);
/** A map position from a request: a real number (Number(null) is 0 and Number("x") is NaN, neither is a spot). */
const coord = (v: unknown) => (typeof v === "number" || (typeof v === "string" && v.trim()) ? Number(v) : NaN);
const isSpot = (x: unknown, y: unknown) => Number.isFinite(coord(x)) && Number.isFinite(coord(y));
/**
 * Make room under a cap (drawings, templates). The DM drops the oldest; a player only ever their own oldest,
 * so a player's pen never erases the DM's notes and areas or another player's drawings.
 */
function makeRoom<T extends { by?: string }>(list: T[], cap: number, acc: Account, what: string) {
  if (list.length < cap) return;
  const i = acc.role === "dm" ? 0 : list.findIndex((x) => x.by === acc.id);
  if (i < 0) throw new VttError(409, `This map already has ${cap} ${what}. Ask your DM to clear some.`);
  list.splice(i, 1);
}

interface Deps {
  data: GameData;
  store: Store;
  /** Send to every connected viewer: (account) => message, or undefined to skip them. */
  broadcast(build: (acc: Account) => unknown): void;
  pushLog(text: string, from: string): void;
  /** Save the turn order and tell everyone (monsters from a saved setup join it). */
  setEncounter(e: Encounter): void;
  /** Save a character and tell everyone (a burnt-out torch leaves their bags). */
  saveCharacter(c: Character): void;
}

export function createVtt({ data, store, broadcast, pushLog, setEncounter, saveCharacter }: Deps) {
  /** The DM's party for this campaign (everyone, until the DM picks). */
  const party = () => { const ids = store.getSettings().party; const all = store.characterList(); return ids?.length ? all.filter((c) => ids.includes(c.id)) : all; };
  const bars = (id: string) => {
    const c = store.getCharacter(id);
    if (!c) return undefined;
    const s = derive(c, data);
    return {
      hp: c.state.hp, hpMax: s.hpMax, tempHp: c.state.tempHp,
      resource: { value: c.state.resource, max: s.resource.max, kind: s.resource.kind },
      conditions: c.state.conditions, owner: c.owner,
      speed: mountedSpeed(c) ?? raceSpeed(data.races.find((r) => r.id === c.race)?.speed), // riding: 60 or 70 ft
      image: c.tokenImage ?? c.portrait,
      darkvision: s.racial.senses.some((x) => /darkvision/i.test(x)) ? Number(s.racial.senses.find((x) => /darkvision/i.test(x))!.match(/\d+/)?.[0] ?? 60) : 0,
    };
  };
  /** In a fight a player moves on their own turn, up to their speed (more after a Dash). Out of a fight, anywhere. */
  function movementCheck(s: Scene, t: Token, from: { x: number; y: number }, to: { x: number; y: number }) {
    const e = store.getEncounter();
    if (!t.characterId || !e.active || !e.entries.some((x) => x.characterId === t.characterId)) return;
    if (to.x === from.x && to.y === from.y) return;
    if (!t.turnStart) throw new VttError(409, "It isn't your turn: you can move when your turn comes.");
    const speed = bars(t.characterId)?.speed ?? 30;
    const allowed = speed * (1 + (t.turnStart.dash ?? 0));
    const used = t.turnStart.ft ?? 0;
    const cost = distanceFeet(from, to, s.grid.feet, t.turnStart.diag ?? 0);
    if (used + cost > allowed)
      throw new VttError(409, `That's ${cost} ft, and you have ${Math.max(0, allowed - used)} ft of movement left this turn.${(t.turnStart.dash ?? 0) ? "" : " Take the Dash action to move farther."}`);
  }
  const viewFor = (acc: Account) => vttView(store.getVtt(), store.getEncounter(), bars, acc.role === "dm", acc.id, (name) => builtInMonsterArt(data, name, builtInArt()));

  // Many changes can land at once (a party rest saves every character): send one update.
  let queued = false;
  function push() {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      explore();
      broadcast((acc) => ({ type: "vtt", vtt: viewFor(acc) }));
    }, 30);
  }

  /** Remember what each player (or the party) can see on the maps players are on. */
  function explore() {
    const v = store.getVtt();
    const live = new Set([v.activeScene, ...Object.values(v.playerScenes ?? {})].filter(Boolean) as string[]);
    let changed = false;
    for (const s of v.scenes) {
      if (!live.has(s.id) || !sightActive(s)) continue;
      const owners = s.vision?.shared === false
        ? [...new Set(s.tokens.filter((t) => t.characterId).map((t) => store.getCharacter(t.characterId!)?.owner).filter(Boolean) as string[])]
        : ["party"];
      for (const key of owners) {
        const viewers = sceneViewers(s, bars, key === "party" ? null : key);
        const next = exploreFrom(s, s.explored?.[key], viewers);
        if (next) { s.explored = { ...(s.explored ?? {}), [key]: next }; changed = true; }
      }
    }
    if (changed) store.saveVtt(v);
  }

  function save(v: VttState) {
    // Where the party stood right after the DM's change: undo puts them back only if they haven't moved since.
    if (justSnapped) {
      const s = v.scenes.find((x) => x.id === justSnapped!.scene.id);
      justSnapped.after = Object.fromEntries((s?.tokens ?? []).filter((t) => t.kind === "character").map((t) => [t.id, { x: t.x, y: t.y, elevation: t.elevation }]));
      justSnapped = null;
    }
    store.saveVtt(v);
    push();
  }

  const sceneOf = (v: VttState, id: unknown) => {
    const s = v.scenes.find((x) => x.id === id);
    if (!s) throw new VttError(404, "That map is gone.");
    return s;
  };
  /** Put a prop on a map (its picture, light, and a door in the walls for a door prop). */
  const addProp = (s: Scene, pr: Prop, at: { x: number; y: number; w: number; h: number; rotation: number }, onLayer: Layer, room?: string): Token => {
    const z = Math.max(0, ...s.tokens.map((x) => x.z ?? 0)) + 1;
    const q = (n: number) => Math.round(n * 100) / 100;
    const t: Token = {
      id: newId(), name: pr.name, x: q(at.x), y: q(at.y), size: 1, w: at.w, h: at.h,
      layer: pr.trap ? "gm" : onLayer, kind: "overlay", color: TOKEN_COLORS[7], image: propImage(pr.id), opacity: 1,
      rotation: at.rotation, z, prop: pr.id, ...(room ? { room } : {}),
      ...(pr.light ? { light: { bright: pr.light.bright, dim: pr.light.dim, color: pr.light.color, ...(pr.light.flicker ? { flicker: true } : {}) } } : {}),
    };
    if (pr.door) {
      const line = propDoorLine(t);
      const w: Wall = { id: newId(), a: line.a, b: line.b, door: true, open: false, ...(room ? { room } : {}) };
      (s.walls ??= []).push(w);
      t.wallId = w.id;
    }
    s.tokens.push(t);
    return t;
  };
  /** Lay a floor: a tile repeated over a rectangle, on the Map layer below everything already there. */
  const addFloor = (s: Scene, tile: string, r: { x: number; y: number; w: number; h: number }, room?: string): Token => {
    // Floors stack in their own band: a newer patch over older ones, every floor under everything else.
    const z = Math.max(-100000, ...s.tokens.filter((x) => x.floor).map((x) => x.z ?? -100000)) + 1;
    const t: Token = {
      id: newId(), name: `${floorTile(tile)?.name ?? "Floor"} floor`, x: r.x, y: r.y, size: 1, w: r.w, h: r.h, layer: "map", kind: "overlay",
      color: TOKEN_COLORS[7], opacity: 1, rotation: 0, z, floor: tile, ...(room ? { room } : {}),
    };
    s.tokens.push(t);
    return t;
  };
  /** A door prop's door follows it when it's moved, turned or resized. */
  const syncDoor = (s: Scene, t: Token) => {
    if (!t.wallId) return;
    const w = (s.walls ?? []).find((x) => x.id === t.wallId);
    if (!w) { delete t.wallId; return; }
    Object.assign(w, propDoorLine(t));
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

  /** A monster taken out of the initiative tracker leaves the map too: one token per tracker entry. */
  function removeEntryTokens(keys: string[]) {
    const v = store.getVtt();
    let n = 0;
    for (const s of v.scenes) { const before = s.tokens.length; s.tokens = s.tokens.filter((t) => !t.entryKey || !keys.includes(t.entryKey)); n += before - s.tokens.length; }
    if (n) save(v);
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
    // Movement this turn: the creature whose turn it is remembers where it started.
    const now = current(e);
    for (const s of v.scenes) for (const t of s.tokens) {
      const isNow = !!now && ((t.characterId && now.characterId === t.characterId) || (t.entryKey && now.key === t.entryKey));
      if (isNow && (!t.turnStart || t.turnStart.round !== e.round)) { t.turnStart = { x: t.x, y: t.y, round: e.round }; changed = true; }
      if (!isNow && t.turnStart) { delete t.turnStart; changed = true; }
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
      if (n > limit) throw new VttError(413, `That picture is too big (${Math.round(limit / 1024 / 1024)} MB at most).`);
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
    const size = statSync(path).size;
    const type = ASSET_MIME[extname(path)] ?? "application/octet-stream";
    // Music players ask for parts of the file (to loop and skip); answer with just that part.
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ""));
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
      if (start >= size || start > end) { res.writeHead(416, { "content-range": `bytes */${size}` }); res.end(); return true; }
      res.writeHead(206, { "content-type": type, "content-length": end - start + 1, "content-range": `bytes ${start}-${end}/${size}`, "accept-ranges": "bytes", "cache-control": "private, max-age=31536000, immutable" });
      createReadStream(path, { start, end }).pipe(res);
      return true;
    }
    res.writeHead(200, { "content-type": type, "content-length": size, "accept-ranges": "bytes", "cache-control": "private, max-age=31536000, immutable" });
    createReadStream(path).pipe(res);
    return true;
  }

  /** The DM's recent map changes, newest last (kept while the server runs). */
  type UndoEntry = { label: string; scene: Scene; after?: Record<string, { x: number; y: number; elevation?: number }> };
  const undo: UndoEntry[] = [];
  let justSnapped: UndoEntry | null = null;
  const undoState = () => ({ next: undo.at(-1)?.label ?? null });
  /** The table moved to another campaign: the old one's map history must not be undone into the new one. */
  function resetCampaign() {
    undo.length = 0;
    justSnapped = null;
  }

  /** Roll an area spell on everyone it covers and apply it: characters' HP and conditions, monsters' on the tracker. */
  function rollArea(s: Scene, t: Template, casterToken?: string) {
    const a = t.area!;
    const e = store.getEncounter();
    // The caster isn't caught in their own area, except by a heal that says "You and each ally".
    const caught = tokensInTemplate(s, t, s.tokens).filter((k) => (k.id !== casterToken || a.healsCaster) && k.layer !== "gm");
    const targets: (AreaTarget & { ch?: Character })[] = [];
    for (const k of caught) {
      if (k.characterId) {
        const ch = store.getCharacter(k.characterId);
        if (ch) targets.push({ id: ch.id, name: ch.name, side: "party", saveBonus: a.save ? derive(ch, data).saves[a.save.ability].bonus : 0, ch });
      } else if (k.entryKey) {
        const m = e.entries.find((x) => x.key === k.entryKey)?.monster;
        if (m && m.hpCurrent > 0) targets.push({ id: k.entryKey, name: m.name, side: "monsters", type: m.type, saveBonus: m.saves });
      }
    }
    const r = resolveArea(a, a.side, targets);
    const lines: string[] = [];
    let monstersHit = false;
    for (const o of r.outcomes) {
      const tg = targets.find((x) => x.id === o.id)!;
      const save = o.save ? ` (save ${o.save.total}: ${o.save.ok ? "made it" : "failed"})` : "";
      if (tg.ch) {
        let ch = tg.ch;
        if (o.heal) ch = heal(ch, data, o.heal).character;
        if (o.damage) ch = takeDamage(ch, data, o.damage).character;
        if (o.condition && !ch.state.conditions.includes(o.condition)) ch = toggleCondition(ch, o.condition).character;
        saveCharacter(ch);
      } else {
        const m = e.entries.find((x) => x.key === o.id)!.monster!;
        if (o.heal) m.hpCurrent = Math.min(m.hp, m.hpCurrent + o.heal);
        if (o.damage) m.hpCurrent = Math.max(0, m.hpCurrent - o.damage);
        if (o.condition && !m.conditions.includes(o.condition)) m.conditions = [...m.conditions, o.condition];
        monstersHit = true;
      }
      lines.push(`${o.name}${save}: ${[o.heal && `heals ${o.heal}`, o.damage != null && `${o.damage} damage`, o.condition].filter(Boolean).join(", ") || "no effect"}`);
    }
    if (monstersHit) setEncounter(e);
    t.result = lines.length ? lines : ["Nobody was caught in it."];
    const head = `${a.name}${r.damage != null ? ` (${r.damage}${a.save ? `, DC ${a.save.dc} ${a.save.ability.toUpperCase()} save${a.save.half ? " for half" : ""}` : ""})` : ""}`;
    pushLog(`${head}: ${t.result.join("; ")}`, t.byName);
  }

  async function handle(acc: Account, req: IncomingMessage, path: string, method: string, body: () => Promise<any>): Promise<unknown | undefined> {
    if (path === "/api/vtt" && method === "GET") return { vtt: viewFor(acc) };
    if (path === "/api/vtt/undo" && method === "GET") return acc.role === "dm" ? undoState() : { next: null };
    if (path === "/api/vtt/setups" && method === "GET") {
      if (acc.role !== "dm") throw new VttError(403, "Only the DM sees saved setups.");
      return { setups: store.getSetups().map(({ id, name, savedAt, scene, monsters, tokens }) => ({ id, name, savedAt, image: scene.image, monsters: monsters.length, lights: tokens.filter((t) => t.kind === "light").length, walls: scene.walls?.length ?? 0 })) };
    }
    if (path === "/api/vtt/asset" && method === "POST") {
      // Anyone can upload (players for their own portrait and token); players' pictures are kept smaller.
      const ext = IMAGE_TYPES[String(req.headers["content-type"] ?? "").split(";")[0]];
      if (!ext) throw new VttError(400, "Use a PNG, JPEG, WebP or GIF picture.");
      const bytes = await readBody(req, acc.role === "dm" ? MAX_UPLOAD : 5 * 1024 * 1024);
      if (!bytes.length) throw new VttError(400, "That file is empty.");
      return { file: store.saveAsset(bytes, ext) };
    }
    if (path !== "/api/vtt" || method !== "POST") return undefined;

    const b = await body();
    const v = store.getVtt();
    const dm = acc.role === "dm";
    const dmOnly = () => { if (!dm) throw new VttError(403, "Only the DM can do that."); };
    // Undo (DM): remember the map as it was before each change the DM makes.
    if (dm && b.op !== "undo" && !NO_UNDO.has(b.op)) {
      const s = v.scenes.find((x) => x.id === b.sceneId);
      if (s) { justSnapped = { label: UNDO_LABEL[b.op] ?? b.op, scene: structuredClone(s) }; undo.push(justSnapped); if (undo.length > 40) undo.shift(); }
    }

    switch (b.op) {
      // ----- players: move your own character
      case "undo": {
        dmOnly();
        const last = undo.pop();
        if (!last) throw new VttError(409, "Nothing to undo.");
        const i = v.scenes.findIndex((x) => x.id === last.scene.id);
        if (i < 0) { v.scenes.push(last.scene); save(v); return { undone: last.label, next: undo.at(-1)?.label ?? null }; } // a deleted map comes back
        // Put the map back, but keep where the party stands now and what they've explored.
        const now = v.scenes[i];
        const restored = last.scene;
        const was = new Map(restored.tokens.map((t) => [t.id, t]));
        const same = (t: Scene["tokens"][number]) => { const a = last.after?.[t.id]; return a && a.x === t.x && a.y === t.y && a.elevation === t.elevation; };
        restored.tokens = [
          ...restored.tokens.filter((t) => t.kind !== "character"),
          // The party stays, but a token the DM moved goes back unless its player has moved it since.
          ...now.tokens.filter((t) => t.kind === "character").map((t) => {
            const before = was.get(t.id);
            if (!before || !same(t)) return t;
            const { elevation: _e, ...rest } = t;
            return { ...rest, x: before.x, y: before.y, ...(before.elevation != null ? { elevation: before.elevation } : {}) };
          }),
        ];
        restored.explored = now.explored;
        v.scenes[i] = restored;
        save(v);
        return { undone: last.label, next: undo.at(-1)?.label ?? null };
      }
      case "moveMany": {
        // The DM drags a group: every token moves by its own new spot.
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        for (const m of (Array.isArray(b.moves) ? b.moves : []).slice(0, 100)) {
          const t = s.tokens.find((x) => x.id === m?.tokenId);
          if (!t || (t.kind === "overlay" && t.locked) || !isSpot(m.x, m.y)) continue;
          Object.assign(t, t.kind === "overlay" ? snapOverlay(s, Number(m.x), Number(m.y), t.w ?? 1, t.h ?? 1) : placeToken(s, t, Number(m.x), Number(m.y)));
          syncDoor(s, t);
        }
        save(v);
        return { ok: true };
      }
      case "aura": {
        // An aura: the DM on anything, players on their own token.
        const s = sceneOf(v, b.sceneId);
        const t = tokenOf(s, b.tokenId);
        if (!dm) {
          const c = t.characterId ? store.getCharacter(t.characterId) : undefined;
          if (!c || c.owner !== acc.id) throw new VttError(403, "You can only set your own aura.");
        }
        const a = cleanAura(b.aura);
        if (a) t.aura = a; else delete t.aura;
        save(v);
        return { ok: true };
      }
      case "elevate": {
        // Height: the DM for anything, players for their own token.
        const s = sceneOf(v, b.sceneId);
        const t = tokenOf(s, b.tokenId);
        if (!dm) {
          const c = t.characterId ? store.getCharacter(t.characterId) : undefined;
          if (!c || c.owner !== acc.id) throw new VttError(403, "You can only change your own token's height.");
        }
        const e = Math.round((Number(b.elevation) || 0) / 5) * 5;
        if (e) t.elevation = Math.max(-500, Math.min(1000, e)); else delete t.elevation;
        save(v);
        return { ok: true };
      }
      case "dash": {
        // A player takes the Dash action on their turn: their speed counts again for the rest of the turn.
        const s = sceneOf(v, b.sceneId);
        const t = tokenOf(s, b.tokenId);
        if (!dm) {
          const c = t.characterId ? store.getCharacter(t.characterId) : undefined;
          if (!c || c.owner !== acc.id) throw new VttError(403, "You can only Dash with your own token.");
        }
        if (!t.turnStart) throw new VttError(409, "You can Dash on your turn.");
        if ((t.turnStart.dash ?? 0) >= 2) throw new VttError(409, "That's already two Dashes this turn.");
        t.turnStart.dash = (t.turnStart.dash ?? 0) + 1;
        save(v);
        return { ok: true };
      }
      case "move": {
        const s = sceneOf(v, b.sceneId);
        const t = tokenOf(s, b.tokenId);
        // NaN would be saved as null and slip past the wall check (every comparison with NaN is false).
        if (!isSpot(b.x, b.y)) throw new VttError(400, "Move it to a spot on the map.");
        if (!dm) {
          const c = t.characterId ? store.getCharacter(t.characterId) : undefined;
          if (!c || c.owner !== acc.id || s.id !== sceneFor(v, acc.id) || t.layer !== "objects") throw new VttError(403, "You can only move your own token.");
          if (wallBetween(s, t, { x: Number(b.x), y: Number(b.y) })) throw new VttError(409, "There's a wall or a closed door in the way.");
        }
        if (t.kind === "overlay") {
          if (t.locked) throw new VttError(409, "That overlay is locked. Unlock it first.");
          Object.assign(t, snapOverlay(s, Number(b.x), Number(b.y), t.w ?? 1, t.h ?? 1));
          syncDoor(s, t);
        } else {
          const from = { x: t.x, y: t.y };
          const to = placeToken(s, t, Number(b.x), Number(b.y));
          if (!dm) movementCheck(s, t, from, to);
          Object.assign(t, to);
          // Movement this turn adds up every move (there and back counts twice).
          if (t.turnStart) {
            // Diagonals alternate 5 and 10 ft across the whole turn, not just this move.
            t.turnStart.ft = (t.turnStart.ft ?? 0) + distanceFeet(from, t, s.grid.feet, t.turnStart.diag ?? 0);
            t.turnStart.diag = (t.turnStart.diag ?? 0) + diagonals(from, t);
          }
        }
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
      // A stock battle map (a camp at night, a road, an inn...): a new map with its picture copied into the campaign
      // (so a backup holds it), on the same 24 × 16 grid of 64-pixel squares as the campaign maps.
      case "createStockScene": {
        dmOnly();
        const m = stockMap(String(b.mapId ?? ""));
        const file = m && join(ART_DIR, "stock-maps", `${m.id}.webp`);
        if (!m || !file || !existsSync(file)) throw new VttError(404, "No such stock map.");
        const image = store.saveAsset(readFileSync(file), "webp");
        const grid = { ...defaultGrid(), size: 64 };
        const s: Scene = { id: newId(), name: name(b.name, m.name), image, width: 1536, height: 1024, grid, tokens: [] };
        v.scenes.push(s);
        if (!v.activeScene || b.activate) v.activeScene = s.id;
        save(v);
        return { scene: s };
      }
      case "updateScene": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        if (b.name != null) s.name = name(b.name, s.name);
        if (b.grid && typeof b.grid === "object") {
          const g = b.grid;
          // Sizes and offsets can be fractions of a pixel: scaled maps rarely come out whole.
          const dec = (v: unknown, min: number, max: number, fallback: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n * 100) / 100)) : fallback; };
          s.grid = {
            size: dec(g.size ?? s.grid.size, 10, 400, s.grid.size),
            offsetX: dec(g.offsetX ?? s.grid.offsetX, 0, 400, 0),
            offsetY: dec(g.offsetY ?? s.grid.offsetY, 0, 400, 0),
            feet: int(g.feet ?? s.grid.feet, 1, 100, 5),
            show: g.show == null ? s.grid.show : !!g.show,
          };
          s.grid.offsetX = Math.round((s.grid.offsetX % s.grid.size) * 100) / 100;
          s.grid.offsetY = Math.round((s.grid.offsetY % s.grid.size) * 100) / 100;
        }
        save(v);
        return { ok: true };
      }
      case "deleteScene": {
        dmOnly();
        sceneOf(v, b.sceneId);
        v.scenes = v.scenes.filter((x) => x.id !== b.sceneId);
        if (v.activeScene === b.sceneId) v.activeScene = v.scenes[0]?.id ?? null;
        for (const [who, id] of Object.entries(v.playerScenes ?? {})) if (id === b.sceneId) delete v.playerScenes![who];
        save(v);
        return { ok: true };
      }
      case "activate": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        // Move everyone: the party's map changes and nobody stays behind.
        v.activeScene = s.id;
        v.playerScenes = {};
        addCharacterTokens(s, party());
        save(v);
        pushLog(`Everyone moves to ${s.name}.`, acc.name);
        return { ok: true };
      }
      case "sendPlayer": {
        // Split the party: one player (and their characters) to another map, or back to the party's map.
        dmOnly();
        const who = store.listAccounts().find((a) => a.id === b.accountId && a.role === "player");
        if (!who) throw new VttError(404, "No such player.");
        v.playerScenes ??= {};
        if (b.sceneId == null || b.sceneId === v.activeScene) delete v.playerScenes[who.id];
        else v.playerScenes[who.id] = sceneOf(v, b.sceneId).id;
        const s = sceneOf(v, sceneFor(v, who.id));
        addCharacterTokens(s, store.characterList().filter((c) => c.owner === who.id));
        save(v);
        pushLog(`${who.name} moves to ${s.name}.`, acc.name);
        return { ok: true };
      }
      // ----- the DM's tokens
      case "addToken": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        if (b.kind === "overlay") {
          // A picture of any size: placed at the map's scale, or where the DM dropped it.
          if (typeof b.image !== "string" || !store.assetPath(b.image)) throw new VttError(400, "Upload the overlay's picture first.");
          const size = overlaySize(s, int(b.imageWidth, 1, 20000, s.grid.size), int(b.imageHeight, 1, 20000, s.grid.size));
          const { cols, rows } = { cols: s.width / s.grid.size, rows: s.height / s.grid.size };
          const at = b.x == null ? { x: Math.max(0, (cols - size.w) / 2), y: Math.max(0, (rows - size.h) / 2) } : { x: Number(b.x), y: Number(b.y) };
          const z = Math.max(0, ...s.tokens.map((x) => x.z ?? 0)) + 1;
          const t: Token = {
            id: newId(), name: name(b.name, "Overlay"), ...snapOverlay(s, at.x, at.y, size.w, size.h), size: 1, ...size,
            layer: layer(b.layer, "map"), kind: "overlay", color: TOKEN_COLORS[7], image: b.image, opacity: 1, rotation: 0, z,
          };
          s.tokens.push(t);
          save(v);
          return { token: t };
        }
        const c = typeof b.characterId === "string" ? store.getCharacter(b.characterId) : undefined;
        if (c && s.tokens.some((t) => t.characterId === c.id)) throw new VttError(409, `${c.name} is already on this map.`);
        const size = int(b.size, 1, 6, 1);
        const at = b.x == null ? freeSquares(s, { x: s.width / s.grid.size / 2, y: s.height / s.grid.size / 2 }, 1)[0] : snap(s, Number(b.x), Number(b.y), size);
        const t: Token = {
          id: newId(), name: c ? c.name : name(b.name, "Token"), ...at, size,
          layer: layer(b.layer, "objects"), kind: c ? "character" : "object",
          ...(c ? { characterId: c.id } : {}), color: color(b.color, c ? TOKEN_COLORS[1] : TOKEN_COLORS[7]),
          ...(typeof b.image === "string" && (store.assetPath(b.image) || /^art:[a-z0-9][a-z0-9/-]*$/.test(b.image)) ? { image: b.image } : {}),
        };
        s.tokens.push(t);
        save(v);
        return { token: t };
      }
      case "placeProp": {
        // A prop from the library: a picture with a clear background at its size in squares. Doors put a door in the
        // walls, traps start on the GM-only layer, fires and glowing things give off light.
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const pr = propOf(String(b.propId ?? ""));
        if (!pr || !existsSync(join(ART_DIR, "props", `${pr.id}.webp`))) throw new VttError(404, "No such prop.");
        const { cols, rows } = { cols: s.width / s.grid.size, rows: s.height / s.grid.size };
        const at = b.x == null ? { x: (cols - pr.w) / 2, y: (rows - pr.h) / 2 } : { x: Number(b.x) - pr.w / 2, y: Number(b.y) - pr.h / 2 };
        if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) throw new VttError(400, "Put it on the map.");
        const t = addProp(s, pr, { ...snapOverlay(s, at.x, at.y, pr.w, pr.h), w: pr.w, h: pr.h, rotation: 0 }, layer(b.layer, "objects"));
        save(v);
        return { token: t };
      }
      case "addFloor": {
        // A floor tile laid over a rectangle of squares (on the Map layer, under everything else).
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        if (typeof b.tile !== "string" || !floorTile(b.tile)) throw new VttError(404, "No such floor.");
        const { cols, rows } = { cols: Math.ceil(s.width / s.grid.size), rows: Math.ceil(s.height / s.grid.size) };
        const r = { x: Math.round(Number(b.x)), y: Math.round(Number(b.y)), w: Math.round(Number(b.w)), h: Math.round(Number(b.h)) };
        if (![r.x, r.y, r.w, r.h].every(Number.isFinite) || r.w < 1 || r.h < 1) throw new VttError(400, "Drag out the floor on the map.");
        r.x = Math.max(0, r.x); r.y = Math.max(0, r.y);
        r.w = Math.min(r.w, cols - r.x); r.h = Math.min(r.h, rows - r.y);
        if (r.w < 1 || r.h < 1) throw new VttError(400, "That floor is off the map.");
        const t = addFloor(s, b.tile, r);
        save(v);
        return { token: t };
      }
      case "furnishRoom": {
        // A room drawn on the map, filled the way that kind of room would be (rooms.ts). Shuffle redoes the same room
        // with a new layout; walls (and a door in the near wall) if asked.
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const kind = roomKind(String(b.kind ?? ""));
        if (!kind) throw new VttError(404, "No such kind of room.");
        const { cols, rows } = { cols: s.width / s.grid.size, rows: s.height / s.grid.size };
        const r = { x: Math.round(Number(b.x)), y: Math.round(Number(b.y)), w: Math.round(Number(b.w)), h: Math.round(Number(b.h)) };
        if (![r.x, r.y, r.w, r.h].every(Number.isFinite)) throw new VttError(400, "Draw the room on the map.");
        r.x = Math.max(0, r.x); r.y = Math.max(0, r.y);
        r.w = Math.min(r.w, Math.floor(cols) - r.x); r.h = Math.min(r.h, Math.floor(rows) - r.y);
        if (r.w < 3 || r.h < 3) throw new VttError(400, "A room needs to be at least 3 × 3 squares.");
        if (r.w > 40 || r.h > 40) throw new VttError(400, "That's too big for one room (40 × 40 squares at most).");
        // Shuffling (or redoing) a room takes its old things and walls away first.
        const roomId = typeof b.roomId === "string" && b.roomId ? b.roomId : newId();
        s.tokens = s.tokens.filter((t) => t.room !== roomId);
        s.walls = (s.walls ?? []).filter((w) => w.room !== roomId);
        const seed = Number.isFinite(Number(b.seed)) ? Number(b.seed) : Math.floor(Math.random() * 1e9);
        if (b.floor !== false) {
          const tile = typeof b.floor === "string" && floorTile(b.floor) ? b.floor : kind.floor;
          addFloor(s, tile, r, roomId);
        }
        let placed = 0;
        for (const p of furnishRoom(kind.id, r, seed)) {
          const pr = propOf(p.propId);
          if (!pr || !existsSync(join(ART_DIR, "props", `${pr.id}.webp`))) continue;
          addProp(s, pr, { x: p.x, y: p.y, w: p.w, h: p.h, rotation: p.rotation }, "objects", roomId);
          placed++;
        }
        if (b.walls) {
          const door = propOf(kind.door) ?? propOf("wooden-door")!;
          const plan = roomWalls(r, door.w);
          const style = typeof b.wallStyle === "string" && wallStyle(b.wallStyle) ? b.wallStyle : kind.wall;
          for (const w of plan.walls) (s.walls ??= []).push({ id: newId(), a: w.a, b: w.b, room: roomId, style });
          addProp(s, door, { x: plan.door.x - door.w / 2, y: plan.door.y - door.h / 2, w: door.w, h: door.h, rotation: 0 }, "objects", roomId);
        }
        save(v);
        pushLog(`${acc.name} furnishes a ${kind.name.toLowerCase()}.`, acc.name);
        return { roomId, seed, placed, room: r };
      }
      case "clearRoom": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        if (typeof b.roomId !== "string" || !b.roomId) throw new VttError(400, "Which room?");
        const before = s.tokens.length;
        s.tokens = s.tokens.filter((t) => t.room !== b.roomId);
        s.walls = (s.walls ?? []).filter((w) => w.room !== b.roomId);
        save(v);
        return { removed: before - s.tokens.length };
      }
      case "monsterImage": {
        // A picture for a whole family of monsters (every Ghoul), or none.
        dmOnly();
        const fam = monsterFamily(String(b.name ?? ""));
        if (!fam) throw new VttError(400, "Which monsters?");
        v.monsterImages ??= {};
        if (typeof b.image === "string" && store.assetPath(b.image)) v.monsterImages[fam] = b.image;
        else delete v.monsterImages[fam];
        save(v);
        return { ok: true, family: fam };
      }
      case "updateToken": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const t = tokenOf(s, b.tokenId);
        const p = b.patch ?? {};
        if (p.name != null) t.name = name(p.name, t.name);
        if (p.size != null) t.size = int(p.size, 1, 6, t.size);
        const wasHidden = t.layer === "gm";
        if (p.layer != null) t.layer = layer(p.layer, t.layer);
        if (t.prop && wasHidden && t.layer !== "gm" && propOf(t.prop)?.trap) pushLog(`A trap is revealed: ${t.name}!`, acc.name);
        if (typeof p.free === "boolean") { if (p.free) t.free = true; else { delete t.free; Object.assign(t, snap(s, t.x, t.y, t.size)); } }
        if (p.light && typeof p.light === "object") t.light = { ...(t.light ?? { bright: 0, dim: 0 }), ...cleanLight({ ...t.light, ...p.light }) };
        if (p.color != null) t.color = color(p.color, t.color);
        if (p.image === null && t.kind !== "overlay") delete t.image;
        else if (typeof p.image === "string" && store.assetPath(p.image)) t.image = p.image;
        if (t.kind === "overlay") {
          const quarter = (n: unknown, fallback: number) => { const x = Number(n); return Number.isFinite(x) ? Math.max(0.25, Math.min(200, Math.round(x * 4) / 4)) : fallback; };
          if (p.w != null) t.w = quarter(p.w, t.w ?? 1);
          if (p.h != null) t.h = quarter(p.h, t.h ?? 1);
          if (p.opacity != null) t.opacity = Math.max(0.1, Math.min(1, Math.round(Number(p.opacity) * 20) / 20 || 1));
          // A prop turns to any angle (the app snaps it to 15° unless Shift is held); other overlays by quarter turns.
          if (p.rotation != null && Number.isFinite(Number(p.rotation))) {
            t.rotation = t.prop ? snapAngle(Number(p.rotation), true) : ((Math.round(Number(p.rotation) / 90) * 90) % 360 + 360) % 360 || 0;
          }
          if (p.locked != null) t.locked = !!p.locked;
          const zs = s.tokens.filter((x) => x.id !== t.id).map((x) => x.z ?? 0);
          if (p.order === "front") t.z = Math.max(0, ...zs) + 1;
          if (p.order === "back") t.z = Math.min(0, ...zs) - 1;
          Object.assign(t, snapOverlay(s, p.x ?? t.x, p.y ?? t.y, t.w ?? 1, t.h ?? 1));
          syncDoor(s, t);
        } else Object.assign(t, snap(s, p.x ?? t.x, p.y ?? t.y, t.size));
        save(v);
        return { ok: true };
      }
      case "removeToken": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const gone = s.tokens.find((t) => t.id === b.tokenId);
        s.tokens = s.tokens.filter((t) => t.id !== b.tokenId);
        // A door prop takes its door out of the walls with it.
        if (gone?.wallId) s.walls = (s.walls ?? []).filter((w) => w.id !== gone.wallId);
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
        const missing = party().filter((c) => !s.tokens.some((t) => t.characterId === c.id));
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
      // ----- fog of war (DM)
      case "fog": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const { cols, rows } = { cols: Math.ceil(s.width / s.grid.size) + 1, rows: Math.ceil(s.height / s.grid.size) + 1 };
        s.fog ??= { enabled: false, areas: [] };
        if (b.action === "enable") s.fog.enabled = true;
        else if (b.action === "disable") s.fog.enabled = false;
        else if (b.action === "hideAll") s.fog = { enabled: true, areas: [] };
        else if (b.action === "revealAll") s.fog = { enabled: true, areas: [{ x: 0, y: 0, w: cols, h: rows, reveal: true }] };
        else if (b.action === "area" && b.area) {
          const a = b.area;
          const x = int(a.x, -1, cols, 0), y = int(a.y, -1, rows, 0);
          let area: import("@azeroth/rules").FogArea = { x, y, w: int(a.w, 1, cols + 1, 1), h: int(a.h, 1, rows + 1, 1), reveal: !!a.reveal };
          // Hand-drawn fog: a free rectangle, a lasso shape, or a brush stroke.
          const num = (n: unknown, max: number) => Math.max(-1, Math.min(max, Math.round(Number(n) * 100) / 100 || 0));
          if (a.shape === "rect") area = { shape: "rect", x: num(a.x, cols), y: num(a.y, rows), w: Math.max(0.05, num(a.w, cols + 1)), h: Math.max(0.05, num(a.h, rows + 1)), reveal: !!a.reveal };
          if (a.shape === "poly" || a.shape === "brush") {
            const pts = points(a.points, cols, rows);
            if (!pts.length || (a.shape === "poly" && pts.length < 3)) throw new VttError(400, "Draw a bigger shape.");
            area = { shape: a.shape, x: 0, y: 0, w: 0, h: 0, points: pts, reveal: !!a.reveal, ...(a.shape === "brush" ? { r: Math.max(0.1, Math.min(10, Number(a.r) || 0.5)) } : {}) };
          }
          s.fog.enabled = true;
          s.fog.areas.push(area);
          // Keep the list short: an area that covers the whole map makes everything before it pointless.
          const whole = s.fog.areas.map((r, i) => (r.x <= 0 && r.y <= 0 && r.x + r.w >= cols && r.y + r.h >= rows ? i : -1)).filter((i) => i >= 0).pop();
          if (whole != null && whole > 0) s.fog.areas = s.fog.areas.slice(whole);
          if (s.fog.areas.length > 600) throw new VttError(409, "That's a lot of fog pieces: use Reveal all or Hide all to start again.");
        } else throw new VttError(400, "Unknown fog action.");
        save(v);
        return { ok: true };
      }
      // ----- area templates (anyone on that map)
      case "addTemplate": {
        const s = sceneOf(v, b.sceneId);
        if (!dm && s.id !== sceneFor(v, acc.id)) throw new VttError(403, "You're not on that map.");
        if (!TEMPLATE_KINDS.some((k) => k.id === b.kind)) throw new VttError(400, "Pick a shape.");
        s.templates ??= [];
        makeRoom(s.templates, 30, acc, "areas");
        const t: Template = {
          id: newId(), kind: b.kind, x: Math.round(Number(b.x) * 2) / 2 || 0, y: Math.round(Number(b.y) * 2) / 2 || 0,
          size: int(b.size, 5, 500, 15), angle: Math.round(Number(b.angle) || 0) % 360, color: color(b.color, "#e67e22"), by: acc.id, byName: acc.name,
        };
        s.templates.push(t);
        save(v);
        return { template: t };
      }
      // ----- area spells: drop Blizzard (a totem, a monster's Dynamite) on the map; it rolls on everyone caught.
      case "castArea": {
        const s = sceneOf(v, b.sceneId);
        if (!dm && s.id !== sceneFor(v, acc.id)) throw new VttError(403, "You're not on that map.");
        const src = b.source ?? {};
        const e = store.getEncounter();
        let area: AreaSpell | null = null, side: "party" | "monsters", caster: string, casterName: string;
        let tok: Token | undefined, paid: Character | undefined, paidMsg: string | undefined;
        let from: NonNullable<Template["area"]>["source"];
        if (src.kind === "monster") {
          dmOnly();
          const entry = e.entries.find((x) => x.key === src.entryKey && x.monster);
          if (!entry?.monster) throw new VttError(404, "That monster isn't in the fight.");
          const f = entry.monster.features.find((x) => x.name === src.feature);
          area = f ? areaOfMonsterFeature(f) : null;
          if (area?.save && !/DC \d+/.test(f!.text)) area.save.dc = entry.monster.dc; // "(Agility save for half)": its own save DC
          side = "monsters"; caster = entry.key; casterName = entry.monster.name;
          tok = s.tokens.find((t) => t.entryKey === entry.key);
        } else {
          const c = store.getCharacter(String(src.characterId));
          if (!c) throw new VttError(404, "That character is gone.");
          if (!dm && c.owner !== acc.id) throw new VttError(403, "That isn't your character.");
          const sheet = derive(c, data);
          if (src.kind === "totem") {
            const boon = findBoon(c, data, "totem", String(src.id));
            area = boon && boon.level <= c.level ? areaOfBoon(boon, boonRank(c.level), sheet.dc) : null;
            if (area) { const r = placeTotem(c, data, boon!.id); if (r.error) throw new VttError(409, r.error); paid = r.character; paidMsg = r.message; }
            if (area) from = { kind: "totem", id: boon!.id, element: boon!.element ?? "Earth" };
          } else {
            const k = sheet.abilities.find((x) => x.ability.id === src.id);
            area = k ? areaOfAbility(k, sheet.dc) : null;
            if (area) { const r = useAbility(c, data, k!.ability.id, {}); if (r.error) throw new VttError(409, r.error); paid = r.character; paidMsg = r.message; }
            if (area) from = { kind: "ability", id: k!.ability.id };
          }
          side = "party"; caster = c.id; casterName = c.name;
          tok = s.tokens.find((t) => t.characterId === c.id);
        }
        if (!area) throw new VttError(400, "That isn't an area spell.");
        // Where it lands: around the caster, or at the point picked (within range of the caster).
        const feet = s.grid.feet || 5;
        let x = Number(b.x) || 0, y = Number(b.y) || 0, size = area.size;
        const angle = Math.round(Number(b.angle) || 0) % 360;
        if (area.origin === "self") {
          if (!tok) throw new VttError(400, `${casterName} needs a token on this map.`);
          const cx = tok.x + tok.size / 2, cy = tok.y + tok.size / 2;
          if (area.shape === "circle" || area.shape === "square") { x = cx; y = cy; size = area.size + (tok.size * feet) / 2; }
          else { const a = (angle * Math.PI) / 180; x = cx + Math.cos(a) * tok.size / 2; y = cy + Math.sin(a) * tok.size / 2; }
        } else if (tok && area.range) {
          const far = Math.max(0, Math.hypot(x - (tok.x + tok.size / 2), y - (tok.y + tok.size / 2)) - tok.size / 2) * feet;
          if (far > area.range + feet / 2) throw new VttError(400, `${area.name} reaches ${area.range} ft; that's ${Math.round(far / 5) * 5} ft away.`);
        }
        // A blast is over in an instant: the last one stays (to read what it did) until the next spell lands.
        s.templates = (s.templates ?? []).filter((x) => !x.area || x.area.lasting);
        // One totem per element (Chapter 4, Shaman): the new one replaces the old one's area on the map.
        if (from?.kind === "totem") s.templates = s.templates.filter((x) => !(x.area?.caster === caster && x.area.source?.kind === "totem" && x.area.source.element === from!.element));
        makeRoom(s.templates, 30, acc, "areas"); // before paying, so a full map doesn't cost the spell
        if (paid) saveCharacter(paid);
        const t: Template = {
          id: newId(), kind: area.shape, x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, size, angle, color: area.color,
          by: acc.id, byName: acc.name, label: area.name, area: { ...area, side, caster, ...(from ? { source: from } : {}) },
          // Cast (or a totem placed) this round: a lasting one goes off again from next round.
          ...(e.active ? { round: e.round } : {}),
        };
        s.templates.push(t);
        if (paidMsg) pushLog(paidMsg, casterName);
        // A totem goes off at the start of the shaman's turns (Pulse); everything else lands now.
        if (src.kind !== "totem") rollArea(s, t, tok?.id);
        save(v);
        return { template: t };
      }
      case "pulseArea": {
        const s = sceneOf(v, b.sceneId);
        const t = (s.templates ?? []).find((x) => x.id === b.templateId);
        if (!t?.area) throw new VttError(404, "That area is gone.");
        if (!dm && t.by !== acc.id) throw new VttError(403, "Only whoever cast it (or the DM) can do that.");
        if (!dm && s.id !== sceneFor(v, acc.id)) throw new VttError(403, "You're not on that map.");
        const a = t.area;
        // A blast is over once it lands; only a channel, lingering ground or a totem goes off again.
        if (!a.lasting) throw new VttError(409, `${a.name} is over: cast it again instead.`);
        // At most once a round (a channel on your turn, a totem at its start); the DM can still correct things.
        const e = store.getEncounter();
        if (!dm && e.active && t.round === e.round) throw new VttError(409, `${a.name} has already gone off this round.`);
        let paid: Character | undefined, paidMsg: string | undefined;
        const c = a.source && a.side === "party" ? store.getCharacter(a.caster) : undefined;
        if (a.source?.kind === "totem") {
          // A replaced (or exploded) totem is gone: its area can't go off any more.
          if (!c || c.state.totems?.[a.source.element ?? "Earth"] !== a.source.id) {
            s.templates = s.templates!.filter((x) => x.id !== t.id);
            save(v);
            throw new VttError(409, `${a.name} isn't standing any more.`);
          }
        } else if (a.source?.kind === "ability" && c) {
          // Continuing a channel costs its Mana again (and your action); lingering ground (Consecration) is free.
          const k = derive(c, data).abilities.find((x) => x.ability.id === a.source!.id);
          if (k?.ability.meta.some((m) => /Channeled/i.test(m))) {
            const r = continueChannel(c, data, k.ability.id);
            if (r.error) throw new VttError(409, r.error);
            paid = r.character; paidMsg = r.message;
          }
        }
        // "The totem is then destroyed" (Fire Nova): it goes off once, then it's gone.
        const once = a.source?.kind === "totem" && /is then destroyed/i.test(a.text);
        if (once && c) {
          const { [a.source!.element ?? "Earth"]: _gone, ...rest } = c.state.totems ?? {};
          paid = { ...c, state: { ...c.state, totems: rest } };
        }
        if (paid) saveCharacter(paid);
        if (paidMsg) pushLog(paidMsg, paid!.name);
        const tok = s.tokens.find((k) => k.characterId === a.caster || k.entryKey === a.caster);
        rollArea(s, t, tok?.id);
        if (e.active) t.round = e.round;
        if (once) s.templates = s.templates!.filter((x) => x.id !== t.id);
        save(v);
        return { template: t };
      }
      case "removeTemplate": {
        const s = sceneOf(v, b.sceneId);
        const t = (s.templates ?? []).find((x) => x.id === b.templateId);
        if (!t) return { ok: true };
        if (!dm && t.by !== acc.id) throw new VttError(403, "Only whoever placed it (or the DM) can remove it.");
        s.templates = s.templates!.filter((x) => x.id !== t.id);
        save(v);
        return { ok: true };
      }
      case "clearTemplates": {
        dmOnly();
        sceneOf(v, b.sceneId).templates = [];
        save(v);
        return { ok: true };
      }
      // ----- walls, doors and vision (DM; anyone may open an unlocked door on their map)
      case "addWalls": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const { cols, rows } = { cols: s.width / s.grid.size + 1, rows: s.height / s.grid.size + 1 };
        // Up to 1500 at once (auto-walls traced from the picture), 6000 on a map.
        const list = (Array.isArray(b.walls) ? b.walls : []).slice(0, 1500);
        if (b.replace) s.walls = [];
        s.walls ??= [];
        for (const w of list) {
          const [a, z] = points([w?.a, w?.b], cols, rows);
          if (!a || !z || (a.x === z.x && a.y === z.y)) continue;
          const style = typeof w.style === "string" && wallStyle(w.style) ? w.style : typeof b.style === "string" && wallStyle(b.style) ? b.style : undefined;
          s.walls.push({ id: newId(), a, b: z, ...(w.door ? { door: true, open: false } : {}), ...(style && !w.door ? { style } : {}) });
        }
        if (s.walls.length > 6000) throw new VttError(409, "That's a lot of walls for one map.");
        save(v);
        return { ok: true };
      }
      case "removeWall": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        s.walls = (s.walls ?? []).filter((w) => w.id !== b.wallId);
        save(v);
        return { ok: true };
      }
      case "clearWalls": {
        dmOnly();
        sceneOf(v, b.sceneId).walls = [];
        save(v);
        return { ok: true };
      }
      case "door": {
        const s = sceneOf(v, b.sceneId);
        const w: Wall | undefined = (s.walls ?? []).find((x) => x.id === b.wallId && x.door);
        if (!w) throw new VttError(404, "That door is gone.");
        if (!dm) {
          if (s.id !== sceneFor(v, acc.id)) throw new VttError(403, "You're not on that map.");
          if (w.locked) throw new VttError(409, "It's locked.");
          if (b.locked != null) throw new VttError(403, "Only the DM locks doors.");
        }
        if (b.open != null) w.open = !!b.open;
        if (b.locked != null) { w.locked = !!b.locked; if (w.locked) w.open = false; }
        save(v);
        if (b.open != null) pushLog(`${acc.name} ${w.open ? "opens" : "closes"} a door.`, acc.name);
        return { ok: true };
      }
      case "time": {
        // The DM moves the clock on (exploring, a rest): lights burn down.
        dmOnly();
        const m = Math.max(0, Math.min(24 * 60, Number(b.minutes) || 0));
        passTime(m);
        if (m) pushLog(`${m >= 60 ? `${m / 60} hour${m === 60 ? "" : "s"}` : `${m} minutes`} pass.`, acc.name);
        return { ok: true };
      }
      case "weather": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const w = cleanWeather(b.weather);
        if (w) s.weather = w; else delete s.weather;
        save(v);
        return { ok: true };
      }
      case "vision": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        s.vision = {
          enabled: b.enabled == null ? s.vision?.enabled ?? false : !!b.enabled,
          lighting: ["bright", "dim", "dark"].includes(b.lighting) ? b.lighting : s.vision?.lighting ?? "bright",
          shared: b.shared == null ? s.vision?.shared ?? true : !!b.shared,
        };
        save(v);
        return { ok: true };
      }
      case "setLight": {
        const s = sceneOf(v, b.sceneId);
        const t = tokenOf(s, b.tokenId);
        const preset = LIGHTS.find((l) => l.id === b.preset);
        if (!dm) {
          // Players light what they carry (Chapter 6): a candle, a torch, or a lantern (hood up or down).
          const c = t.characterId ? store.getCharacter(t.characterId) : undefined;
          if (!c || c.owner !== acc.id) throw new VttError(403, "You can only light your own character.");
          if (preset && preset.id !== "none") {
            const item = preset.id === "hooded-lantern" ? "lantern" : preset.id;
            if (!preset.carried) throw new VttError(403, "Pick a light you carry.");
            if (!c.inventory.some((i) => i.ref === `light:${item}` && i.qty > 0)) throw new VttError(409, `You don't have a ${item} in your bags. Buy one first (1c for a torch).`);
          } else if (!preset) throw new VttError(400, "Pick a light you carry.");
        }
        const light: Light | null = preset ? (preset.light ? { ...preset.light, source: preset.id } : null) : b.light ? cleanLight(b.light) : null;
        // Carried lights burn down (Chapter 6). One put out part-burnt keeps what's left for next time;
        // a lantern's hood up or down burns the same oil.
        const was = burnKey(t.light?.source), now = burnKey(light?.source);
        if (t.characterId && was && was !== now && t.light?.burnLeft != null) t.fuel = { ...(t.fuel ?? {}), [was]: t.light.burnLeft };
        if (t.characterId && light && now) {
          light.burnLeft = was === now && t.light?.burnLeft != null ? t.light.burnLeft : t.fuel?.[now] ?? LIGHT_BURN[light.source!].minutes;
          if (t.fuel?.[now] != null) { const { [now]: _f, ...rest } = t.fuel; t.fuel = rest; }
        }
        if (light && light.bright + light.dim > 0) t.light = light; else delete t.light;
        save(v);
        if (!dm) pushLog(light ? `${t.name} lights a ${preset?.name.split(" (")[0].toLowerCase()}.` : `${t.name} puts out their light.`, acc.name);
        return { ok: true };
      }
      case "addLight": {
        // A light source on the map (DM): a wall torch, a brazier, glowing crystals...
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const preset = LIGHTS.find((l) => l.id === b.preset && l.light);
        const light = preset ? { ...preset.light!, source: preset.id } : cleanLight(b.light ?? {});
        if (light.bright + light.dim <= 0) throw new VttError(400, "Give the light some reach.");
        const at = { x: Math.round(Number(b.x) * 4) / 4 || 0, y: Math.round(Number(b.y) * 4) / 4 || 0 };
        const t: Token = { id: newId(), name: name(b.name, preset?.name.split(" (")[0] ?? "Light"), x: at.x - 0.5, y: at.y - 0.5, size: 1, layer: "objects", kind: "light", color: light.color ?? "#ffcf8a", light };
        s.tokens.push(t);
        save(v);
        return { token: t };
      }
      // ----- lighting zones (DM): an area with its own lighting
      case "addZone": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const z = b.zone ?? {};
        const lighting = ["bright", "dim", "dark"].includes(z.lighting) ? z.lighting : null;
        if (!lighting) throw new VttError(400, "Pick daylight, dim light or darkness for the zone.");
        const cols = s.width / s.grid.size + 1, rows = s.height / s.grid.size + 1;
        const num = (n: unknown, max: number) => Math.max(-1, Math.min(max, Math.round(Number(n) * 100) / 100 || 0));
        let zone: import("@azeroth/rules").LightZone;
        if (z.shape === "rect") zone = { id: newId(), shape: "rect", x: num(z.x, cols), y: num(z.y, rows), w: Math.max(0.05, num(z.w, cols + 1)), h: Math.max(0.05, num(z.h, rows + 1)), lighting };
        else if (z.shape === "poly" || z.shape === "brush") {
          const pts = points(z.points, cols, rows);
          if (pts.length < (z.shape === "poly" ? 3 : 1)) throw new VttError(400, "Draw a bigger shape.");
          zone = { id: newId(), shape: z.shape, x: 0, y: 0, w: 0, h: 0, points: pts, lighting, ...(z.shape === "brush" ? { r: Math.max(0.1, Math.min(10, Number(z.r) || 0.5)) } : {}) };
        } else throw new VttError(400, "Unknown zone shape.");
        s.lightZones = [...(s.lightZones ?? []), zone].slice(-200);
        s.vision ??= { enabled: false, lighting: "bright", shared: true };
        save(v);
        return { zone };
      }
      case "removeZone": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        s.lightZones = (s.lightZones ?? []).filter((z) => z.id !== b.zoneId);
        save(v);
        return { ok: true };
      }
      // Erase the top zone under a tap. The server picks it from its own (current) list: the DM's screen may not
      // have the zone they just drew yet, and would otherwise erase the one beneath.
      case "removeZoneAt": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const x = Number(b.x), y = Number(b.y);
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new VttError(400, "Where?");
        const hit = [...(s.lightZones ?? [])].reverse().find((z) => inArea(z, x, y));
        if (!hit) return { ok: true };
        s.lightZones = (s.lightZones ?? []).filter((z) => z.id !== hit.id);
        save(v);
        return { ok: true, removed: hit.id };
      }
      // ----- saved setups (DM): keep a prepared map, start a fresh copy of it later
      case "saveSetup": {
        dmOnly();
        const s = sceneOf(v, b.sceneId);
        const e = store.getEncounter();
        const { id: _id, tokens, explored: _x, templates: _t, ...rest } = structuredClone(s);
        const party = tokens.filter((t) => t.kind === "character");
        const monsters = tokens.filter((t) => t.kind === "monster" && t.entryKey).map((t) => {
          const m = e.entries.find((x) => x.key === t.entryKey)?.monster;
          if (!m) return null;
          const { hpCurrent: _h, conditions: _c, hidden, ...def } = m;
          return { def: def as import("@azeroth/rules").MonsterDef, x: t.x, y: t.y, size: t.size, color: t.color, ...(t.image ? { image: t.image } : {}), hidden: !!hidden || t.layer === "gm", ...(t.light ? { light: t.light } : {}) };
        }).filter((x): x is NonNullable<typeof x> => !!x);
        const setup = {
          id: newId(), name: name(b.name, s.name), savedAt: Date.now(),
          scene: rest, tokens: tokens.filter((t) => t.kind === "object" || t.kind === "overlay" || t.kind === "light"), monsters,
          ...(party.length ? { partyAt: { x: party.reduce((a, t) => a + t.x, 0) / party.length, y: party.reduce((a, t) => a + t.y, 0) / party.length } } : {}),
        };
        store.saveSetups([...store.getSetups().filter((x) => x.name !== setup.name), setup]);
        pushLog(`${acc.name} saved the setup "${setup.name}".`, acc.name);
        return { setup: { id: setup.id, name: setup.name } };
      }
      case "startSetup": {
        dmOnly();
        const setup = store.getSetups().find((x) => x.id === b.setupId);
        if (!setup) throw new VttError(404, "That setup is gone.");
        const copy = structuredClone(setup);
        // Walls get new ids; door props keep pointing at their own doors.
        const wallIds = new Map((copy.scene.walls ?? []).map((w) => [w.id, newId()]));
        const s: Scene = {
          ...copy.scene, id: newId(), name: name(b.name, setup.name),
          walls: (copy.scene.walls ?? []).map((w) => ({ ...w, id: wallIds.get(w.id)!, open: w.door ? false : w.open })),
          lightZones: (copy.scene.lightZones ?? []).map((z) => ({ ...z, id: newId() })),
          drawings: (copy.scene.drawings ?? []).map((d) => ({ ...d, id: newId() })),
          tokens: copy.tokens.map((t) => ({ ...t, id: newId(), ...(t.wallId ? { wallId: wallIds.get(t.wallId) } : {}) })),
        };
        // Its monsters join the turn order (rolling initiative), each at its spot.
        let enc = store.getEncounter();
        for (const m of copy.monsters) {
          const [entry] = spawn(m.def, 1, { hidden: m.hidden });
          enc = upsert(enc, entry);
          s.tokens.push({ id: newId(), name: entry.name, x: m.x, y: m.y, size: m.size, layer: m.hidden ? "gm" : "objects", kind: "monster", entryKey: entry.key, color: m.color, ...(m.image ? { image: m.image } : {}), ...(m.light ? { light: m.light } : {}) });
        }
        v.scenes.push(s);
        if (b.activate) {
          v.activeScene = s.id;
          v.playerScenes = {};
          addCharacterTokens(s, party(), copy.partyAt);
        }
        store.saveVtt(v);
        if (copy.monsters.length) setEncounter(enc);
        push();
        pushLog(b.activate ? `Everyone moves to ${s.name}.` : `${acc.name} set up ${s.name}.`, acc.name);
        return { scene: { id: s.id, name: s.name } };
      }
      case "deleteSetup": {
        dmOnly();
        store.saveSetups(store.getSetups().filter((x) => x.id !== b.setupId));
        return { ok: true };
      }
      case "forgetExplored": {
        dmOnly();
        sceneOf(v, b.sceneId).explored = {};
        save(v);
        return { ok: true };
      }
      case "clearZones": {
        dmOnly();
        sceneOf(v, b.sceneId).lightZones = [];
        save(v);
        return { ok: true };
      }
      // ----- pen drawings (players on the Tokens layer of their map; the DM anywhere)
      case "draw": {
        const s = sceneOf(v, b.sceneId);
        if (!dm && s.id !== sceneFor(v, acc.id)) throw new VttError(403, "You're not on that map.");
        const pts = points(b.points, s.width / s.grid.size + 1, s.height / s.grid.size + 1);
        if (!pts.length) throw new VttError(400, "Draw something first.");
        s.drawings ??= [];
        makeRoom(s.drawings, 300, acc, "drawings");
        const d = { id: newId(), layer: dm ? layer(b.layer, "objects") : "objects" as Layer, points: pts, color: color(b.color, "#f1c40f"), width: Math.max(0.03, Math.min(2, Number(b.width) || 0.1)), by: acc.id };
        s.drawings.push(d);
        save(v);
        return { drawing: d };
      }
      case "erase": {
        const s = sceneOf(v, b.sceneId);
        const d = (s.drawings ?? []).find((x) => x.id === b.drawingId);
        if (d && !dm && d.by !== acc.id) throw new VttError(403, "You can only rub out your own drawings.");
        s.drawings = (s.drawings ?? []).filter((x) => x.id !== b.drawingId);
        save(v);
        return { ok: true };
      }
      case "clearDrawings": {
        const s = sceneOf(v, b.sceneId);
        s.drawings = (s.drawings ?? []).filter((x) => (dm ? false : x.by !== acc.id));
        save(v);
        return { ok: true };
      }
      default: throw new VttError(400, "Unknown map action.");
    }
  }

  /** A light from the client: radii in feet (0–300), a colour, flicker on or off. */
  function cleanLight(l: any) {
    return { bright: int(l?.bright, 0, 300, 0), dim: int(l?.dim, 0, 300, 0), color: color(l?.color, "#ffcf8a"), flicker: !!l?.flicker, ...(typeof l?.source === "string" ? { source: l.source.slice(0, 30) } : {}) };
  }

  /** Points from the client: numbers on (or just off) the map, hand-drawn ones thinned out, at most 600. */
  function points(list: unknown, cols: number, rows: number): Pt[] {
    if (!Array.isArray(list)) return [];
    const ok = list.slice(0, 2000)
      .map((p: any) => ({ x: Number(p?.x), y: Number(p?.y) }))
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
      .map((p) => ({ x: Math.max(-1, Math.min(cols + 1, p.x)), y: Math.max(-1, Math.min(rows + 1, p.y)) }));
    return (ok.length > 2 ? simplify(ok, 0.05) : ok.map((p) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }))).slice(0, 600);
  }

  /** Characters arriving on a map get a token there, next to the party if it has one. */
  function addCharacterTokens(s: Scene, chars: Character[], at?: { x: number; y: number }) {
    const missing = chars.filter((c) => !s.tokens.some((t) => t.characterId === c.id));
    if (!missing.length) return;
    const party = s.tokens.filter((t) => t.kind === "character");
    const near = at ?? (party.length ? { x: party[0].x, y: party[0].y } : { x: s.width / s.grid.size / 2, y: s.height / s.grid.size / 2 });
    const spots = freeSquares(s, near, missing.length);
    missing.forEach((c, i) => s.tokens.push({ id: newId(), name: c.name, ...spots[i], size: 1, layer: "objects", kind: "character", characterId: c.id, color: TOKEN_COLORS[1 + (s.tokens.length % 6)] }));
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
    broadcast((viewer) => (viewer.id === acc.id ? undefined : viewer.role === "dm" || sceneId === sceneFor(v, viewer.id) ? out : undefined));
  }

  /** A deleted character's tokens leave every map. */
  function forgetCharacter(id: string) {
    const v = store.getVtt();
    let changed = false;
    for (const s of v.scenes) {
      const before = s.tokens.length;
      s.tokens = s.tokens.filter((t) => t.characterId !== id);
      changed ||= s.tokens.length !== before;
    }
    if (changed) save(v);
  }

  /**
   * Game time passes (combat rounds, rests, or the DM's "time passes"): carried lights burn down. A torch or
   * candle that burns out is used up from the bags; a lantern takes another flask of oil, or goes dark.
   */
  function passTime(minutes: number) {
    if (!(minutes > 0)) return;
    const v = store.getVtt();
    let changed = false;
    for (const s of v.scenes) for (const t of s.tokens) {
      const l = t.light;
      if (!l || l.burnLeft == null || !t.characterId) continue;
      changed = true;
      l.burnLeft = Math.round((l.burnLeft - minutes) * 100) / 100;
      const burn = LIGHT_BURN[l.source ?? ""];
      while (l.burnLeft <= 0 && t.light) {
        const c = structuredClone(store.getCharacter(t.characterId));
        if (!burn || !c) { delete t.light; break; }
        const use = (ref: string) => { const i = c.inventory.find((x) => x.ref === ref && x.qty > 0); if (i) { i.qty -= 1; c.inventory = c.inventory.filter((x) => x.qty > 0); } return !!i; };
        if (burn.fuel) {
          if (use(`light:${burn.fuel}`)) { l.burnLeft += burn.minutes; pushLog(`${t.name}'s lantern runs dry; they pour in another flask of oil.`, t.name); }
          else { delete t.light; pushLog(`${t.name}'s lantern runs out of oil and goes dark.`, t.name); }
        } else {
          use(`light:${burn.item}`);
          const left = c.inventory.filter((x) => x.ref === `light:${burn.item}`).reduce((n, x) => n + x.qty, 0);
          delete t.light;
          pushLog(`${t.name}'s ${burn.item} burns out${left ? ` (${left} left)` : ", and that was the last one"}.`, t.name);
        }
        saveCharacter(c);
      }
    }
    if (changed) save(v);
  }

  return { handle, serveAsset, push, onEncounter, placeEncounter, removeEntryTokens, relay, forgetCharacter, passTime, resetCampaign };
}

export type Vtt = ReturnType<typeof createVtt>;
export type { Character };
