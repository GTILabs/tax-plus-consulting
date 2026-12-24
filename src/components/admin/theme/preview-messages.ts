/* Messages between the editor and its preview frame (same origin only). */
export type ToPreview = { tp: "refresh" } | { tp: "highlight"; id: string | null; scroll: boolean };
export type ToEditor = { tp: "ready" } | { tp: "select"; id: string };
