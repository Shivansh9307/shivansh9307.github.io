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
