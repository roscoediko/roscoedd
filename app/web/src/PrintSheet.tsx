// A printable character sheet: everything on one or two pages, in ink-friendly black and white. "Print" in the
// browser's dialog can also save it as a PDF.

import { useEffect } from "react";
import { ABILITY_IDS, derive, formatMoney, type Character } from "@azeroth/rules";
import type { Ctx } from "./App";
import { equippedItems } from "./ItemInfo";
import { mediaUrl } from "./api";

const NAMES: Record<string, string> = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" };
const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export function PrintSheet({ ctx, c, auto = true }: { ctx: Ctx; c: Character; auto?: boolean }) {
  const d = ctx.data;
  const s = derive(c, d);
  const race = d.races.find((r) => r.id === c.race)?.name ?? c.race;
  const cls = d.classes[c.classId]?.name ?? c.classId;
  const bg = d.backgrounds.find((b) => b.id === c.background)?.name ?? "";
  useEffect(() => {
    document.body.classList.add("printing");
    const t = auto ? setTimeout(() => window.print(), 600) : undefined;
    return () => { document.body.classList.remove("printing"); if (t) clearTimeout(t); };
  }, [auto]);
  const profs = (c.professions ?? []).map((p) => `${d.professions.find((x) => x.id === p.id)?.name ?? p.id} (rank ${p.rank})`);
  return (
    <div className="print-sheet">
      <div className="print-actions no-print">
        <button className="primary" onClick={() => window.print()}>🖨 Print (or save as PDF)</button>
        <a className="button" href={`#/c/${c.id}/sheet`}>Back to the sheet</a>
      </div>
      <header className="ps-head">
        {c.portrait && <img className="ps-portrait" src={mediaUrl(c.portrait)} alt="" />}
        <div>
          <h1>{c.name}</h1>
          <p>Level {c.level} {race} {cls}{bg ? ` · ${bg}` : ""}</p>
          <p className="ps-small">Heroes of Azeroth · printed {new Date().toLocaleDateString()}</p>
        </div>
        <div className="ps-boxes">
          <div><b>{s.ac}</b><span>Armor Class</span></div>
          <div><b>{c.state.hp} / {s.hpMax}</b><span>Hit points</span></div>
          <div><b>{sign(s.initiative)}</b><span>Initiative</span></div>
          <div><b>{sign(s.proficiencyBonus)}</b><span>Proficiency</span></div>
          <div><b>{s.resource.max}</b><span>{s.resource.name}</span></div>
          {s.dc ? <div><b>{s.dc}</b><span>Save DC</span></div> : null}
        </div>
      </header>

      <section className="ps-scores">
        {ABILITY_IDS.map((a) => (
          <div key={a}><span>{NAMES[a]}</span><b>{sign(s.mods[a])}</b><span className="ps-small">{s.scores[a]} · save {sign(s.saves[a].bonus)}{s.saves[a].proficient ? " ●" : ""}</span></div>
        ))}
      </section>

      <div className="ps-cols">
        <section>
          <h2>Attacks</h2>
          <table><tbody>{s.attacks.map((a, i) => <tr key={i}><td>{a.name}</td><td>{sign(a.bonus)}</td><td>{a.damage}</td></tr>)}</tbody></table>
          <h2>Skills</h2>
          <p className="ps-list">{s.skills.map((k) => `${k.name} ${sign(k.bonus)}${k.expertise ? " ●●" : k.proficient ? " ●" : ""}`).join(" · ")}</p>
          <h2>Gear</h2>
          <p className="ps-list">{equippedItems(d, c).map((i) => i.name).join(" · ") || "—"}</p>
          <p className="ps-list"><b>Money:</b> {formatMoney(c.money)}</p>
          <p className="ps-list"><b>Bags:</b> {c.inventory.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", ") || "—"}</p>
          {profs.length > 0 && <p className="ps-list"><b>Professions:</b> {profs.join(", ")}</p>}
        </section>
        <section>
          <h2>{cls === "Priest" ? "Spells" : "Abilities"}</h2>
          <table className="ps-abilities"><tbody>
            {s.abilities.map((k) => (
              <tr key={k.ability.id}>
                <td><b>{k.ability.name}</b>{k.rank > 1 ? ` (Rank ${["I", "II", "III"][k.rank - 1]})` : ""}</td>
                <td>{[k.cost ? `${k.cost} ${s.resource.name}` : "", k.dice ?? "", k.ability.action ?? ""].filter(Boolean).join(" · ")}</td>
              </tr>
            ))}
          </tbody></table>
          {Object.keys(c.talents ?? {}).length > 0 && (
            <>
              <h2>Talents</h2>
              <p className="ps-list">{Object.entries(c.talents).filter(([, v]) => v).map(([id, v]) => `${id.replace(/-/g, " ")} ${v}`).join(" · ")}</p>
            </>
          )}
          <h2>Racial traits</h2>
          <p className="ps-list">{[...s.racial.senses, ...s.racial.resistances.map((r) => `${r} resistance (minor)`)].join(" · ")}</p>
          {s.racial.notes.length > 0 && <ul className="ps-notes-list">{s.racial.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
          {c.notes && <><h2>Notes</h2><p className="ps-notes">{c.notes}</p></>}
        </section>
      </div>
    </div>
  );
}
