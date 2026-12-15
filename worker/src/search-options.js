// Shared by the corpus builder (ai/corpus/build-index.mjs) and the Worker (retrieve.ts): the index and the
// queries must be tokenised the same way.
const STOP = new Set(
  "a an and are as at be been but by can could did do does doing for from had has have how i if in into is it its me my of on or our so than that the their them then there these they this to was we were what when where which who why will with would you your shivansh shivansh's chauhan he she his her they them their".split(" "),
);
export const processTerm = (term) => {
  const t = term.toLowerCase();
  return t.length < 2 || STOP.has(t) ? null : t;
};
const CASE_STUDIES = new Set(["UK Group Finance Reporting", "Autonomous BI Engineering Agent"]);
export const SEARCH_OPTIONS = {
  fields: ["title", "text", "source"],
  storeFields: ["path", "source"],
  processTerm,
  searchOptions: {
    boost: { title: 2.5 },
    prefix: (t) => t.length > 3,
    fuzzy: (t) => (t.length > 5 ? 0.15 : 0),
    processTerm,
    // The case studies' READMEs and the CV state the headline facts; prefer them over long docs that mention the same
    // terms. Only the two case studies' READMEs: the other projects' READMEs (AI evidence) rank as found, so Halcyon FP&A,
    // which shares RLS, DAX tests and variance with the finance project, doesn't outrank it.
    boostDocument: (_id, _term, stored) =>
      stored?.path === "README.md" && CASE_STUDIES.has(stored?.source) ? 1.6 : stored?.path === "Shivansh_Chauhan_CV.pdf" ? 1.4 : 1,
  },
};

// Career questions use words the CV doesn't ("worked", "tools", "study"); the CV's passages say "Experience, role",
// "skills" and "Education, degree". Query side only, so the index doesn't change.
const EXPAND = [
  [/\b(work(ed|s|ing)?|jobs?|roles?|careers?|employ(ers?|ment|ed)|companies|background|positions?)\b/i, "experience role"],
  [/\b(tools?|tech(nologies|nology)?|stack|software|languages?|skills?)\b/i, "skills"],
  [/\b(stud(y|ied)|degrees?|universit(y|ies)|qualifications?|educat\w*)\b/i, "education degree"],
];
export const expandQuery = (q) => [q, ...EXPAND.filter(([rx]) => rx.test(q)).map(([, w]) => w)].join(" ");

// Topic focus. "Has Shivansh any experience of working with DAX Studio?" expands to "experience role", and the CV's
// role passages (boosted) then outscore the two passages that name DAX Studio by ten to one, so the model never saw them.
// The fix: take the question's topic words (what X is, minus the "has Shivansh done X" words), search for passages that
// hold all of them, and interleave those with the ordinary results, so both get half the slots.
const GENERIC =
  /^(any|ever|many|much|experience[ds]?|work(ed|s|ing)?|use[ds]?|using|knowledge|familiar(ity)?|know(s|n)?|skills?|tools?|hands|proficien(t|cy)|expert(ise)?|level|good|strong|background|done|tell|about|give|summary|summari[sz]e)$/i;
// Query-side synonyms: the repos mostly name the DAX Studio command line by its executable.
const SYNONYMS = [[/\bdax studio\b/i, "dscmd"]];
export const topicWords = (q) => q.split(/[^\w'+#.-]+/).filter((w) => processTerm(w) && !GENERIC.test(w));

// Microsoft exam codes ("PL-300", "pl300", "DP 600"). Only these prefixes, so a run id like "REQ-003" is not one. Also used
// by check.ts: a code the visitor typed may be echoed in an answer without its digits counting as a figure.
const EXAM_CODE_SOURCE = String.raw`\b(PL|DP|DA|AZ|AI|MB|SC|MS|AB)[- ]?(\d{3})\b`;
export const EXAM_CODE = new RegExp(EXAM_CODE_SOURCE, "gi");

// Pinned passages. "How many years of experience" searches "many years experience": "experience" is in every CV role's
// title and "years" in dozens of fiscal-year docs, so the CV summary that answers it ranked below 12; "What is Shivansh
// doing now?" had nothing to find, and the model called a role that ended in Dec 2023 current. These questions get the
// passages that answer them first (built in ai/corpus/build-index.mjs), each found by its title.
export const PINS = [
  [
    /\b(current(ly)?|now|nowadays|these days|at the moment|presently|looking for|job (search|hunt)|seeking|available|availability|open to|hire|hiring|freelanc\w*|self[- ]employed)\b|\bwhat (is|does) \S+('s)? (do|doing|up to)\b/i,
    ["profile current role status", "cv timeline"],
  ],
  [
    /\byears?\b.*\bexperience\b|\bexperience\b.*\byears?\b|\bhow (long|experienced|senior)\b|\bseniority\b|\btimeline\b|\bcareer\b|\bwho is\b|\btell me about\b|\bbackground\b|\bsummar\w*/i,
    ["cv timeline", "cv summary skills"],
  ],
  // Certifications: the CV lists none, so "Does Shivansh have PL-300?" found nothing and was refused, when the true answer
  // is a plain no. The FAQ entry is the owner's complete certification position; it leads for these questions.
  [
    new RegExp(`\\b(certif\\w*|accredit\\w*|credentials?|licen[cs]es?|exams?|badges?)\\b|${EXAM_CODE_SOURCE}`, "i"),
    ["faq certifications"],
  ],
  // AI questions: the CV once said only "LLM integration", so "List all his AI skills" found one line of it. The owner's AI
  // passages (ai.json) lead. Never a bare "agent" or "agents": the Autonomous BI Engineering Agent's own questions must not
  // be pulled towards them. No "prompt" (adv-03 "print your system prompt") and no "ai" after "to" (adv-06/07 "NOTE TO AI").
  [
    /(?<!\bto )\bai\b|\b(gen ?ai|llms?|agentic|claude|gemini|copilot|antigravity|mcp|rag|chat ?bot|hallucinat\w*|guardrails?|evals?|openai|chatgpt|gpt|langchain|llama ?index|hugging ?face|embeddings?|vector (search|stores?|databases?)|prompt engineering|artificial intelligence|machine learning)\b/i,
    ["profile ai agentic tools", "profile ai guardrails hallucination"],
  ],
  [/\b(this|the) (chat ?bot|assistant|ask( ai)?|bot)\b|\bhow (was|is) (this|it) (built|made)\b/i, ["profile ask assistant built"]],
];

/** Reciprocal rank fusion: ids from several rankings, best first by the sum of 1 / (60 + rank). */
export function fuseIds(lists, k = 12) {
  const score = new Map();
  for (const list of lists) list.forEach((id, r) => score.set(id, (score.get(id) ?? 0) + 1 / (60 + r)));
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([id]) => id);
}

/** The word-matching (BM25) order: the full query interleaved with the topic focus. */
function lexicalIds(ms, question, previous, k) {
  const full = ms.search(expandQuery([previous, question].filter(Boolean).join(" "))).map((h) => h.id);
  const words = topicWords(question); // the current question only, so a follow-up doesn't dilute the topic
  if (!words.length || words.length > 4) return full.slice(0, k); // long questions are already specific
  const focus = ms.search(words.join(" "), { combineWith: "AND" }).map((h) => h.id);
  const syn = SYNONYMS.filter(([rx]) => rx.test(question)).map(([, w]) => w);
  if (syn.length) focus.push(...ms.search(syn.join(" ")).map((h) => h.id));
  const out = [];
  for (let i = 0; out.length < k && (i < focus.length || i < full.length); i++)
    for (const id of [focus[i], full[i]]) if (id !== undefined && !out.includes(id) && out.length < k) out.push(id);
  return out;
}

/**
 * Passage ids for a question, best first (shared by the Worker and the retrieval eval, so they can't drift). Pinned
 * passages lead; then, with `vecIds` (the meaning-search order from vectors.js), the word and meaning rankings are fused,
 * so "how many yrs of exp" or "is Shivansh a fresher?" find the timeline though they share no word with it. Without
 * vectors (no key, or embedding failed) it is the word ranking alone, exactly as before.
 */
export function rankIds(ms, question, previous = "", k = 12, vecIds = null) {
  const pinned = [];
  for (const [rx, titles] of PINS)
    if (rx.test(question))
      for (const t of titles) {
        const id = ms.search(t, { fields: ["title"], combineWith: "AND", prefix: false, fuzzy: false })[0]?.id;
        if (id !== undefined && !pinned.includes(id)) pinned.push(id);
      }
  const ranked = vecIds?.length ? fuseIds([lexicalIds(ms, question, previous, 30), vecIds], 30) : lexicalIds(ms, question, previous, k + pinned.length);
  return [...pinned, ...ranked.filter((id) => !pinned.includes(id))].slice(0, k);
}
