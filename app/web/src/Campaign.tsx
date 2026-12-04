// The DM's Campaign page: separate campaigns (each its own world; logins are shared), campaigns planned in
// advance (load one and everything is in place, hidden), and its chapters (start one to post its quests and
// open its shops; its NPCs and handouts wait in the Handouts list for the DM to show).

import { tableEvents } from "./api";
import { useEffect, useState } from "react";
import { call } from "./api";
import type { Ctx } from "./App";

interface CampaignInfo {
  active: string;
  list: { id: string; name: string; createdAt: number; plan?: string }[];
  plans: { id: string; title: string; tagline: string; levels: string; sessions: string }[];
  plan?: { id: string; title: string; started: string[]; chapters: { id: string; title: string; levels: string; overview: string; readAloud?: string; quests: number; npcs: string[]; handouts: string[]; shops: string[]; fights: string[]; ending: string }[] };
}

export function CampaignPage({ ctx }: { ctx: Ctx }) {
  const [info, setInfo] = useState<CampaignInfo | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => call<CampaignInfo>("/campaigns").then(setInfo).catch((e) => setMsg((e as Error).message));
  useEffect(() => { load(); }, []);
  if (ctx.account.role !== "dm") return <p className="muted">Only the DM manages campaigns.</p>;
  if (!info) return <p className="muted">Loading…</p>;
  const active = info.list.find((c) => c.id === info.active);
  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try { await fn(); if (done) setMsg(done); await load(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="stack campaign-page">
      <section className="card">
        <h3>Table rules</h3>
        <label className="check">
          <input type="checkbox" checked={ctx.settings.durability !== false} onChange={(e) => run(() => call("/settings", "POST", { durability: e.target.checked }), e.target.checked ? "Gear durability is on." : "Gear durability is off.")} />
          Gear durability (Chapter 6): hits, fumbles and dying wear gear down; broken gear needs repairs
        </label>
      </section>
      <ArtOnDemand />
      <section className="card">
        <div className="row between wrap">
          <h2>{active?.name ?? "Campaign"}</h2>
          <button className="small ghost" onClick={() => { const n = prompt("Rename this campaign:", active?.name ?? ""); if (n) run(() => call(`/campaigns/${info.active}/rename`, "POST", { name: n })); }}>Rename</button>
        </div>
        <p className="small muted">Each campaign is its own world: its own characters, maps, quests, NPCs and shops. Everyone keeps the same login. Switching moves the whole table.</p>
        <ul className="plain campaign-list">
          {info.list.map((c) => (
            <li key={c.id} className="row between wrap">
              <span><strong>{c.name}</strong>{c.plan ? <span className="tag">planned</span> : null}{c.id === info.active ? <span className="tag status-posted">playing now</span> : null}</span>
              {c.id !== info.active && <button className="small" disabled={busy} onClick={() => confirm(`Switch the whole table to ${c.name}?`) && run(() => call(`/campaigns/${c.id}/activate`, "POST", {}))}>Switch to it</button>}
            </li>
          ))}
        </ul>
        <button className="small" disabled={busy} onClick={() => { const n = prompt("Name the new (empty) campaign:"); if (n) run(() => call("/campaigns", "POST", { name: n })); }}>New empty campaign</button>
      </section>

      {info.plan && (
        <section className="card">
          <h3>{info.plan.title}: chapters</h3>
          <p className="small muted">Start a chapter when the party gets there: its quests go on the board (for the party, if you've picked one) and its shops open. Its NPCs and handouts are in 📜 Handouts, ready for you to show. Its fights are saved on the Battle screen.</p>
          <ol className="chapters">
            {info.plan.chapters.map((ch) => {
              const started = info.plan!.started.includes(ch.id);
              return (
                <li key={ch.id} className={`chapter ${started ? "started" : ""}`}>
                  <div className="row between wrap">
                    <span><strong>{ch.title}</strong> <span className="muted small">{ch.levels}</span></span>
                    {started ? <span className="tag status-posted">Started</span>
                      : <button className="primary small" disabled={busy} onClick={() => run(() => call(`/campaign/chapters/${ch.id}/start`, "POST", {}), `${ch.title} has begun.`)}>Start chapter</button>}
                  </div>
                  <details>
                    <summary className="small muted">{ch.quests} quests · {ch.npcs.length} NPCs · {ch.handouts.length} handouts · {ch.shops.length} shops · {ch.fights.length} fights</summary>
                    <p className="small">{ch.overview}</p>
                    {ch.readAloud && <blockquote className="read-aloud small"><strong>Read aloud:</strong> <em>{ch.readAloud}</em></blockquote>}
                    {ch.npcs.length > 0 && <p className="small"><strong>People:</strong> {ch.npcs.join(", ")}</p>}
                    {ch.handouts.length > 0 && <p className="small"><strong>Handouts:</strong> {ch.handouts.join(", ")}</p>}
                    {ch.shops.length > 0 && <p className="small"><strong>Shops:</strong> {ch.shops.join(", ")}</p>}
                    {ch.fights.length > 0 && <p className="small"><strong>Fights:</strong> {ch.fights.join(", ")}</p>}
                    <p className="small muted"><strong>Ending:</strong> {ch.ending}</p>
                  </details>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <section className="card">
        <h3>Campaigns planned in advance</h3>
        <p className="small muted">Starting one makes a new campaign with everything in place: NPCs with portraits, handouts, quests, shops and fights, hidden until you need them. Your current campaign is kept.</p>
        {info.plans.map((p) => (
          <div key={p.id} className="plan-card row between wrap">
            <span className="grow"><strong>{p.title}</strong> <span className="muted small">levels {p.levels} · {p.sessions}</span><br /><span className="small">{p.tagline}</span></span>
            <button className="primary" disabled={busy} onClick={() => confirm(`Start a new campaign: ${p.title}? The table switches to it; your current campaign is kept.`) && run(() => call("/campaigns", "POST", { plan: p.id }))}>Start this campaign</button>
          </div>
        ))}
      </section>
      {msg && <p className="small">{msg}</p>}
    </div>
  );
}

/** The DM's OpenAI key (saved on this laptop only) and players' portrait requests waiting for approval. */
function ArtOnDemand() {
  const [status, setStatus] = useState<{ hasKey: boolean; portraitCap: number } | null>(null);
  const [requests, setRequests] = useState<{ id: string; characterName: string; byName: string; description: string }[]>([]);
  const [key, setKey] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const load = () => {
    call<{ hasKey: boolean; portraitCap: number }>("/art/status").then(setStatus).catch(() => {});
    call<{ requests: typeof requests }>("/art/requests").then((r) => setRequests(r.requests)).catch(() => {});
  };
  useEffect(() => {
    load();
    const on = (e: Event) => { if ((e as CustomEvent).detail?.type === "portraitRequest") load(); };
    tableEvents.addEventListener("table", on);
    return () => tableEvents.removeEventListener("table", on);
  }, []);
  const saveKey = async (k: string) => {
    setMsg("");
    try { await call("/art/key", "POST", { key: k }); setKey(""); setMsg(k ? "Key saved on this laptop." : "Key removed."); load(); } catch (e) { setMsg((e as Error).message); }
  };
  const decide = async (id: string, approve: boolean) => {
    setBusy(id);
    try { await call(`/art/requests/${id}`, "POST", { approve }); } catch (e) { setMsg((e as Error).message); } finally { setBusy(""); load(); }
  };
  return (
    <section className="card">
      <h3>🎨 Art on demand</h3>
      <p className="small muted">Paint pictures during play with your own OpenAI key: an icon for an item you made up (from its item card), a battle map from a description (Map, Maps), and portraits your players ask for. About 1 cent an icon or portrait, about 6 cents a map. The key stays on this laptop; players never see it.</p>
      {status?.hasKey ? (
        <div className="row wrap"><span className="tag status-posted">Key saved</span><button className="small ghost" onClick={() => saveKey("")}>Remove the key</button></div>
      ) : (
        <div className="row wrap">
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="sk-…" aria-label="OpenAI key" autoComplete="off" />
          <button className="primary small" disabled={!key.trim()} onClick={() => saveKey(key.trim())}>Save the key</button>
          <span className="small muted">From platform.openai.com, API keys.</span>
        </div>
      )}
      {requests.length > 0 && (
        <>
          <h4>Portrait requests</h4>
          {requests.map((r) => (
            <div key={r.id} className="row between wrap portrait-request">
              <span><strong>{r.characterName}</strong> <span className="muted small">({r.byName})</span>: <em>{r.description}</em></span>
              <span className="row">
                <button className="primary small" disabled={!!busy || !status?.hasKey} onClick={() => decide(r.id, true)}>{busy === r.id ? "Painting…" : "Paint it"}</button>
                <button className="small ghost" disabled={!!busy} onClick={() => decide(r.id, false)}>No</button>
              </span>
            </div>
          ))}
          <p className="small muted">Players can have up to {status?.portraitCap ?? 3} portraits painted per hero; you can always paint more from their sheet.</p>
        </>
      )}
      {msg && <p className="small">{msg}</p>}
    </section>
  );
}
