// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

/**
 * Request from the client to the server.
 */
export type ClientRequest =
  | InitializeRequest
  | ServerDiagnosticsRequest
  | UserVerificationStatusRequest
  | UserVerificationEnrollRequest
  | UserVerificationDeleteRequest
  | UserVerificationVerifyRequest
  | UserVerificationCancelRequest
  | ThreadStartRequest
  | ThreadResumeRequest
  | ThreadForkRequest
  | ThreadSampleRequest
  | ThreadSampleCancelRequest
  | ThreadArchiveRequest
  | ThreadDeleteRequest
  | ThreadUnsubscribeRequest
  | ThreadIncrementElicitationRequest
  | ThreadDecrementElicitationRequest
  | ThreadNameSetRequest
  | ThreadPredictionRequestRequest
  | ThreadGoalSetRequest
  | ThreadGoalGetRequest
  | ThreadGoalClearRequest
  | ThreadQueueAddRequest
  | ThreadQueueListRequest
  | ThreadQueueUpdateRequest
  | ThreadQueueDeleteRequest
  | ThreadQueueReorderRequest
  | ThreadQueueStartRequest
  | ThreadMetadataUpdateRequest
  | ThreadAttachmentAddRequest
  | ThreadAttachmentListRequest
  | ThreadAttachmentOwnerListRequest
  | ThreadAttachmentRemoveRequest
  | ThreadSectionMoveRequest
  | ThreadEnvironmentAttachRequest
  | ThreadSettingsUpdateRequest
  | ThreadMemoryModeSetRequest
  | ThreadMemoryReadRequest
  | MemoryStatusRequest
  | MemoryResetRequest
  | RolloutCompressRequest
  | ThreadUnarchiveRequest
  | ThreadCompactStartRequest
  | ThreadShellCommandRequest
  | ThreadApproveGuardianDeniedActionRequest
  | ThreadBackgroundTerminalsCleanRequest
  | ThreadBackgroundTerminalsListRequest
  | ThreadBackgroundTerminalsTerminateRequest
  | ThreadRevertRequest
  | ThreadListRequest
  | ProjectListRequest
  | ProjectReadRequest
  | ProjectCreateRequest
  | ProjectImportRequest
  | ProjectUpdateRequest
  | ProjectMoveRequest
  | ProjectDeleteRequest
  | ThreadSectionListRequest
  | ThreadSectionCreateRequest
  | ThreadSectionUpdateRequest
  | ThreadSectionDeleteRequest
  | ThreadSearchRequest
  | ThreadSearchStreamRequest
  | ThreadSearchCancelRequest
  | ThreadSearchStreamCancelRequest
  | ThreadSearchOccurrencesRequest
  | ThreadLoadedListRequest
  | ThreadReadRequest
  | ThreadReadStateUpdateRequest
  | ThreadTurnsListRequest
  | ThreadMetadataListRequest
  | ThreadItemsListRequest
  | ThreadItemsReadRequest
  | ThreadImagesReadRequest
  | ThreadGuardianReviewRequest
  | ThreadInjectItemsRequest
  | ThreadPrepareApprovedPlanRequest
  | SkillsListRequest
  | SkillsExtraRootsSetRequest
  | HooksListRequest
  | MarketplaceAddRequest
  | MarketplaceRemoveRequest
  | MarketplaceUpgradeRequest
  | PluginListRequest
  | PluginSearchRequest
  | PluginInstalledRequest
  | PluginReconcileRequest
  | PluginReadRequest
  | PluginSkillReadRequest
  | PluginShareSaveRequest
  | PluginShareUpdateTargetsRequest
  | PluginShareListRequest
  | PluginShareCheckoutRequest
  | PluginShareDeleteRequest
  | AppReadRequest
  | AppListRequest
  | AppInstalledRequest
  | FsReadFileRequest
  | FsWriteFileRequest
  | FsCreateDirectoryRequest
  | FsCreateUniqueDirectoryRequest
  | FsGetMetadataRequest
  | FsReadDirectoryRequest
  | FsRemoveRequest
  | FsCopyRequest
  | FsWatchRequest
  | FsUnwatchRequest
  | SkillsConfigWriteRequest
  | PluginInstallRequest
  | PluginUninstallRequest
  | TurnStartRequest
  | TurnSettingsUpdateRequest
  | TurnSteerRequest
  | TurnInterruptRequest
  | ThreadRealtimeStartRequest
  | ThreadRealtimeAppendAudioRequest
  | ThreadRealtimeAppendTextRequest
  | ThreadRealtimeAppendSpeechRequest
  | ThreadRealtimeStopRequest
  | ThreadTimelineListRequest
  | ThreadRealtimeListRequest
  | ThreadRealtimeListVoicesRequest
  | ReviewStartRequest
  | ModelListRequest
  | AccountGatewayOAuthReadRequest
  | AccountGatewayOAuthLoginRequest
  | AccountGatewayOAuthCancelRequest
  | ModelProviderListRequest
  | ModelProviderConfigWriteRequest
  | ModelProviderDefaultSetRequest
  | ModelProviderCapabilitiesReadRequest
  | ExperimentalFeatureListRequest
  | PermissionProfileListRequest
  | ExperimentalFeatureEnablementSetRequest
  | RemoteControlEnableRequest
  | RemoteControlDisableRequest
  | RemoteControlStatusReadRequest
  | RemoteControlPairingStartRequest
  | RemoteControlPairingStatusRequest
  | RemoteControlClientListRequest
  | RemoteControlClientRevokeRequest
  | CollaborationModeListRequest
  | MockExperimentalMethodRequest
  | EnvironmentAddRequest
  | EnvironmentInfoRequest
  | EnvironmentStatusRequest
  | McpServerOauthLoginRequest
  | ConfigMcpServerReloadRequest
  | McpServerStatusListRequest
  | McpServerResourceReadRequest
  | McpServerEventStreamStartRequest
  | McpServerEventStreamStopRequest
  | McpServerToolCallRequest
  | WindowsSandboxSetupStartRequest
  | WindowsSandboxReadinessRequest
  | AccountLoginStartRequest
  | AccountBedrockDiscoverRequest
  | AccountBedrockSetupRequest
  | AccountGcpSetupRequest
  | AccountBedrockCheckGovCloudRequirementsRequest
  | AccountLoginCancelRequest
  | AccountSessionAddRequest
  | AccountSessionListRequest
  | AccountSessionSwitchRequest
  | AccountLogoutRequest
  | AccountSecuritySetupReadRequest
  | AccountRateLimitsReadRequest
  | AccountRateLimitResetCreditConsumeRequest
  | AccountUsageReadRequest
  | AccountVoiceSettingsReadRequest
  | AccountVoiceSettingsWriteRequest
  | AccountWorkspaceMessagesReadRequest
  | AccountOrganizationMessagesDismissRequest
  | AccountSendAddCreditsNudgeEmailRequest
  | FeedbackUploadRequest
  | FeedbackSaveRequest
  | CommandExecRequest
  | CommandExecWriteRequest
  | CommandExecTerminateRequest
  | CommandExecResizeRequest
  | ProcessSpawnRequest
  | ProcessWriteStdinRequest
  | ProcessKillRequest
  | ProcessResizePtyRequest
  | ConfigReadRequest
  | ExternalAgentConfigDetectRequest
  | ExternalAgentConfigImportRequest
  | ExternalAgentConfigImportRecordHistoryRequest
  | ExternalAgentConfigImportReadHistoriesRequest
  | ConfigValueWriteRequest
  | ConfigBatchWriteRequest
  | ConfigRequirementsReadRequest
  | AccountReadRequest
  | FuzzyFileSearchRequest
  | FuzzyFileSearchSessionStartRequest
  | FuzzyFileSearchSessionUpdateRequest
  | FuzzyFileSearchSessionStopRequest;
export type RequestId = string | number;
export type InitializeRequestMethod = "initialize";
export type ServerDiagnosticsRequestMethod = "server/diagnostics";
export type UserVerificationStatusRequestMethod = "userVerification/status";
export type UserVerificationEnrollRequestMethod = "userVerification/enroll";
export type UserVerificationDeleteRequestMethod = "userVerification/delete";
export type UserVerificationVerifyRequestMethod = "userVerification/verify";
export type UserVerificationCancelRequestMethod = "userVerification/cancel";
export type ThreadStartRequestMethod = "thread/start";
export type AskForApproval = ("untrusted" | "on-request" | "never") | GranularAskForApproval;
/**
 * Configures who approval requests are routed to for review. Examples include sandbox escapes, blocked network access, MCP approval prompts, and ARC escalations. Eligible OpenAI sessions default to `auto_review`. `user` requests manual review. `auto_review` uses a carefully prompted subagent to gather relevant context and apply a risk-based decision framework before approving or denying the request. The legacy value `guardian_subagent` is accepted for compatibility.
 */
export type ApprovalsReviewer = "user" | "auto_review" | "guardian_subagent";
export type DynamicToolSpec = FunctionDynamicToolSpec | NamespaceDynamicToolSpec;
export type FunctionDynamicToolSpecType = "function";
export type DynamicToolNamespaceTool = FunctionDynamicToolNamespaceTool;
export type FunctionDynamicToolNamespaceToolType = "function";
export type NamespaceDynamicToolSpecType = "namespace";
export type LegacyAppPathString = string;
export type ThreadHistoryMode = "legacy" | "paginated";
/**
 * Controls the effective multi-agent delegation instructions for a turn. `custom` means the configured mode hint defines the policy instead of a built-in policy.
 */
export type MultiAgentMode = ("explicitRequestOnly" | "proactive") | CustomMultiAgentMode;
/**
 * Deprecated: `friendly` and `pragmatic` no longer select a style.
 */
export type Personality = "none" | "friendly" | "pragmatic";
/**
 * A path that is guaranteed to be absolute and normalized (though it is not guaranteed to be canonicalized or exist on the filesystem).
 *
 * IMPORTANT: When deserializing an `AbsolutePathBuf`, a base path must be set using [AbsolutePathBufGuard::new]. If no base path is set, the deserialization will fail unless the path being deserialized is already absolute.
 */
export type AbsolutePathBuf = string;
export type SandboxMode = "read-only" | "workspace-write" | "danger-full-access";
/**
 * Location used to resolve a selected capability root.
 */
export type CapabilityRootLocation = EnvironmentCapabilityRootLocation;
export type EnvironmentCapabilityRootLocationType = "environment";
export type ThreadStartSource = "startup" | "clear";
export type ThreadSource = string;
export type ThreadResumeRequestMethod = "thread/resume";
export type ResponseItem =
  | AdditionalToolsResponseItem
  | MessageResponseItem
  | AgentMessageResponseItem
  | ReasoningResponseItem
  | LocalShellCallResponseItem
  | FunctionCallResponseItem
  | ToolSearchCallResponseItem
  | FunctionCallOutputResponseItem
  | CustomToolCallResponseItem
  | CustomToolCallOutputResponseItem
  | ToolSearchOutputResponseItem
  | WebSearchCallResponseItem
  | ImageGenerationCallResponseItem
  | CompactionResponseItem
  | ConfigurationUpdateResponseItem
  | CompactionTriggerResponseItem
  | ContextCompactionResponseItem
  | OtherResponseItem;
export type AdditionalToolsResponseItemType = "additional_tools";
export type ContentItem =
  InputTextContentItem | InputImageContentItem | InputAudioContentItem | OutputTextContentItem;
export type InputTextContentItemType = "input_text";
export type InputImageContentItem = {
  detail?: ImageDetail | null;
  type: InputImageContentItemType;
  [k: string]: unknown | undefined;
} & (ImageUrlContentItem | FileIdContentItem);
export type ImageDetail = "auto" | "low" | "high" | "original";
export type InputImageContentItemType = "input_image";
/**
 * Inline audio data or an uploaded file loaded by the Responses API.
 */
export type InputAudioContentItem = {
  type: InputAudioContentItemType;
  [k: string]: unknown | undefined;
} & (AudioUrlContentItem | FileIdContentItem1);
export type InputAudioContentItemType = "input_audio";
export type OutputTextContentItemType = "output_text";
/**
 * Classifies assistant text as commentary, a partial answer, or a terminal answer.
 *
 * Providers do not emit this consistently, so callers must treat `None` as "phase unknown" and keep compatibility behavior for legacy models.
 */
export type MessagePhase = "commentary" | "partial_answer" | "final_answer";
export type MessageResponseItemType = "message";
export type AgentMessageInputContent =
  InputTextAgentMessageInputContent | EncryptedContentAgentMessageInputContent;
export type InputTextAgentMessageInputContentType = "input_text";
export type EncryptedContentAgentMessageInputContentType = "encrypted_content";
export type AgentMessageResponseItemType = "agent_message";
export type ReasoningItemContent = ReasoningTextReasoningItemContent | TextReasoningItemContent;
export type ReasoningTextReasoningItemContentType = "reasoning_text";
export type TextReasoningItemContentType = "text";
export type ReasoningItemReasoningSummary = SummaryTextReasoningItemReasoningSummary;
export type SummaryTextReasoningItemReasoningSummaryType = "summary_text";
export type ReasoningResponseItemType = "reasoning";
export type LocalShellAction = ExecLocalShellAction;
export type ExecLocalShellActionType = "exec";
export type LocalShellStatus = "completed" | "in_progress" | "incomplete";
export type LocalShellCallResponseItemType = "local_shell_call";
export type FunctionCallResponseItemType = "function_call";
export type ToolSearchCallResponseItemType = "tool_search_call";
export type FunctionCallOutputBody = string | FunctionCallOutputContentItem[];
/**
 * Responses API compatible content items that can be returned by a tool call. This is a subset of ContentItem with the types we support as function call outputs.
 */
export type FunctionCallOutputContentItem =
  | InputTextFunctionCallOutputContentItem
  | InputImageFunctionCallOutputContentItem
  | InputAudioFunctionCallOutputContentItem
  | EncryptedContentFunctionCallOutputContentItem;
export type InputTextFunctionCallOutputContentItemType = "input_text";
export type InputImageFunctionCallOutputContentItem = {
  detail?: ImageDetail | null;
  type: InputImageFunctionCallOutputContentItemType;
  [k: string]: unknown | undefined;
} & (ImageUrlFunctionCallOutputContentItem | FileIdFunctionCallOutputContentItem);
export type InputImageFunctionCallOutputContentItemType = "input_image";
/**
 * Inline audio data or an uploaded file loaded by the Responses API.
 */
export type InputAudioFunctionCallOutputContentItem = {
  type: InputAudioFunctionCallOutputContentItemType;
  [k: string]: unknown | undefined;
} & (AudioUrlFunctionCallOutputContentItem | FileIdFunctionCallOutputContentItem1);
export type InputAudioFunctionCallOutputContentItemType = "input_audio";
export type EncryptedContentFunctionCallOutputContentItemType = "encrypted_content";
export type FunctionCallOutputResponseItemType = "function_call_output";
export type CustomToolCallResponseItemType = "custom_tool_call";
export type CustomToolCallOutputResponseItemType = "custom_tool_call_output";
export type ToolSearchOutputResponseItemType = "tool_search_output";
export type ResponsesApiWebSearchAction =
  | SearchResponsesApiWebSearchAction
  | OpenPageResponsesApiWebSearchAction
  | FindInPageResponsesApiWebSearchAction
  | OtherResponsesApiWebSearchAction;
export type SearchResponsesApiWebSearchActionType = "search";
export type OpenPageResponsesApiWebSearchActionType = "open_page";
export type FindInPageResponsesApiWebSearchActionType = "find_in_page";
export type OtherResponsesApiWebSearchActionType = "other";
export type WebSearchCallResponseItemType = "web_search_call";
export type ImageGenerationCallResponseItemType = "image_generation_call";
export type CompactionResponseItemType = "compaction";
/**
 * A non-empty reasoning effort value advertised by the model.
 */
export type ReasoningEffort = string;
export type ConfigurationUpdateResponseItemType = "configuration_update";
export type CompactionTriggerResponseItemType = "compaction_trigger";
export type ContextCompactionResponseItemType = "context_compaction";
export type OtherResponseItemType = "other";
export type TurnItemsView = "notLoaded" | "summary" | "full";
export type SortDirection = "asc" | "desc";
export type ThreadForkRequestMethod = "thread/fork";
export type ThreadSampleRequestMethod = "thread/sample";
export type ThreadSampleCancelRequestMethod = "thread/sample/cancel";
export type ThreadArchiveRequestMethod = "thread/archive";
export type ThreadDeleteRequestMethod = "thread/delete";
export type ThreadUnsubscribeRequestMethod = "thread/unsubscribe";
export type ThreadIncrementElicitationRequestMethod = "thread/increment_elicitation";
export type ThreadDecrementElicitationRequestMethod = "thread/decrement_elicitation";
export type ThreadNameSetRequestMethod = "thread/name/set";
export type ThreadPredictionRequestRequestMethod = "thread/prediction/request";
export type ThreadGoalSetRequestMethod = "thread/goal/set";
/**
 * Distinguishes explicit user actions from automatic goal lifecycle mutations.
 */
export type ThreadGoalMutationOrigin = "user" | "automatic";
export type ThreadGoalStatus =
  "active" | "paused" | "blocked" | "usageLimited" | "budgetLimited" | "complete";
export type ThreadGoalGetRequestMethod = "thread/goal/get";
export type ThreadGoalClearRequestMethod = "thread/goal/clear";
export type ThreadQueueAddRequestMethod = "thread/queue/add";
export type UserInput =
  | TextUserInput
  | ImageUserInput
  | LocalImageUserInput
  | AudioUserInput
  | LocalAudioUserInput
  | SkillUserInput
  | MentionUserInput;
export type TextUserInputType = "text";
export type ImageUserInput = {
  detail?: ImageDetail | null;
  type: ImageUserInputType;
  [k: string]: unknown | undefined;
} & (UrlUserInput | FileIdUserInput);
export type ImageUserInputType = "image";
export type LocalImageUserInputType = "localImage";
export type AudioUserInput = {
  type: AudioUserInputType;
  [k: string]: unknown | undefined;
} & (UrlUserInput1 | FileIdUserInput1);
export type AudioUserInputType = "audio";
export type LocalAudioUserInputType = "localAudio";
export type SkillUserInputType = "skill";
export type MentionUserInputType = "mention";
export type ThreadQueueListRequestMethod = "thread/queue/list";
export type ThreadQueueUpdateRequestMethod = "thread/queue/update";
export type ThreadQueueDeleteRequestMethod = "thread/queue/delete";
export type ThreadQueueReorderRequestMethod = "thread/queue/reorder";
export type ThreadQueueStartRequestMethod = "thread/queue/start";
export type ThreadMetadataUpdateRequestMethod = "thread/metadata/update";
export type ThreadAttachmentAddRequestMethod = "thread/attachment/add";
export type ThreadAttachmentListRequestMethod = "thread/attachment/list";
export type ThreadAttachmentOwnerListRequestMethod = "thread/attachmentOwner/list";
export type ThreadAttachmentRemoveRequestMethod = "thread/attachment/remove";
export type ThreadSectionMoveRequestMethod = "thread/section/move";
export type ThreadEnvironmentAttachRequestMethod = "thread/environment/attach";
export type ThreadSettingsUpdateRequestMethod = "thread/settings/update";
/**
 * Initial collaboration mode to use when the TUI starts.
 */
export type ModeKind = "plan" | "default";
export type SandboxPolicy =
  | DangerFullAccessSandboxPolicy
  | ReadOnlySandboxPolicy
  | ExternalSandboxSandboxPolicy
  | WorkspaceWriteSandboxPolicy;
export type DangerFullAccessSandboxPolicyType = "dangerFullAccess";
export type ReadOnlySandboxPolicyType = "readOnly";
export type NetworkAccess = "restricted" | "enabled";
export type ExternalSandboxSandboxPolicyType = "externalSandbox";
export type WorkspaceWriteSandboxPolicyType = "workspaceWrite";
/**
 * A summary of the reasoning performed by the model. This can be useful for debugging and understanding the model's reasoning process. See https://platform.openai.com/docs/guides/reasoning?api-mode=responses#reasoning-summaries
 */
export type ReasoningSummary = ("auto" | "concise" | "detailed") | "none";
export type ThreadMemoryModeSetRequestMethod = "thread/memoryMode/set";
export type ThreadMemoryMode = "enabled" | "disabled";
export type ThreadMemoryReadRequestMethod = "thread/memory/read";
export type MemoryStatusRequestMethod = "memory/status";
export type MemoryResetRequestMethod = "memory/reset";
export type RolloutCompressRequestMethod = "rollout/compress";
export type ThreadUnarchiveRequestMethod = "thread/unarchive";
export type ThreadCompactStartRequestMethod = "thread/compact/start";
export type ThreadShellCommandRequestMethod = "thread/shellCommand";
export type ThreadApproveGuardianDeniedActionRequestMethod = "thread/approveGuardianDeniedAction";
export type ThreadBackgroundTerminalsCleanRequestMethod = "thread/backgroundTerminals/clean";
export type ThreadBackgroundTerminalsListRequestMethod = "thread/backgroundTerminals/list";
export type ThreadBackgroundTerminalsTerminateRequestMethod =
  "thread/backgroundTerminals/terminate";
export type ThreadRevertRequestMethod = "thread/revert";
export type ThreadListRequestMethod = "thread/list";
export type ThreadListCwdFilter = string | string[];
export type ThreadSortKey = "created_at" | "updated_at" | "recency_at" | "section_position";
export type ThreadSourceKind =
  | "cli"
  | "vscode"
  | "exec"
  | "appServer"
  | "subAgent"
  | "subAgentReview"
  | "subAgentCompact"
  | "subAgentThreadSpawn"
  | "subAgentOther"
  | "unknown";
export type ProjectListRequestMethod = "project/list";
export type ProjectSortKey = "position" | "recencyAt";
export type ProjectReadRequestMethod = "project/read";
export type ProjectCreateRequestMethod = "project/create";
export type ProjectImportRequestMethod = "project/import";
export type ProjectUpdateRequestMethod = "project/update";
export type ProjectMoveRequestMethod = "project/move";
export type ProjectDeleteRequestMethod = "project/delete";
export type ThreadSectionListRequestMethod = "threadSection/list";
export type ThreadSectionCreateRequestMethod = "threadSection/create";
export type ThreadSectionUpdateRequestMethod = "threadSection/update";
export type ThreadSectionDeleteRequestMethod = "threadSection/delete";
export type ThreadSearchRequestMethod = "thread/search";
export type ThreadSearchSortKey = "created_at" | "updated_at" | "recency_at";
export type ThreadSearchStreamRequestMethod = "thread/search/stream";
export type ThreadSearchCancelRequestMethod = "thread/search/cancel";
export type ThreadSearchStreamCancelRequestMethod = "thread/search/stream/cancel";
export type ThreadSearchOccurrencesRequestMethod = "thread/searchOccurrences";
export type ThreadLoadedListRequestMethod = "thread/loaded/list";
export type ThreadReadRequestMethod = "thread/read";
export type ThreadReadStateUpdateRequestMethod = "thread/readState/update";
export type ThreadReadStateOperation =
  ReadThreadReadStateOperation | UnreadThreadReadStateOperation;
export type ReadThreadReadStateOperationType = "read";
export type UnreadThreadReadStateOperationType = "unread";
export type ThreadTurnsListRequestMethod = "thread/turns/list";
export type ThreadMetadataListRequestMethod = "thread/metadata/list";
export type ThreadItemsListRequestMethod = "thread/items/list";
/**
 * Starting position for an item-history page.
 */
export type ThreadItemsListCursor = string | ThreadItemsListAnchor;
/**
 * An exclusive item position within the requested visible turn.
 */
export type ThreadItemsListAnchor = ItemThreadItemsListAnchor;
export type ItemThreadItemsListAnchorType = "item";
export type ThreadItemsReadRequestMethod = "thread/items/read";
export type ThreadImagesReadRequestMethod = "thread/images/read";
export type ThreadGuardianReviewRequestMethod = "thread/guardianReview";
export type GuardianRootEvidenceMessage =
  | {
      role: "user";
      text: string;
    }
  | {
      role: "assistant";
      text: string;
    };
export type ThreadInjectItemsRequestMethod = "thread/inject_items";
export type ThreadPrepareApprovedPlanRequestMethod = "thread/prepareApprovedPlan";
export type SkillsListRequestMethod = "skills/list";
export type SkillsExtraRootsSetRequestMethod = "skills/extraRoots/set";
export type HooksListRequestMethod = "hooks/list";
export type MarketplaceAddRequestMethod = "marketplace/add";
export type MarketplaceRemoveRequestMethod = "marketplace/remove";
export type MarketplaceUpgradeRequestMethod = "marketplace/upgrade";
export type PluginListRequestMethod = "plugin/list";
export type PluginListMarketplaceKind =
  "local" | "vertical" | "workspace-directory" | "shared-with-me" | "created-by-me-remote";
export type PluginSearchRequestMethod = "plugin/search";
export type PluginSearchScope = "global" | "workspace" | "personal";
export type PluginInstalledRequestMethod = "plugin/installed";
export type PluginReconcileRequestMethod = "plugin/reconcile";
export type PluginReadRequestMethod = "plugin/read";
export type PluginSkillReadRequestMethod = "plugin/skill/read";
export type PluginShareSaveRequestMethod = "plugin/share/save";
export type PluginShareDiscoverability = "LISTED" | "UNLISTED" | "PRIVATE";
export type PluginSharePrincipalType = "user" | "group" | "workspace";
export type PluginShareTargetRole = "reader" | "editor";
export type PluginShareUpdateTargetsRequestMethod = "plugin/share/updateTargets";
export type PluginShareUpdateDiscoverability = "UNLISTED" | "PRIVATE" | "LISTED";
export type PluginShareListRequestMethod = "plugin/share/list";
export type PluginShareCheckoutRequestMethod = "plugin/share/checkout";
export type PluginShareDeleteRequestMethod = "plugin/share/delete";
export type AppReadRequestMethod = "app/read";
export type AppListRequestMethod = "app/list";
export type AppInstalledRequestMethod = "app/installed";
export type FsReadFileRequestMethod = "fs/readFile";
export type FsWriteFileRequestMethod = "fs/writeFile";
export type FsCreateDirectoryRequestMethod = "fs/createDirectory";
export type FsCreateUniqueDirectoryRequestMethod = "fs/createUniqueDirectory";
export type FsGetMetadataRequestMethod = "fs/getMetadata";
export type FsReadDirectoryRequestMethod = "fs/readDirectory";
export type FsRemoveRequestMethod = "fs/remove";
export type FsCopyRequestMethod = "fs/copy";
export type FsWatchRequestMethod = "fs/watch";
export type FsUnwatchRequestMethod = "fs/unwatch";
export type SkillsConfigWriteRequestMethod = "skills/config/write";
export type PluginInstallRequestMethod = "plugin/install";
export type PluginUninstallRequestMethod = "plugin/uninstall";
export type TurnStartRequestMethod = "turn/start";
export type AdditionalContextKind = "untrusted" | "application";
/**
 * Requested cyber treatment for an OpenAI model turn. Authorization and model-tier restrictions remain server-owned.
 */
export type CyberAccessProgram = "standard" | "daybreakBlue" | "daybreakRed";
/**
 * How the sender classifies a tool output for display. This grants no authority.
 */
export type FunctionCallOutputKind = "toolResult" | "delegation" | "automation";
export type TurnSettingsUpdateRequestMethod = "turn/settings/update";
export type TurnSteerRequestMethod = "turn/steer";
export type TurnInterruptRequestMethod = "turn/interrupt";
export type ThreadRealtimeStartRequestMethod = "thread/realtime/start";
export type CodexResponseHandoffMode = "thinking" | "commentary" | "bemTags";
export type ConversationTextRole = "user" | "developer" | "assistant";
export type RealtimeOutputModality = "text" | "audio";
/**
 * EXPERIMENTAL - transport used by thread realtime.
 */
export type ThreadRealtimeStartTransport =
  | WebsocketThreadRealtimeStartTransport
  | WebrtcThreadRealtimeStartTransport
  | ExistingCallThreadRealtimeStartTransport;
export type WebsocketThreadRealtimeStartTransportType = "websocket";
export type WebrtcThreadRealtimeStartTransportType = "webrtc";
export type ExistingCallThreadRealtimeStartTransportType = "existingCall";
export type RealtimeConversationVersion = "v1" | "v2" | "v3";
export type ThreadRealtimeAppendAudioRequestMethod = "thread/realtime/appendAudio";
export type ThreadRealtimeAppendTextRequestMethod = "thread/realtime/appendText";
export type ThreadRealtimeAppendSpeechRequestMethod = "thread/realtime/appendSpeech";
export type ThreadRealtimeStopRequestMethod = "thread/realtime/stop";
export type ThreadTimelineListRequestMethod = "thread/timeline/list";
export type ThreadRealtimeListRequestMethod = "thread/realtime/list";
export type ThreadRealtimeOrder = "observedAt" | "position";
export type ThreadRealtimeListVoicesRequestMethod = "thread/realtime/listVoices";
export type ReviewStartRequestMethod = "review/start";
export type ReviewDelivery = "inline";
export type ReviewTarget =
  UncommittedChangesReviewTarget | BaseBranchReviewTarget | CommitReviewTarget | CustomReviewTarget;
export type UncommittedChangesReviewTargetType = "uncommittedChanges";
export type BaseBranchReviewTargetType = "baseBranch";
export type CommitReviewTargetType = "commit";
export type CustomReviewTargetType = "custom";
export type ModelListRequestMethod = "model/list";
export type AccountGatewayOAuthReadRequestMethod = "account/gatewayOAuth/read";
export type AccountGatewayOAuthLoginRequestMethod = "account/gatewayOAuth/login";
/**
 * An explicit service to authorize instead of the selected model provider.
 */
export type GatewayOAuthTarget = ConfigServerGatewayOAuthTarget;
export type AccountGatewayOAuthCancelRequestMethod = "account/gatewayOAuth/cancel";
export type ModelProviderListRequestMethod = "modelProvider/list";
export type ModelProviderConfigWriteRequestMethod = "modelProvider/config/write";
/**
 * Omitted patch fields preserve their values. Explicit null clears a nullable field.
 */
export type ProviderSettingsPatch =
  CustomGatewayProviderSettingsPatch | BedrockProviderSettingsPatch | GcpProviderSettingsPatch;
export type CustomGatewayProviderSettingsPatchType = "customGateway";
export type BedrockProviderId = "amazon-bedrock" | "amazon-bedrock-runtime";
export type BedrockProviderSettingsPatchType = "bedrock";
export type GcpProviderId = "gcp";
export type GcpProviderSettingsPatchType = "gcp";
export type ModelProviderDefaultSetRequestMethod = "modelProvider/default/set";
export type ModelProviderCapabilitiesReadRequestMethod = "modelProvider/capabilities/read";
export type ExperimentalFeatureListRequestMethod = "experimentalFeature/list";
export type PermissionProfileListRequestMethod = "permissionProfile/list";
export type ExperimentalFeatureEnablementSetRequestMethod = "experimentalFeature/enablement/set";
export type RemoteControlEnableRequestMethod = "remoteControl/enable";
export type RemoteControlDisableRequestMethod = "remoteControl/disable";
export type RemoteControlStatusReadRequestMethod = "remoteControl/status/read";
export type RemoteControlPairingStartRequestMethod = "remoteControl/pairing/start";
export type RemoteControlPairingStatusRequestMethod = "remoteControl/pairing/status";
export type RemoteControlClientListRequestMethod = "remoteControl/client/list";
export type RemoteControlClientsListOrder = "asc" | "desc";
export type RemoteControlClientRevokeRequestMethod = "remoteControl/client/revoke";
export type CollaborationModeListRequestMethod = "collaborationMode/list";
export type MockExperimentalMethodRequestMethod = "mock/experimentalMethod";
export type EnvironmentAddRequestMethod = "environment/add";
export type EnvironmentInfoRequestMethod = "environment/info";
export type EnvironmentStatusRequestMethod = "environment/status";
export type McpServerOauthLoginRequestMethod = "mcpServer/oauth/login";
export type McpServerOauthClientRegistration = "auto" | "cimd" | "dcr";
export type ConfigMcpServerReloadRequestMethod = "config/mcpServer/reload";
export type McpServerStatusListRequestMethod = "mcpServerStatus/list";
export type McpServerStatusDetail = "full" | "toolsAndAuthOnly";
export type McpServerResourceReadRequestMethod = "mcpServer/resource/read";
export type McpServerEventStreamStartRequestMethod = "mcpServer/event/stream/start";
export type McpServerEventStreamStopRequestMethod = "mcpServer/event/stream/stop";
export type McpServerToolCallRequestMethod = "mcpServer/tool/call";
export type WindowsSandboxSetupStartRequestMethod = "windowsSandbox/setupStart";
export type WindowsSandboxSetupMode = "elevated" | "unelevated";
export type WindowsSandboxReadinessRequestMethod = "windowsSandbox/readiness";
export type AccountLoginStartRequestMethod = "account/login/start";
export type LoginAccountParams =
  | ApiKeyLoginAccountParams
  | ChatgptLoginAccountParams
  | ChatgptDeviceCodeLoginAccountParams
  | ChatgptAuthTokensLoginAccountParams
  | AmazonBedrockLoginAccountParams
  | AmazonBedrockAccessKeysLoginAccountParams;
export type ApiKeyLoginAccountParamsType = "apiKey";
export type LoginAppBrand = "codex" | "chatgpt";
export type ChatgptLoginAccountParamsType = "chatgpt";
export type ChatgptDeviceCodeLoginAccountParamsType = "chatgptDeviceCode";
export type ChatgptAuthTokensLoginAccountParamsType = "chatgptAuthTokens";
export type AmazonBedrockLoginAccountParamsType = "amazonBedrock";
export type AmazonBedrockAccessKeysLoginAccountParamsType = "amazonBedrockAccessKeys";
export type AccountBedrockDiscoverRequestMethod = "account/bedrock/discover";
export type AccountBedrockSetupRequestMethod = "account/bedrock/setup";
export type BedrockSetupParams = ProfileBedrockSetupParams | EnvironmentBedrockSetupParams;
export type ProfileBedrockSetupParamsType = "profile";
export type EnvironmentBedrockSetupParamsType = "environment";
export type AccountGcpSetupRequestMethod = "account/gcp/setup";
export type AccountBedrockCheckGovCloudRequirementsRequestMethod =
  "account/bedrock/checkGovCloudRequirements";
export type AccountLoginCancelRequestMethod = "account/login/cancel";
export type AccountSessionAddRequestMethod = "accountSession/add";
export type AccountSessionListRequestMethod = "accountSession/list";
export type AccountSessionSwitchRequestMethod = "accountSession/switch";
export type AccountLogoutRequestMethod = "account/logout";
export type AccountSecuritySetupReadRequestMethod = "account/securitySetup/read";
export type AccountRateLimitsReadRequestMethod = "account/rateLimits/read";
export type AccountRateLimitResetCreditConsumeRequestMethod =
  "account/rateLimitResetCredit/consume";
export type AccountUsageReadRequestMethod = "account/usage/read";
export type AccountVoiceSettingsReadRequestMethod = "account/voiceSettings/read";
export type AccountVoiceSettingsWriteRequestMethod = "account/voiceSettings/write";
export type AccountWorkspaceMessagesReadRequestMethod = "account/workspaceMessages/read";
export type AccountOrganizationMessagesDismissRequestMethod =
  "account/organizationMessages/dismiss";
export type AccountSendAddCreditsNudgeEmailRequestMethod = "account/sendAddCreditsNudgeEmail";
export type AddCreditsNudgeCreditType = "credits" | "usage_limit";
export type FeedbackUploadRequestMethod = "feedback/upload";
export type FeedbackSaveRequestMethod = "feedback/save";
export type CommandExecRequestMethod = "command/exec";
export type CommandExecWriteRequestMethod = "command/exec/write";
export type CommandExecTerminateRequestMethod = "command/exec/terminate";
export type CommandExecResizeRequestMethod = "command/exec/resize";
export type ProcessSpawnRequestMethod = "process/spawn";
export type ProcessWriteStdinRequestMethod = "process/writeStdin";
export type ProcessKillRequestMethod = "process/kill";
export type ProcessResizePtyRequestMethod = "process/resizePty";
export type ConfigReadRequestMethod = "config/read";
export type ExternalAgentConfigDetectRequestMethod = "externalAgentConfig/detect";
export type ExternalAgentConfigImportRequestMethod = "externalAgentConfig/import";
export type ExternalAgentConfigMigrationItemType =
  | "AGENTS_MD"
  | "CONFIG"
  | "SKILLS"
  | "PLUGINS"
  | "MCP_SERVER_CONFIG"
  | "SUBAGENTS"
  | "HOOKS"
  | "COMMANDS"
  | "MEMORY"
  | "SESSIONS";
export type ExternalAgentConfigImportRecordHistoryRequestMethod =
  "externalAgentConfig/import/recordHistory";
export type ExternalAgentConfigImportReadHistoriesRequestMethod =
  "externalAgentConfig/import/readHistories";
export type ConfigValueWriteRequestMethod = "config/value/write";
export type MergeStrategy = "replace" | "upsert";
export type ConfigBatchWriteRequestMethod = "config/batchWrite";
export type ConfigRequirementsReadRequestMethod = "configRequirements/read";
export type AccountReadRequestMethod = "account/read";
export type FuzzyFileSearchRequestMethod = "fuzzyFileSearch";
export type FuzzyFileSearchSessionStartRequestMethod = "fuzzyFileSearch/sessionStart";
export type FuzzyFileSearchSessionUpdateRequestMethod = "fuzzyFileSearch/sessionUpdate";
export type FuzzyFileSearchSessionStopRequestMethod = "fuzzyFileSearch/sessionStop";

export interface InitializeRequest {
  id: RequestId;
  method: InitializeRequestMethod;
  params: InitializeParams;
  [k: string]: unknown | undefined;
}
export interface InitializeParams {
  capabilities?: InitializeCapabilities | null;
  clientInfo: ClientInfo;
  [k: string]: unknown | undefined;
}
/**
 * Client-declared capabilities negotiated during initialize.
 */
export interface InitializeCapabilities {
  /**
   * Opt into receiving experimental API methods and fields.
   */
  experimentalApi?: boolean;
  /**
   * Use explicit gateway OAuth login instead of automatic browser authorization. Applies to this app-server's gateway runtime; later connections cannot undo it.
   */
  explicitGatewayOauth?: boolean;
  /**
   * MCP extension settings declared by the app-server client.
   */
  extensions?: {
    [k: string]: unknown | undefined;
  } | null;
  /**
   * Legacy opt-in for the `openai/form` MCP extension.
   *
   * New clients should declare `openai/form` in [`Self::extensions`].
   */
  mcpServerOpenaiFormElicitation?: boolean;
  /**
   * Exact notification method names that should be suppressed for this connection (for example `thread/started`).
   */
  optOutNotificationMethods?: string[] | null;
  /**
   * Opt into `attestation/generate` requests for upstream `x-oai-attestation`.
   */
  requestAttestation?: boolean;
  /**
   * Present `humanCommand` approvals to a person and return only a one-time decision. Requires `experimentalApi`. Pending requests can be replayed to compatible clients.
   */
  requiredHumanApproval?: boolean;
  [k: string]: unknown | undefined;
}
export interface ClientInfo {
  name: string;
  title?: string | null;
  version: string;
  [k: string]: unknown | undefined;
}
/**
 * Read content-free, process-local diagnostics.
 */
export interface ServerDiagnosticsRequest {
  id: RequestId;
  method: ServerDiagnosticsRequestMethod;
  params: ServerDiagnosticsParams;
  [k: string]: unknown | undefined;
}
export interface ServerDiagnosticsParams {
  [k: string]: unknown | undefined;
}
export interface UserVerificationStatusRequest {
  id: RequestId;
  method: UserVerificationStatusRequestMethod;
  params: UserVerificationStatusParams;
  [k: string]: unknown | undefined;
}
export interface UserVerificationStatusParams {}
export interface UserVerificationEnrollRequest {
  id: RequestId;
  method: UserVerificationEnrollRequestMethod;
  params: UserVerificationEnrollParams;
  [k: string]: unknown | undefined;
}
export interface UserVerificationEnrollParams {}
export interface UserVerificationDeleteRequest {
  id: RequestId;
  method: UserVerificationDeleteRequestMethod;
  params: UserVerificationDeleteParams;
  [k: string]: unknown | undefined;
}
export interface UserVerificationDeleteParams {}
export interface UserVerificationVerifyRequest {
  id: RequestId;
  method: UserVerificationVerifyRequestMethod;
  params: UserVerificationVerifyParams;
  [k: string]: unknown | undefined;
}
/**
 * Local signing primitive, independent of any pending elicitation.
 */
export interface UserVerificationVerifyParams {
  /**
   * Unpadded base64url encoding of 1–4096 challenge bytes.
   */
  challenge: string;
  /**
   * Additional display context; at most 4096 UTF-8 bytes.
   */
  description: string;
  /**
   * Display context already approved by the UI; 1–256 UTF-8 bytes.
   */
  title: string;
}
export interface UserVerificationCancelRequest {
  id: RequestId;
  method: UserVerificationCancelRequestMethod;
  params: UserVerificationCancelParams;
  [k: string]: unknown | undefined;
}
/**
 * Cancels a native verification RPC issued on this connection, not an elicitation. Use a fresh request ID for each operation and a distinct ID for this cancellation RPC.
 */
export interface UserVerificationCancelParams {
  requestId: RequestId;
}
/**
 * NEW APIs
 */
export interface ThreadStartRequest {
  id: RequestId;
  method: ThreadStartRequestMethod;
  params: ThreadStartParams;
  [k: string]: unknown | undefined;
}
export interface ThreadStartParams {
  /**
   * Allow a provider with an authoritative static model catalog to replace an unavailable requested model with its default.
   */
  allowProviderModelFallback?: boolean;
  approvalPolicy?: AskForApproval | null;
  /**
   * Override where approval requests are routed for review on this thread and subsequent turns.
   */
  approvalsReviewer?: ApprovalsReviewer | null;
  baseInstructions?: string | null;
  config?: {
    [k: string]: unknown | undefined;
  } | null;
  cwd?: string | null;
  /**
   * Initial Daybreak choice for this persistent thread. Omitted or null leaves it unset. This does not select a turn's `cyberAccessProgram` or grant access. Not supported for ephemeral threads.
   */
  daybreakEnabled?: boolean | null;
  /**
   * Ignored for compatibility with older clients. The configured propagation setting applies.
   */
  daybreakProgramPropagationEnrolled?: boolean | null;
  developerInstructions?: string | null;
  dynamicTools?: DynamicToolSpec[] | null;
  /**
   * Optional sticky environments for this thread.
   *
   * Omitted selects the default environment when environment access is enabled. Empty disables environment access for turns that do not provide a turn override. Only a sole selection is the default.
   */
  environments?: TurnEnvironmentParams[] | null;
  ephemeral?: boolean | null;
  /**
   * If true, opt into emitting raw Responses API items on the event stream. This is for internal use only (e.g. Codex Cloud).
   */
  experimentalRawEvents?: boolean;
  /**
   * Persisted thread history contract to use for this new thread.
   */
  historyMode?: ThreadHistoryMode | null;
  /**
   * Start a fresh ephemeral thread without inherited instructions, MCP or built-in tools.
   */
  isolatedDynamicTools?: boolean;
  /**
   * Test-only experimental field used to validate experimental gating and schema filtering behavior in a stable way.
   */
  mockExperimentalField?: string | null;
  model?: string | null;
  modelProvider?: string | null;
  /**
   * @deprecated Ignored. Use Ultra reasoning effort for proactive multi-agent behavior.
   */
  multiAgentMode?: MultiAgentMode | null;
  /**
   * Named profile id for this thread. Cannot be combined with `sandbox`.
   */
  permissions?: string | null;
  /**
   * @deprecated `friendly` and `pragmatic` no longer select a style.
   */
  personality?: Personality | null;
  /**
   * Optional project identity for this new thread. Durable threads persist the assignment; ephemeral threads expose it only in live responses.
   */
  projectId?: string | null;
  /**
   * Replace the thread's runtime workspace roots. Paths must be absolute.
   */
  runtimeWorkspaceRoots?: AbsolutePathBuf[] | null;
  sandbox?: SandboxMode | null;
  /**
   * Capability roots selected for this thread by the hosting platform.
   */
  selectedCapabilityRoots?: SelectedCapabilityRoot[] | null;
  serviceName?: string | null;
  serviceTier?: string | null;
  sessionStartSource?: ThreadStartSource | null;
  /**
   * Optional client-supplied analytics source classification for this thread.
   */
  threadSource?: ThreadSource | null;
  /**
   * Select MCP with true or native web search with false. If Apps is unavailable or managed settings require standalone search, Core uses native routing, including its existing hosted fallback. Omit to use existing routing.
   */
  useSearchMcp?: boolean | null;
  [k: string]: unknown | undefined;
}
export interface GranularAskForApproval {
  granular: {
    mcp_elicitations: boolean;
    request_permissions?: boolean;
    rules: boolean;
    sandbox_approval: boolean;
    skill_approval?: boolean;
    [k: string]: unknown | undefined;
  };
}
export interface FunctionDynamicToolSpec {
  deferLoading?: boolean;
  description: string;
  inputSchema: unknown;
  name: string;
  /**
   * JSON Schema for the `structuredContent` payload. Supply this for tools that return `structuredContent` on success and `errorMessage` on failure in Code Mode.
   */
  outputSchema?: {
    [k: string]: unknown | undefined;
  };
  type: FunctionDynamicToolSpecType;
  [k: string]: unknown | undefined;
}
export interface NamespaceDynamicToolSpec {
  description: string;
  name: string;
  tools: DynamicToolNamespaceTool[];
  type: NamespaceDynamicToolSpecType;
  [k: string]: unknown | undefined;
}
export interface FunctionDynamicToolNamespaceTool {
  deferLoading?: boolean;
  description: string;
  inputSchema: unknown;
  name: string;
  /**
   * JSON Schema for the `structuredContent` payload. Supply this for tools that return `structuredContent` on success and `errorMessage` on failure in Code Mode.
   */
  outputSchema?: {
    [k: string]: unknown | undefined;
  };
  type: FunctionDynamicToolNamespaceToolType;
  [k: string]: unknown | undefined;
}
export interface TurnEnvironmentParams {
  cwd: LegacyAppPathString;
  environmentId: string;
  /**
   * Environment-native runtime workspace roots. Omitted defaults to `cwd`.
   */
  runtimeWorkspaceRoots?: LegacyAppPathString[] | null;
  [k: string]: unknown | undefined;
}
export interface CustomMultiAgentMode {
  custom: string;
}
/**
 * A user-selected root that can expose one or more runtime capabilities.
 */
export interface SelectedCapabilityRoot {
  /**
   * Stable identifier supplied by the capability selection platform.
   */
  id: string;
  /**
   * Where the selected root can be resolved.
   */
  location: CapabilityRootLocation;
  [k: string]: unknown | undefined;
}
/**
 * A path owned by an execution environment.
 */
export interface EnvironmentCapabilityRootLocation {
  environmentId: string;
  /**
   * Absolute path for the root in the selected environment.
   */
  path: string;
  type: EnvironmentCapabilityRootLocationType;
  [k: string]: unknown | undefined;
}
export interface ThreadResumeRequest {
  id: RequestId;
  method: ThreadResumeRequestMethod;
  params: ThreadResumeParams;
  [k: string]: unknown | undefined;
}
/**
 * There are three ways to resume a thread: 1. By thread_id: load the thread from disk by thread_id and resume it. 2. By history: instantiate the thread from memory and resume it. 3. By path: load the thread from disk by path and resume it.
 *
 * For non-running threads, the precedence is: history > non-empty path > thread_id. If using history or a non-empty path for a non-running thread, the thread_id param will be ignored.
 *
 * If thread_id identifies a running thread, app-server rejoins that thread and treats a non-empty path as a consistency check against the active rollout path. Empty string path values are treated as absent.
 *
 * Prefer using thread_id whenever possible.
 */
export interface ThreadResumeParams {
  approvalPolicy?: AskForApproval | null;
  /**
   * Override where approval requests are routed for review on this thread and subsequent turns.
   */
  approvalsReviewer?: ApprovalsReviewer | null;
  baseInstructions?: string | null;
  config?: {
    [k: string]: unknown | undefined;
  } | null;
  cwd?: string | null;
  developerInstructions?: string | null;
  /**
   * When true, return only thread metadata and live-resume state without populating `thread.turns`. This is useful when the client plans to call `thread/turns/list` immediately after resuming. Full-history hydration is deprecated for paginated threads; use this with `thread/turns/list` and `thread/items/list` instead.
   */
  excludeTurns?: boolean;
  /**
   * [UNSTABLE] FOR CODEX CLOUD - DO NOT USE. If specified, the thread will be resumed with the provided history instead of loaded from disk.
   */
  history?: ResponseItem[] | null;
  /**
   * When present, include a `thread/turns/list` page in the resume response so clients can bootstrap recent turns without a second request.
   */
  initialTurnsPage?: ThreadResumeInitialTurnsPageParams | null;
  /**
   * Configuration overrides for the resumed thread, if any.
   */
  model?: string | null;
  modelProvider?: string | null;
  /**
   * [UNSTABLE] Specify the rollout path to resume from. If specified for a non-running thread, the thread_id param will be ignored. If thread_id identifies a running thread, the path must match the active rollout path.
   */
  path?: string | null;
  /**
   * Named profile id for the resumed thread. Cannot be combined with `sandbox`.
   */
  permissions?: string | null;
  /**
   * @deprecated `friendly` and `pragmatic` no longer select a style. Changing this does not rewrite the thread's existing instructions.
   */
  personality?: Personality | null;
  /**
   * Replace the thread's runtime workspace roots. Paths must be absolute.
   */
  runtimeWorkspaceRoots?: AbsolutePathBuf[] | null;
  sandbox?: SandboxMode | null;
  serviceTier?: string | null;
  threadId: string;
  /**
   * Select MCP with true or native web search with false. If Apps is unavailable or managed settings require standalone search, Core uses native routing, including its existing hosted fallback. Omit to use existing routing.
   */
  useSearchMcp?: boolean | null;
  [k: string]: unknown | undefined;
}
export interface AdditionalToolsResponseItem {
  id?: string | null;
  role: string;
  tools: unknown[];
  type: AdditionalToolsResponseItemType;
  [k: string]: unknown | undefined;
}
export interface MessageResponseItem {
  content: ContentItem[];
  encrypted_content?: string | null;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  phase?: MessagePhase | null;
  role: string;
  status?: string | null;
  type: MessageResponseItemType;
  [k: string]: unknown | undefined;
}
export interface InputTextContentItem {
  text: string;
  type: InputTextContentItemType;
  [k: string]: unknown | undefined;
}
export interface ImageUrlContentItem {
  image_url: string;
  [k: string]: unknown | undefined;
}
export interface FileIdContentItem {
  file_id: string;
  [k: string]: unknown | undefined;
}
export interface AudioUrlContentItem {
  audio_url: string;
  [k: string]: unknown | undefined;
}
export interface FileIdContentItem1 {
  file_id: string;
  [k: string]: unknown | undefined;
}
export interface OutputTextContentItem {
  annotations?: unknown[] | null;
  logprobs?: unknown[] | null;
  text: string;
  type: OutputTextContentItemType;
  [k: string]: unknown | undefined;
}
/**
 * Internal Responses API passthrough metadata copied into underlying chat messages.
 *
 * Responses API strongly types this payload. Do not modify it without first getting API approval and making the corresponding Responses API change.
 */
export interface InternalChatMessageMetadataPassthrough {
  turn_id?: string | null;
  [k: string]: unknown | undefined;
}
export interface AgentMessageResponseItem {
  author: string;
  content: AgentMessageInputContent[];
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  recipient: string;
  type: AgentMessageResponseItemType;
  [k: string]: unknown | undefined;
}
export interface InputTextAgentMessageInputContent {
  text: string;
  type: InputTextAgentMessageInputContentType;
  [k: string]: unknown | undefined;
}
export interface EncryptedContentAgentMessageInputContent {
  encrypted_content: string;
  type: EncryptedContentAgentMessageInputContentType;
  [k: string]: unknown | undefined;
}
export interface ReasoningResponseItem {
  content?: ReasoningItemContent[] | null;
  encrypted_content?: string | null;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  summary: ReasoningItemReasoningSummary[];
  type: ReasoningResponseItemType;
  [k: string]: unknown | undefined;
}
export interface ReasoningTextReasoningItemContent {
  text: string;
  type: ReasoningTextReasoningItemContentType;
  [k: string]: unknown | undefined;
}
export interface TextReasoningItemContent {
  text: string;
  type: TextReasoningItemContentType;
  [k: string]: unknown | undefined;
}
export interface SummaryTextReasoningItemReasoningSummary {
  text: string;
  type: SummaryTextReasoningItemReasoningSummaryType;
  [k: string]: unknown | undefined;
}
export interface LocalShellCallResponseItem {
  action: LocalShellAction;
  /**
   * Set when using the Responses API.
   */
  call_id?: string | null;
  encrypted_content?: string | null;
  /**
   * Legacy id field retained for compatibility with older payloads.
   */
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  status: LocalShellStatus;
  type: LocalShellCallResponseItemType;
  [k: string]: unknown | undefined;
}
export interface ExecLocalShellAction {
  command: string[];
  env?: {
    [k: string]: string | undefined;
  } | null;
  timeout_ms?: number | null;
  type: ExecLocalShellActionType;
  user?: string | null;
  working_directory?: string | null;
  [k: string]: unknown | undefined;
}
export interface FunctionCallResponseItem {
  arguments: string;
  call_id: string;
  encrypted_content?: string | null;
  encrypted_function_args?: string[] | null;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  name: string;
  namespace?: string | null;
  status?: string | null;
  type: FunctionCallResponseItemType;
  [k: string]: unknown | undefined;
}
export interface ToolSearchCallResponseItem {
  arguments: unknown;
  call_id?: string | null;
  encrypted_content?: string | null;
  execution: string;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  status?: string | null;
  type: ToolSearchCallResponseItemType;
  [k: string]: unknown | undefined;
}
export interface FunctionCallOutputResponseItem {
  call_id?: string | null;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  name?: string | null;
  namespace?: string | null;
  output: FunctionCallOutputBody;
  type: FunctionCallOutputResponseItemType;
  [k: string]: unknown | undefined;
}
export interface InputTextFunctionCallOutputContentItem {
  text: string;
  type: InputTextFunctionCallOutputContentItemType;
  [k: string]: unknown | undefined;
}
export interface ImageUrlFunctionCallOutputContentItem {
  image_url: string;
  [k: string]: unknown | undefined;
}
export interface FileIdFunctionCallOutputContentItem {
  file_id: string;
  [k: string]: unknown | undefined;
}
export interface AudioUrlFunctionCallOutputContentItem {
  audio_url: string;
  [k: string]: unknown | undefined;
}
export interface FileIdFunctionCallOutputContentItem1 {
  file_id: string;
  [k: string]: unknown | undefined;
}
export interface EncryptedContentFunctionCallOutputContentItem {
  encrypted_content: string;
  type: EncryptedContentFunctionCallOutputContentItemType;
  [k: string]: unknown | undefined;
}
export interface CustomToolCallResponseItem {
  call_id: string;
  encrypted_content?: string | null;
  id?: string | null;
  input: string;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  name: string;
  namespace?: string | null;
  status?: string | null;
  type: CustomToolCallResponseItemType;
  [k: string]: unknown | undefined;
}
export interface CustomToolCallOutputResponseItem {
  call_id: string;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  name?: string | null;
  output: FunctionCallOutputBody;
  type: CustomToolCallOutputResponseItemType;
  [k: string]: unknown | undefined;
}
export interface ToolSearchOutputResponseItem {
  call_id?: string | null;
  execution: string;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  status: string;
  tools: unknown[];
  type: ToolSearchOutputResponseItemType;
  [k: string]: unknown | undefined;
}
export interface WebSearchCallResponseItem {
  action?: ResponsesApiWebSearchAction | null;
  encrypted_content?: string | null;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  status?: string | null;
  type: WebSearchCallResponseItemType;
  [k: string]: unknown | undefined;
}
export interface SearchResponsesApiWebSearchAction {
  queries?: string[] | null;
  query?: string | null;
  type: SearchResponsesApiWebSearchActionType;
  [k: string]: unknown | undefined;
}
export interface OpenPageResponsesApiWebSearchAction {
  type: OpenPageResponsesApiWebSearchActionType;
  url?: string | null;
  [k: string]: unknown | undefined;
}
export interface FindInPageResponsesApiWebSearchAction {
  pattern?: string | null;
  type: FindInPageResponsesApiWebSearchActionType;
  url?: string | null;
  [k: string]: unknown | undefined;
}
export interface OtherResponsesApiWebSearchAction {
  type: OtherResponsesApiWebSearchActionType;
  [k: string]: unknown | undefined;
}
export interface ImageGenerationCallResponseItem {
  encrypted_content?: string | null;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  result: string;
  revised_prompt?: string | null;
  status: string;
  type: ImageGenerationCallResponseItemType;
  [k: string]: unknown | undefined;
}
export interface CompactionResponseItem {
  encrypted_content: string;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  type: CompactionResponseItemType;
  [k: string]: unknown | undefined;
}
/**
 * A durable input control interpreted by the backend at its position in history.
 */
export interface ConfigurationUpdateResponseItem {
  reasoning: ConfigurationReasoning;
  type: ConfigurationUpdateResponseItemType;
  [k: string]: unknown | undefined;
}
/**
 * Reasoning settings interpreted by the backend for the routed model.
 */
export interface ConfigurationReasoning {
  effort: ReasoningEffort;
  [k: string]: unknown | undefined;
}
export interface CompactionTriggerResponseItem {
  type: CompactionTriggerResponseItemType;
  [k: string]: unknown | undefined;
}
export interface ContextCompactionResponseItem {
  encrypted_content?: string | null;
  id?: string | null;
  internal_chat_message_metadata_passthrough?: InternalChatMessageMetadataPassthrough | null;
  type: ContextCompactionResponseItemType;
  [k: string]: unknown | undefined;
}
export interface OtherResponseItem {
  type: OtherResponseItemType;
  [k: string]: unknown | undefined;
}
export interface ThreadResumeInitialTurnsPageParams {
  /**
   * How much item detail to include for each returned turn; defaults to summary.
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
  [k: string]: unknown | undefined;
}
export interface ThreadForkRequest {
  id: RequestId;
  method: ThreadForkRequestMethod;
  params: ThreadForkParams;
  [k: string]: unknown | undefined;
}
/**
 * There are two ways to fork a thread: 1. By thread_id: load the thread from disk by thread_id and fork it into a new thread. 2. By path: load the thread from disk by path and fork it into a new thread.
 *
 * If using a non-empty path, the thread_id param will be ignored. Empty string path values are treated as absent.
 *
 * Prefer using thread_id whenever possible.
 */
export interface ThreadForkParams {
  approvalPolicy?: AskForApproval | null;
  /**
   * Override where approval requests are routed for review on this thread and subsequent turns.
   */
  approvalsReviewer?: ApprovalsReviewer | null;
  /**
   * Persist the fork as an attached thread of its resolved source, hidden from ordinary lists. The source cannot be deleted while attached threads exist. Requires a paginated source and local storage; incompatible with ephemeral and deferGoalContinuation. Omitted or false creates an ordinary fork.
   */
  attachToSource?: boolean;
  baseInstructions?: string | null;
  /**
   * Optional turn id to fork before, excluding that turn and all later turns. Cannot be combined with `last_turn_id`.
   */
  beforeTurnId?: string | null;
  config?: {
    [k: string]: unknown | undefined;
  } | null;
  cwd?: string | null;
  /**
   * When true, carry the source thread's current goal into the fork without starting its initial automatic continuation. The next explicit turn owns the goal lifecycle, and normal automatic continuation resumes after it.
   */
  deferGoalContinuation?: boolean;
  developerInstructions?: string | null;
  ephemeral?: boolean;
  /**
   * When true, return only thread metadata and live fork state without populating `thread.turns`. This is useful when the client plans to call `thread/turns/list` immediately after forking. Full-history hydration is deprecated for paginated threads; use this with `thread/turns/list` and `thread/items/list` instead.
   */
  excludeTurns?: boolean;
  /**
   * Disable MCP servers in prediction mode when the inherited window uses incremental tools on Responses Lite. Requires `experimentalPredictionMode: true`.
   */
  experimentalDisablePredictionMcp?: boolean;
  /**
   * Start from the loaded parent's effective config, tools, environments, and persisted history to maximize prompt-cache reuse. Requires a loaded, persisted parent and `ephemeral: true`. Enables `features.reasoning_effort_override` on the fork. Only `config.thread_unload_delay_secs` may override the inherited config. Cannot be combined with `path`, `lastTurnId`, or `beforeTurnId`.
   */
  experimentalPredictionMode?: boolean;
  /**
   * Optional last turn id to fork through, inclusive.
   *
   * When specified, turns after `last_turn_id` are omitted from the fork. The referenced turn cannot be in progress.
   */
  lastTurnId?: string | null;
  /**
   * Configuration overrides for the forked thread, if any.
   */
  model?: string | null;
  modelProvider?: string | null;
  /**
   * [UNSTABLE] Specify the rollout path to fork from. If specified, the thread_id param will be ignored.
   */
  path?: string | null;
  /**
   * Named profile id for the forked thread. Cannot be combined with `sandbox`.
   */
  permissions?: string | null;
  /**
   * Replace the thread's runtime workspace roots. Paths must be absolute.
   */
  runtimeWorkspaceRoots?: AbsolutePathBuf[] | null;
  sandbox?: SandboxMode | null;
  serviceTier?: string | null;
  threadId: string;
  /**
   * Optional client-supplied analytics source classification for this forked thread.
   */
  threadSource?: ThreadSource | null;
  /**
   * Select MCP with true or native web search with false. If Apps is unavailable or managed settings require standalone search, Core uses native routing, including its existing hosted fallback. Omit to use existing routing.
   */
  useSearchMcp?: boolean | null;
  [k: string]: unknown | undefined;
}
export interface ThreadSampleRequest {
  id: RequestId;
  method: ThreadSampleRequestMethod;
  params: ThreadSampleParams;
  [k: string]: unknown | undefined;
}
export interface ThreadSampleParams {
  /**
   * Allow sampling the latest turn before it finishes.
   */
  allowInProgressTurn?: boolean;
  /**
   * Disable MCP servers when the inherited window uses incremental tools on Responses Lite.
   */
  disableMcp?: boolean;
  /**
   * Applied only when the provider and model support cache-preserving reasoning-effort updates.
   */
  effort?: ReasoningEffort | null;
  /**
   * The loaded source's latest turn, which must be finished (completed, failed, or interrupted) unless `allowInProgressTurn` is true.
   */
  expectedTurnId: string;
  /**
   * Override upstream interruption on cancellation for this sample; otherwise inherit the parent.
   */
  interruptOnCancel?: boolean | null;
  /**
   * Override the model for this sample. Omit or pass `null` to inherit the source thread's model.
   */
  model?: string | null;
  prompt: string;
  /**
   * Optional metadata to enrich Codex's ResponsesAPI turn metadata.
   */
  responsesapiClientMetadata?: {
    [k: string]: string | undefined;
  } | null;
  /**
   * Send provisional assistant text via `thread/sample/textDelta` before the RPC completes.
   */
  stream?: boolean;
  threadId: string;
  threadSource?: ThreadSource | null;
  turnTrigger?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadSampleCancelRequest {
  id: RequestId;
  method: ThreadSampleCancelRequestMethod;
  params: ThreadSampleCancelParams;
  [k: string]: unknown | undefined;
}
export interface ThreadSampleCancelParams {
  requestId: RequestId;
}
export interface ThreadArchiveRequest {
  id: RequestId;
  method: ThreadArchiveRequestMethod;
  params: ThreadArchiveParams;
  [k: string]: unknown | undefined;
}
export interface ThreadArchiveParams {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadDeleteRequest {
  id: RequestId;
  method: ThreadDeleteRequestMethod;
  params: ThreadDeleteParams;
  [k: string]: unknown | undefined;
}
export interface ThreadDeleteParams {
  /**
   * Verified saved TUI side chats to include in the same deletion.
   */
  savedSideChatIds?: string[] | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadUnsubscribeRequest {
  id: RequestId;
  method: ThreadUnsubscribeRequestMethod;
  params: ThreadUnsubscribeParams;
  [k: string]: unknown | undefined;
}
export interface ThreadUnsubscribeParams {
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * Increment the thread-local out-of-band elicitation counter.
 *
 * This is used by external helpers to pause timeout accounting while a user approval or other elicitation is pending outside the app-server request flow.
 */
export interface ThreadIncrementElicitationRequest {
  id: RequestId;
  method: ThreadIncrementElicitationRequestMethod;
  params: ThreadIncrementElicitationParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for `thread/increment_elicitation`.
 */
export interface ThreadIncrementElicitationParams {
  /**
   * Thread whose out-of-band elicitation counter should be incremented.
   */
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * Decrement the thread-local out-of-band elicitation counter.
 *
 * When the count reaches zero, timeout accounting resumes for the thread.
 */
export interface ThreadDecrementElicitationRequest {
  id: RequestId;
  method: ThreadDecrementElicitationRequestMethod;
  params: ThreadDecrementElicitationParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for `thread/decrement_elicitation`.
 */
export interface ThreadDecrementElicitationParams {
  /**
   * Thread whose out-of-band elicitation counter should be decremented.
   */
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadNameSetRequest {
  id: RequestId;
  method: ThreadNameSetRequestMethod;
  params: ThreadSetNameParams;
  [k: string]: unknown | undefined;
}
export interface ThreadSetNameParams {
  name: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadPredictionRequestRequest {
  id: RequestId;
  method: ThreadPredictionRequestRequestMethod;
  params: ThreadPredictionRequestParams;
  [k: string]: unknown | undefined;
}
export interface ThreadPredictionRequestParams {
  sourceTurnId: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalSetRequest {
  id: RequestId;
  method: ThreadGoalSetRequestMethod;
  params: ThreadGoalSetParams;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalSetParams {
  objective?: string | null;
  /**
   * Missing provenance does not supply user authorization.
   */
  origin?: ThreadGoalMutationOrigin | null;
  status?: ThreadGoalStatus | null;
  threadId: string;
  tokenBudget?: number | null;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalGetRequest {
  id: RequestId;
  method: ThreadGoalGetRequestMethod;
  params: ThreadGoalGetParams;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalGetParams {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalClearRequest {
  id: RequestId;
  method: ThreadGoalClearRequestMethod;
  params: ThreadGoalClearParams;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalClearParams {
  /**
   * Missing provenance does not supply user authorization.
   */
  origin?: ThreadGoalMutationOrigin | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueAddRequest {
  id: RequestId;
  method: ThreadQueueAddRequestMethod;
  params: ThreadQueueAddParams;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueAddParams {
  clientUserMessageId: string;
  input: UserInput[];
  /**
   * ResponsesAPI metadata captured from the client submitting this input.
   */
  responsesapiClientMetadata?: {
    [k: string]: string | undefined;
  } | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface TextUserInput {
  text: string;
  /**
   * UI-defined spans within `text` used to render or persist special elements.
   */
  text_elements?: TextElement[];
  type: TextUserInputType;
  [k: string]: unknown | undefined;
}
export interface TextElement {
  /**
   * Byte range in the parent `text` buffer that this element occupies.
   */
  byteRange: ByteRange;
  /**
   * Optional human-readable placeholder for the element, displayed in the UI.
   */
  placeholder?: string | null;
  [k: string]: unknown | undefined;
}
export interface ByteRange {
  end: number;
  start: number;
  [k: string]: unknown | undefined;
}
export interface UrlUserInput {
  url: string;
  [k: string]: unknown | undefined;
}
export interface FileIdUserInput {
  fileId: string;
  [k: string]: unknown | undefined;
}
export interface LocalImageUserInput {
  detail?: ImageDetail | null;
  path: string;
  type: LocalImageUserInputType;
  [k: string]: unknown | undefined;
}
export interface UrlUserInput1 {
  url: string;
  [k: string]: unknown | undefined;
}
export interface FileIdUserInput1 {
  fileId: string;
  [k: string]: unknown | undefined;
}
export interface LocalAudioUserInput {
  path: string;
  type: LocalAudioUserInputType;
  [k: string]: unknown | undefined;
}
export interface SkillUserInput {
  name: string;
  path: string;
  type: SkillUserInputType;
  [k: string]: unknown | undefined;
}
export interface MentionUserInput {
  name: string;
  path: string;
  type: MentionUserInputType;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueListRequest {
  id: RequestId;
  method: ThreadQueueListRequestMethod;
  params: ThreadQueueListParams;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueListParams {
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Optional page size; defaults to the standard thread-list page size.
   */
  limit?: number | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueUpdateRequest {
  id: RequestId;
  method: ThreadQueueUpdateRequestMethod;
  params: ThreadQueueUpdateParams;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueUpdateParams {
  input: UserInput[];
  queuedSubmissionId: string;
  /**
   * Non-empty metadata replaces the input's metadata; omission or an empty map preserves it.
   */
  responsesapiClientMetadata?: {
    [k: string]: string | undefined;
  } | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueDeleteRequest {
  id: RequestId;
  method: ThreadQueueDeleteRequestMethod;
  params: ThreadQueueDeleteParams;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueDeleteParams {
  queuedSubmissionId: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueReorderRequest {
  id: RequestId;
  method: ThreadQueueReorderRequestMethod;
  params: ThreadQueueReorderParams;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueReorderParams {
  queuedSubmissionIds: string[];
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueStartRequest {
  id: RequestId;
  method: ThreadQueueStartRequestMethod;
  params: ThreadQueueStartParams;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueStartParams {
  queuedSubmissionId?: string | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadMetadataUpdateRequest {
  id: RequestId;
  method: ThreadMetadataUpdateRequestMethod;
  params: ThreadMetadataUpdateParams;
  [k: string]: unknown | undefined;
}
export interface ThreadMetadataUpdateParams {
  /**
   * Save the client's Daybreak choice for this persistent thread. Omitted or null leaves it unchanged. This does not select a turn's `cyberAccessProgram` or grant access.
   */
  daybreakEnabled?: boolean | null;
  /**
   * Patch the stored Git metadata for this thread. Omit a field to leave it unchanged, set it to `null` to clear it, or provide a string to replace the stored value.
   */
  gitInfo?: ThreadMetadataGitInfoUpdateParams | null;
  /**
   * Omit to leave the project unchanged, use an empty string to clear it, or provide an existing project ID to assign it.
   */
  projectId?: string | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadMetadataGitInfoUpdateParams {
  /**
   * Omit to leave the stored branch unchanged, set to `null` to clear it, or provide a non-empty string to replace it.
   */
  branch?: string | null;
  /**
   * Omit to leave the stored origin URL unchanged, set to `null` to clear it, or provide a non-empty string to replace it.
   */
  originUrl?: string | null;
  /**
   * Omit to leave the stored commit unchanged, set to `null` to clear it, or provide a non-empty string to replace it.
   */
  sha?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadAttachmentAddRequest {
  id: RequestId;
  method: ThreadAttachmentAddRequestMethod;
  params: ThreadAttachmentAddParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for creating or locating an attachment on its owning thread.
 */
export interface ThreadAttachmentAddParams {
  attachmentType: string;
  identityKey: string;
  payload: unknown;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadAttachmentListRequest {
  id: RequestId;
  method: ThreadAttachmentListRequestMethod;
  params: ThreadAttachmentListParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for listing attachments from one thread.
 */
export interface ThreadAttachmentListParams {
  cursor?: string | null;
  limit?: number | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadAttachmentOwnerListRequest {
  id: RequestId;
  method: ThreadAttachmentOwnerListRequestMethod;
  params: ThreadAttachmentOwnerListParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for reverse lookup by attachment identity within this server's store.
 */
export interface ThreadAttachmentOwnerListParams {
  /**
   * Omitted or null returns all matches; false returns non-archived threads only.
   */
  archived?: boolean | null;
  attachmentType: string;
  cursor?: string | null;
  identityKey: string;
  limit?: number | null;
  [k: string]: unknown | undefined;
}
export interface ThreadAttachmentRemoveRequest {
  id: RequestId;
  method: ThreadAttachmentRemoveRequestMethod;
  params: ThreadAttachmentRemoveParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for deleting an attachment by its stable thread-local identity.
 */
export interface ThreadAttachmentRemoveParams {
  attachmentType: string;
  identityKey: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadSectionMoveRequest {
  id: RequestId;
  method: ThreadSectionMoveRequestMethod;
  params: ThreadSectionMoveParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for moving a thread within a server-owned section ordering.
 */
export interface ThreadSectionMoveParams {
  /**
   * Existing thread to insert before; omission or null appends to the section.
   */
  beforeThreadId?: string | null;
  /**
   * Destination section, or `null` to remove the thread from its section.
   */
  sectionId: string | null;
  /**
   * Thread to move into, within, or out of a section.
   */
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * Add a prepared environment to a thread with an active turn (stdio host only).
 */
export interface ThreadEnvironmentAttachRequest {
  id: RequestId;
  method: ThreadEnvironmentAttachRequestMethod;
  params: ThreadEnvironmentAttachParams;
  [k: string]: unknown | undefined;
}
/**
 * Add a prepared environment to a thread during the specified active turn.
 */
export interface ThreadEnvironmentAttachParams {
  cwd: LegacyAppPathString;
  environmentId: string;
  threadId: string;
  turnId: string;
}
export interface ThreadSettingsUpdateRequest {
  id: RequestId;
  method: ThreadSettingsUpdateRequestMethod;
  params: ThreadSettingsUpdateParams;
  [k: string]: unknown | undefined;
}
export interface ThreadSettingsUpdateParams {
  /**
   * Override the approval policy for subsequent turns.
   */
  approvalPolicy?: AskForApproval | null;
  /**
   * Override where approval requests are routed for subsequent turns.
   */
  approvalsReviewer?: ApprovalsReviewer | null;
  /**
   * EXPERIMENTAL - Set a pre-set collaboration mode for subsequent turns.
   *
   * For `collaboration_mode.settings.developer_instructions`, `null` means "use the built-in instructions for the selected mode".
   */
  collaborationMode?: CollaborationMode | null;
  /**
   * Override the working directory for subsequent turns.
   */
  cwd?: string | null;
  /**
   * Replace this thread's disabled plugin IDs. Omitted/null preserves the list; [] clears it.
   */
  disabledPluginIds?: string[] | null;
  /**
   * Override the reasoning effort for subsequent turns.
   */
  effort?: ReasoningEffort | null;
  /**
   * Replace the environments for future turns without changing the running turn. Omitted/null preserves the selection unless `cwd` is also provided, which selects the default environments for that directory. [] clears the selection.
   */
  environments?: TurnEnvironmentParams[] | null;
  /**
   * Override the model for subsequent turns.
   */
  model?: string | null;
  /**
   * @deprecated Ignored. Use `effort: "ultra"` for proactive multi-agent behavior.
   */
  multiAgentMode?: MultiAgentMode | null;
  /**
   * Select a named permissions profile id for subsequent turns. Cannot be combined with `sandboxPolicy`.
   */
  permissions?: string | null;
  /**
   * @deprecated `friendly` and `pragmatic` no longer select a style. Changing this does not rewrite the thread's existing instructions.
   */
  personality?: Personality | null;
  /**
   * Override the sandbox policy for subsequent turns.
   */
  sandboxPolicy?: SandboxPolicy | null;
  /**
   * Override the service tier for subsequent turns. `null` clears the current service tier; omission leaves it unchanged.
   */
  serviceTier?: string | null;
  /**
   * Override the reasoning summary for subsequent turns.
   */
  summary?: ReasoningSummary | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * Collaboration mode for a Codex session.
 */
export interface CollaborationMode {
  mode: ModeKind;
  settings: Settings;
  [k: string]: unknown | undefined;
}
/**
 * Settings for a collaboration mode.
 */
export interface Settings {
  developer_instructions?: string | null;
  model: string;
  reasoning_effort?: ReasoningEffort | null;
  [k: string]: unknown | undefined;
}
export interface DangerFullAccessSandboxPolicy {
  type: DangerFullAccessSandboxPolicyType;
  [k: string]: unknown | undefined;
}
export interface ReadOnlySandboxPolicy {
  networkAccess?: boolean;
  type: ReadOnlySandboxPolicyType;
  [k: string]: unknown | undefined;
}
export interface ExternalSandboxSandboxPolicy {
  networkAccess?: NetworkAccess & string;
  type: ExternalSandboxSandboxPolicyType;
  [k: string]: unknown | undefined;
}
export interface WorkspaceWriteSandboxPolicy {
  excludeSlashTmp?: boolean;
  excludeTmpdirEnvVar?: boolean;
  networkAccess?: boolean;
  type: WorkspaceWriteSandboxPolicyType;
  writableRoots?: AbsolutePathBuf[];
  [k: string]: unknown | undefined;
}
export interface ThreadMemoryModeSetRequest {
  id: RequestId;
  method: ThreadMemoryModeSetRequestMethod;
  params: ThreadMemoryModeSetParams;
  [k: string]: unknown | undefined;
}
export interface ThreadMemoryModeSetParams {
  mode: ThreadMemoryMode;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadMemoryReadRequest {
  id: RequestId;
  method: ThreadMemoryReadRequestMethod;
  params: ThreadMemoryReadParams;
  [k: string]: unknown | undefined;
}
export interface ThreadMemoryReadParams {
  /**
   * The thread must already be started or resumed.
   */
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface MemoryStatusRequest {
  id: RequestId;
  method: MemoryStatusRequestMethod;
  params: MemoryStatusParams;
  [k: string]: unknown | undefined;
}
export interface MemoryStatusParams {
  /**
   * Required distinct consolidated threads. Defaults to 20; supported range is 1..=4096.
   */
  minConsolidatedThreads?: number | null;
  [k: string]: unknown | undefined;
}
export interface MemoryResetRequest {
  id: RequestId;
  method: MemoryResetRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
/**
 * Start a best-effort background compression pass for cold local rollouts.
 */
export interface RolloutCompressRequest {
  id: RequestId;
  method: RolloutCompressRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface ThreadUnarchiveRequest {
  id: RequestId;
  method: ThreadUnarchiveRequestMethod;
  params: ThreadUnarchiveParams;
  [k: string]: unknown | undefined;
}
export interface ThreadUnarchiveParams {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadCompactStartRequest {
  id: RequestId;
  method: ThreadCompactStartRequestMethod;
  params: ThreadCompactStartParams;
  [k: string]: unknown | undefined;
}
export interface ThreadCompactStartParams {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadShellCommandRequest {
  id: RequestId;
  method: ThreadShellCommandRequestMethod;
  params: ThreadShellCommandParams;
  [k: string]: unknown | undefined;
}
export interface ThreadShellCommandParams {
  /**
   * Shell command string evaluated by the thread's configured shell. Unlike `command/exec`, this intentionally preserves shell syntax such as pipes, redirects, and quoting. This runs unsandboxed with full access rather than inheriting the thread sandbox policy.
   */
  command: string;
  threadId: string;
  /**
   * Maximum execution time in milliseconds. Defaults to one hour when omitted or null. Must be non-negative; zero requests an immediate timeout, not unlimited execution. Does not affect the immediate RPC acknowledgement.
   */
  timeoutMs?: number | null;
  [k: string]: unknown | undefined;
}
export interface ThreadApproveGuardianDeniedActionRequest {
  id: RequestId;
  method: ThreadApproveGuardianDeniedActionRequestMethod;
  params: ThreadApproveGuardianDeniedActionParams;
  [k: string]: unknown | undefined;
}
export interface ThreadApproveGuardianDeniedActionParams {
  /**
   * Serialized `codex_protocol::protocol::GuardianAssessmentEvent`.
   */
  event: {
    [k: string]: unknown | undefined;
  };
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadBackgroundTerminalsCleanRequest {
  id: RequestId;
  method: ThreadBackgroundTerminalsCleanRequestMethod;
  params: ThreadBackgroundTerminalsCleanParams;
  [k: string]: unknown | undefined;
}
export interface ThreadBackgroundTerminalsCleanParams {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadBackgroundTerminalsListRequest {
  id: RequestId;
  method: ThreadBackgroundTerminalsListRequestMethod;
  params: ThreadBackgroundTerminalsListParams;
  [k: string]: unknown | undefined;
}
export interface ThreadBackgroundTerminalsListParams {
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Optional page size.
   */
  limit?: number | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadBackgroundTerminalsTerminateRequest {
  id: RequestId;
  method: ThreadBackgroundTerminalsTerminateRequestMethod;
  params: ThreadBackgroundTerminalsTerminateParams;
  [k: string]: unknown | undefined;
}
export interface ThreadBackgroundTerminalsTerminateParams {
  processId: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRevertRequest {
  id: RequestId;
  method: ThreadRevertRequestMethod;
  params: ThreadRevertParams;
  [k: string]: unknown | undefined;
}
/**
 * Replace a paginated thread's durable history with the prefix before one turn.
 *
 * This only changes persisted conversation history. It does not revert local file changes.
 */
export interface ThreadRevertParams {
  /**
   * Turn excluded from the replacement history, together with every later turn.
   */
  beforeTurnId: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadListRequest {
  id: RequestId;
  method: ThreadListRequestMethod;
  params: ThreadListParams;
  [k: string]: unknown | undefined;
}
export interface ThreadListParams {
  /**
   * Optional ancestor thread filter. Returns spawned descendants at any depth, excluding the ancestor itself. Mutually exclusive with `parentThreadId`.
   */
  ancestorThreadId?: string | null;
  /**
   * Optional archived filter; when set to true, only archived threads are returned. If false or null, only non-archived threads are returned.
   */
  archived?: boolean | null;
  /**
   * Return only persistent threads attached to this thread, including empty threads. Mutually exclusive with parentThreadId and ancestorThreadId. Omitting this filter keeps attached threads hidden from ordinary listings.
   */
  attachedToThreadId?: string | null;
  /**
   * Show local history visible to the current ChatGPT account. Defaults to false.
   */
  currentAccountOnly?: boolean;
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Optional cwd filter or filters; when set, only threads whose session cwd exactly matches one of these paths are returned.
   */
  cwd?: ThreadListCwdFilter | null;
  /**
   * Thread IDs to exclude before applying the result limit. Up to 100 entries; invalid IDs or a larger list are rejected, never truncated. Send the same exclusions on each page. Omitted, null, or empty means no exclusions.
   */
  excludedThreadIds?: string[] | null;
  /**
   * Include persistent threads attached to a parent when searching by title.
   */
  includeAttachedThreads?: boolean;
  /**
   * Restrict results to up to 100 thread IDs before pagination. Omit or send null for unrestricted results. An empty list matches nothing. Exclusions still apply. Repeat the same IDs on each page. The local store uses indexed metadata for this filter.
   */
  includedThreadIds?: string[] | null;
  /**
   * Optional page size; defaults to a reasonable server-side value.
   */
  limit?: number | null;
  /**
   * Optional provider filter; when set, only sessions recorded under these providers are returned. When present but empty, includes all providers.
   */
  modelProviders?: string[] | null;
  /**
   * Optional originator allowlist, matching any supplied value exactly. Supported by hosted backends only; the local app-server rejects a nonempty list. Omitted or empty lists leave originators unrestricted.
   */
  originators?: string[] | null;
  /**
   * Optional direct parent thread filter. Mutually exclusive with `ancestorThreadId`.
   */
  parentThreadId?: string | null;
  /**
   * Omit to include every project, set to null for unassigned threads, or provide a project ID to return only threads in that project.
   */
  projectId?: string | null;
  /**
   * Optional substring filter for the extracted thread title.
   */
  searchTerm?: string | null;
  /**
   * Omit to include every section, set to `null` for unsectioned threads, or provide a section ID to return only threads in that section.
   */
  sectionId?: string | null;
  /**
   * Optional sort direction; defaults to descending (newest first).
   */
  sortDirection?: SortDirection | null;
  /**
   * Optional sort key; defaults to created_at.
   */
  sortKey?: ThreadSortKey | null;
  /**
   * Optional source filter; when set, only sessions from these source kinds are returned. When omitted or empty, defaults to interactive sources.
   */
  sourceKinds?: ThreadSourceKind[] | null;
  /**
   * If true, the local store returns indexed metadata without scanning JSONL rollouts for repairs. Requests with `includedThreadIds` always use indexed metadata.
   */
  useStateDbOnly?: boolean;
  [k: string]: unknown | undefined;
}
export interface ProjectListRequest {
  id: RequestId;
  method: ProjectListRequestMethod;
  params: ProjectListParams;
  [k: string]: unknown | undefined;
}
export interface ProjectListParams {
  cursor?: string | null;
  limit?: number | null;
  /**
   * Requires sortKey. Defaults to asc for position and desc for recencyAt.
   */
  sortDirection?: SortDirection | null;
  /**
   * Defaults to position. Recency sorting always places empty projects last. Use the returned order; numeric positions are not exposed in project responses.
   */
  sortKey?: ProjectSortKey | null;
  [k: string]: unknown | undefined;
}
export interface ProjectReadRequest {
  id: RequestId;
  method: ProjectReadRequestMethod;
  params: ProjectReadParams;
  [k: string]: unknown | undefined;
}
export interface ProjectReadParams {
  projectId: string;
  [k: string]: unknown | undefined;
}
export interface ProjectCreateRequest {
  id: RequestId;
  method: ProjectCreateRequestMethod;
  params: ProjectCreateParams;
  [k: string]: unknown | undefined;
}
export interface ProjectCreateParams {
  idempotencyKey: string;
  metadata?: {
    [k: string]: string | undefined;
  } | null;
  name: string;
  roots: ProjectRoot[];
  [k: string]: unknown | undefined;
}
export interface ProjectRoot {
  path: AbsolutePathBuf;
  [k: string]: unknown | undefined;
}
export interface ProjectImportRequest {
  id: RequestId;
  method: ProjectImportRequestMethod;
  params: ProjectImportParams;
  [k: string]: unknown | undefined;
}
export interface ProjectImportParams {
  idempotencyKey: string;
  metadata?: {
    [k: string]: string | undefined;
  } | null;
  name: string;
  roots: ProjectRoot[];
  threads?: string[] | null;
  [k: string]: unknown | undefined;
}
export interface ProjectUpdateRequest {
  id: RequestId;
  method: ProjectUpdateRequestMethod;
  params: ProjectUpdateParams;
  [k: string]: unknown | undefined;
}
export interface ProjectUpdateParams {
  metadata?: {
    [k: string]: string | undefined;
  } | null;
  name?: string | null;
  projectId: string;
  roots?: ProjectRoot[] | null;
  [k: string]: unknown | undefined;
}
export interface ProjectMoveRequest {
  id: RequestId;
  method: ProjectMoveRequestMethod;
  params: ProjectMoveParams;
  [k: string]: unknown | undefined;
}
export interface ProjectMoveParams {
  /**
   * Place the project before this ID, or append it when omitted or null.
   */
  beforeProjectId?: string | null;
  projectId: string;
  [k: string]: unknown | undefined;
}
export interface ProjectDeleteRequest {
  id: RequestId;
  method: ProjectDeleteRequestMethod;
  params: ProjectDeleteParams;
  [k: string]: unknown | undefined;
}
export interface ProjectDeleteParams {
  projectId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadSectionListRequest {
  id: RequestId;
  method: ThreadSectionListRequestMethod;
  params: ThreadSectionListParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for listing independently persisted thread sections.
 */
export interface ThreadSectionListParams {
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Maximum number of sections to return.
   */
  limit?: number | null;
  [k: string]: unknown | undefined;
}
export interface ThreadSectionCreateRequest {
  id: RequestId;
  method: ThreadSectionCreateRequestMethod;
  params: ThreadSectionCreateParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for creating an independently persisted thread section.
 */
export interface ThreadSectionCreateParams {
  appearance?: ThreadSectionAppearance | null;
  /**
   * The user-visible name of the section.
   */
  name: string;
  [k: string]: unknown | undefined;
}
/**
 * Extensible visual presentation for a custom thread section.
 */
export interface ThreadSectionAppearance {
  color?: string | null;
  icon?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadSectionUpdateRequest {
  id: RequestId;
  method: ThreadSectionUpdateRequestMethod;
  params: ThreadSectionUpdateParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for updating an independently persisted thread section.
 */
export interface ThreadSectionUpdateParams {
  /**
   * Omit to preserve appearance, use `null` to clear it, or provide a replacement.
   */
  appearance?: ThreadSectionAppearance | null;
  /**
   * The updated user-visible name of the section.
   */
  name: string;
  /**
   * The stable, server-generated identity of the section to update.
   */
  sectionId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadSectionDeleteRequest {
  id: RequestId;
  method: ThreadSectionDeleteRequestMethod;
  params: ThreadSectionDeleteParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for deleting an independently persisted thread section.
 */
export interface ThreadSectionDeleteParams {
  /**
   * The stable, server-generated identity of the section to delete.
   */
  sectionId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadSearchRequest {
  id: RequestId;
  method: ThreadSearchRequestMethod;
  params: ThreadSearchParams;
  [k: string]: unknown | undefined;
}
export interface ThreadSearchParams {
  /**
   * Optional archived filter; when set to true, only archived threads are returned. If false or null, only non-archived threads are returned.
   */
  archived?: boolean | null;
  /**
   * Show local history visible to the current ChatGPT account. Defaults to false.
   */
  currentAccountOnly?: boolean;
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Include persistent threads attached to a parent in search results.
   */
  includeAttachedThreads?: boolean;
  /**
   * Optional page size; defaults to a reasonable server-side value.
   */
  limit?: number | null;
  /**
   * Required substring/full-text query. `thread/search/stream` limits this to 65,536 UTF-8 bytes after trimming surrounding whitespace.
   */
  searchTerm: string;
  /**
   * Optional sort direction; defaults to descending (newest first).
   */
  sortDirection?: SortDirection | null;
  /**
   * Optional sort key; defaults to created_at.
   */
  sortKey?: ThreadSearchSortKey | null;
  /**
   * Optional source filter; when set, only sessions from these source kinds are returned. When omitted or empty, defaults to interactive sources.
   */
  sourceKinds?: ThreadSourceKind[] | null;
  [k: string]: unknown | undefined;
}
/**
 * Search with best-effort incremental `thread/search/partial` notifications. The final response is authoritative for results, ordering, and cursors.
 */
export interface ThreadSearchStreamRequest {
  id: RequestId;
  method: ThreadSearchStreamRequestMethod;
  params: ThreadSearchParams;
  [k: string]: unknown | undefined;
}
export interface ThreadSearchCancelRequest {
  id: RequestId;
  method: ThreadSearchCancelRequestMethod;
  params: ThreadSearchCancelParams;
  [k: string]: unknown | undefined;
}
/**
 * Request cancellation on the same connection. `thread/search/cancel` targets only `thread/search`; `thread/search/stream/cancel` targets only `thread/search/stream`. Cancellation is idempotent: the cancel response acknowledges the request, and an interrupted search completes with an error after its subprocess is stopped and reaped. If completion races cancellation, the original search may still succeed. An already-completed search is unaffected.
 */
export interface ThreadSearchCancelParams {
  requestId: RequestId;
  [k: string]: unknown | undefined;
}
/**
 * Cancel a `thread/search/stream` request on this connection.
 */
export interface ThreadSearchStreamCancelRequest {
  id: RequestId;
  method: ThreadSearchStreamCancelRequestMethod;
  params: ThreadSearchCancelParams;
  [k: string]: unknown | undefined;
}
export interface ThreadSearchOccurrencesRequest {
  id: RequestId;
  method: ThreadSearchOccurrencesRequestMethod;
  params: ThreadSearchOccurrencesParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for searching visible message occurrences within one paginated thread.
 */
export interface ThreadSearchOccurrencesParams {
  /**
   * Opaque cursor returned by a previous call for the same thread and search term.
   */
  cursor?: string | null;
  /**
   * Optional occurrence page size.
   */
  limit?: number | null;
  /**
   * Case-insensitive literal substring to find in visible user messages and both partial and final assistant answers.
   */
  searchTerm: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadLoadedListRequest {
  id: RequestId;
  method: ThreadLoadedListRequestMethod;
  params: ThreadLoadedListParams;
  [k: string]: unknown | undefined;
}
export interface ThreadLoadedListParams {
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Optional page size; defaults to no limit.
   */
  limit?: number | null;
  [k: string]: unknown | undefined;
}
export interface ThreadReadRequest {
  id: RequestId;
  method: ThreadReadRequestMethod;
  params: ThreadReadParams;
  [k: string]: unknown | undefined;
}
export interface ThreadReadParams {
  /**
   * When true, include turns and their items from rollout history. Full-history hydration is deprecated for paginated threads; prefer a metadata-only read and page with `thread/turns/list` and `thread/items/list`.
   */
  includeTurns?: boolean;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadReadStateUpdateRequest {
  id: RequestId;
  method: ThreadReadStateUpdateRequestMethod;
  params: ThreadReadStateUpdateParams;
  [k: string]: unknown | undefined;
}
export interface ThreadReadStateUpdateParams {
  /**
   * Revision of the row or transcript actually seen. Conflicts require a fresh user action.
   */
  expectedRevision: string;
  operation: ThreadReadStateOperation;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ReadThreadReadStateOperation {
  type: ReadThreadReadStateOperationType;
  [k: string]: unknown | undefined;
}
export interface UnreadThreadReadStateOperation {
  type: UnreadThreadReadStateOperationType;
  [k: string]: unknown | undefined;
}
export interface ThreadTurnsListRequest {
  id: RequestId;
  method: ThreadTurnsListRequestMethod;
  params: ThreadTurnsListParams;
  [k: string]: unknown | undefined;
}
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
export interface ThreadMetadataListRequest {
  id: RequestId;
  method: ThreadMetadataListRequestMethod;
  params: ThreadMetadataListParams;
  [k: string]: unknown | undefined;
}
/**
 * List metadata records for a thread or a single visible turn.
 */
export interface ThreadMetadataListParams {
  /**
   * Continuation from this list or from the specified turn's summary metadata page.
   */
  cursor?: string | null;
  /**
   * Maximum number of records to return, defaulting to 128 and capped at 128.
   */
  limit?: number | null;
  threadId: string;
  /**
   * Scope the list to one turn. Repeat the same scope on subsequent pages.
   */
  turnId?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadItemsListRequest {
  id: RequestId;
  method: ThreadItemsListRequestMethod;
  params: ThreadItemsListParams;
  [k: string]: unknown | undefined;
}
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
export interface ThreadItemsReadRequest {
  id: RequestId;
  method: ThreadItemsReadRequestMethod;
  params: ThreadItemsReadParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - retrieve a bounded set of persisted items from one turn.
 */
export interface ThreadItemsReadParams {
  /**
   * Replace eligible inline images with references. Defaults to false.
   */
  deferImages?: boolean;
  /**
   * Choose which saved outputs to omit. Leave unset to retrieve the full saved output.
   */
  deferOutput?: ThreadItemOutputDeferral | null;
  /**
   * Item IDs to retrieve. Supply 1 to 100 IDs.
   */
  itemIds: string[];
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadImagesReadRequest {
  id: RequestId;
  method: ThreadImagesReadRequestMethod;
  params: ThreadImageReadParams;
  [k: string]: unknown | undefined;
}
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
/**
 * Assess a supplied tool call against an idle thread's history without executing it.
 */
export interface ThreadGuardianReviewRequest {
  id: RequestId;
  method: ThreadGuardianReviewRequestMethod;
  params: ThreadGuardianReviewParams;
  [k: string]: unknown | undefined;
}
/**
 * Calling `thread/guardianReview` subscribes the connection to the thread. The subscription remains after the review completes, keeping the thread loaded until the client calls `thread/unsubscribe` or disconnects. Sequential calls on the same loaded thread can reuse Guardian history across direct reviews and live approvals. The reviewer keeps a separate conversation from the actor and follows the parent thread's normal persistence settings. A retry evaluates the supplied call again under the current policy.
 */
export interface ThreadGuardianReviewParams {
  /**
   * Supply parent evidence for the injected worker history on an ephemeral thread.
   */
  rootEvidence?: GuardianRootEvidence | null;
  threadId: string;
  /**
   * A plaintext Responses API function_call or custom_tool_call to assess against the idle thread's history. The call is neither appended nor executed.
   */
  toolCall: ResponseItem;
  [k: string]: unknown | undefined;
}
/**
 * Parent evidence is scoped to this review. Inject the worker history with thread/inject_items.
 */
export interface GuardianRootEvidence {
  /**
   * Bounded parent messages in recorded order.
   */
  messages: GuardianRootEvidenceMessage[];
  missingAssistantContext: boolean;
  missingUserInstructions: boolean;
}
/**
 * Append raw Responses API items to the thread history without starting a user turn.
 */
export interface ThreadInjectItemsRequest {
  id: RequestId;
  method: ThreadInjectItemsRequestMethod;
  params: ThreadInjectItemsParams;
  [k: string]: unknown | undefined;
}
export interface ThreadInjectItemsParams {
  /**
   * Raw Responses API items to append to the thread's model-visible history.
   */
  items: unknown[];
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadPrepareApprovedPlanRequest {
  id: RequestId;
  method: ThreadPrepareApprovedPlanRequestMethod;
  params: ThreadPrepareApprovedPlanParams;
  [k: string]: unknown | undefined;
}
/**
 * Prepare an approved plan for the first turn of a fresh thread.
 */
export interface ThreadPrepareApprovedPlanParams {
  /**
   * Absolute path to the optional app-server copy of the plan.
   */
  attachmentPath?: string | null;
  markdown: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface SkillsListRequest {
  id: RequestId;
  method: SkillsListRequestMethod;
  params: SkillsListParams;
  [k: string]: unknown | undefined;
}
export interface SkillsListParams {
  /**
   * When empty, defaults to the current session working directory.
   */
  cwds?: string[];
  /**
   * When true, bypass the skills cache and re-scan skills from disk.
   */
  forceReload?: boolean;
  [k: string]: unknown | undefined;
}
export interface SkillsExtraRootsSetRequest {
  id: RequestId;
  method: SkillsExtraRootsSetRequestMethod;
  params: SkillsExtraRootsSetParams;
  [k: string]: unknown | undefined;
}
export interface SkillsExtraRootsSetParams {
  extraRoots: AbsolutePathBuf[];
  [k: string]: unknown | undefined;
}
export interface HooksListRequest {
  id: RequestId;
  method: HooksListRequestMethod;
  params: HooksListParams;
  [k: string]: unknown | undefined;
}
export interface HooksListParams {
  /**
   * Working directories to inspect when no thread is specified. An empty list uses the session cwd.
   */
  cwds?: string[];
  /**
   * List a loaded thread's hooks, including its selected environments. Omit `cwds` in this mode.
   */
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface MarketplaceAddRequest {
  id: RequestId;
  method: MarketplaceAddRequestMethod;
  params: MarketplaceAddParams;
  [k: string]: unknown | undefined;
}
export interface MarketplaceAddParams {
  refName?: string | null;
  source: string;
  sparsePaths?: string[] | null;
  [k: string]: unknown | undefined;
}
export interface MarketplaceRemoveRequest {
  id: RequestId;
  method: MarketplaceRemoveRequestMethod;
  params: MarketplaceRemoveParams;
  [k: string]: unknown | undefined;
}
export interface MarketplaceRemoveParams {
  marketplaceName: string;
  [k: string]: unknown | undefined;
}
export interface MarketplaceUpgradeRequest {
  id: RequestId;
  method: MarketplaceUpgradeRequestMethod;
  params: MarketplaceUpgradeParams;
  [k: string]: unknown | undefined;
}
export interface MarketplaceUpgradeParams {
  marketplaceName?: string | null;
  [k: string]: unknown | undefined;
}
export interface PluginListRequest {
  id: RequestId;
  method: PluginListRequestMethod;
  params: PluginListParams;
  [k: string]: unknown | undefined;
}
export interface PluginListParams {
  /**
   * Optional working directories used to discover repo marketplaces. When omitted, only home-scoped marketplaces and the official curated marketplace are considered.
   */
  cwds?: AbsolutePathBuf[] | null;
  /**
   * Whether the client requests a fresh remote plugin catalog fetch.
   */
  forceRefetch?: boolean;
  /**
   * Optional marketplace kind filter. When omitted, only local marketplaces are queried, plus the default remote catalog when enabled by feature flag.
   */
  marketplaceKinds?: PluginListMarketplaceKind[] | null;
  [k: string]: unknown | undefined;
}
export interface PluginSearchRequest {
  id: RequestId;
  method: PluginSearchRequestMethod;
  params: PluginSearchParams;
  [k: string]: unknown | undefined;
}
export interface PluginSearchParams {
  cursor?: string | null;
  cwds?: AbsolutePathBuf[] | null;
  limit?: number | null;
  scope?: PluginSearchScope | null;
  searchTerm: string;
  [k: string]: unknown | undefined;
}
export interface PluginInstalledRequest {
  id: RequestId;
  method: PluginInstalledRequestMethod;
  params: PluginInstalledParams;
  [k: string]: unknown | undefined;
}
export interface PluginInstalledParams {
  /**
   * Optional working directories used to discover repo marketplaces.
   */
  cwds?: AbsolutePathBuf[] | null;
  /**
   * Additional uninstalled plugin names that should be returned when present locally. This is used by mention surfaces that intentionally expose install entrypoints.
   */
  installSuggestionPluginNames?: string[] | null;
  [k: string]: unknown | undefined;
}
export interface PluginReconcileRequest {
  id: RequestId;
  method: PluginReconcileRequestMethod;
  params: PluginReconcileParams;
  [k: string]: unknown | undefined;
}
export interface PluginReconcileParams {
  /**
   * Optional client-provided reason recorded with the reconciliation attempt.
   */
  reason?: string | null;
  [k: string]: unknown | undefined;
}
export interface PluginReadRequest {
  id: RequestId;
  method: PluginReadRequestMethod;
  params: PluginReadParams;
  [k: string]: unknown | undefined;
}
export interface PluginReadParams {
  marketplacePath?: AbsolutePathBuf | null;
  pluginName: string;
  remoteMarketplaceName?: string | null;
  [k: string]: unknown | undefined;
}
export interface PluginSkillReadRequest {
  id: RequestId;
  method: PluginSkillReadRequestMethod;
  params: PluginSkillReadParams;
  [k: string]: unknown | undefined;
}
export interface PluginSkillReadParams {
  remoteMarketplaceName: string;
  remotePluginId: string;
  skillName: string;
  [k: string]: unknown | undefined;
}
export interface PluginShareSaveRequest {
  id: RequestId;
  method: PluginShareSaveRequestMethod;
  params: PluginShareSaveParams;
  [k: string]: unknown | undefined;
}
export interface PluginShareSaveParams {
  discoverability?: PluginShareDiscoverability | null;
  pluginPath: AbsolutePathBuf;
  remotePluginId?: string | null;
  shareTargets?: PluginShareTarget[] | null;
  [k: string]: unknown | undefined;
}
export interface PluginShareTarget {
  principalId: string;
  principalType: PluginSharePrincipalType;
  role: PluginShareTargetRole;
  [k: string]: unknown | undefined;
}
export interface PluginShareUpdateTargetsRequest {
  id: RequestId;
  method: PluginShareUpdateTargetsRequestMethod;
  params: PluginShareUpdateTargetsParams;
  [k: string]: unknown | undefined;
}
export interface PluginShareUpdateTargetsParams {
  discoverability: PluginShareUpdateDiscoverability;
  remotePluginId: string;
  shareTargets: PluginShareTarget[];
  [k: string]: unknown | undefined;
}
export interface PluginShareListRequest {
  id: RequestId;
  method: PluginShareListRequestMethod;
  params: PluginShareListParams;
  [k: string]: unknown | undefined;
}
export interface PluginShareListParams {
  [k: string]: unknown | undefined;
}
export interface PluginShareCheckoutRequest {
  id: RequestId;
  method: PluginShareCheckoutRequestMethod;
  params: PluginShareCheckoutParams;
  [k: string]: unknown | undefined;
}
export interface PluginShareCheckoutParams {
  remotePluginId: string;
  [k: string]: unknown | undefined;
}
export interface PluginShareDeleteRequest {
  id: RequestId;
  method: PluginShareDeleteRequestMethod;
  params: PluginShareDeleteParams;
  [k: string]: unknown | undefined;
}
export interface PluginShareDeleteParams {
  remotePluginId: string;
  [k: string]: unknown | undefined;
}
export interface AppReadRequest {
  id: RequestId;
  method: AppReadRequestMethod;
  params: AppsReadParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - read metadata for specific apps/connectors.
 */
export interface AppsReadParams {
  /**
   * App ids to read. The server accepts at most 100 ids and deduplicates repeated ids while preserving their first-request order.
   */
  appIds: string[];
  /**
   * When true, include display-only public tool summaries in the returned metadata.
   */
  includeTools?: boolean;
  /**
   * Optional loaded thread id used to evaluate effective app configuration.
   */
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface AppListRequest {
  id: RequestId;
  method: AppListRequestMethod;
  params: AppsListParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - list available apps/connectors.
 */
export interface AppsListParams {
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * When true, bypass app caches and fetch the latest data from sources.
   */
  forceRefetch?: boolean;
  /**
   * Optional page size; defaults to a reasonable server-side value.
   */
  limit?: number | null;
  /**
   * Optional thread id used to evaluate app feature gating from that thread's config.
   */
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface AppInstalledRequest {
  id: RequestId;
  method: AppInstalledRequestMethod;
  params: AppsInstalledParams;
  [k: string]: unknown | undefined;
}
/**
 * Read the committed installed connector runtime snapshot.
 */
export interface AppsInstalledParams {
  /**
   * When true and Apps are permitted, refresh and publish the hosted connector runtime tool snapshot first.
   */
  forceRefresh?: boolean;
  /**
   * Optional loaded thread id used to evaluate effective app configuration.
   */
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface FsReadFileRequest {
  id: RequestId;
  method: FsReadFileRequestMethod;
  params: FsReadFileParams;
  [k: string]: unknown | undefined;
}
/**
 * Read a file from the host filesystem.
 */
export interface FsReadFileParams {
  /**
   * Absolute path to read.
   */
  path: AbsolutePathBuf;
  [k: string]: unknown | undefined;
}
export interface FsWriteFileRequest {
  id: RequestId;
  method: FsWriteFileRequestMethod;
  params: FsWriteFileParams;
  [k: string]: unknown | undefined;
}
/**
 * Write a file on the host filesystem.
 */
export interface FsWriteFileParams {
  /**
   * File contents encoded as base64.
   */
  dataBase64: string;
  /**
   * Absolute path to write.
   */
  path: AbsolutePathBuf;
  [k: string]: unknown | undefined;
}
export interface FsCreateDirectoryRequest {
  id: RequestId;
  method: FsCreateDirectoryRequestMethod;
  params: FsCreateDirectoryParams;
  [k: string]: unknown | undefined;
}
/**
 * Create a directory on the host filesystem.
 */
export interface FsCreateDirectoryParams {
  /**
   * Absolute directory path to create.
   */
  path: AbsolutePathBuf;
  /**
   * Whether parent directories should also be created. Defaults to `true`.
   */
  recursive?: boolean | null;
  [k: string]: unknown | undefined;
}
export interface FsCreateUniqueDirectoryRequest {
  id: RequestId;
  method: FsCreateUniqueDirectoryRequestMethod;
  params: FsCreateUniqueDirectoryParams;
  [k: string]: unknown | undefined;
}
/**
 * Claim a new directory at the preferred path, adding a suffix on collision.
 */
export interface FsCreateUniqueDirectoryParams {
  /**
   * Preferred absolute path. Missing ancestors are created. The final component can be up to 218 UTF-8 bytes. Collisions try `-2` through `-100`, then UUID suffixes.
   */
  path: string;
  /**
   * Absolute ancestor of `path` through which symlinks may be resolved. By default, all components are traversed without following symlinks.
   */
  resolveSymlinksThrough?: string | null;
  /**
   * Up to 16 distinct immediate child directories to create after claiming the name.
   */
  subdirectories?: string[] | null;
  [k: string]: unknown | undefined;
}
export interface FsGetMetadataRequest {
  id: RequestId;
  method: FsGetMetadataRequestMethod;
  params: FsGetMetadataParams;
  [k: string]: unknown | undefined;
}
/**
 * Request metadata for an absolute path.
 */
export interface FsGetMetadataParams {
  /**
   * Absolute path to inspect.
   */
  path: AbsolutePathBuf;
  [k: string]: unknown | undefined;
}
export interface FsReadDirectoryRequest {
  id: RequestId;
  method: FsReadDirectoryRequestMethod;
  params: FsReadDirectoryParams;
  [k: string]: unknown | undefined;
}
/**
 * List direct child names for a directory.
 */
export interface FsReadDirectoryParams {
  /**
   * Absolute directory path to read.
   */
  path: AbsolutePathBuf;
  [k: string]: unknown | undefined;
}
export interface FsRemoveRequest {
  id: RequestId;
  method: FsRemoveRequestMethod;
  params: FsRemoveParams;
  [k: string]: unknown | undefined;
}
/**
 * Remove a file or directory tree from the host filesystem.
 */
export interface FsRemoveParams {
  /**
   * Whether missing paths should be ignored. Defaults to `true`.
   */
  force?: boolean | null;
  /**
   * Absolute path to remove.
   */
  path: AbsolutePathBuf;
  /**
   * Whether directory removal should recurse. Defaults to `true`.
   */
  recursive?: boolean | null;
  [k: string]: unknown | undefined;
}
export interface FsCopyRequest {
  id: RequestId;
  method: FsCopyRequestMethod;
  params: FsCopyParams;
  [k: string]: unknown | undefined;
}
/**
 * Copy a file or directory tree on the host filesystem.
 */
export interface FsCopyParams {
  /**
   * Absolute destination path.
   */
  destinationPath: AbsolutePathBuf;
  /**
   * Required for directory copies; ignored for file copies.
   */
  recursive?: boolean;
  /**
   * Absolute source path.
   */
  sourcePath: AbsolutePathBuf;
  [k: string]: unknown | undefined;
}
export interface FsWatchRequest {
  id: RequestId;
  method: FsWatchRequestMethod;
  params: FsWatchParams;
  [k: string]: unknown | undefined;
}
/**
 * Start filesystem watch notifications for an absolute path.
 */
export interface FsWatchParams {
  /**
   * Absolute file or directory path to watch.
   */
  path: AbsolutePathBuf;
  /**
   * Connection-scoped watch identifier used for `fs/unwatch` and `fs/changed`.
   */
  watchId: string;
  [k: string]: unknown | undefined;
}
export interface FsUnwatchRequest {
  id: RequestId;
  method: FsUnwatchRequestMethod;
  params: FsUnwatchParams;
  [k: string]: unknown | undefined;
}
/**
 * Stop filesystem watch notifications for a prior `fs/watch`.
 */
export interface FsUnwatchParams {
  /**
   * Watch identifier previously provided to `fs/watch`.
   */
  watchId: string;
  [k: string]: unknown | undefined;
}
export interface SkillsConfigWriteRequest {
  id: RequestId;
  method: SkillsConfigWriteRequestMethod;
  params: SkillsConfigWriteParams;
  [k: string]: unknown | undefined;
}
export interface SkillsConfigWriteParams {
  enabled: boolean;
  /**
   * Name-based selector.
   */
  name?: string | null;
  /**
   * Path-based selector.
   */
  path?: AbsolutePathBuf | null;
  [k: string]: unknown | undefined;
}
export interface PluginInstallRequest {
  id: RequestId;
  method: PluginInstallRequestMethod;
  params: PluginInstallParams;
  [k: string]: unknown | undefined;
}
export interface PluginInstallParams {
  /**
   * Client-generated identifier used to correlate one installation attempt.
   */
  installAttemptId?: string | null;
  marketplacePath?: AbsolutePathBuf | null;
  pluginName: string;
  remoteMarketplaceName?: string | null;
  [k: string]: unknown | undefined;
}
export interface PluginUninstallRequest {
  id: RequestId;
  method: PluginUninstallRequestMethod;
  params: PluginUninstallParams;
  [k: string]: unknown | undefined;
}
export interface PluginUninstallParams {
  pluginId: string;
  [k: string]: unknown | undefined;
}
export interface TurnStartRequest {
  id: RequestId;
  method: TurnStartRequestMethod;
  params: TurnStartParams;
  [k: string]: unknown | undefined;
}
export interface TurnStartParams {
  /**
   * Client-provided context fragments keyed by an opaque source identifier. Omit this field or pass `null` to keep the current set. Pass a map to replace the set when the input is delivered, or `{}` to clear it. Clearing the set leaves previously recorded messages in the conversation history.
   */
  additionalContext?: {
    [k: string]: AdditionalContextEntry | undefined;
  } | null;
  /**
   * Override the approval policy for this turn and subsequent turns.
   */
  approvalPolicy?: AskForApproval | null;
  /**
   * Override where approval requests are routed for review on this turn and subsequent turns.
   */
  approvalsReviewer?: ApprovalsReviewer | null;
  clientUserMessageId?: string | null;
  /**
   * EXPERIMENTAL - Set a pre-set collaboration mode. Takes precedence over model, reasoning_effort, and developer instructions if set.
   *
   * For `collaboration_mode.settings.developer_instructions`, `null` means "use the built-in instructions for the selected mode".
   */
  collaborationMode?: CollaborationMode | null;
  /**
   * Override the working directory for this turn and subsequent turns.
   */
  cwd?: string | null;
  /**
   * EXPERIMENTAL - Request an authorized cyber program for this turn. Omission preserves automatic behavior. This does not grant access.
   */
  cyberAccessProgram?: CyberAccessProgram | null;
  /**
   * Replace this thread's disabled plugin IDs. Omitted/null preserves the list; [] clears it.
   */
  disabledPluginIds?: string[] | null;
  /**
   * Override the reasoning effort for this turn and subsequent turns.
   */
  effort?: ReasoningEffort | null;
  /**
   * Optional environments for this turn and subsequent turns.
   *
   * Omitted uses the thread sticky environments. Empty disables environment access for this turn. Only a sole selection is the default.
   */
  environments?: TurnEnvironmentParams[] | null;
  input: UserInput[];
  /**
   * Override the model for this turn and subsequent turns.
   */
  model?: string | null;
  /**
   * @deprecated Ignored. Use `effort: "ultra"` for proactive multi-agent behavior.
   */
  multiAgentMode?: MultiAgentMode | null;
  /**
   * Optional JSON Schema used to constrain the final assistant message for this turn.
   */
  outputSchema?: {
    [k: string]: unknown | undefined;
  };
  /**
   * ID of the turn that caused this new turn to start.
   *
   * Set this when starting work on behalf of another turn, such as delegated work in a different thread. Leave unset for work started directly by the user. Ignored when this request adds input to an active turn.
   */
  parentTurnId?: string | null;
  /**
   * Select a named permissions profile id for this turn and subsequent turns. Cannot be combined with `sandboxPolicy`.
   */
  permissions?: string | null;
  /**
   * @deprecated `friendly` and `pragmatic` no longer select a style. Changing this does not rewrite the thread's existing instructions.
   */
  personality?: Personality | null;
  /**
   * Optional metadata to enrich Codex's ResponsesAPI turn metadata. Replaces unprotected client-provided entries when supplied; an empty map clears them.
   *
   * Ordinary entries are flattened into the JSON string sent as `client_metadata["x-codex-turn-metadata"]` on Responses API HTTP and WebSocket requests. Reserved keys such as `session_id`, `thread_id`, `turn_id`, and `window_id` cannot be overridden.
   *
   * `ws_request_header_oai_client_session` supplies client-session attribution when this request starts a turn. Core forwards it as a top-level `client_metadata` entry on eligible Responses API WebSocket requests. If both metadata maps supply the key, the patch value wins.
   */
  responsesapiClientMetadata?: {
    [k: string]: string | undefined;
  } | null;
  /**
   * Merge entries into the ResponsesAPI turn metadata without removing existing entries. Applied after `responsesapiClientMetadata` if both are provided. The same reserved-key rules and turn-start session attribution exception apply.
   */
  responsesapiClientMetadataPatch?: {
    [k: string]: string | undefined;
  } | null;
  /**
   * ID of the first turn in the chain of work that led to this new turn.
   *
   * When setting `parentTurnId`, set this to the parent turn's `rootTurnId` when known. This keeps descendant work attributed to the original turn. If omitted, the new turn becomes its own root. Ignored when this request adds input to an active turn.
   */
  rootTurnId?: string | null;
  /**
   * Replace the thread's runtime workspace roots for this turn and subsequent turns. Paths must be absolute.
   */
  runtimeWorkspaceRoots?: AbsolutePathBuf[] | null;
  /**
   * Override the sandbox policy for this turn and subsequent turns.
   */
  sandboxPolicy?: SandboxPolicy | null;
  /**
   * Override the service tier for this turn and subsequent turns.
   */
  serviceTier?: string | null;
  /**
   * Override the service tier only when this request starts a new turn. Use "default" for standard speed. Omitted or null inherits the thread's tier. Does not change the thread's tier or a turn being steered.
   */
  serviceTierForTurn?: string | null;
  /**
   * Override the reasoning summary for this turn and subsequent turns.
   */
  summary?: ReasoningSummary | null;
  threadId: string;
  toolOutput?: TurnToolOutput | null;
  /**
   * Optional source classification for the caller that starts this turn. Ignored when this request steers an already-active turn.
   */
  turnTrigger?: string | null;
  [k: string]: unknown | undefined;
}
export interface AdditionalContextEntry {
  kind: AdditionalContextKind;
  /**
   * Optional name for untrusted context, used to label its tool output.
   */
  name?: string | null;
  value: string;
  [k: string]: unknown | undefined;
}
export interface TurnToolOutput {
  /**
   * Delegation and automation prompts require string output. Only an opening prompt can appear in a turn summary. Omit or pass null for legacy detection.
   */
  kind?: FunctionCallOutputKind | null;
  name: string;
  namespace?: string | null;
  output: FunctionCallOutputBody;
  /**
   * Requests retention of this output in the thread's model history.
   */
  retain?: boolean;
  [k: string]: unknown | undefined;
}
export interface TurnSettingsUpdateRequest {
  id: RequestId;
  method: TurnSettingsUpdateRequestMethod;
  params: TurnSettingsUpdateParams;
  [k: string]: unknown | undefined;
}
/**
 * Experimental settings changes for one running turn, not future turns. Unsupported fields are rejected rather than silently ignored. Any live task kind may accept publication. Child sessions and consumers of frozen initial settings are unchanged.
 */
export interface TurnSettingsUpdateParams {
  /**
   * Changes the active turn's reviewer without changing future thread settings. Already captured steps and pending approvals retain their original reviewer.
   */
  approvalsReviewer?: ApprovalsReviewer | null;
  /**
   * Omission or `null` leaves the effort unchanged.
   */
  effort?: ReasoningEffort | null;
  /**
   * Replace the environments for subsequent steps of this turn, not future turns. Omitted/null preserves the selection; [] clears it. An already-started step is unchanged.
   */
  environments?: TurnEnvironmentParams[] | null;
  /**
   * Omission or `null` leaves the model unchanged.
   */
  model?: string | null;
  /**
   * `null` clears the requested tier; omission leaves it unchanged.
   */
  serviceTier?: string | null;
  /**
   * Omission or `null` leaves the summary preference unchanged.
   */
  summary?: ReasoningSummary | null;
  threadId: string;
  turnId: string;
}
export interface TurnSteerRequest {
  id: RequestId;
  method: TurnSteerRequestMethod;
  params: TurnSteerParams;
  [k: string]: unknown | undefined;
}
export interface TurnSteerParams {
  /**
   * Client-provided context fragments keyed by an opaque source identifier. Omit this field or pass `null` to keep the current set. Pass a map to replace the set when the input is delivered, or `{}` to clear it. Clearing the set leaves previously recorded messages in the conversation history.
   */
  additionalContext?: {
    [k: string]: AdditionalContextEntry | undefined;
  } | null;
  clientUserMessageId?: string | null;
  /**
   * Required active turn id precondition. The request fails when it does not match the currently active turn.
   */
  expectedTurnId: string;
  input: UserInput[];
  /**
   * Optional metadata to enrich Codex's ResponsesAPI turn metadata. Replaces unprotected client-provided entries when supplied; an empty map clears them.
   *
   * Entries are flattened into the JSON string sent as `client_metadata["x-codex-turn-metadata"]` on ResponsesAPI HTTP and websocket requests.
   *
   * They are not sent as top-level ResponsesAPI `client_metadata` keys, and reserved keys such as `session_id`, `thread_id`, `turn_id`, and `window_id` cannot be overridden.
   */
  responsesapiClientMetadata?: {
    [k: string]: string | undefined;
  } | null;
  /**
   * Merge entries into the ResponsesAPI turn metadata without removing existing entries. Applied after `responsesapiClientMetadata` if both are provided; reserved keys remain protected.
   */
  responsesapiClientMetadataPatch?: {
    [k: string]: string | undefined;
  } | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface TurnInterruptRequest {
  id: RequestId;
  method: TurnInterruptRequestMethod;
  params: TurnInterruptParams;
  [k: string]: unknown | undefined;
}
export interface TurnInterruptParams {
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeStartRequest {
  id: RequestId;
  method: ThreadRealtimeStartRequestMethod;
  params: ThreadRealtimeStartParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - start a thread-scoped realtime session.
 */
export interface ThreadRealtimeStartParams {
  /**
   * Relays public reasoning summaries as quiet context for realtime V3 delegations. Defaults to false.
   */
  backendReasoningStatus?: boolean;
  /**
   * Leaves Codex response handoffs to the client's explicit append calls instead of forwarding them automatically. Defaults to false.
   */
  clientManagedHandoffs?: boolean | null;
  /**
   * Overrides BEM channel prefixes by `analysis`, `commentary`, or `final`. Omitted channels retain their default uppercase bracketed prefixes.
   */
  codexResponseHandoffChannelPrefixes?: {
    [k: string]: string[] | undefined;
  } | null;
  /**
   * Selects how automatic Codex responses are routed in Frameless Bidi sessions. Omitted values default to `thinking`. Realtime V1 and V2 ignore this setting.
   */
  codexResponseHandoffMode?: CodexResponseHandoffMode | null;
  /**
   * Optional prefix added to automatic Codex response items when `codexResponsesAsItems` is true.
   */
  codexResponseItemPrefix?: string | null;
  /**
   * Sends automatic Codex responses as realtime conversation items instead of handoff appends.
   */
  codexResponsesAsItems?: boolean | null;
  /**
   * Controls whether a realtime V3 delegation produces an acknowledgement filler. Omitted values preserve the Realtime API's default behavior.
   */
  delegationAckFiller?: boolean | null;
  /**
   * Routes any transcript tail remaining at session end through Codex. Defaults to false. TODO: Remove this rollout knob once transcript-tail flushing is always enabled.
   */
  flushTranscriptTailOnSessionEnd?: boolean | null;
  /**
   * Set to false to start without Codex's startup context. Omitted or null includes it.
   */
  includeStartupContext?: boolean | null;
  /**
   * Adds complete role-bearing text items to the initial Frameless Bidi session history. This is only supported by realtime V3 and is sent during session startup. Requests are limited to 128 items and 8,192 estimated text tokens in total.
   */
  initialItems?: ThreadRealtimeInitialItem[] | null;
  /**
   * Overrides the configured realtime model for this session only.
   */
  model?: string | null;
  /**
   * Selects text or audio output for the realtime session.
   */
  outputModality: RealtimeOutputModality;
  prompt?: string | null;
  /**
   * Developer instructions given to the backing Codex model when this realtime session ends.
   */
  realtimeEndInstructions?: string | null;
  realtimeSessionId?: string | null;
  /**
   * Developer instructions given to the backing Codex model when this realtime session starts.
   */
  realtimeStartInstructions?: string | null;
  threadId: string;
  transport?: ThreadRealtimeStartTransport | null;
  /**
   * Overrides the configured realtime protocol version for this session only.
   */
  version?: RealtimeConversationVersion | null;
  /**
   * Client-generated identifier for the product voice session. This is distinct from `realtimeSessionId`.
   */
  voiceSessionId?: string | null;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - role-bearing text item included when a realtime V3 session starts.
 */
export interface ThreadRealtimeInitialItem {
  role: ConversationTextRole;
  text: string;
  [k: string]: unknown | undefined;
}
export interface WebsocketThreadRealtimeStartTransport {
  type: WebsocketThreadRealtimeStartTransportType;
  [k: string]: unknown | undefined;
}
export interface WebrtcThreadRealtimeStartTransport {
  /**
   * SDP offer generated by a WebRTC RTCPeerConnection after configuring audio and the realtime events data channel.
   */
  sdp: string;
  type: WebrtcThreadRealtimeStartTransportType;
  [k: string]: unknown | undefined;
}
export interface ExistingCallThreadRealtimeStartTransport {
  /**
   * Identifier of a realtime call already created and negotiated by the client.
   */
  callId: string;
  type: ExistingCallThreadRealtimeStartTransportType;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeAppendAudioRequest {
  id: RequestId;
  method: ThreadRealtimeAppendAudioRequestMethod;
  params: ThreadRealtimeAppendAudioParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - append audio input to thread realtime.
 */
export interface ThreadRealtimeAppendAudioParams {
  audio: ThreadRealtimeAudioChunk;
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - thread realtime audio chunk.
 */
export interface ThreadRealtimeAudioChunk {
  data: string;
  itemId?: string | null;
  numChannels: number;
  sampleRate: number;
  samplesPerChannel?: number | null;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeAppendTextRequest {
  id: RequestId;
  method: ThreadRealtimeAppendTextRequestMethod;
  params: ThreadRealtimeAppendTextParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - append text input to thread realtime.
 */
export interface ThreadRealtimeAppendTextParams {
  role?: ConversationTextRole & string;
  text: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeAppendSpeechRequest {
  id: RequestId;
  method: ThreadRealtimeAppendSpeechRequestMethod;
  params: ThreadRealtimeAppendSpeechParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - append speakable text to thread realtime.
 */
export interface ThreadRealtimeAppendSpeechParams {
  text: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeStopRequest {
  id: RequestId;
  method: ThreadRealtimeStopRequestMethod;
  params: ThreadRealtimeStopParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - stop thread realtime.
 */
export interface ThreadRealtimeStopParams {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadTimelineListRequest {
  id: RequestId;
  method: ThreadTimelineListRequestMethod;
  params: ThreadTimelineListParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - list ordinary and realtime thread history in rollout order.
 */
export interface ThreadTimelineListParams {
  cursor?: string | null;
  limit?: number | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeListRequest {
  id: RequestId;
  method: ThreadRealtimeListRequestMethod;
  params: ThreadRealtimeListParams;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeListParams {
  afterPosition?: number | null;
  cursor?: string | null;
  /**
   * A required exact event ID, such as a completed item's acknowledgement. Returns pending until projected. Explicit filters can exclude a known event.
   */
  eventId?: string | null;
  /**
   * Inclusive canonical observation time lower bound.
   */
  fromObservedAtMs?: number | null;
  limit?: number | null;
  /**
   * Defaults to canonical observation time.
   */
  order?: ThreadRealtimeOrder | null;
  /**
   * Return pending until the projection includes this committed position.
   */
  requiredThroughPosition?: number | null;
  sessionId?: string | null;
  /**
   * Exclusive committed position delimiting an immutable snapshot.
   */
  snapshotEnd?: number | null;
  threadId: string;
  /**
   * Exclusive canonical observation time upper bound.
   */
  toObservedAtMs?: number | null;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeListVoicesRequest {
  id: RequestId;
  method: ThreadRealtimeListVoicesRequestMethod;
  params: ThreadRealtimeListVoicesParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - list voices supported by thread realtime.
 */
export interface ThreadRealtimeListVoicesParams {
  [k: string]: unknown | undefined;
}
export interface ReviewStartRequest {
  id: RequestId;
  method: ReviewStartRequestMethod;
  params: ReviewStartParams;
  [k: string]: unknown | undefined;
}
export interface ReviewStartParams {
  /**
   * Reviews run inline on the supplied thread. Omit this field or pass `inline`. To review on a separate thread, start a thread first and use its id.
   */
  delivery?: ReviewDelivery | null;
  target: ReviewTarget;
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * Review the working tree: staged, unstaged, and untracked files.
 */
export interface UncommittedChangesReviewTarget {
  type: UncommittedChangesReviewTargetType;
  [k: string]: unknown | undefined;
}
/**
 * Review changes between the current branch and the given base branch.
 */
export interface BaseBranchReviewTarget {
  branch: string;
  type: BaseBranchReviewTargetType;
  [k: string]: unknown | undefined;
}
/**
 * Review the changes introduced by a specific commit.
 */
export interface CommitReviewTarget {
  sha: string;
  /**
   * Optional human-readable label (e.g., commit subject) for UIs.
   */
  title?: string | null;
  type: CommitReviewTargetType;
  [k: string]: unknown | undefined;
}
/**
 * Arbitrary instructions, equivalent to the old free-form prompt.
 */
export interface CustomReviewTarget {
  instructions: string;
  type: CustomReviewTargetType;
  [k: string]: unknown | undefined;
}
export interface ModelListRequest {
  id: RequestId;
  method: ModelListRequestMethod;
  params: ModelListParams;
  [k: string]: unknown | undefined;
}
export interface ModelListParams {
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * When true, include models that are hidden from the default picker list.
   */
  includeHidden?: boolean | null;
  /**
   * Optional page size; defaults to a reasonable server-side value.
   */
  limit?: number | null;
  /**
   * List models for this configured provider instead of the app-server default.
   */
  modelProvider?: string | null;
  [k: string]: unknown | undefined;
}
export interface AccountGatewayOAuthReadRequest {
  id: RequestId;
  method: AccountGatewayOAuthReadRequestMethod;
  params?: GatewayOAuthReadParams | null;
  [k: string]: unknown | undefined;
}
/**
 * Read credential readiness for a configured provider without starting browser login.
 */
export interface GatewayOAuthReadParams {
  /**
   * Defaults to the current provider when omitted.
   */
  modelProvider?: string | null;
  [k: string]: unknown | undefined;
}
export interface AccountGatewayOAuthLoginRequest {
  id: RequestId;
  method: AccountGatewayOAuthLoginRequestMethod;
  params?: GatewayOAuthLoginParams | null;
  [k: string]: unknown | undefined;
}
/**
 * Authorize a configured service without changing the selected model provider.
 */
export interface GatewayOAuthLoginParams {
  /**
   * Select device authorization when the server advertises support for it.
   */
  deviceAuth?: boolean;
  /**
   * Defaults to the current provider when omitted.
   */
  modelProvider?: string | null;
  /**
   * Available only on `--startup-oauth`. Mutually exclusive with `modelProvider`.
   */
  target?: GatewayOAuthTarget | null;
  [k: string]: unknown | undefined;
}
export interface ConfigServerGatewayOAuthTarget {
  kind: "configServer";
  [k: string]: unknown | undefined;
}
export interface AccountGatewayOAuthCancelRequest {
  id: RequestId;
  method: AccountGatewayOAuthCancelRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface ModelProviderListRequest {
  id: RequestId;
  method: ModelProviderListRequestMethod;
  params: ModelProviderListParams;
  [k: string]: unknown | undefined;
}
export interface ModelProviderListParams {
  [k: string]: unknown | undefined;
}
export interface ModelProviderConfigWriteRequest {
  id: RequestId;
  method: ModelProviderConfigWriteRequestMethod;
  params: ModelProviderConfigWriteParams;
  [k: string]: unknown | undefined;
}
export interface ModelProviderConfigWriteParams {
  settings: ProviderSettingsPatch;
}
export interface CustomGatewayProviderSettingsPatch {
  baseUrl?: string | null;
  envKey?: string | null;
  name?: string;
  /**
   * Omit or pass null to allocate a new custom provider ID.
   */
  providerId?: string | null;
  type: CustomGatewayProviderSettingsPatchType;
}
/**
 * AWS configuration fields for built-in Bedrock providers.
 */
export interface BedrockProviderSettingsPatch {
  profile?: string | null;
  providerId: BedrockProviderId;
  region?: string | null;
  type: BedrockProviderSettingsPatchType;
}
/**
 * GCP configuration fields. Credential-file paths refer to the app-server host.
 */
export interface GcpProviderSettingsPatch {
  credentialFile?: string | null;
  location?: string | null;
  projectId?: string | null;
  providerId: GcpProviderId;
  type: GcpProviderSettingsPatchType;
}
export interface ModelProviderDefaultSetRequest {
  id: RequestId;
  method: ModelProviderDefaultSetRequestMethod;
  params: ModelProviderDefaultSetParams;
  [k: string]: unknown | undefined;
}
export interface ModelProviderDefaultSetParams {
  /**
   * Configured provider to use by default for new threads and unscoped model lists.
   */
  providerId: string;
  [k: string]: unknown | undefined;
}
export interface ModelProviderCapabilitiesReadRequest {
  id: RequestId;
  method: ModelProviderCapabilitiesReadRequestMethod;
  params: ModelProviderCapabilitiesReadParams;
  [k: string]: unknown | undefined;
}
export interface ModelProviderCapabilitiesReadParams {
  [k: string]: unknown | undefined;
}
export interface ExperimentalFeatureListRequest {
  id: RequestId;
  method: ExperimentalFeatureListRequestMethod;
  params: ExperimentalFeatureListParams;
  [k: string]: unknown | undefined;
}
export interface ExperimentalFeatureListParams {
  /**
   * Return this page in `states` instead of `data`, keeping any display text.
   */
  compact?: boolean | null;
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Optional page size; defaults to a reasonable server-side value.
   */
  limit?: number | null;
  /**
   * Restrict the catalog to these names before pagination. Unknown names are ignored.
   */
  names?: string[] | null;
  /**
   * Optional loaded thread id. Pass this when showing feature state for an existing thread so enablement is computed from that thread's refreshed config, including project-local config for the thread's cwd.
   */
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface PermissionProfileListRequest {
  id: RequestId;
  method: PermissionProfileListRequestMethod;
  params: PermissionProfileListParams;
  [k: string]: unknown | undefined;
}
export interface PermissionProfileListParams {
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Optional working directory to resolve project config layers.
   */
  cwd?: string | null;
  /**
   * Optional page size; defaults to the full result set.
   */
  limit?: number | null;
  [k: string]: unknown | undefined;
}
export interface ExperimentalFeatureEnablementSetRequest {
  id: RequestId;
  method: ExperimentalFeatureEnablementSetRequestMethod;
  params: ExperimentalFeatureEnablementSetParams;
  [k: string]: unknown | undefined;
}
export interface ExperimentalFeatureEnablementSetParams {
  /**
   * Process-wide runtime feature enablement keyed by canonical feature name.
   *
   * Only named features are updated. Omitted features are left unchanged. Send an empty map for a no-op.
   */
  enablement: {
    [k: string]: boolean | undefined;
  };
  [k: string]: unknown | undefined;
}
export interface RemoteControlEnableRequest {
  id: RequestId;
  method: RemoteControlEnableRequestMethod;
  params?: RemoteControlEnableParams | null;
  [k: string]: unknown | undefined;
}
export interface RemoteControlEnableParams {
  ephemeral?: boolean;
  [k: string]: unknown | undefined;
}
export interface RemoteControlDisableRequest {
  id: RequestId;
  method: RemoteControlDisableRequestMethod;
  params?: RemoteControlDisableParams | null;
  [k: string]: unknown | undefined;
}
export interface RemoteControlDisableParams {
  ephemeral?: boolean;
  [k: string]: unknown | undefined;
}
export interface RemoteControlStatusReadRequest {
  id: RequestId;
  method: RemoteControlStatusReadRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface RemoteControlPairingStartRequest {
  id: RequestId;
  method: RemoteControlPairingStartRequestMethod;
  params: RemoteControlPairingStartParams;
  [k: string]: unknown | undefined;
}
export interface RemoteControlPairingStartParams {
  manualCode?: boolean;
  [k: string]: unknown | undefined;
}
export interface RemoteControlPairingStatusRequest {
  id: RequestId;
  method: RemoteControlPairingStatusRequestMethod;
  params: RemoteControlPairingStatusParams;
  [k: string]: unknown | undefined;
}
export interface RemoteControlPairingStatusParams {
  manualPairingCode?: string | null;
  pairingCode?: string | null;
  [k: string]: unknown | undefined;
}
export interface RemoteControlClientListRequest {
  id: RequestId;
  method: RemoteControlClientListRequestMethod;
  params: RemoteControlClientsListParams;
  [k: string]: unknown | undefined;
}
export interface RemoteControlClientsListParams {
  cursor?: string | null;
  environmentId: string;
  limit?: number | null;
  order?: RemoteControlClientsListOrder | null;
  [k: string]: unknown | undefined;
}
export interface RemoteControlClientRevokeRequest {
  id: RequestId;
  method: RemoteControlClientRevokeRequestMethod;
  params: RemoteControlClientsRevokeParams;
  [k: string]: unknown | undefined;
}
export interface RemoteControlClientsRevokeParams {
  clientId: string;
  environmentId: string;
  [k: string]: unknown | undefined;
}
/**
 * Lists collaboration mode presets.
 */
export interface CollaborationModeListRequest {
  id: RequestId;
  method: CollaborationModeListRequestMethod;
  params: CollaborationModeListParams;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - list collaboration mode presets.
 */
export interface CollaborationModeListParams {
  [k: string]: unknown | undefined;
}
/**
 * Test-only method used to validate experimental gating.
 */
export interface MockExperimentalMethodRequest {
  id: RequestId;
  method: MockExperimentalMethodRequestMethod;
  params: MockExperimentalMethodParams;
  [k: string]: unknown | undefined;
}
export interface MockExperimentalMethodParams {
  /**
   * Test-only payload field.
   */
  value?: string | null;
  [k: string]: unknown | undefined;
}
/**
 * Adds or replaces a remote environment by id for later selection.
 */
export interface EnvironmentAddRequest {
  id: RequestId;
  method: EnvironmentAddRequestMethod;
  params: EnvironmentAddParams;
  [k: string]: unknown | undefined;
}
export interface EnvironmentAddParams {
  /**
   * Optional raw bearer token for executor authentication, including reconnects. Requires a secure transport or a loopback destination.
   */
  authBearerToken?: string | null;
  /**
   * Optional WebSocket connection timeout. The server default applies when omitted.
   */
  connectTimeoutMs?: number | null;
  environmentId: string;
  execServerUrl: string;
  /**
   * Required skills supplied by this environment, checked before model inference.
   */
  skills?: EnvironmentSkillsParams | null;
  /**
   * Optional X-Request-ID for the direct WebSocket upgrade, including reconnects. Requires a secure transport or a loopback destination.
   */
  websocketRequestId?: string | null;
  [k: string]: unknown | undefined;
}
export interface EnvironmentSkillsParams {
  /**
   * Exact catalog names that must be available from this environment.
   */
  required?: string[] | null;
  [k: string]: unknown | undefined;
}
/**
 * Reads information from a configured execution environment.
 */
export interface EnvironmentInfoRequest {
  id: RequestId;
  method: EnvironmentInfoRequestMethod;
  params: EnvironmentInfoParams;
  [k: string]: unknown | undefined;
}
export interface EnvironmentInfoParams {
  environmentId: string;
  [k: string]: unknown | undefined;
}
/**
 * Reads the current status of a configured execution environment.
 */
export interface EnvironmentStatusRequest {
  id: RequestId;
  method: EnvironmentStatusRequestMethod;
  params: EnvironmentStatusParams;
  [k: string]: unknown | undefined;
}
/**
 * Parameters for reading the current status of one configured environment.
 */
export interface EnvironmentStatusParams {
  /**
   * Environment id to inspect.
   */
  environmentId: string;
  [k: string]: unknown | undefined;
}
export interface McpServerOauthLoginRequest {
  id: RequestId;
  method: McpServerOauthLoginRequestMethod;
  params: McpServerOauthLoginParams;
  [k: string]: unknown | undefined;
}
export interface McpServerOauthLoginParams {
  /**
   * Registration strategy for this login only; omission selects automatic discovery.
   */
  clientRegistration?: McpServerOauthClientRegistration | null;
  /**
   * Exact registration scope; omission preserves legacy name-only selection.
   */
  environmentId?: string | null;
  name: string;
  scopes?: string[] | null;
  threadId?: string | null;
  timeoutSecs?: number | null;
  [k: string]: unknown | undefined;
}
export interface ConfigMcpServerReloadRequest {
  id: RequestId;
  method: ConfigMcpServerReloadRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface McpServerStatusListRequest {
  id: RequestId;
  method: McpServerStatusListRequestMethod;
  params: ListMcpServerStatusParams;
  [k: string]: unknown | undefined;
}
export interface ListMcpServerStatusParams {
  /**
   * Return only tools whose `_meta.connector_id` or `_meta.connectorId` equals this ID. Selected servers with no matching tools still appear on the page.
   */
  connectorId?: string | null;
  /**
   * Opaque pagination cursor returned by a previous call.
   */
  cursor?: string | null;
  /**
   * Controls how much MCP inventory data to fetch for each server. Defaults to `Full` when omitted.
   */
  detail?: McpServerStatusDetail | null;
  /**
   * Select this environment's registration. Requires `serverName` and `threadId`. When omitted, a named request uses the same server as older clients.
   */
  environmentId?: string | null;
  /**
   * Optional page size; defaults to a server-defined value.
   */
  limit?: number | null;
  /**
   * Limit discovery to one server. With a thread ID, reuse that thread's MCP connection.
   */
  serverName?: string | null;
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface McpServerResourceReadRequest {
  id: RequestId;
  method: McpServerResourceReadRequestMethod;
  params: McpResourceReadParams;
  [k: string]: unknown | undefined;
}
export interface McpResourceReadParams {
  /**
   * Additional MCP request metadata. Account and turn routing keys are reserved.
   */
  _meta?: {
    [k: string]: unknown | undefined;
  } | null;
  connectorId?: string | null;
  /**
   * Exact registration scope; omission preserves legacy name-only selection.
   */
  environmentId?: string | null;
  /**
   * Originating MCP tool call used to select the resource's app.
   */
  originCallId?: string | null;
  server: string;
  /**
   * Explicit hosted app/account. Omit to retain legacy resource discovery.
   */
  target?: McpResourceReadTarget | null;
  threadId?: string | null;
  uri: string;
  [k: string]: unknown | undefined;
}
export interface McpResourceReadTarget {
  connectorId: string;
  /**
   * Null explicitly requests no-auth access, subject to the app's resource policy.
   */
  linkId: string | null;
  [k: string]: unknown | undefined;
}
export interface McpServerEventStreamStartRequest {
  id: RequestId;
  method: McpServerEventStreamStartRequestMethod;
  params: McpServerEventStreamStartParams;
  [k: string]: unknown | undefined;
}
export interface McpServerEventStreamStartParams {
  _meta?: unknown;
  arguments: unknown;
  name: string;
  server: string;
  subscriptionId: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface McpServerEventStreamStopRequest {
  id: RequestId;
  method: McpServerEventStreamStopRequestMethod;
  params: McpServerEventStreamStopParams;
  [k: string]: unknown | undefined;
}
export interface McpServerEventStreamStopParams {
  subscriptionId: string;
  [k: string]: unknown | undefined;
}
export interface McpServerToolCallRequest {
  id: RequestId;
  method: McpServerToolCallRequestMethod;
  params: McpServerToolCallParams;
  [k: string]: unknown | undefined;
}
export interface McpServerToolCallParams {
  _meta?: unknown;
  arguments?: unknown;
  /**
   * Exact registration scope; omission preserves legacy name-only selection.
   */
  environmentId?: string | null;
  server: string;
  threadId: string;
  tool: string;
  [k: string]: unknown | undefined;
}
export interface WindowsSandboxSetupStartRequest {
  id: RequestId;
  method: WindowsSandboxSetupStartRequestMethod;
  params: WindowsSandboxSetupStartParams;
  [k: string]: unknown | undefined;
}
export interface WindowsSandboxSetupStartParams {
  cwd?: AbsolutePathBuf | null;
  mode: WindowsSandboxSetupMode;
  [k: string]: unknown | undefined;
}
export interface WindowsSandboxReadinessRequest {
  id: RequestId;
  method: WindowsSandboxReadinessRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface AccountLoginStartRequest {
  id: RequestId;
  method: AccountLoginStartRequestMethod;
  params: LoginAccountParams;
  [k: string]: unknown | undefined;
}
export interface ApiKeyLoginAccountParams {
  apiKey: string;
  type: ApiKeyLoginAccountParamsType;
  [k: string]: unknown | undefined;
}
export interface ChatgptLoginAccountParams {
  appBrand?: LoginAppBrand | null;
  codexStreamlinedLogin?: boolean;
  type: ChatgptLoginAccountParamsType;
  useHostedLoginSuccessPage?: boolean;
  [k: string]: unknown | undefined;
}
export interface ChatgptDeviceCodeLoginAccountParams {
  type: ChatgptDeviceCodeLoginAccountParamsType;
  [k: string]: unknown | undefined;
}
/**
 * [UNSTABLE] FOR OPENAI INTERNAL USE ONLY - DO NOT USE. The access token must contain the same scopes that Codex-managed ChatGPT auth tokens have.
 */
export interface ChatgptAuthTokensLoginAccountParams {
  /**
   * Access token (JWT) supplied by the client. This token is used for backend API requests and email extraction.
   */
  accessToken: string;
  /**
   * Workspace/account identifier supplied by the client.
   */
  chatgptAccountId: string;
  /**
   * Optional plan type supplied by the client.
   *
   * When `null`, Codex attempts to derive the plan type from access-token claims. If unavailable, the plan defaults to `unknown`.
   */
  chatgptPlanType?: string | null;
  type: ChatgptAuthTokensLoginAccountParamsType;
  [k: string]: unknown | undefined;
}
/**
 * [UNSTABLE] Managed Amazon Bedrock login is experimental.
 */
export interface AmazonBedrockLoginAccountParams {
  apiKey: string;
  /**
   * Defaults to Amazon Bedrock Mantle when omitted.
   */
  providerId?: BedrockProviderId | null;
  region: string;
  type: AmazonBedrockLoginAccountParamsType;
  [k: string]: unknown | undefined;
}
/**
 * [UNSTABLE] Managed Amazon Bedrock AWS access key login is experimental.
 */
export interface AmazonBedrockAccessKeysLoginAccountParams {
  accessKeyId: string;
  /**
   * Defaults to Amazon Bedrock Mantle when omitted.
   */
  providerId?: BedrockProviderId | null;
  region: string;
  secretAccessKey: string;
  sessionToken?: string | null;
  type: AmazonBedrockAccessKeysLoginAccountParamsType;
  [k: string]: unknown | undefined;
}
export interface AccountBedrockDiscoverRequest {
  id: RequestId;
  method: AccountBedrockDiscoverRequestMethod;
  params: BedrockDiscoverParams;
  [k: string]: unknown | undefined;
}
export interface BedrockDiscoverParams {
  [k: string]: unknown | undefined;
}
export interface AccountBedrockSetupRequest {
  id: RequestId;
  method: AccountBedrockSetupRequestMethod;
  params: BedrockSetupParams;
  [k: string]: unknown | undefined;
}
export interface ProfileBedrockSetupParams {
  profile: string;
  /**
   * Defaults to Amazon Bedrock Mantle when omitted.
   */
  providerId?: BedrockProviderId | null;
  region: string;
  type: ProfileBedrockSetupParamsType;
  [k: string]: unknown | undefined;
}
export interface EnvironmentBedrockSetupParams {
  /**
   * Defaults to Amazon Bedrock Mantle when omitted.
   */
  providerId?: BedrockProviderId | null;
  region: string;
  type: EnvironmentBedrockSetupParamsType;
  [k: string]: unknown | undefined;
}
export interface AccountGcpSetupRequest {
  id: RequestId;
  method: AccountGcpSetupRequestMethod;
  params: GcpSetupParams;
  [k: string]: unknown | undefined;
}
export interface GcpSetupParams {
  /**
   * Absolute path to a credential file on the app-server host. Omit or pass `null` to clear the active user configuration's override and use ADC. If another configuration layer would still supply a credential file, setup fails without saving changes.
   */
  credentialFile?: string | null;
  /**
   * Vertex AI location. Omission or null selects `global`.
   */
  location?: string | null;
  projectId: string;
  [k: string]: unknown | undefined;
}
export interface AccountBedrockCheckGovCloudRequirementsRequest {
  id: RequestId;
  method: AccountBedrockCheckGovCloudRequirementsRequestMethod;
  params: BedrockCheckGovCloudRequirementsParams;
  [k: string]: unknown | undefined;
}
export interface BedrockCheckGovCloudRequirementsParams {
  [k: string]: unknown | undefined;
}
export interface AccountLoginCancelRequest {
  id: RequestId;
  method: AccountLoginCancelRequestMethod;
  params: CancelLoginAccountParams;
  [k: string]: unknown | undefined;
}
export interface CancelLoginAccountParams {
  loginId: string;
  [k: string]: unknown | undefined;
}
export interface AccountSessionAddRequest {
  id: RequestId;
  method: AccountSessionAddRequestMethod;
  params: AccountSessionsAddParams;
  [k: string]: unknown | undefined;
}
export interface AccountSessionsAddParams {
  switchToAddedAccount?: boolean;
  [k: string]: unknown | undefined;
}
export interface AccountSessionListRequest {
  id: RequestId;
  method: AccountSessionListRequestMethod;
  params: AccountSessionsListParams;
  [k: string]: unknown | undefined;
}
export interface AccountSessionsListParams {
  refreshWorkspaceMetadata?: boolean;
  [k: string]: unknown | undefined;
}
export interface AccountSessionSwitchRequest {
  id: RequestId;
  method: AccountSessionSwitchRequestMethod;
  params: AccountSessionsSwitchParams;
  [k: string]: unknown | undefined;
}
export interface AccountSessionsSwitchParams {
  /**
   * Workspace to select within that login; this is not a user identifier.
   */
  accountId: string;
  /**
   * Allow Core to start browser sign-in if this session needs SSO for the workspace.
   */
  allowBrowserLogin?: boolean;
  /**
   * Opaque saved-login identifier returned by accountSession/list.
   */
  sessionId: string;
  [k: string]: unknown | undefined;
}
export interface AccountLogoutRequest {
  id: RequestId;
  method: AccountLogoutRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface AccountSecuritySetupReadRequest {
  id: RequestId;
  method: AccountSecuritySetupReadRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface AccountRateLimitsReadRequest {
  id: RequestId;
  method: AccountRateLimitsReadRequestMethod;
  params?: GetAccountRateLimitsParams | null;
  [k: string]: unknown | undefined;
}
/**
 * Provider selection and client capabilities for an account rate-limit read.
 */
export interface GetAccountRateLimitsParams {
  /**
   * Skip the separate reset-credit detail lookup for background usage polls. The usage response still includes the available count; omitted/false preserves detailed reads.
   */
  excludeResetCreditDetails?: boolean;
  /**
   * The client supports automatic Luna Reserve fallback. For eligible ChatGPT CLI users, allow the backend to record experiment exposure after ordinary usage is blocked.
   */
  supportsLunaReserve?: boolean;
  /**
   * Use the loaded thread's provider for this account-wide read. Omit for the default provider.
   */
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface AccountRateLimitResetCreditConsumeRequest {
  id: RequestId;
  method: AccountRateLimitResetCreditConsumeRequestMethod;
  params: ConsumeAccountRateLimitResetCreditParams;
  [k: string]: unknown | undefined;
}
export interface ConsumeAccountRateLimitResetCreditParams {
  /**
   * Opaque reset-credit identifier to redeem. When omitted, the backend selects the next available credit.
   */
  creditId?: string | null;
  /**
   * Identifies one logical reset attempt. A UUID is recommended; reuse the same value when retrying that attempt.
   */
  idempotencyKey: string;
  [k: string]: unknown | undefined;
}
export interface AccountUsageReadRequest {
  id: RequestId;
  method: AccountUsageReadRequestMethod;
  params?: GetAccountTokenUsageParams | null;
  [k: string]: unknown | undefined;
}
export interface GetAccountTokenUsageParams {
  /**
   * When present, read estimated usage for this thread instead of account-wide token activity.
   */
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface AccountVoiceSettingsReadRequest {
  id: RequestId;
  method: AccountVoiceSettingsReadRequestMethod;
  params?: AccountVoiceSettingsReadParams | null;
  [k: string]: unknown | undefined;
}
export interface AccountVoiceSettingsReadParams {
  spokenLanguage?: string | null;
  [k: string]: unknown | undefined;
}
export interface AccountVoiceSettingsWriteRequest {
  id: RequestId;
  method: AccountVoiceSettingsWriteRequestMethod;
  params: AccountVoiceSettingsWriteParams;
  [k: string]: unknown | undefined;
}
export interface AccountVoiceSettingsWriteParams {
  voice: string;
  [k: string]: unknown | undefined;
}
export interface AccountWorkspaceMessagesReadRequest {
  id: RequestId;
  method: AccountWorkspaceMessagesReadRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface AccountOrganizationMessagesDismissRequest {
  id: RequestId;
  method: AccountOrganizationMessagesDismissRequestMethod;
  params: DismissOrganizationMessageParams;
  [k: string]: unknown | undefined;
}
export interface DismissOrganizationMessageParams {
  messageId: string;
  scopeId: string;
  [k: string]: unknown | undefined;
}
export interface AccountSendAddCreditsNudgeEmailRequest {
  id: RequestId;
  method: AccountSendAddCreditsNudgeEmailRequestMethod;
  params: SendAddCreditsNudgeEmailParams;
  [k: string]: unknown | undefined;
}
export interface SendAddCreditsNudgeEmailParams {
  creditType: AddCreditsNudgeCreditType;
  [k: string]: unknown | undefined;
}
export interface FeedbackUploadRequest {
  id: RequestId;
  method: FeedbackUploadRequestMethod;
  params: FeedbackUploadParams;
  [k: string]: unknown | undefined;
}
export interface FeedbackUploadParams {
  classification: string;
  extraLogFiles?: string[] | null;
  includeLogs?: boolean;
  /**
   * Direct CLI /feedback submission requesting access to available model requests and responses through tags.turn_id in threadId. Sharing is best effort and requires includeLogs to be true and the thread to be loaded. tags.turn_id must be the UUID of a turn that is running or in the available recent history.
   */
  modelRequestShare?: FeedbackModelRequestShare | null;
  reason?: string | null;
  tags?: {
    [k: string]: string | undefined;
  } | null;
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface FeedbackModelRequestShare {
  chatgptAccountId: string;
  /**
   * The user and workspace from account/read when the customer opened feedback.
   */
  userId: string;
  [k: string]: unknown | undefined;
}
export interface FeedbackSaveRequest {
  id: RequestId;
  method: FeedbackSaveRequestMethod;
  params: FeedbackSaveParams;
  [k: string]: unknown | undefined;
}
export interface FeedbackSaveParams {
  classification: string;
  extraLogFiles?: string[] | null;
  includeLogs?: boolean;
  reason?: string | null;
  /**
   * Absolute, previously unused ZIP path on the app-server host. The caller owns this file, including after a disconnected RPC.
   */
  savePath: LegacyAppPathString;
  tags?: {
    [k: string]: string | undefined;
  } | null;
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
/**
 * Execute a standalone command (argv vector) under the server's sandbox.
 */
export interface CommandExecRequest {
  id: RequestId;
  method: CommandExecRequestMethod;
  params: CommandExecParams;
  [k: string]: unknown | undefined;
}
/**
 * Run a standalone command (argv vector) in the server sandbox without creating a thread or turn.
 *
 * The final `command/exec` response is deferred until the process exits and is sent only after all `command/exec/outputDelta` notifications for that connection have been emitted.
 */
export interface CommandExecParams {
  /**
   * Command argv vector. Empty arrays are rejected.
   */
  command: string[];
  /**
   * Optional working directory. Defaults to the server cwd.
   */
  cwd?: string | null;
  /**
   * Disable stdout/stderr capture truncation for this request.
   *
   * Cannot be combined with `outputBytesCap`.
   */
  disableOutputCap?: boolean;
  /**
   * Disable the timeout entirely for this request.
   *
   * Cannot be combined with `timeoutMs`.
   */
  disableTimeout?: boolean;
  /**
   * Optional environment overrides merged into the server-computed environment.
   *
   * Matching names override inherited values. Set a key to `null` to unset an inherited variable.
   */
  env?: {
    [k: string]: (string | null) | undefined;
  } | null;
  /**
   * Optional per-stream stdout/stderr capture cap in bytes.
   *
   * When omitted, the server default applies. Cannot be combined with `disableOutputCap`.
   */
  outputBytesCap?: number | null;
  /**
   * Optional active permissions profile id for this command.
   *
   * Defaults to the user's configured permissions when omitted. Cannot be combined with `sandboxPolicy`.
   */
  permissionProfile?: string | null;
  /**
   * Optional client-supplied, connection-scoped process id.
   *
   * Required for `tty`, `streamStdin`, `streamStdoutStderr`, and follow-up `command/exec/write`, `command/exec/resize`, and `command/exec/terminate` calls. When omitted, buffered execution gets an internal id that is not exposed to the client.
   */
  processId?: string | null;
  /**
   * Optional sandbox policy for this command.
   *
   * Uses the same shape as thread/turn execution sandbox configuration and defaults to the user's configured policy when omitted. Cannot be combined with `permissionProfile`.
   */
  sandboxPolicy?: SandboxPolicy | null;
  /**
   * Optional initial PTY size in character cells. Only valid when `tty` is true.
   */
  size?: CommandExecTerminalSize | null;
  /**
   * Allow follow-up `command/exec/write` requests to write stdin bytes.
   *
   * Requires a client-supplied `processId`.
   */
  streamStdin?: boolean;
  /**
   * Stream stdout/stderr via `command/exec/outputDelta` notifications.
   *
   * Streamed bytes are not duplicated into the final response and require a client-supplied `processId`.
   */
  streamStdoutStderr?: boolean;
  /**
   * Optional timeout in milliseconds.
   *
   * When omitted, the server default applies. Cannot be combined with `disableTimeout`.
   */
  timeoutMs?: number | null;
  /**
   * Enable PTY mode.
   *
   * This implies `streamStdin` and `streamStdoutStderr`.
   */
  tty?: boolean;
  [k: string]: unknown | undefined;
}
/**
 * PTY size in character cells for `command/exec` PTY sessions.
 */
export interface CommandExecTerminalSize {
  /**
   * Terminal width in character cells.
   */
  cols: number;
  /**
   * Terminal height in character cells.
   */
  rows: number;
  [k: string]: unknown | undefined;
}
/**
 * Write stdin bytes to a running `command/exec` session or close stdin.
 */
export interface CommandExecWriteRequest {
  id: RequestId;
  method: CommandExecWriteRequestMethod;
  params: CommandExecWriteParams;
  [k: string]: unknown | undefined;
}
/**
 * Write stdin bytes to a running `command/exec` session, close stdin, or both.
 */
export interface CommandExecWriteParams {
  /**
   * Close stdin after writing `deltaBase64`, if present.
   */
  closeStdin?: boolean;
  /**
   * Optional base64-encoded stdin bytes to write.
   */
  deltaBase64?: string | null;
  /**
   * Client-supplied, connection-scoped `processId` from the original `command/exec` request.
   */
  processId: string;
  [k: string]: unknown | undefined;
}
/**
 * Terminate a running `command/exec` session by client-supplied `processId`.
 */
export interface CommandExecTerminateRequest {
  id: RequestId;
  method: CommandExecTerminateRequestMethod;
  params: CommandExecTerminateParams;
  [k: string]: unknown | undefined;
}
/**
 * Terminate a running `command/exec` session.
 */
export interface CommandExecTerminateParams {
  /**
   * Client-supplied, connection-scoped `processId` from the original `command/exec` request.
   */
  processId: string;
  [k: string]: unknown | undefined;
}
/**
 * Resize a running PTY-backed `command/exec` session by client-supplied `processId`.
 */
export interface CommandExecResizeRequest {
  id: RequestId;
  method: CommandExecResizeRequestMethod;
  params: CommandExecResizeParams;
  [k: string]: unknown | undefined;
}
/**
 * Resize a running PTY-backed `command/exec` session.
 */
export interface CommandExecResizeParams {
  /**
   * Client-supplied, connection-scoped `processId` from the original `command/exec` request.
   */
  processId: string;
  /**
   * New PTY size in character cells.
   */
  size: CommandExecTerminalSize;
  [k: string]: unknown | undefined;
}
/**
 * Spawn a standalone process (argv vector) without a Codex sandbox.
 */
export interface ProcessSpawnRequest {
  id: RequestId;
  method: ProcessSpawnRequestMethod;
  params: ProcessSpawnParams;
  [k: string]: unknown | undefined;
}
/**
 * Spawn a standalone process (argv vector) without a Codex sandbox on the host where the app server is running.
 *
 * `process/spawn` returns after the process has started and the connection-scoped `processHandle` has been registered. Process output and exit are reported via `process/outputDelta` and `process/exited` notifications.
 */
export interface ProcessSpawnParams {
  /**
   * Command argv vector. Empty arrays are rejected.
   */
  command: string[];
  /**
   * Absolute working directory for the process.
   */
  cwd: AbsolutePathBuf;
  /**
   * Optional environment overrides merged into the app-server process environment.
   *
   * Matching names override inherited values. Set a key to `null` to unset an inherited variable.
   */
  env?: {
    [k: string]: (string | null) | undefined;
  } | null;
  /**
   * Optional per-stream stdout/stderr capture cap in bytes.
   *
   * When omitted, the server default applies. Set to `null` to disable the cap.
   */
  outputBytesCap?: number | null;
  /**
   * Client-supplied, connection-scoped process handle.
   *
   * Duplicate active handles are rejected on the same connection. The same handle can be reused after the prior process exits.
   */
  processHandle: string;
  /**
   * Optional initial PTY size in character cells. Only valid when `tty` is true.
   */
  size?: ProcessTerminalSize | null;
  /**
   * Allow follow-up `process/writeStdin` requests to write stdin bytes.
   */
  streamStdin?: boolean;
  /**
   * Stream stdout/stderr via `process/outputDelta` notifications.
   *
   * Streamed bytes are not duplicated into the `process/exited` notification.
   */
  streamStdoutStderr?: boolean;
  /**
   * Optional timeout in milliseconds.
   *
   * When omitted, the server default applies. Set to `null` to disable the timeout.
   */
  timeoutMs?: number | null;
  /**
   * Enable PTY mode.
   *
   * This implies `streamStdin` and `streamStdoutStderr`.
   */
  tty?: boolean;
  [k: string]: unknown | undefined;
}
/**
 * PTY size in character cells for `process/spawn` PTY sessions.
 */
export interface ProcessTerminalSize {
  /**
   * Terminal width in character cells.
   */
  cols: number;
  /**
   * Terminal height in character cells.
   */
  rows: number;
  [k: string]: unknown | undefined;
}
/**
 * Write stdin bytes to a running `process/spawn` session or close stdin.
 */
export interface ProcessWriteStdinRequest {
  id: RequestId;
  method: ProcessWriteStdinRequestMethod;
  params: ProcessWriteStdinParams;
  [k: string]: unknown | undefined;
}
/**
 * Write stdin bytes to a running `process/spawn` session, close stdin, or both.
 */
export interface ProcessWriteStdinParams {
  /**
   * Close stdin after writing `deltaBase64`, if present.
   */
  closeStdin?: boolean;
  /**
   * Optional base64-encoded stdin bytes to write.
   */
  deltaBase64?: string | null;
  /**
   * Client-supplied, connection-scoped `processHandle` from `process/spawn`.
   */
  processHandle: string;
  [k: string]: unknown | undefined;
}
/**
 * Terminate a running `process/spawn` session by client-supplied `processHandle`.
 */
export interface ProcessKillRequest {
  id: RequestId;
  method: ProcessKillRequestMethod;
  params: ProcessKillParams;
  [k: string]: unknown | undefined;
}
/**
 * Terminate a running `process/spawn` session.
 */
export interface ProcessKillParams {
  /**
   * Client-supplied, connection-scoped `processHandle` from `process/spawn`.
   */
  processHandle: string;
  [k: string]: unknown | undefined;
}
/**
 * Resize a running PTY-backed `process/spawn` session by client-supplied `processHandle`.
 */
export interface ProcessResizePtyRequest {
  id: RequestId;
  method: ProcessResizePtyRequestMethod;
  params: ProcessResizePtyParams;
  [k: string]: unknown | undefined;
}
/**
 * Resize a running PTY-backed `process/spawn` session.
 */
export interface ProcessResizePtyParams {
  /**
   * Client-supplied, connection-scoped `processHandle` from `process/spawn`.
   */
  processHandle: string;
  /**
   * New PTY size in character cells.
   */
  size: ProcessTerminalSize;
  [k: string]: unknown | undefined;
}
export interface ConfigReadRequest {
  id: RequestId;
  method: ConfigReadRequestMethod;
  params: ConfigReadParams;
  [k: string]: unknown | undefined;
}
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
export interface ExternalAgentConfigDetectRequest {
  id: RequestId;
  method: ExternalAgentConfigDetectRequestMethod;
  params: ExternalAgentConfigDetectParams;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigDetectParams {
  /**
   * Zero or more working directories to include for repo-scoped detection.
   */
  cwds?: string[] | null;
  /**
   * If true, include detection under the user's home directory.
   */
  includeHome?: boolean;
  /**
   * Maximum age in days for detected sessions. Missing values use the default limit.
   */
  maxSessionAgeDays?: number | null;
  /**
   * Maximum number of sessions to detect. Missing values use the default limit.
   */
  maxSessions?: number | null;
  /**
   * Optional migration-source selector. Missing or unrecognized values use the default source.
   */
  migrationSource?: string | null;
  /**
   * Deprecated field retained for compatibility. This field is ignored; use `migrationSource` to select the migration source.
   */
  source?: string | null;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportRequest {
  id: RequestId;
  method: ExternalAgentConfigImportRequestMethod;
  params: ExternalAgentConfigImportParams;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportParams {
  migrationItems: ExternalAgentConfigMigrationItem[];
  /**
   * Migration-source selector used to produce the migration items. Pass the same value to detection and import; missing or unrecognized values use the default source.
   */
  migrationSource?: string | null;
  /**
   * Opaque provider identifier supplied by the caller for analytics attribution and import history display. This does not select the migration source.
   */
  providerId?: string | null;
  /**
   * Optional identifier for the product that initiated the import.
   */
  source?: string | null;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigMigrationItem {
  /**
   * Null or empty means home-scoped migration; non-empty means repo-scoped migration.
   */
  cwd?: string | null;
  description: string;
  details?: MigrationDetails | null;
  itemType: ExternalAgentConfigMigrationItemType;
  [k: string]: unknown | undefined;
}
export interface MigrationDetails {
  commands?: CommandMigration[];
  hooks?: HookMigration[];
  mcpServers?: McpServerMigration[];
  memory?: string[];
  plugins?: PluginsMigration[];
  sessions?: SessionMigration[];
  skills?: SkillMigration[];
  subagents?: SubagentMigration[];
  [k: string]: unknown | undefined;
}
export interface CommandMigration {
  name: string;
  [k: string]: unknown | undefined;
}
export interface HookMigration {
  name: string;
  [k: string]: unknown | undefined;
}
export interface McpServerMigration {
  name: string;
  [k: string]: unknown | undefined;
}
export interface PluginsMigration {
  marketplaceName: string;
  pluginNames: string[];
  [k: string]: unknown | undefined;
}
export interface SessionMigration {
  cwd: string;
  path: string;
  title?: string | null;
  [k: string]: unknown | undefined;
}
export interface SkillMigration {
  name: string;
  [k: string]: unknown | undefined;
}
export interface SubagentMigration {
  name: string;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportRecordHistoryRequest {
  id: RequestId;
  method: ExternalAgentConfigImportRecordHistoryRequestMethod;
  params: ExternalAgentConfigImportHistoryRecordParams;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportHistoryRecordParams {
  /**
   * Completed results grouped by imported item type.
   */
  itemTypeResults: ExternalAgentConfigImportHistoryRecordTypeResultParams[];
  /**
   * Opaque provider identifier for the externally completed import.
   */
  providerId: string;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportHistoryRecordTypeResultParams {
  failures: ExternalAgentConfigImportItemTypeFailure[];
  itemType: ExternalAgentConfigMigrationItemType;
  successes: ExternalAgentConfigImportHistoryRecordSuccessParams[];
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportItemTypeFailure {
  cwd?: string | null;
  errorType?: string | null;
  failureStage: string;
  itemType: ExternalAgentConfigMigrationItemType;
  message: string;
  source?: string | null;
  subErrorType?: string | null;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportHistoryRecordSuccessParams {
  cwd?: string | null;
  itemType: ExternalAgentConfigMigrationItemType;
  source?: string | null;
  target?: string | null;
  /**
   * Original title for an imported session, when available.
   */
  title?: string | null;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportReadHistoriesRequest {
  id: RequestId;
  method: ExternalAgentConfigImportReadHistoriesRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface ConfigValueWriteRequest {
  id: RequestId;
  method: ConfigValueWriteRequestMethod;
  params: ConfigValueWriteParams;
  [k: string]: unknown | undefined;
}
export interface ConfigValueWriteParams {
  expectedVersion?: string | null;
  /**
   * Path to the config file to write; defaults to the user's `config.toml` when omitted.
   */
  filePath?: string | null;
  keyPath: string;
  mergeStrategy: MergeStrategy;
  value: unknown;
  [k: string]: unknown | undefined;
}
export interface ConfigBatchWriteRequest {
  id: RequestId;
  method: ConfigBatchWriteRequestMethod;
  params: ConfigBatchWriteParams;
  [k: string]: unknown | undefined;
}
export interface ConfigBatchWriteParams {
  edits: ConfigEdit[];
  expectedVersion?: string | null;
  /**
   * Path to the config file to write; defaults to the user's `config.toml` when omitted.
   */
  filePath?: string | null;
  /**
   * When true, hot-reload updated runtime settings into loaded threads after writing. Session-static model, reasoning-effort, Plan-mode reasoning-effort, and service-tier defaults are not reloaded. The deprecated personality setting is also not reloaded.
   */
  reloadUserConfig?: boolean;
  [k: string]: unknown | undefined;
}
export interface ConfigEdit {
  keyPath: string;
  mergeStrategy: MergeStrategy;
  value: unknown;
  [k: string]: unknown | undefined;
}
export interface ConfigRequirementsReadRequest {
  id: RequestId;
  method: ConfigRequirementsReadRequestMethod;
  params?: null;
  [k: string]: unknown | undefined;
}
export interface AccountReadRequest {
  id: RequestId;
  method: AccountReadRequestMethod;
  params: GetAccountParams;
  [k: string]: unknown | undefined;
}
export interface GetAccountParams {
  /**
   * When `true`, requests a proactive token refresh before returning.
   *
   * In managed auth mode this triggers the normal refresh-token flow. In external auth mode this flag is ignored. Clients should refresh tokens themselves and call `account/login/start` with `chatgptAuthTokens`.
   */
  refreshToken?: boolean;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchRequest {
  id: RequestId;
  method: FuzzyFileSearchRequestMethod;
  params: FuzzyFileSearchParams;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchParams {
  cancellationToken?: string | null;
  query: string;
  roots: string[];
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionStartRequest {
  id: RequestId;
  method: FuzzyFileSearchSessionStartRequestMethod;
  params: FuzzyFileSearchSessionStartParams;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionStartParams {
  roots: string[];
  sessionId: string;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionUpdateRequest {
  id: RequestId;
  method: FuzzyFileSearchSessionUpdateRequestMethod;
  params: FuzzyFileSearchSessionUpdateParams;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionUpdateParams {
  query: string;
  sessionId: string;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionStopRequest {
  id: RequestId;
  method: FuzzyFileSearchSessionStopRequestMethod;
  params: FuzzyFileSearchSessionStopParams;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionStopParams {
  sessionId: string;
  [k: string]: unknown | undefined;
}
