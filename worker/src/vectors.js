// Meaning search (revision 15). Each chunk has a 256-dimension embedding from gemini-embedding-001, made once when the
// corpus is built (ai/corpus/build-index.mjs) and stored as int8 in corpus.json. A question is embedded at ask time
// (embed.ts) and ranked by cosine. Shared by the builder, the Worker and the retrieval eval, so they can't drift.

export const EMBED_MODEL = "gemini-embedding-001";
export const EMBED_DIM = 256;

/** Floats to int8, scaled by the largest absolute value (cosine ignores the scale, so it isn't stored). */
export function quantise(values) {
  const max = Math.max(...values.map(Math.abs)) || 1;
  return Int8Array.from(values, (x) => Math.round((x / max) * 127));
}

/** { model, dim, hashes, data }: data is every chunk's int8 vector, back to back, as base64. */
export function encodeVectors(rows, hashes, model = EMBED_MODEL, dim = EMBED_DIM) {
  const all = new Int8Array(rows.length * dim);
  rows.forEach((q, i) => all.set(q, i * dim));
  let bin = "";
  const bytes = new Uint8Array(all.buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { model, dim, hashes, data: btoa(bin) };
}

/** The int8 rows of an encoded block, one per chunk id, with their norms precomputed. */
export function decodeVectors(v) {
  if (!v?.data) return null;
  const bin = atob(v.data);
  const all = new Int8Array(bin.length);
  for (let i = 0; i < bin.length; i++) all[i] = (bin.charCodeAt(i) << 24) >> 24;
  const n = all.length / v.dim;
  const rows = Array.from({ length: n }, (_, i) => all.subarray(i * v.dim, (i + 1) * v.dim));
  const norms = rows.map((r) => Math.hypot(...r) || 1);
  return { dim: v.dim, model: v.model, hashes: v.hashes ?? [], rows, norms };
}

/** Chunk ids by cosine similarity to the query vector, best first. */
export function vectorRank(vecs, qvec, k = 30) {
  if (!vecs || !qvec || qvec.length !== vecs.dim) return [];
  const qn = Math.hypot(...qvec) || 1;
  const scored = vecs.rows.map((r, id) => {
    let dot = 0;
    for (let j = 0; j < r.length; j++) dot += r[j] * qvec[j];
    return [id, dot / (vecs.norms[id] * qn)];
  });
  scored.sort((a, b) => b[1] - a[1]);
  return scored.slice(0, k).map(([id]) => id);
}
