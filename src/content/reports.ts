// The finance report's committed page captures, in the report's own page order (docs/pages.md in the finance repo),
// then the Excel PivotTable read from the same model. Each image is the repo file at the pinned commit, copied
// byte for byte into src/assets/reports/ by `node scripts/reports.mjs`; `fact` is the existence-only fact in
// facts.json that check-facts verifies at that commit. Captions are paraphrased from docs/pages.md and carry no
// figures, so nothing here needs a value fact. Page 13's what-if is synthetic and its caption says so.
export type ReportPage = { file: string; title: string; fact: string; caption: string };

export const REPORT_PAGES: ReportPage[] = [
  {
    file: "01_executive_summary",
    title: "Executive summary",
    fact: "fin.shot_exec",
    caption: "An IBCS-informed summary: variance to plan for the latest full year and to the phased plan year to date, outturn across all budgets, then outturn by year in real terms and the ten largest departments.",
  },
  {
    file: "02_pnl_statement",
    title: "P&L statement",
    fact: "fin.shot_02",
    caption: "The group income and expenditure statement, line by line, with the prior year. The plan columns were taken out: their total added DEL limits to an AME forecast.",
  },
  {
    file: "03_variance",
    title: "Variance",
    fact: "fin.shot_03",
    caption: "Plan against outturn by Spending Review group as a bridge, and a reconciliation table that gives every variance a verdict and a reason.",
  },
  {
    file: "06_department_detail",
    title: "Department detail",
    fact: "fin.shot_06",
    caption: "A drill-through: outturn by month, as first reported and the revision since, and the largest organisations. No plan here, because none is published below the group.",
  },
  {
    file: "07_group_detail",
    title: "Group detail",
    fact: "fin.shot_07",
    caption: "A drill-through: monthly outturn against the phased plan, which is my own allocation of the annual plan and is labelled derived on the page.",
  },
  {
    file: "04_restatements",
    title: "Restatements",
    fact: "fin.shot_04",
    caption: "What each release changed and how much of it restated earlier months, with and without the rows flagged as source errors, and the data-quality findings.",
  },
  {
    file: "05_data_controls",
    title: "Data controls",
    fact: "fin.shot_05",
    caption: "File controls for every release (rows read, loaded and quarantined, and the file total against the model), then the cross-checks against other publications, failures first.",
  },
  {
    file: "08_nhs_balance_sheet",
    title: "NHS balance sheet",
    fact: "fin.shot_08",
    caption: "The sum of the NHS provider accounts by block of the balance sheet, with each opening balance checked against the prior year's close.",
  },
  {
    file: "09_nhs_cash_flow",
    title: "NHS cash flow",
    fact: "fin.shot_09",
    caption: "A cash flow derived by the indirect method, set line by line against the published lines, with the residual by section and year.",
  },
  {
    file: "10_nhs_elimination_control",
    title: "NHS elimination control",
    fact: "fin.shot_10",
    caption: "The sum of the provider accounts against the consolidated accounts, keyed by hand, as a gap by control line and year.",
  },
  {
    file: "11_pay_bridge",
    title: "Pay bridge",
    fact: "fin.shot_11",
    caption: "The change in the paybill as volume, rate, mix, entry and exit, with the departments behind it and the data coverage.",
  },
  {
    file: "12_forecast_accuracy",
    title: "Forecast accuracy",
    fact: "fin.shot_12",
    caption: "The departments' own forecasts scored against my run-rate and seasonal methods, with and without the returns flagged as errors.",
  },
  {
    file: "13_allocation_and_whatif",
    title: "Allocation and what-if",
    fact: "fin.shot_13",
    caption: "My own allocation rule over a real pool, tied to the pound in every year, and a what-if on invented settings: synthetic, and labelled so on the page.",
  },
  {
    file: "14_excel_pivot",
    title: "Excel PivotTable",
    fact: "fin.shot_14",
    caption: "Outturn by department and financial year in Excel, read from the same model.",
  },
];
