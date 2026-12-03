// The Level up window: what the new level brings, the hit die (digital, your own roll, or the average),
// any Ability Score Improvement, then one tap to take the level.

import { useState } from "react";
import { levelUpPreview, roll, type Character, type Scores } from "@azeroth/rules";
import { call } from "./api";
import type { Ctx } from "./App";
import { PlusOneOne } from "./CharacterForm";
import { Text } from "./Text";

const NAMES = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" } as const;
const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

export function LevelUpDialog({ ctx, c, onClose }: { ctx: Ctx; c: Character; onClose: () => void }) {
  // Fixed when the window opens: the sheet updates live once the level is taken.
  const [p] = useState(() => levelUpPreview(c, ctx.data));
  const [hp, setHp] = useState<{ roll: number | null; how: "digital" | "mine" | "average" } | null>(null);
  const [manual, setManual] = useState("");
  // Default ASI: +2 to the class's main ability, or +1/+1 if that would go over 20.
  const cls = ctx.data.classes[c.classId];
  const main = cls.primaryAbility;
  const [asi, setAsi] = useState<Partial<Scores>>(() =>
    p && p.scores[main] <= 18 ? { [main]: 2 } : { [main === "sta" ? "str" : "sta"]: 2 });
  const [error, setError] = useState("");
  const [done, setDone] = useState<Character | null>(null);
  const [busy, setBusy] = useState(false);
  if (!p) return null;

  const gain = hp ? Math.max(1, (hp.roll ?? p.average) + p.staMod) : null;
  const asiOver = p.asi && Object.entries(asi).some(([id, v]) => p.scores[id as keyof Scores] + (v ?? 0) > 20);

  const take = async () => {
    setBusy(true);
    try {
      const r = await call<{ character: Character }>(`/characters/${c.id}/levelup`, "POST", { hpRoll: hp?.roll ?? undefined, asi: p.asi ? asi : undefined });
      setDone(r.character);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className="overlay" onClick={onClose}>
        <div className="card dialog" role="dialog" aria-label="Level up" onClick={(e) => e.stopPropagation()}>
          <h3>{c.name} is now {ordinal(p.to)} level!</h3>
          <p className="total">{p.to}</p>
          <p className="center-text">+{gain} hit points{p.asi ? ` · ${Object.entries(asi).map(([id, v]) => `${NAMES[id as keyof typeof NAMES]} +${v}`).join(", ")}` : ""}</p>
          {p.talentPoints > 0 && (
            <a className="button primary" href={`#/c/${c.id}/talents`} onClick={onClose}>Spend your talent point</a>
          )}
          <button className={p.talentPoints > 0 ? "ghost" : "primary"} onClick={onClose}>Done</button>
        </div>
      </div>
    );

  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog levelup" role="dialog" aria-label="Level up" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>Level up: {ordinal(p.from)} → {ordinal(p.to)}</h3>
          <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <section>
          <h4>What you gain</h4>
          <ul className="gains">
            {p.pb.to !== p.pb.from && <li><strong>Proficiency bonus</strong> {fmt(p.pb.from)} → {fmt(p.pb.to)}</li>}
            {p.resource.to !== p.resource.from && <li><strong>{p.resource.name}</strong> {p.resource.from} → {p.resource.to}</li>}
            {p.columns.filter((x) => !/mana|rage/i.test(x.name) || p.resource.to === p.resource.from).map((x) => (
              <li key={x.name}><strong>{x.name}</strong> {x.from || "—"} → {x.to}</li>
            ))}
            {p.talentPoints > 0 && <li><strong>Talent point</strong> +{p.talentPoints} (spend it on the Talents tab)</li>}
            {p.asi && <li><strong>Ability Score Improvement</strong> (pick below)</li>}
            {p.features.map((f) => (
              <li key={f.name}>
                <details>
                  <summary><strong>{f.name}</strong></summary>
                  {f.text ? <Text text={f.text} /> : <p className="muted small">See your class chapter.</p>}
                </details>
              </li>
            ))}
            {p.newAbilities.map((k) => (
              <li key={k.ability.id}>
                <details>
                  <summary><strong>New {k.ability.kind === "spell" ? "spell" : "technique"}: {k.ability.name}</strong>{k.dice ? <span className="muted small"> · {k.dice}</span> : null}</summary>
                  <Text text={k.ability.text} />
                </details>
              </li>
            ))}
            {p.rankUps.length > 0 && p.rankUps.length <= 4 && p.rankUps.map((r) => <RankUp key={r.name} r={r} />)}
            {p.rankUps.length > 4 && (
              <li>
                <details>
                  <summary><strong>{p.rankUps.length} {cls.id === "warrior" || cls.id === "rogue" ? "techniques" : "abilities"} go up to Rank {"I".repeat(p.rankUps[0].to)}</strong></summary>
                  <ul className="gains inner">{p.rankUps.map((r) => <RankUp key={r.name} r={r} />)}</ul>
                </details>
              </li>
            )}
            {p.boons.map((b) => <li key={b.id}><strong>New {b.kind}: {b.name}</strong> <span className="muted small">{b.effect}</span></li>)}
            {p.companions.map((x) => <li key={x.id}><strong>New companion: {x.name}</strong> <span className="muted small">{x.description}</span></li>)}
          </ul>
        </section>

        <section>
          <h4>Hit points</h4>
          <p className="muted small">Roll 1d{p.hitDie} {fmt(p.staMod)} (Stamina), or take the average ({p.average}).</p>
          {hp ? (
            <div className="row between">
              <span>
                {hp.roll != null ? <span className="die">{hp.roll}</span> : <span className="muted">Average {p.average}</span>}
                <strong className="hp-gain"> +{gain} HP</strong>
              </span>
              <button className="ghost small" onClick={() => setHp(null)}>Change</button>
            </div>
          ) : (
            <>
              <div className="row">
                <button className="primary grow" onClick={() => setHp({ roll: roll(`1d${p.hitDie}`).rolls[0], how: "digital" })}>Roll 1d{p.hitDie}</button>
                <button className="grow" onClick={() => setHp({ roll: null, how: "average" })}>Take {p.average}</button>
              </div>
              <form className="row" onSubmit={(e) => { e.preventDefault(); const v = Number(manual); if (v >= 1 && v <= p.hitDie) setHp({ roll: v, how: "mine" }); }}>
                <input className="grow" inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ""))} placeholder={`My d${p.hitDie} showed…`} aria-label="Your hit die" />
                <button disabled={!manual || Number(manual) < 1 || Number(manual) > p.hitDie}>Use my roll</button>
              </form>
            </>
          )}
        </section>

        {p.asi && (
          <section>
            <h4>Ability Score Improvement</h4>
            <p className="muted small">+1 to two scores, or the same score twice for +2. Scores max out at 20.</p>
            <PlusOneOne value={asi} onChange={setAsi} />
            <p className="small">
              {Object.entries(asi).map(([id, v]) => `${NAMES[id as keyof typeof NAMES]} ${p.scores[id as keyof Scores]} → ${p.scores[id as keyof Scores] + (v ?? 0)}`).join(" · ")}
            </p>
            {asiOver && <p className="error">That takes a score above 20.</p>}
          </section>
        )}

        {error && <p className="error">{error}</p>}
        <button className="primary big wide" disabled={!hp || asiOver || busy} onClick={take}>
          {hp ? `Take ${ordinal(p.to)} level` : "Roll or take the average first"}
        </button>
      </div>
    </div>
  );
}

function RankUp({ r }: { r: { name: string; from: number; to: number; dice: string | null } }) {
  // Only show the new dice when they're dice (some abilities' rank text is a sentence).
  const dice = r.dice && /\dd\d/.test(r.dice) && r.dice.length < 30 ? r.dice : null;
  return <li><strong>{r.name}</strong> Rank {"I".repeat(r.from)} → {"I".repeat(r.to)}{dice ? <span className="muted small"> · now {dice}</span> : null}</li>;
}
