// The DM's battle screen: turn order on the left, the selected creature in the middle, and monsters to add
// (from the bestiary, built from the level table, or a saved premade encounter).

import { useEffect, useMemo, useState } from "react";
import {
  actingNow,
  areaOfMonsterFeature,
  buildMonster, conditionInfo, CONDITIONS, derive, exampleMonsters, roll,
  type Character, type EncounterEntry, type Grade, type MonsterAttack, type MonsterDef, type PremadeEncounter,
} from "@azeroth/rules";
import { call } from "./api";
import { PlaceButton } from "./areaCast";
import type { Ctx } from "./App";
import { Bar } from "./CharacterList";
import { LogPanel } from "./LogPanel";
import { LootDialog, lootSources } from "./Loot";
import { EncounterGenerator, RosterBrowser } from "./EncounterGen";

const GRADES: { id: Grade; name: string }[] = [
  { id: "normal", name: "Normal" }, { id: "elite", name: "Elite" }, { id: "rare", name: "Rare elite" }, { id: "boss", name: "Boss" },
];
const TYPES = ["Beast", "Humanoid", "Undead", "Demon", "Elemental", "Dragonkin", "Giant", "Mechanical"];
const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export function Battle({ ctx }: { ctx: Ctx }) {
  const e = ctx.encounter;
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  // Ticks at once; the server's copy follows.
  const [groupOn, setGroupOn] = useState(!!e?.groupTurns);
  useEffect(() => { setGroupOn(!!e?.groupTurns); }, [e?.groupTurns]);
  const [loot, setLoot] = useState<{ sources: ReturnType<typeof lootSources>; party: string[] } | null>(null);
  const op = async (body: Record<string, unknown>) => {
    try { await call("/encounter", "POST", body); setError(""); return true; } catch (err) { setError((err as Error).message); return false; }
  };
  if (ctx.account.role !== "dm") return <p className="muted">The battle screen is for the DM.</p>;
  const entries = e?.entries ?? [];
  const acting = e ? actingNow(e) : [];
  const sel = entries.find((x) => x.key === selected) ?? (e?.active ? entries[e.turn] : undefined);
  // With grouped turns, a group of monsters acts together: show all of them (unless the DM picked someone).
  const group = !selected && acting.length > 1 ? acting : null;
  const character = sel?.characterId ? ctx.characters.find((c) => c.id === sel.characterId) : undefined;

  return (
    <div className="battle">
      <section className="card battle-order">
        <div className="row between wrap">
          <h3>{e?.active ? `Round ${e.round}` : "No fight yet"}</h3>
          {e?.active && (
            <div className="row">
              <button className="ghost small" onClick={() => op({ op: "prev" })}>◀</button>
              <button className="primary" onClick={() => op({ op: "next" })}>Next turn ▶</button>
            </div>
          )}
        </div>
        <ol className="order">
          {entries.map((x, i) => <OrderRow key={x.key} ctx={ctx} x={x} now={!!e?.active && (i === e.turn || acting.some((y) => y.key === x.key))} picked={sel?.key === x.key} onPick={() => setSelected(x.key)} />)}
        </ol>
        {!entries.length && <p className="muted small">Add monsters below. Players join by tapping Roll initiative.</p>}
        <div className="row wrap speed-row">
          <button className="small" title="A prompt on each player's phone whose hero isn't in the fight yet" onClick={async () => {
            try { const r = await call<{ asked: string[] }>("/encounter", "POST", { op: "callInitiative" }); setError(r.asked.length ? "" : "Everyone in the party has already rolled."); } catch (err) { setError((err as Error).message); }
          }}>📣 Everyone roll initiative</button>
          <button className="small ghost" title="Roll for heroes who haven't yet (players who are away)" onClick={() => op({ op: "rollMissing" })}>🎲 Roll for the rest</button>
          <label className="check small" title="Copies of the same monster (one initiative) act as one turn: you run them together">
            <input type="checkbox" checked={groupOn} onChange={(ev) => { setGroupOn(ev.target.checked); void op({ op: "groupTurns", on: ev.target.checked }); }} /> Group identical monsters
          </label>
        </div>
        <div className="row wrap">
          {e?.active && (
            <button className="ghost" onClick={async () => {
              if (!confirm("End the fight? Everyone leaves combat and the monsters are cleared. The loot window opens next.")) return;
              const sources = lootSources(entries);
              const party = entries.filter((x) => x.characterId).map((x) => x.characterId!);
              if (await op({ op: "end" })) setLoot(sources.length ? { sources, party } : null);
            }}>End fight</button>
          )}
          <button className="ghost" onClick={() => setLoot({ sources: lootSources(entries), party: entries.filter((x) => x.characterId).map((x) => x.characterId!) })}>Loot</button>
          {entries.some((x) => x.monster?.hidden && x.monster.hpCurrent > 0) && (
            <button className="primary" title="Move every hidden monster from the GM layer onto the map for the players"
              onClick={async () => { for (const x of entries.filter((y) => y.monster?.hidden)) await op({ op: "monster", key: x.key, hidden: false }); }}>👁 Reveal all monsters</button>
          )}
        </div>
        {loot && <LootDialog ctx={ctx} initial={loot.sources} partyIds={loot.party} onClose={() => setLoot(null)} />}
        {error && <p className="error">{error}</p>}
      </section>

      <div className="battle-main">
        {group ? (
          <>
            <p className="small muted group-note">This turn: <strong>{acting[0].name.replace(/ \d+$/, "")} ×{acting.length}</strong>, together.</p>
            {group.map((x) => <MonsterPanel key={x.key} ctx={ctx} x={x} op={op} />)}
          </>
        ) : sel?.monster && <MonsterPanel ctx={ctx} x={sel} op={op} />}
        {character && <PlayerPanel ctx={ctx} c={character} />}
        {!sel && <section className="card"><p className="muted">Pick someone in the turn order to see them here.</p></section>}
        <AddMonsters ctx={ctx} op={op} />
        <LogPanel ctx={ctx} />
      </div>
    </div>
  );
}

function OrderRow({ ctx, x, now, picked, onPick }: { ctx: Ctx; x: EncounterEntry; now: boolean; picked: boolean; onPick: () => void }) {
  const m = x.monster;
  const c = x.characterId ? ctx.characters.find((y) => y.id === x.characterId) : undefined;
  const sheet = c ? derive(c, ctx.data) : undefined;
  const hp = m ? m.hpCurrent : c?.state.hp ?? 0;
  const max = m ? m.hp : sheet?.hpMax ?? 1;
  const down = hp <= 0;
  return (
    <li className={`${now ? "now" : ""} ${picked ? "picked" : ""} ${down ? "down" : ""}`} onClick={onPick}>
      <span className="init">{x.init}</span>
      <span className="grow">
        <span className="row between">
          <span>{x.name}{m?.hidden ? " 👁‍🗨" : ""}</span>
          <span className="small muted">AC {m ? m.ac : sheet?.ac}</span>
        </span>
        <span className="hpline"><i style={{ width: `${Math.max(0, Math.min(100, (hp / max) * 100))}%`, background: m ? "#b0413e" : undefined }} /></span>
        <span className="small muted">{hp}/{max} HP{m ? "" : " · player"}{down ? " · down" : hp <= max / 2 ? " · bloodied" : ""}</span>
      </span>
    </li>
  );
}

// ----------------------------------------------------------------- a monster

export function MonsterPanel({ ctx, x, op }: { ctx: Ctx; x: EncounterEntry; op: (b: Record<string, unknown>) => Promise<boolean> }) {
  const m = x.monster!;
  const [amount, setAmount] = useState("");
  const [attacking, setAttacking] = useState<MonsterAttack | null>(null);
  const [notes, setNotes] = useState(m.notes ?? "");
  useEffect(() => setNotes(m.notes ?? ""), [x.key]);
  const n = Number(amount) || 0;
  return (
    <section className="card monster">
      <div className="row between wrap">
        <div>
          <h2>{m.name}</h2>
          <p className="muted small">Level {m.level} {GRADES.find((g) => g.id === m.grade)?.name} {m.type}</p>
        </div>
        <div className="row wrap">
          <label className="check small"><input type="checkbox" checked={!!m.hidden} onChange={(ev) => op({ op: "monster", key: x.key, hidden: ev.target.checked })} /> Hidden from players</label>
          <button className="ghost small" onClick={() => confirm(`Remove ${m.name} from the fight?`) && op({ op: "remove", key: x.key })}>Remove</button>
        </div>
      </div>
      <div className="row">
        <div className="grow"><Bar value={m.hpCurrent} max={m.hp} kind="hp monster-hp" label={`${m.hpCurrent} / ${m.hp} HP${m.hpCurrent <= 0 ? " · down" : m.hpCurrent <= m.hp / 2 ? " · Bloodied" : ""}`} /></div>
        <span className="ac-pill">AC {m.ac}</span>
      </div>
      <div className="row wrap">
        <input className="num" inputMode="numeric" value={amount} onChange={(ev) => setAmount(ev.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="Amount" />
        <button className="danger" disabled={!n} onClick={() => op({ op: "monster", key: x.key, damage: n }).then(() => setAmount(""))}>Damage</button>
        <button className="good" disabled={!n} onClick={() => op({ op: "monster", key: x.key, heal: n }).then(() => setAmount(""))}>Heal</button>
        <span className="small muted">Saves {sign(m.saves)} · Save DC {m.dc} · Initiative {sign(m.initBonus)}</span>
      </div>

      <h4>Attacks</h4>
      {m.attacks.map((a, i) => (
        <div key={i} className="row wrap attack">
          <span className="grow"><strong>{a.name}</strong>{a.count > 1 ? ` ×${a.count}` : ""} <span className="muted small">{sign(a.bonus)} to hit · {a.damage}</span></span>
          <button className="primary small" onClick={() => setAttacking(a)}>Attack</button>
        </div>
      ))}
      {!m.attacks.length && <p className="muted small">No attacks listed.</p>}

      {m.features.length > 0 && (
        <>
          <h4>Features</h4>
          {m.features.map((f, i) => {
            const ar = areaOfMonsterFeature(f);
            return (
              <div key={i}>
                <p className="small"><strong>{f.name}.</strong> {f.text}</p>
                {ar && <PlaceButton ctx={ctx} area={ar} source={{ kind: "monster", entryKey: x.key, feature: f.name }} who={m.name} label={`📍 Place ${ar.name}`} />}
              </div>
            );
          })}
        </>
      )}

      <h4>Conditions</h4>
      <div className="chips">
        {CONDITIONS.filter((c) => !c.classes).map((c) => (
          <button key={c.id} className={m.conditions.includes(c.id) ? "chip on" : "chip"} title={c.text} onClick={() => op({ op: "monster", key: x.key, condition: c.id })}>{c.name}</button>
        ))}
      </div>
      {m.conditions.map((id) => <p key={id} className="small"><strong>{conditionInfo(id)?.name}.</strong> {conditionInfo(id)?.text}</p>)}

      <label>Notes
        <textarea rows={2} value={notes} onChange={(ev) => setNotes(ev.target.value)} onBlur={() => notes !== (m.notes ?? "") && op({ op: "monster", key: x.key, notes })} />
      </label>

      {attacking && <MonsterAttackDialog ctx={ctx} name={m.name} attack={attacking} onClose={() => setAttacking(null)} />}
    </section>
  );
}

/** A monster attacks a player: pick the target, roll to hit against their AC, roll damage, apply it to their sheet. */
function MonsterAttackDialog({ ctx, name, attack, onClose }: { ctx: Ctx; name: string; attack: MonsterAttack; onClose: () => void }) {
  const targets = ctx.characters.filter((c) => c.state.inCombat || true).map((c) => ({ c, ac: derive(c, ctx.data).ac }));
  const [target, setTarget] = useState(targets.find((t) => t.c.state.inCombat)?.c.id ?? targets[0]?.c.id ?? "");
  const [n, setN] = useState(1);
  const [nat, setNat] = useState<number | null>(null);
  const [manual, setManual] = useState("");
  const [dmg, setDmg] = useState<number | null>(null);
  const [dmgManual, setDmgManual] = useState("");
  const t = targets.find((x) => x.c.id === target);
  const total = nat != null ? nat + attack.bonus : null;
  const hit = nat != null && t ? nat === 20 || (nat !== 1 && total! >= t.ac) : false;
  const crit = nat === 20;
  const expr = attack.damage.replace(/[a-z]+$/i, "").trim();
  const dmgExpr = crit ? expr.replace(/(\d*)d(\d+)/g, (_m, k, d) => `${2 * Number(k || 1)}d${d}`) : expr;
  const toHit = (v: number) => {
    setNat(v);
    ctx.say(`${name} attacks ${t?.c.name ?? "?"} with ${attack.name}: ${v + attack.bonus} to hit (d20 ${v} ${sign(attack.bonus)}) vs AC ${t?.ac}: ${v === 20 ? "critical hit!" : v !== 1 && v + attack.bonus >= (t?.ac ?? 99) ? "hit" : "miss"}.`);
  };
  const apply = async (amount: number) => {
    if (t) await call("/party/hp", "POST", { ids: [t.c.id], kind: "damage", amount, hit: true, crit }); // a hit can wear their gear
    next();
  };
  const next = () => {
    if (n < attack.count) { setN(n + 1); setNat(null); setManual(""); setDmg(null); setDmgManual(""); }
    else onClose();
  };
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog" role="dialog" aria-label={`${name} attacks`} onClick={(ev) => ev.stopPropagation()}>
        <div className="row between">
          <h3>{name}: {attack.name}{attack.count > 1 ? ` (${n} of ${attack.count})` : ""}</h3>
          <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <label>Target
          <select value={target} onChange={(ev) => { setTarget(ev.target.value); setNat(null); }}>
            {targets.map((x) => <option key={x.c.id} value={x.c.id}>{x.c.name} (AC {x.ac}, {x.c.state.hp} HP)</option>)}
          </select>
        </label>
        {nat == null ? (
          <>
            <p className="expr">1d20 {sign(attack.bonus)}</p>
            <button className="primary big wide" onClick={() => toHit(roll("1d20").rolls[0])}>Roll to hit</button>
            <form className="row" onSubmit={(ev) => { ev.preventDefault(); const v = Number(manual); if (v >= 1 && v <= 20) toHit(v); }}>
              <input className="grow" inputMode="numeric" value={manual} onChange={(ev) => setManual(ev.target.value.replace(/\D/g, ""))} placeholder="My d20 showed…" aria-label="Your d20" />
              <button disabled={!manual}>Use my roll</button>
            </form>
          </>
        ) : (
          <>
            <p className="total">{total}</p>
            <p className={`center-text ${hit ? "crit-text" : "fumble-text"}`}>{crit ? "Critical hit!" : hit ? `Hits AC ${t?.ac}` : `Misses AC ${t?.ac}`}</p>
            {hit ? (
              dmg == null ? (
                <>
                  <p className="expr">{dmgExpr}{crit ? " (critical)" : ""}</p>
                  <button className="primary big wide" onClick={() => { const r = roll(dmgExpr); setDmg(r.total); }}>Roll damage</button>
                  <form className="row" onSubmit={(ev) => { ev.preventDefault(); if (dmgManual) setDmg(Number(dmgManual)); }}>
                    <input className="grow" inputMode="numeric" value={dmgManual} onChange={(ev) => setDmgManual(ev.target.value.replace(/\D/g, ""))} placeholder="My damage total…" aria-label="Your damage" />
                    <button disabled={!dmgManual}>Use mine</button>
                  </form>
                </>
              ) : (
                <>
                  <p className="center-text"><strong className="big">{dmg}</strong> damage</p>
                  <button className="danger big wide" onClick={() => apply(dmg)}>Apply {dmg} damage to {t?.c.name}</button>
                  <button className="ghost" onClick={next}>Don't apply</button>
                </>
              )
            ) : (
              <button className="primary" onClick={next}>{n < attack.count ? "Next attack" : "Done"}</button>
            )}
            {hit && <button className="ghost small" onClick={() => setNat(1)}>Actually a miss</button>}
          </>
        )}
      </div>
    </div>
  );
}

function PlayerPanel({ ctx, c }: { ctx: Ctx; c: Character }) {
  const s = derive(c, ctx.data);
  const [amount, setAmount] = useState("");
  const n = Number(amount) || 0;
  const hp = (kind: "damage" | "heal") => call("/party/hp", "POST", { ids: [c.id], kind, amount: n }).then(() => setAmount(""));
  return (
    <section className="card">
      <div className="row between">
        <div>
          <h2>{c.name}</h2>
          <p className="muted small">Level {c.level} {ctx.data.classes[c.classId]?.name}</p>
        </div>
        <a className="button ghost" href={`#/c/${c.id}/combat`}>Open sheet</a>
      </div>
      <div className="row">
        <div className="grow"><Bar value={c.state.hp} max={s.hpMax} kind="hp" temp={c.state.tempHp} label={`${c.state.hp} / ${s.hpMax} HP${c.state.tempHp ? ` + ${c.state.tempHp}` : ""}`} /></div>
        <span className="ac-pill">AC {s.ac}</span>
      </div>
      <Bar value={c.state.resource} max={s.resource.max} kind={`${s.resource.kind} slim`} label={`${c.state.resource} / ${s.resource.max} ${s.resource.name}`} />
      <div className="row wrap">
        <input className="num" inputMode="numeric" value={amount} onChange={(ev) => setAmount(ev.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="Amount" />
        <button className="danger" disabled={!n} onClick={() => hp("damage")}>Damage</button>
        <button className="good" disabled={!n} onClick={() => hp("heal")}>Heal</button>
      </div>
      <p className="small muted">{[...c.state.conditions.map((x) => conditionInfo(x)?.name ?? x), ...c.state.buffs.map((b) => b.name)].join(" · ") || "No conditions or buffs."}</p>
    </section>
  );
}

// ----------------------------------------------------------------- adding monsters

function AddMonsters({ ctx, op }: { ctx: Ctx; op: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [tab, setTab] = useState<"generate" | "bestiary" | "build" | "premade">("generate");
  // New monsters start on the GM layer of the map (hidden from players) until the DM reveals them.
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem("azeroth.addHidden") !== "0"; } catch { return true; } });
  const examples = useMemo(() => exampleMonsters(ctx.data.bestiary), [ctx.data]);
  const partySize = Math.max(1, ctx.characters.length);
  const [count, setCount] = useState<Record<string, number>>({});
  // Build from the table
  const [name, setName] = useState("Riverpaw Gnoll");
  const [level, setLevel] = useState(3);
  const [grade, setGrade] = useState<Grade>("normal");
  const [type, setType] = useState("Humanoid");
  const [dtype, setDtype] = useState("slashing");
  const [n, setN] = useState(3);
  const built = buildMonster(ctx.data.bestiary, { name, level, grade, type, partySize, damageType: dtype });
  const add = (def: MonsterDef, k: number, hiddenOverride?: boolean) => op({ op: "addMonsters", def, count: k, hidden: hiddenOverride ?? hidden });

  return (
    <section className="card">
      <div className="row between wrap">
        <h3>Add monsters</h3>
        <label className="check small"><input type="checkbox" checked={hidden} onChange={(ev) => { setHidden(ev.target.checked); try { localStorage.setItem("azeroth.addHidden", ev.target.checked ? "1" : "0"); } catch { /* private mode */ } }} /> Add hidden (GM layer)</label>
      </div>
      <nav className="tabs">
        {([["generate", "Generate"], ["bestiary", "Bestiary"], ["build", "Build from the table"], ["premade", "Premade encounters"]] as const).map(([id, label]) => (
          <a key={id} href="#/battle" className={tab === id ? "on" : ""} onClick={(ev) => { ev.preventDefault(); setTab(id); }}>{label}</a>
        ))}
      </nav>

      {tab === "build" && (
        <div className="stack-sm">
          <div className="fields">
            <label>Name<input value={name} onChange={(ev) => setName(ev.target.value)} /></label>
            <label>Level<input type="number" min={1} max={20} value={level} onChange={(ev) => setLevel(Math.max(1, Math.min(20, Number(ev.target.value) || 1)))} /></label>
            <label>Grade<select value={grade} onChange={(ev) => setGrade(ev.target.value as Grade)}>{GRADES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
            <label>Type<select value={type} onChange={(ev) => setType(ev.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>Damage type<select value={dtype} onChange={(ev) => setDtype(ev.target.value)}>{["slashing", "piercing", "bludgeoning", "fire", "frost", "nature", "shadow", "arcane", "holy"].map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>How many<input type="number" min={1} max={20} value={n} onChange={(ev) => setN(Math.max(1, Math.min(20, Number(ev.target.value) || 1)))} /></label>
          </div>
          <StatLine def={built} />
          {grade === "boss" && <p className="muted small">Boss built for a party of {partySize}.</p>}
          <button className="primary" onClick={() => add(built, n)}>Add {n > 1 ? `${n} × ` : ""}{built.name}</button>
        </div>
      )}

      {tab === "generate" && <EncounterGenerator ctx={ctx} add={add} />}

      {tab === "bestiary" && <RosterBrowser ctx={ctx} add={add} />}
      {tab === "bestiary" && (
        <details className="small"><summary className="muted">Chapter 9's example monsters</summary>
        <ul className="bags">
          {examples.map((m) => (
            <li key={m.name} className="row between wrap">
              <span className="grow"><strong>{m.name}</strong><br /><StatLine def={m} /></span>
              <input className="num tiny" type="number" min={1} value={count[m.name] ?? 1} onChange={(ev) => setCount({ ...count, [m.name]: Math.max(1, Number(ev.target.value) || 1) })} aria-label={`How many ${m.name}`} />
              <button onClick={() => add(m, count[m.name] ?? 1)}>Add</button>
            </li>
          ))}
        </ul>
        </details>
      )}

      {tab === "premade" && <Premades ctx={ctx} op={op} hidden={hidden} />}
    </section>
  );
}

function StatLine({ def }: { def: MonsterDef }) {
  return (
    <span className="small muted">
      Level {def.level} {GRADES.find((g) => g.id === def.grade)?.name} · HP {def.hp} · AC {def.ac} ·{" "}
      {def.attacks.map((a) => `${a.count > 1 ? `${a.count}× ` : ""}${a.name} ${sign(a.bonus)} (${a.damage})`).join(", ")} · DC {def.dc}
    </span>
  );
}

function Premades({ ctx, op, hidden }: { ctx: Ctx; op: (b: Record<string, unknown>) => Promise<boolean>; hidden: boolean }) {
  const [list, setList] = useState<PremadeEncounter[]>([]);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const load = () => call<{ premades: PremadeEncounter[] }>("/premades").then((r) => setList(r.premades)).catch((e) => setError((e as Error).message));
  useEffect(() => { load(); }, []);
  // Group the monsters now in the fight by their stat block ("Gnoll 1", "Gnoll 2" -> Gnoll ×2).
  const current = (ctx.encounter?.entries ?? []).filter((x) => x.monster);
  const groups = Object.values(current.reduce<Record<string, { def: MonsterDef; count: number }>>((acc, x) => {
    const base = x.monster!.name.replace(/ \d+$/, "");
    const { hpCurrent: _h, conditions: _c, hidden: _hd, ...def } = x.monster!;
    acc[base] = acc[base] ? { ...acc[base], count: acc[base].count + 1 } : { def: { ...def, name: base }, count: 1 };
    return acc;
  }, {}));
  const save = async () => {
    try {
      await call("/premades", "POST", { name, notes, groups });
      setName(""); setNotes(""); load();
    } catch (e) { setError((e as Error).message); }
  };
  return (
    <div className="stack-sm">
      {list.length ? (
        <ul className="bags">
          {list.map((p) => (
            <li key={p.id} className="row between wrap">
              <span className="grow"><strong>{p.name}</strong><br /><span className="small muted">{p.groups.map((g) => `${g.count}× ${g.def.name}`).join(", ")}{p.notes ? ` · ${p.notes}` : ""}</span></span>
              <button className="primary small" onClick={() => op({ op: "loadPremade", id: p.id, hidden })}>Start</button>
              <button className="ghost small" onClick={() => confirm(`Delete "${p.name}"?`) && call(`/premades/${p.id}`, "DELETE").then(load)}>Delete</button>
            </li>
          ))}
        </ul>
      ) : <p className="muted small">No saved encounters yet.</p>}
      <h4>Save the monsters now in the fight as an encounter</h4>
      {groups.length ? (
        <>
          <p className="small muted">{groups.map((g) => `${g.count}× ${g.def.name}`).join(", ")}</p>
          <div className="fields">
            <label>Name<input value={name} onChange={(ev) => setName(ev.target.value)} placeholder="Hogger's camp" /></label>
            <label>Notes<input value={notes} onChange={(ev) => setNotes(ev.target.value)} placeholder="Elwynn Forest, behind the farm" /></label>
          </div>
          <button disabled={!name.trim()} onClick={save}>Save encounter</button>
        </>
      ) : <p className="muted small">Add monsters to the fight first (Build or Bestiary), then save them here to reuse.</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
