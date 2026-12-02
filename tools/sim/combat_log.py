"""Run one fight with full logging, for readable combat breakdowns.

    python3 combat_log.py --level 3 --seed 4 --party Warrior,Priest,Rogue,Mage,Hunter --foes elite:4

Uses the same rules, AI and monster table as the balance runs (run7.py, classes7.py, engine.py).
Each line: round, actor, what it did (taken from the code path), target, result.
"""
import argparse
import inspect
import random

import classes7 as C
import engine
import run7
from engine import Battle, Dice, Monster, level_stats

SRC = inspect.getsource(C).split("\n")
CLS_FILE = C.__file__


def label_for(lineno):
    """Best name for the ability at this line: the nearest '# Name' comment above it in the same block."""
    for i in range(lineno - 1, max(0, lineno - 14), -1):
        line = SRC[i]
        if "#" in line and not line.strip().startswith("\"\"\""):
            text = line.split("#", 1)[1].strip()
            if text and text[0].isupper():
                return text.split(":")[0].split("(")[0].strip()
        if line.strip().startswith("def "):
            return line.strip()[4:].split("(")[0]
    return "attack"


LABELS = {}
# (class, text found on the calling line, ability name)
PATTERNS = [
    ("Druid", "extra_dice=self.tal(\"savage_fury\"), extra_die=8", "Swipe"),
    ("Druid", "hit, _ = self.claw_hit(battle, tgt, 8)", "Bash"),
    ("Druid", "extra_dice=(self.tr + self.tal(\"savage_fury\")) if maul", "claw (Maul)"),
    ("Druid", "extra_dice=2 * self.tr", "Shred"),
    ("Druid", "extra_die=4", "Rake"),
    ("Druid", "extra_dice=self.tr + self.tal(\"savage_fury\"))", "Claw"),
    ("Druid", "d.d(8, 2 if crit else 1) + (d.d(4) if \"tf\"", "extra claw"),
    ("Druid", "battle.attack_roll(self, tgt, self.atk, 0, True, 19 if self.tal(\"sharpened_claws\")", "extra claw"),
    ("Druid", "self.claw_hit(battle, tgt, 8)", "claw"),
    ("Druid", "battle.attack_roll(self, t, self.atk, 0, True)", "Ferocious Bite"),
    ("Druid", "d.d(per, cp", "Ferocious Bite"),
    ("Druid", "attack_roll(self, t0", "Pounce"),
    ("Hunter", "battle.heal(self, pet", "Mend Pet"),
    ("Hunter", "extra=r)", "Arcane Shot"),
    ("Hunter", "self.shoot(battle, f)", "Multi-Shot"),
    ("Hunter", "self.shoot(battle, tgt)", "bow shot"),
    ("Hunter", "battle.attack_roll(self, tgt, self.atk, 0, False)", "Serpent Sting"),
    ("HunterPet", "", "bite"),
    ("Pet", "", "attack"),
    ("Mage", "(1, 3, 5)[r - 1], 8", "Fire Blast"),
    ("Mage", "fire_hit(battle, tgt, 2, 10, cost=cost)", "Fireball"),
    ("Mage", "battle.deal(self, f, d.d(6, r))", "Frost Nova"),
    ("Mage", "(3, 4, 5)[r - 1]) + self.emp()", "Flamestrike"),
    ("Mage", "d.d(6, 2 if crit else 1))", "wand"),
    ("Mage", "n10, n6", "Pyroblast"),
    ("Paladin", "HL_LESS", "Holy Light"),
    ("Paladin", "Judgement", "Judgement"),
    ("Paladin", "self.m(\"str\"))", "Graze (on a miss)"),
    ("Paladin", "battle.heal(self, worst, d.d(8, r)", "Flash of Light"),
    ("Paladin", "LOH_MULT", "Lay on Hands"),
    ("Paladin", "", "greatsword"),
    ("Priest", "self.hd(battle, 3) + self.heal_bonus()", "Lesser Heal"),
    ("Priest", "heal_n", "Heal"),
    ("Priest", "Smite", "Smite"),
    ("Priest", "spell_atk - self.tal(\"divine_fury\"), 0, False)\n            if hit:\n                battle.deal(self, tgt, d.d(8, 2 * r", "Mind Blast"),
    ("Priest", "self.spend(2 + 2 * r)", "Mind Blast"),
    ("Priest", "d.d(8, 2 * r * (2 if crit else 1)) + emp)", "Mind Blast"),
    ("Priest", "d.d(6, 2 if crit else 1))", "wand"),
    ("Priest", "spell_atk - self.tal(\"divine_fury\")", "wand"),
    ("Priest", "battle.heal(self, self, d.d(8, 1 + 2 * r)", "Desperate Prayer"),
    ("Rogue", "extra=ss_n", "Sinister Strike"),
    ("Rogue", "offhand=True", "off-hand dagger"),
    ("Rogue", "per * k * cp\") if False else \"x", "-"),
    ("Rogue", "battle.dice.d(per, k * cp", "Eviscerate"),
    ("Rogue", "self.hit(battle, tgt, 6)", "sword"),
    ("Rogue", "maybe_potion", "healing potion"),
    ("Shaman", "self.lshield", "Lightning Shield"),
    ("Shaman", "dot=True)", "Lightning Shield"),
    ("Shaman", "self.tal(\"imp_hw\")", "Healing Wave"),
    ("Shaman", "d.d(8, 2 * r * (2 if crit else 1)))", "Lightning Bolt"),
    ("Shaman", "crit_at)", "Lightning Bolt"),
    ("Shaman", "self.searing", "Searing Totem"),
    ("Shaman", "1 + r + self.tal(\"restorative_totems\")", "Healing Stream"),
    ("Shaman", "(1, 2, 4)[self.r - 1]", "Healing Stream"),
    ("Shaman", "", "mace"),
    ("Warlock", "self.bolt(battle, tgt)", "Shadow Bolt"),
    ("Warlock", "Rain of Fire", "Rain of Fire"),
    ("Warlock", "battle.attack_roll(self, tgt, self.spell_atk, 0, False)", "wand"),
    ("Warlock", "d.d(6, 2 if crit else 1))", "wand"),
    ("Warlock", "", "Shadow spell"),
    ("Warrior", "extra=lambda: battle.dice.d(6, n), rider=False", "Revenge"),
    ("Warrior", "on_enemy_cast", "Shield Bash"),
    ("Warrior", "caster, self.atk", "Shield Bash"),
    ("Warrior", "self.swing(battle, tgt)", "weapon attack"),
    ("Warrior", "Thunder Clap", "Thunder Clap"),
    ("Warrior", "", "weapon attack"),
]
DOTS = {"rend": "Rend (bleed)", "garrote": "Garrote (bleed)", "fireball": "Fireball (burn)", "corruption": "Corruption",
        "agony": "Curse of Agony", "siphon": "Siphon Life", "swp": "Shadow Word: Pain", "rake": "Rake (bleed)",
        "pounce": "Pounce (bleed)", "sting": "Serpent Sting", "deep_wounds": "Deep Wounds", "renew": "Renew",
        "rejuv": "Rejuvenation", "moonfire": "Moonfire (burn)", "ignite": "Ignite", "pyro": "Pyroblast (burn)",
        "holyfire": "Holy Fire (burn)"}
SEEN = {}


HELPERS = {"hit", "swing", "claw_hit", "fire_hit", "shoot", "bolt", "cure", "rider", "weapon_damage", "corruption",
           "_siphon", "hd", "<lambda>"}
DOT = {"name": None}


def caller():
    if DOT["name"]:
        return DOT["name"]
    stack = inspect.stack()[2:]
    if any(fr.function == "maybe_potion" for fr in stack):
        return "potion / Healthstone"
    frames = [fr for fr in stack if fr.filename == CLS_FILE]
    if frames:
        site = next((fr for fr in frames if fr.function not in HELPERS), frames[-1])
        key = f"{type(site.frame.f_locals.get('self')).__name__}.{site.function}:{site.lineno}"
        text = SRC[site.lineno - 1] + SRC[site.lineno]
        SEEN[key] = text.strip()
        cls = key.split(".")[0]
        for c, pat, name in PATTERNS:
            if c == cls and pat in text:
                return name
        return key
    for fr in inspect.stack()[2:]:
        if fr.filename.endswith("engine.py") and fr.function not in ("deal", "heal", "attack_roll", "weapon_attack"):
            if fr.function == "resolve":
                return "boss area spell"
            return "attack"
    return "attack"


def short(c):
    return c.name.split(" (")[0] if c is not None else "-"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--level", type=int, default=1)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--party", default="Warrior,Priest,Rogue,Mage,Hunter", help="tank,healer,dps,dps,dps")
    ap.add_argument("--foes", default="elite:3", help="grade:count, or boss")
    ap.add_argument("--names", default="")
    ap.add_argument("--keys", action="store_true")
    a = ap.parse_args()
    L = a.level
    t, h, *d = a.party.split(",")
    combo = {"tank": t, "healer": h, "dps": d}
    pcs = run7.build(combo, L)
    run7.day_buffs(pcs)
    run7.healthstones(pcs)
    for w in pcs:
        if isinstance(w, C.Warlock):
            w.shards = 2
    if a.foes == "boss":
        mons = run7.monsters(L, "elite", 1, True, len(pcs))
    else:
        grade, n = a.foes.split(":")
        mons = [Monster(f"m{i}", L, stats=level_stats(L, grade)) for i in range(int(n))]
    names = a.names.split(",") if a.names else []
    for i, m in enumerate(mons):
        m.name = names[i] if i < len(names) else f"{'Boss' if m.boss else 'Foe'} {chr(65 + i)}"
    for p in pcs:
        p.reset_fight()
    run7.fight_buffs(pcs)
    pets = [pet for p in pcs if hasattr(p, "make_pet") for pet in [p.make_pet()] if pet]
    for pet in pets:
        pet.name = f"{short(pet.owner)}'s {pet.name}"
    b = Battle(pcs + pets, mons, Dice(random.Random(a.seed)))
    log = []
    cur = {"actor": None}

    od, oh, oa = engine.Battle.deal, engine.Battle.heal, engine.Battle.attack_roll

    def deal(self, src, tgt, amt, dot=False):
        r = od(self, src, tgt, amt, dot)
        if amt > 0:
            log.append((self.round, short(src), caller(), short(tgt), f"{r} dmg", f"{max(0, tgt.hp)}/{tgt.max_hp}"
                        + (" DOWN" if getattr(tgt, "down", False) else "") + (" DEAD" if tgt.dead else "")))
        return r

    def heal(self, src, tgt, amt):
        r = oh(self, src, tgt, amt)
        if amt > 0:
            log.append((self.round, short(src), caller(), short(tgt), f"+{r} HP", f"{tgt.hp}/{tgt.max_hp}"))
        return r

    def attack_roll(self, atk, tgt, bonus, adv=0, melee=True, crit_range=20):
        hit, crit, roll = oa(self, atk, tgt, bonus, adv, melee, crit_range)
        if not hit:
            log.append((self.round, short(atk), caller(), short(tgt), "miss", f"(d20 {roll})"))
        elif crit:
            log.append((self.round, short(atk), caller(), short(tgt), "CRIT", ""))
        return hit, crit, roll

    engine.Battle.deal, engine.Battle.heal, engine.Battle.attack_roll = deal, heal, attack_roll
    otick = engine.Battle.tick_effects

    def tick(self, c):
        # Same as Battle.tick_effects, but names each damage/heal-over-time tick for the log.
        for dot in list(c.dots):
            DOT["name"] = DOTS.get(dot["name"], dot["name"])
            self.deal(dot["src"], c, dot["dmg"](), dot=True)
            DOT["name"] = None
            dot["rounds"] -= 1
            if dot["rounds"] <= 0:
                c.dots.remove(dot)
        for hot in list(c.hots):
            if not c.dead:
                DOT["name"] = DOTS.get(hot["name"], hot["name"])
                self.heal(hot["src"], c, hot["amt"]())
                DOT["name"] = None
            hot["rounds"] -= 1
            if hot["rounds"] <= 0:
                c.hots.remove(hot)
        for k in list(c.cond):
            c.cond[k] -= 1
            if c.cond[k] <= 0:
                del c.cond[k]
        if c.taunt_turns > 0:
            c.taunt_turns -= 1
            if c.taunt_turns == 0:
                c.taunted_by = None
    engine.Battle.tick_effects = tick
    otake = {}
    everyone = b.everyone()

    def snap():
        return {id(c): (set(c.cond), c.taunted_by, getattr(c, "casting", None)) for c in everyone}

    for c in everyone:
        def wrap(orig, c=c):
            def tt(battle):
                before = snap()
                orig(battle)
                after = snap()
                for x in everyone:
                    new = after[id(x)][0] - before[id(x)][0]
                    for cond in sorted(new):
                        if cond in ("stunned", "polymorph", "feared", "feared_wl", "rooted", "demoralized", "sapped",
                                    "evasion", "far", "taunted", "slowed_attack", "shield_wall", "barkskin",
                                    "divine_shield", "resist_all", "battle_shout", "lotp", "tf", "snd",
                                    "bestial_wrath", "salvation", "ancestral", "retaliation"):
                            log.append((battle.round, short(c), "effect", short(x), cond, ""))
                    if after[id(x)][1] is not before[id(x)][1] and after[id(x)][1] is not None:
                        log.append((battle.round, short(c), "Taunt", short(x), "taunted", ""))
                    if after[id(x)][2] is not None and before[id(x)][2] is None and x is c:
                        log.append((battle.round, short(c), "begins Slow Cast", "-", "area spell", ""))
                    if after[id(x)][2] is None and before[id(x)][2] is not None and x is not c:
                        log.append((battle.round, short(c), "interrupt", short(x), "spell stopped", ""))
            return tt
        otake[id(c)] = c.take_turn
        c.take_turn = wrap(c.take_turn)

    olc = engine.Battle.log_cast

    def log_cast(self, caster):
        unstoppable = (getattr(caster, "casts_begun", 0) + 1) % 2 == 0
        log.append((self.round, short(caster), "begins a Slow Cast", "party", "Unstoppable" if unstoppable else "interruptible", ""))
        return olc(self, caster)
    engine.Battle.log_cast = log_cast
    for p in pcs:
        def wrap_cast(orig, p=p):
            def oc(battle, caster):
                r = orig(battle, caster)
                if r:
                    log.append((battle.round, short(p), "INTERRUPT", short(caster), "spell stopped", ""))
                return r
            return oc
        p.on_enemy_cast = wrap_cast(p.on_enemy_cast)
    res = b.run()
    print(f"# Level {L}: {', '.join(p.name for p in pcs)} vs {len(mons)} x {mons[0].name.split()[0]} ({a.foes}); seed {a.seed}")
    print("party:", "; ".join(f"{short(p)} HP {p.max_hp} AC {p.ac}" for p in pcs + pets))
    m0 = mons[0]
    print(f"foes: HP {m0.max_hp} AC {m0.ac} atk +{m0.attack_bonus} {m0.n_attacks} x {m0.per_attack:.0f}")
    for row in log:
        print(" | ".join(str(x) for x in row))
    print("RESULT", res, "rounds", b.round, "| end HP:", "; ".join(f"{short(p)} {max(0, p.hp)}/{p.max_hp}" + (" dead" if p.dead else " down" if p.down else "") for p in pcs))
    if a.keys:
        for k, v in sorted(SEEN.items()):
            print("KEY", k, "||", v[:110])
    print("damage:", "; ".join(f"{short(p)} {p.stats['damage']}" for p in pcs + pets), "| healing:", "; ".join(f"{short(p)} {p.stats['healing']}" for p in pcs if p.stats['healing']))


if __name__ == "__main__":
    main()
