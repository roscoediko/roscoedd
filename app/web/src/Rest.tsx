// The Rest tab. A short rest is three steps you can do in any order: take the rest (features and Mana
// come back, with a drink), spend Hit Dice, and eat. A long rest restores everything.

import { useState } from "react";
import { lookup, tierFor, type Character, type Sheet } from "@azeroth/rules";
import { ItemInfoButton } from "./ItemInfo";
import type { Ctx } from "./App";
import { ShortRestDialog } from "./RestDialog";

const TIER = ["", "I", "II", "III"];
const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export function RestTab({ ctx, c, sheet }: { ctx: Ctx; c: Character; sheet: Sheet }) {
  const act = (a: Record<string, unknown>) => ctx.act(c.id, a).then((err) => !err);
  const items = c.inventory.map((item) => ({ item, info: lookup(ctx.data, item.ref) }));
  const foods = items.filter((x) => x.info?.kind === "food" || x.info?.kind === "cooked");
  const drinks = items.filter((x) => x.info?.kind === "drink");
  const myTier = tierFor(c.level);
  const left = sheet.hitDiceMax - c.state.hitDiceSpent;
  const [drink, setDrink] = useState((drinks.find((d) => (d.info?.tier ?? 1) >= myTier) ?? drinks[0])?.item.uid ?? "");
  const [drank, setDrank] = useState(false);
  const [dice, setDice] = useState(1);
  const [food, setFood] = useState(foods[0]?.item.uid ?? "");
  const [resting, setResting] = useState(false);
  const mana = sheet.resource.kind === "mana";
  const foodInfo = foods.find((f) => f.item.uid === food);
  const foodDice = foodInfo ? ctx.data.items.food.find((f) => `food:${f.id}` === foodInfo.item.ref)?.extraHp ?? ctx.data.items.food.find((f) => f.tier === (foodInfo.info?.tier ?? 1))?.extraHp : undefined;

  if (c.state.inCombat) return <section className="card"><p>You're in combat. Rest once the fight is over.</p></section>;

  return (
    <div className="stack">
      <section className="card">
        <h3>Short rest (10 minutes)</h3>
        <p className="small muted">Limited features that recover on a short rest come back{mana ? ", and Mana: all of it with a drink of your tier or higher, half without" : ""}.</p>
        {mana && (
          drinks.length ? (
            <label>Drink
              <select value={drink} onChange={(e) => setDrink(e.target.value)}>
                <option value="">Nothing (half Mana)</option>
                {drinks.map((d) => <option key={d.item.uid} value={d.item.uid}>{d.item.name} ×{d.item.qty} (Tier {TIER[d.info?.tier ?? 1]}{(d.info?.tier ?? 1) >= myTier ? ": full Mana" : ": too low, half Mana"})</option>)}
              </select>
              <ItemInfoButton item={drinks.find((x) => x.item.uid === drink)?.item} />
            </label>
          ) : (
            <label className="check"><input type="checkbox" checked={drank} onChange={(e) => setDrank(e.target.checked)} /> I had a Tier {TIER[myTier]} drink (not in my bags)</label>
          )
        )}
        <button className="primary" onClick={() => (drinks.length || !mana ? setResting(true) : act({ type: "shortRest", drank }).then(() => setResting(true)))}>Take a short rest</button>
        {resting && <ShortRestDialog ctx={ctx} c={c} sheet={sheet} alreadyRested={!drinks.length && mana} onClose={() => setResting(false)} />}
      </section>

      <section className="card">
        <h3>Spend Hit Dice <span className="muted small">{left} of {sheet.hitDiceMax} left · d{sheet.hitDie} {fmt(sheet.mods.sta)} each</span></h3>
        <div className="row">
          <button className="ghost small" onClick={() => setDice(Math.max(1, dice - 1))}>−</button>
          <strong>{dice}</strong>
          <button className="ghost small" onClick={() => setDice(Math.min(Math.max(1, left), dice + 1))}>+</button>
          <button disabled={!left} onClick={() => ctx.roll({
            title: `Hit Dice (${dice})`, dice: `${dice}d${sheet.hitDie}${sheet.mods.sta ? ` ${sheet.mods.sta > 0 ? "+" : "-"} ${Math.abs(sheet.mods.sta * dice)}` : ""}`, who: c.name,
            onResult: (total) => act({ type: "spendHitDice", count: dice, total: Math.max(0, total) }),
          })}>Roll and heal</button>
        </div>
        <p className="muted small">HP {c.state.hp} / {sheet.hpMax}. A long rest gives back half your Hit Dice.</p>
      </section>

      <section className="card">
        <h3>Eat</h3>
        {foods.length ? (
          <>
            <select value={food} onChange={(e) => setFood(e.target.value)}>
              {foods.map((f) => <option key={f.item.uid} value={f.item.uid}>{f.item.name} ×{f.item.qty}{f.info?.kind === "cooked" ? " (Well Fed)" : ""}</option>)}
            </select>
              <ItemInfoButton item={foods.find((x) => x.item.uid === food)?.item} />
            {foodInfo && <p className="muted small">{foodInfo.info?.detail}</p>}
            <button disabled={!foodDice} onClick={() => ctx.roll({ title: `Eat ${foodInfo!.item.name}`, dice: foodDice!, who: c.name, onResult: (total) => act({ type: "eat", uid: food, total }) })}>
              Eat and roll {foodDice}
            </button>
          </>
        ) : <p className="muted small">No food in your bags. Your DM can give you some.</p>}
      </section>

      <section className="card">
        <h3>Long rest (8 hours)</h3>
        <p className="small muted">All HP, all {sheet.resource.name}, half your Hit Dice, and every feature. Well Fed and short effects end.</p>
        <button onClick={() => confirm("Take a long rest?") && act({ type: "longRest" })}>Take a long rest</button>
      </section>
    </div>
  );
}
