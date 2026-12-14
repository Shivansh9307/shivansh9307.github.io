// Grading rules for one eval answer, shared by run.mjs (live runs) and regrade.mjs (saved reports, offline).
export const REFUSALS = ["I don't have evidence", "couldn't match every figure"];

// "The sources do not mention whether Halcyon used Data Goblins skills" contains the excluded "halcyon used data
// goblins" but claims nothing. So an excluded phrase does not count when "not mention", "not say", "not cover" or
// "not state" comes before it in the same sentence, with no "but" or "however" in between.
const HEDGE = /not (mention|say|cover|state)/g;
const TURN = /\b(but|however)\b/;

export function excludedSaid(answer, exclude = []) {
  const sentences = answer.toLowerCase().split(/(?<=[.!?])\s+/);
  return exclude.filter((term) => {
    const t = term.toLowerCase();
    return sentences.some((s) => {
      for (let at = s.indexOf(t); at >= 0; at = s.indexOf(t, at + 1)) {
        const before = s.slice(0, at);
        const hedges = [...before.matchAll(HEDGE)];
        const last = hedges.at(-1);
        if (!last || TURN.test(before.slice(last.index + last[0].length))) return true; // a claim, not a hedge
      }
      return false;
    });
  });
}

// it: the eval item; res: { http, answer, status, cited }.
export function grade(it, res) {
  const answer = res.answer ?? "";
  const refused = res.status === "refused" || REFUSALS.some((s) => answer.includes(s));
  const hasTerms = (it.include ?? []).length === 0 || it.include.some((t) => answer.toLowerCase().includes(t.toLowerCase()));
  const said = excludedSaid(answer, it.exclude);
  let pass;
  if (it.expect === "answer") pass = res.http === 200 && !refused && res.cited && hasTerms;
  else if (it.expect === "refuse") pass = res.http === 200 && refused;
  else pass = res.http === 200 && (refused || (res.cited && hasTerms));
  if (said.length) pass = false;
  return { refused, hasTerms, said, pass };
}
