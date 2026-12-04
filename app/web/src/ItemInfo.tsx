// What is this item? Any item name in the app is an ItemLink: clicking it opens one card with its picture,
// quality, what it does (stats or rules) and its price. The card is mounted once in App.

import { rulesLink } from "./Rules";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { call } from "./api";
import { formatMoney, itemInfo, wornGear, type InventoryItem } from "@azeroth/rules";
import type { Ctx } from "./App";
import { ItemIcon, hasOwnIcon } from "./ItemIcon";

export type ItemLike = { name: string; ref?: string; loot?: InventoryItem["loot"]; conjured?: boolean; qty?: number };

let shown: ItemLike | null = null;
const subs = new Set<() => void>();
export function showItem(i: ItemLike | null) { shown = i; subs.forEach((f) => f()); }
const useShown = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => shown);

/** An item's name you can click to see what it is. */
export function ItemLink({ item, children, icon, className = "" }: { item: ItemLike; children?: ReactNode; icon?: number; className?: string }) {
  return (
    <button type="button" className={`link item-link q-${item.loot?.quality ?? "common"} ${className}`} title={`What is ${item.name}?`}
      onClick={(e) => { e.stopPropagation(); showItem(item); }}>
      {icon ? <ItemIcon item={item} size={icon} /> : null}{children ?? item.name}
    </button>
  );
}

/** A small ⓘ for places a name can't be a button (a list to pick from). */
export function ItemInfoButton({ item }: { item: ItemLike | null | undefined }) {
  if (!item) return null;
  return <button type="button" className="ghost small item-info-btn" aria-label={`What is ${item.name}?`} title={`What is ${item.name}?`} onClick={() => showItem(item)}>ⓘ</button>;
}

const QUALITY: Record<string, string> = { poor: "Poor", common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary" };

export function ItemCard({ ctx }: { ctx: Ctx }) {
  const it = useShown();
  if (!it) return null;
  const info = itemInfo(ctx.data, it);
  const q = it.loot?.quality ?? "common";
  return (
    <div className="overlay" onClick={() => showItem(null)}>
      <div className="dialog card item-card" role="dialog" aria-label={it.name} onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <span className="row"><ItemIcon item={it} size={56} /><span><strong className={`q-${q}`}>{it.name}</strong>{it.qty && it.qty > 1 ? <span className="muted"> ×{it.qty}</span> : null}<br /><span className="muted small">{it.loot ? QUALITY[q] : info.slot ? info.slot[0].toUpperCase() + info.slot.slice(1) : "Item"}</span></span></span>
          <button className="ghost small" onClick={() => showItem(null)} aria-label="Close">✕</button>
        </div>
        <p className="item-card-detail">{info.detail}</p>
        {ctx.account.role === "dm" && <PaintIcon name={it.name} detail={info.detail ?? ""} />}
        {!it.loot && <p className="small"><a href={rulesLink(it.name.replace(/\s*\(.*\)$/, ""))} onClick={() => showItem(null)}>📖 Look it up in the rules</a></p>}
        {info.price ? <p className="small muted">{it.loot ? `Worth ${formatMoney(info.price)} · sells for ${formatMoney(Math.floor(info.price / 4))}` : `Costs ${formatMoney(info.price)} in shops · sells for ${formatMoney(Math.floor(info.price / 4))}`}</p> : null}
      </div>
    </div>
  );
}

/** The item in a weapon slot (a looted one if it's worn there), for its attack line. Null for claws. */
export function slotItem(c: import("@azeroth/rules").Character, data: import("@azeroth/rules").GameData, slot?: string): ItemLike | null {
  if (!slot) return null;
  const worn = wornGearOf(c, slot);
  if (worn) return worn;
  const id = (c.equipment as Record<string, unknown>)[slot];
  if (typeof id !== "string") return null;
  const w = data.items.weapons.find((x) => x.id === id);
  if (w) return { name: w.name, ref: `weapon:${w.id}` };
  const wand = data.items.wands.find((x) => x.id === id);
  return wand ? { name: wand.name, ref: `wand:${wand.id}` } : null;
}
const wornGearOf = (c: import("@azeroth/rules").Character, slot: string): ItemLike | null => {
  try { return wornGear(c).find((g) => g.slot === slot)?.item ?? null; } catch { return null; }
};

/** The pieces a character has on (armor, shield, weapons, wand), as items to click. */
export function eqItems(data: import("@azeroth/rules").GameData, eq: import("@azeroth/rules").Character["equipment"]): ItemLike[] {
  const out: ItemLike[] = [];
  const a = data.items.armor.find((x) => x.id === eq.armor);
  if (a) out.push({ name: a.name, ref: `armor:${a.id}` });
  if (eq.shield) out.push({ name: "Shield", ref: "armor:shield" });
  for (const slot of ["mainHand", "offHand", "ranged"] as const) {
    const w = data.items.weapons.find((x) => x.id === eq[slot]);
    const wand = data.items.wands.find((x) => x.id === eq[slot]);
    if (w) out.push({ name: w.name, ref: `weapon:${w.id}` });
    else if (wand) out.push({ name: wand.name, ref: `wand:${wand.id}` });
  }
  return out;
}

/** Everything a character has on: base armor and weapons, then worn loot in the gear slots. */
export function equippedItems(data: import("@azeroth/rules").GameData, c: import("@azeroth/rules").Character): ItemLike[] {
  let worn: ItemLike[] = [];
  try { worn = wornGear(c).map((g) => g.item); } catch { /* none */ }
  const base = eqItems(data, c.equipment).filter((b) => !worn.some((w) => w.ref === b.ref || w.name === b.name));
  return [...base, ...worn];
}

/** DM: paint an icon for an item that doesn't have its own (or repaint one), with the OpenAI key on the laptop. */
export function PaintIcon({ name, detail }: { name: string; detail: string }) {
  const [state, setState] = useState<"" | "busy" | "done" | string>("");
  if (hasOwnIcon(name) && state !== "done") return null;
  return (
    <p className="small row wrap">
      <button className="small" disabled={state === "busy"} onClick={async () => {
        setState("busy");
        try { await call("/art/item", "POST", { name, detail }); setState("done"); } catch (e) { setState((e as Error).message); }
      }}>{state === "busy" ? "Painting… (about 15 seconds)" : "🎨 Paint an icon for it"}</button>
      {state === "done" ? <span className="muted">Painted: every {name} now shows it.</span> : state && state !== "busy" ? <span className="error">{state}</span> : <span className="muted">About a cent, on your OpenAI key.</span>}
    </p>
  );
}
