// Builds the retrieval corpus for the Ask panel: chunks of the two repos (at their pinned commits, read with
// `git show`, so uncommitted local files never leak in) and of the CV, indexed with MiniSearch (BM25).
//
//   node ai/corpus/build-index.mjs      -> worker/src/corpus.json (bundled into the Worker)
//
// Included: READMEs, docs and ADRs, DATA_LICENCES, the FIN DAX functions, the AGT authored skills,
// requirement YAMLs and the committed REQ-003 report, src/content/cv.json, src/content/status.json (the owner's
// current role and job search, as on LinkedIn; edited by hand) and src/content/faq.json (recruiter questions, each with
// many phrasings, owner-reviewed; the build fails if an answer holds a number its sources don't).
// Also the README alone of four other public projects (Halcyon FP&A, the Power BI MCP vs Claude dashboards, Atlas
// Analytics, the RAG document chat), the evidence for AI questions, and src/content/ai.json (the owner's own, reviewed
// statement of AI tools, guardrails and how the Ask assistant works; incomplete by design).
// Embeddings (revision 15): every chunk gets a gemini-embedding-001 vector for meaning search (worker/src/vectors.js).
// The key is GEMINI_API_KEY, or worker/.dev.vars; vectors of unchanged chunks are reused from the last build.
// Excluded: vendored skills, data files, CLAUDE.md / AGENTS.md style agent instructions, code.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import MiniSearch from "minisearch";
import { createHash } from "node:crypto";
import { SEARCH_OPTIONS } from "../../worker/src/search-options.js";
import { EMBED_DIM, EMBED_MODEL, decodeVectors, encodeVectors, quantise } from "../../worker/src/vectors.js";
import { embedTexts } from "../../worker/src/embed.ts";
import { PAUSED, acquireLock, describeDelay, embedAll, writeAtomic } from "./embed-runner.mjs";
import { numbersSupported } from "../../worker/src/check.ts";

const root = resolve(import.meta.dirname, "../..");
const { repos } = JSON.parse(readFileSync(resolve(root, "src/content/facts.json"), "utf8"));
const out = resolve(root, "worker/src/corpus.json");

// One build at a time: a second one would spend the same embedding quota twice and race on the cache.
const lock = acquireLock(resolve(root, "ai/corpus/.index.lock"));
if (!lock.ok) {
  console.error(`ai:index: another build is running (pid ${lock.holder.pid}, started ${lock.holder.started}); not starting a second one.`);
  process.exit(1);
}
const releaseLock = lock.release;
process.on("exit", releaseLock);
process.on("SIGINT", () => process.exit(130));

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
  // README only: the AI evidence. Their README.md gets no ranking boost (search-options.js), so Halcyon, which overlaps
  // the finance project on RLS, DAX tests and variance, doesn't push the case studies down.
  hal: (p) => p === "README.md",
  mcp: (p) => p === "README.md",
  atl: (p) => p === "README.md",
  rag: (p) => p === "README.md",
};
const LABEL = {
  fin: "UK Group Finance Reporting",
  agt: "Autonomous BI Engineering Agent",
  run: "Autonomous BI Engineering Agent (REQ-003 run)",
  hal: "Halcyon FP&A",
  mcp: "Power BI MCP vs Claude dashboards",
  atl: "Atlas Analytics",
  rag: "RAG document chat",
};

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

// AI work, from the owner's statement (src/content/ai.json): three passages, titled for the words AI questions use, and
// pinned for them (search-options.js). The list of tools says it is not complete, and prompt rule 12 keeps the model from
// reading a tool's absence as "Shivansh doesn't use it".
const ai = JSON.parse(readFileSync(resolve(root, "src/content/ai.json"), "utf8"));
const aiChunk = (title, text, href = ai.href) =>
  chunks.push({ id: chunks.length, source: "Profile", path: "ai.json", start: 0, end: 0, href, label: "Profile", title, text });
aiChunk(
  "Profile · AI and agentic tools: Claude Code, Antigravity, Copilot, MCP, Power BI agent skills, LLM APIs",
  `${ai.summary}\nAI tools:\n${ai.tools.map((t) => `- ${t}`).join("\n")}\nProjects built with or about AI:\n${ai.projects.map((p) => `- ${p.name} (github.com/Shivansh9307/${p.repo}): ${p.line}`).join("\n")}`,
);
aiChunk(
  "Profile · AI guardrails: preventing hallucination, citations, evals, governance, business definitions",
  `How Shivansh stops AI from hallucinating or shipping wrong numbers:\n${ai.guardrails.map((g) => `- ${g}`).join("\n")}`,
);
aiChunk("Profile · This Ask AI assistant: how it was built, which model answers", ai.askAssistant, "https://github.com/Shivansh9307/shivansh9307.github.io");

// The recruiter FAQ: one chunk per entry, its phrasings in the title and text so word search matches casual wording too.
// Each answer may only hold figures its sources hold (the Worker's own number check), or the build stops.
const faq = JSON.parse(readFileSync(resolve(root, "src/content/faq.json"), "utf8"));
// "profile" is the owner's own statement in status.json that LinkedIn doesn't carry (the certification position), so its
// chip says "Profile", not "LinkedIn". Certification answers are only as good as that statement: keep it complete.
// "ai" is the owner's AI statement (ai.json), chip "Profile". An entry may set its own href (the projects answers link to
// GitHub, since the CV lists only two of the projects they name).
// A README-only repo (hal, mcp, atl, rag) can be a source too: its README at the pinned SHA, so an answer about one project
// (halcyon-tools) is checked against, and cites, that project's own README rather than the Profile statement.
const README_ONLY = ["hal", "mcp", "atl", "rag"];
const readme = (k) => ({
  text: show(k, "README.md"),
  href: `https://github.com/${repos[k].slug}/blob/${repos[k].sha}/README.md`,
  label: `${LABEL[k]} · README.md`,
});
const READMES = Object.fromEntries(README_ONLY.map((k) => [k, readme(k)]));
const SOURCE_TEXT = { status: JSON.stringify(status), profile: JSON.stringify(status.certifications ?? {}), cv: JSON.stringify(cv), ai: JSON.stringify(ai), site: "", ...Object.fromEntries(README_ONLY.map((k) => [k, READMES[k].text])) };
const SOURCE_HREF = { status: status.source, profile: "/#experience", cv: "/Shivansh_Chauhan_CV.pdf", ai: ai.href, site: "/#contact", ...Object.fromEntries(README_ONLY.map((k) => [k, READMES[k].href])) };
const SOURCE_LABEL = { status: "LinkedIn", profile: "Profile", cv: "CV", ai: "Profile", site: "this page", ...Object.fromEntries(README_ONLY.map((k) => [k, READMES[k].label])) };
for (const f of faq) {
  const unknown = f.from.filter((k) => !(k in SOURCE_TEXT));
  if (unknown.length) throw new Error(`faq ${f.id}: unknown source ${unknown.join(", ")}`);
  const check = numbersSupported(f.a, [{ text: f.from.map((k) => SOURCE_TEXT[k]).join("\n") }]);
  if (!check.ok) throw new Error(`faq ${f.id}: ${check.missing.join(", ")} not in its sources (${f.from.join(", ")})`);
  chunks.push({
    id: chunks.length,
    source: "FAQ",
    path: "faq.json",
    start: 0,
    end: 0,
    href: f.href ?? SOURCE_HREF[f.from[0]],
    label: SOURCE_LABEL[f.from[0]],
    title: `FAQ · ${f.q[0]}`,
    text: `Questions: ${f.q.join(" / ")}\nAnswer: ${f.a}`,
  });
}

// Meaning search: a vector per chunk. Unchanged chunks keep last build's vector, or the local cache's (both matched by a
// hash of model, size and the text embedded), so nothing already embedded is embedded again. Embedding runs one request
// at a time, paced, and pauses (exit code 2, corpus.json untouched, cache kept) when Google's daily quota or this run's
// --budget is reached: run npm run ai:index again after the reset (Pacific midnight) to resume. See embed-runner.mjs.
const embedText = (c) => `${c.title}\n${c.text}`.slice(0, 6000);
const hash = (t) => createHash("sha256").update(`${EMBED_MODEL}|${EMBED_DIM}|${t}`).digest("hex").slice(0, 16);
const key = process.env.GEMINI_API_KEY || readFileSync(resolve(root, "worker/.dev.vars"), { encoding: "utf8", flag: "a+" }).match(/^GEMINI_API_KEY=(.+)$/m)?.[1]?.trim();
const budgetArg = process.argv.indexOf("--budget");
// 800 by default leaves about 200 of the day's 1,000 embed requests for the live Worker's query embeddings.
const budget = budgetArg > 0 ? Number(process.argv[budgetArg + 1]) : 800;
let vectors = null;
let pausedRun = false; // embedding paused: leave corpus.json as it is
if (key) {
  const prior = (() => {
    try {
      const dec = decodeVectors(JSON.parse(readFileSync(out, "utf8")).vectors);
      return dec?.model === EMBED_MODEL && dec.dim === EMBED_DIM ? new Map(dec.hashes.map((h, i) => [h, dec.rows[i]])) : new Map();
    } catch {
      return new Map();
    }
  })();
  const cacheFile = resolve(root, "ai/corpus/.embed-cache.json");
  const cache = (() => {
    try {
      return JSON.parse(readFileSync(cacheFile, "utf8"));
    } catch {
      return {};
    }
  })();
  const fromCache = (h) => (cache[h] ? Int8Array.from(atob(cache[h]), (ch) => (ch.charCodeAt(0) << 24) >> 24) : null);
  const toCache = (row) => btoa(String.fromCharCode(...new Uint8Array(row.buffer, row.byteOffset, row.byteLength)));
  const hashes = chunks.map((c) => hash(embedText(c)));
  const rows = hashes.map((h) => prior.get(h) ?? fromCache(h));
  const todo = rows.flatMap((r, i) => (r ? [] : [i]));
  console.log(`ai:index: ${chunks.length - todo.length}/${chunks.length} vectors reused, ${todo.length} to embed (budget ${budget})`);
  const { paused } = await embedAll({
    todo,
    budget,
    textOf: (i) => embedText(chunks[i]),
    embed: (texts) => embedTexts(key, texts, "RETRIEVAL_DOCUMENT", 60000),
    onBatch: (batch, vecs) => {
      batch.forEach((i, j) => {
        rows[i] = quantise(vecs[j]);
        cache[hashes[i]] = toCache(rows[i]);
      });
      writeAtomic(cacheFile, JSON.stringify(cache));
    },
  });
  if (paused) {
    const left = rows.filter((r) => !r).length;
    if (paused.body && paused.reason !== "budget") console.log(paused.body);
    const when = paused.retryDelayMs ? `; Google's quota resets in ${describeDelay(paused.retryDelayMs)}` : "";
    console.log(
      `ai:index: PAUSED (${paused.reason}: ${paused.detail})${when}.\n` +
        `ai:index: ${chunks.length - left}/${chunks.length} vectors ready and cached; ${left} still to embed. corpus.json was not changed.\n` +
        `ai:index: resume with: npm run ai:index${paused.reason === "quota" ? " (after the reset)" : ""}`,
    );
    // Not process.exit(): on Windows that can abort on fetch's open socket (a libuv assertion), losing the exit code.
    process.exitCode = PAUSED;
    pausedRun = true;
  } else vectors = encodeVectors(rows, hashes);
} else console.warn("ai:index: no GEMINI_API_KEY (env or worker/.dev.vars): built without vectors, so the Worker searches by words only");

if (!pausedRun) {
  const ms = new MiniSearch(SEARCH_OPTIONS);
  ms.addAll(chunks);

  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    JSON.stringify({ built: new Date().toISOString(), shas: Object.fromEntries(Object.entries(repos).map(([k, r]) => [k, r.sha])), chunks, index: ms.toJSON(), ...(vectors ? { vectors } : {}) }),
  );
  const kb = Math.round(readFileSync(out).length / 1024);
  console.log(`ai:index: ${chunks.length} chunks (${faq.length} FAQ) from ${new Set(chunks.map((c) => c.path)).size} files${vectors ? ", with vectors" : ""} -> worker/src/corpus.json (${kb} KB)`);
}
