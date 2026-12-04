// Weather over the map: rain, storms with lightning, snow, mist, ash, embers, leaves, sand, fel motes, spores.
// A canvas over the board in screen space, so it looks the same at any zoom. Nobody can click it.

import { useEffect, useRef } from "react";
import type { Weather } from "@azeroth/rules";

interface P { x: number; y: number; vx: number; vy: number; s: number; a: number; r: number; vr: number; c: string }

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/** How each kind looks: how many per 100×100 px, where they start, and how they move. */
const KINDS: Record<string, { per: number; make: (w: number, h: number, fresh: boolean) => P; tint?: string }> = {
  rain: { per: 0.9, make: (w, h, f) => ({ x: rnd(-50, w), y: f ? rnd(-h, h) : rnd(-60, -10), vx: 2.2, vy: rnd(14, 19), s: rnd(10, 18), a: rnd(0.25, 0.5), r: 0, vr: 0, c: "180,200,230" }), tint: "rgba(20,30,50,.18)" },
  storm: { per: 1.6, make: (w, h, f) => ({ x: rnd(-120, w), y: f ? rnd(-h, h) : rnd(-60, -10), vx: 5, vy: rnd(18, 24), s: rnd(14, 22), a: rnd(0.3, 0.55), r: 0, vr: 0, c: "190,205,235" }), tint: "rgba(10,15,30,.32)" },
  snow: { per: 0.6, make: (w, h, f) => ({ x: rnd(0, w), y: f ? rnd(0, h) : -5, vx: rnd(-0.4, 0.4), vy: rnd(0.6, 1.4), s: rnd(1.5, 3.5), a: rnd(0.6, 0.95), r: rnd(0, 6), vr: rnd(0.01, 0.03), c: "255,255,255" }), tint: "rgba(200,220,255,.08)" },
  blizzard: { per: 1.6, make: (w, h, f) => ({ x: f ? rnd(0, w) : rnd(-80, 0), y: rnd(0, h), vx: rnd(5, 9), vy: rnd(1, 2.5), s: rnd(1.5, 3.5), a: rnd(0.6, 0.95), r: 0, vr: 0, c: "255,255,255" }), tint: "rgba(220,235,255,.22)" },
  fog: { per: 0.012, make: (w, h) => ({ x: rnd(-200, w), y: rnd(0, h), vx: rnd(0.15, 0.4), vy: rnd(-0.05, 0.05), s: rnd(160, 320), a: rnd(0.08, 0.16), r: 0, vr: 0, c: "210,215,220" }), tint: "rgba(200,205,210,.12)" },
  ash: { per: 0.5, make: (w, h, f) => ({ x: rnd(0, w), y: f ? rnd(0, h) : -5, vx: rnd(-0.3, 0.6), vy: rnd(0.4, 1), s: rnd(1.5, 3), a: rnd(0.5, 0.85), r: rnd(0, 6), vr: rnd(0.01, 0.03), c: pick(["120,115,110", "80,78,75", "160,150,140"]) }), tint: "rgba(60,40,30,.15)" },
  embers: { per: 0.25, make: (w, h, f) => ({ x: rnd(0, w), y: f ? rnd(0, h) : h + 5, vx: rnd(-0.4, 0.4), vy: rnd(-1.6, -0.6), s: rnd(1.2, 2.8), a: rnd(0.6, 1), r: rnd(0, 6), vr: rnd(0.03, 0.08), c: pick(["255,140,40", "255,90,20", "255,200,90"]) }) },
  leaves: { per: 0.06, make: (w, h, f) => ({ x: rnd(-40, w), y: f ? rnd(0, h) : -10, vx: rnd(0.6, 1.6), vy: rnd(0.6, 1.3), s: rnd(5, 9), a: rnd(0.75, 0.95), r: rnd(0, 6), vr: rnd(0.02, 0.06), c: pick(["196,98,32", "168,64,26", "214,160,48", "140,110,40"]) }) },
  sand: { per: 1.2, make: (w, h, f) => ({ x: f ? rnd(0, w) : rnd(-100, 0), y: rnd(0, h), vx: rnd(9, 15), vy: rnd(-0.5, 1), s: rnd(4, 12), a: rnd(0.25, 0.5), r: 0, vr: 0, c: "214,180,120" }), tint: "rgba(190,150,90,.22)" },
  fel: { per: 0.2, make: (w, h, f) => ({ x: rnd(0, w), y: f ? rnd(0, h) : h + 5, vx: rnd(-0.3, 0.3), vy: rnd(-0.9, -0.3), s: rnd(1.5, 3.5), a: rnd(0.5, 0.95), r: rnd(0, 6), vr: rnd(0.02, 0.05), c: pick(["120,255,60", "70,220,40", "180,255,120"]) }), tint: "rgba(40,90,10,.10)" },
  spores: { per: 0.15, make: (w, h, f) => ({ x: rnd(0, w), y: f ? rnd(0, h) : h + 5, vx: rnd(-0.3, 0.3), vy: rnd(-0.5, -0.15), s: rnd(1.5, 3), a: rnd(0.4, 0.8), r: rnd(0, 6), vr: rnd(0.01, 0.03), c: pick(["190,230,160", "200,160,230", "160,220,220"]) }) },
};

export function WeatherLayer({ weather }: { weather?: Weather }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cv = canvas.current;
    const kind = weather && KINDS[weather.kind];
    if (!cv || !kind) return;
    const g = cv.getContext("2d");
    if (!g) return;
    const calm = matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, ps: P[] = [];
    const want = () => Math.round(((w * h) / 10000) * kind.per * [0, 0.5, 1, 1.8][weather!.intensity] * (calm ? 0.4 : 1));
    const size = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = r.width; h = r.height;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(1500, want());
      ps = ps.slice(0, n);
      while (ps.length < n) ps.push(kind.make(w, h, true));
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    let raf = 0, last = performance.now(), nextBolt = performance.now() + rnd(4000, 12000);
    const k = weather!.kind;
    const frame = (now: number) => {
      const dt = Math.min(3, (now - last) / 16.7);
      last = now;
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        if (p.y > h + 30 || p.y < -80 || p.x > w + 220 || p.x < -340) { ps[i] = kind.make(w, h, false); continue; }
        g.globalAlpha = p.a;
        if (k === "rain" || k === "storm") {
          g.strokeStyle = `rgb(${p.c})`; g.lineWidth = 1.1;
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * (p.s / p.vy), p.y - p.s); g.stroke();
        } else if (k === "sand") {
          g.strokeStyle = `rgb(${p.c})`; g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.s, p.y - p.vy); g.stroke();
        } else if (k === "fog") {
          const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s);
          grad.addColorStop(0, `rgba(${p.c},1)`); grad.addColorStop(1, `rgba(${p.c},0)`);
          g.fillStyle = grad; g.beginPath(); g.arc(p.x, p.y, p.s, 0, Math.PI * 2); g.fill();
        } else if (k === "leaves") {
          g.save(); g.translate(p.x + Math.sin(p.r) * 6, p.y); g.rotate(p.r);
          g.fillStyle = `rgb(${p.c})`; g.beginPath(); g.ellipse(0, 0, p.s, p.s * 0.45, 0, 0, Math.PI * 2); g.fill(); g.restore();
        } else {
          // Dots: snow and ash sway; embers, fel motes and spores glow and flicker.
          const glow = k === "embers" || k === "fel";
          if (glow) g.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(p.r * 3));
          g.fillStyle = `rgb(${p.c})`;
          if (glow) { g.shadowColor = `rgb(${p.c})`; g.shadowBlur = 6; }
          g.beginPath(); g.arc(p.x + Math.sin(p.r) * 2, p.y, p.s, 0, Math.PI * 2); g.fill();
          if (glow) g.shadowBlur = 0;
        }
      }
      g.globalAlpha = 1;
      // Lightning: a white flash now and then.
      if (weather!.lightning && now > nextBolt && flash.current) {
        flash.current.animate([{ opacity: 0 }, { opacity: 0.75 }, { opacity: 0.1 }, { opacity: 0.55 }, { opacity: 0 }], { duration: 700, easing: "ease-out" });
        nextBolt = now + rnd(5000, 15000) / weather!.intensity;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [weather?.kind, weather?.intensity, weather?.lightning]);
  if (!weather || !KINDS[weather.kind]) return null;
  return (
    <div className={`weather weather-${weather.kind}`} aria-hidden="true" style={{ background: KINDS[weather.kind].tint }}>
      <canvas ref={canvas} />
      {weather.lightning && <div ref={flash} className="lightning" />}
    </div>
  );
}
