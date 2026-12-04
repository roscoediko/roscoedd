// Prints a planned campaign's NPCs as JSON (id, name, look), for the portrait painter.
import { PLANS } from "../../app/rules/src/index.ts";
const p = PLANS.find((x) => x.id === (process.argv[2] ?? "defias-brotherhood"))!;
console.log(JSON.stringify(p.chapters.flatMap((c) => c.npcs.map((n) => ({ id: n.id, name: n.name, look: n.look })))));
