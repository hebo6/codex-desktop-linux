// 此文件由 scripts/generate-protocol-code.mjs 自动生成，请勿手动修改
// Codex CLI 版本：codex-cli 0.180.0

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
export type ThreadListItem =
  | ThreadItem
  | ({
      /**
       * Unix timestamp in milliseconds when the item completed, if recorded.
       */
      completedAtMs?: number | null;
      /**
       * Unix timestamp in milliseconds when the item started, if recorded.
       */
      startedAtMs?: number | null;
      [k: string]: unknown | undefined;
    } & (UserMessageThreadListItem | ImageGenerationThreadListItem));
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
} & (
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
  | ContextCompactionThreadItem
);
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
/**
 * A non-empty reasoning effort value advertised by the model.
 */
export type ReasoningEffort = string;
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
/**
 * A path that is guaranteed to be absolute and normalized (though it is not guaranteed to be canonicalized or exist on the filesystem).
 *
 * IMPORTANT: When deserializing an `AbsolutePathBuf`, a base path must be set using [AbsolutePathBufGuard::new]. If no base path is set, the deserialization will fail unless the path being deserialized is already absolute.
 */
export type AbsolutePathBuf = string;
export type ImageGenerationThreadItemType = "imageGeneration";
export type EnteredReviewModeThreadItemType = "enteredReviewMode";
export type ExitedReviewModeThreadItemType = "exitedReviewMode";
export type ContextCompactionThreadItemType = "contextCompaction";
export type ThreadListInput = UserInput | DeferredImageInput;
export type DeferredImageInput = ImageDeferredImageInput;
export type ImageDeferredImageInputType = "image";
export type UserMessageThreadListItemType = "userMessage";
export type ImageGenerationThreadListItemType = "imageGeneration";
export type TurnItemsView = "notLoaded" | "summary" | "full";
export type ThreadTurnMetadataRecord =
  | FileEditsThreadTurnMetadataRecord
  | ToolCardThreadTurnMetadataRecord
  | McpToolCallThreadTurnMetadataRecord
  | AgentThreadTurnMetadataRecord
  | CommandThreadTurnMetadataRecord
  | ReasoningThreadTurnMetadataRecord
  | CommentaryThreadTurnMetadataRecord
  | SteerThreadTurnMetadataRecord
  | SteerInlineImageThreadTurnMetadataRecord
  | AttachmentThreadTurnMetadataRecord
  | GeneratedImageThreadTurnMetadataRecord
  | WebSearchThreadTurnMetadataRecord;
export type FileEditsThreadTurnMetadataRecordType = "fileEdits";
export type ThreadTurnToolCard =
  | PageThreadTurnToolCard
  | DriveThreadTurnToolCard
  | SiteScheduleThreadTurnToolCard
  | SiteThreadTurnToolCard
  | BrowserToolThreadTurnToolCard
  | EnvironmentReviewThreadTurnToolCard
  | CreatedTaskThreadTurnToolCard
  | AutomationViewThreadTurnToolCard
  | AutomationDeleteThreadTurnToolCard
  | EnvironmentSetupThreadTurnToolCard;
export type ThreadTurnMetadataResourceActivity = "read" | "created" | "updated";
export type PageThreadTurnToolCardType = "page";
export type DriveThreadTurnToolCardType = "drive";
export type SiteScheduleThreadTurnToolCardType = "siteSchedule";
export type SiteThreadTurnToolCardType = "site";
export type ToolSurface = BrowserUseToolSurface | ComputerUseToolSurface;
export type WebMcpCallKind = "listTools" | "invokeTool";
export type ComputerUseApp =
  | {
      appId: string;
      kind: "appId";
      [k: string]: unknown | undefined;
    }
  | {
      displayName: string;
      kind: "displayName";
      [k: string]: unknown | undefined;
    };
export type BrowserToolThreadTurnToolCardType = "browserTool";
export type EnvironmentReviewThreadTurnToolCardType = "environmentReview";
export type CreatedTaskThreadTurnToolCardType = "createdTask";
export type AutomationViewThreadTurnToolCardType = "automationView";
export type AutomationKind = "cron" | "heartbeat";
export type AutomationDeleteStatus = "deleted" | "not_found";
export type AutomationDeleteThreadTurnToolCardType = "automationDelete";
export type EnvironmentSetupThreadTurnToolCardType = "environmentSetup";
export type ToolCardThreadTurnMetadataRecordType = "toolCard";
export type McpToolCallThreadTurnMetadataRecordType = "mcpToolCall";
export type ThreadTurnAgentActivity =
  | LifecycleThreadTurnAgentActivity
  | CollaborationThreadTurnAgentActivity
  | ParticipantThreadTurnAgentActivity;
export type LifecycleThreadTurnAgentActivityType = "lifecycle";
export type CollaborationThreadTurnAgentActivityType = "collaboration";
export type ParticipantThreadTurnAgentActivityType = "participant";
export type AgentThreadTurnMetadataRecordType = "agent";
export type CommandThreadTurnMetadataRecordType = "command";
export type ReasoningThreadTurnMetadataRecordType = "reasoning";
export type CommentaryThreadTurnMetadataRecordType = "commentary";
export type SteerThreadTurnMetadataRecordType = "steer";
export type SteerInlineImageThreadTurnMetadataRecordType = "steerInlineImage";
export type AttachmentThreadTurnMetadataRecordType = "attachment";
export type GeneratedImageThreadTurnMetadataRecordType = "generatedImage";
export type WebSearchThreadTurnMetadataRecordType = "webSearch";
export type TurnStatus = "completed" | "interrupted" | "failed" | "inProgress";

export interface ThreadTurnsListResponse {
  /**
   * Opaque cursor to pass as `cursor` when reversing `sortDirection`. This is only populated when the page contains at least one turn. Use it with the opposite `sortDirection` to include the anchor turn again and catch updates to that turn.
   */
  backwardsCursor?: string | null;
  data: ThreadListTurn[];
  /**
   * Opaque revision of the thread's persisted items. Available on `notLoaded` pages and eligible local experimental `summary` pages.
   *
   * To reuse item pages across `thread/resume`, read this revision before fetching the items and again after both the item reads and resume finish. All three revisions, including the one returned by `thread/resume`, must be non-null and equal.
   *
   * The same check permits reusing completed turns' summary items and saved records. Finish metadata continuations before the last read. Use fresh turn headers and cursors, and reuse records only for turns that remain completed. Require the same ordered turn IDs and output options.
   */
  itemsRevision?: string | null;
  /**
   * Opaque cursor to pass to the next call to continue after the last turn. if None, there are no more turns to return.
   */
  nextCursor?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadListTurn {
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
  items: ThreadListItem[];
  /**
   * Describes how much of `items` has been loaded for this turn.
   */
  itemsView?: TurnItemsView & string;
  /**
   * First page of saved metadata, if available.
   */
  metadata?: ThreadTurnMetadataPage | null;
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
export interface UserMessageThreadListItem {
  clientId?: string | null;
  content: ThreadListInput[];
  id: string;
  type: UserMessageThreadListItemType;
  [k: string]: unknown | undefined;
}
export interface ImageDeferredImageInput {
  detail?: ImageDetail | null;
  imageRef: ThreadImageRef;
  type: ImageDeferredImageInputType;
  [k: string]: unknown | undefined;
}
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
export interface ImageGenerationThreadListItem {
  failure?: ImageGenerationFailure | null;
  generationId?: string | null;
  id: string;
  imageMetadata?: {
    [k: string]: unknown | undefined;
  };
  imageRef: ThreadImageRef;
  inputImages?: ImageGenerationInputImage[];
  revisedPrompt?: string | null;
  savedPath?: AbsolutePathBuf | null;
  status: string;
  transparentBackground?: boolean | null;
  type: ImageGenerationThreadListItemType;
  [k: string]: unknown | undefined;
}
/**
 * A page of facts. Multiple entries can refer to the same original item.
 */
export interface ThreadTurnMetadataPage {
  data: ThreadMetadataEntry[];
  /**
   * Continue with `thread/metadata/list` in the same scope. Null marks the end.
   */
  nextCursor?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadMetadataEntry {
  /**
   * Rollout ordinal of the originating item or completion event.
   */
  firstSeenOrdinal: number;
  record: ThreadTurnMetadataRecord;
  /**
   * Original history item for disclosure. Null for facts captured at turn completion.
   */
  sourceItemId?: string | null;
  turnId: string;
  [k: string]: unknown | undefined;
}
/**
 * Ordered changes from one patch, with the last preceding command's working directory.
 */
export interface FileEditsThreadTurnMetadataRecord {
  cwd?: LegacyAppPathString | null;
  files: ThreadTurnMetadataFileEdit[];
  type: FileEditsThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
/**
 * One file in an original patch. Only the final occurrence carries net counts. Both counts are null for earlier occurrences and fully reverted edits.
 */
export interface ThreadTurnMetadataFileEdit {
  added?: number | null;
  path: LegacyAppPathString;
  removed?: number | null;
  renamedTo?: LegacyAppPathString | null;
  [k: string]: unknown | undefined;
}
export interface ToolCardThreadTurnMetadataRecord {
  card: ThreadTurnToolCard;
  type: ToolCardThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
export interface PageThreadTurnToolCard {
  activity: ThreadTurnMetadataResourceActivity;
  pageId: string;
  title?: string | null;
  type: PageThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
export interface DriveThreadTurnToolCard {
  mimeType?: string | null;
  title?: string | null;
  type: DriveThreadTurnToolCardType;
  urls: string[];
  [k: string]: unknown | undefined;
}
export interface SiteScheduleThreadTurnToolCard {
  automation: SiteAutomation;
  type: SiteScheduleThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
/**
 * Display fields from a successfully created Sites schedule, in the original tool schema.
 */
export interface SiteAutomation {
  display_schedule?: string | null;
  id: string;
  is_enabled: boolean;
  /**
   * Only the first upcoming run is displayed.
   */
  next_run_times?: string[] | null;
  schedule: string;
  title: string;
  [k: string]: unknown | undefined;
}
export interface SiteThreadTurnToolCard {
  /**
   * Argument fallback only. A result project ID belongs to the receipt.
   */
  projectId?: string | null;
  /**
   * Project and deployment fields in the originating tool's schema.
   */
  receipt: SiteReceipt;
  type: SiteThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
/**
 * Sparse project and deployment fields retain the originating tool's snake_case names.
 */
export interface SiteReceipt {
  current_live_url?: string | null;
  current_preview_url?: string | null;
  deployment?: SitePublication | null;
  deployment_url?: string | null;
  error?: boolean | null;
  has_mcp?: boolean | null;
  id?: string | null;
  is_async_publication?: boolean | null;
  is_current?: boolean | null;
  kind?: string | null;
  mcp_connection?: SiteMcpConnection | null;
  project_id?: string | null;
  /**
   * Omission keeps the previous suggestion. Null clears it.
   */
  schedule_suggestion?: (SiteScheduleSuggestion | null) | null;
  slug?: string | null;
  status?: string | null;
  title?: string | null;
  type?: string | null;
  updated_at?: string | null;
  url?: string | null;
  version_id?: string | null;
  [k: string]: unknown | undefined;
}
export interface SitePublication {
  current_live_url?: string | null;
  current_preview_url?: string | null;
  deployment_url?: string | null;
  error?: boolean | null;
  has_mcp?: boolean | null;
  id?: string | null;
  is_async_publication?: boolean | null;
  is_current?: boolean | null;
  kind?: string | null;
  mcp_connection?: SiteMcpConnection | null;
  project_id?: string | null;
  slug?: string | null;
  status?: string | null;
  title?: string | null;
  type?: string | null;
  updated_at?: string | null;
  url?: string | null;
  version_id?: string | null;
  [k: string]: unknown | undefined;
}
/**
 * Presence alone matters. Connection details stay on the source item.
 */
export interface SiteMcpConnection {
  [k: string]: unknown | undefined;
}
export interface SiteScheduleSuggestion {
  schedule?: string | null;
  title: string;
  [k: string]: unknown | undefined;
}
export interface BrowserToolThreadTurnToolCard {
  computerUseChrome: boolean;
  pageUrl?: string | null;
  /**
   * Display fields from codex/toolSurface, with ordered WebMCP calls for this item.
   */
  surface?: ToolSurface | null;
  title?: string | null;
  type: BrowserToolThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
export interface BrowserUseToolSurface {
  backend?: string | null;
  browserFamily?: string | null;
  browserId?: string | null;
  extensionInstanceId?: string | null;
  history?: BrowserHistory | null;
  kind: "browserUse";
  openTabs?: BrowserTab[] | null;
  sessionEnded?: boolean | null;
  webMcpCalls?: WebMcpCall[] | null;
  [k: string]: unknown | undefined;
}
export interface BrowserHistory {
  browser_id: string;
  provider: string;
  [k: string]: unknown | undefined;
}
export interface BrowserTab {
  faviconUrl?: string | null;
  id: number;
  title?: string | null;
  url?: string | null;
  [k: string]: unknown | undefined;
}
export interface WebMcpCall {
  hasDetails?: boolean;
  kind: WebMcpCallKind;
  name: string;
  sourceHostname?: string | null;
  title?: string | null;
  [k: string]: unknown | undefined;
}
export interface ComputerUseToolSurface {
  app?: ComputerUseApp | null;
  kind: "computerUse";
  [k: string]: unknown | undefined;
}
/**
 * Successful review before environment setup. Details remain on the source item.
 */
export interface EnvironmentReviewThreadTurnToolCard {
  type: EnvironmentReviewThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
export interface CreatedTaskThreadTurnToolCard {
  clientThreadId?: string | null;
  hostId?: string | null;
  kind: string;
  target?: string | null;
  threadId?: string | null;
  type: CreatedTaskThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
export interface AutomationViewThreadTurnToolCard {
  automationId: string;
  type: AutomationViewThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
export interface AutomationDeleteThreadTurnToolCard {
  automationId: string;
  snapshot?: AutomationSnapshot | null;
  status: AutomationDeleteStatus;
  type: AutomationDeleteThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
export interface AutomationSnapshot {
  kind: AutomationKind;
  name: string;
  rrule: string;
  [k: string]: unknown | undefined;
}
export interface EnvironmentSetupThreadTurnToolCard {
  access: string;
  name: string;
  /**
   * A missing domain list is distinct from an explicitly empty list.
   */
  networkDomains?: string[] | null;
  networkEnabled: boolean;
  repositories: string[];
  secretNames: string[];
  success: boolean;
  type: EnvironmentSetupThreadTurnToolCardType;
  [k: string]: unknown | undefined;
}
export interface McpToolCallThreadTurnMetadataRecord {
  appContext?: McpToolCallAppContext | null;
  card?: ThreadTurnToolCard | null;
  /**
   * Use only declared resources when true, even if the declaration is empty.
   */
  hasExplicitResourceActivities: boolean;
  pluginId?: string | null;
  /**
   * Null uses the tool's default attribution. An empty list explicitly suppresses it.
   */
  providers?: ThreadTurnProviderCredit[] | null;
  /**
   * Widgets and errors need the original item for display. Sources remain available.
   */
  requiresFullItem?: boolean;
  /**
   * When absent, use the URI from appContext.
   */
  resourceUri?: string | null;
  /**
   * Occurrences in source order, including repeated references to the same resource.
   */
  resources: ThreadTurnMetadataExternalResource[];
  server: string;
  tool: string;
  type: McpToolCallThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
export interface ThreadTurnProviderCredit {
  accessMode?: string | null;
  delayMinutes?: number | null;
  icons?: ThreadTurnProviderIcon[] | null;
  id: string;
  title: string;
  [k: string]: unknown | undefined;
}
export interface ThreadTurnProviderIcon {
  src: string;
  theme?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadTurnMetadataExternalResource {
  activities: ThreadTurnMetadataResourceActivity[];
  /**
   * Scoped to the call's provider.
   */
  id: string;
  mimeType?: string | null;
  title?: string | null;
  url: string;
  [k: string]: unknown | undefined;
}
export interface AgentThreadTurnMetadataRecord {
  activity: ThreadTurnAgentActivity;
  type: AgentThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
export interface LifecycleThreadTurnAgentActivity {
  agentPath: string;
  agentThreadId: string;
  kind: SubAgentActivityKind;
  model?: string | null;
  type: LifecycleThreadTurnAgentActivityType;
  [k: string]: unknown | undefined;
}
export interface CollaborationThreadTurnAgentActivity {
  /**
   * Bounded title input for each recipient. Null preserves the prior assignment unless deferred.
   */
  assignmentPreview?: string | null;
  /**
   * The assignment changed. Read the source item to display its title.
   */
  assignmentPreviewDeferred?: boolean;
  model?: string | null;
  senderThreadId: string;
  status: CollabAgentToolCallStatus;
  tool: CollabAgentTool;
  type: CollaborationThreadTurnAgentActivityType;
  [k: string]: unknown | undefined;
}
/**
 * A recipient or reported state of the same collaboration item.
 */
export interface ParticipantThreadTurnAgentActivity {
  receiverIndex?: number | null;
  status?: CollabAgentStatus | null;
  threadId: string;
  type: ParticipantThreadTurnAgentActivityType;
  [k: string]: unknown | undefined;
}
export interface CommandThreadTurnMetadataRecord {
  type: CommandThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
export interface ReasoningThreadTurnMetadataRecord {
  type: ReasoningThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
export interface CommentaryThreadTurnMetadataRecord {
  type: CommentaryThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
export interface SteerThreadTurnMetadataRecord {
  /**
   * Original message ID supplied by the client, only at content index zero.
   */
  clientId?: string | null;
  contentIndex: number;
  input: UserInput;
  type: SteerThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
/**
 * Read the original steering input at this index for preview bytes.
 */
export interface SteerInlineImageThreadTurnMetadataRecord {
  /**
   * Original message ID supplied by the client, only at content index zero.
   */
  clientId?: string | null;
  contentIndex: number;
  type: SteerInlineImageThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
export interface AttachmentThreadTurnMetadataRecord {
  path: LegacyAppPathString;
  type: AttachmentThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
export interface GeneratedImageThreadTurnMetadataRecord {
  failure?: ImageGenerationFailure | null;
  fileId?: string | null;
  hasPanoramaPrompt?: boolean | null;
  savedPath?: LegacyAppPathString | null;
  status: string;
  transparentBackground?: boolean | null;
  type: GeneratedImageThreadTurnMetadataRecordType;
  [k: string]: unknown | undefined;
}
/**
 * Search occurrences and result links can span multiple entries for the same item.
 */
export interface WebSearchThreadTurnMetadataRecord {
  links: ThreadTurnSearchLink[];
  queries: string[];
  /**
   * The search action's singular query, carried only on the item's first record.
   */
  query?: string | null;
  type: WebSearchThreadTurnMetadataRecordType;
  viewedUrl?: string | null;
  [k: string]: unknown | undefined;
}
export interface ThreadTurnSearchLink {
  title?: string | null;
  url: string;
  [k: string]: unknown | undefined;
}
