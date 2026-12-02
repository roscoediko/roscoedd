// The Talents tab: three trees with tier gates, ranks, a build helper and respec.

import { useEffect, useState } from "react";
import {
  AUTOMATED_TALENTS, buildTalents, canAddRank, findTalent, formatMoney, pointsIn, pointsSpent, respecFee, talentAbility,
  talentPoints, type Character,
} from "@azeroth/rules";
import type { Ctx } from "./App";
import { Text } from "./Text";

export function Talents({ ctx, c }: { ctx: Ctx; c: Character }) {
  const cls = ctx.data.classes[c.classId];
  const dm = ctx.account.role === "dm";
  const [draft, setDraft] = useState<Record<string, number>>(c.talents ?? {});
  const [treeId, setTreeId] = useState(() => mainTree(cls.talentTrees, c.talents) ?? cls.talentTrees[0].id);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(c.talents ?? {}), [c.talents]);

  const total = talentPoints(c.level);
  const spent = pointsSpent(draft);
  const changed = JSON.stringify(clean(draft)) !== JSON.stringify(clean(c.talents ?? {}));
  const saved = c.talents ?? {};

  const add = (id: string) => canAddRank(cls, c.level, draft, id) && setDraft({ ...draft, [id]: (draft[id] ?? 0) + 1 });
  const remove = (id: string) => {
    const floor = dm ? 0 : saved[id] ?? 0; // players can only undo ranks they haven't saved yet
    if ((draft[id] ?? 0) <= floor) return;
    const next = { ...draft, [id]: draft[id] - 1 };
    if (!next[id]) delete next[id];
    setDraft(next);
  };
  const save = async () => {
    setBusy(true);
    const err = await ctx.act(c.id, { type: "setTalents", talents: draft });
    setError(err ?? "");
    setBusy(false);
  };
  const doRespec = async (free: boolean) => {
    const fee = respecFee(c.respecs ?? 0);
    if (!confirm(free ? "Reset this character's talents for free?" : `Reset all talents? The trainer charges ${formatMoney(fee)}.`)) return;
    const err = await ctx.act(c.id, { type: "respec", free });
    setError(err ?? "");
  };
  const useBuild = (picks: string) => {
    const target = buildTalents(cls, picks, c.level);
    // Keep what's already learned; only add the build's picks on top if they fit.
    const keeps = Object.entries(saved).every(([id, r]) => (target[id] ?? 0) >= r);
    if (!keeps && !dm) {
      setError("That build doesn't include talents you've already learned. Reset talents first, then pick the build.");
      return;
    }
    setDraft(target);
    setError("");
  };

  const tree = cls.talentTrees.find((t) => t.id === treeId)!;
  const inTree = pointsIn(tree, draft);

  return (
    <div className="stack">
      <section className="card">
        <div className="row between wrap">
          <h3>Talent points: {spent} / {total}</h3>
          <div className="row wrap">
            {!dm && pointsSpent(saved) > 0 && <button className="ghost" onClick={() => doRespec(false)}>Reset talents ({formatMoney(respecFee(c.respecs ?? 0))})</button>}
            {dm && <button className="ghost" onClick={() => doRespec(false)}>Reset (charge fee)</button>}
            {dm && <button className="ghost" onClick={() => doRespec(true)}>Reset (free)</button>}
          </div>
        </div>
        {total === 0 && <p className="muted">You get your first talent point at 2nd level.</p>}
        {total > 0 && (
          <div className="row wrap">
            <label className="grow">Follow a build
              <select value="" onChange={(e) => e.target.value && useBuild(e.target.value)}>
                <option value="">Choose a build to fill your points…</option>
                {cls.builds.map((b) => <option key={b.name} value={b.picks}>{b.name}</option>)}
              </select>
            </label>
          </div>
        )}
        {changed && (
          <div className="row wrap">
            <button className="primary" disabled={busy} onClick={save}>Learn talents</button>
            <button className="ghost" onClick={() => setDraft(saved)}>Undo changes</button>
            <span className="muted small">{dm ? "" : "Once learned, taking points back needs a respec at a trainer."}</span>
          </div>
        )}
        {error && <p className="error">{error}</p>}
      </section>

      <nav className="tabs">
        {cls.talentTrees.map((t) => (
          <a key={t.id} href={`#/c/${c.id}/talents`} className={t.id === treeId ? "on" : ""} onClick={(e) => { e.preventDefault(); setTreeId(t.id); }}>
            {t.name} <span className="muted small">{pointsIn(t, draft)}</span>
          </a>
        ))}
      </nav>
      <p className="muted small">{tree.blurb}</p>

      {[...tree.tiers].sort((a, b) => a.tier - b.tier).map((tier) => {
        const unlocked = pointsIn(tree, draft, tier.tier) >= tier.points;
        return (
          <section key={tier.tier} className={`card tier ${unlocked ? "" : "locked"}`}>
            <h4>Tier {tier.tier}{tier.points ? <span className="muted small"> · opens at {tier.points} points in {tree.name} ({Math.min(inTree, tier.points)}/{tier.points})</span> : null}</h4>
            <div className="talents">
              {tier.talents.map((t) => {
                const r = draft[t.id] ?? 0;
                const ability = talentAbility(t, cls);
                const auto = AUTOMATED_TALENTS.has(t.id) || !!ability;
                return (
                  <div key={t.id} className={`talent ${r ? "has" : ""} ${r === t.ranks ? "max" : ""}`}>
                    <div className="row between">
                      <button className="link name" onClick={() => setOpen(open === t.id ? null : t.id)}>{t.name}</button>
                      <span className="rank">{r}/{t.ranks}</span>
                    </div>
                    <div className="row small">
                      {ability && <span className="tag">New {ability.kind === "spell" ? "spell" : "technique"}</span>}
                      {auto && !ability && <span className="tag good-tag">Automatic</span>}
                      <span className="grow" />
                      <button className="ghost small" disabled={r <= (dm ? 0 : saved[t.id] ?? 0)} onClick={() => remove(t.id)} aria-label={`Remove a rank of ${t.name}`}>−</button>
                      <button className="small" disabled={!canAddRank(cls, c.level, draft, t.id)} onClick={() => add(t.id)} aria-label={`Add a rank of ${t.name}`}>+</button>
                    </div>
                    {open === t.id && <div className="rule small"><Text text={t.text} /></div>}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <p className="muted small">"Automatic" talents change your sheet and combat page by themselves. The others show their rule text: apply them at the table.</p>
    </div>
  );
}

const clean = (t: Record<string, number>) => Object.fromEntries(Object.entries(t).filter(([, v]) => v > 0).sort());

function mainTree(trees: { id: string }[], talents: Record<string, number> | undefined) {
  let best: string | undefined;
  let most = 0;
  for (const t of trees as any[]) {
    const n = pointsIn(t, talents ?? {});
    if (n > most) { most = n; best = t.id; }
  }
  return best;
}

/** One line for the sheet: "Arms 13 / Fury 6". */
export function talentSummary(ctx: Ctx, c: Character): string {
  const cls = ctx.data.classes[c.classId];
  const parts = cls.talentTrees.map((t) => [t.name, pointsIn(t, c.talents ?? {})] as const).filter(([, n]) => n > 0);
  return parts.map(([n, p]) => `${n} ${p}`).join(" / ");
}

export { findTalent };
