// The short rest window: drink, eat and spend Hit Dice in one go, each rolled here or with your own dice.

import { useState } from "react";
import { lookup, roll, tierFor, type Character, type Sheet } from "@azeroth/rules";
import { ItemInfoButton } from "./ItemInfo";
import type { Ctx } from "./App";

const TIER = ["", "I", "II", "III"];

/** Digital roll, or type what your dice showed (the modifier is added for you, like everywhere else). */
function DiceField({ dice, value, onChange }: { dice: string; value: number | null; onChange: (n: number | null) => void }) {
  const [manual, setManual] = useState("");
  const mod = (dice.replace(/\s+/g, "").match(/[+-]\d+(?!d)(?=$|[+-])/g) ?? []).reduce((t, x) => t + Number(x), 0);
  return (
    <div className="row wrap">
      <span className="muted small">{dice}</span>
      <button className="small" onClick={() => onChange(roll(dice).total)}>Roll</button>
      <input className="num" inputMode="numeric" value={manual} placeholder="my dice" aria-label={`Your roll for ${dice}`}
        onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setManual(v); onChange(v ? Number(v) + mod : null); }} />
      {value != null && <strong className="big">= {value}</strong>}
    </div>
  );
}

export function ShortRestDialog({ ctx, c, sheet, alreadyRested, onClose }: {
  ctx: Ctx; c: Character; sheet: Sheet; alreadyRested?: boolean; onClose: () => void;
}) {
  const act = (a: Record<string, unknown>) => ctx.act(c.id, a).then((err) => !err);
  const items = c.inventory.map((item) => ({ item, info: lookup(ctx.data, item.ref) }));
  const foods = items.filter((x) => x.info?.kind === "food" || x.info?.kind === "cooked");
  const drinks = items.filter((x) => x.info?.kind === "drink");
  const myTier = tierFor(c.level);
  const mana = sheet.resource.kind === "mana";
  const left = sheet.hitDiceMax - c.state.hitDiceSpent;
  const [drink, setDrink] = useState((drinks.find((d) => (d.info?.tier ?? 1) >= myTier) ?? drinks[0])?.item.uid ?? "");
  const [food, setFood] = useState(c.state.hp < sheet.hpMax ? foods[0]?.item.uid ?? "" : "");
  const [foodHp, setFoodHp] = useState<number | null>(null);
  const [dice, setDice] = useState(0);
  const [hdHp, setHdHp] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const foodItem = foods.find((f) => f.item.uid === food);
  const foodDice = foodItem
    ? ctx.data.items.food.find((f) => `food:${f.id}` === foodItem.item.ref)?.extraHp ?? ctx.data.items.food.find((f) => f.tier === (foodItem.info?.tier ?? 1))?.extraHp ?? "2d6"
    : "";
  const sta = sheet.mods.sta;
  const hdDice = dice ? `${dice}d${sheet.hitDie}${sta ? ` ${sta > 0 ? "+" : "-"} ${Math.abs(sta * dice)}` : ""}` : "";

  const finish = async () => {
    setBusy(true);
    if (!alreadyRested) await act({ type: "shortRest", drink: mana ? drink || undefined : undefined });
    if (food) await act({ type: "eat", uid: food, ...(foodHp != null ? { total: foodHp } : {}) });
    if (dice > 0) await act({ type: "spendHitDice", count: dice, ...(hdHp != null ? { total: Math.max(0, hdHp) } : {}) });
    setBusy(false);
    onClose();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog" role="dialog" aria-label="Short rest" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>{alreadyRested ? "The party rests (10 minutes)" : "Short rest (10 minutes)"}</h3>
          <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <p className="muted small">HP {c.state.hp} / {sheet.hpMax}{mana ? ` · Mana ${c.state.resource} / ${sheet.resource.max}` : ""}</p>

        {mana && !alreadyRested && (
          <label>Drink
            <select value={drink} onChange={(e) => setDrink(e.target.value)}>
              <option value="">Nothing (half Mana)</option>
              {drinks.map((d) => <option key={d.item.uid} value={d.item.uid}>{d.item.name} ×{d.item.qty} (Tier {TIER[d.info?.tier ?? 1]}{(d.info?.tier ?? 1) >= myTier ? ": full Mana" : ": half"})</option>)}
            </select>
              <ItemInfoButton item={drinks.find((x) => x.item.uid === drink)?.item} />
          </label>
        )}

        <label>Eat
          <select value={food} onChange={(e) => { setFood(e.target.value); setFoodHp(null); }}>
            <option value="">Nothing</option>
            {foods.map((f) => <option key={f.item.uid} value={f.item.uid}>{f.item.name} ×{f.item.qty}{f.info?.kind === "cooked" ? " (Well Fed)" : ""}</option>)}
          </select>
              <ItemInfoButton item={foods.find((x) => x.item.uid === food)?.item} />
        </label>
        {food && <DiceField dice={foodDice} value={foodHp} onChange={setFoodHp} />}
        {!foods.length && <p className="muted small">No food in your bags (buy some on the Inventory tab).</p>}

        <label>Spend Hit Dice ({left} left, d{sheet.hitDie} each)
          <div className="row">
            <button className="ghost small" onClick={() => { setDice(Math.max(0, dice - 1)); setHdHp(null); }}>−</button>
            <strong>{dice}</strong>
            <button className="ghost small" onClick={() => { setDice(Math.min(left, dice + 1)); setHdHp(null); }}>+</button>
          </div>
        </label>
        {dice > 0 && <DiceField dice={hdDice} value={hdHp} onChange={setHdHp} />}

        <p className="muted small">Anything you don't roll here, the app rolls for you.</p>
        <button className="primary" disabled={busy} onClick={finish}>Finish the rest</button>
      </div>
    </div>
  );
}
