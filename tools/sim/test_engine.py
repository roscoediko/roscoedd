"""Sanity tests for the simulator (run: python3 -m pytest -q, or python3 test_engine.py)."""
import random

from azeroth import Mage, Priest, Rogue, Warrior
from engine import Battle, Dice, Monster, cr_for_xp, interp_cr, xp_for_cr


def test_dice_average():
    d = Dice(random.Random(1))
    avg = sum(d.d(6, 2) for _ in range(20000)) / 20000
    assert 6.8 < avg < 7.2


def test_advantage_raises_mean():
    d = Dice(random.Random(2))
    straight = sum(d.d20() for _ in range(20000)) / 20000
    adv = sum(d.d20(1) for _ in range(20000)) / 20000
    assert adv > straight + 2.5


def test_cr_interpolation_and_xp():
    assert interp_cr(1)["hp"] == 26
    assert 26 <= interp_cr(1.5)["hp"] <= 45
    assert xp_for_cr(2) == 450
    assert abs(cr_for_xp(450) - 2) < 1e-9


def test_character_basics():
    w = Warrior(1, "arms")
    assert w.max_hp == 12 and w.ac == 16 and w.atk == 5
    r = Rogue(5)
    assert r.atk == 4 + 3 + 1 and r.ac == 11 + 4 + 1
    m = Mage(1)
    assert m.max_mana == 10 + 3 + 2 + 2
    p = Priest(3)
    assert p.max_mana == 14 + 3


def test_battle_terminates():
    d = Dice(random.Random(3))
    for _ in range(200):
        b = Battle([Warrior(3, "prot"), Priest(3)], [Monster("a", 2), Monster("b", 2)], d)
        assert b.run() in ("win", "loss", "timeout")


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn()
    print("all tests passed")
