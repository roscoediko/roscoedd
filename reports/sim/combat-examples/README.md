# Simulated Combat Breakdowns: Levels 1, 3 and 5

Three single fights run through the balance simulator (`tools/sim/combat_log.py`), with the same rules, class AI and monster table as the balance runs. Each fight is one dice seed, picked as a typical result (not the best or worst). The full turn-by-turn logs are next to this file (`level1.log`, `level3.log`, `level5.log`).

To rerun one:

```
cd tools/sim
python3 combat_log.py --level 3 --seed 4 --foes elite:5 --party Druid,Shaman,Warlock,Paladin,Rogue
```

Each fight starts fresh: full hit points, full Mana, buffs cast. In the balance runs, a day is three fights like these plus a boss, with only a short rest between. Most of the danger comes from that **attrition**, not from any single fight.

---

## Level 1: Kobold mine

**Party**

| Character | Role | HP | AC | Notes |
|---|---|---|---|---|
| Warrior (Protection) | Tank | 15 | 18 | Shield, Taunt, Sap mastery |
| Priest (Holy) | Healer | 11 | 14 | Lesser Heal, Smite; Fortitude +3 HP on everyone |
| Rogue (Combat) | Damage | 13 | 14 | Sinister Strike + off-hand dagger |
| Mage (Fire) | Damage | 11 | 15 | Fireball 2d10 |
| Hunter (Beast Mastery) | Damage | 13 | 14 | Bow; pet cat (11 HP) |

**Enemies:** 4 elite Kobold Tunnelers (level 1 elite: 32 HP, AC 14, +6 to hit, one attack for about 6).

**How it went (5 rounds, win)**

- **Round 1.** The Rogue and Priest open on Kobold A. Sinister Strike hits for 8, then a Smite hits for 18. The Hunter's arrow and the Mage's Fireball finish it. Elsewhere, two kobolds go for the softer targets: one claws the Hunter's cat down to 6 HP, another hits the Hunter for 6.
- **Round 2.** The party switches to Kobold B. Two kobolds catch the Rogue (7 + 5 damage, down to 1 HP). The Priest spends the turn healing the Hunter. The Warrior's attack (13) kills B and Saps the next one. The Mage's Fireball sets Kobold C burning, but C hits the Mage for 8 (3/11 HP left).
- **Round 3.** The Rogue drinks a healing potion (bonus action) and keeps attacking. The Priest heals the Mage to full, and the Warrior kills C.
- **Round 4.** The last kobold crits the Warrior for 9 (6/15). The Warrior Taunts it and hits it down to 1 HP.
- **Round 5.** The Rogue finishes it.

**Damage:** Warrior 37, Rogue 37, Priest 18 (Smite, round 1), Hunter 18, Mage 13 (two missed Fireballs). **Healing:** Priest 21.

**What it shows**

- At 1st level everyone dies to two hits. The fight is a race, and the healer's job is to keep whoever just got hit standing.
- A tank with Taunt and Sap can't hold four enemies. Two or three of them hit the back line every round.
- A healing potion (bonus action) is a real save at this level.

---

## Level 3: Defias ambush on the Westfall road

**Party**

| Character | Role | HP | AC | Notes |
|---|---|---|---|---|
| Druid (Feral) | Tank | 33 | 19 | Bear Form, Maul, Growl; claws have Sap |
| Shaman (Restoration) | Healer | 27 | 17 | Healing Wave, Lightning Shield, Stoneskin Totem |
| Warlock (Affliction) | Damage | 23 | 14 | Curse of Agony, Shadow Bolt, Fear; Imp (Blood Pact +3 HP on everyone) |
| Paladin (Retribution) | Damage | 28 | 17 | Greatsword, Seal of Righteousness, Judgement, Holy Light |
| Rogue (Combat) | Damage | 27 | 15 | Sinister Strike, off-hand dagger, Eviscerate |

**Enemies:** 5 elite Defias thugs (level 3 elite: 68 HP, AC 14, +6 to hit, one attack for about 11).

**How it went (11 rounds, win)**

- **Rounds 1–2.** Everyone focuses Defias A. The bear Mauls it for 15 and Growls to hold it. The Warlock puts Curse of Agony on A and casts **Fear on Defias C**, taking it out of the fight. Meanwhile two Defias go after the Shaman (one hit for 12) and one hits the Warlock. The Shaman heals the bear to full, and Curse of Agony finishes A at the end of round 2.
- **Rounds 3–5.** Defias B is the next target. The Rogue gets caught by two Defias: one hit for 9, another for 13 (5/27 HP left). The Rogue uses **Evasion** (attacks against it have disadvantage) and the Shaman heals it. The Shaman also has to heal itself (a potion and a Healing Wave) after taking 9. The Paladin trades greatsword swings with Judgement and drops a small Holy Light on the Rogue. The Imp lands the kill on B in round 5, and the Warlock re-Fears C.
- **Rounds 6–9.** Defias D, then E. The bear Mauls for 17. The Paladin's misses still deal 3 through Graze. Curse of Agony kills D, and a Shadow Bolt crit kills E. The Shaman tops up the Warlock and then the bear. Fear wears off in round 7: Defias C hits the Rogue for 11, then the bear Growls at it, and in round 9 it crits the bear for 21 (4/33 HP left).
- **Rounds 10–11.** The Shaman heals the bear for 24 and the Paladin adds a Holy Light. Everyone piles onto C. The Rogue cashes in its Combo Points with Eviscerate, and the Paladin finishes it.

**Damage:** Rogue 95, Paladin 80, Warlock 45 (+52 from the Imp), Druid 51, Shaman 17. **Healing:** Shaman 124.

**What it shows**

- **Crowd control matters most.** Fear kept one of five elites out for about five rounds. That's a big share of the damage the party never took.
- The Warlock's damage is split between the Warlock and the Imp. Curse of Agony also lands two kills on its own.
- The Shaman did almost all the healing (124 vs 6). A Retribution Paladin heals only in emergencies.
- Five elites at 3rd level took 11 rounds. That's a long fight at the table, so this pull size is a set-piece encounter, not a hallway.

---

## Level 5: Gnoll war band

**Party**

| Character | Role | HP | AC | Notes |
|---|---|---|---|---|
| Warrior (Protection) | Tank | 55 | 20 | Banded mail + shield, Extra Attack, Revenge, Taunt, Sap |
| Priest (Holy) | Healer | 38 | 15 | Lesser Heal, Renew, Desperate Prayer, Fade; Fortitude +6 HP |
| Mage (Fire) | Damage | 38 | 16 | Fireball 10d8, Fire Blast, Polymorph, Blink |
| Hunter (Beast Mastery) | Damage | 44 | 17 | Two shots, Arcane Shot, Serpent Sting; cat (45 HP) |
| Druid (Feral) | Damage | 49 | 18 | Cat Form: Claw, two attacks + extra claw, Tiger's Fury |

**Enemies:** 6 elite Gnoll Brutes (level 5 elite: 156 HP, AC 13, +7 to hit, two attacks for about 11 each). This is the pull the balance runs use as their standard hard fight.

**How it went (12 rounds, win)**

- **Round 1.** Gnoll D wins initiative and hits the Druid twice before the Druid can shift into Cat Form. The Priest heals the Druid right away. Gnoll F hits the Mage for 14 and Gnoll B adds 10 (14/38). Gnoll E crits the Warrior for 22, and Revenge answers for 18. Gnoll A lands two hits on the Warrior (28/55). The damage dealers open on Gnoll B.
- **Round 2.** The Mage **Blinks** out of reach. Gnoll D catches the Priest twice (14/38). The Priest heals itself and casts **Fade** (attacks against it have disadvantage). Gnoll E crits the Druid down to 2 HP.
- **Round 3, the low point.** Gnoll D crits the Warrior to **0 HP**, and the Druid goes down to a 2-damage hit. The Mage **Polymorphs Gnoll A**, which stays a sheep for most of the fight. The Priest heals the Warrior back up (+28). The Hunter's Arcane Shot (29) and Serpent Sting finish Gnoll B.
- **Rounds 4–5.** The Priest uses **Desperate Prayer** on itself (+26), heals the Druid, and Renews the Druid. The Warrior lands two crits (18 + 18) on Gnoll C, and a Fireball (46) plus its burn bring C to 6. The Hunter's cat dies, and the Hunter's arrow kills C.
- **Rounds 6–7.** **The Mage is out of Mana** and down to a wand. Gnoll E crits the Mage to 0 HP. The Priest picks the Mage up (+24), but two hits drop the **Warrior to 0 again**. The Hunter's three-shot turn (thanks to a lucky bonus shot) and the Druid's claws kill Gnoll D.
- **Rounds 8–10.** The Priest heals the Warrior back into the fight. The Mage regains some Mana (Spirit Regeneration) and lands Fire Blast + Fireball to kill E, then Fireball on F. The Warrior uses Demoralizing Shout. Druid claws finish F.
- **Rounds 11–12.** Only the Polymorphed Gnoll A is left. It's woken and taken apart: the Warrior's crit (26) and the Hunter's arrows end it.

**Damage:** Hunter 272, Warrior 258, Druid 235, Mage 157. **Healing:** Priest 269.

**What it shows**

- **Six elites is a real fight.** The Warrior went down twice and the Druid and Mage once each, the pet died, and the healer's 269 healing is what won it.
- **The tank can't hold everything.** The Warrior kept one or two gnolls busy with Taunt and Sap. The other four hit whoever they liked, mostly the melee Druid and the Priest.
- **Polymorph was the best spell of the fight.** One gnoll was out for about eight rounds, roughly 16 attacks that never happened.
- **The Mage ran dry by round 6.** This is the Mage's design: big early burst, then wand and Spirit Regeneration. At the table, a mana potion or Evocation (7th) fixes it.
- **The Protection Warrior dealt the second-most damage.** Extra Attack and Revenge (a free attack whenever a gnoll misses) add up when four enemies are swinging at the tank. Worth knowing when you judge whether the tank feels like a damage dealer.
