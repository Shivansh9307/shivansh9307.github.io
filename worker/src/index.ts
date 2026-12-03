// POST /ask: answers a visitor's question from the CV and the two repos, with checked citations.
//
// Order of checks: CORS origin -> input limits -> Turnstile -> per-IP minute limit -> per-IP and global daily
// counts -> (Anthropic only) monthly spend cap -> retrieval -> model -> citation and number checks.
// Stored: anonymous counters only (KV). Question text is never logged or stored.
import { finalise } from "./check";
import { SYSTEM, userMessage } from "./prompt";
import { retrieve } from "./retrieve";
import { anthropic } from "./providers/anthropic";
import { gemini } from "./providers/gemini";
import { QuotaError, type Provider, type Turn } from "./providers/types";

export interface Env {
  USAGE: KVNamespace;
  RL_MINUTE: RateLimit;
  PROVIDER: string;
  GEMINI_MODEL: string;
  ANTHROPIC_MODEL: string;
  ALLOWED_ORIGINS: string;
  DAILY_LIMIT: string;
  PER_IP_DAILY: string;
  MONTHLY_USD_CAP: string;
  GEMINI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  TURNSTILE_SECRET?: string;
  IP_SALT?: string;
}

const MAX_QUESTION = 500;
const MAX_HISTORY = 5;
const MAX_ANSWER_IN_HISTORY = 1500;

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

async function bump(kv: KVNamespace, key: string, ttl: number) {
  const n = Number((await kv.get(key)) ?? "0") + 1;
  await kv.put(key, String(n), { expirationTtl: ttl });
  return n;
}

function provider(env: Env): Provider {
  if (env.PROVIDER === "anthropic") {
    if (!env.ANTHROPIC_API_KEY) throw new QuotaError("no anthropic key");
    return anthropic(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL);
  }
  if (!env.GEMINI_API_KEY) throw new QuotaError("no gemini key");
  return gemini(env.GEMINI_API_KEY, env.GEMINI_MODEL);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get("Origin") ?? "";
    const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim());
    const headers = new Headers({ Vary: "Origin" });
    if (allowed.includes(origin)) {
      headers.set("Access-Control-Allow-Origin", origin);
      headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
      headers.set("Access-Control-Max-Age", "86400");
    }
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: allowed.includes(origin) ? 204 : 403, headers });
    if (url.pathname !== "/ask" || req.method !== "POST") return json({ message: "Not found" }, 404, headers);
    if (!allowed.includes(origin)) return json({ message: "Origin not allowed" }, 403, headers);

    let body: { question?: unknown; history?: unknown; token?: unknown };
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

    const ip = req.headers.get("CF-Connecting-IP") ?? "0.0.0.0";
    if (env.TURNSTILE_SECRET && !(await turnstileOk(env.TURNSTILE_SECRET, typeof body.token === "string" ? body.token : "", ip))) {
      return json({ message: "The human check failed. Reload the page and try again." }, 403, headers);
    }

    const day = new Date().toISOString().slice(0, 10);
    const who = await ipHash(ip, env.IP_SALT ?? "", day);
    const { success } = await env.RL_MINUTE.limit({ key: who });
    if (!success) return json({ message: "That's a lot of questions in a minute. Try again shortly." }, 429, headers);
    if ((await bump(env.USAGE, `i:${day}:${who}`, 172800)) > Number(env.PER_IP_DAILY)) {
      return json({ message: "That's the limit for today. The prepared answers and evidence trail still work." }, 429, headers);
    }
    if ((await bump(env.USAGE, `d:${day}`, 259200)) > Number(env.DAILY_LIMIT)) {
      return json({ message: "Today's question budget is used up. The prepared answers and evidence trail still work." }, 503, headers);
    }
    const month = day.slice(0, 7);
    if (env.PROVIDER === "anthropic" && Number((await env.USAGE.get(`s:${month}`)) ?? "0") >= Number(env.MONTHLY_USD_CAP)) {
      return json({ message: "This month's budget is used up. The prepared answers and evidence trail still work." }, 503, headers);
    }

    const passages = retrieve([history.at(-1)?.q, question].filter(Boolean).join(" "));
    if (!passages.length) return json({ status: "refused", answer: "I don't have evidence for that in Shivansh's CV or repos.", citations: [] }, 200, headers);

    try {
      const { text, usd } = await provider(env).generate({ system: SYSTEM, user: userMessage(question, passages), history });
      if (usd > 0) {
        const spent = Number((await env.USAGE.get(`s:${month}`)) ?? "0") + usd;
        await env.USAGE.put(`s:${month}`, spent.toFixed(4), { expirationTtl: 40 * 86400 });
      }
      const out = finalise(text, passages);
      return json(
        { status: out.status, answer: out.answer, citations: out.citations.map((c) => ({ label: `${c.source} · ${c.label}`, href: c.href })) },
        200,
        headers,
      );
    } catch (e) {
      if (e instanceof QuotaError) return json({ message: "The model is at its limit right now. The prepared answers and evidence trail still work." }, 503, headers);
      return json({ message: "Something went wrong answering that. The prepared answers still work." }, 502, headers);
    }
  },
} satisfies ExportedHandler<Env>;
