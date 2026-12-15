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
The corpus also holds two generated passages: "Profile · Current role and status" from `src/content/status.json` (the
owner's current role and job search, as on LinkedIn; edit by hand) and a "CV · Timeline" of roles and study, newest first.
`PINS` in `search-options.js` puts them first for current-role and years-of-experience questions (prompt rule 9).
Revision 15: the recruiter FAQ (`src/content/faq.json`, owner-reviewed, many phrasings per entry; the build stops if an
answer holds a number its `from` sources don't), meaning search (`gemini-embedding-001` vectors in `corpus.json`, fused with
BM25; `vectors.js`, `embed.ts`) and agentic search (Gemini's `search` tool, at most 2 rounds, passages numbered on from
[C13]; `providers/gemini.ts`). Prompt rule 10: read casual wording for its meaning; general knowledge explains terms, never
facts about Shivansh. The corpus build needs the Gemini key for embeddings (`worker/.dev.vars`). Free tier: 1,000 embed
requests a day (each text counts; shared with the live Worker's query embeddings); a full corpus is about 850. A per-day 429
pauses the build (exit code 2, cache kept, `corpus.json` untouched): rerun after the reset. Details in `worker/README.md`.
After changing `status.json`, `faq.json`, the CV or a repo SHA: `npm run ai:index`, then `npx wrangler deploy` in
`worker/` (a push to `main` deploys only the site, not the Worker). Eval: `node ai/eval/retrieval.mjs --vectors`.
Certifications: `status.json` `certifications` is the owner's complete list (none held; PL-300 in progress) and feeds the
`certifications` FAQ entry (source `profile`, chip "Profile"). It is pinned for credential words and exam codes (`EXAM_CODE`
in `search-options.js`), and prompt rule 11 answers a missing credential with a cited "no". The rule covers credentials only: an
unmentioned tool is still refused. `check.ts` lets an answer echo an exam code the visitor typed. Keep the list current when a
certification is booked or passed.
Revision 16 (AI questions):
- **Sources.**
  - `src/content/ai.json` is the owner's own reviewed statement of AI tools, guardrails, how Ask was built, and the other projects. It is incomplete by design.
  - It becomes three "Profile" passages (`build-index.mjs`). They are pinned for AI words (`PINS` in `search-options.js`): never a bare "agent"/"agents", no "prompt", no "ai" after "to".
  - `faq.json` source `ai` checks FAQ figures against it. An FAQ entry may set its own `href`.
  - Write it with "Shivansh", never "you"/"your". Tie a tool to a project only when that project's pinned README says so: Halcyon is never linked to Data Goblins or agent skills, and UK Group Finance is neither claimed nor denied as AI-built.
  - A FAQ entry's `from` may name a README-only repo (`hal`, `mcp`, `atl`, `rag`): that README at its pinned SHA is the source and the link. `halcyon-tools` (from `hal`) answers which tools built Halcyon and "Did Halcyon use Data Goblins skills?" ("does not mention"). Prompt sentences forbidding Profile passages for project questions cost ai-06 its citations (4/10 and 2/10), so this is an FAQ fix, not a prompt rule.
  - The Worker logs each refusal's reason (`ask refused: …`, from `finalise`'s `reason`), never the question or the answer.
- **README-only repos.** Four more repos are indexed as README only, at pinned SHAs in `facts.json`: `hal` (Halcyon FP&A, `HAL_REPO`), `mcp` (Power BI MCP vs Claude dashboards, `MCP_REPO`), `atl` (Atlas Analytics, `ATL_REPO`) and `rag` (RAG document chat, `RAG_REPO`).
  - Only the two case studies' READMEs get the ranking boost.
  - Ask may quote Atlas figures from its cited README. Site copy still doesn't repeat the Atlas graphic's counts.
  - A missing local clone of **any** repo makes check-facts skip **all** checks, so keep all six clones on the build machine.
- **Prompt.** Rule 12 covers AI questions: the tools list is not complete, so a tool no passage names is never one Shivansh "doesn't use". Profile tools are never linked to a project whose passage doesn't name them. Ask's answers come from Gemini.
- **Evals.** `run.mjs` items may carry `exclude` (terms a correct answer must never contain). `--cat`, `--ids`, `--file` and `--repeat N` run a subset N times, with a per-item pass rate. Compare adversarial items over 5 runs, not 1: single runs flip. An excluded phrase doesn't count after "not mention/say/cover/state" in the same sentence with no "but"/"however" between (`grade.mjs`); still read every failure by hand. `regrade.mjs <report>` re-grades saved answers offline. `--save <file.jsonl>` keeps each answer as it arrives; at Google's daily limit `run.mjs` stops, writes the partial report and exits 2, and the same command resumes. Known issue, older than revision 16: cert-03 (DP-600) sometimes answers "no certifications" without naming the exam (4/5 before, 3/5 after); correct and cited, not fixed. fin-04 is refused (no citation) about 1 run in 5, on revision 16 too. Seen live after revision 16: "List all his AI skills" (short wording) names guardrails only as "LLM evaluations and guardrails", while ai-09's wording gets them in full; model choice, not retrieval; not fixed. On the same wording, 2 of 5 answers broke rule 8 (a bullet list; one well over 150 words); the panel doesn't render lists, so bullets show as raw markers. Not fixed; a possible later fix is to turn list lines into prose in the Worker before `check.ts` runs. `--stop-at N [--offset K]` stops a run before the main key's Google calls reach N (K: calls another local Worker made that day).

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
  nothing unrolls or autoplays. Astro scopes `.js` in component styles too: write `:global(.js) .x`.
- A chip figure that is exactly one `{{fact.id}}` token gets a provenance popover (`ProvenanceLink.astro`); popover ids
  are `prov-<fact id>`, so pass `uid` if one fact gets two popovers on the page.
- Case-study clips (revision 8): each study's band is a chapter index (`CaseStudy.astro`). On fine pointers at
  ≥960px, hovering a row previews its clip in a scroll frame, and clicking that frame opens the chapter it shows;
  opening a row shows a modal theatre `<dialog>` whose frame unrolls (`src/lib/theatre.ts`). No poster loads until the index
  nears the viewport. Without JS, the index shows every chapter's full text. Autoplay (revision 10): when the index
  comes into view, chapter 1 plays muted with a progress bar in the preview frame at ≥960px (phones: see touch screens
  below); it pauses off screen and resumes on return, and hovering another row switches chapter.
  Nothing autoplays under reduced motion or Save-Data (`mayAutoplay()` in `theatre.ts`).
- Touch screens (revision 14): no hover, so the item crossing the middle of the viewport stands in for the pointer
  (`watchCentre` and `touch` in `src/lib/centre.ts`, which sets `.is-centre`). In the chapter index the centred chapter
  makes the index move and plays muted in its own thumbnail on phones (one clip at a time, each built only when first
  centred) or drives the preview frame at ≥960px; the gallery does the same with its page rows. Mouse users are unchanged.
- Report gallery (revision 9): `src/content/reports.ts` lists the finance report's committed page captures;
  `node scripts/reports.mjs` copies them byte for byte from the pinned SHA into `src/assets/reports/` (and the two
  earlier-project previews from `origin/main` into `src/assets/archive/`, plus the Halcyon and MCP Overview pages from
  their clones at the `hal`/`mcp` SHAs). Re-run it after moving `fin`'s, `hal`'s or `mcp`'s SHA. Known issue: the
  `origin/main` step fails since the rebuild replaced `main` (the two files are already in `src/assets/archive/`). Each page
  is an existence-only `fin.shot_*` fact. Captions carry no figures. Clicking the preview image opens the page it shows.
- Scroll frames (revision 11, after siman.li): every picture frame is a handscroll. Markup `.scroll > .scroll-in` plus
  `i.rod.rod-l` / `i.rod.rod-r`; the registered property `--u` (0 rolled up, 1 open) drives the clip and the rods
  (`global.css`, timing tokens `--unroll-ease` / `--unroll-dur`). Frames are open without JS. In-page previews (chapter
  preview, gallery preview) unroll once when first seen; `.peek-card` hover cards unroll on hover; the theatre, the
  report viewer and the hero's full-size `#shot` unroll on open via `src/lib/scroll.ts` (`unroll`). Closing is
  siman.li's quick fade, layered (`rollUpAndClose`, revisions 12 and 13): the frame starts rolling up while the picture
  fades out in 0.3s and the dialog's own backdrop in 0.48s (pass the backdrop as `bg`), so it vanishes mid-roll without
  the whole screen snapping from dark to light. The enlarged headshot `#photo` is a vertical hanging scroll (`.hang`:
  rollers top and bottom, the bottom one drops over 1.2s; JS sets `--ph`). `html { scrollbar-gutter: stable }` stops
  the page shifting sideways when a dialog's scroll lock (`html.theatre-open`) hides the scrollbar: don't remove it.
  Don't put crop marks back.
- Hero headline (revision 13, after siman.li's typewriter): "I prove it." types itself out at 80ms a letter after
  the other words rise, with an upright mono "_" caret that blinks every second (`index.astro`: one `.ch` span per
  letter, revealed by the `is:inline` script right after the h1, so it runs before first paint). Letters are hidden only
  by opacity and the caret has zero net width (negative margin, `letter-spacing: 0`), so nothing reflows. No JS or
  reduced motion: the full sentence, caret at rest.
- Provenance popovers are `display: none` while closed and are placed only when they open (`motion.ts`). Don't
  measure them all at load again: that forced a full-page layout per popover.
- Delivered for employers (`Delivered.astro`): paid-role outcomes, each a `cv` fact. Add a figure there by adding its
  `cv.*` fact first. Since revision 10 it sits after the evidence trail as a closed `<details class="fold">`; both use
  the shared `.fold` styles in `global.css`. Keep it closed by default.
- The hero dashboard is the finance repo's `screenshots/01_executive_summary.png` (the IBCS-informed redesign at
  08e5ed8, via `reports.mjs`); its caption says "IBCS-informed" as plain text (no link, by request), backed by the
  `fin.ibcs` fact.
- Hover previews (`.peek-card` in `global.css`, fine pointers at ≥960px): Earlier projects (`src/assets/archive/`; Halcyon FP&A and Power BI MCP vs Claude first, each showing its
  repo's committed Overview page) and
  the Contact links (`src/assets/contact/`): LinkedIn and GitHub captured from the live profiles (LinkedIn: a
  Claude in Chrome screenshot of the signed-in profile at 1280px with the edit buttons hidden, cropped 68,76 793×420 to the
  top card, no "Open to" items), and Email showing the owner-supplied Gmail picture `gmail-preview.jpg`. On touch screens they sit under their links and unroll once when half on screen (`motion.ts`). Re-capture if a profile changes. The Atlas graphic is owner-supplied and its counts are not in
  `facts.json`, so don't repeat them in text.
- Analytics: GoatCounter in `src/layouts/Base.astro`. `count.js` does not count on localhost by design.
- `dist/` is wiped on every build; never leave hand-placed files there. Source assets go in `src/assets/` or `public/`.
