// The two case studies. Copy uses {{fact.id}} tokens, filled from facts.json at build time, so every
// figure on the page traces to a file and line at a pinned commit. Captions describe what is on screen
// in each clip; they are served as WebVTT from src/pages/media/[study]/[slug].vtt.ts.

export type Cue = [start: number, end: number, text: string];
/** start: seconds to skip on first play, for a clip that opens on a fade from black. */
export type Chapter = { slug: string; title: string; body: string[]; alt: string; cues: Cue[]; start?: number };
export type EvidenceRow = { claim: string; value: string; fact: string };
export type Study = {
  id: "finance" | "agent";
  repo: "fin" | "agt";
  index: string;
  title: string;
  dataLabel: string;
  dataTone: "real" | "synthetic";
  lede: string;
  /** One plain-English sentence: the decision it supports, for whom, and what changed. No jargon. */
  takeaway: string;
  /** What Shivansh did, as against the agent (agent project only). */
  role?: string;
  chips: [value: string, label: string][];
  provenance: string;
  chapters: Chapter[];
  evidence: EvidenceRow[];
  dataNote: string;
};

export const studies: Study[] = [
  {
    id: "finance",
    repo: "fin",
    index: "01",
    title: "UK Group Finance Reporting",
    dataLabel: "Real public data · Open Government Licence v3.0",
    dataTone: "real",
    lede:
      "UK central government reported as a corporate group: a SQL Server warehouse, a Power BI model and a {{fin.pages}}-page report on HM Treasury's OSCAR II releases, with every figure tied to the published files.",
    // Sources: README.md "What the numbers say" 1; docs/insights.md section 1.
    takeaway:
      "Using the UK government's published spending data, the report shows the 2025-26 underspend against plan is {{fin.del}}, not the {{fin.first}} that comparing a budget limit with a forecast suggests, so the headline no longer overstates the underspend.",
    chips: [
      ["{{fin.dax}}", "DAX tests equal independent SQL"],
      ["{{fin.rls}}", "security cases equal SQL"],
    ],
    provenance: "Motion reconstruction built from the repo's committed screenshots and evidence.",
    chapters: [
      {
        slug: "01-question",
        title: "The question",
        start: 1,
        body: [
          "What would UK central government look like if it reported like a corporate group? I treat the OSCAR II in-year releases, {{fin.release_span}}, as the ledger of one group: departments are business units and their arm's-length bodies are the entities.",
          "The report covers what a group finance team needs: an income and expenditure statement, outturn against plan, restatements, real terms and a page of data controls. It is built and proved in {{fin.desktop}}: no Power BI service, no cloud.",
        ],
        alt: "The executive summary page of the report, zooming to the 2025-26 headline cards.",
        cues: [
          [0, 2.5, "What would UK central government look like if it reported like a corporate group?"],
          [2.5, 5.0, "The report's executive summary page, from the repo's screenshots."],
          [5.0, 9.0, "Zoom to the headline cards: 2025-26 outturn against the DEL plan."],
        ],
      },
      {
        slug: "02-architecture",
        title: "How it fits together",
        body: [
          "Python fetches, parses and loads, and decides nothing about a number. Every business transform is T-SQL. The model reads one view per table and reshapes nothing, and the report was built with the pbir command line, not edited by hand.",
          "Around it sit SQL assertions on every load, DAX and security tests against SQL, an evidence ledger and four CI jobs. The diagram is drawn from docs/architecture.md in the repo.",
        ],
        alt: "Animated architecture diagram: published sources, Python pipeline, SQL Server warehouse, semantic model and report, with tests and CI.",
        cues: [
          [0, 1.4, "Python loads. T-SQL transforms. The model reads one view per table."],
          [1.4, 3.7, "Published sources feed a Python pipeline, then SQL Server 2022: raw, staging and quarantine; a star schema with a revision-delta fact; audit control tables; labelled synthetic tables."],
          [3.7, 5.4, "An Import semantic model in TMDL, then a 15-page PBIR report."],
          [5.4, 6.9, "Also built and tested: a 100-million-row scale replica, an Analysis Services side-car and an Excel PivotTable."],
          [6.9, 12, "Tests and CI around it: SQL assertions, DAX and security tests against SQL, an evidence ledger and four CI jobs."],
        ],
      },
      {
        slug: "03-headline",
        title: "The headline I corrected",
        body: [
          "My first version set a voted limit (DEL) beside a forecast (AME) and showed {{fin.mixed}}. On DEL only, 2025-26 is {{fin.del_var}} on a plan of {{fin.del_plan}}: {{fin.del}}, not {{fin.first}}. AME is left out of the headline and reconciled on its own.",
          "The variance page carries the working: each of the {{fin.cells}} plan variance cells has a verdict, and the reason for every large one is written down.",
        ],
        alt: "Zoom to the Variance (DEL) and Variance % (DEL) cards, then the variance reconciliation table.",
        cues: [
          [0, 1.6, "The executive summary page."],
          [1.6, 6.5, "Variance (DEL): -£8.50bn, -1.3%. My first version set DEL beside an AME forecast and led with -8.5%."],
          [6.5, 12, "The variance page: 2024-25 plan variances that need a reason, each with a verdict. 364 variance cells in all."],
        ],
      },
      {
        slug: "04-grain",
        title: "Restatements and the grain guard",
        body: [
          "Releases restate earlier months, so the fact table holds revision deltas: a release adds rows and never edits one, and an as-at measure rebuilds what any release said, or what was first reported.",
          "Plans are compared only at the grain they are published at. A DAX user-defined function, Grain.BelowGrain, returns BLANK below that grain instead of repeating a coarser plan. DAX test 723 checks it against SQL: {{fin.grain_test}} rows match.",
        ],
        alt: "The restatements page cards, then the Grain.BelowGrain function from functions.tmdl.",
        cues: [
          [0, 6.5, "Restatements: as at the March 2026 release £946.82bn, as first reported £958.29bn, a revision of -£11.47bn."],
          [6.5, 13, "The plan grain guard, Grain.BelowGrain, from functions.tmdl. Below its published grain a plan returns BLANK. DAX test 723: 26 of 26 rows match SQL."],
        ],
      },
      {
        slug: "05-proof",
        title: "How I know the numbers are right",
        body: [
          "Every file is checked as it loads: rows read equal rows loaded and the exact sum equals the control sum, for {{fin.releases}} releases. {{fin.dax}} DAX tests return the same grid as a SQL query that shares nothing with the model, and {{fin.rls}} security role cases match SQL.",
          "A hosted CI runner cannot run DAX, so CI checks a ledger of {{fin.ledger}} evidence files instead, along with {{fin.bpa}} Best Practice Analyzer rules on every pull request.",
        ],
        alt: "The data controls page, then seven rows of the DAX test results, each a pass.",
        cues: [
          [0, 5.5, "Data controls: each release file against the model. Rows read, rows loaded, and a difference to the file total of zero. 31 of 31 releases tie."],
          [5.5, 14, "Seven of the 129 DAX test results: expected rows equal model rows, each a pass. 129 of 129 DAX tests, 173 of 173 security cases, a 997-file evidence ledger, 63 BPA rules in CI."],
        ],
      },
    ],
    evidence: [
      { claim: "Releases that tie to the published files, rows and exact sums", value: "{{fin.releases}}", fact: "fin.releases" },
      { claim: "DAX tests that equal an independent SQL result", value: "{{fin.dax}}", fact: "fin.dax" },
      { claim: "Security role cases that equal SQL", value: "{{fin.rls}}", fact: "fin.rls" },
      { claim: "2025-26 variance against plan, on one basis (DEL)", value: "{{fin.del}}", fact: "fin.del" },
      { claim: "Plan grain guard: DAX against SQL", value: "{{fin.grain_test}} rows", fact: "fin.grain_test" },
      { claim: "Evidence files in the ledger CI checks", value: "{{fin.ledger}}", fact: "fin.ledger" },
      { claim: "Best Practice Analyzer rules on every pull request", value: "{{fin.bpa}}", fact: "fin.bpa" },
      { claim: "Taking it to the Power BI service", value: "{{fin.service}}", fact: "fin.service" },
      { claim: "Plan cells I could not explain, each under £1bn", value: "{{fin.limits}}", fact: "fin.limits" },
    ],
    dataNote:
      "All source data is public sector information under the {{fin.ogl}}. Two small tables are invented and registered as such: the users that drive the security roles ({{fin.synthetic}}) and five what-if settings. Neither feeds a real total.",
  },
  {
    id: "agent",
    repo: "agt",
    index: "02",
    title: "Autonomous BI Engineering Agent",
    dataLabel: "Synthetic data · generated with a fixed seed",
    dataTone: "synthetic",
    lede:
      "An agent workflow, run in the Google Antigravity CLI with Gemini, that builds a Power BI model and report from a YAML contract. Nothing ships until eight deterministic verification gates pass.",
    // Sources: requirements/REQ-003-corporate-ap-spend.yaml (business_context: audience, decision_questions); README.md
    // "Business Problem". G4's expected values: data/finance_ap/ground_truth/expected_metrics.json, written by
    // _compute_expected_metrics() in scripts/stage_finance_ap_data.py (Python Decimal sums of the staged CSVs), the
    // ground_truth_path in artifacts/runs/REQ-003/verification-report.json. Not SQL.
    takeaway:
      "On synthetic accounts-payable data, the CFO and controllers see spend against budget only after the totals match a separate Python calculation from the cleaned source files and each controller is limited to their own rows, so silent errors are caught before anyone relies on the numbers.",
    role: "I designed the contract, skills and eight gates; the agent writes the model.",
    chips: [
      ["{{agt.gates}}", "verification gates passed"],
      ["{{agt.assertions}}", "DAX assertions within ±0.01"],
      ["{{agt.rls}}", "RLS scenarios, zero leakage"],
    ],
    provenance: "Motion reconstruction built from real screenshots of the repo and the REQ-003 run. Chapter 1 uses Microsoft's Power BI Desktop for Apps footage; its closing card is my test finding.",
    chapters: [
      {
        slug: "01-constraint",
        title: "The constraint",
        body: [
          "Microsoft's Power BI Desktop for Apps (preview) builds an app from a prompt, on top of a semantic model. In my testing it connected read-only to an existing model; it could not author the star schema, the DAX or the RLS.",
          "That modelling layer is the part I set out to automate, and to check.",
        ],
        alt: "Power BI Desktop for Apps footage, then a card: great for the app layer, it couldn't author the model.",
        cues: [
          [0, 5, "Microsoft Power BI Desktop for Apps (preview): an app built from a prompt, over an existing semantic model."],
          [5, 7.5, "Great for the app layer. It couldn't author the model. In my testing: a read-only connection to an existing model; no star schema, no DAX, no RLS."],
        ],
      },
      {
        slug: "02-prompt",
        title: "Contract and skills",
        body: [
          "A run starts from a requirement file, {{agt.req}}, for a deliberately messy accounts payable estate, and from the workflow's skills: data profiling, dimensional modelling, DAX and RLS engineering, the pbir report builder and the verification tools.",
          "Gate G0 profiles the {{agt.files}} raw files and reconciles them to staging before any model exists.",
        ],
        alt: "The Antigravity CLI receives the REQ-003 prompt and its skills light up one by one.",
        cues: [
          [0, 3, "Antigravity CLI: the REQ-003 prompt asks for CorporateFinanceAP from messy accounts payable exports."],
          [3, 8.6, "Skills: bi-data-profiling for gate G0, bi-dimensional-modeling, pbir-cli, and DAX Studio with Tabular Editor for gates G0 to G7."],
        ],
      },
      {
        slug: "03-model",
        title: "The model",
        body: [
          "The model is a star schema with {{agt.contract}}, checked against the contract at G1. For this run it was built by a Tabular Editor TOM script and saved as TMDL.",
          "Budget measures carry a grain guard: they return BLANK when sliced by vendor or approver, a grain the budget does not have.",
        ],
        alt: "TMDL view with the Budget Spend measure's grain guard, then the eight-table star schema in Model view.",
        cues: [
          [0, 5, "TMDL view: the Budget Spend measure and its grain guard, BLANK when sliced by vendor or approver."],
          [5, 10.6, "Model view: the eight-table star schema. 8 tables, one-to-many relationships, hidden keys, 4 hierarchies."],
        ],
      },
      {
        slug: "04-report",
        title: "The report",
        body: [
          "Three report pages are written as PBIR, checked with pbir validate and reloaded into Power BI Desktop with pbir desktop refresh.",
          "The values on screen are the model's final values, taken from the run's screenshots: nothing counts up through numbers the model never held.",
        ],
        alt: "pbir validate and desktop refresh in a terminal, then the AP Executive Overview report page.",
        cues: [
          [0, 3, "Terminal: pbir validate, then pbir desktop refresh. Power BI Desktop attached."],
          [3, 14, "AP Executive Overview: Net AP Spend $33.5M, Budget Spend $70.6M, Budget Variance 52.5%, On-Time Payment 46.0%."],
        ],
      },
      {
        slug: "05-dax-tie-out",
        title: "DAX tie-out",
        body: [
          "G4 runs {{agt.assertions}} DAX assertions against the open model; each must match an independently computed value within ±0.01.",
          "The query shown returns all twenty KPIs in one row, so gross spend, credit memos and net spend can be checked to the cent.",
        ],
        alt: "DAX query view returning all twenty KPIs in one row.",
        cues: [
          [0, 7.1, "DAX query view: one row, twenty KPIs. Gross invoice spend 35,107,977.25, credit memos -1,600,086.41, net AP spend 33,507,890.84."],
        ],
      },
      {
        slug: "06-engine",
        title: "Engine and storage",
        body: [
          "G3 audits the model: Best Practice Analyzer errors and warnings both {{agt.bpa}}, and a VertiPaq footprint of {{agt.vpax}} across {{agt.rows}} rows.",
          "G4's benchmark averaged {{agt.cold}} on a cold cache. The 13 ms on screen is one DAX Studio query, not the benchmark.",
        ],
        alt: "DAX Studio server timings, an xmSQL storage engine query and the VertiPaq Analyzer table.",
        cues: [
          [0, 4, "DAX Studio server timings for one query: 13 ms, storage engine cache 0."],
          [4, 6, "The xmSQL storage engine query, with no CallbackDataID."],
          [6, 10.6, "VertiPaq Analyzer: 8 tables, 11,588 rows, 780.1 KB."],
        ],
      },
      {
        slug: "07-governance",
        title: "Security",
        body: [
          "Four RLS roles are tested at G5 by impersonation: {{agt.rls}} scenarios, with zero leakage.",
          "The dynamic approver role filters to the approver through a CUSTOMDATA() shim, and hides the budget table outright with FactAPBudget = FALSE(). The shim is what the role does today, so that is what this page says.",
        ],
        alt: "Tabular Editor showing the four RLS roles, the dynamic approver expression and the Best Practice Analyzer.",
        cues: [
          [0, 2, "Tabular Editor: four RLS roles and object-level security."],
          [2, 5, "The dynamic approver role: CUSTOMDATA() identifies the approver; the budget table is hidden."],
          [5, 8.1, "Best Practice Analyzer: no issues."],
        ],
      },
      {
        slug: "08-gates",
        title: "Eight gates",
        body: [
          "The run passes only if every gate passes, and G7 binds the result to the Git tree ({{agt.tree}}). This run passed {{agt.gates}} gates on {{agt.date}}; every timing is in the committed report.",
        ],
        alt: "The verify-all terminal with gates G0 to G7 passing, then the closing card.",
        cues: [
          [0, 8.5, "bi-agent verify-all: gates G0 to G7 pass with their recorded durations. Status PASS. Git tree 66d9d9aa69 bound to the verification report."],
          [8.5, 15, "11,588 rows, 20 DAX KPIs, 67 DAX assertions, 8 RLS scenarios, 0 BPA issues, 8 of 8 gates pass."],
        ],
      },
    ],
    evidence: [
      { claim: "Overall result of the REQ-003 run", value: "{{agt.pass}}", fact: "agt.pass" },
      { claim: "Raw files profiled and reconciled to staging (G0)", value: "{{agt.files}}", fact: "agt.files" },
      { claim: "Best Practice Analyzer errors and warnings (G3)", value: "{{agt.bpa}}", fact: "agt.bpa" },
      { claim: "DAX assertions within ±0.01 (G4)", value: "{{agt.assertions}}", fact: "agt.assertions" },
      { claim: "Cold query average (G4)", value: "{{agt.cold}}", fact: "agt.cold" },
      { claim: "RLS impersonation scenarios with zero leakage (G5)", value: "{{agt.rls}}", fact: "agt.rls" },
      { claim: "Rows in the model", value: "{{agt.rows}}", fact: "agt.rows" },
      { claim: "Data is synthetic, from a fixed seed", value: "generator", fact: "agt.seed" },
      { claim: "Dynamic RLS identifies the approver through a shim", value: "{{agt.customdata}}", fact: "agt.customdata" },
    ],
    dataNote:
      "All data in this project is synthetic: generated by a script with a fixed seed, and made messy on purpose so that the gates have something to catch. The run evidence for REQ-003 is committed under artifacts/runs/REQ-003.",
  },
];

export const GATES: [id: string, name: string, fact: string][] = [
  ["G0", "Raw data profiling and staging reconciliation", "agt.g0"],
  ["G1", "Design contract", "agt.g1"],
  ["G2", "PBIP and TMDL structure", "agt.g2"],
  ["G3", "BPA and VertiPaq audit", "agt.g3"],
  ["G4", "Live DAX reconciliation and performance", "agt.g4"],
  ["G5", "Live RLS impersonation", "agt.g5"],
  ["G6", "Report QA and Desktop render", "agt.g6"],
  ["G7", "Git governance and tree binding", "agt.g7"],
];
