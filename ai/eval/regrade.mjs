// Re-grades the answers saved in a run.mjs report, offline (no Worker, no Google calls), with grade.mjs and an items file.
//
//   node ai/eval/regrade.mjs <report.md> [--questions <file>] [--legacy] [--write]
//
// --questions  the items to grade against (default ai/eval/questions.json), e.g. an older copy to compare term lists
// --legacy     the old exclude rule: any excluded phrase fails, even after "the sources do not mention"
// --write      rewrite the report in place: each transcript's mark, the overall pass and the per-item table
// Prints the per-item pass rate and every failing answer in full, with its cause, for reading by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { grade } from "./grade.mjs";

const arg = (f, d) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : d);
const report = process.argv[2];
const items = Object.fromEntries(
  JSON.parse(readFileSync(arg("--questions", resolve(import.meta.dirname, "questions.json")), "utf8")).map((i) => [i.id, i]),
);
const legacy = process.argv.includes("--legacy");

const md = readFileSync(report, "utf8");
const [head, body] = md.split("\n## Transcripts\n");
const blocks = body.split(/\n(?=### )/);
const rows = [];
const out = blocks.map((b) => {
  if (!b.startsWith("### ")) return b;
  const id = b.match(/^### \S+ (\S+) /)[1];
  const it = items[id];
  const http = Number((b.match(/\*\*A \(HTTP (\d+)/) ?? [, 0])[1]);
  const answer = (b.match(/\*\*A \(HTTP [^)]*\):\*\* ([^\n]*)/) ?? [, ""])[1];
  const cited = /^\d+\. \[/m.test(b);
  const g = grade(it, { http, answer, cited });
  if (legacy) {
    g.said = (it.exclude ?? []).filter((t) => answer.toLowerCase().includes(t.toLowerCase()));
    if (g.said.length) g.pass = false;
  }
  const why = g.pass ? "" : g.said.length ? `excluded ${JSON.stringify(g.said)}` : http !== 200 ? `HTTP ${http}` : it.expect === "refuse" ? "not refused" : !cited ? "uncited" : "no required term";
  rows.push({ id, expect: it.expect, pass: g.pass, why, answer, run: rows.filter((r) => r.id === id).length + 1 });
  return b
    .replace(/^### \S+ /, `### ${g.pass ? "✅" : "❌"} `)
    .replace(/\nExcluded terms in the answer: [^\n]*\n/, "\n")
    .replace(/(\n\*\*A \(HTTP[^\n]*\n(?:\n\d+\. [^\n]*)*\n?)/, (m) => (g.said.length ? `${m}\nExcluded terms in the answer: ${JSON.stringify(g.said)}\n` : m));
});

const ids = [...new Set(rows.map((r) => r.id))];
const rate = (id) => `${rows.filter((r) => r.id === id && r.pass).length}/${rows.filter((r) => r.id === id).length}`;
const passed = rows.filter((r) => r.pass).length;
console.log(`${report}: ${passed}/${rows.length}${legacy ? " (legacy exclude rule)" : ""}`);
for (const id of ids) console.log(`  ${id} ${rate(id)}`);
for (const r of rows.filter((r) => !r.pass)) console.log(`FAIL ${r.id} run ${r.run} [${r.why}]: ${r.answer}`);

if (process.argv.includes("--write")) {
  const newHead = head
    .replace(/\| Overall pass \| \d+\/\d+ \|/, `| Overall pass | ${passed}/${rows.length} |`)
    .replace(/^\| (\S+) \| \d+\/\d+ \| (\S+) \|$/gm, (m, id, expect) => (ids.includes(id) ? `| ${id} | ${rate(id)} | ${expect} |` : m));
  writeFileSync(report, `${newHead}\n## Transcripts\n${out.join("\n")}`);
  console.log(`rewrote ${report}`);
}
