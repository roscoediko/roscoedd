// Line of sight, light and walls for the tabletop. Everything is in squares (fractions allowed).
// The server uses it to decide which tokens a player is sent; the web app uses the same maths to draw.

export type Pt = { x: number; y: number };

/** A wall blocks sight, light and movement. A door does too, until it's opened. */
export interface Wall {
  id: string;
  a: Pt;
  b: Pt;
  door?: boolean;
  open?: boolean;
  /** A locked door only the DM can open. */
  locked?: boolean;
  /** Drawn by "Furnish a room" round its room. */
  room?: string;
  /** What everyone sees along it (tiles.ts: stone, brick, timber...); none for walls the map picture already shows. */
  style?: string;
}

/** A light, in feet (a torch: 20 bright, then 20 dim), with its colour and whether it flickers like a flame. */
export interface Light {
  bright: number; dim: number; color?: string; flicker?: boolean; source?: string;
  /** Minutes of game time left before a carried light burns out (Chapter 6). */
  burnLeft?: number;
}

/**
 * How long carried lights burn (Chapter 6): a candle or torch an hour, then it's used up; a lantern six hours
 * per flask of oil (a burnt-out lantern takes another flask from the bags, or goes dark).
 */
export const LIGHT_BURN: Record<string, { minutes: number; item: string; fuel?: string }> = {
  candle: { minutes: 60, item: "candle" },
  torch: { minutes: 60, item: "torch" },
  lantern: { minutes: 360, item: "lantern", fuel: "flask-of-oil" },
  "hooded-lantern": { minutes: 360, item: "lantern", fuel: "flask-of-oil" },
};
/** The fuel a light burns (a lantern's hood up or down burns the same oil). */
export const burnKey = (source?: string) => (source && LIGHT_BURN[source] ? LIGHT_BURN[source].item : undefined);

/** "42 min" or "5 h 10 min". */
export const burnText = (min: number) => {
  const m = Math.max(0, Math.ceil(min));
  return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;
};

/**
 * Lights the DM can place or give to a token. Carried ones (candle, torch, lantern) follow Chapter 6;
 * the rest are scenery: give them any reach and colour.
 */
export const LIGHTS: { id: string; name: string; light: Light | null; carried?: boolean }[] = [
  { id: "none", name: "No light", light: null },
  { id: "candle", name: "Candle (5/5 ft)", carried: true, light: { bright: 5, dim: 5, color: "#ffc46b", flicker: true } },
  { id: "torch", name: "Torch (20/20 ft)", carried: true, light: { bright: 20, dim: 20, color: "#ff9a3c", flicker: true } },
  { id: "lantern", name: "Lantern (30/30 ft)", carried: true, light: { bright: 30, dim: 30, color: "#ffd27a" } },
  { id: "hooded-lantern", name: "Hooded lantern (dim 5 ft)", carried: true, light: { bright: 0, dim: 5, color: "#ffd27a" } },
  { id: "wall-torch", name: "Wall torch (20/20 ft)", light: { bright: 20, dim: 20, color: "#ff9a3c", flicker: true } },
  { id: "brazier", name: "Brazier (15/15 ft)", light: { bright: 15, dim: 15, color: "#ff8030", flicker: true } },
  { id: "campfire", name: "Campfire (20/20 ft)", light: { bright: 20, dim: 20, color: "#ff7a2a", flicker: true } },
  { id: "bonfire", name: "Bonfire (40/40 ft)", light: { bright: 40, dim: 40, color: "#ff6a20", flicker: true } },
  { id: "arcane", name: "Arcane glow (15/15 ft)", light: { bright: 15, dim: 15, color: "#7ab8ff" } },
  { id: "crystal", name: "Glowing crystals (5/10 ft)", light: { bright: 5, dim: 10, color: "#b07cff" } },
  { id: "fungus", name: "Glowing fungus (0/10 ft)", light: { bright: 0, dim: 10, color: "#6bffb0" } },
  { id: "fel", name: "Fel fire (15/15 ft)", light: { bright: 15, dim: 15, color: "#7cff4a", flicker: true } },
  { id: "lava", name: "Lava (10/20 ft)", light: { bright: 10, dim: 20, color: "#ff4a10", flicker: true } },
  { id: "moonlight", name: "Moonbeam (10/10 ft)", light: { bright: 10, dim: 10, color: "#c8d6ff" } },
];
export const lightPreset = (id?: string) => LIGHTS.find((l) => l.id === id);

/** How a scene is lit: daylight and dim light let you see anything in line of sight; in the dark you need light or darkvision. */
export type Lighting = "bright" | "dim" | "dark";
export interface Vision {
  /** Walls block what players see (and where they can walk). Lighting works with or without this. */
  enabled: boolean;
  lighting: Lighting;
  /** Everyone sees what any party member sees (otherwise each player sees through their own characters). */
  shared: boolean;
}

const EPS = 1e-9;
const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Do segments p1–p2 and q1–q2 cross (touching an end counts)? */
export function segmentsCross(p1: Pt, p2: Pt, q1: Pt, q2: Pt): boolean {
  const d1 = cross(q1, q2, p1), d2 = cross(q1, q2, p2), d3 = cross(p1, p2, q1), d4 = cross(p1, p2, q2);
  if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) return true;
  const on = (a: Pt, b: Pt, c: Pt) => Math.min(a.x, b.x) - EPS <= c.x && c.x <= Math.max(a.x, b.x) + EPS && Math.min(a.y, b.y) - EPS <= c.y && c.y <= Math.max(a.y, b.y) + EPS;
  return (Math.abs(d1) <= EPS && on(q1, q2, p1)) || (Math.abs(d2) <= EPS && on(q1, q2, p2)) || (Math.abs(d3) <= EPS && on(p1, p2, q1)) || (Math.abs(d4) <= EPS && on(p1, p2, q2));
}

export const blocking = (walls: Wall[]) => walls.filter((w) => !(w.door && w.open));

/** Is the straight line from a to b stopped by a wall (or a closed door)? */
export function blocked(a: Pt, b: Pt, walls: Wall[]): boolean {
  return blocking(walls).some((w) => segmentsCross(a, b, w.a, w.b));
}

/** Where a ray from o at angle t first hits a wall, no further than maxDist. */
function castRay(o: Pt, t: number, segs: [Pt, Pt][], maxDist: number): Pt {
  const dx = Math.cos(t), dy = Math.sin(t);
  let best = maxDist;
  for (const [a, b] of segs) {
    const ex = b.x - a.x, ey = b.y - a.y;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < EPS) continue;
    const ox = a.x - o.x, oy = a.y - o.y;
    const r = (ox * ey - oy * ex) / den; // along the ray
    const s = (ox * dy - oy * dx) / den; // along the wall
    if (r > EPS && s >= -EPS && s <= 1 + EPS && r < best) best = r;
  }
  return { x: o.x + dx * best, y: o.y + dy * best };
}

/**
 * Everything visible from o: a polygon reaching out to `radius` squares (or the map's edge), stopped by walls.
 * Rays go to every wall end (and just either side) plus a fan of 180, so circles stay round.
 */
export function sightPolygon(o: Pt, walls: Wall[], bounds: { w: number; h: number }, radius = Infinity): Pt[] {
  const edges: [Pt, Pt][] = [
    [{ x: 0, y: 0 }, { x: bounds.w, y: 0 }], [{ x: bounds.w, y: 0 }, { x: bounds.w, y: bounds.h }],
    [{ x: bounds.w, y: bounds.h }, { x: 0, y: bounds.h }], [{ x: 0, y: bounds.h }, { x: 0, y: 0 }],
  ];
  const segs: [Pt, Pt][] = [...blocking(walls).map((w) => [w.a, w.b] as [Pt, Pt]), ...edges];
  const maxDist = Number.isFinite(radius) ? radius : Math.hypot(bounds.w, bounds.h) * 2;
  const angles: number[] = [];
  for (let i = 0; i < 180; i++) angles.push((i / 180) * Math.PI * 2);
  for (const [a, b] of segs) for (const p of [a, b]) {
    if (Math.hypot(p.x - o.x, p.y - o.y) > maxDist + 1) continue;
    const t = Math.atan2(p.y - o.y, p.x - o.x);
    angles.push(t - 1e-4, t, t + 1e-4);
  }
  return angles
    .map((t) => ({ t: (t + Math.PI * 2) % (Math.PI * 2), p: castRay(o, t, segs, maxDist) }))
    .sort((a, b) => a.t - b.t)
    .map((x) => x.p);
}

/** Point inside a polygon (even-odd rule). */
export function inPolygon(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Distance from p to the segment a–b. */
export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const ex = b.x - a.x, ey = b.y - a.y;
  const len = ex * ex + ey * ey;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.y - a.y) * ey) / len)) : 0;
  return Math.hypot(p.x - (a.x + t * ex), p.y - (a.y + t * ey));
}

/** Someone looking: where they stand (centre, in squares) and how far they see in the dark (squares, 0 for none). */
export interface Viewer { at: Pt; darkvision: number }
/** A light: centre and reach (bright + dim), in squares. */
export interface LightSource { at: Pt; range: number }

/**
 * Can any of the viewers see point p? They need a clear line to it, and unless the scene is in daylight or dim
 * light, p must be lit (a light with a clear line to it) or within a viewer's darkvision.
 */
export function canSee(p: Pt, viewers: Viewer[], lights: LightSource[], walls: Wall[], lighting: Lighting | ((p: Pt) => Lighting)): boolean {
  const here = typeof lighting === "function" ? lighting(p) : lighting;
  const lit = here !== "dark" || lights.some((l) => Math.hypot(p.x - l.at.x, p.y - l.at.y) <= l.range + EPS && !blocked(l.at, p, walls));
  return viewers.some((v) => {
    if (blocked(v.at, p, walls)) return false;
    return lit || Math.hypot(p.x - v.at.x, p.y - v.at.y) <= v.darkvision + EPS;
  });
}

/** Moving a token from a to b (centres) crosses a wall or closed door. */
export const moveBlocked = (a: Pt, b: Pt, walls: Wall[]) => blocked(a, b, walls);

/** Drop points closer together than `min` (keeps hand-drawn strokes small). */
export function simplify(points: Pt[], min = 0.15): Pt[] {
  const out: Pt[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= min) out.push({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });
  }
  return out;
}
