// Checks every figure in src/content/facts.json against the source repos at their pinned commits.
//
//   node scripts/check-facts.mjs          verify: each fact's file exists at the SHA and its line holds the needle
//   node scripts/check-facts.mjs --fill   locate each needle and write its line number back into facts.json
//   node scripts/check-facts.mjs --strict fail (instead of skip) when a local clone is missing
//
// Local clones are found through each repo's env var (FIN_REPO, AGT_REPO) or its relative `local` path.
// The `cv` source (kind "cv") is checked against this repo's working tree: src/content/cv.json, which the CV half
// below keeps equal to master.json. It needs no clone, but CI skips the whole check with the repo facts.
// CI has no clones, so there the check is skipped with a notice; it is enforced on the machine that builds.
// The CV half: src/content/cv.json must equal what scripts/sync-cv.mjs derives from master.json, when present.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const factsPath = resolve(root, "src/content/facts.json");
const data = JSON.parse(readFileSync(factsPath, "utf8"));
const fill = process.argv.includes("--fill");
const strict = process.argv.includes("--strict");

const clone = {};
const isCv = (key) => data.repos[key]?.kind === "cv";
for (const [key, r] of Object.entries(data.repos)) {
  if (r.kind === "cv") continue;
  const dir = process.env[r.env] || resolve(root, r.local);
  clone[key] = existsSync(resolve(dir, ".git")) ? dir : null;
}
const missing = Object.entries(clone).filter(([, d]) => !d).map(([k]) => k);
if (missing.length) {
  const msg = `check-facts: local clone not found for ${missing.join(", ")}; set ${[...new Set(missing.map((k) => data.repos[k].env))].join(", ")}`;
  if (strict || fill) {
    console.error(msg);
    process.exit(1);
  }
  console.warn(`${msg}. Skipping the source check (expected in CI).`);
  process.exit(0);
}

const git = (dir, args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const cache = new Map();
const show = (repo, path) => {
  const k = `${repo}:${path}`;
  if (!cache.has(k)) {
    const text = isCv(repo) ? readFileSync(resolve(root, path), "utf8") : git(clone[repo], ["show", `${data.repos[repo].sha}:${path}`]);
    cache.set(k, text.split(/\r?\n/));
  }
  return cache.get(k);
};

let failures = 0;
let changed = false;
for (const [id, f] of Object.entries(data.facts)) {
  const r = data.repos[f.repo];
  if (!r) {
    console.error(`✗ ${id}: unknown repo ${f.repo}`);
    failures++;
    continue;
  }
  if (isCv(f.repo)) {
    if (!existsSync(resolve(root, f.path))) {
      console.error(`✗ ${id}: ${f.path} does not exist in this repo`);
      failures++;
      continue;
    }
  } else {
    try {
      git(clone[f.repo], ["cat-file", "-e", `${r.sha}:${f.path}`]);
    } catch {
      console.error(`✗ ${id}: ${f.path} does not exist at ${f.repo}@${r.sha.slice(0, 7)}`);
      failures++;
      continue;
    }
  }
  if (!f.needle) continue; // existence-only fact (a file or folder cited as evidence)
  const lines = show(f.repo, f.path);
  if (fill) {
    const hits = lines.flatMap((l, i) => (l.includes(f.needle) ? [i + 1] : []));
    if (!hits.length) {
      console.error(`✗ ${id}: needle not found in ${f.path}: ${f.needle}`);
      failures++;
    } else if (f.line !== hits[0]) {
      f.line = hits[0];
      changed = true;
    }
    continue;
  }
  if (!f.line) {
    console.error(`✗ ${id}: no line recorded; run with --fill`);
    failures++;
  } else if (!(lines[f.line - 1] ?? "").includes(f.needle)) {
    const at = isCv(f.repo) ? "this repo" : `${f.repo}@${r.sha.slice(0, 7)}`;
    console.error(`✗ ${id}: ${f.path}:${f.line} in ${at} no longer holds: ${f.needle}`);
    failures++;
  }
}

// CV: cv.json is generated from master.json; a hand edit to either side shows up here.
const cvCheck = resolve(root, "scripts/sync-cv.mjs");
if (existsSync(cvCheck)) {
  try {
    execFileSync(process.execPath, [cvCheck, "--check"], { stdio: "inherit" });
  } catch {
    failures++;
  }
}

// The hero ridgelines (src/content/landscape.json) must come from the finance commit pinned above, and, where the clone
// exists, still equal its CSV. Regenerate with `node scripts/landscape.mjs`.
{
  const landPath = resolve(root, "src/content/landscape.json");
  const land = existsSync(landPath) ? JSON.parse(readFileSync(landPath, "utf8")) : null;
  if (!land) {
    console.error("✗ landscape.json is missing; run node scripts/landscape.mjs");
    failures++;
  } else if (land.sha !== data.repos.fin.sha) {
    console.error(`✗ landscape.json is from ${land.sha.slice(0, 7)}, facts.json pins fin at ${data.repos.fin.sha.slice(0, 7)}; run node scripts/landscape.mjs`);
    failures++;
  } else {
    const { readLandscape } = await import("./landscape.mjs");
    const fresh = readLandscape();
    if (fresh && JSON.stringify(fresh) !== JSON.stringify(land)) {
      console.error("✗ landscape.json no longer matches the finance CSV at its pinned commit; run node scripts/landscape.mjs");
      failures++;
    }
  }
}

if (fill && changed) writeFileSync(factsPath, JSON.stringify(data, null, 2) + "\n");
const n = Object.keys(data.facts).length;
if (failures) {
  console.error(`check-facts: ${failures} problem(s) across ${n} facts`);
  process.exit(1);
}
console.log(`check-facts: ${n} facts verified against pinned commits${fill ? " (lines filled)" : ""}`);
