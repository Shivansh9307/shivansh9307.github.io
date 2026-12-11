// Derives src/content/cv.json (experience, education, skills, summary) from the CV source, master.json.
// The CV PDF and this site then say the same thing, because they are built from the same file.
//
//   node scripts/sync-cv.mjs           write src/content/cv.json
//   node scripts/sync-cv.mjs --check   exit 1 if cv.json differs from what master.json gives (skip if absent)
//
// master.json lives outside this repo (Job_application/tools, rendered to PDF by gen_pdf.py).
// Its path comes from CV_MASTER or the default relative path below. Contact details are not copied.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const master = process.env.CV_MASTER || resolve(root, "../../../Claude/Job_application/tools/master.json");
const out = resolve(root, "src/content/cv.json");
const check = process.argv.includes("--check");

if (!existsSync(master)) {
  console.warn(`sync-cv: ${master} not found; ${check ? "skipping the CV check" : "nothing written"}`);
  process.exit(check ? 0 : 1);
}
const m = JSON.parse(readFileSync(master, "utf8"));
const sentence = (t) => t.charAt(0) + t.slice(1).toLowerCase();
const cv = {
  headline: m.headline,
  summary: m.summary,
  skills: m.skills.map(([group, items]) => ({ group, items })),
  experience: m.experience.map((e) => ({ title: e.title, company: e.company, dates: e.dates, sub: e.sub, loc: e.loc, bullets: e.bullets })),
  education: m.education.map((e) => ({ degree: e.degree, school: e.school, dates: e.dates, bullets: e.bullets ?? [] })),
  // "INDEPENDENT ANALYTICS PROJECTS | JAN 2025 – PRESENT" -> "Jan 2025 – present", shown beside the site's Projects heading.
  projectsDates: sentence(m.projects_title.split("|")[1].trim()),
  projects: m.projects.map((p) => ({ name: p.name, url: p.url, stack: p.stack, tagline: p.tagline, bullets: p.bullets })),
};
const text = JSON.stringify(cv, null, 2) + "\n";
if (check) {
  // Git on Windows (core.autocrlf) checks the file out with CRLF; only content counts, not line endings.
  const current = existsSync(out) ? readFileSync(out, "utf8").replace(/\r\n/g, "\n") : "";
  if (current !== text) {
    console.error("sync-cv: src/content/cv.json is out of date with master.json; run npm run sync:cv");
    process.exit(1);
  }
  console.log("sync-cv: cv.json matches master.json");
} else {
  writeFileSync(out, text);
  console.log(`sync-cv: wrote ${out}`);
}
