export const processTerm: (term: string) => string | null;
export const SEARCH_OPTIONS: import("minisearch").Options;
export const expandQuery: (query: string) => string;
export const topicWords: (question: string) => string[];
export function fuseIds(lists: number[][], k?: number): number[];
export function rankIds(ms: import("minisearch").default, question: string, previous?: string, k?: number, vecIds?: number[] | null): number[];
