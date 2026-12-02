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
  const [family, setFamily] = useState("");
  const [petName, setPetName] = useState("");
  const n = Number(amount) || 0;
  if (!defs.length) return null;
  const warlock = c.classId === "warlock";
  const shards = c.state.soulShards ?? 0;
  return (
    <section className="card companion">
      <div className="row between wrap">
        <h3>{comp ? `${comp.name ? `${comp.name}, ` : ""}${comp.def.name}` : warlock ? "Demon" : "Pet"}</h3>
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
      {!warlock && comp && (
        <div className="row wrap">
          {comp.hp > 0 ? (
            <button className="small" onClick={() => ctx.roll({ title: "Mend Pet", dice: `${c.level >= 11 ? 6 : c.level >= 5 ? 4 : 2}d4`, who: c.name, onResult: (total) => act({ type: "mendPet", total }) })}>
              Mend Pet ({c.level >= 11 ? 4 : c.level >= 5 ? 3 : 2} Mana)
            </button>
          ) : <button className="small" onClick={() => act({ type: "revivePet" })}>Revive Pet (4 Mana)</button>}
          <button className="ghost small" onClick={() => act({ type: "dismiss" })}>Dismiss</button>
        </div>
      )}
      {!warlock && (
        <details>
          <summary className="small">{comp ? "Tame a different beast" : "Tame a beast"}</summary>
          <div className="row wrap">
            <select value={family} onChange={(e) => setFamily(e.target.value)}>
              <option value="">Beast family…</option>
              {defs.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.description.split(" pet")[0]})</option>)}
            </select>
            <input value={petName} onChange={(e) => setPetName(e.target.value)} placeholder="Name" className="grow" aria-label="Pet name" />
            <button disabled={!family} onClick={() => act({ type: "tame", familyId: family, name: petName }).then(() => { setFamily(""); setPetName(""); })}>Tame</button>
          </div>
          {family && <p className="muted small">{defs.find((d) => d.id === family)?.features.map((f) => `${f.name}: ${f.text}`).join(" ")}</p>}
        </details>
      )}
      {warlock && <div className="chips">
        {defs.filter((d) => d.level <= c.level).map((d) => (
          <button key={d.id} className={comp?.def.id === d.id ? "chip on" : "chip"} onClick={() => act({ type: "summon", companionId: d.id })}>
            {comp?.def.id === d.id ? "Resummon" : "Summon"} {d.name}{warlock && d.id !== "imp" ? " (4 Mana, 1 shard)" : ""}
          </button>
        ))}
        {comp && <button className="chip" onClick={() => act({ type: "dismiss" })}>Dismiss</button>}
      </div>}
      {attacking && comp?.attack && (
        <AttackDialog ctx={ctx} c={c} sheet={derive(c, ctx.data)} weapon={{ name: comp.attack.name, bonus: comp.attack.bonus, damage: comp.attack.damage, properties: [] }}
          companion={comp.def.name} act={act} onClose={() => setAttacking(false)} />
      )}
    </section>
  );
}
