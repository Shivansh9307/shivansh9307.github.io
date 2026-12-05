// Writes src/content/landscape.json, the series behind the hero's ink ridgelines: the control totals of every OSCAR II
// in-year release in the finance model, by budget (DEL, AME, non-budget), read from the finance repo at the commit
// pinned in facts.json. The page draws these as lines with no axis or numbers; the caption links to this file.
// Re-run after moving the finance repo's pinned SHA: `node scripts/landscape.mjs`. check-facts fails if the JSON's SHA
// no longer matches facts.json, and (where the clone exists) if its values no longer match the CSV.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const { repos } = JSON.parse(readFileSync(resolve(root, "src/content/facts.json"), "utf8"));
export const LANDSCAPE_PATH = "data/audit/inyear_file_control_totals.csv";
export const SERIES = { del: "amount_del", ame: "amount_ame", nonBudget: "amount_non_budget" };

/** Reads the CSV at the pinned SHA and returns the landscape object, or null when there is no local clone. */
export function readLandscape() {
  const fin = repos.fin;
  const dir = process.env[fin.env ?? "FIN_REPO"] || resolve(root, fin.local);
  if (!existsSync(resolve(dir, ".git"))) return null;
  const csv = execFileSync("git", ["-C", dir, "show", `${fin.sha}:${LANDSCAPE_PATH}`], { encoding: "utf8" });
  const [head, ...lines] = csv.trim().split(/\r?\n/);
  const cols = head.split(",");
  const at = (name) => {
    const i = cols.indexOf(name);
    if (i < 0) throw new Error(`landscape: column ${name} missing from ${LANDSCAPE_PATH}`);
    return i;
  };
  // Simple split is safe here: the columns used come before any quoted field, and no value used contains a comma.
  const rows = lines.map((l) => l.split(",")).filter((r) => r[at("primary_for_release")] === "Y");
  const series = Object.fromEntries(
    Object.entries(SERIES).map(([k, col]) => [k, rows.map((r) => Math.round(Number(r[at(col)])))]),
  );
  return { repo: fin.slug, sha: fin.sha, path: LANDSCAPE_PATH, releases: rows.map((r) => r[at("release")]), series };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("landscape.mjs")) {
  const data = readLandscape();
  if (!data) {
    console.error("landscape: no local clone of the finance repo (set FIN_REPO)");
    process.exit(1);
  }
  writeFileSync(resolve(root, "src/content/landscape.json"), JSON.stringify(data, null, 2) + "\n");
  console.log(`landscape: ${data.releases.length} releases, ${data.releases[0]} to ${data.releases.at(-1)}, at ${data.sha.slice(0, 7)}`);
}
