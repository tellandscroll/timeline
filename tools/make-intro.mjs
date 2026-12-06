// Generates a 1920x1080 PNG with the timeline and one event highlighted.
// Usage:  node tools/make-intro.mjs <event-id> [--lang es] [--out file.png]
// Needs Microsoft Edge or Google Chrome installed (used headless to draw the PNG). No npm packages.
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const id = args.find(a => !a.startsWith("--"));
const opt = k => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : ""; };
const lang = opt("lang") === "es" ? "es" : "en";

const data = JSON.parse(readFileSync(join(root, "events.json"), "utf8"));
const ev = data.events.find(e => e.id === id);
if (!ev) {
  console.error(`Event "${id}" not found. Available ids:\n  ` + data.events.map(e => e.id).join("\n  "));
  process.exit(1);
}

const COL = { jud: "#7aa3ea", fil: "#e9808a", per: "#55c7b0", rom: "#d9a54a" };
const GOLD = "#e0b04f";
const K = [[-1250, 0], [-600, .14], [0, .44], [700, .66], [1500, .84], [2030, 1]];
const pos = y => { for (let i = 1; i < K.length; i++) if (y <= K[i][0]) { const [a, p] = K[i - 1], [b, q] = K[i]; return p + (q - p) * (y - a) / (b - a); } return 1; };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const tx = o => o?.[lang] || o?.en || "";

const L = 130, R = 1790, X = y => L + pos(y) * (R - L);
const keys = Object.keys(data.playlists);
const rowY = k => 600 + keys.indexOf(k) * 62;
const unit = lang === "es" ? ["a. C.", "d. C."] : ["BCE", "CE"];
const yearTxt = e => (e.approx ? "c. " : "") + Math.abs(e.year) + (e.year < 0 ? " " + unit[0] : e.year < 600 ? " " + unit[1] : "");

let s = "";
keys.forEach(k => {
  s += `<line x1="${L}" x2="${R}" y1="${rowY(k)}" y2="${rowY(k)}" stroke="#3a342b" stroke-width="2"/>`;
  s += `<text x="${L}" y="${rowY(k) - 16}" font-size="22" fill="${COL[k]}" opacity=".9">${esc(tx(data.playlists[k]))}</text>`;
});
const ticks = [[-1000, "1000 " + unit[0]], [-500, "500 " + unit[0]], [0, "0"], [500, "500"], [1000, "1000"], [1500, "1500"], [2000, lang === "es" ? "hoy" : "today"]];
for (const [y, l] of ticks) {
  s += `<line x1="${X(y)}" x2="${X(y)}" y1="545" y2="${rowY(keys.at(-1)) + 30}" stroke="#4a4338" stroke-dasharray="3 7"/>`;
  s += `<text x="${X(y)}" y="${rowY(keys.at(-1)) + 66}" font-size="24" fill="#a89f92" text-anchor="${y === 2000 ? "end" : "middle"}">${esc(l)}</text>`;
}
for (const e of data.events) {
  if (e.status === "idea" || e.id === ev.id) continue; // ideas are never shown publicly
  const f = e.status === "published" || e.status === "scheduled";
  s += `<circle cx="${X(e.year)}" cy="${rowY(e.playlist)}" r="${f ? 9 : 7}" fill="${f ? COL[e.playlist] : "#16130f"}" stroke="${COL[e.playlist]}" stroke-width="2.5" opacity=".75"/>`;
}
const hx = X(ev.year), hy = rowY(ev.playlist), c = COL[ev.playlist];
const anchor = hx < 420 ? "start" : hx > R - 420 ? "end" : "middle";
const lx = anchor === "start" ? hx - 10 : anchor === "end" ? hx + 10 : hx;
s += `<line x1="${hx}" x2="${hx}" y1="470" y2="${rowY(keys.at(-1)) + 30}" stroke="${GOLD}" stroke-width="3"/>`;
s += `<circle cx="${hx}" cy="${hy}" r="34" fill="${GOLD}" opacity=".18"/><circle cx="${hx}" cy="${hy}" r="20" fill="${c}" stroke="${GOLD}" stroke-width="5"/>`;
s += `<text x="${lx}" y="450" font-size="46" font-weight="600" fill="${GOLD}" text-anchor="${anchor}" font-family="Cinzel,Georgia,serif">${esc(yearTxt(ev))}</text>`;

const title = esc(tx(ev.title));
const small = lang === "es" ? "¿QUÉ PASABA EN EL MUNDO?" : "WHAT WAS HAPPENING IN THE WORLD?";
const html = `<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600&family=Source+Sans+3:wght@400;600&display=swap">
<style>html,body{margin:0;width:1920px;height:1080px;background:#16130f;overflow:hidden}svg{display:block;font-family:"Source Sans 3",system-ui,sans-serif}.t{font-family:Cinzel,Georgia,serif}</style>
<svg width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
<defs>
<radialGradient id="g" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="#2b251c"/><stop offset="1" stop-color="#0f0d0a"/></radialGradient>
<filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  0 0 0 .07 0"/></filter>
</defs>
<rect width="1920" height="1080" fill="url(#g)"/><rect width="1920" height="1080" filter="url(#n)"/>
<rect x="40" y="40" width="1840" height="1000" fill="none" stroke="${GOLD}" stroke-opacity=".5" stroke-width="3"/>
<rect x="56" y="56" width="1808" height="968" fill="none" stroke="${GOLD}" stroke-opacity=".25" stroke-width="1.5"/>
<text x="960" y="140" font-size="26" letter-spacing="8" fill="#a89f92" text-anchor="middle">${esc(small)}</text>
<foreignObject x="160" y="170" width="1600" height="220"><div xmlns="http://www.w3.org/1999/xhtml" class="t" style="font:600 ${title.length > 48 ? 64 : 80}px/1.1 Cinzel,Georgia,serif;color:${GOLD};text-align:center;text-shadow:0 4px 24px #000;display:flex;align-items:center;justify-content:center;height:220px">${title}</div></foreignObject>
${s}
</svg>`;

const tmp = join(tmpdir(), "timeline-intro"); mkdirSync(tmp, { recursive: true });
const page = join(tmp, "intro.html"); writeFileSync(page, html);
const outDir = join(root, "intros"); mkdirSync(outDir, { recursive: true });
const out = resolve(opt("out") || join(outDir, `${ev.id}${lang === "es" ? "-es" : ""}.png`));

const browsers = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
];
const exe = browsers.find(existsSync);
if (!exe) { console.error("Edge or Chrome not found."); process.exit(1); }
execFileSync(exe, ["--headless", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1920,1080",
  "--virtual-time-budget=10000", `--screenshot=${out.replaceAll("\\", "/")}`, "--no-first-run", "--user-data-dir=" + join(tmp, "profile").replaceAll("\\", "/"), pathToFileURL(page).href], { stdio: "ignore", timeout: 60000 });
if (!existsSync(out)) { console.error("The browser did not write the PNG."); process.exit(1); }
try { rmSync(tmp, { recursive: true, force: true }); } catch {}
console.log("Created:", out);
