// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

/**
 * Starting position for an item-history page.
 */
export type ThreadItemsListCursor = string | ThreadItemsListAnchor;
/**
 * An exclusive item position within the requested visible turn.
 */
export type ThreadItemsListAnchor = ItemThreadItemsListAnchor;
export type ItemThreadItemsListAnchorType = "item";
export type SortDirection = "asc" | "desc";

export interface ThreadItemsListParams {
  /**
   * Opaque continuation cursor or an exclusive item anchor in the requested visible turn. An item anchor requires a non-empty `turnId`; ascending (the default) returns items after it, and descending returns items before it. Continue with the returned string cursor.
   */
  cursor?: ThreadItemsListCursor | null;
  /**
   * Replace eligible inline images on this page with references. Defaults to false.
   */
  deferImages?: boolean;
  /**
   * For a single turn, choose which saved outputs to fetch separately by item ID.
   */
  deferOutput?: ThreadItemOutputDeferral | null;
  /**
   * Optional item page size.
   */
  limit?: number | null;
  /**
   * Optional item pagination direction; defaults to ascending.
   */
  sortDirection?: SortDirection | null;
  threadId: string;
  /**
   * Optional turn id to filter by. When omitted, returns items across the thread.
   */
  turnId?: string | null;
  [k: string]: unknown | undefined;
}
export interface ItemThreadItemsListAnchor {
  itemId: string;
  type: ItemThreadItemsListAnchorType;
  [k: string]: unknown | undefined;
}
export interface ThreadItemOutputDeferral {
  /**
   * Defer nonempty output from successful commands.
   */
  commandExecution?: boolean;
  /**
   * Defer nonempty plain-text results from successful MCP tool calls.
   */
  mcpToolCall?: boolean;
  [k: string]: unknown | undefined;
}
