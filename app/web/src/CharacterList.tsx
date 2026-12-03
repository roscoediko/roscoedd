import { useState } from "react";
import { derive, type Character } from "@azeroth/rules";
import { call, mediaUrl } from "./api";
import type { Ctx } from "./App";
import { Tracker } from "./Tracker";
import { LogPanel } from "./LogPanel";

export function CharacterList({ ctx }: { ctx: Ctx }) {
  const { data, account, accounts, characters } = ctx;
  const dm = account.role === "dm";
  const owner = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";
  const mine = characters.filter((c) => c.owner === account.id);
  const others = dm ? characters.filter((c) => c.owner !== account.id) : [];
  const [selected, setSelected] = useState<string[]>([]);
  const [groupAmount, setGroupAmount] = useState("");
  const [error, setError] = useState("");

  const partyHp = async (ids: string[], kind: "damage" | "heal", amount: number) => {
    try {
      await call("/party/hp", "POST", { ids, kind, amount });
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const card = (c: Character) => {
    const s = derive(c, data);
    const race = data.races.find((r) => r.id === c.race)?.name;
    const isTurn = ctx.encounter?.active && ctx.encounter.entries[ctx.encounter.turn]?.characterId === c.id;
    return (
      <div key={c.id} className={`card char-card ${isTurn ? "their-turn" : ""} ${selected.includes(c.id) ? "selected" : ""}`}>
        <div className="row between">
          <a href={`#/c/${c.id}/combat`} className="char-link row">{c.portrait && <img className="portrait tiny" src={mediaUrl(c.portrait)} alt="" />}<strong>{c.name}</strong></a>
          <span className="row">
            {(c.pendingLevels ?? 0) > 0 && <span className="tag levelup">Level up!</span>}
            {c.state.inCombat && <span className="tag warn">{isTurn ? "Their turn" : "In combat"}</span>}
            {dm && (
              <label className="check small" title="Select for group damage or healing">
                <input type="checkbox" checked={selected.includes(c.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, c.id] : selected.filter((x) => x !== c.id))} />
              </label>
            )}
          </span>
        </div>
        <a href={`#/c/${c.id}/combat`} className="muted char-link">Level {c.level} {race} {data.classes[c.classId]?.name}{dm && c.owner !== account.id ? ` · ${owner(c.owner)}` : ""}</a>
        <Bar value={c.state.hp} max={s.hpMax} kind="hp" temp={c.state.tempHp} label={`${c.state.hp}${c.state.tempHp ? ` +${c.state.tempHp}` : ""} / ${s.hpMax} HP`} />
        <Bar value={c.state.resource} max={s.resource.max} kind={`${s.resource.kind} slim`} label={`${c.state.resource} / ${s.resource.max} ${s.resource.name}`} />
        <div className="muted small">AC {s.ac}{[...c.state.conditions, ...(c.state.buffs ?? []).map((b) => b.name)].map((x) => ` · ${x}`).join("")}</div>
        {dm && <QuickHp onApply={(kind, n) => partyHp([c.id], kind, n)} />}
      </div>
    );
  };

  const n = Number(groupAmount) || 0;
  return (
    <div className="stack">
      {ctx.encounter && (dm || ctx.encounter.active) && <Tracker ctx={ctx} />}
      {(!dm || mine.length > 0) && (
        <>
          <div className="row between">
            <h2>Your characters</h2>
            <a className="button primary" href="#/new">New character</a>
          </div>
          {mine.length ? <div className="grid">{mine.map(card)}</div> : <p className="muted">No characters yet. Make one to get started.</p>}
        </>
      )}
      {dm && (
        <>
          <div className="row between wrap">
            <h2>The party</h2>
            <span className="row wrap">
              <button onClick={() => confirm("Short rest for the whole party? Features and Mana come back (each character drinks from their bags); players spend Hit Dice and eat on their Rest tab.") && call("/party/rest", "POST", { kind: "short" })}>Short rest (everyone)</button>
              <button onClick={() => confirm("Long rest for the whole party?") && call("/party/rest", "POST", { kind: "long" })}>Long rest (everyone)</button>
              <button onClick={() => confirm(selected.length ? `Grant a level to the ${selected.length} ticked character(s)?` : "Grant a level to the whole party? Each player gets a Level up button to take it.") && call("/party/levelup", "POST", { ids: selected })}>{selected.length ? "Grant a level (ticked)" : "Grant a level (everyone)"}</button>
              <button title="Each character gets three crafting work sessions (Chapter 5)" onClick={() => confirm(selected.length ? `A day of downtime for the ${selected.length} ticked character(s)? Each gets 3 crafting work sessions.` : "A day of downtime for the whole party? Each character gets 3 crafting work sessions.") && call("/party/downtime", "POST", { ids: selected, days: 1 })}>{selected.length ? "Downtime day (ticked)" : "Downtime day (everyone)"}</button>
              <label className="check small"><input type="checkbox" checked={ctx.settings.shopOpen} onChange={(e) => call("/settings", "POST", { shopOpen: e.target.checked })} /> Shop open</label>
              {!mine.length && <a className="button ghost" href="#/new">New character</a>}
            </span>
            {characters.some((c) => c.state.buffs?.some((b) => b.source === "food")) && (
              <button onClick={() => confirm("End Well Fed (food buffs) for every character?") && call("/party/clear-food", "POST")}>End Well Fed for everyone</button>
            )}
          </div>
          {selected.length > 0 && (
            <div className="card row wrap group-bar">
              <span>{selected.length} selected</span>
              <input className="num" inputMode="numeric" value={groupAmount} onChange={(e) => setGroupAmount(e.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="Group amount" />
              <button className="danger" disabled={!n} onClick={() => partyHp(selected, "damage", n).then(() => setGroupAmount(""))}>Damage all</button>
              <button className="good" disabled={!n} onClick={() => partyHp(selected, "heal", n).then(() => setGroupAmount(""))}>Heal all</button>
              <button className="ghost" onClick={() => setSelected([])}>Clear</button>
            </div>
          )}
          {error && <p className="error">{error}</p>}
          {others.length ? <div className="grid">{others.map(card)}</div> : <p className="muted">Players' characters show up here as they make them.</p>}
        </>
      )}
      <LogPanel ctx={ctx} />
    </div>
  );
}

/** The DM's damage/heal box on each party card. */
function QuickHp({ onApply }: { onApply: (kind: "damage" | "heal", n: number) => Promise<void> }) {
  const [v, setV] = useState("");
  const n = Number(v) || 0;
  return (
    <div className="row quick-hp">
      <input className="num" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="Amount" />
      <button className="danger small" disabled={!n} onClick={() => onApply("damage", n).then(() => setV(""))}>Damage</button>
      <button className="good small" disabled={!n} onClick={() => onApply("heal", n).then(() => setV(""))}>Heal</button>
    </div>
  );
}

/** A resource bar. Temporary HP shows as a yellow layer after the hit points. */
export function Bar({ value, max, kind, label, temp = 0 }: { value: number; max: number; kind: string; label: string; temp?: number }) {
  const scale = Math.max(max, value + temp, 1);
  const pct = Math.max(0, Math.min(100, (value / scale) * 100));
  const tpct = Math.max(0, Math.min(100 - pct, (temp / scale) * 100));
  return (
    <div className={`bar ${kind}`}>
      <div className="fill" style={{ width: `${pct}%` }} />
      {temp > 0 && <div className="fill temp" style={{ left: `${pct}%`, width: `${tpct}%` }} />}
      <span>{label}</span>
    </div>
  );
}
