import { useEffect, useRef, useState } from "preact/hooks";
import type { Answer, Ref, Topic } from "../content/ask";
import Sparkle from "./Sparkle";

type Props = {
  endpoint: string;
  sitekey: string;
  answers: Answer[];
  /** The project the visitor was reading when the panel opened; its starters come first. */
  topic: Topic | null;
  topicTitles: Record<string, string>;
  /** Whether the dock is open: usage figures are fetched the first time it opens, not on every page view. */
  open: boolean;
  onClose: () => void;
};
type Turn = { q: string; a: string; refs: Ref[]; status: "ok" | "refused" | "static" | "error" };

/** From the Worker's GET /usage, and with every /ask reply: anonymous counts for today. The Worker has one model. */
type ModelUsage = { key: string; label: string; used: number; rpd: number; exhausted: boolean };
// `google`: requests this site sent to Google today with its main key, as AI Studio counts them. `standby`: the spare
// key's, present only on a day the main key was rejected and the spare one answered. `active`: the key answering now.
type GoogleUsage = { id: string; name: string; used: number; rpd: number; refused: boolean };
type Usage = {
  models: ModelUsage[];
  google?: GoogleUsage[];
  standby?: { used: number; google?: GoogleUsage[] };
  active?: "main" | "standby";
  site: { used: number; limit: number };
  you: { used: number; limit: number };
  /** The Worker's next counter reset (midnight Pacific), as an ISO time; shown in the visitor's local time. */
  resetsAt: string;
};
const MODEL = "Gemini 3.5 Flash-Lite";

const MAX = 500;
const MAX_TURNS = 6;
const STORE = "ask:v2";

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => string; reset: (id?: string) => void };
    goatcounter?: { count?: (o: Record<string, unknown>) => void };
  }
}

/** Anonymous usage event (no question text). GoatCounter's count.js ignores localhost. */
export const track = (path: string, title: string) => {
  try {
    window.goatcounter?.count?.({ path, title, event: true });
  } catch {
    /* analytics must never break the panel */
  }
};

/** Renders "[1]" / "[C2]" markers as superscript links to the numbered references below. */
function Cited({ text, refs, n }: { text: string; refs: Ref[]; n: number }) {
  const parts = text.split(/(\[C?\d+\])/g);
  return (
    <p>
      {parts.map((p, i) => {
        const m = /^\[C?(\d+)\]$/.exec(p);
        if (!m) return p;
        const k = Number(m[1]);
        return refs[k - 1] ? (
          <sup key={i}>
            <a href={`#ref-${n}-${k}`}>[{k}]</a>
          </sup>
        ) : null;
      })}
    </p>
  );
}

function Refs({ refs, n }: { refs: Ref[]; n: number }) {
  if (!refs.length) return null;
  return (
    <ol class="refs" aria-label="Sources">
      {refs.map((r, i) => (
        <li id={`ref-${n}-${i + 1}`} key={i}>
          <a href={r.href} rel="noopener" target="_blank">
            <span class="n">{i + 1}</span>
            {r.label}
          </a>
        </li>
      ))}
    </ol>
  );
}

const fmt = (n: number) => n.toLocaleString("en-GB");
const atTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};
/**
 * Colab-style usage: the model's name and a ring showing how much of THIS visitor's daily allowance (PER_IP_DAILY) is
 * used. The site-wide and Google limits are in the usage panel, not here. Without usage figures, only the name shows.
 */
function UsageRing({ usage }: { usage: Usage | null }) {
  const { used, limit } = usage?.you ?? { used: 0, limit: 0 };
  if (!usage || !(limit > 0)) return <span class="ask-usage"><span class="name">{MODEL}</span></span>;
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const at = atTime(usage.resetsAt);
  const label = `${MODEL}: ${fmt(Math.min(used, limit))} of ${fmt(limit)} of your questions used today.${at ? ` Resets at ${at}.` : ""}`;
  const r = 8;
  const c = 2 * Math.PI * r;
  return (
    <span class={`ask-usage${pct >= 80 ? " high" : ""}`} role="img" aria-label={label} title={label}>
      <span class="name" aria-hidden="true">
        {MODEL}
      </span>
      <svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true">
        <circle class="track" cx="11" cy="11" r={r} />
        {pct > 0 && <circle class="arc" cx="11" cy="11" r={r} stroke-dasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 11 11)" />}
      </svg>
      <span class="pct" aria-hidden="true">
        {pct}%
      </span>
    </span>
  );
}

function Meter({ used, limit }: { used: number; limit: number }) {
  if (!(limit > 0)) return null;
  const pct = Math.min(100, (used / limit) * 100);
  return (
    <span class={`meter${pct >= 80 ? " high" : ""}`} aria-hidden="true">
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}

/** Behind the usage button: the limits shared by every visitor. Gemini 3.5 Flash-Lite only; the visitor's own count is the ring. */
function UsagePanel({ usage }: { usage: Usage }) {
  // The key answering today is the project Google counts: the standby key's on a day the main key was rejected.
  const rows = (usage.active === "standby" ? usage.standby?.google : usage.google) ?? [];
  const g = rows.find((r) => r.name === MODEL) ?? rows[0];
  const m = usage.models[0];
  const google = g ? { used: g.used, limit: g.rpd, full: g.refused } : m ? { used: m.used, limit: m.rpd, full: m.exhausted } : null;
  const row = (name: string, used: number, limit: number, note?: string) => (
    <tr key={name}>
      <th scope="row">
        {name}
        {note && <span class="row-note"> · {note}</span>}
      </th>
      <td>
        {fmt(used)}
        <Meter used={note ? limit : used} limit={limit} />
      </td>
      <td>{limit > 0 ? fmt(limit) : "—"}</td>
    </tr>
  );
  const at = atTime(usage.resetsAt);
  return (
    <div class="usage-panel" id="ask-usage">
      <table>
        <thead>
          <tr>
            <th scope="col">
              <span class="sr-only">Counter</span>
            </th>
            <th scope="col">Today</th>
            <th scope="col">Daily limit</th>
          </tr>
        </thead>
        <tbody>
          {google && row(`${MODEL}, requests to Google`, google.used, google.limit, google.full ? "used up" : undefined)}
          {row("Questions, all visitors", usage.site.used, usage.site.limit)}
        </tbody>
      </table>
      <p>
        Requests this site sent to Google today, as AI Studio counts them, and questions asked by every visitor together. Your own
        questions are the ring beside the send button.
        {usage.active === "standby" ? " The main key was rejected today, so a standby key is answering." : ""}
        {at ? ` Resets at ${at} your time.` : ""}
      </p>
    </div>
  );
}

export default function Ask({ endpoint, sitekey, answers, topic, topicTitles, open, onClose }: Props) {
  const live = Boolean(endpoint);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [asked, setAsked] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState("");
  const [offline, setOffline] = useState(!live);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [showUsage, setShowUsage] = useState(false);
  // Turnstile runs unseen; its box shows only while Cloudflare wants a click.
  const [challenge, setChallenge] = useState(false);
  const token = useRef<string>("");
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string>("");
  const body = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const loaded = useRef(false);

  // The conversation survives closing the panel and reloading the page (this tab only).
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(STORE) ?? "null");
      if (s) {
        setTurns(s.turns ?? []);
        setAsked(s.asked ?? 0);
        if (s.offline) setOffline(true);
      }
    } catch {
      /* storage blocked: start fresh */
    }
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ turns, asked, offline }));
    } catch {
      /* storage blocked or full */
    }
  }, [turns, asked, offline]);

  // Usage figures: fetched once, the first time the dock opens with the live model on, then refreshed by every answer.
  // If this fails the ring and the usage button stay hidden; asking still works.
  const usageUrl = endpoint.replace(/\/ask\/?$/, "/usage");
  const fetched = useRef(false);
  useEffect(() => {
    if (!open || !live || offline || fetched.current || usageUrl === endpoint) return;
    fetched.current = true;
    fetch(usageUrl)
      .then((r) => (r.ok ? r.json() : null))
      .then((u: Usage | null) => {
        if (u?.models?.length) setUsage(u);
      })
      .catch(() => {});
  }, [open, live, offline]);

  // Keep the newest exchange in view: the pending question while it loads, then the answer from its start.
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const target = busy ? el.querySelector(".pending") : turns.length ? el.querySelectorAll(".pair")[turns.length - 1] : null;
    target?.scrollIntoView({ block: busy ? "nearest" : "start", behavior: "smooth" });
  }, [turns.length, busy]);

  // The human check (Cloudflare Turnstile) starts when the panel opens, not when the textarea is focused: on a phone
  // most questions are a tapped suggestion, which never focuses the textarea. ask() waits for the token.
  const waiters = useRef<((t: string) => void)[]>([]);
  const asking = useRef(false); // Cloudflare is showing its checkbox
  const scriptAdded = useRef(false);
  const ensureTurnstile = () => {
    if (!sitekey || widgetId.current || !widget.current) return;
    const mount = () => {
      if (!window.turnstile || !widget.current || widgetId.current) return;
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey,
        size: "flexible",
        appearance: "interaction-only",
        "before-interactive-callback": () => {
          asking.current = true;
          setChallenge(true);
        },
        "after-interactive-callback": () => {
          asking.current = false;
          setChallenge(false);
        },
        callback: (t: string) => {
          token.current = t;
          setChallenge(false);
          waiters.current.splice(0).forEach((r) => r(t));
        },
        // Turnstile refreshes an expired token itself; returning true from the error callback lets it retry quietly.
        "expired-callback": () => (token.current = ""),
        "error-callback": () => {
          token.current = "";
          return true;
        },
      });
    };
    if (window.turnstile) return mount();
    if (scriptAdded.current) return;
    scriptAdded.current = true;
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = mount;
    document.head.append(s);
  };
  /**
   * The current token, or the next one (a reset after each answer issues a fresh one). Gives up with "" after 15s, so
   * the Worker's own message shows, but never while the visitor is looking at Cloudflare's checkbox.
   */
  const getToken = () =>
    token.current || !sitekey
      ? Promise.resolve(token.current)
      : new Promise<string>((res) => {
          waiters.current.push(res);
          const wait = () => (asking.current ? setTimeout(wait, 15000) : res(token.current));
          setTimeout(wait, 15000);
        });

  const add = (t: Turn) => {
    setTurns((all) => [...all, t]);
    setAsked((n) => n + 1);
  };
  const showStatic = (a: Answer) => add({ q: a.q, a: a.a, refs: a.refs, status: "static" });

  const ask = async (q: string) => {
    const question = q.trim().slice(0, MAX);
    if (!question || busy) return;
    track("ask-question", "Ask AI question");
    if (offline) {
      const match = answers.find((a) => a.q === question);
      if (match) return showStatic(match);
      add({ q: question, a: "The live model is off right now, so only the suggested questions have answers. Each one cites its source.", refs: [], status: "error" });
      setText("");
      return;
    }
    setBusy(true);
    setPending(question);
    setText("");
    if (input.current) input.current.style.height = "";
    try {
      const history = turns.filter((t) => t.status === "ok").slice(-(MAX_TURNS - 1)).map((t) => ({ q: t.q, a: t.a }));
      ensureTurnstile();
      const t = await getToken();
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history, token: t }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        answer?: string;
        citations?: Ref[];
        status?: Turn["status"];
        message?: string;
        usage?: Usage;
      };
      const u = data.usage?.models?.length ? data.usage : null;
      if (u) setUsage(u);
      if (!res.ok || !data.answer) {
        // A busy minute is not the end: stay live unless the model, the site or this visitor is out for the day.
        const stuck = !u || u.models.every((m) => m.exhausted) || u.site.used > u.site.limit || u.you.used > u.you.limit;
        if ((res.status === 429 || res.status === 503) && stuck) setOffline(true);
        add({ q: question, a: data.message ?? "The live model could not answer. The suggested questions still have cited answers.", refs: [], status: "error" });
      } else {
        add({ q: question, a: data.answer!, refs: data.citations ?? [], status: data.status ?? "ok" });
      }
    } catch {
      setOffline(true);
      add({ q: question, a: "The live model is unreachable, so the panel has switched to the prepared, cited answers.", refs: [], status: "error" });
    } finally {
      setBusy(false);
      setPending("");
      token.current = "";
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
    }
  };

  const used = asked >= MAX_TURNS * 2;
  const isLive = live && !offline;
  useEffect(() => {
    if (open && isLive) ensureTurnstile();
  }, [open, isLive]);

  // Starters: the current project's first, and none that this conversation has already asked.
  const done = new Set(turns.map((t) => t.q));
  const rank = (a: Answer) => (topic && a.topic === topic ? 0 : a.topic === "general" ? 1 : 2);
  const starters = answers.filter((a) => !done.has(a.q)).sort((a, b) => rank(a) - rank(b));

  const grow = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  return (
    <div class="ask">
      <header class="ask-head">
        <span class="ask-avatar">
          <Sparkle />
        </span>
        <div class="ask-title">
          <h2 id="ask-title">
            Ask AI about Shivansh's work <span class="beta">(Beta)</span>
          </h2>
          <p class={`ask-status ${isLive ? "live" : "prepared"}`}>
            <span class="dot" aria-hidden="true" />
            {isLive ? "Live · cited answers" : "Prepared answers, cited by hand"}
          </p>
        </div>
        {isLive && usage && (
          <button
            type="button"
            class={`icon-btn usage-btn${showUsage ? " on" : ""}`}
            aria-expanded={showUsage}
            aria-controls="ask-usage"
            aria-label="Usage limits"
            title="Usage limits"
            onClick={() => setShowUsage((v) => !v)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M5 20V11M12 20V5M19 20v-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
            </svg>
          </button>
        )}
        {turns.length > 0 && (
          <button
            type="button"
            class="icon-btn"
            onClick={() => setTurns([])}
            aria-label="Start a new chat"
            title="New chat"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        )}
        <button type="button" class="icon-btn" onClick={onClose} aria-label="Close" title="Close (Esc)">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
        </button>
      </header>
      {/* Always shown, above everything else in the panel and outside the scrolling log, so it never scrolls away. */}
      <p class="ask-warn" role="note">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M12 3.5 2.5 20h19L12 3.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
          <path d="M12 10v4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          <circle cx="12" cy="17.2" r="1.2" fill="currentColor" />
        </svg>
        <span>AI can make mistakes. Check important details against the CV or project repos.</span>
      </p>

      {isLive && usage && showUsage && <UsagePanel usage={usage} />}

      <div class="ask-body" ref={body} aria-live="polite">
        <div class="msg ai intro">
          <span class="ask-avatar sm">
            <Sparkle />
          </span>
          <div class="bubble">
            <p>
              I answer only from Shivansh's CV and two project repos, and I cite every source. If the evidence isn't there, I say so
              rather than guess.
            </p>
            <details class="how">
              <summary>How this works, and what happens to your question</summary>
              <p>
                Your question is matched against an index of Shivansh's CV and the two repos. The closest passages go to the model with an
                instruction to answer only from them and to cite each one. Before an answer is shown, a check confirms that every
                citation exists and that every number in the answer appears in a cited passage; if not, you get a refusal instead.
              </p>
              <p>
                Questions are sent to Google's Gemini API to generate answers; on the free tier Google may use them to improve its
                products. Don't enter personal information. Only anonymous usage counts are stored. Limits: 500 characters a question
                and a few questions a visit.
              </p>
            </details>
          </div>
        </div>

        {turns.map((t, n) => (
          <div class="pair" key={n}>
            <div class="msg me">
              <p class="bubble">{t.q}</p>
            </div>
            <div class={`msg ai ${t.status}`}>
              <span class="ask-avatar sm">
                <Sparkle />
              </span>
              <div class="bubble">
                <Cited text={t.a} refs={t.refs} n={n} />
                <Refs refs={t.refs} n={n} />
                {t.status === "static" && <p class="tag">Prepared answer, written and cited by hand</p>}
                {t.status === "refused" && <p class="tag">Refused: the evidence did not support an answer</p>}
              </div>
            </div>
          </div>
        ))}

        {busy && (
          <div class="msg me pending">
            <p class="bubble">{pending}</p>
          </div>
        )}
        {busy && (
          <div class="msg ai">
            <span class="ask-avatar sm">
              <Sparkle />
            </span>
            <p class="bubble thinking">
              <span class="dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              Checking the sources…
            </p>
          </div>
        )}

        {starters.length > 0 && !used && (
          <div class="starters-wrap">
            <p class="starters-label">
              {topic && topicTitles[topic] ? (
                <>
                  Reading <b>{topicTitles[topic]}</b>? Try:
                </>
              ) : turns.length ? (
                "More to ask:"
              ) : (
                "Try one of these:"
              )}
            </p>
            <div class="starters" role="group" aria-label="Suggested questions">
              {starters.map((a) => (
                <button type="button" key={a.q} onClick={() => (offline ? (track("ask-question", "Ask AI question"), showStatic(a)) : ask(a.q))} disabled={busy}>
                  {a.q}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <footer class="ask-foot">
        {isLive ? (
          <form
            class="composer"
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
          >
            <label for="ask-input" class="sr-only">
              Ask a question about Shivansh's work
            </label>
            <div class="field">
              <textarea
                id="ask-input"
                ref={input}
                rows={1}
                maxLength={MAX}
                value={text}
                placeholder={used ? "That is the limit for one visit" : "Ask about projects, tools, roles"}
                onFocus={ensureTurnstile}
                onInput={(e) => {
                  const el = e.target as HTMLTextAreaElement;
                  setText(el.value);
                  grow(el);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
                    e.preventDefault();
                    ask(text);
                  }
                }}
                disabled={busy || used}
              />
              <UsageRing usage={usage} />
              <button type="submit" class="send" disabled={busy || used || !text.trim()} aria-label="Send question">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>
            <div ref={widget} class={`turnstile${challenge ? " shown" : ""}`} />
            <p class="meta">
              <span>AI-generated with Google Gemini. Don't enter personal information.</span>
              <span class="count mono">
                {text.length}/{MAX}
              </span>
            </p>
          </form>
        ) : (
          <p class="meta offline">The live model is off. The suggested questions have prepared answers, each cited to its source.</p>
        )}
        <p class="meta">
          <a href="#evidence" data-evidence>
            Evidence trail: every headline figure and its source, no model involved
          </a>
        </p>
      </footer>
    </div>
  );
}
