import { useState } from "react";
import { roll } from "@azeroth/rules";
import type { Ctx } from "./App";

/** Shared table log with a dice roller: every roll and action is seen by everyone. */
export function LogPanel({ ctx, who }: { ctx: Ctx; who?: string }) {
  const [expr, setExpr] = useState("1d20");
  const [error, setError] = useState("");
  const name = who ?? ctx.account.name;

  const doRoll = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = roll(expr);
      const dice = r.rolls.length ? ` [${r.rolls.join(", ")}]` : "";
      ctx.say(`${name} rolls ${expr}${dice} = ${r.total}`);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <section className="card">
      <h3>Table log</h3>
      <form className="row" onSubmit={doRoll}>
        <input value={expr} onChange={(e) => setExpr(e.target.value)} aria-label="Dice" className="grow" />
        <button>Roll</button>
        {["1d20", "1d8", "2d6"].map((d) => (
          <button type="button" key={d} className="ghost" onClick={() => setExpr(d)}>{d}</button>
        ))}
      </form>
      {error && <p className="error">{error}</p>}
      <ol className="log">
        {[...ctx.log].reverse().slice(0, 40).map((l, i) => (
          <li key={l.at + ":" + i}>
            <span className="muted small">{new Date(l.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span> {l.text}
          </li>
        ))}
        {!ctx.log.length && <li className="muted">Rolls and actions show up here.</li>}
      </ol>
    </section>
  );
}
