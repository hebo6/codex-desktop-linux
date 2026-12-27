// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

export interface ThreadDeleteParams {
  /**
   * Verified saved TUI side chats to include in the same deletion.
   */
  savedSideChatIds?: string[] | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
