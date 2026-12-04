// Heroes of Azeroth companion server. Runs on the DM's laptop; players join over the local Wi-Fi.
//   npm start                 (port 3000, campaign folder app/campaign)
//   npm start -- --port 8080 --campaign ~/my-campaign

import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import qrcode from "qrcode-terminal";
import { loadGameData } from "@azeroth/rules";
import { createApp } from "./api";
import { Store } from "./store";
import { serveHttps, servingPort, tailnetName } from "./tailscale";
import { tableAddresses } from "./join";

const here = dirname(fileURLToPath(import.meta.url));
const appDir = resolve(here, "../..");
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : process.env[name.toUpperCase()] ?? fallback;
};
const port = Number(arg("port", "3000"));
const campaignDir = resolve(arg("campaign", join(appDir, "campaign")));

const dataDir = join(appDir, "data");
const read = (p: string) => JSON.parse(readFileSync(join(dataDir, p), "utf8"));
const classIndex = read("classes/index.json");
const data = loadGameData({
  rules: read("rules.json"),
  races: read("races.json"),
  backgrounds: read("backgrounds.json"),
  items: read("items.json"),
  bestiary: read("bestiary.json"),
  classIndex,
  classes: classIndex.classes.filter((c: any) => c.enabled).map((c: any) => read(`classes/${c.id}.json`)),
});

const store = new Store(campaignDir);
// A copy of the whole table once a day (backups/auto-<date>.zip, the last 7 kept): at start, then checked every 10 minutes.
const daily = () => { try { const made = store.autoBackup(); if (made) console.log(`Saved today's backup: backups/${made}`); } catch (e) { console.error("Couldn't save today's backup:", e); } };
daily();
setInterval(daily, 10 * 60_000).unref();
// AZEROTH_FAKE_PAINT (browser tests only): paint with a stock picture instead of calling OpenAI.
const fakePaint = process.env.AZEROTH_FAKE_PAINT ? () => async (_p: string, o: { size: string }) =>
  readFileSync(join(appDir, o.size === "1536x1024" ? "data/campaigns/defias-brotherhood/maps/northshire-vineyard.webp" : "data/art/monsters/kobolds/kobold-vermin.webp")) : undefined;
// Where players can reach the table (for the printable join sheet): the Wi-Fi addresses, and the secure Tailscale one.
let secure: string | undefined;
const app = createApp(store, data, join(appDir, "web/dist"), undefined, fakePaint, () => ({ ...tableAddresses(port), secure }));
const server = createServer(app.handle);
server.on("upgrade", app.upgrade);
// Keep running through bad connections; a dropped phone or odd request is logged, not fatal.
server.on("clientError", (_err, socket) => socket.destroy());
process.on("uncaughtException", (e) => console.error("Unexpected error (server keeps running):", e));
process.on("unhandledRejection", (e) => console.error("Unexpected error (server keeps running):", e));

server.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code === "EADDRINUSE") {
    console.error(`\nPort ${port} is already in use: the app is probably already running in another window.`);
    console.error(`Use that window, or close it and run npm start again. (Or pick another port: npm start -- --port 3001)\n`);
    process.exit(1);
  }
  throw e;
});

server.listen(port, "0.0.0.0", () => {
  // Home and hotspot networks use 192.168.x, 10.x or 172.16-31.x; 100.64-127.x is Tailscale or another VPN.
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((n) => n && n.family === "IPv4" && !n.internal)
    .map((n) => n!.address);
  const kind = (ip: string) => {
    const [a, b] = ip.split(".").map(Number);
    if (a === 192 && b === 168) return 0;
    if (a === 10 || (a === 172 && b >= 16 && b <= 31)) return 1;
    if (a === 100 && b >= 64 && b <= 127) return 3; // VPN
    return 2;
  };
  ips.sort((x, y) => kind(x) - kind(y));
  const addresses = ips.map((ip) => `http://${ip}:${port}`);
  const wifi = ips.filter((ip) => kind(ip) < 3);
  console.log(`\nHeroes of Azeroth companion is running.`);
  console.log(`  Campaign folder: ${campaignDir}`);
  console.log(`  On this computer: http://localhost:${port}`);
  ips.forEach((ip, i) =>
    console.log(`  ${kind(ip) === 3 ? "VPN (Tailscale)" : "On the Wi-Fi"}:${kind(ip) === 3 ? " " : "    "}${addresses[i]}`));
  if (wifi[0]) {
    const url = `http://${wifi[0]}:${port}`;
    console.log(`\nPlayers on the same Wi-Fi can scan this to join (${url}):`);
    qrcode.generate(url, { small: true });
    console.log("If a phone can't load it: allow Node.js through the firewall on private networks.");
  } else {
    console.log("\nNo Wi-Fi address found. Connect the laptop to the hotspot, then restart.");
  }
  // Tailscale: the https address installs the app on phones and keeps it (and the rulebook) working offline.
  const tn = tailnetName();
  if (tn) {
    let on = servingPort(port);
    if (!on && process.argv.includes("--tailscale")) {
      const r = serveHttps(port);
      on = r.ok;
      if (!r.ok) console.log(`\nTailscale couldn't serve https: ${r.error}\n(Turn on HTTPS certificates in the Tailscale admin console under DNS, then try again.)`);
    }
    if (on) {
      const url = `https://${tn}`;
      secure = url;
      console.log(`\nSecure address on your tailnet (players: open it once, then "Add to Home Screen" to play offline too):\n  ${url}`);
      qrcode.generate(url, { small: true });
    } else {
      console.log(`\nTailscale is running. For a secure address that lets phones install the app and work offline, run once:\n  tailscale serve --bg ${port}\n(or start with: npm start -- --tailscale)`);
    }
  }
  console.log("The first account created becomes the DM.\n");
});
