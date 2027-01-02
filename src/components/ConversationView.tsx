import {
  Children,
  Component,
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
  type TouchEvent as ReactTouchEvent,
  type UIEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";

import { isAsyncQuestionMessage } from "../app/asyncQuestions";
import type { ServerClock } from "../app/serverClock";
import { AsyncQuestionMessage } from "./AsyncQuestionMessage";
import {
  decodeImageGenerationResult,
  threadImageCacheKey,
  type ResolvedThreadImage,
  type ThreadImageReader,
} from "../app/threadImageLoader";
import type { RestoredThread, ThreadTurn } from "../app/useServerThreads";
import type { TurnItemPageState } from "../app/useThreadSession";
import { parseAnsiOutput } from "../content/ansiOutput";
import { decodeDataImageUrl, type DecodedDataImage } from "../content/dataImage";
import { resolveLink } from "../content/linkResolver";
import {
  browserBlobUrls,
  useBlobUrl,
  type BlobUrlFactory,
} from "../content/useBlobUrl";
import type { ThreadImageRef } from "../protocol/generated";
import { recordConversationFirstCommit } from "../diagnostics/conversationLoadDiagnostics";
import {
  AlertStepIcon,
  ApprovalStepIcon,
  CollabStepIcon,
  CommandStepIcon,
  FileEditIcon,
  FileReadIcon,
  FolderIcon,
  GlobeStepIcon,
  HookStepIcon,
  ImageStepIcon,
  InfoStepIcon,
  PlanStepIcon,
  QuestionStepIcon,
  SearchStepIcon,
  ThinkingIcon,
  ToolStepIcon,
  WaitStepIcon,
} from "./ActivityIcons";
import { AnsiCommandOutput } from "./AnsiCommandOutput";
import { AutomationContext } from "./AutomationCard";
import {
  activitySteps,
  commandGroupTitle,
  commandStepIconKind,
  fileChangeStats,
  fileChangeVerb,
  formatFileChangeStats,
  groupTurnItems,
  groupTurnSegments,
  isCommentaryMessage,
  isEmptyReasoning,
  isFinalAnswer,
  isUserShellCommand,
  isVisibleFinalAnswer,
  partitionProcessSteps,
  PROCESS_BOTTOM_COLLAPSE_THRESHOLD,
  reasoningParts,
  summarizeProcessBlock,
  summarizeWorkProcessGroup,
  WORK_GROUP_BOTTOM_COLLAPSE_THRESHOLD,
  type Step,
  type TurnSegment,
} from "./activitySteps";
import {
  formatBlockDuration,
  formatStepDuration,
  isProcessBlockWaitingForUser,
  resolveCommandGroupDurationMs,
  resolveItemDurationMs,
  resolveProcessBlockDurationMs,
  resolveStepDurationMs,
  resolveTurnWorkDurationMs,
} from "./workflowTiming";
import { commandActivityTitle, commandDisplayText, commandStatus, commandTitleIncludesCommand } from "./commandDisplay";
import type { TextPreviewRequest } from "./FilePreviewDialog";
import { MarkdownFileContext } from "./MarkdownFileContext";
import { MarkdownImage } from "./MarkdownImage";
import { markdownToPlainText, SafeMarkdown } from "./SafeMarkdown";
import {
  captureReadingAnchor,
  hasNewConversationContent,
  restoreReadingAnchor,
  type ConversationReadingStateStore,
} from "./conversationReadingState";
import { useRegisterConversationPageScroll } from "./ConversationWorkspace";
import { ChevronRightIcon, TerminalIcon } from "./SidebarIcons";
import { StructuredPayloadCard } from "./StructuredPayloadCard";
import { WorkflowCodeCard } from "./WorkflowCodeCard";
import { AnswerChanges } from "./TurnChanges";
import type { ThreadWorkflow, WorkflowHistory } from "../appServer/workflowHistory";
import { TaskPlanDetails } from "./TaskPlanPanel";
import { WorkflowQuestions } from "./WorkflowQuestions";
import { isPendingStep, planTitle, projectWorkflow, questionTitle, type ApprovalIndex, type WorkflowItem } from "./workflowSteps";
import { ApprovalContext, ToolEvents, useHasToolEvents } from "./ToolEvents";
import { overflowTitleProps } from "./overflowTitle";
import { useActivityAnchor } from "./useActivityAnchor";
import styles from "./ConversationView.module.css";

export type { ConversationReadingStateStore } from "./conversationReadingState";

const noWorkflowSubscription = () => () => undefined;
const EMPTY_TURN_ITEM_PAGES: ReadonlyMap<string, TurnItemPageState> = new Map();

export interface ItemLocationRequest {
  readonly itemId: string;
  readonly requestId: number;
}

export interface ConversationViewProps {
  readonly workflow?: WorkflowHistory | null;
  readonly restoredThread: RestoredThread;
  readonly readingState?: ConversationReadingStateStore;
  readonly layoutKey?: unknown;
  readonly blobUrlFactory?: BlobUrlFactory;
  readonly commandLocationRequest?: ItemLocationRequest | null;
  readonly questionLocationRequest?: ItemLocationRequest | null;
  readonly onReplyToAsyncQuestion?: (text: string) => Promise<boolean>;
  readonly asyncQuestionReplyDisabled?: boolean;
  readonly hasOlderTurns?: boolean;
  readonly loadingOlderTurns?: boolean;
  readonly olderTurnsError?: string | null;
  readonly onLoadOlderTurns?: () => Promise<boolean>;
  readonly onLoadTurnItemPage?: (turnId: string) => Promise<boolean>;
  readonly onForkTurn?: (turnId: string, isLatest: boolean) => void;
  readonly actionError?: string | null;
  readonly onOpenLink?: (link: string) => void;
  readonly onOpenDiff?: (path: string, diff: string) => void;
  readonly onOpenImage?: (url: string, name: string) => void;
  readonly onOpenTextPreview?: (request: TextPreviewRequest) => void;
  readonly onRunShellCommand?: (command: string) => Promise<boolean>;
  readonly readThreadImage?: ThreadImageReader;
  readonly shellCommandDisabled?: boolean;
  readonly turnItemPages?: ReadonlyMap<string, TurnItemPageState>;
}

export function ConversationPlaceholder({
  detail = null,
  kind,
  onNewTask,
}: {
  readonly detail?: string | null;
  readonly kind: "blank" | "loading" | "error" | "deleted";
  readonly onNewTask?: () => void;
}) {
  const copy =
    kind === "blank"
      ? ["开始一个新任务", "发送第一条消息时才会创建服务端会话"]
      : kind === "loading"
        ? ["正在恢复会话", "正在读取最近回合摘要和服务端状态"]
        : kind === "deleted"
          ? ["会话已被删除", "服务端已删除此会话，不能继续提交输入"]
          : [
              "无法恢复会话",
              detail ?? "可从左侧重新选择会话或重试连接",
            ];
  return (
    <section
      className={styles.placeholder}
      role={kind === "error" || kind === "deleted" ? "alert" : "status"}
    >
      <strong>{copy[0]}</strong>
      <span>{copy[1]}</span>
      {kind === "deleted" && onNewTask !== undefined ? (
        <button onClick={onNewTask} type="button">
          返回新建页
        </button>
      ) : null}
    </section>
  );
}

type ThreadItem = ThreadTurn["items"][number];
type UserMessageItem = Extract<ThreadItem, { type: "userMessage" }>;
type CommandExecutionItem = Extract<ThreadItem, { type: "commandExecution" }>;
type FileChangeItem = Extract<ThreadItem, { type: "fileChange" }>;
type ReasoningItem = Extract<ThreadItem, { type: "reasoning" }>;

const EXPAND_SIZE_MS = 200;
const COLLAPSE_HIDE_MS = 80;
const COLLAPSE_SIZE_MS = 170;
const PANEL_TRANSITION_MS = EXPAND_SIZE_MS;
const TICKER_TRANSITION_MS = 180;
const FIRST_TURN_ROW_PADDING = 24;
const BOTTOM_THRESHOLD = 1;
const HISTORY_LOAD_THRESHOLD = 96;
const PAGE_SCROLL_STEP_RATIO = 0.875;
const PAGE_SCROLL_COALESCE_MS = 450;
const RUNNING_TURN_RESERVE_RATIO = 2 / 3;

const ActivityTransitionContext = createContext<{
  readonly prepareToggle: (header: HTMLElement, opening: boolean) => void;
  readonly animateToggle: (element: HTMLElement, opening: boolean) => void;
  readonly pauseForDetails: () => void;
  readonly isReadingActivity: () => boolean;
  readonly startCollapse: (element: HTMLElement) => void;
  readonly finishCollapse: (
    element: HTMLElement,
    scope: "self" | "subtree",
  ) => void;
} | null>(null);

function useCollapsibleContent(initiallyExpanded: boolean) {
  const activityTransition = useContext(ActivityTransitionContext);
  const animateToggle = activityTransition?.animateToggle;
  const startCollapse = activityTransition?.startCollapse;
  const finishCollapse = activityTransition?.finishCollapse;
  const elementRef = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [targetExpanded, setTargetExpanded] = useState(initiallyExpanded);
  const [contentMounted, setContentMounted] = useState(initiallyExpanded);
  const [contentVisible, setContentVisible] = useState(initiallyExpanded);
  const targetExpandedRef = useRef(initiallyExpanded);
  const timerRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);

  const prepareToggle = (header: HTMLElement) => {
    const opening = !targetExpandedRef.current;
    activityTransition?.prepareToggle(header, opening);
    return opening;
  };

  useLayoutEffect(() => {
    if (elementRef.current !== null) {
      animateToggle?.(elementRef.current, expanded);
    }
  }, [animateToggle, expanded, targetExpanded]);

  useLayoutEffect(() => {
    if (!contentMounted && elementRef.current !== null) {
      finishCollapse?.(elementRef.current, "subtree");
    }
  }, [contentMounted, finishCollapse]);

  useEffect(() => {
    const element = elementRef.current;
    return () => {
      if (element !== null) {
        finishCollapse?.(element, "subtree");
      }
    };
  }, [finishCollapse]);

  const cancelTransition = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  useEffect(() => () => cancelTransition(), [cancelTransition]);

  const setOpen = useCallback((open: boolean) => {
    if (elementRef.current !== null) {
      finishCollapse?.(elementRef.current, "self");
    }
    cancelTransition();
    targetExpandedRef.current = open;
    setTargetExpanded(open);
    if (open) {
      setContentMounted(true);
      frameRef.current = window.requestAnimationFrame(() => {
        setExpanded(true);
        frameRef.current = null;
        timerRef.current = window.setTimeout(() => {
          setContentVisible(true);
          timerRef.current = null;
        }, expandTransitionDuration());
      });
      return;
    }

    setContentVisible(false);
    const hideDelay = collapseHideDuration();
    if (hideDelay === 0) {
      setExpanded(false);
      setContentMounted(false);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      setExpanded(false);
      timerRef.current = window.setTimeout(() => {
        setContentMounted(false);
        timerRef.current = null;
      }, collapseSizeDuration());
    }, hideDelay);
  }, [cancelTransition, finishCollapse]);

  const setUserOpen = useCallback((open: boolean) => {
    setOpen(open);
    if (!open && elementRef.current !== null) {
      startCollapse?.(elementRef.current);
    }
  }, [setOpen, startCollapse]);

  return {
    contentMounted,
    contentVisible,
    elementRef,
    expanded,
    pauseForDetails: activityTransition?.pauseForDetails,
    prepareToggle,
    setOpen,
    setUserOpen,
    targetExpanded,
    targetExpandedRef,
  } as const;
}

interface HistoryQuestion {
  readonly answerSource: string | null;
  readonly itemId: string;
  readonly questionSource: string;
  readonly rowIndex: number;
}

interface RunningTurnFloor {
  readonly contentHeight: number;
  readonly floorHeight: number;
  readonly kind: "finalQuestion" | "page" | "question";
  readonly turnId: string;
  readonly viewportHeight: number;
}

interface PendingFinalAnswerQuestionPosition {
  readonly questionItemId: string;
  readonly turnId: string;
}

interface TurnBatchToggle {
  readonly expanded: boolean;
  readonly seq: number;
  readonly turnId: string;
}

interface WorkGroupSegmentEntry {
  readonly hostsTurnDetails: boolean;
  readonly isFirstProcessBlockInTurn: boolean;
  readonly isLastSegmentInTurn: boolean;
  readonly isOnlyProcessBlockInTurn: boolean;
  readonly key: string;
  readonly nextDirectItem: WorkflowItem | null;
  readonly segment: TurnSegment;
}

type ConversationRow =
  | { readonly key: "action-error"; readonly type: "actionError" }
  | { readonly key: "empty"; readonly type: "empty" }
  | {
      readonly key: string;
      readonly type: "turnWorkSummary";
      readonly turnId: string;
      readonly status: ThreadTurn["status"];
      readonly durationText: string;
    }
  | {
      readonly key: string;
      readonly type: "workGroup";
      readonly anchorId: string;
      readonly approvals: ApprovalIndex;
      readonly collapsible: boolean;
      readonly firstInTurn: boolean;
      readonly hasFinalAnswer: boolean;
      readonly isFirstWorkGroupInTurn: boolean;
      readonly isLatestTurn: boolean;
      readonly nextDirectItem: WorkflowItem | null;
      readonly processBlockCountInTurn: number;
      readonly readingItemId: string | undefined;
      readonly segmentEntries: readonly WorkGroupSegmentEntry[];
      readonly turn: ThreadTurn;
    }
  | {
      readonly key: string;
      readonly type: "segment";
      readonly firstInTurn: boolean;
      readonly hasFinalAnswer: boolean;
      readonly hostsTurnDetails: boolean;
      readonly isFirstProcessBlockInTurn: boolean;
      readonly isLastSegmentInTurn: boolean;
      readonly isLatestTurn: boolean;
      readonly isOnlyProcessBlockInTurn: boolean;
      readonly nextDirectItem: WorkflowItem | null;
      readonly approvals: ApprovalIndex;
      readonly segment: Extract<TurnSegment, { type: "item" }>;
      readonly turn: ThreadTurn;
    };

export function ConversationView({
  blobUrlFactory = browserBlobUrls,
  commandLocationRequest = null,
  questionLocationRequest = null,
  onReplyToAsyncQuestion,
  asyncQuestionReplyDisabled = false,
  hasOlderTurns = false,
  loadingOlderTurns = false,
  olderTurnsError = null,
  onLoadOlderTurns,
  onLoadTurnItemPage,
  onForkTurn,
  actionError = null,
  onOpenLink,
  onOpenDiff,
  onOpenImage,
  onOpenTextPreview,
  onRunShellCommand,
  readThreadImage,
  restoredThread,
  readingState,
  layoutKey,
  shellCommandDisabled = false,
  turnItemPages = EMPTY_TURN_ITEM_PAGES,
  workflow,
}: ConversationViewProps) {
  const [initialReadingState] = useState(() => readingState?.current ?? null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const questionNavigationRef = useRef<HTMLElement>(null);
  const pendingQuestionPositionRef = useRef<string | null>(null);
  const pendingFinalAnswerQuestionPositionRef =
    useRef<PendingFinalAnswerQuestionPosition | null>(null);
  const pendingHistoryAnchorRef = useRef<{
    readonly firstTurnId: string | null;
    readonly scrollHeight: number;
    readonly scrollTop: number;
  } | null>(null);
  const historyLoadRef = useRef<Promise<boolean> | null>(null);
  const scrollModeRef = useRef<"follow" | "manual" | "activity">(
    initialReadingState?.following === false ? "manual" : "follow",
  );
  const { capture: captureActivity, animate: animateToggle, cancel: cancelAnchor } =
    useActivityAnchor(conversationViewportHeight);
  const userScrollTopRef = useRef<number | null>(null);
  const pendingPageScrollRef = useRef<{
    readonly direction: -1 | 1;
    readonly expiresAt: number;
    readonly targetTop: number;
  } | null>(null);
  const userActivityCollapsesRef = useRef(new Map<HTMLElement, {
    readonly cancel: () => void;
    readonly finish: () => void;
    readonly reclaim: () => void;
  }>());
  const scrollbarDragRef = useRef(false);
  const touchPositionRef = useRef<{ x: number; y: number } | null>(null);
  const observedThreadIdRef = useRef(restoredThread.metadata.id);
  const [showJumpToBottom, setJumpToBottomVisible] = useState(false);
  const jumpToBottomVisibleRef = useRef(false);
  const setShowJumpToBottom = useCallback((visible: boolean) => {
    // 已有更新排队时，同值 setState 仍可能追加提交；在派发前去重并保持布局回调稳定
    if (jumpToBottomVisibleRef.current === visible) {
      return;
    }
    jumpToBottomVisibleRef.current = visible;
    setJumpToBottomVisible(visible);
  }, []);
  const [hasUnreadContent, setHasUnreadContent] = useState(false);
  const latestReadingContentRef = useRef({
    latestTurn: restoredThread.turns.at(-1) ?? null,
    runningTurnId: null as string | null,
    hasUnreadContent,
  });
  const [scrollerHeight, setScrollerHeight] = useState(0);
  const [turnBatchToggle, setTurnBatchToggle] = useState<TurnBatchToggle | null>(null);
  const handleBatchToggleTurn = useCallback((turnId: string, expanded: boolean) => {
    setTurnBatchToggle((previous) => ({
      expanded,
      seq: (previous?.seq ?? 0) + 1,
      turnId,
    }));
  }, []);
  useLayoutEffect(() => {
    recordConversationFirstCommit(restoredThread.metadata);
  }, [restoredThread.metadata]);
  const itemCount = restoredThread.turns.reduce(
    (count, turn) => count + turn.items.length,
    0,
  );
  const supplements = useSyncExternalStore(
    workflow?.subscribe ?? noWorkflowSubscription,
    () => workflow?.read(restoredThread.metadata.id),
  );
  const rows = useMemo(
    () => conversationRows(
      restoredThread.turns,
      actionError !== null,
      onLoadTurnItemPage !== undefined,
      turnItemPages,
      supplements,
    ),
    [actionError, onLoadTurnItemPage, restoredThread.turns, turnItemPages, supplements],
  );
  const historyQuestions = useMemo(
    () => historyQuestionItems(rows),
    [rows],
  );
  const questionIndexByRow = useMemo(
    () => new Map(historyQuestions.map((question, index) => [question.rowIndex, index])),
    [historyQuestions],
  );
  const runningTurn =
    restoredThread.turns.findLast(({ status }) => status === "inProgress") ??
    null;
  const runningTurnId = runningTurn?.id ?? null;
  const observedRunningTurnRef = useRef({
    threadId: restoredThread.metadata.id,
    turnId: runningTurnId,
  });
  const runningFinalAnswer =
    runningTurn?.items.find(isVisibleFinalAnswer) ?? null;
  const runningQuestion =
    runningTurnId === null
      ? null
      : historyQuestions.findLast((question) => {
        const row = rows[question.rowIndex];
        return row?.type === "segment" && row.turn.id === runningTurnId;
      }) ?? null;
  const observedRunningFinalAnswerRef = useRef({
    itemId: runningFinalAnswer?.id ?? null,
    threadId: restoredThread.metadata.id,
  });
  const [runningTurnFloor, setRunningTurnFloor] =
    useState<RunningTurnFloor | null>(null);
  const runningTurnFloorVisible =
    runningTurnId !== null && runningTurnFloor?.turnId === runningTurnId;
  const previousQuestionCountRef = useRef(historyQuestions.length);

  const questionTop = useCallback(
    (question: HistoryQuestion): number | null => {
      const scroller = scrollerRef.current;
      if (scroller === null) {
        return null;
      }
      const questionIndex = historyQuestions.indexOf(question);
      const source = scroller.querySelector<HTMLElement>(
        `[data-question-index="${questionIndex}"] [data-user-message]`,
      );
      if (source !== null) {
        const sourceRect = source.getBoundingClientRect();
        if (sourceRect.height > 0) {
          const scrollerRect = scroller.getBoundingClientRect();
          return scroller.scrollTop + sourceRect.top - scrollerRect.top;
        }
      }
      const rowElement = scroller.querySelector<HTMLElement>(
        `[data-row-index="${question.rowIndex}"]`,
      );
      if (rowElement === null) {
        return null;
      }
      const rowPadding = rowElement.dataset.firstInTurn === "true"
        ? FIRST_TURN_ROW_PADDING
        : 0;
      return conversationListTop(scroller) + rowElement.offsetTop + rowPadding;
    },
    [historyQuestions],
  );

  const questionTargetTop = useCallback(
    (
      scroller: HTMLDivElement,
      question: HistoryQuestion,
    ): number | null => {
      const top = questionTop(question);
      return top === null
        ? null
        : Math.max(0, top - initialQuestionTop(scroller));
    },
    [questionTop],
  );

  const updateBottomState = useCallback(
    (scroller: HTMLDivElement, source: "user" | "scrollbar" | "layout" = "layout") => {
      const atBottom =
        scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <=
          BOTTOM_THRESHOLD;
      if (atBottom) {
        if (source === "user") {
          scrollModeRef.current = "follow";
          setHasUnreadContent(false);
        }
        setShowJumpToBottom(false);
      } else if (source === "user" || source === "scrollbar" || scrollModeRef.current !== "follow") {
        if (scrollModeRef.current === "follow") scrollModeRef.current = "manual";
        setShowJumpToBottom(true);
      }
      return atBottom;
    },
    [],
  );

  const handleUserScrollIntent = useCallback(
    (scroller: HTMLDivElement, direction: -1 | 1) => {
      cancelAnchor();
      const maximumScrollTop = Math.max(
        0,
        scroller.scrollHeight - scroller.clientHeight,
      );
      const canScroll = direction < 0
        ? scroller.scrollTop > BOTTOM_THRESHOLD
        : scroller.scrollTop < maximumScrollTop - BOTTOM_THRESHOLD;
      pendingQuestionPositionRef.current = null;
      pendingFinalAnswerQuestionPositionRef.current = null;
      userScrollTopRef.current = null;
      if (!canScroll) {
        if (direction > 0) {
          updateBottomState(scroller, "user");
        }
        return;
      }
      if (direction > 0) {
        userScrollTopRef.current = scroller.scrollTop;
      }
      if (scrollModeRef.current === "follow") scrollModeRef.current = "manual";
      setShowJumpToBottom(true);
    },
    [cancelAnchor, updateBottomState],
  );

  const scrollToBottom = useCallback((scroller: HTMLDivElement) => {
    cancelAnchor();
    pendingPageScrollRef.current = null;
    userScrollTopRef.current = null;
    pendingQuestionPositionRef.current = null;
    pendingFinalAnswerQuestionPositionRef.current = null;
    scroller.scrollTop = Math.max(
      0,
      scroller.scrollHeight - scroller.clientHeight,
    );
    scrollModeRef.current = "follow";
    setShowJumpToBottom(false);
    setHasUnreadContent(false);
  }, [cancelAnchor]);

  const pauseForDetails = useCallback(() => {
    cancelAnchor();
    pendingPageScrollRef.current = null;
    pendingQuestionPositionRef.current = null;
    pendingFinalAnswerQuestionPositionRef.current = null;
    userScrollTopRef.current = null;
    scrollModeRef.current = "activity";
  }, [cancelAnchor]);

  const prepareToggle = useCallback((header: HTMLElement, opening: boolean) => {
    pauseForDetails();
    const scroller = scrollerRef.current;
    if (scroller !== null) {
      captureActivity(scroller, header, opening, opening ? expandTransitionDuration() : collapseSizeDuration());
    }
  }, [captureActivity, pauseForDetails]);

  const finishUserActivityCollapse = useCallback((
    element: HTMLElement,
    scope: "self" | "subtree",
  ) => {
    for (const [target, collapse] of userActivityCollapsesRef.current) {
      if (element === target || (scope === "subtree" && element.contains(target))) {
        collapse.finish();
      }
    }
  }, []);

  // 只依赖留白所属的回合和用途，逐帧回收高度时无需通知其余工作流
  const floorKind = runningTurnFloorVisible ? runningTurnFloor.kind : null;
  const startUserActivityCollapse = useCallback((element: HTMLElement) => {
    const scroller = scrollerRef.current;
    if (scroller === null || floorKind === null) return;
    const collapses = userActivityCollapsesRef.current;
    // 父级接管前先结算子项已减少的高度，保留观察以支持父级反向展开
    for (const [target, collapse] of collapses) {
      if (element.contains(target)) {
        collapse.reclaim();
      }
    }
    let smallestHeight = element.getBoundingClientRect().height;
    let observing = true;
    const reclaimFloor = () => {
      if (!observing || !element.isConnected) {
        return;
      }
      // 父级观察覆盖子项的尺寸变化；同步子项基线，避免恢复观察后重复回收
      for (const [target, collapse] of collapses) {
        if (target !== element && element.contains(target)) {
          collapse.reclaim();
        }
      }
      const height = element.getBoundingClientRect().height;
      // 活动更新可能让收起中的高度回弹，仅回收新减少的部分
      const reduction = smallestHeight - height;
      if (reduction <= 0) {
        return;
      }
      smallestHeight = height;
      for (const target of collapses.keys()) {
        if (target !== element && target.contains(element)) {
          return;
        }
      }
      const contentHeight = contentRef.current?.getBoundingClientRect().height;
      setRunningTurnFloor((current) => {
        if (
          current === null ||
          current.turnId !== runningTurnId ||
          current.kind !== floorKind ||
          contentHeight === undefined
        ) {
          return current;
        }
        return {
          ...current,
          contentHeight,
          floorHeight: Math.max(
            conversationViewportHeight(scroller),
            current.floorHeight - reduction,
          ),
        };
      });
    };
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(reclaimFloor);
    const cancel = () => {
      if (!observing) {
        return;
      }
      observer?.disconnect();
      observing = false;
      collapses.delete(element);
    };
    const finish = () => {
      if (!observing) {
        return;
      }
      observer?.disconnect();
      reclaimFloor();
      observing = false;
      updateBottomState(scroller);
      collapses.delete(element);
    };
    collapses.set(element, { cancel, finish, reclaim: reclaimFloor });
    observer?.observe(element);
  }, [floorKind, runningTurnId, updateBottomState]);

  const isReadingActivity = useCallback(
    () => scrollModeRef.current === "activity",
    [],
  );

  const activityTransition = useMemo(() => ({
    prepareToggle,
    animateToggle,
    pauseForDetails,
    isReadingActivity,
    startCollapse: startUserActivityCollapse,
    finishCollapse: finishUserActivityCollapse,
  }), [
    prepareToggle,
    animateToggle,
    pauseForDetails,
    isReadingActivity,
    startUserActivityCollapse,
    finishUserActivityCollapse,
  ]);

  const positionPendingFinalAnswerQuestion = useCallback(
    (scroller: HTMLDivElement) => {
      const pending = pendingFinalAnswerQuestionPositionRef.current;
      if (pending === null) {
        return false;
      }
      if (
        !runningTurnFloorVisible ||
        runningTurnFloor?.kind !== "finalQuestion" ||
        runningTurnFloor.turnId !== pending.turnId
      ) {
        return true;
      }
      const question = historyQuestions.find(
        ({ itemId }) => itemId === pending.questionItemId,
      );
      if (question === undefined) {
        pendingFinalAnswerQuestionPositionRef.current = null;
        return false;
      }
      const content = contentRef.current;
      if (content === null) {
        return true;
      }
      const targetTop = questionTargetTop(scroller, question);
      if (targetTop === null) {
        return true;
      }
      const contentRect = content.getBoundingClientRect();
      const viewportHeight = conversationViewportHeight(scroller);
      const floorHeight = targetTop + viewportHeight;
      if (
        Math.abs(runningTurnFloor.floorHeight - floorHeight) >
          BOTTOM_THRESHOLD ||
        Math.abs(
          runningTurnFloor.viewportHeight - viewportHeight,
        ) > BOTTOM_THRESHOLD ||
        Math.abs(
          runningTurnFloor.contentHeight -
            contentRect.height,
        ) > BOTTOM_THRESHOLD
      ) {
        setRunningTurnFloor({
          ...runningTurnFloor,
          contentHeight: contentRect.height,
          floorHeight,
          viewportHeight,
        });
        return true;
      }
      userScrollTopRef.current = null;
      scroller.scrollTop = targetTop;
      setShowJumpToBottom(false);
      if (userActivityCollapsesRef.current.size === 0) {
        pendingFinalAnswerQuestionPositionRef.current = null;
        updateBottomState(scroller);
      }
      return true;
    },
    [
      historyQuestions,
      questionTargetTop,
      runningTurnFloor,
      runningTurnFloorVisible,
      updateBottomState,
    ],
  );

  const requestOlderTurns = useCallback(() => {
    const scroller = scrollerRef.current;
    if (
      scroller === null ||
      onLoadOlderTurns === undefined ||
      !hasOlderTurns ||
      loadingOlderTurns ||
      historyLoadRef.current !== null
    ) {
      return;
    }
    pendingHistoryAnchorRef.current = {
      firstTurnId: restoredThread.turns[0]?.id ?? null,
      scrollHeight: scroller.scrollHeight,
      scrollTop: scroller.scrollTop,
    };
    if (scrollModeRef.current === "follow") scrollModeRef.current = "manual";
    userScrollTopRef.current = null;
    setShowJumpToBottom(true);
    const request = onLoadOlderTurns();
    historyLoadRef.current = request;
    void request.then(
      (loaded) => {
        if (!loaded) {
          pendingHistoryAnchorRef.current = null;
        }
      },
      () => {
        pendingHistoryAnchorRef.current = null;
      },
    ).finally(() => {
      if (historyLoadRef.current === request) {
        historyLoadRef.current = null;
      }
    });
  }, [
    hasOlderTurns,
    loadingOlderTurns,
    onLoadOlderTurns,
    restoredThread.turns,
  ]);

  const followContent = useCallback(
    (scroller: HTMLDivElement) => {
      if (positionPendingFinalAnswerQuestion(scroller)) {
        return;
      }
      if (pendingQuestionPositionRef.current !== null) {
        return;
      }
      if (runningTurnId === null) {
        if (scrollModeRef.current === "follow") scrollToBottom(scroller);
        else updateBottomState(scroller);
        return;
      }
      const content = contentRef.current;
      if (content === null) {
        return;
      }
      const contentRect = content.getBoundingClientRect();
      const scrollerRect = scroller.getBoundingClientRect();
      const naturalBottom =
        scroller.scrollTop + contentRect.bottom - scrollerRect.top;
      const activeFloor = runningTurnFloorVisible
        ? runningTurnFloor
        : null;
      const viewportHeight = conversationViewportHeight(scroller);
      if (
        activeFloor !== null &&
        Math.abs(activeFloor.viewportHeight - viewportHeight) >
          BOTTOM_THRESHOLD
      ) {
        const viewportDelta =
          viewportHeight - activeFloor.viewportHeight;
        const floorHeight = Math.max(
          0,
          activeFloor.floorHeight + viewportDelta * (
            activeFloor.kind === "page"
              ? RUNNING_TURN_RESERVE_RATIO
              : 1
          ),
        );
        setRunningTurnFloor({
          ...activeFloor,
          floorHeight,
          viewportHeight,
        });
        return;
      }
      if (scrollModeRef.current !== "follow") {
        updateBottomState(scroller);
        return;
      }
      const contentBottom = contentRect.bottom;
      const viewportBottom = conversationViewportBottom(scroller);
      if (contentBottom < viewportBottom - BOTTOM_THRESHOLD) {
        return;
      }
      const floorHeight =
        naturalBottom +
        viewportHeight * RUNNING_TURN_RESERVE_RATIO;
      if (
        activeFloor !== null &&
        activeFloor.kind !== "page" &&
        Math.abs(activeFloor.contentHeight - contentRect.height) <=
          BOTTOM_THRESHOLD
      ) {
        return;
      }
      if (
        activeFloor === null ||
        activeFloor.kind !== "page" ||
        Math.abs(activeFloor.contentHeight - contentRect.height) >
          BOTTOM_THRESHOLD ||
        Math.abs(activeFloor.floorHeight - floorHeight) > BOTTOM_THRESHOLD
      ) {
        setRunningTurnFloor({
          contentHeight: contentRect.height,
          floorHeight,
          kind: "page",
          turnId: runningTurnId,
          viewportHeight,
        });
        return;
      }
      scrollToBottom(scroller);
    },
    [
      runningTurnId,
      runningTurnFloor,
      runningTurnFloorVisible,
      positionPendingFinalAnswerQuestion,
      scrollToBottom,
      updateBottomState,
    ],
  );

  useLayoutEffect(() => {
    const currentThreadId = restoredThread.metadata.id;
    if (observedThreadIdRef.current !== currentThreadId) {
      observedThreadIdRef.current = currentThreadId;
      previousQuestionCountRef.current = historyQuestions.length;
      return;
    }
    const previousQuestionCount = previousQuestionCountRef.current;
    previousQuestionCountRef.current = historyQuestions.length;
    if (pendingHistoryAnchorRef.current !== null) {
      return;
    }
    if (historyQuestions.length <= previousQuestionCount) {
      return;
    }
    cancelAnchor();
    userScrollTopRef.current = null;
    pendingFinalAnswerQuestionPositionRef.current = null;
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    const latestQuestion = historyQuestions.at(-1);
    const latestQuestionRow = latestQuestion === undefined
      ? undefined
      : rows[latestQuestion.rowIndex];
    if (
      scroller === null ||
      content === null ||
      latestQuestion === undefined ||
      runningTurnId === null ||
      latestQuestionRow?.type !== "segment" ||
      latestQuestionRow.turn.id !== runningTurnId
    ) {
      if (scroller !== null) {
        scrollToBottom(scroller);
      }
      return;
    }
    const contentRect = content.getBoundingClientRect();
    const scrollerRect = scroller.getBoundingClientRect();
    const naturalBottom =
      scroller.scrollTop + contentRect.bottom - scrollerRect.top;
    pendingQuestionPositionRef.current = latestQuestion.itemId;
    scrollModeRef.current = "follow";
    setShowJumpToBottom(false);
    const viewportHeight = conversationViewportHeight(scroller);
    setRunningTurnFloor({
      contentHeight: contentRect.height,
      floorHeight: naturalBottom + viewportHeight,
      kind: "question",
      turnId: runningTurnId,
      viewportHeight,
    });
  }, [
    cancelAnchor,
    historyQuestions,
    restoredThread.metadata.id,
    rows,
    runningTurnId,
    scrollToBottom,
  ]);

  useLayoutEffect(() => {
    const anchor = pendingHistoryAnchorRef.current;
    const scroller = scrollerRef.current;
    if (
      anchor === null ||
      scroller === null ||
      (restoredThread.turns[0]?.id ?? null) === anchor.firstTurnId
    ) {
      return;
    }
    userScrollTopRef.current = null;
    scroller.scrollTop =
      anchor.scrollTop + scroller.scrollHeight - anchor.scrollHeight;
    pendingHistoryAnchorRef.current = null;
    updateBottomState(scroller);
  }, [restoredThread.turns, updateBottomState]);

  useLayoutEffect(() => {
    const pendingQuestionId = pendingQuestionPositionRef.current;
    const scroller = scrollerRef.current;
    if (
      pendingQuestionId === null ||
      scroller === null ||
      !runningTurnFloorVisible ||
      runningTurnFloor?.kind !== "question"
    ) {
      return;
    }
    const question = historyQuestions.find(
      ({ itemId }) => itemId === pendingQuestionId,
    );
    if (question === undefined) {
      pendingQuestionPositionRef.current = null;
      return;
    }
    const targetTop = questionTargetTop(scroller, question);
    if (targetTop === null) {
      return;
    }
    const viewportHeight = conversationViewportHeight(scroller);
    const floorHeight = targetTop + viewportHeight;
    if (
      Math.abs(runningTurnFloor.floorHeight - floorHeight) > BOTTOM_THRESHOLD ||
      Math.abs(runningTurnFloor.viewportHeight - viewportHeight) >
        BOTTOM_THRESHOLD
    ) {
      setRunningTurnFloor({
        ...runningTurnFloor,
        floorHeight,
        viewportHeight,
      });
      return;
    }
    userScrollTopRef.current = null;
    scroller.scrollTop = targetTop;
    pendingQuestionPositionRef.current = null;
  }, [
    historyQuestions,
    questionTargetTop,
    runningTurnFloor,
    runningTurnFloorVisible,
    scrollerHeight,
  ]);

  useLayoutEffect(() => {
    const current = {
      itemId: runningFinalAnswer?.id ?? null,
      threadId: restoredThread.metadata.id,
    };
    const observed = observedRunningFinalAnswerRef.current;
    observedRunningFinalAnswerRef.current = current;
    if (
      observed.threadId !== current.threadId ||
      current.itemId === null ||
      observed.itemId === current.itemId ||
      runningTurnId === null ||
      runningQuestion === null ||
      scrollModeRef.current === "activity"
    ) {
      return;
    }
    const scroller = scrollerRef.current;
    const wasFollowing = scrollModeRef.current === "follow";
    userScrollTopRef.current = null;
    scrollModeRef.current = "manual";
    const content = contentRef.current;
    const finalAnswer = scroller === null
      ? null
      : conversationItemElement(scroller, current.itemId);
    if (
      scroller === null ||
      content === null ||
      finalAnswer === null ||
      (
        !wasFollowing &&
        !turnActivityHeaderIsAboveViewport(scroller, runningTurnId)
      )
    ) {
      return;
    }
    const targetTop = questionTargetTop(scroller, runningQuestion);
    if (targetTop === null) {
      return;
    }
    cancelAnchor();
    for (const collapse of userActivityCollapsesRef.current.values()) {
      collapse.cancel();
    }
    pendingQuestionPositionRef.current = null;
    pendingFinalAnswerQuestionPositionRef.current = {
      questionItemId: runningQuestion.itemId,
      turnId: runningTurnId,
    };
    setShowJumpToBottom(false);
    const viewportHeight = conversationViewportHeight(scroller);
    setRunningTurnFloor({
      contentHeight: content.getBoundingClientRect().height,
      floorHeight: targetTop + viewportHeight,
      kind: "finalQuestion",
      turnId: runningTurnId,
      viewportHeight,
    });
  }, [
    cancelAnchor,
    restoredThread.metadata.id,
    runningFinalAnswer?.id,
    runningQuestion,
    runningTurnId,
    questionTargetTop,
  ]);

  useLayoutEffect(() => {
    const observed = observedRunningTurnRef.current;
    observedRunningTurnRef.current = {
      threadId: restoredThread.metadata.id,
      turnId: runningTurnId,
    };
    if (
      observed.threadId !== restoredThread.metadata.id ||
      observed.turnId === null ||
      runningTurnId !== null ||
      scrollModeRef.current === "activity"
    ) {
      return;
    }
    const finishedTurn = restoredThread.turns.find(
      (turn) => turn.id === observed.turnId,
    );
    if (finishedTurn?.status !== "completed") {
      return;
    }
    const question = historyQuestions.findLast((question) => {
      const row = rows[question.rowIndex];
      return row?.type === "segment" && row.turn.id === finishedTurn.id;
    });
    const scroller = scrollerRef.current;
    if (question === undefined || scroller === null) {
      return;
    }
    const targetTop = questionTargetTop(scroller, question);
    if (targetTop === null) {
      return;
    }
    pendingQuestionPositionRef.current = null;
    pendingFinalAnswerQuestionPositionRef.current = null;
    userScrollTopRef.current = null;
    cancelAnchor();
    scrollModeRef.current = "manual";
    scroller.scrollTop = targetTop;
    updateBottomState(scroller);
  }, [
    cancelAnchor,
    historyQuestions,
    questionTargetTop,
    restoredThread.metadata.id,
    restoredThread.turns,
    rows,
    runningTurnId,
    updateBottomState,
  ]);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller === null) {
      return;
    }
    const updateLayout = () => {
      const viewportHeight = conversationViewportHeight(scroller);
      setScrollerHeight((current) =>
        current === viewportHeight ? current : viewportHeight
      );
    };
    updateLayout();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(updateLayout);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  const onContentResize = useEffectEvent(() => {
    const scroller = scrollerRef.current;
    if (scroller !== null) followContent(scroller);
  });
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (content === null || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(onContentResize);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller === null) {
      return;
    }
    followContent(scroller);
  }, [
    followContent,
    itemCount,
    restoredThread.turns,
    runningTurnFloorVisible,
    scrollerHeight,
  ]);

  // 仅在视图激活时恢复；同一标签的数据更新由跟随逻辑处理
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    for (const collapse of userActivityCollapsesRef.current.values()) {
      collapse.finish();
    }
    pendingQuestionPositionRef.current = null;
    pendingFinalAnswerQuestionPositionRef.current = null;
    pendingPageScrollRef.current = null;
    setRunningTurnFloor(null);
    userScrollTopRef.current = null;
    cancelAnchor();
    scrollModeRef.current = "follow";
    setShowJumpToBottom(false);
    if (scroller === null) {
      return;
    }
    const saved = initialReadingState;
    if (saved !== null && !saved.following) {
      scrollModeRef.current = "manual";
      if (restoreReadingAnchor(scroller, saved.anchor)) {
        setHasUnreadContent(saved.hasUnreadContent || hasNewConversationContent(
          saved.latestTurn,
          restoredThread.turns.at(-1) ?? null,
        ));
        updateBottomState(scroller);
        return;
      }
    }
    const finishedTurn = saved?.following && saved.runningTurnId !== null
      ? restoredThread.turns.find((turn) => turn.id === saved.runningTurnId)
      : undefined;
    if (runningTurnId === null && finishedTurn?.status === "completed") {
      const question = historyQuestions.findLast((question) => {
        const row = rows[question.rowIndex];
        return row?.type === "segment" && row.turn.id === finishedTurn.id;
      });
      const top = question === undefined ? null : questionTargetTop(scroller, question);
      if (top !== null) {
        scrollModeRef.current = "manual";
        scroller.scrollTop = top;
        updateBottomState(scroller);
        return;
      }
    }
    scrollToBottom(scroller);
    const frame = window.requestAnimationFrame(() => {
      if (scrollModeRef.current === "follow") {
        scrollToBottom(scroller);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [cancelAnchor, restoredThread.metadata.id, initialReadingState, scrollToBottom]);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    const navigation = questionNavigationRef.current;
    if (scroller === null || content === null || navigation === null) {
      return;
    }
    const questionRows = historyQuestions.map(({ rowIndex }) => content.children[rowIndex]!);
    const markers = navigation.querySelectorAll<HTMLButtonElement>("button");
    let current = -1;
    let position: number | null = null;
    const updateCurrentQuestion = () => {
      const viewportTop = scroller.getBoundingClientRect().top;
      const index = currentQuestionIndex(questionRows, content, viewportTop);
      let nextPosition: number | null = null;
      if (index >= 0) {
        const top = questionRows[index]!.getBoundingClientRect().top;
        const next = questionRows[index + 1];
        const bottom = next === undefined
          ? content.getBoundingClientRect().bottom
          : next.getBoundingClientRect().top;
        const progress = bottom > top ? Math.max(0, Math.min(1, (viewportTop - top) / (bottom - top))) : 0;
        // 在当前标记的前后半格内连续移动，保证当前问题始终对应最长条
        nextPosition = index - 0.5 + progress;
      }
      if (index === current && position === nextPosition) return;
      if (index !== current) {
        markers[current]?.removeAttribute("aria-current");
        markers[index]?.setAttribute("aria-current", "location");
        current = index;
      }
      updateQuestionWave(markers, position, nextPosition);
      position = nextPosition;
    };
    updateCurrentQuestion();
    scroller.addEventListener("scroll", updateCurrentQuestion);
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(updateCurrentQuestion);
    observer?.observe(scroller);
    observer?.observe(content);
    return () => {
      scroller.removeEventListener("scroll", updateCurrentQuestion);
      observer?.disconnect();
      markers[current]?.removeAttribute("aria-current");
      updateQuestionWave(markers, position, null);
    };
  }, [historyQuestions]);

  useLayoutEffect(() => {
    latestReadingContentRef.current = {
      latestTurn: restoredThread.turns.at(-1) ?? null,
      runningTurnId,
      hasUnreadContent,
    };
  });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    return () => {
      if (readingState === undefined || scroller === null) return;
      // layout cleanup 在节点移除前读取几何位置；普通 effect cleanup 已经太晚
      readingState.current = {
        ...latestReadingContentRef.current,
        anchor: captureReadingAnchor(scroller),
        following: scrollModeRef.current === "follow",
      };
    };
  }, [readingState]);

  useEffect(() => {
    const finishScrollbarDrag = () => {
      scrollbarDragRef.current = false;
    };
    window.addEventListener("pointerup", finishScrollbarDrag);
    window.addEventListener("pointercancel", finishScrollbarDrag);
    return () => {
      window.removeEventListener("pointerup", finishScrollbarDrag);
      window.removeEventListener("pointercancel", finishScrollbarDrag);
    };
  }, []);

  useEffect(() => {
    if (commandLocationRequest === null) {
      return;
    }
    const scroller = scrollerRef.current;
    if (scroller === null) {
      return;
    }
    let timer: number | null = null;
    let fallbackTimer: number | null = null;
    const locate = () => {
      const command = Array.from(
        scroller.querySelectorAll<HTMLElement>("[data-command-item-id]"),
      ).find(
        (element) =>
          element.dataset.commandItemId === commandLocationRequest.itemId,
      );
      if (command === undefined) {
        return false;
      }
      const scrollerRect = scroller.getBoundingClientRect();
      const commandRect = command.getBoundingClientRect();
      cancelAnchor();
      userScrollTopRef.current = null;
      pendingFinalAnswerQuestionPositionRef.current = null;
      scroller.scrollTop = Math.max(
        0,
        scroller.scrollTop +
          commandRect.top -
          scrollerRect.top -
          Math.max(24, (conversationViewportHeight(scroller) - commandRect.height) / 2),
      );
      updateBottomState(scroller, "user");
      command.querySelector<HTMLElement>("button, [tabindex]")?.focus({
        preventScroll: true,
      });
      return true;
    };
    const frame = window.requestAnimationFrame(() => {
      if (!locate()) {
        timer = window.setTimeout(() => {
          if (!locate()) {
            fallbackTimer = window.setTimeout(locate, PANEL_TRANSITION_MS + 40);
          }
        }, PANEL_TRANSITION_MS + 40);
      }
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
      }
    };
  }, [cancelAnchor, commandLocationRequest, updateBottomState]);

  useEffect(() => {
    if (questionLocationRequest === null) return;
    const frame = window.requestAnimationFrame(() => {
      const scroller = scrollerRef.current;
      if (scroller === null) return;
      const question = Array.from(
        scroller.querySelectorAll<HTMLElement>("[data-item-id]"),
      ).find((element) => element.dataset.itemId === questionLocationRequest.itemId);
      if (question === undefined) return;
      cancelAnchor();
      userScrollTopRef.current = null;
      pendingQuestionPositionRef.current = null;
      pendingFinalAnswerQuestionPositionRef.current = null;
      scroller.scrollTop = Math.max(
        0,
        scroller.scrollTop + question.getBoundingClientRect().top
          - scroller.getBoundingClientRect().top - 24,
      );
      updateBottomState(scroller, "user");
      question.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [cancelAnchor, questionLocationRequest, updateBottomState]);

  const selectQuestion = useCallback((question: HistoryQuestion) => {
    const scroller = scrollerRef.current;
    const top = questionTop(question);
    if (scroller === null || top === null) return;
    cancelAnchor();
    pendingPageScrollRef.current = null;
    userScrollTopRef.current = null;
    pendingFinalAnswerQuestionPositionRef.current = null;
    scroller.scrollTop = top;
    updateBottomState(scroller, "user");
  }, [cancelAnchor, questionTop, updateBottomState]);

  const pageScroll = useCallback((
    direction: -1 | 1,
    { repeat }: { readonly repeat: boolean },
  ) => {
    const scroller = scrollerRef.current;
    if (scroller === null) {
      return false;
    }
    const maximumScrollTop = Math.max(
      0,
      scroller.scrollHeight - scroller.clientHeight,
    );
    handleUserScrollIntent(scroller, direction);
    const viewportHeight = conversationViewportHeight(scroller);
    const step = Math.max(1, Math.round(viewportHeight * PAGE_SCROLL_STEP_RATIO));
    const pending = pendingPageScrollRef.current;
    const now = performance.now();
    const baseTop =
      pending !== null &&
      pending.direction === direction &&
      now < pending.expiresAt &&
      Math.abs(scroller.scrollTop - pending.targetTop) > BOTTOM_THRESHOLD
        ? pending.targetTop
        : scroller.scrollTop;
    const nextTop = Math.max(
      0,
      Math.min(maximumScrollTop, baseTop + direction * step),
    );
    if (Math.abs(nextTop - scroller.scrollTop) <= BOTTOM_THRESHOLD) {
      pendingPageScrollRef.current = null;
      if (direction > 0) {
        updateBottomState(scroller, "user");
      } else if (
        maximumScrollTop > BOTTOM_THRESHOLD &&
        scroller.scrollTop <= HISTORY_LOAD_THRESHOLD &&
        olderTurnsError === null
      ) {
        requestOlderTurns();
      }
      return true;
    }
    if (!repeat && !isReducedMotion() && typeof scroller.scrollTo === "function") {
      pendingPageScrollRef.current = {
        direction,
        expiresAt: now + PAGE_SCROLL_COALESCE_MS,
        targetTop: nextTop,
      };
      scroller.scrollTo({ top: nextTop, behavior: "smooth" });
    } else {
      pendingPageScrollRef.current = null;
      scroller.scrollTop = nextTop;
      const atBottom = updateBottomState(scroller, "user");
      if (atBottom) {
        userScrollTopRef.current = null;
      } else if (
        scroller.scrollTop <= HISTORY_LOAD_THRESHOLD &&
        olderTurnsError === null
      ) {
        requestOlderTurns();
      }
    }
    return true;
  }, [handleUserScrollIntent, olderTurnsError, requestOlderTurns, updateBottomState]);

  useRegisterConversationPageScroll(pageScroll);

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const scroller = event.currentTarget;
    if (
      pendingPageScrollRef.current !== null &&
      Math.abs(scroller.scrollTop - pendingPageScrollRef.current.targetTop) <= BOTTOM_THRESHOLD
    ) {
      pendingPageScrollRef.current = null;
    }
    const previousTop = userScrollTopRef.current;
    // 原生滚动锚定已关闭；布局夹紧只会向上修正，不能当作用户向下触底
    const userScrolledDown = previousTop !== null && scroller.scrollTop > previousTop;
    const atBottom = updateBottomState(
      scroller,
      userScrolledDown ? "user" : scrollbarDragRef.current ? "scrollbar" : "layout",
    );
    if (scrollbarDragRef.current) {
      userScrollTopRef.current = scroller.scrollTop;
    } else if (previousTop !== null) {
      userScrollTopRef.current = atBottom || scroller.scrollTop < previousTop
        ? null
        : scroller.scrollTop;
    }
    if (
      !atBottom &&
      scroller.scrollTop <= HISTORY_LOAD_THRESHOLD &&
      olderTurnsError === null
    ) {
      requestOlderTurns();
    }
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (event.deltaY === 0) {
      return;
    }
    pendingPageScrollRef.current = null;
    handleUserScrollIntent(
      event.currentTarget,
      event.deltaY < 0 ? -1 : 1,
    );
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.metaKey ||
      (event.ctrlKey && (event.key === "PageUp" || event.key === "PageDown"))
    ) {
      return;
    }
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.matches("input, textarea, select"))
    ) {
      return;
    }
    const direction =
      event.key === "ArrowUp" ||
        event.key === "PageUp" ||
        event.key === "Home" ||
        (event.key === " " && event.shiftKey)
        ? -1
        : event.key === "ArrowDown" ||
            event.key === "PageDown" ||
            event.key === "End" ||
            (event.key === " " && event.target === event.currentTarget)
          ? 1
          : null;
    if (direction !== null) {
      pendingPageScrollRef.current = null;
      handleUserScrollIntent(event.currentTarget, direction);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (
      event.pointerType !== "mouse" ||
      event.target !== event.currentTarget
    ) {
      return;
    }
    const scroller = event.currentTarget;
    const rect = scroller.getBoundingClientRect();
    const scrollbarWidth = scroller.offsetWidth - scroller.clientWidth;
    scrollbarDragRef.current =
      scrollbarWidth > 0 &&
      event.clientX >= rect.right - scrollbarWidth;
    if (scrollbarDragRef.current) {
      cancelAnchor();
      pendingPageScrollRef.current = null;
      pendingFinalAnswerQuestionPositionRef.current = null;
      userScrollTopRef.current = scroller.scrollTop;
    }
  };

  const handleTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    pendingPageScrollRef.current = null;
    const touch = event.touches.item(0);
    touchPositionRef.current = touch === null
      ? null
      : { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchMove = (event: ReactTouchEvent<HTMLDivElement>) => {
    const previous = touchPositionRef.current;
    const touch = event.touches.item(0);
    if (previous === null || touch === null) {
      return;
    }
    const deltaX = previous.x - touch.clientX;
    const deltaY = previous.y - touch.clientY;
    touchPositionRef.current = { x: touch.clientX, y: touch.clientY };
    if (Math.abs(deltaY) > Math.abs(deltaX) && deltaY !== 0) {
      handleUserScrollIntent(
        event.currentTarget,
        deltaY < 0 ? -1 : 1,
      );
    }
  };

  const handleTouchEnd = () => {
    touchPositionRef.current = null;
  };

  return (
    <section className={styles.conversation}>
      <ReadingPositionSnapshot
        layoutKey={layoutKey}
        capture={() => {
          const scroller = scrollerRef.current;
          return scroller === null || scrollModeRef.current === "follow"
            ? null
            : captureReadingAnchor(scroller);
        }}
        restore={(anchor) => {
          const scroller = scrollerRef.current;
          if (scroller === null) return;
          cancelAnchor();
          userScrollTopRef.current = null;
          restoreReadingAnchor(scroller, anchor);
          updateBottomState(scroller);
        }}
      />
      <div
        aria-label="会话消息"
        className={styles.scroller}
        data-conversation-scroller
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onScroll={handleScroll}
        onTouchCancel={handleTouchEnd}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchMove}
        onTouchStart={handleTouchStart}
        onWheel={handleWheel}
        ref={scrollerRef}
        role="region"
        tabIndex={0}
      >
        <div
          className={`${styles.messageColumn}${
            historyQuestions.length >= 4
              ? ` ${styles.messageColumnWithQuestionNavigation}`
              : ""
          }`}
          data-running-turn-floor={runningTurnFloorVisible}
          style={
            runningTurnFloorVisible && runningTurnFloor !== null
              ? { minHeight: runningTurnFloor.floorHeight }
              : undefined
          }
        >
          {hasOlderTurns || loadingOlderTurns || olderTurnsError !== null ? (
            <div className={styles.historyLoader}>
              {loadingOlderTurns ? (
                <span aria-live="polite" role="status">
                  正在加载更早内容
                </span>
              ) : (
                <button onClick={requestOlderTurns} type="button">
                  {olderTurnsError === null
                    ? "加载更早内容"
                    : "重试加载更早内容"}
                </button>
              )}
              {olderTurnsError === null ? null : (
                <span
                  className={styles.historyLoadError}
                  role="alert"
                >
                  {olderTurnsError}
                </span>
              )}
            </div>
          ) : null}
          <div
            aria-label="会话内容列表"
            className={styles.conversationList}
            data-conversation-list
            ref={contentRef}
            role="list"
          >
            <ActivityTransitionContext value={activityTransition}>
              {rows.map((row, rowIndex) => (
                <div
                  className={styles.conversationRow}
                  data-first-in-turn={
                    (row.type === "segment" || row.type === "workGroup") && row.firstInTurn
                  }
                  data-row-index={rowIndex}
                  data-row-key={row.key}
                  data-row-type={row.type}
                  data-status={
                    row.type === "segment" || row.type === "workGroup"
                      ? row.turn.status
                      : row.type === "turnWorkSummary"
                        ? row.status
                        : undefined
                  }
                  data-question-index={questionIndexByRow.get(rowIndex)}
                  data-turn-id={
                    row.type === "segment" || row.type === "workGroup"
                      ? row.turn.id
                      : row.type === "turnWorkSummary"
                        ? row.turnId
                        : undefined
                  }
                  data-reading-item-id={
                    row.type === "segment"
                      ? row.segment.item.id
                      : row.type === "workGroup"
                        ? row.readingItemId
                        : undefined
                  }
                  key={row.key}
                  role="listitem"
                >
                  <ConversationRowView
                    asyncQuestionReplyDisabled={asyncQuestionReplyDisabled}
                    {...(onReplyToAsyncQuestion === undefined ? {} : { onReplyToAsyncQuestion })}
                    actionError={actionError}
                    blobUrlFactory={blobUrlFactory}
                    clock={workflow?.clock ?? null}
                    commandLocationRequest={commandLocationRequest}
                    {...(onLoadTurnItemPage === undefined
                      ? {}
                      : { onLoadTurnItemPage })}
                    {...(onForkTurn === undefined ? {} : { onForkTurn })}
                    {...(onOpenLink === undefined ? {} : { onOpenLink })}
                    {...(onOpenDiff === undefined ? {} : { onOpenDiff })}
                    {...(onOpenImage === undefined ? {} : { onOpenImage })}
                    {...(onOpenTextPreview === undefined
                      ? {}
                      : { onOpenTextPreview })}
                    {...(onRunShellCommand === undefined
                      ? {}
                      : { onRunShellCommand })}
                    {...(readThreadImage === undefined
                      ? {}
                      : { readThreadImage })}
                    onBatchToggleTurn={handleBatchToggleTurn}
                    row={row}
                    shellCommandDisabled={shellCommandDisabled}
                    threadId={restoredThread.metadata.id}
                    turnBatchToggle={turnBatchToggle}
                    {...(
                      (row.type !== "segment" && row.type !== "workGroup") ||
                      !turnItemPages.has(row.turn.id)
                        ? {}
                        : {
                            turnItemPage:
                              turnItemPages.get(row.turn.id)!,
                          }
                    )}
                  />
                </div>
              ))}
            </ActivityTransitionContext>
          </div>
        </div>
      </div>
      {historyQuestions.length >= 4 ? (
        <HistoryQuestionNavigation
          navigationRef={questionNavigationRef}
          onSelect={selectQuestion}
          questions={historyQuestions}
        />
      ) : null}
      {showJumpToBottom ? (
        <button
          className={`${styles.jumpToBottom}${hasUnreadContent ? ` ${styles.jumpToNewContent}` : ""}`}
          onClick={() => {
            const scroller = scrollerRef.current;
            if (scroller !== null) {
              scrollToBottom(scroller);
            }
          }}
          type="button"
          aria-label={hasUnreadContent ? "有新内容，回到底部" : "回到底部"}
          title={hasUnreadContent ? "有新内容，回到底部" : "回到底部"}
        >
          {hasUnreadContent ? <span>有新内容</span> : null}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <polyline points="19 12 12 19 5 12" />
          </svg>
        </button>
      ) : null}
    </section>
  );
}

interface ReadingPositionSnapshotProps {
  readonly layoutKey: unknown;
  readonly capture: () => ReturnType<typeof captureReadingAnchor>;
  readonly restore: (anchor: NonNullable<ReturnType<typeof captureReadingAnchor>>) => void;
}

// snapshot 生命周期在所有 DOM 修改前执行；layout effect cleanup 无法保证父布局尚未改变
class ReadingPositionSnapshot extends Component<
  ReadingPositionSnapshotProps,
  Record<string, never>,
  ReturnType<typeof captureReadingAnchor>
> {
  getSnapshotBeforeUpdate(previous: ReadingPositionSnapshotProps) {
    return Object.is(previous.layoutKey, this.props.layoutKey)
      ? null
      : previous.capture();
  }

  componentDidUpdate(
    _previous: ReadingPositionSnapshotProps,
    _state: Record<string, never>,
    anchor: ReturnType<typeof captureReadingAnchor>,
  ) {
    if (anchor !== null) this.props.restore(anchor);
  }

  render() {
    return null;
  }
}

const ConversationRowView = memo(function ConversationRowView({
  onReplyToAsyncQuestion,
  asyncQuestionReplyDisabled,
  actionError,
  blobUrlFactory,
  clock,
  commandLocationRequest,
  onBatchToggleTurn,
  onLoadTurnItemPage,
  onForkTurn,
  onOpenLink,
  onOpenDiff,
  onOpenImage,
  onOpenTextPreview,
  onRunShellCommand,
  readThreadImage,
  row,
  shellCommandDisabled,
  threadId,
  turnBatchToggle,
  turnItemPage,
}: {
  readonly onReplyToAsyncQuestion?: (text: string) => Promise<boolean>;
  readonly asyncQuestionReplyDisabled: boolean;
  readonly actionError: string | null;
  readonly blobUrlFactory: BlobUrlFactory;
  readonly clock: ServerClock | null;
  readonly commandLocationRequest: ItemLocationRequest | null;
  readonly onBatchToggleTurn: (turnId: string, expanded: boolean) => void;
  readonly onLoadTurnItemPage?: (turnId: string) => Promise<boolean>;
  readonly onForkTurn?: (turnId: string, isLatest: boolean) => void;
  readonly onOpenLink?: (link: string) => void;
  readonly onOpenDiff?: (path: string, diff: string) => void;
  readonly onOpenImage?: (url: string, name: string) => void;
  readonly onOpenTextPreview?: (request: TextPreviewRequest) => void;
  readonly onRunShellCommand?: (command: string) => Promise<boolean>;
  readonly readThreadImage?: ThreadImageReader;
  readonly row: ConversationRow;
  readonly shellCommandDisabled: boolean;
  readonly threadId: string;
  readonly turnBatchToggle: TurnBatchToggle | null;
  readonly turnItemPage?: TurnItemPageState;
}) {
  if (row.type === "actionError") {
    return <div className={styles.actionError} role="alert">{actionError}</div>;
  }
  if (row.type === "empty") {
    return <div className={styles.empty}>这个会话还没有回合</div>;
  }
  if (row.type === "turnWorkSummary") {
    return <TurnWorkSummary durationText={row.durationText} status={row.status} />;
  }
  if (row.type === "workGroup") {
    return (
      <WorkProcessGroup
        approvals={row.approvals}
        asyncQuestionReplyDisabled={asyncQuestionReplyDisabled}
        blobUrlFactory={blobUrlFactory}
        clock={clock}
        collapsible={row.collapsible}
        commandLocationRequest={commandLocationRequest}
        hasFinalAnswer={row.hasFinalAnswer}
        isFirstWorkGroupInTurn={row.isFirstWorkGroupInTurn}
        isLatestTurn={row.isLatestTurn}
        nextDirectItem={row.nextDirectItem}
        onBatchToggleTurn={onBatchToggleTurn}
        {...(onForkTurn === undefined ? {} : { onForkTurn })}
        {...(onLoadTurnItemPage === undefined ? {} : { onLoadTurnItemPage })}
        {...(onOpenDiff === undefined ? {} : { onOpenDiff })}
        {...(onOpenImage === undefined ? {} : { onOpenImage })}
        {...(onOpenLink === undefined ? {} : { onOpenLink })}
        {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
        {...(onReplyToAsyncQuestion === undefined ? {} : { onReplyToAsyncQuestion })}
        {...(onRunShellCommand === undefined ? {} : { onRunShellCommand })}
        processBlockCountInTurn={row.processBlockCountInTurn}
        {...(readThreadImage === undefined ? {} : { readThreadImage })}
        segmentEntries={row.segmentEntries}
        shellCommandDisabled={shellCommandDisabled}
        threadId={threadId}
        turn={row.turn}
        turnBatchToggle={turnBatchToggle}
        {...(turnItemPage === undefined ? {} : { turnItemPage })}
      />
    );
  }
  const content = (
    <ItemView
      asyncQuestionReplyDisabled={asyncQuestionReplyDisabled}
      {...(onReplyToAsyncQuestion === undefined ? {} : { onReplyToAsyncQuestion })}
      blobUrlFactory={blobUrlFactory}
      item={row.segment.item}
      {...(row.segment.item.type === "agentMessage" && row.segment.item.phase === "final_answer" &&
        row.turn.items.findLast((item) => item.type === "agentMessage" && item.phase === "final_answer")?.id === row.segment.item.id &&
        onOpenDiff !== undefined ? { changes: <AnswerChanges turnId={row.turn.id} onOpenDiff={onOpenDiff} /> } : {})}
      streaming={row.turn.status === "inProgress" && row.isLastSegmentInTurn}
      {...(row.turn.completedAt === undefined
        ? {}
        : { turnCompletedAt: row.turn.completedAt })}
      {...(row.turn.startedAt === undefined
        ? {}
        : { turnStartedAt: row.turn.startedAt })}
      {...(onForkTurn === undefined
        ? {}
        : { onFork: () => onForkTurn(row.turn.id, row.isLatestTurn) })}
      {...(onOpenLink === undefined ? {} : { onOpenLink })}
      {...(onOpenDiff === undefined ? {} : { onOpenDiff })}
      {...(onOpenImage === undefined ? {} : { onOpenImage })}
      {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
      {...(
        onRunShellCommand === undefined || row.turn.status !== "completed"
          ? {}
          : { onRunShellCommand }
      )}
      {...(readThreadImage === undefined ? {} : { readThreadImage })}
      shellCommandDisabled={shellCommandDisabled}
      threadId={threadId}
    />
  );
  if (row.segment.item.type !== "agentMessage") {
    return <ApprovalContext value={row.approvals}>{content}</ApprovalContext>;
  }
  return (
    <AutomationContext value={{
      turn: row.turn,
      messageId: row.segment.item.id,
      page: turnItemPage,
      loadPage: onLoadTurnItemPage,
    }}>
      {content}
    </AutomationContext>
  );
});

// 问题和后续回答、活动占据连续区间，按每个区间末行的实时下边界二分定位
function currentQuestionIndex(questions: readonly Element[], content: HTMLElement, viewportTop: number) {
  let low = 0;
  let high = questions.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const last = questions[middle + 1]?.previousElementSibling ?? content.lastElementChild!;
    if (last.getBoundingClientRect().bottom > viewportTop) high = middle;
    else low = middle + 1;
  }
  if (low === questions.length) return -1;
  if (low === 0) {
    const preceding = questions[0]!.previousElementSibling;
    const precedingType = preceding?.getAttribute("data-row-type");
    if ((precedingType === "segment" || precedingType === "workGroup") &&
        preceding!.getBoundingClientRect().bottom > viewportTop) return -1;
  }
  return low;
}

const MARKER_WIDTHS = [40, 28, 18, 12] as const;
const WAVE_RADIUS = MARKER_WIDTHS.length - 1;

function questionMarkerWidth(distance: number): number {
  if (distance <= 0.5) return MARKER_WIDTHS[0];
  const segment = Math.floor(distance);
  const start = segment === 0 ? 0.5 : segment;
  const progress = (distance - start) / (segment + 1 - start);
  const eased = progress * progress * (3 - 2 * progress);
  return MARKER_WIDTHS[segment]! + (MARKER_WIDTHS[segment + 1]! - MARKER_WIDTHS[segment]!) * eased;
}

function updateQuestionWave(
  markers: NodeListOf<HTMLButtonElement>,
  previous: number | null,
  position: number | null,
) {
  // 波形只影响左右三格，跨页跳转也只需还原旧波形和绘制新波形
  if (previous !== null) {
    for (let i = Math.floor(previous - WAVE_RADIUS) + 1; i < previous + WAVE_RADIUS; i++) {
      if (position === null || Math.abs(i - position) >= WAVE_RADIUS) {
        markers[i]?.style.removeProperty("--question-marker-scale");
      }
    }
  }
  if (position !== null) {
    for (let i = Math.floor(position - WAVE_RADIUS) + 1; i < position + WAVE_RADIUS; i++) {
      const width = questionMarkerWidth(Math.abs(i - position));
      markers[i]?.style.setProperty("--question-marker-scale", String(width / MARKER_WIDTHS[0]));
    }
  }
}

const HistoryQuestionNavigation = memo(function HistoryQuestionNavigation({
  navigationRef,
  onSelect,
  questions,
}: {
  readonly navigationRef: RefObject<HTMLElement | null>;
  readonly onSelect: (question: HistoryQuestion) => void;
  readonly questions: readonly HistoryQuestion[];
}) {
  return (
    <nav aria-label="历史问题快速导航" className={styles.questionNavigation} ref={navigationRef}>
      {questions.map((question, index) => (
        <HistoryQuestionMarker
          key={question.itemId}
          index={index}
          question={question}
          onSelect={onSelect}
        />
      ))}
    </nav>
  );
});

function HistoryQuestionMarker({
  index,
  question,
  onSelect,
}: {
  readonly index: number;
  readonly question: HistoryQuestion;
  readonly onSelect: (question: HistoryQuestion) => void;
}) {
  const { questionSource, answerSource } = question;
  const title = useMemo(() => singleLinePreview(markdownToPlainText(questionSource)), [questionSource]);
  const answer = useMemo(() => answerSource === null
    ? ""
    : singleLinePreview(markdownToPlainText(answerSource, { answer: true })), [answerSource]);
  const previewId = `history-question-preview-${index}`;
  return (
    <button
      aria-describedby={previewId}
      aria-label={`跳转到问题 ${index + 1}：${title}`}
      className={styles.questionMarker}
      onClick={() => onSelect(question)}
      type="button"
    >
      <span aria-hidden="true" className={styles.questionMarkerLine} />
      <span className={styles.questionPreview} id={previewId} role="tooltip">
        <strong>{title}</strong>
        {answer.length === 0 ? null : <span>{answer}</span>}
      </span>
    </button>
  );
}

function ItemView({
  onReplyToAsyncQuestion,
  asyncQuestionReplyDisabled = false,
  blobUrlFactory = browserBlobUrls,
  item,
  onFork,
  onOpenLink,
  onOpenDiff,
  onOpenImage,
  onOpenTextPreview,
  onRunShellCommand,
  readThreadImage,
  shellCommandDisabled = false,
  streaming = false,
  threadId,
  changes,
  turnCompletedAt,
  turnStartedAt,
}: {
  readonly onReplyToAsyncQuestion?: (text: string) => Promise<boolean>;
  readonly asyncQuestionReplyDisabled?: boolean;
  readonly blobUrlFactory?: BlobUrlFactory;
  readonly item: WorkflowItem;
  readonly onFork?: () => void;
  readonly onOpenLink?: (link: string) => void;
  readonly onOpenDiff?: (path: string, diff: string) => void;
  readonly onOpenImage?: (url: string, name: string) => void;
  readonly onOpenTextPreview?: (request: TextPreviewRequest) => void;
  readonly onRunShellCommand?: (command: string) => Promise<boolean>;
  readonly readThreadImage?: ThreadImageReader;
  readonly shellCommandDisabled?: boolean;
  readonly streaming?: boolean;
  readonly threadId: string;
  readonly changes?: ReactNode;
  readonly turnCompletedAt?: number | null;
  readonly turnStartedAt?: number | null;
}) {
  switch (item.type) {
    case "userMessage":
      return (
        <UserMessage
          blobUrlFactory={blobUrlFactory}
          item={item}
          threadId={threadId}
          {...(onOpenLink === undefined ? {} : { onOpenLink })}
          {...(onOpenImage === undefined ? {} : { onOpenImage })}
          {...(readThreadImage === undefined ? {} : { readThreadImage })}
          {...(turnStartedAt === undefined ? {} : { turnStartedAt })}
        />
      );
    case "hookPrompt":
      return (
        <ActivityDisclosure
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={<HookStepIcon />}
          label="Hook 提示"
          status="notice"
        >
          {item.fragments.map(({ hookRunId, text }) => (
            <p key={hookRunId}>{text}</p>
          ))}
        </ActivityDisclosure>
      );
    case "functionCallOutput":
      return (
        <ActivityDisclosure
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={<ToolStepIcon />}
          label={`工具结果 · ${item.name}`}
          status="completed"
        >
          {typeof item.output === "string"
            ? (
              <StructuredPayloadCard
                label="返回结果"
                text={item.output}
                {...(onOpenTextPreview === undefined ? {} : { onOpenPreview: onOpenTextPreview })}
              />
            )
            : (
              <StructuredPayloadCard
                label="返回结果"
                value={item.output}
                {...(onOpenTextPreview === undefined ? {} : { onOpenPreview: onOpenTextPreview })}
              />
            )}
        </ActivityDisclosure>
      );
    case "agentMessage":
      return (
        <AgentMessage
          changes={changes}
          streaming={streaming}
          asyncQuestionReplyDisabled={asyncQuestionReplyDisabled}
          {...(onReplyToAsyncQuestion === undefined ? {} : { onReplyToAsyncQuestion })}
          item={item}
          {...(turnCompletedAt === undefined ? {} : { turnCompletedAt })}
          {...(onFork === undefined ? {} : { onFork })}
          {...(onOpenLink === undefined ? {} : { onOpenLink })}
          {...(onRunShellCommand === undefined ? {} : { onRunShellCommand })}
          shellCommandDisabled={shellCommandDisabled}
        />
      );
    case "workflowQuestion": {
      const description = {
        pending: item.blocking ? "" : "待回答",
        submitted: "已提交",
        declined: "已拒绝",
        resolved: "已处理",
        interrupted: "已中断",
      }[item.state];
      return (
        <ActivityDisclosure
          icon={<QuestionStepIcon />}
          label={questionTitle(item)}
          description={description}
          status={item.state === "pending" ? "waiting" : "completed"}
        >
          <WorkflowQuestions item={item} />
        </ActivityDisclosure>
      );
    }
    case "workflowPlan": {
      const done = item.steps.filter(step => step.status === "completed").length;
      return (
        <ActivityDisclosure
          icon={<PlanStepIcon />}
          label={planTitle(item)}
          description={item.steps.length ? `${done}/${item.steps.length}` : ""}
          status="completed"
        >
          {item.steps.length || item.explanation ? <TaskPlanDetails plan={item} /> : null}
        </ActivityDisclosure>
      );
    }
    case "workflowApproval":
      return (
        <ActivityDisclosure
          icon={<ApprovalStepIcon />}
          label={item.title}
          description={item.decision ?? "等待确认"}
          status={item.decision === null ? "waiting" : "completed"}
        >
          {item.reason ? <p>{item.reason}</p> : null}
        </ActivityDisclosure>
      );
    case "plan":
      return (
        <ActivityDisclosure
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={<PlanStepIcon />}
          label="计划"
          status="notice"
        >
          <WorkflowCodeCard
            output={{
              label: "计划内容",
              previewMode: "head",
              text: item.text,
              title: "计划",
            }}
            {...(onOpenTextPreview === undefined ? {} : { onOpenPreview: onOpenTextPreview })}
          />
        </ActivityDisclosure>
      );
    case "reasoning":
      return (
        <ReasoningActivity
          item={item}
          {...(onOpenLink === undefined ? {} : { onOpenLink })}
        />
      );
    case "commandExecution":
      return item.source === "userShell" ? (
        <UserShellActivity item={item} />
      ) : (
        <CommandActivity
          item={item}
          {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
        />
      );
    case "fileChange":
      return (
        <FileChangeActivity
          item={item}
          {...(onOpenDiff === undefined ? {} : { onOpenDiff })}
        />
      );
    case "mcpToolCall":
      return (
        <ActivityDisclosure
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={item.status === "failed" ? <AlertStepIcon /> : <ToolStepIcon />}
          label={toolActivityLabel(
            `MCP · ${item.server} / ${item.tool}`,
            item.status,
          )}
          status={item.status}
        >
          <ToolEvents itemId={item.id} />
          <StructuredPayloadCard
            label="输入参数"
            value={item.arguments}
            {...(onOpenTextPreview === undefined ? {} : { onOpenPreview: onOpenTextPreview })}
          />
          {item.error === undefined || item.error === null ? null : <p>{item.error.message}</p>}
          {item.result === undefined || item.result === null ? null : (
            <StructuredPayloadCard
              label="返回结果"
              value={item.result}
              {...(onOpenTextPreview === undefined ? {} : { onOpenPreview: onOpenTextPreview })}
            />
          )}
        </ActivityDisclosure>
      );
    case "dynamicToolCall":
      return (
        <ActivityDisclosure
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={item.status === "failed" ? <AlertStepIcon /> : <ToolStepIcon />}
          label={toolActivityLabel(
            `工具 · ${item.namespace ?? "client"} / ${item.tool}`,
            item.status,
          )}
          status={item.status}
        >
          <ToolEvents itemId={item.id} />
          <StructuredPayloadCard
            label="输入参数"
            value={item.arguments}
            {...(onOpenTextPreview === undefined ? {} : { onOpenPreview: onOpenTextPreview })}
          />
          {item.contentItems?.map((content, index) =>
            content.type === "inputText" ? <p key={index}>{content.text}</p> : <p key={index}>图片结果</p>,
          )}
        </ActivityDisclosure>
      );
    case "collabAgentToolCall":
      return (
        <ActivityDisclosure
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={item.status === "failed" ? <AlertStepIcon /> : <CollabStepIcon />}
          label={toolActivityLabel(`协作代理 · ${item.tool}`, item.status)}
          status={item.status}
        >
          {item.prompt === undefined || item.prompt === null ? null : <p>{item.prompt}</p>}
          <StructuredPayloadCard
            label="代理状态"
            value={item.agentsStates}
            {...(onOpenTextPreview === undefined ? {} : { onOpenPreview: onOpenTextPreview })}
          />
        </ActivityDisclosure>
      );
    case "subAgentActivity":
      return (
        <ActivityLine
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={<CollabStepIcon />}
          label={`子代理 · ${item.kind} · ${item.agentPath}`}
          status="notice"
        />
      );
    case "webSearch":
      return (
        <ActivityLine
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={<GlobeStepIcon />}
          label={`网页搜索 · ${item.query}`}
          status="notice"
        />
      );
    case "imageView":
      return <ImageActivity images={[item]} onOpenLink={onOpenLink} />;
    case "sleep":
      return (
        <ActivityLine
          icon={<WaitStepIcon />}
          label={`等待 · ${formatDuration(item.durationMs)}`}
          status="notice"
        />
      );
    case "imageGeneration": {
      const result = "result" in item && typeof item.result === "string"
        ? item.result
        : null;
      const fileId = "fileId" in item && typeof item.fileId === "string"
        ? item.fileId
        : null;
      const imageRef = "imageRef" in item && isThreadImageRef(item.imageRef)
        ? item.imageRef
        : null;
      return (
        <ActivityDisclosure
          duration={formatStepDuration(resolveItemDurationMs(item))}
          icon={item.status === "failed" ? <AlertStepIcon /> : <ImageStepIcon />}
          label={toolActivityLabel("图片生成", item.status)}
          status={item.status}
        >
          {result === null ? null : (
            <InlineImageGenerationResult
              blobUrlFactory={blobUrlFactory}
              result={result}
              {...(onOpenImage === undefined ? {} : { onOpen: onOpenImage })}
            />
          )}
          {result === null && fileId !== null ? <code>{fileId}</code> : null}
          {result === null && fileId === null && imageRef !== null ? (
            readThreadImage !== undefined ? (
              <DeferredThreadImage
                blobUrlFactory={blobUrlFactory}
                imageRef={imageRef}
                kind="generated"
                readThreadImage={readThreadImage}
                threadId={threadId}
                {...(onOpenImage === undefined ? {} : { onOpen: onOpenImage })}
              />
            ) : (
              <p>已生成图片</p>
            )
          ) : null}
          {item.savedPath === undefined || item.savedPath === null ? null : <code>{item.savedPath}</code>}
        </ActivityDisclosure>
      );
    }
    case "enteredReviewMode":
      return <TimelineRecord label="进入审查模式" detail={item.review} />;
    case "exitedReviewMode":
      return <TimelineRecord label="退出审查模式" detail={item.review} />;
    case "contextCompaction":
      return <TimelineRecord label="上下文已压缩" />;
    default:
      return (
        <UnknownItem
          item={item}
          {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
        />
      );
  }
}

function UserMessage({
  blobUrlFactory,
  item,
  onOpenLink,
  onOpenImage,
  readThreadImage,
  threadId,
  turnStartedAt,
}: {
  readonly blobUrlFactory: BlobUrlFactory;
  readonly item: Extract<ThreadItem, { type: "userMessage" }>;
  readonly onOpenLink?: (link: string) => void;
  readonly onOpenImage?: (url: string, name: string) => void;
  readonly readThreadImage?: ThreadImageReader;
  readonly threadId: string;
  readonly turnStartedAt?: number | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  const markdownSource = item.content.map(userInputText).join("\n");
  const startedAt = typeof turnStartedAt === "number"
    ? new Date(turnStartedAt * 1_000)
    : null;
  const timestamp = startedAt === null ? null : formatRelativeTime(startedAt, now);
  return (
    <article
      className={styles.userMessage}
      data-user-message
      tabIndex={0}
      onMouseEnter={() => setNow(Date.now())}
    >
      <UserMessageBody
        blobUrlFactory={blobUrlFactory}
        item={item}
        threadId={threadId}
        {...(onOpenLink === undefined ? {} : { onOpenLink })}
        {...(onOpenImage === undefined ? {} : { onOpenImage })}
        {...(readThreadImage === undefined ? {} : { readThreadImage })}
      />
      <div className={styles.userActions}>
        {timestamp === null || startedAt === null ? null : (
          <time
            aria-label={`提问时间 ${timestamp}`}
            className={styles.messageTimestamp}
            dateTime={startedAt.toISOString()}
          >
            {timestamp}
          </time>
        )}
        <CopyButton
          alternateValue={() => markdownToPlainText(markdownSource)}
          label="复制用户消息"
          value={markdownSource}
        />
      </div>
    </article>
  );
}

function UserMessageBody({
  blobUrlFactory,
  item,
  onOpenLink,
  onOpenImage,
  readThreadImage,
  threadId,
  variant = "document",
}: {
  readonly blobUrlFactory: BlobUrlFactory;
  readonly item: UserMessageItem;
  readonly onOpenLink?: (link: string) => void;
  readonly onOpenImage?: (url: string, name: string) => void;
  readonly readThreadImage?: ThreadImageReader;
  readonly threadId: string;
  readonly variant?: "compact" | "document";
}) {
  return (
    <div className={styles.userMessageBubble}>
      {item.content.map((input, index) => {
        switch (input.type) {
          case "text":
            return (
              <SafeMarkdown
                key={index}
                source={input.text}
                variant={variant}
                {...(onOpenLink === undefined ? {} : { onOpenLink })}
              />
            );
          case "skill":
            return <span className={styles.chip} key={index}>${input.name}</span>;
          case "mention":
            return <span className={styles.chip} key={index}>@{input.name}</span>;
          case "image":
            if (typeof input.url === "string") {
              return (
                <UserImageAttachment
                  blobUrlFactory={blobUrlFactory}
                  key={index}
                  url={input.url}
                  {...(onOpenImage === undefined ? {} : { onOpen: onOpenImage })}
                />
              );
            }
            if (
              "imageRef" in input &&
              isThreadImageRef(input.imageRef) &&
              readThreadImage !== undefined
            ) {
              return (
                <DeferredThreadImage
                  blobUrlFactory={blobUrlFactory}
                  imageRef={input.imageRef}
                  key={index}
                  kind="user"
                  readThreadImage={readThreadImage}
                  threadId={threadId}
                  {...(onOpenImage === undefined ? {} : { onOpen: onOpenImage })}
                />
              );
            }
            return <span className={styles.attachment} key={index}>图片附件</span>;
          case "localImage":
            return <span className={styles.attachment} key={index}>{pathName(input.path)}</span>;
          case "audio":
            return <span className={styles.attachment} key={index}>音频附件</span>;
          case "localAudio":
            return <span className={styles.attachment} key={index}>{pathName(input.path)}</span>;
        }
      })}
    </div>
  );
}

const IMAGE_ATTACHMENT_MAX_WIDTH = 220;
const IMAGE_ATTACHMENT_MAX_HEIGHT = 180;
const IMAGE_ATTACHMENT_MIN_WIDTH = 64;

function isThreadImageRef(value: unknown): value is ThreadImageRef {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { turnId?: unknown }).turnId === "string" &&
    typeof (value as { itemId?: unknown }).itemId === "string" &&
    typeof (value as { index?: unknown }).index === "number"
  );
}

function deferredImageFrameStyle(
  width: number | null | undefined,
  height: number | null | undefined,
): CSSProperties | undefined {
  if (
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return undefined;
  }
  const constrainedWidth = Math.round(
    Math.min(
      IMAGE_ATTACHMENT_MAX_WIDTH,
      Math.max(
        IMAGE_ATTACHMENT_MIN_WIDTH,
        IMAGE_ATTACHMENT_MAX_HEIGHT * (width / height),
      ),
    ),
  );
  return {
    aspectRatio: `${width} / ${height}`,
    width: `min(${constrainedWidth}px, 100%)`,
  };
}

function InlineImageGenerationResult({
  blobUrlFactory,
  onOpen,
  result,
}: {
  readonly blobUrlFactory: BlobUrlFactory;
  readonly onOpen?: (url: string, name: string) => void;
  readonly result: string;
}) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const parsed = useMemo(() => {
    try {
      return { ok: true as const, value: decodeImageGenerationResult(result) };
    } catch {
      return { ok: false as const };
    }
  }, [attempt, result]);

  useEffect(() => {
    setFailed(false);
  }, [result]);

  if (!parsed.ok) {
    return <span className={styles.attachment}>图片附件不可预览</span>;
  }
  if (parsed.value.kind === "text") {
    return <p>{parsed.value.text}</p>;
  }
  if (failed) {
    return (
      <span className={styles.imageAttachmentError} role="status">
        <span>{parsed.value.image.name}加载失败</span>
        <button
          onClick={() => {
            setAttempt((value) => value + 1);
            setFailed(false);
          }}
          type="button"
        >
          重试
        </button>
      </span>
    );
  }
  return (
    <LoadedImageAttachment
      attempt={attempt}
      blobUrlFactory={blobUrlFactory}
      dataUrl={parsed.value.dataUrl}
      image={parsed.value.image}
      onError={() => setFailed(true)}
      {...(onOpen === undefined ? {} : { onOpen })}
    />
  );
}

function DeferredThreadImage({
  blobUrlFactory,
  imageRef,
  kind,
  onOpen,
  readThreadImage,
  threadId,
}: {
  readonly blobUrlFactory: BlobUrlFactory;
  readonly imageRef: ThreadImageRef;
  readonly kind: "generated" | "user";
  readonly onOpen?: (url: string, name: string) => void;
  readonly readThreadImage: ThreadImageReader;
  readonly threadId: string;
}) {
  const { turnId, itemId, index, sourceKey, width, height } = imageRef;
  const cacheKey = threadImageCacheKey(threadId, imageRef);
  const frameStyle = useMemo(
    () => deferredImageFrameStyle(width, height),
    [height, width],
  );
  const [attempt, setAttempt] = useState(0);
  const cached = readThreadImage.peek?.(threadId, imageRef) ?? null;
  const [state, setState] = useState<{
    readonly error: string | null;
    readonly key: string;
    readonly loader: ThreadImageReader;
    readonly resolved: ResolvedThreadImage | null;
    readonly status: "loading" | "ready" | "error";
  }>(() =>
    cached === null
      ? {
          error: null,
          key: cacheKey,
          loader: readThreadImage,
          resolved: null,
          status: "loading",
        }
      : {
          error: null,
          key: cacheKey,
          loader: readThreadImage,
          resolved: cached,
          status: "ready",
        },
  );

  useEffect(() => {
    const ref: ThreadImageRef = {
      index,
      itemId,
      turnId,
      ...(sourceKey === undefined ? {} : { sourceKey }),
      ...(width === undefined ? {} : { width }),
      ...(height === undefined ? {} : { height }),
    };
    if (attempt === 0) {
      const hit = readThreadImage.peek?.(threadId, ref) ?? null;
      if (hit !== null) {
        setState({
          error: null,
          key: cacheKey,
          loader: readThreadImage,
          resolved: hit,
          status: "ready",
        });
        return;
      }
    }
    let disposed = false;
    setState({
      error: null,
      key: cacheKey,
      loader: readThreadImage,
      resolved: null,
      status: "loading",
    });
    void readThreadImage(threadId, ref).then(
      (resolved) => {
        if (!disposed) {
          setState({
            error: null,
            key: cacheKey,
            loader: readThreadImage,
            resolved,
            status: "ready",
          });
        }
      },
      (error: unknown) => {
        if (!disposed) {
          const message = error instanceof Error && error.message.trim().length > 0
            ? error.message
            : "图片加载失败";
          setState({
            error: message,
            key: cacheKey,
            loader: readThreadImage,
            resolved: null,
            status: "error",
          });
        }
      },
    );
    return () => {
      disposed = true;
    };
  }, [attempt, cacheKey, height, index, itemId, readThreadImage, sourceKey, threadId, turnId, width]);

  const current = state.key === cacheKey && state.loader === readThreadImage
    ? state
    : cached !== null
      ? {
          error: null,
          key: cacheKey,
          loader: readThreadImage,
          resolved: cached,
          status: "ready" as const,
        }
      : {
          error: null,
          key: cacheKey,
          loader: readThreadImage,
          resolved: null,
          status: "loading" as const,
        };

  if (current.status === "error") {
    return (
      <span
        className={styles.imageAttachmentError}
        data-deferred-image-state="error"
        role="status"
      >
        <span>{current.error ?? "图片加载失败"}</span>
        <button
          onClick={() => setAttempt((value) => value + 1)}
          type="button"
        >
          重试
        </button>
      </span>
    );
  }

  if (current.status === "loading" || current.resolved === null) {
    return (
      <span
        aria-busy="true"
        aria-label={kind === "generated" ? "正在加载生成图片" : "正在加载图片"}
        className={`${styles.imageAttachment} ${styles.imageAttachmentLoading}`}
        data-deferred-image-state="loading"
        data-has-dimensions={frameStyle !== undefined ? "true" : undefined}
        role="status"
        style={frameStyle}
      >
        <span className={styles.imageAttachmentLoadingLabel}>正在加载图片…</span>
      </span>
    );
  }

  if (current.resolved.kind === "text") {
    return <p>{current.resolved.text}</p>;
  }

  const loadedImage = current.resolved.image;
  return (
    <LoadedImageAttachment
      attempt={attempt}
      blobUrlFactory={blobUrlFactory}
      dataUrl={current.resolved.dataUrl}
      {...(frameStyle === undefined ? {} : { frameStyle })}
      image={loadedImage}
      onError={() =>
        setState({
          error: `${loadedImage.name}加载失败`,
          key: cacheKey,
          loader: readThreadImage,
          resolved: null,
          status: "error",
        })
      }
      {...(onOpen === undefined ? {} : { onOpen })}
    />
  );
}

function LoadedImageAttachment({
  attempt,
  blobUrlFactory,
  dataUrl,
  frameStyle,
  image,
  onError,
  onOpen,
}: {
  readonly attempt: number;
  readonly blobUrlFactory: BlobUrlFactory;
  readonly dataUrl: string;
  readonly frameStyle?: CSSProperties;
  readonly image: DecodedDataImage;
  readonly onError: () => void;
  readonly onOpen?: (url: string, name: string) => void;
}) {
  const imageUrl = useBlobUrl(image.blob, blobUrlFactory);
  const hasDimensions = frameStyle !== undefined;
  if (imageUrl === null) {
    return (
      <span
        aria-busy="true"
        aria-label={image.name}
        className={`${styles.imageAttachment} ${styles.imageAttachmentLoading}`}
        data-deferred-image-state="loading"
        data-has-dimensions={hasDimensions ? "true" : undefined}
        role="status"
        style={frameStyle}
      >
        <span className={styles.imageAttachmentLoadingLabel}>正在加载图片…</span>
      </span>
    );
  }
  const thumbnail = (
    <img
      alt={image.name}
      className={styles.imageAttachmentFadeIn}
      decoding="async"
      key={attempt}
      onError={onError}
      src={imageUrl}
    />
  );
  return onOpen === undefined ? (
    <span
      className={styles.imageAttachment}
      data-deferred-image-state="ready"
      data-has-dimensions={hasDimensions ? "true" : undefined}
      style={frameStyle}
    >
      {thumbnail}
    </span>
  ) : (
    <button
      aria-label={`预览${image.name}`}
      className={styles.imageAttachment}
      data-deferred-image-state="ready"
      data-has-dimensions={hasDimensions ? "true" : undefined}
      onClick={() => onOpen(dataUrl, image.name)}
      style={frameStyle}
      type="button"
    >
      {thumbnail}
    </button>
  );
}

function UserImageAttachment({
  blobUrlFactory,
  onOpen,
  url,
}: {
  readonly blobUrlFactory: BlobUrlFactory;
  readonly onOpen?: (url: string, name: string) => void;
  readonly url: string;
}) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const image = useMemo(
    () => decodeDataImageUrl(url),
    [attempt, url],
  );
  const imageUrl = useBlobUrl(image?.blob ?? null, blobUrlFactory);
  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (image === null) {
    return <span className={styles.attachment}>图片附件不可预览</span>;
  }
  if (imageUrl === null) {
    return <span aria-label={image.name} className={styles.imageAttachment} />;
  }
  if (failed) {
    return (
      <span className={styles.imageAttachmentError}>
        <span>{image.name}加载失败</span>
        <button
          onClick={() => {
            setAttempt((value) => value + 1);
            setFailed(false);
          }}
          type="button"
        >
          重试
        </button>
      </span>
    );
  }
  const thumbnail = (
    <img
      alt={image.name}
      decoding="async"
      key={attempt}
      onError={() => setFailed(true)}
      src={imageUrl}
    />
  );
  return onOpen === undefined ? (
    <span className={styles.imageAttachment}>{thumbnail}</span>
  ) : (
    <button
      aria-label={`预览${image.name}`}
      className={styles.imageAttachment}
      onClick={() => onOpen(url, image.name)}
      type="button"
    >
      {thumbnail}
    </button>
  );
}

function AgentMessage({
  streaming,
  onReplyToAsyncQuestion,
  asyncQuestionReplyDisabled,
  item,
  onFork,
  onOpenLink,
  onRunShellCommand,
  shellCommandDisabled,
  changes,
  turnCompletedAt,
}: {
  readonly onReplyToAsyncQuestion?: (text: string) => Promise<boolean>;
  readonly asyncQuestionReplyDisabled: boolean;
  readonly item: Extract<ThreadItem, { type: "agentMessage" }>;
  readonly streaming: boolean;
  readonly onFork?: () => void;
  readonly onOpenLink?: (link: string) => void;
  readonly onRunShellCommand?: (command: string) => Promise<boolean>;
  readonly shellCommandDisabled: boolean;
  readonly changes?: ReactNode;
  readonly turnCompletedAt?: number | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  const isFinal = item.phase === "final_answer";
  const isCommentary = isCommentaryMessage(item);
  const completedAt = typeof turnCompletedAt === "number"
    ? new Date(turnCompletedAt * 1_000)
    : null;
  const timestamp = completedAt === null
    ? null
    : formatRelativeTime(completedAt, now);
  return (
    <article
      className={`${styles.agentMessage}${isCommentary ? ` ${styles.commentaryMessage}` : ""}`}
      data-commentary={isCommentary || undefined}
      data-final-answer={isFinal}
      data-item-id={item.id}
      tabIndex={0}
      onMouseEnter={() => setNow(Date.now())}
    >
      <div className={styles.agentText}>
        {isAsyncQuestionMessage(item) ? (
          <AsyncQuestionMessage
            questions={item.questions}
            disabled={asyncQuestionReplyDisabled}
            {...(onReplyToAsyncQuestion === undefined ? {} : { onReply: onReplyToAsyncQuestion })}
          />
        ) : (
          <SafeMarkdown
            allowVisualizations={item.phase !== "commentary"}
            streaming={streaming}
            shellCommandDisabled={shellCommandDisabled}
            source={item.text}
            {...(onOpenLink === undefined ? {} : { onOpenLink })}
            {...(
              !isFinal || onRunShellCommand === undefined
                ? {}
                : { onRunShellCommand }
            )}
          />
        )}
      </div>
      {isFinal ? (
        <div className={styles.agentActions}>
          {changes}
          <CopyButton
            alternateValue={() => markdownToPlainText(item.text, { answer: true })}
            label="复制 AI 回答"
            value={item.text}
          />
          {onFork === undefined ? null : (
            <MessageActionButton
              icon={<ContinueInNewThreadIcon />}
              label="在新会话中继续"
              onClick={onFork}
            />
          )}
          {timestamp === null || completedAt === null ? null : (
            <time
              aria-label={`回答时间 ${timestamp}`}
              className={`${styles.messageTimestamp} ${styles.answerTimestamp}`}
              dateTime={completedAt.toISOString()}
            >
              {timestamp}
            </time>
          )}
        </div>
      ) : null}
    </article>
  );
}

function ProcessTickerText({
  shimmer,
  text,
}: {
  readonly shimmer: boolean;
  readonly text: string;
}) {
  const [ticker, setTicker] = useState<{
    readonly current: string;
    readonly previous: string | null;
    readonly seq: number;
  }>({ current: text, previous: null, seq: 0 });

  if (text !== ticker.current) {
    const reducedMotion = typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = shimmer && !reducedMotion;
    setTicker({
      current: text,
      previous: animate ? ticker.current : null,
      seq: animate ? ticker.seq + 1 : 0,
    });
  }

  useEffect(() => {
    if (ticker.previous === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      setTicker((state) => state.previous === null ? state : { ...state, previous: null });
    }, TICKER_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [ticker.previous, ticker.seq]);

  const labelClass = shimmer
    ? `${styles.processSummaryText} ${styles.processSummaryShimmer}`
    : styles.processSummaryText;

  if (ticker.previous === null) {
    return <span className={labelClass}>{ticker.current}</span>;
  }

  return (
    <span className={styles.processTicker}>
      <span
        aria-hidden="true"
        className={`${labelClass} ${styles.processTickerExiting}`}
        key={`out-${ticker.seq}`}
      >
        {ticker.previous}
      </span>
      <span
        className={`${labelClass} ${styles.processTickerEntering}`}
        key={`in-${ticker.seq}`}
      >
        {ticker.current}
      </span>
    </span>
  );
}

function renderCommandStepIcon(commands: readonly CommandExecutionItem[]): ReactNode {
  switch (commandStepIconKind(commands)) {
    case "alert":
      return <AlertStepIcon />;
    case "read":
      return <FileReadIcon />;
    case "folder":
      return <FolderIcon />;
    case "search":
      return <SearchStepIcon />;
    case "command":
      return <CommandStepIcon />;
  }
}

function TurnWorkSummary({
  durationText,
  status,
}: {
  readonly durationText: string;
  readonly status: ThreadTurn["status"];
}) {
  const label = status === "interrupted"
    ? `已停止 · 已工作 ${durationText}`
    : status === "failed"
      ? `工作失败 · ${durationText}`
      : `本轮工作 · ${durationText}`;
  return (
    <div
      className={styles.turnWorkSummary}
      data-status={status}
      data-turn-work-summary
      role="note"
    >
      <span>{label}</span>
    </div>
  );
}

function WorkProcessGroup({
  approvals,
  asyncQuestionReplyDisabled,
  blobUrlFactory,
  clock,
  collapsible,
  commandLocationRequest,
  hasFinalAnswer,
  isFirstWorkGroupInTurn,
  isLatestTurn,
  nextDirectItem,
  onBatchToggleTurn,
  onForkTurn,
  onLoadTurnItemPage,
  onOpenDiff,
  onOpenImage,
  onOpenLink,
  onOpenTextPreview,
  onReplyToAsyncQuestion,
  onRunShellCommand,
  processBlockCountInTurn,
  readThreadImage,
  segmentEntries,
  shellCommandDisabled,
  threadId,
  turn,
  turnBatchToggle,
  turnItemPage,
}: {
  readonly approvals: ApprovalIndex;
  readonly asyncQuestionReplyDisabled: boolean;
  readonly blobUrlFactory: BlobUrlFactory;
  readonly clock: ServerClock | null;
  readonly collapsible: boolean;
  readonly commandLocationRequest: ItemLocationRequest | null;
  readonly hasFinalAnswer: boolean;
  readonly isFirstWorkGroupInTurn: boolean;
  readonly isLatestTurn: boolean;
  readonly nextDirectItem: WorkflowItem | null;
  readonly onBatchToggleTurn: (turnId: string, expanded: boolean) => void;
  readonly onForkTurn?: (turnId: string, isLatest: boolean) => void;
  readonly onLoadTurnItemPage?: (turnId: string) => Promise<boolean>;
  readonly onOpenDiff?: (path: string, diff: string) => void;
  readonly onOpenImage?: (url: string, name: string) => void;
  readonly onOpenLink?: (link: string) => void;
  readonly onOpenTextPreview?: (request: TextPreviewRequest) => void;
  readonly onReplyToAsyncQuestion?: (text: string) => Promise<boolean>;
  readonly onRunShellCommand?: (command: string) => Promise<boolean>;
  readonly processBlockCountInTurn: number;
  readonly readThreadImage?: ThreadImageReader;
  readonly segmentEntries: readonly WorkGroupSegmentEntry[];
  readonly shellCommandDisabled: boolean;
  readonly threadId: string;
  readonly turn: ThreadTurn;
  readonly turnBatchToggle: TurnBatchToggle | null;
  readonly turnItemPage?: TurnItemPageState;
}) {
  const activityTransition = useContext(ActivityTransitionContext);
  const headerRef = useRef<HTMLButtonElement>(null);
  // 历史回合初次挂载时若已满足 collapsible 则直接初始折叠，零闪烁；实时回合尚未收敛时保持透明展开
  const transition = useCollapsibleContent(!collapsible);
  const setOpen = transition.setOpen;
  const wasCollapsibleRef = useRef(collapsible);
  const autoCollapseEvaluatedRef = useRef(collapsible);
  const userToggledRef = useRef(false);
  const userRequestedDetailsRef = useRef(false);
  const expandedBlockKeysRef = useRef(new Set<string>());
  const [headerAnimatedEnter, setHeaderAnimatedEnter] = useState(false);

  const segments = useMemo(
    () => segmentEntries.map((entry) => entry.segment),
    [segmentEntries],
  );
  const hasRunningBackgroundCommand = useMemo(
    () =>
      segmentEntries.some(
        (entry) =>
          entry.segment.type === "activities" &&
          entry.segment.items.some(
            (item) => item.type === "commandExecution" && item.status === "inProgress",
          ),
      ),
    [segmentEntries],
  );
  const waitingForUser = useMemo(
    () =>
      segmentEntries.some(
        (entry) =>
          entry.segment.type === "activities" &&
          isProcessBlockWaitingForUser(entry.segment.items, approvals),
      ),
    [approvals, segmentEntries],
  );
  const ticking = collapsible && hasRunningBackgroundCommand && !waitingForUser;
  const [, setClockTick] = useState(0);

  useEffect(() => {
    if (!ticking) {
      return;
    }
    const timer = window.setInterval(() => setClockTick((tick) => tick + 1), 1_000);
    return () => window.clearInterval(timer);
  }, [ticking]);

  const nowServerMs = hasRunningBackgroundCommand
    ? (clock ? clock.now() : Date.now())
    : 0;
  const durationMs = collapsible
    ? resolveTurnWorkDurationMs({
        approvals,
        hasFinalAnswer,
        isFirstProcessBlockInTurn: isFirstWorkGroupInTurn,
        isOnlyProcessBlockInTurn: processBlockCountInTurn === 1,
        nextDirectItemAfterSegments: nextDirectItem,
        nowServerMs,
        segments,
        turn,
      })
    : null;
  const summary = useMemo(
    () =>
      summarizeWorkProcessGroup({
        durationMs,
        segments,
        status: turn.status,
      }),
    [durationMs, segments, turn.status],
  );

  // 实时回合中 collapsible 首次从 false 变为 true 时仅评估一次自动折叠
  useLayoutEffect(() => {
    const previousCollapsible = wasCollapsibleRef.current;
    wasCollapsibleRef.current = collapsible;
    if (!collapsible) {
      if (!transition.targetExpandedRef.current) {
        setOpen(true);
      }
      return;
    }
    if (!previousCollapsible && !autoCollapseEvaluatedRef.current) {
      autoCollapseEvaluatedRef.current = true;
      setHeaderAnimatedEnter(true);
      const shouldDeferAutoCollapse =
        userToggledRef.current ||
        userRequestedDetailsRef.current ||
        expandedBlockKeysRef.current.size > 0 ||
        (activityTransition?.isReadingActivity() ?? false);
      if (!shouldDeferAutoCollapse) {
        setOpen(false);
      }
    }
  }, [activityTransition, collapsible, setOpen, transition.targetExpandedRef]);

  const commandLocationRequestId = commandLocationRequest?.requestId;
  const matchesLocatedCommand = useMemo(() => {
    if (commandLocationRequest === null) {
      return false;
    }
    return segmentEntries.some(
      (entry) =>
        entry.segment.type === "activities" &&
        entry.segment.items.some((item) => item.id === commandLocationRequest.itemId),
    );
  }, [commandLocationRequest, segmentEntries]);

  useEffect(() => {
    if (commandLocationRequest === null || !matchesLocatedCommand) {
      return;
    }
    userToggledRef.current = true;
    if (collapsible && !transition.targetExpandedRef.current) {
      setOpen(true);
    }
  }, [collapsible, commandLocationRequestId, matchesLocatedCommand, setOpen, transition.targetExpandedRef]);

  const handleChildUserExpandedChange = useCallback(
    (entryKey: string, expanded: boolean) => {
      if (expanded) {
        expandedBlockKeysRef.current.add(entryKey);
      } else {
        expandedBlockKeysRef.current.delete(entryKey);
      }
    },
    [],
  );

  const handleChildUserRequestDetails = useCallback(() => {
    userRequestedDetailsRef.current = true;
  }, []);

  const toggle = (event: ReactMouseEvent<HTMLButtonElement>) => {
    userToggledRef.current = true;
    const nextExpanded = transition.prepareToggle(event.currentTarget);
    transition.setUserOpen(nextExpanded);
  };

  const secondaryMeta = summary.commentaryCount > 0
    ? `${summary.commentaryCount} 次进度汇报`
    : summary.processBlockCount >= 2
      ? `${summary.processBlockCount} 个阶段`
      : null;

  return (
    <section
      className={styles.workGroup}
      data-collapsible={collapsible || undefined}
      data-content-mounted={transition.contentMounted}
      data-expanded={transition.expanded}
      data-has-error={collapsible && summary.hasError ? true : undefined}
      data-work-group
      ref={transition.elementRef}
    >
      {collapsible ? (
        <button
          aria-expanded={transition.targetExpanded}
          className={styles.workGroupHeader}
          data-animated-enter={headerAnimatedEnter || undefined}
          data-work-group-header
          onClick={toggle}
          ref={headerRef}
          type="button"
        >
          {summary.hasError ? (
            <span aria-hidden="true" className={styles.processErrorIcon}>
              <AlertStepIcon size={14} />
            </span>
          ) : null}
          <span className={styles.workGroupLabel}>{summary.label}</span>
          {secondaryMeta !== null ? (
            <>
              {" "}
              <span className={styles.workGroupMeta}>· {secondaryMeta}</span>
            </>
          ) : null}
          {summary.additions > 0 || summary.deletions > 0 ? (
            <>
              {" "}
              <span className={styles.processDiffStats}>
                {summary.additions > 0 ? (
                  <span className={styles.fileChangeAdd}>+{summary.additions}</span>
                ) : null}
                {summary.additions > 0 && summary.deletions > 0 ? " " : null}
                {summary.deletions > 0 ? (
                  <span className={styles.fileChangeRemove}>−{summary.deletions}</span>
                ) : null}
              </span>
            </>
          ) : null}
          {summary.failedCount > 0 ? (
            <>
              {" "}
              <span className={styles.processErrorBadge}>
                · {summary.failedCount} 项失败
              </span>
            </>
          ) : null}
          {summary.runningCommandCount > 0 ? (
            <>
              {" "}
              <span className={styles.workGroupMeta}>
                · {summary.runningCommandCount} 个命令正在运行
              </span>
            </>
          ) : null}
          <span aria-hidden="true" className={styles.workGroupChevron}>
            <ChevronRightIcon size={13} />
          </span>
        </button>
      ) : null}
      {transition.contentMounted ? (
        <div className={styles.workGroupSize}>
          <div className={styles.workGroupClip}>
            <div
              className={styles.workGroupBody}
              data-visible={collapsible ? transition.contentVisible : true}
            >
              {segmentEntries.map((entry) => {
                if (entry.segment.type === "item") {
                  const item = entry.segment.item;
                  const itemNode = (
                    <ItemView
                      asyncQuestionReplyDisabled={asyncQuestionReplyDisabled}
                      {...(onReplyToAsyncQuestion === undefined ? {} : { onReplyToAsyncQuestion })}
                      blobUrlFactory={blobUrlFactory}
                      item={item}
                      streaming={turn.status === "inProgress" && entry.isLastSegmentInTurn}
                      {...(turn.completedAt === undefined
                        ? {}
                        : { turnCompletedAt: turn.completedAt })}
                      {...(turn.startedAt === undefined
                        ? {}
                        : { turnStartedAt: turn.startedAt })}
                      {...(onForkTurn === undefined
                        ? {}
                        : { onFork: () => onForkTurn(turn.id, isLatestTurn) })}
                      {...(onOpenLink === undefined ? {} : { onOpenLink })}
                      {...(onOpenDiff === undefined ? {} : { onOpenDiff })}
                      {...(onOpenImage === undefined ? {} : { onOpenImage })}
                      {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
                      {...(
                        onRunShellCommand === undefined || turn.status !== "completed"
                          ? {}
                          : { onRunShellCommand }
                      )}
                      {...(readThreadImage === undefined ? {} : { readThreadImage })}
                      shellCommandDisabled={shellCommandDisabled}
                      threadId={threadId}
                    />
                  );
                  return (
                    <div className={styles.workGroupItem} key={entry.key}>
                      {item.type === "agentMessage" ? (
                        <AutomationContext
                          value={{
                            turn,
                            messageId: item.id,
                            page: turnItemPage,
                            loadPage: onLoadTurnItemPage,
                          }}
                        >
                          {itemNode}
                        </AutomationContext>
                      ) : (
                        <ApprovalContext value={approvals}>{itemNode}</ApprovalContext>
                      )}
                    </div>
                  );
                }
                return (
                  <div className={styles.workGroupItem} key={entry.key}>
                    <ApprovalContext value={approvals}>
                      <ProcessBlock
                        approvals={approvals}
                        blobUrlFactory={blobUrlFactory}
                        clock={clock}
                        commandLocationRequest={commandLocationRequest}
                        hasFinalAnswer={hasFinalAnswer}
                        isFirstProcessBlockInTurn={entry.isFirstProcessBlockInTurn}
                        isOnlyProcessBlockInTurn={entry.isOnlyProcessBlockInTurn}
                        items={entry.segment.items}
                        nextDirectItem={entry.nextDirectItem}
                        onBatchToggleTurn={onBatchToggleTurn}
                        onUserExpandedChange={(expanded) =>
                          handleChildUserExpandedChange(entry.key, expanded)
                        }
                        onUserRequestDetails={handleChildUserRequestDetails}
                        threadId={threadId}
                        turn={turn}
                        turnBatchToggle={turnBatchToggle}
                        workRunning={entry.segment.workRunning}
                        {...(
                          !entry.hostsTurnDetails || turnItemPage === undefined
                            ? {}
                            : { detailsPage: turnItemPage }
                        )}
                        {...(
                          !entry.hostsTurnDetails || onLoadTurnItemPage === undefined
                            ? {}
                            : { onLoadDetails: () => onLoadTurnItemPage(turn.id) }
                        )}
                        {...(onOpenLink === undefined ? {} : { onOpenLink })}
                        {...(onOpenDiff === undefined ? {} : { onOpenDiff })}
                        {...(onOpenImage === undefined ? {} : { onOpenImage })}
                        {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
                        {...(readThreadImage === undefined ? {} : { readThreadImage })}
                      />
                    </ApprovalContext>
                  </div>
                );
              })}
              {collapsible && segmentEntries.length >= WORK_GROUP_BOTTOM_COLLAPSE_THRESHOLD ? (
                <button
                  className={styles.workGroupCollapseFooter}
                  onClick={() => {
                    userToggledRef.current = true;
                    const header = headerRef.current;
                    if (header !== null) {
                      transition.prepareToggle(header);
                    }
                    transition.setUserOpen(false);
                  }}
                  type="button"
                >
                  收起工作过程
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function ProcessBlock({
  approvals,
  blobUrlFactory,
  clock,
  commandLocationRequest,
  detailsPage,
  hasFinalAnswer,
  isFirstProcessBlockInTurn,
  isOnlyProcessBlockInTurn,
  items,
  nextDirectItem,
  onBatchToggleTurn,
  onLoadDetails,
  onOpenDiff,
  onOpenImage,
  onOpenLink,
  onOpenTextPreview,
  onUserExpandedChange,
  onUserRequestDetails,
  readThreadImage,
  threadId,
  turn,
  turnBatchToggle,
  workRunning,
}: {
  readonly approvals: ApprovalIndex;
  readonly blobUrlFactory: BlobUrlFactory;
  readonly clock: ServerClock | null;
  readonly commandLocationRequest: ItemLocationRequest | null;
  readonly detailsPage?: TurnItemPageState;
  readonly hasFinalAnswer: boolean;
  readonly isFirstProcessBlockInTurn: boolean;
  readonly isOnlyProcessBlockInTurn: boolean;
  readonly items: readonly WorkflowItem[];
  readonly nextDirectItem: WorkflowItem | null;
  readonly onBatchToggleTurn: (turnId: string, expanded: boolean) => void;
  readonly onLoadDetails?: () => Promise<boolean>;
  readonly onOpenDiff?: (path: string, diff: string) => void;
  readonly onOpenImage?: (url: string, name: string) => void;
  readonly onOpenLink?: (link: string) => void;
  readonly onOpenTextPreview?: (request: TextPreviewRequest) => void;
  readonly onUserExpandedChange?: (expanded: boolean) => void;
  readonly onUserRequestDetails?: () => void;
  readonly readThreadImage?: ThreadImageReader;
  readonly threadId: string;
  readonly turn: ThreadTurn;
  readonly turnBatchToggle: TurnBatchToggle | null;
  readonly workRunning: boolean;
}) {
  const headerRef = useRef<HTMLButtonElement>(null);
  const [expandedCollapsedSlots, setExpandedCollapsedSlots] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const handleCollapsedSlotChange = useCallback((slotId: string, expanded: boolean) => {
    setExpandedCollapsedSlots((previous) => {
      if (previous.has(slotId) === expanded) return previous;
      const next = new Set(previous);
      if (expanded) next.add(slotId);
      else next.delete(slotId);
      return next;
    });
  }, []);
  const runningCommandCount = items.filter(
    (item) =>
      item.type === "commandExecution" && item.status === "inProgress",
  ).length;
  const groupStatus = turn.status === "inProgress" && !workRunning
    ? "completed"
    : turn.status;
  const detailsHydrated = detailsPage !== undefined && (
    detailsPage.items.length > 0 ||
    detailsPage.nextCursor !== null ||
    detailsPage.complete
  );
  // 所有过程块（包含运行中）默认折叠，仅响应用户手动展开、加载详情或命令定位
  const transition = useCollapsibleContent(false);
  const expandAfterLoad = useRef(false);
  const lastAppliedBatchSeqRef = useRef(0);
  const activeClock = workRunning || runningCommandCount > 0;
  const waitingForUser = useMemo(
    () => isProcessBlockWaitingForUser(items, approvals),
    [approvals, items],
  );
  const ticking = activeClock && !waitingForUser;
  const [, setClockTick] = useState(0);

  useEffect(() => {
    if (!ticking) {
      return;
    }
    const timer = window.setInterval(() => setClockTick((tick) => tick + 1), 1_000);
    return () => window.clearInterval(timer);
  }, [ticking]);

  const nowServerMs = activeClock ? (clock ? clock.now() : Date.now()) : 0;
  const durationMs = resolveProcessBlockDurationMs({
    approvals,
    hasFinalAnswer,
    isFirstProcessBlockInTurn,
    isOnlyProcessBlockInTurn,
    isRunning: activeClock,
    items,
    nextDirectItem,
    nowServerMs,
    turn,
  });

  // 用户正在阅读或曾定位过的命令保持独立，避免下一条命令完成后把详情收进新分组
  const [standaloneCommands, setStandaloneCommands] = useState<ReadonlySet<string>>(() => new Set());
  const keepStandalone = useCallback((id: string) => {
    setStandaloneCommands((previous) => previous.has(id) ? previous : new Set(previous).add(id));
  }, []);
  const steps = useMemo(
    () => transition.contentMounted ? activitySteps(items, standaloneCommands) : [],
    [items, standaloneCommands, transition.contentMounted],
  );
  const setOpen = transition.setOpen;
  const setUserOpen = transition.setUserOpen;
  const canLoadDetails = onLoadDetails !== undefined &&
    turn.itemsView !== "full" && detailsPage?.complete !== true;
  const initialDetailsLoading = canLoadDetails && !detailsHydrated &&
    detailsPage?.loading === true;
  const initialDetailsError = canLoadDetails && !detailsHydrated &&
    detailsPage?.error === true;
  const showLoadMore = canLoadDetails && detailsHydrated;
  const commandLocationRequestId = commandLocationRequest?.requestId;
  const activeStepId = items.findLast((item) =>
    isEmptyReasoning(item) || isPendingStep(item),
  )?.id;
  const stepSlots = useMemo(
    () =>
      partitionProcessSteps(steps, {
        ...(activeStepId === undefined ? {} : { activeStepId }),
        locatedItemId: commandLocationRequest?.itemId ?? null,
      }),
    [activeStepId, commandLocationRequest?.itemId, steps],
  );
  const visibleStepCount = useMemo(
    () =>
      stepSlots.reduce(
        (count, slot) =>
          count +
          (slot.type === "step"
            ? 1
            : expandedCollapsedSlots.has(slot.id)
              ? slot.steps.length
              : 0),
        0,
      ),
    [expandedCollapsedSlots, stepSlots],
  );

  const renderStep = (step: Step) => (
    <div
      className={styles.processStep}
      data-current={step.id === activeStepId || undefined}
      key={step.id}
    >
      {step.type === "images" ? (
        <ImageActivity images={step.images} onOpenLink={onOpenLink} />
      ) : step.type === "commands" ? (
        step.commands.length === 1 ? (
          <CommandActivity
            item={step.commands[0]!}
            onInspect={keepStandalone}
            {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
          />
        ) : (
          <ActivityDisclosure
            duration={formatStepDuration(resolveCommandGroupDurationMs(step.commands))}
            icon={renderCommandStepIcon(step.commands)}
            label={commandGroupTitle(step.commands)}
            status="completed"
          >
            {step.commands.map((command) => (
              <CommandActivity
                item={command}
                key={command.id}
                {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
              />
            ))}
          </ActivityDisclosure>
        )
      ) : isEmptyReasoning(step.item) ? (
        <div className={styles.thinkingRow} role="status">
          <span aria-hidden="true" className={styles.activityStepIcon}>
            <ThinkingIcon />
          </span>
          <span className={styles.processSummaryShimmer}>正在思考</span>
        </div>
      ) : (
        <ItemView
          blobUrlFactory={blobUrlFactory}
          item={step.item}
          threadId={threadId}
          {...(onOpenLink === undefined ? {} : { onOpenLink })}
          {...(onOpenDiff === undefined ? {} : { onOpenDiff })}
          {...(onOpenImage === undefined ? {} : { onOpenImage })}
          {...(onOpenTextPreview === undefined ? {} : { onOpenTextPreview })}
          {...(readThreadImage === undefined ? {} : { readThreadImage })}
        />
      )}
    </div>
  );

  const summary = useMemo(() => summarizeProcessBlock({
    deferredPlaceholder: canLoadDetails && !detailsHydrated,
    durationMs,
    isWaitingForUser: waitingForUser,
    items,
    status: groupStatus,
    workRunning,
  }), [canLoadDetails, detailsHydrated, durationMs, groupStatus, items, waitingForUser, workRunning]);

  useLayoutEffect(() => {
    // 自动化卡片也会按需读取回合详情，仅用户主动展开才能打开处理过程
    if (expandAfterLoad.current && detailsHydrated) setOpen(true);
    if (detailsHydrated || initialDetailsError) expandAfterLoad.current = false;
  }, [detailsHydrated, initialDetailsError, setOpen]);

  useEffect(() => {
    if (
      commandLocationRequest !== null &&
      items.some(({ id }) => id === commandLocationRequest.itemId)
    ) {
      keepStandalone(commandLocationRequest.itemId);
      setOpen(true);
    }
  }, [commandLocationRequestId, keepStandalone, setOpen]);

  const onUserExpandedChangeRef = useRef(onUserExpandedChange);
  onUserExpandedChangeRef.current = onUserExpandedChange;
  useEffect(() => () => {
    onUserExpandedChangeRef.current?.(false);
  }, []);

  useEffect(() => {
    if (
      turnBatchToggle === null ||
      turnBatchToggle.turnId !== turn.id ||
      turnBatchToggle.seq === lastAppliedBatchSeqRef.current
    ) {
      return;
    }
    lastAppliedBatchSeqRef.current = turnBatchToggle.seq;
    if (turnBatchToggle.expanded && canLoadDetails && !detailsHydrated) {
      expandAfterLoad.current = true;
      onUserRequestDetails?.();
      onUserExpandedChange?.(true);
      void onLoadDetails();
      return;
    }
    if (transition.targetExpandedRef.current !== turnBatchToggle.expanded) {
      onUserExpandedChange?.(turnBatchToggle.expanded);
      setUserOpen(turnBatchToggle.expanded);
    }
  }, [canLoadDetails, detailsHydrated, onLoadDetails, onUserExpandedChange, onUserRequestDetails, setUserOpen, transition.targetExpandedRef, turn.id, turnBatchToggle]);

  const toggle = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const nextExpanded = transition.prepareToggle(event.currentTarget);
    if (event.altKey) {
      event.preventDefault();
      onBatchToggleTurn(turn.id, nextExpanded);
      return;
    }
    if (nextExpanded && canLoadDetails && !detailsHydrated) {
      expandAfterLoad.current = true;
      onUserRequestDetails?.();
      onUserExpandedChange?.(true);
      void onLoadDetails();
      return;
    }
    onUserExpandedChange?.(nextExpanded);
    transition.setUserOpen(nextExpanded);
  };

  return (
    <section
      className={styles.processBlock}
      data-activity-group
      data-content-mounted={transition.contentMounted}
      data-expanded={transition.expanded}
      data-has-error={summary.hasError || undefined}
      data-status={summary.isRunning ? "inProgress" : summary.hasError ? "failed" : groupStatus}
      data-waiting={summary.isWaitingForUser || undefined}
      ref={transition.elementRef}
    >
      <button
        aria-expanded={transition.targetExpanded}
        aria-busy={initialDetailsLoading}
        className={styles.processHeader}
        data-activity-group-header
        data-running={summary.isRunning || undefined}
        data-waiting={summary.isWaitingForUser || undefined}
        disabled={initialDetailsLoading}
        onClick={toggle}
        ref={headerRef}
        type="button"
      >
        {summary.hasError && !summary.isRunning ? (
          <span aria-hidden="true" className={styles.processErrorIcon}>
            <AlertStepIcon size={14} />
          </span>
        ) : null}
        <ProcessTickerText
          shimmer={summary.isRunning && !summary.isWaitingForUser}
          text={summary.label}
        />
        {summary.additions > 0 || summary.deletions > 0 ? (
          <>
            {" "}
            <span className={styles.processDiffStats}>
              {summary.additions > 0 ? (
                <span className={styles.fileChangeAdd}>+{summary.additions}</span>
              ) : null}
              {summary.additions > 0 && summary.deletions > 0 ? " " : null}
              {summary.deletions > 0 ? (
                <span className={styles.fileChangeRemove}>−{summary.deletions}</span>
              ) : null}
            </span>
          </>
        ) : null}
        {summary.failedCount > 0 ? (
          <>
            {" "}
            <span className={styles.processErrorBadge}>
              · {summary.failedCount} 项失败
            </span>
          </>
        ) : summary.hasError && !summary.isRunning && summary.label !== "执行失败" ? (
          <>
            {" "}
            <span className={styles.processErrorBadge}>· 执行失败</span>
          </>
        ) : null}
        {summary.durationText !== null ? (
          <>
            {" "}
            <span className={styles.processDuration}>· {summary.durationText}</span>
          </>
        ) : null}
        {initialDetailsLoading ? (
          <>
            {" "}
            <span className={styles.processLoadState} role="status">
              正在加载
            </span>
          </>
        ) : initialDetailsError ? (
          <>
            {" "}
            <span
              className={styles.processLoadState}
              data-status="error"
              role="alert"
            >
              加载失败，点击重试
            </span>
          </>
        ) : null}
        <span aria-hidden="true" className={styles.processChevron}>
          <ChevronRightIcon size={13} />
        </span>
      </button>
      {transition.contentMounted ? (
        <div className={styles.processSize}>
          <div className={styles.processClip}>
            <div className={styles.processPanel} data-visible={transition.contentVisible}>
              {stepSlots.map((slot) =>
                slot.type === "step" ? (
                  renderStep(slot.step)
                ) : (
                  <CollapsedProcessSteps
                    key={slot.id}
                    onExpandedChange={(expanded) =>
                      handleCollapsedSlotChange(slot.id, expanded)
                    }
                    renderStep={renderStep}
                    steps={slot.steps}
                  />
                ),
              )}
              {showLoadMore ? (
                <button
                  className={styles.activityGroupLoadMore}
                  aria-busy={detailsPage?.loading === true}
                  disabled={detailsPage?.loading === true}
                  onClick={() => {
                    transition.pauseForDetails?.();
                    void onLoadDetails();
                  }}
                  type="button"
                >
                  {detailsPage?.loading === true
                    ? "正在加载更多活动"
                    : detailsPage?.error === true
                      ? "重试加载更多活动"
                      : "加载更多活动"}
                </button>
              ) : null}
              {visibleStepCount > PROCESS_BOTTOM_COLLAPSE_THRESHOLD ? (
                <button
                  className={styles.processCollapseFooter}
                  onClick={() => {
                    const header = headerRef.current;
                    if (header !== null) {
                      transition.prepareToggle(header);
                    }
                    onUserExpandedChange?.(false);
                    transition.setUserOpen(false);
                  }}
                  type="button"
                >
                  收起处理过程
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function CollapsedProcessSteps({
  onExpandedChange,
  renderStep,
  steps,
}: {
  readonly onExpandedChange: (expanded: boolean) => void;
  readonly renderStep: (step: Step) => ReactNode;
  readonly steps: readonly Step[];
}) {
  const transition = useCollapsibleContent(false);
  const toggle = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const nextExpanded = transition.prepareToggle(event.currentTarget);
    onExpandedChange(nextExpanded);
    transition.setUserOpen(nextExpanded);
  };

  return (
    <div
      className={styles.processMiddleCollapse}
      data-expanded={transition.expanded}
      data-process-middle-collapse
      ref={transition.elementRef as RefObject<HTMLDivElement | null>}
    >
      <button
        aria-expanded={transition.targetExpanded}
        className={styles.processMiddleToggle}
        onClick={toggle}
        type="button"
      >
        <span aria-hidden="true" className={styles.processMiddleChevron}>
          <ChevronRightIcon size={12} />
        </span>
        <span>
          {transition.targetExpanded
            ? `收起中间 ${steps.length} 个步骤`
            : `展开其余 ${steps.length} 个步骤`}
        </span>
      </button>
      {transition.contentMounted ? (
        <div className={styles.processMiddleSize}>
          <div className={styles.processMiddleClip}>
            <div
              className={styles.processMiddleContent}
              data-visible={transition.contentVisible}
            >
              {steps.map(renderStep)}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ImageActivity({
  images,
  onOpenLink,
}: {
  readonly images: readonly Extract<ThreadItem, { type: "imageView" }>[];
  readonly onOpenLink: ConversationViewProps["onOpenLink"];
}) {
  const { client, cwd } = useContext(MarkdownFileContext);
  const duration = formatStepDuration(resolveStepDurationMs({ type: "images", images }));
  return (
    <ActivityDisclosure
      duration={duration}
      icon={<ImageStepIcon />}
      initiallyExpanded
      label={`查看了 ${images.length} 张图片`}
      status="completed"
    >
      <div className={styles.activityImages}>
        {images.map(({ id, path }) => {
          // imageView 只携带服务器文件路径，不能把它当作可自动下载的外部 URL
          const source = path.replace(/%/gu, "%25").replace(/#/gu, "%23");
          const file = resolveLink(source, cwd).type === "file";
          const name = pathName(path);
          return client !== null && file ? (
            <div className={styles.activityImage} key={id}>
              <MarkdownImage
                alt={name}
                source={source}
                title={path}
                insideLink={false}
                showLabelInStatus={false}
                {...(onOpenLink === undefined ? {} : { onOpenLink })}
              />
              <span {...overflowTitleProps}>{name}</span>
            </div>
          ) : (
            <ActivityLine
              key={id}
              label={`查看图片 · ${path}`}
              {...(!file || onOpenLink === undefined ? {} : { onClick: () => onOpenLink(source) })}
              status="notice"
            />
          );
        })}
      </div>
    </ActivityDisclosure>
  );
}

function CommandActivity({
  item,
  onInspect,
  onOpenTextPreview,
}: {
  readonly item: CommandExecutionItem;
  readonly onInspect?: (id: string) => void;
  readonly onOpenTextPreview?: (request: TextPreviewRequest) => void;
}) {
  const status = commandStatus(item);
  const label = commandActivityTitle(item);
  const hasEvents = useHasToolEvents(item.id);
  const commandHasNewline = /[\r\n]/u.test(item.command);
  const alwaysShowCommand =
    (!commandTitleIncludesCommand(item) || commandHasNewline) &&
    item.command.trim() !== "";
  const paths = new Set(item.commandActions.flatMap(action =>
    action.type === "read" && action.path && action.path !== item.cwd &&
    !label.includes(action.path) && !item.command.includes(action.path) ? [action.path] : [],
  ));
  const output = item.aggregatedOutput;
  const hasOutput = Boolean(output?.trim());
  const failure = useMemo(() => {
    if (status !== "failed") return "";
    const firstLine = parseAnsiOutput(output?.slice(0, 512) ?? "")
      .map(token => token.text).join("").trim().split(/[\r\n]/u, 1)[0];
    return [item.exitCode == null ? null : `退出码 ${item.exitCode}`, firstLine]
      .filter(Boolean).join(" · ");
  }, [status, output, item.exitCode]);
  const duration = formatStepDuration(resolveItemDurationMs(item));
  return (
    <ActivityDisclosure
      command={item}
      description={failure}
      duration={duration}
      icon={renderCommandStepIcon([item])}
      label={label}
      onExpand={() => onInspect?.(item.id)}
      status={status}
    >
      {({ titleTruncated }) => {
        const showCommand =
          (alwaysShowCommand || titleTruncated) && item.command.trim() !== "";
        const commandSection = showCommand
          ? {
              text: item.command,
              title: label,
              subtitle: item.cwd || null,
            }
          : null;
        const outputSection = hasOutput
          ? {
              text: output!,
              ansi: true,
              previewMode: "tail" as const,
              label: "命令输出",
              title: `${label} · 输出`,
              subtitle: item.cwd || null,
            }
          : null;
        if (!paths.size && commandSection === null && outputSection === null && !hasEvents) {
          return null;
        }
        return (
          <>
            {paths.size ? (
              <dl className={styles.commandDetails}>
                <dt>路径</dt>
                <dd>{[...paths].map(path => <code key={path}>{path}</code>)}</dd>
              </dl>
            ) : null}
            {commandSection !== null || outputSection !== null ? (
              <WorkflowCodeCard
                command={commandSection}
                output={outputSection}
                {...(onOpenTextPreview === undefined
                  ? {}
                  : { onOpenPreview: onOpenTextPreview })}
              />
            ) : null}
            {hasEvents ? <ToolEvents itemId={item.id} /> : null}
          </>
        );
      }}
    </ActivityDisclosure>
  );
}

function UserShellActivity({ item }: { readonly item: CommandExecutionItem }) {
  const output = item.aggregatedOutput?.trim().length === 0
    ? null
    : item.aggregatedOutput ?? null;
  const transition = useCollapsibleContent(true);
  const hasEvents = useHasToolEvents(item.id);
  const hasDetails = output !== null || hasEvents;
  const status = userShellStatus(item);
  const command = commandDisplayText(item.command, item.commandActions);
  const toggle = (event: ReactMouseEvent<HTMLButtonElement>) => {
    transition.setUserOpen(transition.prepareToggle(event.currentTarget));
  };
  const header = (
    <>
      <span className={styles.userShellIcon}><TerminalIcon /></span>
      <code>{command}</code>
      <span className={styles.userShellStatus}>{status}</span>
      {hasDetails ? (
        <span aria-hidden="true" className={styles.userShellChevron}><ChevronRightIcon size={14} /></span>
      ) : null}
    </>
  );

  return (
    <section
      className={styles.userShell}
      ref={transition.elementRef}
      data-command-item-id={item.id}
      data-expanded={hasDetails && transition.expanded}
      data-status={item.status}
    >
      {hasDetails ? (
        <button
          aria-expanded={transition.targetExpanded}
          aria-label={`${command}，${status}`}
          className={styles.userShellHeader}
          onClick={toggle}
          type="button"
        >
          {header}
        </button>
      ) : (
        <div className={styles.userShellHeader} tabIndex={0}>{header}</div>
      )}
      {hasDetails && transition.contentMounted ? (
        <div className={styles.userShellOutputSize}>
          <div className={styles.userShellOutputClip}>
            <div
              className={styles.userShellOutput}
              data-visible={transition.contentVisible}
            >
              {output !== null ? <AnsiCommandOutput output={output} /> : null}
              <ToolEvents itemId={item.id} />
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function ReasoningActivity({
  item,
  onOpenLink,
}: {
  readonly item: ReasoningItem;
  readonly onOpenLink?: (link: string) => void;
}) {
  const summary = reasoningParts(item.summary);
  const content = reasoningParts(item.content);
  const duration = formatStepDuration(resolveItemDurationMs(item));
  return (
    <ActivityDisclosure
      ariaLabel={summary.length === 0 ? "思考内容" : reasoningAccessibleLabel(summary)}
      duration={duration}
      icon={<ThinkingIcon />}
      label={summary.length === 0 ? "思考内容" : <ReasoningTitle parts={summary} />}
      status="notice"
    >
      {({ titleTruncated }) => {
        if (content.length > 0) {
          return content.map((part, index) => (
            <SafeMarkdown
              {...(onOpenLink === undefined ? {} : { onOpenLink })}
              key={index}
              source={part}
            />
          ));
        }
        if (titleTruncated && summary.length > 0) {
          return summary.map((part, index) => (
            <SafeMarkdown
              {...(onOpenLink === undefined ? {} : { onOpenLink })}
              key={index}
              source={part}
            />
          ));
        }
        return null;
      }}
    </ActivityDisclosure>
  );
}

function ReasoningTitle({ parts }: { readonly parts: readonly string[] }) {
  return (
    <span className={styles.reasoningTitle}>
      {parts.map((part, index) => (
        <span className={styles.reasoningTitleLine} data-activity-title-line key={index}>
          <SafeMarkdown source={part} variant="compact" />
        </span>
      ))}
    </span>
  );
}

function FileChangeActivity({
  item,
  onOpenDiff,
}: {
  readonly item: FileChangeItem;
  readonly onOpenDiff?: (path: string, diff: string) => void;
}) {
  const failed = item.status === "failed" || item.status === "declined";
  const stepDuration = formatStepDuration(resolveItemDurationMs(item));
  return (
    <div className={styles.fileChanges}>
      {item.changes.map((change, index) => {
        const movedTo = change.kind.type === "update"
          ? change.kind.move_path ?? null
          : null;
        const path = movedTo === null
          ? change.path
          : `${change.path} → ${movedTo}`;
        const verb = fileChangeVerb(item.status, change.kind.type, movedTo !== null);
        const stats = fileChangeStats(change);
        const statsText = formatFileChangeStats(stats);
        const label = `${verb} ${path}`;
        const rowDuration = index === 0 ? stepDuration : null;
        const content = (
          <>
            <span aria-hidden="true" className={styles.activityStepIcon}>
              {failed ? <AlertStepIcon /> : <FileEditIcon />}
            </span>
            <span className={styles.fileChangeTitle}>
              <strong>{verb}</strong>
              <code {...overflowTitleProps}>{path}</code>
            </span>
            {stats !== null || rowDuration !== null ? (
              <span className={styles.fileChangeMeta}>
                {stats === null ? null : (
                  <span aria-hidden="true" className={styles.fileChangeStats}>
                    {stats.kind === "add" ? (
                      <span className={styles.fileChangeAdd}>+{stats.additions}</span>
                    ) : stats.kind === "delete" ? (
                      <span className={styles.fileChangeRemove}>−{stats.deletions}</span>
                    ) : (
                      <>
                        <span className={styles.fileChangeAdd}>+{stats.additions}</span>
                        {" "}
                        <span className={styles.fileChangeRemove}>−{stats.deletions}</span>
                      </>
                    )}
                  </span>
                )}
                {rowDuration === null ? null : (
                  <span className={styles.activityStepDuration}>{rowDuration}</span>
                )}
              </span>
            ) : null}
          </>
        );
        const key = `${change.path}:${movedTo ?? ""}:${change.kind.type}`;
        if (onOpenDiff === undefined) {
          return (
            <div className={styles.fileChangeRow} data-status={item.status} key={key}>
              {content}
            </div>
          );
        }
        return (
          <button
            aria-label={`${label} ${statsText}`.trim()}
            className={styles.fileChangeRow}
            data-status={item.status}
            key={key}
            onClick={() => onOpenDiff(movedTo ?? change.path, change.diff)}
            type="button"
          >
            {content}
          </button>
        );
      })}
      <ToolEvents itemId={item.id} />
    </div>
  );
}

function ActivityDisclosure({
  ariaLabel,
  children,
  command,
  description,
  duration,
  icon,
  initiallyExpanded = false,
  label,
  onExpand,
  status,
}: {
  readonly ariaLabel?: string;
  readonly children?:
    | ReactNode
    | ((info: { readonly titleTruncated: boolean }) => ReactNode);
  readonly command?: CommandExecutionItem;
  readonly description?: string;
  readonly duration?: string | null;
  readonly icon?: ReactNode;
  readonly initiallyExpanded?: boolean;
  readonly label: ReactNode;
  readonly onExpand?: () => void;
  readonly status: string;
}) {
  const transition = useCollapsibleContent(initiallyExpanded);
  const [titleTruncated, setTitleTruncated] = useState(false);
  const titleRef = useRef<HTMLSpanElement>(null);
  const resolvedChildren =
    typeof children === "function" ? children({ titleTruncated }) : children;
  const hasDetails = Children.toArray(resolvedChildren).length > 0;
  const multiline = typeof label === "string" && /[\r\n]/u.test(label.trim());
  const failureDetail = command && transition.expanded
    ? (command.exitCode == null ? "" : `退出码 ${command.exitCode}`)
    : description;
  const expandable = transition.targetExpanded || hasDetails || titleTruncated || multiline;

  const measureTitle = useCallback(() => {
    const title = titleRef.current;
    if (title === null) {
      return;
    }
    const lineElements = Array.from(
      title.querySelectorAll<HTMLElement>("[data-activity-title-line]"),
    );
    if (lineElements.length === 0) {
      const truncated = title.scrollWidth > title.clientWidth;
      if (truncated) title.dataset.truncated = "true";
      else delete title.dataset.truncated;
      setTitleTruncated((current) => (current === truncated ? current : truncated));
      return;
    }
    delete title.dataset.truncated;
    let anyTruncated = false;
    for (const line of lineElements) {
      const truncated = line.scrollWidth > line.clientWidth;
      if (truncated) {
        line.dataset.truncated = "true";
        anyTruncated = true;
      } else {
        delete line.dataset.truncated;
      }
    }
    setTitleTruncated((current) => (current === anyTruncated ? current : anyTruncated));
  }, []);

  useLayoutEffect(() => {
    measureTitle();
  });

  useEffect(() => {
    const title = titleRef.current;
    if (title === null) {
      return;
    }
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(measureTitle);
    observer?.observe(title);
    for (const line of title.querySelectorAll<HTMLElement>("[data-activity-title-line]")) {
      observer?.observe(line);
    }
    window.addEventListener("resize", measureTitle);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measureTitle);
    };
  }, [expandable, measureTitle]);

  const toggle = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const nextExpanded = transition.prepareToggle(event.currentTarget);
    if (nextExpanded) onExpand?.();
    transition.setUserOpen(nextExpanded);
  };

  const showDescription = Boolean(description) && status !== "failed";
  const showDuration = Boolean(duration);
  const title = (
    <>
      {icon === undefined ? null : (
        <span aria-hidden="true" className={styles.activityStepIcon}>{icon}</span>
      )}
      <span className={styles.activityRowTitle} data-activity-title ref={titleRef}>
        {label}
      </span>
      {showDescription || showDuration ? (
        <>
          {" "}
          <span className={styles.activityRowMeta}>
            {showDescription ? (
              <span className={styles.activityDescription}>{description}</span>
            ) : null}
            {showDuration ? (
              <span className={styles.activityStepDuration}>{duration}</span>
            ) : null}
          </span>
        </>
      ) : null}
      {expandable ? (
        <span aria-hidden="true" className={styles.activityRowChevron}>
          <ChevronRightIcon size={13} />
        </span>
      ) : null}
      {failureDetail && status === "failed" ? (
        <>
          {" "}
          <span className={styles.activityFailureDetail}>{failureDetail}</span>
        </>
      ) : null}
    </>
  );

  return (
    <section
      className={styles.activityDisclosure}
      ref={transition.elementRef}
      data-command-item-id={command?.id}
      data-expanded={transition.expanded}
      data-status={status}
    >
      {expandable ? (
        <button
          {...(ariaLabel === undefined ? {} : { "aria-label": ariaLabel })}
          aria-expanded={transition.targetExpanded}
          className={styles.activityRowHeader}
          onClick={toggle}
          type="button"
        >
          {title}
        </button>
      ) : (
        <div className={styles.activityRowHeader} tabIndex={command ? -1 : undefined}>{title}</div>
      )}
      {command && <CopyButton label="复制命令" value={command.command} />}
      {hasDetails && transition.contentMounted ? (
        <div className={styles.activityDetailSize}>
          <div className={styles.activityDetailClip}>
            <div className={styles.activityDetail} data-activity-detail data-visible={transition.contentVisible}>
              {resolvedChildren}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function ActivityLine({
  duration,
  icon,
  label,
  onClick,
  status,
}: {
  readonly duration?: string | null;
  readonly icon?: ReactNode;
  readonly label: string;
  readonly onClick?: () => void;
  readonly status: string;
}) {
  const content = (
    <>
      {icon === undefined ? null : (
        <span aria-hidden="true" className={styles.activityStepIcon}>{icon}</span>
      )}
      <span className={styles.activityLineText} {...overflowTitleProps}>{label}</span>
      {duration ? (
        <>
          {" "}
          <span className={styles.activityStepDuration}>{duration}</span>
        </>
      ) : null}
    </>
  );
  if (onClick !== undefined) {
    return (
      <button
        className={styles.activityLine}
        data-status={status}
        onClick={onClick}
        type="button"
      >
        {content}
      </button>
    );
  }
  return (
    <div className={styles.activityLine} data-status={status}>
      {content}
    </div>
  );
}

function TimelineRecord({ label, detail }: { readonly label: string; readonly detail?: string }) {
  return <div className={styles.timeline}><span>{label}</span>{detail ? <p>{detail}</p> : null}</div>;
}

function UnknownItem({
  item,
  onOpenTextPreview,
}: {
  readonly item: never;
  readonly onOpenTextPreview?: (request: TextPreviewRequest) => void;
}) {
  return (
    <ActivityDisclosure
      icon={<InfoStepIcon />}
      label="未知活动"
      status="notice"
    >
      <StructuredPayloadCard
        copyLabel="复制原始 JSON"
        label="原始 JSON"
        value={item}
        {...(onOpenTextPreview === undefined ? {} : { onOpenPreview: onOpenTextPreview })}
      />
    </ActivityDisclosure>
  );
}

function MessageActionButton({
  icon,
  label,
  onClick,
}: {
  readonly icon: ReactNode;
  readonly label: string;
  readonly onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className={styles.messageActionButton}
      onClick={onClick}
      type="button"
    >
      {icon}
      <span aria-hidden="true" className={styles.messageActionTooltip}>{label}</span>
    </button>
  );
}

function CopyButton({
  alternateValue,
  label,
  value,
}: {
  readonly alternateValue?: () => string;
  readonly label: string;
  readonly value: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      aria-label={label}
      className={styles.messageActionButton}
      onClick={(event) => {
        void copyText(event.shiftKey && alternateValue !== undefined ? alternateValue() : value).then((success) => {
          if (success) {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1_500);
          }
        });
      }}
      type="button"
    >
      <CopyIcon copied={copied} />
      <span aria-hidden="true" className={styles.messageActionTooltip}>
        {copied ? "已复制" : "复制"}
      </span>
      <span aria-live="polite" className={styles.visuallyHidden}>
        {copied ? `${label}成功` : ""}
      </span>
    </button>
  );
}

function CopyIcon({ copied }: { readonly copied: boolean }) {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      {copied ? (
        <path d="m6 12 4 4 8-9" />
      ) : (
        <>
          <rect height="12" rx="2" width="12" x="8" y="8" />
          <path d="M16 6V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1" />
        </>
      )}
    </svg>
  );
}

function ContinueInNewThreadIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <line x1="6" x2="6" y1="3" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </svg>
  );
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

function conversationRows(
  turns: readonly ThreadTurn[],
  hasActionError: boolean,
  turnDetailsEnabled: boolean,
  turnItemPages: ReadonlyMap<string, TurnItemPageState>,
  supplements: ThreadWorkflow | undefined,
): readonly ConversationRow[] {
  const rows: ConversationRow[] = [];
  if (hasActionError) {
    rows.push({ key: "action-error", type: "actionError" });
  }
  if (turns.length === 0) {
    rows.push({ key: "empty", type: "empty" });
    return rows;
  }
  turns.forEach((turn, turnIndex) => {
    const { items, approvals } = projectWorkflow(turn, supplements?.get(turn.id));
    const segments = [...groupTurnItems(
      items,
      turn.status === "inProgress",
    )];
    const page = turnItemPages.get(turn.id);
    const standaloneUserShellProjection =
      turn.itemsView === "notLoaded" &&
      turn.items.length > 0 &&
      turn.items.every(isUserShellCommand);
    const hostsTurnDetails =
      turnDetailsEnabled &&
      turn.status !== "inProgress" &&
      !standaloneUserShellProjection &&
      (turn.itemsView !== "full" || page !== undefined);
    const canLoadTurnDetails =
      hostsTurnDetails &&
      turn.itemsView !== "full" &&
      page?.complete !== true;
    const firstUserSegment = segments.findIndex(
      (segment) => segment.type === "item" && segment.item.type === "userMessage",
    );
    const deferredActivitiesIndex = canLoadTurnDetails
      ? firstUserSegment < 0 ? 0 : firstUserSegment + 1
      : -1;
    // 实时回合转为分页摘要时保留首个工作流及其内部展开状态
    let firstProcessIndex = turnDetailsEnabled
      ? segments.findIndex((segment) => segment.type === "activities")
      : -1;
    if (canLoadTurnDetails && firstProcessIndex < 0) {
      const previousSegment = deferredActivitiesIndex > 0
        ? segments[deferredActivitiesIndex - 1]
        : undefined;
      const anchorId = previousSegment?.type === "item"
        ? previousSegment.item.id
        : "start";
      segments.splice(deferredActivitiesIndex, 0, {
        type: "activities",
        anchorId,
        items: [],
        workRunning: false,
      });
      firstProcessIndex = deferredActivitiesIndex;
    }
    const hasFinalAnswer = segments.some(
      (segment) => segment.type === "item" && isVisibleFinalAnswer(segment.item),
    );
    const processBlockIndices: number[] = [];
    segments.forEach((segment, index) => {
      if (segment.type === "activities") {
        processBlockIndices.push(index);
      }
    });
    const processBlockCountInTurn = processBlockIndices.length;
    const firstProcessBlockSegmentIndex = processBlockIndices[0] ?? -1;
    const lastProcessBlockSegmentIndex = processBlockIndices.at(-1) ?? -1;
    const flowUnits = groupTurnSegments(segments);
    const hasCollapsibleWorkGroup = flowUnits.some(
      (unit) => unit.type === "workGroup" && unit.collapsible,
    );
    const turnWorkSummaryDurationText =
      !hasCollapsibleWorkGroup &&
      turn.status !== "inProgress" &&
      processBlockCountInTurn >= 2
        ? formatBlockDuration(
            resolveTurnWorkDurationMs({
              approvals,
              hasFinalAnswer,
              nowServerMs: 0,
              segments,
              turn,
            }),
          )
        : null;
    const usedRowIdentities = new Set<string>();
    const claimRowIdentity = (baseIdentity: string) => {
      let identity = baseIdentity;
      let suffix = 1;
      while (usedRowIdentities.has(identity)) {
        identity = `${baseIdentity}-${suffix++}`;
      }
      usedRowIdentities.add(identity);
      return identity;
    };
    const usedSegmentIdentities = new Set<string>();
    const claimSegmentIdentity = (segment: TurnSegment, segmentIndex: number) => {
      // 加载历史详情可能在首个过程块前插入进度说明，保持入口和实际标题为同一个节点
      const baseIdentity = segment.type === "item"
        ? segment.item.id
        : segmentIndex === firstProcessIndex ? "turn-details" : `activities-${segment.anchorId}`;
      let identity = baseIdentity;
      let suffix = 1;
      while (usedSegmentIdentities.has(identity)) {
        identity = `${baseIdentity}-${suffix++}`;
      }
      usedSegmentIdentities.add(identity);
      return identity;
    };

    let workGroupOrderInTurn = 0;
    flowUnits.forEach((unit, unitIndex) => {
      if (unit.type === "exposed") {
        const { segment, segmentIndex } = unit;
        const identity = claimRowIdentity(claimSegmentIdentity(segment, segmentIndex));
        const nextSegment = segments[segmentIndex + 1];
        const nextDirectItem = nextSegment?.type === "item" ? nextSegment.item : null;
        rows.push({
          key: `${turn.id}:segment:${identity}`,
          type: "segment",
          firstInTurn: unitIndex === 0,
          hasFinalAnswer,
          hostsTurnDetails: false,
          isFirstProcessBlockInTurn: false,
          isLastSegmentInTurn: segmentIndex === segments.length - 1,
          isLatestTurn: turnIndex === turns.length - 1,
          isOnlyProcessBlockInTurn: processBlockCountInTurn === 1,
          nextDirectItem,
          approvals,
          segment,
          turn,
        });
        return;
      }

      const groupIdentity = claimRowIdentity(`work-group:${unit.anchorId}`);
      const isFirstWorkGroupInTurn = workGroupOrderInTurn === 0;
      workGroupOrderInTurn += 1;
      const segmentEntries: WorkGroupSegmentEntry[] = unit.segments.map((segment, indexInGroup) => {
        const segmentIndex = unit.segmentIndices[indexInGroup]!;
        const identity = claimSegmentIdentity(segment, segmentIndex);
        const nextSegment = segments[segmentIndex + 1];
        const nextDirectItem = nextSegment?.type === "item" ? nextSegment.item : null;
        return {
          key: `${turn.id}:segment:${identity}`,
          segment,
          hostsTurnDetails: hostsTurnDetails && segmentIndex === firstProcessIndex,
          isFirstProcessBlockInTurn: segmentIndex === firstProcessBlockSegmentIndex,
          isLastSegmentInTurn: segmentIndex === segments.length - 1,
          isOnlyProcessBlockInTurn: processBlockCountInTurn === 1,
          nextDirectItem,
        };
      });
      rows.push({
        key: `${turn.id}:${groupIdentity}`,
        type: "workGroup",
        anchorId: unit.anchorId,
        approvals,
        collapsible: unit.collapsible,
        firstInTurn: unitIndex === 0,
        hasFinalAnswer,
        isFirstWorkGroupInTurn,
        isLatestTurn: turnIndex === turns.length - 1,
        nextDirectItem: unit.nextDirectItem,
        processBlockCountInTurn,
        readingItemId: workGroupReadingItemId(segmentEntries),
        segmentEntries,
        turn,
      });
      if (
        turnWorkSummaryDurationText !== null &&
        unit.segmentIndices.includes(lastProcessBlockSegmentIndex)
      ) {
        rows.push({
          key: `${turn.id}:turn-work-summary`,
          type: "turnWorkSummary",
          turnId: turn.id,
          status: turn.status,
          durationText: turnWorkSummaryDurationText,
        });
      }
    });
  });
  return rows;
}

function workGroupReadingItemId(
  entries: readonly WorkGroupSegmentEntry[],
): string | undefined {
  for (const entry of entries) {
    if (entry.segment.type === "item") {
      return entry.segment.item.id;
    }
    const firstItem = entry.segment.items[0];
    if (firstItem !== undefined) {
      return firstItem.id;
    }
  }
  return undefined;
}

function historyQuestionItems(rows: readonly ConversationRow[]): readonly HistoryQuestion[] {
  const questions: HistoryQuestion[] = [];
  // 逆序扫描，保留同回合内当前问题到下一问题之间的首条最终回答
  let answerSource: string | null = null;
  let currentTurnId: string | null = null;
  for (let rowIndex = rows.length - 1; rowIndex >= 0; rowIndex -= 1) {
    const row = rows[rowIndex]!;
    if (row.type !== "segment") continue;
    if (row.turn.id !== currentTurnId) {
      currentTurnId = row.turn.id;
      answerSource = null;
    }
    const item = row.segment.item;
    if (isFinalAnswer(item)) {
      answerSource = item.text;
    } else if (item.type === "userMessage") {
      questions.push({
        answerSource,
        itemId: item.id,
        questionSource: item.content.map(userInputText).join(" "),
        rowIndex,
      });
      answerSource = null;
    }
  }
  return questions.reverse();
}

// 底部内边距仅用于圆角外的绘制，不计入完整可读的消息视口
function conversationViewportHeight(scroller: HTMLElement): number {
  const paddingBottom = Number.parseFloat(getComputedStyle(scroller).paddingBottom);
  return Math.max(
    0,
    scroller.clientHeight - (Number.isFinite(paddingBottom) ? paddingBottom : 0),
  );
}

function conversationViewportBottom(scroller: HTMLElement): number {
  return scroller.getBoundingClientRect().bottom
    - Number.parseFloat(getComputedStyle(scroller).paddingBottom);
}

function conversationListTop(scroller: HTMLElement): number {
  const list = scroller.querySelector<HTMLElement>("[data-conversation-list]");
  if (list === null) {
    return 0;
  }
  const listRect = list.getBoundingClientRect();
  if (listRect.height > 0 || listRect.top !== 0) {
    return scroller.scrollTop + listRect.top - scroller.getBoundingClientRect().top;
  }
  return list.offsetTop;
}

function conversationItemElement(
  scroller: HTMLElement,
  itemId: string,
): HTMLElement | null {
  return Array.from(
    scroller.querySelectorAll<HTMLElement>("[data-item-id]"),
  ).find((element) => element.dataset.itemId === itemId) ?? null;
}

function turnActivityHeaderIsAboveViewport(
  scroller: HTMLElement,
  turnId: string,
): boolean {
  const turnRows = Array.from(
    scroller.querySelectorAll<HTMLElement>("[data-turn-id]"),
  ).filter((row) => row.dataset.turnId === turnId);
  const headers = turnRows.flatMap((row) =>
    Array.from(
      row.querySelectorAll<HTMLElement>(
        "[data-activity-group-header], [data-work-group-header]",
      ),
    ),
  );
  const header = headers.at(-1);
  if (header === undefined) {
    return false;
  }
  const headerRect = header.getBoundingClientRect();
  return headerRect.height > 0 &&
    headerRect.bottom <= scroller.getBoundingClientRect().top;
}

function initialQuestionTop(scroller: HTMLElement): number {
  return conversationListTop(scroller) + FIRST_TURN_ROW_PADDING;
}

function singleLinePreview(value: string): string {
  return value.replace(/\s+/gu, " ").trim();
}

function userInputText(input: Extract<ThreadItem, { type: "userMessage" }>["content"][number]): string {
  switch (input.type) {
    case "text": return input.text;
    case "skill": return `$${input.name}`;
    case "mention": return `@${input.name}`;
    case "image": return "[图片]";
    case "localImage": return `[图片 ${pathName(input.path)}]`;
    case "audio": return "[音频]";
    case "localAudio": return `[音频 ${pathName(input.path)}]`;
  }
}

function pathName(path: string): string {
  return path.split(/[\\/]/u).at(-1) || "图片";
}

function userShellStatus(item: CommandExecutionItem): string {
  const duration = typeof item.durationMs === "number"
    ? ` · ${formatDuration(item.durationMs)}`
    : "";
  switch (item.status) {
    case "completed":
      return `已完成${duration}`;
    case "declined":
      return `未执行${duration}`;
    case "failed":
      return `${
        typeof item.exitCode === "number"
          ? `退出码 ${item.exitCode}`
          : "运行失败"
      }${duration}`;
    case "inProgress":
      return `正在运行${duration}`;
  }
}

function reasoningAccessibleLabel(parts: readonly string[]): string {
  return parts
    .map((part) => markdownToPlainText(part).replace(/\s+/gu, " "))
    .filter((part) => part.length > 0)
    .join(" ");
}

function toolActivityLabel(
  label: string,
  status: string,
): string {
  const statusLabel = {
    completed: "完成",
    declined: "已拒绝",
    failed: "失败",
    inProgress: "进行中",
  }[status];
  return statusLabel === undefined ? label : `${label} · ${statusLabel}`;
}

function formatDuration(
  durationMs: number,
  precision: "auto" | "seconds" = "auto",
): string {
  if (precision === "auto" && durationMs < 1_000) {
    return `${durationMs} 毫秒`;
  }
  const totalSeconds = Math.round(durationMs / 1_000);
  if (totalSeconds < 60) {
    return precision === "auto" && durationMs < 10_000
      ? `${(durationMs / 1_000).toFixed(1)} 秒`
      : `${totalSeconds} 秒`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds === 0 ? `${minutes} 分钟` : `${minutes} 分 ${seconds} 秒`;
}

function isReducedMotion(): boolean {
  return typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function expandTransitionDuration(): number {
  return isReducedMotion() ? 0 : EXPAND_SIZE_MS;
}

function collapseHideDuration(): number {
  return isReducedMotion() ? 0 : COLLAPSE_HIDE_MS;
}

function collapseSizeDuration(): number {
  return isReducedMotion() ? 0 : COLLAPSE_SIZE_MS;
}

function formatTurnTime(timestamp: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
  }).format(timestamp);
}

function formatRelativeTime(completedAt: Date, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - completedAt.getTime());
  if (diffMs < 30 * 60 * 1000) {
    const mins = Math.floor(diffMs / (60 * 1000));
    return mins <= 0 ? "刚刚" : `${mins}分钟之前`;
  } else if (diffMs < 24 * 60 * 60 * 1000) {
    const hours = Math.floor(diffMs / (60 * 60 * 1000));
    return hours <= 0 ? "1小时之前" : `${hours}小时之前`;
  } else {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${completedAt.getFullYear()}-${pad(completedAt.getMonth() + 1)}-${pad(completedAt.getDate())} ${pad(completedAt.getHours())}:${pad(completedAt.getMinutes())}`;
  }
}
