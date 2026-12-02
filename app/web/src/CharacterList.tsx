import { derive } from "@azeroth/rules";
import type { Ctx } from "./App";
import { LogPanel } from "./LogPanel";

export function CharacterList({ ctx }: { ctx: Ctx }) {
  const { data, account, accounts, characters } = ctx;
  const dm = account.role === "dm";
  const owner = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";
  const mine = characters.filter((c) => c.owner === account.id);
  const others = dm ? characters.filter((c) => c.owner !== account.id) : [];

  const card = (c: (typeof characters)[number]) => {
    const s = derive(c, data);
    const race = data.races.find((r) => r.id === c.race)?.name;
    return (
      <a key={c.id} href={`#/c/${c.id}/combat`} className="card char-card">
        <div className="row between">
          <strong>{c.name}</strong>
          {c.state.inCombat && <span className="tag warn">In combat</span>}
        </div>
        <div className="muted">Level {c.level} {race} {data.classes[c.classId]?.name}{dm && c.owner !== account.id ? ` · ${owner(c.owner)}` : ""}</div>
        <Bar value={c.state.hp} max={s.hpMax} kind="hp" label={`${c.state.hp}${c.state.tempHp ? ` +${c.state.tempHp}` : ""} / ${s.hpMax} HP`} />
        <Bar value={c.state.resource} max={s.resource.max} kind={s.resource.kind} label={`${c.state.resource} / ${s.resource.max} ${s.resource.name}`} />
        <div className="muted small">AC {s.ac}{c.state.conditions.length ? ` · ${c.state.conditions.join(", ")}` : ""}</div>
      </a>
    );
  };

  return (
    <div className="stack">
      <div className="row between">
        <h2>Your characters</h2>
        <a className="button primary" href="#/new">New character</a>
      </div>
      {mine.length ? <div className="grid">{mine.map(card)}</div> : <p className="muted">No characters yet. Make one to get started.</p>}
      {dm && (
        <>
          <h2>The party</h2>
          {others.length ? <div className="grid">{others.map(card)}</div> : <p className="muted">Players' characters show up here as they make them.</p>}
        </>
      )}
      <LogPanel ctx={ctx} />
    </div>
  );
}

export function Bar({ value, max, kind, label }: { value: number; max: number; kind: string; label: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`bar ${kind}`}>
      <div className="fill" style={{ width: `${pct}%` }} />
      <span>{label}</span>
    </div>
  );
}
