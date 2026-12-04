// The DM's Campaign page: separate campaigns (each its own world; logins are shared), campaigns planned in
// advance (load one and everything is in place, hidden), and its chapters (start one to post its quests and
// open its shops; its NPCs and handouts wait in the Handouts list for the DM to show).

import { tableEvents } from "./api";
import { useEffect, useState } from "react";
import { call, getToken } from "./api";
import { FLIGHT_POINTS, flightCost, flightPoint, formatMoney } from "@azeroth/rules";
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
      <SessionZero ctx={ctx} />
      <PartyTravel ctx={ctx} />
      <SessionRecap />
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
interface SzItem { id: string; label: string; note: string; done: boolean }
/** Session zero: a checklist before the first game. The app ticks what it can see; the DM ticks the rest. */
function SessionZero({ ctx }: { ctx: Ctx }) {
  const [sz, setSz] = useState<{ auto: SzItem[]; manual: SzItem[] } | null>(null);
  const load = () => call<{ auto: SzItem[]; manual: SzItem[] }>("/session-zero").then(setSz).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!sz) return null;
  const all = [...sz.auto, ...sz.manual];
  const left = all.filter((x) => !x.done).length;
  const tick = async (id: string, on: boolean) => {
    const manual = sz.manual.map((m) => (m.id === id ? { ...m, done: on } : m));
    setSz({ ...sz, manual }); // ticks at once; the server keeps it
    try { setSz(await call("/session-zero", "POST", { done: manual.filter((m) => m.done).map((m) => m.id) })); } catch { load(); }
  };
  return (
    <section className="card session-zero">
      <details open={left > 0}>
        <summary><h3 className="inline">🎲 Session zero</h3> <span className={`tag ${left ? "" : "status-posted"}`}>{left ? `${left} to go` : "Ready to play"}</span></summary>
        <p className="small muted">Before the first game: get everyone into the app, make heroes, and agree on the table's rules. The app ticks what it can see; tick the rest when you've talked it through.</p>
        <div className="row wrap"><a className="button small primary" href="#/join">🖨 Join sheet (QR code, steps, table rules)</a><button className="small ghost" onClick={load}>Check again</button></div>
        <ul className="checklist">
          {sz.auto.map((x) => <li key={x.id} className={x.done ? "done" : ""}><span className="check-mark" aria-hidden>{x.done ? "✅" : "⬜"}</span><span><strong>{x.label}</strong><br /><span className="small muted">{x.note}</span></span></li>)}
          {sz.manual.map((x) => (
            <li key={x.id} className={x.done ? "done" : ""}>
              <label className="check"><input type="checkbox" checked={x.done} onChange={(e) => tick(x.id, e.target.checked)} aria-label={x.label} />
                <span><strong>{x.label}</strong><br /><span className="small muted">{x.note}</span></span></label>
            </li>
          ))}
        </ul>
        <Logins ctx={ctx} />
      </details>
    </section>
  );
}

/** Players and logins: a new PIN for a player who forgot theirs, and handing a hero to another player. */
function Logins({ ctx }: { ctx: Ctx }) {
  const players = ctx.accounts.filter((a) => a.role === "player");
  const [msg, setMsg] = useState("");
  if (!players.length) return null;
  const resetPin = async (id: string, name: string) => {
    const pin = window.prompt(`A new PIN for ${name} (4 to 8 digits). Tell it to them; they'll be signed out of their other devices.`);
    if (!pin) return;
    try { await call(`/accounts/${id}/pin`, "POST", { pin }); setMsg(`${name} has a new PIN.`); } catch (e) { setMsg((e as Error).message); }
  };
  const give = async (charId: string, accountId: string, hero: string) => {
    const to = players.find((p) => p.id === accountId);
    if (!to || !window.confirm(`Hand ${hero} to ${to.name}?`)) return;
    try { await call(`/characters/${charId}/owner`, "POST", { accountId }); setMsg(`${hero} now belongs to ${to.name}.`); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <details className="logins">
      <summary className="small">Players and logins ({players.length})</summary>
      <p className="small muted">Forgot a PIN? Set a new one here. Made a new login? Hand their hero over to it.</p>
      {players.map((p) => (
        <div key={p.id} className="login-row">
          <div className="row between wrap"><strong>{p.name}</strong><button className="small ghost" onClick={() => resetPin(p.id, p.name)}>Set a new PIN</button></div>
          {ctx.characters.filter((c) => c.owner === p.id).map((c) => (
            <div key={c.id} className="row wrap small">
              <span>{c.name}</span>
              <select value="" onChange={(e) => give(c.id, e.target.value, c.name)} aria-label={`Hand ${c.name} to another player`}>
                <option value="">Hand to…</option>
                {players.filter((o) => o.id !== p.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
          ))}
        </div>
      ))}
      {msg && <p className="small">{msg}</p>}
    </details>
  );
}

/** Where the party is (a town with a flight master): arriving there teaches the party its flight path; the DM can fly everyone on. */
function PartyTravel({ ctx }: { ctx: Ctx }) {
  const here = flightPoint(ctx.settings.location);
  const [to, setTo] = useState("");
  useEffect(() => { setTo(""); }, [here?.id]); // a new starting town: pick the destination again
  const [msg, setMsg] = useState("");
  const options = (filter: (p: (typeof FLIGHT_POINTS)[number]) => boolean) => (["eastern", "kalimdor"] as const).map((k) => (
    <optgroup key={k} label={k === "eastern" ? "Eastern Kingdoms" : "Kalimdor"}>
      {FLIGHT_POINTS.filter((p) => p.continent === k && filter(p)).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.zone}{p.side !== "Neutral" ? `, ${p.side}` : ""})</option>)}
    </optgroup>
  ));
  const move = async (pointId: string) => {
    setMsg("");
    try { await call("/party/location", "POST", { pointId: pointId || null }); setMsg(pointId ? "The party has arrived. Everyone who can use its flight master now knows it." : ""); } catch (e) { setMsg((e as Error).message); }
  };
  const flyAll = async (force = false) => {
    setMsg("");
    try {
      const r = await call<{ flown: number; stuck: string[] }>("/party/fly", "POST", { to, force });
      setMsg(`Flown: ${r.flown} hero${r.flown === 1 ? "" : "es"}.${r.stuck.length ? ` Left behind: ${r.stuck.join(" ")}` : ""}`);
      setTo("");
    } catch (e) {
      const err = e as Error & { body?: { stuck?: string[] } };
      if (err.body?.stuck && window.confirm(`${err.message}\n\nFly the others anyway?`)) return flyAll(true);
      setMsg(err.message);
    }
  };
  return (
    <section className="card party-travel">
      <h3>🗺 Where is the party?</h3>
      <p className="small muted">Pick the town the party is in. Everyone learns its flight master (if it serves them), flights leave from here, and players bind their Hearthstones here. Riding and mounts: open a "Riding trainer and stable" shop.</p>
      <div className="row wrap">
        <select value={here?.id ?? ""} onChange={(e) => move(e.target.value)} aria-label="Where the party is">
          <option value="">(somewhere on the road)</option>
          {options(() => true)}
        </select>
      </div>
      {here && (
        <div className="row wrap">
          <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="Fly the party to">
            <option value="">Fly the party to…</option>
            {options((p) => flightCost(here, p) != null)}
          </select>
          <button className="small" disabled={!to || flightCost(here, flightPoint(to)!) == null} onClick={() => flyAll()}>Fly{to && flightCost(here, flightPoint(to)!) != null ? ` · ${formatMoney(flightCost(here, flightPoint(to)!)!)} each` : ""}</button>
        </div>
      )}
      {msg && <p className="small">{msg}</p>}
    </section>
  );
}

interface Recap { id: string; title: string; text: string; at: number; from: number; to: number; handout?: string }
/** The session recap: a "Previously on…" drafted from the table log, edited by the DM, shown to everyone; kept as the campaign's journal. */
function SessionRecap() {
  const [recaps, setRecaps] = useState<Recap[]>([]);
  const [draft, setDraft] = useState<{ title: string; text: string; from: number; to: number; lines: number } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => call<{ recaps: Recap[] }>("/recaps").then((r) => setRecaps(r.recaps)).catch(() => {});
  useEffect(() => { load(); }, []);
  const write = async () => {
    setMsg("");
    try { setDraft(await call("/recaps/draft")); } catch (e) { setMsg((e as Error).message); }
  };
  const save = async (show: boolean) => {
    if (!draft) return;
    setBusy(true);
    try {
      await call("/recaps", "POST", { title: draft.title, text: draft.text, from: draft.from, to: draft.to, show });
      setDraft(null);
      setMsg(show ? "Saved to the journal and shown to everyone." : "Saved to the journal.");
      load();
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); setMsg(done); load(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const day = (t: number) => new Date(t).toLocaleDateString([], { dateStyle: "medium" });
  return (
    <section className="card recap">
      <h3>📜 Session recap</h3>
      <p className="small muted">At the end of the night, the app drafts a "Previously on…" from the table log since your last recap: where the party went, who they met, the fights, quests, treasure, levels and close calls. Edit it, then show it at the start of the next session. Every recap is kept here as the campaign's journal.</p>
      {!draft ? (
        <button className="primary small" onClick={write}>✍ Write this session's recap</button>
      ) : (
        <div className="stack recap-draft">
          <p className="small muted">Drafted from {draft.lines} log line{draft.lines === 1 ? "" : "s"}{draft.lines ? `, ${day(draft.from)}` : ""}. Change anything you like.</p>
          <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="Recap title" />
          <textarea rows={10} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} aria-label="Recap text" />
          <div className="row wrap">
            <button className="primary small" disabled={busy || !draft.text.trim()} onClick={() => save(true)}>Save and show everyone</button>
            <button className="small" disabled={busy || !draft.text.trim()} onClick={() => save(false)}>Save to the journal</button>
            <button className="small ghost" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}
      {recaps.length > 0 && (
        <details>
          <summary className="small">The journal ({recaps.length} recap{recaps.length === 1 ? "" : "s"})</summary>
          {[...recaps].reverse().map((r) => (
            <div key={r.id} className="recap-entry">
              {editing === r.id ? (
                <RecapEditor r={r} busy={busy} onSave={(title, text) => act(async () => { await call(`/recaps/${r.id}`, "POST", { title, text }); setEditing(null); }, "Recap saved.")} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <div className="row between wrap">
                    <strong>{r.title} <span className="muted small">· {day(r.at)}</span></strong>
                    <span className="row">
                      <button className="small ghost" disabled={busy} onClick={() => act(() => call(`/recaps/${r.id}/show`, "POST"), "Shown to everyone.")}>Show</button>
                      <button className="small ghost" disabled={busy} onClick={() => setEditing(r.id)}>Edit</button>
                      <button className="small ghost" disabled={busy} onClick={() => window.confirm(`Delete "${r.title}" from the journal?`) && act(() => call(`/recaps/${r.id}`, "DELETE"), "Deleted.")}>Delete</button>
                    </span>
                  </div>
                  <p className="small recap-text">{r.text}</p>
                </>
              )}
            </div>
          ))}
        </details>
      )}
      {msg && <p className="small">{msg}</p>}
    </section>
  );
}
function RecapEditor({ r, busy, onSave, onCancel }: { r: Recap; busy: boolean; onSave: (title: string, text: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(r.title);
  const [text, setText] = useState(r.text);
  return (
    <div className="stack">
      <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Recap title" />
      <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} aria-label="Recap text" />
      <div className="row"><button className="primary small" disabled={busy || !text.trim()} onClick={() => onSave(title, text)}>Save</button><button className="small ghost" onClick={onCancel}>Cancel</button></div>
    </div>
  );
}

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
