// The Travel tab: where the party is, flight paths you know (fly from here for a few coppers), your Hearthstone,
// and riding: your mounts, and summoning one (60 or 70 ft; attacking, casting or a hit knocks you off).

import {
  FLIGHT_POINTS, RIDING, canUseFlight, flightCost, flightPoint, formatMoney, mountDef, mountedSpeed, travelOf, type Character,
} from "@azeroth/rules";
import type { Ctx } from "./App";

export function TravelTab({ ctx, c }: { ctx: Ctx; c: Character }) {
  const t = travelOf(c);
  const here = flightPoint(ctx.settings.location);
  const act = (a: Record<string, unknown>) => ctx.act(c.id, a);
  const known = t.flights.map(flightPoint).filter((p): p is NonNullable<typeof p> => !!p);
  const knowsHere = !!here && t.flights.includes(here.id);
  const canHere = !!here && canUseFlight(c, ctx.data, here);
  const dest = here ? known.filter((p) => p.id !== here.id && flightCost(here, p) != null).sort((a, b) => flightCost(here, a)! - flightCost(here, b)!) : [];
  const hearth = flightPoint(t.hearth);
  const mounts = t.mounts.map(mountDef).filter((m): m is NonNullable<typeof m> => !!m);
  const riding = t.riding ? RIDING[t.riding - 1] : undefined;
  const speed = mountedSpeed(c);
  const byContinent = (k: "eastern" | "kalimdor") => known.filter((p) => p.continent === k);
  return (
    <div className="stack travel">
      <section className="card">
        <h3>🗺 Where you are</h3>
        {here ? (
          <p>The party is at <strong>{here.name}</strong> <span className="muted">({here.zone})</span>.</p>
        ) : (
          <p className="muted">Your DM hasn't said which town the party is in. Flights and binding your Hearthstone start from there.</p>
        )}
        {here && !knowsHere && (canHere
          ? <button className="small" onClick={() => act({ type: "discoverFlight" })}>Talk to the flight master here</button>
          : <p className="small muted">The flight master here won't serve your faction.</p>)}
      </section>

      <section className="card">
        <h3>🦅 Flight paths</h3>
        <p className="small muted">Fly between flight masters you've visited, on the same continent: 5c to 1s, by distance. Boats and zeppelins cross the sea (free; ask your DM).</p>
        {here && knowsHere ? (
          dest.length ? (
            <ul className="flight-list">
              {dest.map((p) => {
                const cost = flightCost(here, p)!;
                return (
                  <li key={p.id} className="row between wrap">
                    <span><strong>{p.name}</strong> <span className="muted small">{p.zone}</span></span>
                    <button className="small" disabled={c.money < cost || c.state.inCombat} onClick={() => act({ type: "fly", to: p.id })}>Fly · {formatMoney(cost)}</button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="muted small">You don't know any other flight paths on this continent yet.</p>
        ) : null}
        <details>
          <summary className="small">Flight paths you know ({known.length})</summary>
          {(["eastern", "kalimdor"] as const).map((k) => byContinent(k).length ? (
            <p key={k} className="small"><strong>{k === "eastern" ? "Eastern Kingdoms" : "Kalimdor"}:</strong> {byContinent(k).map((p) => p.name).join(", ")}</p>
          ) : null)}
          <p className="small muted">{FLIGHT_POINTS.filter((p) => canUseFlight(c, ctx.data, p)).length - known.length} more to find.</p>
        </details>
      </section>

      <section className="card">
        <h3>🏠 Hearthstone</h3>
        <p className="small muted">An action and 1 minute (a hit interrupts it): you're back at your inn. Once per long rest.</p>
        <p>{hearth ? <>Bound to the inn at <strong>{hearth.name}</strong>.</> : <span className="muted">Not bound to an inn yet.</span>}{t.hearthUsed ? <span className="tag warn"> cooling down until a long rest</span> : null}</p>
        <div className="row wrap">
          <button className="small primary" disabled={!hearth || !!t.hearthUsed || c.state.inCombat} onClick={() => act({ type: "useHearth" })}>Use Hearthstone</button>
          <button className="small" disabled={!here || here.id === t.hearth} onClick={() => act({ type: "bindHearth" })}>{here ? `Bind it to the inn at ${here.name}` : "Bind it here"}</button>
        </div>
      </section>

      <section className="card">
        <h3>🐺 Riding</h3>
        {riding ? (
          <>
            <p>{riding.name}: mounted speed <strong>{riding.speed} ft</strong>.{speed ? <> You're riding your <strong>{mountDef(c.state.mounted)?.name}</strong> ({speed} ft).</> : null}</p>
            {mounts.length ? (
              <div className="row wrap">
                {c.state.mounted ? <button className="small" onClick={() => act({ type: "dismount" })}>Dismount</button>
                  : mounts.map((m) => <button key={m.id} className="small primary" disabled={!!m.epic && t.riding !== 2} onClick={() => act({ type: "mount", mountId: m.id })}>Ride your {m.name}</button>)}
              </div>
            ) : <p className="muted small">You can ride, but you don't have a mount yet: buy one at a stable.</p>}
            <p className="small muted">Summoning a mount is an action. While mounted you can't attack or cast spells; doing either, or taking damage, knocks you off.</p>
          </>
        ) : (
          <p className="muted small">{c.level >= 14 ? "You're ready to learn Apprentice Riding (20g) at a riding trainer: your DM opens one as a shop." : `You can learn to ride at 14th level (Apprentice Riding, 20g, then a mount for 10g).`}{c.classId === "warlock" || c.classId === "paladin" ? ` As a ${c.classId}, your riding and class mount are free.` : ""}</p>
        )}
      </section>
    </div>
  );
}
