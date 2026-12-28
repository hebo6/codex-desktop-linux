// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

export type ThreadImageReadResponse =
  Urlv2ThreadImageReadResponse | Resultv2ThreadImageReadResponse;

/**
 * The inline data URL from a user image.
 */
export interface Urlv2ThreadImageReadResponse {
  url: string;
  [k: string]: unknown | undefined;
}
/**
 * The inline result from an image generation.
 */
export interface Resultv2ThreadImageReadResponse {
  result: string;
  [k: string]: unknown | undefined;
}
