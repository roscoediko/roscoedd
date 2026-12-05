// Talks to the laptop server. The token lives in localStorage so a phone stays signed in.

import type { Character, Encounter, VttView } from "@azeroth/rules";

export interface Account { id: string; name: string; role: "dm" | "player"; fullBook?: boolean }
export interface LogLine { at: number; from: string; text: string }

const TOKEN_KEY = "azeroth.token";
export const storage = {
  get(key: string) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, v: string | null) {
    try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* private mode */ }
  },
};
export const getToken = () => storage.get(TOKEN_KEY);
export const setToken = (t: string | null) => storage.set(TOKEN_KEY, t);

export async function call<T = any>(path: string, method = "GET", payload?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
    method,
    headers: { "content-type": "application/json", ...(getToken() ? { authorization: `Bearer ${getToken()}` } : {}) },
    body: payload === undefined ? undefined : JSON.stringify(payload),
    });
  } catch {
    throw new Error("Can't reach the server. Check that npm start is still running on the DM's computer and that you're on the same Wi-Fi.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error ?? `Error ${res.status}`), { status: res.status, body: json });
  return json as T;
}

export type ServerMessage =
  | { type: "hello"; account: Account }
  | { type: "character"; character: Character }
  | { type: "deleted"; id: string }
  | { type: "encounter"; encounter: Encounter }
  | { type: "settings"; settings: { shopOpen: boolean; party?: string[]; durability?: boolean; location?: string } }
  | { type: "rest"; kind: "short" | "long" }
  | ({ type: "log" } & LogLine)
  | { type: "vtt"; vtt: VttView }
  | { type: "handout"; handout: import("./Handouts").Handout; quiet?: boolean }
  | { type: "itemArt"; art: Record<string, string> }
  | { type: "portraitRequest"; request: { id: string; characterName: string; byName: string; description: string } }
  | { type: "talking"; npc: import("./Handouts").Handout | null }
  | { type: "shops" }
  | { type: "music"; playing: import("./Sounds").Playing | null }
  | { type: "sfx"; file: string; volume: number; name: string }
  | { type: "shopOpened"; id: string; name: string }
  | { type: "quests" }
  | { type: "campaign" }
  | { type: "lootRoll"; roll: import("@azeroth/rules").LootRoll }
  | { type: "rollInitiative"; characterIds: string[] }
  | { type: "lootRollDone"; roll: import("@azeroth/rules").LootRoll }
  | { type: "campaigns" }
  | { type: "questPosted"; title: string }
  | { type: "handoutGone"; id: string }
  | { type: "ping"; sceneId: string; from: string; at: { x: number; y: number } }
  | { type: "ruler"; sceneId: string; from: string; a: { x: number; y: number } | null; b: { x: number; y: number } | null };

/** Pings and rulers from other people at the table (the map listens for these). */
export const tableEvents = new EventTarget();

/** A picture's address (map or token). Image tags can't send the sign-in header, so it goes in the address. */
/** A picture's address: uploads live in the campaign ("/media"), the app's own painted art at "/art" ("art:monsters/..."). */
export const mediaUrl = (file: string) => (file.startsWith("art:") ? `/art/${file.slice(4)}.webp` : `/media/${file}?t=${getToken() ?? ""}`);

/** Upload a picture (DM); returns its file name. */
export async function uploadPicture(file: File): Promise<string> {
  const res = await fetch("/api/vtt/asset", { method: "POST", headers: { "content-type": file.type, authorization: `Bearer ${getToken()}` }, body: file });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Upload failed (${res.status}).`);
  return json.file;
}

/** Live connection; reconnects on its own when the Wi-Fi drops. */
export function connect(onMessage: (m: ServerMessage) => void, onStatus: (online: boolean) => void) {
  let ws: WebSocket | null = null;
  let closed = false;
  let delay = 500;
  const open = () => {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    ws = new WebSocket(`${proto}://${location.host}/ws?token=${getToken()}`);
    ws.onopen = () => { delay = 500; onStatus(true); };
    ws.onmessage = (e) => { try { onMessage(JSON.parse(e.data)); } catch { /* ignore */ } };
    ws.onclose = () => {
      onStatus(false);
      if (!closed) setTimeout(open, (delay = Math.min(delay * 2, 8000)));
    };
  };
  open();
  return {
    say(text: string) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "log", text })); },
    send(msg: unknown) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); },
    close() { closed = true; ws?.close(); },
  };
}
