// Builds the retrieval corpus for the Ask panel: chunks of the two repos (at their pinned commits, read with
// `git show`, so uncommitted local files never leak in) and of the CV, indexed with MiniSearch (BM25).
//
//   node ai/corpus/build-index.mjs      -> worker/src/corpus.json (bundled into the Worker)
//
// Included: READMEs, docs and ADRs, DATA_LICENCES, the FIN DAX functions, the AGT authored skills,
// requirement YAMLs and the committed REQ-003 report, src/content/cv.json and src/content/status.json (the owner's
// current role and job search, as on LinkedIn; edited by hand).
// Excluded: vendored skills, data files, CLAUDE.md / AGENTS.md style agent instructions, code.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import MiniSearch from "minisearch";
import { SEARCH_OPTIONS } from "../../worker/src/search-options.js";

const root = resolve(import.meta.dirname, "../..");
const { repos } = JSON.parse(readFileSync(resolve(root, "src/content/facts.json"), "utf8"));
const out = resolve(root, "worker/src/corpus.json");

const local = (k) => process.env[repos[k].env] || resolve(root, repos[k].local);
const git = (k, args) => execFileSync("git", ["-C", local(k), ...args], { encoding: "utf8", maxBuffer: 128 * 1024 * 1024 });
const ls = (k) => git(k, ["ls-tree", "-r", "--name-only", repos[k].sha]).split("\n").filter(Boolean);
const show = (k, p) => git(k, ["show", `${repos[k].sha}:${p}`]);

const SOURCES = {
  fin: (p) =>
    p === "README.md" ||
    p === "DATA_LICENCES.md" ||
    /^docs\/[^/]+\.md$/.test(p) ||
    /^docs\/adr\/\d{4}-.+\.md$/.test(p) ||
    p === "model/UKGroupFinance.SemanticModel/definition/functions.tmdl",
  agt: (p) =>
    p === "README.md" ||
    /^docs\/.+\.md$/.test(p) ||
    /^\.agents\/skills\/bi-[^/]+\/SKILL\.md$/.test(p) ||
    /^requirements\/REQ-\d+.*\.ya?ml$/.test(p),
  run: (p) => p === "artifacts/runs/REQ-003/verification-report.md" || p === "artifacts/runs/REQ-003/data-profile.md",
};
const LABEL = { fin: "UK Group Finance Reporting", agt: "Autonomous BI Engineering Agent", run: "Autonomous BI Engineering Agent (REQ-003 run)" };

const TARGET = 2200; // characters, roughly 400-550 tokens
const OVERLAP = 0.15;

/** Splits markdown by H2/H3 into sections with line ranges, then splits long sections with overlap. */
function chunkText(text, isMarkdown) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const sections = [];
  let cur = { title: "", start: 1, lines: [] };
  const h1 = lines.find((l) => /^# /.test(l))?.replace(/^# /, "") ?? "";
  lines.forEach((l, i) => {
    if (isMarkdown && /^#{2,3} /.test(l) && cur.lines.some((x) => x.trim())) {
      sections.push(cur);
      cur = { title: l.replace(/^#+ /, ""), start: i + 1, lines: [] };
    } else if (isMarkdown && /^#{2,3} /.test(l)) {
      cur.title = l.replace(/^#+ /, "");
    }
    cur.lines.push(l);
  });
  sections.push(cur);
  const chunks = [];
  for (const s of sections) {
    let i = 0;
    while (i < s.lines.length) {
      let j = i;
      let size = 0;
      while (j < s.lines.length && (size < TARGET || j === i)) size += s.lines[j++].length + 1;
      const body = s.lines.slice(i, j).join("\n").trim();
      if (body.length > 40) chunks.push({ title: [h1, s.title].filter(Boolean).join(" · "), start: s.start + i, end: s.start + j - 1, text: body });
      if (j >= s.lines.length) break;
      const back = Math.max(1, Math.round((j - i) * OVERLAP));
      i = Math.max(i + 1, j - back);
    }
  }
  return chunks;
}

const chunks = [];
for (const k of Object.keys(SOURCES)) {
  const r = repos[k];
  for (const path of ls(k).filter(SOURCES[k])) {
    const text = show(k, path);
    for (const c of chunkText(text, /\.md$/.test(path))) {
      chunks.push({
        id: chunks.length,
        source: LABEL[k],
        path,
        start: c.start,
        end: c.end,
        href: `https://github.com/${r.slug}/blob/${r.sha}/${path}#L${c.start}-L${c.end}`,
        label: `${path.split("/").pop()}:${c.start}-${c.end}`,
        title: c.title || path,
        text: c.text,
      });
    }
  }
}

// The CV, one chunk per role, per education entry, per project and one for summary and skills.
const cv = JSON.parse(readFileSync(resolve(root, "src/content/cv.json"), "utf8"));
const cvChunk = (title, text) =>
  chunks.push({ id: chunks.length, source: "CV", path: "Shivansh_Chauhan_CV.pdf", start: 0, end: 0, href: "/Shivansh_Chauhan_CV.pdf", label: "CV", title, text: text.replace(/\*\*/g, "") });
cvChunk("CV · Summary and skills", `${cv.headline}\n${cv.summary}\n${cv.skills.map((s) => `${s.group}: ${s.items}`).join("\n")}`);
for (const e of cv.experience) cvChunk(`CV · Experience, role: ${e.title}, ${e.company}`, `${e.title}, ${e.company} (${e.dates}, ${e.loc}). ${e.sub}\n${e.bullets.join("\n")}`);
for (const e of cv.education) cvChunk(`CV · Education, degree, qualification: ${e.degree}`, `${e.degree}, ${e.school} (${e.dates}).\n${e.bullets.join("\n")}`);
for (const p of cv.projects) cvChunk(`CV · Project: ${p.name}`, `${p.name} (${p.url}). ${p.stack}. ${p.tagline}\n${p.bullets.join("\n")}`);

// Current role and the career timeline. The CV lists roles one by one and its summary says "most recently as Senior
// Analyst", so without these the model called a role that ended in Dec 2023 current and could not answer "how many years
// of experience" or "what is Shivansh doing now". Both are generated from status.json and cv.json, so they can't drift.
const status = JSON.parse(readFileSync(resolve(root, "src/content/status.json"), "utf8"));
const endOf = (dates) => dates.split(/\s*[–-]\s*/).at(-1);
const lastJob = cv.experience.find((e) => !/intern/i.test(e.title));
chunks.push({
  id: chunks.length,
  source: "Profile",
  path: "LinkedIn",
  start: 0,
  end: 0,
  href: status.source,
  label: "LinkedIn",
  title: "Profile · Current role and status: what Shivansh is doing now, job search, availability",
  text:
    `Current role (since ${status.since}): ${status.role}. ${status.doing}\n` +
    `Job search: ${status.seeking}\n` +
    `Shivansh's most recent employed role, ${lastJob.title} at ${lastJob.company} (${lastJob.sub}), ended in ${endOf(lastJob.dates)}; it is not a current role.`,
});
// "over six years across product analytics, MIS and enterprise reporting", without the "most recently as …" that follows.
const summaryYears = cv.summary.match(/over [a-z]+ years across .*?(?=, most recently|\.)/i)?.[0];
const timeline = [
  [cv.projectsDates, `${status.role}, independent analytics projects`],
  ...cv.experience.map((e) => [e.dates, `${e.title}, ${e.company}${e.sub ? ` (${e.sub.split(/[:,]/)[0]})` : ""}`]),
  ...cv.education.map((e) => [e.dates, `${e.degree}, ${e.school}`]),
];
const startYear = (d) => Number(d.match(/\d{4}/)?.[0] ?? 0) + ({ Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 }[d.slice(0, 3)] ?? 0) / 12;
timeline.sort((a, b) => startYear(b[0]) - startYear(a[0]));
cvChunk(
  "CV · Timeline: experience and education in order, years of experience, career",
  `Shivansh's experience and education, newest first:\n${timeline.map(([d, what]) => `${d}: ${what}`).join("\n")}` +
    (summaryYears ? `\nCV summary: ${summaryYears[0].toUpperCase()}${summaryYears.slice(1)}.` : ""),
);

const ms = new MiniSearch(SEARCH_OPTIONS);
ms.addAll(chunks);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ built: new Date().toISOString(), shas: Object.fromEntries(Object.entries(repos).map(([k, r]) => [k, r.sha])), chunks, index: ms.toJSON() }));
const kb = Math.round(readFileSync(out).length / 1024);
console.log(`ai:index: ${chunks.length} chunks from ${new Set(chunks.map((c) => c.path)).size} files -> worker/src/corpus.json (${kb} KB)`);
