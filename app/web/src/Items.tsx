import { useState } from "react";
import { catalog, newUid, type InventoryItem } from "@azeroth/rules";
import { ItemLink, ItemInfoButton } from "./ItemInfo";
import type { Ctx } from "./App";

/** Gold, silver and copper boxes. Whatever you type is tidied up: 110 copper becomes 1 silver 10 copper. */
export function Coins({ value, onChange }: { value: number; onChange: (copper: number) => void }) {
  const g = Math.floor(value / 10000), s = Math.floor((value % 10000) / 100), c = value % 100;
  const update = (ng: number, ns: number, nc: number) => onChange(Math.max(0, ng * 10000 + ns * 100 + nc));
  const box = (label: string, v: number, f: (n: number) => void, cls: string) => (
    <label className={`coin ${cls}`}>{label}
      <input type="number" min={0} inputMode="numeric" value={v} onChange={(e) => f(Math.max(0, Math.trunc(Number(e.target.value) || 0)))} />
    </label>
  );
  return (
    <div className="row wrap coins">
      {box("Gold", g, (n) => update(n, s, c), "gold")}
      {box("Silver", s, (n) => update(g, n, c), "silver")}
      {box("Copper", c, (n) => update(g, s, n), "copper")}
    </div>
  );
}

/** The DM's item list: change quantities, remove, add from the rules (food, drink, potions...) or by name. */
export function ItemEditor({ ctx, items, onChange }: { ctx: Ctx; items: InventoryItem[]; onChange: (v: InventoryItem[]) => void }) {
  const all = catalog(ctx.data);
  const [ref, setRef] = useState(all[0]?.ref ?? "");
  const [custom, setCustom] = useState("");
  const [qty, setQty] = useState(1);
  const add = (name: string, r?: string) => {
    const existing = items.find((i) => (r ? i.ref === r : i.name.toLowerCase() === name.toLowerCase()));
    if (existing) onChange(items.map((i) => (i === existing ? { ...i, qty: i.qty + qty } : i)));
    else onChange([...items, { uid: newUid(), name, qty, ref: r }]);
  };
  const groups: [string, string][] = [["food", "Food"], ["drink", "Drink"], ["cooked", "Cooked food (Well Fed)"], ["potion-heal", "Healing potions"], ["potion-mana", "Mana potions"], ["bandage", "Bandages"]];
  return (
    <div className="stack">
      <ul className="bags">
        {items.map((i) => (
          <li key={i.uid} className="row between">
            <span className="grow"><ItemLink item={i} icon={24} /></span>
            <button className="ghost small" onClick={() => onChange(items.map((x) => (x === i ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))}>−</button>
            <span>{i.qty}</span>
            <button className="ghost small" onClick={() => onChange(items.map((x) => (x === i ? { ...x, qty: x.qty + 1 } : x)))}>+</button>
            <button className="ghost small" onClick={() => onChange(items.filter((x) => x !== i))}>Remove</button>
          </li>
        ))}
        {!items.length && <li className="muted">No items.</li>}
      </ul>
      <div className="row wrap">
        <select value={ref} onChange={(e) => setRef(e.target.value)} className="grow">
          {groups.map(([k, label]) => (
            <optgroup key={k} label={label}>
              {all.filter((x) => x.kind === k).map((x) => <option key={x.ref} value={x.ref}>{x.name}</option>)}
            </optgroup>
          ))}
        </select>
        <ItemInfoButton item={all.find((a) => a.ref === ref)} />
        <input type="number" className="num tiny" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} aria-label="Quantity" />
        <button onClick={() => { const x = all.find((a) => a.ref === ref); if (x) add(x.name, x.ref); }}>Add</button>
      </div>
      <div className="row wrap">
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Other item (rope, a quest letter...)" className="grow" />
        <button disabled={!custom.trim()} onClick={() => { add(custom.trim()); setCustom(""); }}>Add</button>
      </div>
    </div>
  );
}
