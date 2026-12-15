// POST /ask: answers a visitor's question from the CV and the two repos, with checked citations.
// GET /usage: today's anonymous counts per model, for the whole site and for the caller, against their limits.
//
// Order of checks on /ask: CORS origin -> input limits -> Turnstile -> per-IP minute limit -> chosen model's daily
// limit -> per-IP and global daily counts -> (Anthropic only) monthly spend cap -> retrieval -> model -> citation and
// number checks. Stored: anonymous counters only (KV). Question text is never logged or stored.
// Every daily counter is keyed by the Pacific date, because that is when Gemini's daily quotas reset.
import { finalise } from "./check";
import { modelName, nextReset, pacificDay, parseLimits, parseModels, pickModel, type Limit, type ModelSpec } from "./models";
import { embedQueries } from "./embed";
import { SYSTEM, passagesText, userMessage } from "./prompt";
import { retrieve, type Chunk } from "./retrieve";
import { anthropic } from "./providers/anthropic";
import { gemini, type Hooks, type Slot } from "./providers/gemini";
import { QuotaError, type Turn } from "./providers/types";

export interface Env {
  USAGE: KVNamespace;
  RL_MINUTE: RateLimit;
  PROVIDER: string;
  GEMINI_MODELS?: string;
  GEMINI_LIMITS?: string;
  GEMINI_MODEL?: string;
  DEFAULT_MODEL?: string;
  ANTHROPIC_MODEL: string;
  ALLOWED_ORIGINS: string;
  DAILY_LIMIT: string;
  PER_IP_DAILY: string;
  MONTHLY_USD_CAP: string;
  GEMINI_API_KEY?: string;
  GEMINI_API_KEY_STANDBY?: string;
  ANTHROPIC_API_KEY?: string;
  TURNSTILE_SECRET?: string;
  IP_SALT?: string;
}

const MAX_QUESTION = 500;
const MAX_HISTORY = 5;
const MAX_ANSWER_IN_HISTORY = 1500;
const DAY_TTL = 3 * 86400;

const json = (body: unknown, status: number, headers: Headers) => {
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(body), { status, headers });
};

async function ipHash(ip: string, salt: string, day: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}|${day}|${ip}`));
  return [...new Uint8Array(buf).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function turnstileOk(secret: string, token: string, ip: string) {
  if (!token) return false;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token);
  form.append("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const data = (await r.json()) as { success?: boolean };
  return data.success === true;
}

const count = async (kv: KVNamespace, key: string) => Number((await kv.get(key)) ?? "0");

async function bump(kv: KVNamespace, key: string, ttl: number) {
  const n = (await count(kv, key)) + 1;
  await kv.put(key, String(n), { expirationTtl: ttl });
  return n;
}

type Catalogue = { models: ModelSpec[]; fallback: string; limits: Record<string, Limit> };

/** The models on offer. With PROVIDER=anthropic there is one, and the panel hides its switch. */
function catalogue(env: Env): Catalogue {
  if (env.PROVIDER === "anthropic") {
    return { models: [{ key: "claude", ids: [env.ANTHROPIC_MODEL], label: "Claude Sonnet 5.5", blurb: "", rpd: 0, rpm: 0 }], fallback: "claude", limits: {} };
  }
  const { models, fallback } = parseModels(env);
  return { models, fallback, limits: parseLimits(env, models) };
}

// Daily KV keys, all under the Pacific date:
//   g:<day>:<slot>:<model id>  requests sent to Google with that key (slot "main" or "standby"), every call counted
//   x:<day>:<slot>:<model id>  Google refused that model on that key for the day; the value is its stated daily limit
//   k:<day>                    the key that made the last counted call: the project answering today
//   d:<day>, i:<day>:<ip hash> visitor questions, site-wide and per visitor
// Each key is its own project in AI Studio, with its own quotas, so counts and limits are kept per key. The switch and the
// "used up" checks follow the key in use: on a day the main key is rejected, that is the standby key's project.
const calls = (pday: string, slot: Slot, id: string) => `g:${pday}:${slot}:${id}`;
const refusedKey = (pday: string, slot: Slot, id: string) => `x:${pday}:${slot}:${id}`;
const activeKey = (pday: string) => `k:${pday}`;

/** The key answering today: the one that made the last counted call (gemini.ts tries main first, every request). */
async function activeSlot(kv: KVNamespace, pday: string): Promise<Slot> {
  return (await kv.get(activeKey(pday))) === "standby" ? "standby" : "main";
}

// One Gemini model as Google sees it: requests this site sent today with one key, against its daily limit.
type GoogleUsage = { id: string; name: string; used: number; rpd: number; rpm: number; refused: boolean; full: boolean };

async function googleUsage(kv: KVNamespace, id: string, pday: string, limits: Record<string, Limit>, slot: Slot): Promise<GoogleUsage> {
  const used = await count(kv, calls(pday, slot, id));
  const refused = await kv.get(refusedKey(pday, slot, id));
  const rpd = Number(refused ?? "0") || limits[id]?.rpd || 0;
  return { id, name: modelName(id), used, rpd, rpm: limits[id]?.rpm ?? 0, refused: refused !== null, full: refused !== null || (rpd > 0 && used >= rpd) };
}

// A switch entry. `tries`: for a "best available" entry, the models it tries in order (display names).
// `used` and `rpd` add up its models; `rpd` is 0 unless every one of them has a known limit.
type ModelUsage = { key: string; label: string; blurb: string; tries: string[]; used: number; rpd: number; rpm: number; exhausted: boolean };

async function modelUsage(kv: KVNamespace, spec: ModelSpec, pday: string, limits: Record<string, Limit>): Promise<ModelUsage> {
  const slot = await activeSlot(kv, pday);
  const rows = await Promise.all(spec.ids.map((id) => googleUsage(kv, id, pday, limits, slot)));
  const tries = spec.ids.length > 1 ? spec.ids.map(modelName) : [];
  return {
    key: spec.key,
    label: spec.label,
    blurb: spec.blurb,
    tries,
    used: rows.reduce((n, r) => n + r.used, 0),
    rpd: rows.every((r) => r.rpd > 0) ? rows.reduce((n, r) => n + r.rpd, 0) : 0,
    rpm: rows.length === 1 ? rows[0].rpm : 0,
    exhausted: rows.every((r) => r.full),
  };
}

/** Today's anonymous counts: the switch entries, each Google model's requests per key, and visitor questions. */
async function usage(env: Env, pday: string, who: string, now: Date) {
  const { models, fallback, limits } = catalogue(env);
  const ids = [...new Set(models.flatMap((m) => m.ids))];
  const standby = await Promise.all(ids.map((id) => googleUsage(env.USAGE, id, pday, limits, "standby")));
  const standbyUsed = standby.reduce((n, r) => n + r.used, 0);
  return {
    models: await Promise.all(models.map((m) => modelUsage(env.USAGE, m, pday, limits))),
    google: await Promise.all(ids.map((id) => googleUsage(env.USAGE, id, pday, limits, "main"))),
    ...(standbyUsed > 0 ? { standby: { used: standbyUsed, google: standby } } : {}),
    active: await activeSlot(env.USAGE, pday),
    default: fallback,
    site: { used: await count(env.USAGE, `d:${pday}`), limit: Number(env.DAILY_LIMIT) },
    you: { used: await count(env.USAGE, `i:${pday}:${who}`), limit: Number(env.PER_IP_DAILY) },
    resetsAt: nextReset(now),
  };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get("Origin") ?? "";
    const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim());
    const headers = new Headers({ Vary: "Origin" });
    if (allowed.includes(origin)) {
      headers.set("Access-Control-Allow-Origin", origin);
      headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      headers.set("Access-Control-Max-Age", "86400");
    }
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: allowed.includes(origin) ? 204 : 403, headers });
    const route = `${req.method} ${url.pathname}`;
    if (route !== "POST /ask" && route !== "GET /usage") return json({ message: "Not found" }, 404, headers);
    if (!allowed.includes(origin)) return json({ message: "Origin not allowed" }, 403, headers);

    const now = new Date();
    const pday = pacificDay(now);
    const ip = req.headers.get("CF-Connecting-IP") ?? "0.0.0.0";
    const who = await ipHash(ip, env.IP_SALT ?? "", pday);

    if (route === "GET /usage") return json(await usage(env, pday, who, now), 200, headers);

    let body: { question?: unknown; history?: unknown; token?: unknown; model?: unknown };
    try {
      body = await req.json();
    } catch {
      return json({ message: "Bad request" }, 400, headers);
    }
    const question = typeof body.question === "string" ? body.question.trim() : "";
    if (!question || question.length > MAX_QUESTION) return json({ message: `Questions must be 1 to ${MAX_QUESTION} characters.` }, 400, headers);
    const history: Turn[] = (Array.isArray(body.history) ? body.history : [])
      .filter((t): t is Turn => !!t && typeof t.q === "string" && typeof t.a === "string")
      .slice(-MAX_HISTORY)
      .map((t) => ({ q: t.q.slice(0, MAX_QUESTION), a: t.a.slice(0, MAX_ANSWER_IN_HISTORY) }));
    const { models, fallback, limits } = catalogue(env);
    const spec = pickModel(models, fallback, body.model);
    let model: { key: string; label: string; note?: string } = { key: spec.key, label: spec.label };
    const reply = async (payload: Record<string, unknown>, status: number) =>
      json({ ...payload, model, usage: await usage(env, pday, who, now) }, status, headers);

    if (env.TURNSTILE_SECRET && !(await turnstileOk(env.TURNSTILE_SECRET, typeof body.token === "string" ? body.token : "", ip))) {
      return json({ message: "The human check failed. Reload the page and try again." }, 403, headers);
    }

    const { success } = await env.RL_MINUTE.limit({ key: who });
    if (!success) return reply({ message: "That's a lot of questions in a minute. Try again shortly." }, 429);
    // Checked before the visitor's own counters, so a refused model doesn't use up their questions.
    if ((await modelUsage(env.USAGE, spec, pday, limits)).exhausted) {
      const other = models.find((m) => m.key !== spec.key);
      const tip = other ? ` Switch to ${other.label}, or use the prepared answers.` : " The prepared answers and evidence trail still work.";
      return reply({ message: `${spec.label} has reached its daily limit.${tip}` }, 503);
    }
    if ((await bump(env.USAGE, `i:${pday}:${who}`, DAY_TTL)) > Number(env.PER_IP_DAILY)) {
      return reply({ message: "That's the limit for today. The prepared answers and evidence trail still work." }, 429);
    }
    if ((await bump(env.USAGE, `d:${pday}`, DAY_TTL)) > Number(env.DAILY_LIMIT)) {
      return reply({ message: "Today's question budget is used up. The prepared answers and evidence trail still work." }, 503);
    }
    const month = pday.slice(0, 7);
    if (env.PROVIDER === "anthropic" && Number((await env.USAGE.get(`s:${month}`)) ?? "0") >= Number(env.MONTHLY_USD_CAP)) {
      return reply({ message: "This month's budget is used up. The prepared answers and evidence trail still work." }, 503);
    }

    // Meaning search: the question's embedding (null on any failure, and the search uses words alone).
    const embedKey = env.GEMINI_API_KEY || env.GEMINI_API_KEY_STANDBY;
    const [qvec] = await embedQueries(embedKey, [question]);
    const passages: Chunk[] = retrieve(question, history.at(-1)?.q ?? "", 12, qvec);
    // Agentic search: the model's rewritten queries, each searched by words and meaning; passages already sent are
    // skipped, and new ones are appended, so finalise() checks citations against everything the model saw.
    const sent = new Set(passages.map((c) => c.id));
    const search = async (queries: string[]) => {
      const vecs = await embedQueries(embedKey, queries);
      const found: Chunk[] = [];
      queries.forEach((q, i) => {
        for (const c of retrieve(q, "", 6, vecs[i]))
          if (!sent.has(c.id) && found.length < 12) {
            sent.add(c.id);
            found.push(c);
          }
      });
      const from = passages.length;
      passages.push(...found);
      return found.length ? `New source passages:\n\n${passagesText(found, from)}` : "No new passages matched these queries.";
    };
    if (!passages.length) {
      console.log("ask refused: no passages retrieved");
      return reply({ status: "refused", answer: "I don't have evidence for that in Shivansh's CV or repos.", citations: [] }, 200);
    }

    // Every request to Google is counted on the model and key it used; a model Google refuses for the day is remembered
    // with its stated limit (or today's count), so the panel shows it as used up and the chain skips it until the reset.
    const hooks: Hooks = {
      call: async (id, slot) => {
        await bump(env.USAGE, calls(pday, slot, id), DAY_TTL);
        // Written only when the key changes: KV's free tier allows 1,000 writes a day, reads are plentiful.
        if ((await env.USAGE.get(activeKey(pday))) !== slot) await env.USAGE.put(activeKey(pday), slot, { expirationTtl: DAY_TTL });
      },
      dayLimit: async (id, limit, slot) => {
        const n = limit ?? Math.max(1, await count(env.USAGE, calls(pday, slot, id)));
        await env.USAGE.put(refusedKey(pday, slot, id), String(n), { expirationTtl: DAY_TTL });
      },
      skip: async (id) => (await googleUsage(env.USAGE, id, pday, limits, await activeSlot(env.USAGE, pday))).full,
    };
    const answer = async (m: ModelSpec) => {
      if (env.PROVIDER === "anthropic") {
        if (!env.ANTHROPIC_API_KEY) throw new QuotaError("no anthropic key");
        await hooks.call(m.ids[0], "main");
        return anthropic(env.ANTHROPIC_API_KEY, m.ids[0]).generate({ system: SYSTEM, user: userMessage(question, passages), history });
      }
      const keys = [
        { slot: "main" as const, key: env.GEMINI_API_KEY },
        { slot: "standby" as const, key: env.GEMINI_API_KEY_STANDBY },
      ];
      return gemini(keys, m.ids, hooks).generate({ system: SYSTEM, user: userMessage(question, passages), history, search });
    };
    const other = models.find((m) => m.key !== spec.key);

    try {
      let used = spec;
      let note: string | undefined;
      let result: Awaited<ReturnType<typeof answer>>;
      try {
        result = await answer(spec);
      } catch (e) {
        // The chosen model is busy or used up: the default model answers instead, and the answer says so.
        const def = models.find((m) => m.key === fallback);
        if (!(e instanceof QuotaError) || (e.scope !== "busy" && e.scope !== "day") || !def || def.key === spec.key) throw e;
        if ((await modelUsage(env.USAGE, def, pday, limits)).exhausted) throw e;
        const many = spec.ids.length > 1;
        const who = many ? "the smarter models" : spec.label;
        note = e.scope === "day" ? `${who} reached today's limit` : `${who} ${many ? "were" : "was"} busy`;
        try {
          result = await answer(def);
        } catch {
          throw e;
        }
        used = def;
      }
      model = { key: used.key, label: used.ids.length > 1 ? modelName(result.model) : used.label, ...(note ? { note } : {}) };
      if (result.usd > 0) {
        const spent = Number((await env.USAGE.get(`s:${month}`)) ?? "0") + result.usd;
        await env.USAGE.put(`s:${month}`, spent.toFixed(4), { expirationTtl: 40 * 86400 });
      }
      const out = finalise(result.text, passages, question);
      // The reason only, never the question or the answer text: visitors' questions stay out of the logs.
      if (out.status === "refused") console.log(`ask refused: ${out.reason} (model ${result.model}, searches ${result.searches ?? 0})`);
      return reply(
        {
          status: out.status,
          answer: out.answer,
          citations: out.citations.map((c) => ({ label: c.label === c.source ? c.title : `${c.source} · ${c.label}`, href: c.href })),
          searches: result.searches ?? 0,
        },
        200,
      );
    } catch (e) {
      if (e instanceof QuotaError) {
        if (e.scope === "day") {
          const tip = other ? ` Switch to ${other.label}, or use the prepared answers.` : " The prepared answers and evidence trail still work.";
          return reply({ message: `${spec.label} has reached Google's daily limit.${tip}` }, 503);
        }
        if (e.scope === "minute") return reply({ message: `${spec.label} is busy this minute. Try again shortly.` }, 429);
        if (e.scope === "busy") {
          const tip = other ? ` Try again, or switch to ${other.label}.` : " Try again in a moment.";
          return reply({ message: `Google reports high demand for ${spec.label} right now.${tip}` }, 503);
        }
        return reply({ message: "The model is at its limit right now. The prepared answers and evidence trail still work." }, 503);
      }
      return reply({ message: "Something went wrong answering that. The prepared answers still work." }, 502);
    }
  },
} satisfies ExportedHandler<Env>;
