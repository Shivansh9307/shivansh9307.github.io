# DESIGN_NOTES — Shivansh Chauhan portfolio

Working log for the PLAN → BUILD → SCREENSHOT → CRITIQUE → REFINE loop.
Audience: UK hiring managers screening for governance/risk/audit-adjacent and applied-AI data roles.
The one job: *"this person builds trustworthy, governed data systems and is hands-on with modern AI tooling responsibly — interview him."*

---

## Token system (v1 — Cycle 1)

### Palette — "Audit-grade dark" (data + precision + craft)

Dark-first: reads as a well-lit analytics console, not a template. Harmonises with the
portrait (navy suit, warm bokeh). Chart-mark accents were **validated with the dataviz
palette validator** (OKLCH lightness band, chroma floor, CVD ΔE, WCAG contrast) against
the ink surface — all four PASS.

| Token | Hex | Name | Role |
|---|---|---|---|
| `--ink-950` | `#060A12` | Ink | page base |
| `--ink-900` | `#0B1120` | Ledger | panels/cards |
| `--ink-800` | `#141C30` | Graphite | raised panels, pills |
| `--line` | `#22304A` | Gridline | hairlines, borders (used at 40–100% alpha) |
| `--chalk` | `#EDF2F7` | Chalk | primary text |
| `--slate` | `#93A1B7` | Slate | secondary text |
| `--teal-400` | `#4FD6C2` | Signal Teal (display) | large display accents, links, glows (text-level only) |
| `--teal-600` | `#0FA08D` | Signal Teal (mark) | chart marks, canvas lines — validated |
| `--amber-400` | `#F2B457` | Annotation Amber (display) | eyebrow highlights, markers (text-level only) |
| `--amber-600` | `#C08427` | Annotation Amber (mark) | chart marks — validated |
| `--blue-500` | `#6B8AEE` | Plot Blue | chart mark #3 — validated |
| `--rose-500` | `#E0506B` | Risk Rose | risk states in Radar demo — validated |

Rule: *display* tints (`-400`) are for text-scale accents on ink only; *mark* shades
(`-600`) are the only colours allowed on data marks. Status colours (Risk Rose) reserved
for risk semantics, never decoration.

### Type

- **Display:** Space Grotesk 500/700 — precise, slightly technical grotesque. Oversized hero via `clamp(3rem, 9vw, 7.5rem)`.
- **Serif accent:** Fraunces italic (opsz auto) — the "human hand" inside the machine; used for rotating hero word + select editorial emphasis (Monks-style mixed headline).
- **Mono:** IBM Plex Mono 400/500 — eyebrows, data labels, stats, nav. The "chart annotation" voice.
- Body: Space Grotesk 400 at 1.05rem/1.7, Slate.

### Spacing & layout

- Container `max-w-[1200px]`, gutter `clamp(1.25rem, 5vw, 4rem)`.
- Section rhythm: `py-28` desktop / `py-20` mobile; every section opens with a mono eyebrow + rule line.
- Radius: cards 1rem, pills full. Borders: 1px `--line`, hover → teal at 40%.

### Signature element — "chart annotation" motif

The whole page reads like a governed analytics artefact: mono eyebrow labels with
plotted-point markers (`◆ 01 — ABOUT`), thin rule lines, axis-tick dividers, and an
ambient canvas of flowing chart-lines + grid dots behind the hero. One motif, reused
everywhere — this is the anti-template move.

### Motion principles

- Reveal = mask/clip + translate, 0.6–0.9s, custom ease `[0.22, 1, 0.36, 1]`.
- Hero: word-by-word stagger (80ms); rotating word every 1.15s after a 1.6s first-word hold, 0.35s clip swap (was 2.6s / 0.55s — see revision 5).
- Everything gated by `useReducedMotion`; canvas pauses on `prefers-reduced-motion` and `document.hidden`.
- Micro-interactions ≤ 200ms; hover lift 4px max. No parallax soup.

---

## Cycle 1 — PLAN

Scope: scaffold, tokens, Nav (sticky pill), Hero (staggered mixed-type headline,
rotating word, pulse badge, annotated portrait, hand-drawn scroll cue), AmbientCanvas
(flowing chart-lines + dot grid), section placeholders, screenshot tooling.

Assets: portrait resized/compressed → `src/assets/portrait.jpg`; CV → `public/Shivansh_Chauhan_CV.pdf`.

## Cycle 1 — CRITIQUE (screenshots @1440 + @375)

Five flaws found:
1. **Mobile nav overflowed** — HOME/CONTACT clipped at 375px. → Fixed: responsive type/padding (0.58rem mono, tighter tracking below `md`); all six items now fit.
2. **Ambient canvas invisible** — page read as flat black; signature effect lost. → Fixed: raised line alphas (0.5/0.34/0.28), primary line 2px, brighter dots, vignette relaxed (0.82→0.05 edge).
3. **Accidental headline wrap** — "you can / defend." broke ugly. → Fixed: `whitespace-nowrap` group + clamp max 5.6→5.1rem.
4. **Scroll cue read as a scribble**, not a gesture. → Redrawn larger (44×64) with a real loop; still the weakest element — revisit in a later cycle.
5. **Portrait floated** — dead space, widowed coordinate caption. → Fixed: 480px crop, bottom corner ticks, single-line caption.

**Chanel rule removal:** the `52.4862° N` coordinate label — cryptic decoration that explained nothing.

Carry-forwards: scroll cue quality; no portrait presence on mobile (revisit when page has full content); canvas could earn more character behind the type side.

---

## Cycle 2 — BUILD: StatsBar + About + Skills · CRITIQUE

Five flaws found:
1. **Section h2s never appeared** — root cause: IntersectionObserver clips targets by `overflow:hidden` ancestors, so a span translated 110% inside its mask never intersects → `whileInView` never fires. → Fixed: observer moved to the `motion.h2` mask, child animated via variant propagation. **Rule for all future mask reveals: observe the mask, animate the child.**
2. **Full-page screenshots captured pre-reveal state** (opacity-0 sections, counters at 0) — harness now walks the page to fire observers before capturing.
3. **Journey arrow was typed dashes** (`─────▶`) — read as placeholder text. → Replaced with a self-drawing SVG line (pathLength) + fading arrowhead.
4. **About dead space** — left editorial column much taller than facts column leaves an asymmetric hole; acceptable at this stage, revisit in polish cycle.
5. **Stats labels a touch washed** at 0.8rem slate — legible but low presence; revisit with polish cycle contrast pass.

**Chanel rule removal:** none added this cycle; decoration count held flat (dash-arrow replaced, not augmented).

Carry-forwards: About rhythm, stats label presence, scroll-cue quality.

---

## Cycle 3 — BUILD: Projects + Radar console (the centrepiece) · CRITIQUE

The console works: scripted loop (bronze→silver→gold pulses → Claude extraction →
network-risk 0.82 flips rose → amber CHECKPOINT with functioning Approve/Reject →
audit-commit line → restart). Honestly labelled `SIMULATED WALKTHROUGH`; demo figures
(1,204 filings, 0.82 score, conf 0.97) are illustrative mock-UI data, marked as such
in the UI itself. All data-mark colours from the validated quartet; labels wear text
tokens per the dataviz rules.

Five flaws found:
1. **Risk score read `0.00` pre-computation** — looked like a broken metric. → Now `—.——` at 60% slate until the risk step fires.
2. **Mobile console header wrapped badly** ("RADAR CONSOLE" over two lines beside the pill). → Pill collapses to `SIMULATED` below `sm`; label no-wrap.
3. **◆ marker crept onto every card eyebrow** — motif fatigue. → *Chanel rule removal:* ◆ now reserved for section openers only.
4. **Supporting card tag rows land at differing heights** — `mt-auto` pins them; accepted (equal-height cards would demand padded voids).
5. **About dead space persists** — still deferred to the polish cycle, now on a named list.

---

## Cycle 4 — BUILD: Experience timeline + Contact + Footer + cursor accent · CRITIQUE

Timeline uses the annotation motif (rotated-square nodes on a hairline rail, mono date
column, tick-dash bullet markers); all bullets CV-verbatim in substance. Contact wires the
real mailto/LinkedIn/GitHub/CV. Cursor is an accent ring (native cursor kept — replacing
it entirely is a usability tax).

Five flaws found:
1. **Email CTA renders SHOUTY** — `uppercase` mono turns the address into a wall; emails read as lowercase. → Fix in cycle 5: MagneticButton accepts a class override.
2. **Scroll cue still reads as a "6"** — third strike; redesign properly in cycle 5.
3. **Section paddings inconsistent in feel** — py-32 everywhere makes sparse sections (About) feel emptier than dense ones; unify tighter in cycle 5.
4. **Stats numbers could carry more scale** at 1440 — the band reads slightly meek between the cinematic hero and editorial About.
5. **Demo feed duplicates lines across loop restarts in long screenshots** — cosmetic, only visible in stitched captures; keys are cycle-scoped so no React issues. Accepted.

---

## Cycle 5 — POLISH · CRITIQUE

Applied:
1. Email CTA now true lowercase (deterministic `caps={false}` prop — the earlier `normal-case` override depended on Tailwind utility order and couldn't be trusted).
2. Scroll cue redrawn third time: single confident S-curve arrow — finally reads as a hand gesture, not a "6".
3. Section rhythm unified `md:py-32 → md:py-28`; sparse sections no longer feel hollow.
4. Stats numbers raised to 3.4rem at desktop — the band now holds its own between hero and About.
5. **Chanel rule removal:** the amber third chart-line in the ambient canvas — colour noise without meaning. Two series (teal/blue) remain.

Remaining nits, judged acceptable: fixed nav floats over content while scrolling
(translucent + blur, standard pattern); supporting-card tag rows sit at differing
heights (honest content beats padded voids).

**Cycle 5 verdict: no major flaws remaining** → proceed to final accessibility /
reduced-motion / mobile / production pass.

---

## Final pass — accessibility · reduced motion · mobile · production

- **Keyboard**: tab order verified with Playwright — skip-link → nav (6) → hero CTAs →
  scroll cue → demo controls → contact links; all 14 stops report a visible
  `:focus-visible` outline (2px teal, offset 3).
- **Reduced motion**: full-page capture under `prefers-reduced-motion: reduce` shows the
  complete static page — canvas renders one still frame, counters land on final values,
  the Radar console renders its full end-state snapshot. Nothing is missing, nothing moves.
- **Mobile 375px**: full-page audit clean — nav fits, headline holds three lines, console
  stacks, timeline and contact readable. Portrait remains desktop-only by design.
- **Production**: `vite build` clean — 95.8 kB gzip JS, 6.8 kB gzip CSS, 189 kB portrait
  JPEG; fonts load `display=swap`; canvas pauses when the tab is hidden. Preview serves the
  correct title and the CV PDF answers 200.
- **Deploy**: `.github/workflows/deploy.yml` builds and publishes to GitHub Pages on push
  to `main`.

### TODO: verify (illustrative / assumed values)

- Radar console figures — `1,204 filings`, risk `0.82`, threshold `0.75`, `14 fields`,
  `conf 0.97`, company number `07098213` — are **mock UI data**, labelled `SIMULATED` in
  the interface. Swap for real platform output if desired.
- "PL-300 expected 2026" and "open to hybrid / remote UK" — confirm current status.
- Everything else (45% / 50% / 30% / 12 platforms / dates / titles) is CV-verbatim.

### What makes this design distinctive

1. **One metaphor, carried all the way down**: the page reads as a governed analytics
   artefact — mono annotation eyebrows with plotted markers, hairline rules, axis-tick
   bullets, a portrait framed like a plotted figure ("Fig. 01"), and an ambient canvas of
   drifting chart-lines. No stock decoration; every ornament is a chart element.
2. **The centrepiece argues the candidate's thesis**: the Radar console doesn't just say
   "human-in-the-loop" — it stops and makes *you* approve the write. A hiring manager
   screening for governance instinctively gets it.
3. **Honesty as an aesthetic**: validated CVD-safe mark palette, CV-backed numbers only,
   and a visible `SIMULATED` tag on the demo — the site practises the governance it sells.
4. **Type with a hand in it**: precise Space Grotesk + mono carry the machine voice;
   Fraunces italic interrupts it exactly where a human judgement appears (rotating hero
   word, "a dashboard is only as good as the governance underneath it").

---

## Post-launch revision 1 (user feedback, 2026-07-13)

- Hero portrait now shows on mobile too (240px wide, 340px crop, stacked below the
  CTAs) — resolves the cycle-1 carry-forward, by user request.
- Portrait caption simplified to `◆ Shivansh Chauhan` — "Fig. 01" annotation and
  location dropped at the owner's preference; caption centres under the portrait on
  mobile, left-aligns on desktop.

---

## Post-launch revision 2 — CV sync + Atlas (2026-07-31)

Synced the site to the 2026-07-31 CV and to live GitHub project data.

**Two factual corrections.** Koru Green was labelled *"Green energy"* in the Experience
eyebrow and *"a green-energy startup"* in the About prose — inferred from the company
name. It is **music & media analytics** (royalty data); both are fixed. HCLTech's client
is named in full: Emirates Global Aluminium (EGA), Dubai.

**Experience restructured** to mirror the CV, which now folds portfolio work into a dated
`Data & BI Analyst — Independent Projects (Jan 2025 – Present)` entry rather than a
separate projects section. That entry carries the CV's disclosure verbatim in substance —
*"unpaid portfolio work, no client engagement, all code public on GitHub"* — rendered in
an amber-ruled `note` field. **Keep it.** An unlabelled portfolio entry sitting in a work
timeline reads as a client engagement, and the whole site argues for provenance; the
disclosure is the design, not a caveat on it. Added MSc Merit, the Amity BCom, and the
HCLTech figures the site never carried (10,000+ tickets/yr, ~20 hrs/month automated out,
SLA compliance mid-90s%).

**Projects: two co-flagships.** Atlas Analytics joins Compliance Radar at equal
hierarchy, **stacked, not side by side** — both demos are wide consoles and neither
survives half-width. `Flagship` is now a component rendered from a `FLAGSHIPS` array with
per-project blurbs in `BLURBS`. Supporting cards dropped from four to three, which also
fixes a standing layout bug (four cards in a `md:grid-cols-3` grid left an orphan on row
two). Removed: *Companies House ingestion engine* (not a separate project — it lives in
the `compliance-radar` repo and duplicated the flagship copy) and *TF-IDF sentiment
analysis* (no public repo, absent from the CV). Added *Food & Beverage sales analysis*.
Every project with a public repo now carries a `VIEW REPO ↗` link.

**New `AtlasReceipt` component** — the counterpart to `RadarDemo`, with a crucial
labelling asymmetry:

> `RadarDemo` is tagged **`SIMULATED`** in amber because its figures are illustrative mock
> UI data. `AtlasReceipt` is tagged **`REAL RUN · COMMITTED`** in teal because every figure
> is genuine output committed to `examples/churn-run` and `examples/blocked-run`. **Do not
> relabel either one, in either direction.** The site's entire argument is that it
> practises the provenance it sells; mislabelling real output as simulated is as damaging
> as the reverse.

Two flaws found and fixed during the cycle:

1. **The blocked run misstated its own failure.** First pass marked the held-out AUC row
   `in tol. = NO`. Wrong: analyst and red team both derived `0.4954` — they *agreed*. The
   run failed on **discrimination, not arithmetic**, which is the entire point of the
   example. All three tolerance checks now read YES, and the AUC sits in a separate rose
   `kicker` line above the veto. A table that can only express "someone disagreed" cannot
   express "everyone agreed and the answer was still worthless".
2. **Mobile hid the red-team column.** The checks were a `<table>` in an `overflow-x-auto`
   container; at 375px only ~239px is available inside the nested padding, so the
   analyst-vs-red-team comparison — the whole argument — scrolled off-screen. Now a `<ul>`
   that stacks with inline labels below `sm` and becomes an aligned grid above it. **Rule:
   content that carries the argument never goes behind a horizontal scroll.**

**StatsBar** re-cut to employed/academic evidence, since Projects now covers the portfolio
work twice over: 10K+ tickets/yr (EGA), 20 hrs/month automated out, 0.64 precision-recall
AUC (from 0.14), #1 regional rank. The old **"357% AUC lift"** was dropped — arithmetically
true (0.14 → 0.64) but it inflates a 0.5 absolute move, and stating the raw before/after is
more credible to the analyst audience this site targets. `useCountUp` gained an optional
`decimals` argument to render 0.64; default `0` preserves every existing call site.

**Chanel rule removal:** two project cards (ingestion engine, TF-IDF) — content that
existed to fill a grid rather than to make a point.

## Post-launch revision 3 — portrait swap (2026-08-19)

New hero headshot supplied by the user, replacing the office/glasses portrait. The source
was a 1254×1254 **square** studio shot (1.8 MB, and a PNG despite its `.jpg` name), while
the hero frame is a ~2:3 window (`max-w-[240px]`/`h-[340px]` mobile, `max-w-[320px]`/
`h-[480px]` desktop). Dropped in as-is, `object-cover` would have thrown away a third of the
width at load time and `object-top` would have become a no-op.

Instead the crop was taken at source: a centred 836×1254 2:3 slice, resampled to 800×1200
(2× the desktop display box) and re-encoded as real JPEG at q80 → **143 KB**, slightly under
the 188 KB it replaces. Headroom and face size land close to the previous framing, so the
corner ticks, scrim and `◆ Shivansh Chauhan` figcaption needed no adjustment; only the `width`
attribute changed (675 → 800), which exists to reserve layout space against decode-time shift.

## Post-launch revision 4 — CV re-sync + Northstar flagship (2026-09-05)

A new CV landed, and it repositions rather than refreshes. The headline moved from
`Power BI · SQL · Python · Dimensional Modelling` to `… | Causal Inference & Validation`,
and the profile now leads with analytics systems that *catch an expensive mistake before it
reaches a decision*. Hero prose, About's second paragraph and the meta description follow
that framing; the page `<title>` deliberately does **not** — it keeps "Power BI Developer &
Data Analyst" because that is what recruiters search for, and the title is the only string
doing SEO work here.

**Two load-bearing figures were retired.** `10,000+ tickets a year` (hero, About, StatsBar,
a project card) and `~20 hrs/month automated out` (StatsBar, project card) are both gone from
the CV. Under the content rule they had to go from the site the same day — a figure that no
longer traces anywhere is exactly the failure the site argues against. HCLTech's entry now
carries what the CV does carry: −15% repeat breaches QoQ, +8 points compliance, −18% repeat
incidents, 90%+ corrective-action closure, −30% manual reporting effort, and the mid-contract
BMC Remedy → ServiceNow migration.

**StatsBar was rebuilt** around what the work catches rather than how much of it there was:
`4` directors left after a definitional fix (down from 60), `19` loss-making promotions the
naive lift measure would have backed, `30%` of manual reporting effort cut, `0.64` PR-AUC
(4.6× up from 0.14). The last still needs `decimals: 2` — see revision 2.

### Northstar: a third flagship, and a third provenance label

Northstar leads the CV's Projects section, so it leads the site's: **Northstar → Radar →
Atlas**, all three stacked full-width. `NorthstarDemo.jsx` is a scripted walkthrough built on
RadarDemo's state-machine shape (STEPS array, `useInView` start, reduced-motion snapshot),
but the visual is an **estimate axis** — three marks on one scale, because the distance
between them *is* the argument — over a promotion grid that flips 19 loss-making marks to 10
profitable ones. Like the Radar checkpoint, it pauses and makes the visitor choose which
estimate funds the plan, auto-resolving to causal after 6s.

**The badge is new: teal `REAL RUN · SYNTHETIC ESTATE`.** Neither existing label was honest
here. Amber `SIMULATED` (Radar) would understate it — these are real committed figures, not
mock UI data. Plain `REAL RUN · COMMITTED` (Atlas) would overstate it — the 2.19M-row estate
is synthetic *by design*, generated with the true promotional effect recorded so every
estimate can be scored against a known answer. The third label says exactly that, and the
note under the console explains why the synthetic data is a feature. The site now carries
three provenance states; do not collapse them into two.

**Three numbers that must stay distinct.** `+126.7%` naive, `+96.4%` DiD-corrected, `+81.0%`
recorded truth.

> **Resolved 2026-09-11.** The CV was rewritten and now states all three explicitly; the
> paragraph below describes the *old* bullet and is kept as the record of why the rule
> exists. See "CV swap" at the end of revision 5.

The CV bullet compresses this to "+126.7% against a true +81.0% … removing
64% of the bias", which reads as though +81.0% were the corrected estimate. It is not; it is
the answer both estimates are scored against. Every surface that quotes one of these must
quote the axis, not the compression.

**Axis coordinate bug, caught in the 375px screenshot pass.** The axis rule was inset
(`inset-x-5`) while the marks and ticks were positioned as percentages of the full padded
box, so the scale and its rule disagreed — invisible at 1440px, obvious at 375px. Fixed by
wrapping every positioned child in an inner `absolute inset-x-5 inset-y-0` plot area so the
rule, the ticks and all three marks share one coordinate system. Any future mark added to
this axis goes inside that inner box.

### Skills

Restructured onto the CV's categories (BI & Visualisation / Data & Engineering / Analysis &
Modelling / Domain & Governance) plus an **AI & Automation** group the CV folds into Data &
Engineering — the site has room and the agent/LLM work is a selling point. New from the CV:
DuckDB, TMDL/PBIP, causal inference (DiD, IPW), regression, forecasting, optimisation &
simulation, CI/CD, agent orchestration, LLM cost governance, UK GDPR pseudonymisation.
Previously listed items not on the new CV (MS SQL Server, MySQL, Snowflake, Fabric, Power
Apps, Zapier, n8n, RLS, incremental refresh, deployment pipelines) were kept by the owner's
decision — they are user-supplied, not invented.

### TODO: verify (illustrative / assumed values) — revision 4 update

- Radar console figures remain **mock UI data** labelled `SIMULATED`; the CV's real Radar
  numbers now live in the Projects blurb and the timeline instead. Left deliberately: the
  console demonstrates the *mechanism*, and relabelling it would break the three-state
  provenance argument above.
- The old note's "45% / 50% / 30% / 12 platforms" line is stale — those figures are no
  longer anywhere on the site. Current numbers all trace to the 2026 CV or to a repo README
  (`northstar-causal-demand-analytics`, `compliance-radar`, `atlas-analytics`).
- "PL-300 expected 2026" is not on the site or the new CV. "open to hybrid / remote UK"
  still shows in About — confirm it still holds.

---

## Post-launch revision 5 — hiring-manager review (2026-09-10)

The site was read the way a hiring manager reads it: CV first, then the portfolio,
looking for mismatches. It scored well on craft and badly on two things — the
evidence was weighted toward unpaid work, and the page never showed the artefact
the roles are actually hiring for. This revision fixes what could be fixed in code;
the rest is listed under TODO below because it needs assets only the owner has.

### Role and title, settled

The owner confirmed the target role as **Data & BI Analyst**. "Power BI Developer"
is gone from `<title>`, the meta description and the hero badge — the site, the CV
headline and LinkedIn now say one thing. The hero badge also carries the
right-to-work signal ("No UK sponsorship needed"), which was previously buried
fourth in the About `FACTS` list, a third of the way down the page.

About's "three years across enterprise IT, insurance and a music-analytics startup"
became "nearly four" — HDFC Life (1y5m) + HCLTech (2y) + Koru Green (3m) is 3y7m,
and rounding *down* was costing a bracket in recruiter filters that ask for 3–5.

### StatsBar: the mix was the problem, not the numbers

Of four headline stats, exactly one came from paid employment; two were from unpaid
projects and one from a dissertation. A page arguing for employability was leading
with work nobody paid for. The band now runs **two paid, one project, one academic**:
+8 points SLA compliance (HCLTech), 7.5% understatement risk removed (Koru Green),
60 → 4 directors (Radar), 0.64 PR-AUC (dissertation).

`19` came off. It was the one stat whose caption had to be read before the number
parsed — a large teal figure that means something *bad*. It still carries the
Northstar blurb, where it has context.

The `from` field on a `STATS` entry renders a dimmed "60 →" annotation before the
counted value. The fall is the finding; a bare `4` is not.

### ClientWork — a new band, and why it is not badged

`ClientWork.jsx` promotes the two paid engagements (EGA/HCLTech, Koru Green) out of
the supporting-card grid into their own band between the flagships and the leftovers.
Three unpaid flagship consoles were out-weighting two years of real client delivery.
Projects now reads in three labelled bands: **Independent projects** → **Client
delivery · paid engagements** → **Also built · public repos**.

**It deliberately carries no provenance badge.** SIMULATED / REAL RUN · COMMITTED /
REAL RUN · SYNTHETIC ESTATE label the flagships' *demo data*. There is no demo data
in ClientWork — it is prose plus a chart of CV figures — and a fourth badge would
blur a three-way distinction the site works hard to keep sharp.

**One honest-charting note.** The EGA card draws 15% / 18% / 30% on one shared 0–30
scale because all three are the same unit. The +8-point SLA compliance lift is a
different unit and is called out as a figure rather than drawn on that axis — and
the CV gives no baseline, so a before/after bar would have been invented precision.

### Northstar case study — the parallel-trends failure is the point

`NorthstarCaseStudy.jsx`, a native `<details>` under the Northstar demo, sourced
from the `northstar-causal-demand-analytics` README (the sanctioned second source
alongside the CV). Six steps: the decision → why the naive comparison is
contaminated (cannibalisation −6.1%/−16.4%, stockouts 2.95% vs 0.034%) → control
selection → **the check that failed** → what changed in the plan → external validity
on Rossmann.

The centrepiece is that **parallel trends does not hold** — 11 of 13 pre-treatment
leads are significant, so +96.4% is reported as an upper bound, not a point estimate,
and the residual 15.4pp to truth is attributed to the violation rather than explained
away. This is the strongest thing on the site: it is the part most portfolios delete,
and it is the one claim a sceptical interviewer cannot argue him into, because he
argued himself into it first.

Two control-selection error figures in that README are stated ambiguously (unclear
whether they are estimates or error magnitudes), so the control comparison is
described qualitatively. Do not "restore" those numbers without re-reading the repo.

### Accessibility

- **Pause control** (`PlaybackToggle.jsx`) on both looping consoles. WCAG 2.2.2 wants
  a user-operable control for auto-updating content past five seconds; reduced-motion
  is an OS setting, not that control. Not rendered under reduced motion — there is no
  motion to pause. The advance effect re-runs when `paused` flips back, so both demos
  now carry a `lastLogged` ref; without it the current step's log line is appended a
  second time under a key it already used, and `AnimatePresence` sees duplicate keys.
- **Hover-only card detail** was invisible to every touch visitor and every keyboard
  user. Now visible unconditionally below `md`, and `md:group-focus-within:` mirrors
  every `md:group-hover:` above it. The cards take `tabIndex={0}` so the one without a
  repo link is still reachable.
- **Footer contrast**: `text-slate/60` was ~3.4:1 at 10.4px. Now `/80` — measured
  5.16:1 by painting the computed colour into a canvas and reading the pixel back.
  Do *not* measure Tailwind v4 colours by regexing `getComputedStyle().color`; it
  emits `color-mix()`, and a naive parser returns nonsense.
- **Nav tap targets** were ~25px, at the WCAG 2.5.8 floor. `py-1.5` → `py-2.5` gives
  37px. Height only: the pill already spans the full 375px viewport, so raising the
  font size would have overflowed it.
- **Experience rail markers** now encode entry type — solid teal for employment,
  hollow amber for the unpaid independent work, hollow slate for education — with a
  legend above the list. Six entries with identical markers meant a manager counting
  years of employment had to disentangle two degrees and one unpaid entry first.

### Motion

- **ScrollSpine** (D1): fixed left-gutter rail, scroll progress as a filling rule with
  one node per section. `xl:` and up only — below that there is no gutter to live in.
  Nodes are real anchors. Returns `null` under reduced motion rather than rendering
  inert, since it carries nothing the nav doesn't.
  **It repeats the section ids a third time.** `Nav.jsx` LINKS and each section's own
  `id` were already two; adding or renaming a section now means editing three places.
- **Horizon lines** (D3): the section-opener hairline in `SectionHeading` was static
  and now draws left-to-right on entry. One `scaleX` on an element that already existed.
- **ClosingFrame** (D7): a final full-bleed statement — *"Every number on this page
  traces to a source. Ask me about any of them."* — closing the argument the hero opens.
- **D2 (draw-on sparklines in StatsBar) was dropped, deliberately.** A sparkline needs
  a series. Two of the four stats have a real before/after pair (60→4, 0.14→0.64) and
  two have no baseline anywhere in the CV, so three of four marks would have been
  invented shapes. Drawing a decorative line under a number on *this* site is the exact
  failure it argues against. Revisit only if the underlying series turn up.

### Performance and distribution

- **`public/og.png`** (1200×630) plus full Open Graph and Twitter Card tags. The link
  previously pasted into LinkedIn as a bare grey URL, throwing away the site's best
  asset. Generated by `scripts/og.mjs` (`npm run og`) — a standalone Playwright render
  that does **not** need the dev server, unlike `screenshot.mjs`. The card restates the
  three-mark axis; regenerate it if the headline or those figures change.
  The card's palette is a hand-copy of `@theme` — it is not imported. Keep in sync.
- **JSON-LD `Person`**, canonical link, `robots.txt`, `sitemap.xml`, and a themed
  `public/404.html` (static — its palette is a second hand-copy of `@theme`).
- **Fonts** load off the critical path: `preload as=style` plus a `media="print"`
  onload swap, with a `<noscript>` fallback. `display=swap` was already in the URL.
- **Portrait** was 800×1200 for a slot never wider than 320 CSS px. Now 640×960 with
  `fetchPriority="high"` — 143 KB → 98 KB on the LCP element.

### TODO: verify / blocked on assets — revision 5

- ~~No Power BI artefact anywhere on the site.~~ **Done — see "Closing the four open
  items" below.** The premise was wrong: the screenshots were never blocked on the
  owner, they were already committed to the public repos.
- **No certification** on the site or the CV. `DESIGN_NOTES` revision 4 recorded that
  "PL-300 expected 2026" was dropped; if it is in progress, say so.
- **No availability or notice period** in Contact — not added, because inventing it was
  not an option and the owner has not stated it.
- ~~CV bullet M1 still unfixed.~~ **Done 2026-09-11** — see "CV swap" below.
- **WebP for the portrait** not done: `cwebp` is not installed and `sips` on this
  machine has no WebP encoder. The JPG is correctly sized, so this is a small win.
- **Skills wall left at 56 pills by the owner's explicit decision (2026-09-10)**,
  confirming the revision-4 call. ~20 are neither CV- nor repo-backed (Fabric,
  Snowflake, MS SQL Server, MySQL, Power Apps, Zapier, n8n, RLS, Incremental Refresh,
  Deployment Pipelines, …). Noted here as a standing interview exposure, not a defect
  to fix: "tell me about your Fabric work" has no answer on the site or the CV.
- ~~No analytics.~~ **Done — GoatCounter, chosen by the owner 2026-09-11.** Still
  inert until the account exists; see below.


### Closing the four open items (2026-09-11)

Same cycle finishing, not a new one.

**The Power BI gap was never blocked on the owner.** Revision 5 recorded it as needing
"exported PNGs only the owner has". That was wrong, and checking would have cost one
API call: `northstar-causal-demand-analytics` publishes all five decision pages at
`powerbi/screenshots/`, `compliance-radar` publishes two at `powerbi/Screenshots/`, and
`powerbi/measures.dax` is public alongside them. **Check the repos before recording
something as blocked on a person.**

`PowerBIProof.jsx` now sits between the flagships and `ClientWork`, under the band
label `Power BI layer · shipped report pages` — deliberately ahead of the paid-work
band, because for a Data & BI Analyst role it is the artefact being hired for.

- **Seven pages, two tiers each.** A 760px thumbnail (lazy, ~50 KB) and a 1500px
  full-size file fetched only when the lightbox opens. Keep the split: initial load is
  481 KB, the thumbnails add 388 KB below the fold, and the 1029 KB of full-size files
  costs nothing unless someone clicks. Eager-loading them all would have quadrupled the
  page.
- **The Radar pair are Power BI Desktop captures**, so the page-tab bar and device
  toolbar are cropped off. Nothing is recoloured or composited — these are the reports
  as built.
- **Lightbox is a native `<dialog>`**: focus trap, Escape and focus-restore for free.
  `m-auto` on it is **load-bearing** — a modal `<dialog>` is centred by the UA's
  `margin: auto`, Tailwind's preflight resets margins to `0`, and without it the dialog
  pins to the top-left *and* backdrop-to-close silently stops working, because there is
  no backdrop left above or beside it to click. This shipped broken and was caught by
  testing the close paths individually rather than assuming one implied the others.
- **DAX specimen**: five measures verbatim from `measures.dax`, including the author's
  own `// expects 126.7368` comments — the model is checked against known values. The
  fifth, `Estimate Health`, is the reason that set was chosen over anything flashier:
  a `SWITCH` that labels the model's own output *"Within 20pp — upper bound"*. The
  site's entire thesis, asserted in the semantic model rather than in prose.
- **Measure count checked.** `measures.dax` defines ~44 measures (50 top-level `name =`
  lines, six of which are `VAR`s inside other measures). The CV's "45 DAX measures"
  stands — an earlier note flagging it as possibly wrong was based on a summariser's
  loose estimate, not a count. No CV change needed on that point.

**BandLabel regression, caught at 375px.** `shrink-0` on the label stopped it wrapping,
so "Independent projects · built and documented in public" sat 501px wide in a 375px
viewport and put the *whole page* into horizontal scroll — a defect introduced in
revision 5 and missed because that pass never measured `scrollWidth` at 375. It does
now, and the trailing rule is dropped below `sm` where there is no room for it.
`fetchPriority` was also corrected to lowercase `fetchpriority`; React 18 does not
recognise the camelCase prop and was logging a warning on every load.

**D2 (StatsBar sparklines) is settled, not deferred.** Declined a second time, by the
owner, for the same reason: `+8 points` and `7.5%` are *deltas* — they are the change,
so they have no "before", and no baseline exists in the CV or any repo. Three of four
marks would have been invented shapes. `from: '0.14'` was added to the AUC stat so the
two genuine before/after pairs (`60 → 4`, `0.14 → 0.64`) read alike. **Do not propose
this a third time** without the underlying series.

**Analytics: GoatCounter.** One tag before `</body>`, plus a `cv-download` event on
both CV links (optional-chained, so an ad blocker changes nothing). Collects page path,
referrer and a coarse browser/country string — no cookies, no cross-site identifier, no
consent banner. Verified cookie-free with no console errors.

> **It reports nothing until the account exists.** Register `shivansh9307` at
> goatcounter.com/signup, or change the `data-goatcounter` code in `index.html` to
> whichever code is registered. This could not be verified from here and was not
> claimed to work.

### CV swap — M1 closed (2026-09-11)

New CV supplied, adopted over `public/Shivansh_Chauhan_CV.pdf`. Diffing the extracted
text of both PDFs, **the only change is the Northstar bullet**; every other figure is
identical, and both are still two pages, so the added line did not spill the layout.

Removed:

> Proved the standard promotional-lift measure overstates returns by half again
> (+126.7% against a true +81.0%), correcting it with difference-in-differences to
> remove 64% of the bias.

Added, in its place:

> Showed the standard promotional-lift measure overstates returns by half again — a
> naive +126.7% against a recorded truth of +81.0%. Difference-in-differences on
> uncannibalised controls brought it to +96.4%, removing 64% of the bias.
>
> Reported the corrected figure as an upper bound rather than a point estimate:
> pre-treatment testing showed parallel trends did not hold (11 of 13 leads
> significant), and the write-up attributes the residual 15.4pp to that violation.

**No site copy changed, and that is the correct outcome.** The re-sync ritual in
`CLAUDE.md` exists for when CV figures move; none did. The site already carried all
three percentages and already told the parallel-trends story in `NorthstarCaseStudy`,
sourced from the repo README. This time the CV caught up to the site rather than the
other way round — so the re-sync was a diff, a file swap, and a documentation
correction. **Diff first; do not re-sync reflexively.**

Two operational traps worth remembering, both live at the moment the file lands:

- **`public/` ships everything verbatim.** The new CV arrived as
  `Shivansh_Chauhan_CV_new.pdf` *alongside* the old one. Deployed in that state the site
  would have published two competing CVs — the new one live at a guessable URL, while
  every Download CV button still served the old one. A replacement CV must **overwrite
  the canonical filename**, never sit beside it.
- **Keep the filename stable.** The URL is likely already in sent applications and on
  LinkedIn, it is what lands in a recruiter's downloads folder, and repointing the links
  to a `_new` path would both 404 the shared copies and make the download read as a
  draft. `Hero.jsx` and `Contact.jsx` were left untouched for exactly that reason.

`public/.DS_Store` was also removed while in there — 6 KB of Finder metadata that was
deploying to the site root. Being in `.gitignore` does not stop Vite copying it out of
`public/`; check for it whenever that folder is touched.

### Analytics live (2026-09-11)

GoatCounter account registered as `shivansh9307`; the `data-goatcounter` code in
`index.html` already matched, so no code change was needed to switch it on. Verified
end-to-end against the live account: the pageview and the `cv-download` event both
return **200**, and no cookie is set.

**`count.js` will not count on `localhost`.** It logs `goatcounter: not counting
because of: localhost` as a console *warning* and sends nothing — deliberate, so local
development does not pollute real stats. A first test here looked like a dead tag for
exactly this reason. To exercise it locally, inject `window.goatcounter = { allow_local:
true }` before the script runs (Playwright's `addInitScript` does this without touching
the file); never commit that setting.

The script URL was also changed from protocol-relative `//gc.zgo.at/count.js` to
explicit `https://`. Over plain http the protocol-relative form took a 301 hop to https
before loading — harmless on the deployed https site, but a pointless round-trip and
deprecated practice either way.

What it collects: page path, referrer, and a coarse browser/screen/country string. No
cookies, no cross-site identifier, no consent banner required.

### Hero rotating-word glitch — the mask must not be content-sized (2026-09-11)

Reported as "a glitch while animating to dashboards". Two things were landing on that
word; measuring the live page frame-by-frame separated them.

**The reported glitch: the mask resized mid-transition and sheared the outgoing word.**
`RotatingWord` used `<AnimatePresence mode="popLayout">`. `popLayout` pulls the outgoing
word out of layout flow the instant a transition starts, so the mask — an `inline-block`
sized by its in-flow content — collapsed to the *incoming* word's width in a single
frame, while both words were still sliding. With `overflow: hidden` on the mask, the
outgoing word was then clipped to the narrower box:

```
t=1330ms  mask 512.3 -> 368.7   causal estimates | absolute | w=512   <- 144px sheared off
                                dashboards       | static   | w=368.7
```

Measured overhang past the mask, worst case mid-transition: **241px before, 0px after.**

Every transition did this; only the shrinking ones showed it — `causal estimates → dashboards`
(−144px) and `semantic models → pipelines` (−241px). The growing two hid it.

**Fix: grid-stack the mask and size it by the longest option, not the current one.** Every
entry in `ROTATING` is rendered as an invisible `aria-hidden` sizer in grid cell (1,1),
with the animating word in the same cell. The mask is therefore always as wide as the
widest option and cannot change width at all — verified constant at 520.7px across all
four transitions over 11s. The sizers are generated from `ROTATING` itself, so **adding a
longer word cannot reintroduce this**.

`mode="popLayout"` was dropped with it. It existed only to stop the two words sitting
side by side during the overlap, which cell-stacking already does — in flow, without
yanking the outgoing word out of layout and collapsing the box behind it. Both children
now stay `static`.

**The general rule: an overlapping enter/exit transition cannot live in a
content-sized `overflow: hidden` box.** The box tracks whichever child is in flow, so it
will always resize at the exact moment two children need different widths. Reserve the
maximum width, or don't clip.

Checked rather than assumed: descender headroom stays positive for all four words at 1440
and 375 (`pipelines` has the only descender; 9.8px and 4.8px of room); the `inline-block`
→ `inline-grid` switch moved the headline by ≤1px at every measured point; the widest
word fits inside the 375px content column with no page overflow; the `h1` still reads
"I build dashboards you can defend." with the sizers excluded from the accessible name;
and reduced motion still renders one static word with no rotation.

**Font swap: left alone, by decision.** At load, "dashboards" (it is `ROTATING[0]`) paints
in the Georgia fallback at 483px before Fraunces arrives and it snaps to 369px. That is
`display=swap` doing its job and predates this work. It is much less disruptive now: with
the mask no longer content-sized, the swap moves only the mask's invisible right edge —
the word is alone on its line and left-aligned, so nothing visible shifts and only the
letterforms change. Self-hosting the three families would remove it outright; judged a
much larger change than the bug warranted. **Decided, not deferred.**

### Hero rotation sped up (2026-09-11)

The rotating word held each option for **2600ms** with a 0.55s swap, so a visitor waited
**10.4s** to see the whole claim — longer than anyone spends on a hero — with each word
sitting motionless for 2s, several times what it takes to read it.

| | before | after |
|---|---|---|
| dwell (`DWELL_MS`) | 2600ms | **1150ms** |
| swap (`SWAP_S`) | 0.55s | **0.35s** |
| first-word hold (`FIRST_HOLD_MS`) | — | **1600ms** |
| measured readable time per word | ~2050ms | **783ms** |
| **full cycle** | **10.4s** | **4.6s** (measured 4600ms) |

**`FIRST_HOLD_MS` is not cosmetic.** The entrance stagger settles at ~1.3s (`Word` runs
0.9s after a `0.15 + index * 0.08` delay, last index 4). The old 2600ms dwell cleared that
by 1.3s for free; a 1150ms dwell would have fired the first swap while the headline was
still assembling, which reads as a glitch rather than as speed. A `setTimeout` holds the
first word, then hands off to the interval. Measured margin: first swap at 2015ms against
an entrance settling at 1298ms — **717ms clear**. If the entrance stagger is ever
shortened, this can come down with it; it must never go below it.

All three constants sit together at the top of `Hero.jsx` beside `ROTATING`, because they
are the knobs most likely to be retuned.

**783ms of readable time is the deliberate floor.** Enough for a one- or two-word phrase
and no more; the owner picked this tier over a 1.5s dwell knowing that. If it ever reads
as twitchy, raise `DWELL_MS` — do not compensate by shortening `SWAP_S`, which would make
the swap itself harder to follow.

Re-verified that the previous fix holds at the faster cadence: mask width constant at
520.7px and **zero clipping across 396 overlap frames** once webfonts have settled. (Before
`document.fonts.ready` the mask measures 643px — the sizers in the Georgia fallback — which
is the known, accepted `display=swap` behaviour, not a regression.) Reduced motion still
renders one static word with no timer; 375px still fits with no page overflow.

### Experience → employment only; Education split out (2026-09-11)

The timeline mixed three kinds of entry — self-directed projects, two degrees, three jobs
— so a reader counting years of employment had to disentangle them first. It now holds
**Koru Green → HCLTech → HDFC Life** and nothing else, with **Education** as its own
section (05; Contact moves to 06).

This also brings the site in line with the CV, which has always separated Profile / Core
Skills / **Projects** / **Experience** / **Education**. The site was the outlier.

**The Independent Projects entry was pure duplication.** Its three bullets were Northstar,
Compliance Radar and Atlas — all three already flagships in Projects with live demos, the
Northstar method case study and seven committed Power BI pages. Dropped, nothing moved.

**The disclosure note went with it, and that is not a loosening of standards.** The note
existed because an unlabelled portfolio entry *inside a work timeline* reads as a client
engagement. Removing the entry from the timeline removes the thing the note was guarding
against. The `CLAUDE.md` rule that mandated it has been rewritten so a later pass does not
re-add it. The word "unpaid" now appears nowhere in `src/`, `index.html` or `public/`, and
the ClientWork band label lost "· paid engagements" — it was the other half of the same
contrast, and "Client delivery" already says the thing that matters.

With every entry now the same kind, the `kind` field, the conditional rail marker and the
three-item legend added last cycle were all dead weight and were removed rather than left
as unused branches.

**`src/sections.js` — the three-place id invariant is now one.** Section ids used to be
repeated in each section's `id`, `Nav.jsx`'s `LINKS` and `ScrollSpine.jsx`'s `NODES`. This
change would have made the first two legitimately diverge, which is precisely how that
invariant breaks, so the list moved into one module. `Nav` renders `nav: true` entries;
`ScrollSpine` renders all of them; both track `SECTION_IDS`.

**Dropping HOME from the nav had a non-obvious consequence.** `Nav` derived its tracked
ids from its rendered links, and `useActiveSection` initialises to `ids[0]` — so removing
`home` would have highlighted **"About" while the visitor was still looking at the hero**.
Tracked ids and rendered links are now separate lists. Verified: nothing is highlighted at
the top of the page.

**Nav width budget.** Seven items measured 426px against a ~343px budget at 375px, so a
seventh was never possible; `Home` was swapped for `Education` and `px-2` → `px-1.5`
recovered the difference. Measured 361.6px, fitting 375/390/430 with no page overflow and
tap targets at 42.6 × 33.9px. **`py-2.5` must not come down** — it is what holds the target
above the WCAG 2.5.8 24px floor.

**320px is knowingly unsupported.** The nav overflows there — but so did the previous one
(355px), and at 320 the hero availability badge and both demo consoles overflow too. The
screenshot harness covers 1440 and 375; 320 has never been in the tested range. A tightening
pass that fixed only the nav was reverted, because it made every phone's nav tighter while
leaving 320 broken for four other reasons. Fixing 320 properly is its own job.

**Caught in review:** the new Education eyebrow first read "MSc · Distinction-track merit".
The CV says "MSc Business Analytics (Merit)" and nothing about distinctions — an invented
embellishment on the one section whose whole argument is traceability. Replaced with
"Postgraduate · Business analytics".

### Nav highlighting on tall sections (2026-09-11)

Clicking **Projects** highlighted "Skills". Both the nav pill and the scroll spine were
wrong because both read `useActiveSection`, which ranked sections by
`IntersectionObserver`'s `intersectionRatio` — **visible area ÷ the section's own
height**. That asks "how much of this section is on screen" when the question is "which
section is on screen".

Measured at a 900px viewport, the maximum ratio each section could *ever* reach:

| section | height | max ratio |
|---|---|---|
| home | 900px | 1.000 |
| about | 1058px | 0.851 |
| skills | 1302px | 0.691 |
| **projects** | **6251px** | **0.144** |
| experience | 1259px | 0.715 |
| education | 656px | 1.000 |
| contact | 533px | 1.000 |

Projects was **structurally incapable of winning**: filling the whole screen it scored
0.144, while Skills scored 0.691 on a sliver of its tail.

**Two further faults compounded it, and the direct measurement is worth recording.**
After clicking "Projects" the page sits at scrollY 3458, where Projects fills the entire
viewport (900px visible) and Skills is at **0px** — yet the old build still highlighted
Skills. Ranking alone does not explain that. The cause: thresholds are expressed in the
same target-relative ratio, so `[0, 0.2, 0.4, 0.6, 0.8, 1]` put every threshold above `0`
out of reach for Projects. It only ever fired crossing `0`, where the reported ratio is
≈0, so its cached value stayed 0 — and the ranking loop's `let bestRatio = 0` with a
strict `r > bestRatio` meant nothing could beat 0, `best` stayed null, and `setActive`
was never called at all. The nav held whatever it said before.

**Fix: rank by `visible / innerHeight`** — size-fair, and whichever section fills most of
the screen wins. IntersectionObserver was dropped with it, not by preference: its
thresholds cannot express viewport share for a 6251px section, and a dense threshold
array would still quantise to roughly one update per 445px. Seven
`getBoundingClientRect` reads coalesced into one `requestAnimationFrame` are exact and
continuous — measured median 16.7ms frames, p95 17.9ms, **zero frames over 20ms**.

Verified before/after against the live site: clicking the six nav links went 5/6 → 6/6 at
1440 and 6/6 at 375, and a 100px sweep across the Skills→Projects boundary showed the old
build calling it "skills" for a ~400px band (3100–3458) where the majority of the screen
was already Projects. Preserved: nothing highlighted at scroll 0, Contact still lit at
the page bottom where the untracked ClosingFrame and Footer dominate, and nav/spine
agreeing at all 29 stops of a full-page walk.

**Harness note.** `html { scroll-behavior: smooth }` makes programmatic `scrollTo`
animate, and a sampler stepping faster than the animation silently truncates the walk —
an early run appeared to show the page ending at 4400px of 12732px. Inject
`scroll-behavior: auto` when measuring scroll position, and settle lazy images first,
since the page grows as the Power BI thumbnails load.

---

## Post-launch revision 6 — CV re-sync to the master CV (2026-10-09)

The master CV (`Shivansh_Chauhan_CV_master.pdf`, two pages) replaced
`public/Shivansh_Chauhan_CV.pdf` byte-for-byte, and the site was re-synced to it.

**Added.** Two earlier roles on the Experience timeline — smallcase (Analytics Associate,
Jul 2017 – Aug 2020) and Meridian Associates (Accounts Executive, Jun 2016 – Jul 2017) —
which makes About's years claim "over six years" (the CV's wording; revision 5's "nearly
four" counted only the three roles then listed). New figures: the Northstar reorder-point
result (£16,320 per quarter against a flat 95% availability policy; the project is now
titled "Causal Demand, Promotion & Inventory Analytics" as on the CV), the Radar
sampling-bias fix (92% against an 8.6% baseline, replaced by an 11.3% random sample),
and the fuller HCLTech detail (~4,200 monthly incidents, 25+ stakeholders, 3 mentored,
~15 analyst-hours a month). Skills gained the CV-backed pills; the extra pills decided
in revision 5 were deliberately left in place.

**Retired.** `5,147 transactions` and `modelled a 10% rate cut at 3.67% of quarter`
(Koru Green; the CV now says "thousands of transactions" and drops the rate cut),
`Lifted conversion from 15% to 35% … #1 in Uttar Pradesh` (HDFC Life, rewritten as an
MIS role), and `Nearly four years`.

**Stats band.** The Koru Green `7.5%` stat was replaced by smallcase's `14%` onboarding
conversion lift, keeping the two-paid / one-project / one-academic mix from revision 5
(HCLTech, smallcase | Radar | dissertation). The 7.5% figure is still on the Koru
Green timeline entry and client-delivery card.

**Not changed.** The hero, meta description, JSON-LD and the Open Graph card (headline
and the three Northstar figures are unchanged, so `npm run og` was not re-run), and
`NorthstarCaseStudy` — its "11 of 13 leads significant" comes from the repo README; the
CV says only that the assumption "only partly held", which is compatible.

## Post-launch revision 7: full rebuild, "Ledger" (2026-12-03)

The Vite/React site (three projects, simulated demos, Framer Motion) was replaced by an Astro 5 static page built around
two flagship projects and one rule: every figure on the page is a `facts.json` entry pinned to a file, line and commit,
and `check-facts` fails the build if the line no longer says it.

**Information architecture.** Hero → UK Group Finance Reporting → Autonomous BI Engineering Agent → Ask about my work →
How I work → Experience → Skills → Education → More on GitHub (archive, no figures) → Contact. Northstar, Compliance
Radar and Atlas moved to the archive list; their simulated demos were removed.

**Palette (contrast against its background, WCAG 2.x).**

| Token | Hex | Ratio |
|---|---|---|
| Ink on Paper `#F7F5F0` | `#15171C` | 16.5 |
| Graphite on Paper | `#4A4F59` | 7.5 |
| Ledger green on Paper | `#0B6E4F` | 5.7 (white on green button: 6.3) |
| Adverse red on Paper | `#B3261E` | 6.0 |
| Amber on Paper | `#8A5A00` | 5.4 |
| Band text on Band `#121417` | `#F7F5F0` | 16.9 |
| Band muted on Band | `#A9AEB6` | 8.3 |
| Band green on Band | `#3FBF8F` | 8.0 |
| Band amber on Band | `#E8B44A` | 9.7 |

Inactive chapters on the band are dimmed by colour (band muted), not by opacity: opacity 0.45 failed contrast
(2.5:1 eyebrows, 3.6:1 body) in the first Lighthouse run.

**Type.** Newsreader (headings), Inter (body), JetBrains Mono (figures, eyebrows, sources), self-hosted via
`@fontsource-variable`. Newsreader uses the `wght` axis file (58 KB) rather than `opsz` (132 KB); the switch took mobile LCP
from 3.2 s to 2.5 s.

**Footage.** Thirteen chapter clips (5 finance, 8 agent) rendered in Remotion from the repos' real screenshots and evidence,
each with a provenance caption in-frame and under the player. Every on-screen figure is listed against its source in
`docs/rebuild/media-provenance.md`. Corrections against the 88.5 s LinkedIn film are listed there too. Desktop: a sticky
stage driven by the chapter at mid-viewport, with chapter buttons, Play/Pause and a Captions toggle always visible. Mobile:
tap-to-play posters. Reduced motion: no sticky stage, no autoplay.

**Ask.** A Preact island posts to a Cloudflare Worker (Gemini free tier by default, Claude Sonnet 5.5 adapter off with a
$5 monthly cap). Answers must cite retrieved passages and every number must appear in a cited passage, or the answer is
refused. With no endpoint configured the panel shows six prepared, hand-cited answers and the evidence trail.

**Lighthouse (`astro preview`, local).**

| | Before (revision 6) | After |
|---|---|---|
| Mobile performance | 75 | 96 |
| Mobile LCP | 4.3 s | 2.5 s |
| Desktop performance | 85 | 100 |
| Desktop LCP | 1.7 s | 0.5 s |
| Accessibility / Best practices / SEO, mobile | 100 / 96 / 100 | 100 / 100 / 100 |
| Accessibility / Best practices / SEO, desktop | 100 / 100 / 100 | 100 / 100 / 100 |
| Transfer, mobile | 344 KB | 283 KB |

Mobile LCP is the hero paragraph, gated by font loading; the remaining gap to the 2.0 s target is the three font files.

### Revision 7a: refinements after the live-vs-rebuild review (2026-12-03)

The rebuild was compared with the live site (revision 6) as a hiring manager and as a front-end developer. The verdict was
for the rebuild. The comparison also found these weaknesses, now fixed:

- **Hero chips in a hiring manager's terms.** "129 of 129 DAX tests" and "8 of 8 verification gates" are replaced by two
  CV outcomes: 14% conversion lift at smallcase and 8 points of SLA compliance at HCLTech. "31 of 31 releases tied to
  source" stays. The CV figures are facts too: `facts.json` has a `cv` source (kind `cv`), checked by `check-facts`
  against `src/content/cv.json`, which is itself kept equal to `master.json`. The OG card and its alt text follow.
- **Section labels made consistent.** `.section-head p` (specificity 0,1,1) outranked `.eyebrow` (0,1,0), so six section
  labels rendered grey at 18 px while the rest were green at 12 px. The rule is now `.section-head p:not(.eyebrow)`.
- **No black first frame.** Finance chapter 1 opens on a title card that fades in from black over about a second. The
  stage and the mobile player now start that clip at 1.0 s (`start` on the chapter in `studies.ts`). The other dark
  openings are terminals and a diagram with content in frame 0, so they are unchanged.
- **Shorter case studies.** Desktop chapters `min-height` went from 46vh to 32vh and `padding-block` from 6vh to 4vh.
  The page is 16,604 px at 1440 (was 17,869, 7% shorter) and 24,790 px at 375 (was 25,952). The 20% target was not met: most chapters are now as tall
  as their text, and going further means merging or cutting chapters, which is an editorial decision.
- **No repeated evidence.** The Evidence trail under Ask repeated the case-study tables. It is now a closed `<details>`.
- **One quiet hero entrance.** Each headline word rises 10 px into place once (450 ms, 40 ms stagger, `transform`
  only), so the text is readable from the first frame and LCP and CLS are unaffected. This is per word, not per line,
  because line breaks differ by width. Off under reduced motion. The headline also uses `text-wrap: balance` (this
  removed the orphaned "it." on mobile).
- **Gate jargon.** Outside the agent study, the gates are glossed as automated checks (meta description, Ask answer).

Lighthouse after these changes is unchanged: mobile 96 / 100 / 100 / 100, LCP 2.5 s, CLS 0; desktop 100 / 100 / 100 / 100,
LCP 0.5 s, CLS 0.

**Fixed after Shivansh's review.** Shortening the chapters broke the last chapter of each study: the stage is sticky
inside the grid, so it let go when the chapter column ended, and at 1280×600 the agent's chapter 8 clip was fully
visible for only 20 px of scroll (clicking 08 scrolled it off screen). The last chapter's `min-height` is now
`max(32vh, stage height + 88px - 30vh)`, with the stage height set by a ResizeObserver, and chapter buttons scroll the
chapter's top to 42% of the viewport instead of centring it. At 1280×600, 1440×900 and 1920×1080 the stage now stays
fully visible for at least a fifth of the viewport while the last chapter is active, in both studies. The misaligned
highlight outlines in agent chapters 5 to 7 are listed in `docs/rebuild/media-provenance.md`.

### Revision 7b: Ask becomes a chat dock (2026-12-03)

**Why.** "Ask about my work" was a full section between the case studies and "How I work". It interrupted the read, a
visitor could reach it only by scrolling to it, and nothing marked it as AI.

**What changed.**
- **One launcher, everywhere.** An amber pill (`--band-amber`, ink sparkle, "Ask AI"; icon only below 560 px) is fixed to
  the bottom right on every scroll position. Amber now means AI on this site: the launcher, the nav's "Ask AI", the hero
  button and each case study's "Ask AI about this project" all carry the same sparkle. Ink on amber is 9.7:1.
- **Opens from anywhere.** Any `data-ask` element opens the panel, and `/` does too. Desktop: a non-modal card (420 × up to
  680 px), so the page still scrolls and the visitor can read a case study while chatting. Mobile: a modal bottom sheet
  (88dvh) with a backdrop and the page's scroll locked. Esc, the close button or the backdrop close it, and focus returns
  to the trigger.
- **Context-aware starters.** The panel opens on the project the visitor is reading (the trigger's topic, or the case
  study at mid-viewport): "Reading UK Group Finance Reporting? Try:" with that project's prepared questions first.
- **A chat, not a form.** Bubbles, the visitor's question shown at once with a "Checking the sources…" indicator, sources
  as numbered chips, Enter to send. The conversation is kept in `sessionStorage` for the tab. The status line says which
  mode is on: "Live · Gemini · cited answers" or "Prepared answers, cited by hand".
- **Disclosure stays visible.** "AI-generated with Google Gemini. Don't enter personal information." sits under the
  composer. "How this works" (the same copy as before, put in the third person) is in the opening message.
- **Evidence trail** moved to its own slim section (`#evidence`) after the case studies. It is still a closed `<details>`
  and needs no JS or model. The panel links to it.
- **No JS:** the launcher and every trigger are hidden, because the chat cannot work without JS. The trail is unaffected.
- **Usage counts:** anonymous GoatCounter events `ask-open` and `ask-question`, with no question text.


### Revision 7c: model switch and usage limits (2026-12-03)
- **Visitors choose the model.** A two-option switch under the chat header: Gemini 3.5 Flash-Lite ("Faster") and
  Gemini 4 Hydrogen ("Smarter"). The page sends only a key; the Worker's allowlist (`GEMINI_MODELS`) maps it to a model id.
  Each answer is tagged "Answered by <model>", and the disclosure line names the model in use.
- **Usage in the open, tucked away.** Each option shows "N left" (or "N used" while the free-tier limit isn't known); a
  bar-chart button opens a table of today's requests per model against its daily and per-minute limits, the site-wide
  budget and the visitor's own allowance, with the reset time (midnight Pacific) in the visitor's local time. Figures come
  from the Worker's own anonymous counters (`GET /usage`, and with every answer); Google offers no remaining-quota API.
- **A used-up or busy model is not a dead end.** A model at its limit is disabled until the reset and the other is
  selected; Google's 503 "high demand" is retried once, then reported with a pointer to the other model. The panel only
  falls back to prepared answers when every model, the site budget or the visitor's allowance is used up.
- **Retrieval fix found while testing live:** career questions ("Where has Shivansh worked?") retrieved no CV passages,
  because the CV says "Experience, role", not "worked". `expandQuery` in `search-options.js` adds the CV's words to such
  queries (query side only; the offline retrieval check stays at 25 of 25). CV citations now show the passage title.
- **Secret scanner:** `check-secrets` now knows Google's `AQ.` key format and scans `.example`, `.vars` and `.env` files,
  after a key was briefly pasted into the tracked `worker/.dev.vars.example` (moved out before any commit).

### Revision 7d: answers for harder questions, a "best available" model, no nav button (2026-12-03)
- **The refusals were the prompt, not retrieval.** Flash-Lite answered "no evidence" to "summarise the Autonomous BI
  Engineering Agent project; what business question has it answered; is the data real?", although the top two passages
  were the agent README's "Business Problem" section and the CV entry ending "(synthetic data)". It replied exactly
  `NO_EVIDENCE` (4 tokens). The old rule "if the passages do not answer the question, reply NO_EVIDENCE" read to a small
  model as "refuse unless every part is answered". The prompt now says: answer every part the passages support and say
  which part they don't cover; `NO_EVIDENCE` only when no passage is relevant; injection, off-topic and reference requests
  still get `NO_EVIDENCE`. It also says the repo docs are first person ("I" is Shivansh) and that ADRs explain decisions,
  which fixed "Why is the finance model Import rather than DirectQuery?". `check.ts` is unchanged: every citation and number
  is still verified. Answers may run to 150 words (was 120).
- **"Smarter" is now "best available".** Gemini 4 Hydrogen, 3.8 Flash and 3.5 Flash all returned 503 "high demand" on the
  free tier during testing, and 4 Neon and 4 Carbon are not on it. The `smart` entry tries 3.8 Flash, then 3.5 Flash, then
  4 Hydrogen, and if all are busy Flash-Lite answers. Every answer names the model that wrote it ("Answered by Gemini
  3.5 Flash-Lite · the smarter models were busy").
- **Nav "Ask AI" removed.** The floating launcher, the hero button, the case-study buttons and `/` open the chat; a fourth
  entry point in the header was redundant.
- **Eval:** the 30-question live eval ran for the first time (Flash-Lite, judge on); results in `ai/eval/report.md`.

### Revision 7e: named tools are found, and the launcher says "(Beta)" (2026-12-03)
- **This refusal was retrieval, not the prompt.** "Does Shivansh have any experience of working with DAX Studio?" got
  "no evidence", although the finance tools table (`docs/rebuild.md:58-75`, "DAX Studio command line (`dscmd`) 3.6.2") and
  the agent toolchain (`docs/OPERATIONS_AND_CLI.md:37-47`) name it. "Experience" and "working" add the career expansion
  ("experience role"), and the CV's role passages, boosted 1.4×, scored 160 to 300 against about 24 for the two DAX Studio
  passages, which fell outside the top 12. The model never saw them.
- **Fix: topic focus.** `rankIds` (`worker/src/search-options.js`, used by the Worker and `ai/eval/retrieval.mjs`) takes
  the current question's topic words (dropping "experience", "used", "tools" and similar), searches for passages holding all
  of them, and interleaves those with the ordinary results. Questions with no topic words, or more than four, rank exactly
  as before. A query-side synonym maps "DAX Studio" to `dscmd`. The prompt adds that a tool in a repo's tools table,
  toolchain or gate commands is one Shivansh used. Two eval questions (DAX Studio, Tabular Editor) cover it.
- **"Ask AI (Beta)".** The launcher says it is a beta, as releases do. On phones it is now a compact pill rather than an
  icon, so the label is never hidden; while the hero's own buttons (with "Ask AI about my work") are on screen it
  stays out of the way, because the wider pill would cover "Download CV".

### Revision 7f: the usage table counts what Google counts, and a standby key (2026-12-03)
- **Why it disagreed with AI Studio.** AI Studio showed about 500 Flash-Lite requests for the day; the panel showed 269. The
  panel counted one per visitor question, while Google counts every call: each step of the "best available" chain, the
  503 retry, the Flash-Lite fallback. The eval judge also called Google directly with the same key (about 230 calls the
  Worker never saw), a manual counter reset during the eval left "site 25" beside "Flash-Lite 269", and the "best
  available" row lumped three models together.
- **Now.** The Worker counts every call Google accepts, per model id and key (`g:<day>:<slot>:<id>`), and limits are per
  model id (`GEMINI_LIMITS`; Flash-Lite's 500 is from Google's own 429). The table lists each model under "Requests to
  Google, per model", then "Questions" (all visitors, you), and says plainly that calls made with the key elsewhere don't
  show. A model Google refuses for the day is skipped by the chain until the reset. The eval judge takes its own
  `GEMINI_JUDGE_KEY` and warns when it falls back to the site's key.
- **Standby key, not pooling.** A second key from another Google account was offered to double the allowance. Google's API
  terms forbid getting around quota limits, and developers report projects restricted for running several free-tier
  projects as one, so the key is a standby: used only when the main key is missing or rejected (401, 403, 400
  `API_KEY_INVALID`), never after a 429 or 503. A unit test pins that rule.


### Revision 7g: the best of design/v2, on the Ledger base (2026-12-05, branch `redesign/v3`)

**Why.** `design/v2` (commit `7253a2c`) was a full restyle of this rebuild. Reviewed against `rebuild/v2` and the live
site, its interaction layer was the strongest work on any branch, while its theme and type changes moved the page
towards a generic, cool-grey SaaS look and broke two of this site's own rules. This revision takes the first and
declines the second. `design/v2` and `rebuild/v2` are left as they were.

**Taken from design/v2, adapted to Ledger.**
- **Provenance popovers** (`ProvenanceLink.astro`, `provenance()` and `soleFact()` in `facts.ts`). Every hero chip
  figure and every case-study chip that is one fact is a button: hover (fine pointers), focus or tap shows where it is
  checked (repo or CV), the pinned commit, the file and line, and a link to the line. A second tap or Esc closes it,
  even while the trigger keeps focus (`is-dismissed`; design/v2's version could not be closed by a second tap on a
  phone because `:focus-within` kept it open). `motion.ts` shifts each popover inside the viewport with a 16 px
  margin, for all of them up front and on resize, because a hidden absolutely positioned popover still adds to the
  page's scroll width. Measured: zero horizontal overflow at 375, 1280 and 1440 with each of the eight opened.
- **Gate console** (`GatePipeline.astro`) replaces the gate table: each gate, PASS and its time (linked to the report
  line), with a bar for the time on one linear scale that draws in on reveal. design/v2 also printed the gates' summed time: that total is not in the report, so it is not a fact, and it was dropped.
- **Stage upgrades** (`CaseStudy.astro`): a 3 px progress bar on the frame, a "03 / 05 · title" line above it, left
  and right arrows to step chapters from any stage control (focus follows), chapter buttons and Play/Captions as joined
  segmented groups, and a rail beside the chapter text that lights for the active chapter. The arrow hint shows only
  for fine pointers. The last-chapter rule from 7a still holds: the stage stays fully visible for 440/280 px (finance/agent)
  of scroll at 1440x900 and 260/220 px at 1280x600.
- **Scroll progress hairline** (`.scroll-rail`): CSS `animation-timeline: scroll()`, a `--scroll-p` fallback from
  `motion.ts`, hidden under reduced motion.
- **Nav** (`Nav.astro`): still sticky and the same height (no layout shift on scroll), flush at the top and ruled
  with a soft shadow once scrolled (`html.is-scrolled`). The section on screen underlines its link, ranked by
  viewport share as revision 6 settled; How I work, Skills and Earlier projects light no link, and nothing is lit
  over the hero. "Download CV" above 560 px, "CV" below.
- **Report lightbox**: the hero screenshot opens full size in a native `<dialog>` (lazy, so nothing extra loads
  until it is opened), with the same close paths and focus return as the photo.
- **Closing contact band**: "Every figure on this page ties to a source." with the right-to-work line, the CV button
  and a ruled Email / LinkedIn / GitHub list; Back to top in the footer.
- **Smaller**: the evidence trail summary shows its entry count and a +/− marker; How I work is an open 2x2 grid
  ruled like a ledger rather than four boxed cards; `::selection`, link underline-colour transitions, `.btn:active`.
- **Tokens** moved to `src/styles/tokens.css`, with semantic aliases (`--surface`, `--accent`, `--border`,
  `--band-accent`, ...) pointing at the Ledger values, so components from design/v2 read this palette.

**Declined, and why.**
- The cool-grey `#F6F7F9` surface and emerald-400 `#34D399`: they trade the warm ledger paper, the page's identity,
  for a common SaaS palette, and the Ledger contrast table above is already measured.
- Dropping JetBrains Mono: file:line references and figures are code, and mono is what marks them as checkable.
- Removing every eyebrow, and the centred hero that put Download CV, the Ask button, the chips and the right-to-work
  line below the fold: those are what a hiring manager acts on in the first screen.
- The masked `translateY(104%)` headline rise: it hides the text on the first frame; 7a chose the 10 px rise for LCP.
- Plain-text data labels: "synthetic data" stays a tinted pill, per the evidence rules.
- Deleting the "why" comments in `CaseStudy.astro` and `Timeline.astro`.

**Measured** (`astro preview`, local Lighthouse 12): mobile 96 / 100 / 100 / 100, LCP 2.4 s; desktop 100 / 100 / 100 / 100,
LCP 0.6 s. Mobile CLS is 0.017, from the hero chips while web fonts swap in. `rebuild/v2` measures the identical
0.017 on the same element (7a recorded CLS 0, so it came in with a later rebuild change), so it predates this revision;
it is left for a separate fix.
### Revision 8: an audited notebook, with a chapter index and a theatre (2026-12-05, branch `redesign/v4`)

**Why.** A creative pass on the redesign/v3 engine, with the same content, facts and evidence rules. It takes cues
from Awwwards-nominated portfolios, mainly siman.li, without copying them. What carried over is the *grammar*: an
editorial serif with a mono "machine" voice, a project index whose rows step in and turn italic, a preview in a
crop-mark frame, media that grows into a full view, a hero artwork that belongs to its owner, and a live status
line. siman.li's own type (EB Garamond, Cutive Mono), its palette, its heritage drawing and its curtain transition
were not used. Branch `redesign/v4` was cut from `redesign/v3` at `6d8705a`; no other branch was touched.

**Two type families** (by request: three looked templated). Newsreader roman and italic (`wght` files) sets
everything that is read: body, headings, index titles. JetBrains Mono is everything machine-like: nav, eyebrows,
labels, buttons, figures, file:line, the status strip and the player controls. Inter is removed (package, CSS and OG
card). Italic is the human voice: "*and I prove it.*" in the headline, and the hovered index row. Headings are set
larger and lighter (400) than in 7g.
- **Metric-matched fallbacks** (`tokens.css`): `@font-face` aliases over local Georgia, Times New Roman and Consolas
  with `size-adjust` measured in Chrome against the web fonts (roman 96.1%, italic 89.1% over Georgia; mono 109.1%
  over Consolas). The fallback text wraps where the real font will, so the swap does not move the page. Without
  them, the larger serif headline made mobile CLS 0.202. With them it is 0.001, lower than 7g's 0.017.

**Hero.**
- The headline's last clause is in green italic, followed by a mono caret that blinks six times and then rests
  (static under reduced motion).
- **Ink ridgelines** (`Landscape.astro`) under the hero. They are three lines drawn from real data: the control
  totals of every OSCAR II in-year release in the finance model (31 releases, 2019-03 to 2026-09), by budget. DEL is
  in front and in green, then AME, then non-budget. Each line has its own scale, with no axis and no numbers, so the
  picture claims nothing a reader could take for a figure. The caption says what it is and links to the CSV at the
  pinned commit. `scripts/landscape.mjs` writes `src/content/landscape.json` from
  `data/audit/inyear_file_control_totals.csv` at the commit pinned for `fin`, and `check-facts` fails if the JSON's
  SHA no longer matches facts.json or, where the clone exists, if its values no longer match the CSV. The lines draw
  themselves once, in CSS (`stroke-dashoffset` on `pathLength=1`).
- **Status strip** (`StatusStrip.astro`): London time (live), "Data & BI Analyst", and "Every figure pinned to a
  source commit · built {date}". It says "pinned", not "checked at build", because CI skips check-facts.
- The executive-summary screenshot and its lightbox stay in the first screen.

**Chapter index and theatre** (replacing the sticky stage of 7a to 7g).
- Each case study's dark band is now an index: a mono number, a large serif title, "Watch ▸" and a two-line excerpt.
  On a fine pointer, hovering or focusing a row turns its title italic and steps it in 14 px, while the other rows
  fall back to the muted colour (colour, not opacity, so their text keeps its contrast). The row's poster appears in
  a crop-mark frame beside the index, and after 450 ms of dwell the clip plays there, muted.
- Opening a row (click, Enter or tap) shows a modal `<dialog>`, the theatre. Its video frame grows out of the preview
  (desktop), the row's thumbnail (phones) or the row itself, using a FLIP done with the Web Animations API. The text
  and controls then fade in. If the preview was already playing that chapter, the theatre carries on from the same
  moment. The theatre holds the video with a progress bar, the chapter's full text, the provenance line,
  previous/next, chapter numbers, Play and Captions. ←/→ step through chapters. Esc or the close button shrinks the
  frame back into the current chapter's row (scrolled into view if stepping moved past it), and focus returns to
  that row's button. The page does not scroll behind the theatre.
- Phones get the same theatre: each row carries its poster, so a tap visibly opens a clip.
- Reduced motion: no growing, no fading, no stepping-in, and nothing autoplays (Play starts a clip).
- Without JS, the index shows every chapter's full text in one column, with no empty preview frame and no "Watch" cue.
- Logic is in `src/lib/theatre.ts`. Clip sources, the start offset and the progress bar are unchanged from 7a.
- Removed with the stage: the 7a last-chapter `min-height` and the `--stage-h` ResizeObserver, which existed only
  for the sticky stage.

**Index voice elsewhere.** Earlier projects are serif index rows with the repo name in mono, and they step in and
turn italic on hover. The contact list is a ledger line (label, dotted leader, value); below 480 px the leader drops.
The nav links are mono capitals, tightened below 560 px so the CV button fits a 360 px screen.

**Kept from 7g**: provenance popovers, the gate console, the nav's highlighting, the scroll hairline, the evidence
trail, the timeline, the How I work grid and the Ask dock (restyled to the two families).

**Measured** (`astro preview`, local Lighthouse): mobile 99 / 100 / 100 / 100, LCP 1.1 s, CLS 0.001; desktop
100 / 100 / 100 / 100, LCP 0.3 s, CLS 0.001. Playwright at 1440x900, 1280x600, 375 (touch) and under reduced motion:
- no horizontal overflow;
- the hover preview plays;
- the theatre opens at the clicked chapter with focus on Close;
- → steps to the next chapter;
- Esc closes and returns focus to the current chapter's row, with the scroll lock released;
- tap open and close work on a phone;
- under reduced motion nothing autoplays;
- no console errors.

check:links reports 0 broken links.

### Revision 9: the best of every branch (2026-12-05, branch `redesign/v5`)

**Why.** A review of every pushed branch, from the point of view of a head of data who also leads front end and
design:

| Branch | Score | Notes |
|---|---|---|
| `main` | 6.5 | The most Power BI evidence on screen, and a client-work band, but older projects and gimmicky motion |
| `rebuild/v2` | 7.5 | Rigorous, but reads like documentation |
| `design/v2` | 6.5 | |
| `redesign/v3` | 8.5 | Safest |
| `redesign/v4` | 8.5 | Best craft |

v4 was the pick. It still lacked two things a BI hiring manager asks for first, "show me the report" and "what did you
deliver for an employer", and it had two weak spots. This revision is v4 plus those, cut from `redesign/v4` at
`003279b`. No other branch was touched.

**Added.**
- **Report gallery** (`ReportGallery.astro`, `src/lib/gallery.ts`), after the finance case study. It shows all 14
  committed captures of the finance report (`screenshots/01..14` at the pinned commit) in the report's own page order:
  the 13 report pages, then the Excel PivotTable.
  - The index uses the same voice as the chapter index. On a fine pointer at ≥960px, hovering a row shows the page,
    its title and caption in a crop-mark panel.
  - Opening a row grows the page into a full-screen viewer, which shows the preview file at once, then the full-size
    one. ←/→ step through the pages. Esc shrinks it back and returns focus to the row. The source link reads
    `screenshots/NN_*.png @ 59e789d`.
  - Each row is a link to the image on GitHub, so without JS it still opens the page.
  - Captions are paraphrased from the finance repo's `docs/pages.md` and carry no figures. Page 13's what-if says it is
    synthetic.
  - `scripts/reports.mjs` copies the files byte for byte from the pinned commit. Each is an existence-only fact
    (`fin.shot_*`) that check-facts verifies.
  - The hero's screenshot now uses the same copied file, which was byte-identical to the old
    `fin-executive-summary.png`, now removed.
- **Delivered for employers** (`Delivered.astro`), between the hero and Experience. It lists outcomes from the paid
  analytics roles (HCLTech for EGA, HDFC Life, smallcase) as a ledger. Each figure is a `cv` fact with a provenance
  popover; six facts are new (`cv.hcl_breaches`, `cv.hcl_incidents`, `cv.hcl_effort`, `cv.hdfc_turnaround`,
  `cv.hdfc_accuracy`, `cv.smallcase_requests`). Company, role, dates and context come from cv.json.
  - There are no bars: the figures mix units (percentage changes, points, an accuracy level).
  - There are no count-ups.
  - The unpaid internship is left out.
- **Earlier projects**: Northstar and Compliance Radar float their first committed Power BI page, as main's gallery
  showed it, beside the row on hover. Copied from `origin/main` by `scripts/reports.mjs`; main was not changed.
  Northstar's preview is captioned as on the synthetic estate.

**Fixed from v4.**
- Chapter rows show each chapter's first paragraph in full. The two-line clamp cut the claim off mid-sentence.
- The ridgelines are labelled: DEL, AME and non-budget at their right ends, level with the last release, with
  collisions pushed apart. Calendar years mark the axis under their first release, every other year on a phone. The
  caption says the shapes compare and the heights do not.

**Shared code.** `src/lib/flip.ts` holds the grow/shrink move. The theatre and the gallery both use it; it was
extracted from the theatre. Crop marks moved to `global.css` (`.cm`, with `--cm` for the colour).

**Performance work, and one thing tried and dropped.** The extra sections raised mobile Total Blocking Time:
- **Cause**: `motion.ts` measured every provenance popover at load (16 now), reading layout and then writing a style
  for each. That interleaving forced a full-page layout per popover.
- **Fix**: closed popovers are now `display: none`, so they add no scroll width and need no measuring at load. Each is
  placed only when it opens, after it opens. The fade-in uses `@starting-style` with
  `transition-behavior: allow-discrete`. Measured afterwards, at 1440 (hover) and 375 (tap), all 16 open fully inside
  the viewport with no horizontal overflow, and a second tap closes each one.
- **Tried and dropped**: `content-visibility: auto` on the sections. It cut layout work, but the placeholder heights
  made the nav's Contact link land thousands of pixels off. Correct navigation matters more than a few points.

**Kept from main and declined.**
- Kept: the report gallery idea, the client-work band, and the earlier projects' Power BI pages.
- Declined:
  - the custom cursor, magnetic buttons, ambient canvas and count-ups;
  - the React runtime;
  - Northstar's naive/DiD/truth figures, because that repo has no pinned commit to check them against.

**Measured** (`astro preview`, local Lighthouse):
- Mobile: 94, 97 and 98 on three runs, then 100 / 100 / 100 (accessibility, best practices, SEO); LCP 1.2 to 1.3 s;
  CLS ≤0.003.
- Desktop: 100 / 100 / 100 / 100, LCP 0.4 s.

Playwright at 1440x900, 1280x600, 375 (touch), under reduced motion and without JS:
- v4's theatre checks all still pass;
- the gallery peek follows hover;
- the viewer opens at the clicked page with focus on Close, steps to page 14 with Next disabled there, and Esc returns
  focus to the row with the scroll lock released;
- on a phone, the viewer fits the 375px viewport;
- under reduced motion, nothing animates;
- without JS, each row links to its file at the pinned commit;
- the nav links land on their sections at both widths;
- no console errors.

check-facts verifies 90 facts. check:links reports 0 broken.

## Revision 10: final pass after the side-by-side comparison

After comparing v3, v4 and v5 live, six changes.

1. **Hero dashboard.** `fin` moves from 59e789d to its child 08e5ed8 ("Redesign the executive summary and tidy every
   page header", on `main`). There `screenshots/01_executive_summary.png` is the IBCS-informed summary, so the hero and
   all 14 gallery pages are the current captures. The caption calls it an IBCS-informed dashboard and links to the
   README line where the IBCS standards are adapted (new fact `fin.ibcs`). Of the 48 `fin` facts, only `fin.figures`
   changed (190 → 199 figures read off the screenshots); it is not rendered. The chapter clips still show the earlier
   page design: their figures are unchanged, so they stay until the next render.
2. **Removed** the hero's ridgeline chart and the London / pinned-commit strip, with `Landscape.astro`,
   `StatusStrip.astro`, `scripts/landscape.mjs`, `landscape.json` and check-facts' landscape check.
3. **Delivered for employers** moved after the evidence trail, as a second closed disclosure row (`.fold`, shared with
   the trail), "3 roles · 8 outcomes". Native `<details>`: nothing opens it but a click.
4. **Earlier projects**: Atlas (owner-supplied overview graphic) and the RAG chat app (answer screen) get hover
   previews like Northstar and Compliance Radar. The Atlas graphic's own counts are not in `facts.json` and are not
   repeated in any text.
5. **Autoplay, as v3 did.** When a case study's index comes into view, chapter 1 plays muted with a progress bar: in
   the preview frame at ≥960px, in its own thumbnail on phones. It pauses off screen and resumes on return; hovering a
   row switches chapter; leaving the index no longer stops it; the theatre carries on from the same moment. Off under
   reduced motion and Save-Data.
6. **Contact**: hovering LinkedIn or GitHub shows the profile page in the same crop-mark frame (`.peek-card`). GitHub
   was captured signed out; LinkedIn from the owner's session, cropped to the top card so no owner-only controls show.

check-facts verifies 91 facts.

## Revision 11: the handscroll, after siman.li

1. **Scroll frames.** The crop-mark frames are replaced by siman.li's handscroll, measured in the browser:
   - a hairline above and below the picture, and a 7px rod on each side that runs 6px past the frame;
   - each rod has a 1.2px border and 12×6px end caps;
   - a registered `--u` (0 to 1) clips the picture with `inset(-2px calc((1 - u) * 50%))`, and the rods sit at
     `(1 - u) * 50% - 7px` from each side;
   - the reveal takes 0.8s on `cubic-bezier(0.6, 0, 0.2, 1)`, and opacity takes 0.3s.

   The frame is used by the chapter previews, the theatre, the report gallery's preview and viewer, the hero's
   full-size executive summary, and the Earlier projects and Contact hover cards. The previews in the page unroll the
   first time they are seen, then cross-fade as you hover. The hover cards unroll on every hover. The three dialogs
   unroll on open and roll back up on close; the FLIP grow (`flip.ts`) is gone. Under reduced motion the frames are
   simply open or closed.
2. **The preview image opens its page.** Clicking the gallery preview opens the viewer at the page it shows. Clicking
   the chapter preview opens the theatre at the chapter that is playing.
3. **Caption.** "IBCS-informed" in the hero caption is plain text now, with no repo link. `fin.ibcs` still backs the
   wording.

check-facts verifies 91 facts.

## Revision 12: siman.li's close, no shake, the photo as a hanging scroll

1. **Quick-fade close.** siman.li closes with the same transition it opens with: opacity over 0.3s and `--u` over
   0.8s on a slow-start curve. So the scroll is about a third of the way rolled up when it disappears. Every dialog
   (theatre, report viewer, executive summary, photo) now closes that way, in 300ms instead of about a second. Each
   open starts again from fully rolled up. Closing no longer scrolls the page back to the chapter or page row.
2. **No shake.** The dialogs' scroll lock (`overflow: hidden` on `html`) removed Windows Chrome's 15px scrollbar while
   a dialog was open, then put it back on close, so the page jumped 7.7px sideways each time (measured in the
   owner's Chrome). `html { scrollbar-gutter: stable }` keeps that space reserved, and the page no longer moves.
3. **Photo.** The enlarged headshot is now a vertical hanging scroll, after siman.li's About photo. It has a roller
   above and below; opening drops the bottom roller and reveals the photo from the top, on siman.li's
   `cubic-bezier(0.55, 0, 0.2, 1)` over 1.2s (siman.li's 1.8s cut down, since a visitor has clicked and is waiting).
   It closes with the same quick fade. The image starts loading when the headshot is hovered or focused, so the scroll
   unrolls onto the photo, not an empty frame. The round headshot in the hero is unchanged.

check-facts verifies 91 facts.

## Revision 13: a smoother close, and "I prove it." typed out

- **The close.** Revision 12 faded the whole dialog in 0.3s, and it looked abrupt. Measured frame by frame, siman.li's close is only its small card fading over 0.3s on `ease`; there is no dark backdrop, so the page never changes brightness. Ours faded a full-screen 90% black backdrop in the same 0.3s, so the whole screen went from dark to light at once.
  - Now the picture, bar and text fade out in 0.3s (siman.li's fade), while the backdrop fades over 0.48s on `cubic-bezier(0.4, 0, 0.2, 1)`. The picture goes first and the dim lifts just behind it.
  - The whole close takes about 0.5s, and the backdrop never drops more than about 0.1 opacity in a single frame.
  - This applies to the chapter player, the report viewer, the executive summary and the photo.
- **The headline.** "I prove it." types itself out, as siman.li's role line does: about 80ms a letter, with an upright "_" caret that blinks every second (`steps(1)`). It starts once "and" has risen (about 0.8s) and finishes at about 1.6s.
  - The letters are always laid out and only their opacity changes. The caret has zero net width, so the line breaks never move.
  - A check caught the h1's negative letter-spacing shrinking the caret, which made the text creep 2.3px. The caret now has `letter-spacing: 0`.
  - The only remaining movement is 0.4px for one frame, where the caret interrupts the "ro" kerning pair.
  - Without JS or under reduced motion, the full sentence shows with the caret at rest.

check-facts verifies 91 facts.
