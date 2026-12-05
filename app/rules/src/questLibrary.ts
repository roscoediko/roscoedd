// The Quest Library: ready-made Alliance quests around Stormwind (Elwynn Forest, Westfall, Redridge Mountains,
// Duskwood and Stormwind City) for the DM to activate. Each one names the zone's own creatures (Chapter 10), so
// kill objectives count in fights; gather and craft objectives name real materials and recipe items (Chapter 5),
// so they count from the bags. Rewards are built at activation from the quest's level: coins (Chapter 8, Loot
// Guidelines), a choice of supplies or green gear (one for each role), and Stormwind reputation.
// All story text is original.

import { RENOWN_FACTIONS } from "./renown";
import { HORDE_QUESTS } from "./questLibraryHorde";
import { makeGear } from "./loot";
import type { Quest, QuestObjective, QuestRewardItem } from "./quests";
import type { GameData } from "./types";

export type LibraryType = "kill" | "drop" | "gather" | "craft" | "travel" | "reputation" | "chain" | "class" | "dungeon";
export type RewardStyle = "supplies" | "gear" | "coin" | "finale" | "dungeon";

export interface QuestSeed {
  id: string;
  zone: string;
  /** Where in the zone ("Northshire Abbey"). */
  place: string;
  level: number;
  giver: string;
  title: string;
  summary: string;
  text: string;
  completion: string;
  objectives: Omit<QuestObjective, "id">[];
  type: LibraryType;
  /** What it pays (default: supplies below 3rd level, gear from 3rd). */
  reward?: RewardStyle;
  /** Renown marks (default 1; a chain's last step 2; a dungeon 3). */
  marks?: number;
  /** Whose renown it earns (default Stormwind): "orgrimmar", "thunder-bluff", "undercity", "darkspear"... */
  faction?: string;
  /** A story of several quests: its name, and the quest before this one. */
  chain?: string;
  requires?: string;
  repeatable?: boolean;
  group?: boolean;
  classes?: string[];
}

// ----------------------------------------------------------------- shorthands
const kill = (target: string, need: number, text = `${target} slain`): Omit<QuestObjective, "id"> => ({ kind: "kill", target, need, text });
/** Things taken from the creatures killed ("Gnoll paws"): counts like kills, reads like collecting. */
const drop = (text: string, target: string, need: number): Omit<QuestObjective, "id"> => ({ kind: "kill", target, need, text });
const bring = (item: string, need: number, text = item): Omit<QuestObjective, "id"> => ({ kind: "collect", target: item, need, text });
const todo = (text: string, need = 1): Omit<QuestObjective, "id"> => ({ kind: "other", need, text });

const E = "Elwynn Forest", W = "Westfall", R = "Redridge Mountains", D = "Duskwood", S = "Stormwind City";

const ALLIANCE_QUESTS: QuestSeed[] = [
  // ================================================================ Elwynn Forest (1–4)
  { id: "elw-teeth-treeline", zone: E, place: "Northshire Valley", level: 1, giver: "Ranger Tessa Holloway", type: "kill",
    title: "Teeth in the Treeline", summary: "Kill 6 Young Wolves around Northshire Valley.",
    text: "The young wolves have grown bold since the harvest. They've taken two lambs this week and chased a novice back to the abbey gates.\nThin the pack before someone smaller than a lamb gets hurt.",
    completion: "That's quieter already. The shepherds will sleep tonight.", objectives: [kill("Young Wolf", 6)] },
  { id: "elw-candles-vineyard", zone: E, place: "Northshire Vineyards", level: 1, giver: "Brother Aldous", type: "kill",
    title: "Rats with Candles", summary: "Drive 8 Kobold Vermin out of the abbey vineyards.",
    text: "Kobolds in the vineyard rows, of all places. They creep in at dusk with those wretched candles on their heads and gnaw at the vines.\nThe Light teaches patience. The vintner does not. Clear them out.",
    completion: "The vines are safe, and the vintner has stopped shouting. Two miracles in one day.", objectives: [kill("Kobold Vermin", 8)] },
  { id: "elw-torches-mine", zone: E, place: "Northshire Abbey", level: 1, giver: "Quartermaster Lowell Barr", type: "craft", reward: "coin",
    title: "Light for the Lower Galleries", summary: "Bring 5 Torches to the abbey quartermaster.",
    text: "The abbey's cellars run deeper than most know, and someone has been helping themselves to our torches. Any merchant sells them for a copper.\nBring me five and I'll pay you better than the merchant will.",
    completion: "Five torches, all dry. Good work.", objectives: [bring("Torch", 5)] },
  { id: "elw-crate-goldshire", zone: E, place: "Goldshire", level: 1, giver: "Quartermaster Lowell Barr", type: "travel",
    title: "A Crate for the Lion's Pride", summary: "Carry the abbey's crate to the innkeeper in Goldshire.",
    text: "The abbey brews a little honey mead, and the Lion's Pride Inn takes a crate every month. It's a pleasant walk south along the road.\nMind the wolves, and don't sample the cargo.",
    completion: "\"From the brothers? Wonderful.\" The innkeeper counts the bottles twice and pours you a cup on the house.",
    objectives: [todo("Crate delivered to the Lion's Pride Inn")] },
  { id: "elw-clean-linen", zone: E, place: "Northshire Abbey", level: 2, giver: "Brother Aldous", type: "craft",
    title: "Clean Linen", summary: "Bring 4 Linen bandages to the abbey infirmary.",
    text: "Our infirmary is full of farmhands with bite marks and bruises. Bandages go faster than we can wind them.\nIf you know a little first aid, linen is easy to come by. Four would help.",
    completion: "Bless you. These will be on a wound before nightfall.", objectives: [bring("Linen bandage", 4)] },
  { id: "elw-red-kerchiefs", zone: E, place: "Northshire Vineyards", level: 2, giver: "Marshal Dughan", type: "kill",
    title: "Red Kerchiefs", summary: "Kill 6 Defias Thugs near the vineyards.",
    text: "Men in red kerchiefs have been seen by the vineyard fences. They call themselves the Defias, and they're no simple bandits. They organize, and they hate Stormwind.\nStrike at them before they grow comfortable here.",
    completion: "Six fewer kerchiefs. They'll be back, but now they know we're watching.", objectives: [kill("Defias Thug", 6)] },
  { id: "elw-pork-pot", zone: E, place: "Goldshire", level: 2, giver: "Cook Ambrose Penn", type: "drop",
    title: "Pork for the Pot", summary: "Bring back 6 boar haunches from the forest's boars.",
    text: "Half of Goldshire eats at the Lion's Pride, and the other half wants to. My larder is bare.\nThe boars east of the road are fat this year. Six haunches and supper's on me for a week.",
    completion: "Now that's a haunch! Sit down, I'll have something sizzling in no time.", objectives: [drop("Boar haunches", "Boar", 6)] },
  { id: "elw-taste-home", zone: E, place: "Goldshire", level: 2, giver: "Cook Ambrose Penn", type: "craft", requires: "elw-pork-pot", chain: "Cook Ambrose's Kitchen",
    title: "A Taste of Home", summary: "Cook 3 Roasted Boar Meat for the inn's travellers.",
    text: "You've a feel for a good cut. Now let's see if you have a feel for a fire.\nRoast three portions the way your mother would have, and I'll serve them to the guardsmen. They'll tell me if you got it right.",
    completion: "The guards cleaned their plates. You've a cook's hands, friend.", objectives: [bring("Roasted Boar Meat", 3)] },
  { id: "elw-fargo-trouble", zone: E, place: "Fargodeep Mine", level: 2, giver: "Foreman Ilsa Brandt", type: "chain", chain: "The Fargodeep Kobolds",
    title: "Trouble at Fargodeep", summary: "Clear 6 Kobold Laborers from the mouth of Fargodeep Mine.",
    text: "We dug that mine for twenty years, and in one week the kobolds took it. They swarm at the entrance with picks and shovels like they own the place.\nPush them back from the mouth so my crew can get our tools out.",
    completion: "We got the carts out. But there's something deeper down they're protecting.", objectives: [kill("Kobold Laborer", 6)] },
  { id: "elw-fargo-candles", zone: E, place: "Fargodeep Mine", level: 2, giver: "Foreman Ilsa Brandt", type: "chain", chain: "The Fargodeep Kobolds", requires: "elw-fargo-trouble",
    title: "Candle Stubs", summary: "Collect 8 candle stubs from Fargodeep's kobolds.",
    text: "Kobolds can't work in the dark. Take away their candles and you take away their courage.\nBring me the stubs off their heads. I want to know how many of them there are down there.",
    completion: "Eight candles. That's a big nest. Whatever leads them must be clever.", objectives: [drop("Candle stubs", "Kobold", 8)] },
  { id: "elw-fargo-goldtooth", zone: E, place: "Fargodeep Mine", level: 3, giver: "Foreman Ilsa Brandt", type: "chain", chain: "The Fargodeep Kobolds", requires: "elw-fargo-candles", reward: "finale", group: true,
    title: "The Goldtooth Problem", summary: "Defeat Goldtooth in the depths of Fargodeep and recover the mine's strongbox.",
    text: "The kobolds have a leader. My crew calls him Goldtooth, after the nuggets he's stuffed in his gums. He sits on the mine's strongbox at the bottom of the shaft.\nGo down there, end him, and bring the box back. It holds every miner's wages.",
    completion: "The strongbox! Every coin still in it. Fargodeep is ours again. Take your share, you earned it.",
    objectives: [kill("Goldtooth", 1, "Goldtooth defeated"), todo("Mine strongbox recovered")] },
  { id: "elw-jasperlode", zone: E, place: "Jasperlode Mine", level: 3, giver: "Guard Corwin Hale", type: "kill",
    title: "Ore Thieves of Jasperlode", summary: "Kill 4 Kobold Geomancers and 2 Kobold Taskmasters in Jasperlode Mine.",
    text: "Jasperlode's kobolds are a different breed. Some of them work earth magic, and their taskmasters drive the rest like mules.\nCut off the head and the body scatters.",
    completion: "With the geomancers gone, the rest are scattering like mice.", objectives: [kill("Kobold Geomancer", 4), kill("Kobold Taskmaster", 2)] },
  { id: "elw-mother-fang", zone: E, place: "Jasperlode Mine", level: 3, giver: "Guard Corwin Hale", type: "kill", group: true, requires: "elw-jasperlode",
    title: "Webs in the Lower Shaft", summary: "Kill 5 Mine Spiders and the great spider Mother Fang.",
    text: "When we chased off the kobolds, we found why they'd been so desperate. Something has been nesting in the lower shaft, something big. The miners call her Mother Fang.\nBring friends. And antivenom.",
    completion: "Mother Fang, dead? The miners will drink to you for a month.", objectives: [kill("Mine Spider", 5), kill("Mother Fang", 1, "Mother Fang slain")] },
  { id: "elw-peacebloom", zone: E, place: "Northshire Abbey", level: 2, giver: "Sister Imogen Vance", type: "gather",
    title: "Peacebloom for the Healers", summary: "Gather 10 Peacebloom for the abbey's herb room.",
    text: "Peacebloom and silverleaf grow wild along every path in Elwynn, if you know what to look for. Our stores are low.\nAn herbalist's eye would serve us well.",
    completion: "These will make a fine poultice. The novices thank you.", objectives: [bring("Peacebloom", 10)] },
  { id: "elw-copper-smithy", zone: E, place: "Goldshire", level: 2, giver: "Smith Argus Tull", type: "gather",
    title: "Copper for the Smithy", summary: "Mine 10 Copper Ore for Goldshire's smith.",
    text: "Can't shoe a horse or mend a blade without metal, and the mines have been crawling with kobolds.\nIf you can swing a pick, the hills are full of copper veins.",
    completion: "Good clean ore. I'll have the militia's blades sharp by morning.", objectives: [bring("Copper Ore", 10)] },
  { id: "elw-winter-hides", zone: E, place: "Goldshire", level: 2, giver: "Tanner Marla Stoke", type: "gather",
    title: "Hides for Winter", summary: "Skin and bring 10 Light Leather.",
    text: "Winter's coming and half of Goldshire's children are wearing their fathers' old coats. I can stitch them warm ones if I have leather.\nSkin what you hunt. Waste nothing.",
    completion: "Fine hides. Some lucky child will be warm this year.", objectives: [bring("Light Leather", 10)] },
  { id: "elw-crystal-catch", zone: E, place: "Crystal Lake", level: 2, giver: "Old Pell the Fisherman", type: "gather",
    title: "Crystal Lake Catch", summary: "Catch 10 Longjaw Mud Snapper at Crystal Lake.",
    text: "My knees won't let me stand on the dock anymore, but the inn still wants its fish.\nCrystal Lake is full of them. Bring me ten and I'll show you my secret bait.",
    completion: "Ha! Not bad at all. The trick is cheese, by the way. Don't tell anyone.", objectives: [bring("Longjaw Mud Snapper", 10)] },
  { id: "elw-murlocs-crystal", zone: E, place: "Crystal Lake", level: 3, giver: "Old Pell the Fisherman", type: "kill",
    title: "Gurgles at the Shore", summary: "Kill 8 Murlocs along the shores of Crystal Lake.",
    text: "Murlocs have come up the river and settled on my lake. They steal nets, they steal fish, and they make that awful noise all night.\nSend them back where they came from.",
    completion: "Silence! Blessed silence. I'd forgotten what it sounds like.", objectives: [kill("Murloc", 8)] },
  { id: "elw-riverpaw", zone: E, place: "Brackwell Pumpkin Patch", level: 3, giver: "Marshal Dughan", type: "kill", chain: "The Riverpaw Raiders",
    title: "Riverpaw Raiders", summary: "Kill 6 Gnoll Scavengers and 4 Gnoll Poachers raiding the eastern farms.",
    text: "A gnoll clan calling itself the Riverpaw has crossed into Elwynn from the west. They raid the pumpkin patches and the farmsteads east of the lake.\nShow them the Alliance still holds this forest.",
    completion: "The farmers send their thanks. But the Riverpaw have a leader, and he's still out there.", objectives: [kill("Gnoll Scavenger", 6), kill("Gnoll Poacher", 4)] },
  { id: "elw-ragemaw", zone: E, place: "Forest's Edge", level: 4, giver: "Marshal Dughan", type: "chain", chain: "The Riverpaw Raiders", requires: "elw-riverpaw", reward: "finale", group: true,
    title: "Ragemaw the Gutter", summary: "Hunt down Ragemaw, the Riverpaw warlord, at the forest's western edge.",
    text: "The Riverpaw answer to a brute called Ragemaw the Gutter. Our scouts found his camp near the forest's western edge, by the Westfall border.\nHe's twice the size of any gnoll you've faced. Don't go alone.",
    completion: "Ragemaw's head on the gate of Goldshire. The Riverpaw will think twice before coming back. Stormwind owes you.",
    objectives: [kill("Ragemaw", 1, "Ragemaw the Gutter slain")] },
  { id: "elw-gruff", zone: E, place: "Eastvale Logging Camp", level: 3, giver: "Woodsman Bram Fell", type: "kill", group: true,
    title: "The Grey Wolf of Eastvale", summary: "Hunt Gruff Swiftbite, the old wolf terrorizing Eastvale.",
    text: "There's a grey wolf in the eastern woods the size of a pony. Gruff Swiftbite, we call him. He's taken two of my lumbermen's dogs and nearly one lumberman.\nHe's cunning. He'll circle you. Bring someone to watch your back.",
    completion: "Old Swiftbite, gone at last. I almost miss him. Almost.", objectives: [kill("Gruff Swiftbite", 1, "Gruff Swiftbite slain")] },
  { id: "elw-honey-claws", zone: E, place: "Eastvale Logging Camp", level: 3, giver: "Woodsman Bram Fell", type: "drop",
    title: "Honey and Claws", summary: "Bring 4 bear claws from the black bears of the eastern woods.",
    text: "The bears have found the camp's honey stores, and they're not leaving. A bear claw on the door is supposed to keep the others off.\nI'm not superstitious, but I'm not taking chances either.",
    completion: "Four claws, four doors. We'll see if the old tale's true.", objectives: [drop("Bear claws", "Bear", 4)] },
  { id: "elw-pumpkins-pride", zone: E, place: "Stonefield and Brightwood Farms", level: 2, giver: "Granny Hollis Brightwood", type: "travel",
    title: "Pumpkins and Pride", summary: "Carry a peace offering between two feuding farms, and talk sense into both.",
    text: "My grandson and the Stonefield girl are sweet on each other, and their fathers would rather see the fields burn than let them marry. All over a fence line.\nTake this pie to Farmer Stonefield and tell him the Brightwoods want peace. Then come back and tell my stubborn son what Stonefield said.",
    completion: "A truce! Over pie, of all things. Thank you, dear. There'll be a wedding by spring.",
    objectives: [todo("Pie delivered to Farmer Stonefield"), todo("Farmer Brightwood talked round")] },
  { id: "elw-tower-azora", zone: E, place: "Tower of Azora", level: 3, giver: "Magus Orrin Vale", type: "kill",
    title: "Lights in the Tower", summary: "Kill 2 Defias Wizards near the Tower of Azora and report what they were after.",
    text: "Someone has been lurking about my tower at night, chanting. Defias hedge-mages, if I'm any judge. They're after something in my library.\nDeal with them, and find out what they wanted.",
    completion: "A map of the Stormwind sewers? Curious. I'll pass this to the Keep at once.",
    objectives: [kill("Defias Wizard", 2), todo("Their orders found and read")] },
  { id: "elw-watch-patrol", zone: E, place: "Goldshire", level: 2, giver: "Sergeant Willem Ashby", type: "reputation", repeatable: true, reward: "coin",
    title: "Patrol the Goldshire Road", summary: "Kill 5 Defias along the road. The watch pays for every patrol.",
    text: "The Stormwind Guard is stretched thin. Any able sword who walks the Goldshire road and deals with the Defias gets the watch's pay and the Crown's thanks.\nCome back as often as you like.",
    completion: "Patrol logged. Here's your pay, with the Crown's thanks.", objectives: [kill("Defias", 5)] },
  { id: "elw-report-stormwind", zone: E, place: "Goldshire", level: 3, giver: "Marshal Dughan", type: "travel",
    title: "Report to the Keep", summary: "Carry Marshal Dughan's report to Stormwind Keep.",
    text: "Kobolds, gnolls and Defias, all in one season. Stormwind needs to know Elwynn is under strain.\nTake this report to the Keep. The guards at the gate will tell you where to go.",
    completion: "The steward reads the report twice, frowning. \"The Marshal is right. We'll send what men we can.\"",
    objectives: [todo("Report delivered to Stormwind Keep")] },

  // ================================================================ Westfall (4–7)
  { id: "wf-volunteers", zone: W, place: "Sentinel Hill", level: 4, giver: "Gryan Stoutmantle", type: "kill", chain: "The People's Militia",
    title: "Volunteers Wanted", summary: "Sign up with the People's Militia, then kill 6 Defias Footpads.",
    text: "Stormwind abandoned Westfall. So we defend ourselves now: farmers, widows and anyone willing to hold a spear. We call ourselves the People's Militia.\nSign the roll, and prove you mean it.",
    completion: "Welcome to the Militia. We don't have uniforms, but we do have each other.",
    objectives: [todo("Name signed on the Militia roll"), kill("Defias Footpad", 6)] },
  { id: "wf-goretusk-flanks", zone: W, place: "Saldean's Farm", level: 4, giver: "Salma Holloway", type: "drop",
    title: "Goretusk Flanks", summary: "Bring 6 goretusk flanks to Saldean's Farm.",
    text: "With the fields burned there's nothing to harvest but what runs on four legs. The goretusks are mean, but they're good eating.\nSix flanks will feed the refugees for days.",
    completion: "The children will eat tonight. Thank you.", objectives: [drop("Goretusk flanks", "Goretusk", 6)] },
  { id: "wf-liver-pie", zone: W, place: "Saldean's Farm", level: 5, giver: "Salma Holloway", type: "craft", requires: "wf-goretusk-flanks",
    title: "Pie for the Sentinels", summary: "Cook 3 Goretusk Liver Pies for the Militia on Sentinel Hill.",
    text: "My husband swears by goretusk liver pie. Says it puts iron in a man's spine. The Militia could use some iron.\nBake three and run them up to Sentinel Hill while they're warm.",
    completion: "The sentries are singing your praises. Mostly with their mouths full.", objectives: [bring("Goretusk Liver Pie", 3)] },
  { id: "wf-rusted-harvesters", zone: W, place: "The Molsen Farm", level: 4, giver: "Farmer Tobin Molsen", type: "kill",
    title: "Rusted Harvesters", summary: "Destroy 8 Harvest Golems stalking the fields.",
    text: "Those golems used to bring in the wheat. Then the Defias tinkered with them, and now they bring in farmers. They stalk the fields day and night.\nBreak them before they break anyone else.",
    completion: "The fields are still again. I almost miss the clanking.", objectives: [kill("Harvest Golem", 8)] },
  { id: "wf-golem-cogs", zone: W, place: "The Molsen Farm", level: 5, giver: "Tinkerer Pipwick Gearsong", type: "drop", requires: "wf-rusted-harvesters",
    title: "Gears and Springs", summary: "Salvage 6 golem cogs from Harvest Golems.",
    text: "Who reprogrammed these golems? Someone clever. I want their cogs. The markings will tell me whose workshop they came from.\nSalvage six, and don't bend the teeth!",
    completion: "These marks... they came out of a Stormwind guild workshop. The Defias have friends inside the city.",
    objectives: [drop("Golem cogs", "Harvest Golem", 6)] },
  { id: "wf-longshore", zone: W, place: "Longshore", level: 5, giver: "Captain Dalia Merrow", type: "kill",
    title: "Longshore Raids", summary: "Kill 5 Murloc Netters and 5 Murloc Tidehunters on the coast.",
    text: "The murlocs have pushed up the Longshore beaches as far as the lighthouse road. Their netters drag anyone who wanders too close into the surf.\nPush them back into the sea.",
    completion: "The beach road is open again. Fishermen are already heading out.", objectives: [kill("Murloc Netter", 5), kill("Murloc Tidehunter", 5)] },
  { id: "wf-murkeye", zone: W, place: "Longshore", level: 6, giver: "Captain Dalia Merrow", type: "kill", requires: "wf-longshore", group: true,
    title: "The Old One of the Shore", summary: "Slay Old Murk-Eye, the ancient murloc who leads the coast tribes.",
    text: "The murlocs follow an ancient one. Grey-scaled, half-blind, bigger than any I've seen. They call him something we can't pronounce. We call him Old Murk-Eye.\nKill him and the tribes will scatter.",
    completion: "Old Murk-Eye is gone? Then the coast belongs to Westfall again.", objectives: [kill("Old Murk-Eye", 1, "Old Murk-Eye slain")] },
  { id: "wf-dagger-hills", zone: W, place: "The Dagger Hills", level: 5, giver: "Scout Hanna Reed", type: "kill",
    title: "Riverpaw in the Hills", summary: "Kill 5 Gnoll Brutes and 3 Gnoll Mystics in the Dagger Hills.",
    text: "The Riverpaw gnolls have dug into the Dagger Hills, and their mystics are teaching the brutes new tricks.\nTake out the mystics first. Brutes without guidance are just big.",
    completion: "Without their mystics the Riverpaw are falling to squabbling. Good work.", objectives: [kill("Gnoll Brute", 5), kill("Gnoll Mystic", 3)] },
  { id: "wf-red-bandanas", zone: W, place: "Moonbrook", level: 5, giver: "Gryan Stoutmantle", type: "chain", chain: "The Defias Brotherhood", requires: "wf-volunteers",
    title: "Red Bandanas", summary: "Take 10 red bandanas from Defias in Westfall.",
    text: "Every Defias wears the red. Bring me their bandanas. I want to count them, and I want them to know we're counting.",
    completion: "Ten. There are far more than ten in Moonbrook. We need to find out who's giving the orders.",
    objectives: [drop("Red bandanas", "Defias", 10)] },
  { id: "wf-overseers", zone: W, place: "Moonbrook", level: 6, giver: "Gryan Stoutmantle", type: "chain", chain: "The Defias Brotherhood", requires: "wf-red-bandanas",
    title: "The Overseers", summary: "Kill 3 Defias Overseers and search their bodies for orders.",
    text: "The Defias have overseers in Moonbrook who run their crews. They carry orders from higher up.\nKill them and bring me whatever they're carrying.",
    completion: "These orders are written in cipher. Clever. Someone in Moonbrook can read it, and so will we.",
    objectives: [kill("Defias Overseer", 3), todo("Ciphered orders recovered")] },
  { id: "wf-cipher", zone: W, place: "Sentinel Hill", level: 6, giver: "Scholar Ernst Vale", type: "chain", chain: "The Defias Brotherhood", requires: "wf-overseers",
    title: "A Letter in Code", summary: "Find the cipher key in the Defias hideout and decode the orders.",
    text: "The cipher is a book cipher. The Defias use a particular book as the key, and every hideout should have a copy.\nFind it, and we'll read their secrets.",
    completion: "\"Deliver the shipment to the Deadmines. The ship is nearly finished. — V.\" A ship? Under Moonbrook?",
    objectives: [todo("Cipher book found in a Defias hideout"), todo("Orders decoded at Sentinel Hill")] },
  { id: "wf-moonbrook-secret", zone: W, place: "Moonbrook", level: 7, giver: "Gryan Stoutmantle", type: "chain", chain: "The Defias Brotherhood", requires: "wf-cipher", reward: "finale",
    title: "Moonbrook's Secret", summary: "Find the hidden entrance to the Deadmines beneath Moonbrook.",
    text: "A ship, under the ground. It sounds mad. But the Defias were stonemasons once, the ones who rebuilt Stormwind and were never paid. They could hide anything.\nFind the way in. Don't go further. Not yet.",
    completion: "The smithy at Moonbrook... a tunnel behind the forge. So that's where they've been all along. Rest, then we go in.",
    objectives: [todo("The hidden entrance found")] },
  { id: "wf-deadmines-1", zone: W, place: "The Deadmines", level: 7, giver: "Gryan Stoutmantle", type: "dungeon", chain: "The Deadmines", requires: "wf-moonbrook-secret", group: true, reward: "gear",
    title: "Into the Deadmines", summary: "Fight through the Deadmines: kill 12 Defias in the tunnels.",
    text: "This is it. The Defias stronghold. Tunnels, goblin machinery and the Brotherhood's best.\nGet in, break their hold on the mines, and find that ship.",
    completion: "You're through the tunnels? Then the ship is close. One more push.", objectives: [kill("Defias", 12)] },
  { id: "wf-deadmines-2", zone: W, place: "The Deadmines", level: 9, giver: "Gryan Stoutmantle", type: "dungeon", chain: "The Deadmines", requires: "wf-deadmines-1", group: true, reward: "dungeon",
    title: "The Brotherhood's Ship", summary: "Board the hidden ship and defeat the Defias kingpin.",
    text: "At the heart of the Deadmines is a cavern with a full-sized warship, built in secret. The man who leads them waits aboard.\nEnd this. For Westfall.",
    completion: "It's over. The Brotherhood is broken. Westfall will never forget what you did here.",
    objectives: [todo("The Defias kingpin defeated"), todo("The ship's orders recovered")] },
  { id: "wf-jangolode", zone: W, place: "Jangolode Mine", level: 4, giver: "Miner Hoss Barrow", type: "kill",
    title: "Kobolds in the Jangolode", summary: "Kill 6 Kobold Tunnelers and 4 Kobold Geomancers.",
    text: "Jangolode was a good mine before the kobolds. Now it's a kobold kingdom.\nClear the upper tunnels and we might salvage our equipment.",
    completion: "We got the carts back. Not the ore, but the carts.", objectives: [kill("Kobold Tunneler", 6), kill("Kobold Geomancer", 4)] },
  { id: "wf-seed-soil", zone: W, place: "Sentinel Hill", level: 4, giver: "Salma Holloway", type: "gather",
    title: "Mouths to Feed", summary: "Bring 10 Chunks of Boar Meat for the refugee kitchens.",
    text: "Every week more families arrive at Sentinel Hill with nothing but the clothes on their backs.\nAny meat you can hunt will go into the pot.",
    completion: "There'll be stew tonight, and plenty of it.", objectives: [bring("Chunk of Boar Meat", 10)] },
  { id: "wf-bread", zone: W, place: "Sentinel Hill", level: 4, giver: "Quartermaster Lewis", type: "craft", reward: "coin",
    title: "Bread for Sentinel Hill", summary: "Buy or bake 10 Freshly baked bread for the Militia.",
    text: "The Militia marches on its stomach, and right now its stomach is empty. Stormwind's bakers will sell to anyone with coin.\nBring ten loaves and I'll pay you back with interest.",
    completion: "Ten loaves! The men will think it's a holiday.", objectives: [bring("Freshly baked bread", 10)] },
  { id: "wf-hungry-dogs", zone: W, place: "The Dust Plains", level: 4, giver: "Farmer Tobin Molsen", type: "kill",
    title: "Hungry Dogs", summary: "Kill 8 Prairie Wolves harrying the farmsteads.",
    text: "Wolves come down off the plains every night and pick at whatever we've managed to keep alive.\nThin them out.",
    completion: "Quieter nights. Thank you.", objectives: [kill("Prairie Wolf", 8)] },
  { id: "wf-wolf-meat", zone: W, place: "Sentinel Hill", level: 4, giver: "Salma Holloway", type: "craft", requires: "wf-hungry-dogs",
    title: "Spiced for Strength", summary: "Cook 4 Spiced Wolf Meat for the night watch.",
    text: "Those wolves you killed? Waste not. Spiced wolf meat keeps a sentry awake through the night.\nCook four portions.",
    completion: "Spicy enough to wake the dead. Perfect.", objectives: [bring("Spiced Wolf Meat", 4)] },
  { id: "wf-sharpening", zone: W, place: "Sentinel Hill", level: 5, giver: "Armorer Brenna Cole", type: "craft",
    title: "Edges for the Militia", summary: "Make 5 Rough Sharpening Stones for the Militia's blades.",
    text: "Half the Militia's swords were farm tools a month ago. They need an edge.\nA smith's apprentice can knock out sharpening stones from rough stone and a little copper.",
    completion: "Now these will do. Thank you.", objectives: [bring("Rough Sharpening Stone", 5)] },
  { id: "wf-shot", zone: W, place: "Sentinel Hill", level: 5, giver: "Armorer Brenna Cole", type: "craft", reward: "coin",
    title: "Shot for the Sentinels", summary: "Bring 40 Light shot for the Militia's few guns.",
    text: "We've a handful of old dwarven rifles and nothing to load them with. Engineers make shot, and merchants sell it.\nForty rounds would make a difference.",
    completion: "Our riflemen thank you. Loudly.", objectives: [bring("Light shot", 40)] },
  { id: "wf-collector", zone: W, place: "Gold Coast Quarry", level: 7, giver: "Gryan Stoutmantle", type: "kill", group: true,
    title: "The Collector", summary: "Defeat Ironjaw the Collector, who extorts Westfall's farmers for the Defias.",
    text: "A brute called Ironjaw goes farm to farm \"collecting\" for the Brotherhood. Those who don't pay are found in their wells.\nHe works out of the Gold Coast Quarry. Make him stop collecting.",
    completion: "Ironjaw is done. Word is spreading. People are starting to believe again.", objectives: [kill("Ironjaw the Collector", 1, "Ironjaw the Collector defeated")] },
  { id: "wf-highwaymen", zone: W, place: "The Westfall Road", level: 6, giver: "Captain Dalia Merrow", type: "kill",
    title: "Highway Robbery", summary: "Kill 6 Defias Highwaymen on the road to Duskwood.",
    text: "No caravan has made it from Westfall to Darkshire in a month. Highwaymen in red masks take everything.\nMake the road safe again.",
    completion: "A caravan got through this morning. First in weeks.", objectives: [kill("Defias Highwayman", 6)] },
  { id: "wf-militia-bounty", zone: W, place: "Sentinel Hill", level: 5, giver: "Gryan Stoutmantle", type: "reputation", repeatable: true, reward: "coin",
    title: "Militia Bounty", summary: "Kill 6 Defias. The Militia pays for every patrol.",
    text: "The Militia posts a standing bounty on the Brotherhood. Bring proof, collect your coin. Every time.",
    completion: "Bounty paid. Westfall thanks you.", objectives: [kill("Defias", 6)] },
  { id: "wf-lighthouse", zone: W, place: "The Westfall Lighthouse", level: 6, giver: "Keeper Morwen Tide", type: "travel",
    title: "Light the Beacon", summary: "Kill 3 Murloc Oracles at the lighthouse and relight its beacon.",
    text: "The murlocs put out the lighthouse beacon, and their oracles chant around it every night. Ships are breaking on the rocks.\nClear them and light the fire again.",
    completion: "The beacon burns! Every sailor on this coast owes you a drink.", objectives: [kill("Murloc Oracle", 3), todo("The beacon relit")] },

  // ================================================================ Redridge Mountains (5–9)
  { id: "rr-bridge-gnolls", zone: R, place: "Lakeshire Bridge", level: 5, giver: "Magistrate Solomon", type: "kill",
    title: "Gnolls at the Bridge", summary: "Kill 10 gnolls threatening the Lakeshire bridge.",
    text: "The Redridge gnolls grow bolder each day. They test our bridge at night, and one night they'll take it.\nShow them Lakeshire has teeth.",
    completion: "Lakeshire will sleep easier. For now.", objectives: [kill("Gnoll", 10)] },
  { id: "rr-bounty", zone: R, place: "Lakeshire", level: 6, giver: "Deputy Rosa Fenwick", type: "reputation", repeatable: true, reward: "coin",
    title: "Redridge Bounty", summary: "Bring 8 gnoll paws. Lakeshire pays for every set.",
    text: "Lakeshire pays a standing bounty on gnoll paws. Eight paws, one purse. As often as you like.",
    completion: "Eight paws, one purse. Pleasure doing business.", objectives: [drop("Gnoll paws", "Gnoll", 8)] },
  { id: "rr-everstill", zone: R, place: "Lake Everstill", level: 6, giver: "Fisherwoman Agnes Lake", type: "kill",
    title: "Murlocs of Lake Everstill", summary: "Kill 10 Murlocs on the shores of Lake Everstill.",
    text: "Murlocs on the lake, gnolls in the hills. Redridge has always been a hard place.\nClear the north shore so we can fish again.",
    completion: "The north shore is clear. Thank the Light.", objectives: [kill("Murloc", 10)] },
  { id: "rr-fish", zone: R, place: "Lakeshire", level: 5, giver: "Fisherwoman Agnes Lake", type: "gather",
    title: "Fish for Lakeshire", summary: "Catch 10 Bristle Whisker Catfish from Lake Everstill.",
    text: "With the murlocs about, no one's fished in weeks. Lakeshire's going hungry by its own lake.\nCatch what you can.",
    completion: "Lakeshire eats tonight!", objectives: [bring("Bristle Whisker Catfish", 10)] },
  { id: "rr-tarantulas", zone: R, place: "Redridge Canyons", level: 6, giver: "Ranger Corin Ash", type: "kill",
    title: "Spiders in the Pass", summary: "Kill 8 spiders nesting in the Redridge canyons.",
    text: "The canyon passes are webbed over, and travelers keep going missing. The spiders are getting bigger.\nBurn the webs. Kill what's in them.",
    completion: "The passes are clear. Good riddance.", objectives: [kill("Spider", 8)] },
  { id: "rr-iron", zone: R, place: "Lakeshire", level: 6, giver: "Smith Dorrin Hale", type: "gather",
    title: "Iron for the Bridge", summary: "Mine 10 Iron Ore to reinforce the Lakeshire bridge.",
    text: "If the gnolls want the bridge, they'll have to break iron to get it. I need ore. The hills are full of tin and iron veins.",
    completion: "With this I can bind every timber. Let them try.", objectives: [bring("Iron Ore", 10)] },
  { id: "rr-bear-haunch", zone: R, place: "Galardell Valley", level: 6, giver: "Cook Hilda Brask", type: "drop",
    title: "Bears of Galardell", summary: "Bring 6 bear haunches from the valley's bears.",
    text: "Bear stew is a Lakeshire tradition, and the guards are grumbling about plain bread.\nBring me haunches and I'll do the rest.",
    completion: "Stew tonight! You're welcome at my table any time.", objectives: [drop("Bear haunches", "Bear", 6)] },
  { id: "rr-mountain-boars", zone: R, place: "Redridge Canyons", level: 7, giver: "Ranger Corin Ash", type: "kill",
    title: "Mountain Boars", summary: "Kill 8 Mountain Boars trampling the lower farms.",
    text: "The mountain boars come down in herds and trample everything. Last week they flattened half of Alther's Mill.\nThin the herd.",
    completion: "The farmers are already replanting. Thank you.", objectives: [kill("Mountain Boar", 8)] },
  { id: "rr-canyon-kobolds", zone: R, place: "Redridge Canyons", level: 6, giver: "Miner Uri Stonehand", type: "kill",
    title: "Canyon Kobolds", summary: "Kill 4 Kobold Taskmasters and 6 Kobold Tunnelers in the canyons.",
    text: "Kobolds in the canyons, digging for anything shiny. They've nearly tunneled under the road.\nStop them before the road collapses.",
    completion: "The road should hold now. For a while.", objectives: [kill("Kobold Taskmaster", 4), kill("Kobold Tunneler", 6)] },
  { id: "rr-scout-packs", zone: R, place: "Render's Valley", level: 7, giver: "Magistrate Solomon", type: "chain", chain: "The Redridge Packs",
    title: "Scouting the Packs", summary: "Find the gnoll war camp in Render's Valley and count its strength.",
    text: "The gnolls aren't just raiding anymore. They're massing. I need to know how many and where.\nSneak into Render's Valley and count them. Don't be seen.",
    completion: "Three packs, under one banner. This is a war band, not a raiding party.",
    objectives: [todo("The war camp found"), todo("The packs counted")] },
  { id: "rr-packmasters", zone: R, place: "Render's Valley", level: 8, giver: "Magistrate Solomon", type: "chain", chain: "The Redridge Packs", requires: "rr-scout-packs",
    title: "Packmasters", summary: "Kill 3 Gnoll Packmasters to break the war band's chain of command.",
    text: "Each pack answers to a packmaster. Kill them, and the packs fight among themselves.\nIt's dangerous work. Take friends.",
    completion: "Two packs have turned on each other already. One leader remains.", objectives: [kill("Gnoll Packmaster", 3)] },
  { id: "rr-render-rock", zone: R, place: "Render's Rock", level: 9, giver: "Magistrate Solomon", type: "chain", chain: "The Redridge Packs", requires: "rr-packmasters", reward: "finale", group: true,
    title: "The Warlord of Render's Rock", summary: "Defeat the gnoll warlord and his brutes at Render's Rock.",
    text: "The warlord holds Render's Rock with his best brutes around him. End him, and Redridge is free.\nThe whole town is counting on you.",
    completion: "Lakeshire rings every bell it has. You've saved Redridge.",
    objectives: [kill("Gnoll Brute", 6), todo("The gnoll warlord defeated")] },
  { id: "rr-potions", zone: R, place: "Lakeshire", level: 7, giver: "Apothecary Mira Thorn", type: "craft",
    title: "Potions for the Watch", summary: "Bring 5 Lesser Healing Potions for Lakeshire's guards.",
    text: "Every guard on the bridge should have a healing draught on their belt. We have three, total.\nAny alchemist could help. So could a full purse.",
    completion: "Five more guards who'll make it home. Thank you.", objectives: [bring("Lesser Healing Potion", 5)] },
  { id: "rr-wool", zone: R, place: "Lakeshire", level: 7, giver: "Apothecary Mira Thorn", type: "craft",
    title: "Wool for the Wounded", summary: "Bring 6 Wool bandages to Lakeshire's healers.",
    text: "Our healers are running out of everything, and bandages most of all.\nWool bandages hold better than linen. Six, if you can manage it.",
    completion: "These will go straight to the field.", objectives: [bring("Wool bandage", 6)] },
  { id: "rr-message", zone: R, place: "Lakeshire", level: 5, giver: "Magistrate Solomon", type: "travel",
    title: "Message for the Keep", summary: "Carry Magistrate Solomon's plea for soldiers to Stormwind Keep.",
    text: "I've written to Stormwind a dozen times. Nothing. Perhaps if someone carried it by hand, someone would read it.\nPlease. Redridge needs soldiers.",
    completion: "The steward sighs. \"The army is spread thin. But I'll put this before the Regent.\"",
    objectives: [todo("Plea delivered to Stormwind Keep")] },
  { id: "rr-mill", zone: R, place: "Alther's Mill", level: 6, giver: "Miller Jonas Alther", type: "kill",
    title: "Alther's Mill", summary: "Kill 6 Gnoll Poachers and repair the mill's waterwheel.",
    text: "Gnolls took my mill and broke the wheel just to be cruel. I can't mill a single sack.\nChase them off and help me get the wheel turning.",
    completion: "Listen to that! The wheel's turning again!", objectives: [kill("Gnoll Poacher", 6), todo("Waterwheel repaired")] },
  { id: "rr-stonewatch", zone: R, place: "Stonewatch Keep", level: 8, giver: "Ranger Corin Ash", type: "kill",
    title: "Stonewatch Keep", summary: "Kill 4 Gnoll Mystics in the ruins of Stonewatch Keep and scout the tower.",
    text: "The old keep at Stonewatch is full of gnoll mystics doing something strange in the tower.\nKill the mystics and see what they were up to.",
    completion: "A ritual circle? Gnolls don't do that. Someone is teaching them.",
    objectives: [kill("Gnoll Mystic", 4), todo("The tower scouted")] },
  { id: "rr-leather", zone: R, place: "Lakeshire", level: 6, giver: "Armorer Vell Hardin", type: "gather",
    title: "Leather for Lakeshire's Armorer", summary: "Bring 10 Medium Leather.",
    text: "Every guard needs a jerkin, and I've nothing to make them with. Skin what you hunt and bring me the hides.",
    completion: "Good thick leather. The guards will thank you.", objectives: [bring("Medium Leather", 10)] },

  // ================================================================ Duskwood (6–10)
  { id: "dw-night-watch", zone: D, place: "Darkshire", level: 6, giver: "Commander Althea Ebonlocke", type: "kill", chain: "The Night Watch",
    title: "Join the Night Watch", summary: "Report to the Night Watch, then put down 6 Rotting Dead.",
    text: "Darkshire doesn't need heroes. It needs people who'll stand on a wall at midnight while the dead claw at it.\nProve you can do that.",
    completion: "You're Night Watch now. Welcome to the longest night of your life.",
    objectives: [todo("Reported to the Night Watch"), kill("Rotting Dead", 6)] },
  { id: "dw-raven-bones", zone: D, place: "Raven Hill Cemetery", level: 7, giver: "Watcher Dodds Bell", type: "kill",
    title: "Raven Hill Bones", summary: "Destroy 8 Skeletal Warriors at Raven Hill Cemetery.",
    text: "The dead don't stay buried at Raven Hill. Skeletons walk the rows every night.\nPut them back in the ground.",
    completion: "They'll rise again, but not tonight.", objectives: [kill("Skeletal Warrior", 8)] },
  { id: "dw-ghouls", zone: D, place: "Tranquil Gardens Cemetery", level: 7, giver: "Watcher Dodds Bell", type: "kill",
    title: "Ghouls in the Garden", summary: "Kill 6 Ghouls at Tranquil Gardens Cemetery.",
    text: "Tranquil Gardens. There's a joke in that name somewhere. Ghouls dig up the graves and eat what they find.\nStop them.",
    completion: "The families can visit their dead again.", objectives: [kill("Ghoul", 6)] },
  { id: "dw-bone-dust", zone: D, place: "Darkshire", level: 7, giver: "Apothecary Lucien Grey", type: "drop",
    title: "Bone Dust", summary: "Collect 8 pouches of bone dust from skeletons.",
    text: "Bone dust from the walking dead is a powerful reagent. I'm working on a ward to keep them out of town.\nI'll need plenty.",
    completion: "With this, Darkshire's gates may finally hold.", objectives: [drop("Bone dust", "Skeletal", 8)] },
  { id: "dw-eyes-dark", zone: D, place: "Brightwood Grove", level: 7, giver: "Hunter Ilsa Roan", type: "kill",
    title: "Eyes in the Dark", summary: "Kill 6 Worgs prowling the Duskwood roads.",
    text: "Something's wrong with the wolves here. Bigger. Smarter. They hunt like men.\nThin them out before they pick off another caravan.",
    completion: "The roads are safer. Not safe, but safer.", objectives: [kill("Worg", 6)] },
  { id: "dw-brightwood-webs", zone: D, place: "Brightwood Grove", level: 7, giver: "Hunter Ilsa Roan", type: "kill",
    title: "Brightwood Webs", summary: "Kill 6 Venom Spitters in Brightwood Grove.",
    text: "Brightwood's spiders spit venom that can blind a man at ten paces. They've webbed over the old hunting paths.\nClear them.",
    completion: "The paths are open. Watch your eyes out there.", objectives: [kill("Venom Spitter", 6)] },
  { id: "dw-whispers", zone: D, place: "Raven Hill", level: 8, giver: "Commander Althea Ebonlocke", type: "chain", chain: "The Cult Beneath Raven Hill",
    title: "Whispers at Raven Hill", summary: "Investigate the robed figures seen at Raven Hill at night.",
    text: "Watchmen report robed figures at Raven Hill, walking among the dead as if they own them.\nFind out who they are.",
    completion: "Cultists. The Cult of the Damned. They're not just tolerating the dead. They're raising them.",
    objectives: [todo("Raven Hill investigated"), todo("The robed figures identified")] },
  { id: "dw-couriers", zone: D, place: "Raven Hill", level: 8, giver: "Commander Althea Ebonlocke", type: "chain", chain: "The Cult Beneath Raven Hill", requires: "dw-whispers",
    title: "The Cult's Couriers", summary: "Kill 3 Cult of the Damned Necromancers.",
    text: "The necromancers are the cult's hands. Cut them off.",
    completion: "Three fewer necromancers. And they were carrying something.", objectives: [kill("Necromancer", 3, "Cult necromancers slain")] },
  { id: "dw-ledger", zone: D, place: "Raven Hill", level: 9, giver: "Commander Althea Ebonlocke", type: "chain", chain: "The Cult Beneath Raven Hill", requires: "dw-couriers",
    title: "Ledger of the Damned", summary: "Recover 4 pages of the cult's ledger from its necromancers.",
    text: "The necromancers carry pages from a ledger: names, places, shipments. Gather the pages and we'll see the whole plan.",
    completion: "The ledger names a crypt beneath Raven Hill, and a baron who rules it.",
    objectives: [drop("Ledger pages", "Necromancer", 4)] },
  { id: "dw-baron", zone: D, place: "The Raven Hill Crypt", level: 10, giver: "Commander Althea Ebonlocke", type: "chain", chain: "The Cult Beneath Raven Hill", requires: "dw-ledger", reward: "finale", group: true, marks: 3,
    title: "The Baron Beneath", summary: "Descend into the crypt and destroy Baron Sorrowfang.",
    text: "Baron Sorrowfang: a death knight who serves the Scourge. He's been building an army under our feet.\nGo down there and end him. Darkshire will hold its breath until you return.",
    completion: "You did it. Duskwood has been dark for a long time, but tonight there's a little light.",
    objectives: [kill("Baron Sorrowfang", 1, "Baron Sorrowfang destroyed")] },
  { id: "dw-banshee", zone: D, place: "Twilight Grove", level: 9, giver: "Hunter Ilsa Roan", type: "kill", group: true,
    title: "A Wail in the Grove", summary: "Lay to rest the Wailing Banshee that haunts Twilight Grove.",
    text: "There's a wailing in Twilight Grove that drives men mad. My best tracker went in and came out speaking in tongues.\nWhatever it is, end it.",
    completion: "The wailing has stopped. My tracker is himself again.", objectives: [kill("Wailing Banshee", 1, "Wailing Banshee laid to rest")] },
  { id: "dw-commander", zone: D, place: "Roland's Doom", level: 10, giver: "Commander Althea Ebonlocke", type: "kill", group: true, reward: "finale",
    title: "The Scourge Commander", summary: "Kill the Scourge Commander at Roland's Doom.",
    text: "A Scourge commander has made Roland's Doom his staging ground. He commands the dead with terrible discipline.\nBreak him, and the dead lose their order.",
    completion: "Without their commander the dead wander aimlessly. You've given us breathing room.",
    objectives: [kill("Scourge Commander", 1, "Scourge Commander slain")] },
  { id: "dw-silk", zone: D, place: "Darkshire", level: 7, giver: "Seamstress Odile Marsh", type: "gather",
    title: "Cloth for the Shrouds", summary: "Bring 12 Wool Cloth for burial shrouds.",
    text: "Darkshire buries more than it should. Each one deserves a proper shroud.\nBring me cloth.",
    completion: "They'll go to rest in decent cloth. Thank you.", objectives: [bring("Wool Cloth", 12)] },
  { id: "dw-kingsblood", zone: D, place: "Darkshire", level: 7, giver: "Apothecary Lucien Grey", type: "gather",
    title: "Kingsblood for the Apothecary", summary: "Gather 10 Kingsblood.",
    text: "My wards need fresh herbs, and nothing grows near Darkshire anymore but things that want to bite you.\nBring me herbs from the wilds.",
    completion: "These will do nicely.", objectives: [bring("Kingsblood", 10)] },
  { id: "dw-eggs", zone: D, place: "Darkshire", level: 6, giver: "Innkeeper Trelane", type: "craft",
    title: "Hot Meals for the Watch", summary: "Cook 4 Herb Baked Eggs for the Night Watch.",
    text: "The watch stands all night and I can't keep the kitchen open past midnight.\nCook something warm.",
    completion: "Warm food at midnight! You're a saint.", objectives: [bring("Herb Baked Egg", 4)] },
  { id: "dw-draughts", zone: D, place: "Darkshire", level: 8, giver: "Apothecary Lucien Grey", type: "craft",
    title: "Watchmen's Draughts", summary: "Bring 4 Lesser Healing Potions for the Night Watch.",
    text: "Every watchman should carry a draught. We don't have enough.\nBring what you can.",
    completion: "Four more watchmen who'll see the dawn.", objectives: [bring("Lesser Healing Potion", 4)] },
  { id: "dw-letters", zone: D, place: "Darkshire", level: 6, giver: "Postmaster Edwin Crane", type: "travel",
    title: "Letters to the Outlying Farms", summary: "Deliver 3 letters to the farms around Darkshire.",
    text: "No courier will go to the outlying farms anymore. Families haven't heard from each other in weeks.\nWill you carry these letters?",
    completion: "Three families have news at last. Thank you.", objectives: [todo("Letters delivered", 3)] },
  { id: "dw-patrol", zone: D, place: "Darkshire", level: 8, giver: "Commander Althea Ebonlocke", type: "reputation", repeatable: true, reward: "coin",
    title: "Night Watch Patrol", summary: "Destroy 5 Ghouls. The Night Watch pays for every patrol.",
    text: "Walk the walls. Put down the dead. Collect your pay. Repeat until the sun rises.",
    completion: "Patrol logged. Go get some sleep.", objectives: [kill("Ghoul", 5)] },
  { id: "dw-archers", zone: D, place: "Raven Hill Cemetery", level: 8, giver: "Watcher Dodds Bell", type: "kill",
    title: "Arrows from the Dark", summary: "Destroy 6 Skeletal Archers.",
    text: "Skeletal archers pick off watchmen from the cemetery walls.\nTake them down.",
    completion: "The walls are safer now.", objectives: [kill("Skeletal Archer", 6)] },

  // ================================================================ Stormwind City (1–10)
  { id: "sw-new-city", zone: S, place: "The Trade District", level: 1, giver: "Guard Thomas Reed", type: "travel", reward: "coin",
    title: "New in the City", summary: "Visit the Trade District, the Cathedral of Light and Stormwind Keep.",
    text: "First time in Stormwind? Don't gawk too long, you'll get your purse lifted.\nTake a walk around. The Trade District, the Cathedral and the Keep. Learn the city.",
    completion: "Now you know your way around. Welcome to Stormwind.",
    objectives: [todo("Visited the Trade District"), todo("Visited the Cathedral of Light"), todo("Visited Stormwind Keep")] },
  { id: "sw-letters-canals", zone: S, place: "The Canals", level: 2, giver: "Postmaster Edwina Bright", type: "travel", reward: "coin",
    title: "Letters for the Canals", summary: "Deliver 3 letters along Stormwind's canals.",
    text: "My runner's sprained an ankle and the post won't deliver itself.\nThree letters, three addresses. Easy coin.",
    completion: "All delivered? You've a future in the post, if adventuring doesn't work out.", objectives: [todo("Letters delivered", 3)] },
  { id: "sw-cathedral-bandages", zone: S, place: "Cathedral of Light", level: 3, giver: "Sister Mireille", type: "reputation", repeatable: true,
    title: "Bandages for the Cathedral", summary: "Bring 6 Linen bandages to the Cathedral's infirmary.",
    text: "The Cathedral tends to anyone who comes through its doors. Bandages are always needed.\nBring them whenever you can.",
    completion: "The Light bless you.", objectives: [bring("Linen bandage", 6)] },
  { id: "sw-forge-ore", zone: S, place: "The Dwarven District", level: 3, giver: "Forgemaster Brom Hardanvil", type: "reputation", repeatable: true,
    title: "Ore for the Dwarven District", summary: "Bring 12 Copper Ore to the Dwarven District forges.",
    text: "The army needs blades, and blades need ore. Bring me copper and the Crown pays you fair.\nAs often as you like.",
    completion: "Good ore. Come back with more.", objectives: [bring("Copper Ore", 12)] },
  { id: "sw-cloth-poor", zone: S, place: "Old Town", level: 3, giver: "Almoner Hesper Wynn", type: "reputation", repeatable: true,
    title: "Cloth for the Poor", summary: "Donate 20 Linen Cloth to Stormwind's poor.",
    text: "Stormwind is rich, but not all its people are. Cloth becomes blankets, and blankets save lives in winter.\nThe Crown remembers those who give.",
    completion: "Your generosity will keep a family warm.", objectives: [bring("Linen Cloth", 20)] },
  { id: "sw-cloth-poor-2", zone: S, place: "Old Town", level: 6, giver: "Almoner Hesper Wynn", type: "reputation", repeatable: true, requires: "sw-cloth-poor",
    title: "Warmer Cloth for the Poor", summary: "Donate 20 Wool Cloth to Stormwind's poor.",
    text: "Wool makes better blankets than linen. If you can spare it, the poor will thank you.",
    completion: "Bless you.", objectives: [bring("Wool Cloth", 20)] },
  { id: "sw-stockade-riot", zone: S, place: "The Stockade", level: 8, giver: "Warden Thelwater", type: "dungeon", chain: "The Stockade Riot",
    title: "Riot at the Stockade", summary: "Report to the warden at the Stockade gates.",
    text: "The prisoners have taken the Stockade. Defias, mostly, and they're organized.\nReport to me and I'll brief you.",
    completion: "They have the inner cells. We need people who can fight in tight spaces.",
    objectives: [todo("Reported to the warden")] },
  { id: "sw-stockade-ringleaders", zone: S, place: "The Stockade", level: 9, giver: "Warden Thelwater", type: "dungeon", chain: "The Stockade Riot", requires: "sw-stockade-riot", group: true, reward: "gear",
    title: "Ringleaders", summary: "Fight through the Stockade: kill 10 Defias prisoners.",
    text: "The rioters are Defias, armed and dangerous. Fight through to the inner cells.\nGo in strong.",
    completion: "You're through the outer cells. The ringleader is in the deepest block.", objectives: [kill("Defias", 10)] },
  { id: "sw-stockade-quelled", zone: S, place: "The Stockade", level: 10, giver: "Warden Thelwater", type: "dungeon", chain: "The Stockade Riot", requires: "sw-stockade-ringleaders", group: true, reward: "dungeon",
    title: "The Stockade Quelled", summary: "Bring down the riot's leader in the deepest cell block.",
    text: "The man behind the riot waits in the deepest block. End this.",
    completion: "The Stockade is ours again. Stormwind is in your debt.", objectives: [todo("The riot's leader brought down")] },

  // ----- class quests (Stormwind's trainers), 2nd–3rd level
  { id: "sw-class-warrior", zone: S, place: "Old Town", level: 2, giver: "Captain Harlan Bricksteel", type: "class", classes: ["warrior"],
    title: "Steel and Discipline", summary: "Spar with the barracks sergeant, then kill 3 Defias Thugs.",
    text: "A warrior who only swings hard is a dead warrior. Spar with my sergeant, learn to hold a line, then show me on real enemies.",
    completion: "Better. You're learning to fight, not just to hit.", objectives: [todo("Sparred with the sergeant"), kill("Defias Thug", 3)] },
  { id: "sw-class-paladin", zone: S, place: "Cathedral of Light", level: 2, giver: "Brother Sammuel Ward", type: "class", classes: ["paladin"],
    title: "The Light's Errand", summary: "Tend the wounded at the Cathedral and bring 3 Linen bandages.",
    text: "A paladin's strength is a gift to be spent on others. The infirmary is full.\nTend the sick, and bring bandages for those you can't.",
    completion: "You serve the Light well. Remember this feeling when you're tempted to forget it.",
    objectives: [todo("Tended the wounded"), bring("Linen bandage", 3)] },
  { id: "sw-class-rogue", zone: S, place: "Old Town", level: 2, giver: "Maera Ashwhisper", type: "class", classes: ["rogue"],
    title: "Lifting a Ledger", summary: "Lift a ledger from a Defias contact in the Trade District without being seen.",
    text: "There's a Defias fence who drinks at the Pig and Whistle. He keeps a ledger in his coat.\nI want it. He mustn't know it's gone until tomorrow.",
    completion: "Clean work. Nobody saw a thing. You might be worth training after all.",
    objectives: [todo("The ledger lifted unseen")] },
  { id: "sw-class-priest", zone: S, place: "Cathedral of Light", level: 2, giver: "High Priestess Laurena Vale", type: "class", classes: ["priest"],
    title: "Comfort the Grieving", summary: "Comfort two grieving families in the Cathedral District.",
    text: "Not every wound bleeds. Two families have lost loved ones to the troubles in Westfall.\nGo to them. Listen.",
    completion: "Sometimes the Light's work is quiet. You did it well.", objectives: [todo("Families comforted", 2)] },
  { id: "sw-class-mage", zone: S, place: "The Mage Quarter", level: 2, giver: "Archmage Elena Kael", type: "class", classes: ["mage"],
    title: "A Matter of Focus", summary: "Recover a stolen spellbook from the Defias Wizards near the Tower of Azora.",
    text: "A student lost a spellbook to the Defias hedge-mages. Careless, but it happens.\nGet it back, and show me you can handle yourself.",
    completion: "Well done. Study it, then return it to its owner. With a lecture.",
    objectives: [kill("Defias Wizard", 2), todo("Spellbook recovered")] },
  { id: "sw-class-warlock", zone: S, place: "The Slaughtered Lamb", level: 2, giver: "Darius Coldbane", type: "class", classes: ["warlock"],
    title: "A Bargain Struck", summary: "Gather a forbidden tome from a Defias Wizard and bind your first imp.",
    text: "Power is a contract, apprentice. A Defias hedge-mage stole a tome I need. Retrieve it, and I'll teach you to call a servant from the Nether.",
    completion: "The imp is bound. Don't let it talk you into anything.",
    objectives: [kill("Defias Wizard", 1), todo("Imp bound")] },
  { id: "sw-class-hunter", zone: S, place: "Dwarven District", level: 2, giver: "Huntsman Kael Brightarrow", type: "class", classes: ["hunter"],
    title: "Prove Your Aim", summary: "Hunt 6 Timber Wolves and track a beast to its den.",
    text: "A hunter reads the land like a book. Hunt the Elwynn wolves, and track one back to its den.\nShow me you understand the wild.",
    completion: "You've got the eye. Next, we'll find you a companion.", objectives: [kill("Timber Wolf", 6), todo("Tracked a beast to its den")] },
  { id: "sw-class-druid", zone: S, place: "Cathedral Square", level: 2, giver: "Arch Druid Fenra Moonleaf", type: "class", classes: ["druid"],
    title: "Teachings of the Grove", summary: "Gather 6 Peacebloom and commune at the oak in Cathedral Square.",
    text: "Even here, among the stone, nature endures. Gather herbs from the forest, and commune with the old oak.\nListen to what it tells you.",
    completion: "You hear it too, then. The land remembers.", objectives: [bring("Peacebloom", 6), todo("Communed with the old oak")] },
];

// ----------------------------------------------------------------- rewards
/** Quest coins by level, in copper: about one session's coins (Chapter 8, Loot Guidelines). */
const QUEST_COIN = [0, 10, 15, 25, 50, 100, 150, 300, 500, 700, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 12000, 15000];

const hash = (s: string) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
/** The same rewards every time a quest is previewed or activated (mulberry32). */
function seeded(seed: string) {
  let a = hash(seed);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Role = "tank" | "healer" | "damage";
const ROLE_OK: Record<Role, (l: QuestRewardItem["loot"]) => boolean> = {
  tank: (l) => !!l && (l.slot === "shield" || l.slot === "chest" || !!l.ac || !!l.scores?.sta),
  healer: (l) => !!l && (!!l.scores?.spi || !!l.scores?.int) && l.slot !== "shield",
  damage: (l) => !!l && (l.slot === "mainHand" || l.slot === "ranged" || !!l.scores?.str || !!l.scores?.agi) && l.slot !== "shield",
};
/** One green (or blue) piece that suits a role: a shield or Stamina for tanks, Spirit or Intellect for healers, a weapon or Strength/Agility for damage. */
function roleGear(data: GameData, quality: "uncommon" | "rare", level: number, role: Role, rng: () => number): QuestRewardItem {
  let last: QuestRewardItem | null = null;
  for (let i = 0; i < 60; i++) {
    const g = makeGear(data, quality, level, rng);
    last = { name: g.name, qty: 1, ...(g.ref ? { ref: g.ref } : {}), ...(g.loot ? { loot: g.loot } : {}) };
    if (ROLE_OK[role](g.loot)) return last;
  }
  return last!;
}
const tierOf = (level: number) => (level >= 14 ? 4 : level >= 9 ? 3 : level >= 5 ? 2 : 1);
const SUPPLIES: Record<number, QuestRewardItem[]> = {
  1: [{ name: "Minor Healing Potion", qty: 2 }, { name: "Linen bandage", qty: 3 }, { name: "Tough jerky", qty: 5 }],
  2: [{ name: "Lesser Healing Potion", qty: 2 }, { name: "Wool bandage", qty: 3 }, { name: "Freshly baked bread", qty: 5 }],
  3: [{ name: "Standard Healing Potion", qty: 2 }, { name: "Silk bandage", qty: 3 }, { name: "Moist cornbread", qty: 5 }],
  4: [{ name: "Greater Healing Potion", qty: 2 }, { name: "Runecloth bandage", qty: 3 }, { name: "Homemade cherry pie", qty: 5 }],
};
export const libraryRewardStyle = (s: QuestSeed): RewardStyle => s.reward ?? (s.level >= 3 ? "gear" : "supplies");

/** A library quest made ready to post: its rewards built from its level and style. */
export function buildLibraryQuest(s: QuestSeed, data: GameData): Omit<Quest, "id" | "createdAt"> {
  const rng = seeded(s.id);
  const style = libraryRewardStyle(s);
  const coin = QUEST_COIN[Math.max(1, Math.min(20, s.level))];
  const money = Math.round(coin * (style === "coin" ? 1.5 : style === "finale" ? 2 : style === "dungeon" ? 3 : 1) * (s.repeatable ? 0.5 : 1));
  // Every quest offers a choice of gear: one piece for each role (a tank's, a healer's, a damage-dealer's), its own
  // pieces (seeded by the quest), green or better so each has a real bonus. Supply quests add a bundle of supplies on top.
  const quality = style === "dungeon" ? "rare" : "uncommon";
  const ilvl = s.level + (style === "finale" ? 1 : 0);
  const choice: QuestRewardItem[] = [];
  for (const r of ["tank", "healer", "damage"] as Role[]) {
    let g = roleGear(data, quality, ilvl, r, rng);
    // Three different kinds of item, not three rings.
    for (let i = 0; i < 10 && choice.some((c) => c.loot?.slot === g.loot?.slot); i++) g = roleGear(data, quality, ilvl, r, rng);
    choice.push(g);
  }
  const bundle = SUPPLIES[tierOf(s.level)];
  const items: QuestRewardItem[] = style === "supplies" ? [bundle[Math.floor(rng() * bundle.length)]] : [];
  const marks = s.marks ?? (style === "dungeon" ? 3 : style === "finale" ? 2 : 1);
  return {
    title: s.title, giver: s.giver, zone: s.place ? `${s.zone}: ${s.place}` : s.zone, level: s.level, text: s.text, summary: s.summary, completion: s.completion,
    objectives: s.objectives.map((o, i) => ({ ...o, id: `o${i + 1}` })),
    rewards: { money, items, choice, renown: marks ? [{ faction: s.faction ?? "stormwind", marks }] : [] },
    status: "posted", to: "all", turnIn: "player",
    ...(s.repeatable ? { repeatable: true } : {}), ...(s.group ? { group: true } : {}), ...(s.classes ? { classes: s.classes } : {}),
    libraryId: s.id,
  };
}

/** The whole chain a quest belongs to, in order (so activating one step brings the story with it). */
export function libraryChain(id: string): QuestSeed[] {
  const s = QUEST_LIBRARY.find((x) => x.id === id);
  if (!s) return [];
  const linked = new Set<string>([s.id]);
  // Walk back to the first step, then forward through everything that requires a step already in the set.
  let first = s;
  while (first.requires) { const prev = QUEST_LIBRARY.find((x) => x.id === first.requires); if (!prev) break; first = prev; linked.add(prev.id); }
  let grew = true;
  while (grew) {
    grew = false;
    for (const q of QUEST_LIBRARY) if (q.requires && linked.has(q.requires) && !linked.has(q.id)) { linked.add(q.id); grew = true; }
  }
  return QUEST_LIBRARY.filter((q) => linked.has(q.id));
}

/** Every ready-made quest: the Alliance's around Stormwind, and the Horde's around Orgrimmar and the Barrens. */
export const QUEST_LIBRARY: QuestSeed[] = [...ALLIANCE_QUESTS, ...HORDE_QUESTS];
/** Which side a library quest belongs to, from whose renown it pays. */
/** Whose quest this is, by the faction it pays: a Horde city, an Alliance city, or a neutral order (Cenarion Circle,
 *  Earthen Ring, Timbermaw, Steamwheedle...) that gives work to both sides. A quest with no faction counts as Alliance. */
export const questSide = (s: QuestSeed): "Alliance" | "Horde" | "Neutral" => {
  const f = RENOWN_FACTIONS.find((x) => x.id === s.faction);
  if (!f) return "Alliance";
  return f.side;
};
