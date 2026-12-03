# Phase 1: shot log and baseline (2026-12-02)

## Source

- **File:** `src/assets/powerbi/powerbi-apps-vs-agentic-bi-1080p60.mp4`
- **ffprobe:** 88.500 s, 1920×1080, H.264 High, 60 fps, 5,310 frames, no audio track. Container tag `Made with Remotion 4.0.547`.
- **Frames:** extracted at every detected cut (cut −0.5 s and cut +0.5 s) and on a 2 s grid, plus probes at 12.5–15.5 s. They live in `media-src/shotlog/` (gitignored), along with the contact sheets `sheet_grid_{1,2}.jpg`, `sheet_cuts_{1,2,3}.jpg` and the builder `make_sheets.py`.
- **Time resolution:** cut times come from luma differences. Boundaries marked ≈ are known to ±0.5 s from the frames.

## Verdict key

| Label | Meaning |
|---|---|
| **REAL** | Pixels come from a real screenshot or recording |
| **DRAWN** | Rendered by React/Remotion; not a product screen |
| **OVERLAY** | Real pixels with drawn labels or cards on top |

## Shot log

| # | In–out (s) | What the frames show | Pixels | Project | Verdict | Use on the new site |
|---|---|---|---|---|---|---|
| 1 | 0.00–3.48 | Star field, then a 3D laptop. Header "One prompt. Full Power BI stack." The laptop screen shows a drawn terminal and the AP Executive Overview | DRAWN (3D) + a real still | AGT | **Discard** | No |
| 2a | 3.48–≈5.0 | Title card "NEW · MICROSOFT PREVIEW / Power BI Desktop for Apps" | DRAWN | Constraint | **Discard** | No |
| 2b | ≈5.0–10.80 | Power BI Desktop for Apps footage: "Sales FY26 Performance" app, theme picker, Copilot chat. Labels "Prompt a React dashboard … no semantic model edits" and the reticle "READ-ONLY CONNECTION TO EXISTING MODEL / Eight DAX queries → pre-existing Sales FY26 semantic model" | OVERLAY on third-party footage (`motion_videos/public/assets/powerbi-apps.mp4`) | Constraint | **Supporting, only if licensed** | Only what is on screen, no "cannot" claim. Prefer your own recording (REC-A1) |
| 3a | 10.80–≈13.0 | Slam card "THE ARCHITECTURAL BOUNDARY / Great for UI. Can't build the semantic model. / No star schema · No DAX · No RLS" | DRAWN text | Constraint | **Discard** | The claim is asserted here, not demonstrated |
| 3b | ≈13.0–≈15.0 | Card "SO I ENGINEERED AN AGENTIC BI STACK / Build the model & report" | DRAWN text | AGT | **Discard** | No |
| 3c | ≈15.0–23.22 | Terminal "Antigravity CLI 1.5.20 · Shivansh Chauhan (Google AI Pro) · Gemini 4 Neon (High)": the REQ-003 prompt is typed, then 4 nodes appear (data-goblins-pbi, powerbi-modeling-mcp, pbir-cli, dax-studio + te2-bpa) | DRAWN (`AuthenticAgyCli`, no image layer) | AGT | **Discard** | Replace with real agy terminal footage (REC-A2) |
| 4a | 23.22–25.62 | TMDL view welcome screen. Label "Create model via MCP API" | OVERLAY on a real still (`Screenshot …213927.png`) | AGT | **Supporting** (the still) | Yes, but drop the label: REQ-003 was built by a TE2 TOM script, not live MCP |
| 4b | 25.62–28.38 | TMDL Script 3 with the `'Budget Spend'` measure. A zoomed card shows `VAR _InvalidGrain = ISCROSSFILTERED('DimVendor') \|\| ISCROSSFILTERED('DimApprover')`. Label "MULTI-GRAIN FACT PROTECTION · 20 KPIS" | OVERLAY. The card is a zoom of text present in the real still `…225902.png` | AGT | **Hero** (the still, zoomed for real) | Yes. Matches `pbi/CorporateFinanceAP/…/_Measures.tmdl:104-106` |
| 4c | 28.38–29.80 | TMDL Script 3 in full | REAL still | AGT | Supporting | Yes |
| 4d | 29.80–31.72 | Empty Model view, with table boxes appearing one by one | OVERLAY (boxes drawn in over a real empty Model view) | AGT | **Discard** | The build-up is fabricated |
| 4e | 31.72–33.72 | Model view of the 8-table star schema. Label "8 TABLES · 8 (1:\*) · HIDDEN KEYS · 3 HIERARCHIES" | REAL still (`…230111.png`) + label | AGT | **Supporting** | Yes, without the label (the "3 hierarchies" count is unverified) |
| 5 | 33.72–36.85 | Terminal `pbir desktop refresh …`, "pbir validate … 3 pages · 24 visuals", "Power BI Desktop attached · PID 18420 · localhost:49673" | DRAWN | AGT | **Rebuilt** | Corrected 2026-12-03: localhost:49673 appears in the real DAX Studio and Tabular Editor screenshots, so it stays; PID 18420 is unevidenced and was removed |
| 6a | 36.85–≈40.0 | AP Executive Overview with every card "(Blank)" and "Awaiting semantic model data refresh" | DRAWN (`AuthenticPbiDesktop.tsx:584,621`) | AGT | **Discard** | Fabricated state |
| 6b | ≈40.0–42.27 | Refresh modal ticking tables to "11,588 verified rows · 0 errors" | DRAWN (`AuthenticPbiDesktop.tsx:1008`) | AGT | **Discard** | The figure 11,588 is real (local `verification-report.json`); the modal is not |
| 6c | 42.27–≈43.5 | Report cards counting up through intermediate values ($28.8M, $46.9M, 14.4%, 0.0% at 42.77 s) | DRAWN | AGT | **Discard** | The intermediate values never existed in the model |
| 6d | ≈43.5–47.20 | Loaded AP Executive Overview: $33.5M, $70.6M, 52.5%, 46.0% | REAL still (`…230606.png`) | AGT | **Hero** | Yes |
| 7 | 47.20–48.50 | Card "8 AUTOMATED GATES · HUMAN SIGN-OFF / Verify every number" | DRAWN | — | **Discard** | No |
| 8a | 48.50–50.52 | Report view, then the DAX query view welcome screen. Label "Read & verify live metrics" | REAL stills (`…213949.png`) + label | AGT | Supporting | Optional |
| 8b | 50.52–55.42 | DAX query results: one row, 20 columns (Gross Invoice Spend 35107977.25, Credit Memo Amount −1600086.41, Net AP Spend 33507890.84 …), "Success (117.8 ms)". Zoom on 4 display folders | REAL still (`…225925.png`) + labels "CENT-LEVEL TIE-OUT", "4 DISPLAY FOLDERS · 20 DAX KPIS" | AGT | **Hero** | Yes. 117.8 ms is evidenced only by this screenshot |
| 9a | 55.42–≈61.0 | DAX Studio Server Timings: Total 13 ms, FE 11 ms, SE 2 ms, 4 SE queries. Label "TRUE COLD CACHE · 13 ms" | REAL still (`…144613.png`) + label | AGT | **Supporting** | Yes, captioned as a single DAX Studio session, not the G4 benchmark (cold avg 17.5 ms) |
| 9b | ≈61.0–≈63.0 | Code card "SET DC_KIND="AUTO" … Estimated size: rows = 8 bytes = 128". Label "CLEAN VERTIPAQ PUSHDOWN · 0 CALLBACKDATAID" | OVERLAY. Corrected 2026-12-03: the xmSQL text is present in the real still `Screenshot 2026-11-30 144613.png` | AGT | Supporting | Yes, as a zoom of the real still |
| 9c | ≈63.0–65.92 | VertiPaq Analyzer table. Label "VERTIPAQ · 780.1 KB · 0 RI VIOLATIONS" | DRAWN (`AuthenticDaxStudio.tsx:147-280`) | AGT | **Discard** | 780.1 KB is real (local report); the table is redrawn |
| 10a | 65.92–67.22 | Tabular Editor 2.29.0: model tree, roles BU_NorthAmerica, BU_Europe, BU_APAC, Dynamic_Approver; OLS panel. Label "Enforce security & standards" | REAL still (`…153428.png`) + label | AGT | **Supporting** | Yes |
| 10b | 67.22–70.42 | Zoomed RLS expression `VAR _Custom = CUSTOMDATA() … 'DimApprover'[UserPrincipalName] = _Identity`. Label "DYNAMIC FAIL-CLOSED RLS · BUDGET ISOLATED" | OVERLAY. The text is present in the real still and matches `roles/Dynamic_Approver.tmdl` | AGT | Supporting | Yes. It shows the CUSTOMDATA shim, which ADR-0006 says should go (see mismatch 6) |
| 10c | 70.42–73.92 | Tabular Editor OLS column permissions; status bar "0 BP issues". Label "BEST PRACTICE ANALYZER · 0 VIOLATIONS" | REAL still + label | AGT | Supporting | Yes |
| 11 | 73.92–82.12 | Terminal running `bi-agent verify-all` with gates 00–07 PASS, "STATUS: PRODUCTION READY · 8/8 GATES PASS · 0 SKIPS", "git diff: 0 lines changed", "SHA 66d9d9aa69 bound to verification-report.json", "55/55 tests PASS" | DRAWN | AGT | **Discard** | Re-present the real `verification-report.md` instead |
| 12 | 82.12–88.50 | Outro "Autonomous BI Engineering / Verified End-to-End". Chips: 11,588 Rows · 20 DAX KPIs · 13 ms Cold Run · 4 RLS Roles · 0 BP Issues · git diff: 0. Byline "Shivansh Chauhan · Data & BI Analyst" | DRAWN | — | **Discard** | No |

**Summary**
- **Real pixels:** about 38 s of the 88.5 s, counting overlaid shots. All are stills except the 3rd-party apps clip.
- **Hero candidates (all stills):** 4b (grain guard), 6d (loaded report) and 8b (DAX tie-out).
- **Cursor:** synthetic in every shot (`RealTimeCursor.tsx`).

## Mismatches the frames confirm or add

1. **The limitation is asserted, not shown.** Shot 3a states "Can't build the semantic model. No star schema · No DAX · No RLS". Shot 2b shows an app querying an existing model. No frame shows an attempt to create a model, or a failure to do so.
2. **Gate names and numbers differ.** The video's gate 03 is "VPAX Footprint", 04 is "13 ms Cold Query", 05 is "4 RLS Roles", 06 is "0 BPA Violations" and 07 is "PBIR Visual Render". The repo has G3 = BPA, G4 = live DAX, G5 = live RLS, G6 = report QA and G7 = git governance.
3. **"13 ms Cold Run"** (outro) comes from one DAX Studio screenshot. The REQ-003 G4 benchmark reports cold avg 17.5 ms, max 19.0 ms.
4. **"55/55 tests PASS"** (shot 11). `tests/` in the AGT repo defines 55 test functions, but no committed run result shows 55/55.
5. **"Create model via MCP API"** (shot 4a). The REQ-003 model was built by `scripts/tom/build_corporate_finance_ap_model.csx`.
6. **CUSTOMDATA shim.** Shot 10b and `roles/Dynamic_Approver.tmdl` both use `CUSTOMDATA()`, which ADR-0006 says to remove. Any site copy must describe the role as it actually is.
7. **Outro byline.** It reads "Data & BI Analyst", consistent with the current CV and site but not with the new brief (open question 4).

## Lighthouse baseline: live site, 2026-12-02 22:40 UTC

Run with Lighthouse 12 and headless Chrome. Reports are in `media-src/baseline/lh-{mobile,desktop}.report.{html,json}`.

| | Performance | Accessibility | Best Practices | SEO | LCP | FCP | TBT | CLS | Speed Index | Transfer |
|---|---|---|---|---|---|---|---|---|---|---|
| Mobile | **75** | 100 | 96 | 100 | 4.3 s | 3.8 s | 100 ms | 0.003 | 4.2 s | 345 KiB |
| Desktop | **85** | 100 | 100 | 100 | 1.7 s | 1.6 s | 0 ms | 0.086 | 1.6 s | 345 KiB |

Flagged on both:
- render-blocking requests (Google Fonts);
- unused JavaScript (the single 352 KB bundle);
- cache TTL;
- modern image formats and responsive images;
- DOM size;
- LCP image discovery and priority.

## CV backup

`C:\Users\Shivansh\Projects\Claude\Job_application\tools\master.backup-2026-12-02.json` and `gen_pdf.backup-2026-12-02.py`. Each matches its live file by md5.

## Corrections (2026-12-03)

- **Shot 9b** is an overlay, not a drawn card: the xmSQL text is in the real still `Screenshot 2026-11-30 144613.png`.
- **localhost:49673** is evidenced by the real DAX Studio and Tabular Editor screenshots. **PID 18420** is not, and the rebuilt chapter drops it.
- How each correction was applied is in `media-provenance.md`.
