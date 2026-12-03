// One timeline of roles and degrees, newest first, built from cv.json (so from the CV source, master.json).
// A role whose dates fall inside a degree's is shown nested under it: the Koru Green placement sits under the MSc,
// which makes it plain that the MSc was full-time study after HCLTech. Nothing here is typed by hand.

export type Entry = {
  kind: "work" | "edu";
  title: string;
  org: string;
  dates: string;
  loc: string;
  sub: string;
  bullets: string[];
  start: number;
  end: number;
  children: Entry[];
};

type CV = {
  experience: { title: string; company: string; dates: string; sub: string; loc: string; bullets: string[] }[];
  education: { degree: string; school: string; dates: string; bullets: string[] }[];
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Sep 2024" -> months since year 0. A bare year is January when it starts a range and December when it ends one. */
function point(text: string, isEnd: boolean): number {
  const m = text.trim().match(/^(?:([A-Z][a-z]{2})\s+)?(\d{4})$/);
  if (!m) throw new Error(`timeline: cannot read the date "${text}"`);
  const month = m[1] ? MONTHS.indexOf(m[1]) : isEnd ? 11 : 0;
  if (month < 0) throw new Error(`timeline: unknown month in "${text}"`);
  return Number(m[2]) * 12 + month;
}

function range(dates: string): [number, number] {
  const [a, b] = dates.split(/\s+[–-]\s+/);
  if (!a || !b) throw new Error(`timeline: expected "start – end" in "${dates}"`);
  return [point(a, false), point(b, true)];
}

export function buildTimeline(cv: CV): Entry[] {
  const roles: Entry[] = cv.experience.map((e) => {
    const [start, end] = range(e.dates);
    return { kind: "work", title: e.title, org: e.company, dates: e.dates, loc: e.loc, sub: e.sub, bullets: e.bullets, start, end, children: [] };
  });
  const degrees: Entry[] = cv.education.map((e) => {
    const [start, end] = range(e.dates);
    return { kind: "edu", title: e.degree, org: "", dates: e.dates, loc: "", sub: e.school, bullets: e.bullets, start, end, children: [] };
  });
  const newestFirst = (a: Entry, b: Entry) => b.end - a.end || b.start - a.start;
  const top: Entry[] = [...degrees];
  for (const r of roles) {
    const parent = degrees.find((d) => r.start >= d.start && r.end <= d.end);
    (parent ? parent.children : top).push(r);
  }
  for (const d of degrees) d.children.sort(newestFirst);
  return top.sort(newestFirst);
}
