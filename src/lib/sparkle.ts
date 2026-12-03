// The "AI" sparkle: one four-point star and two small plus signs. Shared by the Astro buttons (set:html) and the
// Preact dock, so every Ask AI trigger on the page carries the same mark. Colour comes from currentColor.
export const SPARKLE_SVG =
  '<svg class="sparkle" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">' +
  '<path fill="currentColor" d="M14.5 3Q15.6 11 23 12Q15.6 13 14.5 21Q13.4 13 6 12Q13.4 11 14.5 3Z"/>' +
  '<path d="M5 2.5v5M2.5 5h5M5 16.5v5M2.5 19h5" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>' +
  "</svg>";
