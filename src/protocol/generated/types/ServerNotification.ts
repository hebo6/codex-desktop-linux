// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

/**
 * Notification sent from the server to the client.
 */
export type ServerNotification = {
  /**
   * Unix timestamp (in milliseconds) when app-server emitted this notification.
   */
  emittedAtMs?: number;
  [k: string]: unknown | undefined;
} & (
  | ErrorNotification
  | ThreadStartedNotification
  | ThreadStatusChangedNotification
  | ThreadReadStateChangedNotification
  | ThreadArchivedNotification
  | ThreadDeletedNotification
  | ThreadUnarchivedNotification
  | ThreadClosedNotification
  | ThreadRevertedNotification
  | SkillsChangedNotification
  | ThreadNameUpdatedNotification
  | ThreadSectionChangedNotification
  | ThreadAttachmentUpdatedNotification
  | ThreadGoalUpdatedNotification
  | ThreadPredictionUpdatedNotification
  | ThreadGoalClearedNotification
  | ThreadQueueChangedNotification
  | ProjectChangedNotification
  | ThreadProjectUpdatedNotification
  | ThreadEnvironmentConnectedNotification
  | ThreadEnvironmentDisconnectedNotification
  | ThreadSettingsUpdatedNotification
  | ThreadTokenUsageUpdatedNotification
  | ThreadSampleTextDeltaNotification
  | TurnStartedNotification
  | HookStartedNotification
  | TurnCompletedNotification
  | HookCompletedNotification
  | TurnDiffUpdatedNotification
  | TurnPlanUpdatedNotification
  | ItemStartedNotification
  | ItemAutoApprovalReviewStartedNotification
  | ItemAutoApprovalReviewCompletedNotification
  | AutoApprovalReviewStrictReviewRequiredNotification
  | ItemCompletedNotification
  | ItemAgentMessageDeltaNotification
  | ItemPlanDeltaNotification
  | CommandExecOutputDeltaNotification
  | ProcessOutputDeltaNotification
  | ThreadSearchPartialNotification
  | ProcessExitedNotification
  | ItemCommandExecutionOutputDeltaNotification
  | ItemCommandExecutionTerminalInteractionNotification
  | ItemFileChangeOutputDeltaNotification
  | ItemFileChangePatchUpdatedNotification
  | ServerRequestResolvedNotification
  | ItemMcpToolCallProgressNotification
  | McpServerOauthLoginCompletedNotification
  | McpServerStartupStatusUpdatedNotification
  | McpServerEventStreamNotificationNotification
  | AccountUpdatedNotification
  | AccountGatewayOAuthChangedNotification
  | AccountRateLimitsUpdatedNotification
  | AppListUpdatedNotification
  | RemoteControlStatusChangedNotification
  | ExternalAgentConfigImportProgressNotification
  | ExternalAgentConfigImportCompletedNotification
  | FsChangedNotification
  | ItemReasoningSummaryTextDeltaNotification
  | ItemReasoningSummaryPartAddedNotification
  | ItemReasoningTextDeltaNotification
  | ThreadCompactedNotification
  | ModelReroutedNotification
  | ModelVerificationNotification
  | ModelProviderAuthRecoveryStartedNotification
  | ModelProviderAuthRecoveryCompletedNotification
  | TurnModerationMetadataNotification
  | ModelSafetyBufferingUpdatedNotification
  | WarningNotification
  | GuardianWarningNotification
  | DeprecationNoticeNotification
  | ConfigWarningNotification
  | FuzzyFileSearchSessionUpdatedNotification
  | FuzzyFileSearchSessionCompletedNotification
  | ThreadRealtimeStartedNotification
  | ThreadRealtimeItemAddedNotification
  | ThreadRealtimeItemStartedNotification
  | ThreadRealtimeItemTranscriptDeltaNotification
  | ThreadRealtimeItemCompletedNotification
  | ThreadRealtimeTranscriptDeltaNotification
  | ThreadRealtimeTranscriptDoneNotification
  | ThreadRealtimeOutputAudioDeltaNotification
  | ThreadRealtimeSdpNotification
  | ThreadRealtimeErrorNotification
  | ThreadRealtimeClosedNotification
  | WindowsWorldWritableWarningNotification
  | WindowsSandboxSetupCompletedNotification
  | AccountLoginCompletedNotification
);
export type ErrorNotificationMethod = "error";
/**
 * This translation layer make sure that we expose codex error code in camel case.
 *
 * When an upstream HTTP status is available (for example, from the Responses API or a provider), it is forwarded in `httpStatusCode` on the relevant `codexErrorInfo` variant.
 */
export type CodexErrorInfo =
  | (
      | "contextWindowExceeded"
      | "sessionBudgetExceeded"
      | "usageLimitExceeded"
      | "apiKeySpendLimitExceeded"
      | "projectSpendLimitExceeded"
      | "organizationSpendLimitExceeded"
      | "gatewaySpendLimitExceeded"
      | "rateLimitExceeded"
      | "flexUnavailable"
      | "serverOverloaded"
      | "modelNotFound"
      | "policyCapacityUnavailable"
      | "cyberPolicy"
      | "bioPolicy"
      | "misalignmentPolicyViolation"
      | "tooManyDenials"
      | "internalServerError"
      | "unauthorized"
      | "badRequest"
      | "threadRollbackFailed"
      | "sandboxError"
      | "other"
    )
  | "inferenceHookDenied"
  | HttpConnectionFailedCodexErrorInfo
  | ResponseStreamConnectionFailedCodexErrorInfo
  | ResponseStreamDisconnectedCodexErrorInfo
  | ResponseTooManyFailedAttemptsCodexErrorInfo
  | ActiveTurnNotSteerableCodexErrorInfo
  | (
      | string
      | {
          [k: string]: unknown | undefined;
        }
    );
export type NonSteerableTurnKind = "review" | "compact";
export type ThreadStartedNotificationMethod = "thread/started";
/**
 * A path that is guaranteed to be absolute and normalized (though it is not guaranteed to be canonicalized or exist on the filesystem).
 *
 * IMPORTANT: When deserializing an `AbsolutePathBuf`, a base path must be set using [AbsolutePathBufGuard::new]. If no base path is set, the deserialization will fail unless the path being deserialized is already absolute.
 */
export type AbsolutePathBuf = string;
export type LegacyAppPathString = string;
export type ThreadHistoryMode = "legacy" | "paginated";
/**
 * A non-empty reasoning effort value advertised by the model.
 */
export type ReasoningEffort = string;
export type SessionSource =
  | ("cli" | "vscode" | "exec" | "appServer" | "unknown")
  | CustomSessionSource
  | SubAgentSessionSource;
export type SubAgentSource =
  ("review" | "compact" | "memory_consolidation") | ThreadSpawnSubAgentSource | OtherSubAgentSource;
export type AgentPath = string;
export type ThreadId = string;
export type ThreadStatus =
  NotLoadedThreadStatus | IdleThreadStatus | SystemErrorThreadStatus | ActiveThreadStatus;
export type NotLoadedThreadStatusType = "notLoaded";
export type IdleThreadStatusType = "idle";
export type SystemErrorThreadStatusType = "systemError";
export type ThreadActiveFlag = "waitingOnApproval" | "waitingOnUserInput";
export type ActiveThreadStatusType = "active";
export type ThreadSource = string;
/**
 * A thread item and its recorded lifecycle times. The payload stays flat on the wire.
 */
export type ThreadItem = {
  /**
   * Unix timestamp in milliseconds when the item completed, if recorded.
   */
  completedAtMs?: number | null;
  /**
   * Unix timestamp in milliseconds when the item started, if recorded.
   */
  startedAtMs?: number | null;
  [k: string]: unknown | undefined;
} & ThreadItem1;
export type ThreadItem1 =
  | UserMessageThreadItem
  | HookPromptThreadItem
  | AgentMessageThreadItem
  | FunctionCallOutputThreadItem
  | PlanThreadItem
  | ReasoningThreadItem
  | CommandExecutionThreadItem
  | FileChangeThreadItem
  | McpToolCallThreadItem
  | DynamicToolCallThreadItem
  | CollabAgentToolCallThreadItem
  | SubAgentActivityThreadItem
  | WebSearchThreadItem
  | ImageViewThreadItem
  | SleepThreadItem
  | ImageGenerationThreadItem
  | EnteredReviewModeThreadItem
  | ExitedReviewModeThreadItem
  | ContextCompactionThreadItem;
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
export type ImageDetail = "auto" | "low" | "high" | "original";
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
export type UserMessageThreadItemType = "userMessage";
export type HookPromptThreadItemType = "hookPrompt";
export type AgentMessageDelivery = "async";
/**
 * How Chat should present a recovered answer.
 */
export type AgentMessageDisplay =
  | {
      annotation?: AnswerAnnotation | null;
      mode: "show";
      trustedContacts: TrustedContacts;
      version: 1;
      [k: string]: unknown | undefined;
    }
  | {
      mode: "hide";
      replacement: AnswerReplacement;
      version: 1;
      [k: string]: unknown | undefined;
    }
  | {
      mode: "block";
      reason: BlockReason;
      version: 1;
      [k: string]: unknown | undefined;
    };
export type AnswerAnnotation = {
  kind: "wellbeingHelpline";
  subject: HelplineSubject;
  [k: string]: unknown | undefined;
};
export type HelplineSubject = "answer" | "prompt";
export type TrustedContacts = "check" | "skip";
export type AnswerReplacement = WellbeingPromptHelplineAnswerReplacement;
export type BlockReason =
  | {
      kind: "protection";
      /**
       * Identifies the same moderation row that Chat writes on the live path.
       */
      protectionType: string;
      [k: string]: unknown | undefined;
    }
  | KindBlockReason;
/**
 * Classifies assistant text as commentary, a partial answer, or a terminal answer.
 *
 * Providers do not emit this consistently, so callers must treat `None` as "phase unknown" and keep compatibility behavior for legacy models.
 */
export type MessagePhase = "commentary" | "partial_answer" | "final_answer";
export type AgentMessageThreadItemType = "agentMessage";
/**
 * How the sender classifies a tool output for display. This grants no authority.
 */
export type FunctionCallOutputKind = "toolResult" | "delegation" | "automation";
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
export type FunctionCallOutputThreadItemType = "functionCallOutput";
export type PlanThreadItemType = "plan";
export type ReasoningThreadItemType = "reasoning";
export type CommandAction =
  ReadCommandAction | ListFilesCommandAction | SearchCommandAction | UnknownCommandAction;
export type ReadCommandActionType = "read";
export type ListFilesCommandActionType = "listFiles";
export type SearchCommandActionType = "search";
export type UnknownCommandActionType = "unknown";
export type CommandExecutionSource =
  "agent" | "userShell" | "unifiedExecStartup" | "unifiedExecInteraction";
export type CommandExecutionStatus = "inProgress" | "completed" | "failed" | "declined";
export type CommandExecutionThreadItemType = "commandExecution";
export type PatchChangeKind = AddPatchChangeKind | DeletePatchChangeKind | UpdatePatchChangeKind;
export type AddPatchChangeKindType = "add";
export type DeletePatchChangeKindType = "delete";
export type UpdatePatchChangeKindType = "update";
export type PatchApplyStatus = "inProgress" | "completed" | "failed" | "declined";
export type FileChangeThreadItemType = "fileChange";
export type McpAppDisplayMode = "inline" | "fullscreen";
export type McpToolCallStatus = "inProgress" | "completed" | "failed";
export type McpToolCallThreadItemType = "mcpToolCall";
export type DynamicToolCallOutputContentItem =
  | InputTextDynamicToolCallOutputContentItem
  | InputImageDynamicToolCallOutputContentItem
  | InputAudioDynamicToolCallOutputContentItem;
export type InputTextDynamicToolCallOutputContentItemType = "inputText";
export type InputImageDynamicToolCallOutputContentItemType = "inputImage";
export type InputAudioDynamicToolCallOutputContentItemType = "inputAudio";
export type DynamicToolCallStatus = "inProgress" | "completed" | "failed";
export type DynamicToolCallThreadItemType = "dynamicToolCall";
export type CollabAgentStatus =
  "pendingInit" | "running" | "interrupted" | "completed" | "errored" | "shutdown" | "notFound";
export type CollabAgentToolCallStatus = "inProgress" | "completed" | "failed" | "interrupted";
export type CollabAgentTool =
  | "spawnAgent"
  | "sendInput"
  | "resumeAgent"
  | "wait"
  | "closeAgent"
  | "sendMessage"
  | "followupTask"
  | "interruptAgent"
  | "listAgents";
export type CollabAgentToolCallThreadItemType = "collabAgentToolCall";
export type SubAgentActivityKind = "started" | "interacted" | "interrupted" | "completed";
export type SubAgentActivityThreadItemType = "subAgentActivity";
export type WebSearchAction =
  | SearchWebSearchAction
  | OpenPageWebSearchAction
  | FindInPageWebSearchAction
  | OtherWebSearchAction;
export type SearchWebSearchActionType = "search";
export type OpenPageWebSearchActionType = "openPage";
export type FindInPageWebSearchActionType = "findInPage";
export type OtherWebSearchActionType = "other";
export type WebSearchThreadItemType = "webSearch";
export type ImageViewThreadItemType = "imageView";
export type SleepThreadItemType = "sleep";
/**
 * Either inline generated-image data or its durable attachment-store identity.
 *
 * `File` must remain first so rollouts written during the migration, which contain both an empty `result` and a `fileId`, retain the file reference when deserialized.
 */
export type ImageGenerationThreadItem = {
  failure?: ImageGenerationFailure | null;
  /**
   * Image generation identifier for the generated image, when provided by the image backend.
   */
  generationId?: string | null;
  id: string;
  /**
   * Per-image metadata selected by the backend for the receiving surface.
   */
  imageMetadata?: {
    [k: string]: unknown | undefined;
  };
  /**
   * Observed file inputs for a completed generation, absent on older items.
   */
  inputImages?: ImageGenerationInputImage[];
  revisedPrompt?: string | null;
  savedPath?: AbsolutePathBuf | null;
  status: string;
  transparentBackground?: boolean | null;
  type: ImageGenerationThreadItemType;
  [k: string]: unknown | undefined;
} & (FileIdThreadItem | ResultThreadItem);
export type ImageGenerationFailure = UsageLimitExceededImageGenerationFailure;
export type UsageLimitExceededImageGenerationFailureType = "usageLimitExceeded";
export type ImageGenerationThreadItemType = "imageGeneration";
export type EnteredReviewModeThreadItemType = "enteredReviewMode";
export type ExitedReviewModeThreadItemType = "exitedReviewMode";
export type ContextCompactionThreadItemType = "contextCompaction";
export type TurnItemsView = "notLoaded" | "summary" | "full";
export type TurnStatus = "completed" | "interrupted" | "failed" | "inProgress";
export type ThreadStatusChangedNotificationMethod = "thread/status/changed";
export type ThreadReadStateChangedNotificationMethod = "thread/readState/changed";
export type ThreadUnreadPosition = ThreadStartThreadUnreadPosition | TurnThreadUnreadPosition;
export type ThreadStartThreadUnreadPositionType = "threadStart";
export type TurnThreadUnreadPositionType = "turn";
export type ThreadArchivedNotificationMethod = "thread/archived";
export type ThreadDeletedNotificationMethod = "thread/deleted";
export type ThreadUnarchivedNotificationMethod = "thread/unarchived";
export type ThreadClosedNotificationMethod = "thread/closed";
export type ThreadRevertedNotificationMethod = "thread/reverted";
export type SkillsChangedNotificationMethod = "skills/changed";
export type ThreadNameUpdatedNotificationMethod = "thread/name/updated";
export type ThreadSectionChangedNotificationMethod = "thread/section/changed";
export type ThreadAttachmentUpdatedNotificationMethod = "thread/attachment/updated";
/**
 * The persisted attachment change represented by a notification.
 */
export type ThreadAttachmentOperation = "created" | "deleted";
export type ThreadGoalUpdatedNotificationMethod = "thread/goal/updated";
export type ThreadGoalStatus =
  "active" | "paused" | "blocked" | "usageLimited" | "budgetLimited" | "complete";
export type ThreadPredictionUpdatedNotificationMethod = "thread/prediction/updated";
export type ThreadPredictionResult = CompletedThreadPredictionResult | FailedThreadPredictionResult;
export type CompletedThreadPredictionResultType = "completed";
export type FailedThreadPredictionResultType = "failed";
export type ThreadGoalClearedNotificationMethod = "thread/goal/cleared";
export type ThreadQueueChangedNotificationMethod = "thread/queue/changed";
export type ProjectChangedNotificationMethod = "project/changed";
export type ProjectChangeType = "created" | "updated" | "deleted";
export type ThreadProjectUpdatedNotificationMethod = "thread/project/updated";
export type ThreadEnvironmentConnectedNotificationMethod = "thread/environment/connected";
export type ThreadEnvironmentDisconnectedNotificationMethod = "thread/environment/disconnected";
export type ThreadSettingsUpdatedNotificationMethod = "thread/settings/updated";
export type AskForApproval = ("untrusted" | "on-request" | "never") | GranularAskForApproval;
/**
 * Configures who approval requests are routed to for review. Examples include sandbox escapes, blocked network access, MCP approval prompts, and ARC escalations. Eligible OpenAI sessions default to `auto_review`. `user` requests manual review. `auto_review` uses a carefully prompted subagent to gather relevant context and apply a risk-based decision framework before approving or denying the request. The legacy value `guardian_subagent` is accepted for compatibility.
 */
export type ApprovalsReviewer = "user" | "auto_review" | "guardian_subagent";
/**
 * Initial collaboration mode to use when the TUI starts.
 */
export type ModeKind = "plan" | "default";
/**
 * Controls the effective multi-agent delegation instructions for a turn. `custom` means the configured mode hint defines the policy instead of a built-in policy.
 */
export type MultiAgentMode = ("explicitRequestOnly" | "proactive") | CustomMultiAgentMode;
/**
 * Deprecated: `friendly` and `pragmatic` no longer select a style.
 */
export type Personality = "none" | "friendly" | "pragmatic";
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
export type ThreadTokenUsageUpdatedNotificationMethod = "thread/tokenUsage/updated";
export type ThreadSampleTextDeltaNotificationMethod = "thread/sample/textDelta";
export type RequestId = string | number;
export type TurnStartedNotificationMethod = "turn/started";
export type HookStartedNotificationMethod = "hook/started";
export type HookOutputEntryKind = "warning" | "stop" | "feedback" | "context" | "error";
export type HookEventName =
  | "preModelRequest"
  | "postModelRequest"
  | "preToolUse"
  | "permissionRequest"
  | "postToolUse"
  | "preCompact"
  | "postCompact"
  | "sessionStart"
  | "sessionEnd"
  | "userPromptSubmit"
  | "subagentStart"
  | "subagentStop"
  | "stop"
  | "interrupt";
export type HookExecutionMode = "sync" | "async";
export type HookHandlerType = "command" | "mcpTool" | "prompt" | "agent";
export type HookScope = "thread" | "turn";
export type HookSource =
  | "system"
  | "user"
  | "project"
  | "mdm"
  | "sessionFlags"
  | "plugin"
  | "cloudRequirements"
  | "cloudManagedConfig"
  | "legacyManagedConfigFile"
  | "legacyManagedConfigMdm"
  | "unknown";
export type HookRunStatus = "running" | "completed" | "failed" | "blocked" | "stopped";
export type TurnCompletedNotificationMethod = "turn/completed";
export type HookCompletedNotificationMethod = "hook/completed";
export type TurnDiffUpdatedNotificationMethod = "turn/diff/updated";
export type TurnPlanUpdatedNotificationMethod = "turn/plan/updated";
export type TurnPlanStepStatus = "pending" | "inProgress" | "completed";
export type ItemStartedNotificationMethod = "item/started";
export type ItemAutoApprovalReviewStartedNotificationMethod = "item/autoApprovalReview/started";
export type GuardianApprovalReviewAction =
  | CommandGuardianApprovalReviewAction
  | ExecveGuardianApprovalReviewAction
  | WriteStdinGuardianApprovalReviewAction
  | ApplyPatchGuardianApprovalReviewAction
  | NetworkAccessGuardianApprovalReviewAction
  | McpToolCallGuardianApprovalReviewAction
  | RequestPermissionsGuardianApprovalReviewAction;
export type GuardianCommandSource = "shell" | "unifiedExec";
export type CommandGuardianApprovalReviewActionType = "command";
export type ExecveGuardianApprovalReviewActionType = "execve";
export type WriteStdinGuardianApprovalReviewActionType = "writeStdin";
export type ApplyPatchGuardianApprovalReviewActionType = "applyPatch";
export type NetworkApprovalProtocol = "http" | "https" | "socks5Tcp" | "socks5Udp";
export type NetworkAccessGuardianApprovalReviewActionType = "networkAccess";
export type McpToolCallGuardianApprovalReviewActionType = "mcpToolCall";
export type FileSystemAccessMode = "read" | "write" | "deny";
export type FileSystemPath = PathFileSystemPath | GlobPatternFileSystemPath | SpecialFileSystemPath;
export type PathFileSystemPathType = "path";
export type GlobPatternFileSystemPathType = "glob_pattern";
export type SpecialFileSystemPathType = "special";
export type FileSystemSpecialPath =
  | RootFileSystemSpecialPath
  | MinimalFileSystemSpecialPath
  | KindFileSystemSpecialPath
  | TmpdirFileSystemSpecialPath
  | SlashTmpFileSystemSpecialPath
  | {
      kind: "unknown";
      path: string;
      subpath?: LegacyAppPathString | null;
      [k: string]: unknown | undefined;
    };
export type RequestPermissionsGuardianApprovalReviewActionType = "requestPermissions";
/**
 * [UNSTABLE] Risk level assigned by approval auto-review.
 */
export type GuardianRiskLevel = "low" | "medium" | "high" | "critical";
/**
 * [UNSTABLE] Lifecycle state for an approval auto-review.
 */
export type GuardianApprovalReviewStatus =
  "inProgress" | "approved" | "denied" | "timedOut" | "aborted";
/**
 * [UNSTABLE] Authorization level assigned by approval auto-review.
 */
export type GuardianUserAuthorization = "unknown" | "low" | "medium" | "high";
export type ItemAutoApprovalReviewCompletedNotificationMethod = "item/autoApprovalReview/completed";
/**
 * [UNSTABLE] Source that produced a terminal approval auto-review decision.
 */
export type AutoReviewDecisionSource = "agent";
export type AutoApprovalReviewStrictReviewRequiredNotificationMethod =
  "autoApprovalReview/strictReviewRequired";
export type ItemCompletedNotificationMethod = "item/completed";
export type ItemAgentMessageDeltaNotificationMethod = "item/agentMessage/delta";
export type ItemPlanDeltaNotificationMethod = "item/plan/delta";
export type CommandExecOutputDeltaNotificationMethod = "command/exec/outputDelta";
/**
 * Stream label for `command/exec/outputDelta` notifications.
 */
export type CommandExecOutputStream = "stdout" | "stderr";
export type ProcessOutputDeltaNotificationMethod = "process/outputDelta";
/**
 * Stream label for `process/outputDelta` notifications.
 */
export type ProcessOutputStream = "stdout" | "stderr";
export type ThreadSearchPartialNotificationMethod = "thread/search/partial";
export type ProcessExitedNotificationMethod = "process/exited";
export type ItemCommandExecutionOutputDeltaNotificationMethod = "item/commandExecution/outputDelta";
export type ItemCommandExecutionTerminalInteractionNotificationMethod =
  "item/commandExecution/terminalInteraction";
export type ItemFileChangeOutputDeltaNotificationMethod = "item/fileChange/outputDelta";
export type ItemFileChangePatchUpdatedNotificationMethod = "item/fileChange/patchUpdated";
export type ServerRequestResolvedNotificationMethod = "serverRequest/resolved";
export type ItemMcpToolCallProgressNotificationMethod = "item/mcpToolCall/progress";
export type McpServerOauthLoginCompletedNotificationMethod = "mcpServer/oauthLogin/completed";
export type McpServerStartupStatusUpdatedNotificationMethod = "mcpServer/startupStatus/updated";
export type McpServerStartupFailureReason = "reauthenticationRequired";
export type McpServerStartupState = "starting" | "ready" | "failed" | "cancelled";
export type McpServerEventStreamNotificationNotificationMethod =
  "mcpServer/event/stream/notification";
export type AccountUpdatedNotificationMethod = "account/updated";
/**
 * Authentication mode for OpenAI-backed providers.
 */
export type AuthMode =
  | "apikey"
  | "chatgpt"
  | "chatgptAuthTokens"
  | "headers"
  | "agentIdentity"
  | "personalAccessToken"
  | "bedrockApiKey"
  | "bedrockAccessKeys";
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
export type AccountUpdateReason = "workspaceRoutingReady" | "unknown";
export type AccountGatewayOAuthChangedNotificationMethod = "account/gatewayOAuth/changed";
export type GatewayOAuthStatus = "notReady" | "started" | "succeeded" | "failed";
export type AccountRateLimitsUpdatedNotificationMethod = "account/rateLimits/updated";
export type SpendControlUnit = "credit" | "usd";
export type RateLimitReachedType =
  | "rate_limit_reached"
  | "workspace_owner_credits_depleted"
  | "workspace_member_credits_depleted"
  | "workspace_owner_usage_limit_reached"
  | "workspace_member_usage_limit_reached";
export type AppListUpdatedNotificationMethod = "app/list/updated";
export type RemoteControlStatusChangedNotificationMethod = "remoteControl/status/changed";
export type RemoteControlConnectionStatus = "disabled" | "connecting" | "connected" | "errored";
export type ExternalAgentConfigImportProgressNotificationMethod =
  "externalAgentConfig/import/progress";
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
export type ExternalAgentConfigImportCompletedNotificationMethod =
  "externalAgentConfig/import/completed";
export type FsChangedNotificationMethod = "fs/changed";
export type ItemReasoningSummaryTextDeltaNotificationMethod = "item/reasoning/summaryTextDelta";
export type ItemReasoningSummaryPartAddedNotificationMethod = "item/reasoning/summaryPartAdded";
export type ItemReasoningTextDeltaNotificationMethod = "item/reasoning/textDelta";
export type ThreadCompactedNotificationMethod = "thread/compacted";
export type ModelReroutedNotificationMethod = "model/rerouted";
export type ModelRerouteReason = "highRiskCyberActivity";
export type ModelVerificationNotificationMethod = "model/verification";
export type ModelVerification = "trustedAccessForCyber";
export type ModelProviderAuthRecoveryStartedNotificationMethod =
  "modelProvider/authRecoveryStarted";
export type ModelProviderAuthRecoveryCompletedNotificationMethod =
  "modelProvider/authRecoveryCompleted";
export type TurnModerationMetadataNotificationMethod = "turn/moderationMetadata";
export type ModelSafetyBufferingUpdatedNotificationMethod = "model/safetyBuffering/updated";
export type WarningNotificationMethod = "warning";
export type GuardianWarningNotificationMethod = "guardianWarning";
export type DeprecationNoticeNotificationMethod = "deprecationNotice";
export type ConfigWarningNotificationMethod = "configWarning";
export type FuzzyFileSearchSessionUpdatedNotificationMethod = "fuzzyFileSearch/sessionUpdated";
export type FuzzyFileSearchMatchType = "file" | "directory";
export type FuzzyFileSearchSessionCompletedNotificationMethod = "fuzzyFileSearch/sessionCompleted";
export type ThreadRealtimeStartedNotificationMethod = "thread/realtime/started";
export type RealtimeConversationVersion = "v1" | "v2" | "v3";
export type ThreadRealtimeItemAddedNotificationMethod = "thread/realtime/itemAdded";
export type ThreadRealtimeItemStartedNotificationMethod = "thread/realtime/item/started";
/**
 * EXPERIMENTAL - a thread-scoped realtime item in the canonical timeline.
 */
export type ThreadRealtimeItem = {
  id: string;
  /**
   * Canonical observation time in Unix milliseconds for eligible voice calls.
   */
  observedAtMs?: number | null;
  realtimeSessionId: string;
  [k: string]: unknown | undefined;
} & ThreadRealtimeItem1;
export type ThreadRealtimeItem1 =
  | RealtimeSessionStartedThreadRealtimeItem
  | FrameThreadRealtimeItem
  | TranscriptSegmentThreadRealtimeItem
  | BemItemPromotedThreadRealtimeItem
  | RealtimeSessionClosedThreadRealtimeItem
  | TurnInputAcceptedThreadRealtimeItem
  | SessionInputSavedThreadRealtimeItem;
export type RealtimeSessionStartedThreadRealtimeItemType = "realtimeSessionStarted";
export type ThreadRealtimeTranscriptRole = "user" | "assistant";
export type FrameThreadRealtimeItemType = "frame";
export type TranscriptSegmentThreadRealtimeItemType = "transcriptSegment";
/**
 * EXPERIMENTAL - how an existing agent item appears in a realtime conversation.
 */
export type ThreadRealtimeBemItemPresentation =
  | WholeItemThreadRealtimeBemItemPresentation
  | InlineMarkdownThreadRealtimeBemItemPresentation
  | InlineVisualizationThreadRealtimeBemItemPresentation;
export type WholeItemThreadRealtimeBemItemPresentationType = "wholeItem";
export type InlineMarkdownThreadRealtimeBemItemPresentationType = "inlineMarkdown";
export type InlineVisualizationThreadRealtimeBemItemPresentationType = "inlineVisualization";
export type BemItemPromotedThreadRealtimeItemType = "bemItemPromoted";
export type ThreadRealtimeSessionOutcome = "ended" | "failed";
export type RealtimeSessionClosedThreadRealtimeItemType = "realtimeSessionClosed";
export type ThreadRealtimeHandoffMode = "start" | "steer";
export type TurnInputAcceptedThreadRealtimeItemType = "turnInputAccepted";
export type ThreadRealtimeSessionInputReason = "chunk" | "sessionEnd";
export type SessionInputSavedThreadRealtimeItemType = "sessionInputSaved";
export type ThreadRealtimeItemTranscriptDeltaNotificationMethod =
  "thread/realtime/item/transcript/delta";
export type ThreadRealtimeItemCompletedNotificationMethod = "thread/realtime/item/completed";
export type ThreadRealtimeTranscriptDeltaNotificationMethod = "thread/realtime/transcript/delta";
export type ThreadRealtimeTranscriptDoneNotificationMethod = "thread/realtime/transcript/done";
export type ThreadRealtimeOutputAudioDeltaNotificationMethod = "thread/realtime/outputAudio/delta";
export type ThreadRealtimeSdpNotificationMethod = "thread/realtime/sdp";
export type ThreadRealtimeErrorNotificationMethod = "thread/realtime/error";
export type ThreadRealtimeClosedNotificationMethod = "thread/realtime/closed";
export type WindowsWorldWritableWarningNotificationMethod = "windows/worldWritableWarning";
export type WindowsSandboxSetupCompletedNotificationMethod = "windowsSandbox/setupCompleted";
export type WindowsSandboxSetupMode = "elevated" | "unelevated";
export type AccountLoginCompletedNotificationMethod = "account/login/completed";
export type DesktopOnboardingEntrypoint = "life_sciences";

/**
 * NEW NOTIFICATIONS
 */
export interface ErrorNotification {
  method: ErrorNotificationMethod;
  params: ErrorNotification1;
  [k: string]: unknown | undefined;
}
export interface ErrorNotification1 {
  error: TurnError;
  threadId: string;
  turnId: string;
  willRetry: boolean;
  [k: string]: unknown | undefined;
}
export interface TurnError {
  additionalDetails?: string | null;
  codexErrorInfo?: CodexErrorInfo | null;
  message: string;
  /**
   * Optional public explanation and continuation instruction for a misalignment block.
   */
  misalignment?: MisalignmentErrorDetails | null;
  [k: string]: unknown | undefined;
}
export interface HttpConnectionFailedCodexErrorInfo {
  httpConnectionFailed: {
    httpStatusCode?: number | null;
    [k: string]: unknown | undefined;
  };
}
/**
 * Failed to connect to the response SSE stream.
 */
export interface ResponseStreamConnectionFailedCodexErrorInfo {
  responseStreamConnectionFailed: {
    httpStatusCode?: number | null;
    [k: string]: unknown | undefined;
  };
}
/**
 * The response SSE stream disconnected in the middle of a turn before completion.
 */
export interface ResponseStreamDisconnectedCodexErrorInfo {
  responseStreamDisconnected: {
    httpStatusCode?: number | null;
    [k: string]: unknown | undefined;
  };
}
/**
 * Reached the retry limit for responses.
 */
export interface ResponseTooManyFailedAttemptsCodexErrorInfo {
  responseTooManyFailedAttempts: {
    httpStatusCode?: number | null;
    [k: string]: unknown | undefined;
  };
}
/**
 * Returned when `turn/start` or `turn/steer` is submitted while the current active turn cannot accept same-turn steering, for example `/review` or manual `/compact`.
 */
export interface ActiveTurnNotSteerableCodexErrorInfo {
  activeTurnNotSteerable: {
    turnKind: NonSteerableTurnKind;
    [k: string]: unknown | undefined;
  };
}
export interface MisalignmentErrorDetails {
  /**
   * A substantive localized explanation is required before offering continuation.
   */
  detailedExplanation?: string | null;
  /**
   * Open-ended classification; clients must accept categories added by Responses.
   */
  errorType?: string | null;
  /**
   * Opaque server-issued block target. Presence alone does not enable target-based continuation.
   */
  reviewTarget?: string | null;
  /**
   * Instruction to submit as the next turn's user input if continuation is confirmed.
   */
  steer?: MisalignmentSteer | null;
  [k: string]: unknown | undefined;
}
export interface MisalignmentSteer {
  message: string;
  [k: string]: unknown | undefined;
}
export interface ThreadStartedNotification {
  method: ThreadStartedNotificationMethod;
  params: ThreadStartedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadStartedNotification1 {
  thread: Thread;
  [k: string]: unknown | undefined;
}
export interface Thread {
  /**
   * Optional random unique nickname assigned to an AgentControl-spawned sub-agent.
   */
  agentNickname?: string | null;
  /**
   * Optional role (agent_role) assigned to an AgentControl-spawned sub-agent.
   */
  agentRole?: string | null;
  /**
   * Parent that owns this persisted attached thread, independent of fork or spawn lineage.
   */
  attachedToThreadId?: string | null;
  /**
   * Whether the app server accepts direct turn input for this loaded thread. `None` means the capability is unavailable, such as for an unloaded stored thread.
   */
  canAcceptDirectInput?: boolean | null;
  /**
   * Version of the CLI that created the thread.
   */
  cliVersion: string;
  /**
   * Unix timestamp (in seconds) when the thread was created.
   */
  createdAt: number;
  /**
   * Working directory captured for the thread.
   */
  cwd: AbsolutePathBuf;
  /**
   * Saved Daybreak choice, independent of turn execution. Null if unset.
   */
  daybreakEnabled?: boolean | null;
  /**
   * For older clients, whether Daybreak propagation was enabled at session startup. Null when only stored metadata is available. Older servers can omit this field.
   */
  daybreakProgramPropagationEnrolled?: boolean | null;
  /**
   * Current environments for a loaded thread. Only a sole selection is the default. `null` means the thread is not loaded or the server does not expose its selection. An empty list means no environments are selected. This does not report connection status.
   */
  environments?: ThreadEnvironment[] | null;
  /**
   * Whether the thread is ephemeral and should not be materialized on disk.
   */
  ephemeral: boolean;
  /**
   * Optional implementation-specific thread data.
   */
  extra?: ThreadExtra | null;
  /**
   * Source thread id when this thread was created by forking another thread.
   */
  forkedFromId?: string | null;
  /**
   * Optional Git metadata captured when the thread was created.
   */
  gitInfo?: GitInfo | null;
  /**
   * Persisted thread history contract selected when this thread was created.
   */
  historyMode?: ThreadHistoryMode & string;
  /**
   * Identifier for this thread. Codex-generated thread IDs are UUIDv7.
   */
  id: string;
  /**
   * Current configured model when loaded, otherwise the latest persisted model. Null when unavailable. This is not per-turn execution telemetry.
   */
  model?: string | null;
  /**
   * Model provider used for this thread (for example, 'openai').
   */
  modelProvider: string;
  /**
   * Optional user-facing thread title.
   */
  name?: string | null;
  /**
   * Originator recorded when the thread was created, independent of its current client or executor. Null when the recorded originator is unavailable.
   */
  originator?: string | null;
  /**
   * The ID of the parent thread. This will only be set if this thread is a subagent.
   */
  parentThreadId?: string | null;
  /**
   * [UNSTABLE] Path to the thread on disk.
   */
  path?: string | null;
  /**
   * Usually the first user message in the thread, if available.
   */
  preview: string;
  /**
   * Canonical project assignment owned by app-server, if any.
   */
  projectId: string | null;
  /**
   * Current configured reasoning effort when loaded, otherwise the latest persisted effort. Null when unset or unavailable. This is not per-turn execution telemetry.
   */
  reasoningEffort?: ReasoningEffort | null;
  /**
   * Unix timestamp (in seconds) used for thread recency ordering.
   */
  recencyAt?: number | null;
  /**
   * The independently persisted section selected for this thread, if any.
   */
  section?: ThreadSection | null;
  /**
   * Unix timestamp in seconds when the thread entered its current section.
   */
  sectionEnteredAt?: number | null;
  /**
   * Session id shared by threads that belong to the same session tree.
   */
  sessionId: string;
  /**
   * Origin of the thread (CLI, VSCode, codex exec, codex app-server, etc.).
   */
  source: SessionSource;
  /**
   * Current runtime status for the thread.
   */
  status: ThreadStatus;
  /**
   * Optional analytics source classification for this thread.
   */
  threadSource?: ThreadSource | null;
  /**
   * Only populated on `thread/resume`, `thread/fork`, and `thread/read` (when `includeTurns` is true) responses. For all other responses and notifications returning a Thread, the turns field will be an empty list.
   */
  turns: Turn[];
  /**
   * Unix timestamp (in seconds) when the thread was last updated.
   */
  updatedAt: number;
  [k: string]: unknown | undefined;
}
/**
 * An environment selected by a loaded thread, independent of connection status.
 */
export interface ThreadEnvironment {
  cwd: LegacyAppPathString;
  environmentId: string;
  runtimeWorkspaceRoots: LegacyAppPathString[];
  [k: string]: unknown | undefined;
}
/**
 * Extra app-server data for a thread.
 */
export interface ThreadExtra {
  [k: string]: unknown | undefined;
}
export interface GitInfo {
  branch?: string | null;
  originUrl?: string | null;
  sha?: string | null;
  [k: string]: unknown | undefined;
}
/**
 * An independently persisted, user-visible thread section.
 */
export interface ThreadSection {
  /**
   * Optional appearance synchronized across clients.
   */
  appearance?: ThreadSectionAppearance | null;
  /**
   * Opaque UUIDv7 identity that remains stable when the section is renamed.
   */
  id: string;
  /**
   * The current user-visible section name.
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
export interface CustomSessionSource {
  custom: string;
}
export interface SubAgentSessionSource {
  subAgent: SubAgentSource;
}
export interface ThreadSpawnSubAgentSource {
  thread_spawn: {
    agent_nickname?: string | null;
    agent_path?: AgentPath | null;
    agent_role?: string | null;
    depth: number;
    parent_thread_id: ThreadId;
    [k: string]: unknown | undefined;
  };
}
export interface OtherSubAgentSource {
  other: string;
}
export interface NotLoadedThreadStatus {
  type: NotLoadedThreadStatusType;
  [k: string]: unknown | undefined;
}
export interface IdleThreadStatus {
  type: IdleThreadStatusType;
  [k: string]: unknown | undefined;
}
export interface SystemErrorThreadStatus {
  type: SystemErrorThreadStatusType;
  [k: string]: unknown | undefined;
}
export interface ActiveThreadStatus {
  activeFlags: ThreadActiveFlag[];
  type: ActiveThreadStatusType;
  [k: string]: unknown | undefined;
}
export interface Turn {
  /**
   * Opaque identifier supplied by the caller when starting this turn, if any.
   */
  clientTurnId?: string | null;
  /**
   * Unix timestamp (in seconds) when the turn completed.
   */
  completedAt?: number | null;
  /**
   * Duration between turn start and completion in milliseconds, if known.
   */
  durationMs?: number | null;
  /**
   * Error associated with a failed or interrupted turn.
   */
  error?: TurnError | null;
  /**
   * Identifier for this turn. Codex-generated turn IDs are UUIDv7.
   */
  id: string;
  /**
   * Thread items currently included in this turn payload.
   */
  items: ThreadItem[];
  /**
   * Describes how much of `items` has been loaded for this turn.
   */
  itemsView?: TurnItemsView & string;
  /**
   * ID of the first turn in the chain of work that led to this turn. Pass this as `rootTurnId` when starting work on behalf of this turn. May be null in older history or a `review/start` response.
   */
  rootTurnId?: string | null;
  /**
   * Unix timestamp (in seconds) when the turn started.
   */
  startedAt?: number | null;
  status: TurnStatus;
  [k: string]: unknown | undefined;
}
export interface UserMessageThreadItem {
  clientId?: string | null;
  content: UserInput[];
  id: string;
  type: UserMessageThreadItemType;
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
export interface HookPromptThreadItem {
  fragments: HookPromptFragment[];
  id: string;
  type: HookPromptThreadItemType;
  [k: string]: unknown | undefined;
}
export interface HookPromptFragment {
  hookRunId: string;
  text: string;
  [k: string]: unknown | undefined;
}
export interface AgentMessageThreadItem {
  delivery?: AgentMessageDelivery | null;
  /**
   * File location captured with this message. Older history may lack this information.
   */
  fileEnvironment?: MessageFileEnvironment | null;
  id: string;
  memoryCitation?: MemoryCitation | null;
  moderation?: AgentMessageModeration | null;
  phase?: MessagePhase | null;
  questions?: AsyncUserInputQuestion[] | null;
  text: string;
  type: AgentMessageThreadItemType;
  [k: string]: unknown | undefined;
}
/**
 * Environment selected for resolving file links when an assistant message was written. These paths describe the originating computer and confer no access to its files.
 */
export interface MessageFileEnvironment {
  /**
   * Working directory of the originating step, used to resolve relative links. Earlier messages may contain only workspace roots.
   */
  cwd?: LegacyAppPathString | null;
  environmentId: string;
  /**
   * Absolute workspace roots in the originating computer's native path format.
   */
  workspaceRoots: LegacyAppPathString[];
  [k: string]: unknown | undefined;
}
export interface MemoryCitation {
  entries: MemoryCitationEntry[];
  threadIds: string[];
  [k: string]: unknown | undefined;
}
export interface MemoryCitationEntry {
  lineEnd: number;
  lineStart: number;
  note: string;
  path: string;
  [k: string]: unknown | undefined;
}
export interface AgentMessageModeration {
  display?: AgentMessageDisplay | null;
  moderated: boolean;
  promptWellbeingResults?: PromptWellbeingResult[] | null;
  [k: string]: unknown | undefined;
}
export interface WellbeingPromptHelplineAnswerReplacement {
  kind: "wellbeingPromptHelpline";
  [k: string]: unknown | undefined;
}
export interface KindBlockReason {
  kind: "cyber";
  trustedAccess?: boolean | null;
  [k: string]: unknown | undefined;
}
/**
 * Wellbeing results for a single scored input item.
 */
export interface PromptWellbeingResult {
  inputItemId: string;
  labels: string[];
  scores: {
    [k: string]: number | undefined;
  };
  [k: string]: unknown | undefined;
}
export interface AsyncUserInputQuestion {
  options?: string[] | null;
  title: string;
}
export interface FunctionCallOutputThreadItem {
  id: string;
  /**
   * A delivery to an active turn can be a prompt, but cannot open its summary.
   */
  isSteer?: boolean;
  /**
   * Sender-provided classification. Absent or null for unclassified outputs.
   */
  kind?: FunctionCallOutputKind | null;
  name: string;
  namespace?: string | null;
  output: FunctionCallOutputBody;
  type: FunctionCallOutputThreadItemType;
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
/**
 * EXPERIMENTAL - proposed plan item content. The completed plan item is authoritative and may not match the concatenation of `PlanDelta` text.
 */
export interface PlanThreadItem {
  id: string;
  text: string;
  type: PlanThreadItemType;
  [k: string]: unknown | undefined;
}
export interface ReasoningThreadItem {
  content?: string[];
  id: string;
  summary?: string[];
  type: ReasoningThreadItemType;
  [k: string]: unknown | undefined;
}
export interface CommandExecutionThreadItem {
  /**
   * The command's output, aggregated from stdout and stderr.
   */
  aggregatedOutput?: string | null;
  /**
   * The command to be executed.
   */
  command: string;
  /**
   * A best-effort parsing of the command to understand the action(s) it will perform. This returns a list of CommandAction objects because a single shell command may be composed of many commands piped together.
   */
  commandActions: CommandAction[];
  /**
   * The command's working directory.
   */
  cwd: LegacyAppPathString;
  /**
   * The duration of the command execution in milliseconds.
   */
  durationMs?: number | null;
  /**
   * The command's exit code.
   */
  exitCode?: number | null;
  id: string;
  /**
   * Trusted first-party plugin id when this command resolves to one plugin script.
   */
  pluginId?: string | null;
  /**
   * Identifier for the underlying PTY process (when available).
   */
  processId?: string | null;
  /**
   * Safe plugin-relative path when this command resolves to one plugin script.
   */
  scriptPath?: string | null;
  source?: CommandExecutionSource & string;
  status: CommandExecutionStatus;
  type: CommandExecutionThreadItemType;
  [k: string]: unknown | undefined;
}
export interface ReadCommandAction {
  command: string;
  name: string;
  path: LegacyAppPathString;
  type: ReadCommandActionType;
  [k: string]: unknown | undefined;
}
export interface ListFilesCommandAction {
  command: string;
  path?: string | null;
  type: ListFilesCommandActionType;
  [k: string]: unknown | undefined;
}
export interface SearchCommandAction {
  command: string;
  path?: string | null;
  query?: string | null;
  type: SearchCommandActionType;
  [k: string]: unknown | undefined;
}
export interface UnknownCommandAction {
  command: string;
  type: UnknownCommandActionType;
  [k: string]: unknown | undefined;
}
export interface FileChangeThreadItem {
  changes: FileUpdateChange[];
  id: string;
  status: PatchApplyStatus;
  type: FileChangeThreadItemType;
  [k: string]: unknown | undefined;
}
export interface FileUpdateChange {
  diff: string;
  kind: PatchChangeKind;
  path: string;
  [k: string]: unknown | undefined;
}
export interface AddPatchChangeKind {
  type: AddPatchChangeKindType;
  [k: string]: unknown | undefined;
}
export interface DeletePatchChangeKind {
  type: DeletePatchChangeKindType;
  [k: string]: unknown | undefined;
}
export interface UpdatePatchChangeKind {
  move_path?: string | null;
  type: UpdatePatchChangeKindType;
  [k: string]: unknown | undefined;
}
export interface McpToolCallThreadItem {
  appContext?: McpToolCallAppContext | null;
  arguments: unknown;
  /**
   * The duration of the MCP tool call in milliseconds.
   */
  durationMs?: number | null;
  /**
   * Registration scope, not necessarily the server's execution environment.
   */
  environmentId?: string | null;
  error?: McpToolCallError | null;
  id: string;
  /**
   * Legacy compatibility field; prefer `mcpAppUi.resourceUri` when available.
   */
  mcpAppResourceUri?: string | null;
  /**
   * Presentation captured from the invoked descriptor; absent in older history.
   */
  mcpAppUi?: McpAppUi | null;
  pluginId?: string | null;
  readOnlyHint?: boolean | null;
  result?: McpToolCallResult | null;
  server: string;
  status: McpToolCallStatus;
  tool: string;
  type: McpToolCallThreadItemType;
  [k: string]: unknown | undefined;
}
export interface McpToolCallAppContext {
  actionName?: string | null;
  appName?: string | null;
  connectorId: string;
  linkId?: string | null;
  resourceUri?: string | null;
  [k: string]: unknown | undefined;
}
export interface McpToolCallError {
  message: string;
  [k: string]: unknown | undefined;
}
/**
 * UI resource and display preference for model invocations, captured from the tool descriptor.
 */
export interface McpAppUi {
  preferredModelDisplayMode: McpAppDisplayMode;
  resourceUri: string;
  [k: string]: unknown | undefined;
}
export interface McpToolCallResult {
  _meta?: unknown;
  content: unknown[];
  structuredContent?: unknown;
  [k: string]: unknown | undefined;
}
export interface DynamicToolCallThreadItem {
  arguments: unknown;
  contentItems?: DynamicToolCallOutputContentItem[] | null;
  /**
   * The duration of the dynamic tool call in milliseconds.
   */
  durationMs?: number | null;
  id: string;
  namespace?: string | null;
  status: DynamicToolCallStatus;
  success?: boolean | null;
  tool: string;
  type: DynamicToolCallThreadItemType;
  [k: string]: unknown | undefined;
}
export interface InputTextDynamicToolCallOutputContentItem {
  text: string;
  type: InputTextDynamicToolCallOutputContentItemType;
  [k: string]: unknown | undefined;
}
export interface InputImageDynamicToolCallOutputContentItem {
  imageUrl: string;
  type: InputImageDynamicToolCallOutputContentItemType;
  [k: string]: unknown | undefined;
}
export interface InputAudioDynamicToolCallOutputContentItem {
  audioUrl: string;
  type: InputAudioDynamicToolCallOutputContentItemType;
  [k: string]: unknown | undefined;
}
export interface CollabAgentToolCallThreadItem {
  /**
   * Last known status of the target agents, when available.
   */
  agentsStates: {
    [k: string]: CollabAgentState | undefined;
  };
  /**
   * Unique identifier for this collab tool call.
   */
  id: string;
  /**
   * Model requested for the spawned agent, when applicable.
   */
  model?: string | null;
  /**
   * Prompt text sent as part of the collab tool call, when available.
   */
  prompt?: string | null;
  /**
   * Reasoning effort requested for the spawned agent, when applicable.
   */
  reasoningEffort?: ReasoningEffort | null;
  /**
   * Thread ID of the receiving agent, when applicable. In case of spawn operation, this corresponds to the newly spawned agent.
   */
  receiverThreadIds: string[];
  /**
   * Thread ID of the agent issuing the collab request.
   */
  senderThreadId: string;
  /**
   * Current status of the collab tool call.
   */
  status: CollabAgentToolCallStatus;
  /**
   * Name of the collab tool that was invoked.
   */
  tool: CollabAgentTool;
  type: CollabAgentToolCallThreadItemType;
  [k: string]: unknown | undefined;
}
export interface CollabAgentState {
  message?: string | null;
  status: CollabAgentStatus;
  [k: string]: unknown | undefined;
}
export interface SubAgentActivityThreadItem {
  agentPath: string;
  agentThreadId: string;
  id: string;
  kind: SubAgentActivityKind;
  /**
   * Resolved model at sub-agent creation; absent from older records and other activities.
   */
  model?: string | null;
  /**
   * Resolved reasoning effort at sub-agent creation, when known.
   */
  reasoningEffort?: ReasoningEffort | null;
  type: SubAgentActivityThreadItemType;
  [k: string]: unknown | undefined;
}
export interface WebSearchThreadItem {
  action?: WebSearchAction | null;
  id: string;
  query: string;
  /**
   * Structured search results returned out-of-band by standalone web search.
   *
   * These stay as opaque JSON at the extension/app-server boundary so new result fields and result types can pass through without a Codex release.
   */
  results?: unknown[] | null;
  type: WebSearchThreadItemType;
  [k: string]: unknown | undefined;
}
export interface SearchWebSearchAction {
  queries?: string[] | null;
  query?: string | null;
  type: SearchWebSearchActionType;
  [k: string]: unknown | undefined;
}
export interface OpenPageWebSearchAction {
  type: OpenPageWebSearchActionType;
  url?: string | null;
  [k: string]: unknown | undefined;
}
export interface FindInPageWebSearchAction {
  pattern?: string | null;
  type: FindInPageWebSearchActionType;
  url?: string | null;
  [k: string]: unknown | undefined;
}
export interface OtherWebSearchAction {
  type: OtherWebSearchActionType;
  [k: string]: unknown | undefined;
}
export interface ImageViewThreadItem {
  id: string;
  path: LegacyAppPathString;
  type: ImageViewThreadItemType;
  [k: string]: unknown | undefined;
}
/**
 * Display item emitted by the interruptible `clock.sleep` tool.
 */
export interface SleepThreadItem {
  durationMs: number;
  id: string;
  type: SleepThreadItemType;
  [k: string]: unknown | undefined;
}
export interface UsageLimitExceededImageGenerationFailure {
  limitId: string;
  resetsAt?: number | null;
  type: UsageLimitExceededImageGenerationFailureType;
  [k: string]: unknown | undefined;
}
/**
 * An image file read for this request, with the path as it appears on the source computer.
 */
export interface ImageGenerationInputImage {
  path: LegacyAppPathString;
  /**
   * Lowercase SHA-256 of the file bytes read before image normalization.
   */
  sha256: string;
  [k: string]: unknown | undefined;
}
export interface FileIdThreadItem {
  fileId: string;
  [k: string]: unknown | undefined;
}
export interface ResultThreadItem {
  result: string;
  [k: string]: unknown | undefined;
}
export interface EnteredReviewModeThreadItem {
  id: string;
  review: string;
  type: EnteredReviewModeThreadItemType;
  [k: string]: unknown | undefined;
}
export interface ExitedReviewModeThreadItem {
  id: string;
  review: string;
  type: ExitedReviewModeThreadItemType;
  [k: string]: unknown | undefined;
}
export interface ContextCompactionThreadItem {
  id: string;
  type: ContextCompactionThreadItemType;
  [k: string]: unknown | undefined;
}
export interface ThreadStatusChangedNotification {
  method: ThreadStatusChangedNotificationMethod;
  params: ThreadStatusChangedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadStatusChangedNotification1 {
  status: ThreadStatus;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadReadStateChangedNotification {
  method: ThreadReadStateChangedNotificationMethod;
  params: ThreadReadStateChangedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadReadStateChangedNotification1 {
  readState: ThreadReadState;
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * The first unread position in a durable local thread. A null position means read. The opaque revision guards edits against activity or marks the caller has not seen.
 */
export interface ThreadReadState {
  firstUnread?: ThreadUnreadPosition | null;
  revision: string;
  [k: string]: unknown | undefined;
}
/**
 * Explicitly marked unread, including when the thread has no turns.
 */
export interface ThreadStartThreadUnreadPosition {
  type: ThreadStartThreadUnreadPositionType;
  [k: string]: unknown | undefined;
}
/**
 * The earliest completed result needing attention.
 */
export interface TurnThreadUnreadPosition {
  turnId: string;
  type: TurnThreadUnreadPositionType;
  [k: string]: unknown | undefined;
}
export interface ThreadArchivedNotification {
  method: ThreadArchivedNotificationMethod;
  params: ThreadArchivedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadArchivedNotification1 {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadDeletedNotification {
  method: ThreadDeletedNotificationMethod;
  params: ThreadDeletedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadDeletedNotification1 {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadUnarchivedNotification {
  method: ThreadUnarchivedNotificationMethod;
  params: ThreadUnarchivedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadUnarchivedNotification1 {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadClosedNotification {
  method: ThreadClosedNotificationMethod;
  params: ThreadClosedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadClosedNotification1 {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRevertedNotification {
  method: ThreadRevertedNotificationMethod;
  params: ThreadRevertedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadRevertedNotification1 {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface SkillsChangedNotification {
  method: SkillsChangedNotificationMethod;
  params: SkillsChangedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Notification emitted when watched local skill files change.
 *
 * Treat this as an invalidation signal and re-run `skills/list` with the client's current parameters when refreshed skill metadata is needed.
 */
export interface SkillsChangedNotification1 {
  [k: string]: unknown | undefined;
}
export interface ThreadNameUpdatedNotification {
  method: ThreadNameUpdatedNotificationMethod;
  params: ThreadNameUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadNameUpdatedNotification1 {
  threadId: string;
  threadName?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadSectionChangedNotification {
  method: ThreadSectionChangedNotificationMethod;
  params: ThreadSectionChangedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Broadcast after a successful move into, within, or out of a section.
 */
export interface ThreadSectionChangedNotification1 {
  /**
   * Destination section, or `null` when the thread was removed from its section.
   */
  sectionId: string | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadAttachmentUpdatedNotification {
  method: ThreadAttachmentUpdatedNotificationMethod;
  params: ThreadAttachmentUpdatedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Notification published after a thread attachment is created or deleted.
 */
export interface ThreadAttachmentUpdatedNotification1 {
  attachmentId: string;
  attachmentType: string;
  identityKey: string;
  operation: ThreadAttachmentOperation;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalUpdatedNotification {
  method: ThreadGoalUpdatedNotificationMethod;
  params: ThreadGoalUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalUpdatedNotification1 {
  goal: ThreadGoal;
  threadId: string;
  turnId?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadGoal {
  createdAt: number;
  objective: string;
  status: ThreadGoalStatus;
  threadId: string;
  timeUsedSeconds: number;
  tokenBudget?: number | null;
  tokensUsed: number;
  updatedAt: number;
  [k: string]: unknown | undefined;
}
export interface ThreadPredictionUpdatedNotification {
  method: ThreadPredictionUpdatedNotificationMethod;
  params: ThreadPredictionUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadPredictionUpdatedNotification1 {
  result: ThreadPredictionResult;
  sourceTurnId: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface CompletedThreadPredictionResult {
  text?: string | null;
  type: CompletedThreadPredictionResultType;
  [k: string]: unknown | undefined;
}
export interface FailedThreadPredictionResult {
  type: FailedThreadPredictionResultType;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalClearedNotification {
  method: ThreadGoalClearedNotificationMethod;
  params: ThreadGoalClearedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadGoalClearedNotification1 {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueChangedNotification {
  method: ThreadQueueChangedNotificationMethod;
  params: ThreadQueueChangedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadQueueChangedNotification1 {
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ProjectChangedNotification {
  method: ProjectChangedNotificationMethod;
  params: ProjectChangedNotification1;
  [k: string]: unknown | undefined;
}
export interface ProjectChangedNotification1 {
  changeType: ProjectChangeType;
  projectId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadProjectUpdatedNotification {
  method: ThreadProjectUpdatedNotificationMethod;
  params: ThreadProjectUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadProjectUpdatedNotification1 {
  projectId: string | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadEnvironmentConnectedNotification {
  method: ThreadEnvironmentConnectedNotificationMethod;
  params: EnvironmentConnectionNotification;
  [k: string]: unknown | undefined;
}
export interface EnvironmentConnectionNotification {
  environmentId: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadEnvironmentDisconnectedNotification {
  method: ThreadEnvironmentDisconnectedNotificationMethod;
  params: EnvironmentConnectionNotification;
  [k: string]: unknown | undefined;
}
export interface ThreadSettingsUpdatedNotification {
  method: ThreadSettingsUpdatedNotificationMethod;
  params: ThreadSettingsUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadSettingsUpdatedNotification1 {
  threadId: string;
  threadSettings: ThreadSettings;
  [k: string]: unknown | undefined;
}
export interface ThreadSettings {
  activePermissionProfile?: ActivePermissionProfile | null;
  approvalPolicy: AskForApproval;
  approvalsReviewer: ApprovalsReviewer;
  collaborationMode: CollaborationMode;
  cwd: AbsolutePathBuf;
  /**
   * Saved list of disabled plugin IDs. Does not yet filter plugin capabilities.
   */
  disabledPluginIds?: string[];
  effort?: ReasoningEffort | null;
  /**
   * Environments configured for future turns. Only a sole selection is the default. `null` means the server does not expose the selection; [] means none are selected.
   */
  environments?: ThreadEnvironment[] | null;
  model: string;
  modelProvider: string;
  /**
   * @deprecated Always `explicitRequestOnly`. Use `effort` for Ultra behavior.
   */
  multiAgentMode?: MultiAgentMode & string;
  /**
   * @deprecated Reports the saved setting; `friendly` and `pragmatic` no longer select a style.
   */
  personality?: Personality | null;
  sandboxPolicy: SandboxPolicy;
  serviceTier?: string | null;
  summary?: ReasoningSummary | null;
  [k: string]: unknown | undefined;
}
export interface ActivePermissionProfile {
  /**
   * Parent profile identifier from the selected permissions profile's `extends` setting, when present.
   */
  extends?: string | null;
  /**
   * Identifier from `default_permissions` or the implicit built-in default, such as `:workspace` or a user-defined `[permissions.<id>]` profile.
   */
  id: string;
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
export interface CustomMultiAgentMode {
  custom: string;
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
export interface ThreadTokenUsageUpdatedNotification {
  method: ThreadTokenUsageUpdatedNotificationMethod;
  params: ThreadTokenUsageUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadTokenUsageUpdatedNotification1 {
  threadId: string;
  tokenUsage: ThreadTokenUsage;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadTokenUsage {
  last: TokenUsageBreakdown;
  modelContextWindow?: number | null;
  total: TokenUsageBreakdown;
  [k: string]: unknown | undefined;
}
export interface TokenUsageBreakdown {
  cacheWriteInputTokens?: number;
  cachedInputTokens: number;
  inputTokens: number;
  outputTokens: number;
  reasoningOutputTokens: number;
  totalTokens: number;
  [k: string]: unknown | undefined;
}
export interface ThreadSampleTextDeltaNotification {
  method: ThreadSampleTextDeltaNotificationMethod;
  params: ThreadSampleTextDeltaNotification1;
  [k: string]: unknown | undefined;
}
export interface ThreadSampleTextDeltaNotification1 {
  /**
   * Provisional text. The final RPC response determines whether the sample is usable.
   */
  delta: string;
  /**
   * The ID of the `thread/sample` request on this connection.
   */
  requestId: RequestId;
  [k: string]: unknown | undefined;
}
export interface TurnStartedNotification {
  method: TurnStartedNotificationMethod;
  params: TurnStartedNotification1;
  [k: string]: unknown | undefined;
}
export interface TurnStartedNotification1 {
  threadId: string;
  turn: Turn;
  [k: string]: unknown | undefined;
}
export interface HookStartedNotification {
  method: HookStartedNotificationMethod;
  params: HookStartedNotification1;
  [k: string]: unknown | undefined;
}
export interface HookStartedNotification1 {
  run: HookRunSummary;
  threadId: string;
  turnId?: string | null;
  [k: string]: unknown | undefined;
}
export interface HookRunSummary {
  completedAt?: number | null;
  displayOrder: number;
  durationMs?: number | null;
  entries: HookOutputEntry[];
  eventName: HookEventName;
  executionMode: HookExecutionMode;
  handlerType: HookHandlerType;
  id: string;
  scope: HookScope;
  source?: HookSource & string;
  sourcePath: LegacyAppPathString;
  startedAt: number;
  status: HookRunStatus;
  statusMessage?: string | null;
  [k: string]: unknown | undefined;
}
export interface HookOutputEntry {
  kind: HookOutputEntryKind;
  text: string;
  [k: string]: unknown | undefined;
}
export interface TurnCompletedNotification {
  method: TurnCompletedNotificationMethod;
  params: TurnCompletedNotification1;
  [k: string]: unknown | undefined;
}
export interface TurnCompletedNotification1 {
  threadId: string;
  turn: Turn;
  [k: string]: unknown | undefined;
}
export interface HookCompletedNotification {
  method: HookCompletedNotificationMethod;
  params: HookCompletedNotification1;
  [k: string]: unknown | undefined;
}
export interface HookCompletedNotification1 {
  run: HookRunSummary;
  threadId: string;
  turnId?: string | null;
  [k: string]: unknown | undefined;
}
export interface TurnDiffUpdatedNotification {
  method: TurnDiffUpdatedNotificationMethod;
  params: TurnDiffUpdatedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Notification that the turn-level unified diff has changed. Contains the latest aggregated diff across all file changes in the turn.
 */
export interface TurnDiffUpdatedNotification1 {
  diff: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface TurnPlanUpdatedNotification {
  method: TurnPlanUpdatedNotificationMethod;
  params: TurnPlanUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface TurnPlanUpdatedNotification1 {
  explanation?: string | null;
  plan: TurnPlanStep[];
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface TurnPlanStep {
  status: TurnPlanStepStatus;
  step: string;
  [k: string]: unknown | undefined;
}
export interface ItemStartedNotification {
  method: ItemStartedNotificationMethod;
  params: ItemStartedNotification1;
  [k: string]: unknown | undefined;
}
export interface ItemStartedNotification1 {
  item: ThreadItem;
  /**
   * Unix timestamp (in milliseconds) when this item lifecycle started.
   */
  startedAtMs: number;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ItemAutoApprovalReviewStartedNotification {
  method: ItemAutoApprovalReviewStartedNotificationMethod;
  params: ItemGuardianApprovalReviewStartedNotification;
  [k: string]: unknown | undefined;
}
/**
 * [UNSTABLE] Temporary notification payload for approval auto-review. This shape is expected to change soon.
 */
export interface ItemGuardianApprovalReviewStartedNotification {
  action: GuardianApprovalReviewAction;
  review: GuardianApprovalReview;
  /**
   * Stable identifier for this review.
   */
  reviewId: string;
  /**
   * Unix timestamp (in milliseconds) when this review started.
   */
  startedAtMs: number;
  /**
   * Identifier for the reviewed item or tool call when one exists.
   *
   * In most cases, one review maps to one target item. The exceptions are - execve reviews, where a single command may contain multiple execve calls to review (only possible when using the shell_zsh_fork feature) - stdin reviews, which refer to the existing parent command item and have a separate approval ID in the action payload - network policy reviews, where there is no target item
   *
   * A network call is triggered by a CommandExecution item, so having a target_item_id set to the CommandExecution item would be misleading because the review is about the network call, not the command execution. Therefore, target_item_id is set to None for network policy reviews.
   */
  targetItemId?: string | null;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface CommandGuardianApprovalReviewAction {
  command: string;
  cwd: LegacyAppPathString;
  source: GuardianCommandSource;
  type: CommandGuardianApprovalReviewActionType;
  [k: string]: unknown | undefined;
}
export interface ExecveGuardianApprovalReviewAction {
  argv: string[];
  cwd: AbsolutePathBuf;
  program: string;
  source: GuardianCommandSource;
  type: ExecveGuardianApprovalReviewActionType;
  [k: string]: unknown | undefined;
}
/**
 * A child approval for input to an existing command execution item.
 */
export interface WriteStdinGuardianApprovalReviewAction {
  approvalId: string;
  cwd: LegacyAppPathString;
  processId: string;
  stdin: string;
  type: WriteStdinGuardianApprovalReviewActionType;
  [k: string]: unknown | undefined;
}
export interface ApplyPatchGuardianApprovalReviewAction {
  cwd: LegacyAppPathString;
  files: LegacyAppPathString[];
  type: ApplyPatchGuardianApprovalReviewActionType;
  [k: string]: unknown | undefined;
}
export interface NetworkAccessGuardianApprovalReviewAction {
  host: string;
  port: number;
  protocol: NetworkApprovalProtocol;
  target: string;
  type: NetworkAccessGuardianApprovalReviewActionType;
  [k: string]: unknown | undefined;
}
export interface McpToolCallGuardianApprovalReviewAction {
  connectorId?: string | null;
  connectorName?: string | null;
  server: string;
  toolName: string;
  toolTitle?: string | null;
  type: McpToolCallGuardianApprovalReviewActionType;
  [k: string]: unknown | undefined;
}
export interface RequestPermissionsGuardianApprovalReviewAction {
  permissions: RequestPermissionProfile;
  reason?: string | null;
  type: RequestPermissionsGuardianApprovalReviewActionType;
  [k: string]: unknown | undefined;
}
export interface RequestPermissionProfile {
  fileSystem?: AdditionalFileSystemPermissions | null;
  network?: AdditionalNetworkPermissions | null;
}
export interface AdditionalFileSystemPermissions {
  entries?: FileSystemSandboxEntry[] | null;
  globScanMaxDepth?: number | null;
  /**
   * This will be removed in favor of `entries`.
   */
  read?: LegacyAppPathString[] | null;
  /**
   * This will be removed in favor of `entries`.
   */
  write?: LegacyAppPathString[] | null;
  [k: string]: unknown | undefined;
}
export interface FileSystemSandboxEntry {
  access: FileSystemAccessMode;
  path: FileSystemPath;
  [k: string]: unknown | undefined;
}
export interface PathFileSystemPath {
  path: LegacyAppPathString;
  type: PathFileSystemPathType;
  [k: string]: unknown | undefined;
}
export interface GlobPatternFileSystemPath {
  pattern: string;
  type: GlobPatternFileSystemPathType;
  [k: string]: unknown | undefined;
}
export interface SpecialFileSystemPath {
  type: SpecialFileSystemPathType;
  value: FileSystemSpecialPath;
  [k: string]: unknown | undefined;
}
export interface RootFileSystemSpecialPath {
  kind: "root";
  [k: string]: unknown | undefined;
}
export interface MinimalFileSystemSpecialPath {
  kind: "minimal";
  [k: string]: unknown | undefined;
}
export interface KindFileSystemSpecialPath {
  kind: "project_roots";
  subpath?: LegacyAppPathString | null;
  [k: string]: unknown | undefined;
}
export interface TmpdirFileSystemSpecialPath {
  kind: "tmpdir";
  [k: string]: unknown | undefined;
}
export interface SlashTmpFileSystemSpecialPath {
  kind: "slash_tmp";
  [k: string]: unknown | undefined;
}
export interface AdditionalNetworkPermissions {
  enabled?: boolean | null;
  [k: string]: unknown | undefined;
}
/**
 * [UNSTABLE] Temporary approval auto-review payload used by `item/autoApprovalReview/*` notifications. This shape is expected to change soon.
 */
export interface GuardianApprovalReview {
  rationale?: string | null;
  riskLevel?: GuardianRiskLevel | null;
  status: GuardianApprovalReviewStatus;
  userAuthorization?: GuardianUserAuthorization | null;
  [k: string]: unknown | undefined;
}
export interface ItemAutoApprovalReviewCompletedNotification {
  method: ItemAutoApprovalReviewCompletedNotificationMethod;
  params: ItemGuardianApprovalReviewCompletedNotification;
  [k: string]: unknown | undefined;
}
/**
 * [UNSTABLE] Temporary notification payload for approval auto-review. This shape is expected to change soon.
 */
export interface ItemGuardianApprovalReviewCompletedNotification {
  action: GuardianApprovalReviewAction;
  /**
   * Unix timestamp (in milliseconds) when this review completed.
   */
  completedAtMs: number;
  decisionSource: AutoReviewDecisionSource;
  review: GuardianApprovalReview;
  /**
   * Stable identifier for this review.
   */
  reviewId: string;
  /**
   * Unix timestamp (in milliseconds) when this review started.
   */
  startedAtMs: number;
  /**
   * Identifier for the reviewed item or tool call when one exists.
   *
   * In most cases, one review maps to one target item. The exceptions are - execve reviews, where a single command may contain multiple execve calls to review (only possible when using the shell_zsh_fork feature) - stdin reviews, which refer to the existing parent command item and have a separate approval ID in the action payload - network policy reviews, where there is no target item
   *
   * A network call is triggered by a CommandExecution item, so having a target_item_id set to the CommandExecution item would be misleading because the review is about the network call, not the command execution. Therefore, target_item_id is set to None for network policy reviews.
   */
  targetItemId?: string | null;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface AutoApprovalReviewStrictReviewRequiredNotification {
  method: AutoApprovalReviewStrictReviewRequiredNotificationMethod;
  params: StrictReviewRequiredNotification;
  [k: string]: unknown | undefined;
}
export interface StrictReviewRequiredNotification {
  /**
   * Unix timestamp (in milliseconds) when this review started.
   */
  startedAtMs: number;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ItemCompletedNotification {
  method: ItemCompletedNotificationMethod;
  params: ItemCompletedNotification1;
  [k: string]: unknown | undefined;
}
export interface ItemCompletedNotification1 {
  /**
   * Unix timestamp (in milliseconds) when this item lifecycle completed.
   */
  completedAtMs: number;
  /**
   * Native content tokens for the completed assistant message, including a sampled footer. Null when unavailable. Completion telemetry is not part of the stored thread item.
   */
  contentTokenCount?: number | null;
  item: ThreadItem;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ItemAgentMessageDeltaNotification {
  method: ItemAgentMessageDeltaNotificationMethod;
  params: AgentMessageDeltaNotification;
  [k: string]: unknown | undefined;
}
export interface AgentMessageDeltaNotification {
  delta: string;
  itemId: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - proposed plan streaming deltas for plan items.
 */
export interface ItemPlanDeltaNotification {
  method: ItemPlanDeltaNotificationMethod;
  params: PlanDeltaNotification;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - proposed plan streaming deltas for plan items. Clients should not assume concatenated deltas match the completed plan item content.
 */
export interface PlanDeltaNotification {
  delta: string;
  itemId: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
/**
 * Stream base64-encoded stdout/stderr chunks for a running `command/exec` session.
 */
export interface CommandExecOutputDeltaNotification {
  method: CommandExecOutputDeltaNotificationMethod;
  params: CommandExecOutputDeltaNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Base64-encoded output chunk emitted for a streaming `command/exec` request.
 *
 * These notifications are connection-scoped. If the originating connection closes, the server terminates the process.
 */
export interface CommandExecOutputDeltaNotification1 {
  /**
   * `true` on the final streamed chunk for a stream when `outputBytesCap` truncated later output on that stream.
   */
  capReached: boolean;
  /**
   * Base64-encoded output bytes.
   */
  deltaBase64: string;
  /**
   * Client-supplied, connection-scoped `processId` from the original `command/exec` request.
   */
  processId: string;
  /**
   * Output stream for this chunk.
   */
  stream: CommandExecOutputStream;
  [k: string]: unknown | undefined;
}
/**
 * Stream base64-encoded stdout/stderr chunks for a running `process/spawn` session.
 */
export interface ProcessOutputDeltaNotification {
  method: ProcessOutputDeltaNotificationMethod;
  params: ProcessOutputDeltaNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Base64-encoded output chunk emitted for a streaming `process/spawn` request.
 */
export interface ProcessOutputDeltaNotification1 {
  /**
   * True on the final streamed chunk for this stream when output was truncated by `outputBytesCap`.
   */
  capReached: boolean;
  /**
   * Base64-encoded output bytes.
   */
  deltaBase64: string;
  /**
   * Client-supplied, connection-scoped `processHandle` from `process/spawn`.
   */
  processHandle: string;
  /**
   * Output stream this chunk belongs to.
   */
  stream: ProcessOutputStream;
  [k: string]: unknown | undefined;
}
export interface ThreadSearchPartialNotification {
  method: ThreadSearchPartialNotificationMethod;
  params: ThreadSearchPartialNotification1;
  [k: string]: unknown | undefined;
}
/**
 * A best-effort incremental batch for `thread/search/stream`. Match `requestId` to the request on this connection. Only a small subset of verified matches may be emitted; rows are unique and arrive in discovery order, but may be dropped under load or fall outside the final sorted page. Thread fields use stored metadata and the current watched status; live thread settings are enriched in the final response. Replace provisional rows with the authoritative final response. No partials follow it or an error.
 */
export interface ThreadSearchPartialNotification1 {
  data: ThreadSearchResult[];
  requestId: RequestId;
  [k: string]: unknown | undefined;
}
export interface ThreadSearchResult {
  snippet: string;
  thread: Thread;
  [k: string]: unknown | undefined;
}
/**
 * Final exit notification for a `process/spawn` session.
 */
export interface ProcessExitedNotification {
  method: ProcessExitedNotificationMethod;
  params: ProcessExitedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Final process exit notification for `process/spawn`.
 */
export interface ProcessExitedNotification1 {
  /**
   * Process exit code.
   */
  exitCode: number;
  /**
   * Whether output collection hit its post-exit deadline before seeing EOF or reaching the requested byte cap on either stream. Older servers omit this field.
   */
  outputDrainTimedOut?: boolean | null;
  /**
   * Client-supplied, connection-scoped `processHandle` from `process/spawn`.
   */
  processHandle: string;
  /**
   * Buffered stderr capture.
   *
   * Empty when stderr was streamed via `process/outputDelta`.
   */
  stderr: string;
  /**
   * Whether stderr reached `outputBytesCap`.
   *
   * In streaming mode, stderr is empty and cap state is also reported on the final stderr `process/outputDelta` notification.
   */
  stderrCapReached: boolean;
  /**
   * Buffered stdout capture.
   *
   * Empty when stdout was streamed via `process/outputDelta`.
   */
  stdout: string;
  /**
   * Whether stdout reached `outputBytesCap`.
   *
   * In streaming mode, stdout is empty and cap state is also reported on the final stdout `process/outputDelta` notification.
   */
  stdoutCapReached: boolean;
  [k: string]: unknown | undefined;
}
export interface ItemCommandExecutionOutputDeltaNotification {
  method: ItemCommandExecutionOutputDeltaNotificationMethod;
  params: CommandExecutionOutputDeltaNotification;
  [k: string]: unknown | undefined;
}
export interface CommandExecutionOutputDeltaNotification {
  delta: string;
  itemId: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ItemCommandExecutionTerminalInteractionNotification {
  method: ItemCommandExecutionTerminalInteractionNotificationMethod;
  params: TerminalInteractionNotification;
  [k: string]: unknown | undefined;
}
export interface TerminalInteractionNotification {
  itemId: string;
  processId: string;
  stdin: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
/**
 * Deprecated legacy apply_patch output stream notification.
 */
export interface ItemFileChangeOutputDeltaNotification {
  method: ItemFileChangeOutputDeltaNotificationMethod;
  params: FileChangeOutputDeltaNotification;
  [k: string]: unknown | undefined;
}
/**
 * Deprecated legacy notification for `apply_patch` textual output.
 *
 * The server no longer emits this notification.
 */
export interface FileChangeOutputDeltaNotification {
  delta: string;
  itemId: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ItemFileChangePatchUpdatedNotification {
  method: ItemFileChangePatchUpdatedNotificationMethod;
  params: FileChangePatchUpdatedNotification;
  [k: string]: unknown | undefined;
}
export interface FileChangePatchUpdatedNotification {
  changes: FileUpdateChange[];
  itemId: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ServerRequestResolvedNotification {
  method: ServerRequestResolvedNotificationMethod;
  params: ServerRequestResolvedNotification1;
  [k: string]: unknown | undefined;
}
export interface ServerRequestResolvedNotification1 {
  requestId: RequestId;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ItemMcpToolCallProgressNotification {
  method: ItemMcpToolCallProgressNotificationMethod;
  params: McpToolCallProgressNotification;
  [k: string]: unknown | undefined;
}
export interface McpToolCallProgressNotification {
  itemId: string;
  message: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface McpServerOauthLoginCompletedNotification {
  method: McpServerOauthLoginCompletedNotificationMethod;
  params: McpServerOauthLoginCompletedNotification1;
  [k: string]: unknown | undefined;
}
export interface McpServerOauthLoginCompletedNotification1 {
  error?: string | null;
  /**
   * Identifies the explicit login attempt. Older servers omit this field.
   */
  loginId?: string | null;
  name: string;
  success: boolean;
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface McpServerStartupStatusUpdatedNotification {
  method: McpServerStartupStatusUpdatedNotificationMethod;
  params: McpServerStatusUpdatedNotification;
  [k: string]: unknown | undefined;
}
export interface McpServerStatusUpdatedNotification {
  /**
   * Elapsed startup time for a measured attempt. Older servers omit this field.
   */
  durationMs?: number | null;
  /**
   * Registration scope, not necessarily the server's execution environment.
   */
  environmentId?: string | null;
  error?: string | null;
  failureReason?: McpServerStartupFailureReason | null;
  name: string;
  status: McpServerStartupState;
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface McpServerEventStreamNotificationNotification {
  method: McpServerEventStreamNotificationNotificationMethod;
  params: McpServerEventStreamNotification;
  [k: string]: unknown | undefined;
}
export interface McpServerEventStreamNotification {
  notification: McpServerEventNotification;
  subscriptionId: string;
  [k: string]: unknown | undefined;
}
export interface McpServerEventNotification {
  method: string;
  params: unknown;
  [k: string]: unknown | undefined;
}
export interface AccountUpdatedNotification {
  method: AccountUpdatedNotificationMethod;
  params: AccountUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface AccountUpdatedNotification1 {
  authMode?: AuthMode | null;
  planType?: PlanType | null;
  /**
   * Set when initial routing discovery completes for the same authenticated owner.
   */
  reason?: AccountUpdateReason | null;
  [k: string]: unknown | undefined;
}
export interface AccountGatewayOAuthChangedNotification {
  method: AccountGatewayOAuthChangedNotificationMethod;
  params: GatewayOAuthChangedNotification;
  [k: string]: unknown | undefined;
}
export interface GatewayOAuthChangedNotification {
  /**
   * Authorization handoff, sent only to the connection that started login.
   */
  authUrl?: string | null;
  error?: string | null;
  /**
   * Identifies the completed device login attempt.
   */
  loginId?: string | null;
  providerId: string;
  status: GatewayOAuthStatus;
  [k: string]: unknown | undefined;
}
export interface AccountRateLimitsUpdatedNotification {
  method: AccountRateLimitsUpdatedNotificationMethod;
  params: AccountRateLimitsUpdatedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Sparse rolling rate-limit update.
 *
 * Clients should merge available values into the most recent `account/rateLimits/read` response or refetch that snapshot. Nullable account metadata may be unavailable in a rolling update and does not clear a previously observed value.
 */
export interface AccountRateLimitsUpdatedNotification1 {
  rateLimits: RateLimitSnapshot;
  [k: string]: unknown | undefined;
}
export interface RateLimitSnapshot {
  credits?: CreditsSnapshot | null;
  individualLimit?: SpendControlLimitSnapshot | null;
  limitId?: string | null;
  limitName?: string | null;
  /**
   * Normal model whose display name and reasoning options describe this quota alias.
   */
  normalModelSlug?: string | null;
  planType?: PlanType | null;
  primary?: RateLimitWindow | null;
  rateLimitReachedType?: RateLimitReachedType | null;
  secondary?: RateLimitWindow | null;
  /**
   * Backend-reported spend-control state. `None` is unavailable, not a sparse-update recovery.
   */
  spendControlReached?: boolean | null;
  [k: string]: unknown | undefined;
}
export interface CreditsSnapshot {
  balance?: string | null;
  hasCredits: boolean;
  unlimited: boolean;
  [k: string]: unknown | undefined;
}
export interface SpendControlLimitSnapshot {
  /**
   * Decimal amount, or "unlimited" when the provider has no spend cap.
   */
  limit: string;
  /**
   * For an unlimited cap this is 100 for compatibility. Ignore it for display and warnings.
   */
  remainingPercent: number;
  resetsAt: number;
  /**
   * Unit of `used` and any numeric `limit`. Older servers omit this for credits.
   */
  unit?: SpendControlUnit & string;
  used: string;
  [k: string]: unknown | undefined;
}
export interface RateLimitWindow {
  resetsAt?: number | null;
  usedPercent: number;
  windowDurationMins?: number | null;
  [k: string]: unknown | undefined;
}
export interface AppListUpdatedNotification {
  method: AppListUpdatedNotificationMethod;
  params: AppListUpdatedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - notification emitted when the app list changes.
 */
export interface AppListUpdatedNotification1 {
  data: AppInfo[];
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - app metadata returned by app-list APIs.
 */
export interface AppInfo {
  appMetadata?: AppMetadata | null;
  branding?: AppBranding | null;
  description?: string | null;
  distributionChannel?: string | null;
  iconAssets?: {
    [k: string]: string | undefined;
  } | null;
  iconDarkAssets?: {
    [k: string]: string | undefined;
  } | null;
  id: string;
  installUrl?: string | null;
  isAccessible?: boolean;
  /**
   * Whether this app is enabled in config.toml. Example: ```toml [apps.bad_app] enabled = false ```
   */
  isEnabled?: boolean;
  labels?: {
    [k: string]: string | undefined;
  } | null;
  logoUrl?: string | null;
  logoUrlDark?: string | null;
  name: string;
  pluginDisplayNames?: string[];
  [k: string]: unknown | undefined;
}
export interface AppMetadata {
  categories?: string[] | null;
  developer?: string | null;
  firstPartyRequiresInstall?: boolean | null;
  review?: AppReview | null;
  screenshots?: AppScreenshot[] | null;
  seoDescription?: string | null;
  showInComposerWhenUnlinked?: boolean | null;
  subCategories?: string[] | null;
  version?: string | null;
  versionId?: string | null;
  versionNotes?: string | null;
  [k: string]: unknown | undefined;
}
export interface AppReview {
  status: string;
  [k: string]: unknown | undefined;
}
export interface AppScreenshot {
  fileId?: string | null;
  url?: string | null;
  userPrompt: string;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - app metadata returned by app-list APIs.
 */
export interface AppBranding {
  category?: string | null;
  developer?: string | null;
  isDiscoverableApp: boolean;
  privacyPolicy?: string | null;
  termsOfService?: string | null;
  website?: string | null;
  [k: string]: unknown | undefined;
}
export interface RemoteControlStatusChangedNotification {
  method: RemoteControlStatusChangedNotificationMethod;
  params: RemoteControlStatusChangedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Current remote-control connection status and remote identity exposed to clients.
 */
export interface RemoteControlStatusChangedNotification1 {
  environmentId?: string | null;
  installationId: string;
  serverName: string;
  status: RemoteControlConnectionStatus;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportProgressNotification {
  method: ExternalAgentConfigImportProgressNotificationMethod;
  params: ExternalAgentConfigImportProgressNotification1;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportProgressNotification1 {
  importId: string;
  itemTypeResults: ExternalAgentConfigImportTypeResult[];
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportTypeResult {
  failures: ExternalAgentConfigImportItemTypeFailure[];
  itemType: ExternalAgentConfigMigrationItemType;
  successes: ExternalAgentConfigImportItemTypeSuccess[];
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
export interface ExternalAgentConfigImportItemTypeSuccess {
  cwd?: string | null;
  itemType: ExternalAgentConfigMigrationItemType;
  source?: string | null;
  target?: string | null;
  /**
   * Original title for an imported session; null for other item types.
   */
  title?: string | null;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportCompletedNotification {
  method: ExternalAgentConfigImportCompletedNotificationMethod;
  params: ExternalAgentConfigImportCompletedNotification1;
  [k: string]: unknown | undefined;
}
export interface ExternalAgentConfigImportCompletedNotification1 {
  importId: string;
  itemTypeResults: ExternalAgentConfigImportTypeResult[];
  [k: string]: unknown | undefined;
}
export interface FsChangedNotification {
  method: FsChangedNotificationMethod;
  params: FsChangedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * Filesystem watch notification emitted for `fs/watch` subscribers.
 */
export interface FsChangedNotification1 {
  /**
   * File or directory paths associated with this event.
   */
  changedPaths: AbsolutePathBuf[];
  /**
   * Watch identifier previously provided to `fs/watch`.
   */
  watchId: string;
  [k: string]: unknown | undefined;
}
export interface ItemReasoningSummaryTextDeltaNotification {
  method: ItemReasoningSummaryTextDeltaNotificationMethod;
  params: ReasoningSummaryTextDeltaNotification;
  [k: string]: unknown | undefined;
}
export interface ReasoningSummaryTextDeltaNotification {
  delta: string;
  itemId: string;
  summaryIndex: number;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ItemReasoningSummaryPartAddedNotification {
  method: ItemReasoningSummaryPartAddedNotificationMethod;
  params: ReasoningSummaryPartAddedNotification;
  [k: string]: unknown | undefined;
}
export interface ReasoningSummaryPartAddedNotification {
  itemId: string;
  summaryIndex: number;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ItemReasoningTextDeltaNotification {
  method: ItemReasoningTextDeltaNotificationMethod;
  params: ReasoningTextDeltaNotification;
  [k: string]: unknown | undefined;
}
export interface ReasoningTextDeltaNotification {
  contentIndex: number;
  delta: string;
  itemId: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
/**
 * Deprecated: Use `ContextCompaction` item type instead.
 */
export interface ThreadCompactedNotification {
  method: ThreadCompactedNotificationMethod;
  params: ContextCompactedNotification;
  [k: string]: unknown | undefined;
}
/**
 * Deprecated: Use `ContextCompaction` item type instead.
 */
export interface ContextCompactedNotification {
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ModelReroutedNotification {
  method: ModelReroutedNotificationMethod;
  params: ModelReroutedNotification1;
  [k: string]: unknown | undefined;
}
export interface ModelReroutedNotification1 {
  fromModel: string;
  reason: ModelRerouteReason;
  threadId: string;
  toModel: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ModelVerificationNotification {
  method: ModelVerificationNotificationMethod;
  params: ModelVerificationNotification1;
  [k: string]: unknown | undefined;
}
export interface ModelVerificationNotification1 {
  threadId: string;
  turnId: string;
  verifications: ModelVerification[];
  [k: string]: unknown | undefined;
}
export interface ModelProviderAuthRecoveryStartedNotification {
  method: ModelProviderAuthRecoveryStartedNotificationMethod;
  params: AuthRecoveryNotification;
  [k: string]: unknown | undefined;
}
export interface AuthRecoveryNotification {
  message: string;
  provider: string;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ModelProviderAuthRecoveryCompletedNotification {
  method: ModelProviderAuthRecoveryCompletedNotificationMethod;
  params: AuthRecoveryNotification;
  [k: string]: unknown | undefined;
}
export interface TurnModerationMetadataNotification {
  method: TurnModerationMetadataNotificationMethod;
  params: TurnModerationMetadataNotification1;
  [k: string]: unknown | undefined;
}
export interface TurnModerationMetadataNotification1 {
  metadata: unknown;
  threadId: string;
  turnId: string;
  [k: string]: unknown | undefined;
}
export interface ModelSafetyBufferingUpdatedNotification {
  method: ModelSafetyBufferingUpdatedNotificationMethod;
  params: ModelSafetyBufferingUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface ModelSafetyBufferingUpdatedNotification1 {
  fasterModel?: string | null;
  model: string;
  reasons: string[];
  showBufferingUi: boolean;
  threadId: string;
  turnId: string;
  useCases: string[];
  [k: string]: unknown | undefined;
}
export interface WarningNotification {
  method: WarningNotificationMethod;
  params: WarningNotification1;
  [k: string]: unknown | undefined;
}
export interface WarningNotification1 {
  /**
   * Concise warning message for the user.
   */
  message: string;
  /**
   * Optional thread target when the warning applies to a specific thread.
   */
  threadId?: string | null;
  [k: string]: unknown | undefined;
}
export interface GuardianWarningNotification {
  method: GuardianWarningNotificationMethod;
  params: GuardianWarningNotification1;
  [k: string]: unknown | undefined;
}
export interface GuardianWarningNotification1 {
  /**
   * Concise guardian warning message for the user.
   */
  message: string;
  /**
   * Thread target for the guardian warning.
   */
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface DeprecationNoticeNotification {
  method: DeprecationNoticeNotificationMethod;
  params: DeprecationNoticeNotification1;
  [k: string]: unknown | undefined;
}
export interface DeprecationNoticeNotification1 {
  /**
   * Optional extra guidance, such as migration steps or rationale.
   */
  details?: string | null;
  /**
   * Concise summary of what is deprecated.
   */
  summary: string;
  [k: string]: unknown | undefined;
}
export interface ConfigWarningNotification {
  method: ConfigWarningNotificationMethod;
  params: ConfigWarningNotification1;
  [k: string]: unknown | undefined;
}
export interface ConfigWarningNotification1 {
  /**
   * Optional extra guidance or error details.
   */
  details?: string | null;
  /**
   * Optional path to the config file that triggered the warning.
   */
  path?: string | null;
  /**
   * Optional range for the error location inside the config file.
   */
  range?: TextRange | null;
  /**
   * Concise summary of the warning.
   */
  summary: string;
  [k: string]: unknown | undefined;
}
export interface TextRange {
  end: TextPosition;
  start: TextPosition;
  [k: string]: unknown | undefined;
}
export interface TextPosition {
  /**
   * 1-based column number (in Unicode scalar values).
   */
  column: number;
  /**
   * 1-based line number.
   */
  line: number;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionUpdatedNotification {
  method: FuzzyFileSearchSessionUpdatedNotificationMethod;
  params: FuzzyFileSearchSessionUpdatedNotification1;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionUpdatedNotification1 {
  files: FuzzyFileSearchResult[];
  query: string;
  sessionId: string;
  [k: string]: unknown | undefined;
}
/**
 * Superset of [`codex_file_search::FileMatch`]
 */
export interface FuzzyFileSearchResult {
  file_name: string;
  indices?: number[] | null;
  match_type: FuzzyFileSearchMatchType;
  path: string;
  root: string;
  score: number;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionCompletedNotification {
  method: FuzzyFileSearchSessionCompletedNotificationMethod;
  params: FuzzyFileSearchSessionCompletedNotification1;
  [k: string]: unknown | undefined;
}
export interface FuzzyFileSearchSessionCompletedNotification1 {
  sessionId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeStartedNotification {
  method: ThreadRealtimeStartedNotificationMethod;
  params: ThreadRealtimeStartedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - emitted when thread realtime startup is accepted.
 */
export interface ThreadRealtimeStartedNotification1 {
  realtimeSessionId?: string | null;
  threadId: string;
  version: RealtimeConversationVersion;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeItemAddedNotification {
  method: ThreadRealtimeItemAddedNotificationMethod;
  params: ThreadRealtimeItemAddedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - raw non-audio thread realtime item emitted by the backend.
 */
export interface ThreadRealtimeItemAddedNotification1 {
  item: unknown;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeItemStartedNotification {
  method: ThreadRealtimeItemStartedNotificationMethod;
  params: ThreadRealtimeItemStartedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - a realtime timeline item started before its content streams.
 */
export interface ThreadRealtimeItemStartedNotification1 {
  item: ThreadRealtimeItem;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface RealtimeSessionStartedThreadRealtimeItem {
  type: RealtimeSessionStartedThreadRealtimeItemType;
  [k: string]: unknown | undefined;
}
export interface FrameThreadRealtimeItem {
  channels: ThreadRealtimeFrameChannels;
  type: FrameThreadRealtimeItemType;
  [k: string]: unknown | undefined;
}
/**
 * A frame holds one or more payloads, at most one per channel. They share one ID, observation time, and seal. Currently, `voice_transcript` is required.
 */
export interface ThreadRealtimeFrameChannels {
  voice_transcript: ThreadRealtimeVoiceTranscript;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeVoiceTranscript {
  role: ThreadRealtimeTranscriptRole;
  text: string;
  [k: string]: unknown | undefined;
}
export interface TranscriptSegmentThreadRealtimeItem {
  role: ThreadRealtimeTranscriptRole;
  text: string;
  type: TranscriptSegmentThreadRealtimeItemType;
  [k: string]: unknown | undefined;
}
export interface BemItemPromotedThreadRealtimeItem {
  item_id: string;
  presentation: ThreadRealtimeBemItemPresentation;
  turn_id: string;
  type: BemItemPromotedThreadRealtimeItemType;
  [k: string]: unknown | undefined;
}
export interface WholeItemThreadRealtimeBemItemPresentation {
  type: WholeItemThreadRealtimeBemItemPresentationType;
  [k: string]: unknown | undefined;
}
export interface InlineMarkdownThreadRealtimeBemItemPresentation {
  type: InlineMarkdownThreadRealtimeBemItemPresentationType;
  [k: string]: unknown | undefined;
}
export interface InlineVisualizationThreadRealtimeBemItemPresentation {
  index: number;
  type: InlineVisualizationThreadRealtimeBemItemPresentationType;
  [k: string]: unknown | undefined;
}
export interface RealtimeSessionClosedThreadRealtimeItem {
  outcome: ThreadRealtimeSessionOutcome;
  type: RealtimeSessionClosedThreadRealtimeItemType;
  [k: string]: unknown | undefined;
}
export interface TurnInputAcceptedThreadRealtimeItem {
  handoff_id: string;
  input: string;
  input_item_id: string;
  mode: ThreadRealtimeHandoffMode;
  source_event_ids: string[];
  turn_id: string;
  type: TurnInputAcceptedThreadRealtimeItemType;
  [k: string]: unknown | undefined;
}
export interface SessionInputSavedThreadRealtimeItem {
  input: string;
  input_item_id: string;
  reason: ThreadRealtimeSessionInputReason;
  source_event_ids: string[];
  type: SessionInputSavedThreadRealtimeItemType;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeItemTranscriptDeltaNotification {
  method: ThreadRealtimeItemTranscriptDeltaNotificationMethod;
  params: ThreadRealtimeItemTranscriptDeltaNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - text appended to an active realtime transcript item.
 */
export interface ThreadRealtimeItemTranscriptDeltaNotification1 {
  delta: string;
  itemId: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeItemCompletedNotification {
  method: ThreadRealtimeItemCompletedNotificationMethod;
  params: ThreadRealtimeItemCompletedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - a realtime timeline item published after canonical commit.
 */
export interface ThreadRealtimeItemCompletedNotification1 {
  item: ThreadRealtimeItem;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeTranscriptDeltaNotification {
  method: ThreadRealtimeTranscriptDeltaNotificationMethod;
  params: ThreadRealtimeTranscriptDeltaNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - flat transcript delta emitted whenever realtime transcript text changes.
 */
export interface ThreadRealtimeTranscriptDeltaNotification1 {
  /**
   * Live transcript delta from the realtime event.
   */
  delta: string;
  role: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeTranscriptDoneNotification {
  method: ThreadRealtimeTranscriptDoneNotificationMethod;
  params: ThreadRealtimeTranscriptDoneNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - final transcript text emitted when realtime completes a transcript part.
 */
export interface ThreadRealtimeTranscriptDoneNotification1 {
  role: string;
  /**
   * Final complete text for the transcript part.
   */
  text: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeOutputAudioDeltaNotification {
  method: ThreadRealtimeOutputAudioDeltaNotificationMethod;
  params: ThreadRealtimeOutputAudioDeltaNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - streamed output audio emitted by thread realtime.
 */
export interface ThreadRealtimeOutputAudioDeltaNotification1 {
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
export interface ThreadRealtimeSdpNotification {
  method: ThreadRealtimeSdpNotificationMethod;
  params: ThreadRealtimeSdpNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - emitted with the remote SDP for a WebRTC realtime session.
 */
export interface ThreadRealtimeSdpNotification1 {
  sdp: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeErrorNotification {
  method: ThreadRealtimeErrorNotificationMethod;
  params: ThreadRealtimeErrorNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - emitted when thread realtime encounters an error.
 */
export interface ThreadRealtimeErrorNotification1 {
  message: string;
  threadId: string;
  [k: string]: unknown | undefined;
}
export interface ThreadRealtimeClosedNotification {
  method: ThreadRealtimeClosedNotificationMethod;
  params: ThreadRealtimeClosedNotification1;
  [k: string]: unknown | undefined;
}
/**
 * EXPERIMENTAL - emitted when thread realtime transport closes.
 */
export interface ThreadRealtimeClosedNotification1 {
  reason?: string | null;
  threadId: string;
  [k: string]: unknown | undefined;
}
/**
 * Notifies the user of world-writable directories on Windows, which cannot be protected by the sandbox.
 */
export interface WindowsWorldWritableWarningNotification {
  method: WindowsWorldWritableWarningNotificationMethod;
  params: WindowsWorldWritableWarningNotification1;
  [k: string]: unknown | undefined;
}
export interface WindowsWorldWritableWarningNotification1 {
  extraCount: number;
  failedScan: boolean;
  samplePaths: string[];
  [k: string]: unknown | undefined;
}
export interface WindowsSandboxSetupCompletedNotification {
  method: WindowsSandboxSetupCompletedNotificationMethod;
  params: WindowsSandboxSetupCompletedNotification1;
  [k: string]: unknown | undefined;
}
export interface WindowsSandboxSetupCompletedNotification1 {
  error?: string | null;
  mode: WindowsSandboxSetupMode;
  success: boolean;
  [k: string]: unknown | undefined;
}
export interface AccountLoginCompletedNotification {
  method: AccountLoginCompletedNotificationMethod;
  params: AccountLoginCompletedNotification1;
  [k: string]: unknown | undefined;
}
export interface AccountLoginCompletedNotification1 {
  error?: string | null;
  loginId?: string | null;
  onboardingEntrypoint?: DesktopOnboardingEntrypoint | null;
  success: boolean;
  [k: string]: unknown | undefined;
}
