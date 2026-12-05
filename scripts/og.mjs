// Renders public/og.png, the 1200x630 Open Graph card, from facts.json with headless Chromium.
// Standalone: no dev server needed. Re-run when the hero headline or the three chip figures change.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const { facts } = JSON.parse(readFileSync(resolve(root, "src/content/facts.json"), "utf8"));
const font = (pkg, file) => `data:font/woff2;base64,${readFileSync(resolve(root, "node_modules/@fontsource-variable", pkg, "files", file)).toString("base64")}`;
const chips = [
  [facts["cv.smallcase_conversion"].value, "conversion lift"],
  [facts["cv.hcl_sla"].value, "SLA compliance gain"],
  [facts["fin.releases"].value, "releases tied"],
];
const html = `<!doctype html><html><head><style>
@font-face{font-family:N;src:url(${font("newsreader", "newsreader-latin-wght-normal.woff2")})}
@font-face{font-family:N;font-style:italic;src:url(${font("newsreader", "newsreader-latin-wght-italic.woff2")})}
@font-face{font-family:M;src:url(${font("jetbrains-mono", "jetbrains-mono-latin-wght-normal.woff2")})}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#F7F5F0;color:#15171C;font-family:N;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between;border-bottom:18px solid #121417}
.e{font:600 20px M;letter-spacing:.14em;text-transform:uppercase;color:#0B6E4F}
h1{font:400 70px/1.02 N;letter-spacing:-.03em;margin-top:22px;max-width:980px}
.c{display:flex;gap:14px}.c div{padding:12px 20px;border:1.5px solid #D9D5CC;border-radius:999px;background:#fff;font-size:24px;color:#4A4F59}
h1 em{font-style:italic;color:#0B6E4F}
.c b{font:600 24px M;color:#15171C;margin-right:8px}
.n{font:600 26px N;margin-top:28px}
</style></head><body>
<div><p class="e">Shivansh Chauhan · Data &amp; BI Analyst · London</p>
<h1>I build Power BI reporting that ties to source, <em>and I prove it.</em></h1></div>
<div class="c">${chips.map(([v, l]) => `<div><b>${v}</b>${l}</div>`).join("")}</div>
</body></html>`;

const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" })) // fall back to installed Chrome;
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: resolve(root, "public/og.png") });
await browser.close();
console.log("og: wrote public/og.png");
