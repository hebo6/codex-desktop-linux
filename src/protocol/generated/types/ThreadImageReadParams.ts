// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

export interface ThreadImageReadParams {
  /**
   * Image position within user content. Generated images use zero.
   */
  index: number;
  itemId: string;
  /**
   * Identifies the expected image in this saved item.
   */
  sourceKey?: string | null;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
