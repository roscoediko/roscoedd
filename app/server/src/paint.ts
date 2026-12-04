// Painting art on demand with the DM's own OpenAI key (kept on the laptop, never sent to players): an icon for an
// item the DM made up, a battle map from a description, a portrait for a player's hero. Same art styles as the
// app's built-in art (tools/art/jobs.mts, tools/campaigns/portraits.py).

export const ICON_STYLE = "An original inventory icon for a fantasy tabletop RPG app. Square, hand-painted high-fantasy MMO inventory-icon style: rich "
  + "colours, strong rim lighting from the top left, slight three-quarter view, the object centred and filling about 80% of the frame, "
  + "bold and readable when shown at 40 pixels. Dark, softly lit painted backdrop in a tint that suits the item. No border, no frame, "
  + "no text, no letters, no numbers, no watermark, no UI. Original design, not copied from any existing game. The item: ";
export const MAP_STYLE = "An original top-down battle map for a fantasy tabletop roleplaying game, seen from directly overhead (orthographic, no "
  + "perspective), as one continuous scene filling the whole landscape frame edge to edge. Hand-painted high-fantasy MMO art style "
  + "to match painted creature tokens: rich but natural colours, warm light from the top left with soft shadows, readable ground "
  + "textures, clear open floor to stand and fight on, with cover and obstacles placed for a tactical battle. The area is about "
  + "120 by 80 feet. No grid lines, no characters, no creatures, no tokens, no text, no labels, no compass, no frame, no border, no "
  + "UI. Original design, not copied from any existing game. The place: ";
export const PORTRAIT_STYLE = "An original fantasy RPG character portrait for a tabletop game's character sheet. Head and shoulders, three-quarter view, "
  + "hand-painted high-fantasy MMO art style, rich colours, warm dramatic lighting, softly painted background that suits the "
  + "character. No text, no letters, no border, no frame, no watermark. An original character, not copied from any game. The character: ";

export type Painter = (prompt: string, opts: { size: "1024x1024" | "1536x1024"; quality: "low" | "medium" }) => Promise<Buffer>;

export class PaintError extends Error {}

/** OpenAI's image API, with the DM's key. WebP keeps the pictures small enough for phones. */
export function openAiPainter(key: string, model = process.env.ICON_MODEL ?? "gpt-image-2"): Painter {
  return async (prompt, { size, quality }) => {
    const ask = async (webp: boolean) => fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, prompt, size, quality, n: 1, ...(webp ? { output_format: "webp", output_compression: 82 } : {}) }),
      signal: AbortSignal.timeout(280_000),
    });
    let res = await ask(true);
    let text = await res.text();
    if (!res.ok && /output_format|output_compression/i.test(text)) { res = await ask(false); text = await res.text(); }
    if (!res.ok) {
      const msg = (() => { try { return JSON.parse(text).error?.message as string; } catch { return text.slice(0, 200); } })();
      if (res.status === 401) throw new PaintError("OpenAI didn't accept the key. Check it on the Campaign page.");
      if (/moderation|safety/i.test(msg ?? "")) throw new PaintError("OpenAI's safety filter turned that picture down. Try describing it differently.");
      if (res.status === 429) throw new PaintError("OpenAI is busy (rate limit). Try again in a minute.");
      throw new PaintError(`OpenAI said: ${msg ?? res.status}`);
    }
    const item = JSON.parse(text).data?.[0];
    if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
    if (item?.url) return Buffer.from(await (await fetch(item.url)).arrayBuffer());
    throw new PaintError("OpenAI sent no picture back.");
  };
}

/** WebP or PNG, from the first bytes. */
export const imageExt = (b: Buffer) => (b.subarray(0, 4).toString() === "RIFF" ? "webp" : b[0] === 0xff ? "jpg" : "png");
