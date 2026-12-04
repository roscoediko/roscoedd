// The join sheet for session zero: one page to print (or show on the TV) with a QR code to scan, how to sign up
// and make a hero, turning on turn alerts, and the table's rules. "Print" can also save it as a PDF.

import { useEffect, useState } from "react";
import { call } from "./api";

interface Join { best?: string; secure?: string; wifi: string[]; vpn: string[]; qr: string | null; campaign: string; durability: boolean }

export function JoinSheet() {
  const [j, setJ] = useState<Join | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { call<Join>("/join").then(setJ).catch((e) => setErr((e as Error).message)); }, []);
  useEffect(() => { document.body.classList.add("printing"); return () => document.body.classList.remove("printing"); }, []);
  if (err) return <p className="error">{err}</p>;
  if (!j) return <p className="muted">Loading…</p>;
  const others = [...new Set([...(j.secure && j.best !== j.secure ? [j.secure] : []), ...j.wifi, ...j.vpn])].filter((u) => u !== j.best);
  return (
    <div className="join-sheet">
      <div className="print-actions no-print">
        <button className="primary" onClick={() => window.print()}>🖨 Print (or save as PDF)</button>
        <a className="button" href="#/campaign">Back</a>
      </div>
      <header>
        <h1>Heroes of Azeroth</h1>
        <p className="js-sub">{j.campaign === "Main campaign" ? "Join the table" : <>Join the table: <strong>{j.campaign}</strong></>}</p>
      </header>
      <div className="js-join">
        {j.qr ? <div className="js-qr" aria-label="QR code to join" dangerouslySetInnerHTML={{ __html: j.qr }} /> : <p className="warn-text">No network address found: connect the laptop to the Wi-Fi or hotspot.</p>}
        <div>
          <p className="js-step-title">Scan with your phone's camera, or type:</p>
          <p className="js-url">{j.best ?? "(no address yet)"}</p>
          {others.length > 0 && <p className="small">Also works: {others.join(" · ")}</p>}
          <p className="small">{j.secure
            ? "This is the secure Tailscale address: install the Tailscale app and sign in to the table's network first (ask the DM). It keeps working offline once you've added it to your home screen."
            : "Join the same Wi-Fi (or hotspot) as the DM's laptop first."}</p>
        </div>
      </div>
      <ol className="js-steps">
        <li><strong>Sign up:</strong> pick a name and a 4–8 digit PIN. That's your login on every device.</li>
        <li><strong>Add it to your home screen:</strong> Share → Add to Home Screen (iPhone), or ⋮ → Install app (Android). It opens like an app, and the rulebook works offline.</li>
        <li><strong>Make your hero:</strong> New character. Race, class, scores and gear are filled in step by step; the DM checks it over.</li>
        <li><strong>Tap the bell 🔔</strong> at the top: a chime, a buzz and a banner when it's your turn (and allow notifications if it asks).</li>
        <li><strong>Read up:</strong> Rules has the whole players' guide; Journal has the story so far.</li>
      </ol>
      <section className="js-rules">
        <h2>Our table's rules</h2>
        <ul>
          <li><strong>Loot:</strong> Need, Greed or Pass. Need beats Greed; Need only what you'll equip right away.</li>
          <li><strong>Gear durability:</strong> {j.durability ? "on. Hits, fumbles and deaths wear gear down; repair it at a merchant (or as a Journeyman smith or leatherworker)." : "off for this campaign."}</li>
          <li><strong>Your turn:</strong> move up to your speed on the map, then act from your sheet. Tap End turn when you're done.</li>
          <li><strong>Lines and veils:</strong> ____________________________________________</li>
          <li><strong>We play:</strong> ____________________ (when) · ________ (how long)</li>
        </ul>
      </section>
      <p className="js-foot small">The first account on a new table becomes the DM. Forgot your PIN? The DM can't see it, but can set you a new one (Campaign, Session zero, Players and logins).</p>
    </div>
  );
}
