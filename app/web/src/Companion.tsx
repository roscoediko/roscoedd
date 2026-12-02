// The demon or pet card on the combat page: summon, HP, AC, its attack, features, dismiss.
// Warlocks also see their Soul Shards here.

import { useState } from "react";
import { derive, shardLimit, type Character, type Sheet } from "@azeroth/rules";
import type { Ctx } from "./App";
import { AttackDialog } from "./Attack";
import { Bar } from "./CharacterList";

export function CompanionCard({ ctx, c, sheet, act }: { ctx: Ctx; c: Character; sheet: Sheet; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const cls = ctx.data.classes[c.classId];
  const defs = (cls.companions ?? []).filter((d) => d.summon);
  const comp = sheet.companion;
  const [amount, setAmount] = useState("");
  const [open, setOpen] = useState(false);
  const [attacking, setAttacking] = useState(false);
  const n = Number(amount) || 0;
  if (!defs.length) return null;
  const warlock = c.classId === "warlock";
  const shards = c.state.soulShards ?? 0;
  return (
    <section className="card companion">
      <div className="row between wrap">
        <h3>{comp ? comp.def.name : warlock ? "Demon" : "Pet"}</h3>
        {warlock && (
          <span className="row small">
            Soul Shards <strong className="shards">{shards}/{shardLimit(c)}</strong>
            <button className="ghost small" onClick={() => act({ type: "shards", delta: 1 })} title="Drain Soul killed something with a soul">+1</button>
            <button className="ghost small" disabled={!shards} onClick={() => act({ type: "shards", delta: -1 })}>−1</button>
          </span>
        )}
      </div>
      {comp ? (
        <>
          <p className="muted small">{comp.def.description}</p>
          <div className="row">
            <div className="grow"><Bar value={comp.hp} max={comp.hpMax} kind="hp pet-hp" label={`${comp.hp} / ${comp.hpMax} HP`} /></div>
            <span className="ac-pill">AC {comp.ac}</span>
          </div>
          <div className="row wrap">
            <input className="num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="Companion amount" />
            <button className="danger small" disabled={!n} onClick={() => act({ type: "companionHp", delta: -n }).then(() => setAmount(""))}>Damage</button>
            <button className="good small" disabled={!n} onClick={() => act({ type: "companionHp", delta: n }).then(() => setAmount(""))}>Heal</button>
            {comp.attack && <button className="primary small" onClick={() => setAttacking(true)}>{comp.attack.name}</button>}
            <span className="muted small">{comp.attack ? `${comp.attack.bonus >= 0 ? "+" : ""}${comp.attack.bonus} · ${comp.attack.damage}` : ""}</span>
          </div>
          <button className="link small" onClick={() => setOpen(!open)}>{open ? "Hide" : "Show"} abilities</button>
          {open && comp.def.features.map((f) => <p key={f.name} className="small"><strong>{f.name}.</strong> {f.text}</p>)}
        </>
      ) : <p className="muted small">{warlock ? "No demon summoned." : "No pet with you."}</p>}
      <div className="chips">
        {defs.filter((d) => d.level <= c.level).map((d) => (
          <button key={d.id} className={comp?.def.id === d.id ? "chip on" : "chip"} onClick={() => act({ type: "summon", companionId: d.id })}>
            {comp?.def.id === d.id ? "Resummon" : "Summon"} {d.name}{warlock && d.id !== "imp" ? " (4 Mana, 1 shard)" : ""}
          </button>
        ))}
        {comp && <button className="chip" onClick={() => act({ type: "dismiss" })}>Dismiss</button>}
      </div>
      {attacking && comp?.attack && (
        <AttackDialog ctx={ctx} c={c} sheet={derive(c, ctx.data)} weapon={{ name: comp.attack.name, bonus: comp.attack.bonus, damage: comp.attack.damage, properties: [] }}
          companion={comp.def.name} act={act} onClose={() => setAttacking(false)} />
      )}
    </section>
  );
}
