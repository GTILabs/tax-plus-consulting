import type { Block, WidgetDef } from "@/modules/builder/widgets";
import { emptyData } from "@/modules/cms/fields";

const newId = () => `w-${Math.random().toString(36).slice(2, 10)}`;

export const createBlock = (widget: WidgetDef, start?: Record<string, unknown>): Block => ({ id: newId(), type: widget.type, props: { ...emptyData(widget.fields), ...widget.start, ...start } });

export function insertBlock(blocks: Block[], block: Block, at = blocks.length) {
  return [...blocks.slice(0, at), block, ...blocks.slice(at)];
}

/** `to` = its place in the list once it has been taken out. */
export function moveBlock(blocks: Block[], id: string, to: number) {
  const from = blocks.findIndex((b) => b.id === id);
  if (from < 0 || to < 0 || to >= blocks.length || from === to) return blocks;
  const rest = blocks.filter((b) => b.id !== id);
  return insertBlock(rest, blocks[from], to);
}

/** Drops a block in front of what is at `at` now. */
export function dropBlock(blocks: Block[], id: string, at: number) {
  const from = blocks.findIndex((b) => b.id === id);
  return moveBlock(blocks, id, at > from ? at - 1 : at);
}

export function copyBlock(blocks: Block[], id: string): { blocks: Block[]; id: string } {
  const i = blocks.findIndex((b) => b.id === id);
  if (i < 0) return { blocks, id };
  const copy = { ...structuredClone(blocks[i]), id: newId() };
  return { blocks: insertBlock(blocks, copy, i + 1), id: copy.id };
}

/** Errors of one block, keyed by field. */
export function blockErrors(errors: Record<string, string>, id: string | null) {
  const prefix = `blocks.${id}.`;
  return Object.fromEntries(Object.entries(errors).flatMap(([k, v]) => (k.startsWith(prefix) ? [[k.slice(prefix.length), v]] : [])));
}
