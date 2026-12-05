// Character creation and editing on one page, top to bottom: who you are, your class (with its guide),
// level, ability scores, background and skills, and a starting kit. The full step-by-step wizard with
// level previews comes in Phase 2.

import { useMemo, useState } from "react";
import {
  ABILITY_IDS, STARTING_EQUIPMENT, buildTalents, talentPoints, abilityScores, derive, emptyState, formatMoney, modifier, startingGear,
  type AbilityId, type Character, type Scores,
} from "@azeroth/rules";
import { call } from "./api";
import { Coins, ItemEditor } from "./Items";
import { ItemLink, ItemInfoButton, eqItems } from "./ItemInfo";
import type { Ctx } from "./App";
import { Text } from "./Text";

type Method = "standard" | "pointbuy" | "manual";
type Draft = Omit<Character, "id" | "owner" | "state">;

const NAMES: Record<AbilityId, string> = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" };

/** The standard array arranged for each class, so a new character starts sensible. */
const STARTING_SCORES: Record<string, Scores> = {
  warrior: { str: 15, agi: 13, sta: 14, int: 8, spi: 10, pre: 12 },
  rogue: { str: 10, agi: 15, sta: 14, int: 12, spi: 8, pre: 13 },
  priest: { str: 8, agi: 12, sta: 14, int: 10, spi: 15, pre: 13 },
  mage: { str: 8, agi: 14, sta: 13, int: 15, spi: 12, pre: 10 },
  warlock: { str: 8, agi: 14, sta: 13, int: 15, spi: 12, pre: 10 },
  hunter: { str: 10, agi: 15, sta: 14, int: 8, spi: 13, pre: 12 },
  druid: { str: 10, agi: 14, sta: 13, int: 12, spi: 15, pre: 8 },
  paladin: { str: 15, agi: 8, sta: 14, int: 10, spi: 12, pre: 13 },
  shaman: { str: 13, agi: 10, sta: 14, int: 8, spi: 15, pre: 12 },
};

/** Armor types a class is trained in, read from the class's Armor Training line. */
function armorTypes(training: string): string[] {
  const t = training.toLowerCase();
  if (t.includes("heavy")) return ["Cloth", "Light", "Medium", "Heavy", "Shield"];
  if (t.includes("medium")) return ["Cloth", "Light", "Medium", "Shield"];
  if (t.includes("light")) return ["Cloth", "Light"];
  return ["Cloth"];
}

export function CharacterForm({ ctx, existing }: { ctx: Ctx; existing?: Character }) {
  const { data } = ctx;
  const classIds = Object.keys(data.classes);
  const [d, setD] = useState<Draft>(() =>
    existing
      ? structuredClone({ ...existing, id: undefined, owner: undefined, state: undefined }) as unknown as Draft
      : {
          name: "", race: "human", classId: classIds[0], level: 1, background: data.backgrounds[0].id,
          baseScores: STARTING_SCORES[classIds[0]] ?? { str: 15, agi: 14, sta: 13, int: 8, spi: 10, pre: 12 },
          racialIncreases: { str: 2, sta: 1 }, asi: [], skills: [], expertise: [], talents: {},
          equipment: {}, money: 0, inventory: [], notes: "",
        },
  );
  const [method, setMethod] = useState<Method>(existing ? "manual" : "standard");
  const [kit, setKit] = useState<"a" | "b">("a");
  const [weapon, setWeapon] = useState<string>("");
  const [showMissing, setShowMissing] = useState(false);
  const [buildPick, setBuildPick] = useState("");
  const dm = ctx.account.role === "dm";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const cls = data.classes[d.classId];
  const race = data.races.find((r) => r.id === d.race)!;
  const bg = data.backgrounds.find((b) => b.id === d.background)!;
  const asiLevels = cls.features.find((f) => f.id === "ability-score-improvement")?.levels.filter((l) => l <= d.level) ?? [];
  // Unchosen improvements default to +2 in the class's main ability (what the menus show).
  const asiFilled = asiLevels.map((l) => d.asi.find((a) => a.level === l) ?? { level: l, increases: { [cls.primaryAbility]: 2 } });
  const restricted = (raceId: string, classId: string) => {
    const allowed = data.classicRestrictions[raceId];
    return allowed ? !allowed.includes(classId) : false;
  };

  // New characters get their gear from the starting kit; existing ones keep theirs.
  const kitChoice = STARTING_EQUIPMENT[d.classId]?.choices;
  const gear = existing ? null : startingGear(cls, kit, weapon || kitChoice?.options[0]);

  // Preview the derived sheet as choices change.
  const preview = useMemo(() => {
    try {
      const c = { ...d, asi: asiFilled, ...(gear ?? {}), id: "preview", owner: "", state: emptyState() } as Character;
      return { sheet: derive(c, data), scores: abilityScores(c) };
    } catch {
      return null;
    }
  }, [d, data, gear?.equipment, JSON.stringify(asiFilled)]);

  const expertiseCount = d.classId === "rogue" ? (d.level >= 6 ? 4 : 2) : 0;
  // The Human Spirit (Chapter 3): one more skill, of any kind.
  const humanExtra = d.race === "human" ? 1 : 0;
  const classList = cls.skillChoices?.from ?? [];
  const classSkillCount = (cls.skillChoices?.count ?? 0) + humanExtra;
  const chosenClassSkills = d.skills.filter((s) => !bg.skills.includes(s));
  const offList = chosenClassSkills.filter((s) => !classList.includes(s)).length;
  const allSkills = data.rules.abilities.flatMap((a) => a.skills);

  const pickClass = (id: string) => {
    setWeapon("");
    setBuildPick("");
    pickClassInner(id);
  };
  const pickClassInner = (id: string) =>
    setD((x) => ({ ...x, classId: id, baseScores: existing || method !== "standard" ? x.baseScores : STARTING_SCORES[id] ?? x.baseScores, skills: x.skills.filter((s) => bg.skills.includes(s)), expertise: [] }));

  const pickRace = (id: string) => {
    const r = data.races.find((x) => x.id === id)!;
    // A free people (goblin, Skyborne) chooses a side: start them on the table's usual side, Alliance.
    setD((x) => ({ ...x, race: id, faction: r.faction === "Either" ? x.faction ?? "Alliance" : undefined, racialIncreases: Object.keys(r.abilityScores.default).length ? { ...r.abilityScores.default } : x.racialIncreases }));
  };

  const pickBackground = (id: string) => {
    const b = data.backgrounds.find((x) => x.id === id)!;
    setD((x) => ({ ...x, background: id, skills: [...new Set([...b.skills, ...x.skills.filter((s) => !bg.skills.includes(s))])] }));
  };

  const toggleSkill = (s: string) => {
    if (bg.skills.includes(s)) return;
    if (d.skills.includes(s)) set("skills", d.skills.filter((x) => x !== s));
    else if (chosenClassSkills.length < classSkillCount && (classList.includes(s) || offList < humanExtra)) set("skills", [...d.skills, s]);
  };
  const toggleExpertise = (s: string) => {
    if (d.expertise.includes(s)) set("expertise", d.expertise.filter((x) => x !== s));
    else if (d.expertise.length < expertiseCount) set("expertise", [...d.expertise, s]);
  };

  // What still needs choosing, listed by the Create button.
  const missing: string[] = [];
  if (!d.name.trim()) missing.push("a name");
  if (method === "standard") {
    const want = [...data.rules.standardArray].sort().join();
    if (ABILITY_IDS.map((id) => d.baseScores[id]).sort().join() !== want) missing.push("each standard array value used once");
  }
  if (method === "pointbuy") {
    const spent = ABILITY_IDS.reduce((t, id) => t + (data.rules.pointBuy.cost[String(d.baseScores[id])] ?? 99), 0);
    if (spent > data.rules.pointBuy.budget) missing.push(`point buy within ${data.rules.pointBuy.budget} points`);
  }
  if (chosenClassSkills.length > classSkillCount || offList > humanExtra) missing.push("fewer skills (you have more than your class and race allow)");
  if (chosenClassSkills.length < classSkillCount) missing.push(`${classSkillCount - chosenClassSkills.length} more class skill${classSkillCount - chosenClassSkills.length > 1 ? "s" : ""}`);
  if (d.expertise.length < expertiseCount) missing.push(`${expertiseCount - d.expertise.length} more Expertise pick${expertiseCount - d.expertise.length > 1 ? "s" : ""}`);

  const save = async () => {
    if (missing.length) {
      setShowMissing(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const talents = existing ? d.talents : buildPick ? buildTalents(cls, buildPick, d.level) : {};
      const body = { ...d, talents, kit, weapon: weapon || kitChoice?.options[0], skills: [...new Set([...bg.skills, ...d.skills])], asi: asiFilled };
      const r = existing
        ? await call<{ character: Character }>(`/characters/${existing.id}`, "PUT", body)
        : await call<{ character: Character }>("/characters", "POST", body);
      ctx.go(`/c/${r.character.id}/combat`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const allowedArmor = armorTypes(cls.traits["Armor Training"] ?? "");
  const armors = data.items.armor.filter((a) => a.type !== "Shield" && allowedArmor.includes(a.type));

  return (
    <div className="stack form">
      <h2>{existing ? `Edit ${existing.name}` : "New character"}</h2>

      <section className="card">
        <h3>Name</h3>
        <input value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="Character name" />
      </section>

      <section className="card">
        <h3>Race</h3>
        <div className="chips">
          {data.races.map((r) => (
            <button key={r.id} className={r.id === d.race ? "chip on" : "chip"} onClick={() => pickRace(r.id)}>
              <span>{r.name}</span>
              <span className={`small faction-${r.faction.toLowerCase()}`}>{r.faction === "Either" ? "Either side" : r.faction}</span>
            </button>
          ))}
        </div>
        {race.faction === "Either" && (
          <div className="side-pick">
            <strong>Your side:</strong>
            {(["Alliance", "Horde"] as const).map((f) => (
              <label key={f} className={`chip ${d.faction === f ? "on" : ""}`}>
                <input type="radio" name="side" checked={d.faction === f} onChange={() => set("faction", f)} aria-label={f} />
                {f}{race.id === "skyborne" ? (f === "Alliance" ? " (High Order)" : " (Windshapers)") : ""}
              </label>
            ))}
            <span className="small muted">{race.id === "goblin" ? "The Cartel hires out to both: you count as this faction for cities, flight masters and reputation." : "The High Order joined the Alliance; the Windshapers, the Horde."}</span>
          </div>
        )}
        <div className="muted"><Text text={race.intro} /></div>
        <details>
          <summary>Traits</summary>
          {race.traits.map((t) => <p key={t.name}><strong>{t.name}.</strong> <Text text={t.text} inlineOnly /></p>)}
        </details>
      </section>

      <section className="card">
        <h3>Class</h3>
        <div className="chips">
          {classIds.map((id) => (
            <button key={id} className={id === d.classId ? "chip on" : "chip"} onClick={() => pickClass(id)}>
              {data.classes[id].name}{restricted(d.race, id) ? " *" : ""}
            </button>
          ))}
        </div>
        {restricted(d.race, d.classId) && <p className="warn-text">* In Classic, {race.name} can't be a {cls.name}. Check with your DM.</p>}
        {(
          <div className="guide">
            <Text text={cls.intro} />
            <p className="muted small">Hit Die d{cls.hitDie} · Saves {cls.saves.map((s) => NAMES[s]).join(", ")} · Armor: {cls.traits["Armor Training"]}</p>
            {cls.builds.length > 0 && (
              <>
                <h4>Builds</h4>
                {cls.builds.map((b) => (
                  <div key={b.name} className="build">
                    <strong>{b.name}</strong>
                    {b.howItPlays && <p><Text text={b.howItPlays} inlineOnly /></p>}
                    <p className="muted small">Key talents by 20th level: {b.picks}</p>
                  </div>
                ))}
              </>
            )}
            {cls.tips.length > 0 && (
              <>
                <h4>Playing a {cls.name}</h4>
                <ul>{cls.tips.map((t, i) => <li key={i}><Text text={t} inlineOnly /></li>)}</ul>
              </>
            )}
            <h4>What you get by level</h4>
            <ul className="levels">
              {cls.levels.filter((l) => [1, 3, 5, 10, 15, 20].includes(l.level)).map((l) => (
                <li key={l.level}><strong>{l.level}</strong> {l.features.join(", ")}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card">
        <h3>Level</h3>
        {existing && ctx.account.role !== "dm" ? (
          <p><strong className="big">{d.level}</strong> <span className="muted small">Gain levels with the Level up button on your sheet once your DM grants one.</span></p>
        ) : (
          <div className="row">
            <input type="range" min={1} max={20} value={d.level} onChange={(e) => set("level", Number(e.target.value))} className="grow" />
            <strong className="big">{d.level}</strong>
          </div>
        )}
      </section>

      <section className="card">
        <h3>Ability scores</h3>
        <div className="chips">
          {(["standard", "pointbuy", "manual"] as Method[]).map((m) => (
            <button key={m} className={m === method ? "chip on" : "chip"} onClick={() => setMethod(m)}>
              {m === "standard" ? "Standard array" : m === "pointbuy" ? "Point buy" : "Rolled / manual"}
            </button>
          ))}
        </div>
        <ScoreEditor method={method} scores={d.baseScores} onChange={(s) => set("baseScores", s)} ctx={ctx} />

        <h4>Racial increases</h4>
        <p className="muted small">{race.abilityScores.text}. You can move them: +2 to one score and +1 to another.</p>
        <PlusTwoOne value={d.racialIncreases} onChange={(v) => set("racialIncreases", v)} />

        {asiLevels.length > 0 && (
          <>
            <h4>Ability Score Improvements</h4>
            {asiLevels.map((lvl) => {
              const cur = asiFilled.find((a) => a.level === lvl)!.increases;
              return (
                <div key={lvl} className="row">
                  <span className="label">Level {lvl}</span>
                  <PlusOneOne value={cur} onChange={(v) => set("asi", [...d.asi.filter((a) => a.level !== lvl), { level: lvl, increases: v }])} />
                </div>
              );
            })}
          </>
        )}
        {preview && (
          <div className="scores">
            {ABILITY_IDS.map((id) => (
              <div key={id} className="score">
                <span className="muted small">{NAMES[id]}</span>
                <strong>{preview.scores[id]}</strong>
                <span>{fmt(modifier(preview.scores[id]))}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h3>Background</h3>
        <select value={d.background} onChange={(e) => pickBackground(e.target.value)}>
          <optgroup label={`${race.name} backgrounds`}>
            {data.backgrounds.filter((b) => b.race === d.race).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </optgroup>
          <optgroup label="General backgrounds">
            {data.backgrounds.filter((b) => !b.race).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </optgroup>
          <optgroup label="Other races (with your GM's OK)">
            {data.backgrounds.filter((b) => b.race && b.race !== d.race).map((b) => (
              <option key={b.id} value={b.id}>{b.name} ({data.races.find((r) => r.id === b.race)?.name.split(" (")[0]})</option>
            ))}
          </optgroup>
        </select>
        <p className="muted">{bg.description}</p>
        <p className="small">Skills: {bg.skills.join(", ")} · {bg.toolOrLanguage}{bg.feature ? ` · ${bg.feature.name}: ${bg.feature.text}` : ""}</p>
      </section>

      <section className="card">
        <h3>Skills ({chosenClassSkills.length}/{classSkillCount})</h3>
        <p className="muted small">Choose {classSkillCount - humanExtra} from your class{humanExtra ? ", plus one more of any skill (The Human Spirit)" : ""}. Your background already gives you {bg.skills.join(" and ")}.</p>
        <div className="chips">
          {(humanExtra ? [...classList, ...allSkills.filter((s) => !classList.includes(s))] : classList.concat(bg.skills.filter((s) => !classList.includes(s)))).map((s) => (
            <button key={s} className={d.skills.includes(s) || bg.skills.includes(s) ? "chip on" : "chip"} onClick={() => toggleSkill(s)} disabled={bg.skills.includes(s)}>
              {s}
            </button>
          ))}
        </div>
        {expertiseCount > 0 && (
          <>
            <h4>Expertise ({d.expertise.length}/{expertiseCount})</h4>
            <div className="chips">
              {[...new Set([...bg.skills, ...d.skills])].map((s) => (
                <button key={s} className={d.expertise.includes(s) ? "chip on" : "chip"} onClick={() => toggleExpertise(s)}>{s}</button>
              ))}
            </div>
          </>
        )}
      </section>

      {!existing && talentPoints(d.level) > 0 && (
        <section className="card">
          <h3>Talents ({talentPoints(d.level)} points)</h3>
          <p className="muted small">Start from one of the class builds, or leave it and spend your points on the Talents tab after creating.</p>
          <select value={buildPick} onChange={(e) => setBuildPick(e.target.value)}>
            <option value="">I'll choose on the Talents tab</option>
            {cls.builds.map((b) => <option key={b.name} value={b.picks}>{b.name}</option>)}
          </select>
        </section>
      )}

      {!existing && cls.startingKit && (
        <section className="card">
          <h3>Starting gear</h3>
          <div className="kits">
            <button className={kit === "a" ? "kit on" : "kit"} onClick={() => setKit("a")}>
              <strong>Kit A: equipment</strong>
              <span className="small">{cls.startingKit.a.items.join(", ")}, and {formatMoney(cls.startingKit.a.money)}</span>
            </button>
            <button className={kit === "b" ? "kit on" : "kit"} onClick={() => setKit("b")}>
              <strong>Kit B: coins</strong>
              <span className="small">{formatMoney(cls.startingKit.b.money)} to buy your own gear. You start with nothing equipped; buy what you want with your DM.</span>
            </button>
          </div>
          {kit === "a" && kitChoice && (
            <div className="chips">
              {kitChoice.options.map((o) => {
                const w = data.items.weapons.find((x) => x.id === o);
                return (
                  <button key={o} className={(weapon || kitChoice.options[0]) === o ? "chip on" : "chip"} onClick={() => setWeapon(o)}>
                    {w?.name ?? o} <span className="muted small">{w?.damage}</span>
                  </button>
                );
              })}
              <ItemInfoButton item={{ name: data.items.weapons.find((x) => x.id === (weapon || kitChoice.options[0]))?.name ?? "", ref: `weapon:${weapon || kitChoice.options[0]}` }} />
            </div>
          )}
          {kit === "a" && gear && (
            <p className="small kit-items"><span className="muted">You get (tap one to see it): </span>
              {[...eqItems(data, gear.equipment), ...gear.inventory].map((it, i) => <span key={i}><ItemLink item={it} />{it.qty && it.qty > 1 ? ` ×${it.qty}` : ""}</span>)}
            </p>
          )}
        </section>
      )}

      {existing && <GearEditor ctx={ctx} d={d} set={set} dm={dm} armors={armors} allowedArmor={allowedArmor} />}

      {preview && (
        <section className="card summary">
          <strong>{d.name || "Your hero"}</strong>: level {d.level} {race.name} {cls.name} · {preview.sheet.hpMax} HP · AC {preview.sheet.ac} ·{" "}
          {preview.sheet.resource.max} {preview.sheet.resource.name}
        </section>
      )}
      {showMissing && missing.length > 0 && (
        <p className="error">Still to choose: {missing.join(", ")}.</p>
      )}
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="primary" onClick={save} disabled={busy}>{existing ? "Save changes" : "Create character"}</button>
        <a className="button ghost" href={existing ? `#/c/${existing.id}/sheet` : "#/"}>Cancel</a>
      </div>
      {existing && <DeleteCharacter c={existing} onDone={() => ctx.go("/")} />}
    </div>
  );
}

/** Delete a character for good: type its name to confirm. Its map tokens and turn-order place go too. */
function DeleteCharacter({ c, onDone }: { c: Character; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const match = typed.trim().toLowerCase() === c.name.trim().toLowerCase();
  return (
    <section className="card danger-zone">
      {!open ? (
        <button className="danger" onClick={() => setOpen(true)}>Delete {c.name}…</button>
      ) : (
        <div className="stack">
          <h3>Delete {c.name}?</h3>
          <p className="small">This can't be undone. The character, their bags and coins, their map tokens and their place in the turn order are all removed. (A copy of the campaign folder is the only way back.)</p>
          <label>Type <strong>{c.name}</strong> to confirm<input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus /></label>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button className="danger" disabled={!match} onClick={async () => {
              try { await call(`/characters/${c.id}`, "DELETE"); onDone(); } catch (e) { setError((e as Error).message); }
            }}>Delete for good</button>
            <button className="ghost" onClick={() => { setOpen(false); setTyped(""); }}>Keep them</button>
          </div>
        </div>
      )}
    </section>
  );
}

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

function ScoreEditor({ method, scores, onChange, ctx }: { method: Method; scores: Scores; onChange: (s: Scores) => void; ctx: Ctx }) {
  const { standardArray, pointBuy } = ctx.data.rules;
  if (method === "standard") {
    const used = ABILITY_IDS.map((id) => scores[id]);
    return (
      <div className="fields six">
        {ABILITY_IDS.map((id) => (
          <label key={id}>{NAMES[id]}
            <select
              value={scores[id]}
              onChange={(e) => {
                const v = Number(e.target.value);
                const other = ABILITY_IDS.find((o) => o !== id && scores[o] === v);
                onChange({ ...scores, [id]: v, ...(other ? { [other]: scores[id] } : {}) }); // swap
              }}
            >
              {standardArray.map((v) => <option key={v} value={v}>{v}</option>)}
              {!standardArray.includes(scores[id]) && <option value={scores[id]}>{scores[id]}</option>}
            </select>
          </label>
        ))}
        {[...used].sort((a, b) => b - a).join(",") !== [...standardArray].sort((a, b) => b - a).join(",") && (
          <p className="warn-text small">Pick each array value once: {standardArray.join(", ")}.</p>
        )}
      </div>
    );
  }
  if (method === "pointbuy") {
    const cost = (v: number) => pointBuy.cost[String(v)] ?? 99;
    const spent = ABILITY_IDS.reduce((t, id) => t + cost(scores[id]), 0);
    return (
      <>
        <p className="small">Points: {spent} / {pointBuy.budget}</p>
        <div className="fields six">
          {ABILITY_IDS.map((id) => (
            <div key={id} className="stepper">
              <span className="small">{NAMES[id]}</span>
              <div className="row">
                <button onClick={() => scores[id] > pointBuy.min && onChange({ ...scores, [id]: scores[id] - 1 })}>−</button>
                <strong>{scores[id]}</strong>
                <button
                  onClick={() => {
                    const next = scores[id] + 1;
                    if (next <= pointBuy.max && spent - cost(scores[id]) + cost(next) <= pointBuy.budget) onChange({ ...scores, [id]: next });
                  }}
                >+</button>
              </div>
            </div>
          ))}
        </div>
      </>
    );
  }
  return (
    <div className="fields six">
      {ABILITY_IDS.map((id) => (
        <label key={id}>{NAMES[id]}
          <input type="number" min={3} max={20} value={scores[id]} onChange={(e) => onChange({ ...scores, [id]: Math.max(3, Math.min(20, Number(e.target.value) || 3)) })} />
        </label>
      ))}
    </div>
  );
}

function PlusTwoOne({ value, onChange }: { value: Partial<Scores>; onChange: (v: Partial<Scores>) => void }) {
  const two = ABILITY_IDS.find((id) => value[id] === 2) ?? "str";
  const one = ABILITY_IDS.find((id) => value[id] === 1) ?? "sta";
  const make = (t: AbilityId, o: AbilityId) => (t === o ? { [t]: 2 } : { [t]: 2, [o]: 1 });
  return (
    <div className="row">
      <label>+2 <select value={two} onChange={(e) => onChange(make(e.target.value as AbilityId, one))}>{ABILITY_IDS.map((id) => <option key={id} value={id}>{NAMES[id]}</option>)}</select></label>
      <label>+1 <select value={one} onChange={(e) => onChange(make(two, e.target.value as AbilityId))}>{ABILITY_IDS.map((id) => <option key={id} value={id}>{NAMES[id]}</option>)}</select></label>
    </div>
  );
}

/** An ASI: +1 to two scores, or pick the same score twice for +2. */
export function PlusOneOne({ value, onChange }: { value: Partial<Scores>; onChange: (v: Partial<Scores>) => void }) {
  const picks = ABILITY_IDS.flatMap((id) => Array(value[id] ?? 0).fill(id)) as AbilityId[];
  const a = picks[0] ?? "str";
  const b = picks[1] ?? a;
  const make = (x: AbilityId, y: AbilityId) => (x === y ? { [x]: 2 } : { [x]: 1, [y]: 1 });
  return (
    <div className="row">
      <select value={a} onChange={(e) => onChange(make(e.target.value as AbilityId, b))}>{ABILITY_IDS.map((id) => <option key={id} value={id}>+1 {NAMES[id]}</option>)}</select>
      <select value={b} onChange={(e) => onChange(make(a, e.target.value as AbilityId))}>{ABILITY_IDS.map((id) => <option key={id} value={id}>+1 {NAMES[id]}</option>)}</select>
    </div>
  );
}

/** After creation, gear and coins change only through the DM (until the Phase 2 inventory and shops). */
function GearEditor({ ctx, d, set, dm, armors, allowedArmor }: {
  ctx: Ctx; d: Draft; set: <K extends keyof Draft>(k: K, v: Draft[K]) => void; dm: boolean;
  armors: Ctx["data"]["items"]["armor"]; allowedArmor: string[];
}) {
  const { data } = ctx;
  const name = (id?: string) => data.items.weapons.find((w) => w.id === id)?.name ?? data.items.armor.find((a) => a.id === id)?.name;
  if (!dm)
    return (
      <section className="card">
        <h3>Gear</h3>
        <p className="small kit-items">
          {eqItems(data, d.equipment).length ? eqItems(data, d.equipment).map((it, i) => <span key={i}><ItemLink item={it} /></span>) : "Nothing equipped"}
          {" · "}{formatMoney(d.money)}
        </p>
        <p className="muted small">Your DM can change your gear and coins.</p>
      </section>
    );
  return (
    <section className="card">
      <h3>Gear (DM)</h3>
      <div className="fields">
        <label>Armor
          <select value={d.equipment.armor ?? ""} onChange={(e) => set("equipment", { ...d.equipment, armor: e.target.value || undefined })}>
            <option value="">None</option>
            {armors.map((a) => <option key={a.id} value={a.id}>{a.name} (AC {a.baseAc}{a.addAgi ? (a.agiMax != null ? ` + Agi, max ${a.agiMax}` : " + Agi") : ""})</option>)}
          </select>
          <ItemInfoButton item={eqItems(data, { armor: d.equipment.armor })[0]} />
        </label>
        {allowedArmor.includes("Shield") && (
          <label className="check">
            <input type="checkbox" checked={!!d.equipment.shield} onChange={(e) => set("equipment", { ...d.equipment, shield: e.target.checked })} /> Shield (+2 AC)
          </label>
        )}
        {(["mainHand", "offHand", "ranged"] as const).map((slot) => (
          <label key={slot}>{slot === "mainHand" ? "Main hand" : slot === "offHand" ? "Off hand" : "Ranged"}
            <select value={d.equipment[slot] ?? ""} onChange={(e) => set("equipment", { ...d.equipment, [slot]: e.target.value || undefined })}>
              <option value="">None</option>
              {data.items.weapons
                .filter((w) => (slot === "ranged" ? /ranged/i.test(w.category) || w.properties.some((p) => p.startsWith("Thrown")) : !/ranged/i.test(w.category)))
                .map((w) => <option key={w.id} value={w.id}>{w.name} ({w.damage})</option>)}
            </select>
            <ItemInfoButton item={eqItems(data, { [slot]: d.equipment[slot] })[0]} />
          </label>
        ))}
        <label>Magic armor bonus
          <input type="number" min={0} max={5} value={d.equipment.quality?.chest ?? 0} onChange={(e) => set("equipment", { ...d.equipment, quality: { ...d.equipment.quality, chest: Number(e.target.value) } })} />
        </label>
        <label>Magic weapon bonus
          <input type="number" min={0} max={5} value={d.equipment.quality?.weapon ?? 0} onChange={(e) => set("equipment", { ...d.equipment, quality: { ...d.equipment.quality, weapon: Number(e.target.value) } })} />
        </label>
      </div>
      <h4>Coins</h4>
      <Coins value={d.money} onChange={(v) => set("money", v)} />
      <h4>Items</h4>
      <ItemEditor ctx={ctx} items={d.inventory} onChange={(v) => set("inventory", v)} />
    </section>
  );
}

