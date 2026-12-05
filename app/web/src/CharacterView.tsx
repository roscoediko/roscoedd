import { rulesLink } from "./Rules";
import { useState } from "react";
import { CONDITIONS, conditionInfo, derive, formatMoney, lookup, supportOf, tierFor, turnOptions, type TurnOption, type Character, type KnownAbility, type Sheet } from "@azeroth/rules";
import { call, mediaUrl, uploadPicture } from "./api";
import { PrintSheet } from "./PrintSheet";
import { ItemLink, ItemInfoButton, slotItem, equippedItems } from "./ItemInfo";
import type { Ctx } from "./App";
import { Bar } from "./CharacterList";
import { LogPanel } from "./LogPanel";
import { Text } from "./Text";
import { Talents, talentSummary } from "./Talents";
import { TargetPicker } from "./Target";
import { AttackDialog, abilityDice, dmgExpr } from "./Attack";
import { RestTab } from "./Rest";
import { InventoryTab } from "./Inventory";
import { DowntimeTab } from "./Downtime";
import { TravelTab } from "./Travel";
import { QuestLog } from "./Quests";
import { questComplete } from "@azeroth/rules";
import { ShortRestDialog } from "./RestDialog";
import { CompanionCard } from "./Companion";
import { ClassPanel } from "./ClassPanel";
import { LevelUpDialog } from "./LevelUp";
import { variantsFor, formsFor, ASPECTS } from "@azeroth/rules";
import { useEffect } from "react";
import { areaOfAbility } from "@azeroth/rules";
import { PlaceButton } from "./areaCast";
import { itemInfo, supportOf as supportFor, wellFedEffects as wellFed } from "@azeroth/rules";
const itemInfoOf = (ctx: Ctx, i: { name: string; ref?: string }) => itemInfo(ctx.data, i).detail;

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const NAMES = { str: "Strength", agi: "Agility", sta: "Stamina", int: "Intellect", spi: "Spirit", pre: "Presence" } as const;

export function CharacterView({ ctx, c, tab }: { ctx: Ctx; c: Character; tab: string }) {
  const sheet = derive(c, ctx.data);
  const cls = ctx.data.classes[c.classId];
  const race = ctx.data.races.find((r) => r.id === c.race);
  const unspent = Math.max(0, c.level - 1 - Object.values(c.talents ?? {}).reduce((a, b) => a + b, 0));
  const [levelUpFor, setLevelUpFor] = useState<string | null>(null);
  const levelUp = levelUpFor === c.id;
  const setLevelUp = (on: boolean) => setLevelUpFor(on ? c.id : null);
  const pending = c.pendingLevels ?? 0;
  const canLevel = c.level < 20 && (pending > 0 || ctx.account.role === "dm");
  const questsReady = ctx.quests.filter((q) => c.quests?.[q.id]?.status === "active" && questComplete(c, q)).length;
  const questsNew = ctx.quests.filter((q) => q.status === "posted" && !c.quests?.[q.id] && (!q.requires || c.quests?.[q.requires]?.status === "done")).length;
  const questTab = questsReady ? `Quests (${questsReady} ?)` : questsNew ? `Quests (${questsNew} !)` : "Quests";
  const tabs = [["combat", "Combat"], ["abilities", cls.id === "priest" ? "Spells" : "Techniques"], ["talents", unspent ? `Talents (${unspent})` : "Talents"], ["rest", "Rest"], ["inventory", "Inventory"], ["downtime", "Downtime"], ["travel", "Travel"], ["quests", questTab], ["sheet", "Sheet"], ["features", "Features"]];
  return (
    <div className="stack">
      <div className="row between wrap">
        <div className="row">
          {c.portrait && <img className="portrait" src={mediaUrl(c.portrait)} alt="" />}
          <div>
          <h2>{c.name}</h2>
          <div className="muted">Level {c.level} {race?.name} {cls.name}{talentSummary(ctx, c) ? ` · ${talentSummary(ctx, c)}` : ""}</div>
          </div>
        </div>
        <span className="row">
          {canLevel && <button className={pending ? "primary" : "ghost"} onClick={() => setLevelUp(true)}>Level up{pending ? "!" : ""}</button>}
          <a className="button ghost" href={`#/c/${c.id}/edit`}>Edit</a>
        </span>
      </div>
      {pending > 0 && !levelUp && (
        <button className="banner levelup-banner wide" onClick={() => setLevelUp(true)}>
          ⭐ Level {c.level + 1} is ready! Tap to level up{pending > 1 ? ` (${pending} levels waiting)` : ""}.
        </button>
      )}
      {levelUp && <LevelUpDialog ctx={ctx} c={c} onClose={() => setLevelUp(false)} />}
      <nav className="tabs sheet-tabs">
        {tabs.map(([id, label]) => <a key={id} href={`#/c/${c.id}/${id}`} className={tab === id ? "on" : ""}>{label}</a>)}
      </nav>
      {tab === "combat" && <Combat ctx={ctx} c={c} sheet={sheet} />}
      {tab === "abilities" && <AbilityList ctx={ctx} c={c} sheet={sheet} />}
      {tab === "talents" && <Talents ctx={ctx} c={c} />}
      {tab === "rest" && <RestTab ctx={ctx} c={c} sheet={sheet} />}
      {tab === "inventory" && <InventoryTab ctx={ctx} c={c} />}
      {(tab === "downtime" || tab === "professions") && <DowntimeTab ctx={ctx} c={c} />}
      {tab === "travel" && <TravelTab ctx={ctx} c={c} />}
      {tab === "quests" && <QuestLog ctx={ctx} c={c} quests={ctx.quests} />}
      <PartyRestPrompt ctx={ctx} c={c} sheet={sheet} />
      {tab === "sheet" && <SheetTab ctx={ctx} c={c} sheet={sheet} />}
      {tab === "features" && <Features c={c} ctx={ctx} />}
      {tab === "print" && <PrintSheet ctx={ctx} c={c} />}
    </div>
  );
}

/** When the DM calls a party short rest, each player gets the rest window for their own character. */
function PartyRestPrompt({ ctx, c, sheet }: { ctx: Ctx; c: Character; sheet: Sheet }) {
  const [seen, setSeen] = useState(ctx.restCall);
  const mine = c.owner === ctx.account.id;
  useEffect(() => { if (!mine) setSeen(ctx.restCall); }, [ctx.restCall, mine]);
  if (!mine || !ctx.restCall || ctx.restCall === seen) return null;
  return <ShortRestDialog ctx={ctx} c={c} sheet={sheet} alreadyRested onClose={() => setSeen(ctx.restCall)} />;
}

function useAct(ctx: Ctx, c: Character) {
  const [error, setError] = useState("");
  const act = async (a: Record<string, unknown>) => {
    const err = await ctx.act(c.id, a);
    setError(err ?? "");
    return !err;
  };
  return { error, act, clear: () => setError("") };
}

// ----------------------------------------------------------------- combat

/** Roll initiative through the dice window, then join the fight (and the DM's turn order). */
export function rollInitiative(ctx: Ctx, c: Character, sheet: Sheet, act: (a: Record<string, unknown>) => Promise<boolean>) {
  ctx.roll({ title: "Initiative", dice: `1d20 + ${sheet.initiative}`, who: c.name, onResult: (total) => act({ type: "startCombat", initiative: total }) });
}

/** The combat page. On the map it opens beside the board, and clicking an enemy token sets the target. */
export function Combat({ ctx, c, sheet, mapTarget }: { ctx: Ctx; c: Character; sheet: Sheet; mapTarget?: string }) {
  const { error, act } = useAct(ctx, c);
  const [amount, setAmount] = useState("");
  const [target, setTarget] = useState(mapTarget || c.state.comboTarget || "");
  useEffect(() => { if (mapTarget) setTarget(mapTarget); }, [mapTarget]);
  const [openTracker, setOpenTracker] = useState<string | null>(null);
  const [openEffect, setOpenEffect] = useState<string | null>(null);
  const [attacking, setAttacking] = useState<{ weapon?: Sheet["attacks"][number]; technique?: KnownAbility } | null>(null);
  const s = c.state;
  const n = Number(amount) || 0;
  const eco = s.economy ?? { action: false, bonus: false, reaction: false };
  const enc = ctx.encounter;
  const now = enc?.active ? enc.entries[enc.turn] : undefined;
  const myTurn = now?.characterId === c.id;
  const inOrder = enc?.active && enc.entries.some((x) => x.characterId === c.id);
  const nextUp = enc?.active && enc.entries.length && enc.turn >= 0 ? enc.entries[(enc.turn + 1) % enc.entries.length] : undefined;

  const effects = [
    ...s.buffs.map((b) => ({ key: `b-${b.id}`, name: b.name, text: `${b.text}${b.from ? ` (from ${b.from})` : ""}`, kind: "buff", tick: b.effects?.tick, ticks: b.effects?.ticksLeft, id: b.id,
      remove: () => act({ type: "removeBuff", buffId: b.id }) })),
    ...s.conditions.map((id) => ({ key: `c-${id}`, name: conditionInfo(id)?.name ?? id, text: conditionInfo(id)?.text ?? "", kind: "condition", tick: undefined, ticks: undefined, id,
      remove: () => act({ type: "condition", condition: id }) })),
  ];

  return (
    <div className="stack">
      <section className="card sticky-bar">
        {enc?.active && inOrder && (
          <div className={`turn-banner ${myTurn ? "mine" : ""}`}>
            {myTurn ? "Your turn!" : now ? `${now.name}'s turn` : "The enemy's turn"}<span className="muted small"> · Round {enc.round}{!myTurn && nextUp ? ` · next: ${nextUp.characterId === c.id ? "you" : nextUp.name}` : ""}</span>
          </div>
        )}
        <div className="row">
          <div className="grow">
            <Bar value={s.hp} max={sheet.hpMax} kind="hp" temp={s.tempHp}
              label={`${s.hp} / ${sheet.hpMax} HP${s.tempHp ? ` + ${s.tempHp} temp` : ""}${s.hp > 0 && s.hp <= sheet.hpMax / 2 ? " · Bloodied" : ""}`} />
          </div>
          <span className="ac-pill" title={sheet.acParts.map((p) => `${p.label} ${p.value}`).join(", ")}>AC {sheet.ac}</span>
        </div>
        <div className="row">
          <div className="grow">
            <Bar value={s.resource} max={sheet.resource.max} kind={`${sheet.resource.kind} slim`} label={`${s.resource} / ${sheet.resource.max} ${sheet.resource.name}`} />
            {sheet.formResource && (
              <Bar value={s.formResource ?? 0} max={sheet.formResource.max} kind={`${sheet.formResource.kind} slim`} label={`${s.formResource ?? 0} / ${sheet.formResource.max} ${sheet.formResource.name}`} />
            )}
          </div>
          {(sheet.resource.kind === "energy" || sheet.formResource?.kind === "energy") && (
            <span className="pips" title={s.comboTarget ? `Combo Points on ${s.comboTarget}` : "Combo Points"}>{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= s.comboPoints ? "on" : ""} />)}</span>
          )}
        </div>
        <div className="row wrap between">
          {s.inCombat ? (
            <span className="economy">
              {(["action", "bonus", "reaction"] as const).map((k) => (
                <button key={k} className={`eco ${eco[k] ? "used" : ""}`} title="Tap to mark used or free" onClick={() => act({ type: "economy", slot: k })}>
                  {k === "action" ? "Action" : k === "bonus" ? "Bonus" : "Reaction"}
                </button>
              ))}
            </span>
          ) : <span className="muted small">Not in combat</span>}
          {!s.inCombat
            ? <button className="primary" onClick={() => rollInitiative(ctx, c, sheet, act)}>Roll initiative</button>
            : (
              <span className="row">
                {!inOrder && <button className="ghost small" onClick={() => act({ type: "endCombat" })}>End combat</button>}
                <button className={myTurn || !inOrder ? "primary" : ""} onClick={() => act({ type: "endTurn" })}>End turn</button>
              </span>
            )}
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {s.inCombat && s.hp > 0 && <WhatCanIDo ctx={ctx} c={c} open={myTurn} />}

      {s.hp === 0 && (
        <section className="card death">
          <strong>Death saves</strong> ✓ {s.deathSaves.successes} ✗ {s.deathSaves.failures}
          <button onClick={() => ctx.roll({ title: "Death save", dice: "1d20", who: c.name, advantage: c.race === "night-elf" ? "Wisp Spirit" : undefined, onResult: (_t, nat) => act({ type: "deathSave", d20: nat[0] }) })}>Roll death save</button>
        </section>
      )}

      {effects.length > 0 && (
        <section className="card effects">
          <div className="chips">
            {effects.map((e) => (
              <button key={e.key} className={`chip effect-chip ${e.kind}`} onClick={() => setOpenEffect(openEffect === e.key ? null : e.key)}>
                {e.name}{e.ticks ? ` (${e.ticks})` : ""}
              </button>
            ))}
          </div>
          {effects.filter((e) => e.key === openEffect).map((e) => (
            <div key={e.key} className="rule small">
              <p>{e.text}</p>
              <div className="row">
                {e.tick && (
                  <button onClick={() => ctx.roll({ title: `${e.name} tick`, dice: e.tick!, who: c.name, onResult: (total) => act({ type: "tickBuff", buffId: e.id, amount: total }) })}>
                    Roll {e.name} ({e.tick})
                  </button>
                )}
                <button className="ghost small" onClick={e.remove}>End it</button>
              </div>
            </div>
          ))}
          {s.buffs.some((b) => b.effects?.tick) && !openEffect && <p className="muted small">Tap a heal-over-time to roll it at the start of your turn.</p>}
        </section>
      )}

      <section className="card">
        <div className="row wrap">
          <input className="num" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="0" aria-label="Amount" />
          <button className="danger" disabled={!n} onClick={() => act({ type: "damage", amount: n }).then(() => setAmount(""))}>Damage</button>
          <button className="good" disabled={!n} onClick={() => act({ type: "heal", amount: n }).then(() => setAmount(""))}>Heal</button>
          <button disabled={!n} onClick={() => act({ type: "tempHp", amount: n }).then(() => setAmount(""))}>Temp HP</button>
        </div>
        <div className="row wrap small">
          <span>AC <strong>{sheet.ac}</strong></span>
          <span>Init <strong>{fmt(sheet.initiative)}</strong></span>
          <span>{cls(c)} DC <strong>{sheet.dc}</strong></span>
          {sheet.resource.kind === "mana" && <span className="muted">Regen +{Math.max(1, sheet.mods.spi) + s.buffs.reduce((t, b) => t + (b.effects?.spiritRegen ?? 0), 0)}{s.manaSpentThisTurn ? " (halved: Mana spent)" : ""}</span>}
        </div>
        {sheet.stances.length > 0 && (
          <div className="chips">
            {sheet.stances.map((st) => (
              <button key={st.id} className={s.stance === st.id ? "chip on" : "chip"} title={st.text} onClick={() => act({ type: "changeStance", stanceId: st.id })}>{st.name}</button>
            ))}
          </div>
        )}
        {c.classId === "druid" && (
          <div className="chips">
            <button className={!s.form ? "chip on" : "chip"} onClick={() => s.form && act({ type: "shift", formId: null })}>Normal form</button>
            {formsFor(c.level, c.talents ?? {}).map((f) => (
              <button key={f.id} className={s.form === f.id ? "chip on" : "chip"} title={f.text} onClick={() => s.form !== f.id && act({ type: "shift", formId: f.id })}>{f.name}</button>
            ))}
          </div>
        )}
        {c.classId === "druid" && s.form && <p className="muted small">{formsFor(c.level, c.talents ?? {}).find((f) => f.id === s.form)?.text}</p>}
        {c.classId === "hunter" && ASPECTS.some((x) => x.level <= c.level) && (
          <div className="chips">
            {ASPECTS.filter((x) => x.level <= c.level).map((x) => (
              <button key={x.id} className={s.aspects?.includes(x.id) ? "chip on" : "chip"} title={x.text} onClick={() => act({ type: "aspect", id: x.id })}>{x.name.replace("Aspect of the ", "")}</button>
            ))}
          </div>
        )}
        {c.classId === "hunter" && (s.aspects ?? []).map((id) => <p key={id} className="muted small">{ASPECTS.find((x) => x.id === id)?.name}: {ASPECTS.find((x) => x.id === id)?.text}</p>)}
        {(sheet.resource.kind === "energy" || sheet.formResource?.kind === "energy") && (
          <div className="row wrap">
            <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Target (who you're attacking)" className="grow" aria-label="Combo target" />
            <button className="ghost small" onClick={() => act({ type: "combo", amount: 1, target })}>+1 CP</button>
            <button className="ghost small" onClick={() => act({ type: "combo", amount: -5, target: s.comboTarget })}>Clear</button>
          </div>
        )}
        {sheet.resource.kind !== "energy" && (
          <div className="row small">
            <span className="muted grow">{sheet.resource.kind === "rage" || sheet.formResource?.kind === "rage" ? "Rage comes from initiative, weapon hits and damage you take in combat." : ""}</span>
            <button className="ghost small" onClick={() => act({ type: "gainResource", amount: 1 })}>+1 {sheet.resource.name}</button>
            <button className="ghost small" onClick={() => act({ type: "gainResource", amount: -1 })}>−1</button>
          </div>
        )}
      </section>

      {sheet.attacks.length > 0 && (
        <section className="card">
          <h3>Weapon attacks</h3>
          {sheet.attacks.map((w, i) => (
            <div key={i} className="row wrap attack">
              <span className="grow"><strong>{slotItem(c, ctx.data, w.slot) ? <ItemLink item={slotItem(c, ctx.data, w.slot)!}>{w.name}</ItemLink> : w.name}</strong> <span className="muted small">{fmt(w.bonus)} · {w.damage}</span></span>
              <button className="primary small" onClick={() => {
                if (!s.inCombat && sheet.resource.kind === "rage" && confirm("You haven't rolled initiative: Rage from this hit would be lost. Roll initiative first?")) return rollInitiative(ctx, c, sheet, act);
                setAttacking({ weapon: w });
              }}>Attack</button>
            </div>
          ))}
        </section>
      )}

      {attacking && (
        <AttackDialog ctx={ctx} c={c} sheet={sheet} target={target}
          weapon={attacking.weapon ?? (attacking.technique && /ranged weapon attack/i.test(attacking.technique.ability.text)
            ? sheet.attacks.find((a) => a.slot === "ranged") ?? sheet.attacks[0] : sheet.attacks.find((a) => a.slot !== "ranged" && a.slot !== "wand") ?? sheet.attacks[0])}
          technique={attacking.technique}
          act={act} onClose={() => setAttacking(null)} />
      )}

      <ClassPanel ctx={ctx} c={c} act={act} />

      <CompanionCard ctx={ctx} c={c} sheet={sheet} act={act} />

      <AbilityList ctx={ctx} c={c} sheet={sheet} compact target={target} onAttack={(k) => setAttacking({ technique: k })} />

      {sheet.trackers.length > 0 && (
        <details className="card fold" open>
          <summary>Limited features</summary>
          <div className="trackers">
            {sheet.trackers.map((t) => {
              const left = t.max - (s.used[t.id] ?? 0);
              const texts = [
                ...ctx.data.classes[c.classId].features
                  .filter((f) => t.featureId && (f.id === t.featureId || f.id === `improved-${t.featureId}`) && f.levels[0] <= c.level),
                ...(ctx.data.races.find((r) => r.id === c.race)?.traits ?? []).filter((r) => r.name === t.raceTrait).map((r) => ({ id: r.name, name: r.name, text: r.text })),
              ];
              return (
                <div key={t.id}>
                  <div className="tracker">
                    <button className="link name" onClick={() => setOpenTracker(openTracker === t.id ? null : t.id)}>
                      {t.name} <span className="muted small">{left}/{t.max} · {t.reset} rest</span>
                    </button>
                    {!t.abilities && <button className="small" disabled={left <= 0} onClick={() =>
                      t.id === "grit"
                        ? ctx.roll({ title: "Grit", dice: `${c.level >= 11 ? 2 : 1}d10 + ${c.level}`, who: c.name, onResult: (total) => act({ type: "useTracker", trackerId: t.id, total }) })
                        : act({ type: "useTracker", trackerId: t.id })}>Use</button>}
                  </div>
                  {openTracker === t.id && (
                    <div className="rule">{texts.map((f) => <div key={f.id}><strong>{f.name}.</strong> <Text text={f.text} /></div>)}</div>
                  )}
                </div>
              );
            })}
          </div>
        </details>
      )}

      <Bags ctx={ctx} c={c} act={act} />

      <a className="button ghost" href={`#/c/${c.id}/rest`}>Rest: short or long, Hit Dice, food and drink</a>

      <details className="card fold">
        <summary>Conditions</summary>
        <div className="chips">
          {CONDITIONS.filter((x) => !x.classes || x.classes.includes(c.classId)).map((x) => (
            <button key={x.id} className={s.conditions.includes(x.id) ? "chip on" : "chip"} onClick={() => act({ type: "condition", condition: x.id })}>{x.name}</button>
          ))}
        </div>
        {s.conditions.map((id) => {
          const info = conditionInfo(id);
          return info ? <p key={id} className="small"><strong>{info.name}.</strong> {info.text}</p> : null;
        })}
      </details>

      {ctx.account.role === "dm" && <DmBuff ctx={ctx} c={c} act={act} />}

      <LogPanel ctx={ctx} who={c.name} />
    </div>
  );
}

const cls = (c: Character) => (c.classId === "priest" ? "Spell" : "Save");

/** What an item does: its rules for consumables, its stats for weapons and armor. */
function describeItem(ctx: Ctx, name: string, detail?: string): string {
  if (detail) return detail;
  const lower = name.toLowerCase().replace(/s$/, "");
  const w = ctx.data.items.weapons.find((x) => x.name.toLowerCase() === lower || x.name.toLowerCase().replace(/ \(.*\)$/, "") === lower);
  if (w) return `${w.category} weapon: ${w.damage}${w.properties.length ? ` · ${w.properties.join(", ")}` : ""} · Mastery: ${w.mastery} · ${w.price}`;
  const a = ctx.data.items.armor.find((x) => x.name.toLowerCase() === lower);
  if (a) return a.type === "Shield" ? `Shield: +${a.acBonus} AC · ${a.price}` : `${a.type} armor: AC ${a.baseAc}${a.addAgi ? (a.agiMax != null ? ` + Agility (max ${a.agiMax})` : " + Agility") : ""}${a.stealthDisadvantage ? " · Stealth disadvantage" : ""} · ${a.price}`;
  const wand = ctx.data.items.wands.find((x) => x.name.toLowerCase() === lower);
  if (wand) return `Wand (${wand.quality}): ${wand.damage}, range ${wand.range} · ${wand.price}`;
  return "Adventuring gear. No special rules: ask your DM what it can do.";
}

function Bags({ ctx, c, act }: { ctx: Ctx; c: Character; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!c.inventory.length) return null;
  return (
    <details className="card fold">
      <summary>Bags <span className="muted small">{formatMoney(c.money)}</span></summary>
      <ul className="bags">
        {c.inventory.map((i) => {
          const info = lookup(ctx.data, i.ref);
          const usable = info && ["potion-heal", "potion-mana", "bandage", "cooked"].includes(info.kind);
          const potionBlocked = info?.kind.startsWith("potion") && c.state.inCombat && c.state.potionUsed;
          return (
            <li key={i.uid} className="row between wrap">
              <button className="link name grow" onClick={() => setOpen(open === i.uid ? null : i.uid)}>{i.name} <span className="muted small">×{i.qty}</span></button>
              {usable && <button disabled={potionBlocked} onClick={() => act({ type: "useItem", uid: i.uid })}>{potionBlocked ? "1 per combat" : info!.kind === "cooked" ? "Eat" : "Use"}</button>}
              {open === i.uid && <p className="rule small full">{itemInfoOf(ctx, i)}</p>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** Buffs the DM can hand out: class buffs (with their effects), Well Fed from cooked food, or anything custom. */
function DmBuff({ ctx, c, act }: { ctx: Ctx; c: Character; act: (a: Record<string, unknown>) => Promise<boolean> }) {
  const rank = c.level >= 11 ? 3 : c.level >= 5 ? 2 : 1;
  const options = [
    ...Object.values(ctx.data.classes).flatMap((cls) =>
      cls.abilities
        .filter((a) => supportFor(a)?.kind === "buff" || ["battle-shout", "inner-fire", "fear-ward", "shadow-protection"].includes(a.id))
        .map((a) => ({ key: `a:${a.id}`, label: `${a.name} (${cls.name})`, name: a.name, text: a.text.replace(/\*/g, ""), id: a.id, source: "spell",
          effects: supportFor(a)?.effects?.(rank, a.ranks ? a.ranks[Math.min(rank, a.ranks.length) - 1] ?? a.ranks[0] : null) }))),
    ...ctx.data.items.cooked.filter((f) => !/^No Well Fed/i.test(f.wellFed)).map((f) => ({
      key: `f:${f.id}`, label: `Well Fed: ${f.name}`, name: `Well Fed (${f.name})`, text: `${f.wellFed}. Lasts 1 hour.`, id: "well-fed", source: "food",
      effects: undefined as unknown,
    })),
  ];
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const pick = (k: string) => {
    setKey(k);
    const o = options.find((x) => x.key === k);
    setName(o?.name ?? "");
    setText(o?.text ?? "");
  };
  const add = () => {
    const o = options.find((x) => x.key === key);
    const cooked = key.startsWith("f:") ? ctx.data.items.cooked.find((f) => `f:${f.id}` === key) : undefined;
    const effects = cooked ? wellFed(cooked.wellFed) : o?.effects;
    act({ type: "addBuff", name, text, buffId: o?.id, source: o?.source, effects }).then((ok) => ok && pick(""));
  };
  return (
    <details className="card fold">
      <summary>DM: add a buff</summary>
      <select value={key} onChange={(e) => pick(e.target.value)}>
        <option value="">Custom buff…</option>
        <optgroup label="Class buffs">{options.filter((o) => o.key.startsWith("a:")).map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</optgroup>
        <optgroup label="Well Fed (cooked food)">{options.filter((o) => o.key.startsWith("f:")).map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</optgroup>
      </select>
      <div className="fields">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Blessing of the shrine" /></label>
        <label>What it does<input value={text} onChange={(e) => setText(e.target.value)} placeholder="+1 to saves, 1 hour" /></label>
      </div>
      <button disabled={!name.trim()} onClick={add}>Add buff</button>
    </details>
  );
}

// ----------------------------------------------------------------- abilities

function AbilityList({ ctx, c, sheet, compact, target, onAttack }: {
  ctx: Ctx; c: Character; sheet: Sheet; compact?: boolean; target?: string; onAttack?: (k: KnownAbility) => void;
}) {
  const { error, act } = useAct(ctx, c);
  const [open, setOpen] = useState<string | null>(null);
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState("");
  const [picking, setPicking] = useState<KnownAbility | null>(null);
  const [variant, setVariant] = useState<Record<string, string>>({});
  const list = sheet.abilities
    .filter((k) => !filter || k.ability.name.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => (a.ability.level ?? 0) - (b.ability.level ?? 0) || a.ability.name.localeCompare(b.ability.name));

  const status = (k: KnownAbility): string | null => {
    const a = k.ability;
    if (c.state.cooldowns[a.id]) return "Cooldown";
    const limit = a.sharedLimit ?? (a.perRest ? a.id : null);
    if (limit) {
      const max = a.sharedLimit ? sheet.trackers.find((t) => t.id === a.sharedLimit)?.max ?? 1 : k.maxUses ?? 1;
      if ((c.state.used[limit] ?? 0) >= max) return "Used";
    }
    if (c.state.inCombat && /only once per combat/i.test(a.text) && c.state.combatUses?.[a.id]) return "Used";
    const kind = a.cost?.resource;
    if (kind && kind !== sheet.resource.kind && sheet.formResource?.kind !== kind && (k.cost ?? 0) > 0) return kind === "rage" ? "Bear Form" : "Cat Form";
    const form = formsFor(c.level, c.talents ?? {}).find((f) => f.id === c.state.form);
    if (form && a.kind === "spell" && form.spells !== "all" && !(Array.isArray(form.spells) && form.spells.includes(a.id))) return "In form";
    const have = kind && kind === sheet.formResource?.kind ? c.state.formResource ?? 0 : c.state.resource;
    if ((k.cost ?? 0) > have) return `Need ${k.cost}`;
    if (a.type === "Finisher" && c.state.comboPoints < 1) return "No CP";
    return null;
  };

  /** Spend the cost, then (for heals and buffs) land it on the chosen characters. */
  const cast = async (k: KnownAbility, targets: string[], hit?: boolean) => {
    const a = k.ability;
    const ok = await act({ type: "useAbility", abilityId: a.id, extra: extra[a.id] ?? 0, target, hit });
    const sup = supportOf(a);
    if (!ok || !sup) return;
    const send = (amount?: number) =>
      call(`/characters/${c.id}/support`, "POST", {
        targets, kind: sup.kind, name: a.name, amount, text: a.text.replace(/\*/g, ""), buffId: a.id, effects: sup.effects?.(k.rank, k.dice),
      }).catch(() => {});
    if (sup.kind === "buff") send();
    else if (sup.fixed) send(sup.fixed(c.level));
    else if (k.dice && /\dd\d/.test(k.dice)) {
      // Gear "of Healing" adds to each healing roll.
      const dice = abilityDice(k.dice, c.state.comboPoints) + (sup.kind === "heal" && sheet.healBonus ? ` + ${sheet.healBonus}` : "");
      ctx.roll({ title: a.name, dice, who: c.name, onResult: (total) => send(total) });
    }
  };
  const use = (k: KnownAbility, hit?: boolean) => {
    const a = k.ability;
    const vs = variantsFor(a.id, c.level);
    if (vs.length && !variant[a.id]) return setVariant({ ...variant, [a.id]: vs[0].id });
    if (a.id === "health-funnel" && k.dice)
      return ctx.roll({ title: "Health Funnel (HP you lose)", dice: k.dice, who: c.name, onResult: (total) => act({ type: "useAbility", abilityId: a.id, amount: total }) });
    if (a.id === "life-tap") return act({ type: "useAbility", abilityId: a.id, amount: extra[a.id] ?? 2 * sheet.proficiencyBonus });
    if (vs.length) return act({ type: "useAbility", abilityId: a.id, variant: variant[a.id] }).then(() => setVariant({ ...variant, [a.id]: "" }));
    const rageUse = sheet.resource.kind === "rage" && !c.state.inCombat && (k.attack || (k.cost ?? 0) > 0 || sheet.talentEffects.rageGain[a.id]);
    if (rageUse && confirm("You haven't rolled initiative: Rage you gain or spend now won't count in the fight. Roll initiative first?"))
      return rollInitiative(ctx, c, sheet, act);
    const sup = supportOf(a);
    if (sup && sup.targets !== "self") return setPicking(k);
    if (sup?.targets === "self") return cast(k, [c.id], hit);
    act({ type: "useAbility", abilityId: a.id, extra: extra[a.id] ?? 0, hit, target });
  };

  return (
    <section className="card">
      {picking && (
        <TargetPicker title={picking.ability.name} many={supportOf(picking.ability)?.targets === "many"} selfId={c.id}
          onClose={() => setPicking(null)} onPick={(ids) => { const k = picking; setPicking(null); cast(k, ids); }} />
      )}
      <div className="row between">
        <h3>{c.classId === "priest" ? "Spells" : "Techniques"}</h3>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search" className="search" aria-label="Search abilities" />
      </div>
      <ul className="abilities">
        {list.map((k) => {
          const a = k.ability;
          const st = status(k);
          return (
            <li key={a.id} className={st ? "dim" : ""}>
              <div className="row between">
                <button className="link name" onClick={() => setOpen(open === a.id ? null : a.id)}>
                  {a.name}
                  {!compact && a.level ? <span className="muted small"> · lvl {a.level}</span> : null}
                </button>
                <span className="meta small">
                  {k.dice && !/\dd\d/.test(k.dice) && <span className="tag">{k.dice}</span>}
                  {k.dice && /\dd\d/.test(k.dice) && (
                    <button className="tag roll" title="Roll it" onClick={() => ctx.roll({ title: a.name, dice: abilityDice(k.dice!, c.state.comboPoints), who: c.name })}>🎲 {k.dice}</button>
                  )}
                  {k.cost != null && k.cost > 0 && <span className={`tag ${a.cost?.resource ?? sheet.resource.kind}`}>{k.cost}{a.cost?.more ? "+" : ""} {a.cost?.resource ? a.cost.resource[0].toUpperCase() + a.cost.resource.slice(1) : sheet.resource.name}</span>}
                  {a.action && <span className="muted">{a.action}</span>}
                  {a.cooldown && <span className="muted">CD</span>}
                  {a.perRest && <span className="muted">1/{a.perRest} rest</span>}
                </span>
                {a.id === "life-tap" && (
                  <input className="num tiny" type="number" min={1} max={2 * sheet.proficiencyBonus} value={extra[a.id] ?? 2 * sheet.proficiencyBonus}
                    onChange={(e) => setExtra({ ...extra, [a.id]: Number(e.target.value) })} aria-label="HP to turn into Mana" title="HP to turn into Mana" />
                )}
                {a.cost?.more && (
                  <input className="num tiny" type="number" min={0} value={extra[a.id] ?? 0} onChange={(e) => setExtra({ ...extra, [a.id]: Number(e.target.value) })} aria-label="Extra Rage" title="Extra Rage" />
                )}
                {areaOfAbility(k, sheet.dc) ? (
                  <PlaceButton ctx={ctx} area={areaOfAbility(k, sheet.dc)!} source={{ kind: "ability", characterId: c.id, id: a.id }} who={c.name} disabled={!!st} label={st ?? "📍 Place"} />
                ) : k.spellAttack && !st && onAttack && !supportOf(a) ? (
                  <button className="primary" onClick={() => onAttack(k)}>Cast</button>
                ) : k.attack && !st && onAttack ? (
                  <button className="primary" onClick={() => {
                    const rageUse = sheet.resource.kind === "rage" && !c.state.inCombat;
                    if (rageUse && confirm("You haven't rolled initiative: Rage you gain or spend now won't count in the fight. Roll initiative first?")) return rollInitiative(ctx, c, sheet, act);
                    onAttack(k);
                  }}>Attack</button>
                ) : k.attack && !st ? (
                  <span className="row">
                    <button className="good" onClick={() => use(k, true)}>Hit</button>
                    <button onClick={() => use(k, false)}>Miss</button>
                  </span>
                ) : (
                  <button disabled={!!st} onClick={() => use(k)}>{st ?? (supportOf(a) && supportOf(a)!.targets !== "self" ? "Cast on…" : "Use")}</button>
                )}
              </div>
              {variant[a.id] && (
                <div className="chips">
                  {variantsFor(a.id, c.level).map((v) => (
                    <button key={v.id} className={variant[a.id] === v.id ? "chip on" : "chip"} onClick={() => setVariant({ ...variant, [a.id]: v.id })}>
                      {v.name}{v.cost ? ` (${v.cost} Mana)` : ""}
                    </button>
                  ))}
                  <button className="primary small" onClick={() => use(k)}>Cast {variantsFor(a.id, c.level).find((v) => v.id === variant[a.id])?.name}</button>
                  <button className="ghost small" onClick={() => setVariant({ ...variant, [a.id]: "" })}>Cancel</button>
                </div>
              )}
              {open === a.id && (
                <div className="rule">
                  <p className="muted small">{a.meta.join(" · ")}{k.rank > 1 ? ` · Rank ${["I", "II", "III"][k.rank - 1]}` : ""}</p>
                  <Text text={a.text} />
                  <a className="small" href={rulesLink(a.name)}>📖 In the rulebook</a>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ----------------------------------------------------------------- sheet

/** The character's portrait (sheet) and token picture (map). The token uses the portrait unless it has its own. */
function Pictures({ c }: { c: Character }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const set = async (key: "portrait" | "tokenImage", file: File | null) => {
    setBusy(key);
    setError("");
    try {
      const value = file ? await uploadPicture(file) : null;
      await call(`/characters/${c.id}/pictures`, "POST", { [key]: value });
    } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  };
  const token = c.tokenImage ?? c.portrait;
  const picker = (key: "portrait" | "tokenImage", label: string) => (
    <label className="button small">{busy === key ? "Uploading…" : label}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) set(key, f); }} />
    </label>
  );
  return (
    <section className="card pictures">
      <h3>Pictures</h3>
      <div className="row wrap pics">
        <div className="pic">
          {c.portrait ? <img className="portrait big" src={mediaUrl(c.portrait)} alt="Portrait" /> : <div className="portrait big empty">No portrait</div>}
          <div className="row wrap">
            {picker("portrait", c.portrait ? "Change portrait" : "Add a portrait")}
            {c.portrait && <button className="small ghost" onClick={() => set("portrait", null)}>Remove</button>}
          </div>
        </div>
        <div className="pic">
          {token ? <img className="token-preview" src={mediaUrl(token)} alt="Token" /> : <div className="token-preview empty">{c.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2)}</div>}
          <span className="muted small">{c.tokenImage ? "Map token" : c.portrait ? "Map token (uses the portrait)" : "Map token"}</span>
          <div className="row wrap">
            {picker("tokenImage", c.tokenImage ? "Change token" : "Own token picture")}
            {c.tokenImage && <button className="small ghost" onClick={() => set("tokenImage", null)}>Use the portrait</button>}
          </div>
        </div>
      </div>
      <p className="muted small">PNG or JPEG, up to 5 MB. Tokens are cut to a circle, so keep the face in the middle.</p>
      <PaintPortrait c={c} />
      <p><a className="button small" href={`#/c/${c.id}/print`}>🖨 Printable sheet</a></p>
      {error && <p className="error">{error}</p>}
    </section>
  );
}

function SheetTab({ ctx, c, sheet }: { ctx: Ctx; c: Character; sheet: Sheet }) {
  const [notes, setNotes] = useState(c.notes);
  const [saved, setSaved] = useState(true);
  const saveNotes = async () => {
    await call(`/characters/${c.id}`, "PUT", { ...c, notes });
    setSaved(true);
  };
  const bg = ctx.data.backgrounds.find((b) => b.id === c.background);
  return (
    <div className="stack">
      <Pictures c={c} />
      <section className="card">
        <div className="scores">
          {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((id) => (
            <div key={id} className="score">
              <span className="muted small">{NAMES[id]}</span>
              <strong>{fmt(sheet.mods[id])}</strong>
              <span>{sheet.scores[id]}</span>
            </div>
          ))}
        </div>
        <div className="row wrap small">
          <span>Proficiency <strong>{fmt(sheet.proficiencyBonus)}</strong></span>
          <span>HP <strong>{sheet.hpMax}</strong></span>
          <span>{sheet.resource.name} <strong>{sheet.resource.max}</strong></span>
          <span>{c.classId === "priest" ? "Spell attack" : "Technique"} <strong>{fmt(sheet.spellAttack)}</strong>, DC <strong>{sheet.dc}</strong></span>
        </div>
      </section>

      <section className="card">
        <h3>Armor Class {sheet.ac}</h3>
        <p className="small">{sheet.acParts.map((p) => `${p.label} ${p.value >= 0 && p !== sheet.acParts[0] ? "+" : ""}${p.value}`).join(" · ")}</p>
        {sheet.talentEffects.acVsMelee > 0 && <p className="small muted">+{sheet.talentEffects.acVsMelee} more against melee attacks (Deflection).</p>}
        {equippedItems(ctx.data, c).length > 0 && (
          <p className="small kit-items worn-list"><span className="muted">Wearing: </span>{equippedItems(ctx.data, c).map((it, i) => <span key={i}><ItemLink item={it} /></span>)}</p>
        )}
      </section>

      {(sheet.racial.senses.length > 0 || sheet.racial.resistances.length > 0 || sheet.racial.notes.length > 0) && (
        <section className="card">
          <h3>Racial traits</h3>
          {sheet.racial.senses.length > 0 && <p className="small"><strong>Senses:</strong> {sheet.racial.senses.join(", ")}</p>}
          {sheet.racial.resistances.length > 0 && <p className="small"><strong>Resistance:</strong> {sheet.racial.resistances.join(", ")}</p>}
          <ul className="small">{sheet.racial.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>
      )}

      {sheet.attacks.length > 0 && (
        <section className="card">
          <h3>Attacks</h3>
          <div className="table-scroll">
          <table className="attacks">
            <tbody>
              {sheet.attacks.map((a, i) => (
                <tr key={i}>
                  <td>{slotItem(c, ctx.data, a.slot) ? <ItemLink item={slotItem(c, ctx.data, a.slot)!}>{a.name}</ItemLink> : a.name}</td>
                  <td><button className="ghost" onClick={() => ctx.roll({ title: `${a.name} attack`, dice: `1d20 + ${a.bonus}`, who: c.name })}>{fmt(a.bonus)}</button></td>
                  <td><button className="ghost" onClick={() => ctx.roll({ title: `${a.name} damage`, dice: dmgExpr(a.damage), who: c.name })}>{a.damage}</button></td>
                  <td className="muted small">{a.properties.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      )}

      <section className="card cols">
        <div>
          <h3>Saving throws</h3>
          <ul className="plain">
            {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((id) => (
              <li key={id}>
                <button className="link" onClick={() => ctx.roll({ title: `${NAMES[id]} save`, dice: `1d20 + ${sheet.saves[id].bonus}`, who: c.name,
                  advantage: c.race === "gnome" && id === "int" ? "Expansive Mind" : undefined })}>
                  {sheet.saves[id].proficient ? "●" : "○"} {NAMES[id]} {fmt(sheet.saves[id].bonus)}{c.race === "gnome" && id === "int" ? " (adv.)" : ""}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Skills</h3>
          <ul className="plain">
            {sheet.skills.map((s) => (
              <li key={s.name}>
                <button className="link" onClick={() => ctx.roll({ title: `${s.name} check`, dice: `1d20 + ${s.bonus}`, who: c.name })}>
                  {s.expertise ? "◆" : s.proficient ? "●" : "○"} {s.name} {fmt(s.bonus)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card">
        <h3>Coins and items</h3>
        <p><strong>{formatMoney(c.money ?? 0)}</strong></p>
        {c.inventory.length > 0
          ? <SheetItems ctx={ctx} c={c} />
          : <p className="muted small">No items yet.</p>}
      </section>

      {bg && (
        <section className="card">
          <h3>{bg.name}</h3>
          <p className="small">{bg.feature ? <><strong>{bg.feature.name}.</strong> {bg.feature.text}</> : bg.description}</p>
        </section>
      )}

      <section className="card">
        <h3>Notes</h3>
        <textarea rows={6} value={notes} onChange={(e) => { setNotes(e.target.value); setSaved(false); }} />
        <button disabled={saved} onClick={saveNotes}>{saved ? "Saved" : "Save notes"}</button>
      </section>
    </div>
  );
}

function Features({ c, ctx }: { c: Character; ctx: Ctx }) {
  const cls = ctx.data.classes[c.classId];
  const race = ctx.data.races.find((r) => r.id === c.race);
  return (
    <div className="stack">
      <section className="card">
        <h3>{cls.name} features</h3>
        {cls.features.filter((f) => f.levels[0] <= c.level).map((f) => (
          <details key={f.id}>
            <summary>{f.name} <span className="muted small">level {f.levels.filter((l) => l <= c.level).join(", ")}</span></summary>
            <Text text={f.text} />
          </details>
        ))}
        <h4 className="muted">Coming up</h4>
        {cls.features.filter((f) => f.levels[0] > c.level).slice(0, 4).map((f) => (
          <p key={f.id} className="muted small">Level {f.levels[0]}: {f.name}</p>
        ))}
      </section>
      {race && (
        <section className="card">
          <h3>{race.name} traits</h3>
          {race.traits.map((t) => (
            <details key={t.name}><summary>{t.name}</summary><Text text={t.text} /></details>
          ))}
        </section>
      )}
    </div>
  );
}

function SheetItems({ ctx, c }: { ctx: Ctx; c: Character }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <ul className="bags small">
        {c.inventory.map((i) => (
          <li key={i.uid} className="row wrap">
            <button className="link name grow" onClick={() => setOpen(open === i.uid ? null : i.uid)}>{i.name}{i.qty > 1 ? ` ×${i.qty}` : ""}</button>
            {open === i.uid && <p className="rule small full">{itemInfoOf(ctx, i)}</p>}
          </li>
        ))}
      </ul>
      <a className="button ghost" href={`#/c/${c.id}/inventory`}>Manage inventory and shop</a>
    </>
  );
}

/** Ask for a painted portrait: players send a request the DM approves (it costs the DM's OpenAI key); the DM paints at once. */
function PaintPortrait({ c }: { c: Character }) {
  const [text, setText] = useState("");
  const [state, setState] = useState("");
  const send = async () => {
    setState("busy");
    try {
      const r = await call<{ requested?: boolean }>("/art/portrait", "POST", { characterId: c.id, description: text });
      setState(r.requested ? "Sent to your DM: the portrait appears here once they approve it." : "Painted!");
      setText("");
    } catch (e) { setState((e as Error).message); }
  };
  return (
    <details className="paint-portrait">
      <summary>🎨 Paint a portrait</summary>
      <p className="small muted">Describe how {c.name} looks: face, hair, clothes, anything that stands out. It's painted in the same style as the NPCs.</p>
      <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Weathered face, a braided white beard, a dented helm under one arm" aria-label="Describe your hero" />
      <button className="small" disabled={text.trim().length < 5 || state === "busy"} onClick={send}>{state === "busy" ? "Sending…" : "Ask for a portrait"}</button>
      {state && state !== "busy" && <p className="small">{state}</p>}
    </details>
  );
}

/** "What can I do?" on your turn: what's still open with your action, bonus action and reaction, and how far you move. */
function WhatCanIDo({ ctx, c, open }: { ctx: Ctx; c: Character; open: boolean }) {
  const o = turnOptions(c, ctx.data);
  const row = (label: string, used: boolean, list: TurnOption[], hint: string) => (
    <div className="can-row">
      <strong>{label}</strong>{used ? <span className="muted small"> · used this turn</span> : null}
      {!used && (list.length ? <ul className="can-list">{list.map((x) => <li key={x.id}>{x.name}{x.cost ? <span className="muted small"> · {x.cost}</span> : null}</li>)}</ul> : <p className="muted small">{hint}</p>)}
    </div>
  );
  return (
    <section className="card what-can-i-do">
      <details open={open}>
        <summary><strong>🤔 What can I do?</strong> <span className="muted small">{open ? "your turn" : "on your turn"}</span></summary>
        <p className="small">Move up to <strong>{o.speed} ft</strong>, and:</p>
        {row("Action", o.used.action, o.action, "Nothing you can afford right now: Dash (double your move), Dodge, Help, or use an item.")}
        {o.rider.length > 0 && !o.used.action && <div className="can-row"><strong>Add to a hit</strong> <span className="muted small">(when your attack lands)</span><ul className="can-list">{o.rider.map((x) => <li key={x.id}>{x.name}{x.cost ? <span className="muted small"> · {x.cost}</span> : null}</li>)}</ul></div>}
        {row("Bonus action", o.used.bonus, o.bonus, "Nothing for a bonus action right now.")}
        {row("Reaction (on someone else's turn)", o.used.reaction, o.reaction, "Nothing for a reaction right now.")}
        {o.free.length > 0 && <div className="can-row"><strong>Also</strong><ul className="can-list">{o.free.map((x) => <li key={x.id}>{x.name}{x.cost ? <span className="muted small"> · {x.cost}</span> : null}</li>)}</ul></div>}
        <p className="small muted">Use them from your Techniques or Spells tab (or Attack, above). Tap End turn when you're done.</p>
      </details>
    </section>
  );
}
