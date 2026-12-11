/**
 * Case-study chapter clips (revision 8): the index's hover preview and the full-screen theatre.
 *
 *   Peek    On a fine pointer at ≥960px, hovering (or focusing) an index row shows that chapter's poster in the scroll
 *           frame, which unrolls the first time it is seen (revision 11); after a short dwell the clip starts there,
 *           muted. Clicking the frame opens the chapter it shows. Nothing is fetched until the index nears the viewport.
 *   Theatre Opening a row shows a modal <dialog> whose video frame unrolls as a handscroll (scroll.ts), then the text
 *           and controls fade in. ←/→ step; Esc or the close button fades it out mid-roll (0.3s) and returns focus to the row.
 *   Autoplay (revision 10, as v3 did): when the index comes into view, chapter 1 plays muted in the preview frame
 *           (≥960px), with a progress bar; it pauses off screen and resumes on return.
 *           Hovering another row still switches the preview to that chapter.
 *   Touch   (revision 14) No hover, so the chapter crossing the middle of the screen stands in for it: its title makes
 *           the index move, and it plays muted in its own thumbnail (phones; one clip at a time, each loaded only when
 *           first centred) or in the preview frame (touch screens at ≥960px).
 *   Reduced motion or Save-Data: no unrolling, no fades, no autoplay (Play starts a clip).
 *
 * Clip sources, the start offset (skips a fade-in from black) and the progress bar are as in revision 7.
 */
import { touch, watchCentre } from "./centre";
import { reduced, rollUpAndClose, unroll, unrollOnce } from "./scroll";

const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const AV1 = 'video/webm; codecs="av01.0.08M.10"';
const pad = (n: number) => String(n).padStart(2, "0");
// Clips start themselves only with motion allowed and no Save-Data request.
const mayAutoplay = () => !reduced.matches && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** Draws a video's position into a bar's scaleX: rAF while playing (smooth), timeupdate otherwise; reset on a new clip. */
const trackProgress = (video: HTMLVideoElement, bar: HTMLElement) => {
  let id = 0;
  const draw = () => {
    id = 0;
    const d = video.duration;
    bar.style.transform = `scaleX(${d ? Math.min(1, video.currentTime / d).toFixed(4) : 0})`;
    if (!video.paused) id = requestAnimationFrame(draw);
  };
  video.addEventListener("play", () => (id ||= requestAnimationFrame(draw)));
  video.addEventListener("timeupdate", () => (id ||= requestAnimationFrame(draw)));
  video.addEventListener("emptied", () => (bar.style.transform = "scaleX(0)"));
};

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

function initStudy(root: HTMLElement) {
  const rows = Array.from(root.querySelectorAll<HTMLElement>(".row"));
  const openers = rows.map((r) => r.querySelector<HTMLButtonElement>("[data-open]")!);
  const grid = root.querySelector<HTMLElement>("[data-index]")!;
  const dialog = root.querySelector<HTMLDialogElement>("[data-theatre]")!;
  if (!rows.length || !dialog) return;

  // ---- Peek ----------------------------------------------------------------------------------------------------------
  const peek = root.querySelector<HTMLElement>("[data-peek]")!;
  const peekScroll = peek.querySelector<HTMLElement>("[data-peek-scroll]")!;
  const peekMedia = peek.querySelector<HTMLElement>(".peek-media")!;
  const peekImg = peek.querySelector<HTMLImageElement>("[data-peek-img]")!;
  const peekVid = peek.querySelector<HTMLVideoElement>("[data-peek-video]")!;
  const peekNum = peek.querySelector<HTMLElement>("[data-peek-num]")!;
  const peekHint = peek.querySelector<HTMLElement>("[data-peek-hint]")!;
  trackProgress(peekVid, peek.querySelector<HTMLElement>("[data-peek-progress]")!);
  const peekOn = () => getComputedStyle(peek.parentElement!).display !== "none";
  let peekAt = -1;
  let dwell = 0;
  let peekSeen = false; // the preview frame is at least half on screen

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
    // Already on this chapter (autoplay, then a hover on the same row): carry on rather than restart.
    if (peekVid.dataset.chapter === String(i) && peekVid.currentSrc) {
      peek.classList.add("is-playing");
      peekVid.play().catch(() => {});
      return;
    }
    peekVid.dataset.chapter = String(i);
    loadClip(peekVid, rows[i], false);
    peekVid.addEventListener("playing", () => peekAt === i && peek.classList.add("is-playing"), { once: true });
    peekVid.play().catch(() => {});
  };
  /** Autoplay: chapter 1 the first time, else whichever chapter the preview shows. */
  const autoPeek = () => {
    if (!peekSeen || !peekOn() || !mayAutoplay() || dialog.open) return;
    if (peekAt < 0) setPeek(0);
    peekHint.textContent = "Playing · hover to switch";
    playPeek(peekAt);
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
  // Without autoplay, leaving the index stops a hover preview; with it, the clip keeps playing.
  grid.addEventListener("pointerleave", () => !mayAutoplay() && stopPeekVideo());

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
  new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        peekSeen = e.isIntersecting;
        if (peekSeen) unrollOnce(peekScroll);
        if (peekSeen) autoPeek();
        else {
          clearTimeout(dwell);
          if (!peekVid.paused) peekVid.pause();
        }
      }),
    { threshold: 0.5 },
  ).observe(peek);

  // ---- Touch: the chapter at the middle of the screen stands in for the hovered one (revision 14) ---------------------
  // On a phone it plays in its own thumbnail, one clip at a time; on a touch screen at ≥960px it drives the preview
  // frame. Thumbnail videos are built only when their chapter is first centred, so there is no extra markup or request
  // without JS, with reduced motion or Save-Data, or with a mouse.
  const thumbs = rows.map((r) => r.querySelector<HTMLElement>(".thumb"));
  const vids: (HTMLVideoElement | null)[] = rows.map(() => null);
  let centre = -1;
  const buildThumbVid = (i: number) => {
    const thumb = thumbs[i]!;
    const v = document.createElement("video");
    v.className = "thumb-vid";
    v.muted = true;
    v.playsInline = true;
    v.loop = true;
    v.preload = "none";
    v.setAttribute("aria-hidden", "true");
    const bar = document.createElement("span");
    bar.className = "vid-progress thumb-progress";
    const fill = document.createElement("i");
    bar.append(fill);
    thumb.append(v, bar);
    trackProgress(v, fill);
    v.addEventListener("playing", () => thumb.classList.add("is-playing"), { once: true });
    loadClip(v, rows[i], false);
    return (vids[i] = v);
  };
  const pauseThumbs = (except = -1) => vids.forEach((v, j) => j !== except && v && !v.paused && v.pause());
  const applyCentre = () => {
    if (!touch.matches) return;
    const i = centre;
    rows.forEach((r, j) => r.classList.toggle("is-centre", j === i));
    if (peekOn()) {
      pauseThumbs();
      if (i < 0) return;
      setPeek(i);
      if (mayAutoplay()) playPeek(i);
      return;
    }
    pauseThumbs(i);
    if (i < 0 || !thumbs[i] || !mayAutoplay() || dialog.open) return;
    (vids[i] ?? buildThumbVid(i)).play().catch(() => {});
  };
  if (touch.matches)
    watchCentre(rows, (i) => {
      centre = i;
      applyCentre();
    });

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

  trackProgress(video, progress);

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

  const open = async (i: number) => {
    if (busy || dialog.open) return;
    busy = true;
    // If the preview (or, on a phone, this chapter's thumbnail) is already playing this chapter, the theatre carries on
    // from the same moment.
    const tv = vids[i];
    const at = peekAt === i && !peekVid.paused ? peekVid.currentTime : tv && !tv.paused ? tv.currentTime : 0;
    stopPeekVideo();
    pauseThumbs();
    document.documentElement.classList.add("theatre-open");
    dialog.classList.remove("is-settled");
    dialog.showModal();
    show(i, !reduced.matches, at);
    await unroll(frame, bg);
    dialog.classList.add("is-settled");
    q<HTMLButtonElement>("[data-t-close]").focus({ preventScroll: true });
    busy = false;
  };

  const close = async () => {
    if (busy || !dialog.open) return;
    busy = true;
    video.pause();
    // The preview lands on the chapter now showing. The page itself doesn't scroll under the closing dialog.
    if (peekOn()) setPeek(active);
    dialog.classList.remove("is-settled");
    await rollUpAndClose(dialog, frame, bg);
    document.documentElement.classList.remove("theatre-open");
    openers[active].focus({ preventScroll: true });
    busy = false;
    // Back on the page: the preview (or, on touch, the centred chapter) picks up again if it is on screen.
    if (touch.matches) applyCentre();
    else autoPeek();
  };

  openers.forEach((b, i) => b.addEventListener("click", () => open(i)));
  // The preview frame opens the chapter it is showing (mouse only: keyboard users open rows, and the column is aria-hidden).
  peekMedia.addEventListener("click", () => peekAt >= 0 && open(peekAt));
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
