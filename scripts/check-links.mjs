// Checks every external link in dist/index.html (GitHub permalinks included) and every local file it references.
// GitHub permalinks at a commit that is not pushed yet are reported as "resolve after push", not as failures.
//
//   npm run build && node scripts/check-links.mjs
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const html = readFileSync(resolve(root, "dist/index.html"), "utf8");
const { repos } = JSON.parse(readFileSync(resolve(root, "src/content/facts.json"), "utf8"));
const pendingShas = Object.values(repos).filter((r) => r.note).map((r) => r.sha);
const hrefs = [...new Set([...html.matchAll(/(?:href|src|srcset|data-base|data-poster)="([^"]+)"/g)].map((m) => m[1].split(" ")[0]))];

let bad = 0;
const pending = [];
for (const h of hrefs) {
  if (h.startsWith("#") || h.startsWith("mailto:") || h.startsWith("data:")) continue;
  if (h.startsWith("/")) {
    const p = resolve(root, "dist", "." + h.split("#")[0]);
    const candidates = h.includes("/media/") && !/\.\w+$/.test(h) ? [`${p}-720.mp4`, `${p}-poster.webp`, `${p}.vtt`] : [p];
    for (const c of candidates) if (!existsSync(c)) (console.error(`✗ missing local file ${c}`), bad++);
    continue;
  }
  if (pendingShas.some((s) => h.includes(s))) {
    pending.push(h);
    continue;
  }
  try {
    const r = await fetch(h.split("#")[0], { method: "HEAD", redirect: "follow" });
    const ok = r.ok || r.status === 405 || r.status === 429;
    // LinkedIn answers automated requests with a non-standard 999 at random: the page exists, it just refuses bots.
    if (r.status === 999) console.warn(`? ${h}: the site refuses automated checks (999); check it by hand`);
    else if (!ok) (console.error(`✗ ${r.status} ${h}`), bad++);
  } catch (e) {
    console.error(`✗ ${e.message} ${h}`);
    bad++;
  }
}
console.log(`check-links: ${hrefs.length} references, ${bad} broken, ${pending.length} resolve after push (${pendingShas.map((s) => s.slice(0, 7)).join(", ")})`);
process.exit(bad ? 1 : 0);
