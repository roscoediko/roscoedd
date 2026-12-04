// Need / Greed / Pass: when the DM puts an item up for rolls, it pops up for every player with a hero in the roll.
// Each chooses; when everyone has (or the DM rolls it now), the app rolls and the winner's bags get it.

import { useEffect, useState } from "react";
import { CHOICE_LABEL, itemInfo, type LootRoll, type RollChoice } from "@azeroth/rules";
import { call, tableEvents } from "./api";
import type { Ctx } from "./App";

export function LootRolls({ ctx }: { ctx: Ctx }) {
  const [open, setOpen] = useState<LootRoll[]>([]);
  const [done, setDone] = useState<LootRoll[]>([]);
  const [busy, setBusy] = useState("");
  const dm = ctx.account.role === "dm";
  useEffect(() => {
    const load = () => call<{ rolls: LootRoll[] }>("/loot/rolls").then((r) => setOpen(r.rolls)).catch(() => {});
    load();
    const on = (e: Event) => {
      const m = (e as CustomEvent).detail;
      if (m?.type === "lootRoll") setOpen((l) => [...l.filter((r) => r.id !== m.roll.id), m.roll]);
      if (m?.type === "lootRollDone") {
        setOpen((l) => l.filter((r) => r.id !== m.roll.id));
        setDone((l) => [...l.filter((r) => r.id !== m.roll.id), m.roll].slice(-3));
        setTimeout(() => setDone((l) => l.filter((r) => r.id !== m.roll.id)), 20_000);
      }
      if (m?.type === "hello" || m?.type === "campaign") load();
    };
    tableEvents.addEventListener("table", on);
    return () => tableEvents.removeEventListener("table", on);
  }, []);
  const choose = async (r: LootRoll, characterId: string, choice: RollChoice) => {
    setBusy(r.id + characterId);
    try { await call(`/loot/rolls/${r.id}`, "POST", { characterId, choice }); } catch (e) { ctx.say(`Couldn't choose: ${(e as Error).message}`); } finally { setBusy(""); }
  };
  const rollNow = async (r: LootRoll) => {
    setBusy(r.id);
    try { await call(`/loot/rolls/${r.id}/finish`, "POST", {}); } catch (e) { ctx.say(`Couldn't roll it: ${(e as Error).message}`); } finally { setBusy(""); }
  };
  // Players see rolls their heroes are in; the DM sees every one.
  const mine = (r: LootRoll) => r.heroes.filter((h) => h.owner === ctx.account.id);
  const shown = open.filter((r) => dm || mine(r).length);
  const results = done.filter((r) => dm || r.heroes.some((h) => h.owner === ctx.account.id));
  if (!shown.length && !results.length) return null;
  return (
    <div className="loot-rolls" aria-live="polite">
      {shown.map((r) => {
        const q = r.item.loot?.quality ?? "common";
        const info = itemInfo(ctx.data, r.item);
        const waiting = r.heroes.filter((h) => !r.choices[h.id]);
        return (
          <div key={r.id} className={`card loot-roll q-border-${q}`} role="dialog" aria-label={`Roll for ${r.item.name}`}>
            <div className="row between">
              <strong className={`q-${q}`}>{r.item.name}{r.item.qty > 1 ? ` ×${r.item.qty}` : ""}</strong>
              <span className="small muted">🎲 Need, Greed or Pass</span>
            </div>
            <p className="small muted">{info.detail}</p>
            {!dm && mine(r).map((h) => (
              r.choices[h.id] ? (
                <p key={h.id} className="small">{mine(r).length > 1 ? `${h.name}: ` : "You chose "}<strong>{CHOICE_LABEL[r.choices[h.id]]}</strong>. {waiting.length ? `Waiting for ${waiting.map((x) => x.name).join(", ")}…` : ""}</p>
              ) : (
                <div key={h.id} className="row wrap roll-choices">
                  {mine(r).length > 1 && <span className="small">{h.name}:</span>}
                  <button className="primary small" disabled={!!busy} onClick={() => choose(r, h.id, "need")} title="You'll use it: Need beats Greed">Need</button>
                  <button className="small" disabled={!!busy} onClick={() => choose(r, h.id, "greed")} title="You'd sell it or give it away">Greed</button>
                  <button className="small ghost" disabled={!!busy} onClick={() => choose(r, h.id, "pass")}>Pass</button>
                </div>
              )
            ))}
            {dm && (
              <>
                <ul className="small roll-status">
                  {r.heroes.map((h) => <li key={h.id}>{h.name}: {r.choices[h.id] ? <strong>{CHOICE_LABEL[r.choices[h.id]]}</strong> : <span className="muted">choosing…</span>}</li>)}
                </ul>
                <button className="small" disabled={!!busy} onClick={() => rollNow(r)} title="Anyone who hasn't chosen passes">🎲 Roll now</button>
              </>
            )}
          </div>
        );
      })}
      {results.map((r) => (
        <div key={r.id} className="card loot-roll done" role="status">
          <div className="row between">
            <span>{r.result?.winnerName ? <><strong>{r.result.winnerName}</strong> wins <strong className={`q-${r.item.loot?.quality ?? "common"}`}>{r.item.name}</strong></> : <>Everyone passed on <strong>{r.item.name}</strong></>}</span>
            <button className="ghost small" aria-label="Dismiss" onClick={() => setDone((l) => l.filter((x) => x.id !== r.id))}>✕</button>
          </div>
          <p className="small muted">{r.result?.rolls.map((x) => (x.choice === "pass" ? `${x.name} passed` : `${x.name} ${CHOICE_LABEL[x.choice]} ${x.roll}`)).join(" · ")}</p>
        </div>
      ))}
    </div>
  );
}
