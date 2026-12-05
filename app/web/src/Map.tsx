// The tabletop: a map with a grid, tokens on layers, the turn order along the top, and your combat page beside it.
// Players drag their own token; the DM builds maps and moves anything. Works with a mouse or a finger:
// drag to pan, pinch or scroll to zoom, double-tap your token for your combat page, long-press to ping.

import { useEffect, useMemo, useRef, useState } from "react";
import { WeatherLayer } from "./MapWeather";
import { areaSummary, startCast, usePendingCast } from "./areaCast";
import { ItemInfoButton } from "./ItemInfo";
import {
  AURA_COLORS, AURA_SIZES, STOCK_MAPS, PROPS, PROP_CATEGORIES, prop as propOf, searchProps, snapAngle, ROOM_KINDS, roomKind, FLOOR_TILES, WALL_STYLES, floorTile, TILE_SQUARES, WALL_THICKNESS, WEATHER_KINDS, burnKey, burnText, conditionInfo, derive, distance3d, monsterFamily, distanceFeet, fogged, inArea, LIGHTS, lightPreset, simplify, tokenSeen, distToSegment, LAYERS, leavesReach, sceneSquares, templateCells, TEMPLATE_KINDS, tokenFogged, tokensInTemplate, TOKEN_COLORS,
  type Layer, type SceneView, type Template, type TemplateKind, type TokenView,
} from "@azeroth/rules";
import { call, mediaUrl, tableEvents, uploadPicture } from "./api";
import type { Ctx } from "./App";
import { Combat } from "./CharacterView";
import { MonsterPanel } from "./Battle";
import { suggestThreshold, traceWalls, type AutoWallOptions } from "./autowalls";
import { exploredPath } from "./MapVision";
import { DarknessLayer, LightingLayer, ZoneOutlines, WallPreview, DoorIcons, DraftStroke, DrawingsLayer, FogPieces, viewersFor, WallsLayer, type SeeAs } from "./MapVision";

type Pt = { x: number; y: number };
type Tool = "move" | "ruler" | "ping" | "area" | "fog" | "walls" | "draw" | "light";
type FogShape = "squares" | "rect" | "lasso" | "brush";
type View = { x: number; y: number; z: number };

const op = (body: Record<string, unknown>) => call("/vtt", "POST", body);
const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

export function MapView({ ctx }: { ctx: Ctx }) {
  const dm = ctx.account.role === "dm";
  const vtt = ctx.vtt;
  const [sceneId, setSceneId] = useState<string | null>(null);
  const scene = vtt?.scenes.find((s) => s.id === (dm ? sceneId ?? vtt.activeScene : vtt.activeScene)) ?? (dm ? vtt?.scenes[0] : undefined);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<"new" | "grid" | "maps" | null>(null);
  const [aligning, setAligning] = useState(false);
  const run = async (body: Record<string, unknown>) => {
    try { await op(body); setError(""); return true; } catch (e) { setError((e as Error).message); return false; }
  };

  if (!vtt) return <p className="muted">Loading the map…</p>;
  return (
    <div className="map-page">
      {dm && (
        <div className="row wrap map-scenes">
          <select value={scene?.id ?? ""} onChange={(e) => setSceneId(e.target.value)} aria-label="Map you're working on">
            {vtt.scenes.length === 0 && <option value="">No maps yet</option>}
            {vtt.scenes.map((s) => <option key={s.id} value={s.id}>{s.name}{s.id === vtt.activeScene ? " (the party is here)" : ""}</option>)}
          </select>
          <button onClick={() => setDialog("maps")}>Maps and players</button>
          <a className="button ghost" href="#/screen" target="_blank" rel="noreferrer" title="Open on the TV or projector: what the players see, with no controls">📺 Big screen</a>
          <button onClick={() => setDialog("new")}>New map</button>
          {scene && <button onClick={() => setDialog("grid")}>Map and grid</button>}
          {scene && scene.id !== vtt.activeScene && <button className="primary" onClick={() => run({ op: "activate", sceneId: scene.id })}>Move everyone here</button>}
          {scene && <button className="ghost" title="Save this map as prepared (walls, lights, fog, monsters) to start again later" onClick={async () => {
            const n = prompt("Save this setup as:", scene.name);
            if (n) { await run({ op: "saveSetup", sceneId: scene.id, name: n }); setError(""); }
          }}>💾 Save setup</button>}
          {scene && (
            <span className="row weather-ctl">
              <select value={scene.weather?.kind ?? ""} aria-label="Weather" title="Weather and effects over this map"
                onChange={(e) => run({ op: "weather", sceneId: scene.id, weather: e.target.value ? { kind: e.target.value, intensity: scene.weather?.intensity ?? 2 } : null })}>
                <option value="">☀ Clear</option>
                {WEATHER_KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
              </select>
              {scene.weather && (
                <select value={scene.weather.intensity} aria-label="How strong" onChange={(e) => run({ op: "weather", sceneId: scene.id, weather: { ...scene.weather, intensity: Number(e.target.value) } })}>
                  <option value={1}>Light</option><option value={2}>Steady</option><option value={3}>Heavy</option>
                </select>
              )}
            </span>
          )}
          <select value="" aria-label="Time passes" title="Move the clock on: torches, candles and lanterns burn down (rests and combat rounds count on their own)"
            onChange={(e) => e.target.value && run({ op: "time", minutes: Number(e.target.value) })}>
            <option value="">⏳ Time passes…</option>
            <option value={10}>10 minutes</option><option value={30}>30 minutes</option><option value={60}>1 hour</option>
            <option value={120}>2 hours</option><option value={240}>4 hours</option><option value={480}>8 hours</option>
          </select>
          {scene && <PlayersHere ctx={ctx} sceneId={scene.id} />}
        </div>
      )}
      {error && <p className="error" onClick={() => setError("")}>{error}</p>}
      {scene
        ? <Board key={scene.id} ctx={ctx} scene={scene} run={run} onError={setError} aligning={aligning} onAligned={() => { setAligning(false); setDialog("grid"); }} />
        : <div className="card"><p className="muted">{dm ? "Make a map to start: upload a picture (a dungeon, a field, anything with or without a grid), or use a plain grid." : "The DM hasn't put up a map yet."}</p></div>}
      {dialog === "new" && <NewMapDialog onClose={() => setDialog(null)} onDone={(id) => { setSceneId(id); setDialog(null); }} />}
      {dialog === "maps" && <MapsDialog ctx={ctx} run={run} onOpen={(id) => { setSceneId(id); setDialog(null); }} onNew={() => setDialog("new")} onClose={() => setDialog(null)} />}
      {dialog === "grid" && scene && <GridDialog scene={scene} run={run} onMark={() => { setDialog(null); setAligning(true); }} onClose={() => setDialog(null)} onDeleted={() => { setSceneId(null); setDialog(null); }} />}
    </div>
  );
}

/** Which players are looking at a map. */
function whoIsOn(ctx: Ctx, sceneId: string) {
  const v = ctx.vtt!;
  return ctx.accounts.filter((a) => a.role === "player" && (v.playerScenes?.[a.id] ?? v.activeScene) === sceneId);
}

function PlayersHere({ ctx, sceneId }: { ctx: Ctx; sceneId: string }) {
  const here = whoIsOn(ctx, sceneId);
  return <span className="muted small">{here.length ? `Here: ${here.map((a) => a.name).join(", ")}` : "No players here"}</span>;
}

interface SetupSummary { id: string; name: string; savedAt: number; image?: string; monsters: number; lights: number; walls: number }

/** Saved setups: a prepared map (walls, lighting, fog, props, lights, monsters) to start a fresh copy of in one tap. */
function SavedSetups({ run, onStarted }: { run: (b: Record<string, unknown>) => Promise<boolean>; onStarted: (id: string) => void }) {
  const [list, setList] = useState<SetupSummary[] | null>(null);
  const load = () => call<{ setups: SetupSummary[] }>("/vtt/setups").then((r) => setList(r.setups)).catch(() => setList([]));
  useEffect(() => { load(); }, []);
  const start = async (s: SetupSummary, activate: boolean) => {
    try {
      const r = await call<{ scene: { id: string } }>("/vtt", "POST", { op: "startSetup", setupId: s.id, activate });
      onStarted(r.scene.id);
    } catch (e) { alert((e as Error).message); }
  };
  if (!list) return null;
  return (
    <>
      <h4>Saved setups</h4>
      {!list.length && <p className="muted small">Prepare a map (walls, lights, fog, monsters where you want them), then press <strong>💾 Save setup</strong>. Starting it later makes a fresh copy with the monsters in the turn order.</p>}
      <div className="map-cards">
        {list.map((s) => (
          <div key={s.id} className="map-card">
            <div className="thumb">{s.image ? <img src={mediaUrl(s.image)} alt="" /> : <div className="map-plain" />}</div>
            <strong>{s.name}</strong>
            <span className="muted small">{s.monsters} monster{s.monsters === 1 ? "" : "s"} · {s.lights} light{s.lights === 1 ? "" : "s"} · {s.walls} walls</span>
            <div className="row wrap">
              <button className="small primary" onClick={() => start(s, true)} title="A fresh copy, and everyone moves there">▶ Start</button>
              <button className="small" onClick={() => start(s, false)} title="A fresh copy to look over first">Set up</button>
              <button className="small ghost" onClick={() => confirm(`Delete the saved setup "${s.name}"?`) && run({ op: "deleteSetup", setupId: s.id }).then(load)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** Every map, who's on it, and each player's map (Roll20's player ribbon). */
function MapsDialog({ ctx, run, onOpen, onNew, onClose }: {
  ctx: Ctx; run: (b: Record<string, unknown>) => Promise<boolean>; onOpen: (id: string) => void; onNew: () => void; onClose: () => void;
}) {
  const v = ctx.vtt!;
  const players = ctx.accounts.filter((a) => a.role === "player");
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog wide-dialog" role="dialog" aria-label="Maps and players" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>Maps and players</h3><button className="ghost small" onClick={onClose} aria-label="Close">✕</button></div>
        <p className="muted small">Prepare as many maps as you like. <strong>Move everyone</strong> sends the whole party; to split the party, pick a map for one player below. Their characters get a token there.</p>
        <div className="map-cards">
          {v.scenes.map((s) => {
            const here = whoIsOn(ctx, s.id);
            return (
              <div key={s.id} className={`map-card ${s.id === v.activeScene ? "party" : ""}`}>
                <div className="thumb">{s.image ? <img src={mediaUrl(s.image)} alt="" /> : <div className="map-plain" />}</div>
                <strong>{s.name}</strong>
                <span className="muted small">{s.id === v.activeScene ? "The party's map · " : ""}{here.length ? here.map((a) => a.name).join(", ") : "Nobody here"}</span>
                <div className="row wrap">
                  <button className="small" onClick={() => onOpen(s.id)}>Open</button>
                  {(s.id !== v.activeScene || Object.keys(v.playerScenes ?? {}).length > 0) && (
                    <button className="small primary" onClick={() => run({ op: "activate", sceneId: s.id })}>Move everyone here</button>
                  )}
                </div>
              </div>
            );
          })}
          <button className="map-card new" onClick={onNew}>+ New map</button>
        </div>
        <StockMaps onOpen={onOpen} />
        <PaintMap run={run} onOpen={onOpen} />
        <SavedSetups run={run} onStarted={onOpen} />
        {players.length > 0 && v.scenes.length > 1 && (
          <>
            <h4>Each player</h4>
            {players.map((a) => (
              <div key={a.id} className="row between">
                <span>{a.name}</span>
                <select value={v.playerScenes?.[a.id] ?? v.activeScene ?? ""} onChange={(e) => run({ op: "sendPlayer", accountId: a.id, sceneId: e.target.value })}>
                  {v.scenes.map((s) => <option key={s.id} value={s.id}>{s.name}{s.id === v.activeScene ? " (with the party)" : ""}</option>)}
                </select>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- the board

/** As the players see a scene: for the big screen on the DM's own device (no GM layer, nothing under fog, no monster HP). */
function asPlayers(scene: SceneView): SceneView {
  const party = viewersFor(scene, { accountId: null });
  return {
    ...scene,
    drawings: (scene.drawings ?? []).filter((d) => d.layer !== "gm"),
    tokens: scene.tokens
      .filter((t) => t.kind !== "light")
      .filter((t) => t.layer !== "gm" && (t.kind === "character" || !tokenFogged(scene, t)))
      .filter((t) => t.kind === "character" || t.kind === "overlay" || !scene.vision?.enabled || tokenSeen(scene, t, party))
      .map((t) => (t.kind === "monster" ? { ...t, hp: undefined, hpMax: undefined } : t)),
  };
}

function Board({ ctx, scene: full, run, onError, screen, aligning, onAligned }: {
  ctx: Ctx; scene: SceneView; run: (b: Record<string, unknown>) => Promise<boolean>; onError: (e: string) => void; screen?: boolean;
  /** Lining up the grid: the DM drags a box over squares of the map's own grid. */
  aligning?: boolean; onAligned?: () => void;
}) {
  // The big screen shows what players see and can't change anything.
  const dm = ctx.account.role === "dm" && !screen;
  const scene = screen && ctx.account.role === "dm" ? asPlayers(full) : full;
  const g = scene.grid;
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [tool, setTool] = useState<Tool>("move");
  const [editLayer, setEditLayer] = useState<Layer>("objects");
  const [selected, setSelected] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<string | null>(null); // token id whose combat page (or monster card) is open
  const [target, setTarget] = useState<string>("");
  const [drag, setDrag] = useState<{ id: string; at: Pt } | null>(null);
  const [ruler, setRuler] = useState<{ a: Pt; b: Pt } | null>(null);
  const [remoteRulers, setRemoteRulers] = useState<Record<string, { a: Pt; b: Pt }>>({});
  const [pings, setPings] = useState<{ id: number; at: Pt; from: string }[]>([]);
  const [fogMode, setFogMode] = useState<"reveal" | "hide">("reveal");
  const [fogRect, setFogRect] = useState<{ a: Pt; b: Pt } | null>(null);
  const [fogShape, setFogShape] = useState<FogShape>("squares");
  const [brushFt, setBrushFt] = useState(10);
  const [strokePts, setStrokePts] = useState<Pt[]>([]);
  const [wallMode, setWallMode] = useState<"wall" | "door" | "erase">("wall");
  const [snapWalls, setSnapWalls] = useState(true);
  const [wallDraft, setWallDraft] = useState<{ a: Pt; b: Pt; door: boolean } | null>(null);
  // What new walls look like: nothing extra on a painted map (its walls are in the picture), stone on a plain one.
  const [wallLook, setWallLook] = useState<string | null>(null);
  const wallLookNow = wallLook ?? (full.image ? "" : "stone");
  const [penColor, setPenColor] = useState("#f1c40f");
  const [penWidth, setPenWidth] = useState(0.1);
  const [penErase, setPenErase] = useState(false);
  const [seeAs, setSeeAs] = useState<SeeAs>("dm");
  const [lightPick, setLightPick] = useState("wall-torch");
  const [lightMode, setLightMode] = useState<"place" | "zone" | "erase">("place");
  const [zoneLighting, setZoneLighting] = useState<"bright" | "dim" | "dark">("dark");
  const [zoneShape, setZoneShape] = useState<"rect" | "lasso" | "brush">("lasso");
  const [auto, setAuto] = useState<{ opts: AutoWallOptions; replace: boolean; preview: { a: Pt; b: Pt }[] | null; busy: boolean; error?: string } | null>(null);
  // Auto-walls: re-trace the preview a moment after the settings change.
  useEffect(() => {
    if (!auto) return;
    let stale = false;
    const t = window.setTimeout(() => {
      traceWalls(scene, auto.opts)
        .then((preview) => { if (!stale) setAuto((a) => (a ? { ...a, preview, error: undefined } : a)); })
        .catch((e) => { if (!stale) setAuto((a) => (a ? { ...a, error: (e as Error).message } : a)); });
    }, 150);
    return () => { stale = true; clearTimeout(t); };
  }, [auto?.opts.threshold, auto?.opts.detail, auto?.opts.minLength, !!auto, scene.image, scene.grid.size]);
  const applyAuto = async () => {
    if (!auto?.preview?.length) return;
    setAuto({ ...auto, busy: true });
    const all = auto.preview;
    for (let i = 0; i < all.length; i += 1500)
      if (!(await run({ op: "addWalls", sceneId: scene.id, walls: all.slice(i, i + 1500), replace: auto.replace && i === 0 }))) { setAuto({ ...auto, busy: false }); return; }
    if (!scene.vision?.enabled) await run({ op: "vision", sceneId: scene.id, enabled: true });
    setAuto(null);
  };
  // Whose eyes the lighting follows (darkvision): the player's characters, the party on the big screen, or the DM's preview.
  const lightViewers = ctx.account.role !== "dm" ? viewersFor(scene, { accountId: ctx.account.id })
    : screen || seeAs === "party" ? viewersFor(scene, { accountId: null })
    : seeAs !== "dm" ? viewersFor(scene, { accountId: null, characterId: seeAs }) : [];
  // Places already seen stay visible, dimmed: the player's (or party's) memory, or the one the DM previews.
  const memoryKey = ctx.account.role !== "dm" ? (scene.vision?.shared === false ? ctx.account.id : "party")
    : screen || seeAs === "party" ? "party"
    : seeAs !== "dm" ? (scene.vision?.shared === false ? scene.tokens.find((t) => t.characterId === seeAs)?.owner ?? "" : "party") : "";
  const memory = useMemo(() => (memoryKey ? exploredPath(scene, memoryKey) : ""), [scene.explored, memoryKey, scene.grid]);
  const [alignBox, setAlignBox] = useState<{ a: Pt; b: Pt } | null>(null); // in map pixels
  const [alignN, setAlignN] = useState({ across: 1, down: 1 });
  // Whose eyes the darkness follows: the player's (or party's) characters; the DM can preview any of them.
  const vision = (() => {
    if (!scene.vision?.enabled) return null;
    if (ctx.account.role !== "dm") return viewersFor(scene, { accountId: ctx.account.id });
    if (screen) return viewersFor(scene, { accountId: null });
    if (seeAs === "dm") return null;
    return seeAs === "party" ? viewersFor(scene, { accountId: null }) : viewersFor(scene, { accountId: null, characterId: seeAs });
  })();

  const [areaKind, setAreaKind] = useState<TemplateKind>("circle");
  const [areaSize, setAreaSize] = useState(20);
  const [areaDraft, setAreaDraft] = useState<Omit<Template, "id" | "by" | "byName" | "color"> | null>(null);
  const [selTemplate, setSelTemplate] = useState<string | null>(null);
  // An area spell picked on a sheet (or the battle screen), following the pointer until it's dropped.
  const casting = usePendingCast();
  const [castAt, setCastAt] = useState<Pt | null>(null);
  const [warning, setWarning] = useState("");
  /** A player's move on their turn, waiting for them to confirm it. */
  const [confirmMove, setConfirmMove] = useState<{ id: string; name: string; cost: number; used: number; speed: number; dash: number; commit: () => unknown } | null>(null);
  const cancelMove = (id: string) => { setConfirmMove(null); setMoved((m) => { const n = { ...m }; delete n[id]; return n; }); };
  // The DM's group selection (Shift-click tokens, or Shift-drag a box), moved together.
  const [multi, setMulti] = useState<string[]>([]);
  const [boxSel, setBoxSel] = useState<{ a: Pt; b: Pt } | null>(null);
  const [undoNext, setUndoNext] = useState<string | null>(null);
  useEffect(() => { if (dm) call<{ next: string | null }>("/vtt/undo").then((r) => setUndoNext(r.next)).catch(() => {}); }, [full, dm]);
  const doUndo = () => call<{ undone: string; next: string | null }>("/vtt", "POST", { op: "undo", sceneId: scene.id })
    .then((r) => setUndoNext(r.next)).catch((e) => onError((e as Error).message));
  // Optimistic moves: show where you dropped it until the server's update arrives.
  const [moved, setMoved] = useState<Record<string, Pt>>({});
  const [sized, setSized] = useState<Record<string, { w: number; h: number }>>({});
  const [turned, setTurned] = useState<Record<string, number>>({});
  useEffect(() => { setMoved({}); setSized({}); setTurned({}); }, [scene]);
  const [library, setLibrary] = useState(false);
  // Furnish a room: the kind being drawn, the rectangle being dragged, and the last room made (to shuffle or clear).
  const [roomPlan, setRoomPlan] = useState<{ kind: string; walls: boolean; floor: boolean } | null>(null);
  const [roomRect, setRoomRect] = useState<{ a: Pt; b: Pt } | null>(null);
  const [floorPlan, setFloorPlan] = useState<string | null>(null);
  const [lastRoom, setLastRoom] = useState<{ roomId: string; kind: string; walls: boolean; floor: boolean; rect: { x: number; y: number; w: number; h: number }; placed: number } | null>(null);
  const furnish = async (kind: string, rect: { x: number; y: number; w: number; h: number }, walls: boolean, floor: boolean, roomId?: string) => {
    try {
      const r = await call<{ roomId: string; placed: number; room: { x: number; y: number; w: number; h: number } }>("/vtt", "POST", { op: "furnishRoom", sceneId: scene.id, kind, ...rect, walls, floor, roomId });
      setLastRoom({ roomId: r.roomId, kind, walls, floor, rect: r.room, placed: r.placed });
      setSelected(null);
    } catch (err) { onError((err as Error).message); }
  };

  const sq = sceneSquares(scene);
  const toPx = (p: Pt) => ({ x: g.offsetX + p.x * g.size, y: g.offsetY + p.y * g.size });
  /** Screen position to grid squares. */
  const toSquares = (clientX: number, clientY: number): Pt => {
    const r = box.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: ((clientX - r.left - v.x) / v.z - g.offsetX) / g.size, y: ((clientY - r.top - v.y) / v.z - g.offsetY) / g.size };
  };

  /** Screen position to map-picture pixels (for lining up the grid). */
  const toMapPx = (clientX: number, clientY: number): Pt => {
    const r = box.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - r.left - v.x) / v.z, y: (clientY - r.top - v.y) / v.z };
  };
  /** Set the grid from the marked box: its size over the squares it covers, and where it starts. */
  const applyAlign = async () => {
    if (!alignBox) return;
    const x0 = Math.min(alignBox.a.x, alignBox.b.x), y0 = Math.min(alignBox.a.y, alignBox.b.y);
    const w = Math.abs(alignBox.a.x - alignBox.b.x) / Math.max(1, alignN.across), h = Math.abs(alignBox.a.y - alignBox.b.y) / Math.max(1, alignN.down);
    const size = (w + h) / 2;
    if (size < 10) return onError("Draw the box over a whole square (zoom in if it's small).");
    const mod = (n: number) => ((n % size) + size) % size;
    if (await run({ op: "updateScene", sceneId: scene.id, grid: { size, offsetX: mod(x0), offsetY: mod(y0), show: true } })) { setAlignBox(null); onAligned?.(); }
  };

  /** Wall ends join other walls' ends when close, else (with Snap on) land on grid corners and half squares. */
  const snapWall = (p: Pt): Pt => {
    const ends = (scene.walls ?? []).flatMap((w) => [w.a, w.b]);
    const near = ends.map((q) => ({ q, d: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d < 0.3) return near.q;
    return snapWalls ? { x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 } : { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 };
  };

  // Fit the map to the screen when it opens.
  const fit = () => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const z = Math.min(r.width / scene.width, r.height / scene.height, 2);
    setView({ z, x: (r.width - scene.width * z) / 2, y: (r.height - scene.height * z) / 2 });
  };
  useEffect(fit, [scene.id]);
  useEffect(() => {
    if (!screen) return;
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [screen, scene.id]);

  // While the view moves (pan, zoom, pinch), flames hold still: it keeps moving smooth on any laptop.
  const stillTimer = useRef<number>();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.classList.add("moving");
    clearTimeout(stillTimer.current);
    stillTimer.current = window.setTimeout(() => el.classList.remove("moving"), 350);
  }, [view]);

  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const r = box.current!.getBoundingClientRect();
    const px = cx ?? r.left + r.width / 2, py = cy ?? r.top + r.height / 2;
    setView((v) => {
      const z = Math.max(0.1, Math.min(5, v.z * factor));
      const k = z / v.z;
      return { z, x: px - r.left - (px - r.left - v.x) * k, y: py - r.top - (py - r.top - v.y) * k };
    });
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  // Pings and rulers from the rest of the table.
  useEffect(() => {
    const on = (e: Event) => {
      const m = (e as CustomEvent).detail;
      if (m.sceneId !== scene.id) return;
      if (m.type === "ping") addPing(m.at, m.from);
      if (m.type === "ruler") setRemoteRulers((r) => {
        const next = { ...r };
        if (m.a && m.b) next[m.from] = { a: m.a, b: m.b }; else delete next[m.from];
        return next;
      });
    };
    tableEvents.addEventListener("table", on);
    return () => tableEvents.removeEventListener("table", on);
  }, [scene.id]);
  const pingId = useRef(0);
  const addPing = (at: Pt, from: string) => {
    const id = ++pingId.current;
    setPings((p) => [...p, { id, at, from }]);
    setTimeout(() => setPings((p) => p.filter((x) => x.id !== id)), 2600);
  };
  const ping = (at: Pt) => { addPing(at, ctx.account.name); ctx.send({ type: "ping", sceneId: scene.id, at }); };
  const lastRulerSend = useRef(0);
  const sendRuler = (r: { a: Pt; b: Pt } | null, force = false) => {
    const now = Date.now();
    if (!force && now - lastRulerSend.current < 80) return;
    lastRulerSend.current = now;
    ctx.send({ type: "ruler", sceneId: scene.id, a: r?.a ?? null, b: r?.b ?? null });
  };

  // ----- who can touch which token
  const mine = (t: TokenView) => t.kind === "character" && t.owner === ctx.account.id;
  const canDrag = (t: TokenView) => (dm ? (t.kind === "overlay" ? t.layer === editLayer && !t.locked : editLayer === "map" ? t.layer === "map" : t.layer !== "map") : mine(t) && t.layer === "objects");
  const enc = ctx.encounter;
  const now = enc?.active && enc.turn >= 0 ? enc.entries[enc.turn] : undefined;
  const isTurn = (t: TokenView) => !!now && ((t.characterId && now.characterId === t.characterId) || (t.entryKey && now.key === t.entryKey));

  // ----- pointer handling: pan, pinch, drag tokens, ruler, long-press ping
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<null | {
    kind: "pan" | "token" | "ruler" | "pinch" | "resize" | "rotate" | "room" | "fog" | "area" | "wall" | "pen" | "align" | "zone" | "box" | "cast";
    start: Pt; startView: View; id?: string; grab?: Pt; moved: boolean; pressTimer?: number; pinch?: { d: number; mid: Pt };
    /** Resizing an overlay: its shape (height ÷ width) to keep. */ aspect?: number;
  }>(null);
  const lastTap = useRef<{ id: string; at: number } | null>(null);

  // ----- casting an area spell: the ghost follows the pointer (around the caster for "self" spells)
  const castTok = casting ? scene.tokens.find((t) => (casting.source.kind === "monster" ? t.entryKey === casting.source.entryKey : t.characterId === casting.source.characterId)) : undefined;
  const ghostAt = (at: Pt | null): (Template & { far?: number }) | null => {
    if (!casting || !at) return null;
    const a = casting.area, feet = g.feet || 5;
    let x = at.x, y = at.y, size = a.size, angle = 0, far: number | undefined;
    if (a.origin === "self") {
      if (!castTok) return null;
      const cx = castTok.x + castTok.size / 2, cy = castTok.y + castTok.size / 2;
      angle = Math.round((Math.atan2(at.y - cy, at.x - cx) * 180) / Math.PI);
      if (a.shape === "circle" || a.shape === "square") { x = cx; y = cy; size = a.size + (castTok.size * feet) / 2; }
      else { const r = (angle * Math.PI) / 180; x = cx + (Math.cos(r) * castTok.size) / 2; y = cy + (Math.sin(r) * castTok.size) / 2; }
    } else if (castTok && a.range) {
      far = Math.max(0, Math.hypot(at.x - (castTok.x + castTok.size / 2), at.y - (castTok.y + castTok.size / 2)) - castTok.size / 2) * feet;
    }
    return { id: "cast", kind: a.shape, x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, size, angle, color: a.color, by: "", byName: "", label: a.name, far };
  };
  const ghost = ghostAt(castAt);
  const outOfRange = !!(ghost?.far != null && casting?.area.range && ghost.far > casting.area.range + (g.feet || 5) / 2);
  const caughtNow = ghost ? tokensInTemplate(scene, ghost, scene.tokens).filter((t) => t.id !== castTok?.id && t.layer !== "gm") : [];
  const castSide = casting?.source.kind === "monster" ? "monster" : "character";
  const alliesCaught = caughtNow.filter((t) => t.kind === castSide);
  // A touch screen has no hover, so the first tap (or a drag) only aims and shows who'd be caught; a second tap on
  // the same spot, or the banner's Cast button, casts. Otherwise one tap to look would spend the spell at once.
  const touchAim = useRef<Pt | null>(null); // where (on screen) the last touch aimed
  const [aimedByTouch, setAimedByTouch] = useState(false);
  const noHover = typeof matchMedia === "function" && matchMedia("(hover: none)").matches;
  useEffect(() => { touchAim.current = null; setAimedByTouch(false); if (casting) { setDrawer(null); setTool("move"); setSelTemplate(null); } else setCastAt(null); }, [casting]);
  const dropCast = (at: Pt) => {
    const gh = ghostAt(at);
    if (!casting || !gh) { if (casting?.area.origin === "self") onError(`${casting.who} needs a token on this map.`); return; }
    if (outOfRange && gh.far != null && gh.far > (casting.area.range ?? 0) + (g.feet || 5) / 2) { onError(`${casting.area.name} reaches ${casting.area.range} ft; that's ${Math.round(gh.far / 5) * 5} ft away.`); return; }
    const c = casting;
    call<{ template: Template }>("/vtt", "POST", { op: "castArea", sceneId: scene.id, source: c.source, x: gh.x, y: gh.y, angle: gh.angle })
      .then((r) => { startCast(null); setSelTemplate(r.template.id); setSelected(null); })
      .catch((err) => onError((err as Error).message));
  };

  const onDown = (e: React.PointerEvent, token?: TokenView) => {
    // Touching the map takes the keyboard back from any box (so shortcuts work after picking from a list).
    const focused = document.activeElement as HTMLElement | null;
    if (focused && focused !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName)) focused.blur();
    if (e.button === 2) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      // Two fingers: pinch to zoom (and pan), whatever the first finger was doing.
      clearTimeout(gesture.current?.pressTimer);
      if (gesture.current?.kind === "ruler") { setRuler(null); sendRuler(null, true); }
      setDrag(null);
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: "pinch", start: { x: 0, y: 0 }, startView: viewRef.current, moved: true,
        pinch: { d: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } } };
      return;
    }
    e.stopPropagation();
    const start = { x: e.clientX, y: e.clientY };
    const at = toSquares(e.clientX, e.clientY);
    if (casting) { gesture.current = { kind: "cast", start, startView: viewRef.current, moved: false }; setCastAt(at); return; }
    if ((roomPlan || floorPlan) && dm) {
      // Drawing a room to furnish: whole squares, from where you press to where you let go.
      const a = { x: Math.floor(at.x), y: Math.floor(at.y) };
      gesture.current = { kind: "room", start, startView: viewRef.current, moved: true };
      setRoomRect({ a, b: a });
      return;
    }
    if (aligning && dm) {
      const p = toMapPx(e.clientX, e.clientY);
      gesture.current = { kind: "align", start, startView: viewRef.current, moved: true };
      setAlignBox({ a: p, b: p });
      return;
    }
    if (tool === "ruler") {
      const a = { x: Math.floor(at.x), y: Math.floor(at.y) };
      gesture.current = { kind: "ruler", start, startView: viewRef.current, moved: false };
      setRuler({ a, b: a });
      return;
    }
    if (tool === "ping") { ping(at); gesture.current = null; return; }
    if (tool === "fog" && dm) {
      gesture.current = { kind: "fog", start, startView: viewRef.current, moved: true };
      if (fogShape === "squares") { const a = { x: Math.floor(at.x), y: Math.floor(at.y) }; setFogRect({ a, b: a }); }
      else if (fogShape === "rect") setFogRect({ a: at, b: at });
      else setStrokePts([at]);
      return;
    }
    if (tool === "light" && dm) {
      if (lightMode === "place") run({ op: "addLight", sceneId: scene.id, preset: lightPick, x: at.x, y: at.y });
      if (lightMode === "erase") {
        // The server picks the top zone under the tap from its own up-to-date list.
        run({ op: "removeZoneAt", sceneId: scene.id, x: at.x, y: at.y });
      }
      if (lightMode === "zone") {
        gesture.current = { kind: "zone", start, startView: viewRef.current, moved: true };
        if (zoneShape === "rect") setFogRect({ a: at, b: at }); else setStrokePts([at]);
        return;
      }
      gesture.current = null;
      return;
    }
    if (tool === "walls" && dm) {
      if (wallMode === "erase") {
        const near = (scene.walls ?? []).map((w) => ({ w, d: distToSegment(at, w.a, w.b) })).sort((x, y) => x.d - y.d)[0];
        if (near && near.d < 0.35) run({ op: "removeWall", sceneId: scene.id, wallId: near.w.id });
        gesture.current = null;
        return;
      }
      const a = snapWall(at);
      gesture.current = { kind: "wall", start, startView: viewRef.current, moved: true };
      setWallDraft({ a, b: a, door: wallMode === "door" });
      return;
    }
    if (tool === "draw") {
      if (penErase) {
        const mine = (scene.drawings ?? []).filter((d) => dm || d.by === ctx.account.id);
        const hit = mine.map((d) => ({ d, dist: Math.min(...d.points.map((p, i) => (i ? distToSegment(at, d.points[i - 1], p) : Math.hypot(at.x - p.x, at.y - p.y)))) }))
          .sort((x, y) => x.dist - y.dist)[0];
        if (hit && hit.dist < hit.d.width / 2 + 0.3) run({ op: "erase", sceneId: scene.id, drawingId: hit.d.id });
        gesture.current = null;
        return;
      }
      gesture.current = { kind: "pen", start, startView: viewRef.current, moved: true };
      setStrokePts([at]);
      return;
    }
    if (tool === "area") {
      // Templates start on a grid corner.
      gesture.current = { kind: "area", start, startView: viewRef.current, moved: false };
      // Circles and cubes start on a grid corner; cones and lines may also start mid-edge.
      const snapTo = areaKind === "cone" || areaKind === "line" ? 2 : 1;
      setAreaDraft({ kind: areaKind, x: Math.round(at.x * snapTo) / snapTo, y: Math.round(at.y * snapTo) / snapTo, size: areaSize, angle: 0 });
      return;
    }
    // Shift-click adds a token to the DM's group (or takes it out); Shift-drag on empty map draws a box round a group.
    if (dm && e.shiftKey && tool === "move") {
      if (token && token.layer !== "map" && token.kind !== "overlay") { setMulti((m) => (m.includes(token.id) ? m.filter((x) => x !== token.id) : [...m, token.id])); gesture.current = null; return; }
      if (!token) { gesture.current = { kind: "box", start, startView: viewRef.current, moved: true }; setBoxSel({ a: at, b: at }); return; }
    }
    if (token && canDrag(token)) {
      if (!multi.includes(token.id)) setMulti([]);
      gesture.current = { kind: "token", start, startView: viewRef.current, id: token.id, grab: { x: at.x - token.x, y: at.y - token.y }, moved: false };
      return;
    }
    // Empty map (or a token you can't move): pan, and a long press pings.
    gesture.current = { kind: "pan", start, startView: viewRef.current, id: token?.id, moved: false,
      pressTimer: window.setTimeout(() => { if (gesture.current && !gesture.current.moved) { ping(at); gesture.current.moved = true; } }, 550) };
  };

  /** Drag the corner handle of an overlay: keeps its shape, unless Shift is held. */
  const onResizeDown = (e: React.PointerEvent, t: TokenView) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = { kind: "resize", start: { x: e.clientX, y: e.clientY }, startView: viewRef.current, id: t.id, moved: true, aspect: (t.h ?? 1) / (t.w ?? 1) };
  };

  const onRotateDown = (e: React.PointerEvent, t: TokenView) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = { kind: "rotate", start: { x: e.clientX, y: e.clientY }, startView: viewRef.current, id: t.id, moved: true };
  };
  /** A prop's centre (it turns and resizes about it). */
  const propCentre = (t: TokenView): Pt => { const at = moved[t.id] ?? t; return { x: at.x + (t.w ?? 1) / 2, y: at.y + (t.h ?? 1) / 2 }; };
  /** Place a prop from the library (at a spot, or the middle of the screen), then select it to move, turn and size. */
  const placeProp = async (propId: string, at?: Pt) => {
    const r = box.current!.getBoundingClientRect();
    const spot = at ?? toSquares(r.left + r.width / 2, r.top + r.height / 2);
    try {
      const res = await call<{ token: TokenView }>("/vtt", "POST", { op: "placeProp", sceneId: scene.id, propId, x: spot.x, y: spot.y });
      setEditLayer(res.token.layer === "gm" ? "gm" : "objects");
      setTool("move");
      setSelected(res.token.id);
    } catch (err) { onError((err as Error).message); }
  };

  const onMove = (e: React.PointerEvent) => {
    if (casting && (e.pointerType === "mouse" || pointers.current.size === 1)) setCastAt(toSquares(e.clientX, e.clientY));
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const gs = gesture.current;
    if (!gs) return;
    if (gs.kind === "pinch" && gs.pinch && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const r = box.current!.getBoundingClientRect();
      const v0 = gs.startView;
      const z = Math.max(0.1, Math.min(5, v0.z * (d / gs.pinch.d)));
      const k = z / v0.z;
      setView({ z, x: mid.x - r.left - (gs.pinch.mid.x - r.left - v0.x) * k, y: mid.y - r.top - (gs.pinch.mid.y - r.top - v0.y) * k });
      return;
    }
    const dx = e.clientX - gs.start.x, dy = e.clientY - gs.start.y;
    if (!gs.moved && Math.hypot(dx, dy) > 6) { gs.moved = true; clearTimeout(gs.pressTimer); }
    if (!gs.moved) return;
    if (gs.kind === "pan") setView({ ...gs.startView, x: gs.startView.x + dx, y: gs.startView.y + dy });
    if (gs.kind === "box") { const at = toSquares(e.clientX, e.clientY); setBoxSel((b) => (b ? { a: b.a, b: at } : b)); }
    if (gs.kind === "resize" && gs.id) {
      const t = scene.tokens.find((x) => x.id === gs.id);
      if (t?.prop) {
        // A prop resizes about its centre, along its own (turned) sides.
        const at = toSquares(e.clientX, e.clientY);
        const c = propCentre(t);
        const r = (-(t.rotation ?? 0) * Math.PI) / 180;
        const lx = (at.x - c.x) * Math.cos(r) - (at.y - c.y) * Math.sin(r), ly = (at.x - c.x) * Math.sin(r) + (at.y - c.y) * Math.cos(r);
        const w = Math.max(0.25, Math.round(Math.abs(lx) * 2 * 4) / 4);
        const h = e.shiftKey ? Math.max(0.25, Math.round(Math.abs(ly) * 2 * 4) / 4) : Math.max(0.25, w * (gs.aspect ?? 1));
        setSized((m) => ({ ...m, [t.id]: { w, h } }));
      } else if (t) {
        const at = toSquares(e.clientX, e.clientY);
        const pos = moved[t.id] ?? t;
        const w = Math.max(0.25, at.x - pos.x);
        const h = e.shiftKey ? Math.max(0.25, at.y - pos.y) : Math.max(0.25, w * (gs.aspect ?? 1));
        setSized((m) => ({ ...m, [t.id]: { w, h } }));
      }
    }
    if (gs.kind === "room") { const at = toSquares(e.clientX, e.clientY); setRoomRect((r) => (r ? { a: r.a, b: { x: Math.floor(at.x), y: Math.floor(at.y) } } : r)); }
    if (gs.kind === "rotate" && gs.id) {
      const t = scene.tokens.find((x) => x.id === gs.id);
      if (t) {
        const c = propCentre(t), at = toSquares(e.clientX, e.clientY);
        const deg = (Math.atan2(at.y - c.y, at.x - c.x) * 180) / Math.PI + 90;
        setTurned((m) => ({ ...m, [t.id]: snapAngle(deg, e.shiftKey) }));
      }
    }
    if (gs.kind === "token" && gs.id && gs.grab) {
      const at = toSquares(e.clientX, e.clientY);
      setDrag({ id: gs.id, at: { x: at.x - gs.grab.x, y: at.y - gs.grab.y } });
    }
    if (gs.kind === "fog") {
      const at = toSquares(e.clientX, e.clientY);
      if (fogShape === "squares") setFogRect((r) => (r ? { a: r.a, b: { x: Math.floor(at.x), y: Math.floor(at.y) } } : r));
      else if (fogShape === "rect") setFogRect((r) => (r ? { a: r.a, b: at } : r));
      else setStrokePts((p) => [...p, at]);
    }
    if (gs.kind === "pen") { const at = toSquares(e.clientX, e.clientY); setStrokePts((p) => [...p, at]); }
    if (gs.kind === "zone") {
      const at = toSquares(e.clientX, e.clientY);
      if (zoneShape === "rect") setFogRect((r) => (r ? { a: r.a, b: at } : r)); else setStrokePts((p) => [...p, at]);
    }
    if (gs.kind === "align") { const p = toMapPx(e.clientX, e.clientY); setAlignBox((b) => (b ? { a: b.a, b: p } : b)); }
    if (gs.kind === "wall") { const at = toSquares(e.clientX, e.clientY); setWallDraft((d) => (d ? { ...d, b: snapWall(at) } : d)); }
    if (gs.kind === "area") {
      const at = toSquares(e.clientX, e.clientY);
      setAreaDraft((d) => {
        if (!d) return d;
        const dx = at.x - d.x, dy = at.y - d.y;
        const size = Math.max(g.feet, Math.round((Math.hypot(dx, dy) * g.feet) / g.feet) * g.feet);
        return { ...d, size, angle: Math.round((Math.atan2(dy, dx) * 180) / Math.PI) };
      });
    }
    if (gs.kind === "ruler") {
      const at = toSquares(e.clientX, e.clientY);
      setRuler((r) => {
        const next = r ? { a: r.a, b: { x: Math.floor(at.x), y: Math.floor(at.y) } } : null;
        if (next) sendRuler(next);
        return next;
      });
    }
  };

  const onUp = (e: React.PointerEvent, token?: TokenView) => {
    pointers.current.delete(e.pointerId);
    const gs = gesture.current;
    if (!gs) return;
    if (gs.kind === "cast") {
      gesture.current = null;
      const at = toSquares(e.clientX, e.clientY);
      if (e.pointerType === "mouse") { dropCast(at); return; }
      const prev = touchAim.current;
      if (!gs.moved && prev && Math.hypot(e.clientX - prev.x, e.clientY - prev.y) <= 24) { dropCast(at); return; }
      touchAim.current = { x: e.clientX, y: e.clientY };
      setCastAt(at);
      setAimedByTouch(true);
      return;
    }
    if (gs.kind === "pinch") { if (pointers.current.size === 0) gesture.current = null; return; }
    gesture.current = null;
    clearTimeout(gs.pressTimer);
    if (gs.kind === "ruler") { setRuler(null); sendRuler(null, true); return; }
    if (gs.kind === "align") return; // the box stays until Apply
    if (gs.kind === "fog") {
      const reveal = fogMode === "reveal";
      if (fogShape === "squares" && fogRect) {
        const x = Math.min(fogRect.a.x, fogRect.b.x), y = Math.min(fogRect.a.y, fogRect.b.y);
        run({ op: "fog", sceneId: scene.id, action: "area", area: { x, y, w: Math.abs(fogRect.a.x - fogRect.b.x) + 1, h: Math.abs(fogRect.a.y - fogRect.b.y) + 1, reveal } });
      } else if (fogShape === "rect" && fogRect) {
        const x = Math.min(fogRect.a.x, fogRect.b.x), y = Math.min(fogRect.a.y, fogRect.b.y);
        const w = Math.abs(fogRect.a.x - fogRect.b.x), h = Math.abs(fogRect.a.y - fogRect.b.y);
        if (w > 0.05 && h > 0.05) run({ op: "fog", sceneId: scene.id, action: "area", area: { shape: "rect", x, y, w, h, reveal } });
      } else if (strokePts.length) {
        const pts = simplify(strokePts, 0.1);
        if (fogShape === "lasso" && pts.length >= 3) run({ op: "fog", sceneId: scene.id, action: "area", area: { shape: "poly", points: pts, reveal } });
        if (fogShape === "brush") run({ op: "fog", sceneId: scene.id, action: "area", area: { shape: "brush", points: pts, r: brushFt / g.feet / 2, reveal } });
      }
      setFogRect(null);
      setStrokePts([]);
      return;
    }
    if (gs.kind === "zone") {
      if (zoneShape === "rect" && fogRect) {
        const x = Math.min(fogRect.a.x, fogRect.b.x), y = Math.min(fogRect.a.y, fogRect.b.y), w = Math.abs(fogRect.a.x - fogRect.b.x), h = Math.abs(fogRect.a.y - fogRect.b.y);
        if (w > 0.05 && h > 0.05) run({ op: "addZone", sceneId: scene.id, zone: { shape: "rect", x, y, w, h, lighting: zoneLighting } });
      } else if (strokePts.length) {
        const pts = simplify(strokePts, 0.1);
        if (zoneShape === "lasso" && pts.length >= 3) run({ op: "addZone", sceneId: scene.id, zone: { shape: "poly", points: pts, lighting: zoneLighting } });
        if (zoneShape === "brush") run({ op: "addZone", sceneId: scene.id, zone: { shape: "brush", points: pts, r: brushFt / g.feet / 2, lighting: zoneLighting } });
      }
      setFogRect(null);
      setStrokePts([]);
      return;
    }
    if (gs.kind === "wall") {
      if (wallDraft && Math.hypot(wallDraft.a.x - wallDraft.b.x, wallDraft.a.y - wallDraft.b.y) > 0.1)
        run({ op: "addWalls", sceneId: scene.id, walls: [{ a: wallDraft.a, b: wallDraft.b, door: wallDraft.door }], ...(wallLookNow ? { style: wallLookNow } : {}) });
      setWallDraft(null);
      return;
    }
    if (gs.kind === "pen") {
      const pts = simplify(strokePts, 0.05);
      if (pts.length) run({ op: "draw", sceneId: scene.id, points: pts.length === 1 ? [pts[0], { x: pts[0].x + 0.01, y: pts[0].y }] : pts, color: penColor, width: penWidth, layer: editLayer });
      setStrokePts([]);
      return;
    }
    if (gs.kind === "area") {
      // A tap places the size from the box; a drag sets size and direction.
      if (areaDraft) {
        const d = gs.moved ? areaDraft : { ...areaDraft, size: areaSize };
        call<{ template: Template }>("/vtt", "POST", { op: "addTemplate", sceneId: scene.id, ...d })
          .then((r) => { setSelTemplate(r.template.id); setSelected(null); }).catch((err) => onError((err as Error).message));
        if (gs.moved) setAreaSize(d.size);
      }
      setAreaDraft(null);
      return;
    }
    if (gs.kind === "room") {
      if (roomRect && floorPlan) {
        const x = Math.min(roomRect.a.x, roomRect.b.x), y = Math.min(roomRect.a.y, roomRect.b.y);
        const rect = { x, y, w: Math.abs(roomRect.a.x - roomRect.b.x) + 1, h: Math.abs(roomRect.a.y - roomRect.b.y) + 1 };
        op({ op: "addFloor", sceneId: scene.id, tile: floorPlan, ...rect }).catch((err) => onError((err as Error).message));
      } else if (roomRect && roomPlan) {
        const x = Math.min(roomRect.a.x, roomRect.b.x), y = Math.min(roomRect.a.y, roomRect.b.y);
        const rect = { x, y, w: Math.abs(roomRect.a.x - roomRect.b.x) + 1, h: Math.abs(roomRect.a.y - roomRect.b.y) + 1 };
        if (rect.w < 3 || rect.h < 3) onError("Drag out a room at least 3 × 3 squares.");
        else { furnish(roomPlan.kind, rect, roomPlan.walls, roomPlan.floor); setRoomPlan(null); }
      }
      setRoomRect(null);
      return;
    }
    if (gs.kind === "rotate" && gs.id) {
      const deg = turned[gs.id];
      if (deg != null) op({ op: "updateToken", sceneId: scene.id, tokenId: gs.id, patch: { rotation: deg } }).catch((err) => onError((err as Error).message));
      return;
    }
    const resizing = gs.kind === "resize" && gs.id ? scene.tokens.find((x) => x.id === gs.id) : undefined;
    if (resizing?.prop && sized[resizing.id]) {
      const size = sized[resizing.id], c = propCentre(resizing);
      op({ op: "updateToken", sceneId: scene.id, tokenId: resizing.id, patch: { ...size, x: c.x - size.w / 2, y: c.y - size.h / 2 } }).catch((err) => onError((err as Error).message));
      return;
    }
    if (gs.kind === "resize" && gs.id) {
      const size = sized[gs.id];
      if (size) op({ op: "updateToken", sceneId: scene.id, tokenId: gs.id, patch: size }).catch((err) => onError((err as Error).message));
      return;
    }
    if (gs.kind === "box") {
      if (boxSel) {
        const x0 = Math.min(boxSel.a.x, boxSel.b.x), x1 = Math.max(boxSel.a.x, boxSel.b.x), y0 = Math.min(boxSel.a.y, boxSel.b.y), y1 = Math.max(boxSel.a.y, boxSel.b.y);
        setMulti(scene.tokens.filter((t) => t.layer !== "map" && t.kind !== "overlay" && t.x + t.size / 2 >= x0 && t.x + t.size / 2 <= x1 && t.y + t.size / 2 >= y0 && t.y + t.size / 2 <= y1).map((t) => t.id));
      }
      setBoxSel(null);
      return;
    }
    // Dropping a group: everyone moves by the same amount (whole squares unless placed freely).
    if (gs.kind === "token" && gs.moved && drag && multi.length > 1 && multi.includes(drag.id)) {
      const lead = scene.tokens.find((x) => x.id === drag.id)!;
      const dx = Math.round(drag.at.x - lead.x), dy = Math.round(drag.at.y - lead.y);
      const moves = scene.tokens.filter((t) => multi.includes(t.id)).map((t) => ({ tokenId: t.id, x: t.x + dx, y: t.y + dy }));
      setMoved((m) => ({ ...m, ...Object.fromEntries(moves.map((mv) => [mv.tokenId, { x: mv.x, y: mv.y }])) }));
      op({ op: "moveMany", sceneId: scene.id, moves }).catch((err) => onError((err as Error).message));
      setDrag(null);
      return;
    }
    if (gs.kind === "token" && gs.moved && drag) {
      const t = scene.tokens.find((x) => x.id === drag.id);
      if (t) {
        const q = (n: number) => Math.round(n * 4) / 4;
        const f = (n: number) => Math.round(n * 20) / 20;
        const to = t.kind === "overlay"
          ? { x: q(drag.at.x), y: q(drag.at.y) }
          : t.free ? { x: Math.max(0, Math.min(sq.cols - t.size, f(drag.at.x))), y: Math.max(0, Math.min(sq.rows - t.size, f(drag.at.y))) }
          : { x: Math.max(0, Math.min(sq.cols - t.size, Math.round(drag.at.x))), y: Math.max(0, Math.min(sq.rows - t.size, Math.round(drag.at.y))) };
        setMoved((m) => ({ ...m, [t.id]: to }));
        const from = moved[t.id] ?? t;
        const commit = () => {
          // Leaving an enemy's reach: they may make an opportunity attack.
          if (t.kind === "character" || t.kind === "monster") {
            const threats = leavesReach(t, from, to, scene.tokens);
            if (threats.length) {
              const text = `${t.name} moves out of ${threats.map((x) => x.name).join(" and ")}'s reach: opportunity attack?`;
              setWarning(text);
              setTimeout(() => setWarning((w) => (w === text ? "" : w)), 6000);
              ctx.say(text);
            }
          }
          return op({ op: "move", sceneId: scene.id, tokenId: t.id, ...to }).catch((err) => { onError((err as Error).message); setMoved((m) => { const n = { ...m }; delete n[t.id]; return n; }); });
        };
        // A player's own turn in a fight: confirm the move, up to their speed (or Dash for more).
        if (!dm && t.kind === "character" && t.turnStart && (to.x !== t.x || to.y !== t.y)) {
          const cost = distanceFeet(t, to, g.feet, t.turnStart.diag ?? 0);
          setConfirmMove({ id: t.id, name: t.name, cost, used: t.turnStart.ft ?? 0, speed: t.speed ?? 30, dash: t.turnStart.dash ?? 0, commit });
        } else commit();
      }
      setDrag(null);
      return;
    }
    setDrag(null);
    if (gs.moved) return;
    // A tap.
    const id = gs.id ?? (token?.id);
    if (!id) {
      setSelected(null);
      setMulti([]);
      // Tapped inside an area template? Select it.
      const at = toSquares(e.clientX, e.clientY);
      const hit = [...(scene.templates ?? [])].reverse().find((tp) => templateCells(scene, tp).some((c) => c.x === Math.floor(at.x) && c.y === Math.floor(at.y)));
      setSelTemplate(hit?.id ?? null);
      return;
    }
    const t = scene.tokens.find((x) => x.id === id)!;
    const double = lastTap.current && lastTap.current.id === id && Date.now() - lastTap.current.at < 400;
    lastTap.current = { id, at: Date.now() };
    setSelected(id);
    setSelTemplate(null);
    if (t.kind === "monster" || (t.kind === "character" && !mine(t))) setTarget(t.name);
    if (double) openDrawer(t);
  };

  const openDrawer = (t: TokenView) => {
    if (t.kind === "character" && (mine(t) || dm) && ctx.characters.some((c) => c.id === t.characterId)) setDrawer(t.id);
    else if (t.kind === "monster" && dm) setDrawer(t.id);
  };

  // Draw order: map layer, then tokens, then GM layer; the one being dragged on top.
  const order: Layer[] = ["map", "objects", "gm"];
  // Within a layer: overlays (by their stacking order), then props, then creatures on top.
  const rank = (t: TokenView) => (t.kind === "overlay" ? 0 : t.kind === "object" ? 1 : 2);
  const tokens = useMemo(() => [...scene.tokens].sort((a, b) =>
    order.indexOf(a.layer) - order.indexOf(b.layer) || rank(a) - rank(b) || (a.z ?? 0) - (b.z ?? 0)), [scene.tokens]);
  const selectedToken = scene.tokens.find((t) => t.id === selected);

  // Keyboard shortcuts (not while typing in a box).
  const keyRef = useRef<(e: KeyboardEvent) => void>();
  keyRef.current = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { if (dm && undoNext) { e.preventDefault(); doUndo(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tools: Record<string, Tool> = { m: "move", r: "ruler", p: "ping", a: "area", d: "draw", ...(dm ? { f: "fog", w: "walls", l: "light" } : {}) };
    const k = e.key.toLowerCase();
    if (tools[k]) { setTool(tools[k]); return; }
    if (e.key === "Escape" && casting) { startCast(null); return; }
    if (e.key === "Escape" && (roomPlan || floorPlan)) { setRoomPlan(null); setFloorPlan(null); setRoomRect(null); return; }
    if (e.key === "Escape") { setSelected(null); setMulti([]); setRuler(null); setBoxSel(null); setDrawer(null); return; }
    if (e.key === "+" || e.key === "=") { zoomAt(1.25); return; }
    if (e.key === "-" || e.key === "_") { zoomAt(1 / 1.25); return; }
    if (e.key === "0") { fit(); return; }
    const arrows: Record<string, Pt> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };
    const d = arrows[e.key];
    if (d) {
      const ids = multi.length > 1 ? multi : selected ? [selected] : !dm && myTokens.length ? [myTokens[0].id] : [];
      const ts = scene.tokens.filter((t) => ids.includes(t.id) && canDrag(t));
      if (!ts.length) return;
      e.preventDefault();
      const step = (t: TokenView) => (t.kind === "overlay" ? 0.25 : t.free && e.shiftKey ? 0.05 : 1);
      const moves = ts.map((t) => ({ tokenId: t.id, x: Math.max(0, Math.min(sq.cols - t.size, t.x + d.x * step(t))), y: Math.max(0, Math.min(sq.rows - t.size, t.y + d.y * step(t))) }));
      setMoved((m) => ({ ...m, ...Object.fromEntries(moves.map((mv) => [mv.tokenId, { x: mv.x, y: mv.y }])) }));
      (moves.length > 1 ? op({ op: "moveMany", sceneId: scene.id, moves }) : op({ op: "move", sceneId: scene.id, ...moves[0] })).catch((err) => onError((err as Error).message));
      return;
    }
    if (dm && (e.key === "[" || e.key === "]" || e.key === "{" || e.key === "}") && selectedToken?.prop && !selectedToken.locked) {
      // [ and ] turn the selected prop 15° (with Shift, 1°).
      const step = (e.key === "[" || e.key === "{" ? -1 : 1) * (e.shiftKey ? 1 : 15);
      const deg = snapAngle((selectedToken.rotation ?? 0) + step, e.shiftKey);
      setTurned((m) => ({ ...m, [selectedToken.id]: deg }));
      op({ op: "updateToken", sceneId: scene.id, tokenId: selectedToken.id, patch: { rotation: deg } }).catch((err) => onError((err as Error).message));
      return;
    }
    if (dm && (e.key === "Delete" || e.key === "Backspace")) {
      const ids = multi.length > 1 ? multi : selected ? [selected] : [];
      const ts = scene.tokens.filter((t) => ids.includes(t.id));
      if (!ts.length || !confirm(`Remove ${ts.length === 1 ? ts[0].name : `${ts.length} tokens`} from the map?`)) return;
      Promise.all(ts.map((t) => op({ op: "removeToken", sceneId: scene.id, tokenId: t.id }))).catch((err) => onError((err as Error).message));
      setSelected(null); setMulti([]);
    }
  };
  useEffect(() => {
    if (screen) return;
    const h = (e: KeyboardEvent) => keyRef.current?.(e);
    addEventListener("keydown", h);
    return () => removeEventListener("keydown", h);
  }, [screen]);
  const drawerToken = scene.tokens.find((t) => t.id === drawer);
  const myTokens = scene.tokens.filter(mine);

  /** Where a token is drawn now: under the finger while dragged (with its group), else where it was dropped. */
  const tokenAt = (t: TokenView): Pt => {
    const lead = drag && multi.length > 1 && multi.includes(drag.id) && multi.includes(t.id) && drag.id !== t.id ? scene.tokens.find((x) => x.id === drag.id) : undefined;
    return drag?.id === t.id ? drag.at : lead ? { x: t.x + drag!.at.x - lead.x, y: t.y + drag!.at.y - lead.y } : moved[t.id] ?? t;
  };
  // Auras: a soft ring reaching out from the token's edge, under every token.
  const renderAura = (t: TokenView) => {
    const a = t.aura!;
    const at = tokenAt(t);
    const reach = a.radius / g.feet;
    const c = toPx({ x: at.x + t.size / 2, y: at.y + t.size / 2 });
    const r = (t.size / 2 + reach) * g.size;
    return (
      <div key={`aura-${t.id}`} className="aura" style={{ left: c.x - r, top: c.y - r, width: r * 2, height: r * 2, ["--ac" as string]: a.color, borderWidth: Math.max(1.5, 2 / view.z) }}
        title={`${a.label ?? "Aura"}: ${a.radius} ft`}>
        {a.label && <span className="aura-label" style={{ fontSize: Math.max(9, g.size * 0.22) }}>{a.label}</span>}
      </div>
    );
  };
  const renderToken = (t: TokenView) => {
    const at = tokenAt(t);
    const p = toPx(at);
    if (t.kind === "light") {
      // A placed light (only the DM sees the marker; everyone sees its light).
      const s = g.size * 0.45;
      const c = toPx({ x: at.x + 0.5, y: at.y + 0.5 });
      return (
        <div key={t.id} className={`light-marker ${selected === t.id ? "sel" : ""} ${canDrag(t) ? "draggable" : ""}`}
          style={{ left: c.x - s / 2, top: c.y - s / 2, width: s, height: s, fontSize: s * 0.6, ["--lc" as string]: t.light?.color ?? "#ffcf8a",
            pointerEvents: dm && editLayer !== "map" ? "auto" : "none" }}
          onPointerDown={(e) => onDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e, t); }} title={`${t.name}: ${t.light?.bright ?? 0}/${t.light?.dim ?? 0} ft`}>
          {t.light?.flicker ? "🔥" : "✦"}
        </div>
      );
    }
    if (t.kind === "overlay" && t.floor) {
      // A floor: its tile repeated across the rectangle, lined up with the grid so patches meet without a seam.
      const at = tokenAt(t);
      const p = toPx(at);
      const size = sized[t.id] ?? { w: t.w ?? 1, h: t.h ?? 1 };
      const interactive = dm && t.layer === editLayer;
      return (
        <div key={t.id} data-floor={t.floor}
          className={`overlay-pic floor-pic ${selected === t.id ? "sel" : ""} ${t.locked ? "locked" : ""} ${canDrag(t) ? "draggable" : ""} ${t.layer === "gm" ? "layer-gm" : ""}`}
          style={{ left: p.x, top: p.y, width: size.w * g.size, height: size.h * g.size, pointerEvents: interactive ? "auto" : "none", opacity: t.opacity ?? 1,
            backgroundImage: `url(/art/tiles/${t.floor}.webp)`, backgroundSize: `${TILE_SQUARES * g.size}px ${TILE_SQUARES * g.size}px`,
            backgroundPosition: `${-at.x * g.size}px ${-at.y * g.size}px` }}
          onPointerDown={(e) => onDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e, t); }}
          title={dm ? t.name : undefined}>
          {interactive && selected === t.id && !t.locked && (
            <span className="resize-handle" style={{ width: 22 / view.z, height: 22 / view.z, right: -10 / view.z, bottom: -10 / view.z }} onPointerDown={(e) => onResizeDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e); }} title="Drag to resize (hold Shift to change the shape)" />
          )}
        </div>
      );
    }
    if (t.kind === "overlay" && t.prop) {
      // A prop: turns about its centre to any angle; a door prop swings open with its door.
      const size = sized[t.id] ?? { w: t.w ?? 1, h: t.h ?? 1 };
      const c = propCentre(t);
      const pp = toPx({ x: c.x - size.w / 2, y: c.y - size.h / 2 });
      const rot = turned[t.id] ?? t.rotation ?? 0;
      const door = t.wallId ? scene.walls?.find((w) => w.id === t.wallId) : undefined;
      const interactive = dm && t.layer === editLayer;
      const editing = interactive && selected === t.id && !t.locked;
      return (
        <div key={t.id} data-prop={t.prop}
          className={`overlay-pic prop-pic ${selected === t.id ? "sel" : ""} ${t.locked ? "locked" : ""} ${canDrag(t) ? "draggable" : ""} ${drag?.id === t.id ? "dragging" : ""} ${t.layer === "gm" ? "layer-gm" : ""} ${door?.open ? "door-open" : ""}`}
          style={{ left: pp.x, top: pp.y, width: size.w * g.size, height: size.h * g.size, transform: rot ? `rotate(${rot}deg)` : undefined, pointerEvents: interactive ? "auto" : "none" }}
          onPointerDown={(e) => onDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e, t); }}
          title={dm ? t.name : undefined}>
          {t.image && <img src={mediaUrl(t.image)} alt="" draggable={false} style={{ opacity: t.opacity ?? 1 }} />}
          {editing && <>
            <span className="resize-handle" style={{ width: 22 / view.z, height: 22 / view.z, right: -10 / view.z, bottom: -10 / view.z }} onPointerDown={(e) => onResizeDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e); }} title="Drag to resize (hold Shift to change the shape)" />
            <span className="rotate-handle" style={{ width: 24 / view.z, height: 24 / view.z, top: -40 / view.z, marginLeft: -12 / view.z, fontSize: 15 / view.z }} onPointerDown={(e) => onRotateDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e); }} title="Drag to turn (snaps to 15°; hold Shift to turn freely). Keys: [ and ]">⟳</span>
            {turned[t.id] != null && <span className="rotate-angle" style={{ fontSize: 13 / view.z, top: -64 / view.z }}>{Math.round(rot)}°</span>}
          </>}
        </div>
      );
    }
    if (t.kind === "overlay") {
      const size = sized[t.id] ?? { w: t.w ?? 1, h: t.h ?? 1 };
      const interactive = dm && t.layer === editLayer;
      return (
        <div key={t.id}
          className={`overlay-pic ${selected === t.id ? "sel" : ""} ${t.locked ? "locked" : ""} ${canDrag(t) ? "draggable" : ""} ${drag?.id === t.id ? "dragging" : ""} ${t.layer === "gm" ? "layer-gm" : ""}`}
          style={{ left: p.x, top: p.y, width: size.w * g.size, height: size.h * g.size, pointerEvents: interactive ? "auto" : "none" }}
          onPointerDown={(e) => onDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e, t); }}
          title={dm ? t.name : undefined}>
          {t.image && <img src={mediaUrl(t.image)} alt="" draggable={false} style={{ opacity: t.opacity ?? 1, transform: t.rotation ? `rotate(${t.rotation}deg)${t.rotation % 180 ? ` scale(${size.h / size.w}, ${size.w / size.h})` : ""}` : undefined }} />}
          {interactive && selected === t.id && !t.locked && (
            <span className="resize-handle" style={{ width: 22 / view.z, height: 22 / view.z, right: -10 / view.z, bottom: -10 / view.z }} onPointerDown={(e) => onResizeDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e); }} title="Drag to resize (hold Shift to change the shape)" />
          )}
        </div>
      );
    }
    const px = t.size * g.size;
    // The DM picks things on the layer they're working on (Tokens and GM only go together); players only Tokens.
    // Players only touch creatures (props never get in the way of grabbing your own token).
    const interactive = dm ? (editLayer === "map" ? t.layer === "map" : t.layer !== "map") : t.layer === "objects" && t.kind !== "object";
    return (
      <div key={t.id}
        className={`token layer-${t.layer} ${t.kind} ${selected === t.id || multi.includes(t.id) ? "sel" : ""} ${isTurn(t) ? "turn" : ""} ${t.status ?? ""} ${target === t.name ? "targeted" : ""} ${canDrag(t) ? "draggable" : ""} ${drag?.id === t.id ? "dragging" : ""}`}
        style={{ left: p.x, top: p.y, width: px, height: px, pointerEvents: interactive ? "auto" : "none", ["--tc" as string]: t.color, fontSize: Math.max(10, g.size * 0.32) }}
        onPointerDown={(e) => onDown(e, t)} onPointerUp={(e) => { e.stopPropagation(); onUp(e, t); }}
        onDoubleClick={(e) => { e.stopPropagation(); openDrawer(t); }}
        title={tokenTitle(t)}>
        <TokenBody t={t} size={px} />
        {t.elevation ? <span className={`elev-badge ${t.elevation < 0 ? "down" : ""}`} title={`${Math.abs(t.elevation)} ft ${t.elevation > 0 ? "up" : "down"}`}>{t.elevation > 0 ? "↑" : "↓"}{Math.abs(t.elevation)}</span> : null}
        {t.turnStart && (() => {
          // Feet already moved this turn, plus the move being dragged (or just dropped) now.
          const done = t.turnStart.ft ?? 0;
          const ft = done + (drag?.id === t.id || moved[t.id] ? distanceFeet(t, at, g.feet, t.turnStart.diag ?? 0) : 0);
          const speed = t.speed ?? 30;
          const allowed = speed * (1 + (t.turnStart.dash ?? 0));
          return <span className={`move-badge ${ft > allowed ? "over" : ""}`} title={ft > allowed ? "Further than their speed: Dash, or check with the DM" : t.turnStart.dash ? "Moved this turn (Dashed)" : "Moved this turn"}>{ft} / {allowed} ft</span>;
        })()}
      </div>
    );
  };

  return (
    <div className={`board-wrap ${drawerToken ? "with-drawer" : ""}`}>
      <InitiativeStrip ctx={ctx} scene={scene} controls={!screen} onFocus={(t) => {
        const r = box.current!.getBoundingClientRect();
        const p = toPx({ x: t.x + t.size / 2, y: t.y + t.size / 2 });
        setView((v) => ({ ...v, x: r.width / 2 - p.x * v.z, y: r.height / 2 - p.y * v.z }));
      }} />
      {!screen && <div className="map-tools row wrap">
        <span className="seg">
          {(["move", "ruler", "ping", "area", "draw", ...(dm ? ["fog", "walls", "light"] : [])] as Tool[]).map((t) => (
            <button key={t} className={tool === t ? "on" : ""} onClick={() => setTool(t)}
              title={{ move: "Select, move and pan", ruler: "Drag to measure", ping: "Tap to ping everyone", area: "Drag to place a spell area", fog: "Reveal or hide areas", walls: "Walls, doors and line of sight", draw: "Draw on the map", light: "Lighting, and light sources to place" }[t]}>
              {{ move: "✋ Move", ruler: "📏 Ruler", ping: "📍 Ping", area: "🔥 Area", fog: "🌫 Fog", walls: "🧱 Walls", draw: "✏ Draw", light: "💡 Light" }[t]}
            </button>
          ))}
        </span>
        <span className="seg">
          <button onClick={() => zoomAt(1 / 1.25)} aria-label="Zoom out">−</button>
          <button onClick={fit} title="Fit the map to the screen">Fit</button>
          <button onClick={() => zoomAt(1.25)} aria-label="Zoom in">+</button>
        </span>
        {dm && (
          <span className="seg" title="Which layer you're working on">
            {LAYERS.map((l) => <button key={l.id} className={editLayer === l.id ? "on" : ""} onClick={() => setEditLayer(l.id)}>{l.name}</button>)}
          </span>
        )}
        {dm && <DmAdd ctx={ctx} scene={scene} layer={editLayer} run={run} />}
        {dm && <button className={library ? "on" : ""} onClick={() => setLibrary(!library)} title="Doors, traps, chests, furniture and more to put on the map">🧰 Props</button>}
        {!dm && myTokens.length > 0 && (
          <button onClick={() => openDrawer(myTokens[0])}>My combat page</button>
        )}
        {tool === "area" && (
          <span className="row">
            <select value={areaKind} onChange={(e) => setAreaKind(e.target.value as TemplateKind)} aria-label="Shape">
              {TEMPLATE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
            <input className="num tiny" type="number" min={5} step={5} value={areaSize} onChange={(e) => setAreaSize(Math.max(5, Number(e.target.value) || 5))} aria-label="Size in feet" /> ft
          </span>
        )}
        {tool === "fog" && dm && (
          <span className="row wrap">
            <select value={fogShape} onChange={(e) => setFogShape(e.target.value as FogShape)} aria-label="Fog shape">
              <option value="squares">Whole squares</option>
              <option value="rect">Rectangle (free)</option>
              <option value="lasso">Lasso (draw a shape)</option>
              <option value="brush">Brush</option>
            </select>
            {fogShape === "brush" && <label className="row small">Brush <input className="num tiny" type="number" min={1} step={5} value={brushFt} onChange={(e) => setBrushFt(Math.max(1, Number(e.target.value) || 5))} /> ft</label>}
            <span className="seg">
              <button className={fogMode === "reveal" ? "on" : ""} onClick={() => setFogMode("reveal")}>Reveal</button>
              <button className={fogMode === "hide" ? "on" : ""} onClick={() => setFogMode("hide")}>Hide</button>
            </span>
            <button className="small" onClick={() => run({ op: "fog", sceneId: scene.id, action: "revealAll" })}>Reveal all</button>
            <button className="small" onClick={() => confirm("Cover the whole map in fog?") && run({ op: "fog", sceneId: scene.id, action: "hideAll" })}>Hide all</button>
            <button className="small" onClick={() => run({ op: "fog", sceneId: scene.id, action: scene.fog?.enabled ? "disable" : "enable" })}>{scene.fog?.enabled ? "Fog off" : "Fog on"}</button>
            {Object.keys(scene.explored ?? {}).length > 0 && <button className="small ghost" title="Players forget the places they've seen on this map" onClick={() => confirm("Make the players forget what they've explored on this map?") && run({ op: "forgetExplored", sceneId: scene.id })}>Forget explored</button>}
          </span>
        )}
        {tool === "walls" && dm && (
          <span className="row wrap">
            <span className="seg">
              <button className={wallMode === "wall" ? "on" : ""} onClick={() => setWallMode("wall")} title="Drag to draw a wall">Wall</button>
              <button className={wallMode === "door" ? "on" : ""} onClick={() => setWallMode("door")} title="Drag to draw a door">Door</button>
              <button className={wallMode === "erase" ? "on" : ""} onClick={() => setWallMode("erase")} title="Tap a wall to remove it">Erase</button>
            </span>
            <label className="row small"><input type="checkbox" checked={snapWalls} onChange={(e) => setSnapWalls(e.target.checked)} /> Snap</label>
            <select value={wallLookNow} onChange={(e) => setWallLook(e.target.value)} aria-label="Wall look" title="What new walls look like to everyone">
              <option value="">Invisible (in the picture)</option>
              {WALL_STYLES.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
            <label className="row small"><input type="checkbox" checked={!!scene.vision?.enabled} onChange={(e) => run({ op: "vision", sceneId: scene.id, enabled: e.target.checked })} /> Vision on</label>
            <label className="row small" title="Everyone sees what any party member sees"><input type="checkbox" checked={scene.vision?.shared !== false} onChange={(e) => run({ op: "vision", sceneId: scene.id, shared: e.target.checked })} /> Shared vision</label>
            {scene.image && <button className="small" onClick={() => {
              if (auto) return setAuto(null);
              setAuto({ opts: { threshold: 0.05, detail: 0.2, minLength: 1.5 }, replace: (scene.walls?.length ?? 0) === 0, preview: null, busy: false });
              // Start from a setting that suits this picture.
              suggestThreshold(scene).then((threshold) => setAuto((a) => (a ? { ...a, opts: { ...a.opts, threshold } } : a))).catch(() => {});
            }}>✨ Auto-walls</button>}
            {(scene.walls?.length ?? 0) > 0 && <button className="small ghost" onClick={() => confirm("Remove every wall and door on this map?") && run({ op: "clearWalls", sceneId: scene.id })}>Clear walls</button>}
          </span>
        )}
        {dm && scene.vision?.enabled && (
          <select value={seeAs} onChange={(e) => setSeeAs(e.target.value)} aria-label="See as" title="Preview what players see">
            <option value="dm">👁 See everything</option>
            <option value="party">👁 As the party</option>
            {scene.tokens.filter((t) => t.kind === "character" && t.characterId).map((t) => <option key={t.id} value={t.characterId}>👁 As {t.name}</option>)}
          </select>
        )}
        {tool === "light" && dm && (
          <span className="row wrap">
            <select value={scene.vision?.lighting ?? "bright"} onChange={(e) => run({ op: "vision", sceneId: scene.id, lighting: e.target.value })} aria-label="Lighting" title="How the whole map is lit">
              <option value="bright">☀ Daylight</option><option value="dim">🌗 Dim light</option><option value="dark">🌑 Darkness</option>
            </select>
            <span className="seg">
              <button className={lightMode === "place" ? "on" : ""} onClick={() => setLightMode("place")} title="Tap to place a light source">Lights</button>
              <button className={lightMode === "zone" ? "on" : ""} onClick={() => setLightMode("zone")} title="Draw an area with its own lighting">Zones</button>
              <button className={lightMode === "erase" ? "on" : ""} onClick={() => setLightMode("erase")} title="Tap inside a zone to remove it">Erase zone</button>
            </span>
            {lightMode === "place" && (
              <>
                <select value={lightPick} onChange={(e) => setLightPick(e.target.value)} aria-label="Light to place">
                  {LIGHTS.filter((l) => l.light).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
                <span className="muted small">Tap the map to place it. Tap a light (Tokens layer, ✋ Move) to change it.</span>
              </>
            )}
            {lightMode === "zone" && (
              <>
                <select value={zoneLighting} onChange={(e) => setZoneLighting(e.target.value as typeof zoneLighting)} aria-label="Zone lighting">
                  <option value="bright">☀ Daylight zone</option><option value="dim">🌗 Dim zone</option><option value="dark">🌑 Darkness zone</option>
                </select>
                <select value={zoneShape} onChange={(e) => setZoneShape(e.target.value as typeof zoneShape)} aria-label="Zone shape">
                  <option value="lasso">Lasso (draw a shape)</option><option value="rect">Rectangle</option><option value="brush">Brush</option>
                </select>
                {zoneShape === "brush" && <label className="row small">Brush <input className="num tiny" type="number" min={1} step={5} value={brushFt} onChange={(e) => setBrushFt(Math.max(1, Number(e.target.value) || 5))} /> ft</label>}
              </>
            )}
            {(scene.lightZones?.length ?? 0) > 0 && <button className="small ghost" onClick={() => confirm("Remove every lighting zone on this map?") && run({ op: "clearZones", sceneId: scene.id })}>Clear zones</button>}
          </span>
        )}
        {tool === "draw" && (
          <span className="row wrap">
            <span className="row swatches">
              {["#f1c40f", "#e74c3c", "#3498db", "#2ecc71", "#ffffff", "#111111"].map((c) => <button key={c} className={`swatch ${penColor === c && !penErase ? "on" : ""}`} style={{ background: c }} onClick={() => { setPenColor(c); setPenErase(false); }} aria-label={`Pen ${c}`} />)}
            </span>
            <select value={penWidth} onChange={(e) => setPenWidth(Number(e.target.value))} aria-label="Pen width">
              <option value={0.05}>Thin</option><option value={0.1}>Medium</option><option value={0.25}>Thick</option><option value={0.6}>Marker</option>
            </select>
            <button className={`small ${penErase ? "primary" : ""}`} onClick={() => setPenErase(!penErase)} title="Tap a drawing to rub it out">🧽 Rub out</button>
            {(scene.drawings ?? []).some((d) => dm || d.by === ctx.account.id) && <button className="small ghost" onClick={() => run({ op: "clearDrawings", sceneId: scene.id })}>{dm ? "Clear all drawings" : "Clear mine"}</button>}
            {dm && <span className="muted small">on the {LAYERS.find((l) => l.id === editLayer)?.name} layer</span>}
          </span>
        )}
        {!dm && myTokens.length > 0 && (() => {
          // Only what this character carries (Chapter 6): candles, torches, a lantern (hood up or down).
          const t = myTokens[0];
          const c = ctx.characters.find((x) => x.id === t.characterId);
          const has = (id: string) => !!c?.inventory.some((i) => i.ref === `light:${id}` && i.qty > 0);
          const options = LIGHTS.filter((l) => l.carried && has(l.id === "hooded-lantern" ? "lantern" : l.id));
          const current = t.light?.source ?? "none";
          return (
            <span className="row">
              <select value={current} onChange={(e) => run({ op: "setLight", sceneId: scene.id, tokenId: t.id, preset: e.target.value })} aria-label="My light"
                title={options.length ? "A light you carry" : "Buy a torch (1c) or a lantern in the shop to light your way"}>
                <option value="none">💡 No light</option>
                {options.map((l) => {
                  const part = t.fuel?.[burnKey(l.id) ?? ""];
                  return <option key={l.id} value={l.id}>🔥 {l.name}{part != null ? ` · ${burnText(part)} left` : ""}</option>;
                })}
                {!options.length && <option disabled>(nothing to light: buy a torch)</option>}
              </select>
              {current !== "none" && <ItemInfoButton item={c?.inventory.find((i) => i.ref === `light:${current === "hooded-lantern" ? "lantern" : current}`)} />}
              {t.light?.burnLeft != null && <span className={`tag burn ${t.light.burnLeft <= 10 ? "low" : ""}`} title="Game time before it burns out">🕯 {burnText(t.light.burnLeft)}</span>}
            </span>
          );
        })()}
        {(scene.templates?.length ?? 0) > 0 && dm && <button className="small ghost" onClick={() => run({ op: "clearTemplates", sceneId: scene.id })}>Clear areas</button>}
        {dm && <button className="small ghost" disabled={!undoNext} onClick={doUndo} title={undoNext ? `Undo ${undoNext} (Ctrl+Z)` : "Nothing to undo"}>↶ Undo{undoNext ? `: ${undoNext}` : ""}</button>}
        {dm && multi.length > 1 && <span className="tag">{multi.length} selected · drag one to move them all <button className="link" onClick={() => setMulti([])} aria-label="Clear selection">✕</button></span>}
        {!dm && myTokens.length > 0 && <HeightControl t={myTokens[0]} set={(elevation) => run({ op: "elevate", sceneId: scene.id, tokenId: myTokens[0].id, elevation })} />}
        {!dm && myTokens.length > 0 && <AuraControl t={myTokens[0]} set={(aura) => run({ op: "aura", sceneId: scene.id, tokenId: myTokens[0].id, aura })} />}
        {target && <span className="tag">🎯 {target} <button className="link" onClick={() => setTarget("")} aria-label="Clear target">✕</button></span>}
      </div>}

      <div className={`board tool-${tool} ${screen ? "screen" : ""}`} ref={box}
        onPointerDown={(e) => onDown(e)} onPointerMove={onMove} onPointerUp={(e) => onUp(e)} onPointerCancel={(e) => onUp(e)}
        onContextMenu={(e) => e.preventDefault()}
        onDragOver={(e) => { if (dm && e.dataTransfer.types.includes("application/x-prop")) e.preventDefault(); }}
        onDrop={(e) => { const id = e.dataTransfer.getData("application/x-prop"); if (dm && id) { e.preventDefault(); placeProp(id, toSquares(e.clientX, e.clientY)); } }}>
        <div className="world" style={{ width: scene.width, height: scene.height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
          {scene.image ? <img className="map-img" src={mediaUrl(scene.image)} alt="" draggable={false} /> : <div className="map-plain" />}
          {/* The Map layer sits under the grid lines, so the grid draws over map pictures and overlays. */}
          {tokens.filter((t) => t.layer === "map").map((t) => renderToken(t))}
          <DrawingsLayer scene={scene} drawings={(scene.drawings ?? []).filter((d) => d.layer === "map")} />
          {g.show && <GridLines scene={scene} />}
          <WallArt scene={scene} />
          {tokens.filter((t) => t.layer !== "map" && t.aura).map(renderAura)}
          {tokens.filter((t) => t.layer !== "map").map((t) => renderToken(t))}
          <DrawingsLayer scene={scene} drawings={(scene.drawings ?? []).filter((d) => d.layer !== "map")} />

          {(scene.templates ?? []).map((tp) => <TemplateShape key={tp.id} scene={scene} t={tp} selected={selTemplate === tp.id} />)}
          {areaDraft && <TemplateShape scene={scene} t={{ ...areaDraft, id: "draft", color: "#e67e22", by: "", byName: "" }} selected />}
          {casting && castTok && casting.area.origin === "point" && casting.area.range && (
            <svg className="cast-range" width={scene.width} height={scene.height} aria-hidden>
              <circle cx={g.offsetX + (castTok.x + castTok.size / 2) * g.size} cy={g.offsetY + (castTok.y + castTok.size / 2) * g.size} r={(casting.area.range / g.feet + castTok.size / 2) * g.size} />
            </svg>
          )}
          {ghost && <TemplateShape scene={scene} t={outOfRange ? { ...ghost, color: "#888888" } : ghost} selected />}
          {ghost && caughtNow.length > 0 && (
            <svg className="cast-caught" width={scene.width} height={scene.height} aria-hidden>
              {caughtNow.map((t) => <circle key={t.id} className={t.kind === castSide ? "ally" : "foe"} cx={g.offsetX + (t.x + t.size / 2) * g.size} cy={g.offsetY + (t.y + t.size / 2) * g.size} r={(t.size / 2) * g.size + 4} />)}
            </svg>
          )}
          <LightingLayer scene={scene} viewers={lightViewers} see={dm && seeAs === "dm"} memory={memory} />
          {vision && <DarknessLayer scene={scene} viewers={vision} opacity={dm ? 0.78 : 1} memory={memory} />}
          {scene.fog?.enabled && <FogLayer scene={scene} see={dm} />}
          {dm && (tool === "walls" || (scene.walls?.length ?? 0) > 0 && seeAs === "dm") && <WallsLayer scene={scene} editing={tool === "walls"} draft={wallDraft} />}
          {(scene.walls ?? []).some((w) => w.door) && !(dm && tool === "walls" && wallMode === "erase") && (
            <DoorIcons scene={scene} viewers={dm ? null : vision} dm={dm} onToggle={(w, lock) => run(lock ? { op: "door", sceneId: scene.id, wallId: w.id, locked: !w.locked } : { op: "door", sceneId: scene.id, wallId: w.id, open: !w.open })} />
          )}
          {dm && tool === "light" && <ZoneOutlines scene={scene} />}
          {auto?.preview && <WallPreview scene={scene} walls={auto.preview} />}
          {gesture.current?.kind === "zone" && zoneShape === "rect" && <DraftStroke scene={scene} kind="rect" points={[]} rect={fogRect} reveal={zoneLighting !== "dark"} />}
          {strokePts.length > 0 && tool === "light" && <DraftStroke scene={scene} kind={zoneShape === "lasso" ? "poly" : "brush"} points={strokePts} r={brushFt / g.feet / 2} reveal={zoneLighting !== "dark"} />}
          {gesture.current?.kind === "fog" && fogShape === "rect" && <DraftStroke scene={scene} kind="rect" points={[]} rect={fogRect} reveal={fogMode === "reveal"} />}
          {strokePts.length > 0 && tool === "fog" && <DraftStroke scene={scene} kind={fogShape === "lasso" ? "poly" : "brush"} points={strokePts} r={brushFt / g.feet / 2} reveal={fogMode === "reveal"} />}
          {strokePts.length > 0 && tool === "draw" && <DrawingsLayer scene={scene} drawings={[{ id: "draft", layer: "objects", points: strokePts, color: penColor, width: penWidth, by: "" }]} />}
          <svg className="overlay-svg" width={scene.width} height={scene.height}>
            {fogRect && fogShape === "squares" && (() => {
              const x = Math.min(fogRect.a.x, fogRect.b.x), y = Math.min(fogRect.a.y, fogRect.b.y);
              const p = toPx({ x, y });
              return <rect className={`fog-draft ${fogMode}`} x={p.x} y={p.y} width={(Math.abs(fogRect.a.x - fogRect.b.x) + 1) * g.size} height={(Math.abs(fogRect.a.y - fogRect.b.y) + 1) * g.size} />;
            })()}
            {roomRect && (() => {
              const x = Math.min(roomRect.a.x, roomRect.b.x), y = Math.min(roomRect.a.y, roomRect.b.y);
              const w = Math.abs(roomRect.a.x - roomRect.b.x) + 1, h = Math.abs(roomRect.a.y - roomRect.b.y) + 1;
              const p = toPx({ x, y });
              return <g className="room-draft"><rect x={p.x} y={p.y} width={w * g.size} height={h * g.size} />
                <text x={p.x + 6} y={p.y + 18 / view.z} style={{ fontSize: 14 / view.z }}>{floorPlan ? `${floorTile(floorPlan)?.name} floor` : roomKind(roomPlan?.kind ?? "")?.name} · {w} × {h}</text></g>;
            })()}
            {ruler && <RulerLine scene={scene} a={ruler.a} b={ruler.b} />}
            {Object.entries(remoteRulers).map(([who, r]) => <RulerLine key={who} scene={scene} a={r.a} b={r.b} who={who} />)}
          </svg>
          {aligning && alignBox && (
            <div className="align-box" style={{ left: Math.min(alignBox.a.x, alignBox.b.x), top: Math.min(alignBox.a.y, alignBox.b.y), width: Math.abs(alignBox.a.x - alignBox.b.x), height: Math.abs(alignBox.a.y - alignBox.b.y), borderWidth: 2 / view.z }} />
          )}
          {boxSel && (() => {
            const p = toPx({ x: Math.min(boxSel.a.x, boxSel.b.x), y: Math.min(boxSel.a.y, boxSel.b.y) });
            return <div className="select-box" style={{ left: p.x, top: p.y, width: Math.abs(boxSel.a.x - boxSel.b.x) * g.size, height: Math.abs(boxSel.a.y - boxSel.b.y) * g.size, borderWidth: 2 / view.z }} />;
          })()}
          {pings.map((p) => {
            const at = toPx(p.at);
            return <div key={p.id} className="ping" style={{ left: at.x, top: at.y }}><span>{p.from}</span></div>;
          })}
        </div>
        <WeatherLayer weather={scene.weather} />
        {/* Over the board's bottom edge, so it never hides the tools, the zoom or where the spell is aimed from. */}
        {casting && (
          <div className="cast-banner" role="status" style={{ ["--ac" as string]: casting.area.color }}
            onPointerDown={(e) => e.stopPropagation()} onPointerMove={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
            <span className="swatch" aria-hidden />
            <span className="grow">
              <strong>{casting.who}: {casting.area.name}</strong> <span className="small">· {areaSummary(casting.area)}</span><br />
              <span className="small">
                {casting.area.origin === "self" && !castTok ? `${casting.who} isn't on this map.`
                  : outOfRange ? `Out of range (${Math.round((ghost?.far ?? 0) / 5) * 5} ft).`
                  : ghost ? `${casting.area.targets === "allies" ? `${alliesCaught.length} healed` : `${caughtNow.length - alliesCaught.length} caught`}${alliesCaught.length && casting.area.targets !== "allies" ? ` · ${alliesCaught.length} ${alliesCaught.length > 1 ? "allies" : "ally"} ${casting.area.heal ? "healed" : "safe"}` : ""}. ${aimedByTouch ? "Tap again or Cast to cast." : "Click to cast · Esc to cancel."}`
                  : noHover ? "Tap or drag on the map to aim; nothing is cast yet."
                  : casting.area.origin === "self" ? "Point where it goes, then click." : "Move over the map, then click where it lands."}
              </span>
            </span>
            {aimedByTouch && castAt && <button className="small primary" disabled={outOfRange} onClick={() => dropCast(castAt)}>Cast</button>}
            <button className="small ghost" onClick={() => startCast(null)}>Cancel</button>
          </div>
        )}
      </div>

      {warning && <div className="map-warning" role="status">⚠ {warning}</div>}
      {confirmMove && (() => {
        const m = confirmMove;
        const allowed = m.speed * (1 + m.dash), left = Math.max(0, allowed - m.used);
        const fits = m.cost <= left, dashFits = !fits && m.dash < 2 && m.cost <= left + m.speed;
        return (
          <div className="move-confirm card" role="dialog" aria-label="Confirm move">
            <p><strong>Move {m.name} {m.cost} ft?</strong></p>
            <p className="small muted">{fits
              ? `${left - m.cost} of ${allowed} ft left this turn after this move.`
              : `That's farther than the ${left} ft you have left this turn.${dashFits ? ` Dash to add ${m.speed} ft (it takes your action).` : ""}`}</p>
            <div className="row">
              {fits && <button className="primary" onClick={() => { setConfirmMove(null); m.commit(); }}>Move</button>}
              {dashFits && <button className="primary" onClick={async () => {
                setConfirmMove(null);
                try { await op({ op: "dash", sceneId: scene.id, tokenId: m.id }); ctx.say(`${m.name} takes the Dash action.`); m.commit(); }
                catch (err) { onError((err as Error).message); cancelMove(m.id); }
              }}>Dash and move</button>}
              <button onClick={() => cancelMove(m.id)}>Cancel</button>
            </div>
          </div>
        );
      })()}
      {auto && dm && (
        <div className="align-panel card auto-walls">
          <strong>✨ Auto-walls from the picture</strong>
          <p className="small">Walls go where open floor meets dark rock. The cyan lines are a preview: adjust until they follow the cave walls, then add them.</p>
          <label className="small">Rock is darker than <strong>{Math.round(auto.opts.threshold * 100)}%</strong>
            <input type="range" min={0.02} max={0.6} step={0.01} value={auto.opts.threshold} onChange={(e) => setAuto({ ...auto, opts: { ...auto.opts, threshold: Number(e.target.value) } })} aria-label="Rock threshold" />
          </label>
          <div className="row wrap">
            <label className="small">Detail
              <select value={auto.opts.detail} onChange={(e) => setAuto({ ...auto, opts: { ...auto.opts, detail: Number(e.target.value) } })} aria-label="Wall detail">
                <option value={0.1}>Fine (more walls)</option><option value={0.2}>Normal</option><option value={0.4}>Smooth (fewer walls)</option>
              </select>
            </label>
            <label className="small">Ignore bits under<input className="num" type="number" min={0} step={0.5} value={auto.opts.minLength} onChange={(e) => setAuto({ ...auto, opts: { ...auto.opts, minLength: Math.max(0, Number(e.target.value) || 0) } })} aria-label="Ignore bits under" /> squares</label>
          </div>
          <label className="check small"><input type="checkbox" checked={auto.replace} onChange={(e) => setAuto({ ...auto, replace: e.target.checked })} /> Replace the walls already on this map</label>
          <p className="small muted">{auto.error ?? (auto.preview ? `${auto.preview.length} walls` : "Tracing…")}</p>
          <div className="row">
            <button className="primary" disabled={!auto.preview?.length || auto.busy} onClick={applyAuto}>{auto.busy ? "Adding…" : "Add these walls"}</button>
            <button className="ghost" onClick={() => setAuto(null)}>Cancel</button>
          </div>
        </div>
      )}
      {aligning && dm && (
        <div className="align-panel card">
          <strong>Mark the map's own grid</strong>
          <p className="small">Zoom in, then drag a box from one corner of a square to the opposite corner. For more accuracy, cover several squares and say how many.</p>
          <div className="row wrap">
            <label className="small">Squares across in your box<input className="num tiny" type="number" min={1} value={alignN.across} onChange={(e) => setAlignN({ ...alignN, across: Math.max(1, Number(e.target.value) || 1) })} /></label>
            <label className="small">down<input className="num tiny" type="number" min={1} value={alignN.down} onChange={(e) => setAlignN({ ...alignN, down: Math.max(1, Number(e.target.value) || 1) })} /></label>
          </div>
          <div className="row">
            <button className="primary" disabled={!alignBox} onClick={applyAlign}>Apply</button>
            <button className="ghost" onClick={() => { setAlignBox(null); onAligned?.(); }}>Cancel</button>
          </div>
        </div>
      )}
      {!screen && selTemplate && scene.templates?.some((x) => x.id === selTemplate) && (
        <TemplatePanel ctx={ctx} scene={scene} t={scene.templates.find((x) => x.id === selTemplate)!} onClose={() => setSelTemplate(null)} />
      )}
      {dm && selectedToken && !drawerToken && !selTemplate && (
        <TokenPanel ctx={ctx} scene={scene} t={selectedToken} run={run} onOpen={() => openDrawer(selectedToken)} onClose={() => setSelected(null)} />
      )}
      {drawerToken && <Drawer ctx={ctx} t={drawerToken} target={target} onClose={() => setDrawer(null)} />}
      {dm && library && <PropLibrary onPlace={(id) => placeProp(id)} onClose={() => setLibrary(false)} onRoom={(kind, walls, floor) => { setRoomPlan({ kind, walls, floor }); setFloorPlan(null); setLibrary(false); setLastRoom(null); }}
        onFloor={(tile) => { setFloorPlan(tile); setRoomPlan(null); setLibrary(false); setLastRoom(null); }}
        onFloorAll={(tile) => op({ op: "addFloor", sceneId: scene.id, tile, x: 0, y: 0, w: Math.ceil(sq.cols), h: Math.ceil(sq.rows) }).catch((err) => onError((err as Error).message))} />}
      {dm && floorPlan && (
        <div className="room-bar card">
          <span>🧱 Drag out where the {floorTile(floorPlan)?.name.toLowerCase()} go{floorPlan.endsWith("s") ? "" : "es"} (as many patches as you like).</span>
          <button className="small primary" onClick={() => { setFloorPlan(null); setRoomRect(null); }}>Done</button>
        </div>
      )}
      {dm && roomPlan && (
        <div className="room-bar card">
          <span>🏠 Drag out the {roomKind(roomPlan.kind)?.name.toLowerCase()} on the map (the door goes in the bottom wall).</span>
          <button className="small ghost" onClick={() => { setRoomPlan(null); setRoomRect(null); }}>Cancel</button>
        </div>
      )}
      {dm && !roomPlan && lastRoom && (
        <div className="room-bar card">
          <span>🏠 {roomKind(lastRoom.kind)?.name}: {lastRoom.placed} things placed.</span>
          <button className="small" onClick={() => furnish(lastRoom.kind, lastRoom.rect, lastRoom.walls, lastRoom.floor, lastRoom.roomId)} title="Lay it out again differently">🎲 Shuffle</button>
          <button className="small danger" onClick={() => op({ op: "clearRoom", sceneId: scene.id, roomId: lastRoom.roomId }).then(() => setLastRoom(null)).catch((err) => onError((err as Error).message))}>Clear</button>
          <button className="small primary" onClick={() => setLastRoom(null)}>Done</button>
        </div>
      )}
      {!screen && <p className="muted small map-help">
        Drag to pan · scroll or pinch to zoom · {dm ? "drag tokens on the chosen layer" : "drag your own token"} · double-tap {dm ? "a token" : "yours"} to open {dm ? "its card" : "your combat page"} · tap an enemy to target it · long-press to ping · keys: M move, R ruler, P ping, A area, D draw{dm ? ", F fog, W walls, L light, Shift-click or Shift-drag to select a group, Delete removes, Ctrl+Z undoes, [ ] turn a prop" : ""}, arrows nudge, + − 0 zoom, Esc clears.
      </p>}
    </div>
  );
}

function tokenTitle(t: TokenView) {
  const parts = [t.name];
  if (t.hp != null && t.hpMax != null) parts.push(`${t.hp}/${t.hpMax} HP${t.tempHp ? ` (+${t.tempHp})` : ""}`);
  if (t.resource) parts.push(`${t.resource.value}/${t.resource.max} ${t.resource.kind}`);
  if (t.status) parts.push(t.status === "down" ? "Down" : "Bloodied");
  if (t.conditions?.length) parts.push(t.conditions.map((c) => conditionInfo(c)?.name ?? c).join(", "));
  return parts.join(" · ");
}

/** An aura round a token: how far it reaches, its colour and a name (Devotion Aura, a totem, Consecration). */
function AuraControl({ t, set }: { t: TokenView; set: (aura: Record<string, unknown> | null) => unknown }) {
  const a = t.aura;
  const [label, setLabel] = useState(a?.label ?? "");
  useEffect(() => setLabel(t.aura?.label ?? ""), [t.id, t.aura?.label]);
  return (
    <span className="row wrap small aura-ctl">
      <label className="row small">Aura
        <select value={a?.radius ?? 0} onChange={(e) => set(Number(e.target.value) ? { ...(a ?? {}), color: a?.color ?? AURA_COLORS[0], label: label || undefined, radius: Number(e.target.value) } : null)} aria-label="Aura size">
          <option value={0}>None</option>
          {AURA_SIZES.map((r) => <option key={r} value={r}>{r} ft</option>)}
        </select>
      </label>
      {a && AURA_COLORS.map((col) => <button key={col} className={`swatch mini ${a.color === col ? "on" : ""}`} style={{ background: col }} onClick={() => set({ ...a, color: col })} aria-label={`Aura colour ${col}`} />)}
      {a && <input className="aura-name" value={label} placeholder="Name (Devotion Aura)" onChange={(e) => setLabel(e.target.value)} onBlur={() => label !== (a.label ?? "") && set({ ...a, label })} aria-label="Aura name" />}
    </span>
  );
}

/** Height up and down in 5 ft steps; quick taps add up even before the map catches up. */
function HeightControl({ t, set, label }: { t: TokenView; set: (elevation: number) => unknown; label?: string }) {
  const [draft, setDraft] = useState<number | null>(null);
  const now = t.elevation ?? 0;
  useEffect(() => { if (draft === now) setDraft(null); }, [now, draft]);
  const shown = draft ?? now;
  const go = (d: number) => { const next = shown + d; setDraft(next); set(next); };
  return (
    <span className="row small height-ctl" title="Height: flying, climbing, or down in a pit">
      {label ?? "↕"} <button className="small ghost" onClick={() => go(-5)} aria-label="Lower">−</button>
      {shown} ft
      <button className="small ghost" onClick={() => go(5)} aria-label="Higher">+</button>
    </span>
  );
}

/** Ring colours for conditions, so a glance at the map shows who's poisoned or stunned (buffs are blue). */
const RING: Record<string, string> = {
  poisoned: "#4caf50", stunned: "#ffeb3b", paralyzed: "#fdd835", frightened: "#9c27b0", charmed: "#ff6fb5",
  restrained: "#8d6e63", grappled: "#a1887f", prone: "#9e9e9e", blinded: "#212121", deafened: "#607d8b",
  incapacitated: "#ff9800", unconscious: "#b71c1c", invisible: "#e0f7fa", taunted: "#ff5722", "locked-out": "#7e57c2", exhaustion: "#795548",
  stealthed: "#263238",
};
const ringColor = (c: string) => RING[c] ?? "#42a5f5"; // armours and other buffs
/** Concentric rings, one per condition (the first four). */
function statusRings(conds: string[] | undefined, px: number): string | undefined {
  if (!conds?.length) return undefined;
  const w = Math.max(2, px * 0.05);
  return [...conds.slice(0, 4).map((c, i) => `0 0 0 ${w * (i + 1)}px ${ringColor(c)}`), "0 2px 6px rgba(0,0,0,.6)"].join(", ");
}

function TokenBody({ t, size }: { t: TokenView; size: number }) {
  const hpPct = t.hp != null && t.hpMax ? Math.max(0, Math.min(100, (t.hp / t.hpMax) * 100)) : null;
  const resPct = t.resource && t.resource.max ? Math.max(0, Math.min(100, (t.resource.value / t.resource.max) * 100)) : null;
  return (
    <>
      {(hpPct != null || resPct != null) && (
        <div className="tbars">
          {hpPct != null && <i className={`tbar hp ${hpPct <= 50 ? "low" : ""}`}><b style={{ width: `${hpPct}%` }} /></i>}
          {resPct != null && <i className={`tbar ${t.resource!.kind}`}><b style={{ width: `${resPct}%` }} /></i>}
        </div>
      )}
      <div className="tface" style={t.conditions?.length ? { boxShadow: statusRings(t.conditions, size) } : undefined}>
        {t.image ? <img src={mediaUrl(t.image)} alt="" draggable={false} /> : <span>{initials(t.name)}</span>}
        {t.status === "down" && <em className="down-x">✕</em>}
      </div>
      {t.conditions && t.conditions.length > 0 && (
        <div className="tconds">{t.conditions.slice(0, 4).map((c) => <i key={c} title={conditionInfo(c)?.name ?? c} style={{ borderColor: ringColor(c) }}>{(conditionInfo(c)?.name ?? c).slice(0, 2)}</i>)}</div>
      )}
      <div className="tname">{t.name}</div>
    </>
  );
}

function GridLines({ scene }: { scene: SceneView }) {
  const g = scene.grid;
  return (
    <svg className="grid-svg" width={scene.width} height={scene.height}>
      <defs>
        <pattern id={`grid-${scene.id}`} x={g.offsetX} y={g.offsetY} width={g.size} height={g.size} patternUnits="userSpaceOnUse">
          <path d={`M ${g.size} 0 L 0 0 0 ${g.size}`} fill="none" stroke="rgba(0,0,0,.45)" strokeWidth={1} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#grid-${scene.id})`} />
    </svg>
  );
}

function RulerLine({ scene, a, b, who }: { scene: SceneView; a: Pt; b: Pt; who?: string }) {
  const g = scene.grid;
  const c = (p: Pt) => ({ x: g.offsetX + (p.x + 0.5) * g.size, y: g.offsetY + (p.y + 0.5) * g.size });
  const A = c(a), B = c(b);
  // From one creature to another, their heights count too.
  const on = (p: Pt) => scene.tokens.find((t) => (t.kind === "character" || t.kind === "monster") && p.x >= Math.round(t.x) && p.x < Math.round(t.x) + t.size && p.y >= Math.round(t.y) && p.y < Math.round(t.y) + t.size);
  const ta = on(a), tb = on(b);
  const ft = ta && tb && (ta.elevation || tb.elevation) ? distance3d({ ...a, elevation: ta.elevation }, { ...b, elevation: tb.elevation }, g.feet) : distanceFeet(a, b, g.feet);
  const fs = Math.max(14, g.size * 0.35);
  return (
    <g className={`ruler ${who ? "remote" : ""}`}>
      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} />
      <circle cx={A.x} cy={A.y} r={g.size * 0.12} />
      <text x={B.x + g.size * 0.3} y={B.y - g.size * 0.3} fontSize={fs}>{ft} ft{who ? ` (${who})` : ""}</text>
    </g>
  );
}


// ----------------------------------------------------------------- fog and area templates

/** Fog of war: black where the DM hasn't revealed (see-through for the DM). */
function FogLayer({ scene, see }: { scene: SceneView; see: boolean }) {
  const id = `fog-${scene.id}`;
  return (
    <svg className={`fog-svg ${see ? "see" : ""}`} width={scene.width} height={scene.height}>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={scene.width} height={scene.height}>
          <rect width={scene.width} height={scene.height} fill="#fff" />
          <FogPieces scene={scene} areas={scene.fog?.areas ?? []} />
        </mask>
      </defs>
      <rect width={scene.width} height={scene.height} fill="#060504" mask={`url(#${id})`} />
    </svg>
  );
}

function TemplateShape({ scene, t, selected }: { scene: SceneView; t: Template; selected?: boolean }) {
  const g = scene.grid;
  const P = (x: number, y: number) => `${g.offsetX + x * g.size},${g.offsetY + y * g.size}`;
  const L = t.size / g.feet;
  const a = (t.angle * Math.PI) / 180;
  const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
  const cells = templateCells(scene, t);
  let outline: JSX.Element;
  if (t.kind === "circle") outline = <circle cx={g.offsetX + t.x * g.size} cy={g.offsetY + t.y * g.size} r={L * g.size} />;
  else if (t.kind === "cone") outline = <polygon points={[P(t.x, t.y), P(t.x + L * u.x + (L / 2) * n.x, t.y + L * u.y + (L / 2) * n.y), P(t.x + L * u.x - (L / 2) * n.x, t.y + L * u.y - (L / 2) * n.y)].join(" ")} />;
  else if (t.kind === "line") outline = <polygon points={[P(t.x + 0.5 * n.x, t.y + 0.5 * n.y), P(t.x + L * u.x + 0.5 * n.x, t.y + L * u.y + 0.5 * n.y), P(t.x + L * u.x - 0.5 * n.x, t.y + L * u.y - 0.5 * n.y), P(t.x - 0.5 * n.x, t.y - 0.5 * n.y)].join(" ")} />;
  else {
    const sx = u.x >= 0 ? 1 : -1, sy = u.y >= 0 ? 1 : -1;
    outline = <rect x={g.offsetX + Math.min(t.x, t.x + sx * L) * g.size} y={g.offsetY + Math.min(t.y, t.y + sy * L) * g.size} width={L * g.size} height={L * g.size} />;
  }
  return (
    <svg className={`template-svg ${selected ? "sel" : ""}`} width={scene.width} height={scene.height} style={{ ["--ac" as string]: t.color }}>
      {cells.map((c) => <rect key={`${c.x},${c.y}`} className="cell" x={g.offsetX + c.x * g.size} y={g.offsetY + c.y * g.size} width={g.size} height={g.size} />)}
      <g className="outline">{outline}</g>
      <text x={g.offsetX + t.x * g.size + 6} y={g.offsetY + t.y * g.size - 6} fontSize={Math.max(14, g.size * 0.3)}>{t.label ? `${t.label} · ` : ""}{t.size} ft{t.byName ? ` · ${t.byName}` : ""}</text>
    </svg>
  );
}

/** Who's caught in an area, and (for the DM) damage or healing for all of them, half for those who saved. */
function TemplatePanel({ ctx, scene, t, onClose }: { ctx: Ctx; scene: SceneView; t: Template; onClose: () => void }) {
  const dm = ctx.account.role === "dm";
  const caught = tokensInTemplate(scene, t, scene.tokens).filter((x) => !t.area || (x.characterId ?? x.entryKey) !== t.area.caster);
  const [saved, setSaved] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [dice, setDice] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const apply = async (kind: "damage" | "heal") => {
    const n = Math.abs(Math.trunc(Number(amount) || 0));
    if (!n) return;
    setBusy(true);
    try {
      const amt = (tk: TokenView) => (kind === "damage" && saved.includes(tk.id) ? Math.floor(n / 2) : n);
      const chars = caught.filter((x) => x.kind === "character" && x.characterId);
      for (const v of [...new Set(chars.map(amt))]) {
        const ids = chars.filter((x) => amt(x) === v).map((x) => x.characterId);
        if (v) await call("/party/hp", "POST", { ids, amount: v, kind });
      }
      for (const m of caught.filter((x) => x.kind === "monster" && x.entryKey)) {
        const v = amt(m);
        if (v) await call("/encounter", "POST", { op: "monster", key: m.entryKey, [kind === "damage" ? "damage" : "heal"]: v });
      }
      ctx.say(`${kind === "damage" ? "Area damage" : "Area healing"} (${t.size} ft ${t.kind}): ${caught.map((x) => `${x.name} ${amt(x)}`).join(", ")}.`);
      setDone(`${kind === "damage" ? "Damage" : "Healing"} applied to ${caught.length}.`);
    } catch (e) { setDone((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="token-panel card template-panel">
      <div className="row between">
        <strong>{t.label ? `${t.label} · ` : ""}{TEMPLATE_KINDS.find((k) => k.id === t.kind)?.name.split(" (")[0]} · {t.size} ft</strong>
        <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <p className="muted small">Placed by {t.byName}. {caught.length ? `Caught: ${caught.length}` : "Nobody inside."}</p>
      {t.area && (
        <div className="area-result">
          <p className="small">{t.area.save ? `DC ${t.area.save.dc} ${t.area.save.ability.toUpperCase()} save${t.area.save.half ? " for half" : ""}` : "No save"}{t.area.dice ? ` · ${t.area.dice} ${t.area.school}` : ""}{t.area.heal ? ` · heals ${t.area.heal}` : ""}{t.area.condition ? ` · ${t.area.condition}` : ""}</p>
          {t.result && <ul className="plain small">{t.result.map((l, i) => <li key={i}>{l}</li>)}</ul>}
          {t.area.lasting && (dm || t.by === ctx.account.id) && (
            <button className="small primary" onClick={() => call("/vtt", "POST", { op: "pulseArea", sceneId: scene.id, templateId: t.id }).catch((e) => setDone((e as Error).message))}>
              {/totem/i.test(t.area.name) ? "Totem goes off (start of turn)" : "Continue (roll again)"}
            </button>
          )}
        </div>
      )}
      <ul className="plain caught">
        {caught.map((x) => (
          <li key={x.id} className="row between">
            <span>{x.name}{x.hp != null ? <span className="muted small"> {x.hp}/{x.hpMax}</span> : null}</span>
            {dm && !t.area && <label className="row small"><input type="checkbox" checked={saved.includes(x.id)} onChange={(e) => setSaved(e.target.checked ? [...saved, x.id] : saved.filter((y) => y !== x.id))} /> saved (half)</label>}
          </li>
        ))}
      </ul>
      {dm && !t.area && caught.length > 0 && (
        <>
          <div className="row wrap">
            <input className="num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="Amount" aria-label="Amount" />
            <input className="num" value={dice} onChange={(e) => setDice(e.target.value)} placeholder="8d6" aria-label="Dice" />
            <button className="small" disabled={!/\d*d\d+/.test(dice)} onClick={() => ctx.roll({ title: "Area damage", dice, who: "DM", onResult: (total) => setAmount(String(total)) })}>🎲 Roll</button>
          </div>
          <div className="row">
            <button className="danger grow" disabled={busy || !amount} onClick={() => apply("damage")}>Damage all</button>
            <button className="good" disabled={busy || !amount} onClick={() => apply("heal")}>Heal all</button>
          </div>
        </>
      )}
      {done && <p className="small">{done}</p>}
      {(dm || t.by === ctx.account.id) && (
        <button className="small ghost" onClick={() => call("/vtt", "POST", { op: "removeTemplate", sceneId: scene.id, templateId: t.id }).then(onClose)}>Remove area</button>
      )}
    </div>
  );
}

// ----------------------------------------------------------------- turn order on the map

function InitiativeStrip({ ctx, scene, onFocus, controls }: { ctx: Ctx; scene: SceneView; onFocus: (t: TokenView) => void; controls: boolean }) {
  const e = ctx.encounter;
  if (!e?.active || !e.entries.length) return null;
  const dm = ctx.account.role === "dm" && controls;
  const tokenFor = (key: string, characterId?: string) => scene.tokens.find((t) => (characterId ? t.characterId === characterId : t.entryKey === key));
  return (
    <div className="init-strip">
      <span className="muted small">Round {e.round}</span>
      {e.entries.filter((x) => controls || !x.monster?.hidden).map((x) => {
        const i = e.entries.indexOf(x);
        const t = tokenFor(x.key, x.characterId);
        const status = (x as { status?: string }).status ?? (x.monster ? (x.monster.hpCurrent <= 0 ? "down" : x.monster.hpCurrent <= x.monster.hp / 2 ? "bloodied" : "") : "");
        return (
          <button key={x.key} className={`init-chip ${i === e.turn ? "now" : ""} ${status}`} onClick={() => t && onFocus(t)} title={t ? "Show on the map" : "Not on this map"}>
            <b>{x.init}</b> {x.name}{i === e.turn && e.turnAt ? <TurnClock e={e} /> : null}
          </button>
        );
      })}
      {dm && <button className="small" onClick={() => call("/encounter", "POST", { op: "next" })}>Next turn ▶</button>}
      {dm && (
        <select className="small" value={e.timer ?? 0} onChange={(ev) => call("/encounter", "POST", { op: "timer", seconds: Number(ev.target.value) })} aria-label="Turn limit" title="The clock goes red after this">
          <option value={0}>⏱ No limit</option>
          {[30, 60, 90, 120, 180].map((s) => <option key={s} value={s}>⏱ {s < 60 ? `${s} s` : `${s / 60} min`}</option>)}
        </select>
      )}
    </div>
  );
}

/** How long this turn has run (by the laptop's clock), red once past the DM's limit. */
function TurnClock({ e }: { e: NonNullable<Ctx["encounter"]> }) {
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(id); }, []);
  // The laptop's clock can differ from this phone's: count from when the update arrived.
  const skew = useMemo(() => (e.now ? e.now - Date.now() : 0), [e.now, e.turnAt]);
  const secs = Math.max(0, Math.floor((Date.now() + skew - (e.turnAt ?? 0)) / 1000));
  const over = !!e.timer && secs > e.timer;
  const left = e.timer ? e.timer - secs : null;
  return (
    <span className={`turn-clock ${over ? "over" : left != null && left <= 10 ? "soon" : ""}`} title={e.timer ? `Turn limit ${e.timer} s` : "This turn so far"}>
      {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
    </span>
  );
}

// ----------------------------------------------------------------- side panels

function Drawer({ ctx, t, target, onClose }: { ctx: Ctx; t: TokenView; target: string; onClose: () => void }) {
  const c = t.characterId ? ctx.characters.find((x) => x.id === t.characterId) : undefined;
  const entry = t.entryKey ? ctx.encounter?.entries.find((x) => x.key === t.entryKey) : undefined;
  return (
    <aside className="drawer card" aria-label={`${t.name}'s panel`}>
      <div className="row between">
        <h3>{t.name}</h3>
        <span className="row">
          {c && <a className="button ghost small" href={`#/c/${c.id}`}>Full sheet</a>}
          <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
        </span>
      </div>
      {c && <Combat ctx={ctx} c={c} sheet={derive(c, ctx.data)} mapTarget={target} />}
      {!c && entry?.monster && <MonsterPanel ctx={ctx} x={entry} op={async (b) => { try { await call("/encounter", "POST", b); return true; } catch { return false; } }} />}
      {!c && !entry?.monster && <p className="muted">This token isn't in the fight.</p>}
    </aside>
  );
}

function TokenPanel({ ctx, scene, t, run, onOpen, onClose }: {
  ctx: Ctx; scene: SceneView; t: TokenView; run: (b: Record<string, unknown>) => Promise<boolean>; onOpen: () => void; onClose: () => void;
}) {
  // Its family's picture (every Ghoul): the token shows it unless it has its own.
  const fam = t.kind === "monster" ? monsterFamily(t.name) : "";
  const famName = t.name.replace(/\s*#?\d+$/, "").trim();
  const famImage = fam ? ctx.vtt?.monsterImages?.[fam] : undefined;
  const [name, setName] = useState(t.name);
  useEffect(() => setName(t.name), [t.id, t.name]);
  const patch = (p: Record<string, unknown>) => run({ op: "updateToken", sceneId: scene.id, tokenId: t.id, patch: p });
  const [busy, setBusy] = useState(false);
  if (t.kind === "light") return <LightPanel scene={scene} t={t} name={name} setName={setName} patch={patch} run={run} onClose={onClose} />;
  if (t.kind === "overlay") return <OverlayPanel scene={scene} t={t} name={name} setName={setName} patch={patch} run={run} onClose={onClose} />;
  return (
    <div className="token-panel card">
      <div className="row between">
        <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== t.name && patch({ name })} aria-label="Token name" disabled={t.kind !== "object"} />
        <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
      </div>
      {t.hp != null && <p className="small">{t.hp}/{t.hpMax} HP{t.resource ? ` · ${t.resource.value}/${t.resource.max} ${t.resource.kind}` : ""}</p>}
      <div className="row wrap">
        <label className="small">Size
          <select value={t.size} onChange={(e) => patch({ size: Number(e.target.value) })}>
            {[[1, "Medium"], [2, "Large"], [3, "Huge"], [4, "Gargantuan"]].map(([n, l]) => <option key={n} value={n}>{l} ({n}×{n})</option>)}
          </select>
        </label>
        <label className="small">Layer
          <select value={t.layer} onChange={(e) => patch({ layer: e.target.value })}>
            {LAYERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <label className="small">Light
          <select value={LIGHTS.find((l) => l.light && t.light && l.light.bright === t.light.bright && l.light.dim === t.light.dim)?.id ?? (t.light ? "custom" : "none")}
            onChange={(e) => run({ op: "setLight", sceneId: scene.id, tokenId: t.id, preset: e.target.value })}>
            {LIGHTS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            {t.light && !LIGHTS.some((l) => l.light && l.light.bright === t.light!.bright && l.light.dim === t.light!.dim) && <option value="custom">{t.light.bright}/{t.light.dim} ft</option>}
          </select>
        </label>
      </div>
      <div className="row wrap">
        <HeightControl t={t} label="Height" set={(elevation) => run({ op: "elevate", sceneId: scene.id, tokenId: t.id, elevation })} />
        <AuraControl t={t} set={(aura) => run({ op: "aura", sceneId: scene.id, tokenId: t.id, aura })} />
        <label className="row small" title="Don't snap to the squares"><input type="checkbox" checked={!!t.free} onChange={(e) => patch({ free: e.target.checked })} /> Free placement</label>
      </div>
      <div className="row wrap swatches">
        {TOKEN_COLORS.map((col) => <button key={col} className={`swatch ${t.color === col ? "on" : ""}`} style={{ background: col }} onClick={() => patch({ color: col })} aria-label={`Colour ${col}`} />)}
      </div>
      <div className="row wrap">
        <label className="button small">{busy ? "Uploading…" : t.image ? "Change picture" : "Add picture"}
          <input type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            try { await patch({ image: await uploadPicture(f) }); } finally { setBusy(false); }
          }} />
        </label>
        {t.image && t.image !== famImage && <button className="small ghost" onClick={() => patch({ image: null })}>Remove picture</button>}
        {t.kind === "monster" && fam && (
          <label className="button small" title={`Every ${famName} on every map uses it, unless it has its own`}>{famImage ? `Change picture for every ${famName}` : `Picture for every ${famName}`}
            <input type="file" accept="image/*" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try { await run({ op: "monsterImage", name: fam, image: await uploadPicture(f) }); } finally { setBusy(false); }
            }} />
          </label>
        )}
        {t.kind === "monster" && t.image && t.image !== famImage && fam && <button className="small" onClick={() => run({ op: "monsterImage", name: fam, image: t.image })}>Use it for every {famName}</button>}
        {famImage && <button className="small ghost" onClick={() => run({ op: "monsterImage", name: fam, image: null })}>No picture for every {famName}</button>}
        {(t.kind !== "object") && <button className="small" onClick={onOpen}>{t.kind === "monster" ? "Monster card" : "Combat page"}</button>}
        <button className="small danger" onClick={() => confirm(`Remove ${t.name} from the map?`) && run({ op: "removeToken", sceneId: scene.id, tokenId: t.id }).then(onClose)}>Remove</button>
      </div>
      {t.kind === "character" && !ctx.characters.some((c) => c.id === t.characterId) && <p className="muted small">That character was deleted.</p>}
    </div>
  );
}

/** A placed light: its kind, reach, colour, flicker. */
function LightPanel({ scene, t, name, setName, patch, run, onClose }: {
  scene: SceneView; t: TokenView; name: string; setName: (s: string) => void;
  patch: (p: Record<string, unknown>) => Promise<boolean>; run: (b: Record<string, unknown>) => Promise<boolean>; onClose: () => void;
}) {
  const l = t.light ?? { bright: 0, dim: 0 };
  return (
    <div className="token-panel card">
      <div className="row between">
        <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== t.name && patch({ name })} aria-label="Light name" />
        <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <label className="small">Kind
        <select value={l.source ?? ""} onChange={(e) => { const p = lightPreset(e.target.value); if (p?.light) patch({ light: { bright: p.light.bright, dim: p.light.dim, color: p.light.color, flicker: !!p.light.flicker, source: p.id } }); }}>
          {!lightPreset(l.source) && <option value="">Custom</option>}
          {LIGHTS.filter((x) => x.light).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </label>
      <div className="row wrap">
        <label className="small">Bright (ft)<input className="num tiny" type="number" min={0} step={5} value={l.bright} onChange={(e) => patch({ light: { bright: Number(e.target.value), source: "custom" } })} /></label>
        <label className="small">Dim (ft)<input className="num tiny" type="number" min={0} step={5} value={l.dim} onChange={(e) => patch({ light: { dim: Number(e.target.value), source: "custom" } })} /></label>
        <label className="small">Colour<input type="color" value={l.color ?? "#ffcf8a"} onChange={(e) => patch({ light: { color: e.target.value } })} /></label>
        <label className="row small"><input type="checkbox" checked={!!l.flicker} onChange={(e) => patch({ light: { flicker: e.target.checked } })} /> Flickers</label>
      </div>
      <button className="small danger" onClick={() => run({ op: "removeToken", sceneId: scene.id, tokenId: t.id }).then(onClose)}>Remove light</button>
    </div>
  );
}

/** An overlay picture: size, see-through, turn, stacking, lock. */
function OverlayPanel({ scene, t, name, setName, patch, run, onClose }: {
  scene: SceneView; t: TokenView; name: string; setName: (s: string) => void;
  patch: (p: Record<string, unknown>) => Promise<boolean>; run: (b: Record<string, unknown>) => Promise<boolean>; onClose: () => void;
}) {
  const w = t.w ?? 1, h = t.h ?? 1;
  const [keep, setKeep] = useState(true);
  const [opacity, setOpacity] = useState(t.opacity ?? 1);
  useEffect(() => setOpacity(t.opacity ?? 1), [t.id, t.opacity]);
  const ft = scene.grid.feet;
  return (
    <div className="token-panel card">
      <div className="row between">
        <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== t.name && patch({ name })} aria-label="Overlay name" />
        <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="row wrap">
        <label className="small">Width (squares)<input className="num" type="number" step={0.25} min={0.25} value={w}
          onChange={(e) => { const nw = Number(e.target.value); if (nw > 0) patch(keep ? { w: nw, h: nw * (h / w) } : { w: nw }); }} /></label>
        <label className="small">Height<input className="num" type="number" step={0.25} min={0.25} value={h}
          onChange={(e) => { const nh = Number(e.target.value); if (nh > 0) patch(keep ? { h: nh, w: nh * (w / h) } : { h: nh }); }} /></label>
        <label className="row small"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Keep shape</label>
      </div>
      <p className="muted small">{w * ft} × {h * ft} feet. Drag the corner handle to resize on the map.</p>
      <label className="small">See-through
        <input type="range" min={0.1} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} onPointerUp={() => patch({ opacity })} onKeyUp={() => patch({ opacity })} />
      </label>
      <div className="row wrap">
        {t.prop ? (
          <span className="row prop-turn">
            <button className="small" onClick={() => patch({ rotation: snapAngle((t.rotation ?? 0) - 15) })} title="Turn 15° left ([)" aria-label="Turn left">⟲</button>
            <input className="num" type="number" step={15} value={Math.round((t.rotation ?? 0) * 10) / 10} aria-label="Angle (degrees)"
              onChange={(e) => { const d = Number(e.target.value); if (Number.isFinite(d)) patch({ rotation: snapAngle(d, true) }); }} />°
            <button className="small" onClick={() => patch({ rotation: snapAngle((t.rotation ?? 0) + 15) })} title="Turn 15° right (])" aria-label="Turn right">⟳</button>
          </span>
        ) : <button className="small" onClick={() => patch({ rotation: (t.rotation ?? 0) + 90, w: h, h: w })} title="Turn 90 degrees">⟳ Turn</button>}
        <button className="small" onClick={() => patch({ order: "front" })}>Bring to front</button>
        <button className="small" onClick={() => patch({ order: "back" })}>Send to back</button>
        <button className={`small ${t.locked ? "primary" : ""}`} onClick={() => patch({ locked: !t.locked })}>{t.locked ? "🔒 Locked" : "🔓 Lock"}</button>
      </div>
      <div className="row wrap">
        <label className="small">Layer
          <select value={t.layer} onChange={(e) => patch({ layer: e.target.value })}>
            {LAYERS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <button className="small" onClick={() => patch({ x: 0, y: 0, w: Math.max(1, Math.round((scene.width - scene.grid.offsetX) / scene.grid.size)), h: Math.max(1, Math.round((scene.height - scene.grid.offsetY) / scene.grid.size)) })}
          title="Stretch it over the whole map">Fill the map</button>
        <button className="small danger" onClick={() => confirm(`Remove ${t.name}?`) && run({ op: "removeToken", sceneId: scene.id, tokenId: t.id }).then(onClose)}>Remove</button>
      </div>
      {t.prop && <PropExtras scene={scene} t={t} patch={patch} run={run} />}
      <p className="muted small">{t.layer === "map" ? "On the Map layer the grid draws over it." : t.layer === "gm" ? "Only you can see it (GM only layer)." : "On the Tokens layer it sits above the grid."}</p>
    </div>
  );
}

/** DM: put the party, the fight, or a plain token on the map. */
function DmAdd({ ctx, scene, layer, run }: { ctx: Ctx; scene: SceneView; layer: Layer; run: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const missingParty = ctx.characters.filter((c) => !scene.tokens.some((t) => t.characterId === c.id));
  const enc = ctx.encounter;
  const missingFight = (enc?.entries ?? []).filter((x) => !scene.tokens.some((t) => (x.characterId ? t.characterId === x.characterId : t.entryKey === x.key)));
  const deadMonsters = scene.tokens.filter((t) => t.kind === "monster" && !(enc?.entries ?? []).some((x) => x.key === t.entryKey));
  return (
    <span className="dm-add">
      <button onClick={() => setOpen(!open)}>Add ▾</button>
      {open && (
        <div className="card menu">
          <button disabled={!missingParty.length} onClick={() => run({ op: "addParty", sceneId: scene.id }).then(() => setOpen(false))}>
            The party ({missingParty.length} not on the map)
          </button>
          <button disabled={!missingFight.length} onClick={() => run({ op: "placeEncounter", sceneId: scene.id }).then(() => setOpen(false))}>
            The fight ({missingFight.length} from the turn order)
          </button>
          {deadMonsters.length > 0 && (
            <button onClick={() => run({ op: "clearMonsters", sceneId: scene.id }).then(() => setOpen(false))}>Clear {deadMonsters.length} monster token{deadMonsters.length > 1 ? "s" : ""} no longer in the fight</button>
          )}
          <form className="row" onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ op: "addToken", sceneId: scene.id, name: name || "Token", layer })) { setName(""); setOpen(false); }
          }}>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={`A token on ${LAYERS.find((l) => l.id === layer)?.name}`} className="grow" />
            <button>Add</button>
          </form>
          <label className="button">{busy ? "Uploading…" : "An overlay picture (any size: a room, rug, bridge, spell effect)"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try {
                const [image, dims] = await Promise.all([uploadPicture(f), imageSize(f)]);
                await run({ op: "addToken", sceneId: scene.id, kind: "overlay", name: f.name.replace(/\.\w+$/, "").slice(0, 40), layer, image, imageWidth: dims.width, imageHeight: dims.height });
                setOpen(false);
              } catch (err) { alert((err as Error).message); } finally { setBusy(false); e.target.value = ""; }
            }} />
          </label>
          <label className="button">{busy ? "Uploading…" : "A picture token (door, chest, statue…)"}
            <input type="file" accept="image/*" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try {
                const image = await uploadPicture(f);
                await run({ op: "addToken", sceneId: scene.id, name: f.name.replace(/\.\w+$/, "").slice(0, 40), layer, image });
                setOpen(false);
              } catch (err) { alert((err as Error).message); } finally { setBusy(false); }
            }} />
          </label>
        </div>
      )}
    </span>
  );
}

// ----------------------------------------------------------------- map dialogs

function imageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { ok({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { fail(new Error("That file isn't a picture the browser can read.")); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

function NewMapDialog({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [cols, setCols] = useState(30);
  const [rows, setRows] = useState(20);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const create = async () => {
    setBusy(true);
    try {
      let body: Record<string, unknown> = { op: "createScene", name: name || file?.name.replace(/\.\w+$/, "") || "New map" };
      if (file) body = { ...body, image: await uploadPicture(file), ...(await imageSize(file)) };
      else body = { ...body, cols, rows };
      const r = await call<{ scene: { id: string } }>("/vtt", "POST", body);
      onDone(r.scene.id);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog" role="dialog" aria-label="New map" onClick={(e) => e.stopPropagation()}>
        <h3>New map</h3>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="The Deadmines, first floor" /></label>
        <label>Picture (optional)<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        {!file && (
          <div className="row">
            <label className="small">Squares across<input className="num" type="number" min={5} max={200} value={cols} onChange={(e) => setCols(Number(e.target.value))} /></label>
            <label className="small">Squares down<input className="num" type="number" min={5} max={200} value={rows} onChange={(e) => setRows(Number(e.target.value))} /></label>
          </div>
        )}
        <p className="muted small">{file ? "After it's made, use Map and grid to line the grid up with the picture." : "No picture: a plain grid to draw a scene on with tokens."}</p>
        {error && <p className="error">{error}</p>}
        <div className="row"><button className="primary grow" disabled={busy} onClick={create}>{busy ? "Uploading…" : "Make the map"}</button><button onClick={onClose}>Cancel</button></div>
      </div>
    </div>
  );
}

function GridDialog({ scene, run, onClose, onDeleted, onMark }: { scene: SceneView; run: (b: Record<string, unknown>) => Promise<boolean>; onClose: () => void; onDeleted: () => void; onMark: () => void }) {
  const [name, setName] = useState(scene.name);
  const g = scene.grid;
  const set = (grid: Partial<typeof g>) => run({ op: "updateScene", sceneId: scene.id, grid });
  const across = Math.round((scene.width - g.offsetX) / g.size);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog" role="dialog" aria-label="Map and grid" onClick={(e) => e.stopPropagation()}>
        <h3>Map and grid</h3>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== scene.name && run({ op: "updateScene", sceneId: scene.id, name })} /></label>
        <p className="muted small">Line the grid up with the squares on your picture. The surest way is to mark a square on the map. Or count the squares across, type that in, and nudge the offsets.</p>
        <button className="primary" onClick={onMark}>📐 Mark a square on the map</button>
        <div className="row wrap">
          <label className="small">Squares across<input className="num" type="number" min={1} max={300} defaultValue={across} key={across}
            onBlur={(e) => { const n = Number(e.target.value); if (n > 0 && n !== across) set({ size: Math.round((scene.width - g.offsetX) / n) }); }} /></label>
          <label className="small">Pixels per square<input className="num" type="number" min={10} max={400} step={0.1} value={g.size} onChange={(e) => set({ size: Number(e.target.value) })} /></label>
        </div>
        <div className="row wrap">
          <label className="small">Offset right<input className="num" type="number" min={0} max={400} step={0.5} value={g.offsetX} onChange={(e) => set({ offsetX: Number(e.target.value) })} /></label>
          <label className="small">Offset down<input className="num" type="number" min={0} max={400} step={0.5} value={g.offsetY} onChange={(e) => set({ offsetY: Number(e.target.value) })} /></label>
          <label className="small">Feet per square<input className="num" type="number" min={1} max={100} value={g.feet} onChange={(e) => set({ feet: Number(e.target.value) })} /></label>
        </div>
        <label className="row small"><input type="checkbox" checked={g.show} onChange={(e) => set({ show: e.target.checked })} /> Show grid lines</label>
        <div className="row between">
          <button className="danger" onClick={async () => { if (confirm(`Delete ${scene.name} and its tokens?`) && await run({ op: "deleteScene", sceneId: scene.id })) onDeleted(); }}>Delete map</button>
          <button className="primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

/** The big screen (a TV or projector): the party's map as players see it, with the turn order. Nothing to click. */
export function ScreenView({ ctx }: { ctx: Ctx }) {
  const v = ctx.vtt;
  const scene = v?.scenes.find((s) => s.id === v.activeScene);
  const full = () => document.documentElement.requestFullscreen?.().catch(() => {});
  return (
    <div className="screen-page">
      {scene
        ? <Board key={scene.id} ctx={ctx} scene={scene} screen run={async () => false} onError={() => {}} />
        : <p className="muted center">Waiting for the DM to put up a map…</p>}
      {!document.fullscreenElement && <button className="screen-full ghost small" onClick={full}>⛶ Full screen</button>}
    </div>
  );
}

/** DM: paint a battle map from a description (the OpenAI key on the Campaign page), and make it a new map. */
/** Walls with a look (stone, brick, timber...) drawn along their length for everyone; doors show their own picture. */
function WallArt({ scene }: { scene: SceneView }) {
  const g = scene.grid;
  const walls = (scene.walls ?? []).filter((w) => w.style && !w.door);
  if (!walls.length) return null;
  const th = WALL_THICKNESS * g.size;
  return (
    <>
      {walls.map((w) => {
        const ax = g.offsetX + w.a.x * g.size, ay = g.offsetY + w.a.y * g.size, bx = g.offsetX + w.b.x * g.size, by = g.offsetY + w.b.y * g.size;
        const len = Math.hypot(bx - ax, by - ay);
        const ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
        // Each piece runs half a thickness past both ends so corners close.
        return <div key={w.id} className="wall-art" data-style={w.style}
          style={{ left: (ax + bx) / 2 - (len + th) / 2, top: (ay + by) / 2 - th / 2, width: len + th, height: th, transform: `rotate(${ang}deg)`,
            backgroundImage: `url(/art/walls/${w.style}.webp)`, backgroundSize: `${th * 4}px ${th}px` }} />;
      })}
    </>
  );
}

/** The prop library: search or browse, then click (or drag onto the map) to place one. */
function PropLibrary({ onPlace, onClose, onRoom, onFloor, onFloorAll }: {
  onPlace: (id: string) => void; onClose: () => void; onRoom: (kind: string, walls: boolean, floor: boolean) => void; onFloor: (tile: string) => void; onFloorAll: (tile: string) => void;
}) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState(ROOM_KINDS[0].id);
  const [walls, setWalls] = useState(true);
  const [floor, setFloor] = useState(true);
  const [tile, setTile] = useState(FLOOR_TILES[0].id);
  const [cat, setCat] = useState<string>("");
  const list = (q.trim() ? searchProps(q) : PROPS).filter((p) => !cat || p.category === cat);
  return (
    <aside className="prop-library card" onPointerDown={(e) => e.stopPropagation()}>
      <div className="row between">
        <strong>🧰 Props ({PROPS.length})</strong>
        <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <details className="furnish rooms">
        <summary>🏠 Furnish a room</summary>
        <p className="muted small">Pick a kind of room, then drag it out on the map: it fills with the right things, laid out sensibly. Shuffle for another layout.</p>
        <select value={kind} onChange={(e) => { setKind(e.target.value); setWalls(!roomKind(e.target.value)?.outdoor); }} aria-label="Kind of room">
          {ROOM_KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
        </select>
        <p className="small muted">{roomKind(kind)?.blurb}</p>
        <label className="row small"><input type="checkbox" checked={floor} onChange={(e) => setFloor(e.target.checked)} /> Lay its floor ({floorTile(roomKind(kind)?.floor ?? "")?.name.toLowerCase()})</label>
        <label className="row small"><input type="checkbox" checked={walls} onChange={(e) => setWalls(e.target.checked)} /> Add walls and a door</label>
        <button className="primary small" onClick={() => onRoom(kind, walls, floor)}>Draw the room on the map</button>
      </details>
      <details className="furnish floors">
        <summary>🧱 Floors</summary>
        <p className="muted small">Pick a floor, then drag out patches of it on the map (it repeats without a seam). Walls get a look in the Walls tool.</p>
        <div className="floor-swatches">
          {FLOOR_TILES.map((f) => (
            <button key={f.id} className={`floor-swatch ${tile === f.id ? "on" : ""}`} data-tile={f.id} onClick={() => setTile(f.id)} title={f.name}
              style={{ backgroundImage: `url(/art/tiles/${f.id}.webp)` }}><span>{f.name}</span></button>
          ))}
        </div>
        <div className="row wrap">
          <button className="primary small" onClick={() => onFloor(tile)}>Draw it on the map</button>
          <button className="small" onClick={() => confirm(`Cover the whole map with ${floorTile(tile)?.name.toLowerCase()}?`) && onFloorAll(tile)}>Cover the whole map</button>
        </div>
      </details>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: door, chest, trap, tent, torch…" aria-label="Search props" />
      <div className="prop-cats">
        <button className={`chip ${!cat ? "on" : ""}`} onClick={() => setCat("")}>All</button>
        {PROP_CATEGORIES.map((c) => <button key={c} className={`chip ${cat === c ? "on" : ""}`} onClick={() => setCat(cat === c ? "" : c)}>{c}</button>)}
      </div>
      <p className="muted small">Click to put one in the middle of the screen, or drag it onto the map. Then drag to move, the ⟳ handle to turn, the corner to resize.</p>
      <div className="prop-grid">
        {list.map((p) => (
          <button key={p.id} className="prop-tile" data-prop={p.id} draggable title={`${p.name} · ${p.w * 5} × ${p.h * 5} ft${p.door ? " · a working door" : ""}${p.trap ? " · a trap (GM only until revealed)" : ""}${p.light ? " · gives light" : ""}`}
            onDragStart={(e) => { e.dataTransfer.setData("application/x-prop", p.id); e.dataTransfer.effectAllowed = "copy"; }}
            onClick={() => onPlace(p.id)}>
            <img src={`/art/props/${p.id}.webp`} alt="" loading="lazy" draggable={false} />
            <span>{p.name}</span>
            {(p.door || p.trap || p.light) && <i className="prop-flag">{p.door ? "🚪" : p.trap ? "⚠" : "💡"}</i>}
          </button>
        ))}
        {!list.length && <p className="muted small">Nothing matches.</p>}
      </div>
    </aside>
  );
}

/** What a prop does beyond its picture: a door to open and lock, a trap to reveal, a light to put out. */
function PropExtras({ scene, t, patch, run }: { scene: SceneView; t: TokenView; patch: (p: Record<string, unknown>) => Promise<boolean>; run: (b: Record<string, unknown>) => Promise<boolean> }) {
  const p = propOf(t.prop ?? "");
  const door = t.wallId ? scene.walls?.find((w) => w.id === t.wallId) : undefined;
  const lit = !!t.light && t.light.bright + t.light.dim > 0;
  if (!p) return null;
  return (
    <div className="row wrap prop-extras">
      {door && <>
        <button className="small" onClick={() => run({ op: "door", sceneId: scene.id, wallId: door.id, open: !door.open })} disabled={!!door.locked}>{door.open ? "Close the door" : "Open the door"}</button>
        <button className={`small ${door.locked ? "primary" : ""}`} onClick={() => run({ op: "door", sceneId: scene.id, wallId: door.id, locked: !door.locked })}>{door.locked ? "🔒 Locked" : "Lock it"}</button>
        <span className="muted small">A real door: it blocks sight and movement while shut (with vision on), and players can open it unless it's locked.</span>
      </>}
      {p.trap && (t.layer === "gm"
        ? <button className="small primary" onClick={() => patch({ layer: "objects" })}>Reveal the trap</button>
        : <button className="small" onClick={() => patch({ layer: "gm" })}>Hide it again</button>)}
      {p.light && (lit
        ? <button className="small" onClick={() => patch({ light: { bright: 0, dim: 0 } })}>Put it out</button>
        : <button className="small" onClick={() => patch({ light: { bright: p.light!.bright, dim: p.light!.dim } })}>Light it ({p.light.bright}/{p.light.dim} ft)</button>)}
    </div>
  );
}

function StockMaps({ onOpen }: { onOpen: (id: string) => void }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const groups = [...new Set(STOCK_MAPS.map((m) => m.group))];
  const use = async (id: string) => {
    setBusy(id); setErr("");
    try {
      const r = await call<{ scene: { id: string } }>("/vtt", "POST", { op: "createStockScene", mapId: id });
      onOpen(r.scene.id);
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  };
  return (
    <details className="paint-map stock-maps">
      <summary>🗺 Stock battle maps ({STOCK_MAPS.length})</summary>
      <p className="small muted">Ready-made top-down maps for encounters that come up anywhere: a night ambush at camp, a tavern brawl, a mine, a ship. Each makes a new 24 × 16 grid map you can open, fill and move the party to.</p>
      {err && <p className="error small">{err}</p>}
      {groups.map((g) => (
        <div key={g}>
          <h4>{g}</h4>
          <div className="map-cards">
            {STOCK_MAPS.filter((m) => m.group === g).map((m) => (
              <div key={m.id} className="map-card stock" data-stock={m.id}>
                <div className="thumb"><img src={`/art/stock-maps/${m.id}.webp`} alt="" loading="lazy" /></div>
                <strong>{m.name}</strong>
                <span className="muted small">{m.blurb}</span>
                <button className="small primary" disabled={!!busy} onClick={() => use(m.id)}>{busy === m.id ? "Adding…" : "Use this map"}</button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </details>
  );
}

function PaintMap({ run, onOpen }: { run: (b: Record<string, unknown>) => Promise<boolean>; onOpen: (id: string) => void }) {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [state, setState] = useState("");
  const paint = async () => {
    setState("busy");
    try {
      const art = await call<{ image: string; width: number; height: number }>("/art/map", "POST", { description: text });
      const r = await call<{ scene: { id: string } }>("/vtt", "POST", { op: "createScene", name: name.trim() || text.split(/[,.]/)[0].slice(0, 40), image: art.image, width: art.width, height: art.height });
      await run({ op: "updateScene", sceneId: r.scene.id, grid: { size: 64, offsetX: 0, offsetY: 0, feet: 5, show: true } });
      setState(""); setText(""); setName("");
      onOpen(r.scene.id);
    } catch (e) { setState((e as Error).message); }
  };
  return (
    <details className="paint-map">
      <summary>🎨 Paint a battle map</summary>
      <p className="small muted">Describe the place, top down: ground, buildings, cover, water. It comes back as a 24 × 16 grid map in about a minute (about 6 cents on your OpenAI key).</p>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Map name (optional)" aria-label="Map name" />
      <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="A quilboar kraal of thorny brambles around a mud pit, hide huts, a bonfire, a gate of tusks" aria-label="Describe the map" />
      <button className="primary small" disabled={text.trim().length < 10 || state === "busy"} onClick={paint}>{state === "busy" ? "Painting… (about a minute)" : "Paint it"}</button>
      {state && state !== "busy" && <p className="error small">{state}</p>}
    </details>
  );
}
