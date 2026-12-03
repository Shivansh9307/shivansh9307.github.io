// Shared by the corpus builder (ai/corpus/build-index.mjs) and the Worker (retrieve.ts): the index and the
// queries must be tokenised the same way.
const STOP = new Set(
  "a an and are as at be been but by can could did do does doing for from had has have how i if in into is it its me my of on or our so than that the their them then there these they this to was we were what when where which who why will with would you your shivansh shivansh's chauhan he she his her they them their".split(" "),
);
export const processTerm = (term) => {
  const t = term.toLowerCase();
  return t.length < 2 || STOP.has(t) ? null : t;
};
export const SEARCH_OPTIONS = {
  fields: ["title", "text", "source"],
  storeFields: ["path"],
  processTerm,
  searchOptions: {
    boost: { title: 2.5 },
    prefix: (t) => t.length > 3,
    fuzzy: (t) => (t.length > 5 ? 0.15 : 0),
    processTerm,
    // READMEs and the CV state the headline facts; prefer them over long docs that mention the same terms.
    boostDocument: (_id, _term, stored) => (stored?.path === "README.md" ? 1.6 : stored?.path === "Shivansh_Chauhan_CV.pdf" ? 1.4 : 1),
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
  /^(any|ever|experience[ds]?|work(ed|s|ing)?|use[ds]?|using|knowledge|familiar(ity)?|know(s|n)?|skills?|tools?|hands|proficien(t|cy)|expert(ise)?|level|good|strong|background|done|tell|about|give|summary|summari[sz]e)$/i;
// Query-side synonyms: the repos mostly name the DAX Studio command line by its executable.
const SYNONYMS = [[/\bdax studio\b/i, "dscmd"]];
export const topicWords = (q) => q.split(/[^\w'+#.-]+/).filter((w) => processTerm(w) && !GENERIC.test(w));

/** Passage ids for a question, best first (shared by the Worker and the retrieval eval, so they can't drift). */
export function rankIds(ms, question, previous = "", k = 12) {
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
