// The encounter generator (Chapter 10): pick a location (or a zone), a level and a difficulty; get a fight from one
// monster family that lives there, sized with the simulator-calibrated budget; reroll it (or one monster), lock the
// ones you like, then add it to the initiative tracker.

import { useEffect, useMemo, useState } from "react";
import {
  DIFFICULTY_NAMES, ROLE_NAMES, encounterBudget, familyFits, generateEncounter, rateEncounter, rerollSlot, rosterMonster, setSlotCount,
  type Difficulty, type GeneratedEncounter, type MonsterDef,
} from "@azeroth/rules";
import type { Ctx } from "./App";

const DIFFS: Difficulty[] = ["easy", "medium", "hard", "deadly"];
const RATING: Record<string, string> = { trivial: "Trivial", easy: "Easy", medium: "Medium", hard: "Hard", deadly: "Deadly", beyond: "Beyond deadly" };
const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const KEY = "azeroth.encgen";

interface Settings { zone: string; location: string; level: number; party: number; difficulty: Difficulty; dungeon: boolean; rare: boolean; waves: boolean; family: string }

function loadSettings(def: Settings): Settings {
  try { return { ...def, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return def; }
}

export function EncounterGenerator({ ctx, add }: { ctx: Ctx; add: (def: MonsterDef, count: number, hiddenOverride?: boolean) => Promise<boolean> }) {
  const b = ctx.data.bestiary;
  const pcs = ctx.characters;
  const avgLevel = pcs.length ? Math.round(pcs.reduce((t, c) => t + c.level, 0) / pcs.length) : 1;
  const [s, setS] = useState<Settings>(() => loadSettings({ zone: "", location: "forest", level: avgLevel, party: Math.max(1, pcs.length) || 5, difficulty: "medium", dungeon: false, rare: true, waves: false, family: "" }));
  const set = (p: Partial<Settings>) => setS((x) => ({ ...x, ...p }));
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }, [s]);
  const zones = b.zones ?? [];
  const zone = zones.find((z) => z.name === s.zone);
  const locations = (b.locations ?? []).filter((l) => !zone || zone.locations.includes(l.id));
  const families = useMemo(() => {
    const here = (b.families ?? []).filter((f) => f.locations.includes(s.location));
    const local = zone ? here.filter((f) => zone.families.includes(f.id)) : [];
    return local.length ? local : here;
  }, [b, s.location, zone]);
  const fitting = families.filter((f) => familyFits(f, s.location, s.level, 1));
  const [enc, setEnc] = useState<GeneratedEncounter | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [added, setAdded] = useState("");

  const pickZone = (name: string) => {
    const z = zones.find((x) => x.name === name);
    if (!z) return set({ zone: "" });
    set({ zone: name, location: z.locations.includes(s.location) ? s.location : z.locations[0], level: Math.max(z.levels[0], Math.min(z.levels[1], s.level)) });
  };
  const roll = (keepLocks: boolean) => {
    const keep = keepLocks && enc ? enc.slots.filter((x) => x.locked) : [];
    const r = generateEncounter(b, {
      location: s.location, level: s.level, difficulty: s.difficulty, partySize: s.party, dungeon: s.dungeon,
      rareChance: s.rare ? 0.12 : 0, reinforcements: s.waves, zone: s.zone || undefined,
      familyId: keep.length ? enc!.familyId : s.family || undefined, keep, variantName: keep.length ? enc?.variant?.name : undefined,
    });
    if ("error" in r) { setError(r.error); setEnc(null); return; }
    setError(""); setEnc(r); setOpen(null); setAdded("");
  };
  const toTracker = async () => {
    if (!enc) return;
    for (const x of enc.slots) {
      const def = x.wave === 2 ? { ...x.def, name: `${x.def.name} (wave 2)`.slice(0, 40), notes: `${x.def.notes ?? ""} Arrives at the start of round 3.` } : x.def;
      if (!(await add(def, x.count, x.wave === 2 ? true : undefined))) return;
    }
    setAdded(`Added ${enc.slots.reduce((t, x) => t + x.count, 0)} monsters to the fight.${enc.slots.some((x) => x.wave === 2) ? " The second wave is hidden: reveal it on round 3." : ""}`);
  };
  const rating = enc ? rateEncounter(enc.points, enc.partySize) : null;
  const caps = DIFFS.map((d) => encounterBudget(d, s.party));

  return (
    <div className="stack-sm encgen">
      <div className="fields">
        <label>Zone (optional)
          <select value={s.zone} onChange={(e) => { pickZone(e.target.value); set({ family: "" }); }}>
            <option value="">Any zone</option>
            {zones.map((z) => <option key={z.name} value={z.name}>{z.name} ({z.levels[0]}–{z.levels[1]})</option>)}
          </select>
        </label>
        <label>Location
          <select value={s.location} onChange={(e) => set({ location: e.target.value, family: "" })}>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <label>Party level<input type="number" min={1} max={20} value={s.level} onChange={(e) => set({ level: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} /></label>
        <label>Party size<input type="number" min={1} max={10} value={s.party} onChange={(e) => set({ party: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} /></label>
        <label>Monster family
          <select value={s.family} onChange={(e) => set({ family: e.target.value })}>
            <option value="">Any that live here</option>
            {families.map((f) => <option key={f.id} value={f.id}>{f.name}{fitting.includes(f) ? "" : ` (usually ${f.levels[0]}–${f.levels[1]})`}</option>)}
          </select>
        </label>
      </div>
      <div className="seg" role="radiogroup" aria-label="Difficulty">
        {DIFFS.map((d) => (
          <button key={d} role="radio" aria-checked={s.difficulty === d} className={`seg-btn d-${d} ${s.difficulty === d ? "on" : ""}`} onClick={() => set({ difficulty: d })}>{DIFFICULTY_NAMES[d]}</button>
        ))}
      </div>
      <div className="row wrap small">
        <label className="check"><input type="checkbox" checked={s.dungeon} onChange={(e) => set({ dungeon: e.target.checked })} /> Dungeon (Elites)</label>
        <label className="check"><input type="checkbox" checked={s.rare} onChange={(e) => set({ rare: e.target.checked })} /> A Rare may wander in</label>
        <label className="check"><input type="checkbox" checked={s.waves} onChange={(e) => set({ waves: e.target.checked })} /> Second wave on round 3</label>
      </div>
      <div className="row wrap">
        <button className="primary" onClick={() => roll(false)}>{enc ? "New encounter" : "Generate encounter"}</button>
        {enc && <button onClick={() => roll(true)} title="Keep the locked monsters, reroll the rest">Reroll{enc.slots.some((x) => x.locked) ? " (keep locked)" : ""}</button>}
      </div>
      {error && <p className="error">{error}</p>}

      {enc && rating && (
        <div className="enc-result">
          <div className="row between wrap">
            <h4>{enc.familyName}{enc.variant ? ` (${enc.variant.name})` : ""}</h4>
            <span className={`tag d-${rating.difficulty}`} title={`Budget for ${enc.partySize}: Easy ≤ ${caps[0].toFixed(1)}, Medium ≤ ${caps[1].toFixed(1)}, Hard ≤ ${caps[2].toFixed(1)}, Deadly ≤ ${caps[3].toFixed(1)}`}>
              {RATING[rating.difficulty]} · {enc.points.toFixed(1)} of {encounterBudget(enc.difficulty, enc.partySize).toFixed(1)}
            </span>
          </div>
          {enc.hook && <p className="hook">{enc.hook}</p>}
          {enc.note && <p className="small warn-text">{enc.note}</p>}
          <ul className="bags">
            {enc.slots.map((x, i) => (
              <li key={i} className={`enc-slot ${x.locked ? "locked" : ""}`}>
                <button className="link name left" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                  {x.name} <span className="tags">
                    <span className="tag">{x.role === "rare" ? "Rare elite" : ROLE_NAMES[x.role]}</span>
                    {x.elite && <span className="tag">Elite</span>}
                    {x.wave === 2 && <span className="tag warn">Round 3</span>}
                  </span>
                </button>
                <div className="row between">
                  <span className="row tight">
                    <button className="ghost small" aria-label={`Fewer ${x.name}`} onClick={() => setEnc(setSlotCount(enc, i, x.count - 1))}>−</button>
                    <strong className="count">{x.count}×</strong>
                    <button className="ghost small" aria-label={`More ${x.name}`} onClick={() => setEnc(setSlotCount(enc, i, x.count + 1))}>+</button>
                  </span>
                  <span className="row tight">
                    <button className={`ghost small ${x.locked ? "on" : ""}`} aria-pressed={!!x.locked} title="Keep this one when you reroll" onClick={() => setEnc({ ...enc, slots: enc.slots.map((y, j) => (j === i ? { ...y, locked: !y.locked } : y)) })}>{x.locked ? "Locked" : "Lock"}</button>
                    <button className="ghost small" title="Swap for another monster of this family" onClick={() => setEnc(rerollSlot(b, enc, i))}>Swap</button>
                  </span>
                </div>
                <StatBlock def={x.def} open={open === i} />
              </li>
            ))}
          </ul>
          <div className="row wrap">
            <button className="primary" onClick={toTracker}>Add to initiative</button>
            <span className="muted small">{enc.flavor}</span>
          </div>
          {added && <p className="small good-text">{added}</p>}
        </div>
      )}
    </div>
  );
}

/** One monster: a summary line, and its abilities when opened. */
function StatBlock({ def, open }: { def: MonsterDef; open: boolean }) {
  return (
    <div className="small">
      <span className="muted">
        Level {def.level} {def.type} · HP {def.hp} · AC {def.ac} · {def.attacks.map((a) => `${a.count > 1 ? `${a.count}× ` : ""}${a.name} ${sign(a.bonus)} (${a.damage})`).join(", ")} · Saves {sign(def.saves)} · DC {def.dc}
      </span>
      {open && (
        <ul className="features">
          {def.features.map((f, i) => <li key={i}><strong>{f.name}.</strong> {f.text}</li>)}
          {def.notes && <li className="muted">{def.notes}</li>}
        </ul>
      )}
    </div>
  );
}

/** Browse Chapter 10 by family and add any member at any level. */
export function RosterBrowser({ ctx, add }: { ctx: Ctx; add: (def: MonsterDef, count: number) => Promise<boolean> }) {
  const b = ctx.data.bestiary;
  const fams = b.families ?? [];
  const pcs = ctx.characters;
  const [famId, setFamId] = useState(fams[0]?.id ?? "");
  const [level, setLevel] = useState(pcs.length ? Math.round(pcs.reduce((t, c) => t + c.level, 0) / pcs.length) : 3);
  const [elite, setElite] = useState(false);
  const [n, setN] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(null);
  const fam = fams.find((f) => f.id === famId);
  const [variant, setVariant] = useState("");
  const v = fam?.variants.find((x) => x.name === variant) ?? fam?.variants[0] ?? null;
  return (
    <div className="stack-sm">
      <div className="fields">
        <label>Family<select value={famId} onChange={(e) => { setFamId(e.target.value); setVariant(""); }}>{fams.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        {fam && fam.variants.length > 0 && (
          <label>{fam.name === "Elementals" ? "Element" : "Tribe"}<select value={v?.name ?? ""} onChange={(e) => setVariant(e.target.value)}>{fam.variants.map((x) => <option key={x.name}>{x.name}</option>)}</select></label>
        )}
        <label>Level<input type="number" min={1} max={20} value={level} onChange={(e) => setLevel(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} /></label>
        <label className="check"><input type="checkbox" checked={elite} onChange={(e) => setElite(e.target.checked)} /> Elite</label>
      </div>
      {fam && (
        <>
          <p className="small muted">{fam.flavor} Lives in: {fam.locations.map((l) => b.locations?.find((x) => x.id === l)?.name ?? l).join(", ")} · levels {fam.levels[0]}–{fam.levels[1]}.</p>
          <ul className="bags">
            {fam.members.map((m) => {
              const def = rosterMonster(b, fam, m, { level, elite, variant: v, partySize: Math.max(1, pcs.length) });
              const k = n[m.name] ?? 1;
              return (
                <li key={m.name} className="enc-slot">
                  <div className="row between wrap">
                    <button className="link name grow left" onClick={() => setOpen(open === m.name ? null : m.name)}>
                      {def.name} <span className="tag">{ROLE_NAMES[m.role]}</span> <span className="muted small">usually {m.levels[0]}–{m.levels[1]}</span>
                    </button>
                    <input className="num tiny" type="number" min={1} max={20} value={k} onChange={(e) => setN({ ...n, [m.name]: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} aria-label={`How many ${def.name}`} />
                    <button className="small" onClick={() => add(def, k)}>Add</button>
                  </div>
                  <StatBlock def={def} open={open === m.name} />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
