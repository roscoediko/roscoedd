// The initiative tracker. Everyone sees the order; the DM adds monsters and moves the turn.
// Players join it by tapping Roll initiative on their own combat page.

import { useState } from "react";
import { roll } from "@azeroth/rules";
import { call } from "./api";
import type { Ctx } from "./App";

export function Tracker({ ctx }: { ctx: Ctx }) {
  const e = ctx.encounter!;
  const dm = ctx.account.role === "dm";
  const [name, setName] = useState("");
  const [init, setInit] = useState("");
  const [mod, setMod] = useState("0");
  const [error, setError] = useState("");
  const op = async (body: Record<string, unknown>) => {
    try { await call("/encounter", "POST", body); setError(""); } catch (err) { setError((err as Error).message); }
  };
  const addMonster = () => {
    const value = init !== "" ? Number(init) : roll(`1d20 + ${Number(mod) || 0}`).total;
    // "Gnoll x3" adds Gnoll 1, Gnoll 2, Gnoll 3 on the same initiative.
    const m = name.trim().match(/^(.+?)\s*[x×]\s*(\d+)$/i);
    const names = m ? Array.from({ length: Math.min(10, Number(m[2])) }, (_, i) => `${m[1]} ${i + 1}`) : [name.trim()];
    Promise.all(names.map((nm) => op({ op: "addMonster", name: nm, init: value }))).then(() => { setName(""); setInit(""); });
  };
  return (
    <section className="card tracker-card">
      <div className="row between wrap">
        <h3>{e.active ? `Round ${e.round}` : "Initiative"}</h3>
        {dm && <a className="button ghost small" href="#/battle">Open the battle screen</a>}
        {dm && e.active && (
          <div className="row">
            <button className="ghost small" onClick={() => op({ op: "prev" })}>◀ Back</button>
            <button className="primary" onClick={() => op({ op: "next" })}>Next turn ▶</button>
          </div>
        )}
      </div>
      {!e.entries.length && <p className="muted small">Players join by tapping Roll initiative. Add monsters below.</p>}
      <ol className="order">
        {e.entries.map((x, i) => (
          <li key={x.key} className={i === e.turn && e.active ? "now" : ""}>
            <span className="init">{x.init}</span>
            <span className="grow">
              {x.name}
              {!x.characterId && <span className="muted small"> · monster</span>}
              {(x as { status?: string }).status === "bloodied" && <span className="tag warn small"> Bloodied</span>}
              {(x as { status?: string }).status === "down" && <span className="tag small"> Down</span>}
              {x.monster && <span className="muted small"> · {x.monster.hpCurrent}/{x.monster.hp} HP</span>}
            </span>
            {dm && <button className="ghost small" onClick={() => op({ op: "remove", key: x.key })} aria-label={`Remove ${x.name}`}>✕</button>}
          </li>
        ))}
      </ol>
      {dm && (
        <>
          <div className="row wrap">
            <input className="grow" value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Monster (e.g. Gnoll x3)" aria-label="Monster name" />
            <input className="num tiny" value={mod} onChange={(ev) => setMod(ev.target.value.replace(/[^\d-]/g, ""))} aria-label="Initiative bonus" title="Initiative bonus (rolled for you)" />
            <input className="num" value={init} onChange={(ev) => setInit(ev.target.value.replace(/[^\d-]/g, ""))} placeholder="Roll" aria-label="Initiative roll" title="Leave empty to roll d20 + bonus" />
            <button disabled={!name.trim()} onClick={addMonster}>Add</button>
          </div>
          {e.active && <button className="ghost" onClick={() => confirm("End the fight? Everyone leaves combat.") && op({ op: "end" })}>End fight</button>}
        </>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
