# shivansh9307.github.io

Portfolio site for **Shivansh Chauhan**, Data & BI Analyst, London. Live at **<https://shivansh9307.github.io>**.

One argument, practised on the page: every figure traces to a file and line at a pinned commit, and the page says which
data is real and which is synthetic.

## What's on it

| | |
|---|---|
| **UK Group Finance Reporting** | UK central government reported as a corporate group: SQL Server warehouse, Power BI model, 15-page report on HM Treasury OSCAR II releases. 31 of 31 releases tie to the published files; 129 of 129 DAX tests and 173 of 173 security cases equal SQL. Real public data (OGL v3). |
| **Autonomous BI Engineering Agent** | An agent workflow (Google Antigravity CLI with Gemini) that builds a Power BI model and report from a YAML contract and must pass eight verification gates. REQ-003 run: 8 of 8 gates, 67 DAX assertions within ±0.01, 8 RLS scenarios with zero leakage. Synthetic data. |
| **Ask about my work** | Questions answered from the CV and the two repos, every claim cited and every number checked against its citation before it is shown. Falls back to prepared, cited answers when the model is off. |

Each case study plays chapter clips rendered in Remotion from the repos' real screenshots and evidence; their provenance is in
[`docs/rebuild/media-provenance.md`](docs/rebuild/media-provenance.md).

## Stack

Astro 5 (static) · TypeScript · vanilla CSS · a Preact island for the Ask panel · self-hosted Newsreader, Inter and JetBrains
Mono. The Ask API is a Cloudflare Worker in [`worker/`](worker/README.md). Deployed to GitHub Pages by
`.github/workflows/deploy.yml` on every push to `main`.

## Running it

```bash
npm install
npm run dev          # http://localhost:4321
npm run build        # check-facts, astro build to dist/, check-secrets
npm run preview      # serve the build
npm run shots        # Playwright screenshots at 1440 and 375 (needs dev or preview running); --reduced for reduced motion
npm run check:links  # every link and permalink in dist/index.html
npm run og           # regenerate public/og.png
npm run sync:cv      # regenerate src/content/cv.json from the CV source (master.json)
npm run ai:index     # rebuild the Ask corpus from the repos at their pinned commits
```

## Licence

Code MIT. Report screenshots and clips depict the owner's own projects; the Power BI Desktop for Apps footage is used with the
owner's rights to it.
