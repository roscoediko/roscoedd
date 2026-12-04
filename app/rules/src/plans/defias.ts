// "The Defias Brotherhood": an adventure for 1st to 10th level, from Northshire Abbey to the Deadmines.
// Original text set in Classic Azeroth. Built from the shape of the classic Westfall story (the People's
// Militia, Moonbrook, the hidden ship) and the usual way a tier-one campaign grows: the bandits the heroes
// fight at first turn out to be the hands of something bigger.

import type { CampaignPlan } from "../campaign";

const kill = (target: string, need: number, text = `${target} slain`) => ({ kind: "kill" as const, target, need, text });
const drop = (text: string, target: string, need: number) => ({ kind: "kill" as const, target, need, text });
const todo = (text: string, need = 1) => ({ kind: "other" as const, need, text });

export const DEFIAS: CampaignPlan = {
  id: "defias-brotherhood",
  title: "The Defias Brotherhood",
  tagline: "Red kerchiefs on the roads, a starving province, and a warship hidden under the earth.",
  levels: "1–10",
  sessions: "10–14 sessions of about 3 hours",
  summary:
    "The heroes arrive at Northshire Abbey as the Defias Brotherhood, bandits in red kerchiefs, begin to strangle Elwynn Forest. "
    + "What starts as clearing kobolds from a vineyard becomes a hunt across Elwynn and into starving Westfall, where the farmers have formed their own militia. "
    + "Clue by clue, the heroes learn that the Brotherhood is no rabble: it is the old Stonemasons' Guild, cheated by the nobles of Stormwind, building a warship in the mines beneath Moonbrook to strike at the city that betrayed them. "
    + "The adventure ends aboard that ship, face to face with Edwin VanCleef, and with a letter in his coat that proves someone in Stormwind's court has been paying for all of it.",
  background:
    "When the orcs burned Stormwind, it was the Stonemasons' Guild who rebuilt it, stone by stone, for years. When the work was done, the House of Nobles refused to pay. "
    + "The masons rioted; in the chaos a noblewoman died, and the guild was outlawed. Their leader, Edwin VanCleef, led them west into Westfall. "
    + "There they became the Defias Brotherhood. Westfall's harvests failed, the Crown looked away, and the Brotherhood grew on the province's hunger: farmhands, deserters and the desperate. "
    + "Now VanCleef's masons have dug the old mines under Moonbrook into a hidden shipyard and are building a warship to sail on Stormwind's harbor.",
  secrets:
    "1. The Brotherhood has a patron at court. Gold reaches VanCleef through a clerk at Stormwind Keep, Ambrin Coyle, who reads every report from the provinces and makes sure the worrying ones go nowhere. "
    + "Coyle is paid by a noble whose name is never written down; the letter in VanCleef's coat proves the arrangement and points at the House of Nobles. (Who the patron is, is left for your sequel.)\n"
    + "2. The Riverpaw gnolls raid Elwynn because the Defias pay them to: every farm they burn is a farm that can't feed the guards.\n"
    + "3. The harvest golems were reprogrammed in a Stormwind guild workshop and smuggled west, by men who used to work beside VanCleef.\n"
    + "4. One of the People's Militia at Sentinel Hill, Corporal Dennick Hale, is a Defias informer. He isn't evil: the Brotherhood holds his brother, and he's terrified.\n"
    + "5. VanCleef is not a monster. He believes Stormwind's nobles are the real thieves, and he has a point. Let the players feel that before they cross swords with him.",
  running: [
    "Grow the threat with the levels. In chapter 1 the Defias are thugs in a vineyard; by chapter 3 they run Westfall; in chapter 4 they have an army and a ship. Make each step feel like a reveal.",
    "Plant the clues early: the abbey's stolen supply map, Defias silver in the gnoll camp, the sewer map in the Tower of Azora, the Stormwind marks on the golem cogs, the clerk who loses the report. Players love connecting them later.",
    "Westfall should hurt. Describe empty farms, refugee children, and Militia volunteers with pitchforks. It makes the Brotherhood's grievance, and the heroes' choice, real.",
    "Use the Quest Library for side work: every chapter lists ready quests, and the app posts them when you start the chapter. Add more from the library whenever the party wants to roam.",
    "Level by milestone: the levels after each chapter are a guide. The app's Grant a level button gives everyone the Level up button at once.",
  ],
  chapters: [
    // ------------------------------------------------------------------ 1
    {
      id: "northshire",
      title: "Chapter 1: Northshire",
      levels: "Level 1 (one session)",
      overview:
        "The heroes are newcomers at Northshire Abbey: recruits, pilgrims or students, sent to learn their trade. The valley is quiet and green, but there are wolves in the treeline, kobolds in the vineyard, and something worse: men in red kerchiefs watching the supply road. "
        + "This chapter teaches the table how the game plays (fights, quests, loot, the bags) and ends with the first real clue: the Defias have a map of the abbey's supply wagons.",
      scenes: [
        { title: "Arrival at the abbey", text: "Start in the abbey courtyard at morning bells. Brother Aldous welcomes the newcomers and has more chores than hands. Introduce Ranger Tessa Holloway (wolves), Quartermaster Lowell Barr (supplies) and Brother Aldous himself (kobolds in the vineyard, bandages). Let each hero pick up two or three quests: the app posts them when you start the chapter." },
        { title: "The vineyard", text: "The kobolds in the vineyard are a nuisance, but at dusk the heroes spot three men in red kerchiefs among the vines, watching the road. The thugs fight if cornered. One carries a folded map of the abbey's supply route, with the wagons' days marked. Give the players the handout 'The Vineyard Map'." },
        { title: "The road to Goldshire", text: "Quartermaster Barr asks the heroes to take the abbey's monthly crate of mead to the Lion's Pride Inn in Goldshire, and to show the map to Marshal Dughan there. On the road, a wolf pack (or the Defias, if the players were noisy) tests them. Chapter 2 begins when they reach Goldshire." },
      ],
      npcs: [
        { id: "aldous", name: "Brother Aldous", role: "Abbey steward", where: "Northshire Abbey", description: "A round, cheerful monk with ink-stained fingers and a list of chores that never ends.",
          voice: "Warm, fussy, quotes scripture slightly wrong. Calls everyone 'child', whatever their age.", dmNotes: "Knows the abbey's supply wagons have been robbed twice this season and has kept quiet so as not to frighten the novices. Admits it if the heroes show him the map.",
          look: "a plump middle-aged human monk in brown and white abbey robes, tonsured, kind face, ink-stained fingers, holding a ledger" },
        { id: "tessa", name: "Ranger Tessa Holloway", role: "Northshire's ranger", where: "The valley's edge", description: "A lean, weathered ranger with a longbow and a hound that never barks.",
          voice: "Few words. Answers questions with questions. Respects people who are quiet in the woods.", dmNotes: "Her brother farms in Westfall and hasn't written in two months. If the heroes go west in chapter 3, she asks them to look for the Holloway farm (it's been burned; her brother is with the Militia).",
          look: "a lean weathered human woman ranger in green and brown leathers, auburn braid, longbow over her shoulder, a grey hound at her side" },
        { id: "barr", name: "Quartermaster Lowell Barr", role: "Abbey quartermaster", where: "Northshire Abbey stores", description: "A one-armed former soldier who counts everything twice.",
          voice: "Gruff, precise, secretly soft-hearted. Talks about 'the old war' at the slightest excuse.", dmNotes: "Lost his arm at the gates of Stormwind fighting the orcs, beside the stonemasons who rebuilt the city afterwards. He knew Edwin VanCleef: 'Good man. Got a raw deal.' A useful voice in chapter 4.",
          look: "a grizzled one-armed human veteran quartermaster with a grey beard, leather apron over an old Stormwind tabard, holding a tally board" },
      ],
      library: ["elw-teeth-treeline", "elw-candles-vineyard", "elw-torches-mine", "elw-clean-linen", "elw-red-kerchiefs"],
      story: [
        { id: "def-vineyard-map", zone: "Elwynn Forest", place: "Northshire Vineyards", level: 1, giver: "Brother Aldous", type: "chain", chain: "The Defias Brotherhood",
          title: "Watchers in the Vines", summary: "Find out who is watching the abbey from the vineyard, and bring back what they carry.",
          text: "The novices say there are men in the vineyard at dusk who aren't kobolds and aren't vintners. Red cloth over their faces.\nI'd rather not believe it. Go and see, and be careful.",
          completion: "A map of our supply road, with the wagon days marked. Light preserve us. Take this to Marshal Dughan in Goldshire. He'll want to see it.",
          objectives: [kill("Defias Thug", 3, "Watchers in the vineyard dealt with"), todo("The map they carried recovered")] },
        { id: "def-crate-dughan", zone: "Elwynn Forest", place: "Goldshire", level: 1, giver: "Quartermaster Lowell Barr", type: "travel", chain: "The Defias Brotherhood", requires: "def-vineyard-map", reward: "finale",
          title: "The Road to Goldshire", summary: "Take the mead crate to the Lion's Pride Inn, and the Defias map to Marshal Dughan.",
          text: "Two birds, one road. The inn's crate goes to the Lion's Pride, and that map goes to Marshal Dughan. He's the law in Goldshire.\nStay on the road. And don't open the crate.",
          completion: "Dughan studies the map for a long time. \"They know the wagon days. Someone told them.\" He opens the town's armory: \"You've earned better than abbey hand-me-downs.\"",
          objectives: [todo("Crate delivered to the Lion's Pride Inn"), todo("Map shown to Marshal Dughan")] },
      ],
      handouts: [
        { id: "vineyard-map", title: "The Vineyard Map", text: "A sheet of rough paper, folded small and greasy from a pocket.\nIt shows the road from Northshire Abbey to Goldshire in a careful hand. Three crosses mark the bend by the old mill, the ford, and the stand of birches. Beside them: 'Wagons, Firstday and Fourthday. Two guards. Never more.'\nIn the corner, a small drawing of a red kerchief, folded into a triangle.",
          dmNotes: "The 'careful hand' is a mason's draughting script, the same hand as the orders in chapter 3. The information came from someone at the abbey gate who talks to the carters: a dead end, unless you want it." },
      ],
      shops: [{ id: "abbey-stores", faction: "stormwind", kind: "general", name: "Northshire Abbey Stores", description: "Brother Barr's stores: food, torches, a few bags. Cheap, and he'll knock a copper off for novices." },
        { id: "abbey-armory", faction: "stormwind", kind: "armorer", name: "Godric's Armory", description: "The abbey's armorer sells padded, leather and mail armor and shields to the novices, and mends dented gear between drills." }],
      encounters: [
        { id: "ns-wolves", name: "Wolves in the treeline", notes: "A test of the rules: let the heroes win, and teach flanking and opportunity attacks.", foes: [{ member: "Young Wolf", level: 1, count: 4 }] },
        { id: "ns-vermin", name: "Vineyard vermin", notes: "Kobolds in the vine rows. They flee at half their number.", foes: [{ member: "Kobold Vermin", level: 1, count: 5 }] },
        { id: "ns-watchers", name: "Watchers in the vines", notes: "Three Defias thugs at dusk. One tries to run with the map; a hero who catches him gets it.", foes: [{ member: "Defias Thug", level: 1, count: 3, drops: [{ name: "Red Kerchief", qty: 1, loot: { quality: "common", value: 5, text: "Folded into a triangle, the Brotherhood's way. Wearing it near Defias might buy a moment's hesitation." } }] }] },
      ],
      ending: "The heroes reach Goldshire with the map. Grant level 2 when they arrive, or after their first night at the Lion's Pride.",
    },
    // ------------------------------------------------------------------ 2
    {
      id: "goldshire",
      title: "Chapter 2: Goldshire and the Forest",
      levels: "Levels 2–4 (two to three sessions)",
      overview:
        "Goldshire is a crossroads town under strain: kobolds have taken its mines, gnolls of the Riverpaw clan burn the eastern farms, and the Defias rob the roads. Marshal Dughan has too few guards and too many problems. "
        + "This is the open part of the campaign: let the heroes choose their troubles. Three threads matter to the story: the Riverpaw gnolls are being paid in Defias silver; a Defias hedge-mage is after a map of the Stormwind sewers in the Tower of Azora; and Dughan's reports to Stormwind keep going unanswered.",
      scenes: [
        { title: "The Lion's Pride", text: "The inn is the heart of Goldshire. Cook Ambrose Penn feeds everyone and hears everything; the innkeeper, Bessa Farrow, rents rooms and gossips. A good first evening: a bard sings an old song about the masons who rebuilt Stormwind and were never paid. Some locals hum along. Others leave." },
        { title: "Marshal Dughan's board", text: "Dughan reads the vineyard map and swears. He has sent three reports to Stormwind about the Defias and received nothing back. He posts work on the board outside his office (the chapter's quests): Fargodeep's kobolds, the Riverpaw, Jasperlode, the Tower of Azora." },
        { title: "Silver in the gnoll camp", text: "When the heroes break the Riverpaw raiders (or reach Ragemaw's camp), they find a strongbox of Stormwind silver marked with a mason's sign: a compass and square. Gnolls don't use coin. Someone is paying them to burn farms. Give the handout 'A Purse of Silver'." },
        { title: "The Tower of Azora", text: "Magus Orrin Vale's tower has had night visitors: Defias hedge-mages hunting for something in his library. They were after a map of Stormwind's sewers and canals. Why would bandits want a way under the city? Give 'The Sewer Map'." },
        { title: "To Stormwind", text: "Dughan writes a fourth report, the strongest yet, and asks the heroes to carry it to the Keep by hand. This leads to the Stormwind interlude." },
      ],
      npcs: [
        { id: "dughan", name: "Marshal Dughan", role: "Marshal of Goldshire", where: "The marshal's office, Goldshire", description: "A tired soldier in a polished breastplate who hasn't slept properly in a month.",
          voice: "Clipped and formal at first; warms to anyone who gets results. Swears creatively when he thinks no one's listening.", dmNotes: "Honest to the bone. His reports to Stormwind are being buried by Clerk Ambrin Coyle at the Keep. When the heroes prove it (interlude or chapter 4), he becomes their staunchest ally.",
          look: "a tired middle-aged human marshal with a short grey beard, polished steel breastplate with the blue Stormwind lion, a cloak, holding a sheaf of papers" },
        { id: "penn", name: "Cook Ambrose Penn", role: "Cook at the Lion's Pride", where: "The Lion's Pride Inn", description: "A huge, flour-dusted man with a laugh you can hear from the road.",
          voice: "Loud, generous, judges people by how they eat.", dmNotes: "Hears every rumour that passes through the inn. If the heroes ask who drinks with the carters, he remembers a man in a mason's apron who paid in new silver (a Defias recruiter).",
          look: "a huge jolly human cook with a flour-dusted apron, rolled sleeves, thick moustache, holding a ladle in a tavern kitchen" },
        { id: "bessa", name: "Bessa Farrow", role: "Innkeeper of the Lion's Pride", where: "The Lion's Pride Inn", description: "A sharp-eyed innkeeper who knows exactly what everyone owes her.",
          voice: "Brisk, funny, never gives anything away for free (information included).", dmNotes: "Her nephew ran off to Westfall last spring. She suspects he joined the Defias. She'll ask the heroes, quietly, to look for him in chapter 3 (he's at Moonbrook, and can be talked out).",
          look: "a sharp-eyed human woman innkeeper in her forties, dark hair pinned up, an apron over a green dress, keys at her belt" },
        { id: "brandt", name: "Foreman Ilsa Brandt", role: "Foreman of Fargodeep Mine", where: "Outside Fargodeep Mine", description: "A broad-shouldered dwarf miner, furious about her mine.",
          voice: "Angry, practical, measures everything in carts of ore.", dmNotes: "Goldtooth's strongbox contains the miners' wages and a Defias receipt: the kobolds were driven into the mine on purpose, to stop Goldshire's ore reaching the city's smiths.",
          look: "a broad-shouldered female dwarf miner with a braided red beard, soot-smudged face, leather mining helmet with a candle, pickaxe on her shoulder" },
        { id: "vale", name: "Magus Orrin Vale", role: "Master of the Tower of Azora", where: "The Tower of Azora, east of Goldshire", description: "An elderly mage in midnight-blue robes who keeps a tower full of books and cats.",
          voice: "Absent-minded, precise, delighted by clever questions.", dmNotes: "The Defias hedge-mages wanted his copy of the old builders' survey of the Stormwind sewers, drawn by the Stonemasons' Guild when they rebuilt the city. VanCleef's people built the sewers; they want the plans back.",
          look: "an elderly human mage with a long white beard, midnight-blue robes with silver stars, spectacles, a tabby cat on his shoulder, in a book-filled tower" },
      ],
      library: ["elw-fargo-trouble", "elw-fargo-candles", "elw-fargo-goldtooth", "elw-jasperlode", "elw-mother-fang", "elw-riverpaw", "elw-ragemaw", "elw-tower-azora",
        "elw-pork-pot", "elw-taste-home", "elw-peacebloom", "elw-copper-smithy", "elw-winter-hides", "elw-crystal-catch", "elw-murlocs-crystal", "elw-gruff", "elw-honey-claws", "elw-pumpkins-pride", "elw-watch-patrol"],
      story: [
        { id: "def-gnoll-silver", zone: "Elwynn Forest", place: "The Riverpaw camp", level: 3, giver: "Marshal Dughan", type: "chain", chain: "The Defias Brotherhood", requires: "def-crate-dughan",
          title: "Silver in the Gnoll Camp", summary: "Search the Riverpaw raiders' camp for whatever drives them to raid Elwynn.",
          text: "Gnolls raid when they're hungry. These ones aren't hungry: they burn and leave the food. Someone's put them up to it.\nSearch their camp when you break them. Bring me anything that doesn't belong.",
          completion: "Stormwind silver, with a mason's mark. The Defias are paying gnolls to burn our farms. This goes in my report, and you're carrying it.",
          objectives: [kill("Gnoll", 8, "Riverpaw raiders defeated"), todo("The camp searched")] },
        { id: "def-report", zone: "Stormwind City", place: "Stormwind Keep", level: 3, giver: "Marshal Dughan", type: "travel", chain: "The Defias Brotherhood", requires: "def-gnoll-silver",
          title: "A Report by Hand", summary: "Carry Marshal Dughan's fourth report to Stormwind Keep, and make sure someone reads it.",
          text: "Three reports and not a word back. Either the Keep doesn't care, or my letters never reach it.\nTake this one yourselves. Put it in a steward's hand. Watch his face.",
          completion: "(Completed at the Keep: see the Stormwind interlude.)",
          objectives: [todo("Report handed to the Keep's clerk"), todo("Learned what happens to Elwynn's reports")] },
      ],
      handouts: [
        { id: "silver", title: "A Purse of Silver", text: "A small iron strongbox, too heavy for its size. Inside: forty Stormwind silver pieces, new and bright, and a scrap of parchment.\nOn the lid, scratched with a chisel point: a compass and a square, the old sign of the Stonemasons' Guild.\nThe parchment reads: 'Half now. Half when the eastern farms are ash.'",
          dmNotes: "Quartermaster Barr (chapter 1) or Magus Vale can identify the mason's mark. The handwriting matches the vineyard map." },
        { id: "sewer-map", title: "The Builders' Survey", text: "A large sheet of vellum, brittle with age: a survey of the drains, canals and cellars beneath Stormwind, drawn when the city was rebuilt.\nAt the bottom: 'Surveyed for the Stonemasons' Guild. E. VanCleef, Master.'\nSomeone has recently added pencil marks: the harbor sluice gates, circled twice.",
          dmNotes: "The Brotherhood plans to sail their ship into the harbor while a crew opens the sluices from below. It's the first hint of the ship (chapter 4)." },
        { id: "song", title: "The Masons' Song (sung at the Lion's Pride)", text: "We cut the stone and raised the wall,\nWe hung the gates and built the hall,\nAnd when the lords had all they'd planned,\nThey paid us with an empty hand.\n\nSo here's to masons, here's to stone,\nHere's to the work we'll call our own:\nA city built by honest men\nWill one day pay its debt again." },
      ],
      shops: [
        { id: "goldshire-general", faction: "stormwind", kind: "general", name: "Goldshire General Store", description: "Corbett Lane's general store: food, light and bags, at fair prices." },
        { id: "goldshire-smith", faction: "stormwind", kind: "blacksmith", name: "Argus Tull's Smithy", description: "Goldshire's smith, short of ore since the mines fell." },
        { id: "goldshire-armor", faction: "stormwind", kind: "armorer", name: "Krighton's Armor and Shields", description: "Andrew Krighton outfits the Elwynn militia: leather jerkins, mail shirts, shields, and repairs while you wait." },
        { id: "goldshire-supplies", faction: "stormwind", kind: "trade-supplies", name: "Goldshire Trade Goods", description: "Thread, vials, flux and spices for the crafters of Elwynn." },
        { id: "lions-pride", faction: "stormwind", kind: "innkeeper", name: "The Lion's Pride Inn", description: "Bessa Farrow's inn: rooms, meals, and the best stew in Elwynn." },
      ],
      encounters: [
        { id: "gs-fargodeep", name: "Fargodeep mouth", notes: "Kobold laborers swarm the entrance with picks. Narrow tunnel: two abreast at most.", foes: [{ member: "Kobold Laborer", level: 2, count: 3 }, { member: "Kobold Vermin", level: 2, count: 2 }] },
        { id: "gs-goldtooth", name: "Goldtooth's hoard", notes: "At the bottom of Fargodeep. Goldtooth throws candle wax (blinding) and hides behind his tunnelers.", foes: [{ member: "Goldtooth", level: 3, count: 1, features: [{ name: "Candle Wax Fling (Recharge 5–6)", text: "Action, ranged 20 ft: one creature makes a DC {DC} Agility save. On a failure it takes 1d6 fire damage and is Blinded until the end of its next turn.", sim: { damage: 2 } }], drops: [{ name: "Goldtooth's Candle-Lantern", qty: 1, loot: { quality: "uncommon", slot: "trinket", value: 350, scores: { pre: 1 }, text: "A kobold's head-candle in a brass cage. It never burns down: bright light 10 ft, dim light 10 ft more." } }] }, { member: "Kobold Tunneler", level: 3, count: 2 }] },
        { id: "gs-riverpaw", name: "Riverpaw raiders", notes: "Scavengers and poachers burning a farm. Poachers shoot from the treeline.", foes: [{ member: "Gnoll Scavenger", level: 3, count: 3 }, { member: "Gnoll Poacher", level: 3, count: 2 }] },
        { id: "gs-ragemaw", name: "Ragemaw's camp", notes: "A boss fight for level 4: Ragemaw and his guard. The strongbox of silver is in his tent.", foes: [{ member: "Ragemaw the Gutter", level: 4, count: 1, features: [{ name: "Gutter's Frenzy", text: "While Bloodied, Ragemaw makes one extra claw attack each turn, and his attacks against a creature that's Prone have advantage.", sim: { damage: 3 } }], drops: [{ name: "Ragemaw's Hide Cloak", qty: 1, loot: { quality: "uncommon", slot: "back", value: 600, scores: { sta: 1 } } }, { name: "Strongbox of Stormwind Silver", qty: 1, loot: { quality: "common", value: 400, text: "Forty new silver pieces under a mason's mark (the handout 'A Purse of Silver'). Evidence, or a fortune: your choice." } }] }, { member: "Gnoll Brute", level: 4, count: 2 }] },
        { id: "gs-azora", name: "Night at the tower", notes: "Two Defias hedge-mages and their thug escort at the Tower of Azora's library window.", foes: [{ member: "Defias Wizard", level: 3, count: 2, drops: [{ name: "Hedge-Mage's Wand", qty: 1, ref: "wand:lesser-magic-wand", loot: { quality: "uncommon", slot: "ranged", value: 500, spell: 1 } }] }, { member: "Defias Thug", level: 3, count: 2 }] },
        { id: "gs-motherfang", name: "Mother Fang's nest", notes: "Jasperlode's lower shaft. Webs are difficult terrain; Mother Fang drops from the ceiling.", foes: [{ member: "Mother Fang", level: 3, count: 1, features: [{ name: "Web Spray (Recharge 5–6)", text: "Action: each creature in a 15-ft cone makes a DC {DC} Agility save or is Restrained (escape DC {DC}). Restrained creatures she bites take an extra 1d6 poison damage.", sim: { damage: 2 } }], drops: [{ name: "Fang-Silk Gloves", qty: 1, loot: { quality: "uncommon", slot: "hands", value: 500, scores: { agi: 1 } } }] }, { member: "Mine Spider", level: 3, count: 3 }] },
      ],
      ending: "Grant level 3 partway through (after Fargodeep or the Riverpaw), and level 4 after Ragemaw. The chapter ends when the heroes set out for Stormwind with Dughan's report.",
    },
    // ------------------------------------------------------------------ interlude
    {
      id: "stormwind",
      title: "Interlude: The City That Doesn't Answer",
      levels: "Level 4 (one session)",
      overview:
        "The heroes see Stormwind for the first time: white walls, the Cathedral of Light, the canals, the Keep. It is magnificent, and it was built by the men now robbing the roads. "
        + "At the Keep, a polite clerk named Ambrin Coyle takes Dughan's report, promises it will reach the right desk, and drops it in a locked cabinet with the other three. Sharp heroes notice. "
        + "This short chapter is a breather: class trainers, shopping, the city's errands, and the first sight of the conspiracy inside the walls.",
      scenes: [
        { title: "The white city", text: "Let the heroes wander: the Trade District, the Cathedral, the Dwarven District's forges, the Mage Quarter. Every class has a trainer with a quest (class quests in the Quest Library). Point out the stonework: every wall is mason's work, and old men in the taverns remember who did it." },
        { title: "Clerk Coyle", text: "At the Keep, Clerk Ambrin Coyle is charming, apologetic and useless. He takes the report, promises it will reach the Regent's steward, and locks it in a cabinet. A hero watching closely (Insight DC 13) sees relief on his face, not concern. A hero who looks in the cabinet (Sleight of Hand DC 15, or a talk with the night porter) finds all four of Dughan's reports, unopened." },
        { title: "What to do about Coyle", text: "The heroes can't prove anything yet: Coyle only 'misfiled' some letters. If they confront him, he blusters, then quietly sends word west. The Defias will know the heroes' names in chapter 3. If they don't, he watches them leave. Either way, Steward Halford Graye (an honest man) promises to read the report himself, and asks the heroes to go to Westfall and see for themselves." },
      ],
      npcs: [
        { id: "coyle", name: "Clerk Ambrin Coyle", role: "Clerk of Provincial Correspondence", where: "Stormwind Keep", description: "A neat, smiling young clerk with ink on his cuffs and a ready apology.",
          voice: "Smooth, flattering, always 'terribly sorry'. Never says no; never does anything.", dmNotes: "The Brotherhood's man inside the Keep. He buries reports from the provinces and passes news west. He's paid by a noble patron whose name he doesn't know (letters arrive under a wax seal with no device). Arrested in chapter 4's epilogue if the heroes bring VanCleef's letter to Steward Graye.",
          look: "a neat smiling young human clerk with slicked dark hair, a high-collared blue Stormwind clerk's coat, ink on his cuffs, at a desk piled with letters" },
        { id: "graye", name: "Steward Halford Graye", role: "Steward of the Keep", where: "Stormwind Keep", description: "A grey-haired official with tired eyes and a reputation for honesty.",
          voice: "Quiet, careful, choosing every word. Doesn't promise what he can't deliver.", dmNotes: "Honest, but cautious: he knows the House of Nobles protects its own. He can't act on a clerk's 'misfiling'. He can act on a signed letter (chapter 4).",
          look: "a grey-haired elderly human steward with tired eyes, dark formal robes with a gold chain of office, in a stone hall of the Keep" },
      ],
      library: ["sw-new-city", "sw-letters-canals", "sw-cathedral-bandages", "sw-forge-ore", "sw-cloth-poor",
        "sw-class-warrior", "sw-class-paladin", "sw-class-rogue", "sw-class-priest", "sw-class-mage", "sw-class-warlock", "sw-class-hunter", "sw-class-druid"],
      story: [
        { id: "def-west", zone: "Stormwind City", place: "Stormwind Keep", level: 4, giver: "Steward Halford Graye", type: "travel", chain: "The Defias Brotherhood", requires: "def-report",
          title: "See Westfall for Yourselves", summary: "Travel to Sentinel Hill in Westfall and report to Gryan Stoutmantle of the People's Militia.",
          text: "I believe Marshal Dughan. I also know what the House of Nobles will say: one marshal's fears and a purse of silver.\nGo to Westfall. A man called Gryan Stoutmantle has raised a militia there. Help him, and bring me something no one can misfile.",
          completion: "Stoutmantle looks you over. \"Graye sent you? Then maybe someone in that city still has a heart.\"",
          objectives: [todo("Reached Sentinel Hill"), todo("Reported to Gryan Stoutmantle")] },
      ],
      handouts: [],
      shops: [
        { id: "sw-trade", faction: "stormwind", kind: "trading-post", name: "Trade District Market", description: "Everything a city sells." },
        { id: "sw-arcane", faction: "stormwind", kind: "arcane", name: "The Mage Quarter's Wandshop", description: "Wands, reagents and arcane goods." },
        { id: "sw-alchemist", faction: "stormwind", kind: "alchemist", name: "Canal Street Alchemist", description: "Potions and elixirs." },
        { id: "sw-armorer", faction: "stormwind", kind: "armorer", name: "Lionheart Armory", description: "The Trade District's finest armorers: every kind of armor and shield, fitted and repaired." },
        { id: "sw-weapons", faction: "stormwind", kind: "weaponsmith", name: "Weller's Arsenal", description: "Swords, axes, bows and guns for every hand in the Alliance." },
        { id: "sw-supplies", faction: "stormwind", kind: "trade-supplies", name: "Stormwind Trade Supplies", description: "Everything a crafter can't gather: vials, thread, flux, salt, spices, coal and wood." },
        { id: "sw-quartermaster", faction: "stormwind", kind: "quartermaster", name: "Stormwind Quartermaster", description: "Officer Jaxon's stores in the Keep's shadow: gear for those Stormwind honors, by standing." },
      ],
      encounters: [],
      ending: "The heroes leave for Westfall with Steward Graye's blessing (and perhaps Coyle's spies on their trail). No level here: they're 4th level going in.",
    },
    // ------------------------------------------------------------------ 3
    {
      id: "westfall",
      title: "Chapter 3: Westfall",
      levels: "Levels 4–7 (three to four sessions)",
      overview:
        "Westfall was Stormwind's breadbasket. Now the fields are dust, the farmhouses are empty, and harvest golems stalk the furrows. At Sentinel Hill, Gryan Stoutmantle's People's Militia (farmers, widows and deserters) holds the only safe ground. "
        + "This chapter is the heart of the campaign: the heroes earn the Militia's trust, see what the Brotherhood has done to the province, and uncover its plan. The trail runs from red bandanas to the overseers' ciphered orders, to a letter signed 'V.', to a smithy in ruined Moonbrook with a tunnel behind the forge.",
      scenes: [
        { title: "Sentinel Hill", text: "A tower, a cookfire, and two hundred refugees. Stoutmantle is a big, plain-spoken farmer turned commander. Salma Holloway runs the kitchens. Scholar Ernst Vale (Magus Vale's nephew) keeps the Militia's records. Let the heroes join the Militia and pick their work: golems, goretusks, the coast's murlocs, the Riverpaw in the Dagger Hills." },
        { title: "The cogs", text: "Tinkerer Pipwick Gearsong (a gnome refugee) studies the golem cogs: they were reworked in a Stormwind guild workshop. Another thread back to the city." },
        { title: "The mole", text: "Corporal Dennick Hale is passing the Militia's patrol routes to the Defias. Clues: patrols ambushed only when Hale knows the route; Hale's boots have Moonbrook's red clay on them; he's never on watch the nights the Defias strike. If exposed gently, he confesses (the Brotherhood holds his brother at Moonbrook) and can lead the heroes there. If exposed harshly, he runs to Moonbrook and warns them." },
        { title: "The cipher", text: "The overseers carry orders in a book cipher; the key is a copy of 'The Builder's Almanac' found in a Defias hideout. Decoded, the orders mention the Deadmines, a ship 'nearly finished', and a shipment of 'sails and powder' from Stormwind. Signed 'V.'" },
        { title: "Moonbrook", text: "The town is Defias ground. Behind the smithy's forge, a tunnel leads down into the old mines: the Deadmines. Stoutmantle tells the heroes to rest and gather everyone they can. Chapter 4 begins." },
      ],
      npcs: [
        { id: "stoutmantle", name: "Gryan Stoutmantle", role: "Commander of the People's Militia", where: "Sentinel Hill", description: "A big, bearded farmer in borrowed armor who leads Westfall's militia.",
          voice: "Plain-spoken, patient, angry underneath. Talks about crops and weather when he's worried.", dmNotes: "Was a mason himself, once, before he took up farming. He knew VanCleef and still can't believe what the Brotherhood has become. He wants VanCleef stopped, not hanged.",
          look: "a big bearded human farmer-turned-commander in mismatched borrowed armor, a red Westfall tabard, a hand-forged sword, at a hilltop camp" },
        { id: "salma", name: "Salma Holloway", role: "Runs the Militia's kitchens", where: "Sentinel Hill", description: "A tireless woman who feeds two hundred people from one pot.",
          voice: "Kind, blunt, bossy. Nobody argues with Salma.", dmNotes: "Ranger Tessa Holloway's sister-in-law: her husband (Tessa's brother) is on the Militia's night watch. A good emotional anchor: if the Defias raid Sentinel Hill, he's the one in danger.",
          look: "a sturdy human farm woman with rolled sleeves, a headscarf and an apron, stirring a huge cooking pot at a camp" },
        { id: "hale", name: "Corporal Dennick Hale", role: "People's Militia", where: "Sentinel Hill", description: "A nervous young militiaman who volunteers for every errand.",
          voice: "Eager, jumpy, talks too fast when he's lying.", dmNotes: "The Defias informer. The Brotherhood holds his younger brother Willem at Moonbrook. He'll trade everything he knows (the Moonbrook tunnel, the guards' rota) to get Willem out.",
          look: "a nervous young human militiaman with untidy hair, a too-big leather jerkin and a red Westfall armband, holding a spear awkwardly" },
        { id: "pipwick", name: "Pipwick Gearsong", role: "Tinkerer and refugee", where: "Sentinel Hill", description: "A gnome tinkerer covered in grease, who fled Gnomeregan with a toolbox and nothing else.",
          voice: "Fast, excitable, technical. Names her tools.", dmNotes: "Can read the guild marks on the golem cogs (a Stormwind workshop on Canal Street). Later, she can build the heroes something useful for the Deadmines' foundry: a 'gear-jammer' that stops one machine for a round.",
          look: "a small female gnome tinkerer with pink pigtails, goggles on her forehead, grease-stained overalls, a huge wrench, surrounded by gears" },
        { id: "ernst", name: "Scholar Ernst Vale", role: "Keeper of the Militia's records", where: "Sentinel Hill", description: "A thin, bookish young man trying hard to be useful in a war.",
          voice: "Earnest, precise, apologizes too much.", dmNotes: "Nephew of Magus Orrin Vale. He cracks the cipher if the heroes bring him the key book.",
          look: "a thin young human scholar with spectacles and ink-stained fingers, a scarf, carrying a stack of ledgers at a militia camp" },
      ],
      library: ["wf-volunteers", "wf-goretusk-flanks", "wf-liver-pie", "wf-rusted-harvesters", "wf-golem-cogs", "wf-longshore", "wf-murkeye", "wf-dagger-hills",
        "wf-red-bandanas", "wf-overseers", "wf-cipher", "wf-moonbrook-secret", "wf-jangolode", "wf-seed-soil", "wf-bread", "wf-hungry-dogs", "wf-wolf-meat",
        "wf-sharpening", "wf-shot", "wf-collector", "wf-highwaymen", "wf-militia-bounty", "wf-lighthouse"],
      story: [
        { id: "def-mole", zone: "Westfall", place: "Sentinel Hill", level: 5, giver: "Gryan Stoutmantle", type: "chain", chain: "The Defias Brotherhood", requires: "def-west",
          title: "A Leak on the Hill", summary: "Find out who is selling the Militia's patrol routes to the Defias.",
          text: "Three patrols ambushed in a month, every one on a road we'd only just chosen. Somebody on this hill is talking.\nFind them. Quietly. I don't want a hanging; I want to know why.",
          completion: "Stoutmantle listens to the whole story, then sits down heavily. \"His brother. Of course it's his brother. All right. We'll get the boy out.\"",
          objectives: [todo("The informer found"), todo("The informer's reason learned")] },
        { id: "def-willem", zone: "Westfall", place: "Moonbrook", level: 6, giver: "Corporal Dennick Hale", type: "chain", chain: "The Defias Brotherhood", requires: "def-mole", group: true,
          title: "Willem", summary: "Free Dennick Hale's brother from the Defias in Moonbrook.",
          text: "They keep him in the old town hall, with the other 'recruits' who changed their minds. Four guards at night, two by day.\nPlease. He's fourteen.",
          completion: "Willem clings to his brother. Then he tells you what he saw: carts of sailcloth and barrels going down behind the smithy, every night.",
          objectives: [kill("Defias", 6, "Moonbrook guards defeated"), todo("Willem freed")] },
      ],
      handouts: [
        { id: "cipher", title: "Ciphered Orders", text: "A strip of parchment covered in rows of numbers, in groups of three:\n'14.3.7  88.12.2  31.9.11  203.1.4  57.22.6 …'\nAt the bottom, a single letter: V.",
          dmNotes: "A book cipher (page.line.word). The key is 'The Builder's Almanac', a mason's handbook. Any Defias hideout in Westfall has a copy." },
        { id: "decoded", title: "The Orders, Decoded", text: "'To the overseers of Moonbrook.\nThe ship is nearly finished. The last of the sails and powder comes from the city by the coast road on the new moon. See it safe to the Deadmines.\nThe Militia is not to be provoked until we sail. Our friend on the hill will warn us of their patrols.\nWhen she sails, Stormwind will finally pay what it owes.\n— V.'",
          dmNotes: "'Our friend on the hill' is Corporal Hale. 'She' is the ship. The new moon gives you a deadline if you want one." },
        { id: "wanted-ironjaw", title: "WANTED: Ironjaw the Collector", text: "WANTED by the People's Militia of Westfall\nIRONJAW, called THE COLLECTOR\nFor extortion, arson and the murder of the Alexston family\nReward: 5 silver and the thanks of every farmer in Westfall\nLast seen: the Gold Coast Quarry\nApproach in numbers." },
      ],
      shops: [
        { id: "sentinel-quartermaster", kind: "trading-post", name: "Sentinel Hill Quartermaster", description: "The Militia's stores: a little of everything, nothing fancy." },
        { id: "sentinel-smith", kind: "blacksmith", name: "Brenna Cole's Forge", description: "The Militia's armorer. Repairs anything; makes mostly spears." },
        { id: "sentinel-armory", kind: "armorer", name: "Sentinel Hill Armory", description: "The Militia's spare armor: leather, mail and shields taken from Defias raiders, cleaned up and resold." },
      ],
      encounters: [
        { id: "wf-golems", name: "Golems in the furrows", notes: "Harvest golems stride across a burned field. Slow but heavy-hitting.", foes: [{ member: "Harvest Golem", level: 4, count: 3 }] },
        { id: "wf-footpads", name: "Footpads on the road", notes: "An ambush on the Sentinel Hill road (on a patrol route Hale knew).", foes: [{ member: "Defias Footpad", level: 5, count: 3 }, { member: "Defias Thug", level: 5, count: 2 }] },
        { id: "wf-murkeye", name: "The Old One of the Shore", notes: "Old Murk-Eye and his tidehunters at low tide on Longshore.", foes: [{ member: "Old Murk-Eye", level: 6, count: 1, features: [{ name: "Call of the Deep (once)", text: "The first time he's Bloodied, Old Murk-Eye lets out a gurgling roar: two Murloc Tidehunters burst from the surf at the edge of the map and act right after him.", sim: { hp: 24, damage: 3 } }], drops: [{ name: "Murk-Eye's Pearl", qty: 1, loot: { quality: "uncommon", slot: "trinket", value: 900, scores: { spi: 1 }, text: "A black pearl on a sinew cord. You can hold your breath twice as long." } }] }, { member: "Murloc Tidehunter", level: 6, count: 3 }] },
        { id: "wf-ironjaw", name: "The Collector's quarry", notes: "Ironjaw in the Gold Coast Quarry with his enforcers.", foes: [{ member: "Ironjaw the Collector", level: 7, count: 1, features: [{ name: "Collect the Debt", text: "His hits against a Frightened or Prone creature deal an extra 2d6 damage. Bonus action (Recharge 5–6): one creature within 30 ft that can hear him makes a DC {DC} Spirit save or is Frightened of him until the end of its next turn.", sim: { damage: 4 } }], drops: [{ name: "The Collector's Signet", qty: 1, loot: { quality: "uncommon", slot: "ring", value: 1200, scores: { str: 1 }, text: "Ironjaw's extortion ring. Westfall's farmers who see you wear it know he's gone." } }] }, { member: "Defias Highwayman", level: 7, count: 2 }] },
        { id: "wf-overseers", name: "Moonbrook overseers", notes: "Overseers and their crew in Moonbrook's square. One carries the ciphered orders.", foes: [{ member: "Defias Overseer", level: 6, count: 2, drops: [{ name: "Overseer's Cudgel", qty: 1, ref: "weapon:mace", loot: { quality: "uncommon", slot: "mainHand", value: 900, weapon: 1 } }] }, { member: "Defias Footpad", level: 6, count: 3 }] },
        { id: "wf-hall", name: "The old town hall", notes: "Willem's prison. Four guards at night; a wizard upstairs.", foes: [{ member: "Defias Thug", level: 6, count: 3 }, { member: "Defias Wizard", level: 6, count: 1 }] },
      ],
      ending: "Grant level 5 after the heroes settle in at Sentinel Hill, level 6 after the mole is found, and level 7 when they find the tunnel behind the Moonbrook smithy.",
    },
    // ------------------------------------------------------------------ 4
    {
      id: "deadmines",
      title: "Chapter 4: The Deadmines",
      levels: "Levels 7–9 (two to three sessions)",
      overview:
        "Behind the Moonbrook forge, a tunnel drops into the Deadmines: the old Westfall mines, dug out by the masons into a hidden shipyard. The dungeon runs in four parts: "
        + "the mine tunnels, where the Brotherhood's laborers and their ogre foreman work; the goblin foundry, where hired goblins cast cannon and power the machines; "
        + "the cove, an underground sea cave open to the ocean; and the ship itself, a full warship nearly ready to sail, with Edwin VanCleef aboard. "
        + "Run it as a dungeon crawl with breathers between the parts. It's the campaign's finale: big fights, a desperate choice, and a letter that changes everything.",
      scenes: [
        { title: "The mine tunnels", text: "Narrow tunnels, mine carts, Defias laborers who'd rather run than fight. The foreman is an ogre called Krogg, who swings a pick the size of a door. Laborers who surrender can tell the heroes the layout (and that half of them only joined because they were starving)." },
        { title: "The goblin foundry", text: "Goblins of the Venture Company, paid in gold to cast cannon, run a roaring foundry. Their master engineer, Fizzwick Sprocketgrind, rides a shredder (a walking lumber machine) into battle. Pipwick's gear-jammer stops it for a round. Goblins are mercenaries: a big enough bribe and they'll leave." },
        { title: "The cove", text: "The tunnel opens onto a vast sea cave, and there she is: a three-masted warship at anchor, cannon ports open, crew on deck. A pirate captain named Greyhook commands her. The ship can't sail yet: the last of the sails are still being rigged. Clever heroes might cut the anchor chain, set her alight, or fight their way up the gangplank." },
        { title: "VanCleef", text: "Edwin VanCleef waits on the deck, two cutlasses in his hands. Before he fights, he talks: about the stone his men cut, the wall they built, the nobles who laughed. Let him make his case. He fights to the end, calling his last loyal men to his side when he's hurt. On his body: a letter (the handout 'The Letter in VanCleef's Coat')." },
        { title: "After", text: "With VanCleef dead (or captured, if the heroes manage it), the Brotherhood breaks. The heroes carry the letter to Steward Graye; Clerk Coyle is arrested; Westfall's refugees go home to plant. But the letter's seal has no name, and someone in the House of Nobles is very quiet that week." },
      ],
      npcs: [
        { id: "vancleef", name: "Edwin VanCleef", role: "Leader of the Defias Brotherhood", where: "Aboard the ship, the Deadmines", description: "A master mason turned rebel king, in a red mask and a captain's coat.",
          voice: "Educated, bitter, quietly furious. Calls the heroes 'the King's dogs' until they prove otherwise. Never begs.", dmNotes: "He truly believes he's collecting a debt. He'll offer the heroes a share of the loot of Stormwind if they let the ship sail. If they spare him, he goes to the Stockade, and the Stockade riot (the sequel) is his people trying to free him.",
          look: "a lean middle-aged human man with a red cloth mask over his lower face, a dark captain's coat, a tricorn hat, two cutlasses, stern piercing eyes, on a ship's deck" },
        { id: "krogg", name: "Krogg", role: "Ogre foreman of the mines", where: "The mine tunnels", description: "A huge ogre in a mining helmet, carrying a pick like a war club.",
          voice: "Slow, loud, proud of his tunnels.", dmNotes: "Paid in food. Will stop fighting if offered a better meal (a cooked feast from the heroes' packs: a wonderful moment for a cook).",
          look: "a huge grey-skinned ogre foreman wearing a battered mining helmet with a candle, carrying an enormous pickaxe, in a mine tunnel" },
        { id: "fizzwick", name: "Fizzwick Sprocketgrind", role: "Goblin master engineer", where: "The goblin foundry", description: "A goblin engineer with too many goggles, driving a walking lumber shredder.",
          voice: "Fast-talking, money-minded, always negotiating.", dmNotes: "A mercenary. For 2 gold (or the Defias's payroll chest, found in the tunnels) he takes his goblins and leaves. If he fights, his shredder has the Big and Clockwork features.",
          look: "a green-skinned goblin engineer with huge ears, three pairs of goggles, an oily leather apron, grinning, at the controls of a steam-powered machine" },
        { id: "greyhook", name: "Captain Greyhook", role: "Captain of the hidden ship", where: "The cove, the Deadmines", description: "A scarred pirate captain with an iron hook for a hand.",
          voice: "Cheerful, cruel, sings sea shanties during fights.", dmNotes: "A Bloodsail pirate hired to sail the ship. Loyal to gold, not to VanCleef: he may switch sides mid-fight if the battle turns.",
          look: "a scarred human pirate captain with an iron hook for a left hand, a long red coat, a black beard with braids, a cutlass, on a ship's deck in a sea cave" },
      ],
      library: ["wf-deadmines-1", "wf-deadmines-2"],
      story: [
        { id: "def-foundry", zone: "Westfall", place: "The Deadmines", level: 8, giver: "Gryan Stoutmantle", type: "dungeon", chain: "The Defias Brotherhood", requires: "def-willem", group: true, reward: "gear",
          title: "Fire in the Foundry", summary: "Shut down the goblin foundry that casts the ship's cannon.",
          text: "Willem says the goblins cast cannon down there, day and night. A warship with no guns is just a boat.\nStop the foundry, however you manage it.",
          completion: "The foundry falls silent. Whatever's waiting in the cove, it'll have fewer guns.",
          objectives: [todo("The foundry stopped (fought, bribed or wrecked)")] },
        { id: "def-letter", zone: "Stormwind City", place: "Stormwind Keep", level: 9, giver: "Gryan Stoutmantle", type: "chain", chain: "The Defias Brotherhood", requires: "wf-deadmines-2", reward: "finale", marks: 3,
          title: "The Letter in VanCleef's Coat", summary: "Carry VanCleef's letter to Steward Graye at Stormwind Keep.",
          text: "This letter... it names no one, but it says enough. Someone in that city paid for all of this.\nTake it to your honest steward. Let's see if Stormwind can read when it wants to.",
          completion: "Graye reads the letter twice. Then he sends for the guard, and Clerk Ambrin Coyle is led away in chains. \"This is the beginning,\" Graye says quietly. \"Not the end.\"",
          objectives: [todo("Letter delivered to Steward Graye"), todo("Clerk Coyle confronted")] },
      ],
      handouts: [
        { id: "vancleef-letter", title: "The Letter in VanCleef's Coat", text: "Heavy cream paper, folded twice, sealed with plain red wax: no device, no initials.\n'Master VanCleef,\nThe enclosed will see your ship finished. Our clerk at the Keep will see that no warning from the provinces reaches the Regent until it is too late.\nYou want your debt paid. We want the House of Nobles cleared of certain old families. When your ship enters the harbor, we will both have what we want.\nBurn this letter.\n— A friend at court'",
          dmNotes: "VanCleef didn't burn it: he didn't trust his patron either. The letter proves Coyle's guilt and that a noble faction funded the Brotherhood. Who the 'friend at court' is, is your sequel's mystery." },
      ],
      shops: [],
      encounters: [
        { id: "dm-tunnels", name: "The mine tunnels", notes: "Laborers in a narrow tunnel, mine carts as cover. Laborers surrender at half their number.", foes: [{ member: "Defias Footpad", level: 7, count: 3, drops: [{ name: "The Brotherhood's Payroll Chest", qty: 1, loot: { quality: "common", value: 4000, text: "The Deadmines' wages in silver and gold. Sell it, or use it to buy off Fizzwick's goblins." } }] }, { member: "Defias Thug", level: 7, count: 3 }] },
        { id: "dm-krogg", name: "Krogg the foreman", notes: "The ogre foreman in the main gallery. He can be bought off with a feast.", foes: [{ name: "Krogg", level: 8, count: 1, features: [{ name: "Foreman's Bellow (Recharge 5–6)", text: "Bonus action: each enemy within 30 ft makes a DC {DC} Spirit save or is Frightened until the end of its next turn; each Defias laborer within 30 ft gains advantage on its next attack.", sim: { damage: 3 } }, { name: "Club Sweep", text: "When Krogg hits with his club, a second creature within his reach takes half the damage.", sim: { damage: 6 } }], grade: "elite", type: "Giant", drops: [{ name: "Foreman's Mining Helm", qty: 1, loot: { quality: "uncommon", slot: "head", value: 1500, scores: { sta: 1 }, text: "An ogre-sized helm, cut down by a smith. The candle on top never goes out: bright light 10 ft." } }] }, { member: "Defias Footpad", level: 7, count: 2 }] },
        { id: "dm-foundry", name: "The goblin foundry", notes: "Fizzwick in his shredder, two goblin assistants, molten metal channels (difficult terrain, 2d6 fire to anyone pushed in).", foes: [{ name: "Fizzwick's Shredder", level: 9, count: 1, features: [{ name: "Saw Whirl (Recharge 5–6)", text: "Action: each creature within 5 ft of the shredder makes a DC {DC} Agility save, taking 4d8 slashing damage on a failure, or half as much on a success.", sim: { damage: 7 } }, { name: "Overheat", text: "While Bloodied, the shredder vents scalding steam: at the start of its turn, each creature within 5 ft takes 2d6 fire damage.", sim: { damage: 4 } }], grade: "elite", type: "Mechanical", drops: [{ name: "Sprocketgrind Goggles", qty: 1, loot: { quality: "rare", slot: "head", value: 3000, scores: { int: 1, agi: 1 }, text: "Three pairs of lenses on one strap. You can read text in dim light as if it were bright." } }] }, { member: "Defias Wizard", level: 8, count: 2 }, { member: "Defias Footpad", level: 8, count: 2 }] },
        { id: "dm-cove", name: "The cove and the gangplank", notes: "Pirates on the ship's deck; cannon fire every other round (Agility save for half).", foes: [{ name: "Captain Greyhook", level: 9, count: 1, features: [{ name: "Hook and Haul", text: "When his hook hits, he can pull the target up to 10 ft toward him and grapple it (escape DC {DC}). A grappled creature can't reach the cannons.", sim: { damage: 2 } }, { name: "Broadside! (once)", text: "Bonus action: he bellows for the cannons. At the start of the next round, a 15-ft-radius area he chooses within 120 ft is hit: DC {DC} Agility save, 4d10 bludgeoning damage, half on a success.", sim: { damage: 5 } }], grade: "elite", drops: [{ name: "Greyhook's Cutlass", qty: 1, ref: "weapon:scimitar", loot: { quality: "rare", slot: "mainHand", value: 3500, weapon: 2 } }] }, { member: "Defias Highwayman", level: 9, count: 4 }] },
        { id: "dm-vancleef", name: "Edwin VanCleef", notes: "On the deck. Two cutlasses; when Bloodied, he calls one more Defias Overseer from below deck.", foes: [{ name: "Edwin VanCleef", level: 10, count: 1, features: [{ name: "Blade Flurry (Recharge 5–6)", text: "Action: VanCleef makes one cutlass attack against every creature within 5 ft of him.", sim: { damage: 6 } }, { name: "The Brotherhood Stands (once)", text: "When first Bloodied, he calls a Defias Overseer up from below deck. It arrives at a hatch and acts right after him.", sim: { hp: 30, damage: 4 } }, { name: "Riposte", text: "Reaction, when a creature within 5 ft misses him with a melee attack: one cutlass attack against it.", sim: { damage: 3 } }], grade: "boss", drops: [
          { name: "VanCleef's Blade", qty: 1, ref: "weapon:shortsword", loot: { quality: "rare", slot: "mainHand", value: 5000, weapon: 2, text: "A mason's chisel steel forged into a blade. Once per long rest, when you hit, deal an extra 2d6 damage." } },
          { name: "Cape of the Brotherhood", qty: 1, loot: { quality: "rare", slot: "back", value: 4500, scores: { agi: 1, sta: 1 } } },
          { name: "Mason's Signet", qty: 1, loot: { quality: "uncommon", slot: "ring", value: 1500, scores: { pre: 1 }, text: "The Stonemasons' Guild's compass and square. Old masons in Westfall and Stormwind will treat you as a friend." } },
          { name: "The Letter in VanCleef's Coat", qty: 1, loot: { quality: "common", value: 0, text: "The handout of the same name. Take it to Steward Graye." } },
        ] }, { member: "Defias Overseer", level: 9, count: 3 }] },
      ],
      ending: "Grant level 8 after the foundry and level 9 when the heroes stand before VanCleef, or right after. Level 10 comes with the epilogue at the Keep.",
    },
  ],
  sequel:
    "Clerk Coyle is in the Stockade, and so (if he survived) is VanCleef. A riot there (the Quest Library's 'Riot at the Stockade' story, levels 8–10) is the Brotherhood's last throw: freeing their leaders. "
    + "Beyond that lies the real mystery: the 'friend at court' who paid for a warship to sail on Stormwind. Steward Graye will need trusted heroes, and the House of Nobles is very good at keeping secrets.",
};
