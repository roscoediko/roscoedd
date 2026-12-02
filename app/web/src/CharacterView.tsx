import { useState } from "react";
import { derive, formatMoney, roll, type Character, type KnownAbility, type Sheet } from "@azeroth/rules";
import { call } from "./api";
import type { Ctx } from "./App";
import { Bar } from "./CharacterList";
import { LogPanel } from "./LogPanel";
import { Text } from "./Text";

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const NAMES = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" } as const;
const CONDITIONS = ["inner-fire", "blinded", "charmed", "frightened", "grappled", "incapacitated", "poisoned", "prone", "restrained", "stunned", "unconscious", "stealthed"];

export function CharacterView({ ctx, c, tab }: { ctx: Ctx; c: Character; tab: string }) {
  const sheet = derive(c, ctx.data);
  const cls = ctx.data.classes[c.classId];
  const race = ctx.data.races.find((r) => r.id === c.race);
  const tabs = [["combat", "Combat"], ["abilities", cls.id === "priest" ? "Spells" : "Techniques"], ["sheet", "Sheet"], ["features", "Features"]];
  return (
    <div className="stack">
      <div className="row between wrap">
        <div>
          <h2>{c.name}</h2>
          <div className="muted">Level {c.level} {race?.name} {cls.name}</div>
        </div>
        <a className="button ghost" href={`#/c/${c.id}/edit`}>Edit</a>
      </div>
      <nav className="tabs">
        {tabs.map(([id, label]) => <a key={id} href={`#/c/${c.id}/${id}`} className={tab === id ? "on" : ""}>{label}</a>)}
      </nav>
      {tab === "combat" && <Combat ctx={ctx} c={c} sheet={sheet} />}
      {tab === "abilities" && <AbilityList ctx={ctx} c={c} sheet={sheet} />}
      {tab === "sheet" && <SheetTab ctx={ctx} c={c} sheet={sheet} />}
      {tab === "features" && <Features c={c} ctx={ctx} />}
    </div>
  );
}

function useAct(ctx: Ctx, c: Character) {
  const [error, setError] = useState("");
  const act = async (a: Record<string, unknown>) => {
    const err = await ctx.act(c.id, a);
    setError(err ?? "");
    return !err;
  };
  return { error, act, clear: () => setError("") };
}

// ----------------------------------------------------------------- combat

function Combat({ ctx, c, sheet }: { ctx: Ctx; c: Character; sheet: Sheet }) {
  const { error, act } = useAct(ctx, c);
  const [amount, setAmount] = useState("");
  const [rest, setRest] = useState<null | "short">(null);
  const [target, setTarget] = useState(c.state.comboTarget || "");
  const s = c.state;
  const n = Number(amount) || 0;

  return (
    <div className="stack">
      <section className="card">
        <Bar value={s.hp} max={sheet.hpMax} kind="hp" label={`${s.hp} / ${sheet.hpMax} HP${s.tempHp ? ` (+${s.tempHp} temp)` : ""}`} />
        <div className="row wrap">
          <input className="num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="Amount" />
          <button className="danger" disabled={!n} onClick={() => act({ type: "damage", amount: n }).then(() => setAmount(""))}>Damage</button>
          <button className="good" disabled={!n} onClick={() => act({ type: "heal", amount: n }).then(() => setAmount(""))}>Heal</button>
          <button disabled={!n} onClick={() => act({ type: "tempHp", amount: n }).then(() => setAmount(""))}>Temp HP</button>
        </div>
        <div className="row wrap small">
          <span>AC <strong>{sheet.ac}</strong></span>
          <span>Initiative <strong>{fmt(sheet.initiative)}</strong></span>
          <span>Hit Dice <strong>{sheet.hitDiceMax - s.hitDiceSpent}/{sheet.hitDiceMax}</strong> d{sheet.hitDie}</span>
          <span>{cls(c)} DC <strong>{sheet.dc}</strong></span>
        </div>
        {s.hp === 0 && (
          <div className="death">
            <strong>Death saves</strong> ✓ {s.deathSaves.successes} ✗ {s.deathSaves.failures}
            <button onClick={() => act({ type: "deathSave", d20: roll("1d20").total })}>Roll death save</button>
          </div>
        )}
      </section>

      <section className="card">
        <Bar value={s.resource} max={sheet.resource.max} kind={sheet.resource.kind} label={`${s.resource} / ${sheet.resource.max} ${sheet.resource.name}`} />
        {sheet.resource.kind === "rage" && (
          <div className="row wrap">
            <button onClick={() => act({ type: "gainResource", amount: 1, reason: "hit" })}>+1 I hit</button>
            <button onClick={() => act({ type: "gainResource", amount: 1, reason: "took damage" })}>+1 I was hit</button>
            <button className="ghost" onClick={() => act({ type: "gainResource", amount: -1 })}>−1</button>
          </div>
        )}
        {sheet.resource.kind === "energy" && (
          <>
            <div className="row wrap">
              <span>Combo Points</span>
              <span className="pips">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= s.comboPoints ? "on" : ""} />)}</span>
              {s.comboTarget && <span className="muted small">on {s.comboTarget}</span>}
            </div>
            <div className="row wrap">
              <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target" className="grow" aria-label="Combo target" />
              <button onClick={() => act({ type: "combo", amount: 1, target })}>+1</button>
              <button onClick={() => act({ type: "combo", amount: 2, target })}>+2</button>
              <button className="ghost" onClick={() => act({ type: "combo", amount: -5, target: s.comboTarget })}>Clear</button>
            </div>
          </>
        )}
        {sheet.resource.kind === "mana" && (
          <div className="row wrap">
            <button className="ghost" onClick={() => act({ type: "gainResource", amount: 1 })}>+1</button>
            <button className="ghost" onClick={() => act({ type: "gainResource", amount: -1 })}>−1</button>
            <span className="muted small">{s.manaSpentThisTurn ? "Mana spent this turn: Spiritual Flow regen is halved." : `Regen at end of turn: +${Math.max(1, sheet.mods.spi)}`}</span>
          </div>
        )}
        {sheet.stances.length > 0 && (
          <div className="chips">
            {sheet.stances.map((st) => (
              <button key={st.id} className={s.stance === st.id ? "chip on" : "chip"} title={st.text} onClick={() => act({ type: "changeStance", stanceId: st.id })}>{st.name}</button>
            ))}
          </div>
        )}
      </section>

      <section className="card turn">
        {!s.inCombat ? (
          <button className="primary big" onClick={() => act({ type: "startCombat" })}>Roll initiative</button>
        ) : (
          <>
            <span className="muted">Turn {s.turn}</span>
            <button className="primary big" onClick={() => act({ type: "endTurn" })}>End turn</button>
            <button className="ghost" onClick={() => act({ type: "endCombat" })}>End combat</button>
          </>
        )}
        <button onClick={() => setRest(rest ? null : "short")}>Short rest</button>
        <button onClick={() => confirm("Take a long rest? Everything is restored.") && act({ type: "longRest" })}>Long rest</button>
      </section>
      {rest && <ShortRest c={c} sheet={sheet} onRest={(o) => act({ type: "shortRest", ...o }).then(() => setRest(null))} />}
      {error && <p className="error">{error}</p>}

      {sheet.trackers.length > 0 && (
        <section className="card">
          <h3>Limited features</h3>
          <div className="trackers">
            {sheet.trackers.map((t) => {
              const left = t.max - (s.used[t.id] ?? 0);
              return (
                <div key={t.id} className="tracker">
                  <span>{t.name} <span className="muted small">{left}/{t.max} · {t.reset} rest</span></span>
                  {!t.abilities && <button disabled={left <= 0} onClick={() => act({ type: "useTracker", trackerId: t.id })}>Use</button>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <AbilityList ctx={ctx} c={c} sheet={sheet} compact />

      <section className="card">
        <h3>Conditions</h3>
        <div className="chips">
          {CONDITIONS.filter((x) => x !== "inner-fire" || c.classId === "priest").map((x) => (
            <button key={x} className={s.conditions.includes(x) ? "chip on" : "chip"} onClick={() => act({ type: "condition", condition: x })}>{x.replace("-", " ")}</button>
          ))}
        </div>
      </section>

      <LogPanel ctx={ctx} who={c.name} />
    </div>
  );
}

const cls = (c: Character) => (c.classId === "priest" ? "Spell" : "Save");

function ShortRest({ c, sheet, onRest }: { c: Character; sheet: Sheet; onRest: (o: { hitDice: number; drank: boolean }) => void }) {
  const left = sheet.hitDiceMax - c.state.hitDiceSpent;
  const [dice, setDice] = useState(0);
  const [drank, setDrank] = useState(true);
  return (
    <section className="card">
      <h3>Short rest (10 minutes)</h3>
      <div className="row wrap">
        <label>Spend Hit Dice (d{sheet.hitDie} {fmt(sheet.mods.sta)} each)
          <input type="number" className="num" min={0} max={left} value={dice} onChange={(e) => setDice(Math.max(0, Math.min(left, Number(e.target.value))))} />
        </label>
        <span className="muted small">{left} left</span>
        {sheet.resource.kind === "mana" && (
          <label className="check"><input type="checkbox" checked={drank} onChange={(e) => setDrank(e.target.checked)} /> Had a drink (full Mana; otherwise half)</label>
        )}
      </div>
      <button className="primary" onClick={() => onRest({ hitDice: dice, drank })}>Rest</button>
    </section>
  );
}

// ----------------------------------------------------------------- abilities

function AbilityList({ ctx, c, sheet, compact }: { ctx: Ctx; c: Character; sheet: Sheet; compact?: boolean }) {
  const { error, act } = useAct(ctx, c);
  const [open, setOpen] = useState<string | null>(null);
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState("");
  const list = sheet.abilities
    .filter((k) => !filter || k.ability.name.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => (a.ability.level ?? 0) - (b.ability.level ?? 0) || a.ability.name.localeCompare(b.ability.name));

  const status = (k: KnownAbility): string | null => {
    const a = k.ability;
    if (c.state.cooldowns[a.id]) return "Cooldown";
    const limit = a.sharedLimit ?? (a.perRest ? a.id : null);
    if (limit) {
      const max = a.sharedLimit ? sheet.trackers.find((t) => t.id === a.sharedLimit)?.max ?? 1 : 1;
      if ((c.state.used[limit] ?? 0) >= max) return "Used";
    }
    if ((k.cost ?? 0) > c.state.resource) return `Need ${k.cost}`;
    if (a.type === "Finisher" && c.state.comboPoints < 1) return "No CP";
    return null;
  };

  return (
    <section className="card">
      <div className="row between">
        <h3>{c.classId === "priest" ? "Spells" : "Techniques"}</h3>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search" className="search" aria-label="Search abilities" />
      </div>
      {error && <p className="error">{error}</p>}
      <ul className="abilities">
        {list.map((k) => {
          const a = k.ability;
          const st = status(k);
          return (
            <li key={a.id} className={st ? "dim" : ""}>
              <div className="row between">
                <button className="link name" onClick={() => setOpen(open === a.id ? null : a.id)}>
                  {a.name}
                  {!compact && a.level ? <span className="muted small"> · lvl {a.level}</span> : null}
                </button>
                <span className="meta small">
                  {k.dice && <span className="tag">{k.dice}</span>}
                  {k.cost != null && k.cost > 0 && <span className={`tag ${sheet.resource.kind}`}>{k.cost}{a.cost?.more ? "+" : ""} {sheet.resource.name}</span>}
                  {a.action && <span className="muted">{a.action}</span>}
                  {a.cooldown && <span className="muted">CD</span>}
                  {a.perRest && <span className="muted">1/{a.perRest} rest</span>}
                </span>
                {a.cost?.more && (
                  <input className="num tiny" type="number" min={0} value={extra[a.id] ?? 0} onChange={(e) => setExtra({ ...extra, [a.id]: Number(e.target.value) })} aria-label="Extra Rage" title="Extra Rage" />
                )}
                <button disabled={!!st} onClick={() => act({ type: "useAbility", abilityId: a.id, extra: extra[a.id] ?? 0 })}>{st ?? "Use"}</button>
              </div>
              {open === a.id && (
                <div className="rule">
                  <p className="muted small">{a.meta.join(" · ")}{k.rank > 1 ? ` · Rank ${["I", "II", "III"][k.rank - 1]}` : ""}</p>
                  <Text text={a.text} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ----------------------------------------------------------------- sheet

function SheetTab({ ctx, c, sheet }: { ctx: Ctx; c: Character; sheet: Sheet }) {
  const [notes, setNotes] = useState(c.notes);
  const [saved, setSaved] = useState(true);
  const saveNotes = async () => {
    await call(`/characters/${c.id}`, "PUT", { ...c, notes });
    setSaved(true);
  };
  const bg = ctx.data.backgrounds.find((b) => b.id === c.background);
  return (
    <div className="stack">
      <section className="card">
        <div className="scores">
          {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((id) => (
            <div key={id} className="score">
              <span className="muted small">{NAMES[id]}</span>
              <strong>{fmt(sheet.mods[id])}</strong>
              <span>{sheet.scores[id]}</span>
            </div>
          ))}
        </div>
        <div className="row wrap small">
          <span>Proficiency <strong>{fmt(sheet.proficiencyBonus)}</strong></span>
          <span>HP <strong>{sheet.hpMax}</strong></span>
          <span>{sheet.resource.name} <strong>{sheet.resource.max}</strong></span>
          <span>{c.classId === "priest" ? "Spell attack" : "Technique"} <strong>{fmt(sheet.spellAttack)}</strong>, DC <strong>{sheet.dc}</strong></span>
        </div>
      </section>

      <section className="card">
        <h3>Armor Class {sheet.ac}</h3>
        <p className="small">{sheet.acParts.map((p) => `${p.label} ${p.value >= 0 && p !== sheet.acParts[0] ? "+" : ""}${p.value}`).join(" · ")}</p>
      </section>

      {sheet.attacks.length > 0 && (
        <section className="card">
          <h3>Attacks</h3>
          <table>
            <tbody>
              {sheet.attacks.map((a, i) => (
                <tr key={i}>
                  <td>{a.name}</td>
                  <td><button className="ghost" onClick={() => { const r = roll(`1d20 + ${a.bonus}`); ctx.say(`${c.name} attacks with ${a.name}: ${r.total} (d20 ${r.rolls[0]})`); }}>{fmt(a.bonus)}</button></td>
                  <td><button className="ghost" onClick={() => { const expr = a.damage.split(" ").filter((x) => /^[\d+d-]+$/.test(x)).join(""); const r = roll(expr); ctx.say(`${c.name} hits with ${a.name} for ${r.total}`); }}>{a.damage}</button></td>
                  <td className="muted small">{a.properties.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="card cols">
        <div>
          <h3>Saving throws</h3>
          <ul className="plain">
            {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((id) => (
              <li key={id}>
                <button className="link" onClick={() => { const r = roll(`1d20 + ${sheet.saves[id].bonus}`); ctx.say(`${c.name}: ${NAMES[id]} save ${r.total}`); }}>
                  {sheet.saves[id].proficient ? "●" : "○"} {NAMES[id]} {fmt(sheet.saves[id].bonus)}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Skills</h3>
          <ul className="plain">
            {sheet.skills.map((s) => (
              <li key={s.name}>
                <button className="link" onClick={() => { const r = roll(`1d20 + ${s.bonus}`); ctx.say(`${c.name}: ${s.name} ${r.total}`); }}>
                  {s.expertise ? "◆" : s.proficient ? "●" : "○"} {s.name} {fmt(s.bonus)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card">
        <h3>Coins and items</h3>
        <p><strong>{formatMoney(c.money ?? 0)}</strong></p>
        {(c.inventory ?? []).filter(Boolean).length > 0
          ? <ul className="plain small">{c.inventory.filter(Boolean).map((i, n) => <li key={n}>{i}</li>)}</ul>
          : <p className="muted small">No items yet.</p>}
      </section>

      {bg && (
        <section className="card">
          <h3>{bg.name}</h3>
          <p className="small">{bg.feature ? <><strong>{bg.feature.name}.</strong> {bg.feature.text}</> : bg.description}</p>
        </section>
      )}

      <section className="card">
        <h3>Notes</h3>
        <textarea rows={6} value={notes} onChange={(e) => { setNotes(e.target.value); setSaved(false); }} />
        <button disabled={saved} onClick={saveNotes}>{saved ? "Saved" : "Save notes"}</button>
      </section>
    </div>
  );
}

function Features({ c, ctx }: { c: Character; ctx: Ctx }) {
  const cls = ctx.data.classes[c.classId];
  const race = ctx.data.races.find((r) => r.id === c.race);
  return (
    <div className="stack">
      <section className="card">
        <h3>{cls.name} features</h3>
        {cls.features.filter((f) => f.levels[0] <= c.level).map((f) => (
          <details key={f.id}>
            <summary>{f.name} <span className="muted small">level {f.levels.filter((l) => l <= c.level).join(", ")}</span></summary>
            <Text text={f.text} />
          </details>
        ))}
        <h4 className="muted">Coming up</h4>
        {cls.features.filter((f) => f.levels[0] > c.level).slice(0, 4).map((f) => (
          <p key={f.id} className="muted small">Level {f.levels[0]}: {f.name}</p>
        ))}
      </section>
      {race && (
        <section className="card">
          <h3>{race.name} traits</h3>
          {race.traits.map((t) => (
            <details key={t.name}><summary>{t.name}</summary><Text text={t.text} /></details>
          ))}
        </section>
      )}
    </div>
  );
}
