import data from "../content/facts.json";

type Fact = { value: string; needle?: string; repo: string; path: string; line?: number };
type Repo = { slug?: string; sha?: string; note?: string; kind?: "cv"; href?: string };
const facts = data.facts as Record<string, Fact>;
const repos = data.repos as Record<string, Repo>;

const get = (id: string): Fact => {
  const f = facts[id];
  if (!f) throw new Error(`facts.json has no fact "${id}"`);
  return f;
};

/** The display value of a fact. Unknown ids fail the build. */
export const fact = (id: string): string => get(id).value;

/** GitHub permalink to the line (or file) a fact comes from, at its pinned commit. */
export const source = (id: string) => {
  const f = get(id);
  const r = repos[f.repo];
  if (r.kind === "cv") return { href: r.href ?? "/Shivansh_Chauhan_CV.pdf", label: "CV", path: f.path, pending: false };
  const href = `https://github.com/${r.slug}/blob/${r.sha}/${f.path}${f.line ? `#L${f.line}` : ""}`;
  const file = f.path.split("/").pop() ?? f.path;
  return { href, label: f.line ? `${file}:${f.line}` : file, path: f.path, pending: Boolean(r.note) };
};

export const repoUrl = (key: "fin" | "agt") => `https://github.com/${repos[key].slug}`;
export const fileUrl = (key: "fin" | "agt" | "run", path: string) => `https://github.com/${repos[key].slug}/blob/${repos[key].sha}/${path}`;

/** Replaces {{fact.id}} tokens in copy with their values; an unknown token fails the build. */
export const fill = (text: string): string => text.replace(/\{\{([\w.]+)\}\}/g, (_, id: string) => fact(id));

/** Minimal inline markdown for CV text: **bold** only. Input is trusted repo content; it is escaped first. */
export const bold = (text: string): string =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
