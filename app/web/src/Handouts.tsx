// Handouts: the DM shows a picture or a note (a letter, a wanted poster, a riddle) to everyone or to one player.
// It pops up on their screen, and the 📜 button in the top bar lists every handout they've been shown.

import { useState } from "react";
import { call, mediaUrl, uploadPicture } from "./api";
import type { Ctx } from "./App";

export interface Handout { id: string; title: string; text: string; image?: string; to: "all" | string[]; shownAt?: number }

/** The pop-up a player (or the DM) sees when a handout is shown. */
export function HandoutView({ h, onClose }: { h: Handout; onClose: () => void }) {
  const [big, setBig] = useState(false);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog handout" role="dialog" aria-label={h.title} onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>📜 {h.title}</h3><button className="ghost small" onClick={onClose} aria-label="Close">✕</button></div>
        {h.image && <img className={`handout-img ${big ? "big" : ""}`} src={mediaUrl(h.image)} alt={h.title} onClick={() => setBig(!big)} title={big ? "Tap to shrink" : "Tap to enlarge"} />}
        {h.text && <div className="handout-text">{h.text}</div>}
      </div>
    </div>
  );
}

/** The 📜 list: players reopen what they've been shown; the DM writes, shows, edits and deletes. */
export function HandoutsDialog({ ctx, handouts, onOpen, onClose }: { ctx: Ctx; handouts: Handout[]; onOpen: (h: Handout) => void; onClose: () => void }) {
  const dm = ctx.account.role === "dm";
  const [editing, setEditing] = useState<Partial<Handout> | null>(null);
  const players = ctx.accounts.filter((a) => a.role === "player");
  const sorted = [...handouts].sort((a, b) => (b.shownAt ?? 0) - (a.shownAt ?? 0));
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog wide-dialog" role="dialog" aria-label="Handouts" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>📜 Handouts</h3><button className="ghost small" onClick={onClose} aria-label="Close">✕</button></div>
        {dm && !editing && <button className="primary" onClick={() => setEditing({ title: "", text: "", to: "all" })}>+ New handout</button>}
        {editing && <HandoutEditor players={players} draft={editing} onDone={() => setEditing(null)} />}
        {!sorted.length && <p className="muted">{dm ? "No handouts yet: write one, then show it." : "Nothing yet. When the DM shows you a handout, it pops up and stays here."}</p>}
        <ul className="plain handout-list">
          {sorted.map((h) => (
            <li key={h.id} className="row between wrap">
              <button className="link name" onClick={() => onOpen(h)}>{h.image ? "🖼" : "📄"} {h.title}</button>
              <span className="muted small">
                {dm && (h.to === "all" ? "Everyone" : h.to.map((id) => ctx.accounts.find((a) => a.id === id)?.name ?? "?").join(", "))}
                {dm && (h.shownAt ? " · shown" : " · not shown yet")}
              </span>
              {dm && (
                <span className="row">
                  <button className="small primary" onClick={() => call(`/handouts/${h.id}/show`, "POST")}>{h.shownAt ? "Show again" : "Show"}</button>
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
      <label>Title<input value={d.title ?? ""} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="A letter sealed with red wax" /></label>
      <label>Text<textarea rows={5} value={d.text ?? ""} onChange={(e) => setD({ ...d, text: e.target.value })} placeholder="Read aloud, or let them read it themselves…" /></label>
      <div className="row wrap">
        <label className="button small">{busy ? "Uploading…" : d.image ? "Change picture" : "Add a picture"}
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
