# Simulation Plan

We don't have players for playtesting yet, so we'll test the rules with a **combat simulator**: a program that plays thousands of fights with dice and reports averages. It can't judge fun or table speed, but it can find numbers that are clearly too high or too low.

## 1. Goals

1. **Compare the nine classes with each other.** Damage dealers should do similar damage, healers similar healing, and tanks should survive about as long.
2. **Compare with 5.5E.** Our classes should be roughly as strong as SRD classes of the same level, so SRD monsters and encounter budgets still work.
3. **Check resource budgets.** Do Mana, Rage and Energy last the right amount of time: about one hard fight per pool, refilled by drinking between fights?
4. **Find outliers.** Test each ability or combination we've flagged as possibly too strong (Section 6).
5. **Check the economy and crafting.** Do gold and crafting timelines match the pace we intended?

## 2. How the Simulator Works

A Python program in `tools/sim/`, using Monte Carlo simulation (every fight is rolled with real dice, thousands of times).

- **Characters** are built from the class rules at a given level: ability scores (standard array with racial bonuses), proficiency bonus, Hit Points, AC from the gear assumption (Section 4), resources, abilities by Rank, and talents from the **example builds** in each class chapter.
- **Policies.** Each build gets a simple turn priority list, the way a sensible player would play it. For example, Arms warrior: Charge → Rend if missing → Mortal Strike when ready → Execute if the target is Bloodied → Heroic Strike with spare Rage. We'll also try a "careless" policy to make sure the class isn't only balanced when played perfectly.
- **Resources** are tracked exactly: Rage gained and lost, Energy per turn, Combo Points, Mana with Spirit Regeneration, cooldowns, once-per-rest abilities, and potions.
- **Targets** are generic monsters with stats by challenge rating (Section 3). Optional extras: monster spellcasters with Slow Casts to interrupt, and elites.
- **Output:** averages and spreads (median and 10th–90th percentiles) per class, build and level, as Markdown tables and charts.

## 3. Benchmarks

**Monsters by challenge rating.** We use typical 5e monster numbers by CR (AC, hit points, attack bonus, damage per round, save DC), taken from SRD 5.2 stat blocks at each CR, so the targets match the monsters a GM will use.

**5.5E comparison characters.** For each level we also simulate a few SRD classes with simple builds as reference points: a Fighter (Great Weapon), a Rogue (Sneak Attack), a Wizard (Fire Bolt plus slot spells), a Cleric (healing) and a Paladin. Our classes should land near them.

## 4. Assumptions

| Assumption | Default |
|---|---|
| Levels tested | 1, 3, 5, 9, 11, 15, 20 (the rank and Extra Attack breakpoints) |
| Ability scores | Standard array with racial bonuses; ASIs into the main ability |
| Gear | Common at 1–2; Uncommon (1 gear point or +1) at 3–8; Rare at 9–13; mixed Rare and Epic at 14–19; Epic at 20 |
| Buffs | Off by default, with a separate "fully buffed party" run |
| Fight length | 3, 5 and 8 rounds |
| Adventuring day | 4 fights with a short rest and drink between them |

## 5. Scenarios

| # | Scenario | Question | Measures |
|---|---|---|---|
| **S1** | **Single-target damage** against a monster of CR equal to the character's level | Are damage dealers balanced against each other and against 5.5E? | Damage per round (DPR) over 3, 5 and 8 rounds |
| **S2** | **Burst** (the first 2 rounds, with all cooldowns) | Which builds can delete a target too quickly? | Damage in rounds 1–2, chance to kill an equal-CR monster in one round |
| **S3** | **Area damage** against 4 clustered targets | Are Blizzard, Whirlwind, Multi-Shot, Hellfire, Swipe and others in line? | Total DPR against 4 targets |
| **S4** | **Resource endurance** | How long until a caster runs out of Mana? Do fighters get enough Rage or Energy? | Rounds until out of Mana; Rage and Energy actually spent per round |
| **S5** | **Healing throughput** against a tank taking damage from monsters of its level | Can each healer keep a tank alive through a long fight? | Healing per round, healing per Mana, rounds until out of Mana |
| **S6** | **Tank survival** without a healer | Are the three tanks (Warrior, Paladin, Bear) comparable? | Hits taken per round, rounds until death, Taunt success rate |
| **S7** | **Full party encounters**: a party of 5 (tank, healer, 3 damage dealers) against 5.5E encounters at Moderate and High difficulty | Do the 5.5E encounter budgets still fit? | Win rate, rounds, hit points and Mana left, deaths |
| **S8** | **Gear progression** at level 20: no gear, then green, blue and epic | Do the gear caps keep power bounded? | DPR, AC, healing at each gear level |
| **S9** | **Crafting and economy** | Do profession checks and gold match the intended pace? | Sessions to finish Rare and Epic projects; gold per session against the mount at 14th level |

## 6. Flagged Items to Test

These are the specific concerns we've noted while writing the guide:

| Item | Concern | Scenario |
|---|---|---|
| Warlock damage | A free demon attack plus damage-over-time spells may be too much | S1 |
| Cold Blood + 5-point Eviscerate | 30d6 critical hit at 20th level | S2 |
| Presence of Mind + Pyroblast, Combustion, Arcane Power | Mage burst | S2 |
| Recklessness, Death Wish, Bestial Wrath | Melee burst | S2 |
| Mana pool size | Casters may run out too quickly or never | S4 |
| Hunter's small Mana pool | Hunters may run out of shots | S4 |
| Druid and Shaman Extra Attack at 6th level | Hybrid melee might be too weak or too strong | S1 |
| Stacked damage buffs (Battle Shout, Blessing of Might, Trueshot Aura, Strength of Earth) | Buffs may stack too high | S1 (buffed) |
| Ice Block and Improved Frost Nova without Cooldown | Too much control or safety | S6, S7 |
| Tier set bonuses (for example, Shield Wall once per short rest, the first spell each combat free) | Some bonuses look strong | S8 |
| Healing numbers | Ranged from slightly under 5.5E at low level to over it later | S5 |
| Fight length | Classic fights wear the party down; 5.5E fights are quick | S7 |

## 7. What Counts as Balanced

| Measure | Target |
|---|---|
| Damage per round of damage builds | Within **±15%** of each other, and within ±20% of the 5.5E reference |
| Burst | No build kills an equal-CR monster in round 1 more than **10%** of the time |
| Mana | A caster can cast at their main rotation for **5–7 rounds** before running out |
| Healing | A healer can sustain a tank against a fight of their level for **at least 5 rounds** |
| Tanks | Rounds until death within **±20%** of each other |
| Party encounters | High-difficulty fights are won **70–90%** of the time, with resources noticeably drained |

A result outside these ranges isn't automatically wrong. It's a flag to look at. Every proposed change will be shown with its numbers for your approval before I change any chapter.

## 8. Limitations

- Movement, terrain, positioning and line of sight are simplified or ignored.
- Monsters use simple tactics (attack the closest enemy, or the Taunt target).
- Crowd control and utility (Polymorph, Sap, traps) can't really be valued by a simulator. We'll check them by reading the rules, not by numbers.
- Results depend on the policies being reasonable. The careless-play runs help catch that.

## 9. Deliverables

1. `tools/sim/`: the simulator, with tests for its dice and rules handling.
2. `reports/`: a Markdown report per scenario, with tables and charts. Optionally a shareable dashboard page.
3. A **balance proposal list**: each problem found, the proposed fix and the numbers before and after, for your approval.

## 10. Build Order

1. Core engine (dice, attacks, saves, conditions, resources) and the monster benchmarks.
2. Warrior, Rogue and Mage (one of each resource type), then S1 and S4. This is a first look we can sanity-check together.
3. The other six classes, the 5.5E references, and S2–S6.
4. Party encounters (S7), gear (S8) and economy (S9).
5. Report and balance proposals.
