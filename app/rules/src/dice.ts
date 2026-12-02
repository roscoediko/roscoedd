// Dice notation: "2d8", "3d6 + 4", "1d20+5", "4 + 3".

export interface Roll {
  expr: string;
  rolls: number[];
  modifier: number;
  total: number;
}

export function roll(expr: string, rng: () => number = Math.random): Roll {
  const clean = expr.replace(/\s+/g, "");
  const rolls: number[] = [];
  let modifier = 0;
  let total = 0;
  const terms = clean.match(/[+-]?[^+-]+/g) ?? [];
  for (const term of terms) {
    const sign = term.startsWith("-") ? -1 : 1;
    const body = term.replace(/^[+-]/, "");
    const m = body.match(/^(\d*)d(\d+)$/i);
    if (m) {
      const n = Number(m[1] || 1);
      const sides = Number(m[2]);
      for (let i = 0; i < n; i++) {
        const r = 1 + Math.floor(rng() * sides);
        rolls.push(sign * r);
        total += sign * r;
      }
    } else if (/^\d+$/.test(body)) {
      modifier += sign * Number(body);
      total += sign * Number(body);
    } else {
      throw new Error(`Can't read dice expression "${expr}"`);
    }
  }
  return { expr, rolls, modifier, total };
}

export function average(expr: string): number {
  let total = 0;
  for (const term of expr.replace(/\s+/g, "").match(/[+-]?[^+-]+/g) ?? []) {
    const sign = term.startsWith("-") ? -1 : 1;
    const body = term.replace(/^[+-]/, "");
    const m = body.match(/^(\d*)d(\d+)$/i);
    total += sign * (m ? Number(m[1] || 1) * (Number(m[2]) + 1) / 2 : Number(body));
  }
  return total;
}
