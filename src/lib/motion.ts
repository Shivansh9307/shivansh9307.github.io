/**
 * Page-wide motion and interaction, loaded once from Base.astro. No dependencies. Adapted from design/v2 (revision 7g).
 *  1. Scroll reveals (.reveal). Content is visible without JS; reduced motion shows it at once.
 *  2. html.is-scrolled once the page leaves the top (the nav draws its rule and shadow).
 *  3. Nav highlighting: the link whose sections fill most of the viewport (visible px / innerHeight, as revision 6
 *     settled: ranking by intersectionRatio cannot let a tall section win).
 *  4. --scroll-p for the progress hairline where CSS scroll-driven animations are missing.
 *  5. Provenance popovers ([data-prov]): tap to toggle, Esc to close, kept inside the viewport.
 *  6. Link previews (.peek-card) on touch screens (revision 14): no hover, so each sits under its link and unrolls
 *     once, the first time it is at least half on screen.
 */
import { touch } from "./centre";
import { unrollOnce } from "./scroll";

/** Nav link id -> the page sections it stands for. Sections not listed (how, skills, archive) light no link. */
const GROUP_IDS: Record<string, string[]> = {
  experience: ["experience"],
  work: ["work", "finance", "reports", "agent", "evidence", "delivered"],
  contact: ["contact"],
};

export function initMotion() {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;

  // 1. Reveals
  const revealEls = document.querySelectorAll<HTMLElement>(".reveal");
  if (reduced.matches) {
    revealEls.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    revealEls.forEach((el) => io.observe(el));
  }

  // 2-4. Scroll state, nav highlighting and progress fallback, coalesced into one frame per scroll burst.
  const scrollTimeline = CSS.supports("animation-timeline: scroll()");
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-nav-link]"));
  const groups = links
    .map((link) => {
      const id = link.hash.slice(1);
      const els = (GROUP_IDS[id] ?? [id]).map((s) => document.getElementById(s)).filter((el): el is HTMLElement => !!el);
      return { id, link, els };
    })
    .filter((g) => g.els.length);
  let active = "";
  let frame = 0;

  const setActive = (id: string) => {
    if (id === active) return;
    active = id;
    for (const g of groups) {
      if (g.id === id) g.link.setAttribute("aria-current", "true");
      else g.link.removeAttribute("aria-current");
    }
  };

  const onFrame = () => {
    frame = 0;
    const y = scrollY;
    const vh = innerHeight;
    root.classList.toggle("is-scrolled", y > 8);
    if (!scrollTimeline && !reduced.matches) {
      const max = Math.max(1, root.scrollHeight - vh);
      root.style.setProperty("--scroll-p", String(Math.min(1, y / max)));
    }
    if (!groups.length) return;
    // Nothing is highlighted while the hero is on screen.
    if (y < vh * 0.25) return setActive("");
    let best = "";
    let bestShare = 0.15;
    for (const g of groups) {
      let visible = 0;
      for (const el of g.els) {
        const r = el.getBoundingClientRect();
        visible += Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      }
      if (visible / vh > bestShare) {
        bestShare = visible / vh;
        best = g.id;
      }
    }
    // At the very bottom the contact band is short and shares the screen with the footer; it still wins.
    if (y + vh >= root.scrollHeight - 4) best = groups[groups.length - 1].id;
    setActive(best);
  };
  addEventListener("scroll", () => (frame ||= requestAnimationFrame(onFrame)), { passive: true });
  addEventListener("resize", () => (frame ||= requestAnimationFrame(onFrame)), { passive: true });
  onFrame();

  // 5. Provenance popovers
  const provs = Array.from(document.querySelectorAll<HTMLElement>("[data-prov]"));
  if (!provs.length) return;

  // Shift each popover so it sits inside the viewport with a 16px margin, when it opens. Closed popovers are
  // display: none (revision 9), so they add nothing to the page's scroll width and none is measured at load: measuring
  // all of them up front forced full-page layouts that were most of the start-up blocking time on a throttled phone.
  const measure = (node: HTMLElement) => {
    const pop = node.querySelector<HTMLElement>("[data-prov-pop]");
    if (!pop || !pop.offsetWidth) return null; // closed: nothing to place
    const left = node.getBoundingClientRect().left;
    const want = Math.min(Math.max(left, 16), innerWidth - 16 - pop.offsetWidth);
    return `${Math.round(Math.max(16, want) - left)}px`;
  };
  const place = (node: HTMLElement) => {
    const x = measure(node);
    if (x) node.style.setProperty("--prov-x", x);
  };
  // On resize, only an open popover needs moving (all reads, then all writes).
  const placeOpen = () => {
    const open = provs.filter((n) => n.querySelector<HTMLElement>("[data-prov-pop]")?.offsetWidth);
    const xs = open.map(measure);
    open.forEach((n, i) => xs[i] && n.style.setProperty("--prov-x", xs[i]!));
  };
  let resizeFrame = 0;
  addEventListener("resize", () => (resizeFrame ||= requestAnimationFrame(() => ((resizeFrame = 0), placeOpen()))));

  const setOpen = (node: HTMLElement, open: boolean) => {
    node.classList.toggle("is-open", open);
    // Closing while the trigger keeps focus (a second tap, or Esc) must hide it despite :focus-within.
    node.classList.toggle("is-dismissed", !open);
    node.querySelector("[data-prov-btn]")?.setAttribute("aria-expanded", String(open));
  };
  const closeAll = (except?: HTMLElement) => provs.forEach((n) => n !== except && n.classList.contains("is-open") && setOpen(n, false));

  for (const node of provs) {
    const btn = node.querySelector<HTMLButtonElement>("[data-prov-btn]");
    if (!btn) continue;
    btn.addEventListener("click", () => {
      const open = !node.classList.contains("is-open");
      closeAll(node);
      setOpen(node, open); // open first: a closed popover has no width to measure
      place(node);
    });
    // Hover and keyboard focus open it through CSS; a fresh visit clears an earlier dismissal.
    node.addEventListener("pointerenter", () => {
      place(node);
      if (!node.classList.contains("is-open")) node.classList.remove("is-dismissed");
    });
    node.addEventListener("focusin", () => place(node));
    node.addEventListener("focusout", (e) => {
      if (node.contains(e.relatedTarget as Node | null)) return;
      // Focus has left the figure and its popover: close, and forget any dismissal so hover works again.
      if (node.classList.contains("is-open")) setOpen(node, false);
      node.classList.remove("is-dismissed");
    });
  }
  document.addEventListener("click", (e) => {
    if (!(e.target as Element | null)?.closest("[data-prov]")) closeAll();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const node = (document.activeElement as Element | null)?.closest<HTMLElement>("[data-prov]");
    if (node) setOpen(node, false);
    closeAll();
  });

  // 6. Link previews on touch screens
  if (touch.matches) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            unrollOnce(e.target as HTMLElement);
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.5 },
    );
    document.querySelectorAll<HTMLElement>(".peek-card").forEach((el) => io.observe(el));
  }
}
