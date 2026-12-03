// The roll window: roll digital dice, or type in what you rolled on real dice. Either way the result,
// with its modifier, goes to the table log (and to whatever asked for it, like a death save).

import { useEffect, useRef, useState } from "react";
import { roll } from "@azeroth/rules";

export interface RollRequest {
  title: string;
  /** Dice and flat numbers, e.g. "1d20 + 5" or "2d6". */
  dice: string;
  who: string;
  onResult?: (total: number, natural: number[]) => void;
  /** Roll the d20 twice and keep the higher (names the reason, e.g. "Wisp Spirit"). */
  advantage?: string;
}

/** Split "2d6 + 3 - 1" into the dice part ("2d6") and the modifier (+2). */
function split(expr: string): { dice: string; mod: number } {
  const terms = expr.replace(/\s+/g, "").match(/[+-]?[^+-]+/g) ?? [];
  let mod = 0;
  const dice: string[] = [];
  for (const t of terms) {
    if (/d/i.test(t)) dice.push(t.replace(/^\+/, ""));
    else mod += Number(t) || 0;
  }
  return { dice: dice.join(" + ").replace(/\+ -/g, "- ") || "1d20", mod };
}

const sign = (n: number) => (n ? (n > 0 ? ` + ${n}` : ` − ${-n}`) : "");

export function RollDialog({ req, onClose, say }: { req: RollRequest; onClose: () => void; say: (text: string) => void }) {
  const { dice, mod } = split(req.dice);
  const [result, setResult] = useState<{ dice: number[]; manual: boolean; total: number } | null>(null);
  const [manual, setManual] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const isD20 = /^1?d20$/i.test(dice);
  const adv = isD20 && !!req.advantage;
  const [dropped, setDropped] = useState<number | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onClose]);

  const finish = (natural: number[], manualRoll: boolean) => {
    const sum = natural.reduce((a, b) => a + b, 0);
    const total = sum + mod;
    setResult({ dice: natural, manual: manualRoll, total });
    const detail = manualRoll ? `rolled ${sum} at the table${sign(mod)}` : `[${natural.join(", ")}]${sign(mod)}`;
    const nat = isD20 && natural[0] === 20 ? " Natural 20!" : isD20 && natural[0] === 1 ? " Natural 1." : "";
    say(`${req.who}: ${req.title}: ${total} (${dice} ${detail}).${nat}`);
    req.onResult?.(total, natural);
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog" role="dialog" aria-label={req.title} onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>{req.title}</h3>
          <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <p className="expr">{dice}{sign(mod)}</p>
        {!result ? (
          <>
            {adv && <p className="muted small center-text">Advantage ({req.advantage}): roll two d20s and keep the higher.</p>}
            <button className="primary big wide" onClick={() => {
              const a = roll(dice).rolls;
              if (!adv) return finish(a, false);
              const b = roll(dice).rolls;
              setDropped(Math.min(a[0], b[0]));
              finish([Math.max(a[0], b[0])], false);
            }}>Roll for me</button>
            <form className="row" onSubmit={(e) => { e.preventDefault(); const v = Math.trunc(Number(manual)); if (manual !== "" && !Number.isNaN(v)) finish([v], true); }}>
              <input ref={input} className="grow" inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value.replace(/[^\d-]/g, ""))}
                placeholder={adv ? "I rolled… (the higher d20)" : `I rolled… (the ${dice} only)`} aria-label="Your roll" />
              <button disabled={manual === ""}>Use my roll</button>
            </form>
          </>
        ) : (
          <>
            <div className="dice-row">
              {result.dice.map((d, i) => (
                <span key={i} className={`die ${isD20 && d === 20 ? "crit" : isD20 && d === 1 ? "fumble" : ""}`}>{d}</span>
              ))}
              {dropped != null && !result.manual && <span className="die dropped" title="Lower die, dropped">{dropped}</span>}
              {mod !== 0 && <span className="mod">{sign(mod).trim()}</span>}
            </div>
            <p className="total">{result.total}</p>
            {isD20 && result.dice[0] === 20 && <p className="center-text crit-text">Natural 20!</p>}
            {isD20 && result.dice[0] === 1 && <p className="center-text fumble-text">Natural 1</p>}
            <div className="row">
              <button className="primary grow" onClick={onClose}>Done</button>
              <button className="ghost" onClick={() => { setResult(null); setManual(""); }}>Roll again</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
