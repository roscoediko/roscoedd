// What the map draws for Phase 3: darkness from walls and light, the DM's walls, doors anyone can open,
// pen drawings, and hand-drawn fog. All positions are in squares; `px` turns them into map pixels.

import { memo, useMemo } from "react";
import {
  canSee, decodeExplored, EXPLORE_RES, fogged, sceneLights, sceneViewers, sightPolygon,
  type Drawing, type FogArea, type Pt, type SceneView, type Viewer, type Wall,
} from "@azeroth/rules";

export type SeeAs = "dm" | "party" | string; // a character id

const bounds = (s: SceneView) => ({ w: (s.width - s.grid.offsetX) / s.grid.size, h: (s.height - s.grid.offsetY) / s.grid.size });
const px = (s: SceneView) => (p: Pt) => `${s.grid.offsetX + p.x * s.grid.size},${s.grid.offsetY + p.y * s.grid.size}`;

/** The viewers for this screen: a player's own characters (or the whole party with shared vision). */
export function viewersFor(s: SceneView, who: { accountId: string | null; characterId?: string }): Viewer[] {
  const bars = (id: string) => {
    const t = s.tokens.find((x) => x.characterId === id);
    return t ? { owner: t.owner ?? "", darkvision: t.darkvision ?? 0 } : undefined;
  };
  if (who.characterId) {
    const t = s.tokens.find((x) => x.characterId === who.characterId);
    return t ? [{ at: { x: t.x + t.size / 2, y: t.y + t.size / 2 }, darkvision: (t.darkvision ?? 0) / s.grid.feet }] : [];
  }
  return sceneViewers(s as never, bars, s.vision?.shared === false ? who.accountId : null);
}

/** Black everywhere the viewers can't see: out of line of sight, or dark and out of light and darkvision. */
export function DarknessLayer({ scene, viewers, opacity, memory = "" }: { scene: SceneView; viewers: Viewer[]; opacity: number; memory?: string }) {
  const walls = scene.walls ?? [];
  const b = bounds(scene);
  const P = px(scene);
  const dark = false; // light and darkvision are drawn by LightingLayer; this layer only hides what's out of sight
  const key = JSON.stringify([viewers, walls, scene.vision?.enabled]);
  const shapes = useMemo(() => {
    const lights = dark ? sceneLights(scene as never).map((l) => sightPolygon(l.at, walls, b, l.range)) : [];
    return viewers.map((v) => ({
      los: sightPolygon(v.at, walls, b),
      dv: dark && v.darkvision > 0 ? sightPolygon(v.at, walls, b, v.darkvision) : null,
      lights,
    }));
  }, [key]);
  const id = `dark-${scene.id}`;
  return (
    <svg className="darkness-svg" width={scene.width} height={scene.height} style={{ opacity }}>
      <defs>
        {shapes.map((sh, i) => <clipPath key={i} id={`${id}-los-${i}`}><polygon points={sh.los.map(P).join(" ")} /></clipPath>)}
        <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={scene.width} height={scene.height}>
          <rect width={scene.width} height={scene.height} fill="#fff" />
          {shapes.map((sh, i) => (
            <g key={i} clipPath={`url(#${id}-los-${i})`}>
              {!dark && <polygon points={sh.los.map(P).join(" ")} fill="#000" />}
              {sh.dv && <polygon points={sh.dv.map(P).join(" ")} fill="#000" />}
              {sh.lights.map((l, j) => <polygon key={j} points={l.map(P).join(" ")} fill="#000" />)}
            </g>
          ))}
        </mask>
      </defs>
      <MemoryMask id={`${id}-mem`} scene={scene} path={memory} />
      <g mask={`url(#${id}-mem)`}>
        <rect width={scene.width} height={scene.height} fill="#030303" mask={`url(#${id})`} />
      </g>
    </svg>
  );
}

/** The DM's view of the walls (doors in colour); during wall editing they're thicker. */
export function WallsLayer({ scene, editing, draft }: { scene: SceneView; editing: boolean; draft?: { a: Pt; b: Pt; door: boolean } | null }) {
  const P = px(scene);
  const line = (w: { a: Pt; b: Pt }) => {
    const [x1, y1] = P(w.a).split(",").map(Number), [x2, y2] = P(w.b).split(",").map(Number);
    return { x1, y1, x2, y2 };
  };
  return (
    <svg className={`walls-svg ${editing ? "editing" : ""}`} width={scene.width} height={scene.height}>
      {(scene.walls ?? []).map((w) => (
        <line key={w.id} {...line(w)} className={w.door ? `door ${w.open ? "open" : ""} ${w.locked ? "locked" : ""}` : "wall"} />
      ))}
      {editing && (scene.walls ?? []).flatMap((w) => [w.a, w.b]).map((p, i) => {
        const [cx, cy] = P(p).split(",").map(Number);
        return <circle key={i} cx={cx} cy={cy} r={Math.max(3, scene.grid.size * 0.06)} className="wall-end" />;
      })}
      {draft && <line {...line(draft)} className={`draft ${draft.door ? "door" : "wall"}`} />}
    </svg>
  );
}

/** Door buttons: tap to open or close (the DM can also lock). Players only see doors they can see. */
export function DoorIcons({ scene, viewers, dm, onToggle }: { scene: SceneView; viewers: Viewer[] | null; dm: boolean; onToggle: (w: Wall, lock: boolean) => void }) {
  const g = scene.grid;
  const lights = sceneLights(scene as never);
  const doors = (scene.walls ?? []).filter((w) => w.door).filter((w) => {
    if (dm) return true;
    // Players see a door when either side of it is out of the fog and in sight.
    const mid = { x: (w.a.x + w.b.x) / 2, y: (w.a.y + w.b.y) / 2 };
    const n = { x: -(w.b.y - w.a.y), y: w.b.x - w.a.x };
    const len = Math.hypot(n.x, n.y) || 1;
    const sides = [1, -1].map((k) => ({ x: mid.x + (n.x / len) * 0.3 * k, y: mid.y + (n.y / len) * 0.3 * k }));
    return sides.some((p) => !fogged(scene as never, p.x, p.y)
      && (!viewers || !scene.vision?.enabled || canSee(p, viewers, lights, scene.walls ?? [], scene.vision.lighting)));
  });
  const size = Math.max(22, g.size * 0.42);
  return (
    <>
      {doors.map((w) => {
        const x = g.offsetX + ((w.a.x + w.b.x) / 2) * g.size, y = g.offsetY + ((w.a.y + w.b.y) / 2) * g.size;
        return (
          <button key={w.id} className={`door-icon ${w.open ? "open" : ""} ${w.locked ? "locked" : ""}`}
            style={{ left: x - size / 2, top: y - size / 2, width: size, height: size, fontSize: size * 0.55 }}
            onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onToggle(w, dm && (e.shiftKey || e.altKey)); }}
            title={w.locked ? (dm ? "Locked (Shift-click to unlock)" : "Locked") : w.open ? "Open: tap to close" : `Closed: tap to open${dm ? " (Shift-click to lock)" : ""}`}>
            {w.locked ? "🔒" : w.open ? "🚪" : "▮"}
          </button>
        );
      })}
    </>
  );
}

export function DrawingsLayer({ scene, drawings, selected }: { scene: SceneView; drawings: Drawing[]; selected?: string | null }) {
  const P = px(scene);
  return (
    <svg className="drawings-svg" width={scene.width} height={scene.height}>
      {drawings.map((d) => (
        <polyline key={d.id} points={d.points.map(P).join(" ")} stroke={d.color} strokeWidth={d.width * scene.grid.size}
          className={selected === d.id ? "sel" : ""} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={d.layer === "gm" ? 0.6 : 1} />
      ))}
    </svg>
  );
}

/** What the DM is drawing right now: fog shapes, a pen line. */
export function DraftStroke({ scene, kind, points, r, rect, reveal }: {
  scene: SceneView; kind: "poly" | "brush" | "rect" | "pen"; points: Pt[]; r?: number; rect?: { a: Pt; b: Pt } | null; reveal?: boolean; color?: string;
}) {
  const P = px(scene);
  const cls = `fog-draft ${reveal === false ? "hide" : "reveal"}`;
  return (
    <svg className="overlay-svg" width={scene.width} height={scene.height}>
      {kind === "poly" && points.length > 1 && <polygon className={cls} points={points.map(P).join(" ")} />}
      {kind === "brush" && points.length > 0 && <polyline className={`${cls} brush`} points={points.map(P).join(" ")} strokeWidth={(r ?? 0.5) * 2 * scene.grid.size} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === "rect" && rect && (() => {
        const x = Math.min(rect.a.x, rect.b.x), y = Math.min(rect.a.y, rect.b.y);
        return <rect className={cls} x={scene.grid.offsetX + x * scene.grid.size} y={scene.grid.offsetY + y * scene.grid.size} width={Math.abs(rect.a.x - rect.b.x) * scene.grid.size} height={Math.abs(rect.a.y - rect.b.y) * scene.grid.size} />;
      })()}
    </svg>
  );
}

/** Fog pieces as SVG shapes for the fog mask (white hides, black reveals). */
export function FogPieces({ scene, areas }: { scene: SceneView; areas: FogArea[] }) {
  const g = scene.grid;
  const P = px(scene);
  return (
    <>
      {areas.map((a, i) => {
        const fill = a.reveal ? "#000" : "#fff";
        if (a.shape === "poly") return <polygon key={i} points={(a.points ?? []).map(P).join(" ")} fill={fill} />;
        if (a.shape === "brush") {
          const pts = a.points ?? [];
          if (pts.length === 1) { const [cx, cy] = P(pts[0]).split(",").map(Number); return <circle key={i} cx={cx} cy={cy} r={(a.r ?? 0.5) * g.size} fill={fill} />; }
          return <polyline key={i} points={pts.map(P).join(" ")} fill="none" stroke={fill} strokeWidth={(a.r ?? 0.5) * 2 * g.size} strokeLinecap="round" strokeLinejoin="round" />;
        }
        return <rect key={i} x={g.offsetX + a.x * g.size} y={g.offsetY + a.y * g.size} width={a.w * g.size} height={a.h * g.size} fill={fill} />;
      })}
    </>
  );
}

// ----------------------------------------------------------------- lighting

/**
 * Light and darkness: the map darkens with the scene's lighting (dim or dark), each light pushes it back softly
 * (bright near the source, dim in the outer ring), and darkvision gives a grey, dim-light circle. Walls stop light.
 * `see` is how much the DM sees through the dark (0 for players).
 */
export const LightingLayer = memo(function LightingLayer({ scene, viewers, see, memory = "" }: { scene: SceneView; viewers: Viewer[]; see: boolean; memory?: string }) {
  const lighting = scene.vision?.lighting ?? "bright";
  const zones = scene.lightZones ?? [];
  const g = scene.grid;
  const b = bounds(scene);
  const P = px(scene);
  const walls = scene.vision?.enabled ? scene.walls ?? [] : [];
  const lights = scene.lights ?? [];
  const key = JSON.stringify([lights, walls, viewers, lighting, zones.length]);
  const shapes = useMemo(() => ({
    lights: lights.map((l) => ({ l, poly: sightPolygon(l.at, walls, b, l.bright + l.dim) })),
    dv: viewers.filter((v) => v.darkvision > 0).map((v) => ({ v, poly: sightPolygon(v.at, walls, b, v.darkvision) })),
  }), [key]);
  const anyDark = lighting !== "bright" || zones.some((z) => z.lighting !== "bright");
  if (!anyDark) return null;
  // How dark each lighting is (as a mask brightness: white = fully dark). The DM sees through it.
  const darkness = (l: string) => (l === "dark" ? 1 : l === "dim" ? 0.5 : 0);
  const grey = (l: string) => { const v = Math.round(darkness(l) * 255); return `rgb(${v},${v},${v})`; };
  const id = `light-${scene.id}`;
  const cx = (p: Pt) => g.offsetX + p.x * g.size, cy = (p: Pt) => g.offsetY + p.y * g.size;
  return (
    <>
      <svg className="lighting-svg" width={scene.width} height={scene.height}>
        <defs>
          {shapes.lights.map(({ l, poly }) => {
            const r = l.bright + l.dim, k = r ? l.bright / r : 0;
            return (
              <g key={l.id}>
                <clipPath id={`${id}-c-${l.id}`}><polygon points={poly.map(P).join(" ")} /></clipPath>
                {/* How much each light lifts the dark: all the way in bright light, about half in dim, fading out. */}
                <radialGradient id={`${id}-g-${l.id}`}>
                  <stop offset="0" stopColor="#000" stopOpacity={l.bright ? 1 : 0.6} />
                  {l.bright > 0 && <stop offset={Math.max(0.01, k - 0.04)} stopColor="#000" stopOpacity="1" />}
                  <stop offset={Math.min(0.99, k + 0.04)} stopColor="#000" stopOpacity="0.6" />
                  <stop offset="1" stopColor="#000" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${id}-glow-${l.id}`}>
                  <stop offset="0" stopColor={l.color} stopOpacity="0.55" />
                  <stop offset={Math.max(0.15, k)} stopColor={l.color} stopOpacity="0.22" />
                  <stop offset="1" stopColor={l.color} stopOpacity="0" />
                </radialGradient>
              </g>
            );
          })}
          {shapes.dv.map(({ poly }, i) => <clipPath key={i} id={`${id}-dv-${i}`}><polygon points={poly.map(P).join(" ")} /></clipPath>)}
          <radialGradient id={`${id}-dvg`}>
            <stop offset="0" stopColor="#000" stopOpacity="0.55" />
            <stop offset="0.85" stopColor="#000" stopOpacity="0.5" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x={0} y={0} width={scene.width} height={scene.height}>
            {/* The map's lighting, then each zone painted over it (later zones win). */}
            <rect width={scene.width} height={scene.height} fill={grey(lighting)} />
            {zones.map((z) => <ZoneShape key={z.id} scene={scene} z={z} fill={grey(z.lighting)} />)}
            {shapes.lights.map(({ l }) => (
              <circle key={l.id} cx={cx(l.at)} cy={cy(l.at)} r={(l.bright + l.dim) * g.size} fill={`url(#${id}-g-${l.id})`} clipPath={`url(#${id}-c-${l.id})`} />
            ))}
            {shapes.dv.map(({ v }, i) => (
              <circle key={i} cx={cx(v.at)} cy={cy(v.at)} r={v.darkvision * g.size} fill={`url(#${id}-dvg)`} clipPath={`url(#${id}-dv-${i})`} />
            ))}
          </mask>
        </defs>
        <MemoryMask id={`${id}-mem`} scene={scene} path={memory} />
        <g mask={`url(#${id}-mem)`}>
          <rect width={scene.width} height={scene.height} fill="#05040a" opacity={see ? 0.62 : 1} mask={`url(#${id}-m)`} />
        </g>
      </svg>
      {/* The colour of each light, blended over the map: warm flames that flicker, cold magic that doesn't.
          Flames share three layers, each flickering in its own rhythm; only their opacity changes, which is cheap. */}
      {[null, 0, 1, 2].map((group) => {
        const mine = shapes.lights.filter(({ l }, i) => (group == null ? !l.flicker : l.flicker && i % 3 === group));
        if (!mine.length) return null;
        return (
          <svg key={String(group)} className={`glow-svg ${group == null ? "" : `flicker f${group}`}`} width={scene.width} height={scene.height}>
            {mine.map(({ l }) => (
              <circle key={l.id} cx={cx(l.at)} cy={cy(l.at)} r={(l.bright + l.dim) * g.size} fill={`url(#${id}-glow-${l.id})`} clipPath={`url(#${id}-c-${l.id})`} />
            ))}
          </svg>
        );
      })}
    </>
  );
}, (a, b) => a.scene === b.scene && a.see === b.see && a.memory === b.memory && JSON.stringify(a.viewers) === JSON.stringify(b.viewers));

/** A lighting zone's shape (in a mask, or as the DM's dashed outline). */
export function ZoneShape({ scene, z, fill, outline }: { scene: SceneView; z: Omit<FogArea, "reveal">; fill?: string; outline?: string }) {
  const g = scene.grid;
  const P = px(scene);
  const paint = outline ? { fill: "none", stroke: outline, strokeWidth: 3, strokeDasharray: "10 6" } : { fill };
  if (z.shape === "poly") return <polygon points={(z.points ?? []).map(P).join(" ")} {...paint} />;
  if (z.shape === "brush") {
    const pts = z.points ?? [];
    const w = (z.r ?? 0.5) * 2 * g.size;
    if (outline) return <polyline points={pts.map(P).join(" ")} fill="none" stroke={outline} strokeOpacity={0.35} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
    if (pts.length === 1) { const [cx, cy] = P(pts[0]).split(",").map(Number); return <circle cx={cx} cy={cy} r={w / 2} fill={fill} />; }
    return <polyline points={pts.map(P).join(" ")} fill="none" stroke={fill} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  }
  return <rect x={g.offsetX + z.x * g.size} y={g.offsetY + z.y * g.size} width={z.w * g.size} height={z.h * g.size} {...paint} />;
}

/** The DM's view of the lighting zones while the Light tool is open: dashed outlines, coloured by lighting. */
export function ZoneOutlines({ scene }: { scene: SceneView }) {
  const colour = { bright: "#ffe27a", dim: "#9aa7ff", dark: "#b06bff" } as const;
  return (
    <svg className="zones-svg" width={scene.width} height={scene.height}>
      {(scene.lightZones ?? []).map((z) => <ZoneShape key={z.id} scene={scene} z={z} outline={colour[z.lighting]} />)}
    </svg>
  );
}

/** Walls traced from the picture, before they're added (the DM's preview). */
export function WallPreview({ scene, walls }: { scene: SceneView; walls: { a: Pt; b: Pt }[] }) {
  const P = px(scene);
  return (
    <svg className="walls-svg preview" width={scene.width} height={scene.height}>
      <path d={walls.map((w) => `M${P(w.a)}L${P(w.b)}`).join("")} />
    </svg>
  );
}

/** The places someone has seen, as one SVG path in map pixels (rows of cells merged into runs). */
export function exploredPath(scene: SceneView, key: string): string {
  const x = scene.explored?.[key];
  if (!x) return "";
  const cells = decodeExplored(x, x.w, x.h);
  const g = scene.grid, c = g.size / EXPLORE_RES;
  let d = "";
  for (let j = 0; j < x.h; j++) {
    let i = 0;
    while (i < x.w) {
      if (!cells[j * x.w + i]) { i++; continue; }
      const start = i;
      while (i < x.w && cells[j * x.w + i]) i++;
      d += `M${g.offsetX + start * c},${g.offsetY + j * c}h${(i - start) * c}v${c}h${-(i - start) * c}z`;
    }
  }
  return d;
}

/** A mask that softens darkness over remembered places (they stay visible, dimmed, with no tokens in them). */
export function MemoryMask({ id, scene, path }: { id: string; scene: SceneView; path: string }) {
  return (
    <>
      {/* Soft edges: half-square cells would look blocky. */}
      <filter id={`${id}-soft`} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation={scene.grid.size / EXPLORE_RES / 2} /></filter>
      <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={scene.width} height={scene.height}>
        <rect width={scene.width} height={scene.height} fill="#fff" />
        {path && <path d={path} fill="rgb(140,140,140)" filter={`url(#${id}-soft)`} />}
      </mask>
    </>
  );
}
