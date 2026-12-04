// The campaign journal: every "Previously on…" the DM has shown, newest first, for everyone to read back.

import { useEffect, useState } from "react";
import { call, tableEvents } from "./api";

interface Entry { id: string; title: string; text: string; at: number; shown: boolean }

export function JournalPage() {
  const [j, setJ] = useState<{ campaign: string; entries: Entry[] } | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    const load = () => call<{ campaign: string; entries: Entry[] }>("/journal").then(setJ).catch((e) => setErr((e as Error).message));
    load();
    // A recap shown now arrives as a handout: read it back in here too.
    const on = (e: Event) => { if ((e as CustomEvent).detail?.type === "handout") load(); };
    tableEvents.addEventListener("table", on);
    return () => tableEvents.removeEventListener("table", on);
  }, []);
  if (err) return <p className="error">{err}</p>;
  if (!j) return <p className="muted">Loading…</p>;
  return (
    <div className="stack journal">
      <section className="card">
        <h2>📖 {j.campaign}: the journal</h2>
        <p className="small muted">The story so far, one session at a time: every recap your DM has read out, newest first.</p>
      </section>
      {!j.entries.length && <p className="muted">Nothing here yet. After a session, your DM writes a "Previously on…" and it lands here.</p>}
      {j.entries.map((e) => (
        <article key={e.id} className="card journal-entry">
          <h3>{e.title}</h3>
          <p className="small muted">{new Date(e.at).toLocaleDateString([], { dateStyle: "long" })}{!e.shown ? " · not shown to the players yet" : ""}</p>
          <div className="handout-text">{e.text}</div>
        </article>
      ))}
    </div>
  );
}
