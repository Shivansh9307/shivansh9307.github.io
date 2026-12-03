// Fails if anything that looks like an API key or secret is in the build output or the tracked source.
// Run after every build (npm run build). Secrets belong in Worker secrets, never in this repo.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const PATTERNS = [
  [/AIza[0-9A-Za-z_-]{35}/, "Google API key"],
  [/sk-ant-[0-9A-Za-z_-]{20,}/, "Anthropic API key"],
  [/sk-[A-Za-z0-9]{32,}/, "OpenAI-style key"],
  [/gh[pousr]_[A-Za-z0-9]{36}/, "GitHub token"],
  [/0x4AAAAAAA[0-9A-Za-z_-]{10,}/, "Turnstile secret key"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"],
  [/(GEMINI|ANTHROPIC|TURNSTILE_SECRET)[A-Z_]*\s*[=:]\s*["']?[A-Za-z0-9_-]{20,}/, "secret assignment"],
];
const TEXT = /\.(html|js|mjs|cjs|ts|tsx|astro|json|css|md|txt|xml|vtt|toml|yml|yaml)$/i;

const files = [];
const walk = (d) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (TEXT.test(e.name)) files.push(p);
  }
};
if (existsSync(join(root, "dist"))) walk(join(root, "dist"));
for (const f of execFileSync("git", ["-C", root, "ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" }).split("\n")) {
  if (f && TEXT.test(f) && f !== "scripts/check-secrets.mjs" && existsSync(join(root, f))) files.push(join(root, f));
}

let hits = 0;
for (const f of files) {
  const text = readFileSync(f, "utf8");
  for (const [rx, what] of PATTERNS) {
    if (rx.test(text)) {
      console.error(`✗ ${what} pattern in ${f.slice(root.length + 1)}`);
      hits++;
    }
  }
}
if (hits) process.exit(1);
console.log(`check-secrets: ${files.length} files scanned, no secrets found`);
