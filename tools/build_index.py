"""Extract each class's abilities into Markdown tables for Chapter 7.

Reads chapters/04-classes/*.md. For every class it collects:
  - the level each ability is learned (from the "Level | ... Learned" tables)
  - the type / time and cost (from "**Name** *(Type · cost · ...)*" technique
    entries or "**Name** · *School · Time · Range · Mana*" spell entries)
Prints Markdown to stdout.
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORDER = ["warrior", "rogue", "hunter", "paladin", "priest", "shaman", "mage", "warlock", "druid"]

def learned_levels(text):
    levels = {}
    for m in re.finditer(r"^\| (\d+)(?:st|nd|rd|th) \| (.+?) \|\s*$", text, re.M):
        lvl = int(m.group(1))
        cell = re.sub(r"\*\(.*?\)\*", "", m.group(2))
        cell = re.sub(r"\(.*?\)", "", cell)
        for name in cell.split(","):
            name = name.strip().strip("*").strip()
            if name and not name.startswith("—") and len(name) < 45:
                levels.setdefault(name, lvl)
    return levels

def entries(text):
    out = []
    # technique style: **Name** *(Type · cost · stances).* Description
    for m in re.finditer(r"^\*\*(.+?)\*\* \*\((.+?)\)\.?\*\.? (.+)$", text, re.M):
        parts = [p.strip() for p in m.group(2).split("·")]
        out.append((m.group(1), parts, m.group(3)))
    # spell style: **Name** · *School · Time · Range · Mana ...*\nDescription
    for m in re.finditer(r"^\*\*(.+?)\*\* · \*(.+?)\*\s*\n(.+)$", text, re.M):
        parts = [p.strip() for p in m.group(2).split("·")]
        out.append((m.group(1), parts, m.group(3)))
    return out

def first_sentence(desc, limit=150):
    """Short summary: keep adding sentences until it says something useful."""
    desc = re.sub(r"\*\*|\*", "", desc)
    sentences = re.split(r"(?<=[.!?])\s", desc)
    out = ""
    for sent in sentences:
        out = (out + " " + sent).strip()
        if len(out) >= 70:
            break
    return out if len(out) <= limit else out[: limit - 1].rsplit(" ", 1)[0] + "…"

def level_for(name, levels):
    if name in levels:
        return levels[name]
    found = []
    for part in re.split(r" / ", name):
        part = part.strip()
        if part in levels:
            found.append(levels[part])
            continue
        for k, v in levels.items():
            if part.startswith(k) or k.startswith(part):
                found.append(v)
                break
    return min(found) if found else None

def table_entries(text):
    """Rows of feature tables (Aspects, Traps, Seals, Auras, Blessings, Totems, Imbues)."""
    out = []
    header = None
    for line in text.splitlines():
        if line.startswith("|---"):
            continue
        if line.startswith("| "):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            if header is None:
                header = cells
                continue
            m = re.match(r"\*\*(.+?)\*\*", cells[0])
            lvl_idx = next((i for i, c in enumerate(cells) if re.fullmatch(r"\d+(st|nd|rd|th)", c)), None)
            kind = header[0]
            if m and lvl_idx is not None and kind in ("Aspect", "Trap", "Seal", "Aura", "Blessing", "Totem", "Imbue"):
                lvl = int(re.match(r"\d+", cells[lvl_idx]).group())
                base = m.group(1)
                name = {
                    "Aspect": f"Aspect of the {base}", "Seal": f"Seal of {base}", "Aura": f"{base} Aura",
                    "Blessing": f"Blessing of {base}", "Totem": f"{base} Totem", "Trap": f"{base} Trap",
                    "Imbue": f"{base} Weapon",
                }[kind]
                if kind == "Seal":
                    meta = f"Seal · Bonus Action · {cells[2]} Mana"
                    desc = f"While active: {cells[3]} Judgement: {cells[4]}"
                else:
                    extra = [c for i, c in enumerate(cells[1:-1], 1) if i != lvl_idx]
                    if extra and kind in ("Totem", "Trap"):
                        extra[-1] = extra[-1] + " Mana"
                    default = {"Aspect": ["Bonus Action", "1 Mana"], "Aura": ["Bonus Action", "0 Mana"],
                               "Blessing": ["Bonus Action", "1 Mana"], "Imbue": ["Bonus Action", "1 Mana"],
                               "Totem": ["Bonus Action"], "Trap": ["Action"]}[kind]
                    meta = " · ".join([kind] + default + extra)
                    desc = cells[-1]
                out.append((name, lvl, meta, desc))
        else:
            header = None
    return out

START, END = "<!-- BEGIN GENERATED INDEX -->", "<!-- END GENERATED INDEX -->"

def render():
    import io, contextlib
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        _print_tables()
    return buf.getvalue()

def main():
    """With --write, replace the generated block in Chapter 7; otherwise print."""
    out = render()
    if "--write" in sys.argv:
        ch = ROOT / "chapters/07-ability-index.md"
        text = ch.read_text()
        a, b = text.index(START) + len(START), text.index(END)
        ch.write_text(text[:a] + "\n" + out + text[b:])
    else:
        print(out)

def _print_tables():
    for cls in ORDER:
        text = (ROOT / "chapters/04-classes" / f"{cls}.md").read_text()
        levels = learned_levels(text)
        rows = []
        seen = set()
        for name, parts, desc in entries(text):
            if name in seen:
                continue
            seen.add(name)
            lvl = level_for(name, levels)
            stance = re.match(r"(\d+)(?:st|nd|rd|th) level", parts[0])
            if stance:
                lvl, parts = int(stance.group(1)), ["Stance"]
            rows.append((lvl if lvl is not None else 99, name, " · ".join(parts), first_sentence(desc)))
        for name, lvl, meta, desc in table_entries(text):
            if name not in seen:
                seen.add(name)
                rows.append((lvl, name, meta, first_sentence(desc)))
        rows = [(4, n, m + " · racial prayer", d) if (cls == "priest" and l == 99) else (l, n, m, d)
                for l, n, m, d in rows]
        rows.sort(key=lambda r: (r[0], r[1]))
        print(f"### {cls.capitalize()}\n")
        print("| Lvl | Ability | Type · Cost | Summary |\n|---|---|---|---|")
        for lvl, name, meta, summ in rows:
            lv = "—" if lvl == 99 else str(lvl)
            print(f"| {lv} | {name} | {meta} | {summ} |")
        print()

if __name__ == "__main__":
    main()
