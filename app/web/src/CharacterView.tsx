import { useState } from "react";
import { CONDITIONS, conditionInfo, derive, formatMoney, lookup, supportOf, tierFor, type Character, type KnownAbility, type Sheet } from "@azeroth/rules";
import { call } from "./api";
import type { Ctx } from "./App";
import { Bar } from "./CharacterList";
import { LogPanel } from "./LogPanel";
import { Text } from "./Text";
import { Talents, talentSummary } from "./Talents";
import { TargetPicker } from "./Target";

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
/** "1d8 + 3 slashing" -> "1d8 + 3". */
const dmgExpr = (damage: string) => damage.replace(/[a-z]+$/i, "").trim().replace(/\s+/g, " ");
/** An ability's dice as a roll: "1d4 per Combo Point" uses your current Combo Points. */
function abilityDice(dice: string, combo: number): string {
  const m = dice.match(/(\d*)d(\d+)(\s*[+-]\s*\d+)?/);
  if (!m) return "1d20";
  const n = Number(m[1] || 1) * (/per Combo Point/i.test(dice) ? Math.max(1, combo) : 1);
  return `${n}d${m[2]}${m[3] ?? ""}`;
}
const NAMES = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" } as const;

export function CharacterView({ ctx, c, tab }: { ctx: Ctx; c: Character; tab: string }) {
  const sheet = derive(c, ctx.data);
  const cls = ctx.data.classes[c.classId];
  const race = ctx.data.races.find((r) => r.id === c.race);
  const unspent = Math.max(0, c.level - 1 - Object.values(c.talents ?? {}).reduce((a, b) => a + b, 0));
  const tabs = [["combat", "Combat"], ["abilities", cls.id === "priest" ? "Spells" : "Techniques"], ["talents", unspent ? `Talents (${unspent})` : "Talents"], ["sheet", "Sheet"], ["features", "Features"]];
  return (
    <div className="stack">
      <div className="row between wrap">
        <div>
          <h2>{c.name}</h2>
          <div className="muted">Level {c.level} {race?.name} {cls.name}{talentSummary(ctx, c) ? ` · ${talentSummary(ctx, c)}` : ""}</div>
        </div>
        <a className="button ghost" href={`#/c/${c.id}/edit`}>Edit</a>
      </div>
      <nav className="tabs">
        {tabs.map(([id, label]) => <a key={id} href={`#/c/${c.id}/${id}`} className={tab === id ? "on" : ""}>{label}</a>)}
      </nav>
      {tab === "combat" && <Combat ctx={ctx} c={c} sheet={sheet} />}
      {tab === "abilities" && <AbilityList ctx={ctx} c={c} sheet={sheet} />}
      {tab === "talents" && <Talents ctx={ctx} c={c} />}
      {tab === "sheet" && <SheetTab ctx={ctx} c={c} sheet={sheet} />}
      {tab === "features" && <Features c={c} ctx={ctx} />}
    </div>
  );
}

function useAct(ctx: Ctx, c: Character) {
  const [error, setError] = useState("");
  const act = async (a: Record<string, unknown>) => {
    const err = await ctx.act(c.id, a);
    setError(err ?? "");
    return !err;
  };
  return { error, act, clear: () => setError("") };
}

// ----------------------------------------------------------------- combat

/** Roll initiative through the dice window, then join the fight (and the DM's turn order). */
export function rollInitiative(ctx: Ctx, c: Character, sheet: Sheet, act: (a: Record<string, unknown>) => Promise<boolean>) {
  ctx.roll({ title: "Initiative", dice: `1d20 + ${sheet.initiative}`, who: c.name, onResult: (total) => act({ type: "startCombat", initiative: total }) });
}

function Combat({ ctx, c, sheet }: { ctx: Ctx; c: Character; sheet: Sheet }) {
  const { error, act } = useAct(ctx, c);
  const [amount, setAmount] = useState("");
  const [target, setTarget] = useState(c.state.comboTarget || "");
  const [openTracker, setOpenTracker] = useState<string | null>(null);
  const [openEffect, setOpenEffect] = useState<string | null>(null);
  const s = c.state;
  const n = Number(amount) || 0;
  const eco = s.economy ?? { action: false, bonus: false, reaction: false };
  const enc = ctx.encounter;
  const now = enc?.active ? enc.entries[enc.turn] : undefined;
  const myTurn = now?.characterId === c.id;
  const inOrder = enc?.active && enc.entries.some((x) => x.characterId === c.id);
  const nextUp = enc?.active && enc.entries.length ? enc.entries[(enc.turn + 1) % enc.entries.length] : undefined;

  const effects = [
    ...s.buffs.map((b) => ({ key: `b-${b.id}`, name: b.name, text: `${b.text}${b.from ? ` (from ${b.from})` : ""}`, kind: "buff", tick: b.effects?.tick, ticks: b.effects?.ticksLeft, id: b.id,
      remove: () => act({ type: "removeBuff", buffId: b.id }) })),
    ...s.conditions.map((id) => ({ key: `c-${id}`, name: conditionInfo(id)?.name ?? id, text: conditionInfo(id)?.text ?? "", kind: "condition", tick: undefined, ticks: undefined, id,
      remove: () => act({ type: "condition", condition: id }) })),
  ];

  return (
    <div className="stack">
      <section className="card sticky-bar">
        {enc?.active && inOrder && (
          <div className={`turn-banner ${myTurn ? "mine" : ""}`}>
            {myTurn ? "Your turn!" : `${now?.name}'s turn`}<span className="muted small"> · Round {enc.round}{!myTurn && nextUp ? ` · next: ${nextUp.characterId === c.id ? "you" : nextUp.name}` : ""}</span>
          </div>
        )}
        <Bar value={s.hp} max={sheet.hpMax} kind="hp" temp={s.tempHp}
          label={`${s.hp} / ${sheet.hpMax} HP${s.tempHp ? ` + ${s.tempHp} temp` : ""}${s.hp > 0 && s.hp <= sheet.hpMax / 2 ? " · Bloodied" : ""}`} />
        <div className="row">
          <div className="grow">
            <Bar value={s.resource} max={sheet.resource.max} kind={`${sheet.resource.kind} slim`} label={`${s.resource} / ${sheet.resource.max} ${sheet.resource.name}`} />
          </div>
          {sheet.resource.kind === "energy" && (
            <span className="pips" title={s.comboTarget ? `Combo Points on ${s.comboTarget}` : "Combo Points"}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= s.comboPoints ? "on" : ""} />)}</span>
          )}
        </div>
        <div className="row wrap between">
          {s.inCombat ? (
            <span className="economy">
              {(["action", "bonus", "reaction"] as const).map((k) => (
                <button key={k} className={`eco ${eco[k] ? "used" : ""}`} title="Tap to mark used or free" onClick={() => act({ type: "economy", slot: k })}>
                  {k === "action" ? "Action" : k === "bonus" ? "Bonus" : "Reaction"}
                </button>
              ))}
            </span>
          ) : <span className="muted small">Not in combat</span>}
          {!s.inCombat
            ? <button className="primary" onClick={() => rollInitiative(ctx, c, sheet, act)}>Roll initiative</button>
            : <button className={myTurn || !inOrder ? "primary" : ""} onClick={() => act({ type: "endTurn" })}>End turn</button>}
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {s.hp === 0 && (
        <section className="card death">
          <strong>Death saves</strong> ✓ {s.deathSaves.successes} ✗ {s.deathSaves.failures}
          <button onClick={() => ctx.roll({ title: "Death save", dice: "1d20", who: c.name, onResult: (_t, nat) => act({ type: "deathSave", d20: nat[0] }) })}>Roll death save</button>
        </section>
      )}

      {effects.length > 0 && (
        <section className="card effects">
          <div className="chips">
            {effects.map((e) => (
              <button key={e.key} className={`chip effect-chip ${e.kind}`} onClick={() => setOpenEffect(openEffect === e.key ? null : e.key)}>
                {e.name}{e.ticks ? ` (${e.ticks})` : ""}
              </button>
            ))}
          </div>
          {effects.filter((e) => e.key === openEffect).map((e) => (
            <div key={e.key} className="rule small">
              <p>{e.text}</p>
              <div className="row">
                {e.tick && (
                  <button onClick={() => ctx.roll({ title: `${e.name} tick`, dice: e.tick!, who: c.name, onResult: (total) => act({ type: "tickBuff", buffId: e.id, amount: total }) })}>
                    Roll {e.name} ({e.tick})
                  </button>
                )}
                <button className="ghost small" onClick={e.remove}>End it</button>
              </div>
            </div>
          ))}
          {s.buffs.some((b) => b.effects?.tick) && !openEffect && <p className="muted small">Tap a heal-over-time to roll it at the start of your turn.</p>}
        </section>
      )}

      <section className="card">
        <div className="row wrap">
          <input className="num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="Amount" />
          <button className="danger" disabled={!n} onClick={() => act({ type: "damage", amount: n }).then(() => setAmount(""))}>Damage</button>
          <button className="good" disabled={!n} onClick={() => act({ type: "heal", amount: n }).then(() => setAmount(""))}>Heal</button>
          <button disabled={!n} onClick={() => act({ type: "tempHp", amount: n }).then(() => setAmount(""))}>Temp HP</button>
        </div>
        <div className="row wrap small">
          <span>AC <strong>{sheet.ac}</strong></span>
          <span>Init <strong>{fmt(sheet.initiative)}</strong></span>
          <span>{cls(c)} DC <strong>{sheet.dc}</strong></span>
          {sheet.resource.kind === "mana" && <span className="muted">Regen +{Math.max(1, sheet.mods.spi) + s.buffs.reduce((t, b) => t + (b.effects?.spiritRegen ?? 0), 0)}{s.manaSpentThisTurn ? " (halved: Mana spent)" : ""}</span>}
        </div>
        {sheet.stances.length > 0 && (
          <div className="chips">
            {sheet.stances.map((st) => (
              <button key={st.id} className={s.stance === st.id ? "chip on" : "chip"} title={st.text} onClick={() => act({ type: "changeStance", stanceId: st.id })}>{st.name}</button>
            ))}
          </div>
        )}
        {sheet.resource.kind === "energy" && (
          <div className="row wrap">
            <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target (who you're attacking)" className="grow" aria-label="Combo target" />
            <button className="ghost small" onClick={() => act({ type: "combo", amount: 1, target })}>+1 CP</button>
            <button className="ghost small" onClick={() => act({ type: "combo", amount: -5, target: s.comboTarget })}>Clear</button>
          </div>
        )}
        {sheet.resource.kind !== "energy" && (
          <div className="row small">
            <span className="muted grow">{sheet.resource.kind === "rage" ? "Rage comes from initiative, weapon hits and damage you take in combat." : ""}</span>
            <button className="ghost small" onClick={() => act({ type: "gainResource", amount: 1 })}>+1 {sheet.resource.name}</button>
            <button className="ghost small" onClick={() => act({ type: "gainResource", amount: -1 })}>−1</button>
          </div>
        )}
      </section>

      {sheet.attacks.length > 0 && (
        <section className="card">
          <h3>Weapon attacks</h3>
          {sheet.attacks.map((w, i) => (
            <div key={i} className="row wrap attack">
              <span className="grow"><strong>{w.name}</strong> <span className="muted small">{fmt(w.bonus)} · {w.damage}</span></span>
              <button className="ghost small" onClick={() => ctx.roll({ title: `${w.name} attack`, dice: `1d20 + ${w.bonus}`, who: c.name })}>To hit</button>
              <button className="ghost small" onClick={() => ctx.roll({ title: `${w.name} damage`, dice: dmgExpr(w.damage), who: c.name })}>Damage</button>
              <button className="good small" onClick={() => {
                if (!s.inCombat && sheet.resource.kind === "rage" && confirm("You haven't rolled initiative: Rage from this hit would be lost. Roll initiative first?")) return rollInitiative(ctx, c, sheet, act);
                act({ type: "attack", weapon: w.name, hit: true });
              }}>Hit</button>
              <button className="small" onClick={() => act({ type: "attack", weapon: w.name, hit: false })}>Miss</button>
            </div>
          ))}
        </section>
      )}

      <AbilityList ctx={ctx} c={c} sheet={sheet} compact target={target} />

      {sheet.trackers.length > 0 && (
        <details className="card fold" open>
          <summary>Limited features</summary>
          <div className="trackers">
            {sheet.trackers.map((t) => {
              const left = t.max - (s.used[t.id] ?? 0);
              const texts = ctx.data.classes[c.classId].features
                .filter((f) => t.featureId && (f.id === t.featureId || f.id === `improved-${t.featureId}`) && f.levels[0] <= c.level);
              return (
                <div key={t.id}>
                  <div className="tracker">
                    <button className="link name" onClick={() => setOpenTracker(openTracker === t.id ? null : t.id)}>
                      {t.name} <span className="muted small">{left}/{t.max} · {t.reset} rest</span>
                    </button>
                    {!t.abilities && <button className="small" disabled={left <= 0} onClick={() =>
                      t.id === "grit"
                        ? ctx.roll({ title: "Grit", dice: `${c.level >= 11 ? 2 : 1}d10 + ${c.level}`, who: c.name, onResult: (total) => act({ type: "useTracker", trackerId: t.id, total }) })
                        : act({ type: "useTracker", trackerId: t.id })}>Use</button>}
                  </div>
                  {openTracker === t.id && (
                    <div className="rule">{texts.map((f) => <div key={f.id}><strong>{f.name}.</strong> <Text text={f.text} /></div>)}</div>
                  )}
                </div>
              );
            })}
          </div>
        </details>
      )}

      <Bags ctx={ctx} c={c} act={act} />

      <details className="card fold">
        <summary>Rest</summary>
        <ShortRest ctx={ctx} c={c} sheet={sheet} onRest={(o) => act({ type: "shortRest", ...o })} />
        <div className="row wrap">
          <button onClick={() => confirm("Take a long rest? Everything is restored.") && act({ type: "longRest" })}>Long rest (8 hours)</button>
          {s.inCombat && <button className="ghost" onClick={() => act({ type: "endCombat" })}>End combat</button>}
        </div>
      </details>

      <details className="card fold">
        <summary>Conditions</summary>
        <div className="chips">
          {CONDITIONS.filter((x) => !x.classes || x.classes.includes(c.classId)).map((x) => (
            <button key={x.id} className={s.conditions.includes(x.id) ? "chip on" : "chip"} onClick={() => act({ type: "condition", condition: x.id })}>{x.name}</button>
          ))}
        </div>
        {s.conditions.map((id) => {
          const info = conditionInfo(id);
          return info ? <p key={id} className="small"><strong>{info.name}.</strong> {info.text}</p> : null;
        })}
      </details>

      {ctx.account.role === "dm" && <DmBuff act={act} />}

      <LogPanel ctx={ctx} who={c.name} />
    </div>
  );
}

const cls = (c: Character) => (c.classId === "priest" ? "Spell" : "Save");

function ShortRest({ ctx, c, sheet, onRest }: {
  ctx: Ctx; c: Character; sheet: Sheet;
  onRest: (o: { hitDice: number; drank: boolean; food?: string; drink?: string }) => void;
}) {
  const left = sheet.hitDiceMax - c.state.hitDiceSpent;
  const [dice, setDice] = useState(0);
  const kinds = c.inventory.map((i) => ({ item: i, info: lookup(ctx.data, i.ref) }));
  const foods = kinds.filter((k) => k.info?.kind === "food" || k.info?.kind === "cooked");
  const drinks = kinds.filter((k) => k.info?.kind === "drink");
  const myTier = tierFor(c.level);
  // Don't eat by default at full HP: food is only worth it when you're hurt (or for Well Fed).
  const [food, setFood] = useState(c.state.hp < sheet.hpMax ? foods[0]?.item.uid ?? "" : "");
  const [drink, setDrink] = useState(
    (drinks.find((d) => (d.info?.tier ?? 1) >= myTier) ?? drinks[0])?.item.uid ?? "",
  );
  const [drank, setDrank] = useState(false);
  const TIER = ["", "I", "II", "III"];
  return (
    <div className="stack-sm">
      <h4>Short rest (10 minutes)</h4>
      <div className="fields">
        <label>Spend Hit Dice (d{sheet.hitDie} {fmt(sheet.mods.sta)} each, {left} left)
          <input type="number" className="num" min={0} max={left} value={dice} onChange={(e) => setDice(Math.max(0, Math.min(left, Number(e.target.value))))} />
        </label>
        <label>Eat
          <select value={food} onChange={(e) => setFood(e.target.value)}>
            <option value="">Nothing</option>
            {foods.map((f) => <option key={f.item.uid} value={f.item.uid}>{f.item.name} ×{f.item.qty}{f.info?.kind === "cooked" ? " (Well Fed)" : ""}</option>)}
          </select>
        </label>
        <label>Drink
          <select value={drink} onChange={(e) => setDrink(e.target.value)}>
            <option value="">Nothing</option>
            {drinks.map((d) => <option key={d.item.uid} value={d.item.uid}>{d.item.name} ×{d.item.qty} (Tier {TIER[d.info?.tier ?? 1]})</option>)}
          </select>
        </label>
      </div>
      {food && <p className="muted small">{foods.find((f) => f.item.uid === food)?.info?.detail}</p>}
      {sheet.resource.kind === "mana" && (
        <p className="muted small">
          A drink of Tier {TIER[myTier]} or higher refills your Mana; anything less (or nothing) restores half.
          {!drinks.length && (
            <label className="check"><input type="checkbox" checked={drank} onChange={(e) => setDrank(e.target.checked)} /> I had a drink of my tier (not in my bags)</label>
          )}
        </p>
      )}
      <button className="primary" onClick={() => onRest({ hitDice: dice, drank, food: food || undefined, drink: drink || undefined })}>Rest</button>
    </div>
  );
}

/** Consumables in the bags: potions, bandages and cooked food can be used here; food and drink go in the rest panel. */
function Bags({ ctx, c, act }: { ctx: Ctx; c: Character; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  if (!c.inventory.length) return null;
  return (
    <details className="card fold">
      <summary>Bags <span className="muted small">{formatMoney(c.money)}</span></summary>
      <ul className="bags">
        {c.inventory.map((i) => {
          const info = lookup(ctx.data, i.ref);
          const usable = info && ["potion-heal", "potion-mana", "bandage", "cooked"].includes(info.kind);
          const potionBlocked = info?.kind.startsWith("potion") && c.state.inCombat && c.state.potionUsed;
          return (
            <li key={i.uid} className="row between">
              <span className="grow">{i.name} <span className="muted small">×{i.qty}</span>{info && <span className="muted small"> · {info.detail}</span>}</span>
              {usable && <button disabled={potionBlocked} onClick={() => act({ type: "useItem", uid: i.uid })}>{potionBlocked ? "1 per combat" : info!.kind === "cooked" ? "Eat" : "Use"}</button>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function DmBuff({ act }: { act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  return (
    <details className="card fold">
      <summary>DM: add a buff</summary>
      <div className="fields">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Power Word: Fortitude" /></label>
        <label>What it does<input value={text} onChange={(e) => setText(e.target.value)} placeholder="+HP, 1 hour" /></label>
      </div>
      <button disabled={!name.trim()} onClick={() => act({ type: "addBuff", name, text }).then((ok) => ok && (setName(""), setText("")))}>Add buff</button>
    </details>
  );
}

// ----------------------------------------------------------------- abilities

function AbilityList({ ctx, c, sheet, compact, target }: { ctx: Ctx; c: Character; sheet: Sheet; compact?: boolean; target?: string }) {
  const { error, act } = useAct(ctx, c);
  const [open, setOpen] = useState<string | null>(null);
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState("");
  const [picking, setPicking] = useState<KnownAbility | null>(null);
  const list = sheet.abilities
    .filter((k) => !filter || k.ability.name.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => (a.ability.level ?? 0) - (b.ability.level ?? 0) || a.ability.name.localeCompare(b.ability.name));

  const status = (k: KnownAbility): string | null => {
    const a = k.ability;
    if (c.state.cooldowns[a.id]) return "Cooldown";
    const limit = a.sharedLimit ?? (a.perRest ? a.id : null);
    if (limit) {
      const max = a.sharedLimit ? sheet.trackers.find((t) => t.id === a.sharedLimit)?.max ?? 1 : k.maxUses ?? 1;
      if ((c.state.used[limit] ?? 0) >= max) return "Used";
    }
    if (c.state.inCombat && /only once per combat/i.test(a.text) && c.state.combatUses?.[a.id]) return "Used";
    if ((k.cost ?? 0) > c.state.resource) return `Need ${k.cost}`;
    if (a.type === "Finisher" && c.state.comboPoints < 1) return "No CP";
    return null;
  };

  /** Spend the cost, then (for heals and buffs) land it on the chosen characters. */
  const cast = async (k: KnownAbility, targets: string[], hit?: boolean) => {
    const a = k.ability;
    const ok = await act({ type: "useAbility", abilityId: a.id, extra: extra[a.id] ?? 0, target, hit });
    const sup = supportOf(a);
    if (!ok || !sup) return;
    const send = (amount?: number) =>
      call(`/characters/${c.id}/support`, "POST", {
        targets, kind: sup.kind, name: a.name, amount, text: a.text.replace(/\*/g, ""), buffId: a.id, effects: sup.effects?.(k.rank, k.dice),
      }).catch(() => {});
    if (sup.kind === "buff") send();
    else if (k.dice && /\dd\d/.test(k.dice)) ctx.roll({ title: a.name, dice: abilityDice(k.dice, c.state.comboPoints), who: c.name, onResult: (total) => send(total) });
  };
  const use = (k: KnownAbility, hit?: boolean) => {
    const a = k.ability;
    const rageUse = sheet.resource.kind === "rage" && !c.state.inCombat && (k.attack || (k.cost ?? 0) > 0 || sheet.talentEffects.rageGain[a.id]);
    if (rageUse && confirm("You haven't rolled initiative: Rage you gain or spend now won't count in the fight. Roll initiative first?"))
      return rollInitiative(ctx, c, sheet, act);
    const sup = supportOf(a);
    if (sup && sup.targets !== "self") return setPicking(k);
    if (sup?.targets === "self") return cast(k, [c.id], hit);
    act({ type: "useAbility", abilityId: a.id, extra: extra[a.id] ?? 0, hit, target });
  };

  return (
    <section className="card">
      {picking && (
        <TargetPicker title={picking.ability.name} many={supportOf(picking.ability)?.targets === "many"} selfId={c.id}
          onClose={() => setPicking(null)} onPick={(ids) => { const k = picking; setPicking(null); cast(k, ids); }} />
      )}
      <div className="row between">
        <h3>{c.classId === "priest" ? "Spells" : "Techniques"}</h3>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search" className="search" aria-label="Search abilities" />
      </div>
      <ul className="abilities">
        {list.map((k) => {
          const a = k.ability;
          const st = status(k);
          return (
            <li key={a.id} className={st ? "dim" : ""}>
              <div className="row between">
                <button className="link name" onClick={() => setOpen(open === a.id ? null : a.id)}>
                  {a.name}
                  {!compact && a.level ? <span className="muted small"> · lvl {a.level}</span> : null}
                </button>
                <span className="meta small">
                  {k.dice && !/\dd\d/.test(k.dice) && <span className="tag">{k.dice}</span>}
                  {k.dice && /\dd\d/.test(k.dice) && (
                    <button className="tag roll" title="Roll it" onClick={() => ctx.roll({ title: a.name, dice: abilityDice(k.dice!, c.state.comboPoints), who: c.name })}>🎲 {k.dice}</button>
                  )}
                  {k.cost != null && k.cost > 0 && <span className={`tag ${sheet.resource.kind}`}>{k.cost}{a.cost?.more ? "+" : ""} {sheet.resource.name}</span>}
                  {a.action && <span className="muted">{a.action}</span>}
                  {a.cooldown && <span className="muted">CD</span>}
                  {a.perRest && <span className="muted">1/{a.perRest} rest</span>}
                </span>
                {a.cost?.more && (
                  <input className="num tiny" type="number" min={0} value={extra[a.id] ?? 0} onChange={(e) => setExtra({ ...extra, [a.id]: Number(e.target.value) })} aria-label="Extra Rage" title="Extra Rage" />
                )}
                {k.attack && !st ? (
                  <span className="row">
                    <button className="good" onClick={() => use(k, true)}>Hit</button>
                    <button onClick={() => use(k, false)}>Miss</button>
                  </span>
                ) : (
                  <button disabled={!!st} onClick={() => use(k)}>{st ?? (supportOf(a) && supportOf(a)!.targets !== "self" ? "Cast on…" : "Use")}</button>
                )}
              </div>
              {open === a.id && (
                <div className="rule">
                  <p className="muted small">{a.meta.join(" · ")}{k.rank > 1 ? ` · Rank ${["I", "II", "III"][k.rank - 1]}` : ""}</p>
                  <Text text={a.text} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ----------------------------------------------------------------- sheet

function SheetTab({ ctx, c, sheet }: { ctx: Ctx; c: Character; sheet: Sheet }) {
  const [notes, setNotes] = useState(c.notes);
  const [saved, setSaved] = useState(true);
  const saveNotes = async () => {
    await call(`/characters/${c.id}`, "PUT", { ...c, notes });
    setSaved(true);
  };
  const bg = ctx.data.backgrounds.find((b) => b.id === c.background);
  return (
    <div className="stack">
      <section className="card">
        <div className="scores">
          {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((id) => (
            <div key={id} className="score">
              <span className="muted small">{NAMES[id]}</span>
              <strong>{fmt(sheet.mods[id])}</strong>
              <span>{sheet.scores[id]}</span>
            </div>
          ))}
        </div>
        <div className="row wrap small">
          <span>Proficiency <strong>{fmt(sheet.proficiencyBonus)}</strong></span>
          <span>HP <strong>{sheet.hpMax}</strong></span>
          <span>{sheet.resource.name} <strong>{sheet.resource.max}</strong></span>
          <span>{c.classId === "priest" ? "Spell attack" : "Technique"} <strong>{fmt(sheet.spellAttack)}</strong>, DC <strong>{sheet.dc}</strong></span>
        </div>
      </section>

      <section className="card">
        <h3>Armor Class {sheet.ac}</h3>
        <p className="small">{sheet.acParts.map((p) => `${p.label} ${p.value >= 0 && p !== sheet.acParts[0] ? "+" : ""}${p.value}`).join(" · ")}</p>
        {sheet.talentEffects.acVsMelee > 0 && <p className="small muted">+{sheet.talentEffects.acVsMelee} more against melee attacks (Deflection).</p>}
      </section>

      {sheet.attacks.length > 0 && (
        <section className="card">
          <h3>Attacks</h3>
          <table>
            <tbody>
              {sheet.attacks.map((a, i) => (
                <tr key={i}>
                  <td>{a.name}</td>
                  <td><button className="ghost" onClick={() => ctx.roll({ title: `${a.name} attack`, dice: `1d20 + ${a.bonus}`, who: c.name })}>{fmt(a.bonus)}</button></td>
                  <td><button className="ghost" onClick={() => ctx.roll({ title: `${a.name} damage`, dice: dmgExpr(a.damage), who: c.name })}>{a.damage}</button></td>
                  <td className="muted small">{a.properties.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="card cols">
        <div>
          <h3>Saving throws</h3>
          <ul className="plain">
            {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((id) => (
              <li key={id}>
                <button className="link" onClick={() => ctx.roll({ title: `${NAMES[id]} save`, dice: `1d20 + ${sheet.saves[id].bonus}`, who: c.name })}>
                  {sheet.saves[id].proficient ? "●" : "○"} {NAMES[id]} {fmt(sheet.saves[id].bonus)}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Skills</h3>
          <ul className="plain">
            {sheet.skills.map((s) => (
              <li key={s.name}>
                <button className="link" onClick={() => ctx.roll({ title: `${s.name} check`, dice: `1d20 + ${s.bonus}`, who: c.name })}>
                  {s.expertise ? "◆" : s.proficient ? "●" : "○"} {s.name} {fmt(s.bonus)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card">
        <h3>Coins and items</h3>
        <p><strong>{formatMoney(c.money ?? 0)}</strong></p>
        {c.inventory.length > 0
          ? <ul className="plain small">{c.inventory.map((i) => <li key={i.uid}>{i.name}{i.qty > 1 ? ` ×${i.qty}` : ""}</li>)}</ul>
          : <p className="muted small">No items yet.</p>}
      </section>

      {bg && (
        <section className="card">
          <h3>{bg.name}</h3>
          <p className="small">{bg.feature ? <><strong>{bg.feature.name}.</strong> {bg.feature.text}</> : bg.description}</p>
        </section>
      )}

      <section className="card">
        <h3>Notes</h3>
        <textarea rows={6} value={notes} onChange={(e) => { setNotes(e.target.value); setSaved(false); }} />
        <button disabled={saved} onClick={saveNotes}>{saved ? "Saved" : "Save notes"}</button>
      </section>
    </div>
  );
}

function Features({ c, ctx }: { c: Character; ctx: Ctx }) {
  const cls = ctx.data.classes[c.classId];
  const race = ctx.data.races.find((r) => r.id === c.race);
  return (
    <div className="stack">
      <section className="card">
        <h3>{cls.name} features</h3>
        {cls.features.filter((f) => f.levels[0] <= c.level).map((f) => (
          <details key={f.id}>
            <summary>{f.name} <span className="muted small">level {f.levels.filter((l) => l <= c.level).join(", ")}</span></summary>
            <Text text={f.text} />
          </details>
        ))}
        <h4 className="muted">Coming up</h4>
        {cls.features.filter((f) => f.levels[0] > c.level).slice(0, 4).map((f) => (
          <p key={f.id} className="muted small">Level {f.levels[0]}: {f.name}</p>
        ))}
      </section>
      {race && (
        <section className="card">
          <h3>{race.name} traits</h3>
          {race.traits.map((t) => (
            <details key={t.name}><summary>{t.name}</summary><Text text={t.text} /></details>
          ))}
        </section>
      )}
    </div>
  );
}
