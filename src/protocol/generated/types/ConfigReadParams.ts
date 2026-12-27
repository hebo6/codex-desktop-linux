// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

export interface ConfigReadParams {
  /**
   * Optional working directory to resolve project config layers. If specified, return the effective config as seen from that directory (i.e., including any project layers between `cwd` and the project/repo root).
   */
  cwd?: string | null;
  /**
   * Return an empty `origins` map when only the configuration values are needed.
   */
  excludeOrigins?: boolean | null;
  includeLayers?: boolean;
  [k: string]: unknown | undefined;
}
