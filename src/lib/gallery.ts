/**
 * The report gallery (revision 9; markup in ReportGallery.astro).
 *
 *   Peek    On a fine pointer at ≥960px, hovering or focusing a page row shows that page, its title and caption in the
 *           scroll frame, which unrolls the first time it is seen (revision 11). Clicking the frame opens that page.
 *           Its first image loads only when the gallery nears the viewport.
 *   Touch   (revision 14) No hover, so the page row crossing the middle of the screen stands in for it: its title makes
 *           the index move and, at ≥960px, the preview shows that page.
 *   Viewer  Opening a row (its link, so without JS it opens the image on GitHub) shows a modal <dialog> whose frame
 *           unrolls as a handscroll (scroll.ts). The frame shows the preview image at once and swaps to the full-size
 *           file when it has loaded. ←/→ step; Esc or Close fades it out mid-roll (0.3s) and returns focus to the row. A modified
 *           click (new tab) is left to the browser.
 */
import { touch, watchCentre } from "./centre";
import { rollUpAndClose, unroll, unrollOnce } from "./scroll";

const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const pad = (n: number) => String(n).padStart(2, "0");

export function initGallery() {
  const grid = document.querySelector<HTMLElement>("[data-gallery]");
  const dialog = document.querySelector<HTMLDialogElement>("[data-viewer]");
  if (!grid || !dialog) return;
  const rows = Array.from(grid.querySelectorAll<HTMLElement>(".rg-row"));
  const links = rows.map((r) => r.querySelector<HTMLAnchorElement>("[data-open]")!);

  // ---- Peek ----------------------------------------------------------------------------------------------------------
  const peek = grid.querySelector<HTMLElement>("[data-rg-peek]")!;
  const peekCol = peek.parentElement!;
  const peekMedia = peek.querySelector<HTMLElement>(".rg-peek-media")!;
  const peekImg = peek.querySelector<HTMLImageElement>("[data-rg-peek-img]")!;
  const peekTitle = peekCol.querySelector<HTMLElement>("[data-rg-peek-title]")!;
  const peekCap = peekCol.querySelector<HTMLElement>("[data-rg-peek-cap]")!;
  const peekOn = () => getComputedStyle(peekCol).display !== "none";
  let peekAt = -1;
  const setPeek = (i: number) => {
    if (i === peekAt) return;
    peekAt = i;
    const r = rows[i];
    peekTitle.textContent = `${pad(i + 1)} · ${r.dataset.title}`;
    peekCap.textContent = r.dataset.caption ?? "";
    peek.classList.add("is-swapping");
    peekImg.onload = () => peek.classList.remove("is-swapping");
    peekImg.src = r.dataset.peek!;
  };
  links.forEach((a, i) => {
    a.addEventListener("pointerenter", () => finePointer.matches && peekOn() && setPeek(i));
    a.addEventListener("focus", () => peekOn() && setPeek(i));
  });
  if (touch.matches)
    watchCentre(rows, (i) => {
      rows.forEach((r, j) => r.classList.toggle("is-centre", j === i));
      if (i >= 0 && peekOn()) setPeek(i);
    });
  new IntersectionObserver(
    (entries, obs) => {
      if (entries.some((e) => e.isIntersecting) && peekOn()) {
        setPeek(0);
        obs.disconnect();
      }
    },
    { rootMargin: "400px 0px" },
  ).observe(grid);
  // The preview unrolls once, the first time it is at least half on screen.
  new IntersectionObserver(
    (entries, obs) => {
      if (entries.some((e) => e.isIntersecting)) {
        unrollOnce(peek);
        obs.disconnect();
      }
    },
    { threshold: 0.5 },
  ).observe(peek);

  // ---- Viewer --------------------------------------------------------------------------------------------------------
  const q = <T extends Element>(sel: string) => dialog.querySelector<T>(sel)!;
  const frame = q<HTMLElement>("[data-v-frame]");
  const stage = frame.parentElement!;
  const img = q<HTMLImageElement>("[data-v-img]");
  const bg = q<HTMLElement>(".t-bg");
  const count = q<HTMLElement>("[data-v-count]");
  const title = q<HTMLElement>("[data-v-title]");
  const cap = q<HTMLElement>("[data-v-cap]");
  const src = q<HTMLAnchorElement>("[data-v-src]");
  const prev = q<HTMLButtonElement>("[data-v-prev]");
  const next = q<HTMLButtonElement>("[data-v-next]");
  const closeBtn = q<HTMLButtonElement>("[data-v-close]");
  const sha = dialog.dataset.sha ?? "";
  let active = 0;
  let busy = false;

  /** Fits the frame to the page's aspect ratio inside the stage, so the page is never letterboxed. */
  const fit = () => {
    const r = rows[active];
    const ar = Number(r.dataset.w) / Number(r.dataset.h);
    const s = stage.getBoundingClientRect();
    const w = Math.min(s.width, s.height * ar);
    frame.style.width = `${Math.floor(w)}px`;
    frame.style.height = `${Math.floor(w / ar)}px`;
  };
  addEventListener("resize", () => dialog.open && fit());

  const show = (i: number) => {
    active = i;
    const r = rows[i];
    count.textContent = `${pad(i + 1)} / ${pad(rows.length)}`;
    title.textContent = r.dataset.title ?? "";
    cap.textContent = r.dataset.caption ?? "";
    src.href = r.dataset.href!;
    src.textContent = `${r.dataset.path} @ ${sha} ↗`;
    img.alt = `${r.dataset.title}: page of the UK Group Finance report`;
    prev.disabled = i === 0;
    next.disabled = i === rows.length - 1;
    fit();
    // The preview-size file shows at once (usually cached); the full-size one replaces it when it has loaded.
    img.src = r.dataset.peek!;
    const full = new Image();
    full.onload = () => active === i && (img.src = full.src);
    full.src = r.dataset.full!;
  };
  const step = (i: number) => i >= 0 && i < rows.length && i !== active && show(i);

  const open = async (i: number) => {
    if (busy || dialog.open) return;
    busy = true;
    document.documentElement.classList.add("theatre-open");
    dialog.classList.remove("is-settled");
    dialog.showModal();
    show(i);
    await unroll(frame, bg);
    dialog.classList.add("is-settled");
    closeBtn.focus({ preventScroll: true });
    busy = false;
  };
  const close = async () => {
    if (busy || !dialog.open) return;
    busy = true;
    if (peekOn()) setPeek(active);
    dialog.classList.remove("is-settled");
    await rollUpAndClose(dialog, frame, bg);
    document.documentElement.classList.remove("theatre-open");
    links[active].focus({ preventScroll: true });
    busy = false;
  };

  links.forEach((a, i) =>
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      open(i);
    }),
  );
  links.forEach((a) => a.setAttribute("aria-haspopup", "dialog"));
  // The preview frame opens the page it shows (mouse only: keyboard users open rows, and the column is aria-hidden).
  peekMedia.addEventListener("click", () => peekAt >= 0 && open(peekAt));
  closeBtn.addEventListener("click", close);
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      step(active + (e.key === "ArrowRight" ? 1 : -1));
    }
  });
  prev.addEventListener("click", () => step(active - 1));
  next.addEventListener("click", () => step(active + 1));
}
