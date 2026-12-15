// Revision 15: meaning search (vectors.js, fuseIds), the agentic search loop (gemini.ts) and the FAQ's number check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeVectors, encodeVectors, quantise, vectorRank } from "../src/vectors.js";
import { fuseIds } from "../src/search-options.js";
import { gemini, MAX_SEARCHES, type Hooks } from "../src/providers/gemini.ts";
import { finalise, numbersSupported } from "../src/check.ts";
import type { Chunk } from "../src/retrieve.ts";

test("int8 vectors round-trip and rank by cosine", () => {
  const rows = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0.7, 0.7, 0, 0],
  ].map(quantise);
  const vecs = decodeVectors(encodeVectors(rows, ["a", "b", "c"], "m", 4))!;
  assert.equal(vecs.rows.length, 3);
  assert.deepEqual(vectorRank(vecs, [0.9, 0.1, 0, 0], 3), [0, 2, 1]);
  assert.deepEqual(vectorRank(vecs, [0, 1, 0, 0], 1), [1]);
  assert.deepEqual(vectorRank(vecs, [1, 0], 3), [], "a vector of the wrong size ranks nothing");
});

test("rank fusion favours ids that both rankings place high", () => {
  assert.deepEqual(fuseIds([[1, 2, 3], [3, 1, 4]], 3), [1, 3, 2]);
});

// A stubbed Google that answers each request from a script, recording the request bodies.
function stub(replies: object[]) {
  const bodies: Record<string, unknown>[] = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    const body = replies[Math.min(bodies.length - 1, replies.length - 1)];
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
  return bodies;
}
const hooks: Hooks = { call: () => {}, dayLimit: () => {}, skip: () => false };
const callSearch = (queries: string[]) => ({
  candidates: [{ content: { parts: [{ functionCall: { name: "search", args: { queries } }, thoughtSignature: "sig" }] } }],
});
const answer = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });

test("a search call is run and its passages sent back before the answer", async () => {
  const bodies = stub([callSearch(["years of experience"]), answer("Over six years [C13].")]);
  const asked: string[][] = [];
  const out = await gemini([{ slot: "main", key: "k" }], ["m"], hooks).generate({
    system: "s",
    user: "u",
    history: [],
    search: async (q) => (asked.push(q), "[C13] CV · Timeline"),
  });
  assert.equal(out.text, "Over six years [C13].");
  assert.equal(out.searches, 1);
  assert.deepEqual(asked, [["years of experience"]]);
  const second = bodies[1] as { contents: { role: string; parts: Record<string, unknown>[] }[]; toolConfig: unknown };
  const [model, reply] = second.contents.slice(-2);
  assert.equal(model.role, "model");
  assert.equal(model.parts[0].thoughtSignature, "sig", "the model's parts go back as received");
  assert.deepEqual(reply.parts[0], { functionResponse: { name: "search", response: { passages: "[C13] CV · Timeline" } } });
});

test(`at most ${MAX_SEARCHES} searches, and the call after the last has tools off`, async () => {
  const bodies = stub([callSearch(["a"]), callSearch(["b"]), answer("done [C1].")]);
  let n = 0;
  const out = await gemini([{ slot: "main", key: "k" }], ["m"], hooks).generate({ system: "s", user: "u", history: [], search: async () => `r${++n}` });
  assert.equal(n, MAX_SEARCHES);
  assert.equal(out.text, "done [C1].");
  const modes = bodies.map((b) => (b.toolConfig as { functionCallingConfig: { mode: string } }).functionCallingConfig.mode);
  assert.deepEqual(modes, ["AUTO", "AUTO", "NONE"]);
});

test("without a search function no tool is declared", async () => {
  const bodies = stub([answer("plain [C1].")]);
  await gemini([{ slot: "main", key: "k" }], ["m"], hooks).generate({ system: "s", user: "u", history: [] });
  assert.equal(bodies[0].tools, undefined);
});

test("citations to searched passages are checked like the first twelve", () => {
  const p = (id: number, text: string): Chunk => ({ id, source: "CV", path: "", start: 0, end: 0, href: "", label: "CV", title: `t${id}`, text });
  const passages = [...Array.from({ length: 12 }, (_, i) => p(i, "unrelated")), p(99, "over six years across product analytics")];
  const out = finalise("Shivansh has over six years of experience [C13].", passages);
  assert.equal(out.status, "ok");
  assert.equal(out.citations[0].id, 99);
  assert.equal(finalise("Shivansh has over six years [C14].", passages).status, "refused", "a number past the last passage is dropped");
});

test("every FAQ answer holds only figures its sources hold", () => {
  const root = new URL("../../src/content/", import.meta.url);
  const read = (f: string) => readFileSync(new URL(f, root), "utf8");
  const faq = JSON.parse(read("faq.json")) as { id: string; a: string; from: string[] }[];
  // The same sources as ai/corpus/build-index.mjs (SOURCE_TEXT); "profile" is status.json's certification position.
  const text: Record<string, string> = {
    status: read("status.json"),
    profile: JSON.stringify(JSON.parse(read("status.json")).certifications ?? {}),
    cv: read("cv.json"),
    ai: read("ai.json"),
    site: "",
  };
  // A README-only repo's source is its README at the pinned SHA; offline, its chunks in corpus.json hold the same text.
  const corpus = JSON.parse(readFileSync(new URL("../src/corpus.json", import.meta.url), "utf8")) as { chunks: Chunk[] };
  const repo = { hal: "Halcyon FP&A", mcp: "Power BI MCP vs Claude dashboards", atl: "Atlas Analytics", rag: "RAG document chat" };
  for (const [k, source] of Object.entries(repo))
    text[k] = corpus.chunks.filter((c) => c.source === source && c.path === "README.md").map((c) => c.text).join("\n");
  for (const f of faq) {
    assert.ok(f.from.every((k) => k in text), `${f.id}: unknown source ${f.from.join(", ")}`);
    const check = numbersSupported(f.a, [{ text: f.from.map((k) => text[k]).join("\n") } as Chunk]);
    assert.ok(check.ok, `${f.id}: ${check.missing.join(", ")}`);
  }
});
