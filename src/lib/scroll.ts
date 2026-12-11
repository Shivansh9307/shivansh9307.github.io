/**
 * Scroll frames opening and closing (revisions 11 and 12, after siman.li), shared by the chapter theatre (theatre.ts),
 * the report viewer (gallery.ts) and the hero's two dialogs (index.astro).
 *
 *   Handscroll (`.scroll`)  Adding `.is-open` animates `--u` from 0 to 1: the rods slide out from the middle and the
 *                           picture is revealed between them (0.8s).
 *   Hanging scroll (`.hang`) Adding `.is-open` drops the bottom roller and reveals the picture from the top (1.2s).
 *
 * Closing is siman.li's (revision 13 layers it): the frame starts rolling back up while the picture fades out in 0.3s
 * and the backdrop in 0.48s, so it vanishes mid-roll, smoothly, and nobody waits for it. Opening always starts from fully rolled up. Reduced motion: no transitions.
 */
export const reduced = matchMedia("(prefers-reduced-motion: reduce)");

/** A closing dialog's picture fades as siman.li's card (0.3s); its backdrop fades longer (see --close-dur). */
const FADE_MS = 300;
const BG_MS = 480;

/** True when the element is laid out and at least partly on screen. */
export const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
};

/** Resolves when `prop`'s transition on `el` ends, or after `ms` if no transition event comes. */
const settled = (el: Element, prop: string, ms: number) =>
  new Promise<void>((done) => {
    const finish = () => {
      clearTimeout(timer);
      el.removeEventListener("transitionend", onEnd as EventListener);
      done();
    };
    const onEnd = (e: TransitionEvent) => e.target === el && e.propertyName === prop && finish();
    const timer = setTimeout(finish, ms);
    el.addEventListener("transitionend", onEnd as EventListener);
  });

/** What to wait on while a frame opens: the handscroll's --u, or the hanging scroll's bottom roller. */
const openEnd = (frame: HTMLElement) =>
  frame.classList.contains("hang")
    ? settled(frame.querySelector(".roller:last-child") ?? frame, "transform", 1350)
    : settled(frame, "--u", 950);

/** Unrolls an in-page frame once (no backdrop). */
export const unrollOnce = (scroll: HTMLElement) => scroll.classList.add("is-open");

/** Snaps a frame to fully rolled up with no transition, so an open never starts from a half-closed state. */
const reset = (frame: HTMLElement) => {
  frame.classList.add("no-anim");
  frame.classList.remove("is-open");
  frame.getBoundingClientRect();
  frame.classList.remove("no-anim");
};

/** Fades `bg` in (if given) and unrolls `frame`. Resolves when it is fully open (at once under reduced motion). */
export async function unroll(frame: HTMLElement, bg?: HTMLElement) {
  reset(frame);
  if (reduced.matches) {
    frame.classList.add("is-open");
    return;
  }
  bg?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
  await new Promise(requestAnimationFrame);
  const done = openEnd(frame);
  frame.classList.add("is-open");
  await done;
}

/**
 * siman.li's close, layered: the frame starts rolling up and everything but the backdrop fades out in 0.3s (siman.li's
 * card fade); the backdrop fades over a longer, softer 0.48s, so the page comes back just behind the picture instead of
 * the whole screen snapping from dark to light. Then the dialog closes.
 */
export async function rollUpAndClose(dialog: HTMLDialogElement, frame: HTMLElement, bg?: Element | null) {
  frame.classList.remove("is-open");
  if (!reduced.matches) {
    const out = [{ opacity: 1 }, { opacity: 0 }];
    const fades = [...dialog.children]
      .filter((el) => el !== bg)
      .map((el) => el.animate(out, { duration: FADE_MS, easing: "ease", fill: "forwards" }));
    if (bg) fades.push(bg.animate(out, { duration: BG_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" }));
    await Promise.all(fades.map((a) => a.finished.catch(() => {})));
  }
  dialog.close();
  dialog.getAnimations({ subtree: true }).forEach((a) => a.cancel());
}
