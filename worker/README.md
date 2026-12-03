# Ask API (Cloudflare Worker)

`POST /ask` answers a visitor's question about Shivansh's work from the CV and the two repos. It returns
`{ status, answer, citations[] }`, where `answer` carries `[n]` markers and each citation is a GitHub permalink to the lines used.

## What it guarantees

- **Grounded or silent.** The model may use only the 12 passages retrieved for the question (BM25 over
  `src/corpus.json`). Before an answer is returned, `src/check.ts` drops unknown citations, refuses an answer with no valid
  citation, and refuses an answer containing any number that does not appear in a cited passage.
- **Abuse limits.** CORS locked to the site; Cloudflare Turnstile; 10 questions a minute per IP hash (rate-limit binding);
  `PER_IP_DAILY` per IP hash and `DAILY_LIMIT` overall (KV counters); 500 characters a question, 5 turns of history,
  1,200 output tokens.
- **Privacy.** No question text is logged or stored (`observability` off). KV holds only counters: per day, per salted and
  truncated IP hash per day (expires after 2 days), and monthly spend.
- **Cost.** `PROVIDER = "gemini"` uses the Gemini API free tier: $0. `PROVIDER = "anthropic"` switches to Claude Sonnet 5.5
  (`claude-sonnet-5-5`) with a hard `MONTHLY_USD_CAP` (default $5), checked before every call.
- **Fallback.** Over a limit, out of quota or without a key, the Worker returns 503 and the page switches to its prepared,
  hand-cited answers and the evidence trail.

## Deploy (owner steps)

1. Create a Gemini API key in Google AI Studio. Check the free-tier daily request quota for your model there and set
   `DAILY_LIMIT` in `wrangler.toml` below it; set `GEMINI_MODEL` to the current free Flash model if the default alias changes.
2. In Cloudflare: create a Turnstile widget for `shivansh9307.github.io` (note the site key and secret).
3. From `worker/`:
   ```bash
   npm install
   npx wrangler login
   npx wrangler kv namespace create USAGE        # paste the id into wrangler.toml
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put TURNSTILE_SECRET
   npx wrangler secret put IP_SALT               # any long random string
   npx wrangler deploy                           # prints https://portfolio-ask.<account>.workers.dev
   ```
4. In the portfolio repo's GitHub settings, add Actions **variables** (not secrets; both are public by design):
   `PUBLIC_ASK_ENDPOINT = https://portfolio-ask.<account>.workers.dev/ask` and `PUBLIC_TURNSTILE_SITEKEY = <site key>`.
   The next deploy turns the live panel on. With the variables empty, the panel stays in prepared-answer mode.

To switch to Claude later: `npx wrangler secret put ANTHROPIC_API_KEY`, set `PROVIDER = "anthropic"`, redeploy.

## Develop and test

```bash
cp .dev.vars.example .dev.vars    # put GEMINI_API_KEY in it; gitignored
npm test                          # citation and number checks (offline)
npx wrangler dev                  # http://localhost:8787/ask
node ../ai/eval/run.mjs           # 30-question eval against wrangler dev -> ai/eval/report.md
node ../ai/eval/retrieval.mjs     # offline: does retrieval surface the needed passages?
```

Rebuild the corpus after either repo or the CV changes: `npm run ai:index` in the site root, then redeploy.
