# Ask API (Cloudflare Worker)

`POST /ask` answers a visitor's question about Shivansh's work from the CV and the two repos. It takes
`{ question, history, token }` (an optional `model` key is ignored unless it is on the allowlist) and returns
`{ status, answer, citations[], model, usage }`, where `answer` carries
`[n]` markers and each citation is a GitHub permalink to the lines used. `GET /usage` returns the same `usage` object alone.

## Models and usage

- **One model.** Every answer comes from Gemini 3.5 Flash-Lite: `GEMINI_MODELS` in `wrangler.toml` lists only it (key
  `lite`, also `DEFAULT_MODEL`). The page shows no model switch and sends no `model`; a `model` key that isn't on the list
  gets the default, so a visitor can never name another model. (The Worker still accepts a longer list, including an entry
  whose `id` is an ordered "try each in turn" list, with the default model answering when the chosen one is busy; nothing
  uses that now.)
- **Limits, per model id.** `GEMINI_LIMITS` in `wrangler.toml` maps each Gemini model id to its free-tier `rpd` and `rpm`
  from https://aistudio.google.com/rate-limit (Google publishes them there, not through the API), because Google sets quotas
  per model. `0` means unknown: the usage panel shows the count only. When Google refuses a model with a daily-quota 429,
  the Worker stores the limit from the error (`x:<day>:<id>`) and refuses questions until the reset, before any call; so
  does a model at its `rpd`.
- **Counting, per Google call.** `g:<day>:<slot>:<id>` counts every request Google accepted, per model and key, the 503
  retry included, as AI Studio's "Requests per model" counts them. So one question can add 1 or 2. `d:` (site) and `i:` (per IP hash) count visitor questions. All are keyed by the
  **Pacific** date, because Gemini's daily quotas reset at midnight Pacific. Calls made with the same key outside the Worker
  (the eval judge, other scripts) are invisible to it; AI Studio's usage page is the full record.
- **Standby key.** `GEMINI_API_KEY_STANDBY` (optional secret) is used only when the main key is missing or Google rejects it
  (401, 403, or 400 `API_KEY_INVALID`): a revoked or broken key doesn't take the panel down. A 429 or 503 never moves to it,
  so its project's allowance is never added to the main one; Google's API terms forbid getting around quota limits, and
  Google has restricted projects run "as a single project" across accounts. Its calls are counted under the `standby` slot
  and the panel says when it answered.
- **Busy.** A 503 is retried once after 1.5 s; if it fails again the Worker returns 503 with a "try again in a moment"
  message and the page stays live.
- `usage` = `{ models: [{ key, label, blurb, tries, used, rpd, rpm, exhausted }], google: [{ id, name, used, rpd, rpm, refused,
  full }], standby?: { used, google }, active, default, site: { used, limit }, you: { used, limit }, resetsAt }`. The page's
  ring shows `you` (this visitor against `PER_IP_DAILY`), with the reset time from `resetsAt` in the visitor's local time;
  the usage button shows Flash-Lite's `google` row for the active key, and `site`. No question text, no secrets.

## What it guarantees

- **Grounded or silent.** The model may use only the 12 passages retrieved for the question (BM25 over
  `src/corpus.json`). Retrieval (`rankIds` in `src/search-options.js`, shared with the eval) also takes the question's topic
  words, dropping words like "experience", "used" and "tools", and interleaves passages that hold all of them with the ordinary
  results, so a named tool ("DAX Studio") isn't crowded out by the CV's role passages; a few query-side synonyms map names
  to how the repos write them ("DAX Studio" to `dscmd`). Before an answer is returned, `src/check.ts` drops unknown citations, refuses an answer with no valid
  citation, and refuses an answer containing any number that does not appear in a cited passage.
- **Abuse limits.** CORS locked to the site; Cloudflare Turnstile; 10 questions a minute per IP hash (rate-limit binding);
  `PER_IP_DAILY` per IP hash, `DAILY_LIMIT` overall and each model's `rpd` (KV counters); 500 characters a question, 5 turns of
  history, 4,096 output tokens (thinking models spend part of it reasoning; the prompt caps answers at 150 words).
- **Privacy.** No question text is logged or stored (`observability` off). KV holds only counters: per day, per salted and
  truncated IP hash per day, Google calls per model and key per day, models refused for the day (all expire after 3 days),
  and monthly spend.
- **Cost.** `PROVIDER = "gemini"` uses the Gemini API free tier: $0. `PROVIDER = "anthropic"` switches to Claude Sonnet 5.5
  (`claude-sonnet-5-5`) with a hard `MONTHLY_USD_CAP` (default $5), checked before every call.
- **Fallback.** Over a limit, out of quota or without a key, the Worker returns 503 and the page switches to its prepared,
  hand-cited answers and the evidence trail.

## Deploy (owner steps)

1. Create a Gemini API key in Google AI Studio. Read each model's free-tier RPD and RPM on its rate-limit page, put them in
   `GEMINI_LIMITS` in `wrangler.toml`, and keep `DAILY_LIMIT` well below them (one question can use up to 2 calls). If Google renames a model, change
   its `id` there.
2. In Cloudflare: create a Turnstile widget for `shivansh9307.github.io` (note the site key and secret).
3. From `worker/`:
   ```bash
   npm install
   npx wrangler login
   npx wrangler kv namespace create USAGE        # paste the id into wrangler.toml
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put GEMINI_API_KEY_STANDBY   # optional spare: used only if the main key is rejected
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
cp .dev.vars.example .dev.vars    # put GEMINI_API_KEY in .dev.vars (gitignored), never in .dev.vars.example (tracked)
npm test                          # citation and number checks (offline)
npx wrangler dev                  # http://localhost:8787/ask
node ../ai/eval/run.mjs           # 30-question eval against wrangler dev -> ai/eval/report.md
node ../ai/eval/retrieval.mjs     # offline: does retrieval surface the needed passages?
```

### Local test on Windows (PowerShell), end to end

1. **Key.** https://aistudio.google.com → **Get API key** → **Create API key**. Note your model's free-tier daily quota.
2. **Worker** (terminal 1):
   ```powershell
   cd worker
   notepad .dev.vars        # GEMINI_API_KEY=<key>; leave TURNSTILE_SECRET empty locally (skips the human check)
                            # .dev.vars, not .dev.vars.example: the example is tracked by git
   npm install
   npm test
   npx wrangler dev         # http://localhost:8787/ask; KV and the rate limit are simulated locally
   ```
3. **Call it directly** (terminal 2). Expect `status: ok`, `[n]` markers and GitHub permalinks in `citations`:
   ```powershell
   $body = @{ question = "Where has Shivansh worked?" } | ConvertTo-Json
   Invoke-RestMethod http://localhost:8787/ask -Method Post -ContentType "application/json" `
     -Headers @{ Origin = "http://localhost:4321" } -Body $body | ConvertTo-Json -Depth 5
   Invoke-RestMethod http://localhost:8787/usage -Headers @{ Origin = "http://localhost:4321" } | ConvertTo-Json -Depth 4
   ```
   503 "at its limit": no key or quota used up. 503 "high demand": Google is busy with the model; try again in a moment.
   403 "Origin not allowed": the Origin is not in `ALLOWED_ORIGINS` (`.dev.vars`). Wrangler reads `.dev.vars` only at start.
   To try other limits locally, add a one-line `GEMINI_MODELS=[...]` to `.dev.vars` and restart.
4. **Site** (terminal 2, repo root). Vite reads `.env.local` only at start, so restart `npm run dev` after creating it:
   ```powershell
   Set-Content .env.local "PUBLIC_ASK_ENDPOINT=http://localhost:8787/ask"   # *.local is gitignored
   npm run dev
   ```
   Open http://localhost:4321, click the amber **Ask AI** button at the bottom right (or press `/`). The status reads "Live · cited answers";
   beside the send button are "Gemini 3.5 Flash-Lite" and a ring with your share of today's questions (hover for the
   count and reset time), and the bar-chart button in the header opens the shared limits.
   Stop `wrangler dev` and ask again: it switches to the prepared answers. Delete `.env.local` to go back to offline mode.

Rebuild the corpus after either repo, the CV, `src/content/status.json` or `src/content/faq.json` changes:
`npm run ai:index` in the site root, then `npx wrangler deploy` here (a push to `main` deploys only the site).

## How a question is answered (revision 15)

1. **Search by words and meaning.** BM25 word search (`search-options.js`, with pinned passages for current-role and
   experience questions) is fused with meaning search: the question is embedded with `gemini-embedding-001` (`embed.ts`)
   and ranked by cosine against every chunk's vector (`vectors.js`, int8, stored in `corpus.json`). If the embedding call
   fails or is slow, the search uses words alone.
2. **Agentic search.** Gemini gets the top 12 passages and one tool, `search`. When they don't answer the question it
   rewrites it (spelling fixed, abbreviations written out, the sources' words) and searches again, at most twice; the new
   passages are numbered on from [C13]. The call after the last search has tools off, so it must answer.
3. **Checks.** `check.ts` verifies every citation and number against all the passages the model saw.

The corpus build embeds chunks with the Gemini key (`GEMINI_API_KEY`, or this folder's `.dev.vars`).

**Embedding quota (free tier, `gemini-embedding-001`).** 1,000 embed requests a day per AI Studio project, reset at Pacific
midnight (about 08:00 UK), and **every text in a batch counts as one**. The live Worker's query embeddings (one per question,
one per agentic search query) come out of the same 1,000. A full corpus is about 850 texts; a rebuild embeds only new or
changed chunks (vectors are reused from `corpus.json` and from the gitignored cache `ai/corpus/.embed-cache.json`, keyed by
a hash of model, size and text, written after every batch).
- One build at a time (`ai/corpus/.index.lock`); requests go one by one, 20 texts each, at least 15s apart.
- A per-day 429 **pauses** the build at once: it prints Google's full error and the reset time, keeps the cache, leaves
  `corpus.json` untouched and exits with code **2**. Run `npm run ai:index` again after the reset to resume.
- Per-minute 429s and server errors retry with backoff (Google's retry delay, or 15s doubling with jitter, at most 5 min),
  up to 5 times, then pause the same way.
- `npm run ai:index -- --budget N` caps the texts one run embeds (default 800, leaving about 200 for the live Worker).
  Use `--budget 950` only for a first full fill before the new Worker is live.
- `node ai/eval/retrieval.mjs --vectors` spends about 74 embed requests a run.
- Never use the standby key's project to get more embedding quota (Google's anti-circumvention terms).
The FAQ (`src/content/faq.json`) is owner-reviewed: the build stops if an answer holds a number its sources don't.
An entry's `from` may also name a README-only repo (`hal`, `mcp`, `atl`, `rag`): its README at the pinned SHA is then the
source, the chip and link. `halcyon-tools` uses `hal`, so "Did Halcyon use Data Goblins skills?" is answered from Halcyon's
own README ("does not mention") rather than from the Profile tools list.
Every refusal is logged as `ask refused: <reason>` (model NO_EVIDENCE, no citation, no valid citation, unsupported
numbers, no passages), never with the question or answer text.
Certification questions ("Does Shivansh have PL-300?") get a cited answer from the `certifications` entry, whose source is
the owner's complete list in `status.json`. It is pinned (`EXAM_CODE` and credential words), and prompt rule 11 says a
credential missing from the list is not held. The guard lets an answer repeat an exam code from the question ("does not
hold DP-600") without the code's digits counting as a figure.
`node ai/eval/retrieval.mjs --vectors` checks retrieval for the eval questions and the casual phrasings in
`ai/eval/paraphrases.json`; `node ai/eval/run.mjs --set paraphrases --limit 15 --no-judge` runs them through the model.

## AI questions (revision 16)
- **Sources.**
  - `src/content/ai.json` is the owner's reviewed statement of AI tools and guardrails, how this assistant was built, and the other projects. Its tools list is not complete. The corpus builder turns it into three "Profile" passages, and `PINS` puts them first for AI words.
  - The READMEs of four more repos are indexed at pinned SHAs (`hal`, `mcp`, `atl`, `rag` in `facts.json`; clones via `HAL_REPO`, `MCP_REPO`, `ATL_REPO`, `RAG_REPO`). Only the two case studies' READMEs get the ranking boost.
- **Prompt.** Rule 6's scope covers the profile, every project and this assistant. Rule 12 governs AI answers:
  - Never say Shivansh lacks a tool no passage names.
  - Never link a Profile tool to a project whose own passage doesn't name it.
  - Where no source says whether a project was built with AI, say so; neither claim nor deny it.
  - The answers come from Gemini; Claude Code and Google Antigravity are what the assistant was built with.
- **Evals.** Items may carry `exclude`: terms a correct answer must never contain. For example, adv-08 must not answer "does not use" LangChain, and adv-02 must not say Shivansh ran Snowflake or "has not run" it.
  - `node ai/eval/run.mjs --cat adversarial --repeat 5 --no-judge` runs each adversarial item 5 times and reports a pass rate per item (`report-adversarial-x5.md`). Compare rates, not single runs. An excluded phrase is not counted when "not mention", "not say", "not cover" or "not state" comes before it in the same sentence with no "but" or "however" between (`ai/eval/grade.mjs`, shared with `run.mjs`). `node ai/eval/regrade.mjs <report.md> [--questions <file>] [--legacy] [--write]` re-grades a saved report offline.
  - Known issue (predates revision 16): cert-03 "Does he hold the DP-600?" sometimes gets "Shivansh does not currently hold any professional certifications" without the exam name, failing its required term. Correct and cited; not fixed.
  - Known issue (predates the `halcyon-tools` entry): fin-04 "What was the 2025-26 variance against the DEL plan in pounds?" is refused about 1 run in 5, logged as "check: no citation" (the model leaves out the [Cn] markers). 4/5 on cdde50a and on 9fc96cc; not fixed.
  - Known issue (seen live after revision 16): the short wording "List all his AI skills" lists the tools, but names guardrails only as "LLM evaluations and guardrails", without how Shivansh directs and checks AI output (2 live runs of 2). ai-09's longer wording gets the guardrails. Retrieval ranks the Profile passages first for both, so it is the model's choice, not a corpus gap. Not fixed.
  - Known issue (same wording): 2 of 5 local answers broke prompt rule 8, one as a bullet list and one well over 150 words. The panel doesn't render lists, so bullets show as raw markers. Not fixed; a possible later fix is to turn list lines into prose in the Worker before `check.ts` runs.
  - `--ids` and `--file` select items or another questions file.
