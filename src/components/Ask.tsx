import { useRef, useState } from "preact/hooks";
import type { Answer, Ref } from "../content/ask";

type Props = {
  endpoint: string;
  sitekey: string;
  answers: Answer[];
};
type Turn = { q: string; a: string; refs: Ref[]; status: "ok" | "refused" | "static" | "error" };

const MAX = 500;
const MAX_TURNS = 6;

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => string; reset: (id?: string) => void };
  }
}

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
    <ol class="refs">
      {refs.map((r, i) => (
        <li id={`ref-${n}-${i + 1}`} key={i}>
          <a href={r.href} rel="noopener">
            {r.label}
          </a>
        </li>
      ))}
    </ol>
  );
}

export default function Ask({ endpoint, sitekey, answers }: Props) {
  const live = Boolean(endpoint);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(!live);
  const token = useRef<string>("");
  const widget = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string>("");

  const ensureTurnstile = () => {
    if (!sitekey || widgetId.current || !widget.current) return;
    const mount = () => {
      if (!window.turnstile || !widget.current) return;
      widgetId.current = window.turnstile.render(widget.current, {
        sitekey,
        size: "flexible",
        callback: (t: string) => (token.current = t),
      });
    };
    if (window.turnstile) return mount();
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = mount;
    document.head.append(s);
  };

  const showStatic = (a: Answer) => setTurns((t) => [...t, { q: a.q, a: a.a, refs: a.refs, status: "static" }]);

  const ask = async (q: string) => {
    const question = q.trim().slice(0, MAX);
    if (!question || busy) return;
    if (offline) {
      const match = answers.find((a) => a.q === question);
      if (match) return showStatic(match);
      setTurns((t) => [...t, { q: question, a: "The live model is off right now, so only the questions above have answers. Each one cites its source.", refs: [], status: "error" }]);
      return;
    }
    setBusy(true);
    try {
      const history = turns.filter((t) => t.status === "ok").slice(-(MAX_TURNS - 1)).map((t) => ({ q: t.q, a: t.a }));
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history, token: token.current }),
      });
      const data = (await res.json().catch(() => ({}))) as { answer?: string; citations?: Ref[]; status?: Turn["status"]; message?: string };
      if (!res.ok || !data.answer) {
        if (res.status === 429 || res.status === 503) setOffline(true);
        setTurns((t) => [...t, { q: question, a: data.message ?? "The live model could not answer. The cited answers above still work.", refs: [], status: "error" }]);
      } else {
        setTurns((t) => [...t, { q: question, a: data.answer!, refs: data.citations ?? [], status: data.status ?? "ok" }]);
      }
    } catch {
      setOffline(true);
      setTurns((t) => [...t, { q: question, a: "The live model is unreachable, so the panel has switched to the cited answers above.", refs: [], status: "error" }]);
    } finally {
      setBusy(false);
      token.current = "";
      if (widgetId.current) window.turnstile?.reset(widgetId.current);
      setText("");
    }
  };

  const used = turns.length >= MAX_TURNS * 2;

  return (
    <div class="ask">
      <div class="starters" role="group" aria-label="Suggested questions">
        {answers.map((a) => (
          <button type="button" key={a.q} onClick={() => (offline ? showStatic(a) : ask(a.q))} disabled={busy}>
            {a.q}
          </button>
        ))}
      </div>

      <div class="log" aria-live="polite">
        {turns.map((t, n) => (
          <article class={`turn ${t.status}`} key={n}>
            <p class="q">{t.q}</p>
            <Cited text={t.a} refs={t.refs} n={n} />
            <Refs refs={t.refs} n={n} />
            {t.status === "static" && <p class="tag">Prepared answer, written and cited by hand</p>}
          </article>
        ))}
        {busy && <p class="thinking">Checking the sources…</p>}
      </div>

      {live && !offline ? (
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
          <textarea
            id="ask-input"
            rows={2}
            maxLength={MAX}
            value={text}
            placeholder="Ask about the projects, tools or experience"
            onFocus={ensureTurnstile}
            onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
            disabled={busy || used}
          />
          <div class="row">
            <span class="count mono">
              {text.length}/{MAX}
            </span>
            <div ref={widget} class="turnstile" />
            <button type="submit" class="btn primary" disabled={busy || used || !text.trim()}>
              Ask
            </button>
          </div>
          {used && <p class="muted">That is the limit for one visit. The evidence trail below lists every headline figure and its source.</p>}
        </form>
      ) : (
        <p class="muted offline">The live model is off. The questions above have prepared answers, each cited to its source.</p>
      )}
    </div>
  );
}
