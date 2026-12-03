# Roadmap

## Build Order

1. ✅ Core rules, all 8 races, Warrior (template class)
2. ✅ **Review pass**: simulated playtests (plan: [docs/simulation-plan.md](docs/simulation-plan.md)). All nine classes simulated at levels 1–20 and the Bestiary table calibrated: [reports/sim/report.md](reports/sim/report.md)
3. ✅ Rogue (Energy and Combo Points: the second resource system)
4. ✅ Mage (Mana, spell Ranks, wands: sets the template for casters)
5. ✅ Priest · ✅ Companion rules · ✅ Warlock (demons) · ✅ Hunter (beasts, ammunition)
6. ✅ Paladin (Alliance), Shaman (Horde: totems), Druid (forms with shifting resources)
7. ✅ Chapter 5: Backgrounds and Professions (crafting: ranks + practice marks, one-check consumables, size-based gear progress (1/2/3, Rare 5, Epic 15), recipes as loot, rare finds, creature-based skinning, cross-profession components, disenchanting by rarity, smelting and alloys)
8. ✅ Chapter 6: Equipment (firearms, wands, food and water, bags, item quality: grey/white/green/blue/purple)
9. ✅ Chapter 7: Ability index (keywords, abilities by role, generated per-class tables)
10. ✅ Chapter 9: Bestiary (level-based monster table, grades, encounter building, boss template, SRD conversion)
10b. ✅ Chapter 8: The World (reputation marks, zones, dungeons, raids, tier sets, loot guidelines, monster conversion, travel, optional PvP)
11. ✅ Structured class data and the companion app (`app/`): character sheets, combat tracker, level-up, loot, professions, bags, encounter generator
11b. ✅ Chapter 10: Monsters of Azeroth (33 families, roles, simulator-calibrated encounter budget)
12. ◐ Publish: ✅ rulebook PDF (`tools/book/`); ⬜ Homebrewery version

## Open Design Questions

These are the main decisions we made by default. All nine classes are now built on them, so changing one means revisiting the class chapters.

1. **Talents instead of subclasses.** You get 1 point per level from 2nd level (19 total), in tiers that open at 0, 3, 6, 9 and 12 points. Is this too much bookkeeping for your group?
2. **10-minute short rests** with "drink to refill Mana." This makes casters recover per fight, the way Classic did. GMs will need other pressure, such as patrols, time limits and food and water costs, to keep that from feeling free.
3. **100:1 coins** and SRD prices converted from gold to silver.
4. **Classic race/class restrictions** are optional, not the default.
5. **Ability names**: Agility, Stamina, Spirit and Presence. The sixth stat, Presence, has no Classic equivalent.
6. **Death and the Spirit Healer** is optional. The default is 5.5E death.
7. **Shared Desperate Measures**: Retaliation, Shield Wall and Recklessness share one use per long rest, like their shared cooldown in Classic.
