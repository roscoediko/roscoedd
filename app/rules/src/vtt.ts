// The virtual tabletop: scenes (a map image with a grid), and tokens on layers.
// Pure data and helpers; the server stores and checks it, and the web app draws it.

import type { AreaSpell } from "./areas";
import type { Encounter } from "./encounter";
import { blocked, canSee, distToSegment, inPolygon, type Light, type Lighting, type LightSource, type Pt, type Viewer, type Vision, type Wall } from "./vision";

/** Map: the background and things fixed to it. Objects: tokens everyone sees. GM: only the DM sees these. */
export type Layer = "map" | "objects" | "gm";
export const LAYERS: { id: Layer; name: string }[] = [
  { id: "map", name: "Map" }, { id: "objects", name: "Tokens" }, { id: "gm", name: "GM only" },
];

export interface Token {
  id: string;
  name: string;
  /** Top-left corner, in grid squares (fractions allowed while not snapped). */
  x: number;
  y: number;
  /** Squares wide and tall: 1 Medium, 2 Large, 3 Huge, 4 Gargantuan. */
  size: number;
  layer: Layer;
  /** An overlay is a picture of any size (a room, a rug, a spell effect) rather than a creature or object token. */
  kind: "character" | "monster" | "object" | "overlay" | "light";
  characterId?: string;
  /** The initiative tracker entry a monster token belongs to. */
  entryKey?: string;
  color: string;
  /** An uploaded picture (asset file name). */
  image?: string;
  // ----- overlays only
  /** Width and height in squares (quarters allowed). */
  w?: number;
  h?: number;
  /** 0.1 (faint) to 1 (solid). */
  opacity?: number;
  /** Quarter turns: 0, 90, 180 or 270 degrees (a prop turns to any angle, about its centre). */
  rotation?: number;
  /** A prop from the library (props.ts): its id. */
  prop?: string;
  /** A door prop's door in the walls. */
  wallId?: string;
  /** Put there by "Furnish a room": the room it belongs to (Shuffle and Clear act on the room). */
  room?: string;
  /** A floor: a tile (tiles.ts) repeated across the overlay's rectangle. */
  floor?: string;
  /** Locked overlays can't be dragged or resized until unlocked. */
  locked?: boolean;
  /** Stacking order within its layer: higher is on top. */
  z?: number;
  /** Where this creature started its turn (for "moved 20 of 30 ft"); set when its turn begins. */
  turnStart?: { x: number; y: number; round: number; ft?: number; diag?: number; /** Dash actions taken this turn: each adds the creature's speed. */ dash?: number };
  /** Height above the ground in feet (flying, a ledge); negative for below (a pit). */
  elevation?: number;
  /** Placed freely, not snapped to the squares (rubble, a big monster off-grid). */
  free?: boolean;
  /** A light it carries (a torch, a lantern) or gives off (a brazier). */
  light?: Light;
  /** What's left of lights it put out part-burnt (by fuel: "torch" → minutes), to carry on with when relit. */
  fuel?: Record<string, number>;
  /** An aura around it (a paladin's aura, a totem, a spell): feet out from its edge, a colour and a name. */
  aura?: Aura;
}

export interface Aura { radius: number; color: string; label?: string }

/** Aura sizes and colours to pick from. */
export const AURA_SIZES = [5, 10, 15, 20, 30, 40, 60];
export const AURA_COLORS = ["#f1c40f", "#3498db", "#2ecc71", "#e74c3c", "#9b59b6", "#ecf0f1", "#e67e22"];

/** A clean aura from a request, or undefined for none. */
export function cleanAura(a: unknown): Aura | undefined {
  if (!a || typeof a !== "object") return undefined;
  const x = a as Record<string, unknown>;
  const radius = Math.max(0, Math.min(120, Math.round((Number(x.radius) || 0) / 5) * 5));
  if (!radius) return undefined;
  const color = typeof x.color === "string" && /^#[0-9a-f]{6}$/i.test(x.color) ? x.color.toLowerCase() : AURA_COLORS[0];
  const label = typeof x.label === "string" && x.label.trim() ? x.label.trim().slice(0, 30) : undefined;
  return { radius, color, ...(label ? { label } : {}) };
}

/** Overlays sit on quarter squares and may hang off the edge, but always keep part of themselves on the map. */
export function snapOverlay(s: Scene, x: number, y: number, w: number, h: number): { x: number; y: number } {
  const { cols, rows } = sceneSquares(s);
  const q = (n: number) => Math.round(n * 4) / 4;
  return {
    x: Math.max(q(-(w - 0.5)), Math.min(cols - 0.5, q(x))),
    y: Math.max(q(-(h - 0.5)), Math.min(rows - 0.5, q(y))),
  };
}

/** A new overlay's size: the picture at the map's scale (its pixels per square), kept to the map's width. */
export function overlaySize(s: Scene, imageWidth: number, imageHeight: number): { w: number; h: number } {
  const { cols } = sceneSquares(s);
  const aspect = imageHeight / Math.max(1, imageWidth);
  const w = Math.max(1, Math.min(cols, Math.round((imageWidth / s.grid.size) * 4) / 4));
  return { w, h: Math.max(0.25, Math.round(w * aspect * 4) / 4) };
}

export interface Grid {
  /** Pixels of the map image per square. */
  size: number;
  offsetX: number;
  offsetY: number;
  feet: number;
  show: boolean;
}

/** Weather and effects over a map: falling rain or snow, drifting ash, mist, swirling sand. */
export interface Weather { kind: string; intensity: 1 | 2 | 3; lightning?: boolean }
export const WEATHER_KINDS: { id: string; name: string }[] = [
  { id: "rain", name: "🌧 Rain" }, { id: "storm", name: "⛈ Storm" }, { id: "snow", name: "❄ Snow" }, { id: "blizzard", name: "🌨 Blizzard" },
  { id: "fog", name: "🌫 Mist" }, { id: "ash", name: "🌋 Falling ash" }, { id: "embers", name: "🔥 Embers" }, { id: "leaves", name: "🍂 Leaves" },
  { id: "sand", name: "🏜 Sandstorm" }, { id: "fel", name: "🟢 Fel motes" }, { id: "spores", name: "🍄 Spores" },
];
export function cleanWeather(w: unknown): Weather | undefined {
  if (!w || typeof w !== "object") return undefined;
  const x = w as Record<string, unknown>;
  if (!WEATHER_KINDS.some((k) => k.id === x.kind)) return undefined;
  const intensity = Math.max(1, Math.min(3, Math.round(Number(x.intensity) || 2))) as 1 | 2 | 3;
  return { kind: String(x.kind), intensity, ...(x.lightning || x.kind === "storm" ? { lightning: true } : {}) };
}

export interface Scene {
  id: string;
  name: string;
  /** Weather over the map, for everyone. */
  weather?: Weather;
  /** Asset file name of the map picture; a plain grid without one. */
  image?: string;
  /** The picture's size in pixels (or the plain grid's). */
  width: number;
  height: number;
  grid: Grid;
  tokens: Token[];
  /** Fog of war: hidden from players except where the DM revealed it. */
  fog?: Fog;
  /** Area templates people placed (spells, breath, traps), shared until removed. */
  templates?: Template[];
  /** Walls and doors (DM-drawn): they block sight, light and players' movement while vision is on. */
  walls?: Wall[];
  vision?: Vision;
  /** Pen drawings, on a layer like tokens. */
  drawings?: Drawing[];
  /** Areas with their own lighting (daylight outside, darkness in the cave mouth); later zones win. */
  lightZones?: LightZone[];
  /** What players have seen (by "party" with shared vision, or by player), on a half-square grid. */
  explored?: Record<string, Explored>;
}

/** Seen places as a grid of bits (hex), 2 cells per square. */
export interface Explored { w: number; h: number; bits: string }

/** An area of the map with its own lighting, drawn like fog (a free rectangle, a lasso shape or a brush stroke). */
export interface LightZone extends Omit<FogArea, "reveal"> { id: string; lighting: Lighting }

/** A hand-drawn line (in squares), on a layer. */
export interface Drawing {
  id: string;
  layer: Layer;
  points: Pt[];
  color: string;
  /** Pen width in squares. */
  width: number;
  by: string;
}

// ----------------------------------------------------------------- fog of war

/**
 * A piece of fog the DM revealed or hid again; later pieces win. A rectangle (whole squares, or free),
 * a hand-drawn shape (lasso), or a brush stroke `r` squares wide either side of its line.
 */
export interface FogArea {
  reveal: boolean;
  shape?: "rect" | "poly" | "brush";
  x: number; y: number; w: number; h: number;
  points?: Pt[];
  r?: number;
}

export const inArea = (a: Omit<FogArea, "reveal">, x: number, y: number): boolean => {
  if (a.shape === "poly") return !!a.points && inPolygon({ x, y }, a.points);
  if (a.shape === "brush") {
    const pts = a.points ?? [];
    if (pts.length === 1) return Math.hypot(x - pts[0].x, y - pts[0].y) <= (a.r ?? 0.5);
    for (let i = 1; i < pts.length; i++) if (distToSegment({ x, y }, pts[i - 1], pts[i]) <= (a.r ?? 0.5)) return true;
    return false;
  }
  return x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h;
};
export interface Fog { enabled: boolean; areas: FogArea[] }

/** Is this point (in squares) under fog? */
export function fogged(s: Scene, x: number, y: number): boolean {
  if (!s.fog?.enabled) return false;
  let hidden = true;
  for (const a of s.fog.areas) if (inArea(a, x, y)) hidden = !a.reveal;
  return hidden;
}

/** Points to test for a token or overlay: every square's centre for small ones, a 5 × 5 sample for big ones. */
function samplePoints(t: Token): { x: number; y: number }[] {
  const w = t.kind === "overlay" ? t.w ?? 1 : t.size, h = t.kind === "overlay" ? t.h ?? 1 : t.size;
  const nx = w * h <= 36 ? Math.max(1, Math.ceil(w)) : 5, ny = w * h <= 36 ? Math.max(1, Math.ceil(h)) : 5;
  const out = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push({ x: t.x + ((i + 0.5) / nx) * w, y: t.y + ((j + 0.5) / ny) * h });
  return out;
}

/** Wholly under fog: players aren't sent it at all. */
export const tokenFogged = (s: Scene, t: Token) => !!s.fog?.enabled && samplePoints(t).every((p) => fogged(s, p.x, p.y));

// ----------------------------------------------------------------- area templates

export type TemplateKind = "circle" | "cone" | "line" | "square";
export const TEMPLATE_KINDS: { id: TemplateKind; name: string }[] = [
  { id: "circle", name: "Circle (radius)" }, { id: "cone", name: "Cone" }, { id: "line", name: "Line (5 ft wide)" }, { id: "square", name: "Cube / square" },
];

export interface Template {
  id: string;
  kind: TemplateKind;
  /** Point of origin, on a grid corner (in squares). */
  x: number;
  y: number;
  /** Radius, length or side, in feet. */
  size: number;
  /** Direction in degrees (0 = right, 90 = down). */
  angle: number;
  color: string;
  /** Who placed it (account id and name). */
  by: string;
  byName: string;
  /** A spell's name on the map ("Blizzard"). */
  label?: string;
  /** A spell cast with it: rolled on everyone caught when it lands (and again each time a lasting one pulses). */
  area?: AreaSpell & {
    side: "party" | "monsters"; caster: string;
    /** The player's ability or totem it came from: a channel is paid for again, a totem must still stand. */
    source?: { kind: "ability" | "totem"; id: string; element?: string };
  };
  /** What the last roll did, one line per creature. */
  result?: string[];
  /** The fight's round when it last went off: a lasting area goes off at most once a round. */
  round?: number;
}

/**
 * The squares a template covers: a square counts when at least half of it is inside the shape (DMG).
 * Cones are as wide at the end as they are long (5.5E); lines are 5 feet wide.
 */
export function templateCells(s: Scene, t: Template): { x: number; y: number }[] {
  const { cols, rows } = sceneSquares(s);
  const L = t.size / s.grid.feet;
  const a = (t.angle * Math.PI) / 180;
  const u = { x: Math.cos(a), y: Math.sin(a) };
  const half = Math.atan(0.5) + 1e-6;
  const sx = u.x >= 0 ? 1 : -1, sy = u.y >= 0 ? 1 : -1;
  const reach = Math.ceil(L) + 1;
  const out: { x: number; y: number }[] = [];
  for (let i = Math.max(0, Math.floor(t.x - reach)); i < Math.min(cols, Math.ceil(t.x + reach)); i++)
    for (let j = Math.max(0, Math.floor(t.y - reach)); j < Math.min(rows, Math.ceil(t.y + reach)); j++) {
      // Half the square or more inside (DMG): 5 of 9 sample points.
      let hits = 0;
      for (const fx of [1 / 6, 0.5, 5 / 6]) for (const fy of [1 / 6, 0.5, 5 / 6]) {
        const d = { x: i + fx - t.x, y: j + fy - t.y };
        const dist = Math.hypot(d.x, d.y);
        let inside = false;
        if (t.kind === "circle") inside = dist <= L + 1e-6;
        else if (t.kind === "cone") inside = dist > 0 && dist <= L + 1e-6 && Math.acos(Math.max(-1, Math.min(1, (d.x * u.x + d.y * u.y) / dist))) <= half;
        else if (t.kind === "line") { const along = d.x * u.x + d.y * u.y; inside = along >= 0 && along <= L + 1e-6 && Math.abs(d.x * u.y - d.y * u.x) <= 0.5 + 1e-6; }
        else inside = d.x * sx >= 0 && d.x * sx <= L && d.y * sy >= 0 && d.y * sy <= L;
        if (inside) hits++;
      }
      if (hits >= 5) out.push({ x: i, y: j });
    }
  return out;
}

/** Creatures with any square inside the template. */
export function tokensInTemplate<T extends Token>(s: Scene, t: Template, tokens: T[]): T[] {
  const cells = new Set(templateCells(s, t).map((c) => `${c.x},${c.y}`));
  return tokens.filter((k) => (k.kind === "character" || k.kind === "monster") && cellsOf(k).some((c) => cells.has(`${c.x},${c.y}`)));
}

/** The squares a creature stands on. */
export function cellsOf(t: Token): { x: number; y: number }[] {
  const out = [];
  for (let i = 0; i < t.size; i++) for (let j = 0; j < t.size; j++) out.push({ x: Math.round(t.x) + i, y: Math.round(t.y) + j });
  return out;
}

/** Whole squares between two creatures' nearest edges: 0 means they are next to each other (within 5 ft reach). */
export function gapSquares(a: { x: number; y: number; size: number }, b: { x: number; y: number; size: number }): number {
  const gx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.size, b.x + b.size));
  const gy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.size, b.y + b.size));
  return Math.max(gx, gy);
}

/** Enemies whose reach (5 ft) you leave by moving from one spot to another: they may get an opportunity attack. */
export function leavesReach<T extends Token & { status?: string }>(mover: T, from: { x: number; y: number }, to: { x: number; y: number }, others: T[]): T[] {
  const hostile = (o: T) => (mover.kind === "character" ? o.kind === "monster" : o.kind === "character") && o.status !== "down" && o.layer !== "gm";
  return others.filter((o) => o.id !== mover.id && hostile(o)
    // Out of reach overhead: a creature more than 5 ft above or below can't make the attack.
    && Math.abs((o.elevation ?? 0) - (mover.elevation ?? 0)) <= 5
    && gapSquares({ ...from, size: mover.size }, o) === 0 && gapSquares({ ...to, size: mover.size }, o) > 0);
}

export interface VttState {
  /** The party's map: where every player is, unless the DM sent them somewhere else. */
  activeScene: string | null;
  scenes: Scene[];
  /** Players the DM moved to another map (account id → scene id), for splitting the party. */
  playerScenes?: Record<string, string>;
  /** Pictures for monster families, by name ("ghoul" for Ghoul 1, Ghoul 2…): every token of that name uses it. */
  monsterImages?: Record<string, string>;
}

/** The family a monster token belongs to, for its picture: "Ghoul 2" → "ghoul". */
export const monsterFamily = (name: string) => name.replace(/\s*#?\d+$/, "").trim().toLowerCase();

/** The map one player is looking at. */
export const sceneFor = (v: VttState, accountId: string): string | null => {
  const own = v.playerScenes?.[accountId];
  return own && v.scenes.some((s) => s.id === own) ? own : v.activeScene;
};

/** What a viewer gets for each token: live bars for characters, and HP or Bloodied/Down for monsters. */
export interface TokenView extends Token {
  hp?: number;
  hpMax?: number;
  tempHp?: number;
  resource?: { value: number; max: number; kind: string };
  /** Players see this instead of a monster's HP. */
  status?: "bloodied" | "down";
  conditions?: string[];
  /** The player who owns the character (they may move it). */
  owner?: string;
  /** Walking speed in feet. */
  speed?: number;
  /** Darkvision in feet (0 for none). */
  darkvision?: number;
}

export interface SceneView extends Omit<Scene, "tokens"> {
  tokens: TokenView[];
  /** Every light this viewer's screen should draw (placed lights and carried ones), in squares. */
  lights?: LightView[];
}

/** A light to draw: where it is, its bright and dim reach (squares), colour and flicker. */
export interface LightView { id: string; at: Pt; bright: number; dim: number; color: string; flicker: boolean }
export interface VttView {
  /** For the DM: the party's map. For a player: the map they're on. */
  activeScene: string | null;
  /** DM only: players moved off the party's map. */
  playerScenes?: Record<string, string>;
  /** The DM gets every scene; players get only the active one. */
  scenes: SceneView[];
  /** DM only: the family pictures. */
  monsterImages?: Record<string, string>;
}

export const emptyVtt = (): VttState => ({ activeScene: null, scenes: [] });
export const defaultGrid = (): Grid => ({ size: 70, offsetX: 0, offsetY: 0, feet: 5, show: true });

export const TOKEN_COLORS = ["#c0392b", "#2e86c1", "#27ae60", "#d4ac0d", "#8e44ad", "#d35400", "#16a085", "#7f8c8d"];

/** Squares the scene covers. */
export const sceneSquares = (s: Scene) => ({
  cols: Math.max(1, Math.ceil((s.width - s.grid.offsetX) / s.grid.size)),
  rows: Math.max(1, Math.ceil((s.height - s.grid.offsetY) / s.grid.size)),
});

/** Keep a token on the map and on whole squares. */
export function snap(s: Scene, x: number, y: number, size = 1): { x: number; y: number } {
  const { cols, rows } = sceneSquares(s);
  return {
    x: Math.max(0, Math.min(cols - size, Math.round(x))),
    y: Math.max(0, Math.min(rows - size, Math.round(y))),
  };
}

/** Distance in feet between two squares: every square counts 5 feet, diagonals too (Chapter 2 / 5.5E). */
/** Diagonal squares on the shortest path from one square to another. */
export function diagonals(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.min(Math.abs(Math.round(b.x) - Math.round(a.x)), Math.abs(Math.round(b.y) - Math.round(a.y)));
}

/**
 * Distance on the grid (Chapter 2): a square up, down or sideways is 5 ft; diagonals alternate 5 ft, then 10 ft,
 * then 5, then 10. `diagonalsSoFar` carries the count on from earlier moves this turn (an odd count means the
 * next diagonal costs 10).
 */
export function distanceFeet(a: { x: number; y: number }, b: { x: number; y: number }, feet = 5, diagonalsSoFar = 0): number {
  const dx = Math.abs(Math.round(b.x) - Math.round(a.x)), dy = Math.abs(Math.round(b.y) - Math.round(a.y));
  const diag = Math.min(dx, dy), straight = Math.max(dx, dy) - diag;
  const tens = Math.floor((diagonalsSoFar + diag) / 2) - Math.floor(diagonalsSoFar / 2);
  return (straight + diag + tens) * feet;
}

/** Free squares near a point, spiralling outwards (for dropping a group of tokens on the map). */
export function freeSquares(s: Scene, near: { x: number; y: number }, count: number): { x: number; y: number }[] {
  const taken = new Set<string>();
  for (const t of s.tokens) if (t.layer !== "map" && t.kind !== "overlay" && t.kind !== "light") for (let i = 0; i < t.size; i++) for (let j = 0; j < t.size; j++) taken.add(`${t.x + i},${t.y + j}`);
  const { cols, rows } = sceneSquares(s);
  const out: { x: number; y: number }[] = [];
  const cx = Math.max(0, Math.min(cols - 1, Math.round(near.x)));
  const cy = Math.max(0, Math.min(rows - 1, Math.round(near.y)));
  for (let r = 0; out.length < count && r < Math.max(cols, rows); r++) {
    for (let dy = -r; dy <= r && out.length < count; dy++)
      for (let dx = -r; dx <= r && out.length < count; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx, y = cy + dy;
        if (x < 0 || y < 0 || x >= cols || y >= rows || taken.has(`${x},${y}`)) continue;
        taken.add(`${x},${y}`);
        out.push({ x, y });
      }
  }
  while (out.length < count) out.push({ x: cx, y: cy }); // a full map: stack them
  return out;
}

/**
 * Tokens for everyone in the fight who isn't on the scene yet: characters on the Tokens layer, monsters too,
 * or on the GM layer while they're hidden. Returns the new tokens (the caller gives them ids).
 */
export function tokensForEncounter(s: Scene, e: Encounter, near: { x: number; y: number }): Omit<Token, "id">[] {
  const missing = e.entries.filter((x) =>
    x.characterId ? !s.tokens.some((t) => t.characterId === x.characterId) : !s.tokens.some((t) => t.entryKey === x.key));
  const spots = freeSquares(s, near, missing.length);
  return missing.map((x, i) => ({
    name: x.name,
    ...spots[i],
    size: 1,
    layer: x.monster?.hidden ? "gm" : "objects",
    kind: x.characterId ? "character" : "monster",
    ...(x.characterId ? { characterId: x.characterId } : { entryKey: x.key }),
    color: x.characterId ? TOKEN_COLORS[1 + (i % 6)] : TOKEN_COLORS[0],
  }));
}

/** Live numbers the server knows about each character. */
export interface CharacterBars {
  hp: number; hpMax: number; tempHp: number;
  resource: { value: number; max: number; kind: string };
  conditions: string[];
  owner: string;
  speed: number;
  darkvision: number;
  /** The character's own token picture (or portrait). */
  image?: string;
}

/**
 * The tabletop as one viewer sees it. The DM sees everything, with monster HP. Players see the active scene only,
 * without GM-layer tokens or hidden monsters, and monsters show as Bloodied or Down instead of their HP.
 */
export function vttView(v: VttState, e: Encounter, bars: (characterId: string) => CharacterBars | undefined, dm: boolean, viewerId = "", art?: (monsterName: string) => string | undefined): VttView {
  const mine = dm ? v.activeScene : sceneFor(v, viewerId);
  const scenes = dm ? v.scenes : v.scenes.filter((s) => s.id === mine);
  return {
    activeScene: mine,
    ...(dm ? { playerScenes: v.playerScenes ?? {}, monsterImages: v.monsterImages ?? {} } : {}),
    scenes: scenes.map((s) => ({
      ...s,
      // Players get the pen drawings they can see, and walls without the DM's locks.
      ...(dm ? {} : {
        drawings: (s.drawings ?? []).filter((d) => d.layer !== "gm"),
        walls: (s.walls ?? []).map(({ locked: _l, ...w }) => w),
      }),
      tokens: visibleTokens(s, e, bars, dm, viewerId).filter((t) => dm || t.kind !== "light")
        .map((t): TokenView => {
          if (t.characterId) {
            const b = bars(t.characterId);
            // A picture the DM set on the token wins; otherwise the player's own token picture or portrait.
            return b ? { ...t, hp: b.hp, hpMax: b.hpMax, tempHp: b.tempHp, resource: b.resource, conditions: b.conditions, owner: b.owner, speed: b.speed, darkvision: b.darkvision, image: t.image ?? b.image } : t;
          }
          const m = t.entryKey ? e.entries.find((x) => x.key === t.entryKey)?.monster : undefined;
          // A monster without its own picture uses its family's (set once for every Ghoul).
          // Failing that, the painted token that ships with the app for that monster.
          if (t.kind === "monster" && !t.image) {
            const fam = v.monsterImages?.[monsterFamily(m?.name ?? t.name)] ?? art?.(m?.name ?? t.name);
            if (fam) t = { ...t, image: fam };
          }
          if (!m) return t;
          const status = m.hpCurrent <= 0 ? "down" as const : m.hpCurrent <= m.hp / 2 ? "bloodied" as const : undefined;
          const speed = monsterSpeed(m);
          return dm ? { ...t, hp: m.hpCurrent, hpMax: m.hp, status, conditions: m.conditions, speed } : { ...t, status, conditions: m.conditions, speed };
        }),
      lights: sceneLightViews(s, e, bars, dm, viewerId),
      // Players get their own memory of the map (the party's with shared vision); the DM gets none.
      explored: dm ? s.explored : (() => { const x = s.explored?.[exploreKey(s, viewerId)]; return x ? { [exploreKey(s, viewerId)]: x } : undefined; })(),
    })),
  };
}

/** The tokens a viewer is sent (players: not on the GM layer, not under fog, not out of sight, not hidden monsters). */
function visibleTokens(s: Scene, e: Encounter, bars: (id: string) => CharacterBars | undefined, dm: boolean, viewerId: string): Token[] {
  if (dm) return s.tokens;
  const viewers = sightActive(s) ? sceneViewers(s, bars, s.vision?.shared === false ? viewerId : null) : [];
  return s.tokens.filter((t) => {
    // Placed lights: players get their light (below), never the marker, unless it's under fog.
    if (t.kind === "light") return !tokenFogged(s, t);
    if (t.layer === "gm") return false;
    // Under fog: nothing but the party's own characters reaches the players.
    if (t.kind !== "character" && tokenFogged(s, t)) return false;
    // Out of sight (walls, darkness): not sent either.
    if (t.kind !== "character" && t.kind !== "overlay" && sightActive(s) && !tokenSeen(s, t, viewers)) return false;
    const m = t.entryKey ? e.entries.find((x) => x.key === t.entryKey)?.monster : undefined;
    return !m?.hidden;
  });
}

/** Lights to draw: every placed light the viewer may know about, and lights carried by tokens they're sent. */
function sceneLightViews(s: Scene, e: Encounter, bars: (id: string) => CharacterBars | undefined, dm: boolean, viewerId: string): LightView[] {
  const sent = new Set(visibleTokens(s, e, bars, dm, viewerId).map((t) => t.id));
  return s.tokens
    .filter((t) => t.light && t.light.bright + t.light.dim > 0 && (dm || sent.has(t.id) || (t.kind === "light" && !tokenFogged(s, t))))
    .map((t) => ({
      id: t.id,
      at: lightCentre(t),
      bright: t.light!.bright / s.grid.feet,
      dim: t.light!.dim / s.grid.feet,
      color: t.light!.color ?? "#ffcf8a",
      flicker: !!t.light!.flicker,
    }));
}

/** A monster's speed: 30 feet, unless its features say otherwise ("Speed 40 ft", "fly 60 ft"). */
export function monsterSpeed(m: { features?: { name: string; text: string }[]; notes?: string }): number {
  const text = [...(m.features ?? []).map((f) => `${f.name} ${f.text}`), m.notes ?? ""].join(" ");
  const hit = text.match(/\bspeed (?:is )?(\d+)/i);
  return hit ? Number(hit[1]) : 30;
}

/** A race's walking speed ("30 feet"). */
export const raceSpeed = (speed?: string) => Number(speed?.match(/\d+/)?.[0] ?? 30);

// ----------------------------------------------------------------- vision

const centre = (t: Token): Pt => ({ x: t.x + t.size / 2, y: t.y + t.size / 2 });
const lightCentre = (t: Token): Pt => (t.kind === "overlay" ? { x: t.x + (t.w ?? 1) / 2, y: t.y + (t.h ?? 1) / 2 } : centre(t));

/** Do sight rules apply? With walls on, always; without walls, only in darkness (light and darkvision still matter). */
export const sightActive = (s: Scene) => !!s.vision?.enabled || (s.vision?.lighting ?? "bright") === "dark" || (s.lightZones ?? []).some((z) => z.lighting === "dark");

/** The lighting at a point: the last zone it's in, or the map's own. */
export function lightingAt(s: Scene, p: Pt): Lighting {
  const zones = s.lightZones ?? [];
  for (let i = zones.length - 1; i >= 0; i--) if (inArea(zones[i], p.x, p.y)) return zones[i].lighting;
  return s.vision?.lighting ?? "bright";
}
/** Walls only count while vision (walls) is on. */
export const sightWalls = (s: Scene): Wall[] => (s.vision?.enabled ? s.walls ?? [] : []);

/** Who is looking: the party's character tokens (or one player's own), with their darkvision in squares. */
export function sceneViewers(s: Scene, bars: (characterId: string) => { owner: string; darkvision: number } | undefined, onlyOwner: string | null): Viewer[] {
  return s.tokens
    .filter((t) => t.kind === "character" && t.characterId && t.layer !== "gm")
    .map((t) => ({ t, b: bars(t.characterId!) }))
    .filter((x) => x.b && (onlyOwner == null || x.b.owner === onlyOwner))
    .map((x) => ({ at: centre(x.t), darkvision: (x.b!.darkvision ?? 0) / s.grid.feet }));
}

/** Every light on the scene (bright + dim reach, in squares). */
export const sceneLights = (s: Scene): LightSource[] =>
  s.tokens.filter((t) => t.light && t.light.bright + t.light.dim > 0)
    .map((t) => ({ at: lightCentre(t), range: (t.light!.bright + t.light!.dim) / s.grid.feet }));

/** Can the viewers see any part of this token (its centre or a square's centre)? */
export function tokenSeen(s: Scene, t: Token, viewers: Viewer[]): boolean {
  if (!sightActive(s)) return true;
  const pts = [centre(t), ...cellsOf(t).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }))];
  const lights = sceneLights(s);
  return pts.some((p) => canSee(p, viewers, lights, sightWalls(s), (q) => lightingAt(s, q)));
}

/** A token's move from one spot to another goes through a wall or a closed door. */
export const wallBetween = (s: Scene, t: Token, to: { x: number; y: number }) =>
  !!s.vision?.enabled && blocked(centre(t), { x: to.x + t.size / 2, y: to.y + t.size / 2 }, s.walls ?? []);

// ----------------------------------------------------------------- explored areas

export const EXPLORE_RES = 2; // cells per square
/** Whose memory a player sees: the party's with shared vision, otherwise their own. */
export const exploreKey = (s: Scene, accountId: string) => (s.vision?.shared === false ? accountId : "party");
export const exploreDims = (s: Scene) => { const { cols, rows } = sceneSquares(s); return { w: cols * EXPLORE_RES, h: rows * EXPLORE_RES }; };

export function decodeExplored(x: Explored | undefined, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h);
  if (!x || x.w !== w || x.h !== h) return out; // the grid changed: start again
  for (let i = 0; i < out.length; i++) {
    const nib = parseInt(x.bits[i >> 2] ?? "0", 16);
    out[i] = (nib >> (3 - (i & 3))) & 1;
  }
  return out;
}

export function encodeExplored(cells: Uint8Array, w: number, h: number): Explored {
  let bits = "";
  for (let i = 0; i < cells.length; i += 4) bits += ((cells[i] << 3) | ((cells[i + 1] ?? 0) << 2) | ((cells[i + 2] ?? 0) << 1) | (cells[i + 3] ?? 0)).toString(16);
  return { w, h, bits };
}

/**
 * Add what the viewers can see right now to a memory. Only cells near them are checked (their sight in the dark,
 * or everything when it's light enough to see far). Returns the new memory, or null when nothing changed.
 */
export function exploreFrom(s: Scene, prev: Explored | undefined, viewers: Viewer[]): Explored | null {
  if (!viewers.length) return null;
  const { w, h } = exploreDims(s);
  const cells = decodeExplored(prev, w, h);
  const lights = sceneLights(s);
  const walls = sightWalls(s);
  let changed = false; // only when a new place is seen (an empty memory is never stored)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    if (cells[k]) continue;
    const p = { x: (i + 0.5) / EXPLORE_RES, y: (j + 0.5) / EXPLORE_RES };
    if (canSee(p, viewers, lights, walls, (q) => lightingAt(s, q))) { cells[k] = 1; changed = true; }
  }
  return changed ? encodeExplored(cells, w, h) : null;
}

/** Snap a token's spot: whole squares, or (placed freely) the nearest twentieth of a square. */
export function placeToken(s: Scene, t: Token, x: number, y: number): { x: number; y: number } {
  if (!t.free) return snap(s, x, y, t.size);
  const { cols, rows } = sceneSquares(s);
  const f = (n: number) => Math.round(n * 20) / 20;
  return { x: Math.max(0, Math.min(cols - t.size, f(x))), y: Math.max(0, Math.min(rows - t.size, f(y))) };
}

/** Distance in feet between two creatures, counting height (5.5E: the longest of across, along and up). */
export function distance3d(a: { x: number; y: number; elevation?: number }, b: { x: number; y: number; elevation?: number }, feet = 5): number {
  const flat = distanceFeet(a, b, feet);
  return Math.max(flat, Math.abs((b.elevation ?? 0) - (a.elevation ?? 0)));
}
