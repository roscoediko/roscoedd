// Downtime (Chapter 5): days the GM gives between adventures, spent on activities. Each activity takes days,
// sometimes coin, and usually one check whose result falls in four bands: setback, failure, success, great
// success. What the app can apply, it applies (coin, reputation marks, buffs, work sessions, nodes, Hit Dice,
// pet tricks); the rest goes in the downtime log for the GM.

import type { Character, GameData } from "./types";
import { addBuff } from "./actions";
import { grantNode, LIMITED_GATHER } from "./professions";

export type Band = "setback" | "failure" | "success" | "great";
export const BAND_NAMES: Record<Band, string> = { setback: "Setback", failure: "Failure", success: "Success", great: "Great success" };

/** Chapter 5, Downtime Checks: DC 12 unless the activity says otherwise. */
export function bandOf(total: number, nat: number, dc: number): Band {
  if (nat === 1 || total <= dc - 5) return "setback";
  if (nat === 20 || total >= dc + 10) return "great";
  return total >= dc ? "success" : "failure";
}

export interface DowntimeEntry {
  at: number;
  activity: string;
  days: number;
  /** The check, if any: total, the d20, the DC and the band. */
  roll?: { total: number; nat: number; dc: number; band: Band };
  /** What happened, in a sentence. */
  text: string;
  /** Coin gained (or lost, negative), in copper. */
  coin?: number;
}

export interface DowntimeState {
  /** Downtime days the GM has given and not yet spent. */
  days: number;
  log: DowntimeEntry[];
  /** Days studied so far, by language or tool. */
  learning?: Record<string, number>;
  /** Reputation marks earned in downtime, by faction (Chapter 8). */
  reputation?: Record<string, number>;
  /** Pet tricks a hunter's pet knows. */
  petTricks?: string[];
  /** When each faction was last worked for, in downtime days spent (once per faction per 5 days). */
  repWorked?: Record<string, number>;
  /** Total downtime days spent, ever (a clock for the once-per-5-days limit). */
  spent?: number;
}

export interface Activity {
  id: string;
  name: string;
  days: number;
  /** Who can do it (class ids); everyone when missing. */
  classes?: string[];
  /** Skills or tools the check can use; no check when empty. */
  skills?: string[];
  dc?: number;
  /** Cost in copper for this character, paid up front. */
  cost?: (c: Character, opts: DowntimeOptions) => number;
  /** One line for the activity list. */
  summary: string;
}

export interface DowntimeOptions {
  /** Craft: nothing. Gather: which profession. */
  profession?: string;
  /** Learn: the language or tool. Research: the question. Bounty: the target. */
  text?: string;
  /** Earn reputation: the faction. */
  faction?: string;
  /** Auction House: item uids (up to five). */
  items?: string[];
  /** Gamble: the stake in copper. */
  stake?: number;
  /** Train your pet: the trick. */
  trick?: string;
  /** Recover: a condition to end. */
  condition?: string;
}

export const PET_TRICKS: { id: string; name: string; text: string }[] = [
  { id: "dash", name: "Dash", text: "Your bonus action to command, once per fight: your pet's speed doubles until the end of the turn." },
  { id: "cower", name: "Cower", text: "Your bonus action to command, once per fight: until the start of your next turn, attacks against your pet have disadvantage." },
  { id: "furious-howl", name: "Furious Howl", text: "Your bonus action to command, once per fight: you and allies within 10 feet of your pet add 1d4 to the next weapon damage roll you each make this turn." },
  { id: "prowl", name: "Prowl", text: "Your bonus action to command, once per fight: your pet takes the Hide action; its next attack from hiding has advantage." },
];
/** A pet can know 1 trick, plus 1 at 5th, 10th and 15th hunter level. */
export const petTrickLimit = (level: number) => 1 + (level >= 5 ? 1 : 0) + (level >= 10 ? 1 : 0) + (level >= 15 ? 1 : 0);

export const FACTIONS = [
  "Stormwind", "Ironforge", "Darnassus", "Gnomeregan Exiles", "Orgrimmar", "Undercity", "Thunder Bluff", "Darkspear Trolls",
  "Steamwheedle Cartel", "Argent Dawn", "Cenarion Circle", "Thorium Brotherhood", "Timbermaw Hold", "Hydraxian Waterlords",
];

export const CAROUSING_TROUBLE = [
  "You wake up with a terrible hangover: disadvantage on your first check of the next session.",
  "Your purse is lighter: you lose 5c × your level more.",
  "You insulted a local tough, who wants a rematch.",
  "You wake up in the stocks: a 10c × level fine.",
  "You agreed to something last night. The GM decides what.",
  "You wake up with a new tattoo, and no memory of it.",
];

const level = (c: Character) => c.level;
export const ACTIVITIES: Activity[] = [
  { id: "craft", name: "Craft", days: 1, summary: "Three crafting work sessions (spend them on your professions below)." },
  { id: "gather", name: "Gather or fish", days: 1, summary: "Three gathering or fishing checks in the wild near town." },
  { id: "train", name: "Train", days: 1, summary: "Visit a trainer: buy new ranks, or advance a profession rank if you're ready." },
  { id: "spar", name: "Spar", days: 1, skills: ["Athletics", "Acrobatics"], summary: "Drill at the barracks: swap one Weapon Mastery; a great success makes you Sharp (+1d4 to one attack next session)." },
  { id: "learn", name: "Learn a language or tool", days: 1, cost: () => 100, summary: "Study with a teacher, 1 silver a day; after 10 days you're proficient." },
  { id: "work", name: "Work for pay", days: 1, skills: ["*"], summary: "Work a trade or a job for wages (5c × level on a success)." },
  { id: "reputation", name: "Earn reputation", days: 2, skills: ["*"], summary: "Errands for a faction: 1 mark on a success, 2 on a great one. Once per faction per 5 days." },
  { id: "auction", name: "Sell at the Auction House", days: 1, skills: ["Persuasion", "Investigation"],
    cost: (c, o) => Math.round((o.items ?? []).reduce((t, uid) => t + (c.inventory.find((i) => i.uid === uid)?.loot?.value ?? 0), 0) * 0.05),
    summary: "List up to five items (5% deposit): they sell for 40% to 90% of their price, where a merchant pays 25%." },
  { id: "gamble", name: "Gamble", days: 1, skills: ["Insight", "Deception"], summary: "Stake up to 20c × level: lose it all, lose half, win half, or win double." },
  { id: "arena", name: "Fight in the arena", days: 1, skills: ["attack"], cost: (c) => 5 * level(c), summary: "A bout against a local champion: prize money, maybe a reputation mark; lose badly and you're Bruised." },
  { id: "carouse", name: "Carouse", days: 1, skills: ["Persuasion"], cost: (c) => 5 * level(c), summary: "Make friends (a contact) and maybe trouble. You sleep at the inn: Rested." },
  { id: "rumors", name: "Gather rumors", days: 1, skills: ["Persuasion", "Investigation"], cost: (c) => level(c), summary: "Ask around town for leads." },
  { id: "research", name: "Research", days: 2, skills: ["History", "Arcana", "Religion", "Nature"], dc: 15, summary: "Answer one question in a library or archive (DC 15)." },
  { id: "recover", name: "Recover", days: 2, summary: "Rest under care: all your Hit Dice back, one lingering effect ends, and you're Rested." },
  { id: "commune", name: "Commune", days: 1, classes: ["priest", "paladin", "shaman", "druid"], skills: ["Religion", "Nature"], summary: "A sign from your faith: the GM answers one yes-or-no question; a great success Blesses you." },
  { id: "pet", name: "Train your pet", days: 2, classes: ["hunter"], skills: ["Animal Handling"], summary: "Teach your pet a trick (DC 12 for the first, 15 after)." },
  { id: "binding", name: "Ritual of Binding", days: 3, classes: ["warlock"], skills: ["Arcana"], dc: 15, summary: "Bind your next demon in a ritual (1 Soul Shard, DC 15)." },
  { id: "bounty", name: "Take a bounty", days: 0, summary: "Take a Wanted poster: the GM sets up the fight for a later session (20c × level each, and a reputation mark)." },
  { id: "inn", name: "Stay at an inn", days: 0, summary: "A night at the inn: you start the next session Rested (reroll one d20 test)." },
];

export const activitiesFor = (c: Character) => ACTIVITIES.filter((a) => !a.classes || a.classes.includes(c.classId));

const money = (cp: number) => {
  const g = Math.floor(cp / 10000), s = Math.floor((cp % 10000) / 100), c = cp % 100;
  return [g && `${g}g`, s && `${s}s`, (c || (!g && !s)) && `${c}c`].filter(Boolean).join(" ");
};

type R = { character: Character; error?: string; message?: string; entry?: DowntimeEntry };
const fail = (c: Character, error: string): R => ({ character: c, error });

export const downtimeOf = (c: Character): DowntimeState => c.downtime ?? { days: 0, log: [] };

/** The GM gives downtime days (they add up until spent). */
export function giveDowntime(orig: Character, days: number): R {
  const n = Math.max(1, Math.min(30, Math.trunc(days)));
  const c = structuredClone(orig);
  const d = downtimeOf(c);
  c.downtime = { ...d, days: d.days + n };
  return { character: c, message: `${c.name} gets ${n === 1 ? "a day" : `${n} days`} of downtime (${c.downtime.days} to spend).` };
}

/** The DC for this character and activity (a pet's second trick is harder). */
export function dcFor(c: Character, a: Activity): number {
  if (a.id === "pet") return (downtimeOf(c).petTricks?.length ?? 0) ? 15 : 12;
  return a.dc ?? 12;
}

/**
 * Do a downtime activity. `roll` is the check (total and natural d20) when the activity has one; the
 * player rolls it on their screen (digital dice or their own).
 */
export function doDowntime(orig: Character, data: GameData, id: string, opts: DowntimeOptions = {}, roll?: { total: number; nat: number }, rng: () => number = Math.random): R {
  const a = ACTIVITIES.find((x) => x.id === id);
  if (!a) return fail(orig, "Unknown downtime activity.");
  if (a.classes && !a.classes.includes(orig.classId)) return fail(orig, `${a.name} is for ${a.classes.join(", ")} characters.`);
  const d0 = downtimeOf(orig);
  if (d0.days < a.days) return fail(orig, `${a.name} takes ${a.days} downtime day${a.days === 1 ? "" : "s"}; you have ${d0.days}. Ask your GM for downtime.`);
  const c = structuredClone(orig);
  const d: DowntimeState = { ...structuredClone(d0) };
  const L = c.level;
  const dc = dcFor(c, a);
  const checked = !!a.skills?.length;
  if (checked && (!roll || !Number.isFinite(roll.total))) return fail(orig, "Roll the check first.");
  const band = checked && roll ? bandOf(roll.total, Math.max(1, Math.min(20, Math.trunc(roll.nat) || 10)), dc) : undefined;

  // Up-front checks and costs.
  if (a.id === "gather" && !LIMITED_GATHER.includes(opts.profession ?? "") ) return fail(orig, "Pick Herbalism, Mining or Fishing to gather.");
  if (a.id === "learn" && !opts.text?.trim()) return fail(orig, "Which language or tool?");
  if (a.id === "reputation") {
    if (!opts.faction || !FACTIONS.includes(opts.faction)) return fail(orig, "Pick a faction.");
    const last = d.repWorked?.[opts.faction];
    if (last != null && (d.spent ?? 0) - last < 5) return fail(orig, `You worked for ${opts.faction} less than 5 downtime days ago.`);
  }
  if (a.id === "auction") {
    const items = (opts.items ?? []).slice(0, 5);
    if (!items.length) return fail(orig, "Pick up to five items to list.");
    if (items.some((uid) => !c.inventory.some((i) => i.uid === uid))) return fail(orig, "One of those items isn't in your bags.");
    opts = { ...opts, items };
  }
  if (a.id === "gamble") {
    const stake = Math.trunc(opts.stake ?? 0);
    if (stake < 1 || stake > 20 * L) return fail(orig, `Stake between 1c and ${money(20 * L)}.`);
    if (c.money < stake) return fail(orig, "You don't have that much.");
  }
  if (a.id === "pet") {
    if (!c.state.companion) return fail(orig, "You need a pet with you.");
    const known = d.petTricks ?? [];
    if (known.length >= petTrickLimit(L)) return fail(orig, `Your pet knows as many tricks as it can (${petTrickLimit(L)} at your level).`);
    if (!PET_TRICKS.some((t) => t.id === opts.trick) || known.includes(opts.trick!)) return fail(orig, "Pick a trick your pet doesn't know.");
  }
  if (a.id === "binding" && !(c.state.soulShards ?? 0)) return fail(orig, "The ritual needs a Soul Shard.");
  const cost = a.cost?.(c, opts) ?? 0;
  if (c.money < cost) return fail(orig, `${a.name} costs ${money(cost)}; you have ${money(c.money)}.`);
  c.money -= cost;
  let coin = -cost;

  // What happens.
  let text = "";
  let char = c;
  const buff = (name: string, t: string) => { char = addBuff(char, name, t, { source: "other" }).character; };
  switch (a.id) {
    case "craft": {
      // Unset means the one session a long rest gives.
      char.craftSessions = (orig.craftSessions ?? 1) + 3;
      text = `Three crafting work sessions (${char.craftSessions} to spend).`;
      break;
    }
    case "gather": {
      // Three places to gather: the same as the DM placing three nodes.
      for (let i = 0; i < 3; i++) {
        const r = grantNode(char, data, opts.profession!);
        if (r.error) return fail(orig, r.error);
        char = r.character;
      }
      text = `A day in the wild: three ${opts.profession === "fishing" ? "fishing" : opts.profession === "mining" ? "mining" : "herb-gathering"} checks to make.`;
      break;
    }
    case "train": text = "A day with a trainer: buy your new ranks, or advance a profession if you're ready (Professions, below)."; break;
    case "spar": {
      text = "A day at the barracks: you can swap one Weapon Mastery.";
      if (band === "great") { buff("Sharp", "Once during this session, add 1d4 to an attack roll (from sparring)."); text += " You're Sharp: +1d4 to one attack roll next session."; }
      break;
    }
    case "learn": {
      const what = opts.text!.trim().slice(0, 40);
      const learning = { ...(d.learning ?? {}) };
      learning[what] = (learning[what] ?? 0) + 1;
      if (learning[what] >= 10) { delete learning[what]; text = `Ten days of study: you're now proficient with ${what}. (Add it to your sheet's notes.)`; }
      else text = `A day studying ${what} (${learning[what]} of 10 days).`;
      d.learning = learning;
      break;
    }
    case "work": {
      const pay = { setback: 0, failure: 2 * L, success: 5 * L, great: 10 * L }[band!];
      char.money += pay;
      coin += pay;
      text = band === "setback" ? "A bad day: no pay, and the GM can add a complication." : `A day's work: ${money(pay)}.`;
      break;
    }
    case "reputation": {
      const marks = band === "great" ? 2 : band === "success" ? 1 : 0;
      d.reputation = { ...(d.reputation ?? {}), [opts.faction!]: (d.reputation?.[opts.faction!] ?? 0) + marks };
      d.repWorked = { ...(d.repWorked ?? {}), [opts.faction!]: (d.spent ?? 0) };
      text = band === "setback" ? `The errand goes badly: no marks, and ${opts.faction}'s quest-givers are cool to you until your next session ends.`
        : marks ? `${marks} reputation mark${marks > 1 ? "s" : ""} with ${opts.faction}.` : `No marks with ${opts.faction} this time.`;
      break;
    }
    case "auction": {
      const pct = { setback: 0, failure: 0.4, success: 0.6, great: 0.9 }[band!];
      if (!pct) { text = "Nothing sells: the items come back, and the deposit is lost."; break; }
      let total = 0;
      const sold: string[] = [];
      for (const uid of opts.items!) {
        const it = char.inventory.find((i) => i.uid === uid)!;
        const value = it.loot?.value ?? 0;
        const got = Math.max(1, Math.round(value * pct)) * (it.loot ? 1 : it.qty);
        total += got;
        sold.push(it.name);
        char.inventory = char.inventory.filter((i) => i.uid !== uid);
      }
      char.money += total;
      coin += total;
      text = `Sold ${sold.join(", ")} for ${money(total)} (${Math.round(pct * 100)}% of the price).`;
      break;
    }
    case "gamble": {
      const stake = Math.trunc(opts.stake!);
      const win = { setback: -stake, failure: -Math.floor(stake / 2), success: Math.floor(stake / 2), great: 2 * stake }[band!];
      char.money += win;
      coin += win;
      text = win >= 0 ? `You win ${money(win)} on a ${money(stake)} stake.` : `You lose ${money(-win)} of a ${money(stake)} stake.`;
      break;
    }
    case "arena": {
      if (band === "setback") { buff("Bruised", "One fewer Hit Die until your next long rest (carried out of the arena)."); char.state.hitDiceSpent = Math.min(char.level, char.state.hitDiceSpent + 1); text = "You're carried out of the arena: Bruised (one fewer Hit Die until your next long rest)."; }
      else if (band === "failure") text = "You lose the bout.";
      else {
        const prize = band === "great" ? 30 * L : 15 * L;
        char.money += prize;
        coin += prize;
        text = `You win the bout: ${money(prize)}.`;
        if (band === "great") { d.reputation = { ...(d.reputation ?? {}), "Steamwheedle Cartel": (d.reputation?.["Steamwheedle Cartel"] ?? 0) + 1 }; text += " And 1 reputation mark with the Steamwheedle Cartel."; }
      }
      break;
    }
    case "carouse": {
      buff("Rested", "Once during this session, reroll one d20 test and use the new roll (a night at the inn).");
      if (band === "setback") {
        const n = Math.floor(rng() * 6);
        text = `Trouble: ${CAROUSING_TROUBLE[n]}`;
        const extra = n === 1 ? 5 * L : n === 3 ? 10 * L : 0;
        if (extra) { const paid = Math.min(extra, char.money); char.money -= paid; coin -= paid; }
      } else if (band === "failure") text = "A good night, nothing more.";
      else text = band === "great" ? "A new contact (the GM introduces them), and a rumor worth following." : "A new contact: a local who'll help you once (the GM introduces them).";
      text += " You're Rested.";
      break;
    }
    case "rumors": text = { setback: "A rumor told with great confidence (the GM knows whether it's true).", failure: "Nothing new.", success: "One true rumor or lead (the GM tells you).", great: "A solid lead: a map, a name or a meeting place (the GM hands it over)." }[band!]; break;
    case "research": {
      const q = opts.text?.trim() ? ` "${opts.text.trim().slice(0, 120)}"` : "";
      text = { setback: `A wrong answer${q}, from a convincing old book (the GM tells you).`, failure: `No answer${q} yet. You can try again.`, success: `The answer${q}, as far as the books know it (the GM tells you).`, great: `The answer${q} and a useful detail: advantage on one later check about it.` }[band!];
      break;
    }
    case "recover": {
      char.state.hitDiceSpent = 0;
      const ended = opts.condition && char.state.conditions.includes(opts.condition) ? opts.condition : undefined;
      if (ended) char.state.conditions = char.state.conditions.filter((x) => x !== ended);
      char.state.buffs = char.state.buffs.filter((b) => b.name !== "Bruised");
      buff("Rested", "Once during this session, reroll one d20 test and use the new roll (a night at the inn).");
      text = `Two quiet days: all your Hit Dice back${ended ? `, and ${ended} ends` : ""}. You're Rested.`;
      break;
    }
    case "commune": {
      text = { setback: "An ominous sign: something bad is coming (the GM says no more).", failure: "Silence.", success: "The GM answers one yes-or-no question about the next few days.", great: "The GM answers one yes-or-no question, and you're Blessed: +1d4 to a saving throw next session." }[band!];
      if (band === "great") buff("Blessed", "Once during this session, add 1d4 to a saving throw (from communing).");
      break;
    }
    case "pet": {
      const t = PET_TRICKS.find((x) => x.id === opts.trick)!;
      if (band === "setback") { buff("Unhappy pet", "Your pet sulks: −2 to its damage this session."); text = "Your pet sulks: it's Unhappy (−2 damage) next session."; }
      else if (band === "failure") text = `No progress on ${t.name}.`;
      else { d.petTricks = [...(d.petTricks ?? []), t.id]; text = `Your pet learns ${t.name}: ${t.text}`; }
      break;
    }
    case "binding": {
      char.state.soulShards = Math.max(0, (char.state.soulShards ?? 0) - 1);
      text = band === "setback" ? "The demon breaks the circle! The GM runs the fight; win it and the demon is bound." : band === "failure" ? "The ritual fails and the shard is spent. You can try again." : "The demon is bound and answers your summons.";
      break;
    }
    case "bounty": text = `You take a Wanted poster${opts.text?.trim() ? `: ${opts.text.trim().slice(0, 80)}` : ""}. The GM sets up the fight for a later session.`; break;
    case "inn": buff("Rested", "Once during this session, reroll one d20 test and use the new roll (a night at the inn)."); text = "A night at the inn: you're Rested."; break;
  }

  d.days -= a.days;
  d.spent = (d.spent ?? 0) + a.days;
  const entry: DowntimeEntry = { at: Date.now(), activity: a.name, days: a.days, text, ...(roll && band ? { roll: { total: roll.total, nat: roll.nat, dc, band } } : {}), ...(coin ? { coin } : {}) };
  d.log = [...d.log, entry].slice(-60);
  char.downtime = d;
  const rolled = entry.roll ? ` (${roll!.total} vs DC ${dc}: ${BAND_NAMES[band!]})` : "";
  return { character: char, entry, message: `${char.name}, downtime: ${a.name}${rolled}. ${text}` };
}
