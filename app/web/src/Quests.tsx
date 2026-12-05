// Quests (Chapter 8): the DM's quest editor (#/quests) and each character's quest log tab, laid out like a
// classic MMO quest log: the list on the left (level-coloured, ! for new, ? when ready), the quest on parchment
// on the right with its story, objectives and rewards. Turning one in puts the rewards straight into the bags.

import { useEffect, useMemo, useState } from "react";
import {
  QUEST_LIBRARY, buildLibraryQuest, questSide, type QuestSeed,
  RENOWN_FACTIONS, formatMoney, questColor, questComplete, questCounts, renownOf, shopItems, standingOf,
  type Character, type Quest, type QuestObjective, type QuestRewardItem,
} from "@azeroth/rules";
import { call } from "./api";
import type { Ctx } from "./App";
import { ItemLink } from "./ItemInfo";

const factionName = (id: string) => RENOWN_FACTIONS.find((f) => f.id === id)?.name ?? id;
const paras = (t: string) => t.split(/\n{2,}|\n/).filter((x) => x.trim()).map((x, i) => <p key={i}>{x}</p>);

// ================================================================= the player's quest log

export function QuestLog({ ctx, c, quests }: { ctx: Ctx; c: Character; quests: Quest[] }) {
  const mine = ctx.account.role === "dm" || c.owner === ctx.account.id;
  const prog = c.quests ?? {};
  const active = quests.filter((q) => prog[q.id]?.status === "active");
  const available = quests.filter((q) => q.status === "posted" && !prog[q.id]?.status || (q.status === "posted" && q.repeatable && prog[q.id]?.status === "done"))
    .filter((q) => !q.requires || prog[q.requires]?.status === "done");
  const doneList = quests.filter((q) => prog[q.id]?.status === "done" && !(q.repeatable && q.status === "posted"));
  const [sel, setSel] = useState<string | null>(null);
  const shown = quests.find((q) => q.id === sel) ?? active[0] ?? available[0] ?? null;
  // Stay on the quest you're looking at (so turning it in shows its ending, not the next quest).
  useEffect(() => { if (!sel && shown) setSel(shown.id); }, [sel, shown?.id]);

  const Row = ({ q, mark }: { q: Quest; mark: string }) => (
    <li>
      <button className={`quest-row ${shown?.id === q.id ? "on" : ""}`} onClick={() => setSel(q.id)}>
        <span className={`quest-mark ${mark === "?" && !questComplete(c, q) ? "dim" : ""}`}>{mark}</span>
        <span className={`qc-${questColor(q.level, c.level)}`}>[{q.level}] {q.title}</span>
        {q.group && <span className="tag">Group</span>}
        {prog[q.id]?.requested && <span className="tag">waiting for DM</span>}
      </button>
    </li>
  );
  return (
    <section className="card quest-log">
      <div className="quest-list">
        <h3>Quest log</h3>
        {available.length > 0 && (<><h4>Available</h4><ul className="plain">{available.map((q) => <Row key={q.id} q={q} mark="!" />)}</ul></>)}
        <h4>In progress</h4>
        {active.length ? <ul className="plain">{active.map((q) => <Row key={q.id} q={q} mark="?" />)}</ul> : <p className="muted small">No quests yet.</p>}
        {doneList.length > 0 && (
          <details><summary className="muted small">Completed ({doneList.length})</summary><ul className="plain">{doneList.map((q) => <Row key={q.id} q={q} mark="✓" />)}</ul></details>
        )}
        {!quests.length && <p className="muted small">The DM hasn't posted any quests yet.</p>}
      </div>
      {shown ? <QuestDetail ctx={ctx} c={c} q={shown} canAct={mine} /> : <div className="quest-detail parchment muted">Pick a quest.</div>}
    </section>
  );
}

function QuestDetail({ ctx, c, q, canAct }: { ctx: Ctx; c: Character; q: Quest; canAct: boolean }) {
  const p = c.quests?.[q.id];
  const counts = questCounts(c, q);
  const complete = p?.status === "active" && questComplete(c, q);
  const [choice, setChoice] = useState<number | null>(p?.requested?.choice ?? null);
  const [err, setErr] = useState("");
  useEffect(() => { setChoice(p?.requested?.choice ?? null); setErr(""); }, [q.id]);
  const go = (body: Record<string, unknown>) =>
    call(`/characters/${c.id}/quest`, "POST", { questId: q.id, ...body }).then(() => setErr("")).catch((e) => setErr((e as Error).message));
  const dm = ctx.account.role === "dm";
  const rep = renownOf(c, ctx.data);
  return (
    <div className="quest-detail parchment">
      <h3>{q.title}{q.group ? <span className="tag">Group</span> : null}</h3>
      <p className="quest-meta">{[q.giver && `From ${q.giver}`, q.zone, `Level ${q.level}`, q.minLevel && `needs level ${q.minLevel}`, q.repeatable && "repeatable"].filter(Boolean).join(" · ")}</p>
      {q.summary && <p className="quest-summary">{q.summary}</p>}
      {p?.status === "done" && !(q.repeatable && q.status === "posted") ? (
        <>
          <h4>Completed</h4>
          {q.completion ? paras(q.completion) : <p>Well done.</p>}
        </>
      ) : (
        <>
          <h4>Description</h4>
          <div className="quest-text">{paras(q.text || "—")}</div>
        </>
      )}
      {q.objectives.length > 0 && (
        <>
          <h4>Objectives</h4>
          <ul className="plain quest-objectives">
            {q.objectives.map((o) => (
              <li key={o.id} className={(counts[o.id] ?? 0) >= o.need ? "met" : ""}>
                <span>{o.text}: {p?.status === "active" ? counts[o.id] ?? 0 : 0}/{o.need}</span>
                {p?.status === "active" && canAct && o.kind !== "collect" && (
                  <span className="row">
                    <button className="ghost small" aria-label={`One less: ${o.text}`} onClick={() => go({ op: "objective", objectiveId: o.id, value: (counts[o.id] ?? 0) - 1 })}>−</button>
                    <button className="ghost small" aria-label={`One more: ${o.text}`} onClick={() => go({ op: "objective", objectiveId: o.id, value: (counts[o.id] ?? 0) + 1 })}>+</button>
                  </span>
                )}
                {o.kind === "kill" && <span className="muted small"> (counts in fights)</span>}
                {o.kind === "collect" && <span className="muted small"> (in your bags; handed over when you turn it in)</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      <Rewards ctx={ctx} q={q} choice={choice} onChoose={p?.status === "active" && canAct ? setChoice : undefined} rep={rep} />
      {err && <p className="error small">{err}</p>}
      {canAct && (
        <div className="row wrap quest-buttons">
          {(!p || (p.status === "done" && q.repeatable)) && q.status === "posted" && <button className="primary" onClick={() => go({ op: "accept" })}>Accept</button>}
          {p?.status === "active" && (q.turnIn === "dm" && !dm ? (
            p.requested ? <span className="muted">Waiting for the DM to sign it off.</span>
              : <button className="primary" disabled={!complete || (q.rewards.choice.length > 0 && choice == null)} onClick={() => go({ op: "turnIn", choice })}>Ask the DM to turn it in</button>
          ) : (
            <button className="primary" disabled={!complete || (q.rewards.choice.length > 0 && choice == null)} onClick={() => go({ op: "turnIn", choice })}>Complete quest</button>
          ))}
          {p?.status === "active" && q.rewards.choice.length > 0 && choice == null && complete && <span className="muted small">Choose your reward first.</span>}
          {p?.status === "active" && dm && !complete && (
            <button className="ghost" onClick={() => confirm(`Give ${c.name} the rewards for ${q.title} now, objectives or not?`) && go({ op: "turnIn", choice: choice ?? (q.rewards.choice.length ? 0 : undefined), force: true })}>DM: complete it anyway</button>
          )}
          {p?.status === "active" && <button className="ghost" onClick={() => confirm(`Abandon ${q.title}?`) && go({ op: "abandon" })}>Abandon</button>}
        </div>
      )}
    </div>
  );
}

function Rewards({ ctx, q, choice, onChoose, rep }: { ctx: Ctx; q: Quest; choice: number | null; onChoose?: (n: number) => void; rep: Record<string, number> }) {
  const r = q.rewards;
  if (!r.items.length && !r.choice.length && !r.money && !r.renown.length && !r.level) return null;
  void ctx;
  const tile = (it: QuestRewardItem) => (
    <span className="reward-tile"><ItemLink item={it} icon={36} />{it.qty > 1 ? <span className="reward-qty">×{it.qty}</span> : null}</span>
  );
  return (
    <div className="quest-rewards">
      <h4>Rewards</h4>
      {r.items.length > 0 && (<><p className="small">You will receive:</p><div className="reward-grid">{r.items.map((it, i) => <span key={i}>{tile(it)}</span>)}</div></>)}
      {r.choice.length > 0 && (
        <>
          <p className="small">You will be able to choose one of these:</p>
          <div className="reward-grid">
            {r.choice.map((it, i) => (
              <label key={i} className={`reward-choice ${choice === i ? "on" : ""}`}>
                {onChoose && <input type="radio" name={`choice-${q.id}`} checked={choice === i} onChange={() => onChoose(i)} aria-label={`Choose ${it.name}`} />}
                {tile(it)}
              </label>
            ))}
          </div>
        </>
      )}
      {r.money > 0 && <p className="small">Coins: <strong className="coin gold">{formatMoney(r.money)}</strong></p>}
      {r.renown.map((x) => (
        <p key={x.faction} className="small">Reputation: <strong>{x.marks > 0 ? "+" : ""}{x.marks} {factionName(x.faction)}</strong> <span className="muted">(you're {standingOf(rep[x.faction] ?? 0)})</span></p>
      ))}
      {r.level && <p className="small">Milestone: <strong>a level</strong> (the Level up button).</p>}
    </div>
  );
}

// ================================================================= the DM's quest editor

const blank = (): Partial<Quest> => ({
  title: "", giver: "", zone: "", level: 1, text: "", summary: "", completion: "", objectives: [], status: "draft", to: "all", turnIn: "player",
  rewards: { money: 0, items: [], choice: [], renown: [] },
});

export function QuestsPage({ ctx, quests }: { ctx: Ctx; quests: Quest[] }) {
  const [editing, setEditing] = useState<Partial<Quest> | null>(null);
  const [msg, setMsg] = useState("");
  const [view, setView] = useState<"mine" | "library">("mine");
  if (ctx.account.role !== "dm") return <p className="muted">Only the DM writes quests. Your quests are on your character's Quests tab.</p>;
  const save = async (q: Partial<Quest>, status?: Quest["status"]) => {
    try {
      const r = await call<{ quest: Quest }>("/quests", "POST", { ...q, ...(status ? { status } : {}) });
      setEditing(r.quest);
      setMsg(status === "posted" ? "Posted to the board." : "Saved.");
    } catch (e) { setMsg((e as Error).message); }
  };
  const on = (q: Quest) => ctx.characters.filter((c) => c.quests?.[q.id]);
  return (
    <div className="stack">
      <section className="card">
        <div className="row between wrap">
          <h2>Quests</h2>
          <span className="row wrap">
            <span className="seg">
              <button className={view === "mine" ? "on" : ""} onClick={() => setView("mine")}>Campaign quests ({quests.length})</button>
              <button className={view === "library" ? "on" : ""} onClick={() => setView("library")}>Quest library ({QUEST_LIBRARY.length})</button>
            </span>
            <button className="primary" onClick={() => { setEditing(blank()); setMsg(""); setView("mine"); }}>New quest</button>
          </span>
        </div>
        {view === "library" && <QuestLibrary ctx={ctx} quests={quests} onEdit={(q) => { setEditing(q); setView("mine"); }} />}
        {view === "mine" && !quests.length && <p className="muted">No quests yet. Write one, then post it: players see it on their Quests tab and take it there.</p>}
        {view === "mine" && <ul className="plain quest-admin">
          {quests.map((q) => (
            <li key={q.id} className="row between wrap">
              <button className="link" onClick={() => { setEditing(q); setMsg(""); }}>[{q.level}] {q.title}</button>
              <span className="row small">
                <span className={`tag status-${q.status}`}>{q.status === "posted" ? "On the board" : q.status === "draft" ? "Draft" : "Closed"}</span>
                <span className="muted">{on(q).filter((c) => c.quests![q.id].status === "active").length} on it · {on(q).filter((c) => c.quests![q.id].status === "done").length} done</span>
                {on(q).some((c) => c.quests![q.id].requested) && <span className="tag warn">turn-in waiting</span>}
              </span>
            </li>
          ))}
        </ul>}
      </section>
      {editing && <QuestEditor key={editing.id ?? "new"} ctx={ctx} q={editing} quests={quests} onSave={save} onClose={() => setEditing(null)} msg={msg} />}
    </div>
  );
}

function QuestEditor({ ctx, q: initial, quests, onSave, onClose, msg }: {
  ctx: Ctx; q: Partial<Quest>; quests: Quest[]; onSave: (q: Partial<Quest>, status?: Quest["status"]) => void; onClose: () => void; msg: string;
}) {
  const [q, setQ] = useState<Partial<Quest>>(initial);
  const set = <K extends keyof Quest>(k: K, v: Quest[K]) => setQ((x) => ({ ...x, [k]: v }));
  const rw = q.rewards ?? { money: 0, items: [], choice: [], renown: [] };
  const setRw = (patch: Partial<Quest["rewards"]>) => set("rewards", { ...rw, ...patch });
  const players = ctx.accounts.filter((a) => a.role !== "dm");
  const live = quests.find((x) => x.id === q.id);
  const onIt = live ? ctx.characters.filter((c) => c.quests?.[live.id]) : [];
  const objs = q.objectives ?? [];
  const setObj = (i: number, patch: Partial<QuestObjective>) => set("objectives", objs.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const gold = Math.floor((rw.money ?? 0) / 10000), silver = Math.floor(((rw.money ?? 0) % 10000) / 100), copper = (rw.money ?? 0) % 100;
  const setCoins = (g: number, s: number, c: number) => setRw({ money: Math.max(0, g) * 10000 + Math.max(0, s) * 100 + Math.max(0, c) });

  return (
    <section className="card quest-editor">
      <div className="row between wrap">
        <h3>{q.id ? `Edit: ${q.title || "Untitled"}` : "New quest"}</h3>
        <button className="ghost small" onClick={onClose}>Close</button>
      </div>
      <div className="fields">
        <label>Title<input value={q.title ?? ""} onChange={(e) => set("title", e.target.value)} placeholder="Kobold Camp Cleanup" aria-label="Quest title" /></label>
        <label>Quest giver<input value={q.giver ?? ""} onChange={(e) => set("giver", e.target.value)} placeholder="Marshal McBride" aria-label="Quest giver" /></label>
        <label>Zone<input value={q.zone ?? ""} onChange={(e) => set("zone", e.target.value)} placeholder="Elwynn Forest" aria-label="Zone" /></label>
        <label>Level<input type="number" min={1} max={20} value={q.level ?? 1} onChange={(e) => set("level", Number(e.target.value))} aria-label="Quest level" /></label>
        <label>Minimum level<input type="number" min={0} max={20} value={q.minLevel ?? 0} onChange={(e) => set("minLevel", Number(e.target.value) || undefined as never)} aria-label="Minimum level" /></label>
        <label>Comes after<select value={q.requires ?? ""} onChange={(e) => set("requires", (e.target.value || undefined) as never)} aria-label="Comes after">
          <option value="">(nothing: anyone can take it)</option>
          {quests.filter((x) => x.id !== q.id).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
        </select></label>
      </div>
      <label>Objective, in one line<input value={q.summary ?? ""} onChange={(e) => set("summary", e.target.value)} placeholder="Kill 8 Kobold Vermin in the Echo Ridge Mine." aria-label="Summary" /></label>
      <label>Description (what the giver says)<textarea rows={5} value={q.text ?? ""} onChange={(e) => set("text", e.target.value)} aria-label="Description" /></label>
      <label>When it's turned in<textarea rows={2} value={q.completion ?? ""} onChange={(e) => set("completion", e.target.value)} aria-label="Completion text" /></label>

      <h4>Objectives</h4>
      {objs.map((o, i) => (
        <div key={i} className="row wrap objective-row">
          <select value={o.kind} onChange={(e) => setObj(i, { kind: e.target.value as QuestObjective["kind"] })} aria-label="Objective kind">
            <option value="kill">Kill (counts in fights)</option>
            <option value="collect">Collect (counts the bags)</option>
            <option value="other">Other (ticked by hand)</option>
          </select>
          <input value={o.text} onChange={(e) => setObj(i, { text: e.target.value, ...(o.kind !== "other" && (!o.target || o.target === o.text.replace(/ slain$/i, "")) ? { target: e.target.value.replace(/ slain$/i, "") } : {}) })} placeholder={o.kind === "kill" ? "Kobold Vermin slain" : o.kind === "collect" ? "Gold Dust" : "Speak to Marshal Dughan"} aria-label="Objective text" />
          {o.kind !== "other" && <input value={o.target ?? ""} onChange={(e) => setObj(i, { target: e.target.value })} placeholder={o.kind === "kill" ? "Monster name" : "Item name"} aria-label="Matches" title="Matches monsters or items whose name contains this" />}
          <input className="num tiny" type="number" min={1} value={o.need} onChange={(e) => setObj(i, { need: Number(e.target.value) || 1 })} aria-label="How many" />
          <button className="ghost small" onClick={() => set("objectives", objs.filter((_, j) => j !== i))} aria-label="Remove objective">✕</button>
        </div>
      ))}
      <button className="small" onClick={() => set("objectives", [...objs, { id: `o${Date.now().toString(36)}`, text: "", kind: "kill", need: 1 }])}>+ Objective</button>

      <h4>Rewards</h4>
      <div className="row wrap coins">
        <label>Gold<input className="num tiny" type="number" min={0} value={gold} onChange={(e) => setCoins(Number(e.target.value) || 0, silver, copper)} aria-label="Gold" /></label>
        <label>Silver<input className="num tiny" type="number" min={0} max={99} value={silver} onChange={(e) => setCoins(gold, Number(e.target.value) || 0, copper)} aria-label="Silver" /></label>
        <label>Copper<input className="num tiny" type="number" min={0} max={99} value={copper} onChange={(e) => setCoins(gold, silver, Number(e.target.value) || 0)} aria-label="Copper" /></label>
      </div>
      <RewardItems ctx={ctx} label="Everyone gets" items={rw.items} onChange={(items) => setRw({ items })} />
      <RewardItems ctx={ctx} label="Choose one of" items={rw.choice} onChange={(choice) => setRw({ choice })} />
      <div className="stack">
        <span className="small">Reputation</span>
        {rw.renown.map((x, i) => (
          <div key={i} className="row wrap">
            <select value={x.faction} onChange={(e) => setRw({ renown: rw.renown.map((y, j) => (j === i ? { ...y, faction: e.target.value } : y)) })} aria-label="Faction">
              {RENOWN_FACTIONS.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.side})</option>)}
            </select>
            <input className="num tiny" type="number" min={-10} max={10} value={x.marks} onChange={(e) => setRw({ renown: rw.renown.map((y, j) => (j === i ? { ...y, marks: Number(e.target.value) } : y)) })} aria-label="Marks" title="Chapter 8: 1 for a quest, 2–3 for a chain's finale" />
            <span className="muted small">marks</span>
            <button className="ghost small" onClick={() => setRw({ renown: rw.renown.filter((_, j) => j !== i) })} aria-label="Remove reputation">✕</button>
          </div>
        ))}
        <button className="small" onClick={() => setRw({ renown: [...rw.renown, { faction: RENOWN_FACTIONS[0].id, marks: 1 }] })}>+ Reputation</button>
      </div>
      <label className="check"><input type="checkbox" checked={!!rw.level} onChange={(e) => setRw({ level: e.target.checked || undefined })} /> Milestone: completing it grants a level</label>

      <h4>Who and how</h4>
      <div className="row wrap">
        <label className="check"><input type="radio" checked={q.to === "all"} onChange={() => set("to", "all")} /> Everyone</label>
        {players.map((a) => (
          <label key={a.id} className="check">
            <input type="checkbox" checked={Array.isArray(q.to) && q.to.includes(a.id)}
              onChange={(e) => { const cur = Array.isArray(q.to) ? q.to : []; set("to", e.target.checked ? [...cur, a.id] : cur.filter((x) => x !== a.id)); }} /> {a.name}
          </label>
        ))}
      </div>
      <div className="row wrap">
        <label className="check"><input type="checkbox" checked={q.turnIn === "dm"} onChange={(e) => set("turnIn", e.target.checked ? "dm" : "player")} /> I sign off turn-ins</label>
        <label className="check"><input type="checkbox" checked={!!q.repeatable} onChange={(e) => set("repeatable", e.target.checked as never)} /> Repeatable</label>
        <label className="check"><input type="checkbox" checked={!!q.group} onChange={(e) => set("group", e.target.checked as never)} /> Group quest</label>
      </div>
      <label>DM notes (players never see these)<textarea rows={2} value={q.dmNotes ?? ""} onChange={(e) => set("dmNotes", e.target.value)} aria-label="DM notes" /></label>

      <div className="row wrap">
        <button onClick={() => onSave(q)}>Save{q.status === "draft" || !q.status ? " draft" : ""}</button>
        {q.status !== "posted" && <button className="primary" onClick={() => onSave(q, "posted")}>Post to the board</button>}
        {q.status === "posted" && <button onClick={() => onSave(q, "closed")} title="No one new can take it; those on it can finish">Close it</button>}
        {q.id && <button className="danger ghost" onClick={() => confirm(`Delete ${q.title}? Characters on it lose it.`) && call(`/quests/${q.id}`, "DELETE").then(onClose)}>Delete</button>}
        {msg && <span className="muted small">{msg}</span>}
      </div>

      {live && onIt.length > 0 && (
        <>
          <h4>Who's on it</h4>
          <ul className="plain quest-progress">
            {onIt.map((c) => {
              const p = c.quests![live.id];
              const n = questCounts(c, live);
              return (
                <li key={c.id} className="row between wrap">
                  <span><strong>{c.name}</strong> <span className="muted small">{p.status === "done" ? `done${(p.times ?? 1) > 1 ? ` ×${p.times}` : ""}` : live.objectives.map((o) => `${o.text} ${n[o.id] ?? 0}/${o.need}`).join(" · ") || "on it"}</span>{p.requested && <span className="tag warn">wants to turn it in{p.requested.choice != null ? ` (picked ${live.rewards.choice[p.requested.choice]?.name})` : ""}</span>}</span>
                  {p.status === "active" && (
                    <button className="small primary" onClick={() => call(`/characters/${c.id}/quest`, "POST", { questId: live.id, op: "turnIn", choice: p.requested?.choice ?? (live.rewards.choice.length ? 0 : undefined), force: true }).catch((e) => alert((e as Error).message))}>
                      {p.requested ? "Approve and give rewards" : "Complete for them"}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

/** Reward items: search the catalog, or make one (a looted piece with a quality and a slot). */
function RewardItems({ ctx, label, items, onChange }: { ctx: Ctx; label: string; items: QuestRewardItem[]; onChange: (v: QuestRewardItem[]) => void }) {
  const [search, setSearch] = useState("");
  const [custom, setCustom] = useState({ name: "", quality: "uncommon", slot: "", value: "", text: "" });
  const all = useMemo(() => shopItems(ctx.data), [ctx.data]);
  const found = search.trim() ? all.filter((s) => s.name.toLowerCase().includes(search.toLowerCase())).slice(0, 8) : [];
  return (
    <div className="stack reward-editor">
      <span className="small">{label}</span>
      <div className="reward-grid">
        {items.map((it, i) => (
          <span key={i} className="reward-tile">
            <ItemLink item={it} icon={32} />
            <input className="num tiny" type="number" min={1} value={it.qty} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x)))} aria-label={`How many ${it.name}`} />
            <button className="ghost small" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${it.name}`}>✕</button>
          </span>
        ))}
      </div>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`${label}: search items (potion, longsword, linen bag…)`} aria-label={`${label}: search items`} />
      {found.map((s) => (
        <div key={s.ref} className="row between">
          <ItemLink item={{ name: s.name, ref: s.ref }} icon={24} />
          <button className="small" onClick={() => { onChange([...items, { name: s.name, ref: s.ref, qty: 1 }]); setSearch(""); }}>Add</button>
        </div>
      ))}
      <details>
        <summary className="small muted">Make an item (a named piece of gear)</summary>
        <div className="row wrap">
          <input value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="Name (e.g. Bracers of the Footman)" aria-label={`${label}: new item name`} />
          <select value={custom.quality} onChange={(e) => setCustom({ ...custom, quality: e.target.value })} aria-label="Quality">
            {["poor", "common", "uncommon", "rare", "epic"].map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={custom.slot} onChange={(e) => setCustom({ ...custom, slot: e.target.value })} aria-label="Slot">
            <option value="">(not worn)</option>
            {["head", "chest", "hands", "legs", "feet", "back", "ring", "trinket", "mainHand", "offHand", "ranged", "shield"].map((x) => <option key={x}>{x}</option>)}
          </select>
          <input className="num" value={custom.value} onChange={(e) => setCustom({ ...custom, value: e.target.value.replace(/\D/g, "") })} placeholder="Worth (copper)" aria-label="Worth in copper" />
          <input value={custom.text} onChange={(e) => setCustom({ ...custom, text: e.target.value })} placeholder="What it does (optional)" aria-label="What it does" />
          <button className="small" disabled={!custom.name.trim()} onClick={() => {
            onChange([...items, { name: custom.name.trim(), qty: 1, loot: { quality: custom.quality as never, value: Number(custom.value) || 0, ...(custom.slot ? { slot: custom.slot as never } : {}), ...(custom.text.trim() ? { text: custom.text.trim() } : {}) } }]);
            setCustom({ name: "", quality: "uncommon", slot: "", value: "", text: "" });
          }}>Add it</button>
        </div>
      </details>
    </div>
  );
}

// ================================================================= the Quest Library (ready-made quests)

const TYPE_NAMES: Record<string, string> = { kill: "Kill", drop: "Drops", gather: "Gather", craft: "Craft", travel: "Travel", reputation: "Reputation", chain: "Story", class: "Class", dungeon: "Dungeon" };

function QuestLibrary({ ctx, quests, onEdit }: { ctx: Ctx; quests: Quest[]; onEdit: (q: Quest) => void }) {
  const roster = ctx.settings.party ?? [];
  const party = ctx.characters.filter((c) => (roster.length ? roster.includes(c.id) : c.owner !== ctx.account.id));
  const levels = party.map((c) => c.level);
  const lo = levels.length ? Math.min(...levels) : 1, hi = levels.length ? Math.max(...levels) : 3;
  const classes = new Set(party.map((c) => c.classId));
  const [side, setSide] = useState<"both" | "Alliance" | "Horde">("both");
  const [zone, setZone] = useState("all");
  const [type, setType] = useState("all");
  const [fits, setFits] = useState(true);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const added = new Set(quests.map((q) => q.libraryId).filter(Boolean));
  const onSide = (s: QuestSeed) => side === "both" || questSide(s) === side || questSide(s) === "Neutral"; // neutral orders hire both sides
  const zones = [...new Set(QUEST_LIBRARY.filter(onSide).map((q) => q.zone))];
  const fit = (s: QuestSeed) => s.level >= lo - 1 && s.level <= hi + 2 && (!s.classes || s.classes.some((c) => classes.has(c)));
  const list = QUEST_LIBRARY.filter((s) => onSide(s) && (zone === "all" || s.zone === zone) && (type === "all" || s.type === type) && (!fits || fit(s))
    && (!search || `${s.title} ${s.giver} ${s.place} ${s.summary}`.toLowerCase().includes(search.toLowerCase())));
  const activate = async (ids: string[], status: "posted" | "draft") => {
    try {
      const r = await call<{ added: number }>("/quests/library", "POST", { ids, status, to: "party" });
      setMsg(r.added ? `${r.added} quest${r.added > 1 ? "s" : ""} ${status === "posted" ? "posted to the board" : "added as drafts"}${roster.length ? " for the party" : ""}. (A story brings all its steps; later steps appear as earlier ones are done.)` : "Those are already in your campaign.");
      setPicked([]);
    } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <div className="stack quest-library">
      <p className="small muted">
        Ready-made quests for both sides: the Alliance's around Stormwind, and the Horde's in Durotar, Mulgore, Orgrimmar, Thunder Bluff and the Barrens.
        Kill quests name the zone's own creatures, so they count in fights; gather and craft quests count the bags.
        Rewards are set by level: coins, a choice of supplies or green gear (tank, healer, damage), and reputation with the city that offers the quest.
        {party.length ? ` The party: ${party.map((c) => `${c.name} (${c.level})`).join(", ")}.` : " Pick your party on the Party page to filter by their levels and classes."}
      </p>
      <div className="row wrap">
        <select value={side} onChange={(e) => { setSide(e.target.value as typeof side); setZone("all"); }} aria-label="Side"><option value="both">Both sides</option><option value="Alliance">Alliance</option><option value="Horde">Horde</option></select>
        <select value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Zone"><option value="all">Every zone</option>{zones.map((z) => <option key={z}>{z}</option>)}</select>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type"><option value="all">Every kind</option>{Object.entries(TYPE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label className="check"><input type="checkbox" checked={fits} onChange={(e) => setFits(e.target.checked)} /> Fits the party (levels {Math.max(1, lo - 1)}–{hi + 2}{classes.size ? ", their classes" : ""})</label>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search titles, givers, places" aria-label="Search the library" />
      </div>
      <div className="row wrap">
        <span className="small">{list.length} quests{picked.length ? `, ${picked.length} picked` : ""}</span>
        <button className="small" onClick={() => setPicked(list.filter((s) => !added.has(s.id)).map((s) => s.id))}>Pick all shown</button>
        {picked.length > 0 && <button className="small ghost" onClick={() => setPicked([])}>Clear</button>}
        <button className="primary small" disabled={!picked.length} onClick={() => activate(picked, "posted")}>Activate picked{roster.length ? " (party)" : ""}</button>
        <button className="small" disabled={!picked.length} onClick={() => activate(picked, "draft")}>Add picked as drafts</button>
      </div>
      {msg && <p className="small">{msg}</p>}
      {zones.filter((z) => list.some((s) => s.zone === z)).map((z) => (
        <div key={z}>
          <h4>{z}</h4>
          <ul className="plain library-list">
            {list.filter((s) => s.zone === z).map((s) => {
              const q = open === s.id ? buildLibraryQuest(s, ctx.data) : null;
              const mine = quests.find((x) => x.libraryId === s.id);
              return (
                <li key={s.id} className={`library-row ${added.has(s.id) ? "added" : ""}`}>
                  <div className="row between wrap">
                    <label className="check grow">
                      <input type="checkbox" disabled={added.has(s.id)} checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} aria-label={`Pick ${s.title}`} />
                      <span className={`qc-${questColor(s.level, Math.round((lo + hi) / 2))}`}>[{s.level}] {s.title}</span>
                    </label>
                    <span className="row wrap small">
                      <span className="tag">{TYPE_NAMES[s.type]}</span>
                      {s.chain && <span className="tag" title="Part of a story">{s.chain}</span>}
                      {s.group && <span className="tag">Group</span>}
                      {s.repeatable && <span className="tag">Repeatable</span>}
                      {s.classes && <span className="tag">{s.classes.join(", ")}</span>}
                      {added.has(s.id) ? <span className="tag status-posted">In campaign</span> : <button className="small" onClick={() => activate([s.id], "posted")}>Activate</button>}
                      <button className="ghost small" onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? "Hide" : "Preview"}</button>
                      {mine && <button className="ghost small" onClick={() => onEdit(mine)}>Edit</button>}
                    </span>
                  </div>
                  <p className="small muted">{s.giver}, {s.place}: {s.summary}</p>
                  {q && (
                    <div className="quest-detail parchment">
                      <h3>{q.title}</h3>
                      <p className="quest-meta">From {q.giver} · {q.zone} · Level {q.level}</p>
                      <div className="quest-text">{paras(q.text)}</div>
                      <h4>Objectives</h4>
                      <ul className="plain">{q.objectives.map((o) => <li key={o.id}>{o.text}: 0/{o.need}{o.kind === "kill" ? " (counts in fights)" : o.kind === "collect" ? " (counts the bags)" : ""}</li>)}</ul>
                      <Rewards ctx={ctx} q={{ ...q, id: s.id, createdAt: 0 }} choice={null} rep={{}} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
