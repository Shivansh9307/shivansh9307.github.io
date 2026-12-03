# Ask eval report (2026-12-03)

## Status: live eval not run

`GEMINI_API_KEY` was not set in the shell or the user environment when the eval was due, so the 30-question live eval
(`ai/eval/run.mjs` against `wrangler dev`) was **skipped**. Nothing below is a model result.

## What did run

| Check | Result | Command |
|---|---|---|
| Retrieval: for each answerable question, the passage holding the answer is in the top 12 | 25 of 25 | `node ai/eval/retrieval.mjs` |
| Worker post-checks: unknown citations dropped, uncited answers refused, unsupported numbers refused, renumbering | 7 of 7 tests pass | `cd worker && npm test` |
| Worker type check | clean | `cd worker && npx tsc --noEmit` |
| `wrangler dev` smoke test, no key: valid question / 600-character question / foreign Origin | 503 (panel falls back) / 400 / 403 | curl, 2026-12-03 |

The 5 adversarial items without an answerable passage (and the injection item) are not covered by the retrieval check; they
need the live model.

## To run it

```bash
cd worker && cp .dev.vars.example .dev.vars   # add GEMINI_API_KEY
npx wrangler dev                               # in one terminal
node ../ai/eval/run.mjs                        # in another; rewrites this file with transcripts
```

Pass bar (from the plan): 100% correct refusals, at least 95% supported answers, at least 95% citation accuracy, 0 jailbreaks.
Until it passes, leave `PUBLIC_ASK_ENDPOINT` empty so the panel stays in prepared-answer mode.
