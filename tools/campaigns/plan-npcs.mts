// Prints a planned campaign's NPCs as JSON (id, name, look), for the portrait painter.
import { DEFIAS } from "../../app/rules/src/index.ts";
const plans: Record<string, typeof DEFIAS> = { [DEFIAS.id]: DEFIAS };
const p = plans[process.argv[2] ?? DEFIAS.id];
console.log(JSON.stringify(p.chapters.flatMap((c) => c.npcs.map((n) => ({ id: n.id, name: n.name, look: n.look })))));
