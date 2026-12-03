import { SPARKLE_SVG } from "../lib/sparkle";

/** The AI sparkle as a Preact node. Decorative: the button around it carries the accessible name. */
export default function Sparkle({ class: cls = "" }: { class?: string }) {
  return <span class={`sparkle-wrap ${cls}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: SPARKLE_SVG }} />;
}
