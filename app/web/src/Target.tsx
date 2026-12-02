// "Who is it for?" A heal or buff goes straight onto the chosen characters' sheets.

import { useEffect, useState } from "react";
import { call } from "./api";

export interface PartyMember { id: string; name: string; classId: string; level: number; hp: number; hpMax: number; tempHp: number }

export function TargetPicker({ title, many, selfId, onPick, onClose }: {
  title: string; many: boolean; selfId: string; onPick: (ids: string[]) => void; onClose: () => void;
}) {
  const [party, setParty] = useState<PartyMember[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    call<{ party: PartyMember[] }>("/party")
      .then((r) => {
        // Most hurt first: that's usually who needs the heal.
        const list = [...r.party].sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax);
        setParty(list);
        setPicked(many ? list.map((p) => p.id) : []);
      })
      .catch((e) => setError((e as Error).message));
  }, [many]);
  const toggle = (id: string) => setPicked(many ? (picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]) : [id]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>{title}: who?</h3>
          <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {error && <p className="error">{error}</p>}
        {!party && !error && <p className="muted">Loading the party…</p>}
        <div className="targets">
          {party?.map((p) => (
            <button key={p.id} className={`target ${picked.includes(p.id) ? "on" : ""}`} onClick={() => toggle(p.id)}>
              <strong>{p.name}{p.id === selfId ? " (you)" : ""}</strong>
              <span className="small">{p.hp}{p.tempHp ? ` +${p.tempHp}` : ""} / {p.hpMax} HP</span>
              <span className="hpline"><i style={{ width: `${Math.max(0, Math.min(100, (p.hp / p.hpMax) * 100))}%` }} /></span>
            </button>
          ))}
        </div>
        <button className="primary" disabled={!picked.length} onClick={() => onPick(picked)}>
          {many ? `Cast on ${picked.length}` : "Cast"}
        </button>
      </div>
    </div>
  );
}
