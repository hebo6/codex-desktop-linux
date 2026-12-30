import {
  isKnownServerNotificationMethod,
  isKnownServerRequestMethod,
} from "../generated";
import type {
  InitializeResponse,
  JSONRPCMessage,
  ServerNotification,
  ServerRequest,
  ThreadListResponse,
  ThreadSectionMoveResponse,
  ThreadReadResponse,
  ThreadResumeResponse,
  ThreadTurnsListResponse,
  ThreadItemsListResponse,
  ThreadImageReadResponse,
  ThreadUnsubscribeResponse,
  ThreadArchiveResponse,
  ThreadUnarchiveResponse,
  ThreadDeleteResponse,
  ThreadStartResponse,
  ThreadQueueAddResponse,
  ThreadQueueDeleteResponse,
  UserInput,
  ThreadQueueListResponse,
  ThreadGoalGetResponse,
  ThreadGoalSetResponse,
  ThreadGoalClearResponse,
  ProjectListResponse,
  CommandExecResponse,
  ThreadSettingsUpdateResponse,
  ThreadBackgroundTerminalsListResponse,
  ThreadBackgroundTerminalsTerminateResponse,
  TurnStartResponse,
  TurnSteerResponse,
  TurnInterruptResponse,
  ModelListResponse,
  SkillsListResponse,
  FuzzyFileSearchResponse,
  PermissionProfileListResponse,
  ConfigReadResponse,
  ConfigWriteResponse,
  ConfigRequirementsReadResponse,
  AppsListResponse,
  PluginListResponse,
  ThreadCompactStartResponse,
  ThreadShellCommandResponse,
  ReviewStartResponse,
  ThreadForkResponse,
  FsReadFileResponse,
  FsGetMetadataResponse,
  GetAccountResponse,
  GetAccountRateLimitsResponse,
  ConsumeAccountRateLimitResetCreditResponse,
  GetAccountTokenUsageResponse,
} from "../generated";
import {
  validateInitializeResponse as validateInitializeResponseSchema,
  validateJSONRPCMessage as validateJSONRPCMessageSchema,
  validateServerNotification as validateServerNotificationSchema,
  validateServerRequest as validateServerRequestSchema,
  validateThreadListResponse as validateThreadListResponseSchema,
  validateThreadSectionMoveResponse as validateThreadSectionMoveResponseSchema,
  validateThreadReadResponse as validateThreadReadResponseSchema,
  validateThreadResumeResponse as validateThreadResumeResponseSchema,
  validateThreadTurnsListResponse as validateThreadTurnsListResponseSchema,
  validateThreadItemsListResponse as validateThreadItemsListResponseSchema,
  validateThreadImageReadResponse as validateThreadImageReadResponseSchema,
  validateThreadUnsubscribeResponse as validateThreadUnsubscribeResponseSchema,
  validateThreadArchiveResponse as validateThreadArchiveResponseSchema,
  validateThreadUnarchiveResponse as validateThreadUnarchiveResponseSchema,
  validateThreadDeleteResponse as validateThreadDeleteResponseSchema,
  validateThreadStartResponse as validateThreadStartResponseSchema,
  validateThreadQueueAddResponse as validateThreadQueueAddResponseSchema,
  validateThreadQueueDeleteResponse as validateThreadQueueDeleteResponseSchema,
  validateUserInput as validateUserInputSchema,
  validateThreadQueueListResponse as validateThreadQueueListResponseSchema,
  validateThreadGoalGetResponse as validateThreadGoalGetResponseSchema,
  validateThreadGoalSetResponse as validateThreadGoalSetResponseSchema,
  validateThreadGoalClearResponse as validateThreadGoalClearResponseSchema,
  validateProjectListResponse as validateProjectListResponseSchema,
  validateCommandExecResponse as validateCommandExecResponseSchema,
  validateThreadSettingsUpdateResponse as validateThreadSettingsUpdateResponseSchema,
  validateThreadBackgroundTerminalsListResponse as validateThreadBackgroundTerminalsListResponseSchema,
  validateThreadBackgroundTerminalsTerminateResponse as validateThreadBackgroundTerminalsTerminateResponseSchema,
  validateTurnStartResponse as validateTurnStartResponseSchema,
  validateTurnSteerResponse as validateTurnSteerResponseSchema,
  validateTurnInterruptResponse as validateTurnInterruptResponseSchema,
  validateModelListResponse as validateModelListResponseSchema,
  validateSkillsListResponse as validateSkillsListResponseSchema,
  validateFuzzyFileSearchResponse as validateFuzzyFileSearchResponseSchema,
  validatePermissionProfileListResponse as validatePermissionProfileListResponseSchema,
  validateConfigReadResponse as validateConfigReadResponseSchema,
  validateConfigWriteResponse as validateConfigWriteResponseSchema,
  validateConfigRequirementsReadResponse as validateConfigRequirementsReadResponseSchema,
  validateAppsListResponse as validateAppsListResponseSchema,
  validatePluginListResponse as validatePluginListResponseSchema,
  validateThreadCompactStartResponse as validateThreadCompactStartResponseSchema,
  validateThreadShellCommandResponse as validateThreadShellCommandResponseSchema,
  validateReviewStartResponse as validateReviewStartResponseSchema,
  validateThreadForkResponse as validateThreadForkResponseSchema,
  validateFsReadFileResponse as validateFsReadFileResponseSchema,
  validateFsGetMetadataResponse as validateFsGetMetadataResponseSchema,
  validateGetAccountResponse as validateGetAccountResponseSchema,
  validateGetAccountRateLimitsResponse as validateGetAccountRateLimitsResponseSchema,
  validateConsumeAccountRateLimitResetCreditResponse as validateConsumeAccountRateLimitResetCreditResponseSchema,
  validateGetAccountTokenUsageResponse as validateGetAccountTokenUsageResponseSchema,
} from "../generated/validators.js";

export type ProtocolValidationStage = "parse" | "envelope" | "method" | "params";

export type ProtocolValidationCode =
  | "invalid_json"
  | "invalid_envelope"
  | "unknown_method"
  | "invalid_params";

export interface ProtocolValidationError {
  readonly code: ProtocolValidationCode;
  readonly stage: ProtocolValidationStage;
  /**
   * 不包含原始值、字段值或未知方法名，可安全写入诊断日志
   */
  readonly summary: string;
}

export type ProtocolValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: ProtocolValidationError };

interface SchemaErrorSummary {
  readonly keyword: string;
  readonly schemaPath: string;
}

interface SchemaValidator<T> {
  (value: unknown): value is T;
  readonly errors: readonly SchemaErrorSummary[] | null;
}

export function parseJsonRpcMessage(serialized: string): ProtocolValidationResult<JSONRPCMessage> {
  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch {
    return failure(
      "invalid_json",
      "parse",
      `JSON 解析失败（输入长度 ${serialized.length}，内容已隐藏）`,
    );
  }

  return validateJsonRpcMessage(value);
}

export function validateJsonRpcMessage(value: unknown): ProtocolValidationResult<JSONRPCMessage> {
  return validateWithSchema(
    value,
    validateJSONRPCMessageSchema,
    "invalid_envelope",
    "envelope",
    "JSON-RPC envelope 校验失败",
  );
}

export function validateServerRequest(value: unknown): ProtocolValidationResult<ServerRequest> {
  const envelopeResult = validateJsonRpcMessage(value);
  if (!envelopeResult.ok) {
    return envelopeResult;
  }

  const method = readMethod(envelopeResult.value);
  if (method === undefined || !isKnownServerRequestMethod(method)) {
    return failure("unknown_method", "method", "未知服务端请求方法（方法名已隐藏）");
  }

  return validateWithSchema(
    envelopeResult.value,
    validateServerRequestSchema,
    "invalid_params",
    "params",
    "服务端请求参数校验失败",
  );
}

export function validateServerNotification(
  value: unknown,
): ProtocolValidationResult<ServerNotification> {
  const envelopeResult = validateJsonRpcMessage(value);
  if (!envelopeResult.ok) {
    return envelopeResult;
  }

  const method = readMethod(envelopeResult.value);
  if (method === undefined || !isKnownServerNotificationMethod(method)) {
    return failure("unknown_method", "method", "未知服务端通知方法（方法名已隐藏）");
  }

  return validateWithSchema(
    envelopeResult.value,
    validateServerNotificationSchema,
    "invalid_params",
    "params",
    "服务端通知参数校验失败",
  );
}

export function validateInitializeResponse(
  value: unknown,
): ProtocolValidationResult<InitializeResponse> {
  return validateWithSchema(
    value,
    validateInitializeResponseSchema,
    "invalid_params",
    "params",
    "initialize 响应校验失败",
  );
}

export function validateThreadListResponse(
  value: unknown,
): ProtocolValidationResult<ThreadListResponse> {
  return validateWithSchema(
    value,
    validateThreadListResponseSchema,
    "invalid_params",
    "params",
    "thread/list 响应校验失败",
  );
}

export function validateThreadSectionMoveResponse(
  value: unknown,
): ProtocolValidationResult<ThreadSectionMoveResponse> {
  return validateWithSchema(
    value,
    validateThreadSectionMoveResponseSchema,
    "invalid_params",
    "params",
    "thread/section/move 响应校验失败",
  );
}

export function validateThreadReadResponse(
  value: unknown,
): ProtocolValidationResult<ThreadReadResponse> {
  return validateWithSchema(
    value,
    validateThreadReadResponseSchema,
    "invalid_params",
    "params",
    "thread/read 响应校验失败",
  );
}

export function validateThreadResumeResponse(
  value: unknown,
): ProtocolValidationResult<ThreadResumeResponse> {
  return validateWithSchema(
    value,
    validateThreadResumeResponseSchema,
    "invalid_params",
    "params",
    "thread/resume 响应校验失败",
  );
}

export function validateThreadTurnsListResponse(
  value: unknown,
): ProtocolValidationResult<ThreadTurnsListResponse> {
  return validateWithSchema(
    value,
    validateThreadTurnsListResponseSchema,
    "invalid_params",
    "params",
    "thread/turns/list 响应校验失败",
  );
}

export function validateThreadItemsListResponse(
  value: unknown,
): ProtocolValidationResult<ThreadItemsListResponse> {
  return validateWithSchema(
    value,
    validateThreadItemsListResponseSchema,
    "invalid_params",
    "params",
    "thread/items/list 响应校验失败",
  );
}

export function validateThreadImageReadResponse(
  value: unknown,
): ProtocolValidationResult<ThreadImageReadResponse> {
  return validateWithSchema(
    value,
    validateThreadImageReadResponseSchema,
    "invalid_params",
    "params",
    "thread/images/read 响应校验失败",
  );
}

export function validateThreadUnsubscribeResponse(
  value: unknown,
): ProtocolValidationResult<ThreadUnsubscribeResponse> {
  return validateWithSchema(
    value,
    validateThreadUnsubscribeResponseSchema,
    "invalid_params",
    "params",
    "thread/unsubscribe 响应校验失败",
  );
}

export function validateThreadArchiveResponse(
  value: unknown,
): ProtocolValidationResult<ThreadArchiveResponse> {
  return validateWithSchema(
    value,
    validateThreadArchiveResponseSchema,
    "invalid_params",
    "params",
    "thread/archive 响应校验失败",
  );
}

export function validateThreadUnarchiveResponse(
  value: unknown,
): ProtocolValidationResult<ThreadUnarchiveResponse> {
  return validateWithSchema(
    value,
    validateThreadUnarchiveResponseSchema,
    "invalid_params",
    "params",
    "thread/unarchive 响应校验失败",
  );
}

export function validateThreadDeleteResponse(
  value: unknown,
): ProtocolValidationResult<ThreadDeleteResponse> {
  return validateWithSchema(
    value,
    validateThreadDeleteResponseSchema,
    "invalid_params",
    "params",
    "thread/delete 响应校验失败",
  );
}

export function validateThreadStartResponse(
  value: unknown,
): ProtocolValidationResult<ThreadStartResponse> {
  return validateWithSchema(value, validateThreadStartResponseSchema, "invalid_params", "params", "thread/start 响应校验失败");
}

export function validateThreadQueueAddResponse(
  value: unknown,
): ProtocolValidationResult<ThreadQueueAddResponse> {
  return validateWithSchema(
    value,
    validateThreadQueueAddResponseSchema,
    "invalid_params",
    "params",
    "thread/queue/add 响应校验失败",
  );
}

export function validateThreadQueueDeleteResponse(
  value: unknown,
): ProtocolValidationResult<ThreadQueueDeleteResponse> {
  return validateWithSchema(
    value,
    validateThreadQueueDeleteResponseSchema,
    "invalid_params",
    "params",
    "thread/queue/delete 响应校验失败",
  );
}

export function validateUserInput(
  value: unknown,
): ProtocolValidationResult<UserInput> {
  return validateWithSchema(
    value,
    validateUserInputSchema,
    "invalid_params",
    "params",
    "用户输入校验失败",
  );
}

export function validateThreadQueueListResponse(value: unknown): ProtocolValidationResult<ThreadQueueListResponse> {
  return validateWithSchema(value, validateThreadQueueListResponseSchema, "invalid_params", "params", "thread/queue/list 响应校验失败");
}

export function validateThreadGoalGetResponse(value: unknown): ProtocolValidationResult<ThreadGoalGetResponse> {
  return validateWithSchema(value, validateThreadGoalGetResponseSchema, "invalid_params", "params", "thread/goal/get 响应校验失败");
}

export function validateThreadGoalSetResponse(value: unknown): ProtocolValidationResult<ThreadGoalSetResponse> {
  return validateWithSchema(value, validateThreadGoalSetResponseSchema, "invalid_params", "params", "thread/goal/set 响应校验失败");
}

export function validateThreadGoalClearResponse(value: unknown): ProtocolValidationResult<ThreadGoalClearResponse> {
  return validateWithSchema(value, validateThreadGoalClearResponseSchema, "invalid_params", "params", "thread/goal/clear 响应校验失败");
}

export function validateProjectListResponse(value: unknown): ProtocolValidationResult<ProjectListResponse> {
  return validateWithSchema(value, validateProjectListResponseSchema, "invalid_params", "params", "project/list 响应校验失败");
}

export function validateCommandExecResponse(value: unknown): ProtocolValidationResult<CommandExecResponse> {
  return validateWithSchema(value, validateCommandExecResponseSchema, "invalid_params", "params", "command/exec 响应校验失败");
}

export function validateThreadSettingsUpdateResponse(
  value: unknown,
): ProtocolValidationResult<ThreadSettingsUpdateResponse> {
  return validateWithSchema(
    value,
    validateThreadSettingsUpdateResponseSchema,
    "invalid_params",
    "params",
    "thread/settings/update 响应校验失败",
  );
}

export function validateThreadBackgroundTerminalsListResponse(
  value: unknown,
): ProtocolValidationResult<ThreadBackgroundTerminalsListResponse> {
  return validateWithSchema(
    value,
    validateThreadBackgroundTerminalsListResponseSchema,
    "invalid_params",
    "params",
    "thread/backgroundTerminals/list 响应校验失败",
  );
}

export function validateThreadBackgroundTerminalsTerminateResponse(
  value: unknown,
): ProtocolValidationResult<ThreadBackgroundTerminalsTerminateResponse> {
  return validateWithSchema(
    value,
    validateThreadBackgroundTerminalsTerminateResponseSchema,
    "invalid_params",
    "params",
    "thread/backgroundTerminals/terminate 响应校验失败",
  );
}

export function validateTurnStartResponse(
  value: unknown,
): ProtocolValidationResult<TurnStartResponse> {
  return validateWithSchema(value, validateTurnStartResponseSchema, "invalid_params", "params", "turn/start 响应校验失败");
}

export function validateTurnSteerResponse(
  value: unknown,
): ProtocolValidationResult<TurnSteerResponse> {
  return validateWithSchema(value, validateTurnSteerResponseSchema, "invalid_params", "params", "turn/steer 响应校验失败");
}

export function validateTurnInterruptResponse(
  value: unknown,
): ProtocolValidationResult<TurnInterruptResponse> {
  return validateWithSchema(value, validateTurnInterruptResponseSchema, "invalid_params", "params", "turn/interrupt 响应校验失败");
}

export function validateModelListResponse(
  value: unknown,
): ProtocolValidationResult<ModelListResponse> {
  return validateWithSchema(value, validateModelListResponseSchema, "invalid_params", "params", "model/list 响应校验失败");
}

export function validateSkillsListResponse(
  value: unknown,
): ProtocolValidationResult<SkillsListResponse> {
  return validateWithSchema(value, validateSkillsListResponseSchema, "invalid_params", "params", "skills/list 响应校验失败");
}

export function validateFuzzyFileSearchResponse(
  value: unknown,
): ProtocolValidationResult<FuzzyFileSearchResponse> {
  return validateWithSchema(value, validateFuzzyFileSearchResponseSchema, "invalid_params", "params", "fuzzyFileSearch 响应校验失败");
}

export function validatePermissionProfileListResponse(
  value: unknown,
): ProtocolValidationResult<PermissionProfileListResponse> {
  return validateWithSchema(value, validatePermissionProfileListResponseSchema, "invalid_params", "params", "permissionProfile/list 响应校验失败");
}

export function validateConfigReadResponse(
  value: unknown,
): ProtocolValidationResult<ConfigReadResponse> {
  return validateWithSchema(value, validateConfigReadResponseSchema, "invalid_params", "params", "config/read 响应校验失败");
}

export function validateConfigWriteResponse(
  value: unknown,
): ProtocolValidationResult<ConfigWriteResponse> {
  return validateWithSchema(value, validateConfigWriteResponseSchema, "invalid_params", "params", "config/value/write 响应校验失败");
}

export function validateConfigRequirementsReadResponse(
  value: unknown,
): ProtocolValidationResult<ConfigRequirementsReadResponse> {
  return validateWithSchema(value, validateConfigRequirementsReadResponseSchema, "invalid_params", "params", "configRequirements/read 响应校验失败");
}

export function validateAppsListResponse(
  value: unknown,
): ProtocolValidationResult<AppsListResponse> {
  return validateWithSchema(value, validateAppsListResponseSchema, "invalid_params", "params", "app/list 响应校验失败");
}

export function validatePluginListResponse(
  value: unknown,
): ProtocolValidationResult<PluginListResponse> {
  return validateWithSchema(value, validatePluginListResponseSchema, "invalid_params", "params", "plugin/list 响应校验失败");
}

export function validateThreadCompactStartResponse(
  value: unknown,
): ProtocolValidationResult<ThreadCompactStartResponse> {
  return validateWithSchema(value, validateThreadCompactStartResponseSchema, "invalid_params", "params", "thread/compact/start 响应校验失败");
}

export function validateThreadShellCommandResponse(
  value: unknown,
): ProtocolValidationResult<ThreadShellCommandResponse> {
  return validateWithSchema(
    value,
    validateThreadShellCommandResponseSchema,
    "invalid_params",
    "params",
    "thread/shellCommand 响应校验失败",
  );
}

export function validateReviewStartResponse(
  value: unknown,
): ProtocolValidationResult<ReviewStartResponse> {
  return validateWithSchema(value, validateReviewStartResponseSchema, "invalid_params", "params", "review/start 响应校验失败");
}

export function validateThreadForkResponse(
  value: unknown,
): ProtocolValidationResult<ThreadForkResponse> {
  return validateWithSchema(value, validateThreadForkResponseSchema, "invalid_params", "params", "thread/fork 响应校验失败");
}

export function validateFsReadFileResponse(
  value: unknown,
): ProtocolValidationResult<FsReadFileResponse> {
  return validateWithSchema(value, validateFsReadFileResponseSchema, "invalid_params", "params", "fs/readFile 响应校验失败");
}

export function validateFsGetMetadataResponse(
  value: unknown,
): ProtocolValidationResult<FsGetMetadataResponse> {
  return validateWithSchema(value, validateFsGetMetadataResponseSchema, "invalid_params", "params", "fs/getMetadata 响应校验失败");
}

export function validateGetAccountResponse(
  value: unknown,
): ProtocolValidationResult<GetAccountResponse> {
  return validateWithSchema(value, validateGetAccountResponseSchema, "invalid_params", "params", "account/read 响应校验失败");
}

export function validateGetAccountRateLimitsResponse(
  value: unknown,
): ProtocolValidationResult<GetAccountRateLimitsResponse> {
  return validateWithSchema(value, validateGetAccountRateLimitsResponseSchema, "invalid_params", "params", "account/rateLimits/read 响应校验失败");
}

export function validateConsumeAccountRateLimitResetCreditResponse(
  value: unknown,
): ProtocolValidationResult<ConsumeAccountRateLimitResetCreditResponse> {
  return validateWithSchema(value, validateConsumeAccountRateLimitResetCreditResponseSchema, "invalid_params", "params", "account/rateLimitResetCredit/consume 响应校验失败");
}

export function validateGetAccountTokenUsageResponse(
  value: unknown,
): ProtocolValidationResult<GetAccountTokenUsageResponse> {
  return validateWithSchema(value, validateGetAccountTokenUsageResponseSchema, "invalid_params", "params", "account/usage/read 响应校验失败");
}

function validateWithSchema<T>(
  value: unknown,
  validator: SchemaValidator<T>,
  code: ProtocolValidationCode,
  stage: ProtocolValidationStage,
  label: string,
): ProtocolValidationResult<T> {
  if (validator(value)) {
    return { ok: true, value };
  }

  return failure(code, stage, summarizeSchemaErrors(label, validator.errors));
}

function summarizeSchemaErrors(
  label: string,
  errors: readonly SchemaErrorSummary[] | null,
): string {
  if (errors === null || errors.length === 0) {
    return `${label}（原始内容已隐藏）`;
  }

  const visibleErrors = errors
    .slice(0, 3)
    .map(({ keyword, schemaPath }) => `${keyword}@${schemaPath}`)
    .join("、");
  const remainingCount = errors.length - Math.min(errors.length, 3);
  const remainingSummary = remainingCount > 0 ? `，另有 ${remainingCount} 项` : "";
  return `${label}：${visibleErrors}${remainingSummary}（原始内容已隐藏）`;
}

function readMethod(value: JSONRPCMessage): string | undefined {
  if ("method" in value && typeof value.method === "string") {
    return value.method;
  }
  return undefined;
}

function failure(
  code: ProtocolValidationCode,
  stage: ProtocolValidationStage,
  summary: string,
): ProtocolValidationResult<never> {
  return { ok: false, error: { code, stage, summary } };
}
