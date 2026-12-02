"""Shared player-character base: ability scores, potions, rests, targeting helpers."""
from __future__ import annotations

from engine import Battle, Combatant, Dice

NEXT_TURN = 2      # condition counter meaning "through the target's next turn"


def pb(level: int) -> int:
    return 2 + (level - 1) // 4


def mod(score: int) -> int:
    return (score - 10) // 2


class PC(Combatant):
    side = "pc"
    hit_die = 8

    def __init__(self, name: str, level: int, scores: dict, gear_bonus: int = 0):
        super().__init__(name, level)
        self.scores = scores
        self.pb = pb(level)
        self.gear = gear_bonus                    # +1 weapon / +1 spell from green gear (levels 3+)
        sta = mod(scores["sta"])
        self.max_hp = self.hit_die + sta + (level - 1) * (self.hit_die // 2 + 1 + sta)
        self.hp = self.max_hp
        self.hit_dice = level
        self.potions = 2
        self.mana_potions = 2
        self.potion_used = False
        self.healthstone = 0            # dice of a warlock's Healthstone (0 = none)
        self.hs_bonus = 0
        self.flat_reduction = 0          # Stoneskin Totem
        self.init_bonus = mod(scores["agi"])

    # -- helpers ---------------------------------------------------------------
    def m(self, ability: str) -> int:
        return mod(self.scores[ability])

    def potion_heal(self, dice: Dice) -> int:
        # Minor 1st, Lesser 4th, Standard 7th, Greater 10th, Superior 14th, Major 17th (Chapter 6).
        n = next(n for lv, n in ((17, 10), (14, 8), (10, 6), (7, 4), (4, 3), (1, 2)) if self.level >= lv)
        return dice.d(4, n) + n

    def mana_potion(self, dice: Dice) -> int:
        n = next(n for lv, n in ((17, 6), (14, 5), (10, 4), (7, 3), (4, 2), (1, 1)) if self.level >= lv)
        return dice.d(6, n) + (n if n >= 3 else 2)

    def maybe_potion(self, battle: Battle) -> bool:
        """Bonus action: crush a Healthstone, or drink a healing or mana potion when low (one potion per combat)."""
        if self.healthstone and self.hp < self.max_hp * 0.35:
            n, self.healthstone = self.healthstone, 0
            battle.heal(self, self, battle.dice.d(6, n) + self.hs_bonus)
            return True
        if self.potions and not self.potion_used and self.hp < self.max_hp * 0.3:
            self.potions -= 1
            self.potion_used = True
            battle.heal(self, self, self.potion_heal(battle.dice))
            return True
        if (getattr(self, "uses_mana", False) and self.mana_potions and not self.potion_used
                and self.mana < self.max_mana * 0.3 and self.hp >= self.max_hp * 0.5):
            self.mana_potions -= 1
            self.potion_used = True
            self.mana = min(self.max_mana, self.mana + self.mana_potion(battle.dice))
            return True
        return False

    CC = ("polymorph", "asleep", "feared", "feared_wl", "gouged")

    def active_foes(self, battle: Battle):
        """Enemies not held by crowd control (players don't break their own crowd control)."""
        return [f for f in battle.enemies_of(self) if not any(c in f.cond for c in self.CC)]

    def focus_target(self, battle: Battle):
        """Damage dealers focus the enemy the tank is holding, else the weakest."""
        foes = self.active_foes(battle) or battle.enemies_of(self)
        if not foes:
            return None
        return min(foes, key=lambda f: f.hp)

    def short_rest(self, dice: Dice) -> None:
        self.potion_used = False
        if self.dead:
            return
        if self.down:
            self.down = False
            self.hp = 1
        # Eat food of your tier (I: +2d6 to 8th, II: +4d6 to 14th, III: +6d6) and spend Hit Dice up to ~80%.
        self.hp = min(self.max_hp, self.hp + dice.d(6, 2 if self.level < 9 else (4 if self.level < 15 else 6)))
        while self.hit_dice and self.hp < self.max_hp * 0.8:
            self.hit_dice -= 1
            self.hp = min(self.max_hp, self.hp + dice.d(self.hit_die) + self.m("sta"))
        self.cond.clear()
        self.dots.clear()
        self.taunted_by = None

    def on_death(self, battle) -> bool:
        if getattr(self, "soulstone", False):                  # Warlock Soulstone: return with a quarter of HP
            self.soulstone = False
            self.hp = max(1, self.max_hp // 4)
            if getattr(self, "uses_mana", False):
                self.mana = max(self.mana, self.max_mana // 4)
            return True
        return False

    def reset_fight(self) -> None:
        """Called at the start of each fight."""
        self.flat_reduction = 0
        self.temp_hp = 0
        self.reaction_used = False
