// The rulebook in the app: contents, search and the chapters themselves. The last copy is kept on the device
// (IndexedDB), so the book still opens when the laptop is off or out of Wi-Fi range. Players read the player's
// chapters; the DM, and players the DM ticks here, also read the DM's chapters.

import { useEffect, useMemo, useRef, useState } from "react";
import { call, getToken, type Account } from "./api";

export interface BookSection { id: string; depth: number; title: string }
export interface BookPart { id: string; title: string; header: string; dmOnly: boolean; html: string; sections: BookSection[] }
export interface Book { version: string; full: boolean; parts: BookPart[] }
interface Saved { book: Book; savedAt: number; account?: string }

// ------------------------------------------------------------------ the copy kept on this device

const DB = "azeroth-book", STORE = "book";
function db(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    if (typeof indexedDB === "undefined") return fail(new Error("no IndexedDB"));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
export async function savedBook(): Promise<Saved | null> {
  try {
    const d = await db();
    return await new Promise((ok) => {
      const r = d.transaction(STORE).objectStore(STORE).get("current");
      r.onsuccess = () => ok((r.result as Saved) ?? null);
      r.onerror = () => ok(null);
    });
  } catch { return null; }
}
async function saveBook(s: Saved) {
  try {
    const d = await db();
    await new Promise<void>((ok) => {
      const t = d.transaction(STORE, "readwrite");
      t.objectStore(STORE).put(s, "current");
      t.oncomplete = () => ok();
      t.onerror = () => ok();
    });
  } catch { /* private mode: the book still reads online */ }
}

// ------------------------------------------------------------------ search

interface Entry { part: BookPart; id: string; title: string; path: string; text: string; lower: string }
/** One entry per heading: the heading and the text under it, up to the next heading. */
function indexBook(book: Book): Entry[] {
  const out: Entry[] = [];
  for (const part of book.parts) {
    const doc = new DOMParser().parseFromString(`<div>${part.html}</div>`, "text/html");
    let cur: Entry = { part, id: part.id, title: part.title, path: part.header, text: "", lower: "" };
    const chain: string[] = [];
    const flush = () => { cur.lower = `${cur.title}\n${cur.text}`.toLowerCase(); out.push(cur); };
    for (const el of Array.from(doc.body.firstElementChild!.children)) {
      const m = el.tagName.match(/^H([1-6])$/);
      if (m && el.id) {
        flush();
        const depth = Number(m[1]);
        chain.length = Math.max(0, depth - 2);
        const title = el.textContent ?? "";
        cur = { part, id: el.id, title, path: [part.header, ...chain.filter(Boolean)].join(" › "), text: "", lower: "" };
        if (depth >= 2) chain[depth - 2] = title;
      } else cur.text += `${el.textContent ?? ""}\n`;
    }
    flush();
  }
  return out;
}
function search(index: Entry[], q: string): { e: Entry; snippet: string }[] {
  const terms = q.toLowerCase().split(/\s+/).filter((t) => t.length > 1 || /\d/.test(t));
  if (!terms.length) return [];
  const hits = index.filter((e) => terms.every((t) => e.lower.includes(t)));
  const phrase = q.toLowerCase().trim();
  const word = (x: string) => new RegExp(`\\b${x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  const words = terms.map(word), whole = word(phrase);
  // Title matches first (whole words beat parts of words), then the exact phrase in the text.
  const score = (e: Entry) => {
    const t = e.title.toLowerCase();
    return (t === phrase ? 100 : 0) + (whole.test(t) ? 50 : t.includes(phrase) ? 20 : 0) + words.filter((w) => w.test(t)).length * 10
      + (whole.test(e.lower) ? 8 : e.lower.includes(phrase) ? 4 : 0);
  };
  return hits.sort((a, b) => score(b) - score(a)).slice(0, 60).map((e) => {
    const lower = e.text.toLowerCase();
    const at = Math.max(lower.indexOf(phrase), lower.indexOf(terms[0]));
    const from = Math.max(0, at - 60);
    const snippet = at < 0 ? e.text.slice(0, 160) : `${from > 0 ? "…" : ""}${e.text.slice(from, from + 180).replace(/\s+/g, " ")}…`;
    return { e, snippet };
  });
}
function Highlight({ text, q }: { text: string; q: string }) {
  const terms = q.split(/\s+/).filter((t) => t.length > 1).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!terms.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${terms.join("|")})`, "ig"));
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))}</>;
}

// ------------------------------------------------------------------ the page

/** "#/rules/p3-armor-class" opens that heading; "#/rules/search/fireball" searches. */
export const rulesLink = (query: string) => `#/rules/search/${encodeURIComponent(query)}`;

export function RulesPage({ account, accounts, route }: { account: Account | null; accounts?: Account[]; route: string[] }) {
  const [book, setBook] = useState<Book | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  /** Phones: the contents fold away under a button. */
  const [tocOpen, setTocOpen] = useState(false);
  const [players, setPlayers] = useState<Account[]>(accounts ?? []);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => { if (accounts) setPlayers(accounts); }, [accounts]);

  const target = route[0] === "search" ? null : route[0] ?? null;
  const query = route[0] === "search" ? decodeURIComponent(route.slice(1).join("/")) : "";
  const [q, setQ] = useState(query);
  useEffect(() => setQ(query), [query]);

  useEffect(() => {
    let live = true;
    (async () => {
      const saved = await savedBook();
      // A saved copy from another account (a shared tablet) only shows the player's chapters' worth of trust.
      const usable = saved && (!account || !saved.account || saved.account === account.id || !saved.book.full) ? saved : null;
      if (usable && live) { setBook(usable.book); setSavedAt(usable.savedAt); }
      if (!getToken()) { if (live) setOffline(true); if (!usable && live) setError("Sign in once while you're on the table's Wi-Fi to save the rulebook on this device."); return; }
      try {
        const b = await call<Book>("/book");
        if (!live) return;
        setBook(b); setOffline(false); setSavedAt(Date.now());
        if (b.version !== usable?.book.version || account?.id !== usable?.account) await saveBook({ book: b, savedAt: Date.now(), account: account?.id });
      } catch {
        if (!live) return;
        setOffline(true);
        if (!usable) setError("Can't reach the laptop, and there's no saved copy of the rulebook on this device yet.");
      }
    })();
    return () => { live = false; };
  }, [account?.id]);

  const index = useMemo(() => (book ? indexBook(book) : []), [book]);
  const results = useMemo(() => (q.trim().length >= 2 ? search(index, q) : []), [index, q]);
  const partId = target?.split("-")[0] ?? book?.parts[0]?.id;
  const part = book?.parts.find((p) => p.id === partId) ?? book?.parts[0];

  // Jump to the heading in the address, once the chapter is on screen.
  useEffect(() => {
    if (!part) return;
    setOpen(part.id);
    setTocOpen(false);
    const el = target && target !== part.id ? document.getElementById(target) : null;
    if (el) el.scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
  }, [part?.id, target, q.trim().length >= 2]);

  // Links between chapters ("#p6-armor") stay inside the reader.
  const onContentClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    const href = a?.getAttribute("href");
    if (href && /^#p\d+/.test(href)) { e.preventDefault(); location.hash = `/rules/${href.slice(1)}`; }
  };

  const download = async () => {
    setBusy("ebook");
    try {
      const res = await fetch("/api/book.epub", { headers: { authorization: `Bearer ${getToken()}` } });
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = (res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1]) ?? "heroes-of-azeroth.epub";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch { setError("Couldn't download the ebook. Are you on the table's Wi-Fi?"); }
    setBusy("");
  };

  const flag = async (who: Account, full: boolean) => {
    setBusy(who.id);
    try {
      const r = await call<{ account: Account }>(`/accounts/${who.id}/book`, "POST", { full });
      setPlayers((ps) => ps.map((p) => (p.id === who.id ? r.account : p)));
    } catch (e) { setError((e as Error).message); }
    setBusy("");
  };

  const searching = q.trim().length >= 2;
  if (!book) return (
    <div className="rules-empty card">
      <h2>Rulebook</h2>
      <p className={error ? "error" : "muted"}>{error || "Loading the rulebook…"}</p>
      <a href="#/" className="button">Back</a>
    </div>
  );

  return (
    <div className="rules">
      <aside className="rules-side">
        <div className="rules-bar">
          <input className="rules-search" type="search" placeholder="Search the rules…" value={q} aria-label="Search the rules"
            onChange={(e) => { setQ(e.target.value); history.replaceState(null, "", e.target.value ? rulesLink(e.target.value) : "#/rules"); }} />
          <button className="rules-toc-btn small" aria-expanded={tocOpen} onClick={() => setTocOpen(!tocOpen)}>☰ Contents</button>
        </div>
        {(offline || (!searching && part)) && <p className="rules-where small muted">{!searching && part ? part.header : ""}{offline ? `${!searching && part ? " · " : ""}📴 Offline copy` : ""}</p>}
        <div className={`rules-fold ${tocOpen ? "open" : ""}`}>
        <nav className="rules-toc" aria-label="Contents">
          {book.parts.map((p) => (
            <div key={p.id} className={`toc-part ${p.id === part?.id ? "on" : ""}`}>
              <a href={`#/rules/${p.id}`} onClick={() => setQ("")}>{p.header}{p.dmOnly ? <span className="dm-tag" title="DM's chapter">DM</span> : null}</a>
              {open === p.id && (
                <ul>{p.sections.filter((s) => s.depth === 2).map((s) => <li key={s.id}><a href={`#/rules/${s.id}`} onClick={() => setQ("")}>{s.title}</a></li>)}</ul>
              )}
            </div>
          ))}
        </nav>
        <div className="rules-tools">
          {offline
            ? <p className="small muted">📴 Offline: reading the copy saved {savedAt ? new Date(savedAt).toLocaleDateString() : "earlier"}.</p>
            : <p className="small muted">✓ Saved on this device for reading offline.</p>}
          {!offline && <button className="small" onClick={download} disabled={busy === "ebook"}>{busy === "ebook" ? "Preparing…" : `📖 Download ebook${book.full ? " (full)" : ""}`}</button>}
          {!offline && <p className="small muted">Opens in Apple Books, Google Play Books or Kobo; Kindle via Send to Kindle.</p>}
          {account?.role === "dm" && !offline && (
            <details className="rules-access">
              <summary>Who can read the DM's chapters</summary>
              <p className="small muted">Players read the player's chapters. Tick a player to let them read the Bestiary, Monsters and campaign guides too.</p>
              {players.filter((p) => p.role !== "dm").map((p) => (
                <label key={p.id} className="row small">
                  <input type="checkbox" checked={!!p.fullBook} disabled={busy === p.id} onChange={(e) => flag(p, e.target.checked)} /> {p.name}
                </label>
              ))}
              {!players.some((p) => p.role !== "dm") && <p className="small muted">No players yet.</p>}
            </details>
          )}
          {error && <p className="small error">{error}</p>}
        </div>
        </div>
      </aside>
      <div className="rules-main" ref={content}>
        {searching ? (
          <div className="rules-results">
            <p className="muted small">{results.length ? `${results.length === 60 ? "60+" : results.length} result${results.length === 1 ? "" : "s"} for “${q.trim()}”` : `Nothing found for “${q.trim()}”.`}</p>
            {results.map(({ e, snippet }) => (
              <a key={e.id} className="rules-hit card" href={`#/rules/${e.id}`} onClick={() => setQ("")}>
                <span className="small muted">{e.path}</span>
                <strong><Highlight text={e.title} q={q} /></strong>
                <span className="small"><Highlight text={snippet} q={q} /></span>
              </a>
            ))}
          </div>
        ) : part && (
          <>
            <article className="rules-text" onClick={onContentClick} dangerouslySetInnerHTML={{ __html: part.html }} />
            <nav className="rules-pager">
              {(() => {
                const i = book.parts.indexOf(part);
                const prev = book.parts[i - 1], next = book.parts[i + 1];
                return <>
                  {prev ? <a className="button" href={`#/rules/${prev.id}`}>← {prev.header}</a> : <span />}
                  {next ? <a className="button" href={`#/rules/${next.id}`}>{next.header} →</a> : <span />}
                </>;
              })()}
            </nav>
          </>
        )}
      </div>
    </div>
  );
}
