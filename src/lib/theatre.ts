/**
 * Case-study chapter clips (revision 8): the index's hover preview and the full-screen theatre.
 *
 *   Peek    On a fine pointer at ≥960px, hovering (or focusing) an index row shows that chapter's poster in the crop-mark
 *           frame; after a short dwell the clip starts there, muted. Nothing is fetched until the index nears the viewport.
 *   Theatre Opening a row shows a modal <dialog> whose video frame grows out of the preview, the row's thumbnail (phones)
 *           or the row itself (FLIP with the Web Animations API), then the text and controls fade in. ←/→ step, Esc or the
 *           close button shrinks it back into the current chapter's row and returns focus there.
 *   Reduced motion: no growing, no fades, no autoplay (Play starts a clip).
 *
 * Clip sources, the start offset (skips a fade-in from black) and the progress bar are as in revision 7.
 */
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const AV1 = 'video/webm; codecs="av01.0.08M.10"';
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const pad = (n: number) => String(n).padStart(2, "0");

const sourcesFor = (base: string, wide: boolean) => {
  const s1 = document.createElement("source");
  s1.src = `${base}-${wide ? 1080 : 720}.webm`;
  s1.type = AV1;
  const s2 = document.createElement("source");
  s2.src = `${base}-720.mp4`;
  s2.type = "video/mp4";
  return [s1, s2];
};

const setCaptions = (v: HTMLVideoElement, on: boolean) => {
  for (const t of Array.from(v.textTracks)) t.mode = on ? "showing" : "hidden";
};

/** Points a video at a chapter's clip; seeks past the opening fade once metadata is in. */
const loadClip = (v: HTMLVideoElement, row: HTMLElement, wide: boolean, onMeta?: () => void, at = 0) => {
  const base = row.dataset.base!;
  v.pause();
  v.querySelectorAll("source").forEach((n) => n.remove());
  v.prepend(...sourcesFor(base, wide));
  v.poster = `${base}-poster.webp`;
  const start = Math.max(at, Number(row.dataset.start ?? 0));
  v.addEventListener(
    "loadedmetadata",
    () => {
      onMeta?.();
      if (start > 0 && v.currentTime < start) v.currentTime = start;
    },
    { once: true },
  );
  v.load();
};

const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
};

function initStudy(root: HTMLElement) {
  const rows = Array.from(root.querySelectorAll<HTMLElement>(".row"));
  const openers = rows.map((r) => r.querySelector<HTMLButtonElement>("[data-open]")!);
  const grid = root.querySelector<HTMLElement>("[data-index]")!;
  const dialog = root.querySelector<HTMLDialogElement>("[data-theatre]")!;
  if (!rows.length || !dialog) return;

  // ---- Peek ----------------------------------------------------------------------------------------------------------
  const peek = root.querySelector<HTMLElement>("[data-peek]")!;
  const peekMedia = peek.querySelector<HTMLElement>(".peek-media")!;
  const peekImg = peek.querySelector<HTMLImageElement>("[data-peek-img]")!;
  const peekVid = peek.querySelector<HTMLVideoElement>("[data-peek-video]")!;
  const peekNum = peek.querySelector<HTMLElement>("[data-peek-num]")!;
  const peekOn = () => getComputedStyle(peek.parentElement!).display !== "none";
  let peekAt = -1;
  let dwell = 0;

  const stopPeekVideo = () => {
    clearTimeout(dwell);
    peek.classList.remove("is-playing");
    if (!peekVid.paused) peekVid.pause();
  };
  const setPeek = (i: number) => {
    if (i === peekAt) return;
    peekAt = i;
    stopPeekVideo();
    peekNum.textContent = `${pad(i + 1)} · ${rows[i].dataset.title ?? ""}`;
    const src = `${rows[i].dataset.base}-poster.webp`;
    if (peekImg.getAttribute("src") === src) return;
    peek.classList.add("is-swapping");
    peekImg.onload = () => peek.classList.remove("is-swapping");
    peekImg.src = src;
  };
  const playPeek = (i: number) => {
    if (reduced.matches || dialog.open) return;
    loadClip(peekVid, rows[i], false);
    peekVid.addEventListener("playing", () => peekAt === i && peek.classList.add("is-playing"), { once: true });
    peekVid.play().catch(() => {});
  };

  openers.forEach((b, i) => {
    b.addEventListener("pointerenter", () => {
      if (!finePointer.matches || !peekOn()) return;
      setPeek(i);
      clearTimeout(dwell);
      dwell = window.setTimeout(() => playPeek(i), 450);
    });
    b.addEventListener("focus", () => peekOn() && setPeek(i));
  });
  grid.addEventListener("pointerleave", stopPeekVideo);

  // The first poster loads only when the index is about to be seen; the preview pauses when it scrolls away.
  new IntersectionObserver(
    (entries, obs) => {
      if (entries.some((e) => e.isIntersecting) && peekOn()) {
        setPeek(0);
        obs.disconnect();
      }
    },
    { rootMargin: "500px 0px" },
  ).observe(grid);
  new IntersectionObserver((entries) => entries.forEach((e) => !e.isIntersecting && stopPeekVideo())).observe(peek);

  // ---- Theatre -------------------------------------------------------------------------------------------------------
  const q = <T extends Element>(sel: string) => dialog.querySelector<T>(sel)!;
  const frame = q<HTMLElement>("[data-t-frame]");
  const video = q<HTMLVideoElement>("[data-t-video]");
  const bg = q<HTMLElement>(".t-bg");
  const progress = q<HTMLElement>("[data-t-progress]");
  const count = q<HTMLElement>("[data-t-count]");
  const eyebrow = q<HTMLElement>("[data-t-eyebrow]");
  const title = q<HTMLElement>("[data-t-title]");
  const body = q<HTMLElement>("[data-t-body]");
  const text = q<HTMLElement>("[data-t-text]");
  const dots = Array.from(dialog.querySelectorAll<HTMLButtonElement>("[data-t-goto]"));
  const prev = q<HTMLButtonElement>("[data-t-prev]");
  const next = q<HTMLButtonElement>("[data-t-next]");
  const play = q<HTMLButtonElement>("[data-t-play]");
  const cc = q<HTMLButtonElement>("[data-t-cc]");
  let active = 0;
  let captions = false;
  let busy = false;

  const syncPlay = () => {
    const playing = !video.paused;
    play.textContent = playing ? "Pause" : "Play";
    play.setAttribute("aria-pressed", String(playing));
  };
  video.addEventListener("play", syncPlay);
  video.addEventListener("pause", syncPlay);

  // timeupdate fires about four times a second; rAF while playing keeps the bar smooth.
  let frameId = 0;
  const drawProgress = () => {
    frameId = 0;
    const d = video.duration;
    progress.style.transform = `scaleX(${d ? Math.min(1, video.currentTime / d).toFixed(4) : 0})`;
    if (!video.paused) frameId = requestAnimationFrame(drawProgress);
  };
  video.addEventListener("play", () => (frameId ||= requestAnimationFrame(drawProgress)));
  video.addEventListener("timeupdate", () => (frameId ||= requestAnimationFrame(drawProgress)));

  const show = (i: number, autoplay: boolean, at = 0) => {
    active = i;
    const row = rows[i];
    count.textContent = `${pad(i + 1)} / ${pad(rows.length)}`;
    eyebrow.textContent = `Chapter ${i + 1}`;
    title.textContent = row.dataset.title ?? "";
    body.replaceChildren(...Array.from(row.querySelector(".row-body")!.children, (n) => n.cloneNode(true)));
    text.scrollTop = 0;
    dots.forEach((b, j) => (j === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
    prev.disabled = i === 0;
    next.disabled = i === rows.length - 1;
    progress.style.transform = "scaleX(0)";
    video.setAttribute("aria-label", row.dataset.alt ?? "");
    video.querySelector("track")!.src = `${row.dataset.base}.vtt`;
    const wide = (frame.clientWidth || innerWidth) * devicePixelRatio > 1000;
    loadClip(video, row, wide, () => setCaptions(video, captions), at);
    if (autoplay) video.play().catch(() => {});
  };
  const step = (i: number) => {
    if (i < 0 || i >= rows.length || i === active) return;
    show(i, !reduced.matches);
  };

  /** Where the frame grows from and shrinks back to: the preview, else the row's thumbnail, else the row. */
  const originRect = (i: number) => {
    if (peekOn() && visible(peekMedia)) return peekMedia.getBoundingClientRect();
    const thumb = rows[i].querySelector(".thumb");
    if (visible(thumb)) return thumb.getBoundingClientRect();
    return openers[i].getBoundingClientRect();
  };
  const fromTo = (o: DOMRect) => {
    const t = frame.getBoundingClientRect();
    return `translate(${o.left - t.left}px, ${o.top - t.top}px) scale(${o.width / t.width}, ${o.height / t.height})`;
  };

  const open = async (i: number) => {
    if (busy || dialog.open) return;
    busy = true;
    // If the preview is already playing this chapter, the theatre carries on from the same moment.
    const at = peekAt === i && !peekVid.paused ? peekVid.currentTime : 0;
    stopPeekVideo();
    const o = originRect(i);
    document.documentElement.classList.add("theatre-open");
    dialog.classList.remove("is-settled");
    dialog.showModal();
    show(i, !reduced.matches, at);
    if (!reduced.matches) {
      const opts = { duration: 640, easing: EASE };
      bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
      await frame.animate([{ transform: fromTo(o) }, { transform: "none" }], opts).finished.catch(() => {});
    }
    dialog.classList.add("is-settled");
    q<HTMLButtonElement>("[data-t-close]").focus({ preventScroll: true });
    busy = false;
  };

  const close = async () => {
    if (busy || !dialog.open) return;
    busy = true;
    video.pause();
    const row = rows[active];
    if (!reduced.matches) {
      // Land on the chapter now showing: its row (scrolled into view if stepping moved past it) and its poster.
      if (peekOn()) setPeek(active);
      else if (!visible(row.querySelector(".thumb"))) row.scrollIntoView({ block: "center", behavior: "instant" });
      dialog.classList.remove("is-settled");
      const o = originRect(active);
      const opts = { duration: 520, easing: EASE, fill: "forwards" as const };
      bg.animate([{ opacity: 1 }, { opacity: 0 }], { ...opts, duration: 420 });
      const a = frame.animate([{ transform: "none" }, { transform: fromTo(o) }], opts);
      await a.finished.catch(() => {});
      dialog.close();
      dialog.getAnimations({ subtree: true }).forEach((x) => x.cancel());
    } else {
      dialog.close();
    }
    document.documentElement.classList.remove("theatre-open");
    openers[active].focus({ preventScroll: true });
    busy = false;
  };

  openers.forEach((b, i) => b.addEventListener("click", () => open(i)));
  q<HTMLButtonElement>("[data-t-close]").addEventListener("click", close);
  // Esc: animate out instead of the dialog's instant close.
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
  dots.forEach((b, i) => b.addEventListener("click", () => step(i)));
  const toggle = () => (video.paused ? video.play().catch(() => {}) : video.pause());
  play.addEventListener("click", toggle);
  video.addEventListener("click", toggle);
  cc.addEventListener("click", () => {
    captions = !captions;
    cc.setAttribute("aria-pressed", String(captions));
    setCaptions(video, captions);
  });
}

export function initStudies() {
  document.querySelectorAll<HTMLElement>(".study").forEach(initStudy);
}
