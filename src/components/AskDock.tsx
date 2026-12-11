// The Ask AI dock: a launcher fixed to the bottom right, and a chat panel that any element with `data-ask` can open
// from anywhere on the page (`data-ask="finance"` or `"agent"` opens it on that project's questions). Desktop: a
// non-modal card, so the page still scrolls and the visitor can read while chatting. Mobile: a modal bottom sheet.
import { useEffect, useRef, useState } from "preact/hooks";
import type { Answer, Topic } from "../content/ask";
import Ask, { track } from "./Ask";
import Sparkle from "./Sparkle";
import "../styles/ask.css";

type Props = {
  endpoint: string;
  sitekey: string;
  answers: Answer[];
  topicTitles: Record<string, string>;
};

const TOPICS: Topic[] = ["finance", "agent"];

/** The project section crossing the middle of the viewport, if any. */
function readingNow(): Topic | null {
  const mid = window.innerHeight / 2;
  for (const id of TOPICS) {
    const r = document.getElementById(id)?.getBoundingClientRect();
    if (r && r.top < mid && r.bottom > mid) return id;
  }
  return null;
}

const typing = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

export default function AskDock({ endpoint, sitekey, answers, topicTitles }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);

  const show = (from: HTMLElement | null, wanted: string | null) => {
    const d = dialog.current;
    if (!d) return;
    const t = wanted && (TOPICS as string[]).includes(wanted) ? (wanted as Topic) : readingNow();
    setTopic(t);
    if (d.open) return;
    opener.current = from ?? (document.activeElement as HTMLElement | null);
    if (window.matchMedia("(min-width: 760px)").matches) d.show();
    else d.showModal();
    setOpen(true);
    track("ask-open", "Ask AI opened");
    // Focus the composer if the live model is on, otherwise the first suggested question.
    requestAnimationFrame(() => {
      const first = ["textarea:not(:disabled)", ".starters button:not(:disabled)", ".icon-btn"]
        .map((s) => d.querySelector<HTMLElement>(s))
        .find(Boolean);
      first?.focus();
    });
  };

  const hide = () => dialog.current?.close();

  useEffect(() => {
    const d = dialog.current!;
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-ask]");
      if (el) {
        e.preventDefault();
        show(el, el.dataset.ask || null);
        return;
      }
      // Evidence link inside the panel: close, open the trail, and let the anchor scroll to it.
      if ((e.target as Element | null)?.closest("[data-evidence]")) {
        d.close();
        document.querySelector<HTMLDetailsElement>("#evidence details")?.setAttribute("open", "");
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target) && !d.open) {
        e.preventDefault();
        show(null, null);
      } else if (e.key === "Escape" && d.open && !d.matches(":modal")) {
        // A modal dialog closes on Esc by itself; the non-modal desktop card needs this.
        e.preventDefault();
        d.close();
      }
    };
    const onClose = () => {
      setOpen(false);
      const back = opener.current;
      opener.current = null;
      if (back && back.isConnected) back.focus({ preventScroll: true });
    };
    // Tap on the backdrop (mobile sheet) closes it.
    const onBackdrop = (e: MouseEvent) => {
      if (e.target === d && d.matches(":modal")) d.close();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    d.addEventListener("close", onClose);
    d.addEventListener("click", onBackdrop);
    document.documentElement.classList.add("ask-ready");
    // Phones fade the launcher pill out only while the hero's own buttons (with its "Ask AI about my work") pass beneath
    // it, so it never sits over "Download CV" (ask.css) yet stays in view through the rest of the hero.
    const ctas = document.querySelector(".hero-copy .ctas");
    const io = new IntersectionObserver(([e]) => document.documentElement.classList.toggle("ask-hero", e.isIntersecting), {
      // Only the bottom strip the pill sits in (48px pill + 20px gap + safe area ≈ the bottom 14% of a phone screen).
      rootMargin: "-86% 0px 0px 0px",
    });
    if (ctas) io.observe(ctas);
    return () => {
      io.disconnect();
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      d.removeEventListener("close", onClose);
      d.removeEventListener("click", onBackdrop);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        class="ask-launcher"
        data-ask=""
        hidden={open}
        aria-label="Ask AI about Shivansh's work (beta)"
        aria-haspopup="dialog"
        title="Ask AI, beta (press /)"
      >
        <Sparkle />
        <span class="label">
          Ask AI <span class="beta">(Beta)</span>
        </span>
      </button>
      <dialog ref={dialog} id="ask" class="ask-dock" aria-labelledby="ask-title">
        <Ask endpoint={endpoint} sitekey={sitekey} answers={answers} topic={topic} topicTitles={topicTitles} open={open} onClose={hide} />
      </dialog>
    </>
  );
}
