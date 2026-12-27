// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

export type TurnItemsView = "notLoaded" | "summary" | "full";
export type SortDirection = "asc" | "desc";

export interface ThreadTurnsListParams {
  /**
   * Opaque cursor to pass to the next call to continue after the last turn.
   */
  cursor?: string | null;
  /**
   * Replace inline images in paginated turn summaries with references. Defaults to false.
   */
  deferImages?: boolean;
  /**
   * How much item detail to include for each returned turn; defaults to summary. With experimental API enabled, summary turns can also carry saved metadata.
   */
  itemsView?: TurnItemsView | null;
  /**
   * Optional turn page size.
   */
  limit?: number | null;
  /**
   * Optional turn pagination direction; defaults to descending.
   */
  sortDirection?: SortDirection | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
