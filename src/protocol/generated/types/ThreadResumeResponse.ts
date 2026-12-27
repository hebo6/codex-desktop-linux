// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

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
 * A non-empty reasoning effort value advertised by the model.
 */
export type ReasoningEffort = string;
/**
 * A path that is guaranteed to be absolute and normalized (though it is not guaranteed to be canonicalized or exist on the filesystem).
 *
 * IMPORTANT: When deserializing an `AbsolutePathBuf`, a base path must be set using [AbsolutePathBufGuard::new]. If no base path is set, the deserialization will fail unless the path being deserialized is already absolute.
 */
export type AbsolutePathBuf = string;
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
export type LegacyAppPathString = string;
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
/**
 * Controls the effective multi-agent delegation instructions for a turn. `custom` means the configured mode hint defines the policy instead of a built-in policy.
 */
export type MultiAgentMode = ("explicitRequestOnly" | "proactive") | CustomMultiAgentMode;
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
export type ThreadHistoryMode = "legacy" | "paginated";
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

export interface ThreadResumeResponse {
  /**
   * Named or implicit built-in profile that produced the active permissions, when known.
   */
  activePermissionProfile?: ActivePermissionProfile | null;
  approvalPolicy: AskForApproval;
  /**
   * Reviewer currently used for approval requests on this thread.
   */
  approvalsReviewer: ApprovalsReviewer;
  /**
   * Effective collaboration mode. Absent when resuming from an older server.
   */
  collaborationMode?: CollaborationMode | null;
  cwd: AbsolutePathBuf;
  /**
   * Saved list of disabled plugin IDs. Does not yet filter plugin capabilities.
   */
  disabledPluginIds?: string[];
  /**
   * `thread/turns/list` page returned when requested by `initialTurnsPage`.
   */
  initialTurnsPage?: TurnsPage | null;
  /**
   * Environment-native paths to instruction source files currently loaded for this thread.
   */
  instructionSources?: LegacyAppPathString[];
  /**
   * Opaque cursor for hydrating paginated items backwards.
   *
   * Pass this as `cursor` to `thread/items/list` with `sortDirection: "desc"`. The first page includes the item identified by the cursor.
   */
  itemsBackwardsCursor?: string | null;
  /**
   * Opaque revision of the thread's persisted items.
   *
   * See `thread/turns/list` for when you can reuse item pages across resume.
   */
  itemsRevision?: string | null;
  model: string;
  modelProvider: string;
  /**
   * @deprecated Always `explicitRequestOnly`. Use `reasoningEffort` for Ultra behavior.
   */
  multiAgentMode?: MultiAgentMode & string;
  reasoningEffort?: ReasoningEffort | null;
  /**
   * Thread-scoped runtime workspace roots used to materialize `:workspace_roots`.
   */
  runtimeWorkspaceRoots?: AbsolutePathBuf[];
  /**
   * Legacy sandbox policy retained for compatibility. Experimental clients should prefer `activePermissionProfile` for profile provenance.
   */
  sandbox: SandboxPolicy;
  serviceTier?: string | null;
  thread: Thread;
  /**
   * Opaque cursor for hydrating paginated turns backwards.
   *
   * Pass this as `cursor` to `thread/turns/list` with `sortDirection: "desc"`. The first page includes the turn identified by the cursor.
   */
  turnsBackwardsCursor?: string | null;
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
export interface TurnsPage {
  backwardsCursor?: string | null;
  data: Turn[];
  nextCursor?: string | null;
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
