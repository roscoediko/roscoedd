"""Export the rules in chapters/ to JSON for the companion app (app/data/).

The chapters stay the single source of truth: run this after any rules change.

    python3 tools/export_app_data.py          # write app/data/*.json
    python3 tools/export_app_data.py --check  # parse and validate only

What is parsed:
  races.json        races (faction, ability scores, size, speed, languages, traits), Classic restrictions
  backgrounds.json  backgrounds (skills, tool or language, feature, gear)
  rules.json        abilities and their skills, standard array, point-buy costs
  classes/<id>.json core traits, level table, features, abilities (spells and techniques with
                    costs by rank, level learned, action type, Cooldown, per-rest limits, text),
                    talent trees, example builds, tips
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CH = ROOT / "chapters"
OUT = ROOT / "app" / "data"
CLASSES = ["warrior", "rogue", "mage", "priest", "hunter", "warlock", "paladin", "shaman", "druid"]
ABILITIES = ["Strength", "Agility", "Stamina", "Intellect", "Spirit", "Presence"]
ABBR = {"Strength": "str", "Agility": "agi", "Stamina": "sta", "Intellect": "int", "Spirit": "spi", "Presence": "pre"}
ORD = r"(\d+)(?:st|nd|rd|th)"
PROBLEMS = []



COIN = {"c": 1, "copper": 1, "s": 100, "silver": 100, "g": 10000, "gold": 10000}


def coins(text):
    """'1 gold, 50 silver' or '40 copper' -> copper pieces."""
    return sum(int(n) * COIN[u] for n, u in re.findall(r"(\d+)\s*(copper|silver|gold|c|s|g)\b", text))


def parse_kit(text):
    """Starting Equipment: '(A) item, item, and 40 copper. (B) 1 gold, 50 silver' -> two options."""
    m = re.search(r"\(A\)\*\*\s*(.+?)\s*\*\*\(B\)\*\*\s*(.+)$", text)
    if not m:
        return None
    a, b = m.group(1).rstrip("."), m.group(2).rstrip(".")
    parts = [p.strip() for p in re.split(r",\s*(?:and\s+)?", a) if p.strip()]
    items = [p for p in parts if not re.fullmatch(r"\d+\s*(copper|silver|gold)", p)]
    items = [re.sub(r"^(an?|the)\s+", "", i, flags=re.I) for i in items]
    return {"a": {"text": a, "items": [i[0].upper() + i[1:] for i in items], "money": coins(a)},
            "b": {"text": b, "money": coins(b)}}

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def clean(md):
    """Keep Markdown emphasis (the app renders it) but trim whitespace."""
    return md.strip()


def sections(text, level):
    """Split Markdown into (heading, body) at the given heading level."""
    pat = re.compile(rf"^{'#' * level} (.+)$", re.M)
    marks = list(pat.finditer(text))
    out = []
    for i, m in enumerate(marks):
        end = marks[i + 1].start() if i + 1 < len(marks) else len(text)
        out.append((m.group(1).strip(), text[m.end():end]))
    return out


def table_rows(block):
    rows = []
    for line in block.splitlines():
        if line.startswith("|") and not line.startswith("|---"):
            rows.append([c.strip() for c in line.strip().strip("|").split("|")])
    return rows


def first_table(block):
    lines, started = [], False
    for line in block.splitlines():
        if line.startswith("|"):
            started = True
            lines.append(line)
        elif started:
            break
    return table_rows("\n".join(lines))


def kv_table(block):
    return {re.sub(r"\*", "", r[0]).strip(): r[1] for r in first_table(block) if len(r) >= 2 and r[0]}


# --------------------------------------------------------------------------- rules
def export_rules():
    text = (CH / "02-core-rules.md").read_text()
    sec = dict(sections(text, 2))["Ability Scores"]
    abilities = []
    for row in first_table(sec)[1:]:
        name = re.sub(r"\*", "", row[0]).strip()
        skills = [s.strip() for s in row[3].split(",") if s.strip() and s.strip() != "—"]
        abilities.append({"id": ABBR[name], "name": name, "dnd": row[1], "measures": row[2], "skills": skills})
    return {
        "abilities": abilities,
        "standardArray": [15, 14, 13, 12, 10, 8],
        "pointBuy": {"budget": 27, "min": 8, "max": 15, "cost": {"8": 0, "9": 1, "10": 2, "11": 3, "12": 4, "13": 5, "14": 7, "15": 9}},
        "proficiencyBonus": {str(l): 2 + (l - 1) // 4 for l in range(1, 21)},
    }


# --------------------------------------------------------------------------- races
def export_races():
    text = (CH / "03-races.md").read_text()
    races = []
    for faction_title, fbody in sections(text, 1):
        if not faction_title.startswith("The "):
            continue
        for name, body in sections(fbody, 2):
            info = kv_table(body)
            meta = re.search(r"^\*(Faction: .+?)\*$", body, re.M)
            intro = body.split("| |")[0]
            intro = "\n".join(l for l in intro.splitlines() if l.strip() and not l.startswith("*Faction")).strip()
            traits = [{"name": m.group(1).strip(), "text": clean(m.group(2))}
                      for m in re.finditer(r"^\*\*(.+?)\.\*\* (.+)$", body, re.M)]
            scores = info.get("Ability Scores", "")
            fixed = {ABBR[a]: int(v) for a, v in re.findall(r"(Strength|Agility|Stamina|Intellect|Spirit|Presence) \+(\d)", scores)}
            races.append({
                # The free peoples (goblins, the Skyborne) choose their side when the hero is made.
                "id": slug(name.split("(")[0]), "name": name, "faction": "Either" if faction_title == "The Free Peoples" else faction_title.replace("The ", ""),
                "meta": meta.group(1) if meta else "", "intro": intro,
                "abilityScores": {"text": scores, "default": fixed, "flexible": True},
                "size": info.get("Size"), "speed": info.get("Speed"), "languages": info.get("Languages"),
                "traits": traits,
            })
    restr = {}
    rows = first_table(dict(sections(text, 2))["Classic Restrictions (optional)"])
    head = rows[0]
    cls_cols = {"War": "warrior", "Pal": "paladin", "Hun": "hunter", "Rog": "rogue", "Pri": "priest",
                "Sha": "shaman", "Mag": "mage", "Wlk": "warlock", "Dru": "druid"}
    for r in rows[1:]:
        restr[slug(r[0])] = [cls_cols[h] for h, c in zip(head[2:], r[2:]) if "✔" in c]
    for r in races:
        if not r["traits"]:
            PROBLEMS.append(f"race {r['name']}: no traits parsed")
    return {"races": races, "classicRestrictions": restr}


# --------------------------------------------------------------------------- backgrounds
RANKS = ["Apprentice", "Journeyman", "Expert", "Artisan"]


def export_professions(text):
    """Chapter 5, Part 2: each profession's ability, kind, perks and recipe table."""
    part2 = text.split("# Part 2", 1)[1]
    tools = {r[0]: (r[1], r[2]) for r in table_rows(part2.split("### Profession Checks", 1)[1].split("**Tier DCs**")[0]) if len(r) == 3 and r[0] != "Profession"}
    secondary = part2.split("## The Secondary Professions", 1)[1]
    out = []
    for head, body in sections(part2, 3):
        m = re.match(r"(.+?) \*\((\w+) · (.+?)\)\*", head)
        if not m:
            continue
        name, ability, uses = m.group(1).strip(), m.group(2), m.group(3)
        kind = "secondary" if body in secondary else "gathering" if "gathering" in uses else "crafting"
        perks = []
        pm = re.search(r"\*\*Perks\.\*\*(.+)", body)
        if pm:
            for rank, txt in re.findall(r"\*(Apprentice|Journeyman|Expert|Artisan):\* (.+?)(?= \*(?:Apprentice|Journeyman|Expert|Artisan):\*|$)", pm.group(1).strip()):
                perks.append({"rank": RANKS.index(rank) + 1, "text": txt.strip()})
        recipes = []
        rows, header = [], []
        rest = body
        while "\n|" in rest:  # the recipe table is the one headed Recipe / Enchantment / Bandage
            rest = rest[rest.find("\n|") + 1:]
            t = first_table(rest)
            rest = rest[sum(len(x) for x in rest.splitlines()[:len(t) + 1]):]
            if t and t[0][0].lower() in ("recipe", "enchantment", "bandage"):
                rows, header = t, [h.lower() for h in t[0]]
                break
        if header and header[0] in ("recipe", "enchantment", "bandage"):
            ycol = next((i for i, h in enumerate(header) if h == "yield"), None)
            mcol = next(i for i, h in enumerate(header) if h.startswith("materials"))
            for r in rows[1:]:
                rname = r[0].strip()
                rank_text = r[1]
                star = "★" in rname or "★" in rank_text
                rk = next((RANKS.index(w) + 1 for w in re.findall(r"Apprentice|Journeyman|Expert|Artisan", rank_text + " " + rname)), 1)
                spec = re.search(r"\(([A-Z][a-z]+)\)", rank_text)
                mats = r[mcol]
                yld = int(r[ycol]) if ycol is not None and r[ycol].strip().isdigit() else None
                mult = re.search(r"\(×(\d+)", rname)
                if yld is None:
                    yld = int(mult.group(1)) if mult else 2 if "makes 2" in header[mcol] else 1
                effect = r[-1].strip()
                recipes.append({
                    "id": slug(re.sub(r"[★⚙]", "", rname)), "name": re.sub(r"\s*\(×\d+[^)]*\)", "", rname.replace("★", "").replace("⚙", "")).strip(),
                    "rank": rk, "star": star, "device": "⚙" in rname, "spec": spec.group(1) if spec else None,
                    "materials": mats.strip(), "yield": yld, "effect": effect,
                    "bySize": "by size" in mats,
                })
        tool = tools.get(name, ("", ""))
        out.append({"id": slug(name), "name": name, "ability": ability.lower()[:3] if ability != "Agility" else "agi",
                    "uses": uses, "kind": kind, "tool": tool[1], "perks": perks, "recipes": recipes,
                    "text": body.split("**Perks.**")[0].split("| ")[0].strip().split("\n\n")[0]})
    if len(out) != 12 or sum(len(p["recipes"]) for p in out) < 80:
        PROBLEMS.append(f"professions: {len(out)} professions, {sum(len(p['recipes']) for p in out)} recipes")
    return out


def export_backgrounds():
    text = (CH / "05-backgrounds-professions.md").read_text()
    part1 = text.split("# Part 2")[0]
    rows = {r[0]: r for r in first_table(part1.split("| Background |", 1)[1].join(["| Background |", ""]) if False else "")}
    table = [r for r in table_rows(part1) if len(r) == 4 and r[0] != "Background"]
    out = []
    races = {r["name"].split(" (")[0]: r["id"] for r in export_races()["races"]}
    entries = [(n, b) for n, b in sections(part1, 3) if not n.endswith(" Backgrounds")] + sections(part1, 4)
    for name, body in entries:
        row = next((r for r in table if r[0] == name), None)
        feat = re.search(r"\*\*Feature: (.+?)\.\*\* (.+)", body)
        gear = re.search(r"\*\*Gear:\*\* (.+)", body)
        desc = body.strip().splitlines()[0] if body.strip() else ""
        if not row:
            PROBLEMS.append(f"background {name}: not in the table")
        out.append({
            "id": slug(name), "name": name, "description": desc,
            "skills": [s.strip() for s in row[1].split(",")] if row else [],
            "toolOrLanguage": row[2] if row else "", "faction": row[3] if row else "",
            # Racial backgrounds (Chapter 5): the table's last column names the race.
            **({"race": races[row[3]]} if row and row[3] in races else {}),
            "feature": {"name": feat.group(1), "text": feat.group(2)} if feat else None,
            "gear": gear.group(1) if gear else "",
        })
    return {"backgrounds": out, "professions": export_professions(text)}


# --------------------------------------------------------------------------- items
# SRD 5.2 weapons (CC-BY 4.0): name, category, damage, properties, mastery, price in gp (Chapter 6: gp becomes silver).
SRD_WEAPONS = [
    ("Club", "Simple melee", "1d4 bludgeoning", "Light", "Slow", "1 sp"),
    ("Dagger", "Simple melee", "1d4 piercing", "Finesse, Light, Thrown (20/60)", "Nick", "2 gp"),
    ("Greatclub", "Simple melee", "1d8 bludgeoning", "Two-Handed", "Push", "2 sp"),
    ("Handaxe", "Simple melee", "1d6 slashing", "Light, Thrown (20/60)", "Vex", "5 gp"),
    ("Javelin", "Simple melee", "1d6 piercing", "Thrown (30/120)", "Slow", "5 sp"),
    ("Light hammer", "Simple melee", "1d4 bludgeoning", "Light, Thrown (20/60)", "Nick", "2 gp"),
    ("Mace", "Simple melee", "1d6 bludgeoning", "", "Sap", "5 gp"),
    ("Quarterstaff", "Simple melee", "1d6 bludgeoning", "Versatile (1d8)", "Topple", "2 sp"),
    ("Sickle", "Simple melee", "1d4 slashing", "Light", "Nick", "1 gp"),
    ("Spear", "Simple melee", "1d6 piercing", "Thrown (20/60), Versatile (1d8)", "Sap", "1 gp"),
    ("Dart", "Simple ranged", "1d4 piercing", "Finesse, Thrown (20/60)", "Vex", "5 cp"),
    ("Light crossbow", "Simple ranged", "1d8 piercing", "Ammunition (80/320), Loading, Two-Handed", "Slow", "25 gp"),
    ("Shortbow", "Simple ranged", "1d6 piercing", "Ammunition (80/320), Two-Handed", "Vex", "25 gp"),
    ("Sling", "Simple ranged", "1d4 bludgeoning", "Ammunition (30/120)", "Slow", "1 sp"),
    ("Battleaxe", "Martial melee", "1d8 slashing", "Versatile (1d10)", "Topple", "10 gp"),
    ("Flail", "Martial melee", "1d8 bludgeoning", "", "Sap", "10 gp"),
    ("Glaive", "Martial melee", "1d10 slashing", "Heavy, Reach, Two-Handed", "Graze", "20 gp"),
    ("Greataxe", "Martial melee", "1d12 slashing", "Heavy, Two-Handed", "Cleave", "30 gp"),
    ("Greatsword", "Martial melee", "2d6 slashing", "Heavy, Two-Handed", "Graze", "50 gp"),
    ("Halberd", "Martial melee", "1d10 slashing", "Heavy, Reach, Two-Handed", "Cleave", "20 gp"),
    ("Lance", "Martial melee", "1d10 piercing", "Heavy, Reach, Two-Handed (unless mounted)", "Topple", "10 gp"),
    ("Longsword", "Martial melee", "1d8 slashing", "Versatile (1d10)", "Sap", "15 gp"),
    ("Maul", "Martial melee", "2d6 bludgeoning", "Heavy, Two-Handed", "Topple", "10 gp"),
    ("Morningstar", "Martial melee", "1d8 piercing", "", "Sap", "15 gp"),
    ("Pike", "Martial melee", "1d10 piercing", "Heavy, Reach, Two-Handed", "Push", "5 gp"),
    ("Rapier", "Martial melee", "1d8 piercing", "Finesse", "Vex", "25 gp"),
    ("Scimitar", "Martial melee", "1d6 slashing", "Finesse, Light", "Nick", "25 gp"),
    ("Shortsword", "Martial melee", "1d6 piercing", "Finesse, Light", "Vex", "10 gp"),
    ("Trident", "Martial melee", "1d8 piercing", "Thrown (20/60), Versatile (1d10)", "Topple", "5 gp"),
    ("Warhammer", "Martial melee", "1d8 bludgeoning", "Versatile (1d10)", "Push", "15 gp"),
    ("War pick", "Martial melee", "1d8 piercing", "Versatile (1d10)", "Sap", "5 gp"),
    ("Whip", "Martial melee", "1d4 slashing", "Finesse, Reach", "Slow", "2 gp"),
    ("Hand crossbow", "Martial ranged", "1d6 piercing", "Ammunition (30/120), Light, Loading", "Vex", "75 gp"),
    ("Heavy crossbow", "Martial ranged", "1d10 piercing", "Ammunition (100/400), Heavy, Loading, Two-Handed", "Push", "50 gp"),
    ("Longbow", "Martial ranged", "1d8 piercing", "Ammunition (150/600), Heavy, Two-Handed", "Slow", "50 gp"),
]


def azeroth_price(srd):
    n, unit = srd.split()
    return f"{n}{ {'gp': 's', 'sp': 'c', 'cp': 'c'}[unit] }" if unit != "cp" else f"{n}c"


def export_items():
    text = (CH / "06-equipment.md").read_text()
    weapons = [{"id": slug(n), "name": n, "category": c, "damage": d, "properties": [p.strip() for p in pr.split(",") if p.strip()],
                "mastery": m, "price": azeroth_price(pc), "source": "SRD 5.2"} for n, c, d, pr, m, pc in SRD_WEAPONS]
    new = text.split("### New Weapons", 1)[1]
    for r in first_table(new)[1:]:
        weapons.append({"id": slug(r[0].split(" (")[0]), "name": r[0], "category": r[1], "damage": r[2],
                        "properties": [p.strip() for p in re.split(r",(?![^(]*\))", r[3]) if p.strip()],
                        "mastery": r[4], "price": r[5], "source": "Chapter 6"})
    armor = []
    arm = text.split("| Armor | Type | AC |", 1)[1]
    group = None
    for r in table_rows("| Armor | Type | AC |" + arm.split("\n\n")[0])[1:]:
        if r[0].startswith("**"):
            group = re.sub(r"\*", "", r[0]).split(" (")[0]
            continue
        acm = re.match(r"(\d+)( \+ Agi)?(?: \(max (\d)\))?", r[2])
        if r[1] == "Shield":
            armor.append({"id": "shield", "name": r[0], "type": "Shield", "acBonus": int(r[2].strip("+")), "price": r[5]})
            continue
        armor.append({"id": slug(r[0]), "name": r[0], "type": r[1], "group": group, "baseAc": int(acm.group(1)),
                      "addAgi": bool(acm.group(2)), "agiMax": int(acm.group(3)) if acm.group(3) else None,
                      "strength": None if r[3] == "—" else int(r[3]), "stealthDisadvantage": r[4] == "Disadvantage", "price": r[5]})
    wands = []
    wsec = text.split("| Wand | Quality |", 1)[1]
    for r in table_rows("| Wand | Quality |" + wsec.split("\n\n")[0])[1:]:
        wands.append({"id": slug(r[0]), "name": r[0], "quality": r[1], "damage": r[2], "range": r[3], "price": r[4]})
    potions = []
    psec = text.split("| Potion | Level |", 1)[1]
    for r in table_rows("| Potion | Level |" + psec.split("\n\n")[0])[1:]:
        potions.append({"id": slug(r[0]), "name": r[0], "level": int(re.match(ORD, r[1]).group(1)),
                        "healing": r[2], "mana": r[3], "price": r[4]})
    quality = []
    for r in first_table(text)[1:]:
        quality.append({"name": re.sub(r"\*", "", r[0]), "color": r[1], "level": r[2], "effect": r[3]})
    # Food and drink (Chapter 6): each example is an item of its tier.
    food, drink = [], []
    fsec = text.split("## Food and Drink", 1)[1]
    for r in first_table(fsec)[1:]:
        tier = {"I": 1, "II": 2, "III": 3}[r[0].strip()]
        fprice, dprice = [x.strip() for x in r[4].split("/")]
        for n in [x.strip() for x in r[1].split(",")]:
            food.append({"id": slug(n), "name": n[0].upper() + n[1:], "tier": tier, "extraHp": r[2].lstrip("+"), "price": fprice})
        for n in [x.strip() for x in r[3].split(",")]:
            drink.append({"id": slug(n), "name": n[0].upper() + n[1:], "tier": tier, "price": dprice})
    # Cooked food (Chapter 5, Cooking): counts as food of its tier and gives Well Fed.
    cooked = []
    prof = (CH / "05-backgrounds-professions.md").read_text()
    csec = prof.split("### Cooking", 1)[1].split("\n### ", 1)[0]
    rank_tier = {"Apprentice": 1, "Journeyman": 2, "Expert": 3, "Artisan": 3}
    for r in first_table(csec)[1:]:
        names = [x.strip() for x in r[0].split(",")]
        effect = r[3].strip()
        alts = re.findall(r"([^()]+?)\s*\(([^)]+)\)", effect)
        for n in names:
            eff = effect
            for e, who in alts:  # "+1 to attack rolls (Grilled Squid) or +6 temporary hit points (Omelet)"
                if who.split()[-1].lower() in n.lower():
                    eff = re.sub(r"^[,\s]*(or\s+)?", "", e.strip())
            cooked.append({"id": slug(n), "name": n, "tier": rank_tier.get(r[1].split()[0], 1), "wellFed": eff[0].upper() + eff[1:]})
    # Bandages (Chapter 5, First Aid).
    bandages = []
    bsec = prof.split("### First Aid", 1)[1]
    for r in first_table(bsec)[1:]:
        names = [x.strip() for x in r[0].split("/")]
        heals = [x.strip() for x in r[3].split("/")]
        if not re.search(r"\d+d\d+", r[3]):
            continue  # anti-venoms: no healing
        for i, n in enumerate(names):
            bandages.append({"id": slug(n + " bandage"), "name": f"{n} bandage", "heals": heals[min(i, len(heals) - 1)]})
    # Ammunition (Chapter 6): arrows and bullets by tier, sold per 20.
    ammo = []
    asec = text.split("## Ammunition", 1)[1]
    for r in first_table(asec)[1:]:
        tier = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5}[r[0].strip()]
        bonus = int(r[3].replace("+", ""))
        lvl = int(re.match(r"(\d+)", r[4]).group(1))
        price = re.match(r"([\dgsc ]+)", r[5]).group(1).strip()
        for kind, nm in (("arrow", r[1]), ("bullet", r[2])):
            ammo.append({"id": slug(nm), "name": nm[0].upper() + nm[1:], "kind": kind, "tier": tier, "bonus": bonus, "level": lvl, "pricePer20": price})
    # Bags (Chapter 6, Bags and Inventory): general bags, special bags, quivers and ammo pouches.
    bags = []
    bsec = text.split("## Bags and Inventory", 1)[1].split("\n## ", 1)[0]
    for r in first_table(bsec)[1:]:
        nm = r[0].strip()
        note = re.search(r"\(([^)]+)\)", nm)
        nm = re.sub(r"\s*\([^)]*\)", "", nm).strip()
        drop = bool(note and "drop" in note.group(1).lower())
        bags.append({"id": slug(nm), "name": nm[0].upper() + nm[1:], "slots": int(r[1]), "price": None if drop else r[2].strip(),
                     "source": note.group(1) if note else "Shop"})
    special = re.search(r"\*\*Special bags\*\*(.+)", bsec).group(1)
    m = re.search(r"\*\*soul pouch\*\* \(warlock, (\d+) Soul Shards, (\w+); a felcloth bag holds (\d+)\)", special)
    bags.append({"id": "soul-pouch", "name": "Soul pouch", "slots": int(m.group(1)), "price": m.group(2), "holds": "soul", "source": "Shop"})
    bags.append({"id": "felcloth-bag", "name": "Felcloth bag", "slots": int(m.group(3)), "price": None, "holds": "soul", "source": "Tailoring"})
    for kind in ("herb", "enchanting"):
        m = re.search(rf"\*\*{kind} pouch\*\* \((?:[A-Z][a-z]+, )?(\d+) slots, (\w+)\)", special)
        bags.append({"id": f"{kind}-pouch", "name": f"{kind.capitalize()} pouch", "slots": int(m.group(1)), "price": m.group(2), "holds": kind, "source": "Shop"})
    qsec = text.split("**Quivers and ammo pouches**", 1)[1]
    for r in first_table(qsec)[1:]:
        stacks = int(re.match(r"(\d+) stacks", r[1]).group(1))
        for nm, holds in zip([x.strip() for x in r[0].split("/")], ("arrow", "bullet")):
            bags.append({"id": slug(nm), "name": nm[0].upper() + nm[1:], "slots": stacks, "price": r[2].strip(), "holds": holds, "source": "Shop"})
    # Light sources (Chapter 6): bright and dim radius in feet.
    lights = []
    lsec = text.split("## Light Sources", 1)[1].split("\n## ", 1)[0]
    for r in first_table(lsec)[1:]:
        ft = lambda v: int(re.match(r"(\d+)", v).group(1)) if re.match(r"\d", v.strip()) else 0
        lights.append({"id": slug(r[0]), "name": r[0].strip(), "bright": ft(r[1]), "dim": ft(r[2]), "burns": r[3].strip(), "price": r[4].strip()})
    if len(lights) < 3 or not any(l["id"] == "torch" and l["bright"] == 20 and l["dim"] == 20 for l in lights):
        PROBLEMS.append(f"lights: {lights}")
    # Crafted bags named in Chapter 5 recipes but not in the table above.
    bags.append({"id": "mooncloth-bag", "name": "Mooncloth bag", "slots": 16, "price": None, "source": "Tailoring (★)"})
    if len(bags) < 14:
        PROBLEMS.append(f"bags: {len(bags)}")
    if len(armor) < 10 or len(weapons) < 30 or not potions or not wands or len(food) < 9 or len(cooked) < 8 or len(ammo) < 10:
        PROBLEMS.append(f"items: armor {len(armor)}, weapons {len(weapons)}, wands {len(wands)}, potions {len(potions)}, food {len(food)}, cooked {len(cooked)}")
    return {"weapons": weapons, "armor": armor, "wands": wands, "potions": potions, "quality": quality,
            "food": food, "drink": drink, "cooked": cooked, "bandages": bandages, "ammo": ammo, "bags": bags, "lights": lights}


# --------------------------------------------------------------------------- classes
COST = re.compile(r"(\d+)\+? (Rage|Energy|Mana)\b")
SPELL_MANA = re.compile(r"Mana (\d+(?: / \d+)*)(?: \((.+?)\))?")
ACTIONS = ["Bonus Action", "Reaction", "Slow Cast", "Action", "Channeled"]


def ranks_from_text(text):
    """Dice by rank: first bold dice, then 'Rank II: X. Rank III: Y.' or the compact '*(II X, III Y)*' (druid)."""
    first = re.search(r"\*\*([^*]*\d[^*]*)\*\*", text)
    r2 = re.search(r"Rank II: ([^.*]+)", text)
    r3 = re.search(r"Rank III: ([^.*]+)", text)
    compact = re.search(r"\*\((?:II ([^,)]+))?(?:,\s*)?(?:III ([^)]+))?\)\*", text)
    if compact and not (r2 or r3) and (compact.group(1) or compact.group(2)):
        two, three = compact.group(1), compact.group(2)
    else:
        two, three = r2.group(1) if r2 else None, r3.group(1) if r3 else None
    if not (first or two or three):
        return None
    out = [first.group(1) if first else None, two.strip() if two else None, three.strip() if three else None]
    # A rider after the dice belongs in the text: "1d8, on every ranged hit against it ..." -> "1d8".
    out = [re.sub(r",\s+[a-z].*$", "", v) if v else v for v in out]
    # Per-Combo-Point dice keep their multiplier at every rank: "1d8 per point", "d6s" (Rupture), "1d8" (Ferocious
    # Bite's "(II 1d8, III 1d10 per point)") all mean that die per Combo Point.
    if out[0] and out[0].endswith("per Combo Point"):
        out = [out[0]] + [re.sub(r"^(\d*)d(\d+).*$", lambda m: f"{m.group(1) or 1}d{m.group(2)} per Combo Point", v) if v else v for v in out[1:]]
    return out


def per_rest(text, meta=""):
    if "Desperate Measure" in meta:
        return "long"
    if re.search(r"can't (?:use|cast|do) (?:it|this|so) again until you finish a short or long rest", text):
        return "short"
    if re.search(r"can't (?:use|cast|do) (?:it|this|so) again until you finish a long rest", text):
        return "long"
    if "Desperate Measure" in text:
        return "long"
    return None


def parse_abilities(text, resource):
    out = []
    lines = text.splitlines()
    for i, line in enumerate(lines):
        tech = re.match(r"^\*\*(.+?)\*\* \*\((.+?)\)\.?\*\.? ?(.*)$", line)
        spell = re.match(r"^\*\*(.+?)\*\* · \*(.+?)\*\s*$", line)
        if not (tech or spell):
            continue
        name = (tech or spell).group(1)
        meta = [p.strip() for p in (tech or spell).group(2).split("·")]
        body = [tech.group(3)] if tech and tech.group(3) else []
        j = i + 1
        while j < len(lines) and lines[j].strip() and not lines[j].startswith(("**", "#", "|")):
            body.append(lines[j])
            j += 1
        if spell and not body and j < len(lines):
            pass
        desc = clean("\n".join(body))
        entry = {"id": slug(name), "name": name, "kind": "spell" if spell else "technique", "meta": meta, "text": desc}
        joined = " · ".join(meta)
        entry["action"] = next((a for a in ACTIONS if a in joined), None)
        if spell:
            entry["school"] = meta[0]
            entry["range"] = meta[2] if len(meta) > 2 else None
            m = SPELL_MANA.search(joined)
            if m:
                amounts = [int(x) for x in re.findall(r"\d+", m.group(1))]
                note = m.group(2) or ""
                if "Rank II and III only" in note:
                    amounts = [None] + amounts
                elif "Rank III only" in note or "Rank III" == note:
                    amounts = [None, None] + amounts
                entry["cost"] = {"resource": "mana", "byRank": amounts, "perRound": "per round" in joined}
            elif "Mana 0" in joined:
                entry["cost"] = {"resource": "mana", "byRank": [0]}
        else:
            entry["type"] = meta[0]
            ranked = re.search(r"((?:\d+\s*/\s*)+\d+)\s*(Rage|Energy|Mana)", joined)  # "2 / 3 / 4 Mana" (Hunter)
            m = COST.search(joined)
            if ranked:
                entry["cost"] = {"resource": ranked.group(2).lower(), "byRank": [int(x) for x in re.findall(r"\d+", ranked.group(1))], "more": False}
                if "Rank II and III only" in joined:
                    entry["cost"]["byRank"] = [None] + entry["cost"]["byRank"]
            elif m:
                entry["cost"] = {"resource": m.group(2).lower(), "byRank": [int(m.group(1))], "more": "+" in joined.split(m.group(2))[0][-3:]}
        entry["cooldown"] = "Cooldown" in meta
        entry["perRest"] = per_rest(desc, joined)
        if "Desperate Measure" in joined:
            entry["sharedLimit"] = "desperate-measures"
        r = ranks_from_text(desc)
        if r:
            r = [re.sub(r"[;)].*$", "", v).strip() if isinstance(v, str) else v for v in r]  # "6d6; Rank III: 9d6)" -> "6d6"
            first_rank = next((k for k, v in enumerate(entry.get("cost", {}).get("byRank", [0])) if v is not None), 0)
            if first_rank:                                        # spells learned at Rank II or III
                r = [None] * first_rank + [r[0]] + r[first_rank + 1:] if first_rank == 1 else [None, None, r[0]]
            entry["ranks"] = r
        out.append(entry)
    return out


def learned(text):
    """Map ability name -> level from 'Level | ... Learned' tables (and stance notes)."""
    levels = {}
    for block in re.split(r"\n(?=\| Level \|)", text):
        if not re.match(r"\| Level \| (?:Techniques|Spells)", block):
            continue
        for row in first_table(block)[1:]:
            m = re.match(ORD, row[0])
            if not m:
                continue
            cell = re.sub(r"\*\((.*?)\)\*", r", \1", row[1])
            for name in re.split(r",| and ", cell):
                name = name.strip().strip("*").strip()
                if name and name != "—":
                    levels.setdefault(name, int(m.group(1)))
    return levels


def parse_features(text):
    out = []
    sec = dict(sections(text, 2)).get("Class Features", "")
    for head, body in sections(sec, 3):
        m = re.match(r"(.+?) Levels?: (.+)$", head)
        if not m:
            continue
        lvls = [int(x) for x in re.findall(ORD, m.group(1))]
        out.append({"id": slug(m.group(2)), "name": m.group(2), "levels": lvls, "text": clean(body)})
    return sorted(out, key=lambda f: f["levels"][0])


def parse_talents(text):
    sec = dict(sections(text, 2)).get("Talent Trees", "")
    trees = []
    for tree, body in sections(sec, 3):
        blurb = re.search(r"^\*(.+?)\*$", body, re.M)
        tiers = []
        for m in re.finditer(r"\*\*Tier (\d+) \((\d+) points?\)\*\*\n((?:(?!\*\*Tier).)*)", body, re.S):
            tals = []
            for t in re.finditer(r"^- \*\*(.+?) \((\d+) ranks?\)\.\*\* (.+?)(?=^- \*\*|\Z)", m.group(3), re.S | re.M):
                tals.append({"id": slug(t.group(1)), "name": t.group(1), "ranks": int(t.group(2)), "text": clean(t.group(3))})
            tiers.append({"tier": int(m.group(1)), "points": int(m.group(2)), "talents": tals})
        if tiers:
            trees.append({"id": slug(tree), "name": tree, "blurb": blurb.group(1) if blurb else "", "tiers": tiers})
    return trees



def parse_companions(cid, text):
    """Warlock demons and hunter pet types: stat formulas in L (level) and PB, an attack whose dice grow by Rank."""
    out = []
    if cid == "warlock":
        sec = dict(sections(text, 2)).get("Demons", "")
        for name, body in sections(sec, 3):
            lvl = re.search(r"\((\d+)\w\w level\)", name)
            nm = re.sub(r"\s*\*?\(.*$", "", name).strip()
            row = first_table(body)
            stats = dict(zip(row[0], row[1])) if len(row) > 1 else {}
            desc = (re.search(r"^\*([^*]+)\*", body.strip(), re.M) or [None, ""])[1]
            feats, attack = [], None
            for fm in re.finditer(r"^- \*\*(.+?)\.\*\* (.+)$", body, re.M):
                fname, ftext = fm.group(1), fm.group(2).strip()
                dice = re.findall(r"\*\*(\d+d\d+)\*\*", ftext)
                if attack is None and re.search(r"Attack\*?,", ftext) and dice:
                    later = re.findall(r"Rank (?:II|III): (\d+d\d+)", ftext)
                    attack = {"name": fname, "spell": "Spell Attack" in ftext, "ranks": (dice[:1] + later + [later[-1]] * 3)[:3] if later else dice[:1] * 3,
                              "plus": "PB" if "+ PB" in ftext else "", "type": (re.search(r"\+ PB (\w+) damage", ftext) or [None, ""])[1]}
                feats.append({"name": fname, "text": clean(ftext)})
            out.append({"id": slug(nm), "name": nm, "level": int(lvl.group(1)) if lvl else (17 if nm == "Infernal" else 1), "description": desc.strip(),
                        "ac": stats.get("AC", "12"), "hp": stats.get("HP", "10"), "speed": stats.get("Speed", "30 ft"),
                        "attack": attack, "features": feats, "summon": nm != "Infernal"})
    if cid == "hunter":
        pets = dict(sections(text, 2)).get("Pets", "")
        types = {}
        for r in first_table(dict(sections(pets, 3)).get("Pet Stat Blocks", ""))[1:]:
            tname = re.sub(r"\*", "", r[0]).strip()
            dice = re.findall(r"(\d+d\d+)", r[4])
            types[tname] = {"ac": r[1], "hp": r[2], "speed": r[3], "ranks": (dice + [dice[-1]] * 3)[:3]}
        growl = "Your bonus action to command. A creature within 5 feet of your pet must succeed on a Spirit saving throw or be Taunted by it until the end of your next turn."
        for r in first_table(dict(sections(pets, 3)).get("Pet Families", ""))[1:]:
            fam, ptype, diet, special = re.sub(r"\*", "", r[0]).strip(), r[1].strip(), r[2].strip(), clean(r[3])
            t = types.get(ptype)
            if not t:
                continue
            ac = t["ac"] + (" + 2" if re.search(r"\+2 AC", special) else "")
            hp = t["hp"] + (" + L" if re.search(r"\+L hit points", special) else "")
            out.append({"id": slug(fam), "name": fam, "level": 1, "description": f"{ptype} pet. Eats: {diet}.",
                        "ac": ac, "hp": hp, "speed": t["speed"],
                        "attack": {"name": "Bite or Claw", "spell": False, "ranks": t["ranks"], "plus": "½PB", "type": "slashing"},
                        "features": [{"name": "Growl", "text": growl}, {"name": fam, "text": special}], "summon": True})
    return out


def parse_boons(cid, text):
    """Paladin Seals, Auras and Blessings; Shaman Totems and Weapon Imbues (their own tables in the chapter)."""
    groups = {"paladin": [("Seals", "seal"), ("Auras", "aura"), ("Blessings", "blessing")],
              "shaman": [("Totems", "totem"), ("Weapon Imbues", "imbue")]}.get(cid, [])
    secs = dict(sections(text, 2))
    out = []
    for title, kind in groups:
        rows = first_table(secs.get(title, ""))
        if not rows:
            continue
        head = [h.lower() for h in rows[0]]
        col = lambda name: next((i for i, h in enumerate(head) if h.startswith(name)), None)
        for r in rows[1:]:
            name = re.sub(r"\*", "", r[0]).strip()
            lvl = int(re.match(r"(\d+)", r[col("level")]).group(1))
            mana = [int(x) for x in re.findall(r"\d+", r[col("mana")])] if col("mana") is not None else []
            effect_cols = [i for i, h in enumerate(head) if h.startswith(("effect", "while active"))]
            effect = clean(r[effect_cols[0]]) if effect_cols else ""
            judge = clean(r[col("judgement")]) if col("judgement") is not None else None

            def dice(txt):
                if not txt:
                    return None
                first = re.search(r"\*\*\+?(\d+d\d+|\d+)\*\*", txt)
                if not first:
                    return None
                ii = re.search(r"(?<!I)II \+?(\d+d\d+|\d+)", txt)
                iii = re.search(r"III \+?(\d+d\d+|\d+)", txt)
                r1 = first.group(1)
                r2 = ii.group(1) if ii else r1
                return [r1, r2, iii.group(1) if iii else r2]
            entry = {"id": slug(name.replace("the ", "")), "kind": kind, "name": name if kind != "seal" else f"Seal of {name}", "level": lvl,
                     "mana": mana, "effect": effect, "dice": dice(r[effect_cols[0]] if effect_cols else "")}
            if kind == "totem":
                entry["element"] = r[col("element")].strip()
                entry["name"] = f"{name} Totem"
            if kind == "aura":
                entry["name"] = f"{name} Aura"
            if kind == "blessing":
                entry["name"] = f"Blessing of {name}"
            if kind == "imbue":
                entry["name"] = f"{name} Weapon"
            if judge is not None:
                entry["judgement"] = judge
                entry["judgementDice"] = dice(r[col("judgement")])
            out.append(entry)
    return out


def parse_class(cid):
    text = (CH / "04-classes" / f"{cid}.md").read_text()
    name = re.match(r"# (.+)", text).group(1)
    intro = text.split("## Core")[0].split("\n", 1)[1].strip()
    traits = kv_table(dict(sections(text, 2))[f"Core {name} Traits"])
    hp_text = re.search(r"\*\*Hit points\.\*\* (.+)", text)
    level_sec = dict(sections(text, 2))[f"The {name}"]
    rows = first_table(level_sec)
    head = rows[0]
    levels = []
    for r in rows[1:]:
        lv = int(re.match(ORD, r[0]).group(1))
        feats = [f.strip() for f in re.split(r",(?![^(]*\))", r[2]) if f.strip() and f.strip() != "—"]  # not inside "(Bear, Cat)"
        extra = {head[k]: r[k] for k in range(3, len(head))}
        levels.append({"level": lv, "proficiencyBonus": int(r[1]), "features": feats, "columns": extra})
    learn = learned(text)
    abilities = parse_abilities(text, None)
    seen = set()
    uniq = []
    for a in abilities:
        if a["id"] in seen:
            continue
        seen.add(a["id"])
        lvl = learn.get(a["name"])
        if lvl is None:
            for part in re.split(r" / ", a["name"]):
                for k, v in learn.items():
                    if part.strip() == k or part.strip().startswith(k) or k.startswith(part.strip()):
                        lvl = v
                        break
                if lvl:
                    break
        stance = re.match(ORD + " level", a["meta"][0])
        if stance:
            lvl = int(stance.group(1))
        a["level"] = lvl
        uniq.append(a)
    # Priest racial prayers: learned at 4th level, only by the listed races.
    rp = dict(sections(text, 2)).get("Racial Prayers")
    if rp:
        by_prayer = {}
        for r in first_table(rp)[1:]:
            for pr in r[1].split(","):
                by_prayer.setdefault(pr.strip(), []).append(slug(r[0]))
        for a in uniq:
            if a["name"] in by_prayer:
                a["level"], a["races"] = 4, by_prayer[a["name"]]
    talents = parse_talents(text)
    builds = []
    bsec = dict(sections(text, 2)).get("Example Builds", "")
    for r in first_table(bsec)[1:]:
        bname = re.sub(r"\*", "", r[0])
        m = re.search(r"^\*\*" + re.escape(bname) + r"\.\*\* (.+)$", bsec, re.M)
        builds.append({"name": bname, "split": r[1], "picks": r[2], "howItPlays": m.group(1).strip() if m else ""})
    kit = parse_kit(traits.get("Starting Equipment", ""))
    tips = [clean(m.group(1)) for m in re.finditer(r"^- (\*\*.+)$", dict(sections(text, 2)).get(f"Playing a {name}: Quick Tips", ""), re.M)]
    saves = [ABBR[s.strip()] for s in traits.get("Saving Throw Proficiencies", "").split(",") if s.strip() in ABBR]
    skills = traits.get("Skill Proficiencies", "")
    sk = re.match(r"Choose (\d+): (.+)", skills)
    cls = {
        "id": cid, "name": name, "intro": intro, "traits": traits,
        "primaryAbility": ABBR.get(traits.get("Primary Ability", "").split(" ")[0]),
        "hitDie": int(re.search(r"d(\d+)", traits.get("Hit Point Die", "d8")).group(1)),
        "hitPointsText": hp_text.group(1) if hp_text else "",
        "saves": saves,
        "skillChoices": {"count": int(sk.group(1)), "from": [s.strip() for s in sk.group(2).split(",")]} if sk else None,
        "levels": levels, "features": parse_features(text), "abilities": uniq,
        "talentTrees": talents, "builds": builds, "startingKit": kit, "companions": parse_companions(cid, text), "boons": parse_boons(cid, text), "tips": tips,
    }
    # validation
    if len(levels) != 20:
        PROBLEMS.append(f"{cid}: level table has {len(levels)} rows")
    if not cls["abilities"]:
        PROBLEMS.append(f"{cid}: no abilities parsed")
    for a in cls["abilities"]:
        if a["level"] is None and not a["name"].startswith(("Tier", "Improved")):
            PROBLEMS.append(f"{cid}: no learn level for {a['name']}")
    for t in talents:
        if sum(len(x["talents"]) for x in t["tiers"]) < 5:
            PROBLEMS.append(f"{cid}: talent tree {t['name']} has few talents")
    if len(talents) != 3:
        PROBLEMS.append(f"{cid}: {len(talents)} talent trees")
    return cls


def export_bestiary():
    """Chapter 9: the monster table (Normal and Elite by level) and the example monsters."""
    text = (CH / "09-bestiary.md").read_text()
    table = text.split("## The Monster Table", 1)[1]
    num = lambda v: int(v.replace("+", "").strip())
    levels = []
    for r in first_table(table)[1:]:
        n_att, dmg = [int(x) for x in r[4].split("×")]
        levels.append({"level": int(r[0]), "hp": int(r[1]), "ac": int(r[2]), "attack": num(r[3]), "attacks": n_att, "damage": dmg,
                       "saves": num(r[5]), "dc": int(r[6]), "eliteHp": int(r[7]), "eliteAc": int(r[8]), "eliteAttack": num(r[9]),
                       "eliteSaves": num(r[10]), "eliteDc": int(r[11])})
    examples = []
    ex = text.split("### Examples", 1)[1]
    for block in re.split(r"\n(?=\*\*[^*]+\*\* \*\()", "\n" + ex.strip()):
        block = block.strip()
        m = re.match(r"\*\*([^*]+)\*\* \*\(([^)]*)\)\*\s*\n(.+?)\n((?:- .+\n?)*)", block + "\n")
        if not m:
            continue
        name, meta, stats, feats = m.groups()
        lv = re.search(r"level (\d+)", meta)
        grade = "boss" if re.search(r"\bboss\b", meta, re.I) else "rare" if re.search(r"rare elite", meta, re.I) else "elite" if re.search(r"\belite\b", meta, re.I) else "normal"
        ctype = next((t for t in ["Beast", "Humanoid", "Undead", "Demon", "Elemental", "Dragonkin", "Giant", "Mechanical"] if t in meta), "Humanoid")
        st = lambda key: (lambda mm: mm.group(1) if mm else None)(re.search(key + r" \+?(\d+)", stats))
        features, attacks = [], []
        for fm in re.finditer(r"^- \*([^*]+?)\.?\*\s*(.+)$", feats, re.M):
            fname, ftext = fm.group(1).strip(), fm.group(2).strip()
            am = re.match(r"(?:Three|Two)? ?\w* ?(?:per turn: )?\+(\d+) to hit, (\d+d\d+(?: [+-] \d+)?) (\w+)", ftext)
            per = re.match(r"(Three|Two|Four) \w+ per turn: \+(\d+) to hit, (\d+d\d+(?: [+-] \d+)?) (\w+)", ftext)
            if per:
                attacks.append({"name": "Bite", "bonus": int(per.group(2)), "damage": f"{per.group(3)} {per.group(4)}", "count": {"Two": 2, "Three": 3, "Four": 4}[per.group(1)]})
            elif am:
                attacks.append({"name": fname, "bonus": int(am.group(1)), "damage": f"{am.group(2)} {am.group(3)}", "count": 1})
            else:
                features.append({"name": fname, "text": ftext})
        multi = next((f for f in features if f["name"].lower() == "multiattack"), None)
        if multi and attacks:
            nm = re.search(r"(Two|Three|Four)", multi["text"])
            if nm:
                attacks[0]["count"] = {"Two": 2, "Three": 3, "Four": 4}[nm.group(1)]
        examples.append({"name": name.strip(), "meta": meta.strip(), "level": int(lv.group(1)) if lv else 1, "grade": grade, "type": ctype,
                         "hp": int(st("HP") or 0), "ac": int(st("AC") or 10), "saves": int(st("Saves") or 0), "dc": int(st("Save DC")) if st("Save DC") else None,
                         "attacks": attacks, "features": features})
    if len(levels) != 20 or len(examples) < 4:
        PROBLEMS.append(f"bestiary: {len(levels)} levels, {len(examples)} examples")
    return {"levels": levels, "examples": examples}


ROLES = ["brute", "soldier", "skirmisher", "archer", "caster", "healer", "minion", "leader", "rare"]
SPELL_KINDS = ["bolt", "blast", "hex", "heal", "ward"]


def parse_levels(t):
    m = re.match(r"(\d+)\s*[–-]\s*(\d+)", t.strip())
    return [int(m.group(1)), int(m.group(2))] if m else [int(t.strip()), int(t.strip())]


def parse_monster_abilities(cell):
    """'*Pick* (piercing). **Fire Bolt** (bolt, fire). **Side Tunnel.** Once per fight...' -> attack, spells, features."""
    out = {"attack": None, "spells": [], "features": []}
    m = re.match(r"\*([^*]+)\* \(([^)]+)\)\.?\s*", cell)
    if m:
        parts = [p.strip() for p in m.group(2).split(",")]
        out["attack"] = {"name": m.group(1).strip(), "type": parts[0], "ranged": "ranged" in parts[1:]}
        cell = cell[m.end():]
    for sm in re.finditer(r"\*\*([^*]+)\*\* \(((?:%s)[^)]*)\)\.?" % "|".join(SPELL_KINDS), cell):
        parts = [p.strip() for p in sm.group(2).split(",")]
        out["spells"].append({"name": sm.group(1).strip(), "kind": parts[0], "school": parts[1] if len(parts) > 1 else None,
                              "condition": parts[2] if len(parts) > 2 else None})
    cell = re.sub(r"\*\*([^*]+)\*\* \(((?:%s)[^)]*)\)\.?\s*" % "|".join(SPELL_KINDS), "", cell)
    # A feature is "**Name.** text" or "**Name!** text" (Dig Faster!, For the Brotherhood!).
    for fm in re.finditer(r"\*\*([^*]+?)([.!])\*\*\s*(.+?)(?=\s*\*\*[^*]+?[.!]\*\*|$)", cell.strip()):
        out["features"].append({"name": fm.group(1).strip() + ("!" if fm.group(2) == "!" else ""), "text": fm.group(3).strip()})
    return out


def export_monsters():
    """Chapter 10: locations, zones and monster families, for the encounter generator."""
    text = (CH / "10-monsters.md").read_text()
    loc_names = {"Cave & mine": "cave", "Grassland & plains": "grassland", "Farmland & villages": "farmland", "Forest": "forest",
                 "Mountains & hills": "mountains", "Swamp & marsh": "swamp", "Desert": "desert", "Coast & shore": "coast",
                 "Jungle": "jungle", "Snow & tundra": "snow", "Undead lands": "undead", "Ruins": "ruins", "Volcanic": "volcanic",
                 "Corrupted lands": "corrupted"}
    locations = []
    for r in first_table(text.split("## Locations", 1)[1])[1:]:
        nm = re.sub(r"\*", "", r[0]).strip()
        if nm not in loc_names:
            PROBLEMS.append(f"monsters: unknown location {nm}")
            continue
        locations.append({"id": loc_names[nm], "name": nm, "text": r[1].strip()})
    ids = {l["id"] for l in locations}
    zones = []
    for r in first_table(text.split("### Zones and Their Terrain", 1)[1])[1:]:
        locs = [x.strip() for x in r[2].split(",")]
        bad = [x for x in locs if x not in ids]
        if bad:
            PROBLEMS.append(f"monsters: zone {r[0]} has unknown locations {bad}")
        zones.append({"name": r[0].strip(), "levels": parse_levels(r[1]), "locations": [x for x in locs if x in ids],
                      "families": [x.strip() for x in r[3].split(",")] if len(r) > 3 else []})
    families = []
    fam_text = text.split("## The Families", 1)[1]
    for block in re.split(r"\n### ", fam_text)[1:]:
        name = block.split("\n", 1)[0].strip()
        flavor = re.search(r"^\*([^*].+?)\*\s*$", block, re.M)
        head = re.search(r"\*\*Locations:\*\* (.+?) · \*\*Levels:\*\* (\S+) · \*\*Allies:\*\* (.+)", block)
        if not head:
            PROBLEMS.append(f"monsters: {name} has no Locations line")
            continue
        locs = [x.strip() for x in head.group(1).split(",")]
        allies = [] if head.group(3).strip().lower() == "none" else [x.strip() for x in head.group(3).split(",")]
        variants = []
        vm = re.search(r"\*\*Variants:\*\* (.+)", block)
        if vm:
            for v in re.finditer(r"([A-Z][\w' ]+?) \(([^)]+)\)", vm.group(1)):
                fields = [x.strip() for x in re.split(r"[;,]", v.group(2))]
                vl = [x for x in fields if x in ids]
                lv = next((parse_levels(x) for x in fields if re.match(r"\d", x)), None)
                school = next((x for x in fields if x not in ids and not re.match(r"\d", x)), None)
                variants.append({"name": v.group(1).strip(), "locations": vl, "levels": lv, "school": school})
        members = []
        for r in first_table(block)[1:]:
            role = r[1].strip().lower()
            if role not in ROLES:
                PROBLEMS.append(f"monsters: {name}/{r[0]} has unknown role {role}")
            where = [x.strip() for x in r[4].split(",") if x.strip()]
            bad = [x for x in where + locs if x not in ids]
            if bad:
                PROBLEMS.append(f"monsters: {name}/{r[0]} unknown locations {bad}")
            ab = parse_monster_abilities(r[5].strip())
            if not ab["attack"]:
                PROBLEMS.append(f"monsters: {name}/{r[0]} has no attack")
            if role in ("caster", "healer") and not ab["spells"]:
                PROBLEMS.append(f"monsters: {name}/{r[0]} is a {role} without a spell")
            expected = len(re.findall(r"\*\*[^*]+?[.!]\*\*", r[5]))
            if expected != len(ab["features"]):
                PROBLEMS.append(f"monsters: {name}/{r[0]} has {expected} features but {len(ab['features'])} were read")
            members.append({"name": r[0].strip(), "role": role, "levels": parse_levels(r[2]), "type": r[3].strip(),
                            "where": where, **ab})
        hooks = re.search(r"\*\*Hooks:\*\* (.+)", block)
        families.append({"id": slug(name), "name": name, "flavor": flavor.group(1).strip() if flavor else "",
                         "locations": locs, "levels": parse_levels(head.group(2)), "allies": allies, "variants": variants,
                         "members": members, "hooks": [h.strip() for h in hooks.group(1).split(" · ")] if hooks else []})
    names = {f["name"] for f in families}
    for f in families:
        for a in f["allies"]:
            if a not in names:
                PROBLEMS.append(f"monsters: {f['name']} ally {a} is not a family")
    f_ids = {f["name"]: f["id"] for f in families}
    for f in families:
        f["allies"] = [f_ids[a] for a in f["allies"] if a in f_ids]
    for z in zones:
        bad = [x for x in z["families"] if x not in f_ids]
        if bad:
            PROBLEMS.append(f"monsters: zone {z['name']} lists unknown families {bad}")
        z["families"] = [f_ids[x] for x in z["families"] if x in f_ids]
        for loc in z["locations"]:
            if not any(loc in next(f for f in families if f["id"] == fid)["locations"] for fid in z["families"]):
                PROBLEMS.append(f"monsters: zone {z['name']}: no listed family lives in {loc}")
    if len(families) < 20 or len(locations) < 14:
        PROBLEMS.append(f"monsters: {len(families)} families, {len(locations)} locations")
    return {"locations": locations, "zones": zones, "families": families}


def main():
    bestiary = export_bestiary()
    bestiary.update(export_monsters())
    data = {"rules.json": export_rules(), "races.json": export_races(), "backgrounds.json": export_backgrounds(),
            "items.json": export_items(), "bestiary.json": bestiary}
    classes = {cid: parse_class(cid) for cid in CLASSES}
    data["classes/index.json"] = {"classes": [{"id": c["id"], "name": c["name"], "primaryAbility": c["primaryAbility"],
                                               "enabled": True} for c in classes.values()]}
    for cid, c in classes.items():
        data[f"classes/{cid}.json"] = c
    for p in PROBLEMS:
        print("CHECK:", p)
    if "--check" in sys.argv:
        print(f"{len(PROBLEMS)} problems")
        return
    for path, obj in data.items():
        f = OUT / path
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(json.dumps(obj, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {len(data)} files to {OUT.relative_to(ROOT)}; {len(PROBLEMS)} problems")


if __name__ == "__main__":
    main()
