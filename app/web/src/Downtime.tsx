// The Downtime tab (Chapter 5): days the DM gives between adventures, spent on activities, plus the
// character's professions, their renown with each faction (Chapter 8) and a log of what they did.

import { useState } from "react";
import {
  activitiesFor, BAND_NAMES, dcFor, derive, downtimeOf, formatMoney, nextStanding, PET_TRICKS, perksAt, petTrickLimit,
  professionBonus, professionsOf, renownOf, RENOWN_FACTIONS, standingOf, type Activity, type Character, type DowntimeOptions,
} from "@azeroth/rules";
import { ItemLink } from "./ItemInfo";
import type { Ctx } from "./App";
import { ProfessionsTab } from "./Professions";

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export function DowntimeTab({ ctx, c }: { ctx: Ctx; c: Character }) {
  const d = ctx.data;
  const dm = ctx.account.role === "dm";
  const dt = downtimeOf(c);
  const [give, setGive] = useState(5);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState("");
  const perks = c.state.buffs.filter((b) => ["Rested", "Sharp", "Blessed", "Bruised", "Unhappy pet"].includes(b.name));

  return (
    <div className="stack">
      <section className="card">
        <div className="row between wrap">
          <h3>🏕 Downtime <span className={`tag ${dt.days ? "" : "muted"}`}>{dt.days} day{dt.days === 1 ? "" : "s"} to spend</span></h3>
          {dm && (
            <span className="row">
              <input className="num tiny" type="number" min={1} max={30} value={give} onChange={(e) => setGive(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} aria-label="Days to give" />
              <button className="small" onClick={() => ctx.act(c.id, { type: "grantDowntime", days: give })}>Give {c.name} {give} day{give === 1 ? "" : "s"}</button>
            </span>
          )}
        </div>
        <p className="muted small">
          Between adventures your DM gives downtime days (a week in town is 5). Spend them below: each activity takes days and usually one check
          (DC 12 unless it says otherwise). Miss by 5 or roll a 1: a setback. Beat it by 10 or roll a 20: a great success.
          {!dt.days && !dm && " Ask your DM for downtime."}
        </p>
        {perks.length > 0 && <div className="chips">{perks.map((b) => <span key={b.id} className="chip on" title={b.text}>{b.name}</span>)}</div>}
        {error && <p className="error" onClick={() => setError("")}>{error}</p>}
      </section>

      <section className="card">
        <h3>Activities</h3>
        <div className="activities">
          {activitiesFor(c).map((a) => (
            <ActivityCard key={a.id} ctx={ctx} c={c} a={a} open={open === a.id} onOpen={() => { setOpen(open === a.id ? null : a.id); setError(""); }}
              onDone={(err) => { if (err) setError(err); else setOpen(null); }} />
          ))}
        </div>
      </section>

      <Renown ctx={ctx} c={c} />

      {dt.log.length > 0 && (
        <section className="card">
          <h3>What {c.name} did</h3>
          <ul className="plain downtime-log">
            {[...dt.log].reverse().slice(0, 15).map((e, i) => (
              <li key={i} className={e.roll ? `band-${e.roll.band}` : ""}>
                <strong>{e.activity}</strong>{e.days ? <span className="muted small"> · {e.days} day{e.days === 1 ? "" : "s"}</span> : null}
                {e.roll && <span className="tag small">{e.roll.total} vs DC {e.roll.dc}: {BAND_NAMES[e.roll.band]}</span>}
                {e.coin ? <span className={`small ${e.coin > 0 ? "good-text" : "warn-text"}`}> {e.coin > 0 ? "+" : "−"}{formatMoney(Math.abs(e.coin))}</span> : null}
                <div className="small">{e.text}</div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <h3>Professions</h3>
      <ProfessionsTab ctx={ctx} c={c} />
    </div>
  );
}

/** One activity: what it takes, its choices, and the check. */
function ActivityCard({ ctx, c, a, open, onOpen, onDone }: { ctx: Ctx; c: Character; a: Activity; open: boolean; onOpen: () => void; onDone: (err: string | null) => void }) {
  const d = ctx.data;
  const sheet = derive(c, d);
  const dt = downtimeOf(c);
  const [opts, setOpts] = useState<DowntimeOptions>({});
  const [skill, setSkill] = useState("");
  const canAfford = dt.days >= a.days;
  const dc = dcFor(c, a);
  const cost = a.cost?.(c, opts) ?? 0;

  // The check: which skills it can use, and the bonus for each.
  const choices: { id: string; label: string; bonus: number }[] = [];
  if (a.skills?.includes("attack")) {
    const best = Math.max(...sheet.attacks.map((w) => w.bonus), sheet.proficiencyBonus + sheet.mods.str);
    choices.push({ id: "attack", label: "Best attack", bonus: best });
  } else if (a.skills?.includes("*")) {
    for (const p of professionsOf(c, d)) choices.push({ id: `prof:${p.id}`, label: p.def.name, bonus: professionBonus(c, d, p.id) });
    for (const s of sheet.skills) choices.push({ id: s.name, label: s.name, bonus: s.bonus });
  } else for (const s of a.skills ?? []) {
    const k = sheet.skills.find((x) => x.name === s);
    if (k) choices.push({ id: s, label: s, bonus: k.bonus });
  }
  choices.sort((x, y) => y.bonus - x.bonus);
  const pick = choices.find((x) => x.id === skill) ?? choices[0];

  const send = (roll?: { total: number; nat: number }) =>
    ctx.act(c.id, { type: "downtime", activity: a.id, options: opts, ...(roll ? { total: roll.total, nat: roll.nat } : {}) }).then(onDone);
  const go = () => {
    if (!pick) return send();
    ctx.roll({ title: `${a.name} (${pick.label})`, dice: `1d20 + ${pick.bonus}`, who: c.name, onResult: (total, nat) => send({ total, nat: nat[0] ?? 0 }) });
  };

  const items = c.inventory.filter((i) => (i.loot?.value ?? 0) > 0);
  const gatherers = professionsOf(c, d).filter((p) => ["herbalism", "mining", "fishing"].includes(p.id));
  const known = dt.petTricks ?? [];

  return (
    <div className={`activity ${open ? "open" : ""} ${canAfford ? "" : "dim"}`}>
      <button className="activity-head" onClick={onOpen} aria-expanded={open}>
        <strong>{a.name}</strong>
        <span className="muted small">{a.days ? `${a.days} day${a.days > 1 ? "s" : ""}` : "no time"}{a.skills?.length ? ` · DC ${dc}` : ""}</span>
      </button>
      {open && (
        <div className="stack-sm">
          <p className="small">{a.summary}</p>
          {a.id === "gather" && (
            <label className="small">Where
              <select value={opts.profession ?? ""} onChange={(e) => setOpts({ ...opts, profession: e.target.value })} aria-label="Gathering profession">
                <option value="">Choose…</option>
                {gatherers.map((p) => <option key={p.id} value={p.id}>{p.def.name}</option>)}
              </select>
            </label>
          )}
          {(a.id === "learn" || a.id === "research" || a.id === "bounty") && (
            <label className="small">{a.id === "learn" ? "Language or tool" : a.id === "research" ? "Your question" : "The Wanted poster"}
              <input value={opts.text ?? ""} onChange={(e) => setOpts({ ...opts, text: e.target.value })}
                placeholder={a.id === "learn" ? "Thalassian, Smith's tools…" : a.id === "research" ? "Who leads the Defias?" : "Hogger, 20 silver"} aria-label="Details" />
              {a.id === "learn" && Object.entries(dt.learning ?? {}).map(([k, v]) => <span key={k} className="muted small"> {k}: {v}/10 days</span>)}
            </label>
          )}
          {a.id === "reputation" && (
            <label className="small">Faction
              <select value={opts.faction ?? ""} onChange={(e) => setOpts({ ...opts, faction: e.target.value })} aria-label="Faction">
                <option value="">Choose…</option>
                {RENOWN_FACTIONS.map((f) => { const r = renownOf(c, d)[f.id] ?? 0; return <option key={f.id} value={f.name}>{f.name} ({r}, {standingOf(r)})</option>; })}
              </select>
            </label>
          )}
          {a.id === "auction" && (
            <div className="small">
              {items.length ? items.map((i) => (
                <label key={i.uid} className="row small">
                  <input type="checkbox" checked={!!opts.items?.includes(i.uid)} disabled={!opts.items?.includes(i.uid) && (opts.items?.length ?? 0) >= 5}
                    onChange={(e) => setOpts({ ...opts, items: e.target.checked ? [...(opts.items ?? []), i.uid] : (opts.items ?? []).filter((x) => x !== i.uid) })} />
                  <ItemLink item={i} /> <span className="muted">({formatMoney(i.loot!.value)})</span>
                </label>
              )) : <p className="muted">Nothing in your bags worth listing.</p>}
            </div>
          )}
          {a.id === "gamble" && (
            <label className="small">Stake (copper, up to {formatMoney(20 * c.level)})
              <input className="num" type="number" min={1} max={20 * c.level} value={opts.stake ?? ""} onChange={(e) => setOpts({ ...opts, stake: Number(e.target.value) })} aria-label="Stake" />
            </label>
          )}
          {a.id === "pet" && (
            <label className="small">Trick ({known.length}/{petTrickLimit(c.level)} known)
              <select value={opts.trick ?? ""} onChange={(e) => setOpts({ ...opts, trick: e.target.value })} aria-label="Trick">
                <option value="">Choose…</option>
                {PET_TRICKS.filter((t) => !known.includes(t.id)).map((t) => <option key={t.id} value={t.id} title={t.text}>{t.name}</option>)}
              </select>
            </label>
          )}
          {a.id === "recover" && c.state.conditions.length > 0 && (
            <label className="small">Lingering effect to end
              <select value={opts.condition ?? ""} onChange={(e) => setOpts({ ...opts, condition: e.target.value })} aria-label="Condition">
                <option value="">None</option>
                {c.state.conditions.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
          )}
          {choices.length > 1 && (
            <label className="small">Check
              <select value={pick?.id} onChange={(e) => setSkill(e.target.value)} aria-label="Check">
                {choices.map((x) => <option key={x.id} value={x.id}>{x.label} ({fmt(x.bonus)})</option>)}
              </select>
            </label>
          )}
          <div className="row wrap">
            <button className="primary" disabled={!canAfford || c.money < cost} onClick={go}>
              {pick ? `Roll ${pick.label} (${fmt(pick.bonus)})` : "Do it"}{a.days ? ` · ${a.days} day${a.days > 1 ? "s" : ""}` : ""}{cost ? ` · ${formatMoney(cost)}` : ""}
            </button>
            {!canAfford && <span className="muted small">Needs {a.days} downtime day{a.days > 1 ? "s" : ""}.</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Renown with each faction (Chapter 8): score, standing, and the perks it unlocks. */
function Renown({ ctx, c }: { ctx: Ctx; c: Character }) {
  const dm = ctx.account.role === "dm";
  const r = renownOf(c, ctx.data);
  const [all, setAll] = useState(false);
  const shown = RENOWN_FACTIONS.filter((f) => all || (r[f.id] ?? 0) !== 0);
  return (
    <section className="card">
      <div className="row between wrap">
        <h3>🏛 Renown</h3>
        <button className="ghost small" onClick={() => setAll(!all)}>{all ? "Only factions that know you" : "All factions"}</button>
      </div>
      <table className="renown">
        <tbody>
          {shown.map((f) => {
            const score = r[f.id] ?? 0;
            const next = nextStanding(score);
            const got = perksAt(f, score);
            return (
              <tr key={f.id}>
                <td><strong>{f.name}</strong><div className="muted small">{f.side}</div></td>
                <td className={`standing s-${standingOf(score).toLowerCase()}`}>{standingOf(score)}<div className="muted small">{score}{next ? ` · ${next.name} at ${next.min}` : ""}</div></td>
                <td className="small">{got.length ? got.map((p, i) => <div key={i}>• {p}</div>) : <span className="muted">{f.perks[0]} at Friendly</span>}</td>
                {dm && (
                  <td className="nowrap">
                    <button className="ghost small" onClick={() => ctx.act(c.id, { type: "renown", faction: f.id, marks: -1 })} aria-label={`Lower ${f.name}`}>−</button>
                    <button className="ghost small" onClick={() => ctx.act(c.id, { type: "renown", faction: f.id, marks: 1 })} aria-label={`Raise ${f.name}`}>+</button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="muted small">Each reputation mark adds 1: quests, dungeons, great deeds, turned-in tokens, and downtime errands. Rival factions (Booty Bay and the Bloodsail) lose what the other gains.</p>
    </section>
  );
}
