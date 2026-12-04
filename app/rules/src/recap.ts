// The session recap: the table log turned into a short "Previously on…" the DM can edit and show at the start of
// the next session. It picks out what matters (chapters, places, people, fights, quests, treasure, levels, close
// calls) and leaves out the dice.

export interface RecapLine { at: number; from: string; text: string }

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const uniq = (xs: string[]) => [...new Set(xs)];
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

/** What happened, sorted out of the log (also used by the tests). */
export function recapFacts(lines: RecapLine[], heroes?: string[]) {
  const f = {
    chapters: [] as string[], places: [] as string[], people: [] as string[], documents: [] as string[],
    fights: [] as { name?: string; foes: string }[], newQuests: [] as string[], questsDone: [] as string[],
    treasure: [] as string[], levels: [] as string[], fell: new Map<string, number>(), died: [] as string[], rests: 0,
  };
  let fight: string | undefined, closing: string | undefined;
  const isHero = (n: string) => !heroes || heroes.includes(n);
  for (const { text } of lines) {
    let m: RegExpMatchArray | null;
    if ((m = text.match(/^(.+) begins\.$/))) f.chapters.push(m[1]);
    else if ((m = text.match(/^Everyone moves to (.+)\.$/))) f.places.push(m[1]);
    else if ((m = text.match(/^The party is talking to (.+)\.$/))) f.people.push(m[1]);
    else if ((m = text.match(/ shows a handout to .+?: (.+)\.$/))) f.documents.push(m[1]);
    else if ((m = text.match(/ starts "(.+)"\.$/))) fight = m[1];
    else if (/ ends the fight\.$/.test(text)) { closing = fight; fight = undefined; } // the defeats line follows straight after
    else if ((m = text.match(/^The party defeats (.+)\.$/))) { f.fights.push({ name: closing ?? fight, foes: m[1] }); closing = fight = undefined; }
    else if ((m = text.match(/^\d+ new quests are on the board: (.+)\.$/))) f.newQuests.push(...m[1].split(", "));
    else if ((m = text.match(/^A new quest is on the board: (.+?)(?: \(from .+\))?\.$/))) f.newQuests.push(m[1]);
    else if ((m = text.match(/^(.+?) completes (.+?)! Reward/))) f.questsDone.push(`${m[1]} completed ${m[2]}`);
    else if ((m = text.match(/^Loot: (.+?) gets (.+)\.$/))) f.treasure.push(`${m[1]} got ${m[2]}`);
    else if ((m = text.match(/^Need\/Greed for (.+?): .*\. (.+?) wins it!$/))) f.treasure.push(`${m[2]} won ${m[1]} on a roll`);
    else if ((m = text.match(/^(.+?) reached level (\d+)!/))) f.levels.push(`${m[1]} reached level ${m[2]}`);
    else if ((m = text.match(/^(.+?) rolls \d+ on a death save and dies\.$/))) f.died.push(m[1]);
    else if (((m = text.match(/^(.+?) drops to 0 HP\b/)) || (m = text.match(/^(.+?) takes \d+ .*and drops to 0 HP/))) && isHero(m[1])) f.fell.set(m[1], (f.fell.get(m[1]) ?? 0) + 1);
    else if (/the party takes a long rest/.test(text)) f.rests++;
  }
  return f;
}

/** A first draft of the recap, in plain sentences the DM can edit. */
export function buildRecap(lines: RecapLine[], opts: { campaign?: string; heroes?: string[] } = {}): string {
  const f = recapFacts(lines, opts.heroes);
  const out: string[] = [`Previously${opts.campaign ? ` on ${opts.campaign}` : ""}…`];
  const story: string[] = [];
  if (f.chapters.length) story.push(`${list(uniq(f.chapters))} began.`);
  if (f.places.length) story.push(`The party travelled to ${list(uniq(f.places))}.`);
  if (f.people.length) story.push(`They spoke with ${list(uniq(f.people))}.`);
  if (f.documents.length) story.push(`They found ${list(uniq(f.documents).map((d) => `“${d}”`))}.`);
  if (story.length) out.push(story.join(" "));
  if (f.fights.length) out.push(`Battles: ${f.fights.map((x) => (x.name ? `${x.name} (${x.foes})` : x.foes)).join("; ")}.`);
  const quests: string[] = [];
  if (f.questsDone.length) quests.push(`${list(f.questsDone)}.`);
  const open = uniq(f.newQuests).filter((q) => !f.questsDone.some((d) => d.endsWith(` ${q}`)));
  if (open.length) quests.push(`New on the board: ${list(open)}.`);
  if (quests.length) out.push(`Quests: ${quests.join(" ")}`);
  if (f.treasure.length) out.push(`Treasure: ${f.treasure.join("; ")}.`);
  const marks: string[] = [...f.levels.map((l) => `${l}.`)];
  for (const [who, n] of f.fell) if (!f.died.includes(who)) marks.push(`${who} fell to 0 HP ${times(n)} and lived to tell of it.`);
  for (const who of uniq(f.died)) marks.push(`${who} died.`);
  if (f.rests) marks.push(`The party made camp ${times(f.rests)}.`);
  if (marks.length) out.push(marks.join(" "));
  if (out.length === 1) out.push("A quiet session: nothing of note made it into the table log.");
  return out.join("\n\n");
}
