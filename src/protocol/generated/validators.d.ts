// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0
import type { ErrorObject } from "ajv";

import type {
  AppsListResponse,
  CommandExecResponse,
  ConfigReadResponse,
  ConfigRequirementsReadResponse,
  ConfigWriteResponse,
  ConsumeAccountRateLimitResetCreditResponse,
  FsGetMetadataResponse,
  FsReadFileResponse,
  FuzzyFileSearchResponse,
  GetAccountRateLimitsResponse,
  GetAccountResponse,
  GetAccountTokenUsageResponse,
  InitializeResponse,
  JSONRPCMessage,
  ModelListResponse,
  PermissionProfileListResponse,
  PluginListResponse,
  ProjectListResponse,
  ReviewStartResponse,
  ServerNotification,
  ServerRequest,
  SkillsListResponse,
  ThreadArchiveResponse,
  ThreadBackgroundTerminalsListResponse,
  ThreadBackgroundTerminalsTerminateResponse,
  ThreadCompactStartResponse,
  ThreadDeleteResponse,
  ThreadForkResponse,
  ThreadGoalClearResponse,
  ThreadGoalGetResponse,
  ThreadGoalSetResponse,
  ThreadImageReadResponse,
  ThreadItemsListResponse,
  ThreadListResponse,
  ThreadQueueAddResponse,
  ThreadQueueDeleteResponse,
  ThreadQueueListResponse,
  ThreadReadResponse,
  ThreadResumeResponse,
  ThreadSectionMoveResponse,
  ThreadSettingsUpdateResponse,
  ThreadShellCommandResponse,
  ThreadStartResponse,
  ThreadTurnsListResponse,
  ThreadUnarchiveResponse,
  ThreadUnsubscribeResponse,
  TurnInterruptResponse,
  TurnStartResponse,
  TurnSteerResponse,
  UserInput,
} from "./index";

export interface StandaloneValidateFunction<T> {
  (value: unknown): value is T;
  readonly errors: readonly ErrorObject[] | null;
}

export const validateJSONRPCMessage: StandaloneValidateFunction<JSONRPCMessage>;
export const validateServerRequest: StandaloneValidateFunction<ServerRequest>;
export const validateServerNotification: StandaloneValidateFunction<ServerNotification>;
export const validateInitializeResponse: StandaloneValidateFunction<InitializeResponse>;
export const validateThreadListResponse: StandaloneValidateFunction<ThreadListResponse>;
export const validateThreadReadResponse: StandaloneValidateFunction<ThreadReadResponse>;
export const validateThreadResumeResponse: StandaloneValidateFunction<ThreadResumeResponse>;
export const validateThreadTurnsListResponse: StandaloneValidateFunction<ThreadTurnsListResponse>;
export const validateThreadItemsListResponse: StandaloneValidateFunction<ThreadItemsListResponse>;
export const validateThreadImageReadResponse: StandaloneValidateFunction<ThreadImageReadResponse>;
export const validateThreadUnsubscribeResponse: StandaloneValidateFunction<ThreadUnsubscribeResponse>;
export const validateThreadArchiveResponse: StandaloneValidateFunction<ThreadArchiveResponse>;
export const validateThreadUnarchiveResponse: StandaloneValidateFunction<ThreadUnarchiveResponse>;
export const validateThreadDeleteResponse: StandaloneValidateFunction<ThreadDeleteResponse>;
export const validateThreadStartResponse: StandaloneValidateFunction<ThreadStartResponse>;
export const validateThreadQueueAddResponse: StandaloneValidateFunction<ThreadQueueAddResponse>;
export const validateThreadSettingsUpdateResponse: StandaloneValidateFunction<ThreadSettingsUpdateResponse>;
export const validateTurnStartResponse: StandaloneValidateFunction<TurnStartResponse>;
export const validateTurnSteerResponse: StandaloneValidateFunction<TurnSteerResponse>;
export const validateTurnInterruptResponse: StandaloneValidateFunction<TurnInterruptResponse>;
export const validateModelListResponse: StandaloneValidateFunction<ModelListResponse>;
export const validateSkillsListResponse: StandaloneValidateFunction<SkillsListResponse>;
export const validateFuzzyFileSearchResponse: StandaloneValidateFunction<FuzzyFileSearchResponse>;
export const validatePermissionProfileListResponse: StandaloneValidateFunction<PermissionProfileListResponse>;
export const validateConfigReadResponse: StandaloneValidateFunction<ConfigReadResponse>;
export const validateConfigWriteResponse: StandaloneValidateFunction<ConfigWriteResponse>;
export const validateConfigRequirementsReadResponse: StandaloneValidateFunction<ConfigRequirementsReadResponse>;
export const validateAppsListResponse: StandaloneValidateFunction<AppsListResponse>;
export const validatePluginListResponse: StandaloneValidateFunction<PluginListResponse>;
export const validateThreadCompactStartResponse: StandaloneValidateFunction<ThreadCompactStartResponse>;
export const validateReviewStartResponse: StandaloneValidateFunction<ReviewStartResponse>;
export const validateThreadForkResponse: StandaloneValidateFunction<ThreadForkResponse>;
export const validateFsReadFileResponse: StandaloneValidateFunction<FsReadFileResponse>;
export const validateFsGetMetadataResponse: StandaloneValidateFunction<FsGetMetadataResponse>;
export const validateGetAccountResponse: StandaloneValidateFunction<GetAccountResponse>;
export const validateGetAccountRateLimitsResponse: StandaloneValidateFunction<GetAccountRateLimitsResponse>;
export const validateConsumeAccountRateLimitResetCreditResponse: StandaloneValidateFunction<ConsumeAccountRateLimitResetCreditResponse>;
export const validateGetAccountTokenUsageResponse: StandaloneValidateFunction<GetAccountTokenUsageResponse>;
export const validateThreadBackgroundTerminalsListResponse: StandaloneValidateFunction<ThreadBackgroundTerminalsListResponse>;
export const validateThreadBackgroundTerminalsTerminateResponse: StandaloneValidateFunction<ThreadBackgroundTerminalsTerminateResponse>;
export const validateThreadShellCommandResponse: StandaloneValidateFunction<ThreadShellCommandResponse>;
export const validateThreadSectionMoveResponse: StandaloneValidateFunction<ThreadSectionMoveResponse>;
export const validateThreadQueueListResponse: StandaloneValidateFunction<ThreadQueueListResponse>;
export const validateThreadGoalGetResponse: StandaloneValidateFunction<ThreadGoalGetResponse>;
export const validateThreadGoalSetResponse: StandaloneValidateFunction<ThreadGoalSetResponse>;
export const validateThreadGoalClearResponse: StandaloneValidateFunction<ThreadGoalClearResponse>;
export const validateProjectListResponse: StandaloneValidateFunction<ProjectListResponse>;
export const validateCommandExecResponse: StandaloneValidateFunction<CommandExecResponse>;
export const validateThreadQueueDeleteResponse: StandaloneValidateFunction<ThreadQueueDeleteResponse>;
export const validateUserInput: StandaloneValidateFunction<UserInput>;
