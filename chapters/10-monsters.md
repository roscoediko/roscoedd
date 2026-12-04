# Chapter 10: Monsters of Azeroth

Chapter 9 gives you the numbers for any monster of any level. This chapter gives you the **monsters**: the kobolds, gnolls, murlocs, wolves, trolls and worse that fill Azeroth's zones, sorted into **families** that live and fight together. Each monster has a **role** that changes how it fights, and one or two abilities that make it feel like itself.

Use this chapter three ways:

- **Build a fight by hand.** Pick a family that lives where the party is, pick a few members, and give them the party's level.
- **Roll one.** The encounter generator in the companion app does exactly what this chapter describes: it picks a family for the location, sizes the fight with Chapter 9's budget, mixes the roles, and hands you a ready fight.
- **Steal ideas.** Every family has a couple of scene hooks.

---

## Reading a Monster

Every monster in this chapter is a row of Chapter 9's Monster Table, shaped by its **role**:

1. **Level.** Use the party's level, or the level you want. A monster's **Levels** column says where it usually appears, but any monster can be used at any level: its stats come from the table.
2. **Grade.** Monsters in the open are **Normal**. In dungeons and group quests, make them **Elite** (Chapter 9). Rare monsters are always **Rare elite**.
3. **Role.** Apply the role's changes (below) to that row.
4. **Abilities.** Its attack, its spells and its features, listed in its row.

**Turn damage** is the row's *attacks × damage*: what the monster deals in a turn if every attack hits. Spells and some features are written in terms of it, so they grow with the monster. For example, a level 5 monster's turn damage is 2 × 11 = 22.

### Roles

| Role | Hit points | AC | Attacks | Counts as | How it fights |
|---|---|---|---|---|---|
| **Brute** | +25% | −1 | As the table | 1.1 | Wades in and soaks hits. |
| **Soldier** | −15% | +2 | As the table | 1 | Armored front line. |
| **Skirmisher** | −10% | As the table | As the table | 1 | Speed 40 ft. Moving away from a creature doesn't provoke its opportunity attacks. |
| **Archer** | −15% | As the table | As the table, **ranged** (range 80/320 ft) | 1 | Stays back and shoots. |
| **Caster** | −20% | −1 | One weapon attack at half damage, only when it can't cast | 1.1 | Casts a **Slow Cast** spell (below) every turn. Interrupt it! |
| **Healer** | −15% | As the table | One weapon attack at half damage | 1 | Heals its allies with a Slow Cast (below). |
| **Minion** | −50% | −1 | One fewer attack (minimum 1), each at ¾ damage | ½ | Fodder that comes in numbers. |
| **Leader** | As the table | +1 | As the table | 1¼ | One level above the others (already counted). **Rally:** each ally within 30 ft that can see it adds 1 to its attack rolls. |
| **Rare** | Rare elite (Chapter 9) | | | 2½ | A named wanderer. Drops an Uncommon or better item. |

The brute's and soldier's trades are Chapter 9's "Shaping a monster" rules. **Counts as** is what the monster is worth in the encounter budget (below), measured in the simulator against plain Chapter 9 monsters. <!-- tools/sim/roles_check.py --> A caster counts for a little more than its hit points suggest because its spells go around the tank.

### Monster Spells

Casters and healers use these spells. A spell's row names its school. All of them are **Slow Casts** (Chapter 2): the monster starts casting with its action, and the spell goes off at the start of its next turn, unless it was interrupted. An interrupted monster is **Locked Out** of that school until the end of its next turn, and makes its weapon attack instead.

| Spell | Range | Effect |
|---|---|---|
| **Bolt** | 60 ft, one creature | Agility save. On a failure, the target takes **1½ × turn damage** of the spell's school, or half as much on a success. |
| **Blast** | 60 ft, 10-ft radius | Each creature in the area makes an Agility save. On a failure, it takes **¾ × turn damage**, or half as much on a success. |
| **Hex** | 60 ft, one creature | Spirit save. On a failure, the target takes **½ × turn damage** and has the listed condition until the end of its next turn. |
| **Heal** | 40 ft, one ally | The ally regains **1½ × turn damage** hit points. **Cooldown**: on the turn after, the healer attacks or uses another ability. |
| **Ward** | 30 ft, one ally | Not a Slow Cast: a bonus action, once per fight. The ally gains temporary hit points equal to **turn damage**. |

Save DCs are the monster's DC from the table.

Areas only touch the monster's foes (Chapter 2, Areas Spare Your Allies): a Blast, breath or roar never harms the monster or its allies.

---

## Locations

| Location | What it covers |
|---|---|
| **Cave & mine** | Caves, mines, tunnels, underground lairs |
| **Grassland & plains** | Open fields, savanna, steppe, highland meadows |
| **Farmland & villages** | Farms, mills, roads, villages and the land around them |
| **Forest** | Woods of every kind |
| **Mountains & hills** | Peaks, passes, foothills, mesas |
| **Swamp & marsh** | Bogs, marshes, wetlands |
| **Desert** | Sand, badlands, dry canyons |
| **Coast & shore** | Beaches, cliffs, lakeshores, rivers, docks |
| **Jungle** | Steaming rainforest |
| **Snow & tundra** | Snowfields, glaciers, frozen peaks |
| **Undead lands** | Graveyards, crypts, plagued land |
| **Ruins** | Fallen cities, old temples, sunken ruins |
| **Volcanic** | Lava fields, Blackrock Mountain, smoking craters |
| **Corrupted lands** | Fel-tainted forests, demon camps, blasted wastes |

### Zones and Their Terrain

The zones from Chapter 8, with their locations and the monster families that belong there. When you pick a zone, the app's generator only uses that zone's families.

| Zone | Levels | Locations | Monsters |
|---|---|---|---|
| Elwynn Forest | 1–3 | forest, farmland, cave | Kobolds, Wolves, Defias Brotherhood, Gnolls, Murlocs, Boars, Bears, Spiders |
| Dun Morogh | 1–3 | snow, mountains, cave | Troggs, Trolls, Wolves, Bears, Kobolds, Yetis and Wendigos |
| Teldrassil | 1–3 | forest, cave | Furbolgs, Spiders, Big Cats, Wolves |
| Durotar | 1–3 | desert, coast, cave | Scorpids, Boars, Quilboar, Harpies, Murlocs, The Burning Blade |
| Tirisfal Glades | 1–3 | undead, farmland, forest | The Scourge, Scarlet Crusade, Spiders, Wolves, Murlocs |
| Mulgore | 1–3 | grassland, mountains | Wolves, Quilboar, Gnolls, Harpies, Boars, Big Cats |
| Westfall | 4–7 | farmland, coast, cave | Defias Brotherhood, Gnolls, Murlocs, Boars, Kobolds |
| Loch Modan | 4–7 | mountains, cave, coast | Troggs, Kobolds, Bears, Boars, Murlocs |
| Darkshore | 4–7 | coast, forest, ruins | Furbolgs, Highborne Spirits, Murlocs, Bears, Spiders |
| The Barrens | 4–7 | grassland, desert | Quilboar, Centaurs, Harpies, Raptors, Hyenas, Boars, Scorpids, Big Cats, The Burning Blade |
| Silverpine Forest | 4–7 | forest, coast, undead | Wolves, Gnolls, Murlocs, The Scourge, Spiders |
| Redridge Mountains | 5–9 | mountains, forest, farmland | Gnolls, Murlocs, Kobolds, Spiders, Boars, Bears |
| Stonetalon Mountains | 5–9 | mountains, forest | Venture Company, Harpies, Spiders, Elementals |
| Ashenvale | 5–9 | forest, corrupted, ruins | Furbolgs, The Burning Legion, Naga, Highborne Spirits, Bears, Wolves, Spiders |
| Duskwood | 5–9 | forest, undead, farmland | The Scourge, Wolves, Spiders, Gnolls |
| Wetlands | 7–10 | swamp, coast, cave | Raptors, Crocolisks, Murlocs, Troggs, Dark Iron Dwarves |
| Hillsbrad Foothills | 7–10 | farmland, forest, coast | The Syndicate, Murlocs, Bears, Yetis and Wendigos, Ogres |
| Thousand Needles | 9–12 | desert, mountains | Centaurs, Harpies, Scorpids, Hyenas |
| Alterac Mountains | 9–12 | mountains, snow, ruins | The Syndicate, Ogres, Yetis and Wendigos, Wolves, Bears |
| Arathi Highlands | 9–12 | grassland, ruins, mountains | The Syndicate, Ogres, Trolls, Raptors |
| Desolace | 9–12 | desert, ruins, corrupted | Centaurs, Ogres, The Burning Legion, Naga, Scorpids |
| Stranglethorn Vale | 10–15 | jungle, coast, ruins | Trolls, Raptors, Big Cats, Bloodsail Buccaneers, Naga, Crocolisks, Spiders, Venture Company |
| Dustwallow Marsh | 12–15 | swamp, coast | Crocolisks, Ogres, Black Dragonflight, Spiders, Raptors |
| Badlands | 12–15 | desert, mountains | Troggs, Ogres, Dark Iron Dwarves, Black Dragonflight, Scorpids, Elementals |
| Swamp of Sorrows | 12–15 | swamp, ruins | Crocolisks, Trolls, Naga, Spiders |
| Feralas | 14–17 | forest, ruins, coast | Ogres, Yetis and Wendigos, Naga, Harpies, Highborne Spirits |
| Tanaris | 14–17 | desert, coast | Scorpids, Hyenas, Silithid, Bloodsail Buccaneers, Trolls |
| The Hinterlands | 14–17 | forest, mountains, ruins | Trolls, Wolves, Bears, Spiders |
| Searing Gorge | 14–17 | volcanic, cave | Dark Iron Dwarves, Elementals, Black Dragonflight |
| Azshara | 15–19 | coast, ruins | Naga, Highborne Spirits, The Burning Legion |
| Blasted Lands | 15–19 | corrupted, desert | The Burning Legion, Scorpids, Hyenas |
| Un'Goro Crater | 15–19 | jungle, volcanic | Raptors, Elementals, Silithid, Spiders |
| Felwood | 15–19 | corrupted, forest | Furbolgs, The Burning Legion, The Scourge |
| Burning Steppes | 17–20 | volcanic, mountains | Dark Iron Dwarves, Black Dragonflight, Elementals |
| Western Plaguelands | 17–20 | undead, farmland | The Scourge, Scarlet Crusade, Spiders, Bears |
| Eastern Plaguelands | 17–20 | undead, ruins | The Scourge, Scarlet Crusade, Spiders, Wolves |
| Winterspring | 17–20 | snow, mountains | Furbolgs, Yetis and Wendigos, Big Cats, Wolves, Bears |
| Silithus | 17–20 | desert | Silithid, Scorpids, Elementals |

---

## Building an Encounter

This is the procedure the app follows. It works just as well with dice and this chapter.

1. **Pick a family** that lives in the location, with members at the party's level. Use **one family per fight**, plus its listed **allies** if you like. Kobolds don't fight beside goblins, and murlocs don't fight beside gnolls.
2. **Set the budget.** Count each monster as the **Counts as** value of its role (above), measured in Normal monsters of the party's level:

   | Monster | Counts as |
   |---|---|
   | Normal monster of the party's level | Its role's value (most are 1) |
   | **Elite** | × 1½ |
   | Each level above the party's | about +15% (each level below, about −15%) |

   Then add them up and compare the total with the party:

   | Difficulty | Total, per character | What it costs a five-person party (simulated) |
   |---|---|---|
   | **Easy** | up to 1 | About a tenth of its hit points. |
   | **Medium** | up to 1⅓ | About a fifth. |
   | **Hard** | up to 1⅔ | About a third. Someone may drop. |
   | **Deadly** | up to 1⅞ | About half, and one fight in six goes badly. |
   | *Beyond* | over 2 | Parties start losing. Past 2¼ per character, most do. |

   For a party of **three**, use 90% of these numbers; for **four**, 95%. At **1st level** fights play a little gentler than their band: in the simulator a Hard fight cost a level 1 party about a sixth of its hit points, not a third.

   *Example.* A party of five 6th-level characters wants a Hard fight: more than 5 × 1⅓ ≈ 6.7, up to 5 × 1⅔ ≈ 8.3. Four Gnoll Brutes (4.4), a Gnoll Scavenger (1), a Gnoll Mystic (1.1) and a Gnoll Packmaster of level 7 (1¼) make 7.75: a solid Hard fight. In a dungeon, the same budget buys about five Elites, which is exactly Chapter 9's "hard pull."

   **Why it isn't simply "two monsters per character."** A fight's danger grows faster than its monster count: twice the monsters deal twice the damage for twice as long. The simulator <!-- tools/sim/encounter_calib.py --> shows the cost climbing steeply past about 1¾ per character, whatever the party's level or size, so the bands above are close together on purpose. Encounters made this way were checked end to end: easy fights cost parties about 12% of their hit points, medium 18%, hard 28% and deadly 45%. <!-- reports/sim/generated_check.md -->
3. **Mix the roles.** Start with the front line (brutes, soldiers, skirmishers). Add a **caster** once there are three or more monsters, and a **healer** or **leader** in bigger fights. Fill the last half point with a minion.
4. **Add a twist** if you like: a Rare wandering in, or a second wave that arrives on round 3.

---

## The Families

Each family lists its **locations**, its **levels**, its creature **type**, its **allies**, and its members. A member's **Where** column narrows the family's locations (blank means anywhere the family lives). In family names, **{V}** stands for the family's variant, such as the troll tribe of that region.

### Kobolds

*Candle-headed tunnel-diggers who swarm anyone who walks into their mine. "You no take candle!"*

**Locations:** cave, mountains, forest · **Levels:** 1–6 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Kobold Vermin | minion | 1–4 | Humanoid | | *Rusty dagger* (piercing). **Scurry.** Moving away from a creature doesn't provoke its opportunity attacks. |
| Kobold Laborer | brute | 1–5 | Humanoid | | *Pickaxe* (bludgeoning). **Candle on the Head.** Darkvision 60 ft. When it becomes Bloodied, it shouts, and the nearest kobold not yet fighting joins next round. |
| Kobold Tunneler | skirmisher | 2–6 | Humanoid | cave, mountains | *Pick* (piercing). **Side Tunnel.** Once per fight, it ducks into a tunnel and reappears next to any creature within 30 ft at the start of its next turn. |
| Kobold Geomancer | caster | 2–6 | Humanoid | | *Staff* (bludgeoning). **Fire Bolt** (bolt, fire). |
| Kobold Taskmaster | leader | 3–6 | Humanoid | | *Whip* (slashing). **Dig Faster!** Bonus action: one kobold within 30 ft moves up to its speed. |
| Goldtooth | rare | 3–6 | Humanoid | cave | *Big pick* (piercing). **Shiny!** It has advantage on attacks against a creature carrying gold it can see. It drops a pouch of gold (2d6 × 10 copper per level) as well as its item. |

**Hooks:** A dig site lit by candle stubs, and the miners want it back. · Kobolds have tunneled into a farm's root cellar. · A kobold drags a wax-sealed crate into a side passage.

### Gnolls

*Hyena-faced raiders who loot farms and caravans in packs. They yip to each other in battle.*

**Locations:** grassland, farmland, forest, mountains · **Levels:** 2–9 · **Allies:** Hyenas, Defias Brotherhood

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Gnoll Scavenger | skirmisher | 2–7 | Humanoid | | *Spear* (piercing). **Pack Tactics.** Advantage on attack rolls against a creature that has another gnoll within 5 ft of it. |
| Gnoll Brute | brute | 3–9 | Humanoid | | *Flail* (bludgeoning). **Rampage.** Once per fight, when it drops a creature to 0 hit points, it moves up to half its speed and attacks again. |
| Gnoll Poacher | archer | 2–8 | Humanoid | | *Shortbow* (piercing, ranged). **Hamstring Shot.** Once per fight, a hit also reduces the target's speed by 10 ft until the end of its next turn. |
| Gnoll Mystic | caster | 3–9 | Humanoid | | *Bone staff* (bludgeoning). **Shadow Bolt** (bolt, shadow). |
| Gnoll Packmaster | leader | 4–9 | Humanoid | | *Axe* (slashing). **Blood Frenzy.** When an ally within 30 ft drops, it can use its reaction to move up to half its speed and attack. |
| Ragemaw the Gutter | rare | 4–9 | Humanoid | | *Cleaver* (slashing). **Gorge.** Bonus action, once per fight: it regains hit points equal to its turn damage. |

**Hooks:** Gnolls have raided a farmstead and are squabbling over the spoils. · A war band camps by a stolen cart, with a captive tied to the wheel. · Bones and banners mark the edge of their hunting ground.

### Hyenas

*Laughing scavengers that follow the gnolls and the hungry places of the world.*

**Locations:** grassland, desert, mountains · **Levels:** 2–20 · **Allies:** Gnolls

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Hyena Whelp | minion | 2–15 | Beast | | *Bite* (piercing). **Pack Tactics.** Advantage on attack rolls against a creature that has another hyena within 5 ft of it. |
| Hyena | skirmisher | 2–20 | Beast | | *Bite* (piercing). **Rending Laugh.** Its first hit each fight makes the target's next attack roll have disadvantage. |
| Bonepaw Matriarch | leader | 4–20 | Beast | | *Bite* (piercing). **Call the Pack.** Once per fight, as an action, one Hyena Whelp per two characters joins the fight next round. |

**Hooks:** Hyenas circle a broken-down caravan. · Laughter echoes from a gully full of bones.

### Murlocs

*Fish-men of every shore, who attack in screaming waves. "Mrrglglglgl!"*

**Locations:** coast, swamp · **Levels:** 1–12 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Murloc Minnow | minion | 1–7 | Humanoid | | *Claws* (slashing). **Amphibious.** Breathes air and water; swim speed 40 ft. |
| Murloc Tidehunter | skirmisher | 1–10 | Humanoid | | *Spear* (piercing). **Mrglgl!** When it hits, every murloc within 30 ft that hears it moves 5 ft toward the target. |
| Murloc Netter | soldier | 2–10 | Humanoid | | *Club* (bludgeoning). **Net.** Once per fight, instead of an attack: one creature within 15 ft makes an Agility save or is Restrained (escape DC equals its save DC). |
| Murloc Spearthrower | archer | 2–11 | Humanoid | | *Thrown spear* (piercing, ranged). **Amphibious.** Breathes air and water; swim speed 40 ft. |
| Murloc Oracle | healer | 2–12 | Humanoid | | *Coral staff* (bludgeoning). **Healing Wave** (heal). **Lightning Shield.** The first creature to hit it in melee each round takes nature damage equal to a quarter of its turn damage. |
| Old Murk-Eye | rare | 3–8 | Humanoid | coast | *Rusty trident* (piercing). **Call of the Deep.** Once per fight, two Murloc Minnows burst out of the water next to him. |

**Hooks:** A row of mud huts on the shore, and the fishermen's nets are missing. · Something has been eating the village's lobster traps. · The tide comes in, and so do the murlocs.

### Defias Brotherhood

*Unpaid stonemasons turned bandits, in red masks, with a grudge against Stormwind.*

**Locations:** farmland, cave, coast, ruins, forest · **Levels:** 2–10 · **Allies:** Gnolls

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Defias Thug | brute | 2–7 | Humanoid | | *Club* (bludgeoning). **Dirty Fighting.** Advantage on attacks against a creature that is Prone or Restrained. |
| Defias Footpad | skirmisher | 2–9 | Humanoid | | *Dagger* (piercing). **Ambush.** It starts the fight hidden if it can, and its first attack has advantage and deals extra damage equal to half its turn damage. |
| Defias Highwayman | archer | 3–10 | Humanoid | | *Light crossbow* (piercing, ranged). **Stand and Deliver.** Advantage on attacks against a creature that hasn't acted yet this fight. |
| Defias Wizard | caster | 3–9 | Humanoid | | *Staff* (bludgeoning). **Fireball** (bolt, fire). **Frost Armor.** A creature that hits it in melee has its speed reduced by 10 ft until the end of its turn. |
| Harvest Golem | brute | 3–8 | Mechanical | farmland | *Scythe arm* (slashing). **Clockwork.** Immune to poison, bleeding, Fear and charm. |
| Defias Overseer | leader | 4–10 | Humanoid | | *Shortsword* (piercing). **For the Brotherhood!** Once per fight, as a bonus action, each ally within 30 ft gains temporary hit points equal to its turn damage ÷ 2. |
| Ironjaw the Collector | rare | 4–10 | Humanoid | | *Spiked club* (bludgeoning). **Shakedown.** On a hit, the target drops one item it holds (its choice) unless it succeeds on a Strength save. |

**Hooks:** A farmhouse has been taken over, and lanterns flash a signal from the barn. · Red-masked figures unload crates at a mine entrance. · A tollgate on the road, and the toll is everything you carry.

### Venture Company

*Goblin profiteers who strip-mine and clear-cut anything that's worth money. Time is money, friend!*

**Locations:** forest, mountains, cave, desert · **Levels:** 5–14 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Venture Co. Laborer | minion | 5–12 | Humanoid | | *Wrench* (bludgeoning). **Union Rules.** When another laborer drops, it flees unless a leader is in sight. |
| Venture Co. Enforcer | soldier | 5–14 | Humanoid | | *Axe* (slashing). **Bodyguard.** Reaction: when a creature within 5 ft is hit, it takes the hit instead. |
| Venture Co. Geologist | caster | 6–14 | Humanoid | | *Hammer* (bludgeoning). **Dynamite** (blast, fire). |
| Venture Co. Shredder | brute | 8–14 | Mechanical | forest, mountains | *Saw blades* (slashing). **Clockwork.** Immune to poison, bleeding, Fear and charm. When it drops, its pilot (a Laborer) climbs out. |
| Venture Co. Foreman | leader | 6–14 | Humanoid | | *Pistol* (piercing, ranged). **Time Is Money!** Bonus action: one ally within 30 ft makes one weapon attack. |
| Overseer Grizzik | rare | 8–14 | Humanoid | | *Gold-plated wrench* (bludgeoning). **Hire Muscle.** Once per fight, he tosses gold on the ground; two Venture Co. Laborers join the fight next round. |

**Hooks:** A logging camp is chewing through an ancient grove. · A goblin dig site, with a big sign: NO TRESPASSING (THIS MEANS YOU). · A Shredder is stuck in the mud, and its pilot is very angry.

### Wolves

*Packs that hunt every wild place, from the timber of Elwynn to the snows of Winterspring.*

**Locations:** forest, grassland, farmland, mountains, snow · **Levels:** 1–20 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Young Wolf | minion | 1–5 | Beast | forest, grassland, farmland | *Bite* (piercing). **Pack Tactics.** Advantage on attack rolls against a creature that has another wolf within 5 ft of it. |
| Timber Wolf | skirmisher | 1–9 | Beast | forest, farmland, mountains | *Bite* (piercing). **Trip.** Once per turn, when it hits, the target makes a Strength save or falls Prone. |
| Prairie Wolf | skirmisher | 1–8 | Beast | grassland | *Bite* (piercing). **Pack Tactics.** Advantage on attack rolls against a creature that has another wolf within 5 ft of it. |
| Winter Wolf | skirmisher | 1–20 | Beast | snow | *Bite* (frost). **Trip.** Once per turn, when it hits, the target makes a Strength save or falls Prone. |
| Worg | brute | 6–16 | Beast | forest, mountains | *Bite* (piercing). **Savage Bite.** When it hits a Prone creature, the hit deals extra damage equal to half its turn damage. |
| Pack Alpha | leader | 3–20 | Beast | | *Bite* (piercing). **Howl.** Once per fight, as a bonus action, each other wolf within 60 ft moves up to its speed. |
| Gruff Swiftbite | rare | 2–5 | Beast | forest, farmland | *Bite* (piercing). **Swift.** Speed 50 ft, and it can take the Dash action as a bonus action. |

**Hooks:** Howling at dusk, and the sheep are gone. · Wolves gather around something dead in the snow. · A trapper's camp, abandoned in a hurry.

### Spiders

*Venomous weavers of the dark woods and deep caves, from spiderlings to brood mothers.*

**Locations:** forest, cave, undead, jungle, swamp · **Levels:** 1–20 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Spiderling | minion | 1–12 | Beast | | *Bite* (nature). **Spider Climb.** Climbs walls and ceilings. |
| Webwood Lurker | skirmisher | 1–10 | Beast | forest, jungle | *Bite* (piercing). **Web Drop.** It starts the fight on the ceiling or in the canopy; its first attack has advantage. |
| Mine Spider | brute | 2–10 | Beast | cave | *Bite* (piercing). **Venom.** On a hit, the target makes a Stamina save or is Poisoned until the end of its next turn. |
| Venom Spitter | archer | 3–20 | Beast | | *Spit venom* (nature, ranged). **Corrosive.** A creature hit by it has −1 AC until the end of its next turn (doesn't stack). |
| Carrion Weaver | caster | 6–20 | Beast | undead, swamp, cave | *Bite* (piercing). **Web Spray** (hex, nature, Restrained). |
| Brood Mother | leader | 4–20 | Beast | | *Bite* (nature). **Brood.** When it becomes Bloodied, two Spiderlings hatch next to it. |
| Mother Fang | rare | 3–6 | Beast | forest, cave | *Bite* (nature). **Web.** Once per fight, as an action: each creature in a 15-ft cone makes an Agility save or is Restrained (escape DC equals her save DC). |

**Hooks:** Webs stretch across the road, with a cocoon in them that still moves. · The mine went quiet a week ago. · Tiny spiders pour out of a crack in the wall.

### Boars

*Bristling, short-tempered and tasty. Hunters, cooks and quilboar all love them.*

**Locations:** grassland, farmland, forest, mountains, desert · **Levels:** 1–10 · **Allies:** Quilboar

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Young Boar | minion | 1–5 | Beast | | *Tusks* (piercing). **Skittish.** It flees when Bloodied unless cornered. |
| Bristleback Boar | brute | 1–8 | Beast | | *Tusks* (piercing). **Charge.** If it moves at least 20 ft straight toward a target and hits, the target makes a Strength save or falls Prone. |
| Goretusk | brute | 4–10 | Beast | farmland, grassland | *Tusks* (piercing). **Relentless.** Once per fight, when it drops to 0 hit points, it drops to 1 instead. |
| Mountain Boar | soldier | 5–10 | Beast | mountains | *Tusks* (piercing). **Thick Hide.** Minor resistance to physical damage. |

**Hooks:** A farmer offers silver for every goretusk snout. · Boars have trampled a field flat, and they're still there.

### Quilboar

*Thorny boar-folk of the Barrens, led by their geomancers and the strange magic of the razorfen vines.*

**Locations:** grassland, desert, cave · **Levels:** 2–11 · **Allies:** Boars

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Razormane Quilboar | brute | 2–9 | Humanoid | | *Spiked club* (bludgeoning). **Thorny Hide.** A creature that grapples it, or hits it with an unarmed strike, takes piercing damage equal to a quarter of its turn damage. |
| Razormane Defender | soldier | 2–11 | Humanoid | | *Spear* (piercing). **Shield Wall.** Reaction: +2 AC against one attack. |
| Razormane Hunter | archer | 2–10 | Humanoid | | *Javelins* (piercing, ranged). **Boar Companion.** Once per fight, a Young Boar joins it. |
| Razormane Thornweaver | caster | 3–11 | Humanoid | | *Staff* (bludgeoning). **Thorns** (bolt, nature). |
| Razormane Mystic | healer | 3–11 | Humanoid | | *Staff* (bludgeoning). **Healing Wave** (heal). |
| Razormane Battleguard | leader | 4–11 | Humanoid | | *Great axe* (slashing). **Warcry.** Once per fight, as a bonus action, allies within 30 ft gain advantage on their next attack. |
| Snort the Heckler | rare | 4–8 | Humanoid | grassland | *Club* (bludgeoning). **Heckle.** Bonus action: one creature within 30 ft makes a Spirit save or is Taunted by him until the end of its next turn. |

**Hooks:** A kraal of thorny brambles in the middle of the savanna. · Quilboar raiders have hit a caravan and are dragging it home. · A geomancer chants to the earth, and the ground shakes.

### Bears

*Big, solitary and protective. A bear with cubs is the most dangerous animal in the forest.*

**Locations:** forest, mountains, snow · **Levels:** 2–19 · **Allies:** Furbolgs

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Bear Cub | minion | 2–10 | Beast | | *Bite* (piercing). **Mother's Call.** While a cub is in danger, its mother has advantage on attack rolls. |
| Black Bear | brute | 2–10 | Beast | forest | *Claws* (slashing). **Maul.** When both its attacks hit one creature in a turn (or its only attack, at levels 1–4), the target is grappled. |
| Grizzly Bear | brute | 6–15 | Beast | forest, mountains | *Claws* (slashing). **Maul.** When both its attacks hit one creature in a turn, the target is grappled. |
| Ice Claw Bear | brute | 12–19 | Beast | snow | *Claws* (frost). **Thick Fur.** Minor resistance to frost and physical damage. |
| Elder Bear | leader | 6–19 | Beast | | *Claws* (slashing). **Roar.** Once per fight, as an action: each creature within 30 ft makes a Spirit save or is Frightened until the end of its next turn. |

**Hooks:** A bear has moved into the woodcutters' hut. · Fresh claw marks on a tree, higher than a tall man can reach.

### Raptors

*Fast, clever pack hunters with sickle claws, from the Barrens to Un'Goro.*

**Locations:** grassland, jungle, swamp · **Levels:** 3–20 · **Allies:** Trolls

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Raptor Hatchling | minion | 3–20 | Beast | | *Bite* (piercing). **Pack Tactics.** Advantage on attack rolls against a creature that has another raptor within 5 ft of it. |
| Sunscale Scytheclaw | skirmisher | 3–12 | Beast | grassland, swamp | *Sickle claw* (slashing). **Pounce.** If it moves at least 20 ft straight toward a creature and hits, the target makes a Strength save or falls Prone. |
| Lashtail Raptor | skirmisher | 9–17 | Beast | jungle | *Sickle claw* (slashing). **Pounce.** If it moves at least 20 ft straight toward a creature and hits, the target makes a Strength save or falls Prone. |
| Ravasaur | brute | 14–20 | Beast | jungle | *Venomous bite* (nature). **Venom.** On a hit, the target makes a Stamina save or is Poisoned until the end of its next turn. |
| Raptor Packleader | leader | 5–20 | Beast | | *Sickle claw* (slashing). **Cunning.** It and every raptor within 30 ft can take the Disengage action as a bonus action. |

**Hooks:** Shrieks in the tall grass, coming from both sides. · A nest of eggs, and the parents are close.

### Crocolisks

*Armored ambushers that wait in the shallows.*

**Locations:** swamp, coast, jungle · **Levels:** 4–17 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Young Crocolisk | minion | 4–12 | Beast | | *Bite* (piercing). **Hold Breath.** It can stay underwater for an hour; it starts the fight hidden in the water. |
| Crocolisk | soldier | 4–17 | Beast | | *Bite* (piercing). **Death Roll.** On a hit, the target is grappled; while it holds a creature, it can only bite that one. |
| Mottled Snapjaw | brute | 8–17 | Beast | | *Bite* (piercing). **Ambush.** Its first attack each fight has advantage. |

**Hooks:** The ford looks shallow. It isn't. · Logs in the river, and one of them blinks.

### Harpies

*Shrieking bird-women who nest on high rocks and dive on travelers below.*

**Locations:** mountains, desert, grassland · **Levels:** 3–12 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Harpy Ambusher | skirmisher | 3–12 | Humanoid | | *Talons* (slashing). **Flyby.** Fly speed 50 ft; it doesn't provoke opportunity attacks when it flies out of reach. |
| Harpy Slayer | brute | 4–12 | Humanoid | | *Talons* (slashing). **Dive.** If it flies at least 20 ft down toward a creature and hits, the hit deals extra damage equal to half its turn damage. |
| Harpy Windwitch | caster | 4–12 | Humanoid | | *Talons* (slashing). **Lightning Bolt** (bolt, nature). |
| Harpy Matriarch | leader | 5–12 | Humanoid | | *Talons* (slashing). **Piercing Shriek.** Once per fight, as an action: each creature within 30 ft makes a Stamina save or is Deafened and can't concentrate until the end of its next turn. |
| Serena Bloodfeather | rare | 6–10 | Humanoid | | *Talons* (slashing). **Feather Storm.** Once per fight, as an action, she flies up to her speed, attacking every creature she passes once. |

**Hooks:** Feathers and bones under a rocky spire. · A shriek, and the pack mule bolts.

### Centaurs

*Fast, proud and hostile to everyone, they hunt across the Barrens and Desolace.*

**Locations:** grassland, desert · **Levels:** 5–13 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Centaur Outrunner | archer | 5–13 | Humanoid | | *Longbow* (piercing, ranged). **Gallop.** Speed 50 ft. |
| Centaur Marauder | brute | 5–13 | Humanoid | | *Spear* (piercing). **Trample.** If it moves at least 20 ft straight toward a creature and hits, the target makes a Strength save or falls Prone, and it can make one hoof attack against it as a bonus action. |
| Centaur Windchaser | skirmisher | 5–13 | Humanoid | | *Saber* (slashing). **Gallop.** Speed 50 ft. |
| Centaur Stormseer | caster | 6–13 | Humanoid | | *Staff* (bludgeoning). **Lightning Bolt** (bolt, nature). |
| Centaur Khan | leader | 7–13 | Humanoid | | *Great axe* (slashing). **Charge Order.** Once per fight, as a bonus action, each ally within 60 ft moves up to its speed. |
| Warlord Kolkanis | rare | 7–13 | Humanoid | | *War axe* (slashing). **Thundering Hooves.** Once per fight, as an action: each creature within 10 ft makes a Strength save or falls Prone and takes his turn damage. |

**Hooks:** Hoofbeats, then arrows from the ridge. · A centaur camp with stolen kodos penned behind it.

### Trolls

*Tribes of the old Gurubashi and Amani empires, cunning and cruel, with voodoo witch doctors and axe throwers.*

**Locations:** snow, forest, mountains, jungle, ruins · **Levels:** 1–17 · **Allies:** Raptors
**Variants:** Frostmane (snow; 1–8), Witherbark (forest, mountains, ruins; 8–15), Skullsplitter (jungle, ruins; 10–17)

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| {V} Headhunter | skirmisher | 1–17 | Humanoid | | *Glaive* (slashing). **Troll Regeneration.** At the start of its turn it regains hit points equal to a quarter of its turn damage, unless it took fire damage since its last turn. |
| {V} Axe Thrower | archer | 1–17 | Humanoid | | *Throwing axes* (slashing, ranged). **Troll Regeneration.** At the start of its turn it regains hit points equal to a quarter of its turn damage, unless it took fire damage since its last turn. |
| {V} Berserker | brute | 2–17 | Humanoid | | *Great axe* (slashing). **Berserk.** While Bloodied, it has advantage on attack rolls and attacks against it have advantage. |
| {V} Witch Doctor | healer | 2–17 | Humanoid | | *Shrunken-head staff* (bludgeoning). **Healing Ward** (heal). **Hex of Weakness** (hex, shadow, Poisoned). |
| {V} Shadow Hunter | caster | 4–17 | Humanoid | | *Spear* (piercing). **Shadow Bolt** (bolt, shadow). |
| {V} Warlord | leader | 4–17 | Humanoid | | *Axe* (slashing). **Blood Fury.** Once per fight, as a bonus action, it and each troll within 30 ft adds half its turn damage to its next hit. |

**Hooks:** Skulls on spikes mark the edge of the tribe's land. · Drums at night, and a fire on the hill. · A ritual is underway at a ruined altar.

### Ogres

*Huge, hungry and not very bright, except for the mages. Some have two heads, and the heads argue.*

**Locations:** mountains, swamp, desert, grassland, forest · **Levels:** 7–18 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Ogre Brute | brute | 7–18 | Giant | | *Great club* (bludgeoning). **Smash.** When it hits, the target makes a Strength save or is pushed 10 ft and falls Prone. |
| Ogre Mauler | soldier | 8–18 | Giant | | *Mace and shield* (bludgeoning). **Big.** It can make an opportunity attack against each creature that leaves its reach, without using its reaction. |
| Ogre Mage | caster | 8–18 | Giant | | *Staff* (bludgeoning). **Fireball** (blast, fire). **Two Heads.** It can't be surprised, and has advantage on saves against being Frightened or Charmed. |
| Ogre Lord | leader | 9–18 | Giant | | *Huge axe* (slashing). **Me Smash Too!** When an ally ogre within 30 ft hits, it can use its reaction to move up to half its speed. |
| Mug'thol the Mouth | rare | 10–18 | Giant | | *Tree trunk* (bludgeoning). **Hungry.** Once per fight, as an action, he grapples a Medium or smaller creature and bites it for his turn damage. |

**Hooks:** A cave mouth stinks of roasting meat. · Two ogre heads loudly disagree about whether you're food. · A broken bridge, with a toll-ogre under it.

### Troggs

*Stone-skinned cave brutes who burst out of the deep places, smashing everything with bones and rocks.*

**Locations:** cave, mountains, ruins · **Levels:** 2–13 · **Allies:** none
**Variants:** Rockjaw (cave, mountains; 2–7), Stonesplinter (cave, mountains; 4–10), Shadowforge (ruins, cave; 9–13)

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| {V} Trogg | minion | 2–13 | Humanoid | | *Club* (bludgeoning). **Stone Skin.** Minor resistance to physical damage. |
| {V} Bonesnapper | brute | 2–13 | Humanoid | | *Bone club* (bludgeoning). **Shatter.** On a hit against a creature wearing medium or heavy armor, the target's AC drops by 1 until it finishes a short rest (once per creature). |
| {V} Skullthumper | soldier | 3–13 | Humanoid | | *Stone mace* (bludgeoning). **Stone Skin.** Minor resistance to physical damage. |
| {V} Geomancer | caster | 3–13 | Humanoid | | *Rock staff* (bludgeoning). **Rock Shards** (blast, physical). |
| {V} Chieftain | leader | 4–13 | Humanoid | | *Great maul* (bludgeoning). **Ground Pound.** Once per fight, as an action: each creature within 10 ft makes a Strength save or falls Prone. |

**Hooks:** The tunnel walls are freshly broken, from the inside. · A dwarven dig site has gone silent.

### The Scourge

*The Lich King's undead armies: rotting ghouls, skeletons, banshees and the cultists who serve them.*

**Locations:** undead, farmland, ruins, snow, forest · **Levels:** 1–20 · **Allies:** Spiders

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Rotting Dead | minion | 1–12 | Undead | | *Claws* (slashing). **Undead.** Immune to bleeding and poison. |
| Skeletal Warrior | soldier | 1–20 | Undead | | *Rusty sword* (slashing). **Brittle.** Vulnerable to bludgeoning damage. Immune to bleeding and poison. |
| Ghoul | brute | 3–20 | Undead | | *Claws* (slashing). **Paralyzing Touch.** Once per turn, when it hits, the target makes a Stamina save or is Paralyzed until the end of its next turn. Elves are immune. |
| Skeletal Archer | archer | 3–20 | Undead | | *Shortbow* (piercing, ranged). **Undead.** Immune to bleeding and poison. |
| Cult of the Damned Necromancer | caster | 4–20 | Humanoid | | *Bone staff* (bludgeoning). **Shadow Bolt** (bolt, shadow). **Raise Dead.** When a creature within 30 ft dies, it can use its reaction to raise it as a Rotting Dead under its control. |
| Wailing Banshee | caster | 8–20 | Undead | undead, ruins, forest | *Chilling touch* (shadow). **Wail** (hex, shadow, Frightened). **Incorporeal.** It can move through creatures and objects. |
| Abomination | brute | 12–20 | Undead | | *Hook and cleaver* (slashing). **Poison Cloud.** Each creature that starts its turn within 5 ft of it takes nature damage equal to a quarter of its turn damage. |
| Scourge Commander | leader | 6–20 | Undead | | *Runeblade* (frost). **Unholy Command.** Once per fight, as a bonus action, each undead ally within 30 ft makes one attack. |
| Baron Sorrowfang | rare | 8–20 | Undead | | *Runeblade* (shadow). **Life Drain.** When he hits, he regains hit points equal to half the damage dealt. |

**Hooks:** A farm where nothing grows, and the farmer is still walking. · A cult meets in a crypt by candlelight. · A plague cauldron bubbles in the middle of the village.

### Scarlet Crusade

*Zealots who see the plague in everyone. They burn first and ask questions never.*

**Locations:** undead, farmland, ruins, forest · **Levels:** 4–20 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Scarlet Footman | soldier | 4–20 | Humanoid | | *Longsword* (slashing). **Shield Block.** Reaction: reduce the damage of one hit by its turn damage ÷ 2. |
| Scarlet Zealot | brute | 4–20 | Humanoid | | *Mace* (bludgeoning). **Fanatic.** It has advantage on saves against being Frightened or Charmed. |
| Scarlet Tracker | archer | 4–20 | Humanoid | | *Longbow* (piercing, ranged). **Mark of the Faithless.** Its first hit each fight marks the target: the next ally's attack against it has advantage. |
| Scarlet Sorcerer | caster | 5–20 | Humanoid | | *Staff* (bludgeoning). **Fireball** (bolt, fire). |
| Scarlet Chaplain | healer | 5–20 | Humanoid | | *Mace* (bludgeoning). **Holy Light** (heal). **Power Word: Shield** (ward). |
| Scarlet Commander | leader | 6–20 | Humanoid | | *Longsword* (holy). **Crusader Strike.** Once per turn, a hit against undead deals extra holy damage equal to half its turn damage. |
| High Inquisitor Valdric | rare | 8–20 | Humanoid | | *Mace* (holy). **Purge the Unclean.** Once per fight, as an action: each creature within 15 ft makes a Spirit save, taking his turn damage in holy damage on a failure, or half on a success. |

**Hooks:** A checkpoint where the Crusade questions everyone. · A village burns, and the Crusade calls it mercy. · A Scarlet patrol has cornered an innocent traveler.

### Elementals

*Fire, earth, water and air, torn loose from the Elemental Plane, or bound by someone who shouldn't have.*

**Locations:** volcanic, desert, mountains, cave, coast, swamp · **Levels:** 5–20 · **Allies:** Dark Iron Dwarves
**Variants:** Fire (volcanic, desert; fire), Earth (mountains, cave; bludgeoning), Water (coast, swamp; frost), Air (desert, mountains; nature)

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Lesser {V} Elemental | minion | 5–18 | Elemental | | *Slam* ({school}). **Elemental.** Immune to bleeding and poison, and can't be Frightened or Charmed. |
| {V} Elemental | brute | 5–20 | Elemental | | *Slam* ({school}). **Elemental Body.** Minor resistance to its own school; immune to bleeding and poison. |
| {V} Spirit | skirmisher | 7–20 | Elemental | | *Lash* ({school}). **Elemental.** Immune to bleeding and poison, and can't be Frightened or Charmed. |
| {V} Elemental Caller | caster | 8–20 | Elemental | | *Slam* ({school}). **Elemental Burst** (blast, {school}). |
| Greater {V} Elemental | leader | 9–20 | Elemental | | *Slam* ({school}). **Surge.** When it becomes Bloodied, each creature within 10 ft takes damage of its school equal to its turn damage ÷ 2. |

**Hooks:** The air shimmers, and the rocks get up. · An altar of the Twilight's Hammer, still warm. · A storm that moves against the wind.

### Dark Iron Dwarves

*The Shadowforge clan of Blackrock Mountain: fire-worshipers, rifle-masters and servants of Ragnaros.*

**Locations:** volcanic, mountains, cave · **Levels:** 9–19 · **Allies:** Elementals, Black Dragonflight

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Dark Iron Watchman | soldier | 9–19 | Humanoid | | *Hammer and shield* (bludgeoning). **Stoneform.** Once per fight, as a bonus action: minor resistance to all damage and immunity to Poisoned until the end of its next turn. |
| Dark Iron Rifleman | archer | 9–19 | Humanoid | | *Rifle* (piercing, ranged). **Aimed Shot.** Once per fight, its attack has advantage and deals extra damage equal to half its turn damage. |
| Dark Iron Sapper | skirmisher | 9–19 | Humanoid | | *Pick* (piercing). **Bomb.** Once per fight, as an action: each creature in a 10-ft radius within 30 ft makes an Agility save, taking fire damage equal to its turn damage on a failure, or half on a success. |
| Dark Iron Fireguard | brute | 10–19 | Humanoid | volcanic | *Burning hammer* (fire). **Fire-Touched.** Minor resistance to fire. |
| Dark Iron Sorcerer | caster | 10–19 | Humanoid | | *Staff* (bludgeoning). **Fire Blast** (bolt, fire). |
| Dark Iron Taskmaster | leader | 11–19 | Humanoid | | *Whip* (fire). **Crack the Whip.** Bonus action: one ally within 30 ft makes one weapon attack. |
| Gorosh the Searing | rare | 12–19 | Humanoid | | *Molten hammer* (fire). **Magma Splash.** When he hits, each other creature within 5 ft of the target takes fire damage equal to a quarter of his turn damage. |

**Hooks:** A forge glows in the dark, guarded by rifles. · Dwarves in iron masks chant to a pool of lava. · A mine cart rumbles past, loaded with something that ticks.

### Naga

*Serpentine descendants of the Highborne, risen from the sea to reclaim the coasts and the sunken cities.*

**Locations:** coast, ruins, swamp · **Levels:** 9–19 · **Allies:** Highborne Spirits

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Naga Myrmidon | brute | 9–19 | Humanoid | | *Trident* (piercing). **Tail Lash.** Bonus action, Cooldown: one creature within 10 ft makes a Strength save or falls Prone. |
| Naga Razortail | skirmisher | 9–19 | Humanoid | | *Twin blades* (slashing). **Amphibious.** Breathes air and water; swim speed 40 ft. |
| Naga Explorer | archer | 9–19 | Humanoid | | *Coral bow* (piercing, ranged). **Amphibious.** Breathes air and water; swim speed 40 ft. |
| Naga Siren | caster | 10–19 | Humanoid | | *Dagger* (piercing). **Frost Bolt** (bolt, frost). **Siren Song** (hex, arcane, Charmed). |
| Naga Sea Witch | healer | 10–19 | Humanoid | | *Staff* (bludgeoning). **Tidal Mend** (heal). |
| Naga Tide Lord | leader | 11–19 | Humanoid | | *Glaive* (slashing). **Riptide.** Once per fight, as an action: each creature in a 30-ft line makes a Strength save or is pulled 15 ft toward it. |
| Lady Szallah | rare | 12–19 | Humanoid | | *Coral glaive* (frost). **Mirror Image.** Once per fight, when she becomes Bloodied, two images appear; the next two attacks against her hit an image and miss. |

**Hooks:** Statues of serpent-women rise out of the surf at low tide. · A lighthouse has gone dark. · Old elven ruins, freshly dug up.

### The Burning Legion

*Satyrs, imps, felhounds and demons, wherever the fel has soaked into the land.*

**Locations:** corrupted, forest, ruins, desert · **Levels:** 5–20 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Imp | minion | 5–20 | Demon | | *Firebolt* (fire, ranged). **Blink.** Bonus action, once per fight: it teleports up to 30 ft. |
| Satyr Trickster | skirmisher | 5–19 | Demon | corrupted, forest, ruins | *Twin daggers* (slashing). **Mischief.** Once per fight, it turns invisible until it attacks or until the end of its next turn. |
| Satyr Shadowstalker | skirmisher | 7–20 | Demon | corrupted, forest | *Dagger* (shadow). **Ambush.** It starts the fight hidden if it can, and its first attack has advantage and deals extra damage equal to half its turn damage. |
| Satyr Hellcaller | caster | 6–20 | Demon | | *Staff* (bludgeoning). **Rain of Fire** (blast, fire). |
| Felhound | skirmisher | 9–20 | Demon | | *Bite* (piercing). **Mana Burn.** On a hit, the target loses Mana equal to its level (if it has any) and takes that much shadow damage. |
| Felguard | brute | 13–20 | Demon | | *Fel axe* (fire). **Cleave.** When it drops a creature, it can attack another creature within its reach. |
| Satyr Felsworn | leader | 8–20 | Demon | | *Fel staff* (shadow). **Fel Pact.** Once per fight, as a bonus action, each demon ally within 30 ft gains temporary hit points equal to its turn damage ÷ 2. |
| Prince Raze | rare | 10–20 | Demon | | *Whip of fel* (fire). **Corruption.** When he hits, the target makes a Spirit save or can't regain hit points until the end of its next turn. |

**Hooks:** Trees with green-black sap, and a smell of sulfur. · A summoning circle, half drawn. · Satyrs dance around a corrupted moonwell.

### The Burning Blade

*Orcs who never let go of the demons' gift. They hide in caves and under Orgrimmar, burn fel candles, and plot to give the Horde back to the Legion.*

**Locations:** cave, desert, grassland, volcanic · **Levels:** 1–10 · **Allies:** The Burning Legion

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Burning Blade Acolyte | minion | 1–6 | Humanoid | | *Ritual knife* (piercing). **Last Offering.** When it drops, one ally within 30 ft gains temporary hit points equal to a quarter of its turn damage. |
| Vile Familiar | minion | 1–6 | Demon | | *Firebolt* (fire, ranged). **Bound Servant.** When the cultist who called it drops, it vanishes at the end of its next turn. |
| Burning Blade Cultist | skirmisher | 2–8 | Humanoid | | *Curved dagger* (slashing). **Searing Cut.** A hit against a Bloodied creature deals extra fire damage equal to a quarter of its turn damage. |
| Burning Blade Felsworn | brute | 3–10 | Humanoid | | *Fel-etched axe* (slashing). **Blood Oath.** While Bloodied, its hits deal extra fire damage equal to a quarter of its turn damage. |
| Searing Blade Warlock | caster | 4–10 | Humanoid | | *Staff* (bludgeoning). **Shadow Bolt** (bolt, shadow). **Call Familiar.** Once per fight, as a bonus action, a Vile Familiar appears within 10 ft of it. |
| Burning Blade Enforcer | leader | 4–10 | Humanoid | | *Spiked mace* (bludgeoning). **Hold the Circle.** Reaction: when a creature within 5 ft attacks one of its allies, it makes one weapon attack against that creature. |
| Gazz'uz | rare | 3–8 | Humanoid | cave | *Fel-forged dagger* (shadow). **Demon's Bargain.** The first time he is Bloodied, a Vile Familiar appears beside him and he regains hit points equal to his turn damage. |

**Hooks:** Green candlelight at the back of a cave that should be empty. · A grunt off duty wears a curved dagger he didn't buy in the Drag. · Chanting under the floor of an Orgrimmar storeroom.

### Furbolgs

*Bear-folk who were once wise and peaceful. Many tribes have been corrupted by fel or driven mad.*

**Locations:** forest, corrupted, snow · **Levels:** 1–19 · **Allies:** Bears
**Variants:** Gnarlpine (forest; 1–6), Foulweald (forest, corrupted; 5–10), Deadwood (corrupted; 14–19), Winterfall (snow; 15–19)

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| {V} Ursa | brute | 1–19 | Humanoid | | *Claws* (slashing). **Bear Hug.** When both its attacks hit one creature in a turn (or its only attack, at levels 1–4), the target is grappled. |
| {V} Pathfinder | archer | 1–19 | Humanoid | | *Bow* (piercing, ranged). **Woodland Stride.** Difficult terrain doesn't slow it. |
| {V} Warrior | soldier | 2–19 | Humanoid | | *Club* (bludgeoning). **Thick Fur.** Minor resistance to frost. |
| {V} Shaman | healer | 3–19 | Humanoid | | *Totem staff* (bludgeoning). **Healing Wave** (heal). **Corrupted Totem** (hex, nature, Poisoned). |
| {V} Den Watcher | leader | 4–19 | Humanoid | | *Great club* (bludgeoning). **Rallying Roar.** Once per fight, as a bonus action, each ally within 30 ft gains advantage on its next attack. |

**Hooks:** A furbolg village, half of it twisted by fel. · Peace offerings left at the edge of their woods have been torn apart. · A corrupted totem pulses with green light.

### Silithid

*The insect hordes of Silithus: swarming, burrowing and serving something under the desert.*

**Locations:** desert · **Levels:** 13–20 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Silithid Swarmer | minion | 13–20 | Beast | | *Mandibles* (piercing). **Swarm.** Advantage on attack rolls against a creature that has two or more other silithid within 5 ft of it. |
| Silithid Stinger | skirmisher | 13–20 | Beast | | *Stinger* (nature). **Venom.** On a hit, the target makes a Stamina save or is Poisoned until the end of its next turn. |
| Silithid Reaver | brute | 14–20 | Beast | | *Scythe arms* (slashing). **Burrow.** Burrow speed 20 ft; it can start the fight underground and attack with advantage as it emerges. |
| Silithid Hive Tender | healer | 14–20 | Beast | | *Mandibles* (piercing). **Regurgitate** (heal). |
| Silithid Hive Warden | leader | 15–20 | Beast | | *Scythe arms* (slashing). **Hive Mind.** Each silithid within 60 ft knows where every enemy it can sense is, and can't be surprised. |

**Hooks:** The sand moves under your feet. · A hive spire, humming. · A buzzing cloud on the horizon, getting closer.

### Black Dragonflight

*Deathwing's children and their servants: whelps, dragonspawn and wyrmkin.*

**Locations:** volcanic, mountains · **Levels:** 12–20 · **Allies:** Dark Iron Dwarves

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Black Whelp | minion | 12–20 | Dragonkin | | *Bite* (piercing). **Flame Breath.** Once per fight, instead of attacking: each creature in a 15-ft cone takes fire damage equal to its turn damage (Agility save for half). |
| Black Dragonspawn | brute | 13–20 | Dragonkin | | *Halberd* (slashing). **Flame Buffet.** On a hit, the target takes extra fire damage equal to a quarter of its turn damage. |
| Black Drakonid | soldier | 14–20 | Dragonkin | | *Claws* (slashing). **Scaled.** Minor resistance to fire and physical damage. |
| Black Wyrmkin | caster | 13–20 | Dragonkin | | *Staff* (bludgeoning). **Shadowflame** (bolt, shadow). |
| Black Drake | leader | 15–20 | Dragonkin | | *Bite* (fire). **Flight.** Fly speed 60 ft. **Frightful Presence.** Once per fight, as a bonus action: each creature within 60 ft that can see it makes a Spirit save or is Frightened until the end of its next turn. |
| Scald the Molten | rare | 16–20 | Dragonkin | | *Bite* (fire). **Fire Breath.** Once per fight, as an action: each creature in a 30-ft cone makes an Agility save, taking 1½ × his turn damage in fire damage on a failure, or half on a success. |

**Hooks:** Eggs in a nest of obsidian. · A dragonspawn patrol guards a pass. · Something big circles overhead.

### Scorpids

*Armored desert hunters with a venomous tail. The biggest ones can crack a kodo's shell.*

**Locations:** desert, grassland, volcanic · **Levels:** 1–19 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Scorpid Hatchling | minion | 1–12 | Beast | | *Pincer* (slashing). **Scuttle.** Moving away from a creature doesn't provoke its opportunity attacks. |
| Scorpid Worker | soldier | 1–14 | Beast | | *Pincer* (slashing). **Armored Shell.** Minor resistance to physical damage. |
| Scorpid Stinger | skirmisher | 3–19 | Beast | | *Stinger* (nature). **Venom.** On a hit, the target makes a Stamina save or is Poisoned until the end of its next turn. |
| Scorpid Reaver | brute | 8–19 | Beast | | *Pincers* (slashing). **Grab.** When it hits, the target is grappled. While it holds a creature, its stinger attacks it with advantage. |

**Hooks:** Burrows in the sand, all around the camp. · A dead kodo, picked clean, and its shell is cracked open.

### Yetis and Wendigos

*Shaggy, cave-dwelling beasts of the snowy peaks.*

**Locations:** snow, cave, mountains · **Levels:** 3–17 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Young Wendigo | minion | 3–8 | Beast | | *Claws* (slashing). **Snow Blind.** It starts the fight hidden in snow or in a cave mouth if it can. |
| Wendigo | brute | 3–9 | Beast | | *Claws* (frost). **Chilling Roar.** Once per fight, as a bonus action: each creature within 15 ft makes a Stamina save or its speed is halved until the end of its next turn. |
| Yeti | brute | 8–17 | Beast | | *Fists* (bludgeoning). **Hurl.** When both its attacks hit one creature in a turn, it throws the creature 10 ft; the creature falls Prone. |
| Ferocious Yeti | skirmisher | 9–17 | Beast | | *Claws* (slashing). **Leap.** Its long jump and high jump are both 20 ft. |
| Yeti Patriarch | leader | 10–17 | Beast | | *Fists* (frost). **Avalanche Roar.** Once per fight, as an action: each creature within 30 ft makes a Strength save or falls Prone. |

**Hooks:** Huge footprints lead into a cave. · A broken sled and a lot of fur.

### Bloodsail Buccaneers

*Pirates of the South Seas, raiding coasts and fighting the goblins of Booty Bay.*

**Locations:** coast, jungle · **Levels:** 9–17 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Bloodsail Deckhand | minion | 9–17 | Humanoid | | *Belaying pin* (bludgeoning). **Sea Legs.** It never falls Prone on a ship or in water. |
| Bloodsail Swashbuckler | skirmisher | 9–17 | Humanoid | | *Cutlass* (slashing). **Riposte.** Reaction: when a creature misses it in melee, it attacks that creature. |
| Bloodsail Raider | brute | 9–17 | Humanoid | | *Boarding axe* (slashing). **Boarding Party.** Its first attack each fight has advantage. |
| Bloodsail Sea Dog | archer | 9–17 | Humanoid | | *Flintlock pistol* (piercing, ranged). **Point Blank.** Being within 5 ft of an enemy doesn't give its ranged attacks disadvantage. |
| Bloodsail Mage | caster | 10–17 | Humanoid | | *Staff* (bludgeoning). **Frost Bolt** (bolt, frost). |
| Bloodsail Warlord | leader | 10–17 | Humanoid | | *Cutlass* (slashing). **Hoist the Colors!** Once per fight, as a bonus action, each ally within 30 ft can move up to half its speed. |
| Captain Stillwater | rare | 11–17 | Humanoid | | *Cutlass and pistol* (piercing). **Dirty Trick.** Once per fight, as a bonus action: one creature within 5 ft makes an Agility save or is Blinded until the end of its next turn. |

**Hooks:** A longboat pulls up on the beach at dusk. · A pirate camp with a cage of prisoners. · The tavern brawl spills onto the docks.

### The Syndicate

*Alterac's disgraced nobles and their hired thugs, running smuggling and extortion in the hills.*

**Locations:** farmland, mountains, forest, grassland, ruins · **Levels:** 6–13 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Syndicate Footpad | skirmisher | 6–13 | Humanoid | | *Dagger* (piercing). **Ambush.** It starts the fight hidden if it can, and its first attack has advantage and deals extra damage equal to half its turn damage. |
| Syndicate Mercenary | brute | 6–13 | Humanoid | | *Greatsword* (slashing). **Paid in Full.** It won't flee or surrender while its employer stands. |
| Syndicate Watchman | soldier | 6–13 | Humanoid | | *Halberd* (slashing). **Reach.** Its melee attacks reach 10 ft. |
| Syndicate Marksman | archer | 6–13 | Humanoid | | *Crossbow* (piercing, ranged). **Aimed Shot.** Once per fight, its attack has advantage and deals extra damage equal to half its turn damage. |
| Syndicate Shadow Mage | caster | 7–13 | Humanoid | | *Staff* (bludgeoning). **Shadow Bolt** (bolt, shadow). |
| Syndicate Enforcer | leader | 7–13 | Humanoid | | *Rapier* (piercing). **Make an Example.** When it drops a creature, each enemy within 30 ft makes a Spirit save or is Frightened until the end of its next turn. |
| Lord Falconcrest | rare | 8–13 | Humanoid | | *Rapier* (piercing). **Duelist.** Reaction: +2 AC against one melee attack; if it misses, he attacks back. |

**Hooks:** A ruined manor with new locks on the doors. · Smugglers move crates by moonlight. · A villager pays "protection" money to men in black cloaks.

### Highborne Spirits

*The restless ghosts of night elf nobles, haunting the ruins of their cities ten thousand years after the Sundering.*

**Locations:** ruins, coast, forest · **Levels:** 4–19 · **Allies:** Naga

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Lingering Highborne | minion | 4–19 | Undead | | *Ghostly touch* (arcane). **Incorporeal.** It can move through creatures and objects. |
| Highborne Apparition | caster | 4–19 | Undead | | *Ghostly touch* (arcane). **Arcane Bolt** (bolt, arcane). |
| Wailing Highborne | caster | 6–19 | Undead | | *Ghostly touch* (shadow). **Lament** (hex, shadow, Frightened). |
| Arcane Horror | brute | 8–19 | Undead | | *Lash* (arcane). **Mana Hunger.** When it hits a creature with Mana, the creature loses Mana equal to the horror's level. |
| Highborne Lichling | leader | 10–19 | Undead | | *Staff* (frost). **Arcane Ward.** Once per fight, as a bonus action, each ally within 30 ft gains temporary hit points equal to its turn damage ÷ 2. |

**Hooks:** Moonlit columns in the sea, and voices in an old language. · A ghostly court holds a feast for guests long dead.

### Big Cats

*Lions, tigers, panthers and frostsabers: lone hunters that strike from cover.*

**Locations:** grassland, jungle, forest, snow · **Levels:** 1–20 · **Allies:** none

| Monster | Role | Levels | Type | Where | Abilities |
|---|---|---|---|---|---|
| Savannah Prowler | skirmisher | 1–12 | Beast | grassland | *Claws* (slashing). **Pounce.** If it moves at least 20 ft straight toward a creature and hits, the target makes a Strength save or falls Prone. |
| Nightsaber | skirmisher | 1–10 | Beast | forest | *Claws* (slashing). **Prowl.** It starts the fight hidden if it can, and its first attack has advantage. |
| Stranglethorn Tiger | skirmisher | 9–16 | Beast | jungle | *Claws* (slashing). **Pounce.** If it moves at least 20 ft straight toward a creature and hits, the target makes a Strength save or falls Prone. |
| Shadowmaw Panther | brute | 10–20 | Beast | jungle | *Claws* (slashing). **Prowl.** It starts the fight hidden if it can, and its first attack has advantage. |
| Frostsaber | brute | 14–19 | Beast | snow | *Claws* (frost). **Prowl.** It starts the fight hidden if it can, and its first attack has advantage. |
| Pride Matriarch | leader | 5–20 | Beast | | *Claws* (slashing). **Rake.** When it hits a Prone creature, it makes one more claw attack against it. |

**Hooks:** The birds have gone quiet. · Tracks circle the camp, then vanish.
