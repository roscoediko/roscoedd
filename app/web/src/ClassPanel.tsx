// Paladin Seals, Auras and Blessings; Shaman Totems and Weapon Imbues. Auras, Blessings and Totems
// show up on the rest of the party's sheets as buffs.

import { useState } from "react";
import { areaOfBoon, boonCost, boonDice, boonRank, boonsFor, derive, type Boon, type Character } from "@azeroth/rules";
import { PlaceButton } from "./areaCast";
import { call } from "./api";
import type { Ctx } from "./App";
import { TargetPicker } from "./Target";

const plain = (t: string) => t.replace(/\*\*/g, "").replace(/\*/g, "");
/** The effect at your rank: "regain **1** hit point *(II 2, III 4)*" -> "regain 2 hit points". */
const atRank = (b: Boon, level: number) => {
  const d = boonDice(b, level);
  const t = b.effect.replace(/\s*\*?\((?:II|III)[^)]*\)\*?/g, "");
  return plain(d ? t.replace(/\*\*\+?(\d+d\d+|\d+)\*\*/, (m) => (m.includes("+") ? `+${d}` : d)) : t);
};

export function ClassPanel({ ctx, c, act }: { ctx: Ctx; c: Character; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const [open, setOpen] = useState<string | null>(null);
  const [blessing, setBlessing] = useState<{ id: string; greater: boolean } | null>(null);
  const [error, setError] = useState("");
  if (c.classId !== "paladin" && c.classId !== "shaman") return null;
  const s = c.state;
  const label = (b: Boon) => {
    const cost = b.kind === "imbue" || b.kind === "blessing" ? (b.kind === "imbue" ? 1 : 1) : boonCost(b, c.level);
    return `${b.name.replace(/^Seal of (the )?|^Blessing of | Aura$| Totem$| Weapon$/g, "")}${cost ? ` · ${cost}` : ""}`;
  };
  const row = (title: string, kind: Boon["kind"], active: (b: Boon) => boolean, onPick: (b: Boon) => void, extra?: React.ReactNode) => {
    const list = boonsFor(c, ctx.data, kind);
    if (!list.length) return null;
    return (
      <div className="boons">
        <h4>{title}{extra}</h4>
        <div className="chips">
          {list.map((b) => (
            <button key={b.id} className={active(b) ? "chip on" : "chip"} onClick={() => onPick(b)} onContextMenu={(e) => { e.preventDefault(); setOpen(b.id); }}
              title={plain(b.effect)}>{label(b)}</button>
          ))}
        </div>
        {list.filter((b) => active(b) || open === b.id).map((b) => (
          <p key={b.id} className="small muted"><strong>{b.name}.</strong> {atRank(b, c.level)}{b.judgement ? ` Judgement: ${plain(b.judgement)}` : ""}</p>
        ))}
      </div>
    );
  };
  return (
    <section className="card class-panel">
      {c.classId === "paladin" && (
        <>
          {row("Seal", "seal", (b) => s.seal === b.id, (b) => act({ type: "seal", id: b.id }), <span className="muted small"> · bonus action, Mana · Judgement releases it</span>)}
          {row("Aura", "aura", (b) => s.aura === b.id, (b) => act({ type: "aura", id: s.aura === b.id ? null : b.id }), <span className="muted small"> · bonus action, reaches the party</span>)}
          {row("Blessings", "blessing", () => false, (b) => setBlessing({ id: b.id, greater: false }), <span className="muted small"> · 1 Mana, one creature{c.level >= 18 ? "; Greater: everyone, 4 Mana" : ""}</span>)}
          {c.level >= 18 && (
            <div className="chips">
              {boonsFor(c, ctx.data, "blessing").map((b) => (
                <button key={b.id} className="chip" onClick={() => call(`/characters/${c.id}/bless`, "POST", { id: b.id, greater: true }).catch((e) => setError((e as Error).message))}>
                  Greater {b.name.replace("Blessing of ", "")}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {c.classId === "shaman" && (
        <>
          <TotemRows ctx={ctx} c={c} act={act} />
          {row("Weapon imbue", "imbue", (b) => s.imbue === b.id, (b) => act({ type: "imbue", id: b.id }), <span className="muted small"> · bonus action, 1 Mana, 10 minutes</span>)}
        </>
      )}
      {error && <p className="error">{error}</p>}
      {blessing && (
        <TargetPicker title={boonsFor(c, ctx.data, "blessing").find((b) => b.id === blessing.id)?.name ?? "Blessing"} many={false} selfId={c.id}
          onClose={() => setBlessing(null)}
          onPick={(ids) => { const b = blessing; setBlessing(null); call(`/characters/${c.id}/bless`, "POST", { id: b.id, targets: ids }).then(() => setError("")).catch((e) => setError((e as Error).message)); }} />
      )}
    </section>
  );
}

/** Totems by element: one of each can stand at a time. */
function TotemRows({ ctx, c, act }: { ctx: Ctx; c: Character; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const all = boonsFor(c, ctx.data, "totem");
  return (
    <>
      {["Earth", "Fire", "Water", "Air"].map((el) => {
        const list = all.filter((b) => b.element === el);
        if (!list.length) return null;
        const active = list.find((b) => c.state.totems?.[el] === b.id);
        return (
          <div key={el} className="boons">
            <h4>{el} totem <span className="muted small">· bonus action</span></h4>
            <div className="chips">
              {list.map((b) => (
                <button key={b.id} className={active?.id === b.id ? "chip on" : "chip"} title={plain(b.effect)} onClick={() => act({ type: "totem", id: b.id })}>
                  {b.name.replace(" Totem", "")} · {boonCost(b, c.level)}
                </button>
              ))}
            </div>
            {list.some((b) => areaOfBoon(b, 1, 10)) && (
              <div className="chips">
                {list.map((b) => { const ar = areaOfBoon(b, boonRank(c.level), derive(c, ctx.data).dc); return ar ? <PlaceButton key={b.id} ctx={ctx} area={ar} source={{ kind: "totem", characterId: c.id, id: b.id }} who={c.name} label={`📍 Place ${b.name.replace(" Totem", "")}`} /> : null; })}
              </div>
            )}
            {active && <p className="small muted"><strong>{active.name}.</strong> {atRank(active, c.level)}</p>}
          </div>
        );
      })}
    </>
  );
}
