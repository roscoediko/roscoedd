// The Inventory tab (Chapter 6): coins, the bag bar (backpack + four bag slots), the slot grid you can drag items
// around in, what you're wearing, and the shop.

import { call } from "./api";
import { ItemIcon } from "./ItemIcon";
import { useEffect, useRef, useState } from "react";
import {
  backpackSlots, warePrice, wareLock, factionScore, factionDiscount, factionTrades, standingOf, RENOWN_FACTIONS,
  packContents, BAG_SLOTS, HOLDS_TEXT, WORN_SLOTS, DURABLE_SLOTS, durOf, repairBill, canRepairFree, arrange, bagDef, bagSummary, formatMoney, itemInfo, lookup, recipeForItem, shardLimit, shopItems, wornGear,
  type Character, type InventoryItem,
} from "@azeroth/rules";
import { ItemLink, ItemInfoButton, PaintIcon } from "./ItemInfo";
import type { Ctx } from "./App";

export function InventoryTab({ ctx, c }: { ctx: Ctx; c: Character }) {
  const act = (a: Record<string, unknown>) => ctx.act(c.id, a).then((err) => !err);
  const [open, setOpen] = useState<string | null>(null);
  const [group, setGroup] = useState("Food and drink");
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});
  const d = ctx.data;
  const dm = ctx.account.role === "dm";
  // Shops open to this player (the DM sees every shop, open or not).
  const shops = ctx.shops.filter((s) => dm || s.openFor);
  const [shopId, setShopId] = useState<string | null>(null);
  const here = shops.find((s) => s.id === shopId) ?? shops.find((s) => s.openFor) ?? shops[0];
  const shop = here?.wares ?? [];
  const groups = [...new Set(shop.map((s) => s.group))];
  const shopOpen = shops.length > 0;
  const eq = c.equipment;
  const wName = (id?: string) => d.items.weapons.find((w) => w.id === id)?.name;
  // The worn item itself (a broken one still shows, just without its bonuses).
  const mItem = (slot: string) => (eq.worn as Record<string, InventoryItem | undefined> | undefined)?.[slot];
  const bill = repairBill(c, d);
  const durKey = (slot: string) => (slot === "offHand" && eq.shield ? "shield" : slot);
  const durable = new Set<string>(DURABLE_SLOTS);
  const slots: { slot: string; label: string; name?: string; ref?: string; item?: InventoryItem }[] = [
    { slot: "armor", label: "Armor", name: d.items.armor.find((a) => a.id === eq.armor)?.name, ref: eq.armor && `armor:${eq.armor}`, item: mItem("armor") },
    { slot: "mainHand", label: "Main hand", name: wName(eq.mainHand), ref: eq.mainHand && `weapon:${eq.mainHand}`, item: mItem("mainHand") },
    { slot: "offHand", label: "Off hand", name: eq.shield ? "Shield" : wName(eq.offHand), ref: eq.shield ? "armor:shield" : eq.offHand && `weapon:${eq.offHand}`, item: eq.shield ? mItem("shield") : mItem("offHand") },
    { slot: "ranged", label: "Ranged", name: wName(eq.ranged) ?? d.items.wands.find((w) => w.id === eq.ranged)?.name, ref: eq.ranged && (wName(eq.ranged) ? `weapon:${eq.ranged}` : `wand:${eq.ranged}`), item: mItem("ranged") },
    ...WORN_SLOTS.map((w) => ({ slot: w.id as string, label: w.label, name: eq.worn?.[w.id]?.name, item: eq.worn?.[w.id] })),
  ];
  const [showAll, setShowAll] = useState(false);
  const shown = slots.filter((s, i) => i < 4 || s.name || showAll);
  const list = shop.filter((s) => (search ? s.name.toLowerCase().includes(search.toLowerCase()) : s.group === (groups.includes(group) ? group : groups[0])));

  return (
    <div className="stack">
      <Coins money={c.money} closed={!shops.some((s) => s.openFor)} />
      <BagBar ctx={ctx} c={c} act={act} shopOpen={shopOpen} />
      <SlotGrid ctx={ctx} c={c} act={act} shopOpen={shopOpen} />

      <section className="card">
        <h3>Equipped</h3>
        <ul className="bags">
          {shown.map((s) => (
            <li key={s.slot} className="row between wrap">
              <span className="label">{s.label}</span>
              {s.name ? (
                <>
                  <ItemIcon item={s.item ?? { name: s.name, ref: s.ref }} size={32} />
                  <button className={`link name grow q-${s.item?.loot?.quality ?? "common"}`} onClick={() => setOpen(open === s.slot ? null : s.slot)}>{s.item?.name ?? s.name}</button>
                  {ctx.settings.durability !== false && durable.has(durKey(s.slot)) && <Pips n={durOf(c, durKey(s.slot))} />}
                  {dm && ctx.settings.durability !== false && durable.has(durKey(s.slot)) && durOf(c, durKey(s.slot)) > 0 && (
                    <button className="ghost small" title="Wear this piece down a pip (acid, fire, a trap...)" onClick={() => act({ type: "wearGear", slot: durKey(s.slot) })}>−1 pip</button>
                  )}
                  <button className="ghost small" onClick={() => act({ type: "unequip", slot: s.slot === "offHand" && eq.shield ? "shield" : s.slot })}>Take off</button>
                  {open === s.slot && <p className="rule small full">{itemInfo(d, s.item ?? { name: s.name, ref: s.ref }).detail}</p>}
                </>
              ) : <span className="muted grow">Empty</span>}
            </li>
          ))}
        </ul>
        <button className="ghost small" onClick={() => setShowAll(!showAll)}>{showAll ? "Hide empty slots" : "Show all slots (head, rings, trinkets…)"}</button>
        {ctx.settings.durability !== false && bill.slots.length > 0 && (
          <div className="repair-box">
            <p className="small">
              <strong>🔧 Needs repair:</strong> {bill.slots.map((x) => `${x.name} (${x.dur}/5${x.dur === 0 ? ", broken" : ""})`).join(", ")}.
              {bill.slots.some((x) => x.dur === 0) && <span className="warn-text"> Broken gear gives no bonuses: −1 AC for armor, −1 to attack for a weapon.</span>}
            </p>
            <div className="row wrap">
              <button className="primary small" disabled={c.money < bill.total || (!shopOpen && !dm)} title={!shopOpen ? "An armorer, weaponsmith or general store has to be open" : ""}
                onClick={() => act({ type: "repair" })}>Repair everything ({formatMoney(bill.total)})</button>
              {bill.slots.some((x) => canRepairFree(c, d, x.slot)) && <button className="small" onClick={() => act({ type: "repair", free: true })}>Repair it yourself (free)</button>}
              {c.inventory.some((i) => i.name === "Field Repair Bot") && <button className="small" disabled={!!c.state.used["field-repair-bot"]} title="Once per long rest: everyone's gear within 10 ft"
                onClick={() => call(`/characters/${c.id}/repair-bot`, "POST", {}).catch((e) => alert((e as Error).message))}>⚙ Field Repair Bot (whole party)</button>}
              {!shopOpen && !dm && <span className="muted small">Repairs need an armorer, weaponsmith or general store open.</span>}
            </div>
          </div>
        )}
      </section>

      {shopOpen && here ? (
        <section className="card">
          <div className="row between wrap">
            <h3>🛒 {here.name} {dm && !here.openFor && <span className="muted small">(closed to players)</span>}</h3>
            {shops.length > 1 && (
              <select value={here.id} onChange={(e) => { setShopId(e.target.value); setSearch(""); }} aria-label="Shop">
                {shops.map((s) => <option key={s.id} value={s.id}>{s.name}{dm && !s.openFor ? " (closed)" : ""}</option>)}
              </select>
            )}
          </div>
          {here.description && <p className="muted small">{here.description}</p>}
          {here.faction && (() => {
            const f = RENOWN_FACTIONS.find((x) => x.id === here.faction);
            const score = factionScore(c, d, here.faction);
            const off = factionDiscount(score);
            return <p className="small faction-note">{f?.name} merchant: you're <strong>{standingOf(score)}</strong> ({score}){off ? `, ${off}% off everything here` : factionTrades(score) ? "; Honored gets 10% off" : ": they won't trade with you"}.</p>;
          })()}
          {!shop.length && <p className="muted">Nothing for sale right now.</p>}
          <div className="row wrap">
            <select value={groups.includes(group) ? group : groups[0]} onChange={(e) => { setGroup(e.target.value); setSearch(""); }}>{groups.map((g) => <option key={g}>{g}</option>)}</select>
            <input className="grow" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search everything" aria-label="Search the shop" />
          </div>
          <table className="shop">
            <thead>
              <tr><th>Item</th><th className="hide-narrow">Details</th><th className="num-col">Price</th><th className="num-col">Qty</th><th /></tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.ref}>
                  <td>
                    <span className="row shop-item"><ItemLink item={{ name: s.name, ref: s.ref, ...(s.loot ? { loot: s.loot } : {}) }} icon={32} /></span>
                    {s.loot && <div className="small muted show-narrow">{s.detail}</div>}
                  </td>
                  <td className="muted small hide-narrow">{s.detail}</td>
                  <td className="num-col price">
                    {warePrice(c, d, here, s) !== s.price && <s className="muted small">{formatMoney(s.price)}</s>} {formatMoney(warePrice(c, d, here, s))}
                    {s.stock != null && <div className={`small ${s.stock ? "muted" : "warn-text"}`}>{s.stock ? `${s.stock} left` : "Sold out"}</div>}
                    {s.standing && <div className="small"><span className="tag">{s.standing}</span></div>}
                  </td>
                  <td className="num-col">
{/^(rep|ride|mount):/.test(s.ref) ? <span className="muted small">1</span> : <input className="num tiny" type="number" min={1} max={99} value={qty[s.ref] ?? 1} onChange={(e) => setQty({ ...qty, [s.ref]: Math.max(1, Number(e.target.value) || 1) })} aria-label={`How many ${s.name}`} />}
                  </td>
                  <td className="num-col">
                    {wareLock(c, d, here, s.ref) ? <span className="small warn-text ware-lock">{wareLock(c, d, here, s.ref)}</span> : (
                      <button className="small" disabled={c.money < warePrice(c, d, here, s) * (/^(rep|ride|mount):/.test(s.ref) ? 1 : qty[s.ref] ?? 1) || s.stock === 0} onClick={() => act({ type: "buy", ref: s.ref, qty: qty[s.ref] ?? 1, shopId: here.id })}>Buy</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="card"><p className="muted">No shop is open. Your DM opens one when you walk into a merchant's.</p></section>
      )}
    </div>
  );
}

/** Gold, silver and copper, WoW style. */
function Coins({ money, closed }: { money: number; closed: boolean }) {
  const g = Math.floor(money / 10000), s = Math.floor((money % 10000) / 100), cp = money % 100;
  return (
    <section className="card row between wrap coins-card">
      <div className="coins" aria-label={`Money: ${formatMoney(money)}`}>
        <span className="coin gold">{g}<i>g</i></span>
        <span className="coin silver">{s}<i>s</i></span>
        <span className="coin copper">{cp}<i>c</i></span>
      </div>
      {closed && <span className="muted small">The shop is closed (no merchant here).</span>}
    </section>
  );
}

type Act = (a: Record<string, unknown>) => Promise<boolean>;

/** The backpack and the four bag slots: put bags on, take them off, buy one. */
function BagBar({ ctx, c, act, shopOpen }: { ctx: Ctx; c: Character; act: Act; shopOpen: boolean }) {
  const d = ctx.data;
  const a = arrange(c, d);
  const bags = Array.from({ length: BAG_SLOTS }, (_, i) => c.equipment.bags?.[i] ?? null);
  const loose = c.inventory.filter((i) => bagDef(d, i));
  // Bags for sale in the shops open to you, at those shops' prices.
  const sellers = ctx.shops.filter((s) => s.openFor || ctx.account.role === "dm");
  // The first open shop that will sell it to this hero (faction shops refuse below Neutral), at their price there.
  const wareOf = (ref: string) => sellers.flatMap((s) => s.wares.filter((w) => w.ref === ref && w.stock !== 0 && !wareLock(c, d, s, ref)).map((w) => ({ w: { ...w, price: warePrice(c, d, s, w) }, shop: s })))[0];
  const forSale = (d.items.bags ?? []).filter((b) => wareOf(`bag:${b.id}`));
  const [pick, setPick] = useState("");
  const priceOf = (ref: string) => wareOf(ref)?.w.price ?? 0;
  const free = bags.some((b) => !b);
  const warlock = c.classId === "warlock";
  return (
    <section className="card">
      <div className="row between wrap">
        <h3>Bags</h3>
        <span className={`tag ${a.overflow.length ? "warn" : ""}`}>{a.used} / {a.total} slots used</span>
      </div>
      <div className="bagbar">
        <div className="bagtile on" title={`Your backpack: ${backpackSlots(c)} slots`}>
          <strong>Backpack</strong>
          <span className="muted small">{backpackSlots(c)} slots{c.race === "goblin" ? " (your hobgoblin carries extra)" : ""}</span>
        </div>
        {bags.map((b, i) => {
          const def = b ? bagDef(d, b) : undefined;
          return b ? (
            <div key={i} className={`bagtile on q-${b.loot?.quality ?? "common"}`}>
              <strong><ItemLink item={b} /></strong>
              <span className="muted small">{def ? bagSummary(def) : "?"}</span>
              <button className="ghost small" onClick={() => act({ type: "unequipBag", slot: i })}>Take off</button>
            </div>
          ) : (
            <div key={i} className="bagtile empty"><span className="muted small">Empty bag slot</span></div>
          );
        })}
      </div>
      {warlock && <p className="small muted">Soul Shards: you can carry {shardLimit(c)}{shardLimit(c) === 5 ? " (a soul pouch or felcloth bag holds more)" : ""}.</p>}
      <div className="row wrap">
        {loose.map((b) => (
          <button key={b.uid} className="small" disabled={!free} title={free ? "" : "All four bag slots are full: take one off first"}
            onClick={() => act({ type: "equipBag", uid: b.uid })}>Put on {b.name}</button>
        ))}
        {forSale.length ? (
          <>
            <ItemInfoButton item={pick ? { name: forSale.find((b) => `bag:${b.id}` === pick)?.name ?? "Bag", ref: pick } : null} />
            <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Buy a bag">
              <option value="">Buy a bag…</option>
              {forSale.map((b) => (
                <option key={b.id} value={`bag:${b.id}`}>{b.name}: {bagSummary(b)} · {formatMoney(priceOf(`bag:${b.id}`))}</option>
              ))}
            </select>
            <button className="primary small" disabled={!pick || c.money < priceOf(pick)} onClick={() => act({ type: "buyBag", ref: pick, shopId: wareOf(pick)?.shop.id }).then((ok) => ok && setPick(""))}>
              {pick && c.money < priceOf(pick) ? "Not enough money" : free ? "Buy and put on" : "Buy"}
            </button>
          </>
        ) : <span className="muted small">Bags are sold in shops (general stores, tailors). Tailors make them too.</span>}
      </div>
    </section>
  );
}

const SHORT: Record<string, string> = { "Healing Potion": "Heal Pot", "Mana Potion": "Mana Pot" };
const short = (name: string) => Object.entries(SHORT).reduce((n, [a, b]) => n.replace(a, b), name);

/** The slot grid: tap an item for details, drag it (mouse, or press and hold on a phone) to another slot. */
function SlotGrid({ ctx, c, act, shopOpen }: { ctx: Ctx; c: Character; act: Act; shopOpen: boolean }) {
  const d = ctx.data;
  // A move shows at once; the server's copy replaces it when it arrives.
  const [local, setLocal] = useState<(string | null)[] | null>(null);
  useEffect(() => setLocal(null), [c.bagCells, c.inventory, c.equipment.bags]);
  const a = arrange(c, d, local ?? c.bagCells ?? []);
  const byUid = new Map(c.inventory.map((i) => [i.uid, i]));
  const [sel, setSel] = useState<{ cell: number | null; uid: string } | null>(null);
  const [moving, setMoving] = useState(false);
  const [drag, setDrag] = useState<{ from: number; x: number; y: number; over: number | null } | null>(null);
  const pend = useRef<{ from: number; x: number; y: number; touch: boolean; timer?: number; id: number } | null>(null);
  const dragging = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // While dragging with a finger, stop the page from scrolling.
    const stop = (e: TouchEvent) => { if (dragging.current) e.preventDefault(); };
    document.addEventListener("touchmove", stop, { passive: false });
    return () => document.removeEventListener("touchmove", stop);
  }, []);

  const move = async (from: number, to: number) => {
    if (from === to) return;
    const cells = [...a.cells];
    [cells[from], cells[to]] = [cells[to], cells[from]];
    setLocal(cells);
    const err = await ctx.act(c.id, { type: "moveCell", from, to });
    setError(err ?? "");
    if (err) setLocal(null);
  };
  const cellAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest("[data-cell]") as HTMLElement | null;
    return el ? Number(el.dataset.cell) : null;
  };
  const startDrag = (p: NonNullable<typeof pend.current>, x: number, y: number) => {
    dragging.current = true;
    setDrag({ from: p.from, x, y, over: p.from });
    navigator.vibrate?.(15);
  };
  const onDown = (e: React.PointerEvent, cell: number) => {
    if (!a.cells[cell] || e.button > 0) return;
    const touch = e.pointerType !== "mouse";
    pend.current = { from: cell, x: e.clientX, y: e.clientY, touch, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (touch) pend.current.timer = window.setTimeout(() => pend.current && startDrag(pend.current, pend.current.x, pend.current.y), 280);
  };
  const onMove = (e: React.PointerEvent) => {
    const p = pend.current;
    if (!p || e.pointerId !== p.id) return;
    if (!dragging.current) {
      const far = Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6;
      if (far && p.touch) { clearTimeout(p.timer); pend.current = null; return; } // a scroll, not a drag
      if (far) startDrag(p, e.clientX, e.clientY);
      return;
    }
    setDrag({ from: p.from, x: e.clientX, y: e.clientY, over: cellAt(e.clientX, e.clientY) });
  };
  const onUp = (e: React.PointerEvent, cell: number) => {
    const p = pend.current;
    pend.current = null;
    if (p?.timer) clearTimeout(p.timer);
    if (dragging.current) {
      dragging.current = false;
      const to = cellAt(e.clientX, e.clientY);
      setDrag(null);
      if (p && to != null) move(p.from, to);
      return;
    }
    tap(cell);
  };
  const cancel = () => { if (pend.current?.timer) clearTimeout(pend.current.timer); pend.current = null; dragging.current = false; setDrag(null); };
  const tap = (cell: number) => {
    if (moving && sel?.cell != null) { setMoving(false); move(sel.cell, cell); setSel(null); return; }
    const uid = a.cells[cell];
    setSel(uid && !(sel?.cell === cell) ? { cell, uid } : null);
    setMoving(false);
  };

  const selItem = sel ? byUid.get(sel.uid) : undefined;
  const dragItem = drag ? byUid.get(a.cells[drag.from] ?? "") : undefined;
  return (
    <section className="card">
      {a.containers.filter((k) => k.slots > 0).map((k) => (
        <div key={String(k.key)} className="container">
          <h4>{k.name} <span className="muted small">{k.slots} slots{k.holds ? ` · ${HOLDS_TEXT[k.holds]} only` : ""}</span></h4>
          <div className="slots">
            {Array.from({ length: k.slots }, (_, n) => {
              const cell = k.start + n;
              const uid = a.cells[cell];
              const it = uid ? byUid.get(uid) : undefined;
              const cls = ["slot", it ? `filled q-${it.loot?.quality ?? "common"}` : "", sel?.cell === cell ? "sel" : "", drag?.over === cell ? "over" : "", drag?.from === cell ? "lifted" : "", moving ? "target" : ""].join(" ");
              return (
                <div key={cell} data-cell={cell} className={cls} role="button" tabIndex={0} aria-label={it ? `${it.name}${a.counts[cell] > 1 ? `, ${a.counts[cell]}` : ""}` : "Empty slot"}
                  onPointerDown={(e) => onDown(e, cell)} onPointerMove={onMove} onContextMenu={(e) => e.preventDefault()} onPointerUp={(e) => onUp(e, cell)} onPointerCancel={cancel}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), tap(cell))}>
                  {it && <ItemIcon item={it} size={64} />}
                  {it && <span className="slot-label">{short(it.name)}</span>}
                  {it && a.counts[cell] > 1 && <span className="slot-qty">{a.counts[cell]}</span>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {moving && <p className="small">Tap the slot to move {selItem?.name} to. <button className="link" onClick={() => setMoving(false)}>Cancel</button></p>}
      {!c.inventory.length && <p className="muted small">Your bags are empty.</p>}
      {error && <p className="error small">{error}</p>}
      {a.overflow.length > 0 && (
        <div className="overflow">
          <h4>Doesn't fit</h4>
          <p className="small">Your bags are full. These are still yours, but you need room for them: drop or sell something, or get a bag.</p>
          <div className="row wrap">
            {a.overflow.map((o) => (
              <button key={o.item.uid} className={`small q-${o.item.loot?.quality ?? "common"}`} onClick={() => setSel({ cell: null, uid: o.item.uid })}>
                {o.item.name} ({o.cells} slot{o.cells > 1 ? "s" : ""})
              </button>
            ))}
          </div>
        </div>
      )}
      {selItem && <ItemPanel ctx={ctx} c={c} it={selItem} act={act} shopOpen={shopOpen} onMove={sel?.cell != null ? () => setMoving(true) : undefined} onClose={() => setSel(null)} />}
      <p className="muted small">Drag items to rearrange them (on a phone, press and hold first). Goods stack 20 to a slot; each piece of gear takes its own slot.</p>
      {drag && dragItem && (
        <div className={`slot drag-ghost filled q-${dragItem.loot?.quality ?? "common"}`} style={{ left: drag.x, top: drag.y }}>
          <ItemIcon item={dragItem} size={64} />
        </div>
      )}
    </section>
  );
}

/** What the tapped item is, and what you can do with it. */
function ItemPanel({ ctx, c, it, act, shopOpen, onMove, onClose }: { ctx: Ctx; c: Character; it: InventoryItem; act: Act; shopOpen: boolean; onMove?: () => void; onClose: () => void }) {
  const d = ctx.data;
  const info = itemInfo(d, it);
  const use = lookup(d, it.ref);
  const usable = use && ["potion-heal", "potion-mana", "bandage", "cooked"].includes(use.kind);
  const recipe = recipeForItem(c, d, it);
  const enchanter = (c.professions ?? []).some((p) => p.id === "enchanting");
  const canDisenchant = enchanter && !!it.loot?.slot && ["uncommon", "rare", "epic"].includes(it.loot.quality);
  const bag = bagDef(d, it);
  return (
    <div className="rule item-panel">
      <div className="row between">
        <span className="row"><ItemIcon item={it} size={40} /><strong className={`q-${it.loot?.quality ?? "common"}`}>{it.name}{it.qty > 1 ? ` ×${it.qty}` : ""}</strong></span>
        <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <p className="small">{info.detail}</p>
      {ctx.account.role === "dm" && <PaintIcon name={it.name} detail={info.detail ?? ""} />}
      <div className="row wrap">
        {usable && <button className="small primary" onClick={() => act({ type: "useItem", uid: it.uid })}>{use!.kind === "cooked" ? "Eat" : "Use"}</button>}
        {info.slot && <button className="small" onClick={() => act({ type: "equip", uid: it.uid })}>{info.slot === "gear" ? "Wear" : "Equip"}</button>}
        {info.slot === "weapon" && <button className="ghost small" onClick={() => act({ type: "equip", uid: it.uid, slot: "offHand" })}>Equip in off hand</button>}
        {bag && <button className="small" onClick={() => act({ type: "equipBag", uid: it.uid })}>Put on (bag slot)</button>}
        {recipe && <button className="small" title={`Learn ★ ${recipe.recipe.name} (${recipe.prof.name})`} onClick={() => act({ type: "learnRecipe", recipeId: recipe.recipe.id, uid: it.uid })}>Learn</button>}
        {onMove && <button className="ghost small" onClick={onMove}>Move</button>}
        {info.price != null && (() => {
          const buyer = ctx.shops.find((s) => (s.openFor || ctx.account.role === "dm") && (s.buysAll || s.wares.some((w) => w.ref === it.ref)));
          return buyer ? <button className="ghost small" onClick={() => act({ type: "sell", uid: it.uid, qty: 1, shopId: buyer.id })}>Sell 1 to {buyer.name} for {formatMoney(Math.floor(info.price! / 4))}</button> : null;
        })()}
        {canDisenchant && <button className="ghost small" onClick={() => confirm(`Destroy ${it.name} for enchanting materials?`) && act({ type: "disenchant", uid: it.uid })}>Disenchant</button>}
        {packContents(it.name) && <button className="small" onClick={() => act({ type: "unpack", uid: it.uid })} title={packContents(it.name)!.map(([q, n]) => (q > 1 ? `${q} ${n}` : n)).join(", ")}>Unpack</button>}
        <button className="ghost small" onClick={() => confirm(`Drop one ${it.name}?`) && act({ type: "discard", uid: it.uid, qty: 1 })}>Drop 1</button>
        {it.qty > 1 && <button className="ghost small" onClick={() => confirm(`Drop all ${it.qty} ${it.name}?`) && act({ type: "discard", uid: it.uid, qty: it.qty })}>Drop all</button>}
      </div>
      <p className="muted small">Merchants buy at a quarter of the listed price.</p>
    </div>
  );
}

/** Durability pips: five dots, yellow when low, red when broken. */
function Pips({ n }: { n: number }) {
  return (
    <span className={`pips ${n === 0 ? "broken" : n <= 2 ? "low" : ""}`} title={n === 0 ? "Broken: no bonuses until repaired" : `Durability ${n}/5`} aria-label={`Durability ${n} of 5`}>
      {[0, 1, 2, 3, 4].map((i) => <span key={i} className={i < n ? "pip on" : "pip"} />)}
    </span>
  );
}
