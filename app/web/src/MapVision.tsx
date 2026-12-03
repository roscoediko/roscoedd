// What the map draws for Phase 3: darkness from walls and light, the DM's walls, doors anyone can open,
// pen drawings, and hand-drawn fog. All positions are in squares; `px` turns them into map pixels.

import { useMemo } from "react";
import {
  canSee, fogged, sceneLights, sceneViewers, sightPolygon,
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
export function DarknessLayer({ scene, viewers, opacity }: { scene: SceneView; viewers: Viewer[]; opacity: number }) {
  const walls = scene.walls ?? [];
  const b = bounds(scene);
  const P = px(scene);
  const dark = scene.vision?.lighting === "dark";
  const key = JSON.stringify([viewers, walls, scene.vision, scene.tokens.filter((t) => t.light).map((t) => [t.x, t.y, t.light])]);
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
      <rect width={scene.width} height={scene.height} fill="#030303" mask={`url(#${id})`} />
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
