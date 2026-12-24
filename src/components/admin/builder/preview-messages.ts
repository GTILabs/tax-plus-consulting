/* Messages between an editor and its preview frame (same origin only). */
export type ToPreview = { tp: "refresh" } | { tp: "highlight"; id: string | null; scroll: boolean };
export type BlockAction = "up" | "down" | "copy" | "remove";
export type ToEditor = { tp: "ready" } | { tp: "select"; id: string } | { tp: "act"; id: string; act: BlockAction } | { tp: "drop"; what: string; at: number };

/** Drag data: a block's id, or "new:<widget type>" for one from the list of widgets. */
export const DRAG_TYPE = "application/x-tp-block";
