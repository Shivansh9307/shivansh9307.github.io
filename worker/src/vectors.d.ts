export const EMBED_MODEL: string;
export const EMBED_DIM: number;
export type EncodedVectors = { model: string; dim: number; hashes: string[]; data: string };
export type Vectors = { dim: number; model: string; hashes: string[]; rows: Int8Array[]; norms: number[] };
export function quantise(values: number[]): Int8Array;
export function encodeVectors(rows: Int8Array[], hashes: string[], model?: string, dim?: number): EncodedVectors;
export function decodeVectors(v: EncodedVectors | undefined | null): Vectors | null;
export function vectorRank(vecs: Vectors | null, qvec: number[] | null, k?: number): number[];
