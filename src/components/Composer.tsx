import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import type { ConversationTurnConfiguration } from "../app/useConversation";
import type { TaskDirectory } from "../app/useServerProjects";
import type { ProjectDirectory, ServerProjects } from "../appServer/serverEventState";
import type { ComposerMentionReference } from "../app/useComposerCapabilities";
import type { AttachmentDraft, DraftAttachment } from "../app/useTabAttachments";
import { useSavedPrompts } from "../app/useSavedPrompts";
import { draftToInput, hasDraftContent, isMediaInput, restoreQueuedDraft } from "../content/queuedDraft";
import {
  browserBlobUrls,
  useBlobUrl,
  type BlobUrlFactory,
} from "../content/useBlobUrl";
import type { FuzzyFileSearchResult } from "../protocol/generated/types/FuzzyFileSearchResponse";
import type { Model } from "../protocol/generated/types/ModelListResponse";
import type { PermissionProfileSummary } from "../protocol/generated/types/PermissionProfileListResponse";
import type { SkillMetadata } from "../protocol/generated/types/SkillsListResponse";
import type { TurnStartParams } from "../protocol/generated";
import {
  readClipboardFiles,
  type ClipboardFileResult,
  type ClipboardFilesReader,
} from "../transport/clipboard";
import { draftStore as persistentDraftStore, type DraftStore, type StoredDraft } from "../transport/drafts";
import {
  savedPromptStore as persistentSavedPromptStore,
  type SavedPrompt,
  type SavedPromptStore,
} from "../transport/savedPrompts";
import {
  ComposerAccessoryPanel,
  ComposerAccessoryRow,
} from "./ComposerAccessoryPanel";
import { FilePreviewDialog, type BlobImagePreviewRequest } from "./FilePreviewDialog";
import { isEscapeDismissal } from "./keyboardEvents";
import { ModelPicker, supportsEffort } from "./ModelPicker";
import { overflowTitleProps } from "./overflowTitle";
import { SafeMarkdown } from "./SafeMarkdown";
import { SavedPromptManagerDialog } from "./SavedPromptManagerDialog";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  SearchIcon,
} from "./SidebarIcons";
import {
  useComposerHistory,
  type ComposerHistorySnapshot,
  type ComposerSelection,
} from "./useComposerHistory";
import { closingLayerProps, usePresence, usePresenceValue } from "./usePresence";
import overlayMotion from "./OverlayMotion.module.css";
import styles from "./Composer.module.css";

type StructuredInput = Extract<
  TurnStartParams["input"][number],
  { type: "skill" | "mention" }
>;
type MenuKind = "/" | "$" | "@";

interface Trigger {
  readonly kind: MenuKind;
  readonly start: number;
  readonly end: number;
  readonly query: string;
}

interface Suggestion {
  readonly id: string;
  readonly kind: "command" | "skill" | "file" | "app" | "plugin" | "notice";
  readonly name: string;
  readonly description: string;
  readonly source: string;
  readonly disabled?: boolean;
  readonly disabledReason?: string | undefined;
  readonly value?: SkillMetadata | FuzzyFileSearchResult | SlashCommand | ComposerMentionReference;
}

interface SlashCommand {
  readonly name: string;
  readonly description: string;
  readonly behavior: "compact" | "review" | "insert" | "attach" | "goal" | "settings" | "unavailable";
  readonly unavailableReason?: string;
}

const SLASH_COMMANDS: readonly SlashCommand[] = [
  { name: "review", description: "审查当前工作区的未提交修改", behavior: "review" },
  { name: "compact", description: "压缩当前会话上下文", behavior: "compact" },
  { name: "continue", description: "继续最近可继续的任务", behavior: "unavailable", unavailableReason: "请从最近会话列表选择要继续的任务" },
  { name: "goal", description: "创建或查看会话目标", behavior: "goal" },
  { name: "init", description: "初始化项目指导文件", behavior: "insert" },
  { name: "mcp", description: "查看 MCP 工具和资源", behavior: "insert" },
  { name: "plan", description: "请求计划模式", behavior: "insert" },
  { name: "settings", description: "打开客户端设置", behavior: "settings" },
  { name: "feedback", description: "打开反馈入口", behavior: "unavailable", unavailableReason: "当前版本未配置反馈地址" },
  { name: "attach", description: "选择并附加图片", behavior: "attach" },
];

type ComposerContent = StoredDraft;

const MAX_IMAGE_SIZE = 16 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = Object.freeze([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
] as const);
const IMAGE_ACCEPT = SUPPORTED_IMAGE_TYPES.join(",");
type SupportedImageType = (typeof SUPPORTED_IMAGE_TYPES)[number];
type AttachmentSource = "drop" | "paste" | "picker";
type ImageValidator = (blob: Blob) => Promise<void>;

export interface ComposerProps {
  readonly activeTurn: boolean;
  readonly attachmentDraft: AttachmentDraft;
  readonly cwd: string | null;
  readonly draftKey?: string | null;
  readonly draftStore?: DraftStore;
  readonly savedPromptStore?: SavedPromptStore;
  readonly blobUrlFactory?: BlobUrlFactory;
  readonly clipboardFilesReader?: ClipboardFilesReader;
  readonly imageValidator?: ImageValidator;
  readonly initialText?: string;
  readonly queueEdit?: { readonly id: string; readonly input: TurnStartParams["input"] } | null;
  readonly onQueueEditApplied?: (id: string) => void;
  readonly onQueueEditAvailabilityChange?: (available: boolean) => void;
  readonly error: string | null;
  readonly models?: readonly Model[];
  readonly modelsLoading?: boolean;
  readonly defaultModel?: string | null;
  readonly defaultEffort?: string | null;
  readonly defaultModelSource?: "catalog" | "config" | "thread";
  readonly defaultPermission?: string | null;
  readonly permissions?: readonly PermissionProfileSummary[];
  readonly permissionsLoading?: boolean;
  readonly projects?: ServerProjects;
  readonly projectId?: string | null;
  readonly mentionReferences?: readonly ComposerMentionReference[];
  readonly mentionsLoading?: boolean;
  readonly mentionsError?: string | null;
  readonly accessoryPanel?: ReactNode;
  readonly contextIndicator?: ReactNode;
  readonly interactionPanel?: ReactNode;
  readonly inputHidden?: boolean;
  readonly onDismiss?: () => void;
  readonly onSubmitted?: () => void;
  readonly skills?: readonly SkillMetadata[];
  readonly skillsLoading?: boolean;
  readonly shellCommandActive?: boolean;
  readonly capabilitiesError?: string | null;
  readonly canRunImmediateCommands?: boolean;
  readonly onLoadSkills?: (forceReload?: boolean) => Promise<void>;
  readonly onLoadMentions?: (forceReload?: boolean) => Promise<void>;
  readonly onCwdChange?: (directory: TaskDirectory) => void;
  readonly onRetryProjects?: () => void;
  readonly onRetryModels?: (() => void) | undefined;
  readonly onDraftPresenceChange?: (draftKey: string, present: boolean) => void;
  readonly onPickCwd?: () => Promise<string | null>;
  readonly onRunImmediateCommand?: (command: "compact" | "review") => Promise<boolean>;
  readonly onRunShellCommand: (
    command: string,
    configuration?: ConversationTurnConfiguration,
  ) => Promise<boolean>;
  readonly onOpenGoal?: () => void;
  readonly onOpenSettings?: () => void;
  readonly onQueue: (input: TurnStartParams["input"]) => Promise<boolean>;
  readonly onSearchFiles?: (query: string) => Promise<readonly FuzzyFileSearchResult[]>;
  readonly onSend: (
    input: TurnStartParams["input"],
    configuration?: ConversationTurnConfiguration,
  ) => Promise<boolean>;
  readonly onStop: () => Promise<boolean>;
  readonly stopping: boolean;
  readonly submitting: boolean;
  readonly showProjectPicker: boolean;
}

export function Composer({
  activeTurn,
  attachmentDraft,
  cwd,
  draftKey = null,
  draftStore = persistentDraftStore,
  savedPromptStore = persistentSavedPromptStore,
  blobUrlFactory = browserBlobUrls,
  clipboardFilesReader = readClipboardFiles,
  imageValidator = validateBrowserImage,
  initialText = "",
  queueEdit = null,
  onQueueEditApplied,
  onQueueEditAvailabilityChange,
  error,
  models = [],
  modelsLoading = false,
  defaultModel: defaultModelId = null,
  defaultEffort = null,
  defaultModelSource = "catalog",
  defaultPermission = null,
  permissions = [],
  permissionsLoading = false,
  projects,
  projectId = null,
  mentionReferences = [],
  mentionsLoading = false,
  mentionsError = null,
  accessoryPanel,
  contextIndicator,
  interactionPanel,
  inputHidden = false,
  onDismiss,
  onSubmitted,
  skills = [],
  skillsLoading = false,
  shellCommandActive = false,
  capabilitiesError = null,
  canRunImmediateCommands = false,
  onLoadSkills,
  onLoadMentions,
  onCwdChange,
  onRetryProjects,
  onRetryModels,
  onDraftPresenceChange,
  onPickCwd,
  onRunImmediateCommand,
  onRunShellCommand,
  onOpenGoal,
  onOpenSettings,
  onQueue,
  onSearchFiles,
  onSend,
  onStop,
  stopping,
  submitting,
  showProjectPicker,
}: ComposerProps) {
  const {
    breakMerge: breakComposerHistoryMerge,
    change: changeComposerContent,
    getSelection: getComposerSelection,
    redo: redoComposerContent,
    rememberSelection: rememberComposerHistorySelection,
    reset: resetComposerContent,
    undo: undoComposerContent,
    value: composerContent,
  } = useComposerHistory<ComposerContent>(
    { text: initialText, tokens: [] },
    collapsedSelection(initialText.length),
    composerContentsEqual,
  );
  const { text, tokens, restoredInput } = composerContent;
  const [attachments, setAttachments] = attachmentDraft;
  const [selectedTokenIndex, setSelectedTokenIndex] = useState<number | null>(null);
  const [editingCwd, setEditingCwd] = useState(false);
  const [cwdInput, setCwdInput] = useState(cwd ?? "");
  const [cwdError, setCwdError] = useState<string | null>(null);
  const [pickingCwd, setPickingCwd] = useState(false);
  const [trigger, setTrigger] = useState<Trigger | null>(() =>
    initialText.startsWith("!")
      ? null
      : findTrigger(initialText, initialText.length),
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [fileResults, setFileResults] = useState<readonly FuzzyFileSearchResult[]>([]);
  const [fileSearchLoading, setFileSearchLoading] = useState(false);
  const [fileSearchError, setFileSearchError] = useState<string | null>(null);
  const [draftPersistenceError, setDraftPersistenceError] = useState<string | null>(null);
  const [draftLoadFailed, setDraftLoadFailed] = useState(false);
  const [draftLoadAttempt, setDraftLoadAttempt] = useState(0);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [selectedEffort, setSelectedEffort] = useState<string | null>(null);
  const [selectedPermission, setSelectedPermission] = useState<string | null>(null);
  const [preparingAttachments, setPreparingAttachments] = useState(false);
  const [readingClipboardFiles, setReadingClipboardFiles] = useState(false);
  const [clipboardReadError, setClipboardReadError] = useState<string | null>(null);
  const [markdownPreview, setMarkdownPreview] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const markdownPreviewHeightRef = useRef<number | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const [loadedDraftKey, setLoadedDraftKey] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [savedPromptPickerOpen, setSavedPromptPickerOpen] = useState(false);
  const [savedPromptManagerOpen, setSavedPromptManagerOpen] = useState(false);
  const [savedPromptManagerCreate, setSavedPromptManagerCreate] = useState(false);
  const [savedPromptQuery, setSavedPromptQuery] = useState("");
  const [sendingPromptId, setSendingPromptId] = useState<string | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [savedPromptActionError, setSavedPromptActionError] = useState<string | null>(null);
  const plusMenuId = useId();
  const plusMenuRef = useRef<HTMLDivElement>(null);
  const plusMenuListRef = useRef<HTMLDivElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const plusMenuFocusTargetRef = useRef<"first" | "last" | null>(null);
  const savedPromptSearchRef = useRef<HTMLInputElement>(null);
  const copiedPromptTimeoutRef = useRef<number | null>(null);
  const fileSearchRef = useRef(0);
  const composingRef = useRef(false);
  const clipboardReadRequestRef = useRef(0);
  const readingClipboardFilesRef = useRef(false);
  const sendingRef = useRef(false);
  const submittingRef = useRef(submitting);
  const draftKeyRef = useRef(draftKey);
  const previousDraftKeyRef = useRef(draftKey);
  const loadedDraftKeyRef = useRef<string | null>(null);
  const reportedDraftPresenceRef = useRef<{
    readonly draftKey: string;
    readonly present: boolean;
  } | null>(null);
  const preserveDraftForNextKeyRef = useRef(false);
  const currentDraftRef = useRef(composerContent);
  const queueEditTargetRef = useRef<{ readonly id: string; readonly draftKey: string | null } | null>(null);
  const appliedQueueEditRef = useRef<string | null>(null);
  const savedPrompts = useSavedPrompts(savedPromptStore);
  draftKeyRef.current = draftKey;
  submittingRef.current = submitting;
  currentDraftRef.current = composerContent;
  const normalized = text.trim();
  const shellMode = text.startsWith("!");
  const shellCommand = shellMode ? text.slice(1).trim() : "";
  const plusMenuPresence = usePresence(!shellMode && menuOpen);
  const savedPromptPickerPresence = usePresence(!shellMode && savedPromptPickerOpen);
  const cwdEditorPresence = usePresence(editingCwd);
  const catalogDefaultModel = models.find(({ isDefault }) => isDefault) ?? null;
  const defaultModel = defaultModelId === null
    ? catalogDefaultModel
    : models.find(({ model }) => model === defaultModelId) ?? null;
  const activeModel = models.find(({ model }) => model === selectedModel)
    ?? defaultModel;
  const selectedModelRejectsImages = activeModel !== null
    && !(activeModel.inputModalities ?? ["text"]).includes("image");
  const restoredAttachments = (restoredInput ?? []).flatMap((input, index) =>
    isMediaInput(input) ? [{ input, index }] : [],
  );
  const hasImages = attachments.length > 0 || restoredAttachments.some(({ input }) =>
    input.type === "image" || input.type === "localImage",
  );
  const hasPreparingAttachment = attachments.some(({ status }) => status === "preparing");
  const hasInvalidAttachment = (selectedModelRejectsImages && hasImages)
    || attachments.some(({ error }) => error !== null);
  const hasShellIncompatibleContent =
    shellMode && (tokens.length > 0 || attachments.length > 0 || restoredAttachments.length > 0);
  const hasSubmittableContent = shellMode
    ? shellCommand.length > 0 && !hasShellIncompatibleContent
    : (
        normalized.length > 0 ||
        tokens.length > 0 ||
        restoredAttachments.length > 0 ||
        attachments.some(({ blob }) => blob !== null)
      ) && !shellCommandActive;
  const needsDirectory = showProjectPicker && cwd === null && (
    projectId !== null || projects?.status === "pending" || projects?.status === "error"
  );
  const canSend = !needsDirectory && hasSubmittableContent &&
    loadedDraftKey === draftKey &&
    !hasInvalidAttachment &&
    !hasPreparingAttachment &&
    !preparingAttachments &&
    !readingClipboardFiles &&
    !submitting &&
    !stopping;
  const queueEditAvailable = loadedDraftKey === draftKey
    && draftPersistenceError === null
    && !hasDraftContent(composerContent)
    && attachments.length === 0
    && !submitting
    && !stopping
    && !preparingAttachments
    && !readingClipboardFiles
    && sendingPromptId === null;
  const normalizedSavedPromptQuery = savedPromptQuery.trim().toLocaleLowerCase();
  const filteredSavedPrompts = useMemo(() => normalizedSavedPromptQuery.length === 0
    ? savedPrompts.prompts
    : savedPrompts.prompts.filter((prompt) =>
      `${prompt.name}\n${prompt.content}`.toLocaleLowerCase().includes(normalizedSavedPromptQuery)),
  [normalizedSavedPromptQuery, savedPrompts.prompts]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea === null || inputHidden) {
      return;
    }
    textarea.style.height = "0";
    textarea.style.height = `${Math.min(textarea.scrollHeight, window.innerHeight * 0.4)}px`;
  }, [inputHidden, markdownPreview, text]);

  useEffect(() => {
    setEditingCwd(false);
    setCwdError(null);
    setMarkdownPreview(false);
  }, [draftKey]);

  useEffect(() => {
    if (
      selectedModel !== null &&
      !models.some(({ model, hidden }) => !hidden && model === selectedModel)
    ) {
      setSelectedModel(null);
    }
    if (selectedEffort !== null && !supportsEffort(activeModel, selectedEffort)) {
      setSelectedEffort(null);
    }
  }, [activeModel, models, selectedEffort, selectedModel]);

  useEffect(() => {
    if (selectedPermission !== null && !permissions.some(({ id }) => id === selectedPermission)) {
      setSelectedPermission(null);
    }
  }, [permissions, selectedPermission]);

  useEffect(() => {
    if (!menuOpen && !savedPromptPickerOpen) return;
    const handleOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !plusMenuRef.current?.contains(event.target)) {
        setMenuOpen(false);
        setSavedPromptPickerOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutsideClick);
    return () => document.removeEventListener("pointerdown", handleOutsideClick);
  }, [menuOpen, savedPromptPickerOpen]);

  useEffect(() => {
    if (shellMode) {
      setMenuOpen(false);
      setSavedPromptPickerOpen(false);
    }
  }, [shellMode]);

  useEffect(() => {
    if (!menuOpen) {
      plusMenuFocusTargetRef.current = null;
      return;
    }
    const enabledItems = Array.from(
      plusMenuListRef.current?.querySelectorAll<HTMLButtonElement>(
        'button[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    if (enabledItems.length === 0) return;
    const target = plusMenuFocusTargetRef.current === "last"
      ? enabledItems[enabledItems.length - 1]
      : enabledItems[0];
    plusMenuFocusTargetRef.current = null;
    target?.focus();
  }, [menuOpen]);

  useEffect(() => {
    if (savedPromptPickerOpen) savedPromptSearchRef.current?.focus();
  }, [savedPromptPickerOpen]);

  useEffect(() => () => {
    if (copiedPromptTimeoutRef.current !== null) {
      window.clearTimeout(copiedPromptTimeoutRef.current);
    }
  }, []);

  useEffect(() => {
    let disposed = false;
    const previousDraftKey = previousDraftKeyRef.current;
    const previousDraftWasLoaded = loadedDraftKeyRef.current === previousDraftKey;
    previousDraftKeyRef.current = draftKey;
    loadedDraftKeyRef.current = null;
    setLoadedDraftKey(null);
    setDraftLoadFailed(false);
    setDraftPersistenceError(null);
    setMenuOpen(false);
    setSavedPromptPickerOpen(false);
    setTrigger(null);
    if (preserveDraftForNextKeyRef.current && previousDraftKey !== draftKey) {
      preserveDraftForNextKeyRef.current = false;
      loadedDraftKeyRef.current = draftKey;
      setLoadedDraftKey(draftKey);
      const preserved = currentDraftRef.current;
      if (draftKey !== null) {
        const persisted = hasDraftContent(preserved) ? preserved : null;
        const persistence = previousDraftKey === null
          ? persisted === null
            ? draftStore.delete(draftKey)
            : draftStore.save(draftKey, persisted)
          : draftStore.transition(previousDraftKey, draftKey, persisted);
        void persistence.then(
          () => setDraftPersistenceError(null),
          () => setDraftPersistenceError("草稿保存失败，当前内容可能无法恢复"),
        );
      }
      return () => { disposed = true; };
    }
    clipboardReadRequestRef.current += 1;
    readingClipboardFilesRef.current = false;
    setReadingClipboardFiles(false);
    setClipboardReadError(null);
    if (
      previousDraftKey !== null &&
      previousDraftKey !== draftKey &&
      previousDraftWasLoaded &&
      !sendingRef.current &&
      !submittingRef.current
    ) {
      const previous = currentDraftRef.current;
      const persistence = hasDraftContent(previous)
        ? draftStore.save(previousDraftKey, previous)
        : draftStore.delete(previousDraftKey);
      void persistence.then(
        () => setDraftPersistenceError(null),
        () => setDraftPersistenceError("草稿保存失败，当前内容可能无法恢复"),
      );
    }
    setSelectedModel(null);
    setSelectedEffort(null);
    setSelectedPermission(null);
    if (draftKey === null) {
      resetComposerContent(
        { text: initialText, tokens: [] },
        collapsedSelection(initialText.length),
      );
      return () => { disposed = true; };
    }
    resetComposerContent(
      { text: "", tokens: [] },
      collapsedSelection(0),
    );
    void draftStore.load(draftKey).then(
      (stored) => {
        if (disposed) return;
        const restored = stored ?? { text: "", tokens: [] };
        setDraftPersistenceError(null);
        resetComposerContent(
          restored,
          collapsedSelection(restored.text.length),
        );
        loadedDraftKeyRef.current = draftKey;
        setLoadedDraftKey(draftKey);
      },
      () => {
        if (disposed) return;
        setDraftLoadFailed(true);
        setDraftPersistenceError("草稿读取失败，请重新加载后继续编辑");
      },
    );
    return () => { disposed = true; };
  }, [draftKey, draftLoadAttempt, draftStore, initialText, resetComposerContent]);

  useEffect(() => {
    if (draftKey === null || loadedDraftKey !== draftKey || submitting) {
      return;
    }
    const timeout = window.setTimeout(() => {
      const persistence = hasDraftContent(composerContent)
        ? draftStore.save(draftKey, composerContent)
        : draftStore.delete(draftKey);
      void persistence.then(
        () => setDraftPersistenceError(null),
        () => setDraftPersistenceError("草稿保存失败，当前内容可能无法恢复"),
      );
    }, 500);
    return () => window.clearTimeout(timeout);
  }, [composerContent, draftKey, draftStore, loadedDraftKey, submitting]);

  useEffect(() => () => {
    const currentDraftKey = draftKeyRef.current;
    if (
      currentDraftKey === null ||
      loadedDraftKeyRef.current !== currentDraftKey ||
      sendingRef.current ||
      submittingRef.current
    ) {
      return;
    }
    const current = currentDraftRef.current;
    const persistence = hasDraftContent(current)
      ? draftStore.save(currentDraftKey, current)
      : draftStore.delete(currentDraftKey);
    void persistence.catch(() => undefined);
  }, [draftStore]);

  useEffect(() => {
    if (
      draftKey === null ||
      loadedDraftKey !== draftKey ||
      onDraftPresenceChange === undefined
    ) {
      return;
    }
    const present = hasDraftContent(composerContent);
    const reported = reportedDraftPresenceRef.current;
    if (reported?.draftKey === draftKey && reported.present === present) {
      return;
    }
    reportedDraftPresenceRef.current = { draftKey, present };
    onDraftPresenceChange(draftKey, present);
  }, [composerContent, draftKey, loadedDraftKey, onDraftPresenceChange]);

  useEffect(() => {
    onQueueEditAvailabilityChange?.(queueEditAvailable);
  }, [onQueueEditAvailabilityChange, queueEditAvailable]);

  useEffect(() => {
    if (queueEdit === null || appliedQueueEditRef.current === queueEdit.id) return;
    if (queueEditTargetRef.current?.id !== queueEdit.id) {
      queueEditTargetRef.current = { id: queueEdit.id, draftKey };
    }
    if (
      queueEditTargetRef.current.draftKey !== draftKey
      || loadedDraftKeyRef.current !== draftKey
    ) return;
    const restored = restoreQueuedDraft(queueEdit.input);
    const alreadyRestored = jsonValuesEqual(currentDraftRef.current, restored);
    if (!alreadyRestored && (
      !queueEditAvailable
      || hasDraftContent(currentDraftRef.current)
      || sendingRef.current
      || readingClipboardFilesRef.current
    )) return;
    appliedQueueEditRef.current = queueEdit.id;
    if (!alreadyRestored) {
      currentDraftRef.current = restored;
      resetComposerContent(restored, collapsedSelection(restored.text.length));
      if (draftKey !== null) {
        void draftStore.save(draftKey, restored).then(
          () => setDraftPersistenceError(null),
          () => setDraftPersistenceError("草稿保存失败，当前内容可能无法恢复"),
        );
      }
    }
    setSelectedTokenIndex(null);
    setTrigger(null);
    setMarkdownPreview(false);
    window.requestAnimationFrame(() => {
      if (draftKeyRef.current === draftKey) {
        focusAt(textareaRef.current, restored.text.length);
      }
    });
    onQueueEditApplied?.(queueEdit.id);
  }, [composerContent, draftKey, draftStore, loadedDraftKey, onQueueEditApplied, queueEdit, queueEditAvailable, resetComposerContent]);

  useEffect(() => {
    if (trigger?.kind !== "$" || onLoadSkills === undefined) {
      return;
    }
    void onLoadSkills(false);
  }, [onLoadSkills, trigger?.kind]);

  useEffect(() => {
    if (trigger?.kind !== "@" || onLoadMentions === undefined) {
      return;
    }
    void onLoadMentions(false);
  }, [onLoadMentions, trigger?.kind]);

  useEffect(() => {
    if (trigger?.kind !== "@" || onSearchFiles === undefined || cwd === null) {
      setFileResults([]);
      setFileSearchLoading(false);
      setFileSearchError(null);
      return;
    }
    const request = ++fileSearchRef.current;
    const timeout = window.setTimeout(() => {
      setFileSearchLoading(true);
      setFileSearchError(null);
      void onSearchFiles(trigger.query).then(
        (results) => {
          if (request === fileSearchRef.current) {
            setFileResults(results);
            setFileSearchLoading(false);
          }
        },
        () => {
          if (request === fileSearchRef.current) {
            setFileResults([]);
            setFileSearchLoading(false);
            setFileSearchError("无法搜索服务器工作区文件");
          }
        },
      );
    }, 160);
    return () => window.clearTimeout(timeout);
  }, [cwd, onSearchFiles, trigger]);

  const suggestions = useMemo(
    () => buildSuggestions(trigger, {
      activeTurn,
      cwd,
      fileResults,
      fileSearchError,
      fileSearchLoading,
      mentionReferences,
      mentionsError,
      mentionsLoading,
      skills,
      skillsLoading,
      supportsImmediateCommands: canRunImmediateCommands && onRunImmediateCommand !== undefined,
    }),
    [activeTurn, canRunImmediateCommands, cwd, fileResults, fileSearchError, fileSearchLoading, mentionReferences, mentionsError, mentionsLoading, onRunImmediateCommand, skills, skillsLoading, trigger],
  );
  const suggestionSnapshot = useMemo(
    () => trigger === null
      ? null
      : { items: suggestions, menuKind: trigger.kind, selectedIndex },
    [selectedIndex, suggestions, trigger],
  );
  const suggestionPresence = usePresenceValue(suggestionSnapshot);

  useEffect(() => {
    setSelectedIndex(0);
  }, [trigger?.kind, trigger?.query]);

  const turnConfiguration = (): ConversationTurnConfiguration => ({
    ...(cwd === null ? {} : { cwd }),
    ...(showProjectPicker && projectId !== null ? { projectId } : {}),
    ...(selectedModel === null ? {} : { model: selectedModel }),
    ...(selectedEffort === null ? {} : { effort: selectedEffort }),
    ...(selectedPermission === null ? {} : { permissions: selectedPermission }),
  });

  const releaseDraftPreservationIfUnchanged = () => {
    const sourceDraftKey = draftKey;
    window.setTimeout(() => {
      if (draftKeyRef.current === sourceDraftKey) {
        preserveDraftForNextKeyRef.current = false;
      }
    }, 0);
  };

  const clearSubmittedDraft = async (
    sourceDraftKey: string | null,
    cleanupError: string,
  ) => {
    preserveDraftForNextKeyRef.current = false;
    if (sourceDraftKey !== null) {
      try {
        await draftStore.transition(
          sourceDraftKey,
          draftKeyRef.current ?? sourceDraftKey,
          null,
        );
        setDraftPersistenceError(null);
      } catch {
        setDraftPersistenceError(cleanupError);
      }
    }
    resetComposerContent(
      { text: "", tokens: [] },
      collapsedSelection(0),
    );
    setAttachments([]);
    setSelectedTokenIndex(null);
    setTrigger(null);
    setMarkdownPreview(false);
    onSubmitted?.();
  };

  const send = async (target: "current" | "queue" = "current") => {
    if (!canSend || sendingRef.current) {
      return;
    }
    const sourceDraftKey = draftKey;
    const queueSubmission = target === "queue";
    preserveDraftForNextKeyRef.current = false;
    sendingRef.current = true;
    if (shellMode) {
      if (target === "queue") {
        sendingRef.current = false;
        return;
      }
      if (showProjectPicker) preserveDraftForNextKeyRef.current = true;
      try {
        if (await onRunShellCommand(shellCommand, turnConfiguration())) {
          await clearSubmittedDraft(
            sourceDraftKey,
            "Shell 命令已提交，但草稿清理失败",
          );
        } else if (showProjectPicker) {
          releaseDraftPreservationIfUnchanged();
        }
      } finally {
        sendingRef.current = false;
      }
      return;
    }
    setPreparingAttachments(true);
    try {
      const prepared = await Promise.all(attachments.map(async (attachment) => {
        if (attachment.blob === null) {
          return { id: attachment.id, url: null };
        }
        try {
          return { id: attachment.id, url: await readBlobDataUrl(attachment.blob) };
        } catch {
          return { id: attachment.id, url: null };
        }
      }));
      const failed = new Set(
        prepared.filter(({ url }) => url === null).map(({ id }) => id),
      );
      if (failed.size > 0) {
        setAttachments((current) =>
          current.map((attachment) =>
            failed.has(attachment.id)
              ? {
                  ...attachment,
                  blob: null,
                  error: "无法读取此图片",
                  status: "error",
                }
              : attachment)
        );
        return;
      }
      const input: TurnStartParams["input"] = [
        ...draftToInput(composerContent),
        ...prepared.flatMap(({ url }) =>
          url === null ? [] : [{ type: "image" as const, url }],
        ),
      ];
      if (showProjectPicker) preserveDraftForNextKeyRef.current = true;
      const accepted = queueSubmission
        ? await onQueue(input)
        : await onSend(input, turnConfiguration());
      if (accepted) {
        await clearSubmittedDraft(
          sourceDraftKey,
          queueSubmission
            ? "消息已排队，但草稿清理失败"
            : "消息已发送，但草稿清理失败",
        );
      } else if (showProjectPicker) {
        releaseDraftPreservationIfUnchanged();
      }
    } finally {
      sendingRef.current = false;
      setPreparingAttachments(false);
    }
  };

  const updateTrigger = (value: string, cursor: number, composing = false) => {
    setTrigger(
      composing || value.startsWith("!")
        ? null
        : findTrigger(value, cursor),
    );
  };

  const focusComposerSelection = (selection: ComposerSelection) => {
    window.requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (textarea === null || textarea.disabled) return;
      textarea.focus();
      textarea.setSelectionRange(selection.start, selection.end, selection.direction);
    });
  };

  const restoreComposerSnapshot = (
    snapshot: ComposerHistorySnapshot<ComposerContent> | null,
  ) => {
    if (snapshot === null) return;
    setSelectedTokenIndex(null);
    updateTrigger(snapshot.value.text, snapshot.selection.start);
    focusComposerSelection(snapshot.selection);
  };

  const performComposerHistoryAction = (action: "undo" | "redo") => {
    restoreComposerSnapshot(
      action === "undo" ? undoComposerContent() : redoComposerContent(),
    );
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value;
    const selection = selectionFromTextarea(event.target);
    const merge = composerHistoryMerge(event.nativeEvent);
    changeComposerContent(
      (current) => ({ ...current, text: value }),
      selection,
      merge?.key ?? null,
      merge?.windowMs,
    );
    setSelectedTokenIndex(null);
    updateTrigger(
      value,
      event.target.selectionStart,
      composingRef.current || isComposingEvent(event.nativeEvent),
    );
  };

  const chooseSuggestion = async (suggestion: Suggestion, keepTyping: boolean) => {
    if (trigger === null || suggestion.disabled || suggestion.value === undefined) {
      return;
    }
    if (suggestion.kind === "command") {
      const command = suggestion.value as SlashCommand;
      const next = replaceTrigger(text, trigger, "");
      const nextSelection = collapsedSelection(trigger.start);
      if (command.behavior === "compact" || command.behavior === "review") {
        changeComposerContent(
          (current) => ({ ...current, text: next }),
          nextSelection,
        );
        setTrigger(null);
        await onRunImmediateCommand?.(command.behavior);
      } else if (command.behavior === "attach") {
        changeComposerContent(
          (current) => ({ ...current, text: next }),
          nextSelection,
        );
        setTrigger(null);
        attachmentInputRef.current?.click();
      } else if (command.behavior === "settings" || (command.behavior === "goal" && onOpenGoal)) {
        changeComposerContent(
          (current) => ({ ...current, text: next }),
          nextSelection,
        );
        setTrigger(null);
        if (command.behavior === "goal") onOpenGoal?.();
        else onOpenSettings?.();
      } else if (command.behavior === "insert" || command.behavior === "goal") {
        const replacement = `/${command.name}${keepTyping ? " " : " "}`;
        const inserted = replaceTrigger(text, trigger, replacement);
        const cursor = trigger.start + replacement.length;
        changeComposerContent(
          (current) => ({ ...current, text: inserted }),
          collapsedSelection(cursor),
        );
        setTrigger(null);
        focusAt(textareaRef.current, cursor);
      }
      return;
    }
    const nextToken: StructuredInput = suggestion.kind === "skill"
      ? {
          type: "skill",
          name: (suggestion.value as SkillMetadata).name,
          path: (suggestion.value as SkillMetadata).path,
        }
      : suggestion.kind === "app" || suggestion.kind === "plugin"
        ? {
            type: "mention",
            name: (suggestion.value as ComposerMentionReference).name,
            path: (suggestion.value as ComposerMentionReference).path,
          }
        : {
          type: "mention",
          name: (suggestion.value as FuzzyFileSearchResult).file_name,
          path: (suggestion.value as FuzzyFileSearchResult).path,
        };
    const replacement = keepTyping ? " " : "";
    const next = replaceTrigger(text, trigger, replacement);
    const cursor = trigger.start + replacement.length;
    changeComposerContent(
      (current) => ({
        ...current,
        text: next,
        tokens: [...current.tokens, nextToken],
      }),
      collapsedSelection(cursor),
    );
    setTrigger(null);
    focusAt(textareaRef.current, cursor);
  };

  const handleBeforeInput = (event: FormEvent<HTMLTextAreaElement>) => {
    const action = composerHistoryInputAction(event.nativeEvent);
    if (action === null) return;
    event.preventDefault();
    performComposerHistoryAction(action);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    const historyAction = composerHistoryKeyboardAction(event);
    if (historyAction !== null) {
      event.preventDefault();
      performComposerHistoryAction(historyAction);
      return;
    }
    if (event.key === "Backspace" && text.length === 0 && tokens.length > 0) {
      event.preventDefault();
      const lastIndex = tokens.length - 1;
      if (selectedTokenIndex === lastIndex) {
        changeComposerContent(
          (current) => ({ ...current, tokens: current.tokens.slice(0, -1) }),
          getComposerSelection(),
        );
        setSelectedTokenIndex(null);
      } else {
        setSelectedTokenIndex(lastIndex);
      }
      return;
    }
    if (
      event.key === "Enter" &&
      event.ctrlKey &&
      !event.shiftKey &&
      activeTurn
    ) {
      event.preventDefault();
      void send("queue");
      return;
    }
    if (trigger !== null && suggestions.length > 0) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedIndex((current) => nextSelectableIndex(suggestions, current, event.key === "ArrowDown" ? 1 : -1));
        return;
      }
      if (isEscapeDismissal(event.nativeEvent)) {
        event.preventDefault();
        setTrigger(null);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        const suggestion = suggestions[selectedIndex];
        if (suggestion !== undefined && !suggestion.disabled) {
          event.preventDefault();
          void chooseSuggestion(suggestion, event.key === "Tab");
          return;
        }
      }
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  const handleUploadClick = () => {
    setMenuOpen(false);
    attachmentInputRef.current?.click();
  };

  const rememberComposerSelection = () => {
    const textarea = textareaRef.current;
    if (textarea === null) return;
    rememberComposerHistorySelection(selectionFromTextarea(textarea));
  };

  const restoreComposerSelection = () => {
    focusComposerSelection(getComposerSelection());
  };

  const openSavedPromptPicker = () => {
    rememberComposerSelection();
    setMenuOpen(false);
    setSavedPromptManagerOpen(false);
    setSavedPromptPickerOpen(true);
    setSavedPromptQuery("");
    setSavedPromptActionError(null);
    savedPrompts.clearError();
    void savedPrompts.reload();
  };

  const openSavedPromptManager = (startCreating = false) => {
    setMenuOpen(false);
    setSavedPromptPickerOpen(false);
    setSavedPromptManagerCreate(startCreating);
    setSavedPromptManagerOpen(true);
    setSavedPromptActionError(null);
    void savedPrompts.reload();
  };

  const copySavedPrompt = async (prompt: SavedPrompt) => {
    setSavedPromptActionError(null);
    try {
      await navigator.clipboard.writeText(prompt.content);
      setCopiedPromptId(prompt.promptId);
      if (copiedPromptTimeoutRef.current !== null) {
        window.clearTimeout(copiedPromptTimeoutRef.current);
      }
      copiedPromptTimeoutRef.current = window.setTimeout(() => {
        setCopiedPromptId(null);
        copiedPromptTimeoutRef.current = null;
      }, 1_500);
    } catch {
      setSavedPromptActionError("未能复制常用提示词");
    }
  };

  const sendSavedPrompt = async (prompt: SavedPrompt) => {
    if (
      needsDirectory ||
      sendingRef.current ||
      submitting ||
      stopping ||
      preparingAttachments ||
      shellCommandActive
    ) return;
    sendingRef.current = true;
    setSendingPromptId(prompt.promptId);
    setSavedPromptActionError(null);
    if (showProjectPicker) preserveDraftForNextKeyRef.current = true;
    try {
      const sent = await onSend(
        [{ type: "text", text: prompt.content }],
        turnConfiguration(),
      );
      if (sent) {
        setSavedPromptPickerOpen(false);
        onSubmitted?.();
      } else {
        if (showProjectPicker) releaseDraftPreservationIfUnchanged();
        setSavedPromptActionError("未能发送常用提示词，当前草稿未受影响");
      }
    } finally {
      sendingRef.current = false;
      setSendingPromptId(null);
      restoreComposerSelection();
    }
  };

  const triggerShellCommand = () => {
    if (hasDraftContent(composerContent) || attachments.length > 0) {
      return;
    }
    setMenuOpen(false);
    setMarkdownPreview(false);
    setTrigger(null);
    changeComposerContent(
      () => ({ text: "!", tokens: [] }),
      collapsedSelection(1),
    );
    focusAt(textareaRef.current, 1);
  };

  const exitShellMode = () => {
    if (!text.startsWith("!")) {
      return;
    }
    const textarea = textareaRef.current;
    const currentSelection = textarea !== null
      ? selectionFromTextarea(textarea)
      : getComposerSelection();
    const nextText = text.slice(1);
    const nextSelection: ComposerSelection = {
      start: Math.max(0, Math.min(currentSelection.start - 1, nextText.length)),
      end: Math.max(0, Math.min(currentSelection.end - 1, nextText.length)),
      direction: currentSelection.direction,
    };
    changeComposerContent(
      (current) => ({ ...current, text: nextText }),
      nextSelection,
    );
    setSelectedTokenIndex(null);
    updateTrigger(nextText, nextSelection.start);
    focusComposerSelection(nextSelection);
  };

  const insertComposerTrigger = (symbol: "@" | "$") => {
    setMenuOpen(false);
    const textarea = textareaRef.current;
    const currentSelection = textarea !== null
      ? selectionFromTextarea(textarea)
      : getComposerSelection();
    const start = Math.max(0, Math.min(currentSelection.start, text.length));
    const end = Math.max(start, Math.min(currentSelection.end, text.length));
    const before = text.slice(0, start);
    const after = text.slice(end);
    const prefix = before.length > 0 && !/\s$/u.test(before) ? " " : "";
    const inserted = `${prefix}${symbol}`;
    const newValue = `${before}${inserted}${after}`;
    const newCursor = start + inserted.length;
    if (markdownPreview) {
      setMarkdownPreview(false);
    }
    changeComposerContent(
      (current) => ({ ...current, text: newValue }),
      collapsedSelection(newCursor),
    );
    setSelectedTokenIndex(null);
    updateTrigger(newValue, newCursor);
    if (textarea !== null) {
      focusAt(textarea, newCursor);
    } else {
      focusComposerSelection(collapsedSelection(newCursor));
    }
  };

  const triggerMention = () => insertComposerTrigger("@");

  const triggerSkill = () => insertComposerTrigger("$");

  const handlePlusMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isEscapeDismissal(event.nativeEvent)) {
      event.preventDefault();
      event.stopPropagation();
      setMenuOpen(false);
      addButtonRef.current?.focus();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      return;
    }
    const enabledItems = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        'button[role="menuitem"]:not(:disabled)',
      ),
    );
    if (enabledItems.length === 0) return;
    event.preventDefault();
    const currentIndex = enabledItems.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    let nextIndex = 0;
    if (event.key === "ArrowDown") {
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % enabledItems.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = currentIndex < 0
        ? enabledItems.length - 1
        : (currentIndex - 1 + enabledItems.length) % enabledItems.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = enabledItems.length - 1;
    }
    enabledItems[nextIndex]?.focus();
  };

  const prepareQueuedFiles = async (
    queued: readonly { readonly file: File; readonly attachment: DraftAttachment }[],
  ) => {
    const prepared = await Promise.all(queued.map(({ attachment, file }) =>
      readAttachment(file, attachment, imageValidator)
    ));
    const preparedById = new Map(prepared.map((attachment) => [attachment.id, attachment]));
    setAttachments((current) =>
      current.map((attachment) => preparedById.get(attachment.id) ?? attachment)
    );
  };

  const addFiles = async (
    files: FileList | readonly File[],
    source: AttachmentSource,
  ) => {
    setClipboardReadError(null);
    const queued = [...files].map((file, index) => ({
      file,
      attachment: pendingAttachment(file, source, index),
    }));
    if (queued.length === 0) return;
    setAttachments((current) => [
      ...current,
      ...queued.map(({ attachment }) => attachment),
    ]);
    await prepareQueuedFiles(queued);
  };

  const finishClipboardFileRead = (request: number) => {
    if (request !== clipboardReadRequestRef.current) return;
    readingClipboardFilesRef.current = false;
    setReadingClipboardFiles(false);
  };

  const addClipboardFiles = async (reportEmpty: boolean) => {
    if (readingClipboardFilesRef.current) return;
    readingClipboardFilesRef.current = true;
    const request = ++clipboardReadRequestRef.current;
    setReadingClipboardFiles(true);
    setClipboardReadError(null);
    const pendingId = crypto.randomUUID();
    setAttachments((current) => [...current, {
      id: pendingId,
      name: "剪贴板图片",
      size: 0,
      blob: null,
      error: null,
      status: "preparing",
    }]);

    let results: readonly ClipboardFileResult[];
    try {
      results = await clipboardFilesReader();
    } catch {
      setAttachments((current) => current.filter(({ id }) => id !== pendingId));
      if (request !== clipboardReadRequestRef.current) return;
      setClipboardReadError("无法读取系统剪贴板");
      finishClipboardFileRead(request);
      return;
    }
    if (results.length === 0) {
      setAttachments((current) => current.filter(({ id }) => id !== pendingId));
      if (reportEmpty && request === clipboardReadRequestRef.current) {
        setClipboardReadError("剪贴板中没有可读取的图片");
      }
      finishClipboardFileRead(request);
      return;
    }

    const queued = results.flatMap((result, index) => result.file === null
      ? []
      : [{
          file: result.file,
          attachment: pendingAttachment(result.file, "paste", index),
        }]
    );
    const queuedByResult = new Map(queued.map((item) => [item.file, item.attachment]));
    const additions = results.map((result) => {
      if (result.file !== null) {
        return queuedByResult.get(result.file)!;
      }
      return {
        id: crypto.randomUUID(),
        name: result.name,
        size: result.size,
        blob: null,
        error: result.error,
        status: "error" as const,
      };
    });
    setAttachments((current) => current.flatMap((attachment) =>
      attachment.id === pendingId ? additions : [attachment]
    ));
    finishClipboardFileRead(request);
    await prepareQueuedFiles(queued);
  };

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    setClipboardReadError(null);
    const files = clipboardFiles(event.clipboardData);
    if (files.length > 0) {
      event.preventDefault();
      void addFiles(files, "paste");
      return;
    }
    const types = Array.from(event.clipboardData.types ?? []);
    // WebKit 保留文件 URI 类型但向脚本隐藏内容，默认粘贴仍会插入路径
    const hasHiddenFileUris = types.includes("text/uri-list")
      && event.clipboardData.getData("text/uri-list").length === 0
      && event.clipboardData.getData("text/plain").length === 0;
    if (clipboardContainsLocalFileUris(event.clipboardData) || hasHiddenFileUris) {
      event.preventDefault();
      void addClipboardFiles(true);
      return;
    }
    if (event.clipboardData.getData("text/plain").length > 0) {
      return;
    }
    const items = Array.from(event.clipboardData.items ?? []);
    if (
      types.some((type) => type.startsWith("image/"))
      || (types.length === 0 && items.length === 0)
    ) {
      void addClipboardFiles(types.some((type) => type.startsWith("image/")));
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (preparingAttachments || submitting || loadedDraftKey !== draftKey) {
      return;
    }
    if (event.dataTransfer.files.length > 0) {
      void addFiles(event.dataTransfer.files, "drop");
    }
  };

  const applyCwd = () => {
    const value = cwdInput.trim();
    if (!isAbsolutePath(value)) {
      setCwdError("请输入服务器上的绝对路径");
      return;
    }
    onCwdChange?.({ path: value });
    setEditingCwd(false);
    setCwdError(null);
    textareaRef.current?.focus();
  };

  const chooseCwd = async () => {
    if (onPickCwd === undefined) return;
    setPickingCwd(true);
    setCwdError(null);
    try {
      const value = await onPickCwd();
      if (value !== null) {
        onCwdChange?.({ path: value });
        setEditingCwd(false);
        textareaRef.current?.focus();
      }
    } catch {
      setCwdInput(cwd ?? "");
      setCwdError("无法打开系统目录选择器");
      setEditingCwd(true);
    } finally {
      setPickingCwd(false);
    }
  };

  return (
    <section className={styles.composer} data-conversation-composer data-input-hidden={inputHidden}>
      {interactionPanel}
      {error === null ? null : <div className={styles.error} role="alert">{error}</div>}
      {draftPersistenceError === null
        ? null
        : <div className={styles.error} role="alert">
            {draftPersistenceError}
            {draftLoadFailed ? (
              <button
                className={styles.retryButton}
                disabled={submitting}
                onClick={() => setDraftLoadAttempt((attempt) => attempt + 1)}
                type="button"
              >重新加载草稿</button>
            ) : null}
          </div>}
      {capabilitiesError === null ? null : (
        <div className={styles.capabilityError} role="status">
          {capabilitiesError}
          {onRetryModels && (
            <button className={styles.retryButton} onClick={onRetryModels} type="button">
              重新加载模型
            </button>
          )}
        </div>
      )}
      {inputHidden && activeTurn ? (
        <div className={styles.collapsedActions}>
          <button disabled={stopping} onClick={() => void onStop()} type="button">
            {stopping ? "正在停止" : "停止生成"}
          </button>
        </div>
      ) : null}
      <div hidden={inputHidden} inert={inputHidden}>
      {onDismiss === undefined ? null : (
        <div className={styles.collapsedActions}>
          <button onClick={onDismiss} title="收起输入框 Esc" type="button">收起输入框</button>
        </div>
      )}
      {showProjectPicker || accessoryPanel !== undefined ? (
        <ComposerAccessoryPanel>
          {showProjectPicker ? (
            <ComposerAccessoryRow>
              <div className={styles.cwdControl}>
                <ProjectPicker
                  cwd={cwd}
                  projects={projects}
                  projectId={projectId}
                  onRetry={onRetryProjects}
                  disabled={
                    inputHidden ||
                    onCwdChange === undefined ||
                    activeTurn ||
                    submitting
                  }
                  onBrowse={onPickCwd === undefined ? undefined : () => void chooseCwd()}
                  onCustom={() => {
                    setCwdInput(cwd ?? "");
                    setCwdError(null);
                    setEditingCwd(true);
                  }}
                  onSelect={(directory) => {
                    onCwdChange?.(directory);
                    setEditingCwd(false);
                    textareaRef.current?.focus();
                  }}
                  picking={pickingCwd}
                />
                {cwdEditorPresence.mounted ? (
                  <div
                    className={`${styles.cwdEditor} ${overlayMotion.popoverUp}`}
                    {...closingLayerProps(cwdEditorPresence.closing)}
                    onAnimationEnd={cwdEditorPresence.onAnimationEnd}
                  >
                    <label>
                      <span>服务器工作目录</span>
                      <input autoFocus onChange={(event) => setCwdInput(event.target.value)} onKeyDown={(event) => {
                        if (event.defaultPrevented || event.nativeEvent.isComposing) return;
                        if (event.key === "Enter") {
                          event.preventDefault();
                          applyCwd();
                        } else if (isEscapeDismissal(event.nativeEvent)) {
                          event.preventDefault();
                          setEditingCwd(false);
                        }
                      }} placeholder="/workspace/project" value={cwdInput} />
                    </label>
                    {cwdError === null ? null : <small role="alert">{cwdError}</small>}
                    <div><button onClick={() => setEditingCwd(false)} type="button">取消</button><button onClick={applyCwd} type="button">应用</button></div>
                  </div>
                ) : null}
              </div>
            </ComposerAccessoryRow>
          ) : null}
          {accessoryPanel}
        </ComposerAccessoryPanel>
      ) : null}
      <div
        className={styles.surface}
        data-shell-mode={shellMode}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <button
          aria-label={markdownPreview ? "编辑 Markdown" : "预览 Markdown"}
          data-composer-focus-target={markdownPreview ? true : undefined}
          aria-pressed={markdownPreview}
          className={styles.markdownModeButton}
          disabled={shellMode || (!markdownPreview && normalized.length === 0)}
          onClick={() => {
            if (markdownPreview) {
              setMarkdownPreview(false);
              restoreComposerSelection();
            } else {
              const editorHeight = textareaRef.current?.getBoundingClientRect().height ?? 0;
              markdownPreviewHeightRef.current = editorHeight > 0 ? editorHeight : null;
              rememberComposerSelection();
              setTrigger(null);
              setMarkdownPreview(true);
            }
          }}
          onPointerDown={rememberComposerSelection}
          type="button"
        >
          {markdownPreview ? "编辑" : "预览"}
        </button>
        {suggestionPresence.mounted && suggestionPresence.value !== null ? (
          <SuggestionMenu
            closing={suggestionPresence.closing}
            items={suggestionPresence.value.items}
            menuKind={suggestionPresence.value.menuKind}
            onChoose={(item) => void chooseSuggestion(item, false)}
            onExitAnimationEnd={suggestionPresence.onAnimationEnd}
            onHover={setSelectedIndex}
            selectedIndex={suggestionPresence.value.selectedIndex}
          />
        ) : null}
        {markdownPreview ? (
          <div
            aria-label="Markdown 预览"
            className={styles.markdownPreview}
            role="region"
            {...(markdownPreviewHeightRef.current === null
              ? {}
              : { style: { height: `${markdownPreviewHeightRef.current}px` } })}
          >
            <SafeMarkdown source={text} />
          </div>
        ) : (
          <textarea
            aria-label="任务输入"
            data-composer-input
            disabled={submitting || preparingAttachments || loadedDraftKey !== draftKey}
            onBeforeInput={handleBeforeInput}
            onChange={handleChange}
            onClick={(event) => updateTrigger(text, event.currentTarget.selectionStart)}
            onCompositionStart={() => {
              composingRef.current = true;
              breakComposerHistoryMerge();
              setTrigger(null);
            }}
            onCompositionEnd={(event) => {
              composingRef.current = false;
              breakComposerHistoryMerge();
              updateTrigger(event.currentTarget.value, event.currentTarget.selectionStart);
            }}
            onKeyDown={handleKeyDown}
            onKeyUp={(event) => {
              if (
                !event.nativeEvent.isComposing
                && composerHistoryKeyboardAction(event) === null
                && !["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape", "PageUp", "PageDown"].includes(event.key)
              ) {
                updateTrigger(text, event.currentTarget.selectionStart);
              }
            }}
            placeholder={
              shellCommandActive
                ? "Shell 命令执行完成后可发送消息"
                : activeTurn
                  ? "输入要追加的内容"
                  : "向 Codex 描述任务"
            }
            onPaste={handlePaste}
            onSelect={rememberComposerSelection}
            ref={textareaRef}
            rows={1}
            value={text}
          />
        )}
        <input
          accept={IMAGE_ACCEPT}
          aria-label="选择图片附件"
          className={styles.fileInput}
          disabled={submitting || preparingAttachments || loadedDraftKey !== draftKey}
          multiple
          onChange={(event) => {
            if (event.target.files !== null) {
              void addFiles(event.target.files, "picker");
            }
            event.target.value = "";
          }}
          ref={attachmentInputRef}
          type="file"
        />
        {shellMode ? (
          <div
            className={styles.shellCommandStatus}
            data-error={hasShellIncompatibleContent}
            role={hasShellIncompatibleContent ? "alert" : "status"}
          >
            {hasShellIncompatibleContent
              ? "Shell 命令不能包含附件或结构化引用，请先移除"
              : "将在当前服务器直接执行，不受会话权限限制"}
          </div>
        ) : shellCommandActive && normalized.length > 0 ? (
          <div className={styles.shellCommandStatus} role="status">
            Shell 命令执行完成后可发送普通消息
          </div>
        ) : null}
        {readingClipboardFiles || clipboardReadError !== null ? (
          <div
            className={styles.clipboardStatus}
            data-error={clipboardReadError !== null}
            role="status"
          >
            {clipboardReadError ?? "正在读取剪贴板图片"}
          </div>
        ) : null}
        {attachments.length === 0 && restoredAttachments.length === 0 ? null : (
          <div aria-label="附件" className={styles.attachments}>
            {restoredAttachments.map(({ input, index }, attachmentIndex) => {
              const isImage = input.type === "image" || input.type === "localImage";
              const name = input.type === "localImage" || input.type === "localAudio"
                ? input.path
                : `${isImage ? "图片" : "音频"}附件 ${attachmentIndex + 1}`;
              return (
                <article className={styles.attachmentCard} key={`restored:${index}`}>
                  <span aria-hidden="true" className={styles.restoredAttachmentIcon}>
                    {isImage ? "图" : "音"}
                  </span>
                  <span>
                    <strong {...overflowTitleProps}>{name}</strong>
                    <small>
                      {isImage && selectedModelRejectsImages
                        ? "当前模型不支持图片输入"
                        : "已从排队消息恢复"}
                    </small>
                  </span>
                  <button
                    aria-label={`移除 ${name}`}
                    className={styles.attachmentRemove}
                    disabled={preparingAttachments || submitting}
                    onClick={() => changeComposerContent(
                      (current) => ({
                        ...current,
                        restoredInput: current.restoredInput!.filter((_, itemIndex) => itemIndex !== index),
                      }),
                      getComposerSelection(),
                    )}
                    type="button"
                  >
                    ×
                  </button>
                </article>
              );
            })}
            {attachments.map((attachment) => (
              <article className={styles.attachmentCard} data-error={attachment.status === "error"} key={attachment.id}>
                <AttachmentThumbnail attachment={attachment} blobUrlFactory={blobUrlFactory} />
                <span>
                  <strong>{attachment.name}</strong>
                  <small>
                    {attachment.status === "preparing"
                      ? "正在读取图片"
                      : attachment.error
                        ?? (selectedModelRejectsImages
                          ? "当前模型不支持图片输入"
                          : formatFileSize(attachment.size))}
                  </small>
                </span>
                <button
                  aria-label={`移除 ${attachment.name}`}
                  className={styles.attachmentRemove}
                  disabled={preparingAttachments || submitting}
                  onClick={() => setAttachments((current) =>
                    current.filter(({ id }) => id !== attachment.id)
                  )}
                  type="button"
                >
                  ×
                </button>
              </article>
            ))}
          </div>
        )}
        {tokens.length === 0 ? null : (
          <div aria-label="结构化输入" className={styles.tokens}>
            {tokens.map((token, index) => (
              <span
                className={styles.token}
                data-selected={selectedTokenIndex === index}
                key={`${token.type}:${token.path}:${index}`}
                onClick={() => setSelectedTokenIndex(index)}
              >
                <span>{token.type === "skill" ? "$" : "@"}{token.name}</span>
                <button
                  aria-label={`移除 ${token.name}`}
                  disabled={preparingAttachments || submitting}
                  onClick={() => changeComposerContent(
                    (current) => ({
                      ...current,
                      tokens: current.tokens.filter((_, itemIndex) => itemIndex !== index),
                    }),
                    getComposerSelection(),
                  )}
                  type="button"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <footer>
          <div className={styles.context}>
            <div className={styles.plusMenuContainer} ref={plusMenuRef}>
              {shellMode ? (
                <button
                  aria-label="退出 Shell 模式"
                  className={styles.shellExitButton}
                  disabled={submitting || preparingAttachments || stopping || loadedDraftKey !== draftKey}
                  onClick={exitShellMode}
                  onPointerDown={rememberComposerSelection}
                  title="退出 Shell 模式"
                  type="button"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="m5 7 5 5-5 5" />
                    <path d="M12 17h7" />
                  </svg>
                </button>
              ) : (
                <button
                  aria-controls={menuOpen ? plusMenuId : undefined}
                  aria-expanded={menuOpen || savedPromptPickerOpen}
                  aria-haspopup="menu"
                  aria-label="添加内容"
                  className={styles.addButton}
                  data-open={menuOpen || savedPromptPickerOpen}
                  disabled={submitting || preparingAttachments || stopping || loadedDraftKey !== draftKey}
                  onClick={() => {
                    if (savedPromptPickerOpen) {
                      setSavedPromptPickerOpen(false);
                      restoreComposerSelection();
                    } else {
                      plusMenuFocusTargetRef.current = "first";
                      setMenuOpen((prev) => !prev);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (isEscapeDismissal(event.nativeEvent) && (menuOpen || savedPromptPickerOpen)) {
                      event.preventDefault();
                      event.stopPropagation();
                      if (savedPromptPickerOpen) {
                        setSavedPromptPickerOpen(false);
                        restoreComposerSelection();
                      } else {
                        setMenuOpen(false);
                      }
                      return;
                    }
                    if (!menuOpen && !savedPromptPickerOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                      event.preventDefault();
                      plusMenuFocusTargetRef.current = event.key === "ArrowUp" ? "last" : "first";
                      setMenuOpen(true);
                    }
                  }}
                  onPointerDown={rememberComposerSelection}
                  ref={addButtonRef}
                  title="添加内容"
                  type="button"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              )}
              {plusMenuPresence.mounted && (
                <div
                  aria-label={plusMenuPresence.closing ? undefined : "添加内容"}
                  className={`${styles.plusMenu} ${overlayMotion.popoverUp}`}
                  {...closingLayerProps(plusMenuPresence.closing)}
                  id={plusMenuId}
                  onAnimationEnd={plusMenuPresence.onAnimationEnd}
                  onKeyDown={handlePlusMenuKeyDown}
                  ref={plusMenuListRef}
                  role={plusMenuPresence.closing ? undefined : "menu"}
                >
                  <button
                    onClick={handleUploadClick}
                    role="menuitem"
                    type="button"
                  >
                    <span aria-hidden="true" className={styles.menuIconBadge}>
                      <svg className={styles.menuIcon} viewBox="0 0 24 24">
                        <rect x="3" y="3" width="18" height="18" rx="2.5" ry="2.5" />
                        <circle cx="9" cy="9" r="1.75" />
                        <path d="m21 15-4.5-4.5a2 2 0 0 0-2.828 0L6 18.2" />
                      </svg>
                    </span>
                    <span className={styles.menuText}>
                      <strong>添加图片</strong>
                      <small>选择本地图片</small>
                    </span>
                  </button>
                  <button
                    onClick={triggerMention}
                    role="menuitem"
                    type="button"
                  >
                    <span aria-hidden="true" className={styles.menuIconBadge}>
                      <svg className={styles.menuIcon} viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="4" />
                        <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94" />
                      </svg>
                    </span>
                    <span className={styles.menuText}>
                      <strong>引用</strong>
                      <small>提及文件、应用或插件</small>
                    </span>
                    <kbd aria-hidden="true" className={styles.menuShortcut}>@</kbd>
                  </button>
                  <button
                    onClick={triggerSkill}
                    role="menuitem"
                    type="button"
                  >
                    <span aria-hidden="true" className={styles.menuIconBadge}>
                      <svg className={styles.menuIcon} viewBox="0 0 24 24">
                        <path d="m12 3 1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9L12 3Z" />
                        <path d="M19 16v3M17.5 17.5h3" />
                      </svg>
                    </span>
                    <span className={styles.menuText}>
                      <strong>技能</strong>
                      <small>调用项目或全局技能</small>
                    </span>
                    <kbd aria-hidden="true" className={styles.menuShortcut}>$</kbd>
                  </button>
                  <div className={styles.plusMenuSeparator} role="separator" />
                  <button
                    disabled={shellCommandActive}
                    onClick={openSavedPromptPicker}
                    role="menuitem"
                    type="button"
                  >
                    <span aria-hidden="true" className={styles.menuIconBadge}>
                      <svg className={styles.menuIcon} viewBox="0 0 24 24">
                        <path d="M7 4h10a2 2 0 0 1 2 2v14l-7-4-7 4V6a2 2 0 0 1 2-2Z" />
                        <path d="M9.5 9.5h5" />
                      </svg>
                    </span>
                    <span className={styles.menuText}>
                      <strong>常用提示词</strong>
                      <small>选择并立即发送</small>
                    </span>
                    <span aria-hidden="true" className={styles.menuChevron}>
                      <ChevronRightIcon size={14} />
                    </span>
                  </button>
                  <div className={styles.plusMenuSeparator} role="separator" />
                  <button
                    disabled={
                      hasDraftContent(composerContent) ||
                      attachments.length > 0
                    }
                    onClick={triggerShellCommand}
                    role="menuitem"
                    type="button"
                  >
                    <span aria-hidden="true" className={styles.menuIconBadge}>
                      <svg className={styles.menuIcon} viewBox="0 0 24 24">
                        <path d="m5 7 5 5-5 5" />
                        <path d="M12 17h7" />
                      </svg>
                    </span>
                    <span className={styles.menuText}>
                      <strong>服务端 Shell</strong>
                      <small>
                        {hasDraftContent(composerContent) || attachments.length > 0
                          ? "请先清空当前输入与附件"
                          : "在当前服务器无沙箱执行"}
                      </small>
                    </span>
                    <kbd aria-hidden="true" className={styles.menuShortcut}>!</kbd>
                  </button>
                </div>
              )}
              {savedPromptPickerPresence.mounted ? (
                <div
                  aria-label={savedPromptPickerPresence.closing ? undefined : "选择常用提示词"}
                  className={`${styles.savedPromptPicker} ${overlayMotion.popoverUp}`}
                  {...closingLayerProps(savedPromptPickerPresence.closing)}
                  onAnimationEnd={savedPromptPickerPresence.onAnimationEnd}
                  onKeyDown={(event) => {
                    if (isEscapeDismissal(event.nativeEvent)) {
                      event.preventDefault();
                      event.stopPropagation();
                      setSavedPromptPickerOpen(false);
                      restoreComposerSelection();
                    }
                  }}
                  role={savedPromptPickerPresence.closing ? undefined : "dialog"}
                >
                  <header>
                    <button
                      aria-label="返回添加菜单"
                      className={styles.savedPromptHeaderButton}
                      onClick={() => {
                        plusMenuFocusTargetRef.current = "first";
                        setSavedPromptPickerOpen(false);
                        setMenuOpen(true);
                      }}
                      title="返回添加菜单"
                      type="button"
                    >
                      <ChevronLeftIcon size={15} />
                    </button>
                    <div className={styles.savedPromptHeading}>
                      <strong>常用提示词</strong>
                      <small>{activeTurn ? "点击后立即追加" : "点击后立即发送"}</small>
                    </div>
                    <button
                      aria-label="关闭常用提示词"
                      className={styles.savedPromptHeaderButton}
                      onClick={() => {
                        setSavedPromptPickerOpen(false);
                        restoreComposerSelection();
                      }}
                      title="关闭"
                      type="button"
                    >
                      <CloseIcon size={15} />
                    </button>
                  </header>
                  <input
                    aria-label="搜索常用提示词"
                    onChange={(event) => setSavedPromptQuery(event.target.value)}
                    placeholder="搜索名称或内容"
                    ref={savedPromptSearchRef}
                    type="search"
                    value={savedPromptQuery}
                  />
                  <div aria-live="polite" className={styles.savedPromptItems}>
                    {savedPrompts.loading && savedPrompts.prompts.length === 0 ? (
                      <p>正在加载常用提示词</p>
                    ) : null}
                    {!savedPrompts.loading && filteredSavedPrompts.length === 0 ? (
                      <div className={styles.savedPromptEmpty}>
                        <strong>{savedPrompts.prompts.length === 0 ? "还没有常用提示词" : "没有匹配的常用提示词"}</strong>
                        <small>{savedPrompts.prompts.length === 0 ? "新建后即可从这里直接发送" : "尝试使用其他搜索词"}</small>
                        {savedPrompts.prompts.length === 0 ? <button onClick={() => openSavedPromptManager(true)} type="button">新建提示词</button> : null}
                      </div>
                    ) : null}
                    {filteredSavedPrompts.map((prompt) => {
                      const copied = copiedPromptId === prompt.promptId;
                      return (
                        <div className={styles.savedPromptItem} key={prompt.promptId}>
                          <span>
                            <strong>{prompt.name}</strong>
                            <small>{prompt.content}</small>
                          </span>
                          <div className={styles.savedPromptActions}>
                            <button
                              aria-label={`复制 ${prompt.name}`}
                              className={styles.savedPromptAction}
                              onClick={() => void copySavedPrompt(prompt)}
                              type="button"
                            >
                              <svg aria-hidden="true" viewBox="0 0 24 24">
                                {copied ? (
                                  <path d="m6 12 4 4 8-9" />
                                ) : (
                                  <>
                                    <rect height="12" rx="2" width="12" x="8" y="8" />
                                    <path d="M16 6V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1" />
                                  </>
                                )}
                              </svg>
                              <span aria-hidden="true" className={styles.savedPromptActionTooltip}>
                                {copied ? "已复制" : "复制"}
                              </span>
                              <span aria-live="polite" className={styles.srOnly}>
                                {copied ? `${prompt.name} 已复制` : ""}
                              </span>
                            </button>
                            <button
                              aria-label={`发送 ${prompt.name}`}
                              className={styles.savedPromptAction}
                              disabled={
                                needsDirectory ||
                                sendingPromptId !== null ||
                                submitting ||
                                stopping ||
                                shellCommandActive
                              }
                              onClick={() => void sendSavedPrompt(prompt)}
                              type="button"
                            >
                              <svg aria-hidden="true" viewBox="0 0 24 24">
                                <path d="m5 12 14-7-4 14-3-6Z" />
                                <path d="m12 13 7-8" />
                              </svg>
                              <span aria-hidden="true" className={styles.savedPromptActionTooltip}>发送</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {savedPrompts.error === null && savedPromptActionError === null ? null : (
                    <div className={styles.savedPromptError} role="alert">
                      {savedPromptActionError ?? savedPrompts.error}
                      {savedPrompts.error === null ? null : <button disabled={savedPrompts.loading} onClick={() => void savedPrompts.reload()} type="button">重试</button>}
                    </div>
                  )}
                  <footer>
                    <button onClick={() => openSavedPromptManager()} type="button">管理常用提示词…</button>
                  </footer>
                </div>
              ) : null}
            </div>
            <PermissionPicker
              defaultPermission={defaultPermission}
              disabled={activeTurn || permissionsLoading}
              loading={permissionsLoading}
              onSelect={setSelectedPermission}
              permissions={permissions}
              selectedPermission={selectedPermission}
            />
          </div>
          <ModelPicker
            activeModel={activeModel}
            defaultEffort={defaultEffort}
            defaultModel={defaultModel}
            defaultModelId={defaultModelId}
            defaultModelSource={defaultModelSource}
            disabled={inputHidden || activeTurn || submitting || stopping}
            hasImages={hasImages}
            key={draftKey}
            loading={modelsLoading}
            models={models}
            onSelectEffort={setSelectedEffort}
            onSelectModel={setSelectedModel}
            selectedEffort={selectedEffort}
            selectedModel={selectedModel}
          />
          {contextIndicator}
          <div className={styles.actions}>
            {activeTurn && (canSend || shellMode) ? (
              <button
                aria-label="停止当前回合"
                className={styles.stopSecondary}
                disabled={stopping}
                onClick={() => void onStop()}
                title="停止"
                type="button"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <rect x="7" y="7" width="10" height="10" rx="1.5" />
                </svg>
              </button>
            ) : null}
            {activeTurn && hasSubmittableContent && !shellMode ? (
              <button
                aria-label="排队发送"
                className={styles.queueButton}
                disabled={!canSend}
                onClick={() => void send("queue")}
                title="排到后续回合 Ctrl+Enter"
                type="button"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M5 7h9M5 12h7M5 17h5" />
                  <path d="m15 14 4 4-4 4M19 18h-6" />
                </svg>
              </button>
            ) : null}
            {activeTurn && !canSend && !shellMode ? (
              <button
                aria-label={stopping ? "正在停止" : "停止"}
                className={styles.stopButton}
                disabled={stopping}
                onClick={() => void onStop()}
                title="停止"
                type="button"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <rect x="7" y="7" width="10" height="10" rx="1.5" />
                </svg>
              </button>
            ) : (
              <button
                aria-label={
                  preparingAttachments || readingClipboardFiles
                    ? "正在准备"
                    : submitting
                      ? "正在提交"
                      : shellMode
                        ? "执行 Shell 命令"
                        : activeTurn
                          ? "追加"
                          : "发送"
                }
                className={styles.sendButton}
                disabled={!canSend}
                onClick={() => void send()}
                title={shellMode ? "执行 Shell 命令 Enter" : activeTurn ? "追加 Enter" : "发送 Enter"}
                type="button"
              >
                {shellMode ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="m5 7 5 5-5 5" />
                    <path d="M12 17h7" />
                  </svg>
                ) : (
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />
                  </svg>
                )}
              </button>
            )}
          </div>
        </footer>
      </div>
      </div>
      <SavedPromptManagerDialog
        error={savedPrompts.error}
        loading={savedPrompts.loading}
        onClearError={savedPrompts.clearError}
        onClose={() => {
          setSavedPromptManagerOpen(false);
          setSavedPromptManagerCreate(false);
          restoreComposerSelection();
        }}
        onCreate={savedPrompts.create}
        onDelete={savedPrompts.remove}
        onReload={savedPrompts.reload}
        onReorder={savedPrompts.reorder}
        onUpdate={savedPrompts.update}
        open={savedPromptManagerOpen}
        prompts={savedPrompts.prompts}
        saving={savedPrompts.saving}
        startCreating={savedPromptManagerCreate}
      />
    </section>
  );
}

function ProjectPicker({
  cwd,
  projectId,
  projects,
  disabled,
  onBrowse,
  onCustom,
  onRetry,
  onSelect,
  picking,
}: {
  readonly cwd: string | null;
  readonly projects: ServerProjects | undefined;
  readonly projectId: string | null;
  readonly disabled: boolean;
  readonly onBrowse: (() => void) | undefined;
  readonly onCustom: () => void;
  readonly onRetry: (() => void) | undefined;
  readonly onSelect: (directory: ProjectDirectory) => void;
  readonly picking: boolean;
}) {
  const menuId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const focusedOptionRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const menuPresence = usePresence(open);
  const [query, setQuery] = useState("");
  const directories = projects?.entries ?? EMPTY_PROJECTS;
  const selected = directories.find((entry) => entry.projectId === projectId && entry.path === cwd);
  const loading = projects?.status === "pending";
  const placeholder = loading ? "正在加载项目"
    : projects?.status === "error" ? "项目加载失败"
    : projectId !== null ? "请重新选择项目" : "选择项目";
  const filteredDirectories = useMemo(
    () => filterProjectDirectories(directories, query),
    [directories, query],
  );
  const selectedIndex = selected === undefined ? -1 : filteredDirectories.indexOf(selected);
  const [focusedIndex, setFocusedIndex] = useState(Math.max(0, selectedIndex));

  useEffect(() => {
    setFocusedIndex(Math.max(0, selectedIndex));
  }, [selectedIndex]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setQuery("");
    }
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    focusedOptionRef.current?.scrollIntoView?.({
      block: "nearest",
      inline: "nearest",
    });
  }, [focusedIndex, open]);

  useEffect(() => {
    if (disabled) {
      return;
    }
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      if (
        event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey &&
        !event.metaKey &&
        event.key.toLowerCase() === "o" &&
        document.querySelector('[aria-modal="true"]') === null
      ) {
        event.preventDefault();
        setQuery("");
        setFocusedIndex(Math.max(0, selected === undefined ? -1 : directories.indexOf(selected)));
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [selected, directories, disabled]);

  const close = (restoreFocus = false) => {
    setOpen(false);
    setQuery("");
    if (restoreFocus) triggerRef.current?.focus();
  };
  const openMenu = () => {
    setQuery("");
    setFocusedIndex(Math.max(0, selected === undefined ? -1 : directories.indexOf(selected)));
    setOpen(true);
  };

  const choose = (index: number) => {
    const directory = filteredDirectories[index];
    if (directory === undefined) return;
    onSelect(directory);
    close();
  };
  const move = (direction: 1 | -1) => {
    if (filteredDirectories.length === 0) return;
    setFocusedIndex((current) =>
      (current + direction + filteredDirectories.length) % filteredDirectories.length,
    );
  };

  return (
    <div className={styles.projectPicker} ref={containerRef}>
      <button
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="项目"
        disabled={disabled}
        onClick={() => {
          if (open) close();
          else openMenu();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) openMenu();
            else move(event.key === "ArrowDown" ? 1 : -1);
          } else if (event.key === "Enter" && open) {
            event.preventDefault();
            choose(focusedIndex);
          } else if (isEscapeDismissal(event.nativeEvent) && open) {
            event.preventDefault();
            close(true);
          }
        }}
        title={cwd ?? "选择服务器工作目录"}
        ref={triggerRef}
        type="button"
      >
        <svg aria-hidden="true" className={styles.projectIcon} viewBox="0 0 24 24">
          <path d="M3.5 6.5A2.5 2.5 0 0 1 6 4h4l2 2h6A2.5 2.5 0 0 1 20.5 8.5v8A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5z" />
        </svg>
        <span className={styles.projectName}>
          {selected?.name ?? (cwd === null ? placeholder : projectName(cwd))}
        </span>
        {loading ? (
          <span aria-label="正在加载项目" role="status" className={styles.projectSpinner} />
        ) : (
          <span aria-hidden="true" className={styles.projectChevron}><ChevronDownIcon size={13} /></span>
        )}
      </button>
      {menuPresence.mounted ? (
        <div
          aria-label={menuPresence.closing ? undefined : "项目设置"}
          className={`${styles.projectMenu} ${overlayMotion.popoverUp}`}
          {...closingLayerProps(menuPresence.closing)}
          id={menuId}
          onAnimationEnd={menuPresence.onAnimationEnd}
          role={menuPresence.closing ? undefined : "dialog"}
        >
          <label className={styles.projectSearch}>
            <span aria-hidden="true"><SearchIcon /></span>
            <input
              aria-controls={filteredDirectories.length === 0 ? undefined : listboxId}
              aria-label="搜索项目"
              onChange={(event) => {
                setQuery(event.target.value);
                setFocusedIndex(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  move(event.key === "ArrowDown" ? 1 : -1);
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  choose(focusedIndex);
                } else if (isEscapeDismissal(event.nativeEvent)) {
                  event.preventDefault();
                  close(true);
                }
              }}
              placeholder="搜索项目名称或路径"
              ref={searchRef}
              type="search"
              value={query}
            />
          </label>
          {directories.length === 0 ? (
            <p>{loading ? "正在加载项目…" : projects?.error ?? "服务端暂无可选项目"}</p>
          ) : filteredDirectories.length === 0 ? (
            <p>未找到匹配项目</p>
          ) : (
            <div
              aria-label="选择项目"
              className={styles.projectOptions}
              id={listboxId}
              role="listbox"
            >
              {filteredDirectories.map((directory, index) => (
                <ProjectOption
                  directory={directory}
                  focused={index === focusedIndex}
                  key={JSON.stringify([directory.projectId, directory.path])}
                  onFocus={() => setFocusedIndex(index)}
                  onMouseMove={() => setFocusedIndex(index)}
                  onSelect={() => choose(index)}
                  optionRef={index === focusedIndex ? focusedOptionRef : undefined}
                  selected={directory === selected}
                />
              ))}
            </div>
          )}
          <div className={styles.projectActions}>
            {projects?.status === "error" && onRetry !== undefined ? (
              <button onClick={onRetry} type="button">重新加载项目</button>
            ) : null}
            <button onClick={() => { close(); onCustom(); }} type="button">输入自定义目录…</button>
            {onBrowse === undefined ? null : (
              <button disabled={picking} onClick={() => { close(); onBrowse(); }} type="button">
                {picking ? "正在选择…" : "浏览本地目录…"}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ProjectOption({
  directory,
  focused,
  onFocus,
  onMouseMove,
  onSelect,
  optionRef,
  selected,
}: {
  readonly directory: ProjectDirectory;
  readonly focused: boolean;
  readonly onFocus: () => void;
  readonly onMouseMove: () => void;
  readonly onSelect: () => void;
  readonly optionRef: Ref<HTMLDivElement> | undefined;
  readonly selected: boolean;
}) {
  const { name, path } = directory;
  const tooltipId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const [nameTruncated, setNameTruncated] = useState(false);
  const [showFullName, setShowFullName] = useState(false);

  useEffect(() => {
    const element = nameRef.current;
    if (element === null) {
      return;
    }
    const measure = () => {
      const truncated = element.scrollWidth > element.clientWidth;
      setNameTruncated((current) => current === truncated ? current : truncated);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [name]);

  const tooltipVisible = nameTruncated && showFullName;
  return (
    <div
      data-focused={focused}
      data-selected={selected}
      onMouseEnter={() => setShowFullName(true)}
      onMouseLeave={() => setShowFullName(false)}
      onMouseMove={onMouseMove}
      ref={optionRef}
      role="presentation"
    >
      <button
        aria-describedby={tooltipVisible ? tooltipId : undefined}
        aria-selected={selected}
        className={styles.projectOptionSelect}
        onBlur={() => setShowFullName(false)}
        onClick={onSelect}
        onFocus={() => {
          onFocus();
          setShowFullName(true);
        }}
        ref={buttonRef}
        role="option"
        type="button"
      >
        <strong>
          {selected ? <span aria-hidden="true">✓&nbsp;</span> : null}
          <span
            className={styles.projectOptionName}
            data-project-option-name
            data-truncated={nameTruncated}
            ref={nameRef}
          >
            {name}
          </span>
        </strong>
        <small>{path}</small>
      </button>
      {tooltipVisible && buttonRef.current !== null
        ? createPortal(
            <span
              className={styles.projectNameTooltip}
              id={tooltipId}
              role="tooltip"
              style={projectNameTooltipPosition(buttonRef.current)}
            >
              {name}
            </span>,
            document.body,
          )
        : null}
    </div>
  );
}

function projectNameTooltipPosition(element: HTMLElement): CSSProperties {
  const bounds = element.getBoundingClientRect();
  const width = Math.min(340, window.innerWidth - 16);
  return {
    left: Math.max(8, Math.min(bounds.left, window.innerWidth - width - 8)),
    top: Math.min(bounds.bottom + 4, window.innerHeight - 48),
    width,
  };
}

function PermissionPicker({
  defaultPermission,
  disabled,
  loading,
  onSelect,
  permissions,
  selectedPermission,
}: {
  readonly defaultPermission: string | null;
  readonly disabled: boolean;
  readonly loading: boolean;
  readonly onSelect: (permission: string | null) => void;
  readonly permissions: readonly PermissionProfileSummary[];
  readonly selectedPermission: string | null;
}) {
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const menuPresence = usePresence(open);
  const options = useMemo(
    () => [{
      id: null,
      allowed: true,
      description: defaultPermission === null
        ? "使用服务器默认审批、沙箱和网络策略"
        : `使用服务器明确配置的默认权限：${permissionTitle(defaultPermission)}`,
    } as const, ...permissions],
    [defaultPermission, permissions],
  );
  const selectedIndex = options.findIndex(({ id }) => id === selectedPermission);
  const [focusedIndex, setFocusedIndex] = useState(Math.max(0, selectedIndex));

  useEffect(() => setFocusedIndex(Math.max(0, selectedIndex)), [selectedIndex]);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  const choose = (index: number) => {
    const option = options[index];
    if (option === undefined || !option.allowed) return;
    onSelect(option.id);
    setOpen(false);
  };
  const move = (direction: 1 | -1) => {
    setFocusedIndex((current) => nextAllowedPermissionIndex(options, current, direction));
  };
  const selected = options[selectedIndex < 0 ? 0 : selectedIndex];
  const label = loading ? "加载权限" : selectedPermission === null
    ? defaultPermissionTitle(defaultPermission)
    : permissionTitle(selectedPermission);

  return (
    <div className={styles.permissionPicker} ref={containerRef}>
      <button
        aria-controls={open ? listboxId : undefined}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="权限"
        aria-description={label}
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) setOpen(true);
            else move(event.key === "ArrowDown" ? 1 : -1);
          } else if (event.key === "Enter" && open) {
            event.preventDefault();
            choose(focusedIndex);
          } else if (isEscapeDismissal(event.nativeEvent) && open) {
            event.preventDefault();
            setOpen(false);
          }
        }}
        title={[label, selected?.description].filter(Boolean).join(" · ")}
        type="button"
      >
        <svg aria-hidden="true" className={styles.permissionIcon} viewBox="0 0 24 24">
          <path d="M12 2 3.5 5.5v6C3.5 17 8 20.5 12 22c4-1.5 8.5-5 8.5-10.5v-6z" />
          <path d="m8 12 2.5 2.5L16 9" />
        </svg>
        <span>{label}</span>
        <span aria-hidden="true" className={styles.pickerChevron}><ChevronDownIcon size={13} /></span>
      </button>
      {menuPresence.mounted ? (
        <div
          aria-label={menuPresence.closing ? undefined : "选择权限"}
          className={`${styles.permissionMenu} ${overlayMotion.popoverUp}`}
          {...closingLayerProps(menuPresence.closing)}
          id={listboxId}
          onAnimationEnd={menuPresence.onAnimationEnd}
          role={menuPresence.closing ? undefined : "listbox"}
        >
          {options.map((option, index) => {
            const presentation = permissionPresentation(option.id, option.description);
            return (
              <button
                aria-disabled={!option.allowed}
                aria-selected={option.id === selectedPermission}
                data-focused={index === focusedIndex}
                data-risk={presentation.risk}
                key={option.id ?? "default"}
                onClick={() => choose(index)}
                onMouseMove={() => { if (option.allowed) setFocusedIndex(index); }}
                role="option"
                type="button"
              >
                <span><strong>{option.id === selectedPermission ? "✓ " : ""}{option.id === null ? defaultPermissionTitle(defaultPermission) : permissionTitle(option.id)}</strong>{presentation.risk === "high" ? <small>高风险</small> : null}</span>
                <small>{option.allowed ? presentation.description : "服务器当前不允许选择此配置"}</small>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function projectName(path: string): string {
  const normalized = path.replace(/[\\/]+$/u, "");
  return normalized.split(/[\\/]/u).at(-1) || path;
}

const EMPTY_PROJECTS: readonly ProjectDirectory[] = [];

function filterProjectDirectories(
  directories: readonly ProjectDirectory[],
  query: string,
): readonly ProjectDirectory[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (normalized.length === 0) return directories;
  return directories.filter(({ name, path }) =>
    name.toLocaleLowerCase().includes(normalized) || path.toLocaleLowerCase().includes(normalized)
  );
}

function permissionTitle(id: string | null): string {
  if (id === null) return "默认权限";
  if (id === ":read-only") return "只读";
  if (id === ":workspace") return "工作区写入";
  if (id === ":danger-full-access") return "完全访问";
  return id;
}

function defaultPermissionTitle(defaultPermission: string | null): string {
  return defaultPermission === null
    ? "默认权限"
    : `默认 · ${permissionTitle(defaultPermission)}`;
}

function permissionPresentation(
  id: string | null,
  serverDescription?: string | null,
): { readonly description: string; readonly risk: "normal" | "high" } {
  if (id === null) return {
    description: serverDescription ?? "使用服务器默认审批、沙箱和网络策略",
    risk: "normal",
  };
  if (id === ":read-only") return { description: "文件系统只读，网络受限；需要写入的操作会由服务端处理审批", risk: "normal" };
  if (id === ":workspace") return { description: "允许写入当前工作区，工作区外和网络访问仍受限", risk: "normal" };
  if (id === ":danger-full-access") return { description: "不启用外层沙箱，可访问工作区外文件和网络，请仅在可信任务中使用", risk: "high" };
  return {
    description: serverDescription ?? "服务器自定义审批、沙箱和网络策略",
    risk: "normal",
  };
}

function nextAllowedPermissionIndex(
  options: readonly { readonly allowed: boolean }[],
  current: number,
  direction: 1 | -1,
): number {
  if (options.length === 0) return 0;
  for (let offset = 1; offset <= options.length; offset += 1) {
    const index = (current + direction * offset + options.length) % options.length;
    if (options[index]?.allowed) return index;
  }
  return current;
}

function SuggestionMenu({
  closing,
  items,
  menuKind,
  onChoose,
  onExitAnimationEnd,
  onHover,
  selectedIndex,
}: {
  readonly closing: boolean;
  readonly items: readonly Suggestion[];
  readonly menuKind: MenuKind;
  readonly onChoose: (item: Suggestion) => void;
  readonly onExitAnimationEnd: (event: AnimationEvent<HTMLElement>) => void;
  readonly onHover: (index: number) => void;
  readonly selectedIndex: number;
}) {
  const selectedOptionRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (closing) return;
    selectedOptionRef.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [closing, items, selectedIndex]);

  return (
    <div
      aria-label={closing ? undefined : "输入建议"}
      className={`${styles.suggestionMenu} ${overlayMotion.popoverUp}`}
      {...closingLayerProps(closing)}
      onAnimationEnd={onExitAnimationEnd}
      role={closing ? undefined : "listbox"}
    >
      {items.length === 0 ? <div className={styles.emptySuggestion}>没有匹配结果</div> : items.map((item, index) => {
        const group = menuKind === "@" ? mentionSuggestionGroup(item) : null;
        const previousGroup = index === 0 || menuKind !== "@"
          ? null
          : mentionSuggestionGroup(items[index - 1]);
        return (
          <div className={styles.suggestionEntry} key={item.id} role="presentation">
            {group !== null && group !== previousGroup ? (
              <div className={styles.suggestionGroup} role="presentation">{group}</div>
            ) : null}
            <button
              aria-disabled={item.disabled}
              aria-selected={index === selectedIndex}
              className={styles.suggestion}
              data-selected={index === selectedIndex}
              onClick={() => onChoose(item)}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => onHover(index)}
              ref={index === selectedIndex ? selectedOptionRef : null}
              role="option"
              type="button"
            >
              <span className={styles.suggestionIcon}>{item.kind === "command" ? "/" : item.kind === "skill" ? "$" : item.kind === "notice" ? "·" : "@"}</span>
              <span className={styles.suggestionCopy}>
                <strong>{item.name}</strong>
                <small>{item.disabledReason ?? item.description}</small>
              </span>
              <span className={styles.suggestionSource}>{item.source}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

function mentionSuggestionGroup(item: Suggestion | undefined): string | null {
  if (item?.kind === "file") return "文件与任务";
  if (item?.kind === "app") return "应用";
  if (item?.kind === "plugin") return "插件";
  if (item?.kind === "notice") return "状态";
  return null;
}

function buildSuggestions(
  trigger: Trigger | null,
  options: {
    readonly activeTurn: boolean;
    readonly cwd: string | null;
    readonly fileResults: readonly FuzzyFileSearchResult[];
    readonly fileSearchError: string | null;
    readonly fileSearchLoading: boolean;
    readonly mentionReferences: readonly ComposerMentionReference[];
    readonly mentionsError: string | null;
    readonly mentionsLoading: boolean;
    readonly skills: readonly SkillMetadata[];
    readonly skillsLoading: boolean;
    readonly supportsImmediateCommands: boolean;
  },
): readonly Suggestion[] {
  if (trigger === null) {
    return [];
  }
  const query = trigger.query.toLocaleLowerCase();
  if (trigger.kind === "/") {
    return SLASH_COMMANDS
      .filter((command) => fuzzyMatch(query, command.name, command.description))
      .map((command) => {
        const immediateUnavailable =
          (command.behavior === "compact" || command.behavior === "review")
          && (!options.supportsImmediateCommands || options.activeTurn);
        return {
          id: `command:${command.name}`,
          kind: "command",
          name: `/${command.name}`,
          description: command.description,
          source: "命令",
          disabled: command.behavior === "unavailable" || immediateUnavailable,
          disabledReason: command.unavailableReason ?? (immediateUnavailable ? "当前回合结束后可用" : undefined),
          value: command,
        } satisfies Suggestion;
      });
  }
  if (trigger.kind === "$") {
    if (options.skillsLoading) {
      return [{ id: "skills-loading", kind: "notice", name: "正在读取技能", description: "请稍候", source: "服务器", disabled: true }];
    }
    return options.skills
      .filter((skill) => fuzzyMatch(query, skill.name, skill.description, skill.shortDescription ?? ""))
      .map((skill) => ({
        id: `skill:${skill.path}`,
        kind: "skill",
        name: `$${skill.name}`,
        description: skill.shortDescription ?? skill.description,
        source: skill.scope,
        disabled: !skill.enabled,
        disabledReason: skill.enabled ? undefined : "此技能已禁用",
        value: skill,
      }));
  }
  const fileSuggestions: Suggestion[] = options.cwd === null
    ? [{ id: "files-no-cwd", kind: "notice", name: "无法搜索文件", description: "请先选择服务器工作目录", source: "服务器", disabled: true }]
    : options.fileSearchLoading
      ? [{ id: "files-loading", kind: "notice", name: "正在搜索工作区", description: "请稍候", source: "服务器", disabled: true }]
      : options.fileSearchError !== null
        ? [{ id: "files-error", kind: "notice", name: "文件搜索失败", description: options.fileSearchError, source: "服务器", disabled: true }]
        : options.fileResults.map((file) => ({
            id: `file:${file.root}:${file.path}`,
            kind: "file",
            name: `@${file.file_name}`,
            description: file.path,
            source: file.match_type === "directory" ? "目录" : "工作区",
            disabled: file.match_type !== "file",
            disabledReason: file.match_type === "file" ? undefined : "目录不能作为文件引用",
            value: file,
          }));
  const referenceSuggestions = options.mentionReferences
    .filter((reference) => fuzzyMatch(query, reference.name, reference.description, ...reference.searchTerms))
    .map((reference) => ({
      id: `${reference.kind}:${reference.path}`,
      kind: reference.kind,
      name: `@${reference.name}`,
      description: reference.description,
      source: reference.kind === "app" ? `应用 · ${reference.source}` : `插件 · ${reference.source}`,
      value: reference,
    } satisfies Suggestion));
  const catalogStatus: Suggestion[] = options.mentionsLoading
    ? [{ id: "mentions-loading", kind: "notice", name: "正在读取应用和插件", description: "请稍候", source: "服务器", disabled: true }]
    : options.mentionsError === null
      ? []
      : [{ id: "mentions-error", kind: "notice", name: "引用目录不完整", description: options.mentionsError, source: "服务器", disabled: true }];
  return [...fileSuggestions, ...referenceSuggestions, ...catalogStatus];
}

function findTrigger(text: string, cursor: number): Trigger | null {
  const beforeCursor = text.slice(0, cursor);
  const match = /(^|\s)([/@$])([^\s/@$]*)$/u.exec(beforeCursor);
  if (match === null) {
    return null;
  }
  const prefix = match[1] ?? "";
  const kind = match[2] as MenuKind;
  const query = match[3] ?? "";
  const start = cursor - query.length - 1;
  if (kind === "/" && start > 0 && !/\s/u.test(text[start - 1] ?? "")) {
    return null;
  }
  return { kind, query, start: start + prefix.length - prefix.length, end: cursor };
}

function replaceTrigger(text: string, trigger: Trigger, replacement: string): string {
  return `${text.slice(0, trigger.start)}${replacement}${text.slice(trigger.end)}`;
}

function fuzzyMatch(query: string, ...values: readonly string[]): boolean {
  if (query.length === 0) {
    return true;
  }
  const candidate = values.join(" ").toLocaleLowerCase();
  let index = 0;
  for (const character of candidate) {
    if (character === query[index]) {
      index += 1;
      if (index === query.length) {
        return true;
      }
    }
  }
  return false;
}

function nextSelectableIndex(items: readonly Suggestion[], current: number, direction: 1 | -1): number {
  for (let offset = 1; offset <= items.length; offset += 1) {
    const index = (current + direction * offset + items.length) % items.length;
    if (!items[index]?.disabled) {
      return index;
    }
  }
  return current;
}

function composerContentsEqual(left: ComposerContent, right: ComposerContent): boolean {
  return left.text === right.text
    && left.tokens === right.tokens
    && left.restoredInput === right.restoredInput;
}

function jsonValuesEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right)
      && left.length === right.length
      && left.every((value, index) => jsonValuesEqual(value, right[index]));
  }
  if (typeof left !== "object" || left === null || typeof right !== "object" || right === null) {
    return false;
  }
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const keys = Object.keys(leftRecord);
  return keys.length === Object.keys(rightRecord).length
    && keys.every((key) => Object.hasOwn(rightRecord, key)
      && jsonValuesEqual(leftRecord[key], rightRecord[key]));
}

function collapsedSelection(position: number): ComposerSelection {
  return { start: position, end: position, direction: "none" };
}

function selectionFromTextarea(textarea: HTMLTextAreaElement): ComposerSelection {
  return {
    start: textarea.selectionStart,
    end: textarea.selectionEnd,
    direction: textarea.selectionDirection ?? "none",
  };
}

function composerHistoryKeyboardAction(
  event: KeyboardEvent<HTMLElement>,
): "undo" | "redo" | null {
  if (!event.ctrlKey || event.altKey || event.metaKey) {
    return null;
  }
  const key = event.key.toLocaleLowerCase();
  if (key === "z") {
    return event.shiftKey ? "redo" : "undo";
  }
  if (key === "y" && !event.shiftKey) {
    return "redo";
  }
  return null;
}

function composerHistoryInputAction(event: Event): "undo" | "redo" | null {
  const inputType = eventInputType(event);
  if (inputType === "historyUndo") return "undo";
  if (inputType === "historyRedo") return "redo";
  return null;
}

function composerHistoryMerge(
  event: Event,
): { readonly key: string; readonly windowMs: number } | null {
  if (isComposingEvent(event)) {
    return { key: "composition", windowMs: Number.POSITIVE_INFINITY };
  }
  const inputType = eventInputType(event);
  if (inputType === "insertText") {
    return { key: inputType, windowMs: 1_000 };
  }
  if (inputType === "deleteContentBackward" || inputType === "deleteContentForward") {
    return { key: inputType, windowMs: 1_000 };
  }
  return null;
}

function eventInputType(event: Event): string | null {
  if (!("inputType" in event) || typeof event.inputType !== "string") {
    return null;
  }
  return event.inputType;
}

function focusAt(textarea: HTMLTextAreaElement | null, position: number): void {
  queueMicrotask(() => {
    textarea?.focus();
    textarea?.setSelectionRange(position, position);
  });
}

function isComposingEvent(event: Event): boolean {
  return "isComposing" in event && event.isComposing === true;
}

function pendingAttachment(
  file: File,
  source: AttachmentSource,
  index: number,
): DraftAttachment {
  return {
    id: crypto.randomUUID(),
    name: file.name || (source === "paste"
      ? `粘贴图片${index === 0 ? "" : ` ${index + 1}`}`
      : "未命名图片"),
    size: file.size,
    blob: null,
    error: null,
    status: "preparing",
  };
}

function clipboardFiles(clipboardData: DataTransfer): readonly File[] {
  const directFiles = Array.from(clipboardData.files ?? []);
  if (directFiles.length > 0) {
    return directFiles;
  }
  return Array.from(clipboardData.items ?? [])
    .filter(({ kind }) => kind === "file")
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
}

function clipboardContainsLocalFileUris(clipboardData: DataTransfer): boolean {
  if (typeof clipboardData.getData !== "function") return false;
  const types = new Set(clipboardData.types ?? []);
  return ["text/uri-list", "x-special/gnome-copied-files"]
    .filter((type) => types.has(type))
    .some((type) => clipboardData.getData(type)
      .split(/\r?\n/u)
      .map((line) => line.trim())
      .filter((line) =>
        line.length > 0
        && !line.startsWith("#")
        && line !== "copy"
        && line !== "cut"
      )
      .some((line) => {
        try {
          return new URL(line).protocol === "file:";
        } catch {
          return false;
        }
      }));
}

async function readAttachment(
  file: File,
  pending: DraftAttachment,
  validateImage: ImageValidator,
): Promise<DraftAttachment> {
  if (file.size > MAX_IMAGE_SIZE) {
    return attachmentError(pending, "图片超过 16 MiB 上限");
  }
  try {
    const detectedType = await detectSupportedImageType(file);
    if (detectedType === null) {
      return attachmentError(
        pending,
        file.type.startsWith("image/")
          ? "不支持或无法识别此图片格式"
          : "当前服务器输入仅支持图片附件",
      );
    }
    const blob = file.type === detectedType
      ? file
      : new Blob([file], { type: detectedType });
    await validateImage(blob);
    return {
      ...pending,
      name: file.name || `${pending.name}.${extensionForImageType(detectedType)}`,
      blob,
      error: null,
      status: "ready",
    };
  } catch {
    return attachmentError(pending, "图片内容无效或无法解码");
  }
}

function attachmentError(
  pending: DraftAttachment,
  error: string,
): DraftAttachment {
  return { ...pending, blob: null, error, status: "error" };
}

async function detectSupportedImageType(
  file: Blob,
): Promise<SupportedImageType | null> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (
    bytes.length >= 8
    && bytes[0] === 0x89
    && bytes[1] === 0x50
    && bytes[2] === 0x4e
    && bytes[3] === 0x47
    && bytes[4] === 0x0d
    && bytes[5] === 0x0a
    && bytes[6] === 0x1a
    && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 3
    && bytes[0] === 0xff
    && bytes[1] === 0xd8
    && bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  const header = new TextDecoder("ascii").decode(bytes);
  if (header.startsWith("GIF87a") || header.startsWith("GIF89a")) {
    return "image/gif";
  }
  if (header.startsWith("RIFF") && header.slice(8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

function extensionForImageType(type: SupportedImageType): string {
  switch (type) {
    case "image/png": return "png";
    case "image/jpeg": return "jpg";
    case "image/gif": return "gif";
    case "image/webp": return "webp";
  }
}

async function validateBrowserImage(blob: Blob): Promise<void> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    try {
      if (bitmap.width === 0 || bitmap.height === 0) {
        throw new TypeError("empty image");
      }
    } finally {
      bitmap.close();
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth === 0 || image.naturalHeight === 0) {
      throw new TypeError("empty image");
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

function readBlobDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new TypeError("unexpected file result"));
      }
    };
    reader.readAsDataURL(blob);
  });
}

function AttachmentThumbnail({
  attachment,
  blobUrlFactory,
}: {
  readonly attachment: DraftAttachment;
  readonly blobUrlFactory: BlobUrlFactory;
}) {
  const url = useBlobUrl(attachment.blob, blobUrlFactory);
  const [previewOpen, setPreviewOpen] = useState(false);
  const closePreview = useCallback(() => setPreviewOpen(false), []);
  const previewRequest = useMemo<BlobImagePreviewRequest | null>(
    () => attachment.blob === null
      ? null
      : { type: "blobImage", blob: attachment.blob, name: attachment.name },
    [attachment.blob, attachment.name],
  );
  if (attachment.status === "preparing") {
    return <span aria-hidden="true" className={styles.attachmentPlaceholder}>…</span>;
  }
  return url === null
    ? <span aria-hidden="true" className={styles.attachmentPlaceholder}>!</span>
    : <>
        <button
          aria-haspopup="dialog"
          aria-label={`预览 ${attachment.name}`}
          className={styles.attachmentPreview}
          onClick={() => setPreviewOpen(true)}
          title={`预览 ${attachment.name}`}
          type="button"
        >
          <img alt="" src={url} />
        </button>
        {previewOpen ? createPortal(
          <FilePreviewDialog
            blobUrlFactory={blobUrlFactory}
            client={null}
            onClose={closePreview}
            request={previewRequest}
            serverName=""
          />,
          document.body,
        ) : null}
      </>;
}

function isAbsolutePath(path: string): boolean {
  return path.startsWith("/") || /^[A-Za-z]:[\\/]/u.test(path);
}

function formatFileSize(size: number): string {
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KiB`;
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MiB`;
}
