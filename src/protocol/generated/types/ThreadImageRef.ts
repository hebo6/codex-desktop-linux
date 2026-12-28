// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

export interface ThreadImageRef {
  height?: number | null;
  /**
   * Position in the full user content array, or zero for a generated image.
   */
  index: number;
  itemId: string;
  /**
   * Client message ID and zero-based image attachment position, if available.
   */
  sourceKey?: string | null;
  turnId: string;
  width?: number | null;
  [k: string]: unknown | undefined;
}
