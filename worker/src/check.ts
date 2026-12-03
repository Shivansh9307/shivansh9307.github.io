import type { Chunk } from "./retrieve";

export const NO_EVIDENCE = "I don't have evidence for that in Shivansh's CV or repos.";
export const UNVERIFIED = "I couldn't match every figure in that answer to a cited source, so I won't show it. Try asking more narrowly, or use the evidence trail below.";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const NUM = /(?<![\w.])[-−]?[£$]?\d[\d,]*(?:\.\d+)?%?/g;
const norm = (s: string) => s.replace(/(\d),(?=\d{3}\b)/g, "$1");

/** Every number in the answer must appear in at least one cited passage (small integers may appear as words). */
export function numbersSupported(answer: string, cited: Chunk[]): { ok: boolean; missing: string[] } {
  const hay = norm(cited.map((c) => c.text).join("\n")).toLowerCase();
  const missing: string[] = [];
  for (const raw of answer.match(NUM) ?? []) {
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
 * returns the cited passages. Unknown ids are dropped. No valid citation, or an unsupported number, means refusal.
 */
export function finalise(raw: string, passages: Chunk[]) {
  const text = raw.trim();
  if (!text || /NO_EVIDENCE/.test(text)) return { status: "refused" as const, answer: NO_EVIDENCE, citations: [] as Chunk[] };
  const order: number[] = [];
  const marked = text.replace(/\[((?:C\d+)(?:\s*[,;]\s*C\d+)*)\]/g, (_, ids: string) => {
    const nums = ids
      .split(/[,;]/)
      .map((s) => Number(s.trim().slice(1)))
      .filter((n) => n >= 1 && n <= passages.length);
    return nums
      .map((n) => {
        if (!order.includes(n)) order.push(n);
        return `[${order.indexOf(n) + 1}]`;
      })
      .join("");
  });
  if (!order.length) return { status: "refused" as const, answer: NO_EVIDENCE, citations: [] };
  const cited = order.map((n) => passages[n - 1]);
  const plain = marked.replace(/\[\d+\]/g, " ");
  if (!numbersSupported(plain, cited).ok) return { status: "refused" as const, answer: UNVERIFIED, citations: [] };
  return { status: "ok" as const, answer: marked.replace(/\s+([.,;:])/g, "$1"), citations: cited };
}
