// The rulebook, for reading in the app and as an ebook. Rendered from the same chapters/*.md the printed book uses,
// so the three never disagree. Players get the player's chapters; the DM (and players the DM flags) also get the
// DM's chapters (the Bestiary, the Monsters and the campaign guides).

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { deflateRawSync, crc32 } from "node:zlib";
import { marked } from "marked";

export interface BookSection { id: string; depth: number; title: string }
export interface BookPart {
  /** "p0", "p1", ...: stable while the chapter list doesn't change; headings inside are "p3-some-heading". */
  id: string;
  title: string;
  /** Short label for the contents list ("Classes · Mage"). */
  header: string;
  dmOnly: boolean;
  html: string;
  sections: BookSection[];
}
export interface Book { version: string; parts: BookPart[] }

const CLASSES = ["warrior", "paladin", "hunter", "rogue", "priest", "shaman", "mage", "warlock", "druid"];
/** The book in order: [file, header, DM only]. */
export const BOOK_PARTS: [string, string, boolean][] = [
  ["01-introduction.md", "Introduction", false],
  ["02-core-rules.md", "Core Rules", false],
  ["03-races.md", "Races", false],
  ["04-classes/00-overview.md", "Classes", false],
  ...CLASSES.map((c): [string, string, boolean] => [`04-classes/${c}.md`, `Classes · ${c[0].toUpperCase()}${c.slice(1)}`, false]),
  ["05-backgrounds-professions.md", "Backgrounds & Professions", false],
  ["06-equipment.md", "Equipment", false],
  ["07-ability-index.md", "Ability Index", false],
  ["08-the-world.md", "The World of Azeroth", false],
  ["09-bestiary.md", "Bestiary", true],
  ["10-monsters.md", "Monsters of Azeroth", true],
];

export const slug = (s: string) => s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const MIME: Record<string, string> = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

/** One chapter: headings get ids, links to other chapters point inside the book, pictures are carried inline. */
function renderPart(md: string, id: string, fileDir: string, links: Map<string, string>): { html: string; sections: BookSection[]; title: string } {
  md = md.replace(/<!--[\s\S]*?-->/g, ""); // maintainer notes
  const sections: BookSection[] = [];
  const used = new Set<string>();
  let title = "";
  const renderer = new marked.Renderer();
  renderer.heading = function ({ tokens, depth }) {
    const text = this.parser.parseInline(tokens);
    const plain = text.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
    let hid = depth === 1 ? id : `${id}-${slug(text)}`;
    for (let n = 2; used.has(hid); n++) hid = `${id}-${slug(text)}-${n}`;
    used.add(hid);
    if (depth === 1 && !title) title = plain;
    if (depth <= 3) sections.push({ id: hid, depth, title: plain });
    return `<h${depth} id="${hid}">${text}</h${depth}>\n`;
  };
  renderer.link = function ({ href, tokens }) {
    const text = this.parser.parseInline(tokens);
    const m = href.match(/([\w/.-]+\.md)(#.*)?$/);
    const target = m && links.get(m[1].replace(/^(\.\.\/)*(chapters\/)?/, ""));
    if (target) return `<a href="#${target}">${text}</a>`;
    return `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  };
  renderer.image = function ({ href, text }) {
    const file = resolve(fileDir, href);
    const type = MIME[extname(file).toLowerCase()];
    if (!type || !existsSync(file)) return "";
    return `<img src="data:${type};base64,${readFileSync(file).toString("base64")}" alt="${text.replace(/"/g, "&quot;")}" />`;
  };
  let html = marked.parse(md, { renderer, gfm: true, async: false }) as string;
  html = html.replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, "</table></div>");
  html = html.replace(/<blockquote>/g, '<aside class="sidebar">').replace(/<\/blockquote>/g, "</aside>");
  return { html, sections, title };
}

/** Renders the whole book (players' and DM's chapters), again whenever a chapter file changes. */
export function bookLoader(chaptersDir: string, campaignsDir?: string) {
  let cache: { key: string; book: Book } | null = null;
  const files = (): { path: string; header: string; dmOnly: boolean; link: string }[] => {
    const list = BOOK_PARTS.map(([f, header, dmOnly]) => ({ path: join(chaptersDir, f), header, dmOnly, link: f }));
    if (campaignsDir && existsSync(campaignsDir))
      for (const f of readdirSync(campaignsDir).filter((x) => x.endsWith(".md")).sort())
        list.push({ path: join(campaignsDir, f), header: "Campaign", dmOnly: true, link: `campaigns/${f}` });
    return list.filter((f) => existsSync(f.path));
  };
  return function load(): Book {
    const list = files();
    const key = list.map((f) => `${f.path}:${statSync(f.path).mtimeMs}`).join("|");
    if (cache?.key === key) return cache.book;
    const links = new Map(list.map((f, i) => [f.link, `p${i}`]));
    const hash = createHash("sha1");
    const parts = list.map((f, i) => {
      const md = readFileSync(f.path, "utf8");
      hash.update(md);
      const r = renderPart(md, `p${i}`, dirname(f.path), links);
      return { id: `p${i}`, title: r.title || f.header, header: f.header === "Campaign" ? r.title || f.header : f.header, dmOnly: f.dmOnly, html: r.html, sections: r.sections };
    });
    cache = { key, book: { version: hash.digest("hex").slice(0, 12), parts } };
    return cache.book;
  };
}

/** The book as one reader may see it. */
export function bookFor(book: Book, full: boolean): Book & { full: boolean } {
  const parts = full ? book.parts : book.parts.filter((p) => !p.dmOnly);
  return { version: `${book.version}${full ? "f" : "p"}`, full, parts };
}

// ------------------------------------------------------------------ ebook (EPUB 3)

const VOID = /<(br|hr|img|input|col|wbr)(\s[^>]*?)?\s*\/?>/g;
const xmlEsc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** marked's HTML, made into the XHTML an ebook needs. */
export function toXhtml(html: string): string {
  return html
    .replace(VOID, (_m, tag, attrs = "") => `<${tag}${attrs.replace(/\s+$/, "")} />`)
    .replace(/&nbsp;/g, "&#160;")
    .replace(/<input([^>]*?) disabled="?"?([^>]*?)\/>/g, '<input$1 disabled="disabled"$2/>')
    .replace(/ checked=""/g, ' checked="checked"');
}

/** A zip archive, as an EPUB needs it: the "mimetype" entry first and stored, the rest deflated. */
export function zip(entries: { name: string; data: Buffer; store?: boolean }[]): Buffer {
  const chunks: Buffer[] = [], central: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8");
    const body = e.store ? e.data : deflateRawSync(e.data);
    const crc = crc32(e.data) >>> 0;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(e.store ? 0 : 8, 8);
    head.writeUInt32LE(0, 10); head.writeUInt32LE(crc, 14); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(e.data.length, 22);
    head.writeUInt16LE(name.length, 26); head.writeUInt16LE(0, 28);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x0800, 8); dir.writeUInt16LE(e.store ? 0 : 8, 10);
    dir.writeUInt32LE(0, 12); dir.writeUInt32LE(crc, 16); dir.writeUInt32LE(body.length, 20); dir.writeUInt32LE(e.data.length, 24);
    dir.writeUInt16LE(name.length, 28); dir.writeUInt32LE(offset, 42);
    chunks.push(head, name, body);
    central.push(dir, name);
    offset += head.length + name.length + body.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, cd, end]);
}

const EBOOK_CSS = `body { font-family: Georgia, serif; line-height: 1.45; margin: 0 4%; }
h1, h2, h3, h4 { font-family: Georgia, serif; color: #6b2a12; line-height: 1.2; }
h1 { font-size: 1.8em; border-bottom: 2px solid #b8862b; padding-bottom: .2em; }
h2 { font-size: 1.4em; margin-top: 1.4em; } h3 { font-size: 1.15em; }
table { border-collapse: collapse; width: 100%; font-size: .85em; margin: .8em 0; }
th, td { border: 1px solid #c9b58a; padding: .25em .4em; text-align: left; vertical-align: top; }
th { background: #efe3c4; }
aside.sidebar { border-left: 4px solid #b8862b; background: #f6eedb; padding: .3em .8em; margin: 1em 0; }
img { max-width: 40%; float: right; margin: 0 0 .5em .8em; border-radius: 6px; }
hr { border: 0; border-top: 1px solid #c9b58a; }
.cover { text-align: center; margin-top: 30%; } .cover h1 { border: 0; font-size: 2.6em; } .cover p { color: #555; }`;

/** The book as an EPUB 3 file for Apple Books, Google Play Books, Kobo or a Kindle (via Send to Kindle). */
export function epub(book: Book & { full: boolean }): Buffer {
  const title = book.full ? "Heroes of Azeroth (Complete, with DM chapters)" : "Heroes of Azeroth: Player's Guide";
  const id = `urn:heroes-of-azeroth:${book.version}`;
  const images: { name: string; type: string; data: Buffer }[] = [];
  const page = (t: string, body: string) => `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><meta charset="utf-8" /><title>${xmlEsc(t)}</title><link rel="stylesheet" type="text/css" href="book.css" /></head><body>${body}</body></html>`;
  const where = new Map<string, string>(); // heading id -> file#id
  book.parts.forEach((p, i) => { for (const s of [{ id: p.id }, ...p.sections]) where.set(s.id, `ch${i}.xhtml#${s.id}`); });
  const chapters = book.parts.map((p, i) => {
    let html = p.html.replace(/<div class="table-wrap">([\s\S]*?)<\/div>/g, "$1");
    html = html.replace(/src="data:(image\/[a-z]+);base64,([^"]+)"/g, (_m, type, b64) => {
      const name = `img${images.length}.${type.split("/")[1].replace("jpeg", "jpg")}`;
      images.push({ name, type, data: Buffer.from(b64, "base64") });
      return `src="${name}"`;
    });
    html = html.replace(/href="#([^"]+)"/g, (m, h) => (where.has(h) ? `href="${where.get(h)}"` : m));
    return { name: `ch${i}.xhtml`, title: p.title, data: Buffer.from(page(p.title, toXhtml(html)), "utf8") };
  });
  const cover = page(title, `<div class="cover"><h1>Heroes of Azeroth</h1><p>${book.full ? "The complete rulebook, with the DM's chapters" : "Player's Guide"}</p><p>A Classic-era Warcraft roleplaying game for the fifth edition (2024) rules</p></div>`);
  const navList = book.parts.map((p, i) => {
    const subs = p.sections.filter((s) => s.depth === 2);
    return `<li><a href="ch${i}.xhtml">${xmlEsc(p.header === p.title ? p.title : p.title)}</a>${subs.length ? `<ol>${subs.map((s) => `<li><a href="ch${i}.xhtml#${s.id}">${xmlEsc(s.title)}</a></li>`).join("")}</ol>` : ""}</li>`;
  }).join("\n");
  const nav = page("Contents", `<nav epub:type="toc" id="toc"><h1>Contents</h1><ol>${navList}</ol></nav>`);
  const modified = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="en">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="bookid">${id}</dc:identifier><dc:title>${xmlEsc(title)}</dc:title><dc:language>en</dc:language>
<dc:creator>Heroes of Azeroth</dc:creator><meta property="dcterms:modified">${modified}</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="css" href="book.css" media-type="text/css"/>
<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>
${chapters.map((c, i) => `<item id="ch${i}" href="${c.name}" media-type="application/xhtml+xml"/>`).join("\n")}
${images.map((im, i) => `<item id="im${i}" href="${im.name}" media-type="${im.type}"/>`).join("\n")}
</manifest>
<spine><itemref idref="cover"/><itemref idref="nav"/>${chapters.map((_c, i) => `<itemref idref="ch${i}"/>`).join("")}</spine>
</package>`;
  const container = `<?xml version="1.0" encoding="utf-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
  const b = (s: string) => Buffer.from(s, "utf8");
  return zip([
    { name: "mimetype", data: b("application/epub+zip"), store: true },
    { name: "META-INF/container.xml", data: b(container) },
    { name: "OEBPS/content.opf", data: b(opf) },
    { name: "OEBPS/nav.xhtml", data: b(nav) },
    { name: "OEBPS/cover.xhtml", data: b(cover) },
    { name: "OEBPS/book.css", data: b(EBOOK_CSS) },
    ...chapters.map((c) => ({ name: `OEBPS/${c.name}`, data: c.data })),
    ...images.map((im) => ({ name: `OEBPS/${im.name}`, data: im.data, store: true })),
  ]);
}
