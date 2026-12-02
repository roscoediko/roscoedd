// The Inventory tab: coins, what you're wearing, your bags (tap for details), and the shop.

import { useState } from "react";
import { formatMoney, itemInfo, lookup, shopItems, type Character } from "@azeroth/rules";
import type { Ctx } from "./App";

export function InventoryTab({ ctx, c }: { ctx: Ctx; c: Character }) {
  const act = (a: Record<string, unknown>) => ctx.act(c.id, a).then((err) => !err);
  const [open, setOpen] = useState<string | null>(null);
  const [group, setGroup] = useState("Food and drink");
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});
  const d = ctx.data;
  const dm = ctx.account.role === "dm";
  const shop = shopItems(d);
  const groups = [...new Set(shop.map((s) => s.group))];
  const shopOpen = ctx.settings.shopOpen || dm;
  const eq = c.equipment;
  const wName = (id?: string) => d.items.weapons.find((w) => w.id === id)?.name;
  const slots: { slot: string; label: string; name?: string; ref?: string }[] = [
    { slot: "armor", label: "Armor", name: d.items.armor.find((a) => a.id === eq.armor)?.name, ref: eq.armor && `armor:${eq.armor}` },
    { slot: "mainHand", label: "Main hand", name: wName(eq.mainHand), ref: eq.mainHand && `weapon:${eq.mainHand}` },
    { slot: "offHand", label: "Off hand", name: eq.shield ? "Shield" : wName(eq.offHand), ref: eq.shield ? "armor:shield" : eq.offHand && `weapon:${eq.offHand}` },
    { slot: "ranged", label: "Ranged", name: wName(eq.ranged), ref: eq.ranged && `weapon:${eq.ranged}` },
  ];
  const list = shop.filter((s) => (search ? s.name.toLowerCase().includes(search.toLowerCase()) : s.group === group));

  return (
    <div className="stack">
      <section className="card row between wrap">
        <h3>Coins: {formatMoney(c.money)}</h3>
        {!ctx.settings.shopOpen && <span className="muted small">The shop is closed (no merchant here).</span>}
      </section>

      <section className="card">
        <h3>Equipped</h3>
        <ul className="bags">
          {slots.map((s) => (
            <li key={s.slot} className="row between wrap">
              <span className="label">{s.label}</span>
              {s.name ? (
                <>
                  <button className="link name grow" onClick={() => setOpen(open === s.slot ? null : s.slot)}>{s.name}</button>
                  <button className="ghost small" onClick={() => act({ type: "unequip", slot: s.slot === "offHand" && eq.shield ? "shield" : s.slot })}>Take off</button>
                  {open === s.slot && <p className="rule small full">{itemInfo(d, { name: s.name, ref: s.ref }).detail}</p>}
                </>
              ) : <span className="muted grow">Empty</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h3>Bags</h3>
        <ul className="bags">
          {c.inventory.map((i) => {
            const info = itemInfo(d, i);
            const use = lookup(d, i.ref);
            const usable = use && ["potion-heal", "potion-mana", "bandage", "cooked"].includes(use.kind);
            return (
              <li key={i.uid} className="row between wrap">
                <button className="link name grow" onClick={() => setOpen(open === i.uid ? null : i.uid)}>{i.name} <span className="muted small">×{i.qty}</span></button>
                {usable && <button className="small" onClick={() => act({ type: "useItem", uid: i.uid })}>{use!.kind === "cooked" ? "Eat" : "Use"}</button>}
                {info.slot && <button className="small" onClick={() => act({ type: "equip", uid: i.uid })}>Equip</button>}
                {open === i.uid && (
                  <div className="rule small full">
                    <p>{info.detail}</p>
                    <div className="row wrap">
                      {info.price != null && shopOpen && (
                        <button className="ghost small" onClick={() => act({ type: "sell", uid: i.uid, qty: 1 })}>Sell 1 for {formatMoney(Math.floor(info.price / 4))}</button>
                      )}
                      {info.slot === "weapon" && <button className="ghost small" onClick={() => act({ type: "equip", uid: i.uid, slot: "offHand" })}>Equip in off hand</button>}
                      <button className="ghost small" onClick={() => confirm(`Drop one ${i.name}?`) && act({ type: "discard", uid: i.uid, qty: 1 })}>Drop 1</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
          {!c.inventory.length && <li className="muted">Your bags are empty.</li>}
        </ul>
        <p className="muted small">Merchants buy at a quarter of the listed price.</p>
      </section>

      {shopOpen ? (
        <section className="card">
          <h3>Shop {dm && !ctx.settings.shopOpen && <span className="muted small">(closed to players)</span>}</h3>
          <div className="row wrap">
            <select value={group} onChange={(e) => { setGroup(e.target.value); setSearch(""); }}>{groups.map((g) => <option key={g}>{g}</option>)}</select>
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
                    <button className="link name" onClick={() => setOpen(open === s.ref ? null : s.ref)}>{s.name}</button>
                    {open === s.ref && <div className="muted small show-narrow">{s.detail}</div>}
                  </td>
                  <td className="muted small hide-narrow">{s.detail}</td>
                  <td className="num-col price">{formatMoney(s.price)}</td>
                  <td className="num-col">
                    <input className="num tiny" type="number" min={1} value={qty[s.ref] ?? 1} onChange={(e) => setQty({ ...qty, [s.ref]: Math.max(1, Number(e.target.value) || 1) })} aria-label={`How many ${s.name}`} />
                  </td>
                  <td className="num-col">
                    <button className="small" disabled={c.money < s.price * (qty[s.ref] ?? 1)} onClick={() => act({ type: "buy", ref: s.ref, qty: qty[s.ref] ?? 1 })}>Buy</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="card"><p className="muted">The shop is closed. Your DM opens it when you're near a merchant.</p></section>
      )}
    </div>
  );
}
