// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

export type Account = ApiKeyAccount | ChatgptAccount | AmazonBedrockAccount | GcpAccount;
export type ApiKeyAccountType = "apiKey";
export type PlanType =
  | "free"
  | "go"
  | "plus"
  | "pro"
  | "prolite"
  | "promax"
  | "team"
  | "self_serve_business_prolite"
  | "self_serve_business_usage_based"
  | "business"
  | "ent26"
  | "hc_consumption"
  | "law"
  | "finserv"
  | "enterprise_cbp_automation"
  | "enterprise_cbp_usage_based"
  | "enterprise"
  | "edu"
  | "edu_plus"
  | "edu_pro"
  | "sci"
  | "sci_plus"
  | "unknown";
export type ChatgptAccountType = "chatgpt";
export type AmazonBedrockAccountType = "amazonBedrock";
export type GcpAccountType = "gcp";
/**
 * Backend routing policy. Wire values match the accounts/check contract.
 */
export type AccountRoutingOverride = "NO_CONSTRAINT" | "us" | "us_cr";

export interface GetAccountResponse {
  account?: Account | null;
  requiresOpenaiAuth: boolean;
  /**
   * ChatGPT user ID belonging to this account response, when available.
   */
  userId?: string | null;
  workspaceRouting?: WorkspaceRouting | null;
  [k: string]: unknown | undefined;
}
export interface ApiKeyAccount {
  type: ApiKeyAccountType;
  [k: string]: unknown | undefined;
}
export interface ChatgptAccount {
  email: string | null;
  planType: PlanType;
  type: ChatgptAccountType;
  /**
   * Display name of the selected ChatGPT workspace, when available.
   */
  workspaceName?: string | null;
  [k: string]: unknown | undefined;
}
export interface AmazonBedrockAccount {
  type: AmazonBedrockAccountType;
  usesCodexManagedCredentials?: boolean;
  [k: string]: unknown | undefined;
}
/**
 * Google Cloud Vertex AI with externally managed credentials.
 */
export interface GcpAccount {
  type: GcpAccountType;
  [k: string]: unknown | undefined;
}
export interface WorkspaceRouting {
  accountRoutingOverride: AccountRoutingOverride;
  backendOrigin: string;
  chatgptAccountId: string;
  [k: string]: unknown | undefined;
}
