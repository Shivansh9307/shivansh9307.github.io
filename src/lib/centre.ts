/**
 * Touch screens have no hover (revision 14): there, the item crossing the middle of the viewport stands in for the
 * pointer. The chapter index plays that chapter, the gallery shows that page, and both move its title as a hover would.
 * Mouse users (including touch laptops driven by a mouse) keep their hover exactly as before.
 */
export const touch = matchMedia("not ((hover: hover) and (pointer: fine))");

/** Calls onChange(i) whenever the item crossing the middle band of the viewport changes (-1 when none is there). */
export function watchCentre(els: HTMLElement[], onChange: (i: number) => void) {
  const inBand = new Set<HTMLElement>();
  let current = -1;
  const pick = () => {
    const mid = innerHeight / 2;
    let best = -1;
    let gap = Infinity;
    inBand.forEach((el) => {
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - mid);
      if (d < gap) {
        gap = d;
        best = els.indexOf(el);
      }
    });
    if (best !== current) {
      current = best;
      onChange(best);
    }
  };
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => (e.isIntersecting ? inBand.add(e.target as HTMLElement) : inBand.delete(e.target as HTMLElement)));
      pick();
    },
    // A band a fifth of the screen tall, centred.
    { rootMargin: "-40% 0px -40% 0px" },
  );
  els.forEach((el) => io.observe(el));
  // Two short rows can share the band: the nearer one to the centre wins as the page scrolls.
  addEventListener("scroll", () => inBand.size > 1 && pick(), { passive: true });
}
