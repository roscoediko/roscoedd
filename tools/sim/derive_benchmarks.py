"""Derive typical monster statistics per challenge rating from SRD 5.2.1 data.

Input: monsters.json from the npm package @adkinn/fifth-edition-srd-mcp@1.4.0
(SRD 5.2.1 data, CC BY 4.0, via Open5e). Pass its path as the first argument.
Output: tools/sim/data/srd_cr_benchmarks.json (medians per CR).

Usage: python3 -I tools/sim/derive_benchmarks.py /path/to/monsters.json
"""
import json, re, statistics, sys, pathlib

WORDS = {"two": 2, "three": 3, "four": 4, "five": 5, "six": 6}

def avg_dice(expr):
    total = 0.0
    for sign, n, d, flat in re.findall(r"([+-]?)\s*(?:(\d+)d(\d+)|(\d+))", expr.replace(" ", "")):
        val = int(n) * (int(d) + 1) / 2 if d else int(flat)
        total += -val if sign == "-" else val
    return total

def monster_dpr(sb):
    actions = sb.get("actions", []) or []
    attacks = [a for a in actions if a.get("attack_bonus") is not None and a.get("damage")]
    if not attacks:
        return None, None
    best = max(attacks, key=lambda a: sum(avg_dice(x["dice"]) for x in a["damage"] if x.get("dice")))
    dmg = sum(avg_dice(x["dice"]) for x in best["damage"] if x.get("dice"))
    count = 1
    for a in actions:
        if a.get("name", "").lower().startswith("multiattack"):
            desc = a.get("description", "").lower()
            nums = [WORDS[w] for w in WORDS if re.search(rf"\b{w}\b", desc)]
            count = max(nums) if nums else 2
    return round(dmg * count, 1), best["attack_bonus"]

def main(path):
    data = json.load(open(path))["monsters"]
    by_cr = {}
    for m in data:
        cr = m.get("cr_numeric")
        if cr is None or cr > 20:
            continue
        dpr, atk = monster_dpr(m.get("stat_block_json", {}))
        if dpr is None:
            continue
        by_cr.setdefault(cr, []).append({"name": m["name"], "ac": m["armor_class"], "hp": m["hp_max"],
                                         "dpr": dpr, "atk": atk, "type": m.get("type")})
    out = {}
    for cr in sorted(by_cr):
        ms = by_cr[cr]
        med = lambda k: statistics.median(x[k] for x in ms)
        out[str(cr)] = {"count": len(ms), "ac": med("ac"), "hp": med("hp"), "attack_bonus": med("atk"),
                        "dpr": med("dpr"), "examples": [x["name"] for x in ms[:6]]}
    dest = pathlib.Path(__file__).parent / "data" / "srd_cr_benchmarks.json"
    dest.write_text(json.dumps({"_source": "Derived from SRD 5.2.1 (CC BY 4.0) via @adkinn/fifth-edition-srd-mcp 1.4.0",
                                "by_cr": out}, indent=1))
    for cr, v in out.items():
        print(f"CR {cr:>5}: n={v['count']:2} AC {v['ac']:4} HP {v['hp']:6} atk +{v['attack_bonus']} DPR {v['dpr']}")

if __name__ == "__main__":
    main(sys.argv[1])
