// Casting an area spell on the map: the sheet (or the DM's battle screen) picks the spell, the map shows it
// following the pointer at its real size and colour, and a click drops it there. The server rolls it.

import { createElement, useSyncExternalStore } from "react";
import type { AreaSpell } from "@azeroth/rules";
import type { Ctx } from "./App";

export type CastSource =
  | { kind: "ability" | "totem"; characterId: string; id: string }
  | { kind: "monster"; entryKey: string; feature: string };
export interface PendingCast { source: CastSource; area: AreaSpell; who: string }

let pending: PendingCast | null = null;
const subs = new Set<() => void>();
export function startCast(p: PendingCast | null) { pending = p; subs.forEach((f) => f()); }
export const usePendingCast = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => pending);

const SHAPE: Record<string, string> = { circle: "radius", cone: "cone", line: "line", square: "cube" };
export const areaSummary = (a: AreaSpell) =>
  `${a.size}-ft ${SHAPE[a.shape] ?? a.shape}${a.origin === "self" ? " around you" : a.range ? `, ${a.range} ft` : ""}`;

/** "📍 Place": go to the map with the spell ready to drop. */
export function PlaceButton({ ctx, area, source, who, disabled, label }: { ctx: Ctx; area: AreaSpell; source: CastSource; who: string; disabled?: boolean; label?: string }) {
  return createElement("button", {
    className: "place-area small", disabled, title: `${area.name}: ${areaSummary(area)}. Place it on the map; it rolls on everyone caught.`,
    style: { ["--ac" as string]: area.color },
    onClick: () => { startCast({ source, area, who }); if (!location.hash.startsWith("#/map")) ctx.go("/map"); },
  }, createElement("span", { className: "swatch", "aria-hidden": true }), label ?? `Place · ${areaSummary(area)}`);
}
