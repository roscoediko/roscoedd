// Sound and music, all from the DM's own files (it works offline). Music loops on every screen; effects
// (a door, thunder, a dragon's roar) play once. Each player sets their own music volume or mutes with 🔔.

import { useEffect, useRef, useState } from "react";
import { call, getToken, mediaUrl } from "./api";

export interface Sound { id: string; name: string; file: string; kind: "music" | "effect"; volume: number }
export interface Playing { id: string; name: string; file: string; volume: number; startedAt: number }

const VOL_KEY = "azeroth-music-volume";
const myVolume = () => { try { const v = Number(localStorage.getItem(VOL_KEY)); return localStorage.getItem(VOL_KEY) == null || isNaN(v) ? 1 : v; } catch { return 1; } };

/** An effect, once (if this screen has sounds on). */
export function playEffect(file: string, volume: number, on: boolean) {
  if (!on) return;
  const a = new Audio(mediaUrl(file));
  a.volume = Math.max(0, Math.min(1, volume));
  a.play().catch(() => {});
}

/** The music for everyone: joins the track where it's up to, loops, and asks for a tap if the browser blocked it. */
export function MusicPlayer({ playing, on }: { playing: Playing | null; on: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [vol, setVol] = useState(myVolume());
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    if (!playing || !on) { a.pause(); setBlocked(false); return; }
    const src = mediaUrl(playing.file);
    if (!a.src.endsWith(src)) {
      a.src = src;
      // Join where the others are (it loops, so wrap round the track's length).
      a.onloadedmetadata = () => { if (a.duration && isFinite(a.duration)) a.currentTime = ((Date.now() - playing.startedAt) / 1000) % a.duration; };
    }
    a.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
  }, [playing?.id, playing?.startedAt, on]);
  useEffect(() => { if (audio.current) audio.current.volume = Math.max(0, Math.min(1, (playing?.volume ?? 0.5) * vol)); }, [playing?.volume, vol]);
  return (
    <>
      <audio ref={audio} loop preload="auto" />
      {playing && on && (
        <div className="music-chip" role="status">
          {blocked
            ? <button className="small primary" onClick={() => audio.current?.play().then(() => setBlocked(false)).catch(() => {})}>🎵 Tap to hear the music</button>
            : <button className="link small" onClick={() => setOpen(!open)} title="Music volume on this screen">🎵 {playing.name}</button>}
          {open && !blocked && (
            <input type="range" min={0} max={1} step={0.05} value={vol} aria-label="Music volume"
              onChange={(e) => { const v = Number(e.target.value); setVol(v); try { localStorage.setItem(VOL_KEY, String(v)); } catch { /* private window */ } }} />
          )}
        </div>
      )}
    </>
  );
}

/** The DM's sound board: upload music and effects, play them for everyone. */
export function SoundBoard({ playing, onClose }: { playing: Playing | null; onClose: () => void }) {
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [kind, setKind] = useState<"music" | "effect">("music");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = () => call<{ sounds: Sound[] }>("/sounds").then((r) => setSounds(r.sounds)).catch((e) => setError((e as Error).message));
  useEffect(() => { load(); }, []);
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        const res = await fetch(`/api/sounds/upload?kind=${kind}&name=${encodeURIComponent(f.name)}`, { method: "POST", headers: { "content-type": f.type || "audio/mpeg", authorization: `Bearer ${getToken()}` }, body: f });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? `Upload failed (${res.status}).`);
      }
      await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const go = (path: string, body?: unknown, method = "POST") => call(path, method, body).then(load).catch((e) => setError((e as Error).message));
  const list = (k: "music" | "effect") => sounds.filter((s) => s.kind === k);
  const row = (s: Sound) => (
    <li key={s.id} className={`row between wrap sound-row ${playing?.id === s.id ? "on" : ""}`}>
      {s.kind === "music"
        ? playing?.id === s.id
          ? <button className="small" onClick={() => go("/sounds/play", { id: null })} aria-label={`Stop ${s.name}`}>■ Stop</button>
          : <button className="small primary" onClick={() => go("/sounds/play", { id: s.id })} aria-label={`Play ${s.name}`}>▶ Play</button>
        : <button className="small primary" onClick={() => go("/sounds/play", { id: s.id })} aria-label={`Play ${s.name}`}>🔊 Play</button>}
      <input className="grow" defaultValue={s.name} aria-label="Name" onBlur={(e) => e.target.value !== s.name && go(`/sounds/${s.id}`, { name: e.target.value })} />
      <input type="range" min={0} max={1} step={0.05} defaultValue={s.volume} aria-label={`Volume of ${s.name}`} title="Volume for everyone"
        onChange={(e) => call(`/sounds/${s.id}`, "POST", { volume: Number(e.target.value) }).catch(() => {})} />
      <button className="small ghost" onClick={() => go(`/sounds/${s.id}`, { kind: s.kind === "music" ? "effect" : "music" })} title="Move to the other list">{s.kind === "music" ? "→ Effect" : "→ Music"}</button>
      <button className="small ghost" onClick={() => confirm(`Delete ${s.name}?`) && go(`/sounds/${s.id}`, undefined, "DELETE")} aria-label={`Delete ${s.name}`}>✕</button>
    </li>
  );
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog wide-dialog" role="dialog" aria-label="Sounds" onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>🎵 Music and sounds</h3><button className="ghost small" onClick={onClose} aria-label="Close">✕</button></div>
        <p className="muted small">Add your own files (MP3, OGG, WAV, M4A): music loops on every screen until you stop it; effects play once. Players can turn the music down on their own screen, or mute with 🔔.</p>
        <div className="row wrap">
          <span className="seg">
            <button className={kind === "music" ? "on" : ""} onClick={() => setKind("music")}>Music</button>
            <button className={kind === "effect" ? "on" : ""} onClick={() => setKind("effect")}>Effect</button>
          </span>
          <label className="button small primary">{busy ? "Uploading…" : `+ Add ${kind === "music" ? "music" : "effects"}`}
            <input type="file" accept="audio/*" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
          </label>
          {playing && <button className="small" onClick={() => go("/sounds/play", { id: null })}>■ Stop the music</button>}
        </div>
        {error && <p className="error" onClick={() => setError("")}>{error}</p>}
        <h4>Music</h4>
        {list("music").length ? <ul className="plain stack">{list("music").map(row)}</ul> : <p className="muted small">No music yet: a tavern tune, a dungeon drone, a battle theme.</p>}
        <h4>Effects</h4>
        {list("effect").length ? <ul className="plain stack">{list("effect").map(row)}</ul> : <p className="muted small">No effects yet: a door slamming, thunder, a roar.</p>}
      </div>
    </div>
  );
}
