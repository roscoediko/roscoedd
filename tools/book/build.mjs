// Builds the Heroes of Azeroth rulebook: chapters/*.md -> one styled HTML book -> PDF (Chromium print).
//
//   cd tools/book && npm install && npm run build            -> dist/heroes-of-azeroth.pdf (+ .html)
//   node build.mjs --print                                     -> white pages, for home printers
//
// Two passes: the first PDF is read back (with pypdf) to find the page each heading landed on, and the second
// fills those page numbers into the table of contents.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const CH = join(ROOT, "chapters");
const DIST = join(HERE, "dist");
const PRINT = process.argv.includes("--print");
const require = createRequire(import.meta.url);

const CLASSES = ["warrior", "paladin", "hunter", "rogue", "priest", "shaman", "mage", "warlock", "druid"];
/** The book in order: [file, running header]. */
const PARTS = [
  ["01-introduction.md", "Introduction"],
  ["02-core-rules.md", "Core Rules"],
  ["03-races.md", "Races"],
  ["04-classes/00-overview.md", "Classes"],
  ...CLASSES.map((c) => [`04-classes/${c}.md`, `Classes · ${c[0].toUpperCase()}${c.slice(1)}`]),
  ["05-backgrounds-professions.md", "Backgrounds & Professions"],
  ["06-equipment.md", "Equipment"],
  ["07-ability-index.md", "Ability Index"],
  ["08-the-world.md", "The World of Azeroth"],
  ["09-bestiary.md", "Bestiary"],
  ["10-monsters.md", "Monsters of Azeroth"],
];

const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ------------------------------------------------------------------ Markdown -> HTML, chapter by chapter

/** Chapter 10's member tables become monster cards that read well in two columns. */
function monsterCards(md) {
  const start = md.indexOf("## The Families");
  if (start < 0) return md;
  const head = md.slice(0, start), body = md.slice(start);
  return head + body.split(/\n(?=### )/).map((block) => {
    const word = /^### Elementals/.test(block) ? "Element" : "Tribe";
    return block.replace(/\| Monster \| Role \| Levels \| Type \| Where \| Abilities \|\n\|[-|]+\|\n((?:\|.*\|\n?)+)/g, (_m, rows) => {
    const cards = rows.trim().split("\n").map((r) => {
      const c = r.split(/(?<!\\)\|/).slice(1, -1).map((x) => x.trim());
      const [name, role, levels, type, where, abilities] = c;
      const nm = name.replace(/\{V\}/g, `<em>${word}</em>`);
      return `<div class="monster"><div class="m-head"><span class="m-name">${nm}</span><span class="m-role">${role}</span></div>` +
        `<div class="m-meta">Levels ${levels} · ${type}${where ? ` · ${where}` : ""}</div><div class="m-body">${marked.parseInline(abilities)}</div></div>`;
    });
    return `\n<div class="monsters">\n${cards.join("\n")}\n</div>\n\n`;
  });
  }).join("\n");
}

function renderPart(file, index) {
  let md = readFileSync(join(CH, file), "utf8");
  md = md.replace(/<!--[\s\S]*?-->/g, ""); // maintainer notes
  if (file.startsWith("10-")) md = monsterCards(md);
  const prefix = `p${index}`;
  const toc = [];
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const id = depth === 1 ? prefix : `${prefix}-${slug(text)}`;
    if (depth <= 2) toc.push({ depth, text: text.replace(/<[^>]+>/g, ""), id });
    // An invisible marker lets the second pass find which page this heading landed on.
    const mark = depth <= 2 ? `<span class="mk">§${id}§</span>` : "";
    return `<h${depth} id="${id}">${mark}${text}</h${depth}>\n`;
  };
  renderer.link = function ({ href, tokens }) {
    const text = this.parser.parseInline(tokens);
    const m = href.match(/([\w/-]+\.md)(#.*)?$/);
    if (m) {
      const target = PARTS.findIndex(([f]) => f.endsWith(m[1].replace(/^.*chapters\//, "")));
      if (target >= 0) return `<a href="#p${target}">${text}</a>`;
    }
    return `<a href="${href}">${text}</a>`;
  };
  let html = marked.parse(md, { renderer, gfm: true });
  // Wide tables (five or more columns, or very long cells) span both columns.
  html = html.replace(/<table>([\s\S]*?)<\/table>/g, (t, inner) => {
    const cols = ((inner.match(/<thead>[\s\S]*?<\/thead>/)?.[0] ?? "").match(/<th[ >]/g) ?? []).length;
    const longest = Math.max(0, ...[...inner.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1].replace(/<[^>]+>/g, "").length));
    const empty = /<thead>\s*<tr>\s*(<th[^>]*><\/th>\s*)+<\/tr>\s*<\/thead>/.test(inner);
    const wide = cols >= 5 || (cols >= 4 && longest > 70);
    return `<table class="${wide ? "wide" : ""}${empty ? " kv" : ""}">${inner}</table>`;
  });
  // The opening italic quote is the chapter's epigraph; other quotes are sidebars.
  let first = true;
  html = html.replace(/<blockquote>([\s\S]*?)<\/blockquote>/g, (_b, inner) => {
    const epi = first && /^\s*<p><em>[\s\S]*<\/em><\/p>\s*$/.test(inner);
    first = false;
    return `<aside class="${epi ? "epigraph" : "sidebar"}">${inner}</aside>`;
  });
  return { html, toc };
}

// ------------------------------------------------------------------ the book

function bookHtml(pages = {}) {
  const parts = PARTS.map(([file, header], i) => ({ ...renderPart(file, i), header, file, i }));
  const tocRows = parts.flatMap((p) => p.toc
    .filter((t) => t.depth === 1 || (!p.file.startsWith("04-classes/") || p.file.endsWith("00-overview.md") ? t.depth === 2 && !p.file.startsWith("07-") : false))
    .map((t) => {
      const isClass = p.file.startsWith("04-classes/") && !p.file.endsWith("00-overview.md");
      const cls = t.depth === 1 && !isClass ? "toc-ch" : isClass ? "toc-class" : "toc-sec";
      return `<li class="${cls}"><a href="#${t.id}"><span class="t">${esc(t.text)}</span><span class="dots"></span><span class="n">${pages[t.id] ?? "00"}</span></a></li>`;
    })).join("\n");
  const font = (f) => `file://${join(HERE, "node_modules/@fontsource", f)}`;
  const pageRules = parts.map((p) => `@page part${p.i} { @top-right { content: "${p.header}"; } }`).join("\n");
  const today = new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Heroes of Azeroth</title>
<style>
@font-face { font-family: "Garamond"; src: url("${font("eb-garamond/files/eb-garamond-latin-400-normal.woff2")}"); font-weight: 400; }
@font-face { font-family: "Garamond"; src: url("${font("eb-garamond/files/eb-garamond-latin-400-italic.woff2")}"); font-weight: 400; font-style: italic; }
@font-face { font-family: "Garamond"; src: url("${font("eb-garamond/files/eb-garamond-latin-600-normal.woff2")}"); font-weight: 600; }
@font-face { font-family: "Garamond"; src: url("${font("eb-garamond/files/eb-garamond-latin-700-normal.woff2")}"); font-weight: 700; }
@font-face { font-family: "Garamond"; src: url("${font("eb-garamond/files/eb-garamond-latin-700-italic.woff2")}"); font-weight: 700; font-style: italic; }
@font-face { font-family: "Cinzel"; src: url("${font("cinzel/files/cinzel-latin-600-normal.woff2")}"); font-weight: 600; }
@font-face { font-family: "Cinzel"; src: url("${font("cinzel/files/cinzel-latin-700-normal.woff2")}"); font-weight: 700; }
@font-face { font-family: "Cinzel"; src: url("${font("cinzel/files/cinzel-latin-900-normal.woff2")}"); font-weight: 900; }
${readFileSync(join(HERE, "book.css"), "utf8").replaceAll("/*PAPER*/", PRINT ? "#ffffff" : "#fbf5e6")}
${pageRules}
</style></head><body>
<section class="cover">
  <div class="cover-frame">
    <div class="cover-top">A Classic-era Warcraft roleplaying game</div>
    <h1 class="cover-title">Heroes<br><span>of</span><br>Azeroth</h1>
    <div class="cover-rule"></div>
    <div class="cover-sub">The fifth edition (2024) rules, rebuilt for the races, classes, talents, professions and monsters of Azeroth before the Burning Crusade</div>
    <div class="cover-bottom">Levels 1–20 · Nine classes · Eight races · Thirty-three monster families</div>
  </div>
</section>
<section class="front">
  <h2 class="front-h">Heroes of Azeroth</h2>
  <p>Draft edition, ${today}.</p>
  <p>This book contains the full rules: the core changes to 5.5E, the eight races, the nine classes and their talent trees, backgrounds and professions, equipment and gear, an index of every ability, the world of Azeroth, and the bestiary with its monster families and encounter builder.</p>
  <p>The numbers in this book were tested with a combat simulator that plays out thousands of fights at every level, for every class and party. A companion app for the table, with character sheets, combat tracking, loot, professions and an encounter generator, is built from the same rules.</p>
  <h3>Legal</h3>
  <p class="small">This is an unofficial, non-commercial fan work. It is not affiliated with, endorsed by or sponsored by Blizzard Entertainment or Wizards of the Coast. <em>World of Warcraft</em> and <em>Warcraft</em> are trademarks of Blizzard Entertainment, Inc. All rules text here is original or adapted from the SRD. No text or art is copied from Blizzard products.</p>
  <p class="small">This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.</p>
</section>
<section class="toc">
  <h2 class="front-h">Contents</h2>
  <ol class="toc-list">${tocRows}</ol>
</section>
${parts.map((p) => `<section class="part${p.file.startsWith("04-classes/") && !p.file.endsWith("00-overview.md") ? " class-part" : ""}" style="page: part${p.i}" id="part-${p.i}">${p.html}</section>`).join("\n")}
</body></html>`;
}

// ------------------------------------------------------------------ print

async function printPdf(html, out) {
  const { chromium } = require(require.resolve("playwright", { paths: [process.cwd(), HERE, "/opt/node22/lib/node_modules", "/usr/local/lib/node_modules", "/usr/lib/node_modules"] }));
  const htmlPath = out.replace(/\.pdf$/, ".html");
  writeFileSync(htmlPath, html);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`file://${htmlPath}`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
  await browser.close();
}

function headingPages(pdf) {
  const py = `
import json, re, sys
from pypdf import PdfReader
r = PdfReader(sys.argv[1])
found = {}
for i, p in enumerate(r.pages):
    for m in re.finditer(r"§(p[\\w-]+?)§", re.sub(r"\\s+", "", p.extract_text() or "")):
        found.setdefault(m.group(1), i + 1)
print(json.dumps({"pages": len(r.pages), "found": found}))`;
  return JSON.parse(execFileSync("python3", ["-c", py, pdf], { encoding: "utf8", maxBuffer: 1 << 26 }));
}

mkdirSync(DIST, { recursive: true });
const out = join(DIST, PRINT ? "heroes-of-azeroth-print.pdf" : "heroes-of-azeroth.pdf");
console.log("pass 1…");
await printPdf(bookHtml(), out);
const first = headingPages(out);
console.log(`pass 1: ${first.pages} pages, ${Object.keys(first.found).length} headings located`);
console.log("pass 2…");
await printPdf(bookHtml(first.found), out);
const second = headingPages(out);
const moved = Object.entries(second.found).filter(([k, v]) => first.found[k] !== v);
console.log(`pass 2: ${second.pages} pages${moved.length ? `, ${moved.length} headings moved (rerun)` : ", contents page numbers verified"}`);
if (!existsSync(out)) process.exit(1);
console.log(out);
