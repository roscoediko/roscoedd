// The Inventory tab: coins, what you're wearing, your bags (tap for details), and the shop.

import { useState } from "react";
import { WORN_SLOTS, formatMoney, itemInfo, lookup, recipeForItem, shopItems, wornGear, type Character, type InventoryItem } from "@azeroth/rules";
import type { Ctx } from "./App";

export function InventoryTab({ ctx, c }: { ctx: Ctx; c: Character }) {
  const act = (a: Record<string, unknown>) => ctx.act(c.id, a).then((err) => !err);
  const [open, setOpen] = useState<string | null>(null);
  const [group, setGroup] = useState("Food and drink");
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});
  const enchanter = (c.professions ?? []).some((p) => p.id === "enchanting");
  const d = ctx.data;
  const dm = ctx.account.role === "dm";
  const shop = shopItems(d);
  const groups = [...new Set(shop.map((s) => s.group))];
  const shopOpen = ctx.settings.shopOpen || dm;
  const eq = c.equipment;
  const wName = (id?: string) => d.items.weapons.find((w) => w.id === id)?.name;
  const magic = new Map(wornGear(c).map((x) => [x.slot as string, x.item]));
  const mItem = (slot: string) => magic.get(slot);
  const slots: { slot: string; label: string; name?: string; ref?: string; item?: InventoryItem }[] = [
    { slot: "armor", label: "Armor", name: d.items.armor.find((a) => a.id === eq.armor)?.name, ref: eq.armor && `armor:${eq.armor}`, item: mItem("armor") },
    { slot: "mainHand", label: "Main hand", name: wName(eq.mainHand), ref: eq.mainHand && `weapon:${eq.mainHand}`, item: mItem("mainHand") },
    { slot: "offHand", label: "Off hand", name: eq.shield ? "Shield" : wName(eq.offHand), ref: eq.shield ? "armor:shield" : eq.offHand && `weapon:${eq.offHand}`, item: eq.shield ? mItem("shield") : mItem("offHand") },
    { slot: "ranged", label: "Ranged", name: wName(eq.ranged) ?? d.items.wands.find((w) => w.id === eq.ranged)?.name, ref: eq.ranged && `weapon:${eq.ranged}`, item: mItem("ranged") },
    ...WORN_SLOTS.map((w) => ({ slot: w.id as string, label: w.label, name: eq.worn?.[w.id]?.name, item: eq.worn?.[w.id] })),
  ];
  const [showAll, setShowAll] = useState(false);
  const shown = slots.filter((s, i) => i < 4 || s.name || showAll);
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
          {shown.map((s) => (
            <li key={s.slot} className="row between wrap">
              <span className="label">{s.label}</span>
              {s.name ? (
                <>
                  <button className={`link name grow q-${s.item?.loot?.quality ?? "common"}`} onClick={() => setOpen(open === s.slot ? null : s.slot)}>{s.item?.name ?? s.name}</button>
                  <button className="ghost small" onClick={() => act({ type: "unequip", slot: s.slot === "offHand" && eq.shield ? "shield" : s.slot })}>Take off</button>
                  {open === s.slot && <p className="rule small full">{itemInfo(d, s.item ?? { name: s.name, ref: s.ref }).detail}</p>}
                </>
              ) : <span className="muted grow">Empty</span>}
            </li>
          ))}
        </ul>
        <button className="ghost small" onClick={() => setShowAll(!showAll)}>{showAll ? "Hide empty slots" : "Show all slots (head, rings, trinkets…)"}</button>
      </section>

      <section className="card">
        <h3>Bags</h3>
        <ul className="bags">
          {c.inventory.map((i) => {
            const info = itemInfo(d, i);
            const use = lookup(d, i.ref);
            const usable = use && ["potion-heal", "potion-mana", "bandage", "cooked"].includes(use.kind);
            const recipe = recipeForItem(c, d, i);
            const canDisenchant = enchanter && !!i.loot?.slot && ["uncommon", "rare", "epic"].includes(i.loot.quality);
            return (
              <li key={i.uid} className="row between wrap">
                <button className={`link name grow q-${i.loot?.quality ?? "common"}`} onClick={() => setOpen(open === i.uid ? null : i.uid)}>{i.name} <span className="muted small">×{i.qty}</span></button>
                {usable && <button className="small" onClick={() => act({ type: "useItem", uid: i.uid })}>{use!.kind === "cooked" ? "Eat" : "Use"}</button>}
                {info.slot && <button className="small" onClick={() => act({ type: "equip", uid: i.uid })}>{info.slot === "gear" ? "Wear" : "Equip"}</button>}
                {recipe && <button className="small" title={`Learn ★ ${recipe.recipe.name} (${recipe.prof.name})`} onClick={() => act({ type: "learnRecipe", recipeId: recipe.recipe.id, uid: i.uid })}>Learn</button>}
                {open === i.uid && (
                  <div className="rule small full">
                    <p>{info.detail}</p>
                    <div className="row wrap">
                      {info.price != null && shopOpen && (
                        <button className="ghost small" onClick={() => act({ type: "sell", uid: i.uid, qty: 1 })}>Sell 1 for {formatMoney(Math.floor(info.price / 4))}</button>
                      )}
                      {info.slot === "weapon" && <button className="ghost small" onClick={() => act({ type: "equip", uid: i.uid, slot: "offHand" })}>Equip in off hand</button>}
                      {canDisenchant && <button className="ghost small" onClick={() => confirm(`Destroy ${i.name} for enchanting materials?`) && act({ type: "disenchant", uid: i.uid })}>Disenchant</button>}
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
