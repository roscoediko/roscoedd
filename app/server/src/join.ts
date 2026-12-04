// Joining the table: the addresses players can reach this laptop at, and a QR code for them (an SVG, for the
// printable join sheet). The QR encoder is the one qrcode-terminal ships with (no extra package).

import { createRequire } from "node:module";
import { networkInterfaces } from "node:os";

const require = createRequire(import.meta.url);
const QRCode = require("qrcode-terminal/vendor/QRCode");
const Level = require("qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel");

export interface JoinInfo { wifi: string[]; vpn: string[]; secure?: string }

/** This laptop's addresses: home and hotspot networks first; 100.64–127.x is Tailscale or another VPN. */
export function tableAddresses(port: number): { wifi: string[]; vpn: string[] } {
  const ips = Object.values(networkInterfaces()).flat().filter((n) => n && n.family === "IPv4" && !n.internal).map((n) => n!.address);
  const kind = (ip: string) => {
    const [a, b] = ip.split(".").map(Number);
    if (a === 192 && b === 168) return 0;
    if (a === 10 || (a === 172 && b >= 16 && b <= 31)) return 1;
    if (a === 100 && b >= 64 && b <= 127) return 3;
    return 2;
  };
  ips.sort((x, y) => kind(x) - kind(y));
  return { wifi: ips.filter((ip) => kind(ip) < 3).map((ip) => `http://${ip}:${port}`), vpn: ips.filter((ip) => kind(ip) === 3).map((ip) => `http://${ip}:${port}`) };
}

/** A QR code for `text` as an SVG (dark squares on white, with the quiet zone scanners need). */
export function qrSvg(text: string): string {
  const q = new QRCode(-1, Level.M);
  q.addData(text);
  q.make();
  const n: number = q.getModuleCount();
  const pad = 4;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + pad},${r + pad}h1v1h-1z`;
  const s = n + pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges"><rect width="${s}" height="${s}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
