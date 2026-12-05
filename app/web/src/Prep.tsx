// The DM's prep page: tonight's session on one screen. For a planned campaign, the chapter's fights (start one and
// its map opens with the monsters waiting on the GM layer), the people the party may meet, handouts, shops, quests
// and the read-aloud text; "Start the session" reads last time's recap, then begins the chapter (or opens its shops).

import { useEffect, useState } from "react";
import { call, mediaUrl } from "./api";
import type { Ctx } from "./App";

interface Fight { name: string; readAloud?: string; notes?: string; foes?: string; premadeId?: string; setupId?: string }
interface Npc { id: string; title: string; role: string; shown: boolean; image?: string }
interface Doc { id: string; title: string; shown: boolean; image?: string }
interface ShopRow { id: string; name: string; open: boolean }
interface QuestRow { id: string; title: string; status: string }
interface Chapter { id: string; title: string; levels: string; started: boolean; overview: string; readAloud: string; ending?: string; fights: Fight[]; npcs: Npc[]; handouts: Doc[]; shops: ShopRow[]; quests: QuestRow[] }
interface PrepData { plan: { id: string; title: string } | null; chapters?: Chapter[]; current?: string; lastRecap: { id: string; title: string; at: number } | null; general?: Omit<Chapter, "id" | "title" | "levels" | "started" | "overview" | "readAloud"> }

export function PrepPage({ ctx }: { ctx: Ctx }) {
  const [d, setD] = useState<PrepData | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const load = () => call<PrepData>("/prep").then(setD).catch((e) => setMsg((e as Error).message));
  useEffect(() => { load(); }, []);
  if (ctx.account.role !== "dm") return <p className="muted">Only the DM preps the session.</p>;
  if (!d) return <p className="muted">{msg || "Loading…"}</p>;
  const ch = d.chapters?.find((c) => c.id === (pick ?? d.current));
  const part = ch ?? (d.general ? { ...d.general, id: "", title: "Your campaign", levels: "", started: true, overview: "", readAloud: "" } as Chapter : null);
  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key); setMsg("");
    try { await fn(); setMsg(done); await load(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(""); }
  };
  const startFight = (f: Fight) => run(`fight:${f.name}`, async () => {
    if (f.setupId) { await call("/vtt", "POST", { op: "startSetup", setupId: f.setupId, activate: true }); ctx.go("/map"); }
    else if (f.premadeId) { await call("/encounter", "POST", { op: "loadPremade", id: f.premadeId, hidden: true }); ctx.go("/battle"); }
  }, `${f.name}: the fight is set up, monsters hidden until you reveal them.`);
  const startSession = () => run("session", async () => {
    if (d.lastRecap) await call(`/recaps/${d.lastRecap.id}/show`, "POST");
    if (ch && !ch.started) await call(`/campaign/chapters/${ch.id}/start`, "POST");
    else if (part) for (const s of part.shops.filter((x) => !x.open)) await call(`/shops/${s.id}/open`, "POST", { to: "all" });
  }, `Session started${d.lastRecap ? `: "${d.lastRecap.title}" shown to everyone` : ""}${ch && !ch.started ? `, ${ch.title} begun (its quests posted, its shops open)` : part?.shops.length ? ", the shops are open" : ""}.`);
  if (!part) return <p className="muted">Nothing prepared yet: load a planned campaign on the Campaign page, or save some fights, NPCs and shops.</p>;
  return (
    <div className="stack prep">
      <section className="card prep-head">
        <div className="row between wrap">
          <h2>📋 Tonight{d.plan ? `: ${d.plan.title}` : ""}</h2>
          {d.chapters && (
            <select value={ch?.id} onChange={(e) => setPick(e.target.value)} aria-label="Chapter">
              {d.chapters.map((c) => <option key={c.id} value={c.id}>{c.title}{c.started ? " ✓" : ""}</option>)}
            </select>
          )}
        </div>
        {ch && <p className="small muted">{/^level/i.test(ch.levels) ? ch.levels : `Levels ${ch.levels}`} · {ch.started ? "underway" : "not started yet"}</p>}
        {ch?.overview && <p>{ch.overview}</p>}
        <div className="row wrap">
          <button className="primary" disabled={!!busy} onClick={startSession}>▶ Start the session</button>
          <span className="small muted">{[d.lastRecap ? `shows "${d.lastRecap.title}"` : "", ch && !ch.started ? "begins the chapter (posts its quests, opens its shops)" : part.shops.length ? "opens the shops" : ""].filter(Boolean).join(", then ") || "nothing to do yet"}</span>
        </div>
        {msg && <p className="small">{msg}</p>}
      </section>

      {ch?.readAloud && (
        <section className="card"><h3>📖 Read aloud</h3><blockquote className="read-aloud">{ch.readAloud}</blockquote></section>
      )}

      <section className="card">
        <h3>⚔ Fights ({part.fights.length})</h3>
        {!part.fights.length && <p className="muted small">No fights prepared.</p>}
        {part.fights.map((f) => (
          <details key={f.name} className="prep-fight">
            <summary className="row between wrap">
              <span><strong>{f.name}</strong>{f.foes ? <span className="muted small"> · {f.foes}</span> : null}</span>
              <button className="small primary" disabled={!!busy || (!f.setupId && !f.premadeId)} onClick={(e) => { e.preventDefault(); startFight(f); }}>{f.setupId ? "Start on its map" : "Start"}</button>
            </summary>
            {f.readAloud && <blockquote className="read-aloud">{f.readAloud}</blockquote>}
            {f.notes && <p className="small">{f.notes}</p>}
          </details>
        ))}
      </section>

      <div className="prep-cols">
        <section className="card">
          <h3>👤 People ({part.npcs.length})</h3>
          {part.npcs.map((n) => (
            <div key={n.id} className="row between wrap prep-row">
              <span className="row">{n.image && <img className="prep-face" src={mediaUrl(n.image)} alt="" />}<span><strong>{n.title}</strong><br /><span className="muted small">{n.role}</span></span></span>
              <span className="row">
                <button className="small" disabled={!!busy} onClick={() => run(`npc:${n.id}`, () => call("/talking", "POST", { id: n.id }), `The party is talking to ${n.title}.`)}>💬 Talking now</button>
              </span>
            </div>
          ))}
          {!part.npcs.length && <p className="muted small">No one to meet.</p>}
        </section>
        <section className="card">
          <h3>📜 Handouts ({part.handouts.length})</h3>
          {part.handouts.map((h) => (
            <div key={h.id} className="row between wrap prep-row">
              <span><strong>{h.title}</strong>{h.shown ? <span className="tag status-posted"> shown</span> : null}</span>
              <button className="small" disabled={!!busy} onClick={() => run(`h:${h.id}`, () => call(`/handouts/${h.id}/show`, "POST"), `${h.title} shown to everyone it's for.`)}>Show</button>
            </div>
          ))}
          {!part.handouts.length && <p className="muted small">None.</p>}
        </section>
        <section className="card">
          <h3>🛒 Shops ({part.shops.length})</h3>
          {part.shops.map((s) => (
            <div key={s.id} className="row between wrap prep-row">
              <span><strong>{s.name}</strong> <span className={`tag ${s.open ? "status-posted" : ""}`}>{s.open ? "open" : "closed"}</span></span>
              <button className="small" disabled={!!busy} onClick={() => run(`s:${s.id}`, () => call(`/shops/${s.id}/open`, "POST", { to: s.open ? null : "all" }), `${s.name} ${s.open ? "closed" : "open"}.`)}>{s.open ? "Close" : "Open"}</button>
            </div>
          ))}
          {!part.shops.length && <p className="muted small">None.</p>}
        </section>
        <section className="card">
          <h3>❗ Quests ({part.quests.length})</h3>
          {part.quests.map((q) => <div key={q.id} className="row between prep-row"><span>{q.title}</span><span className={`tag ${q.status === "posted" ? "status-posted" : ""}`}>{q.status === "draft" ? "waiting" : q.status}</span></div>)}
          {!part.quests.length && <p className="muted small">None.</p>}
          <a className="small" href="#/quests">The quest board →</a>
        </section>
      </div>
      {ch?.ending && <section className="card"><h3>🏁 How the chapter ends</h3><p className="small">{ch.ending}</p></section>}
    </div>
  );
}
