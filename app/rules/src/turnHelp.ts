// "What can I do?": on a hero's turn, what's still open to them. Each ability is tried against the real rules (a dry
// run that changes nothing), so the list always matches what the buttons will allow.

import { slotOf, useAbility } from "./actions";
import { derive } from "./derive";
import { raceSpeed } from "./vtt";
import { mountedSpeed } from "./travel";
import type { Character, GameData } from "./types";

export interface TurnOption { id: string; name: string; cost: string; attack?: boolean }
export interface TurnOptions { action: TurnOption[]; bonus: TurnOption[]; reaction: TurnOption[]; /** Added to a weapon hit (Heroic Strike, Hamstring). */ rider: TurnOption[]; /** Part of your move, stances and the like. */ free: TurnOption[]; speed: number; used: { action: boolean; bonus: boolean; reaction: boolean } }

export function turnOptions(c: Character, data: GameData): TurnOptions {
  const sheet = derive(c, data);
  const used = c.state.economy ?? { action: false, bonus: false, reaction: false };
  const out: TurnOptions = { action: [], bonus: [], reaction: [], rider: [], free: [], speed: mountedSpeed(c) ?? raceSpeed(data.races.find((r) => r.id === c.race)?.speed), used };
  if (!used.action) for (const a of sheet.attacks) out.action.push({ id: `attack:${a.name}`, name: `Attack: ${a.name}`, cost: `${a.bonus >= 0 ? "+" : ""}${a.bonus} to hit, ${a.damage}`, attack: true });
  for (const k of sheet.abilities) {
    const kind = (k.ability.meta ?? [])[0] ?? "";
    // Strikes, Shots, Stings, Builders, Openers and Finishers are attacks (your action); Riders are added to a hit.
    // Spells with no action at all are rituals for outside a fight (Conjure, Teleport, Resurrection): not offered.
    if (!k.ability.action && /^(Arcane|Holy|Nature|Shadow|Fire|Frost)$/i.test(kind)) continue;
    const slot = slotOf(k.ability.action) ?? (/^(Strike|Shot|Sting|Builder|Opener|Finisher)/i.test(kind) || k.attack || k.spellAttack ? "action" : null);
    if (slot && used[slot]) continue;
    if (/^Rider/i.test(kind) && used.action) continue;
    // Only what the rules would let them do right now (cost, cooldown, uses left, Stealth, a Seal...).
    if (useAbility(c, data, k.ability.id, { hit: true }).error) continue;
    const cost = [k.cost ? `${k.cost} ${sheet.resource.name}` : "", k.dice ?? ""].filter(Boolean).join(" · ");
    out[slot ?? (/^Rider/i.test(kind) ? "rider" : "free")].push({ id: k.ability.id, name: k.ability.name, cost });
  }
  return out;
}
