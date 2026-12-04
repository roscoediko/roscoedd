// The DM's Campaign page: separate campaigns (each its own world; logins are shared), campaigns planned in
// advance (load one and everything is in place, hidden), and its chapters (start one to post its quests and
// open its shops; its NPCs and handouts wait in the Handouts list for the DM to show).

import { tableEvents } from "./api";
import { useEffect, useState } from "react";
import { call, getToken } from "./api";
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
      <Backups />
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
/** Backups: the whole table in one file the DM keeps somewhere safe, put back on this laptop or a new one. */
function Backups() {
  const [kept, setKept] = useState<{ name: string; size: number; at: number }[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const load = () => call<{ backups: typeof kept }>("/backups").then((r) => setKept(r.backups)).catch(() => {});
  useEffect(() => { load(); }, []);
  const save = async (path: string, fallback: string) => {
    setBusy("download"); setMsg("");
    try {
      const res = await fetch(`/api${path}`, { headers: { authorization: `Bearer ${getToken()}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Error ${res.status}`);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? fallback;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMsg("Saved. Keep it somewhere other than this laptop: a USB stick, cloud drive or email to yourself.");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(""); }
  };
  const restore = async (file: File | null, from?: string, label?: string) => {
    if (!file && !from) return;
    if (!window.confirm(`Put back ${label ?? file?.name}? Everything at the table now (every campaign, character and map) is replaced by the backup. A copy of the table as it is now is kept first, so you can undo it.`)) return;
    setBusy("restore"); setMsg("");
    try {
      const res = await fetch(`/api/backup/restore${from ? `?from=${encodeURIComponent(from)}` : ""}`, { method: "POST", headers: { "content-type": "application/zip", authorization: `Bearer ${getToken()}` }, body: file ?? undefined });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? `Error ${res.status}`);
      setMsg(json.signedIn ? "Backup put back. Reloading…" : "Backup put back. Sign in with a name and PIN from that backup.");
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) { setMsg((e as Error).message); setBusy(""); }
  };
  const when = (t: number) => new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const size = (n: number) => (n > 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const label = (n: string) => (n.startsWith("auto-") ? "Daily copy" : n.startsWith("before-restore-") ? "Before a restore" : "Copy");
  return (
    <section className="card backups">
      <h3>💾 Backups</h3>
      <p className="small muted">One file holds the whole table: every campaign, character, map, handout, picture and sound (not your OpenAI key). Download one after each session and keep it off this laptop. To move to a new laptop, install the app there, sign up, then put the backup back.</p>
      <div className="row wrap">
        <button className="primary small" disabled={!!busy} onClick={() => save("/backup", "heroes-of-azeroth-backup.zip")}>{busy === "download" ? "Preparing…" : "⬇ Download a backup"}</button>
        <label className={`button small ${busy ? "disabled" : ""}`}>
          ⬆ Put back a backup…
          <input type="file" accept=".zip,application/zip" hidden disabled={!!busy} aria-label="Backup file" onChange={(e) => { const f = e.target.files?.[0] ?? null; e.target.value = ""; restore(f); }} />
        </label>
      </div>
      {kept.length > 0 && (
        <details>
          <summary className="small">Copies kept on this laptop ({kept.length})</summary>
          <p className="small muted">The app saves a copy every day it runs (the last 7 are kept), and one before every restore.</p>
          {kept.map((b) => (
            <div key={b.name} className="row between wrap backup-row">
              <span className="small"><strong>{label(b.name)}</strong> · {when(b.at)} · {size(b.size)}</span>
              <span className="row">
                <button className="small ghost" disabled={!!busy} onClick={() => save(`/backups/${b.name}`, b.name)}>Download</button>
                <button className="small ghost" disabled={!!busy} onClick={() => restore(null, b.name, `the ${label(b.name).toLowerCase()} from ${when(b.at)}`)}>Put back</button>
              </span>
            </div>
          ))}
        </details>
      )}
      {msg && <p className="small">{msg}</p>}
    </section>
  );
}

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
