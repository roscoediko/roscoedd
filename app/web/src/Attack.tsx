// One window for a whole attack: roll to hit (digital or your own d20), say whether it hit,
// add a Rider on a hit (Warrior), then roll damage (digital, your own dice, or skip).

import { useState } from "react";
import { gearBonuses, roll, type Character, type KnownAbility, type Sheet } from "@azeroth/rules";
import type { Ctx } from "./App";

type Weapon = Sheet["attacks"][number];

const sign = (n: number) => (n ? (n > 0 ? ` + ${n}` : ` − ${-n}`) : "");
/** "1d8 + 4 slashing" -> "1d8 + 4". */
export const dmgExpr = (damage: string) =>
  damage.replace(/\b[a-z]{2,}\b/gi, "").replace(/\s+/g, " ").replace(/\+\s*\+/g, "+").trim().replace(/[+-]\s*$/, "").trim();
/** An ability's dice as a roll: "1d4 per Combo Point" uses your current Combo Points. */
export function abilityDice(dice: string, combo: number): string {
  // Keep every dice term ("10d8 + 2d4", "3d8 + 3"); stop at the first word ("per Combo Point").
  const expr = (dice.match(/^[\dd+\s-]+/i)?.[0] ?? "").trim().replace(/[+-]\s*$/, "").trim();
  if (!/\d*d\d+/.test(expr)) return "";
  if (!/per Combo Point/i.test(dice)) return expr;
  return expr.replace(/^(\d*)d/, (_m, n) => `${Number(n || 1) * Math.max(1, combo)}d`);
}
/** Critical hit: roll all the damage dice twice. */
const doubleDice = (expr: string) => expr.replace(/(\d*)d(\d+)/g, (_m, n, d) => `${2 * Number(n || 1)}d${d}`);

export function AttackDialog({ ctx, c, sheet, weapon, technique, target, act, onClose, companion }: {
  ctx: Ctx; c: Character; sheet: Sheet; weapon: Weapon | undefined; technique?: KnownAbility; target?: string;
  act: (a: Record<string, unknown>) => Promise<boolean>; onClose: () => void;
  /** A demon or pet attacking: logged only, it doesn't use your action. */
  companion?: string;
}) {
  const spell = !!technique?.spellAttack;
  if (spell) weapon = undefined;
  const [step, setStep] = useState<"tohit" | "result" | "damage" | "done">("tohit");
  const [nat, setNat] = useState(0);
  const [manual, setManual] = useState("");
  const [rider, setRider] = useState<string>("");
  const [dmgManual, setDmgManual] = useState("");
  const [result, setResult] = useState<{ total: number; dice: number[] } | null>(null);
  const bonus = spell ? sheet.spellAttack : weapon?.bonus ?? sheet.proficiencyBonus + sheet.mods.str;
  const title = companion ? `${companion}: ${weapon?.name}` : technique ? `${technique.ability.name}${weapon ? ` (${weapon.name})` : ""}` : `${weapon?.name ?? "Unarmed"} attack`;
  const noDamage = technique && /deals no damage/i.test(technique.ability.text);
  const crit = nat === 20;

  // Riders (Warrior): one per hit, paid with Rage, only in the right stance.
  const riderPool = sheet.formResource?.kind === "rage" ? c.state.formResource ?? 0 : c.state.resource;
  const riders = spell || companion ? [] : sheet.abilities.filter((k) => k.ability.type === "Rider" && (k.cost ?? 0) <= riderPool - (technique?.cost ?? 0)
      && (!k.ability.cost?.resource || k.ability.cost.resource === sheet.resource.kind || k.ability.cost.resource === sheet.formResource?.kind))
    .filter((k) => {
      const m = k.ability.meta.join(" ").match(/(Battle|Defensive|Berserker)(?:, (Battle|Defensive|Berserker))*/);
      if (!m || /\bAny\b/.test(k.ability.meta.join(" "))) return true;
      return !c.state.stance || k.ability.meta.join(" ").toLowerCase().includes(c.state.stance);
    });
  const riderK = riders.find((k) => k.ability.id === rider);
  const riderDice = riderK?.dice && /extra/i.test(riderK.ability.text) && /\dd\d/.test(riderK.dice) ? abilityDice(riderK.dice, 0) : "";

  const base = [
    weapon ? dmgExpr(weapon.damage) : spell ? "" : "1",
    technique?.dice ? abilityDice(technique.dice, c.state.comboPoints) : "",
    // Empowered Spells is already in dice that end in a modifier; gear "of Sorcery" always adds.
    spell ? String((/[+-]\s*\d+$/.test(technique?.dice ?? "") ? gearBonuses(c).spell : sheet.spellDamageBonus) || "") : "",
    riderDice,
  ].filter(Boolean).join(" + ") || "1";
  const damageExpr = crit ? doubleDice(base) : base;

  const toHit = (n: number) => {
    setNat(n);
    setStep("result");
    ctx.say(`${c.name}: ${title}: ${n + bonus} to hit (d20 ${n}${sign(bonus)}).${n === 20 ? " Natural 20!" : n === 1 ? " Natural 1." : ""}`);
  };
  const resolve = async (hit: boolean) => {
    if (companion) {
      ctx.say(`${c.name}'s ${companion}: ${hit ? "hit" : "miss"}.`);
      return hit ? setStep("damage") : onClose();
    }
    const ok = technique
      ? await act({ type: "useAbility", abilityId: technique.ability.id, hit, target })
      : await act({ type: "attack", weapon: weapon?.name ?? "unarmed strike", hit, slot: weapon?.slot, natural: nat || undefined });
    if (!ok) return onClose();
    if (!hit || noDamage) return onClose();
    setStep("damage");
  };
  const finish = async (total: number | null, dice: number[] = []) => {
    if (riderK) await act({ type: "useAbility", abilityId: riderK.ability.id });
    if (total != null) {
      setResult({ total, dice });
      ctx.say(`${c.name} deals ${total} damage with ${title}${riderK ? ` + ${riderK.ability.name}` : ""}${crit ? " (critical hit)" : ""}.`);
      setStep("done");
    } else onClose();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>{title}</h3>
          <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {step === "tohit" && (
          <>
            <p className="expr">1d20{sign(bonus)}</p>
            <button className="primary big wide" onClick={() => toHit(roll("1d20").rolls[0])}>Roll to hit</button>
            <form className="row" onSubmit={(e) => { e.preventDefault(); const v = Number(manual); if (v >= 1 && v <= 20) toHit(v); }}>
              <input className="grow" inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ""))} placeholder="My d20 showed…" aria-label="Your d20" />
              <button disabled={!manual}>Use my roll</button>
            </form>
          </>
        )}

        {step === "result" && (
          <>
            <div className="dice-row"><span className={`die ${crit ? "crit" : nat === 1 ? "fumble" : ""}`}>{nat}</span>{bonus !== 0 && <span className="mod">{sign(bonus).trim()}</span>}</div>
            <p className="total">{nat + bonus}</p>
            {crit && <p className="center-text crit-text">Natural 20: a critical hit!</p>}
            {nat === 1 && <p className="center-text fumble-text">Natural 1: a miss.</p>}
            <p className="muted small center-text">Did it hit? (The DM knows the target's AC.)</p>
            <div className="row">
              <button className="good grow big" disabled={nat === 1} onClick={() => resolve(true)}>Hit</button>
              <button className="grow big" disabled={crit} onClick={() => resolve(false)}>Miss</button>
            </div>
          </>
        )}

        {step === "damage" && (
          <>
            {riders.length > 0 && (
              <>
                <p className="small">Add a Rider? (one per hit)</p>
                <div className="chips">
                  <button className={!rider ? "chip on" : "chip"} onClick={() => setRider("")}>None</button>
                  {riders.map((k) => (
                    <button key={k.ability.id} className={rider === k.ability.id ? "chip on" : "chip"} onClick={() => setRider(k.ability.id)} title={k.ability.text}>
                      {k.ability.name} <span className="muted small">{k.cost} Rage{k.dice ? ` · +${k.dice}` : ""}</span>
                    </button>
                  ))}
                </div>
                {riderK && !riderDice && <p className="muted small">{riderK.ability.text.replace(/\*/g, "")}</p>}
              </>
            )}
            <p className="expr">{damageExpr}{crit ? " (critical)" : ""}</p>
            <button className="primary big wide" onClick={() => { const r = roll(damageExpr); finish(r.total, r.rolls); }}>Roll damage</button>
            <form className="row" onSubmit={(e) => { e.preventDefault(); if (dmgManual) finish(Number(dmgManual)); }}>
              <input className="grow" inputMode="numeric" value={dmgManual} onChange={(e) => setDmgManual(e.target.value.replace(/\D/g, ""))} placeholder="My damage total…" aria-label="Your damage" />
              <button disabled={!dmgManual}>Use mine</button>
            </form>
            <button className="ghost" onClick={() => finish(null)}>Skip (we'll roll at the table)</button>
          </>
        )}

        {step === "done" && result && (
          <>
            {result.dice.length > 0 && <div className="dice-row">{result.dice.map((d, i) => <span key={i} className="die">{d}</span>)}</div>}
            <p className="total">{result.total}</p>
            <p className="center-text">damage{riderK ? ` (with ${riderK.ability.name})` : ""}</p>
            <button className="primary" onClick={onClose}>Done</button>
          </>
        )}
      </div>
    </div>
  );
}
