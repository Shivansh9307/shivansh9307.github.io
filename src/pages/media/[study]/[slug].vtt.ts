// WebVTT captions for each chapter clip, generated from the cues in src/content/studies.ts.
import type { APIRoute, GetStaticPaths } from "astro";
import { studies, type Cue } from "../../../content/studies";

export const getStaticPaths = (() =>
  studies.flatMap((s) => s.chapters.map((c) => ({ params: { study: s.id, slug: c.slug }, props: { cues: c.cues } })))) satisfies GetStaticPaths;

const ts = (t: number) => {
  const ms = Math.round(t * 1000);
  const h = String(Math.floor(ms / 3600000)).padStart(2, "0");
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, "0");
  return `${h}:${m}:${s}.${String(ms % 1000).padStart(3, "0")}`;
};

export const GET: APIRoute = ({ props }) => {
  const cues = (props as { cues: Cue[] }).cues;
  const body = ["WEBVTT", "", ...cues.flatMap(([a, b, text], i) => [String(i + 1), `${ts(a)} --> ${ts(b)}`, text, ""])].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/vtt; charset=utf-8" } });
};
