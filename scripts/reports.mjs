// Copies the finance report's page captures (src/content/reports.ts) from the finance repo at the commit pinned in
// facts.json into src/assets/reports/, byte for byte, plus the two earlier-project previews from this repo's `main`
// branch (the first Power BI page committed in each of those projects, as main cropped and resized it for its
// report gallery), plus the Halcyon and MCP Overview pages from their clones at their pinned SHAs. Re-run after moving
// `fin`'s, `hal`'s or `mcp`'s SHA: `node scripts/reports.mjs`. check-facts verifies each report file
// exists at the pinned commit; this script refuses to run without the clone rather than leave stale images.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const { repos } = JSON.parse(readFileSync(resolve(root, "src/content/facts.json"), "utf8"));
const fin = repos.fin;
const dir = process.env[fin.env ?? "FIN_REPO"] || resolve(root, fin.local);
if (!existsSync(resolve(dir, ".git"))) {
  console.error("reports: no local clone of the finance repo (set FIN_REPO)");
  process.exit(1);
}

// The page list lives in reports.ts; read the file names from it without a TypeScript loader.
const manifest = readFileSync(resolve(root, "src/content/reports.ts"), "utf8");
const files = [...manifest.matchAll(/file: "([\w]+)"/g)].map((m) => m[1]);

const out = resolve(root, "src/assets/reports");
mkdirSync(out, { recursive: true });
const blob = (args) => execFileSync("git", args, { maxBuffer: 64 * 1024 * 1024 });
for (const f of files) writeFileSync(resolve(out, `${f}.png`), blob(["-C", dir, "show", `${fin.sha}:screenshots/${f}.png`]));

// Earlier projects: the first report page of each, as main committed it (already cropped and resized there).
const ARCHIVE = ["northstar-1-executive-summary", "radar-1-overview"];
const arch = resolve(root, "src/assets/archive");
mkdirSync(arch, { recursive: true });
for (const a of ARCHIVE) writeFileSync(resolve(arch, `${a}.jpg`), blob(["-C", root, "show", `origin/main:src/assets/powerbi/${a}.jpg`]));

// Newer earlier projects: each repo's committed Overview page, byte for byte, from its clone at the SHA pinned in
// facts.json (hal, mcp). Re-run after moving either SHA.
const PINNED = [
  { key: "hal", path: "screenshots/overview.png", as: "halcyon-overview.png" },
  { key: "mcp", path: "docs/images/after/01-overview.png", as: "f1-powerbi-overview.png" },
];
for (const p of PINNED) {
  const r = repos[p.key];
  const d = process.env[r.env] || resolve(root, r.local);
  if (!existsSync(resolve(d, ".git"))) {
    console.error(`reports: no local clone of ${r.slug} (set ${r.env})`);
    process.exit(1);
  }
  writeFileSync(resolve(arch, p.as), blob(["-C", d, "show", `${r.sha}:${p.path}`]));
}

console.log(
  `reports: ${files.length} pages at ${fin.sha.slice(0, 7)}, ${ARCHIVE.length} archive previews from origin/main, ` +
    PINNED.map((p) => `${p.key} at ${repos[p.key].sha.slice(0, 7)}`).join(", "),
);
