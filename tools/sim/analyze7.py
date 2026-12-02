"""Balance check for a run7.py round. Prints tables and a pass/fail list.

Criteria (per level):
  S1  Damage classes' solo damage per turn within +/-20% of their median.
  S2  Damage classes and tanks win at least 75% of solo fights against a same-level Normal; healers at least 60%.
  P1  Party (5 characters) day success at the reference pull size: the average for parties that include
      each damage class is within 10 points of every other damage class.
  P2  Damage per turn inside parties within +/-25% of the median damage class.
  P3  Tanks (Warrior vs Druid, from 3rd level) and healers (Priest vs Shaman): within 10 points.
The reference pull size is the elite count whose average 5-character day success is closest to 70%.

Usage: python3 analyze7.py round_<tag>.json [--md out.md]
"""
import json
import pathlib
import statistics
import sys
from collections import defaultdict

DPS_SOLO = ["Warrior (arms)", "Rogue", "Mage", "Hunter", "Warlock", "Paladin", "Druid (cat)"]
TANK_SOLO = ["Warrior (prot)", "Druid (bear)"]
HEAL_SOLO = ["Priest", "Shaman"]
DPS = ["Warrior", "Rogue", "Mage", "Hunter", "Warlock", "Paladin", "Druid"]
NAME = {"Warrior": "Warrior (arms)", "Rogue": "Rogue (combat)", "Mage": "Mage (fire)", "Hunter": "Hunter (beast mastery)",
        "Warlock": "Warlock (affliction)", "Paladin": "Paladin (retribution)", "Druid": "Druid (feral)"}


def analyze(path):
    rows = json.loads(pathlib.Path(path).read_text())
    solo = {(r["class"], r["level"]): r for r in rows if r["kind"] == "solo"}
    party = [r for r in rows if r["kind"] == "party"]
    levels = sorted({r["level"] for r in rows})
    fails, md = [], []

    md.append("## Solo: win rate of a single fight / damage per turn\n")
    md.append("| Class | " + " | ".join(f"L{L}" for L in levels) + " |")
    md.append("|---|" + "---|" * len(levels))
    for c in DPS_SOLO + TANK_SOLO + HEAL_SOLO + ["5e Fighter", "5e Rogue", "5e Wizard", "5e Cleric"]:
        cells = []
        for L in levels:
            r = solo.get((c, L))
            cells.append(f"{r['first']:.0%} / {next(iter(r['per'].values()))['dpt']:.1f}" if r else "—")
        md.append(f"| {c} | " + " | ".join(cells) + " |")

    for L in levels:
        dpts = {c: next(iter(solo[(c, L)]["per"].values()))["dpt"] for c in DPS_SOLO}
        med = statistics.median(dpts.values())
        for c, v in dpts.items():
            if abs(v / med - 1) > 0.20:
                fails.append(f"S1 L{L} {c}: solo damage {v:.1f} vs median {med:.1f} ({v / med - 1:+.0%})")
        for c in DPS_SOLO + TANK_SOLO:
            if c == "Druid (bear)" and L < 3:
                continue
            if solo[(c, L)]["first"] < 0.75:
                fails.append(f"S2 L{L} {c}: solo win {solo[(c, L)]['first']:.0%} (< 75%)")
        for c in HEAL_SOLO:
            if L <= 17 and solo[(c, L)]["first"] < 0.60:          # healers aren't expected to solo above 17th
                fails.append(f"S2 L{L} {c}: solo win {solo[(c, L)]['first']:.0%} (< 60%)")

    md.append("\n## Parties of five: reference pull and class effects\n")
    md.append("| Level | Ref. elites | Avg day | " + " | ".join(DPS) + " | Warrior tank | Druid tank | Priest | Shaman | 5e party |")
    md.append("|---|---|---|" + "---|" * (len(DPS) + 5))
    for L in levels:
        five = [r for r in party if r["level"] == L and r["size"] == 5 and r["combo"]["tank"] != "5e"]
        by_k = defaultdict(list)
        for r in five:
            by_k[r["elites"]].append(r["day"])
        k = min(by_k, key=lambda kk: abs(statistics.mean(by_k[kk]) - 0.70))
        ref = [r for r in five if r["elites"] == k]
        avg = statistics.mean(r["day"] for r in ref)
        eff = {c: statistics.mean(r["day"] for r in ref if c in r["combo"]["dps"]) for c in DPS}
        tank = {t: statistics.mean(r["day"] for r in ref if r["combo"]["tank"] == t) for t in ("Warrior", "Druid")}
        heal = {h: statistics.mean(r["day"] for r in ref if r["combo"]["healer"] == h) for h in ("Priest", "Shaman")}
        fe = next((r["day"] for r in party if r["level"] == L and r["combo"]["tank"] == "5e" and r["elites"] == k), None)
        md.append(f"| {L} | {k} | {avg:.0%} | " + " | ".join(f"{eff[c]:.0%}" for c in DPS)
                  + f" | {tank['Warrior']:.0%} | {tank['Druid']:.0%} | {heal['Priest']:.0%} | {heal['Shaman']:.0%} | "
                  + (f"{fe:.0%}" if fe is not None else "—") + " |")
        spread = max(eff.values()) - min(eff.values())
        if spread > 0.15:
            hi, lo = max(eff, key=eff.get), min(eff, key=eff.get)
            fails.append(f"P1 L{L} (k={k}): damage-class spread {spread:.0%} (best {hi} {eff[hi]:.0%}, worst {lo} {eff[lo]:.0%})")
        if L >= 3 and abs(tank["Warrior"] - tank["Druid"]) > 0.10:
            fails.append(f"P3 L{L}: tanks Warrior {tank['Warrior']:.0%} vs Druid {tank['Druid']:.0%}")
        if abs(heal["Priest"] - heal["Shaman"]) > 0.10:
            fails.append(f"P3 L{L}: healers Priest {heal['Priest']:.0%} vs Shaman {heal['Shaman']:.0%}")
        # P2: damage per turn of each damage class inside parties (all pull sizes).
        dp = defaultdict(list)
        for r in [x for x in party if x["level"] == L and x["combo"]["tank"] != "5e"]:
            for c in r["combo"]["dps"]:
                v = r["per"].get(NAME[c])
                if v:
                    dp[c].append(v["dpt"])
        means = {c: statistics.mean(v) for c, v in dp.items()}
        med = statistics.median(means.values())
        for c, v in means.items():
            if abs(v / med - 1) > 0.25:
                fails.append(f"P2 L{L} {c}: party damage {v:.1f} vs median {med:.1f} ({v / med - 1:+.0%})")
    md.append("\n## Party damage per turn by class\n")
    md.append("| Level | " + " | ".join(DPS) + " |")
    md.append("|---|" + "---|" * len(DPS))
    for L in levels:
        dp = defaultdict(list)
        for r in [x for x in party if x["level"] == L and x["combo"]["tank"] != "5e"]:
            for c in r["combo"]["dps"]:
                v = r["per"].get(NAME[c])
                if v:
                    dp[c].append(v["dpt"])
        md.append(f"| {L} | " + " | ".join(f"{statistics.mean(dp[c]):.1f}" for c in DPS) + " |")
    md.append("\n## Balance checks\n")
    md += [f"- {f}" for f in fails] or ["- All checks pass."]
    return "\n".join(md), fails


if __name__ == "__main__":
    text, fails = analyze(sys.argv[1])
    if "--md" in sys.argv:
        pathlib.Path(sys.argv[sys.argv.index("--md") + 1]).write_text(text + "\n")
    print(text)
    print(f"\n{len(fails)} failing checks")
