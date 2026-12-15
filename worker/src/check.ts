import type { Chunk } from "./retrieve";
import { EXAM_CODE } from "./search-options.js";

export const NO_EVIDENCE = "I don't have evidence for that in Shivansh's CV or repos.";
export const UNVERIFIED = "I couldn't match every figure in that answer to a cited source, so I won't show it. Try asking more narrowly, or use the evidence trail below.";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const NUM = /(?<![\w.])[-−]?[£$]?\d[\d,]*(?:\.\d+)?%?/g;
const norm = (s: string) => s.replace(/(\d),(?=\d{3}\b)/g, "$1");

// Number words from 13 to 99 ("Thirty-one") become digits before checking, so a spelled-out figure is verified like any
// other and reads as the passages write it. 0 to 12 stay words: "one" and friends are too common in ordinary prose.
const UNITS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const TEENS: Record<string, number> = { thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const WORDNUM = new RegExp(
  `\\b(?:(${Object.keys(TENS).join("|")})(?:[- ](${UNITS.slice(1).join("|")}))?|(${Object.keys(TEENS).join("|")}))\\b`,
  "gi",
);
const below100 = (tens?: string, unit?: string, teen?: string) =>
  teen ? TEENS[teen.toLowerCase()] : TENS[tens!.toLowerCase()] + (unit ? UNITS.indexOf(unit.toLowerCase()) : 0);
// "One hundred and twenty-nine", "two hundred five": 100 to 999 become digits too. The model sometimes spells out a
// figure that opens a sentence; left alone, only its "twenty-nine" would turn into digits and fail the check as 29.
const HUNDREDS = new RegExp(
  `\\b(${UNITS.slice(1).join("|")})[- ]hundred(?:(?:[- ]and)?[- ](?:(${Object.keys(TENS).join("|")})(?:[- ](${UNITS.slice(1).join("|")}))?|(${Object.keys(TEENS).join("|")})|(${WORDS.slice(1).join("|")})))?\\b`,
  "gi",
);
export const digitise = (s: string) =>
  s
    .replace(/(\d)\s?per ?cent\b/gi, "$1%")
    .replace(HUNDREDS, (_, h: string, tens?: string, unit?: string, teen?: string, small?: string) =>
      String(
        UNITS.indexOf(h.toLowerCase()) * 100 +
          (small ? WORDS.indexOf(small.toLowerCase()) : tens || teen ? below100(tens, unit, teen) : 0),
      ),
    )
    .replace(WORDNUM, (_, tens?: string, unit?: string, teen?: string) => String(below100(tens, unit, teen)));

/**
 * Every number in the answer must appear in at least one cited passage (small integers may appear as words). One
 * exception: an exam code the visitor typed ("Does Shivansh have DP-600?") names a credential, not a figure, so the answer
 * may echo it ("Shivansh does not hold DP-600") though no passage holds 600. Only codes in `question` are exempt.
 */
export function numbersSupported(answer: string, cited: Pick<Chunk, "text">[], question = ""): { ok: boolean; missing: string[] } {
  const hay = norm(cited.map((c) => c.text).join("\n")).toLowerCase();
  const asked = new Set([...question.matchAll(EXAM_CODE)].map((m) => (m[1] + m[2]).toUpperCase()));
  const text = asked.size ? answer.replace(EXAM_CODE, (m, p: string, d: string) => (asked.has((p + d).toUpperCase()) ? `${p}-code` : m)) : answer;
  const missing: string[] = [];
  for (const raw of text.match(NUM) ?? []) {
    const n = norm(raw).replace(/^[-−]/, "").replace(/^[£$]/, "").replace(/%$/, "").replace(/,/g, "");
    if (!n) continue;
    const rx = new RegExp(`(?<![\\d.])${n.replace(/\./g, "\\.")}(?![\\d])`);
    const small = /^\d+$/.test(n) && Number(n) <= 12;
    if (rx.test(hay) || (small && new RegExp(`\\b${WORDS[Number(n)]}\\b`).test(hay))) continue;
    missing.push(raw);
  }
  return { ok: missing.length === 0, missing };
}

/**
 * Validates [Cn] citations against the passages sent, renumbers them [1], [2]… in order of first use, and
 * returns the cited passages. Unknown ids are dropped. No valid citation, or an unsupported number, means refusal;
 * `reason` says which (logged by the Worker, never sent to the visitor).
 */
export function finalise(raw: string, passages: Chunk[], question = "") {
  const text = digitise(raw.trim());
  if (!text) return { status: "refused" as const, answer: NO_EVIDENCE, citations: [] as Chunk[], reason: "model: empty answer" };
  if (/NO_EVIDENCE/.test(text)) return { status: "refused" as const, answer: NO_EVIDENCE, citations: [] as Chunk[], reason: "model: NO_EVIDENCE" };
  const order: number[] = [];
  // [C3], [C2, C5], [C2; C5], and ranges like [C1-C3] (the prompt asks for no ranges; small models write them anyway).
  const marked = text.replace(/\[(C\d+(?:\s*(?:[,;]|[-–])\s*C?\d+)*)\]/g, (_, ids: string) => {
    const nums = ids.split(/\s*[,;]\s*/).flatMap((part) => {
      const [from, to] = part.split(/\s*[-–]\s*/).map((x) => Number(x.replace(/^C/, "")));
      return to === undefined ? [from] : to >= from && to - from < 12 ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : [from];
    });
    return nums
      .filter((n) => n >= 1 && n <= passages.length)
      .map((n) => {
        if (!order.includes(n)) order.push(n);
        return `[${order.indexOf(n) + 1}]`;
      })
      .join("");
  });
  if (!order.length) {
    // Says which [Cn] the model wrote, if any, against how many passages it was sent.
    const written = text.match(/\[C[^\]]*\]/g) ?? [];
    const reason = written.length ? `check: no valid citation (wrote ${written.slice(0, 5).join(" ")}; ${passages.length} passages)` : "check: no citation";
    return { status: "refused" as const, answer: NO_EVIDENCE, citations: [] as Chunk[], reason };
  }
  const cited = order.map((n) => passages[n - 1]);
  const plain = marked.replace(/\[\d+\]/g, " ");
  const numbers = numbersSupported(plain, cited, question);
  if (!numbers.ok) return { status: "refused" as const, answer: UNVERIFIED, citations: [] as Chunk[], reason: `check: unsupported numbers ${numbers.missing.join(", ")}` };
  return { status: "ok" as const, answer: marked.replace(/\s+([.,;:])/g, "$1"), citations: cited, reason: "" };
}
