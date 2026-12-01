"""Export compact CSVs for the balance dashboard into reports/sim/csv/."""
import csv, json, pathlib, statistics
import engine

R = pathlib.Path(__file__).resolve().parents[2] / "reports" / "sim"
O = R / "csv"; O.mkdir(exist_ok=True)
res = json.loads((R / "results.json").read_text())
rows, options = res["results"], res["options"]
side = lambda name: "5e" if name.startswith("5e") else "Azeroth"

with open(O / "solo.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["class", "ruleset", "level", "win_rate", "damage_per_turn", "healing_per_turn"])
    for r in rows:
        if r["option"] == "lvl_normal" and r["format"] == "1v1":
            pc = next(iter(r["per_pc"].values()))
            w.writerow([r["party"].replace("Az ", ""), side(r["party"]), r["level"], round(r["cum_win"][0], 3), pc["dpt"], pc["hpt"]])

with open(O / "scaling.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["option", "scaling", "format", "party", "ruleset", "level", "day_success", "deaths_per_day"])
    for r in rows:
        if r["format"] in ("3v3", "4v4", "5v5"):
            w.writerow([r["option"], options[r["option"]], r["format"], r["party"], side(r["party"]), r["level"],
                        round(r["day_success"], 3), r["deaths_per_day"]])

pulls = json.loads((R / "pulls.json").read_text())
with open(O / "pulls.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["level", "party_size", "party", "grade", "per_pull", "ruleset", "day_success", "deaths_per_day", "rounds"])
    for p in pulls:
        w.writerow([p["L"], int(p["format"][0]), p["party"], p["grade"], p["count"], side(p["party"]), round(p["day"], 3),
                    round(p["deaths"], 3), round(p["rounds"], 2)])

fit = json.loads((R / "fit_levels.json").read_text())
agg = {}
for x in fit:
    agg.setdefault((x["L"], x["s"], x["kind"], side(x["party"])), []).append(x["value"])
with open(O / "fit.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["level", "factor", "test", "ruleset", "success"])
    for (L, s, kind, sd), v in sorted(agg.items()):
        w.writerow([L, s, "Solo vs 1 Normal" if kind == "1v1" else "5 vs 3 Elites, full day", sd, round(statistics.mean(v), 3)])

with open(O / "monster_table.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(["level", "grade", "hp", "ac", "attack_bonus", "attacks", "damage_per_attack", "save_bonus", "save_dc", "tested"])
    for L in range(1, 21):
        for g in ("normal", "elite", "rare"):
            st = engine.level_stats(L, g)
            w.writerow([L, {"normal": "Normal", "elite": "Elite", "rare": "Rare elite"}[g], round(st["hp"]), st["ac"], st["atk"],
                        st["attacks"], round(st["dpr"] / st["attacks"], 1), st["save"], st["dc"], "yes" if L in (1, 3, 5) else "extrapolated"])
for p in sorted(O.iterdir()):
    print(p.name, p.stat().st_size)
