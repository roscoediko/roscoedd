// Handouts and NPCs. The DM shows a picture or a note (a letter, a wanted poster, a riddle) to everyone or to one
// player; it pops up, and the 📜 button lists everything they've been shown. NPC cards are people the party meets:
// "Talking now" puts their portrait on every screen, and players keep a People list with their own notes.

import { useState } from "react";
import { call, mediaUrl, uploadPicture } from "./api";
import type { Ctx } from "./App";

export interface Handout {
  id: string; title: string; text: string; image?: string; to: "all" | string[]; shownAt?: number;
  kind?: "handout" | "npc"; role?: string; dmNotes?: string; myNote?: string;
}
const isNpc = (h: Partial<Handout>) => h.kind === "npc";

/** The pop-up for a handout or an NPC card. Players can keep their own notes on it; the DM sees their private notes. */
export function HandoutView({ h, dm, onClose }: { h: Handout; dm?: boolean; onClose: () => void }) {
  const [placed, setPlaced] = useState("");
  const [big, setBig] = useState(false);
  const [note, setNote] = useState(h.myNote ?? "");
  const [saved, setSaved] = useState(true);
  const saveNote = async () => { if (!saved) { await call(`/handouts/${h.id}/note`, "POST", { text: note }).catch(() => {}); setSaved(true); } };
  const npc = isNpc(h);
  return (
    <div className="overlay" onClick={() => { saveNote(); onClose(); }}>
      <div className={`card dialog handout ${npc ? "npc" : ""}`} role="dialog" aria-label={h.title} onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>{npc ? "👤" : "📜"} {h.title}</h3><button className="ghost small" onClick={() => { saveNote(); onClose(); }} aria-label="Close">✕</button></div>
        {npc ? (
          <div className="npc-card">
            {h.image && <img className="npc-portrait" src={mediaUrl(h.image)} alt={h.title} onClick={() => setBig(!big)} />}
            <div className="stack">
              {h.role && <em className="npc-role">{h.role}</em>}
              {h.text && <div className="npc-text">{h.text}</div>}
            </div>
          </div>
        ) : (
          <>
            {h.image && <img className={`handout-img ${big ? "big" : ""}`} src={mediaUrl(h.image)} alt={h.title} onClick={() => setBig(!big)} title={big ? "Tap to shrink" : "Tap to enlarge"} />}
            {h.text && <div className="handout-text">{h.text}</div>}
          </>
        )}
        {big && npc && h.image && <img className="handout-img big" src={mediaUrl(h.image)} alt="" onClick={() => setBig(false)} />}
        {dm && h.dmNotes && <div className="dm-notes"><strong>Your notes (players never see these):</strong> {h.dmNotes}</div>}
        {dm && npc && (
          <div className="row wrap">
            <button className="primary" onClick={() => call("/talking", "POST", { id: h.id }).then(onClose)}>💬 Talking now</button>
            <button onClick={() => call<{ vtt: { activeScene: string | null } }>("/vtt").then((r) => {
              if (!r.vtt.activeScene) throw new Error("Open a map first.");
              return call("/vtt", "POST", { op: "addToken", sceneId: r.vtt.activeScene, name: h.title, ...(h.image ? { image: h.image } : {}), layer: "gm" });
            }).then(() => setPlaced("On the map's GM layer: drag it into place, then move it to Tokens to show the players."), (e) => setPlaced((e as Error).message))}>📍 Put on the map</button>
            {placed && <span className="small muted">{placed}</span>}
          </div>
        )}
        {!dm && (
          <label className="small">My notes (only you see these)
            <textarea rows={3} value={note} onChange={(e) => { setNote(e.target.value); setSaved(false); }} onBlur={saveNote} placeholder={npc ? "What did they tell us? Do we trust them?" : "Anything to remember…"} />
          </label>
        )}
      </div>
    </div>
  );
}

/** Talking now: the NPC's portrait in a corner of every screen it's for. Tap it for the card; the DM ends it. */
export function TalkingCard({ npc, dm, big, onOpen }: { npc: Handout; dm: boolean; big?: boolean; onOpen: () => void }) {
  return (
    <div className={`talking ${big ? "big" : ""}`} role="status">
      <button className="talking-face" onClick={onOpen} title="Open their card">
        {npc.image ? <img src={mediaUrl(npc.image)} alt="" /> : <span>👤</span>}
      </button>
      <div className="talking-text">
        <span className="muted small">Talking to</span>
        <strong>{npc.title}</strong>
        {npc.role && <em className="small">{npc.role}</em>}
      </div>
      {dm && <button className="small ghost" onClick={() => call("/talking", "POST", { id: null })} title="End the conversation">✕ End</button>}
    </div>
  );
}

/** The 📜 list: players reopen what they've been shown; the DM writes, shows, edits and deletes. */
export function HandoutsDialog({ ctx, handouts, onOpen, onClose }: { ctx: Ctx; handouts: Handout[]; onOpen: (h: Handout) => void; onClose: () => void }) {
  const dm = ctx.account.role === "dm";
  const [editing, setEditing] = useState<Partial<Handout> | null>(null);
  const [tab, setTab] = useState<"handouts" | "people">("handouts");
  const players = ctx.accounts.filter((a) => a.role === "player");
  const sorted = [...handouts].filter((h) => (tab === "people") === isNpc(h)).sort((a, b) => (b.shownAt ?? 0) - (a.shownAt ?? 0));
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog wide-dialog" role="dialog" aria-label="Handouts" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>📜 Handouts and people</h3><button className="ghost small" onClick={onClose} aria-label="Close">✕</button></div>
        <span className="seg">
          <button className={tab === "handouts" ? "on" : ""} onClick={() => { setTab("handouts"); setEditing(null); }}>📜 Handouts</button>
          <button className={tab === "people" ? "on" : ""} onClick={() => { setTab("people"); setEditing(null); }}>👤 People{dm ? " (NPCs)" : " we've met"}</button>
        </span>
        {dm && !editing && <button className="primary" onClick={() => setEditing({ title: "", text: "", to: "all", kind: tab === "people" ? "npc" : "handout" })}>{tab === "people" ? "+ New NPC" : "+ New handout"}</button>}
        {editing && <HandoutEditor players={players} draft={editing} onDone={() => setEditing(null)} />}
        {!sorted.length && <p className="muted">{tab === "people"
          ? (dm ? "No NPCs yet. Add the people the party will meet, with a portrait; press Talking now when they speak." : "Nobody yet. The people you meet appear here with their portraits.")
          : (dm ? "No handouts yet: write one, then show it." : "Nothing yet. When the DM shows you a handout, it pops up and stays here.")}</p>}
        <ul className="plain handout-list">
          {sorted.map((h) => (
            <li key={h.id} className="row between wrap">
              <button className="link name" onClick={() => onOpen(h)}>
                {isNpc(h) ? (h.image ? <img className="npc-mini" src={mediaUrl(h.image)} alt="" /> : "👤") : h.image ? "🖼" : "📄"} {h.title}{h.role ? <span className="muted small"> · {h.role}</span> : null}
                {!dm && h.myNote ? <span className="muted small"> ✎</span> : null}
              </button>
              <span className="muted small">
                {dm && (h.to === "all" ? "Everyone" : h.to.map((id) => ctx.accounts.find((a) => a.id === id)?.name ?? "?").join(", "))}
                {dm && (h.shownAt ? " · shown" : " · not shown yet")}
              </span>
              {dm && (
                <span className="row">
                  {isNpc(h) && <button className="small primary" onClick={() => call("/talking", "POST", { id: h.id })}>💬 Talking now</button>}
                  <button className={`small ${isNpc(h) ? "" : "primary"}`} onClick={() => call(`/handouts/${h.id}/show`, "POST")}>{h.shownAt ? "Show again" : "Show"}</button>
                  <button className="small" onClick={() => setEditing(h)}>Edit</button>
                  <button className="small ghost" onClick={() => confirm(`Delete "${h.title}"?`) && call(`/handouts/${h.id}`, "DELETE")}>Delete</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function HandoutEditor({ players, draft, onDone }: { players: { id: string; name: string }[]; draft: Partial<Handout>; onDone: () => void }) {
  const [d, setD] = useState(draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const everyone = d.to === "all" || d.to == null;
  const save = async (show: boolean) => {
    setBusy(true);
    try {
      const r = await call<{ handout: Handout }>("/handouts", "POST", d);
      if (show) await call(`/handouts/${r.handout.id}/show`, "POST");
      onDone();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="card stack handout-editor">
      {isNpc(d) ? (
        <>
          <label>Name<input value={d.title ?? ""} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="Marshal Dughan" /></label>
          <label>Title or role<input value={d.role ?? ""} onChange={(e) => setD({ ...d, role: e.target.value })} placeholder="Marshal of Goldshire" /></label>
          <label>What the players know<textarea rows={4} value={d.text ?? ""} onChange={(e) => setD({ ...d, text: e.target.value })} placeholder="A tired, stern man who runs the Goldshire Watch…" /></label>
        </>
      ) : (
        <>
          <label>Title<input value={d.title ?? ""} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="A letter sealed with red wax" /></label>
          <label>Text<textarea rows={5} value={d.text ?? ""} onChange={(e) => setD({ ...d, text: e.target.value })} placeholder="Read aloud, or let them read it themselves…" /></label>
        </>
      )}
      <label>Your notes (never shown to players)<textarea rows={2} value={d.dmNotes ?? ""} onChange={(e) => setD({ ...d, dmNotes: e.target.value })} placeholder={isNpc(d) ? "Secretly in the Defias' pay…" : "Where they find it, what it means…"} /></label>
      <div className="row wrap">
        <label className="button small">{busy ? "Uploading…" : d.image ? (isNpc(d) ? "Change portrait" : "Change picture") : isNpc(d) ? "Add a portrait" : "Add a picture"}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            try { setD({ ...d, image: await uploadPicture(f) }); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
          }} />
        </label>
        {d.image && <><img className="handout-thumb" src={mediaUrl(d.image)} alt="" /><button className="small ghost" onClick={() => setD({ ...d, image: undefined })}>Remove picture</button></>}
      </div>
      <div className="row wrap">
        <strong className="small">For:</strong>
        <label className="row small"><input type="checkbox" checked={everyone} onChange={(e) => setD({ ...d, to: e.target.checked ? "all" : [] })} /> Everyone</label>
        {!everyone && players.map((p) => (
          <label key={p.id} className="row small">
            <input type="checkbox" checked={(d.to as string[]).includes(p.id)} onChange={(e) => setD({ ...d, to: e.target.checked ? [...(d.to as string[]), p.id] : (d.to as string[]).filter((x) => x !== p.id) })} /> {p.name}
          </label>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="primary" disabled={busy || !d.title?.trim()} onClick={() => save(true)}>Save and show</button>
        <button disabled={busy || !d.title?.trim()} onClick={() => save(false)}>Save for later</button>
        <button className="ghost" onClick={onDone}>Cancel</button>
      </div>
    </div>
  );
}
