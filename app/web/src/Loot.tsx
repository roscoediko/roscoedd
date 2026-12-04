// The DM's loot window: roll a pile from the monsters in the fight (Chapter 8 guidelines), look it over,
// let players roll for items, then hand everything out in one tap. Coins split evenly.

import { useEffect, useMemo, useState } from "react";
import {
  formatMoney, generateLoot, itemInfo, makeGear, type LootRoll,
  type GearSlot, type LootDrop, type LootSource, type Quality,
} from "@azeroth/rules";
import { call, tableEvents } from "./api";
import type { Ctx } from "./App";

const GRADES = [["normal", "Normal"], ["elite", "Elite"], ["rare", "Rare elite"], ["boss", "Boss"]] as const;
const TYPES = ["Humanoid", "Beast", "Undead", "Demon", "Elemental", "Dragonkin", "Giant", "Mechanical"];
const QUALITIES: [Quality, string][] = [["poor", "Poor (grey)"], ["common", "Common (white)"], ["uncommon", "Uncommon (green)"], ["rare", "Rare (blue)"], ["epic", "Epic (purple)"], ["legendary", "Legendary (orange)"]];
const SLOTS: [GearSlot | "", string][] = [["", "Not gear"], ["mainHand", "Weapon"], ["ranged", "Ranged weapon"], ["chest", "Chest"], ["shield", "Shield"], ["head", "Head"],
  ["back", "Back"], ["hands", "Hands"], ["legs", "Legs"], ["feet", "Feet"], ["ring", "Ring"], ["trinket", "Trinket"]];

export function LootDialog({ ctx, initial, partyIds, onClose }: { ctx: Ctx; initial: LootSource[]; partyIds?: string[]; onClose: () => void }) {
  const { data } = ctx;
  const avgLevel = Math.round(ctx.characters.reduce((t, c) => t + c.level, 0) / Math.max(1, ctx.characters.length)) || 1;
  const [sources, setSources] = useState<LootSource[]>(initial.length ? initial : []);
  const [party, setParty] = useState<string[]>(() => (partyIds?.length ? partyIds : ctx.characters.map((c) => c.id)));
  const [pile, setPile] = useState(() => (initial.length ? generateLoot(data, initial, party.length) : { coins: 0, items: [] as LootDrop[] }));
  const [to, setTo] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [coins, setCoins] = useState(String(pile.coins));
  const [error, setError] = useState("");
  const [given, setGiven] = useState(false);
  const [add, setAdd] = useState({ level: avgLevel, grade: "normal" as LootSource["grade"], type: "Humanoid", count: 1 });
  const [custom, setCustom] = useState({ name: "", quality: "uncommon" as Quality, slot: "" as GearSlot | "", text: "", value: "" });
  const members = ctx.characters.filter((c) => party.includes(c.id));
  const coinTotal = Math.max(0, Math.trunc(Number(coins) || 0));
  const share = members.length ? Math.floor(coinTotal / members.length) : 0;

  const reroll = (src = sources) => {
    const p = generateLoot(data, src, Math.max(1, party.length));
    setPile(p);
    setCoins(String(p.coins));
    setTo({});
    setGiven(false);
  };
  const addSources = () => {
    const next = [...sources, ...Array.from({ length: add.count }, () => ({ name: `${add.type} (${GRADES.find((g) => g[0] === add.grade)![1]})`, level: add.level, grade: add.grade, type: add.type }))];
    setSources(next);
    reroll(next);
  };
  const addItem = (d: Omit<LootDrop, "id">) => setPile({ ...pile, items: [...pile.items, { id: Math.random().toString(36).slice(2, 10), ...d }] });
  const remove = (id: string) => setPile({ ...pile, items: pile.items.filter((x) => x.id !== id) });

  /** Need / Greed / Pass: the item goes up for the party's rolls; whoever wins gets it in their bags. */
  const [rolling, setRolling] = useState<Record<string, string>>({}); // loot id → roll id
  const putUp = async (d: LootDrop) => {
    const { id: _id, from: _from, ...item } = d;
    try {
      const r = await call<{ roll: LootRoll }>("/loot/rolls", "POST", { item, characterIds: members.map((c) => c.id) });
      setRolling((x) => ({ ...x, [d.id]: r.roll.id }));
      setTo(({ [d.id]: _was, ...rest }) => rest);
      setError("");
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => {
    const on = (e: Event) => {
      const m = (e as CustomEvent).detail;
      if (m?.type === "hello") { // reconnected: a roll may have ended while we were away
        void call<{ rolls: LootRoll[] }>("/loot/rolls").then((r) => {
          const open = new Set(r.rolls.map((x) => x.id));
          setRolling((x) => Object.fromEntries(Object.entries(x).filter(([, id]) => open.has(id))));
        }).catch(() => {});
        return;
      }
      if (m?.type !== "lootRollDone") return;
      const lootId = Object.keys(rolling).find((k) => rolling[k] === m.roll.id);
      if (!lootId) return;
      setRolling((x) => { const { [lootId]: _gone, ...rest } = x; return rest; });
      if (m.roll.result?.winner) setPile((p) => ({ ...p, items: p.items.filter((x) => x.id !== lootId) })); // it's in the winner's bags
    };
    tableEvents.addEventListener("table", on);
    return () => tableEvents.removeEventListener("table", on);
  }, [rolling]);

  const give = async () => {
    const items = pile.items.filter((d) => to[d.id]).map((d) => {
      const { id: _id, from: _from, ...item } = d;
      return { characterId: to[d.id], item };
    });
    const coinGifts = share ? members.map((c, i) => ({ characterId: c.id, amount: share + (i === 0 ? coinTotal - share * members.length : 0) })) : [];
    try {
      await call("/loot/give", "POST", { items, coins: coinGifts });
      setPile({ coins: 0, items: pile.items.filter((d) => !to[d.id]) });
      setCoins("0");
      setTo({});
      setGiven(true);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const assigned = pile.items.filter((d) => to[d.id]).length;
  const byChar = useMemo(() => new Map(ctx.characters.map((c) => [c.id, c])), [ctx.characters]);

  return (
    <div className="overlay" onClick={onClose}>
      <div className="card dialog loot" role="dialog" aria-label="Loot" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>Loot</h3>
          <button className="ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div>
          <p className="small">From: {sources.length ? summarize(sources) : <span className="muted">nothing yet. Add the monsters you fought:</span>}</p>
          <div className="row wrap">
            <input className="num" type="number" min={1} max={20} value={add.level} onChange={(e) => setAdd({ ...add, level: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} aria-label="Level" title="Level" />
            <select value={add.grade} onChange={(e) => setAdd({ ...add, grade: e.target.value as LootSource["grade"] })}>{GRADES.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
            <select value={add.type} onChange={(e) => setAdd({ ...add, type: e.target.value })}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            <input className="num tiny" type="number" min={1} max={20} value={add.count} onChange={(e) => setAdd({ ...add, count: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} aria-label="How many" title="How many" />
            <button className="small" onClick={addSources}>Add</button>
            {sources.length > 0 && <button className="ghost small" onClick={() => { setSources([]); setPile({ coins: 0, items: [] }); setCoins("0"); }}>Clear</button>}
          </div>
        </div>

        <div className="row wrap small">
          <span className="muted">Party:</span>
          {ctx.characters.map((c) => (
            <label key={c.id} className="check small">
              <input type="checkbox" checked={party.includes(c.id)} onChange={(e) => setParty(e.target.checked ? [...party, c.id] : party.filter((x) => x !== c.id))} /> {c.name}
            </label>
          ))}
        </div>

        <section>
          <div className="row between">
            <h4>Coins</h4>
            <span className="row">
              <input className="num" inputMode="numeric" value={coins} onChange={(e) => setCoins(e.target.value.replace(/\D/g, ""))} aria-label="Coins in copper" title="Copper (100c = 1s, 100s = 1g)" />
              <span className="muted small">= {formatMoney(coinTotal)}</span>
            </span>
          </div>
          {members.length > 0 && coinTotal > 0 && <p className="muted small">Split {members.length} ways: {formatMoney(share)} each.</p>}
        </section>

        <section>
          <div className="row between">
            <h4>Items</h4>
            {sources.length > 0 && <button className="ghost small" onClick={() => reroll()}>🎲 Reroll everything</button>}
          </div>
          <ul className="bags">
            {pile.items.map((d) => (
              <li key={d.id} className="row between wrap">
                <button className={`link name grow q-${d.loot?.quality ?? "common"}`} onClick={() => setOpen(open === d.id ? null : d.id)}>
                  {d.name}{d.qty > 1 ? <span className="muted small"> ×{d.qty}</span> : null}
                </button>
                {rolling[d.id] ? <span className="small muted">🎲 The party is rolling…</span> : (
                  <>
                    <select value={to[d.id] ?? ""} onChange={(e) => setTo({ ...to, [d.id]: e.target.value })} aria-label={`Who gets ${d.name}`}>
                      <option value="">Leave it</option>
                      {members.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <button className="ghost small" title="Need, Greed or Pass: each player chooses, the app rolls d100 and the winner gets it" disabled={!members.length} onClick={() => putUp(d)}>🎲 Roll</button>
                  </>
                )}
                <button className="ghost small" aria-label={`Remove ${d.name}`} onClick={() => remove(d.id)}>✕</button>
                {open === d.id && (
                  <p className="rule small full">
                    {itemInfo(data, d).detail}
                    {itemInfo(data, d).price ? ` Sells for ${formatMoney(Math.floor(itemInfo(data, d).price! / 4))}.` : ""}
                    {d.from ? <span className="muted"> From {d.from}.</span> : null}
                  </p>
                )}
              </li>
            ))}
            {!pile.items.length && <li className="muted">No items{given ? " left" : ""}.</li>}
          </ul>
          <details>
            <summary className="small">Add an item</summary>
            <div className="row wrap">
              <span className="small muted">Random gear:</span>
              {QUALITIES.filter(([q]) => ["uncommon", "rare", "epic"].includes(q)).map(([q, n]) => (
                <button key={q} className={`small q-${q}`} onClick={() => addItem(makeGear(data, q, Math.max(...sources.map((s) => s.level), avgLevel)))}>{n.split(" ")[0]}</button>
              ))}
            </div>
            <div className="fields">
              <input value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="Name (e.g. Defias Gauntlets)" aria-label="Item name" />
              <div className="row wrap">
                <select value={custom.quality} onChange={(e) => setCustom({ ...custom, quality: e.target.value as Quality })}>{QUALITIES.map(([q, n]) => <option key={q} value={q}>{n}</option>)}</select>
                <select value={custom.slot} onChange={(e) => setCustom({ ...custom, slot: e.target.value as GearSlot | "" })}>{SLOTS.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select>
                <input className="num" inputMode="numeric" value={custom.value} onChange={(e) => setCustom({ ...custom, value: e.target.value.replace(/\D/g, "") })} placeholder="Price (c)" aria-label="Listed price in copper" />
              </div>
              <input value={custom.text} onChange={(e) => setCustom({ ...custom, text: e.target.value })} placeholder="What it does (e.g. +1 Strength; Use: …)" aria-label="What it does" />
              <button className="small" disabled={!custom.name.trim()} onClick={() => {
                addItem({ name: custom.name.trim(), qty: 1, loot: { quality: custom.quality, value: Number(custom.value) || 0, ...(custom.slot ? { slot: custom.slot } : {}), ...(custom.text.trim() ? { text: custom.text.trim() } : {}) } });
                setCustom({ ...custom, name: "", text: "", value: "" });
              }}>Add to the pile</button>
              <p className="muted small">Custom gear shows its text but doesn't change the sheet's numbers. For a weapon or armor with a bonus, use the random buttons or set it on the character's Edit page.</p>
            </div>
          </details>
        </section>

        {error && <p className="error">{error}</p>}
        {given && <p className="good-text small">Handed out. It's in their bags and the log.</p>}
        <button className="primary big wide" disabled={!assigned && !(coinTotal && members.length)} onClick={give}>
          Give out{assigned ? ` ${assigned} item${assigned > 1 ? "s" : ""}` : ""}{assigned && coinTotal && members.length ? " and" : ""}{coinTotal && members.length ? ` ${formatMoney(coinTotal)}` : ""}
        </button>
        {assigned > 0 && (
          <p className="muted small center-text">
            {[...new Set(Object.values(to).filter(Boolean))].map((id) => `${byChar.get(id)?.name}: ${pile.items.filter((d) => to[d.id] === id).length}`).join(" · ")}
          </p>
        )}
      </div>
    </div>
  );
}

function summarize(src: LootSource[]): string {
  const groups = new Map<string, number>();
  for (const s of src) {
    const k = `${s.name ?? "Monster"} (L${s.level})`;
    groups.set(k, (groups.get(k) ?? 0) + 1);
  }
  return [...groups].map(([k, n]) => (n > 1 ? `${n}× ${k}` : k)).join(", ");
}

/** Monsters from the battle screen, as loot sources. */
export function lootSources(entries: { monster?: { name: string; level: number; grade: string; type: string; drops?: LootSource["drops"] } }[]): LootSource[] {
  return entries.filter((x) => x.monster).map((x) => ({
    ...(x.monster!.drops?.length ? { drops: x.monster!.drops } : {}),
    name: x.monster!.name, level: x.monster!.level, grade: (x.monster!.grade as LootSource["grade"]) ?? "normal", type: x.monster!.type,
  }));
}
