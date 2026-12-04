// The Professions tab (Chapter 5): ranks and practice marks, gathering, smelting, crafting consumables,
// gear projects, ★ recipes and enchanting.

import { useState } from "react";
import {
  RANK_FEE, RANK_LEVEL, RANK_NAMES, ROMAN, TIER_DC, bagOf, canGather, sessionsLeft, craftBases, craftSuffixes, enchantSlot, formatMoney, isGearRecipe, knownRecipes, materialInfo,
  gatherNodes, gearFamily, matName, missing, parseMaterials, primarySlots, professionBonus, professionsOf, recipeForItem, recipeOutputs, smeltOptions, tierForLevel,
  type Character, type CraftProject, type ProfessionDef, type ProfessionState, type RecipeDef,
} from "@azeroth/rules";
import { ItemLink, ItemInfoButton } from "./ItemInfo";
import type { Ctx } from "./App";
import { Text } from "./Text";

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const ABILITY_NAME: Record<string, string> = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" };
type Prof = ProfessionState & { def: ProfessionDef };

export function ProfessionsTab({ ctx, c }: { ctx: Ctx; c: Character }) {
  const d = ctx.data;
  const act = (a: Record<string, unknown>) => ctx.act(c.id, a).then((err) => !err);
  const profs = professionsOf(c, d);
  const primaries = profs.filter((p) => p.def.kind !== "secondary");
  const free = primarySlots(c.level) - primaries.length;
  const mats = c.inventory.filter((i) => i.ref?.startsWith("mat:"));
  const special = c.inventory.filter((i) => !i.ref && /^(Rare find|Prized find|Shard|Prized enchanting)/.test(i.loot?.text ?? ""));
  const recipeItems = c.inventory.map((i) => ({ i, hit: recipeForItem(c, d, i) })).filter((x) => x.hit);
  /** Roll a profession check in the roll window (digital or your own d20), then send it. */
  const rollCheck = (p: Prof, title: string, send: (total: number, natural: number) => void) =>
    ctx.roll({ title: `${title} (${p.def.name})`, dice: `1d20 + ${professionBonus(c, d, p.id)}`, who: c.name, onResult: (total, nat) => send(total, nat[0] ?? 0),
      // Tauren Cultivation (Chapter 3): advantage on checks to gather herbs.
      advantage: c.race === "tauren" && p.id === "herbalism" && title === "Gather" ? "Cultivation" : undefined });

  return (
    <div className="stack">
      {free > 0 && <ChooseProfession ctx={ctx} c={c} act={act} />}
      {c.level < 3 && primaries.length === 1 && <p className="muted small">You get your second primary profession at 3rd level.</p>}

      <section className="card">
        <h3>Materials</h3>
        {mats.length || special.length ? (
          <ul className="chips">
            {mats.map((m) => <li key={m.uid} className="chip" title={materialInfo(m.ref!)?.detail}><ItemLink item={m} /> <strong>×{m.qty}</strong></li>)}
            {special.map((m) => <li key={m.uid} className={`chip q-${m.loot?.quality}`} title={m.loot?.text}><ItemLink item={m} />{m.qty > 1 ? ` ×${m.qty}` : ""}</li>)}
          </ul>
        ) : <p className="muted small">No materials yet. Gather them, loot cloth from humanoids, buy vials, thread and flux from a trade supplies merchant, or trade with other players.</p>}
      </section>

      {(c.projects ?? []).length > 0 && (
        <section className="card">
          <div className="row between wrap">
            <h3>Projects</h3>
            <span className={`tag ${sessionsLeft(c) ? "" : "warn"}`}>{sessionsLeft(c)} work session{sessionsLeft(c) === 1 ? "" : "s"} left</span>
          </div>
          {(c.projects ?? []).map((pr) => <Project key={pr.id} ctx={ctx} c={c} pr={pr} act={act} rollCheck={rollCheck} />)}
          <p className="muted small">You get one work session per long rest. Spending a downtime day on Craft (above) gives you three more.</p>
        </section>
      )}

      {recipeItems.length > 0 && (
        <section className="card">
          <h3>Recipes in your bags</h3>
          {recipeItems.map(({ i, hit }) => (
            <div key={i.uid} className="row between wrap">
              <span>{i.name} <span className="muted small">→ ★ {hit!.recipe.name} ({hit!.prof.name})</span></span>
              <button className="small" onClick={() => act({ type: "learnRecipe", recipeId: hit!.recipe.id, uid: i.uid })}>Learn</button>
            </div>
          ))}
        </section>
      )}

      {profs.map((p) => <ProfessionCard key={p.id} ctx={ctx} c={c} p={p} act={act} rollCheck={rollCheck} />)}
    </div>
  );
}

function ChooseProfession({ ctx, c, act }: { ctx: Ctx; c: Character; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const have = new Set((c.professions ?? []).map((p) => p.id));
  const options = ctx.data.professions.filter((p) => p.kind !== "secondary" && !have.has(p.id));
  const [pick, setPick] = useState(options[0]?.id ?? "");
  const def = options.find((p) => p.id === pick);
  return (
    <section className="card">
      <h3>Choose a primary profession</h3>
      <p className="muted small">Pair a gathering profession (Herbalism, Mining, Skinning) with a crafting one that uses it (Alchemy, Blacksmithing or Engineering, Leatherworking). Tailoring and Enchanting get their materials from loot.</p>
      <div className="row wrap">
        <select value={pick} onChange={(e) => setPick(e.target.value)}>
          {options.map((p) => <option key={p.id} value={p.id}>{p.name} ({ABILITY_NAME[p.ability]} · {p.kind === "gathering" ? "gathering" : `uses ${p.uses.replace(/^uses /, "")}`})</option>)}
        </select>
        <button className="primary" disabled={!pick} onClick={() => act({ type: "chooseProfession", profession: pick })}>Learn</button>
      </div>
      {def && <p className="small">{def.text}</p>}
    </section>
  );
}

function ProfessionCard({ ctx, c, p, act, rollCheck }: {
  ctx: Ctx; c: Character; p: Prof; act: (a: Record<string, unknown>) => Promise<boolean>;
  rollCheck: (p: Prof, title: string, send: (total: number, natural: number) => void) => void;
}) {
  const d = ctx.data;
  const [open, setOpen] = useState(p.def.kind !== "secondary");
  const bonus = professionBonus(c, d, p.id);
  const next = p.rank + 1;
  const fee = next <= 4 ? (p.def.kind === "secondary" ? RANK_FEE[next] / 10 : RANK_FEE[next]) : 0;
  const trainBlock = next > 4 ? "Artisan: the top rank" : p.marks < 5 ? `${5 - p.marks} more practice mark${5 - p.marks > 1 ? "s" : ""}` : c.level < RANK_LEVEL[next] ? `level ${RANK_LEVEL[next]}` : c.money < fee ? `${formatMoney(fee)} for the trainer` : "";
  const gathering = ["herbalism", "mining", "skinning", "fishing"].includes(p.id);
  return (
    <section className="card prof">
      <div className="row between wrap">
        <button className="link grow left" onClick={() => setOpen(!open)}>
          <h3>{p.def.name} <span className="tag">{RANK_NAMES[p.rank]}</span> <span className="muted small">{fmt(bonus)} · {ABILITY_NAME[p.def.ability]}</span></h3>
        </button>
        <span className="marks" title="Practice marks: earn one a day by succeeding at your rank's tier. Five lets you train the next rank.">
          {[0, 1, 2, 3, 4].map((i) => <span key={i} className={i < p.marks ? "mark on" : "mark"} />)}
          {p.marked && <span className="muted small"> (today's mark earned)</span>}
        </span>
      </div>
      {open && (
        <>
          <div className="row between wrap small">
            <span className="muted">Tool: {p.def.tool} · Tier {ROMAN[p.rank]} DC {TIER_DC[p.rank]}</span>
            {next <= 4 && (
              <button className="small" disabled={!!trainBlock} title={trainBlock ? `Needs ${trainBlock}` : ""}
                onClick={() => confirm(`Train ${p.def.name} to ${RANK_NAMES[next]} for ${formatMoney(fee)}?${next === 4 ? " (Artisan trainers usually need a quest first: check with your DM.)" : ""}`) && act({ type: "advanceProfession", profession: p.id })}>
                Train {RANK_NAMES[next]} ({formatMoney(fee)}){trainBlock ? ` · needs ${trainBlock}` : ""}
              </button>
            )}
          </div>
          {p.def.perks.length > 0 && (
            <ul className="perks small">
              {p.def.perks.map((k) => <li key={k.rank} className={k.rank <= p.rank ? "" : "muted"}><strong>{RANK_NAMES[k.rank]}:</strong> <Text text={k.text} inlineOnly /></li>)}
            </ul>
          )}
          {gathering && <Gather c={c} p={p} act={act} rollCheck={rollCheck} dm={ctx.account.role === "dm"} />}
          {p.id === "mining" && <Smelt c={c} d={d} act={act} />}
          {p.def.recipes.length > 0 && <Recipes ctx={ctx} c={c} p={p} act={act} rollCheck={rollCheck} />}
          {p.id === "enchanting" && <Disenchant c={c} act={act} />}
        </>
      )}
    </section>
  );
}

function Gather({ c, p, act, rollCheck, dm }: { c: Character; p: Prof; act: (a: Record<string, unknown>) => Promise<boolean>; rollCheck: (p: Prof, t: string, s: (total: number, nat: number) => void) => void; dm: boolean }) {
  const [tier, setTier] = useState(Math.min(p.rank, tierForLevel(c.level)));
  const [lvl, setLvl] = useState(c.level);
  const [extra, setExtra] = useState(0);
  const skin = p.id === "skinning";
  const t = skin ? tierForLevel(lvl) : tier;
  const may = canGather(c, p.id);
  const limited = p.id !== "skinning";
  const nodes = p.nodes ?? 0;
  const verb = p.id === "fishing" ? "Fish" : skin ? "Skin" : p.id === "mining" ? "Mine" : "Gather herbs";
  const nodeList = skin ? [] : gatherNodes(p.id, t);
  const [node, setNode] = useState("");
  return (
    <div className="row wrap gather">
      {skin ? (
        <>
          <label className="small">Creature level <input className="num tiny" type="number" min={1} max={20} value={lvl} onChange={(e) => setLvl(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} /></label>
          <label className="small">Other skinnable creatures <input className="num tiny" type="number" min={0} max={10} value={extra} onChange={(e) => setExtra(Math.max(0, Math.min(10, Number(e.target.value) || 0)))} /></label>
        </>
      ) : (
        <>
          <label className="small">Zone tier <select value={tier} onChange={(e) => { setTier(Number(e.target.value)); setNode(""); }}>{[1, 2, 3, 4].filter((x) => x <= p.rank).map((x) => <option key={x} value={x}>Tier {ROMAN[x]} (DC {TIER_DC[x]})</option>)}</select></label>
          {nodeList.length > 1 && (
            <label className="small">{p.id === "mining" ? "Vein" : "Patch"} <select value={node} onChange={(e) => setNode(e.target.value)} aria-label={p.id === "mining" ? "Which vein" : "Which herb"}>
              <option value="">Roll one (or the DM names it)</option>
              {nodeList.map((n) => <option key={n.name} value={n.name}>{n.name}</option>)}
            </select></label>
          )}
        </>
      )}
      <button className="primary small" disabled={t > p.rank || !may.ok} title={t > p.rank ? `Needs ${RANK_NAMES[t]}` : may.why ?? ""}
        onClick={() => rollCheck(p, verb, (total, natural) => act({ type: "gather", profession: p.id, tier, creatureLevel: lvl, extra, node: node || undefined, total, natural }))}>
        {verb} (DC {TIER_DC[t]}){may.node ? " at the DM's node" : ""}
      </button>
      {limited && <span className={`tag ${may.ok ? "" : "warn"}`}>{!p.gathered ? "Ready" : nodes ? `${nodes} node${nodes > 1 ? "s" : ""} placed` : "Used: wait for a long rest"}</span>}
      {limited && dm && <button className="ghost small" onClick={() => act({ type: "grantNode", profession: p.id })}>Place a node (DM)</button>}
      <span className="muted small">{p.id === "fishing" ? "Once per long rest, by water, or at a pool the DM places. Success: 2d4 fish, plus 1d4 of another kind." : skin ? "Once per fight, for the toughest skinnable creature. Success: 2d4 + proficiency leather, +2 for each other skinnable creature; beat the DC by 5: a hide and a rare find. Fail: scraps." : "Once per long rest in the wild, or at each node the DM places. Fail: 1; success: 2d4 + proficiency, plus what grows or lies beside it; beat the DC by 5: a rare find."}</span>
    </div>
  );
}

function Smelt({ c, d, act }: { c: Character; d: import("@azeroth/rules").GameData; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const opts = smeltOptions(c, d).filter((o) => o.canMake > 0);
  if (!opts.length) return <p className="muted small">Smelting: bring ore to a forge (or copper and tin bars for bronze, iron bars and coal for steel).</p>;
  return (
    <div className="row wrap small smelt">
      <span className="muted">Smelt at a forge (up to 20 bars a short rest):</span>
      {opts.map((o) => (
        <button key={o.id} className="small" onClick={() => act({ type: "smelt", bar: o.id, qty: o.canMake })}>
          {o.canMake} {o.name}{o.canMake > 1 ? "s" : ""} ← {o.ingredients.map((x) => `${x.qty * Math.ceil(o.canMake / o.makes)} ${matName(x.id)}`).join(" + ")}
        </button>
      ))}
    </div>
  );
}

function Recipes({ ctx, c, p, act, rollCheck }: {
  ctx: Ctx; c: Character; p: Prof; act: (a: Record<string, unknown>) => Promise<boolean>;
  rollCheck: (p: Prof, t: string, s: (total: number, nat: number) => void) => void;
}) {
  const d = ctx.data;
  const known = knownRecipes(c, d, p.id);
  const knownIds = new Set(known.map((r) => r.id));
  const later = p.def.recipes.filter((r) => !knownIds.has(r.id) && r.rank > p.rank && !r.star && !r.spec);
  const stars = p.def.recipes.filter((r) => !knownIds.has(r.id) && (r.star || r.spec));
  const [open, setOpen] = useState<string | null>(null);
  const dm = ctx.account.role === "dm";
  return (
    <div className="recipes">
      <h4>Recipes</h4>
      <ul className="bags">
        {known.map((r) => (
          <li key={r.id} className="recipe">
            <button className="link name left" onClick={() => setOpen(open === r.id ? null : r.id)}>
              {r.star ? "★ " : ""}{r.name} <span className="muted small">{RANK_NAMES[r.rank]}{isGearRecipe(r) ? " · gear" : enchantSlot(r) ? " · enchantment" : ""}</span>
            </button>
            {open === r.id && <RecipeDetail ctx={ctx} c={c} p={p} r={r} act={act} rollCheck={rollCheck} />}
          </li>
        ))}
      </ul>
      {later.length > 0 && <p className="muted small">At higher ranks: {later.map((r) => `${r.name} (${RANK_NAMES[r.rank]})`).join(", ")}.</p>}
      {stars.length > 0 && (
        <details className="small">
          <summary className="muted">★ recipes to find ({stars.length}): drops, reputation vendors and quests</summary>
          <ul>{stars.map((r) => (
            <li key={r.id} className="row between wrap">
              <span>★ {r.name}{r.spec ? ` (${r.spec})` : ""} <span className="muted">{RANK_NAMES[r.rank]}: {r.effect}</span></span>
              {dm && <button className="ghost small" onClick={() => act({ type: "teachRecipe", recipeId: r.id })}>Teach (DM)</button>}
            </li>
          ))}</ul>
        </details>
      )}
    </div>
  );
}

function RecipeDetail({ ctx, c, p, r, act, rollCheck }: {
  ctx: Ctx; c: Character; p: Prof; r: RecipeDef; act: (a: Record<string, unknown>) => Promise<boolean>;
  rollCheck: (p: Prof, t: string, s: (total: number, nat: number) => void) => void;
}) {
  const d = ctx.data;
  const gear = isGearRecipe(r);
  const req = parseMaterials(r.materials, p.id, d);
  const short = gear && r.bySize ? [] : missing(c, req);
  const bag = bagOf(r);
  const bagShort = bag ? missing(c, parseMaterials(bag.materials, p.id, d)) : [];
  const outs = recipeOutputs(d, r);
  const [output, setOutput] = useState(outs[0]?.name ?? "");
  const ench = enchantSlot(r);
  const [slot, setSlot] = useState("");
  const [ability, setAbility] = useState("sta");
  const auto = r.rank < p.rank && !r.star;
  const dc = TIER_DC[r.rank] + (r.star ? 2 : 0);
  const send = (extra: Record<string, unknown>) => act({ type: "craft", profession: p.id, recipeId: r.id, output, slot: slot || undefined, ability, ...extra });
  // (a bag's output name comes in `extra` and overrides the select)
  const enchSlots: Record<string, [string, string][]> = {
    Chest: [["armor", "Chest armor"]], Weapon: [["mainHand", "Main hand"], ["offHand", "Off hand"], ["ranged", "Ranged"]],
    Cloak: [["back", "Cloak"]], Boots: [["feet", "Boots"]], "Bracers or Gloves": [["wrists", "Bracers"], ["hands", "Gloves"]],
  };
  return (
    <div className="rule small">
      <p><strong>Materials:</strong> {r.bySize ? "by size (below)" : req.items.length ? (
        <span className="mat-links">
          {req.items.map((m, i) => {
            const have = c.inventory.filter((x) => (m.ref ? [m.ref, ...(m.alt ?? [])].includes(x.ref ?? "") : x.name.toLowerCase().includes(m.name.toLowerCase().replace(/s$/, "")))).reduce((t, x) => t + x.qty, 0);
            return <span key={i} className={have >= m.qty ? "have" : "need"}>{m.qty} <ItemLink item={{ name: m.name, ...(m.ref ? { ref: m.ref } : {}) }} icon={20} /> <span className="muted">({have})</span></span>;
          })}
          {req.coins ? <span>{formatMoney(req.coins)}</span> : null}
        </span>
      ) : r.materials}{r.yield > 1 && !gear ? ` · makes ${r.yield}` : ""}</p>
      <p><Text text={r.effect} inlineOnly /></p>
      {short.length > 0 && <p className="error">You need {short.join(", ")}.</p>}
      {gear && bag && (
        <div className="row wrap">
          <span>Or make a <strong><ItemLink item={{ name: bag.name }} /></strong> now ({bag.materials}){bagShort.length ? <span className="error"> · you need {bagShort.join(", ")}</span> : ""}:</span>
          {auto ? <button className="small" disabled={bagShort.length > 0} onClick={() => send({ take10: true, output: bag.name })}>Craft the bag</button> : (
            <>
              {!r.star && <button className="small" disabled={bagShort.length > 0} onClick={() => send({ take10: true, output: bag.name })}>Take 10 for the bag</button>}
              <button className="small" disabled={bagShort.length > 0} onClick={() => rollCheck(p, bag.name, (total, natural) => send({ total, natural, output: bag.name }))}>Roll for the bag (DC {dc})</button>
            </>
          )}
        </div>
      )}
      {gear ? <StartProject ctx={ctx} c={c} p={p} r={r} act={act} /> : (
        <div className="row wrap">
          {outs.length > 1 && <select value={output} onChange={(e) => setOutput(e.target.value)} aria-label="Make which">{outs.map((o) => <option key={o.name}>{o.name}</option>)}</select>}
          {outs.length > 1 && output && <ItemInfoButton item={outs.find((o) => o.name === output) ?? { name: output }} />}
          {outs.length === 1 && <span className="small">Makes <ItemLink item={outs[0]} icon={24} /></span>}
          {ench && (
            <select value={slot} onChange={(e) => setSlot(e.target.value)} aria-label="Enchant which item">
              <option value="">Pick the item…</option>
              {(enchSlots[ench] ?? []).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          )}
          {/Strength, Agility, Stamina, Intellect or Spirit/.test(r.name) && (
            <select value={ability} onChange={(e) => setAbility(e.target.value)} aria-label="Which ability">{["str", "agi", "sta", "int", "spi"].map((a) => <option key={a} value={a}>{ABILITY_NAME[a]}</option>)}</select>
          )}
          {auto ? (
            <button className="primary small" disabled={short.length > 0 || (!!ench && !slot)} onClick={() => send({ take10: true })}>Craft (an easy recipe: automatic)</button>
          ) : (
            <>
              {!r.star && <button className="primary small" disabled={short.length > 0 || (!!ench && !slot)} onClick={() => send({ take10: true })}>Take 10 ({10 + professionBonus(c, d, p.id)} vs DC {dc})</button>}
              <button className="small" disabled={short.length > 0 || (!!ench && !slot)} onClick={() => rollCheck(p, r.name, (total, natural) => send({ total, natural }))}>Roll (DC {dc})</button>
            </>
          )}
        </div>
      )}
      {!gear && !auto && <p className="muted">Fail by 4 or less: keep the materials. Fail by 5+: half are ruined. Natural 20: a double batch.</p>}
    </div>
  );
}

function StartProject({ ctx, c, p, r, act }: { ctx: Ctx; c: Character; p: Prof; r: RecipeDef; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const d = ctx.data;
  const bases = r.star
    ? [...d.items.weapons.map((w) => ({ key: `weapon:${w.id}`, name: w.name })), ...d.items.armor.map((a) => ({ key: `armor:${a.id}`, name: a.name })),
       ...["head", "shoulders", "wrists", "hands", "waist", "legs", "feet", "back", "neck", "ring", "trinket"].map((s) => ({ key: `slot:${s}`, name: s[0].toUpperCase() + s.slice(1) }))]
    : craftBases(d, p.id, r).map((b) => ({ key: b.key, name: `${b.name} (${b.size}: ${b.size === "small" ? 1 : b.size === "medium" ? 2 : 3} progress)` }));
  const suffixes = craftSuffixes(c, d, p.id);
  const [base, setBase] = useState(bases[0]?.key ?? "");
  const [suffix, setSuffix] = useState(suffixes[0] ?? "");
  const [plus, setPlus] = useState(false);
  const [bonus, setBonus] = useState<"suffix" | "weapon" | "ac">("suffix");
  const [name, setName] = useState("");
  const uncommon = r.bySize && r.rank >= 2;
  const canPlus = uncommon && /\+1 weapons/.test(r.name + r.effect) && base.startsWith("weapon:");
  const fixed = r.star && /\+\d (Strength|Agility|Stamina|Intellect|Spirit|AC)|, \+\d/.test(r.effect);
  return (
    <div className="stack tight">
      {r.bySize && <p className="muted">By size ({gearFamily(r).quality}): small {gearFamily(r).mats[0]}; medium {gearFamily(r).mats[1]}; large {gearFamily(r).mats[2]}. Commit all materials when you start.</p>}
      {r.star && <p className="muted">★ gear: {/epic/i.test(r.effect) || /raid/i.test(r.materials) ? "Epic, 15 progress" : "Rare, 5 progress"}, rolled at DC {TIER_DC[r.rank] + 2}.</p>}
      <div className="row wrap">
        <select value={base} onChange={(e) => setBase(e.target.value)} aria-label="What to make">{bases.map((b) => <option key={b.key} value={b.key}>{b.name}</option>)}</select>
        {uncommon && !plus && <select value={suffix} onChange={(e) => setSuffix(e.target.value)} aria-label="Suffix">{suffixes.map((s) => <option key={s}>{s}</option>)}</select>}
        {canPlus && <label className="check small"><input type="checkbox" checked={plus} onChange={(e) => setPlus(e.target.checked)} /> +1 weapon instead</label>}
        {r.star && !fixed && (
          <select value={bonus} onChange={(e) => setBonus(e.target.value as typeof bonus)} aria-label="Bonus">
            <option value="suffix">Gear points (suffix)</option><option value="weapon">Weapon bonus</option><option value="ac">Armor bonus (chest or shield)</option>
          </select>
        )}
        {r.star && !fixed && bonus === "suffix" && <select value={suffix} onChange={(e) => setSuffix(e.target.value)} aria-label="Suffix">{craftSuffixes(c, d, "x").map((s) => <option key={s}>{s}</option>)}</select>}
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name (optional)" aria-label="Item name" />
        <button className="primary small" onClick={() => act({ type: "startProject", profession: p.id, recipeId: r.id, base, suffix, plusWeapon: plus, bonus, name })}>Start project</button>
      </div>
    </div>
  );
}
function Project({ ctx, c, pr, act, rollCheck }: {
  ctx: Ctx; c: Character; pr: CraftProject; act: (a: Record<string, unknown>) => Promise<boolean>;
  rollCheck: (p: Prof, t: string, s: (total: number, nat: number) => void) => void;
}) {
  const p = professionsOf(c, ctx.data).find((x) => x.id === pr.profession);
  if (!p) return null;
  const auto = pr.tier < p.rank && !pr.star;
  const dc = TIER_DC[pr.tier] + (pr.star ? 2 : 0);
  const none = sessionsLeft(c) < 1;
  return (
    <div className="project">
      <div className="row between wrap">
        <strong><ItemLink item={pr.output}>{pr.name}</ItemLink></strong>
        <span className="muted small">{p.def.name} · {pr.progress}/{pr.cost} progress · {pr.sessions} session{pr.sessions === 1 ? "" : "s"}</span>
      </div>
      <div className="bar slim"><div className="fill" style={{ width: `${(100 * pr.progress) / pr.cost}%` }} /></div>
      <div className="row wrap">
        {auto ? <button className="primary small" disabled={none} onClick={() => act({ type: "workProject", projectId: pr.id, take10: true })}>Work a session (+2: easy for you)</button> : (
          <>
            {!pr.star && <button className="primary small" disabled={none} onClick={() => act({ type: "workProject", projectId: pr.id, take10: true })}>Take 10 ({10 + professionBonus(c, ctx.data, p.id)} vs DC {dc})</button>}
            <button className="small" disabled={none} onClick={() => rollCheck(p, `Work on ${pr.name}`, (total, natural) => act({ type: "workProject", projectId: pr.id, total, natural }))}>Roll (DC {dc})</button>
          </>
        )}
        <button className="ghost small" onClick={() => confirm(`Abandon ${pr.name}? Half the materials come back.`) && act({ type: "abandonProject", projectId: pr.id })}>Abandon</button>
      </div>
    </div>
  );
}

function Disenchant({ c, act }: { c: Character; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const gear = c.inventory.filter((i) => i.loot?.slot && ["uncommon", "rare", "epic"].includes(i.loot.quality));
  return (
    <div>
      <h4>Disenchant</h4>
      {gear.length ? gear.map((i) => (
        <div key={i.uid} className="row between wrap">
          <ItemLink item={i} />
          <button className="ghost small" onClick={() => confirm(`Destroy ${i.name} for enchanting materials?`) && act({ type: "disenchant", uid: i.uid })}>Disenchant</button>
        </div>
      )) : <p className="muted small">No green or better gear in your bags. (Your party's unwanted greens are your dust.)</p>}
    </div>
  );
}
