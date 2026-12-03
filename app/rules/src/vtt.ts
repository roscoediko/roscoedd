// The virtual tabletop: scenes (a map image with a grid), and tokens on layers.
// Pure data and helpers; the server stores and checks it, and the web app draws it.

import type { Encounter } from "./encounter";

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
  kind: "character" | "monster" | "object";
  characterId?: string;
  /** The initiative tracker entry a monster token belongs to. */
  entryKey?: string;
  color: string;
  /** An uploaded picture (asset file name). */
  image?: string;
}

export interface Grid {
  /** Pixels of the map image per square. */
  size: number;
  offsetX: number;
  offsetY: number;
  feet: number;
  show: boolean;
}

export interface Scene {
  id: string;
  name: string;
  /** Asset file name of the map picture; a plain grid without one. */
  image?: string;
  /** The picture's size in pixels (or the plain grid's). */
  width: number;
  height: number;
  grid: Grid;
  tokens: Token[];
}

export interface VttState {
  activeScene: string | null;
  scenes: Scene[];
}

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
}

export interface SceneView extends Omit<Scene, "tokens"> { tokens: TokenView[] }
export interface VttView {
  activeScene: string | null;
  /** The DM gets every scene; players get only the active one. */
  scenes: SceneView[];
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
export function distanceFeet(a: { x: number; y: number }, b: { x: number; y: number }, feet = 5): number {
  return Math.max(Math.abs(Math.round(b.x) - Math.round(a.x)), Math.abs(Math.round(b.y) - Math.round(a.y))) * feet;
}

/** Free squares near a point, spiralling outwards (for dropping a group of tokens on the map). */
export function freeSquares(s: Scene, near: { x: number; y: number }, count: number): { x: number; y: number }[] {
  const taken = new Set<string>();
  for (const t of s.tokens) if (t.layer !== "map") for (let i = 0; i < t.size; i++) for (let j = 0; j < t.size; j++) taken.add(`${t.x + i},${t.y + j}`);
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
}

/**
 * The tabletop as one viewer sees it. The DM sees everything, with monster HP. Players see the active scene only,
 * without GM-layer tokens or hidden monsters, and monsters show as Bloodied or Down instead of their HP.
 */
export function vttView(v: VttState, e: Encounter, bars: (characterId: string) => CharacterBars | undefined, dm: boolean): VttView {
  const scenes = dm ? v.scenes : v.scenes.filter((s) => s.id === v.activeScene);
  return {
    activeScene: v.activeScene,
    scenes: scenes.map((s) => ({
      ...s,
      tokens: s.tokens
        .filter((t) => {
          if (dm) return true;
          if (t.layer === "gm") return false;
          const m = t.entryKey ? e.entries.find((x) => x.key === t.entryKey)?.monster : undefined;
          return !m?.hidden;
        })
        .map((t): TokenView => {
          if (t.characterId) {
            const b = bars(t.characterId);
            return b ? { ...t, hp: b.hp, hpMax: b.hpMax, tempHp: b.tempHp, resource: b.resource, conditions: b.conditions, owner: b.owner } : t;
          }
          const m = t.entryKey ? e.entries.find((x) => x.key === t.entryKey)?.monster : undefined;
          if (!m) return t;
          const status = m.hpCurrent <= 0 ? "down" as const : m.hpCurrent <= m.hp / 2 ? "bloodied" as const : undefined;
          return dm ? { ...t, hp: m.hpCurrent, hpMax: m.hp, status, conditions: m.conditions } : { ...t, status, conditions: m.conditions };
        }),
    })),
  };
}
