// Little sounds made on the spot (no files): a chime when it's your turn. Each player can turn them off.

let ctx: AudioContext | null = null;
const KEY = "azeroth-sounds-off";

export const soundsOn = () => { try { return localStorage.getItem(KEY) !== "1"; } catch { return true; } };
export const setSoundsOn = (on: boolean) => { try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, "1"); } catch { /* private window */ } };

/** A soft rising chime (or a lower single note for "up next"). Browsers only play sound after the page has been touched. */
export function chime(kind: "turn" | "next" = "turn") {
  if (!soundsOn()) return;
  try {
    ctx ??= new AudioContext();
    const notes = kind === "turn" ? [660, 880] : [520];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      const t = ctx!.currentTime + i * 0.14;
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g).connect(ctx!.destination);
      o.start(t);
      o.stop(t + 0.55);
    });
  } catch { /* no audio here */ }
}

/** Ask (once) to show notifications, so a turn alert reaches a phone that's on another app. Needs https (Tailscale). */
export function askNotify() {
  try { if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission(); } catch { /* not here */ }
}

/** It's your turn (or you're next): a chime and a buzz (unless alerts are off), and a notification when the app isn't on screen. */
export function alertTurn(text: string, yourTurn: boolean) {
  if (!soundsOn()) return;
  chime(yourTurn ? "turn" : "next");
  try { navigator.vibrate?.(yourTurn ? [200, 100, 200] : 120); } catch { /* no buzz here */ }
  try {
    if (!yourTurn || !document.hidden || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const opts = { body: "Heroes of Azeroth", tag: "turn", renotify: true } as NotificationOptions;
    // Phones show notifications through the service worker; desktops can make one directly.
    if (navigator.serviceWorker?.controller) void navigator.serviceWorker.ready.then((r) => r.showNotification(text, opts));
    else new Notification(text, opts);
  } catch { /* notifications not available */ }
}
