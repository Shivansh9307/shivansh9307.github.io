# Media provenance: chapter clips (2026-12-03)

Every clip under `public/media/` is a Remotion render from the `motion_videos` repo, branch `portfolio-chapters`
(`src/portfolio/FinanceChapters.tsx`, `src/portfolio/AgentChapters.tsx`). Masters are 1920×1080 at 60 fps; `scripts/encode.mjs`
makes the web files: AV1 WebM at 1080p and 720p, H.264 MP4 at 720p (fallback), 30 fps, no audio, AVIF/WebP posters.
Captions are generated from the cues in `src/content/studies.ts`.

Each clip carries a provenance caption in its last 2 seconds, and the same sentence sits under the player as page text:

- Finance: "Motion reconstruction built from the repo's committed screenshots and evidence."
- Agent: "Motion reconstruction built from real screenshots of the repo and REQ-003 run." Chapter 1 adds that its footage is
  Microsoft's Power BI Desktop for Apps (preview) and that the closing card is the owner's test finding.

Pinned sources: FIN `uk-group-finance-reporting@59e789d`; AGT `autonomous-bi-engineering-agent@61d9544` (code) and
`@e9482ce` (REQ-003 run evidence, branch `evidence/req-003-run`).

## Finance (UK Group Finance Reporting): real public data

| Clip | Pixels | On-screen figures and labels | Source |
|---|---|---|---|
| `finance/01-question` | `screenshots/01_executive_summary.png` (real), drawn title | Title question; "2025-26 · outturn against the DEL plan" | README "The business problem"; the screenshot |
| `finance/02-architecture` | Drawn diagram | Every node and edge label | `docs/architecture.md` mermaid block |
| `finance/03-headline` | `01_executive_summary.png`, `03_variance.png` (real) | -£8.50bn, -1.3%, -8.5%, £645.98bn; "364 variance cells" | README `What the numbers say` 1; README headline table; the screenshots |
| `finance/04-grain` | `04_restatements.png` (real), code card | £946.82bn, £958.29bn, -£11.47bn (screenshot pixels); `Grain.BelowGrain` excerpt; test 723, 26 of 26 | screenshot; `functions.tmdl`; `evidence/model/dax_tests.csv` |
| `finance/05-proof` | `05_data_controls.png` (real), drawn table | 31 of 31; seven `dax_tests.csv` rows (702, 703, 720, 723, 788, 793, 800); 129/129; 173/173; 997; 63 | `evidence/build/file_control.csv` via README; `dax_tests.csv`; README |

## Agent (Autonomous BI Engineering Agent): synthetic data

| Clip | Pixels | On-screen figures and labels | Source |
|---|---|---|---|
| `agent/01-constraint` | Microsoft Power BI Desktop for Apps footage (the owner holds the rights, confirmed at Checkpoint 1), drawn card | "Great for the app layer. It couldn't author the model." / "In my testing: …" | Owner's test finding (decision 2c), worded as such |
| `agent/02-prompt` | Drawn terminal | Skills bi-data-profiling, bi-dimensional-modeling, pbir-cli, DAX Studio + TE2 BPA; "gates G0–G7" | `.agents/skills/`, `pbir_adapter.py`, `verification-report.md` |
| `agent/03-model` | Real TMDL and Model view stills | Grain guard expression; "8 tables … 4 hierarchies" | `_Measures.tmdl:104`; VPAX in the REQ-003 report (4 user hierarchies) |
| `agent/04-report` | Drawn terminal, drawn blank state and refresh modal, real report still | localhost:49673 (real DAX Studio / TE screenshots); per-table rows 3,500 / 6,912 / 1,096 / 41 / 17 / 13 / 9 = 11,588; $33.5M, $70.6M, 52.5%, 46.0% | VPAX table in `verification-report.json`; report screenshot |
| `agent/05-dax-tie-out` | Real DAX query view still | 35,107,977.25; -1,600,086.41; 33,507,890.84; 117.8 ms | Screenshot; G4 values in the report |
| `agent/06-engine` | Real DAX Studio still, drawn xmSQL card (text matches the real still), drawn VertiPaq table | 13 ms (one query, labelled as such); per-table Data / Dictionary / Hierarchy bytes; 780.1 KB; 11,588 rows | Screenshot `…144613.png`; `verification-report.json` |
| `agent/07-governance` | Real Tabular Editor stills | `CUSTOMDATA()` expression; "0 BP issues" | `roles/Dynamic_Approver.tmdl`; G3 in the report |
| `agent/08-gates` | Drawn terminal and outro | Gate names and durations G0–G7; tree 66d9d9aa69; 11,588 rows · 20 KPIs · 67 assertions · 8 RLS scenarios · 0 BPA issues · 8/8 | `verification-report.md` |

## What was corrected from the 88.5 s LinkedIn film

Gate names and order; 13 ms re-labelled as one query (G4 benchmark: cold avg 17.5 ms); "55/55 tests" removed; "Create model
via MCP" removed (REQ-003 was built by a TOM script); count-ups through values the model never held removed; fabricated
VertiPaq byte splits replaced with the real ones; "3 hierarchies" corrected to 4; "0 RI violations" (recorded nowhere)
removed; PID 18420 removed; "Great for UI. Can't build the semantic model" reworded as the owner's test finding.

## Known residue

- `agent/04-report` still shows a drawn "(Blank)" state and a refresh modal before the real report. Its row counts are real;
  the progress counter is a loading animation, not a model value.
- The agent terminal frames show the local path `C:\Users\Shivansh\…\test_neon` and the Antigravity account line. No email.

## Overlay alignment corrected (2026-12-03, after review)

Highlight outlines in agent chapters 5 to 7 were drawn at hand-typed coordinates that missed their UI element by 4 to
25 px (10 to 55 px on screen at the camera's zoom). Each is now set to edges measured in the screenshot with
`motion_videos/scripts/measure-ui.py`, and checked on frames of the re-rendered master:

- `agent/05-dax-tie-out`: Run hover ring now on the button (`73..182 × 301..336`; was 25 px high); Run click cursor
  moved to the button and the rail click to the DAX icon; results reveal curtain starts below the editor (it whitened
  code lines 15 and 16); results spotlight top on the panel edge and right edge on the Pre-Tax/Tax column divider;
  folders spotlight now frames folders 01 to 04 (it cut through 03).
- `agent/06-engine`: timings spotlight on the Total/SE panel (`376..568 × 622..968`; was 10 px high and 10 px wide);
  xmSQL spotlight on its panel border; pre-run and scan curtains match the trace panels; Run and Clear on Run hover
  boxes match the ribbon button size.
- `agent/07-governance`: code reveal curtain kept inside the editor (it covered toolbar icons); RLS spotlight on the
  gutter line and editor border; "0 BP issues" pulse and spotlight on the status cell (`693..916`); role click cursor
  on DimApprover; FactAPBudget row glow padded evenly.

Chapters 2, 4 and 8 draw their UI and overlays from the same code; chapter 3's grain-guard spotlight sits on its lines.
No on-screen figure changed.

