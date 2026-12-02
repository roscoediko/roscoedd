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
  classIndex,
  classes: classIndex.classes.filter((c: any) => c.enabled).map((c: any) => read(`classes/${c.id}.json`)),
});

const store = new Store(campaignDir);
const app = createApp(store, data, join(appDir, "web/dist"));
const server = createServer(app.handle);
server.on("upgrade", app.upgrade);

server.listen(port, "0.0.0.0", () => {
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((n) => n && n.family === "IPv4" && !n.internal)
    .map((n) => `http://${n!.address}:${port}`);
  console.log(`\nHeroes of Azeroth companion is running.`);
  console.log(`  Campaign folder: ${campaignDir}`);
  console.log(`  On this laptop:  http://localhost:${port}`);
  for (const a of addresses) console.log(`  On the Wi-Fi:    ${a}`);
  if (addresses[0]) {
    console.log(`\nPlayers can scan this to join (${addresses[0]}):`);
    qrcode.generate(addresses[0], { small: true });
  } else {
    console.log("\nNo Wi-Fi address found. Connect the laptop to the hotspot, then restart.");
  }
  console.log("The first account created becomes the DM.\n");
});
