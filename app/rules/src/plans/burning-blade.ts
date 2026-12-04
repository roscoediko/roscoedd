// "The Burning Blade": a Horde adventure for 1st to 10th level, from the Valley of Trials to Ragefire Chasm.
// Original text set in Classic Kalimdor. Built from the shape of the classic Durotar story (the cult in the valley
// caves, Gazz'uz in Dustwind Cave, the Searing Blade beneath Orgrimmar) and the usual way a tier-one campaign grows:
// the cultists the heroes fight at first turn out to be the hands of something bigger, and closer to home.

import type { CampaignPlan } from "../campaign";

const kill = (target: string, need: number, text = `${target} slain`) => ({ kind: "kill" as const, target, need, text });
const todo = (text: string, need = 1) => ({ kind: "other" as const, need, text });

const DU = "Durotar", BA = "The Barrens", OG = "Orgrimmar";
const ORG = "orgrimmar", DSP = "darkspear";

export const BURNING_BLADE: CampaignPlan = {
  id: "burning-blade",
  title: "The Burning Blade",
  tagline: "Green candles in the valley caves, a quilboar pact, and a gate to the Nether under the Warchief's own city.",
  levels: "1–10",
  sessions: "10–14 sessions of about 3 hours",
  summary:
    "The heroes arrive in the Valley of Trials as the Horde's newest recruits, just as hooded orcs start burning green candles in the valley's caves. "
    + "What begins as clearing imps from a ridge becomes a hunt across Durotar and the Barrens: the Burning Blade has bought the Razormane quilboar, sold Orgrimmar's secrets to the Kul Tirans at Tiragarde Keep, branded the Kolkar centaurs with fel marks, and paid a Ratchet smuggler for casks of felstone. "
    + "Clue by clue, the heroes learn that the cult's money and its cargo pass through Orgrimmar's own storehouses, waved through by a decorated veteran who misses the strength demon blood once gave him. "
    + "The adventure ends in Ragefire Chasm beneath the city, where the Searing Blade, the cult's fanatical heart, is opening a gate for a demon of the Burning Legion. Its high warlock carries a grimoire that names who sent him.",
  background:
    "Long ago the orc clans drank the blood of the pit lord Mannoroth and became the Burning Legion's weapon. Thrall broke that curse, freed the orcs from the internment camps and led them across the sea to Kalimdor, where they built Orgrimmar in the red canyons of Durotar. "
    + "Not every orc wanted to be free. The Burning Blade is a clan that never let go: warlocks and fanatics who remember the fel fire in their veins as power, not chains. For years they were a nuisance in the caves, burning candles and summoning imps. "
    + "Now they have a purpose. The Searing Blade, the cult's inner circle under the high warlock Zharvok Emberhand, has found the old fire-tunnels under Orgrimmar and means to open a gate there. "
    + "A demon called Kazzrath the Hungerer is to come through it, and its blood is to be offered to the Horde again: first to the cult, then to the grunts in the barracks above, then to anyone thirsty enough to drink.",
  secrets:
    "1. The cult has a protector inside Orgrimmar. Sergeant-Quartermaster Dravek Ironhide, a hero of the Second War who keeps the Valley of Strength storehouses, lets the cult's crates pass unchecked into the Cleft of Shadow and down into Ragefire Chasm. "
    + "He isn't paid; he misses the bloodlust, and he believes the Horde has grown soft under Thrall. He has never met Zharvok: his orders come from a 'Brother of the Fire' by letter.\n"
    + "2. The Razormane raid Durotar because the cult promised them Razor Hill. Their warlord, Grubtusk the Kindled, wears a fel brand on his hide that makes him stronger and hungrier by the week.\n"
    + "3. The Kul Tirans at Tiragarde Keep buy maps of Orgrimmar's gates from the cult. The cult spends their gold in Ratchet on felstone powder, the gate's fuel, from a goblin smuggler, Nixxa Quickfuse, who works outside the Steamwheedle Cartel's rules.\n"
    + "4. Peon Durz, the frightened young orc the heroes rescue in chapter 1, was recruited by the cult with a single cup of 'warm wine'. A drop of demon blood was in it. If he isn't watched, he hears the gate calling him in chapter 5.\n"
    + "5. Zharvok believes he is saving the orcs, not betraying them: that without the fire they will wither into farmers and be eaten by the Alliance. Let him say it. Many old grunts in Orgrimmar half agree, and that is the danger.\n"
    + "6. The grimoire in Zharvok's robes is addressed to him by 'the Council in the Shadow' in Ashenvale's Demon Fall Canyon. The Burning Blade in Kalimdor is bigger than one city: that is the sequel.",
  running: [
    "Grow the threat with the levels. In chapter 1 the cult is a few acolytes in a cave; by chapter 2 it has bought the Razormane and sold secrets to the Kul Tirans; in chapter 3 it has the Kolkar and a supply line from Ratchet; in chapter 5 it has a gate under the capital. Make each step feel like a reveal.",
    "Plant the clues early: the sigil and the demonic letter in the coven cave, Gazz'uz's letters, the map of Orgrimmar's gates in the Kul Tiran's coat, the felstone casks on the Gold Road, the Ratchet ledger with an Orgrimmar storehouse seal. Players love connecting them later.",
    "Make the cult tempting, not cartoonish. The Burning Blade offers strength, purpose and old glory to orcs who feel lost in a peaceful Horde. Let the heroes meet grunts who listen. It makes the traitor, and Thrall's mercy or anger, matter.",
    "The Horde is many peoples. Give the trolls of Sen'jin, the tauren at the Crossroads and the goblins of Ratchet their own voices and grudges. Not every ally trusts orcs who once drank demon blood.",
    "Use the Quest Library for side work: every chapter lists ready Horde quests, and the app posts them when you start the chapter. Add more from the library whenever the party wants to roam.",
    "Level by milestone: the levels after each chapter are a guide. The app's Grant a level button gives everyone the Level up button at once.",
  ],
  chapters: [
    // ------------------------------------------------------------------ 1
    {
      id: "valley",
      title: "Chapter 1: The Valley of Trials",
      levels: "Levels 1–2 (one to two sessions)",
      overview:
        "The heroes are the Horde's newest blood: orcs and trolls fresh from the Echo Isles and the internment-camp children grown up free, sent to the Valley of Trials to prove themselves to Gornek. The valley is dry, red and hard, full of boars and scorpids, and lately something worse: imps on the northern ridge, and hooded orcs chanting in the cave beneath it. "
        + "This chapter teaches the table how the game plays (fights, quests, loot, the bags) and ends with the first real clues: a burning-blade sigil, a letter in demonic script, and a missing peon who drank something he shouldn't have.",
      scenes: [
        { title: "The Den", text: "Start at the Den, the valley's great hut, as the war drums wake the camp. Gornek gives the recruits his speech: the Horde does not need heroes, it needs orcs who stand. Introduce Drillmaster Mokra Bloodhowl (boars, scorpids and drills) and let the heroes pick up two or three quests: the app posts them when you start the chapter." },
        { title: "The missing peon", text: "Peon Durz, the valley's youngest worker, hasn't come back from gathering cactus apples near the northern ridge. Mokra is furious ('Lazy') and worried ('He's never lazy'). His tracks lead up the ridge, past imp scorch marks, to the mouth of the coven cave. Inside, the heroes find him half-dazed, a cup at his feet that smells of wine and sulfur." },
        { title: "The coven cave", text: "At the back of the cave, an acolyte-mistress named Vharka Ashtongue leads a ring of acolytes around a pool of green candlelight. When the heroes break the ring, they find an iron token shaped like a burning blade and a letter written in a script that hurts to look at. Give the handouts 'The Iron Sigil' and 'The Letter in Demonic Script'." },
        { title: "To Razor Hill", text: "Gornek reads nothing but the sigil and says one word: 'Again.' He sends the heroes east with Durz, the sigil and the letter, to Gar'Thok's garrison at Razor Hill and to Orgnil Soulscar, who has hunted the Burning Blade before. Chapter 2 begins when they reach Razor Hill." },
      ],
      npcs: [
        { id: "gornek", name: "Gornek", role: "Overseer of the Valley of Trials", where: "The Den, Valley of Trials", description: "A broad, grey-templed orc in a battered harness who has trained more recruits than he can count.",
          voice: "Short sentences, long silences. Never praises; says 'Good' at most, and means a great deal by it.", dmNotes: "Gornek fought in the Second War and drank Mannoroth's blood like every orc of his generation. He knows exactly how tempting the cult is, and that frightens him more than the imps do. If a hero asks what demon blood felt like, he answers honestly: 'Like never being tired. Like never being sorry.'",
          look: "a broad grey-templed male orc veteran with green skin, a heavy jaw with short tusks, a battered leather and iron harness, arms folded, in front of a large spiked hut in a red desert valley" },
        { id: "mokra", name: "Drillmaster Mokra Bloodhowl", role: "Drillmaster of the Valley", where: "The training grounds by the Den", description: "A lean, scar-faced orc woman with a whistle of carved bone and no patience whatsoever.",
          voice: "Loud, blunt, insults as encouragement. 'You call that a stance? My grandmother stands better, and she's dead.'", dmNotes: "Born in an internment camp, freed by Thrall, fiercely loyal to him. She took Durz under her wing and blames herself for missing the signs. In chapter 5 she can arrive with a squad of grunts at the right moment, if the heroes sent word.",
          look: "a lean scar-faced female orc drill sergeant with green skin, a shaved head with a black topknot, a bone whistle on a cord, spiked leather pauldrons, pointing and shouting on a dusty training ground" },
        { id: "durz", name: "Peon Durz", role: "The valley's youngest peon", where: "The Valley of Trials (later, wherever the heroes take him)", description: "A gangly young orc in a sack-cloth tunic who apologizes for everything, even when it isn't his fault.",
          voice: "Eager, nervous, says 'Work work' when he's frightened, out of habit. Very grateful.", dmNotes: "The cult gave him a cup of wine with a drop of demon blood in it. He has strange dreams of fire and a voice that calls him 'little brother'. He's an early-warning system: in Ragefire Chasm the voice gets louder the nearer the gate is. Played kindly, he's the campaign's heart; whether he resists the call at the end is up to the heroes.",
          look: "a gangly young male orc peon with green skin, small tusks, a sack-cloth tunic and a too-big leather cap, carrying a bundle of wood, nervous wide eyes, faint green glow in his pupils" },
      ],
      library: ["dur-tusks-den", "dur-scorpid-tails", "dur-imps-ridge", "dur-red-roots", "dur-razormane-valley", "dur-blade-valley", "dur-word-razor-hill"],
      story: [
        { id: "bb-missing-peon", zone: DU, place: "Valley of Trials", level: 1, giver: "Drillmaster Mokra Bloodhowl", type: "chain", chain: "The Burning Blade", faction: ORG,
          title: "Where Is Durz?", summary: "Follow the missing peon's tracks to the northern ridge and bring him home.",
          text: "Durz went for cactus apples at dawn. It's past noon. That boy has never been late for anything in his miserable life.\nHis tracks go north, toward the ridge with the imps. Find him. If something's eaten him, find that.",
          completion: "Mokra looks Durz over, cuffs him round the ear, then holds on to his shoulder a little too long. \"Wine in a cave. From strangers. Gornek needs to hear this.\"",
          objectives: [kill("Vile Familiar", 5, "Imps on the ridge driven off"), todo("Durz found and brought back")] },
        { id: "bb-coven", zone: DU, place: "Valley of Trials", level: 2, giver: "Gornek", type: "chain", chain: "The Burning Blade", requires: "bb-missing-peon", faction: ORG,
          title: "The Coven Under the Ridge", summary: "Break the cult's circle in the cave beneath the northern ridge and bring back whatever they guard.",
          text: "Wine from strangers. Imps on the ridge. Candles in the dark.\nI have seen this before, recruit, a long time ago. Go into that cave and end it. Bring me what they were reading.",
          completion: "Gornek turns the iron sigil over in his fingers and says nothing for a long time. \"Again,\" he says at last. \"Take this to Razor Hill. Orgnil Soulscar will know the hand that wrote that letter.\"",
          objectives: [kill("Burning Blade Acolyte", 3, "Acolytes of the circle defeated"), todo("Vharka Ashtongue defeated"), todo("The sigil and the letter recovered")] },
        { id: "bb-to-razor-hill", zone: DU, place: "Razor Hill", level: 2, giver: "Gornek", type: "travel", chain: "The Burning Blade", requires: "bb-coven", reward: "finale", faction: ORG,
          title: "The Road to Razor Hill", summary: "Take Durz, the sigil and the letter to Orgnil Soulscar at Razor Hill.",
          text: "Durz goes with you. He's safer with blades around him than here with the dreams he's having.\nThe sigil and the letter go to Orgnil. Show nobody else. The Burning Blade has ears in strange places.",
          completion: "Orgnil Soulscar holds the letter up to the light and his jaw tightens. \"Gazz'uz,\" he says. \"I'd hoped he was dead.\" He opens the garrison's armory to you: \"Valley gear won't keep you alive out there.\"",
          objectives: [todo("Durz brought safely to Razor Hill"), todo("The sigil and the letter shown to Orgnil Soulscar")] },
      ],
      handouts: [
        { id: "iron-sigil", title: "The Iron Sigil", text: "A flat token of black iron the length of a finger, warm to the touch even in shade.\nIt is shaped like a curved blade wreathed in flame. On the back, scratched by hand: a ring of nine small marks, and in the middle, one larger mark like an open eye.\nIt smells faintly of sulfur and hot metal.",
          dmNotes: "Every member of the Burning Blade carries one. The nine marks are the Searing Blade's inner circle; the eye is Zharvok. Neeru Fireblade (chapter 4) can read it: the Searing Blade's token, not the ordinary cult's." },
        { id: "demonic-letter", title: "The Letter in Demonic Script", text: "A sheet of thin, dark-red vellum, written in jagged characters that seem to shift if you stare. Reading it gives you a headache.\nA hero who knows Demonic, or the valley's warlock trainer, can translate it:\n'To the mistress of the valley circle.\nGather the young ones who are hungry. Give them the cup. Those who dream of fire, send to Dustwind.\nThe Searing waits beneath the Red City. When the gate drinks, the Horde will remember what it was.\n— Gazz'uz, for the Eye.'",
          dmNotes: "Dustwind Cave is Gazz'uz's hideout (chapter 2). 'The Red City' is Orgrimmar and 'the gate' is the summoning in Ragefire Chasm: the heroes won't understand that until chapter 4." },
      ],
      shops: [
        { id: "valley-supplies", faction: "orgrimmar", kind: "general", name: "The Den's Supply Tent", description: "Food, water skins, torches and a few bags, handed out to recruits at a fair price by a peon who counts slowly." },
        { id: "valley-armory", faction: "orgrimmar", kind: "armorer", name: "Valley of Trials Armory", description: "The valley's armorer outfits recruits in padded jerkins, leather and the odd mail shirt, and patches what the boars chew." },
      ],
      encounters: [
        { id: "vt-boars", name: "Tusks and stingers", notes: "A test of the rules: young boars rooting near the Den, and a scorpid that wanders in. Teach flanking and opportunity attacks.", foes: [{ member: "Young Boar", level: 1, count: 3 }, { member: "Scorpid Worker", level: 1, count: 1 }] },
        { id: "vt-familiars", name: "Imps on the ridge", notes: "Vile familiars caper around the cave mouth, throwing sparks. They flee into the cave at half their number, leading the heroes to Durz.", foes: [{ member: "Vile Familiar", level: 1, count: 5 }] },
        { id: "vt-coven", name: "The coven circle", notes: "Vharka Ashtongue and her acolytes chant around a ring of green candles. Durz lies dazed at the edge of the circle: an acolyte may try to drag him in.", foes: [{ name: "Vharka Ashtongue", type: "Humanoid", level: 2, count: 1, grade: "elite", features: [{ name: "Fel Candle (Recharge 5–6)", text: "Bonus action: she snuffs a candle with her fingers. One creature within 30 ft makes a DC {DC} Spirit save, taking 1d6 fire damage and being Frightened until the end of its next turn on a failure.", sim: { damage: 2 } }],
          drops: [{ name: "Ashtongue's Ritual Knife", qty: 1, ref: "weapon:dagger", loot: { quality: "uncommon", slot: "mainHand", value: 250, weapon: 1, text: "A curved bronze knife with a hilt of black horn. It is always warm." } }, { name: "The Iron Sigil", qty: 1, loot: { quality: "common", value: 0, text: "The handout of the same name. Show it to Gornek." } }] }, { member: "Burning Blade Acolyte", level: 2, count: 3 }] },
      ],
      ending: "The heroes set out for Razor Hill with Durz, the sigil and the letter. Grant level 2 after the imps on the ridge, and level 3 when they reach Razor Hill (or after their first night in the garrison).",
    },
    // ------------------------------------------------------------------ 2
    {
      id: "durotar",
      title: "Chapter 2: Durotar",
      levels: "Levels 3–5 (three sessions)",
      overview:
        "Durotar is a hard red land between the canyon city of Orgrimmar and the sea: Razor Hill's garrison, the Darkspear trolls of Sen'jin Village, the Kul Tiran fort at Tiragarde Keep, and the quilboar of the Razormane in the south. The Burning Blade's reach turns out to be everywhere. "
        + "This is the open part of the campaign: let the heroes choose their troubles. Three threads matter to the story: the cult nests at Skull Rock and answers to the warlock Gazz'uz in Dustwind Cave; the cult sells maps of Orgrimmar's gates to a Kul Tiran officer at Tiragarde Keep; and the Razormane are raiding Durotar because the cult has promised them Razor Hill.",
      scenes: [
        { title: "Razor Hill", text: "A garrison town of spiked palisades, a watchtower and a barracks that smells of boar fat. Gar'Thok commands; Orgnil Soulscar, the shaman who hunts the cult, has his hut by the gate. Shakra Hollowtusk, the garrison's scout-mistress, has a map with too many red marks on it: Razormane raids, harpy attacks, Kul Tiran patrols. She posts the chapter's work." },
        { title: "Sen'jin Village", text: "South along the coast, the Darkspear trolls' village sits on stilts above the surf. Vol'jin himself is there, back from the Echo Isles, and his witch doctor Zan'tika has seen something in the bones: orcs in hoods rowing out at night to the Kul Tiran fort. 'Your cousins sell your house to the sailors, mon.'" },
        { title: "Skull Rock and Dustwind", text: "Skull Rock, north of Razor Hill, is the cult's nest: cultists carry iron tokens like the one from the valley. Their orders come from Dustwind Cave, where Gazz'uz keeps his imps and his correspondence. When he falls, give the handout 'Gazz'uz's Letters'." },
        { title: "Tiragarde Keep", text: "The Kul Tirans hold a stone fort on the coast. Their officer, Lieutenant Garrick Pell, is buying maps of Orgrimmar's gates from the cult, and his Razormane guides know the hills. Catch him at the old boathouse on the beach on the night of an exchange. Give the handout 'The Map of the Red City'." },
        { title: "The Razormane pact", text: "In the south, the Razormane have a new warlord, Grubtusk the Kindled, who wears a fel brand on his hide and burns farms 'for the fire-orcs'. Gazz'uz's letters promise him Razor Hill. Break him and the raids stop. Then Gar'Thok sends the heroes to Orgrimmar with everything they've found: Thrall must hear it." },
      ],
      npcs: [
        { id: "orgnil", name: "Orgnil Soulscar", role: "Shaman of Razor Hill", where: "His hut by Razor Hill's gate", description: "A grim, soft-spoken shaman with a scarred face and a necklace of spirit charms.",
          voice: "Quiet, deliberate, a little sad. Speaks of the spirits as old friends who are disappointed in him.", dmNotes: "He was a warlock before Thrall freed the orcs, and he still bears the scars of it (literally: the 'soulscar'). He knows Gazz'uz from those days. He fears the cult will find him and tell everyone what he was; if the heroes win his trust, he admits it, and it makes him a powerful ally in chapter 4.",
          look: "a grim middle-aged male orc shaman with green skin, a long scar burned across one side of his face, a necklace of carved spirit charms, a wolf-pelt mantle, holding a totem staff" },
        { id: "shakra", name: "Shakra Hollowtusk", role: "Scout-mistress of Razor Hill", where: "The watchtower at Razor Hill", description: "A wiry orc scout with one broken tusk and a map she never lets out of her sight.",
          voice: "Dry humour, short reports, gives everything a number. 'Three raids. Two fires. One idiot. That's you, if you go alone.'", dmNotes: "She has noticed that the Razormane raids always hit the farms whose supplies go to Orgrimmar, never the garrison. Someone is choosing targets. That someone is the cult, steered by the traitor's knowledge of the supply lines (chapter 4).",
          look: "a wiry female orc scout with green skin, one broken tusk, a hooded leather cloak, a bow over her shoulder, studying a hand-drawn map on a watchtower platform" },
        { id: "voljin", name: "Vol'jin", role: "Chieftain of the Darkspear trolls", where: "Sen'jin Village", description: "A tall, lean troll with blue skin, long tusks and a calm that makes other people lower their voices.",
          voice: "Slow, amused, never in a hurry. The Darkspear drawl: 'mon'. Speaks of Thrall as a brother, and of orc demons with old distrust.", dmNotes: "A cameo: he gives the heroes the Tiragarde lead and a warning. He trusts Thrall; he does not trust every orc. If the heroes ask, he admits his shadow hunters have watched the Echo Isles for Zalazane's hexes and seen cult boats instead.",
          look: "a tall lean male troll chieftain with blue skin, long upturned tusks, a red mohawk, tribal face paint, bone ornaments and a glaive, standing on a wooden stilt village by the sea" },
        { id: "zantika", name: "Witch Doctor Zan'tika", role: "Bone-reader of Sen'jin", where: "Sen'jin Village", description: "A hunched old troll woman with a bag of rattling bones and an unsettling laugh.",
          voice: "Sing-song, cryptic, laughs at her own jokes. Calls everyone 'little one'.", dmNotes: "Her bones show a gate of fire under a red city. She can brew the heroes a draught against fel corruption: in chapter 5, a hero who drinks it has advantage on one save against the demon's magic. She'd like to meet Durz: she can see the green in his eyes.",
          look: "a hunched elderly female troll witch doctor with blue-green skin, white braided hair, a feathered mask pushed up on her forehead, a bag of bones and charms, stirring a small cauldron" },
        { id: "pell", name: "Lieutenant Garrick Pell", role: "Kul Tiran officer at Tiragarde Keep", where: "Tiragarde Keep, Durotar's coast", description: "A clean-shaven human officer in a navy-blue coat who looks like he hasn't been warm since he landed.",
          voice: "Polite, clipped, contemptuous. Calls orcs 'you people'. Never raises his voice.", dmNotes: "He buys maps of Orgrimmar's gates and guard rotas from the cult, with Kul Tiran gold. He thinks he's using the cult to weaken the Horde; the cult thinks it's using him for money. Captured alive, he can be ransomed, interrogated or traded: he knows the cult's buyer goes to Ratchet.",
          look: "a clean-shaven human naval lieutenant with short brown hair, a navy-blue Kul Tiran officer's coat with brass buttons, a tricorn hat, a rapier, standing on a stone keep wall by the sea" },
        { id: "gazzuz", name: "Gazz'uz", role: "Warlock of the Burning Blade", where: "Dustwind Cave", description: "A thin, hunched orc warlock in red robes, surrounded by the giggles of his imps.",
          voice: "Wheedling, then shrieking. Calls the heroes 'Thrall's puppies'. Talks to his imps more kindly than to anyone else.", dmNotes: "A cameo from the Classic story. He runs the cult in Durotar but is only a middle manager: his letters to the Searing Blade go to 'the Eye' beneath Orgrimmar. He'll trade information for his life, and lie while he does it.",
          look: "a thin hunched male orc warlock with green skin, red and black hooded robes, a staff topped with a burning skull, small imps clinging to his shoulders, in a dusty cave lit by green candles" },
      ],
      library: ["dur-blade-skull-rock", "dur-blade-gazzuz", "dur-barracks-bandages", "dur-boar-ribs", "dur-roast-garrison", "dur-razor-copper", "dur-hides-razor", "dur-tiragarde-watch", "dur-tiragarde-orders",
        "dur-drygulch-harpies", "dur-drygulch-matriarch", "dur-thunder-ridge", "dur-stingers", "dur-razor-hill-watch", "dur-razormane-grounds", "dur-senjin-word", "dur-senjin-murlocs", "dur-senjin-smallfish",
        "dur-echo-hexed", "dur-echo-zalazane", "org-new-city", "org-drag-parcels"],
      story: [
        { id: "bb-bones", zone: DU, place: "Sen'jin Village", level: 3, giver: "Vol'jin", type: "chain", chain: "The Burning Blade", requires: "bb-to-razor-hill", faction: DSP,
          title: "What the Bones Saw", summary: "Hear Zan'tika's bone-reading in Sen'jin Village, then watch the coast for the cult's boats.",
          text: "My witch doctor saw orcs in hoods, rowing to the sailors' fort by night. Twice now.\nI don't tell my brother Thrall his business. But I'd like to know what your cousins sell, before the sailors use it on my village.",
          completion: "Vol'jin listens, then nods once. \"Maps of the Red City. Sold for sailors' gold. Your Warchief has rats in his walls, mon.\"",
          objectives: [todo("Zan'tika's reading heard"), todo("The cult's boat watched to Tiragarde Keep")] },
        { id: "bb-tiragarde", zone: DU, place: "Tiragarde Keep", level: 4, giver: "Shakra Hollowtusk", type: "chain", chain: "The Burning Blade", requires: "bb-bones", faction: ORG,
          title: "The Boathouse Exchange", summary: "Catch the Kul Tiran officer buying Orgrimmar's secrets at the Tiragarde boathouse, and take what he bought.",
          text: "If the trolls are right, the next exchange is at the old boathouse below Tiragarde Keep, on the dark of the moon.\nTake the officer, take whatever he's paying for. Alive is better. Dead is fine.",
          completion: "Shakra unrolls the map and swears for a full minute. \"Every gate, every watch change. They're selling the Red City by the yard.\"",
          objectives: [todo("Lieutenant Pell defeated or captured"), todo("The map of the Red City recovered")] },
        { id: "bb-razormane-pact", zone: DU, place: "Razormane Grounds", level: 5, giver: "Gar'Thok", type: "chain", chain: "The Burning Blade", requires: "dur-blade-gazzuz", group: true, faction: ORG,
          title: "The Kindled Warlord", summary: "Break the Razormane warlord the cult has promised Razor Hill to.",
          text: "Gazz'uz's letters promise Razor Hill to a quilboar. My Razor Hill. To a pig with a demon brand.\nGo south and end this pact. Bring me his brand, so I can show the Warchief what the cult is buying.",
          completion: "Gar'Thok drops the branded hide on the table in front of his officers. \"You'll take this to Orgrimmar, with everything else. Thrall listens to people who bring proof.\"",
          objectives: [kill("Razormane Defender", 2, "The warlord's guards defeated"), todo("Grubtusk the Kindled defeated"), todo("The fel brand brought back")] },
        { id: "bb-word-thrall", zone: OG, place: "Grommash Hold", level: 5, giver: "Gar'Thok", type: "travel", chain: "The Burning Blade", requires: "bb-razormane-pact", reward: "finale", faction: ORG,
          title: "Word to the Warchief", summary: "Carry the sigil, Gazz'uz's letters, the map and the brand to Thrall in Grommash Hold.",
          text: "This is beyond Razor Hill now. The Warchief must see it all, from your hands.\nGo to Grommash Hold. Speak plainly. He hates being flattered.",
          completion: "Thrall reads every letter himself. \"Ratchet,\" he says. \"Their gold goes to Ratchet, and their cargo comes back. Go to the Crossroads. Find the road their money travels.\"",
          objectives: [todo("Audience with Thrall in Grommash Hold"), todo("The evidence laid before the Warchief")] },
      ],
      handouts: [
        { id: "gazzuz-letters", title: "Gazz'uz's Letters", text: "A bundle of letters tied with red cord, some in Orcish, some in the jagged demonic script. The Orcish ones read:\n'To Gazz'uz of Dustwind. The Eye is pleased with the young ones you send. More. Hungry ones.'\n'The pig-chief Grubtusk will have his hill when the gate drinks. Until then, keep him burning farms. Only the ones that feed the Red City.'\n'The sailors pay in gold. Spend it at the goblin port. Our brother in the storehouse will see the casks come in.'\nEach is sealed with the same mark: a ring of nine, around an eye.",
          dmNotes: "'The goblin port' is Ratchet (chapter 3). 'Our brother in the storehouse' is Dravek Ironhide (chapter 4). 'The Eye' is Zharvok. The heroes can't connect all of this yet: let them wonder." },
        { id: "red-city-map", title: "The Map of the Red City", text: "A large sheet of oiled paper, drawn by an orc hand that knows Orgrimmar well: the main gate, the Valley of Strength, the Drag, the Cleft of Shadow, the Valley of Honor. Every gate has its watch changes written beside it.\nIn a different ink, a Kul Tiran hand has added notes in Common: 'Weakest at the third watch. Cliff path north of the Cleft: unguarded?'\nIn one corner, a storehouse in the Valley of Strength is circled, with no note at all.",
          dmNotes: "The circled storehouse is Dravek Ironhide's. The cult's mapmaker marked it as a safe house without explaining why; a sharp hero may ask Thrall about it in chapter 3's opening." },
      ],
      shops: [
        { id: "razor-hill-general", faction: "orgrimmar", kind: "general", name: "Razor Hill Provisions", description: "Food, water, torches and bags for the garrison, from a quartermaster who expects you to haggle." },
        { id: "razor-hill-smith", faction: "orgrimmar", kind: "blacksmith", name: "Krugosh's Forge", description: "Razor Hill's smithy: axes, maces, mail and shields, all built for orcs who hit hard." },
        { id: "razor-hill-armory", faction: "orgrimmar", kind: "armorer", name: "Razor Hill Armory", description: "The garrison armorer sells leather, mail and plate to grunts and recruits, and mends what the Razormane chew up." },
        { id: "razor-hill-inn", faction: "orgrimmar", kind: "innkeeper", name: "The Razor Hill Barracks Mess", description: "Hot boar stew, hard bread and bunks above the mess hall. Loud all night." },
        { id: "senjin-supplies", faction: "darkspear", kind: "trade-supplies", name: "Sen'jin Trade Goods", description: "Thread, vials, salt, spices and driftwood for crafters, traded by the Darkspear at the water's edge." },
      ],
      encounters: [
        { id: "dur-scorpids", name: "The scorpid flats", notes: "Scorpids on the road to Razor Hill, around Durz's cart. The workers grab; the hatchlings swarm.", foes: [{ member: "Scorpid Worker", level: 3, count: 3 }, { member: "Scorpid Hatchling", level: 3, count: 3 }] },
        { id: "dur-skullrock", name: "Skull Rock", notes: "Cultists and acolytes in the caves at Skull Rock, each with an iron token. Acolytes' Last Offering shields the cultists.", foes: [{ member: "Burning Blade Cultist", level: 3, count: 3, drops: [{ name: "Cult Tokens", qty: 5, loot: { quality: "common", value: 10, text: "Small iron blades on cords, each stamped with a ring of nine around an eye. Orgnil Soulscar wants them." } }] }, { member: "Burning Blade Acolyte", level: 3, count: 2 }] },
        { id: "dur-tiragarde", name: "The boathouse exchange", notes: "Lieutenant Pell and his hired Razormane guides at the Tiragarde boathouse, at night. A rowboat waits at the dock: if Pell reaches it, he escapes with the map.", foes: [{ name: "Lieutenant Garrick Pell", type: "Humanoid", level: 4, count: 1, grade: "elite", features: [{ name: "Kul Tiran Drill", text: "Bonus action (Recharge 5–6): he barks an order. Each ally within 30 ft that can hear him makes one attack as a reaction.", sim: { damage: 3 } }],
          drops: [{ name: "Tiragarde Officer's Spyglass", qty: 1, loot: { quality: "uncommon", slot: "trinket", value: 500, scores: { int: 1 }, text: "Brass and sharkskin. Through it, you can read a banner or a face a mile away." } }, { name: "The Map of the Red City", qty: 1, loot: { quality: "common", value: 0, text: "The handout of the same name. Shakra Hollowtusk needs to see it." } }] }, { member: "Razormane Hunter", level: 3, count: 2 }] },
        { id: "dur-gazzuz", name: "The warlock of Dustwind", notes: "Gazz'uz at the back of Dustwind Cave with his imps and acolytes. He sacrifices his imps to heal himself; kill the imps first.", foes: [{ member: "Gazz'uz", level: 4, count: 1, features: [{ name: "Imp Sacrifice", text: "Bonus action: one Vile Familiar within 30 ft of him dies in a flash of green fire, and Gazz'uz regains hit points equal to twice his level.", sim: { hp: 12 } }, { name: "Curse of the Blade (Recharge 5–6)", text: "Action, 60 ft: one creature makes a DC {DC} Spirit save. On a failure it takes 2d6 shadow damage and has disadvantage on its next attack roll.", sim: { damage: 3 } }],
          drops: [{ name: "Gazz'uz's Felbound Staff", qty: 1, ref: "weapon:quarterstaff", loot: { quality: "uncommon", slot: "mainHand", value: 700, spell: 1, text: "Dark wood bound in iron, topped with a little burned skull that giggles when you cast." } }, { name: "Dustwind Hood", qty: 1, loot: { quality: "uncommon", slot: "head", value: 600, scores: { int: 1 } } }, { name: "Gazz'uz's Letters", qty: 1, loot: { quality: "common", value: 0, text: "The handout of the same name. Orgnil Soulscar will want them." } }] },
          { member: "Vile Familiar", level: 4, count: 2 }, { member: "Burning Blade Acolyte", level: 4, count: 2 }] },
        { id: "dur-razormane", name: "The kindled warlord", notes: "Grubtusk the Kindled at the Razormane Grounds, with defenders and a thornweaver. The brand on his hide glows green when he's hurt.", foes: [{ name: "Grubtusk the Kindled", type: "Humanoid", level: 5, count: 1, grade: "elite", features: [{ name: "Fel Brand", text: "The first time he's Bloodied, the brand on his hide flares: he gains temporary hit points equal to three times his level, and his tusk attacks deal fire damage until the end of the fight.", sim: { hp: 15 } }, { name: "Gore Charge", text: "If he moves at least 20 ft straight toward a creature and hits it with a tusk attack, it takes an extra 2d6 damage and makes a DC {DC} Strength save or is knocked Prone.", sim: { damage: 3 } }],
          drops: [{ name: "Bristlehide Boots", qty: 1, loot: { quality: "uncommon", slot: "feet", value: 800, scores: { agi: 1 } } }, { name: "Kindled Tusk Charm", qty: 1, loot: { quality: "uncommon", slot: "trinket", value: 900, scores: { str: 1 }, text: "A quilboar tusk scorched black by the fel brand. Once per long rest, when you are Bloodied, you gain temporary hit points equal to your level." } }] },
          { member: "Razormane Defender", level: 5, count: 2 }, { member: "Razormane Thornweaver", level: 5, count: 1 }] },
      ],
      ending: "Grant level 4 after Skull Rock or the boathouse, and level 5 after Gazz'uz. The chapter ends in Grommash Hold, where Thrall sends the heroes west to the Crossroads to follow the cult's money.",
    },
    // ------------------------------------------------------------------ 3
    {
      id: "barrens",
      title: "Chapter 3: The Barrens",
      levels: "Levels 5–7 (three to four sessions)",
      overview:
        "West of Durotar the land opens into the Barrens: endless yellow grass, thorny trees, oases and dry riverbeds, with the Crossroads fort at the heart of it and the goblin port of Ratchet on the coast. The Horde holds the roads, barely: the Razormane raid from the south, and the Kolkar centaurs have grown bold. "
        + "This chapter is the heart of the campaign. The heroes follow the cult's money from Durotar along the Southern Gold Road to Ratchet, where a goblin smuggler sells felstone powder, and back to the Kolkar, who have taken fel brands in exchange for guarding the caravans. "
        + "The trail ends with a ledger that names who receives the cargo in Orgrimmar: a storehouse seal belonging to one of the Horde's own heroes.",
      scenes: [
        { title: "The Crossroads", text: "A palisade fort at the meeting of the Barrens' roads, under siege in all but name. Quartermistress Grenka Dustmane runs its stores and knows every caravan that passes. The tauren scout Hrumm Plainsrunner has ridden in from the south with news: his clan's camp was burned by Kolkar centaurs with green marks on their flanks. Let the heroes join the fort's defence and pick their work from the chapter's quests." },
        { title: "The Gold Road caravan", text: "Grenka has noticed wagons on the Southern Gold Road that pay no tolls and stop at no fort. The heroes ambush one: hooded cultists escorting a goblin wagon full of sealed casks. The casks hold felstone powder, green and gritty, and smell like the coven cave. The wagon's papers are from Ratchet." },
        { title: "The Kolkar", text: "Hrumm leads the heroes to the Kolkar camps. The centaurs guard the cult's caravans in exchange for fel brands that make them faster and crueller. Their warlord, Kolkanis, has taken the strongest brand of all. Breaking him frees the Gold Road and wins the tauren's trust." },
        { title: "Ratchet", text: "Ratchet is a goblin port: neutral, noisy and for sale. The Steamwheedle Cartel's bruisers keep the peace, but smuggler Nixxa Quickfuse runs her business from a wrecked ship south of town, outside the Cartel's rules. She sells felstone to anyone with gold. Bring her down (or out-bargain her) and her ledger shows where the casks go: give the handout 'Quickfuse's Ledger'." },
        { title: "The seal", text: "The ledger's last page carries a receiving seal: a storehouse of the Valley of Strength, Orgrimmar. Grenka goes pale. She knows that seal. It belongs to Sergeant-Quartermaster Dravek Ironhide, who fought at the Dark Portal and trained half the Crossroads garrison. The heroes must carry this to Orgrimmar, quietly. Chapter 4 begins." },
      ],
      npcs: [
        { id: "grenka", name: "Quartermistress Grenka Dustmane", role: "Quartermistress of the Crossroads", where: "The Crossroads stores", description: "A heavyset orc woman with ink-black braids, a ledger under one arm and a cleaver on her belt.",
          voice: "Practical, warm with people she trusts, merciless with people who waste supplies. Talks in tallies and weights.", dmNotes: "Dravek Ironhide trained her when she was a grunt; she owes him her career. When the ledger names him she wants to believe it's a forgery. She can be talked into helping the heroes trap him in chapter 4, at great cost to herself.",
          look: "a heavyset female orc quartermaster with green skin, black braided hair, a leather apron over mail, a ledger under one arm and a cleaver on her belt, among crates in a wooden fort" },
        { id: "hrumm", name: "Hrumm Plainsrunner", role: "Tauren scout", where: "The Crossroads, then the southern Barrens", description: "A young tauren hunter with a broken horn tip, a long spear and an endless patience for silence.",
          voice: "Slow, gentle, speaks of the Earth Mother and the land as if they're listening. Uncomfortable with orc shouting.", dmNotes: "His clan lost three braves to the fel-branded Kolkar. He distrusts orcs who once drank demon blood, and the cult proves him right; the heroes can change his mind by how they fight. If he survives the chapter, he can bring tauren braves to Orgrimmar's aid in chapter 5.",
          look: "a young male tauren hunter with brown fur, a broken horn tip, braided mane with feathers, a hide vest, a long spear, standing in tall yellow savanna grass" },
        { id: "nixxa", name: "Nixxa Quickfuse", role: "Goblin smuggler", where: "A wrecked ship south of Ratchet", description: "A tiny goblin woman in a pilot's jacket, with a cigar, a grin and a hand on a detonator at all times.",
          voice: "Fast, cheerful, everything has a price. 'Nothing personal, toots. It's business. It's always business.'", dmNotes: "She sells felstone to the cult and knows exactly what it's for; she doesn't care. Clever heroes can buy her ledger rather than fight her (she wants 5 gold and safe passage), or threaten to report her to the Steamwheedle Cartel, which would end her. She can come back in the sequel.",
          look: "a tiny female goblin smuggler with green skin, huge pointed ears, a battered leather pilot's jacket, goggles on her head, a cigar, one hand on a detonator, on the deck of a wrecked ship" },
      ],
      library: ["bar-crossroads-raiders", "bar-hyena-manes", "bar-mankrik-1", "bar-mankrik-2", "bar-kolkar-1", "bar-kolkar-2", "bar-witchwing", "bar-raptor-horns", "bar-raptor-pack",
        "bar-echeyakee", "bar-lushwater-crocs", "bar-croc-steaks", "bar-stagnant-oasis", "bar-forgotten-pools", "bar-ratchet-crate", "bar-far-watch", "bar-far-watch-patrol",
        "bar-taurajo-raiders", "bar-taurajo-leather", "bar-taurajo-bandages", "bar-snort", "tb-crossroads-word"],
      story: [
        { id: "bb-gold-road", zone: BA, place: "The Southern Gold Road", level: 5, giver: "Quartermistress Grenka Dustmane", type: "chain", chain: "The Burning Blade", requires: "bb-word-thrall", faction: ORG,
          title: "Wagons Without Tolls", summary: "Ambush the untolled wagons on the Southern Gold Road and find out what they carry.",
          text: "Every wagon on my roads pays a toll and stops at my fort. Except some don't. They roll by at night with hooded drivers.\nStop the next one. I want to know what's in the barrels.",
          completion: "Grenka sniffs a handful of the green powder and recoils. \"Felstone. They're bringing felstone into the Horde's lands. And these papers are from Ratchet.\"",
          objectives: [kill("Burning Blade Cultist", 3, "The caravan's guards defeated"), todo("The casks and the wagon's papers recovered")] },
        { id: "bb-kolkar-brands", zone: BA, place: "Kolkar camps", level: 6, giver: "Hrumm Plainsrunner", type: "chain", chain: "The Burning Blade", requires: "bb-gold-road", group: true, faction: ORG,
          title: "Brands on the Kolkar", summary: "Break the fel-branded Kolkar who guard the cult's caravans, and their warlord Kolkanis.",
          text: "The centaurs who burned my clan's camp had green fire in their marks. Your orc cultists gave them that fire.\nI will hunt them with you. Then we will see whether orcs are better than their cousins.",
          completion: "Hrumm stands over Kolkanis for a long moment, then sets his spear down. \"You fought for my people's land as if it were yours. The Earth Mother saw it. So did I.\"",
          objectives: [kill("Centaur", 6, "Fel-branded Kolkar defeated"), kill("Warlord Kolkanis", 1, "Warlord Kolkanis defeated")] },
        { id: "bb-ratchet-ledger", zone: BA, place: "Ratchet", level: 7, giver: "Quartermistress Grenka Dustmane", type: "chain", chain: "The Burning Blade", requires: "bb-kolkar-brands", reward: "finale", faction: ORG,
          title: "Quickfuse's Ledger", summary: "Find the goblin who sells felstone in Ratchet, and take (or buy) her ledger.",
          text: "The wagon papers carry a Ratchet mark, and the Cartel swears it isn't theirs. Somebody's dealing outside the Cartel's rules.\nFind them. Find their books. Goblins write everything down.",
          completion: "Grenka turns to the last page, and her hands stop. \"That's a Valley of Strength seal. That's... no. That's Dravek's seal.\" She closes the book. \"We take this to the Warchief. Nobody else. Nobody.\"",
          objectives: [todo("Nixxa Quickfuse found"), todo("Her ledger taken or bought"), todo("The receiving seal identified")] },
      ],
      handouts: [
        { id: "ratchet-ledger", title: "Quickfuse's Ledger", text: "A goblin account book bound in oilskin, every page in tiny cramped numbers. The recent entries read:\n'Felstone, fine-ground, 12 casks. Paid: Kul Tiran gold (bit off the edges, who cares). Shipped: Gold Road, Kolkar escort.'\n'Felstone, 20 casks. Paid in full. Ship to: the fire-orcs' friend in the Red City.'\n'Binding chains, demon-grade, 1 set (do NOT ask where I got these).'\nThe last page carries a stamped wax seal: a storehouse door crossed by two axes, the mark of a Valley of Strength storehouse.",
          dmNotes: "The seal is Dravek Ironhide's receiving stamp. The 'binding chains' are for the demon the cult means to summon (chapter 5). Thirty-two casks of felstone have reached Orgrimmar already." },
      ],
      shops: [
        { id: "crossroads-general", faction: "orgrimmar", kind: "general", name: "Crossroads Supply", description: "Grenka's stores: food, water, torches, arrows and bags, at prices set by how much she likes you." },
        { id: "crossroads-armory", faction: "orgrimmar", kind: "armorer", name: "Crossroads Armory", description: "Leather, mail and shields for the fort's defenders, patched and sold to anyone holding a road for the Horde." },
        { id: "crossroads-inn", faction: "orgrimmar", kind: "innkeeper", name: "The Crossroads Inn", description: "A wooden inn on the fort's wall: kodo stew, bunks, and travellers from every corner of the Barrens." },
        { id: "ratchet-supplies", faction: "steamwheedle", kind: "trade-supplies", name: "Ratchet Trade Supplies", description: "Vials, thread, flux, salt, spices, coal and wood off every ship that docks. Goblin prices." },
        { id: "ratchet-guns", faction: "steamwheedle", kind: "bowyer", name: "Ratchet Guns and Bows", description: "Bows, crossbows, guns and shot, most of them only slightly used." },
        { id: "ratchet-alchemist", faction: "steamwheedle", kind: "alchemist", name: "Ratchet Alchemy", description: "Potions and elixirs, freshly bottled. Ask what's in them at your own risk." },
      ],
      encounters: [
        { id: "bar-crossroads", name: "Raid on the Crossroads", notes: "Razormane raiders hit the Crossroads' outer pens at dusk. Hunters shoot from the grass; quilboar try to set the gate alight.", foes: [{ member: "Razormane Quilboar", level: 5, count: 3 }, { member: "Razormane Hunter", level: 5, count: 2 }] },
        { id: "bar-caravan", name: "The Gold Road caravan", notes: "Hooded cultists escort a goblin wagon of felstone casks at night. A cask hit by fire explodes (10-ft radius, 2d6 fire, Agility save for half).", foes: [{ member: "Burning Blade Cultist", level: 5, count: 3, drops: [{ name: "Cask of Felstone Powder", qty: 1, loot: { quality: "common", value: 200, text: "Green, gritty and warm. Evidence for Grenka; an alchemist or warlock would pay well for it, and shouldn't." } }] }, { member: "Burning Blade Felsworn", level: 5, count: 1 }] },
        { id: "bar-kolkar", name: "The Kolkar camp", notes: "Fel-branded centaurs guarding the camp's edge. Outrunners shoot and fall back; marauders charge.", foes: [{ member: "Centaur Outrunner", level: 6, count: 2 }, { member: "Centaur Marauder", level: 6, count: 2 }] },
        { id: "bar-kolkanis", name: "Warlord Kolkanis", notes: "Kolkanis at the heart of the camp, with a stormseer and two cultists who renew his brand. Kill the cultists and the brand dims.", foes: [{ member: "Warlord Kolkanis", level: 7, count: 1, features: [{ name: "Fel-Branded Charge", text: "If he moves at least 20 ft before attacking, his first hit deals an extra 2d8 fire damage and the target makes a DC {DC} Strength save or is knocked Prone.", sim: { damage: 4 } }, { name: "War Horn of the Kolkar (once)", text: "The first time he's Bloodied, he blows his horn: a Centaur Outrunner gallops in at the edge of the map and acts right after him.", sim: { hp: 20, damage: 3 } }],
          drops: [{ name: "Kolkanis's Warbow", qty: 1, ref: "weapon:longbow", loot: { quality: "rare", slot: "ranged", value: 2200, weapon: 1, scores: { agi: 1 }, text: "A centaur's horn bow, too strong for most arms. Its string hums before a storm." } }, { name: "Khan's Mane Cloak", qty: 1, loot: { quality: "uncommon", slot: "back", value: 1200, scores: { sta: 1 } } }] },
          { member: "Centaur Stormseer", level: 6, count: 1 }, { member: "Burning Blade Cultist", level: 6, count: 2 }] },
        { id: "bar-ratchet", name: "Quickfuse's wreck", notes: "Nixxa's smugglers' wreck south of Ratchet, at low tide. She has rigged the deck with charges; her bruisers keep the heroes on them.", foes: [{ name: "Nixxa Quickfuse", type: "Humanoid", level: 7, count: 1, grade: "elite", features: [{ name: "Blasting Charge (Recharge 5–6)", text: "Action: she triggers a charge she planted. Each creature in a 10-ft radius she can see makes a DC {DC} Agility save, taking 3d6 fire damage on a failure, or half as much on a success.", sim: { damage: 4 } }, { name: "Get Out of My Wreck!", text: "Reaction, when a creature ends its turn within 5 ft of her: she kicks a smoke bomb and moves up to 20 ft without provoking opportunity attacks.", sim: { hp: 8 } }],
          drops: [{ name: "Quickfuse's Hand Cannon", qty: 1, ref: "weapon:hand-cannon", loot: { quality: "uncommon", slot: "ranged", value: 1500, weapon: 1, text: "Short, loud and held together with copper wire. It has never once misfired, which surprises everyone." } }, { name: "Smuggler's Fingerless Gloves", qty: 1, loot: { quality: "uncommon", slot: "hands", value: 1000, scores: { agi: 1 } } }, { name: "Quickfuse's Ledger", qty: 1, loot: { quality: "common", value: 0, text: "The handout of the same name. Grenka Dustmane needs to see the last page." } }] },
          { member: "Venture Co. Enforcer", level: 6, count: 2 }] },
      ],
      ending: "Grant level 6 after the Gold Road caravan and level 7 after Kolkanis or the wreck. The chapter ends when the heroes ride for Orgrimmar with the ledger, and Dravek Ironhide's name.",
    },
    // ------------------------------------------------------------------ interlude
    {
      id: "orgrimmar",
      title: "Interlude: The Brother in the Storehouse",
      levels: "Level 7 (one session)",
      overview:
        "The heroes return to Orgrimmar with a name nobody wants to hear. Dravek Ironhide is a hero of the Second War, honoured in Grommash Hold, loved by the grunts he trained. He keeps the Valley of Strength storehouses, and for a year he has waved the cult's crates through to the Cleft of Shadow and down into Ragefire Chasm. "
        + "This short chapter is a breather and a test: class trainers, shopping, the city's errands, and a delicate hunt inside the Horde's own walls. Neeru Fireblade, the Cleft's ambiguous warlock, has answers for a price, and Thrall must decide what to do with a traitor who thinks he is the Horde's true heart.",
      scenes: [
        { title: "The Red City", text: "Let the heroes walk Orgrimmar: the Valley of Strength's bank and auction house, the Drag's crooked shops, the Valley of Honor's forges, the Valley of Spirits' trolls, the Cleft of Shadow's warlocks and rogues. Every class has a trainer with a quest (class quests in the Quest Library). Grunts everywhere talk about the old days: some fondly." },
        { title: "Neeru Fireblade", text: "In the Cleft of Shadow, the warlock Neeru Fireblade holds court among his candles. He calls himself an old member of the Burning Blade who 'outgrew the cult's manners'; he hates the Searing Blade, its zealots, as a rival. For a favour (clearing the tunnels beneath the Cleft), he reads the iron sigil: the Searing Blade's inner circle, led by 'the Eye', Zharvok Emberhand, a warlock who swore to bring the fire back to the Horde." },
        { title: "The storehouse", text: "Dravek's storehouse in the Valley of Strength has a cellar that goes deeper than any cellar should, into the old tunnels toward the Cleft. Heroes can watch it (Stealth or Insight DC 14), search it at night, or get Grenka Dustmane to ask her old mentor for help and watch what he does. Inside, at the bottom: felstone dust, cult crates, and a letter of orders from 'the Brother of the Fire'. Give 'Orders to the Storehouse'." },
        { title: "Thrall's judgement", text: "When the heroes confront Dravek, he fights rather than face Thrall, with two cult enforcers at his side. Defeated, he can be taken alive, and Thrall judges him in Grommash Hold: exile, not execution. ('If I kill every orc who misses the fire, I will rule an empty city.') Thrall then gives the heroes command of a squad to go down into Ragefire Chasm and end the Searing Blade." },
      ],
      npcs: [
        { id: "thrall", name: "Thrall", role: "Warchief of the Horde", where: "Grommash Hold, Orgrimmar", description: "A tall, powerful orc in black plate, with a great doomhammer at his back and grey-blue eyes that look tired and very patient.",
          voice: "Measured, deep, never shouts. Asks questions before he gives orders. Calls the heroes by name once he knows it.", dmNotes: "A cameo. He freed the orcs from the demon curse and knows better than anyone how much some of them miss it. He wants Dravek alive: a public execution would make the cult martyrs. He gives the heroes a token of his trust (a writ that lets them commandeer any grunt in the city) before chapter 5.",
          look: "a tall powerful male orc warchief with green skin, long black hair, grey-blue eyes, heavy black plate armor with gold trim, a great stone warhammer on his back, in a torch-lit wooden hall" },
        { id: "neeru", name: "Neeru Fireblade", role: "Warlock of the Cleft of Shadow", where: "The Cleft of Shadow", description: "A sly old orc warlock in red robes who smiles like a man who knows the end of the story.",
          voice: "Silky, amused, answers questions with better questions. Calls the Searing Blade 'my overzealous little cousins'.", dmNotes: "A Classic figure with murky loyalties: he still belongs to the Burning Blade in name and tolerates its ordinary members, but he despises the Searing Blade as fanatics who'll get them all killed. Helping the heroes removes his rivals. Whether he's an ally or a patient enemy is left for your sequel.",
          look: "a sly elderly male orc warlock with green skin, a grey goatee, red and gold robes, a candle-lit staff, standing in a dark canyon cleft hung with banners and green flames" },
        { id: "dravek", name: "Dravek Ironhide", role: "Sergeant-Quartermaster of the Valley of Strength", where: "The storehouses of the Valley of Strength", description: "A huge grey-haired orc with a chest full of old scars, a missing ear and a voice that fills a room.",
          voice: "Booming, jovial, nostalgic. 'Back at the Dark Portal, we didn't need goblins to tell us we were strong.' Turns cold in an instant when crossed.", dmNotes: "The cult's protector in Orgrimmar. He isn't paid; he believes the Horde is going soft, and that the fire made orcs great. He has never met Zharvok, only received letters from 'the Brother of the Fire'. Captured alive, he can be broken: he tells the heroes where the cult's lower camp is, and that 'the gate opens when the moon is dark'.",
          look: "a huge grey-haired male orc veteran with green skin, a missing ear, a chest covered in old scars, a heavy fur mantle over spiked iron armor, a two-handed axe, standing among crates in a storehouse" },
      ],
      library: ["org-cleft-whispers", "org-cleft-letters", "org-honor-ore", "org-cloth-1", "org-cloth-2", "org-spirits-bandages", "org-drag-bags", "org-briarthorn", "org-wall-rations",
        "org-class-warrior", "org-class-shaman", "org-class-hunter", "org-class-rogue", "org-class-warlock", "org-class-mage", "org-class-priest"],
      story: [
        { id: "bb-neeru", zone: OG, place: "The Cleft of Shadow", level: 7, giver: "Neeru Fireblade", type: "chain", chain: "The Burning Blade", requires: "bb-ratchet-ledger", faction: ORG,
          title: "A Favour for Neeru", summary: "Clear the Searing Blade's tunnels beneath the Cleft of Shadow, and Neeru Fireblade will read the iron sigil.",
          text: "Ah, that little token. I know it. I'll even tell you about it.\nBut first, there are cousins of mine squatting in the tunnels under my Cleft, and they are terribly rude. Remove them, and we can talk like civilized warlocks.",
          completion: "Neeru turns the sigil over with one long fingernail. \"The ring of nine, and the Eye. Zharvok Emberhand. He always was dramatic. He means to open a door under this city, friends. I'd stop him, if I were you. I'm not, so I won't.\"",
          objectives: [kill("Burning Blade Cultist", 3, "Cultists in the tunnels defeated"), todo("Neeru's price paid")] },
        { id: "bb-traitor", zone: OG, place: "The Valley of Strength", level: 7, giver: "Thrall", type: "chain", chain: "The Burning Blade", requires: "bb-neeru", group: true, reward: "finale", faction: ORG,
          title: "The Brother in the Storehouse", summary: "Prove Dravek Ironhide's guilt, and bring him before the Warchief.",
          text: "Dravek Ironhide carried me out of a burning camp when I was too weak to walk. I will not believe this on a goblin's word.\nShow me. And if it's true, bring him to me alive. The Horde will see justice, not revenge.",
          completion: "Thrall looks at Dravek for a long time. \"You were a hero, old friend. You still could be.\" He turns to you. \"Ragefire Chasm. Take whoever you need. End this.\"",
          objectives: [todo("The storehouse cellar searched"), todo("Dravek Ironhide defeated"), todo("Dravek brought before Thrall")] },
      ],
      handouts: [
        { id: "storehouse-orders", title: "Orders to the Storehouse", text: "A folded sheet of good paper, written in a fine Orcish hand:\n'Brother Dravek,\nThe last casks are below. Your loyalty will not be forgotten when the Horde wakes.\nOn the dark of the moon, the gate opens. Keep the guards from the Cleft's lower stair that night, and the Red City will drink the fire again: first the faithful, then the barracks, then all who thirst.\nYou fought at the Portal. You remember what we were.\n— The Brother of the Fire'\nIn the corner, very small: a ring of nine around an eye.",
          dmNotes: "'The Brother of the Fire' is Zharvok. The orders set a deadline (the dark of the moon) if you want one. 'The barracks' is the real plan: the demon's blood in the grunts' water and rations, carried up through Dravek's stores." },
      ],
      shops: [
        { id: "org-drag-market", faction: "orgrimmar", kind: "trading-post", name: "The Drag Market", description: "Everything a city sells, if you know which stall to ask." },
        { id: "org-armory", faction: "orgrimmar", kind: "armorer", name: "Valley of Honor Armory", description: "The finest armorers in the Horde: every kind of armor and shield, fitted and repaired by orcs who fought in it." },
        { id: "org-weapons", faction: "orgrimmar", kind: "weaponsmith", name: "Orgrimmar Weapons", description: "Axes, maces, glaives, bows and guns for every hand in the Horde." },
        { id: "org-arcane", faction: "orgrimmar", kind: "arcane", name: "The Cleft's Arcane Goods", description: "Wands, candles and lanterns in the Cleft of Shadow. Some of the candles burn green." },
        { id: "org-alchemist", faction: "orgrimmar", kind: "alchemist", name: "Valley of Spirits Alchemy", description: "Healing and mana potions brewed by the trolls of the Valley of Spirits." },
        { id: "org-supplies", faction: "orgrimmar", kind: "trade-supplies", name: "Orgrimmar Trade Supplies", description: "Everything a crafter can't gather: vials, thread, flux, salt, spices, coal and wood." },
        { id: "org-quartermaster", faction: "orgrimmar", kind: "quartermaster", name: "Orgrimmar Quartermaster", description: "The Valley of Honor's quartermaster: gear for those Orgrimmar honors, by standing." },
      ],
      encounters: [
        { id: "org-cleft", name: "Tunnels under the Cleft", notes: "Cultists and a Felsworn in the dark tunnels beneath the Cleft of Shadow. Narrow passages: two abreast at most.", foes: [{ member: "Burning Blade Cultist", level: 7, count: 3 }, { member: "Burning Blade Felsworn", level: 7, count: 1 }] },
        { id: "org-traitor", name: "The storehouse cellar", notes: "Dravek Ironhide and two cult enforcers among the felstone casks. A cask hit by fire explodes (10-ft radius, 3d6 fire, Agility save for half). He yields at a quarter of his hit points if the heroes offer him Thrall's judgement.", foes: [{ name: "Dravek Ironhide", type: "Humanoid", level: 8, count: 1, grade: "elite", features: [{ name: "Veteran of the Portal", text: "When Dravek is hit by an attack he can see, he can use his reaction to halve the damage. Once per round.", sim: { hp: 15 } }, { name: "Old Bloodlust (once)", text: "The first time he's Bloodied, Dravek roars: until the end of the fight he makes one extra axe attack each turn, and attacks against him have advantage.", sim: { damage: 5 } }],
          drops: [{ name: "Ironhide Bulwark", qty: 1, ref: "armor:shield", loot: { quality: "uncommon", slot: "shield", value: 1800, ac: 1, scores: { sta: 1 }, text: "A spiked iron shield from the Second War, its paint worn down to bare metal." } }, { name: "Quartermaster's Seal Ring", qty: 1, loot: { quality: "uncommon", slot: "ring", value: 1500, scores: { str: 1 }, text: "A storehouse door crossed by two axes. Orgrimmar's storekeepers will open their doors to you, and sell at a tenth off." } }] },
          { member: "Burning Blade Enforcer", level: 7, count: 2 }] },
      ],
      ending: "Grant level 8 after Dravek's judgement. The heroes go down into Ragefire Chasm with Thrall's writ, and whatever allies they have earned: Mokra's grunts, Hrumm's braves, Zan'tika's draught.",
    },
    // ------------------------------------------------------------------ 5
    {
      id: "ragefire",
      title: "Chapter 5: Ragefire Chasm",
      levels: "Levels 8–10 (two to three sessions)",
      overview:
        "Beneath the Cleft of Shadow, a crack in the red rock drops into Ragefire Chasm: fire-tunnels and lava lakes under the city, home to troggs who crawled up from the deep and now to the Searing Blade's hidden camp. "
        + "The dungeon runs in four parts: the trogg warrens, where the cult has driven the troggs into a frenzy to guard its back door; the Searing Blade's camp by the lava, where the warlocks prepare the felstone; the summoning gate, where the demon Kazzrath the Hungerer is half through; and the sanctum, where Zharvok Emberhand waits. "
        + "Run it as a dungeon crawl with breathers between the parts. It is the campaign's finale: big fights, the gate, Durz's choice, and a grimoire that points beyond Orgrimmar.",
      scenes: [
        { title: "The trogg warrens", text: "The upper caves are trogg ground: low tunnels, bone heaps, hot stone. The cult has fed the troggs felstone to make them savage, and their chieftain throws them at anything that comes down from the city. Sharp heroes notice the troggs' green-tinged eyes, like Durz's." },
        { title: "The Searing Blade camp", text: "By a lake of lava, the cult has a camp: tents, crates of felstone, a forge where warlocks grind the powder and mix it into barrels marked as grunts' water. This is the plan: the demon's blood, carried up through Dravek's stores to the barracks. Smash the barrels and the plan dies, whatever happens at the gate." },
        { title: "The gate", text: "In a vast cavern, a ring of nine braziers burns around a pool of green fire. Something enormous is clawing its way through: Kazzrath the Hungerer, bound with goblin chains, half in this world. Durz hears its voice clearly now ('little brother, come'), and you should let the players see him struggle. Kill the demon or close the gate (put out the braziers: an action each, DC 15 Spirit save or take 2d6 fire)." },
        { title: "Zharvok", text: "In the sanctum beyond, Zharvok Emberhand waits among his last warlocks. Before he fights, he talks: about the internment camps, the shame of peace, a Horde of farmers. Let him make his case. He fights to the end, drawing on the gate's last fire when he's hurt. In his robes: a grimoire (the handout 'Zharvok's Grimoire')." },
        { title: "After", text: "With Zharvok dead, the Searing Blade is broken. Thrall honours the heroes in Grommash Hold; Durz, if he resisted the call, is made a grunt, and Mokra tries very hard not to look proud. But the grimoire's letters come from Ashenvale, and Neeru Fireblade smiles a little too widely at the ceremony." },
      ],
      npcs: [
        { id: "zharvok", name: "Zharvok Emberhand", role: "High Warlock of the Searing Blade, 'the Eye'", where: "The sanctum, Ragefire Chasm", description: "A tall, gaunt orc in robes of black and ember-red, whose right hand burns with a fire that never consumes it.",
          voice: "Calm, sorrowful, utterly certain. Calls the heroes 'children of the camps'. Speaks of Thrall almost fondly, as a good orc who made a terrible mistake.", dmNotes: "He was a warlock of the old Horde and was in the internment camps with Thrall's generation. He truly believes the Horde will die without the fire. He'll offer the heroes the first cup of the demon's blood ('One sip, and you'll never be tired again'). He fights to the death; he would rather burn than be judged.",
          look: "a tall gaunt male orc high warlock with grey-green skin, long white hair, black and ember-red robes with spiked shoulders, his right hand wreathed in green-orange flame, in a lava-lit cavern" },
        { id: "yenna", name: "Yenna Ashgrip", role: "A Searing Blade acolyte with doubts", where: "The Searing Blade camp, Ragefire Chasm", description: "A young orc woman in cult robes too big for her, with burns on her hands and frightened eyes.",
          voice: "Whispering, quick, terrified of being overheard. Defensive at first: 'You don't know what it's like up there, being nobody.'", dmNotes: "She joined the cult the same way Durz nearly did, and has seen the barrels. If the heroes spare her in the camp fight (she surrenders when hurt), she tells them how to put out the gate's braziers, and that Zharvok draws strength from the gate while it burns. A mirror for Durz.",
          look: "a young female orc acolyte with green skin, black hair in a loose braid, oversized red cult robes, burn scars on her hands, frightened eyes, in a cave lit by lava" },
      ],
      library: ["org-rfc-1", "org-rfc-2", "org-rfc-3"],
      story: [
        { id: "bb-barrels", zone: OG, place: "Ragefire Chasm", level: 9, giver: "Thrall", type: "dungeon", chain: "The Burning Blade", requires: "org-rfc-2", group: true, reward: "gear", faction: ORG,
          title: "Poison for the Barracks", summary: "Find and destroy the Searing Blade's barrels of fel-tainted water.",
          text: "Dravek says the cult's barrels go to the barracks. Water and rations for the grunts. With the demon's blood in them.\nFind those barrels. Break every one.",
          completion: "Whatever happens at the gate, no grunt in Orgrimmar will drink the fire tomorrow.",
          objectives: [kill("Searing Blade Warlock", 2, "The camp's warlocks defeated"), todo("The tainted barrels destroyed")] },
        { id: "bb-emberhand", zone: OG, place: "Ragefire Chasm", level: 10, giver: "Thrall", type: "chain", chain: "The Burning Blade", requires: "bb-barrels", reward: "finale", marks: 3, faction: ORG,
          title: "The Eye of the Searing Blade", summary: "Close the gate, defeat Zharvok Emberhand, and bring his grimoire to Thrall.",
          text: "The gate. The demon. The warlock who calls himself the Eye.\nI know what you face, because I know what we once were. Go down, end it, and come back to me. All of you.",
          completion: "Thrall reads the grimoire in silence, then closes it. \"Ashenvale. The Council in the Shadow.\" He looks at you. \"You've saved this city. Rest. The Horde will need you again sooner than I'd like.\"",
          objectives: [todo("The summoning gate closed"), todo("Zharvok Emberhand defeated"), todo("The grimoire brought to Thrall")] },
      ],
      handouts: [
        { id: "zharvok-grimoire", title: "Zharvok's Grimoire", text: "A heavy book bound in black hide, its pages edged with something that glows faintly green. Most of it is demonic script. Tucked inside the cover, a letter in Orcish:\n'Brother Zharvok,\nThe Hungerer's chains are paid for. When it drinks from the Red City, the rest of the Blade will rise: in the Barrens, in Stonetalon, in the forests of the night elves.\nWe wait for your signal in Demon Fall Canyon.\nThe fire remembers. So do we.\n— The Council in the Shadow, Ashenvale'",
          dmNotes: "The Shadow Council's remnant in Ashenvale is the sequel's villain. Neeru Fireblade knows of them; whether he's with them is your mystery." },
      ],
      shops: [],
      encounters: [
        { id: "rfc-troggs", name: "The trogg warrens", notes: "Fel-maddened troggs in the low upper caves. Low ceilings: no flying, and Large creatures squeeze.", foes: [{ member: "{V} Trogg", level: 8, count: 4 }, { member: "{V} Bonesnapper", level: 8, count: 2 }] },
        { id: "rfc-chieftain", name: "The trogg chieftain", notes: "The warrens' chieftain and his geomancer on a ledge over a lava channel (difficult terrain, 2d6 fire to anyone pushed in).", foes: [{ member: "{V} Chieftain", level: 8, count: 1 }, { member: "{V} Geomancer", level: 8, count: 1 }, { member: "{V} Skullthumper", level: 8, count: 2 }] },
        { id: "rfc-camp", name: "The Searing Blade camp", notes: "Warlocks and felsworn by the lava lake, among the barrels. Yenna Ashgrip is one of the acolytes: she surrenders when hurt.", foes: [{ member: "Searing Blade Warlock", level: 9, count: 2, drops: [{ name: "Searing Blade Vestments", qty: 1, ref: "armor:robe-or-vestments", loot: { quality: "uncommon", slot: "chest", value: 2500, scores: { int: 1 }, text: "Black and ember-red robes, fireproof to the hem." } }] }, { member: "Burning Blade Felsworn", level: 9, count: 2 }] },
        { id: "rfc-gate", name: "The Hungering Gate", notes: "Kazzrath the Hungerer, half through the gate and bound by goblin chains (it can't move more than 15 ft from the pool), with imps pouring out around it. Each brazier put out costs it 10 hit points.", foes: [{ name: "Kazzrath the Hungerer", type: "Demon", level: 10, count: 1, grade: "elite", features: [{ name: "Hunger", text: "When Kazzrath hits a creature with its claws, it regains hit points equal to half the damage dealt.", sim: { hp: 20 } }, { name: "Gout of Fel Fire (Recharge 5–6)", text: "Action: a 30-ft cone of green fire. Each creature in it makes a DC {DC} Agility save, taking 4d8 fire damage on a failure, or half as much on a success.", sim: { damage: 7 } }],
          drops: [{ name: "Hungerer's Horn", qty: 1, loot: { quality: "rare", slot: "trinket", value: 3500, scores: { sta: 1, str: 1 }, text: "A curling black horn, still warm. Once per long rest, when you hit, you regain hit points equal to half the damage dealt." } }, { name: "Fel-Scorched Legguards", qty: 1, loot: { quality: "uncommon", slot: "legs", value: 2500, scores: { sta: 1 } } }] },
          { member: "Imp", level: 9, count: 4 }] },
        { id: "rfc-zharvok", name: "Zharvok Emberhand", notes: "The sanctum. Zharvok and his last warlocks; an enforcer guards the stair. If the gate still burns, he draws on it once when Bloodied.", foes: [{ name: "Zharvok Emberhand", type: "Humanoid", level: 10, count: 1, grade: "boss", features: [{ name: "Searing Bolt", text: "Bonus action (Recharge 5–6), 60 ft: one creature makes a DC {DC} Agility save, taking 3d10 fire damage on a failure, or half as much on a success, and its healing is halved until the end of its next turn.", sim: { damage: 6 } }, { name: "Demonic Bulwark (once)", text: "The first time he's Bloodied, the gate's fire wraps him: he gains temporary hit points equal to three times his level. If the gate was closed, he gains half as many.", sim: { hp: 30 } }, { name: "Soul Siphon", text: "When a creature within 30 ft of him drops to 0 hit points, Zharvok regains hit points equal to his level.", sim: { hp: 10 } }],
          drops: [
            { name: "Emberhand, Staff of the Searing Blade", qty: 1, ref: "weapon:quarterstaff", loot: { quality: "rare", slot: "mainHand", value: 5000, spell: 2, text: "A staff of black iron capped with a flame that burns without fuel. Once per long rest, when you deal fire or shadow damage with a spell, deal an extra 2d6." } },
            { name: "Cloak of the Searing Pact", qty: 1, loot: { quality: "rare", slot: "back", value: 4500, scores: { int: 1, sta: 1 } } },
            { name: "Ring of the Nine", qty: 1, loot: { quality: "uncommon", slot: "ring", value: 1500, scores: { spi: 1 }, text: "An iron ring set with nine tiny embers around an eye. Members of the Burning Blade hesitate before attacking you." } },
            { name: "Zharvok's Grimoire", qty: 1, loot: { quality: "common", value: 0, text: "The handout of the same name. Take it to Thrall." } },
          ] }, { member: "Searing Blade Warlock", level: 9, count: 2 }, { member: "Burning Blade Enforcer", level: 9, count: 1 }] },
      ],
      ending: "Grant level 9 after the Searing Blade camp, and level 10 when the heroes stand before Zharvok, or right after. The campaign ends in Grommash Hold with the grimoire in Thrall's hands.",
    },
  ],
  sequel:
    "Zharvok is dead and the Searing Blade is broken, but the grimoire's letter came from Ashenvale: the Council in the Shadow waits in Demon Fall Canyon, and the Burning Blade has cells in the Barrens and Stonetalon. "
    + "Thrall will need trusted heroes to follow the trail into the night elves' forests, where the Warsong loggers are already at war. And Neeru Fireblade, who helped them so politely, has started receiving letters of his own.",
};
