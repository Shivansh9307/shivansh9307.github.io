# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository overview

Single-page portfolio for Shivansh Chauhan (Data & BI Analyst, London), aimed at UK hiring managers. GitHub Pages **user
site**: `.github/workflows/deploy.yml` builds and deploys on push to `main` (Node 20, `npm ci`). The git repo is
`shivansh9307.github.io/` inside the `Portfolio website/` folder; run npm from the repo directory.

The page shows two projects, each a case study with chapter clips, a "what it proves" table and a data note:
**UK Group Finance Reporting** (repo `uk-group-finance-reporting`, real public data, OGL v3) and the **Autonomous BI
Engineering Agent** (repo `autonomous-bi-engineering-agent`, synthetic data). Older repos appear only as a plain
"More on GitHub" list with no figures. The design history (revision 7 is this rebuild) is in `DESIGN_NOTES.md`.

## Commands

- `npm run dev` (http://localhost:4321) · `npm run build` · `npm run preview`
- `npm run build` = `check-facts` → `astro build` → `check-secrets`. All three must pass.
- `npm run shots [-- --reduced]` needs dev or preview running. Pages taller than ~16k px repeat in full-page captures
  (a Chrome limit); capture sections by locator instead.
- `npm run og` (standalone) regenerates `public/og.png` from `facts.json`; re-run if the hero line or its chips change.
- `npm run check:links` after a build. Permalinks to an unpushed commit are reported as "resolve after push".
- `npm run sync:cv`, `npm run ai:index`, `npm run encode`: see below.
- Worker: `cd worker && npm test` (offline checks), `npx wrangler dev`. Deploy steps are in `worker/README.md`.
- Playwright scripts fall back to the installed Chrome if the bundled Chromium is missing.
- npm install warns about esbuild's blocked postinstall; the build works without it.

## Evidence rules (the point of the site)

- **Every figure comes from `src/content/facts.json`**: `{value, needle, repo, path, line}` against a pinned SHA per repo.
  Copy uses `{{fact.id}}` tokens (`fill()` in `src/lib/facts.ts`); an unknown id fails the build. `check-facts` verifies
  each needle is still on its line in the local clones (`FIN_REPO`, `AGT_REPO`, or the relative defaults). In CI there
  are no clones, so it skips itself; it is enforced on the machine that builds. To add a fact: add the entry, run
  `node scripts/check-facts.mjs --fill`, then use the token. CV figures (the hero's job outcomes) use the `cv` source:
  `kind: "cv"`, checked against `src/content/cv.json` in this repo instead of a clone.
- To move to a newer commit of a repo, change its `sha`, run `--fill`, and fix any needle that no longer matches.
  The `run` repo entry is the REQ-003 evidence commit on branch `evidence/req-003-run`.
- **Synthetic data is said plainly** wherever a figure from it appears (agent project; the finance project's two
  registered synthetic tables). Do not drop the data labels or data notes.
- **Say what is not proved**: the finance service route is "designed, not run"; the agent's RLS uses a `CUSTOMDATA()` shim.
  Keep those statements while they are true.
- No em dashes in the CV. HCLTech title is always "Senior Analyst". Title everywhere: "Data & BI Analyst".
- Use names, not gendered pronouns, in generated copy and Ask answers.

## CV

The CV source is `C:\Users\Shivansh\Projects\Claude\Job_application\tools\master.json`, rendered by `gen_pdf.py`
(`python gen_pdf.py cv master.json ../Shivansh_Chauhan_CV_master.pdf`), then copied to `public/Shivansh_Chauhan_CV.pdf`.
`npm run sync:cv` writes `src/content/cv.json` (experience, education, skills, projects; never contact details), which the
Experience, Skills and Education sections render. `check-facts` fails if `cv.json` is stale against `master.json`.

## Media

Chapter clips live in `public/media/{finance,agent}/<nn-slug>-{1080,720}.webm`, `-720.mp4`, `-poster.{avif,webp}`.
Captions are generated from `cues` in `src/content/studies.ts` by `src/pages/media/[study]/[slug].vtt.ts`.
Masters are rendered in the `motion_videos` repo (branch `portfolio-chapters`: `src/portfolio/*`, compositions `FinCh*` and
`AgentCh*`) with `npx remotion render src/index.ts <id> out/portfolio/<id>.mp4 --codec=h264 --crf=16`, then
`npm run encode -- --masters <motion_videos>/out/portfolio --ffmpeg <ffmpeg.exe>` (system ffmpeg via winget Gyan.FFmpeg).
Every on-screen figure must match the evidence; record changes in `docs/rebuild/media-provenance.md`. No count-ups through
values the model never held. Budgets: ≤3 MB per 1080p AV1 clip. `media-src/` (gitignored) holds sources and reports.

## Ask panel and Worker

Ask is a floating chat dock, not a page section: `src/components/AskDock.tsx` (Preact, `client:idle`, mounted once after the
footer) holds the amber sparkle launcher ("Ask AI (Beta)", a pill at every width) and a `<dialog id="ask">` (non-modal card on desktop, modal bottom sheet below
760px). Any element with `data-ask` opens it (`data-ask="finance"|"agent"` puts that project's starters first; otherwise
the project at mid-viewport wins); `/` opens it too. The chat body is `src/components/Ask.tsx`; styles in `src/styles/ask.css`;
the sparkle SVG in `src/lib/sparkle.ts`. It posts to `PUBLIC_ASK_ENDPOINT` (locally: `.env.local`); empty, capped or failing
means it shows the prepared, hand-cited answers in `src/content/ask.ts` (each tagged with a `topic`). The evidence trail is
its own section, `#evidence`, readable without JS. One model, no switch: every answer comes from Gemini 3.5 Flash-Lite
(`GEMINI_MODELS` in `wrangler.toml` lists only it; the page sends no model key). Beside the send button, a Colab-style ring
shows "Gemini 3.5 Flash-Lite" and this visitor's share of today's questions (`you` against `PER_IP_DAILY`; the tooltip gives the
count and the reset time from the Worker's `resetsAt`, in local time). The header's usage button shows the shared limits only:
Flash-Lite's requests to Google and site-wide questions (`DAILY_LIMIT`). Counts come from `GET /usage` and each answer; daily
counters are keyed by the Pacific date. Model limits are per Gemini model id (`GEMINI_LIMITS`), and the Worker counts every
call it sends to Google (retries included), as AI Studio does; calls made outside the Worker (the eval judge: give it
`GEMINI_JUDGE_KEY`) don't appear. `GEMINI_API_KEY_STANDBY` is used only when the main key is missing or rejected, never to get
past a 429 or a daily limit (Google's anti-circumvention terms). Each key is its own AI Studio project: counts and day-limit
markers are kept per key, and the panel and "used up" checks follow the key in use (`k:<day>`). The key goes in `worker/.dev.vars`,
never the tracked `.dev.vars.example`. The Worker (`worker/`) retrieves from
`worker/src/corpus.json` (built by `npm run ai:index` from the repos at their pinned SHAs and `cv.json`), calls Gemini (default,
free tier) or Claude Sonnet 5.5 (`PROVIDER=anthropic`, monthly cap), then `check.ts` validates citations and numbers.
**Never put a key in this repo or the client bundle**; keys are Worker secrets. `check-secrets` scans `dist/` and tracked files.
`search-options.js` is shared by the corpus builder and the Worker; change both sides together by editing that one file.

## Stack notes

- Astro 5 static, `base: "/"` because this is a *user* site served from the domain root.
- Tokens are CSS variables in `src/styles/tokens.css` (Ledger palette, plus semantic aliases such as `--accent` and
  `--border` that point at it; change a colour in the first block). **Two font families only**: Newsreader (roman and
  italic, `wght`, not `opsz`: the opsz file is 2.3× larger and cost mobile LCP) for everything read, JetBrains Mono for
  labels, figures, sources and controls. Don't add a third. `tokens.css` also defines metric-matched fallback faces
  (`size-adjust` over Georgia, Times New Roman, Consolas) that keep the font swap from shifting layout; re-measure them
  if a family changes.
- Motion: CSS and small scripts only. `src/lib/motion.ts` (run from `Base.astro`) handles reveals, the nav's scrolled
  state and section highlighting (`GROUP_IDS` maps each nav link to its sections), the scroll hairline fallback and the
  provenance popovers. `.reveal` content is visible without JS and under reduced motion. Under `prefers-reduced-motion`
  nothing grows or autoplays. Astro scopes `.js` in component styles too: write `:global(.js) .x`.
- A chip figure that is exactly one `{{fact.id}}` token gets a provenance popover (`ProvenanceLink.astro`); popover ids
  are `prov-<fact id>`, so pass `uid` if one fact gets two popovers on the page.
- Case-study clips (revision 8): each study's band is a chapter index (`CaseStudy.astro`). On fine pointers at
  ≥960px, hovering a row previews its clip in a crop-mark frame; opening a row shows a modal theatre `<dialog>` whose
  frame grows out of the preview or the row's thumbnail (FLIP, `src/lib/theatre.ts`). No poster loads until the index
  nears the viewport. Without JS, the index shows every chapter's full text.
- Hero ridgelines: `src/content/landscape.json` is generated by `node scripts/landscape.mjs` from the finance repo at
  its pinned SHA. Re-run it after moving `fin`'s SHA; `check-facts` fails while it is stale.
- Analytics: GoatCounter in `src/layouts/Base.astro`. `count.js` does not count on localhost by design.
- `dist/` is wiped on every build; never leave hand-placed files there. Source assets go in `src/assets/` or `public/`.
