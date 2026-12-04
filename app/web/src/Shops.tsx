// The DM's shops: named merchants (a blacksmith, a general store, an alchemist) to open when the party walks in.
// Each starts from a template; the DM sets its prices, its stock and what it buys, and opens it for the party.

import { useEffect, useState } from "react";
import { formatMoney, RENOWN_FACTIONS, SHOP_TEMPLATES, shopItems, type ShopView } from "@azeroth/rules";
import { call, mediaUrl } from "./api";
import { ItemLink } from "./ItemInfo";
import type { Ctx } from "./App";
import type { Handout } from "./Handouts";

export function ShopsPage({ ctx }: { ctx: Ctx }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [kind, setKind] = useState("general");
  const [error, setError] = useState("");
  const [npcs, setNpcs] = useState<Handout[]>([]);
  useEffect(() => { call<{ handouts: Handout[] }>("/handouts").then((r) => setNpcs(r.handouts.filter((h) => h.kind === "npc"))).catch(() => {}); }, []);
  if (ctx.account.role !== "dm") return <p className="muted">The shops are run by the DM.</p>;
  const players = ctx.accounts.filter((a) => a.role === "player");
  const go = async (path: string, body: unknown, method = "POST") => {
    try { return await call<{ shop?: ShopView }>(path, method, body); } catch (e) { setError((e as Error).message); return null; }
  };
  const shop = ctx.shops.find((s) => s.id === editing);
  return (
    <div className="stack">
      <div className="row between wrap">
        <h2>🛒 Shops</h2>
        <span className="row wrap">
          <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind of shop">
            {SHOP_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button className="primary" onClick={async () => { const r = await go("/shops", { kind }); if (r?.shop) setEditing(r.shop.id); }}>+ New shop</button>
        </span>
      </div>
      <p className="muted small">Open a shop when the party walks in: players get a banner, and their Inventory tab shows that shop's wares. Close it when they leave. Players can only buy from open shops.</p>
      {error && <p className="error" onClick={() => setError("")}>{error}</p>}
      <div className="grid">
        {ctx.shops.map((s) => {
          const keeper = npcs.find((n) => n.id === s.keeper);
          const openTo = s.openFor === "all" ? "everyone" : Array.isArray(s.openFor) ? s.openFor.map((id) => ctx.accounts.find((a) => a.id === id)?.name ?? "?").join(", ") : null;
          return (
            <div key={s.id} className={`card shop-card ${s.openFor ? "open" : ""}`}>
              <div className="row">
                {keeper?.image ? <img className="npc-mini big" src={mediaUrl(keeper.image)} alt="" /> : <span className="shop-icon">🛒</span>}
                <div className="grow">
                  <strong>{s.name}</strong>
                  <div className="muted small">{SHOP_TEMPLATES.find((t) => t.id === s.kind)?.name} · {s.wares.length} items{keeper ? ` · ${keeper.title}` : ""}</div>
                </div>
              </div>
              <span className={`tag ${s.openFor ? "" : "muted"}`}>{openTo ? `Open for ${openTo}` : "Closed"}</span>
              <div className="row wrap">
                {s.openFor !== "all" && <button className="small primary" onClick={() => go(`/shops/${s.id}/open`, { to: "all" })}>Open</button>}
                {players.length > 0 && (
                  <select value="" onChange={(e) => e.target.value && go(`/shops/${s.id}/open`, { to: [e.target.value] })} aria-label="Open for one player">
                    <option value="">Open for…</option>
                    {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
                {s.openFor && <button className="small" onClick={() => go(`/shops/${s.id}/open`, { to: null })}>Close</button>}
                <button className="small ghost" onClick={() => setEditing(editing === s.id ? null : s.id)}>{editing === s.id ? "Done" : "Edit"}</button>
              </div>
            </div>
          );
        })}
      </div>
      {shop && <ShopEditor ctx={ctx} shop={shop} npcs={npcs} save={(b) => go("/shops", { id: shop.id, ...b })} onDelete={async () => {
        if (confirm(`Delete ${shop.name}?`) && await go(`/shops/${shop.id}`, undefined, "DELETE")) setEditing(null);
      }} />}
    </div>
  );
}

function ShopEditor({ ctx, shop, npcs, save, onDelete }: { ctx: Ctx; shop: ShopView; npcs: Handout[]; save: (b: Record<string, unknown>) => Promise<unknown>; onDelete: () => void }) {
  const [search, setSearch] = useState("");
  const [name, setName] = useState(shop.name);
  const [desc, setDesc] = useState(shop.description ?? "");
  useEffect(() => { setName(shop.name); setDesc(shop.description ?? ""); }, [shop.id]);
  // Riding, mounts and a quartermaster's rewards come with the shop's kind and faction: they aren't stock to edit.
  const fixed = (ref: string) => /^(rep|ride|mount):/.test(ref);
  const editable = shop.wares.filter((w) => !fixed(w.ref));
  const fixedWares = shop.wares.filter((w) => fixed(w.ref));
  const items = editable.map((w) => ({ ref: w.ref, price: w.price !== Math.max(1, Math.round((w.listPrice * shop.markup) / 100)) ? w.price : undefined, stock: w.stock }));
  const setItems = (next: typeof items) => save({ items: next });
  const catalog = shopItems(ctx.data).filter((s) => !shop.wares.some((w) => w.ref === s.ref) && search && s.name.toLowerCase().includes(search.toLowerCase())).slice(0, 12);
  return (
    <section className="card stack shop-editor">
      <div className="row between wrap"><h3>Edit {shop.name}</h3><button className="small danger" onClick={onDelete}>Delete shop</button></div>
      <div className="row wrap">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== shop.name && save({ name })} /></label>
        <label>Faction
          <select value={shop.faction ?? ""} onChange={(e) => save({ faction: e.target.value || null })} aria-label="Faction">
            <option value="">(none)</option>
            {RENOWN_FACTIONS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <label>Shopkeeper
          <select value={shop.keeper ?? ""} onChange={(e) => save({ keeper: e.target.value || null })}>
            <option value="">(none)</option>
            {npcs.map((n) => <option key={n.id} value={n.id}>{n.title}</option>)}
          </select>
        </label>
      </div>
      {shop.kind === "quartermaster" && !shop.faction && <p className="small warn-text">Pick the faction: its quartermaster's gear appears once you do.</p>}
      <p className="small muted">A faction's merchants give 10% off at Honored, 15% at Revered and 20% at Exalted, and won't trade with anyone below Neutral (Chapter 8).</p>
      <label>What players see<input value={desc} onChange={(e) => setDesc(e.target.value)} onBlur={() => desc !== (shop.description ?? "") && save({ description: desc })} placeholder="Smoke, sparks and the ring of hammers." /></label>
      <div className="row wrap">
        <label className="small">Prices: <strong>{shop.markup}%</strong> of list
          <input type="range" min={50} max={300} step={5} value={shop.markup} onChange={(e) => save({ markup: Number(e.target.value) })} aria-label="Markup" />
        </label>
        <label className="row small"><input type="checkbox" checked={shop.buysAll} onChange={(e) => save({ buysAll: e.target.checked })} /> Buys anything (at a quarter of its value)</label>
      </div>
      {fixedWares.length > 0 && (
        <details>
          <summary className="small">{shop.kind === "stable" ? "Riding and mounts" : "The quartermaster's rewards"} ({fixedWares.length}): set by the shop's kind{shop.faction ? " and faction" : ""}</summary>
          <ul className="small">{fixedWares.map((w) => <li key={w.ref}>{w.name} <span className="muted">· {w.group} · {formatMoney(w.price)}{w.standing ? ` · ${w.standing}` : ""}</span></li>)}</ul>
        </details>
      )}
      <div className="table-scroll">
      <table className="shop editor">
        <thead><tr><th>Item</th><th className="num-col list-col">List</th><th className="num-col">Price here</th><th className="num-col">Stock</th><th /></tr></thead>
        <tbody>
          {editable.map((w, i) => (
            <tr key={w.ref}>
              <td><ItemLink item={{ name: w.name, ref: w.ref }} icon={24} /> <span className="muted small">{w.group}</span></td>
              <td className="num-col muted list-col">{formatMoney(w.listPrice)}</td>
              <td className="num-col">
                <input className="num" type="number" min={1} placeholder={String(w.price)} value={items[i].price ?? ""} aria-label={`Price of ${w.name} in copper`}
                  onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, price: e.target.value === "" ? undefined : Number(e.target.value) } : x)))} title="In copper (100c = 1s); blank uses the shop's markup" />
              </td>
              <td className="num-col">
                <input className="num tiny" type="number" min={0} placeholder="∞" value={w.stock ?? ""} aria-label={`Stock of ${w.name}`}
                  onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, stock: e.target.value === "" ? undefined : Number(e.target.value) } : x)))} title="Blank: never runs out" />
              </td>
              <td><button className="ghost small" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label={`Remove ${w.name}`}>✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <div className="stack">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Add an item: search the catalog (torch, longsword, potion…)" aria-label="Add an item" />
        {catalog.map((s) => (
          <div key={s.ref} className="row between">
            <span><ItemLink item={{ name: s.name, ref: s.ref }} icon={24} /> <span className="muted small">{s.group} · {formatMoney(s.price)}</span></span>
            <button className="small" onClick={() => setItems([...items, { ref: s.ref, price: undefined, stock: undefined }])}>Add</button>
          </div>
        ))}
      </div>
    </section>
  );
}
