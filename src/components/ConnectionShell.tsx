import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import type {
  ProjectThreadPage,
  ServerThreadsPhase,
  ThreadSummary,
} from "../app/useServerThreads";
import type { ReconnectViewState } from "../app/useConfiguredServerConnection";
import type { ConnectionPhase } from "../store/connectionSlice";
import { RecentThreads, type ThreadListView } from "./RecentThreads";
import {
  ComposeIcon,
  GroupIcon,
  MenuIcon,
  MoreIcon,
  RefreshIcon,
  SearchIcon,
  ServerIcon,
  SidebarCollapseIcon,
} from "./SidebarIcons";
import { WindowControls } from "./WindowControls";
import { FullscreenButton } from "./FullscreenButton";
import { isEscapeDismissal } from "./keyboardEvents";
import { closingLayerProps, usePresence } from "./usePresence";
import overlayMotion from "./OverlayMotion.module.css";
import styles from "./ConnectionShell.module.css";

export type { ConnectionPhase } from "../store/connectionSlice";

interface ConnectionShellProps {
  phase: ConnectionPhase;
  detail?: string;
  serverControl?: ReactNode;
  threads?: readonly ThreadSummary[];
  pinnedThreads?: readonly ThreadSummary[];
  threadListPhase?: ServerThreadsPhase;
  threadListError?: string | null;
  currentThreadId?: string | null;
  draftThreadIds?: ReadonlySet<string>;
  hasMoreThreads?: boolean;
  hasMorePinnedThreads?: boolean;
  loadingMoreThreads?: boolean;
  loadingMorePinnedThreads?: boolean;
  refreshingThreads?: boolean;
  pendingThreadIds?: readonly string[];
  pendingResultThreadIds?: ReadonlySet<string>;
  removingThreadIds?: readonly string[];
  archiveNotices?: readonly ThreadSummary[];
  archivedThreads?: readonly ThreadSummary[];
  archivedThreadListPhase?: ServerThreadsPhase;
  archivedThreadListError?: string | null;
  hasMoreArchivedThreads?: boolean;
  loadingMoreArchivedThreads?: boolean;
  refreshingArchivedThreads?: boolean;
  backgroundCommandCounts?: ReadonlyMap<string, number>;
  onArchiveThread?: (threadId: string) => void;
  onDeleteThread?: (threadId: string) => void;
  onDismissArchiveNotice?: (threadId: string) => void;
  onLoadArchivedThreads?: () => void;
  onLoadMoreArchivedThreads?: () => void;
  onLoadMoreThreads?: () => void;
  onLoadMorePinnedThreads?: () => void;
  onLoadProjectThreads?: (
    cwd: string,
    limit: number,
  ) => Promise<ProjectThreadPage>;
  onRefreshThreads?: () => void;
  onRefreshArchivedThreads?: () => void;
  onNewTask?: () => void;
  onNewTaskInProject?: (cwd: string) => void;
  onOpenThread?: (threadId: string) => void;
  onOpenThreadInNewTab?: (threadId: string) => void;
  onSetThreadPinned?: (threadId: string, pinned: boolean) => void;
  onUnarchiveThread?: (threadId: string) => void;
  onRetry?: () => void;
  onOpenDiagnostics?: () => void;
  onOpenSettings?: () => void;
  mainContent?: ReactNode;
  contentTitle?: string;
  contentSubtitle?: string;
  topbarNavigation?: ReactNode;
  topbarAccessory?: ReactNode;
  reconnect?: ReconnectViewState | null;
  onStopReconnect?: () => void;
  offline?: boolean;
  offlineSyncedAt?: number | null;
  announcement?: string | null;
  sidebarWidth?: number;
  onSidebarWidthChange?: (width: number) => void;
  focusMode?: boolean;
  onFocusModeChange?: (enabled: boolean) => void;
  onShowComposer?: () => void;
}

interface PhaseContent {
  eyebrow: string;
  title: string;
  description: string;
  shortLabel: string;
}

const PHASE_CONTENT: Record<ConnectionPhase, PhaseContent> = {
  disconnected: {
    eyebrow: "等待连接",
    title: "尚未连接 app-server",
    description: "连接开始后，这里将显示传输与初始化进度",
    shortLabel: "未连接",
  },
  connecting: {
    eyebrow: "建立连接",
    title: "正在连接 app-server",
    description: "连接建立后，客户端将验证服务器能力并完成初始化",
    shortLabel: "连接中",
  },
  initializing: {
    eyebrow: "初始化连接",
    title: "正在初始化 Codex",
    description: "业务请求将在初始化完成后开放，当前不会创建任何会话",
    shortLabel: "初始化中",
  },
  ready: {
    eyebrow: "连接完成",
    title: "Codex 已就绪",
    description: "服务器连接和初始化已经完成",
    shortLabel: "已连接",
  },
  error: {
    eyebrow: "连接中断",
    title: "未能完成连接",
    description: "请检查连接诊断后重试",
    shortLabel: "连接错误",
  },
};

const STEPS = [
  { key: "transport", label: "建立传输连接" },
  { key: "initialize", label: "初始化 app-server" },
  { key: "capabilities", label: "读取服务器能力" },
] as const;

type StepState = "complete" | "current" | "pending";

function getStepState(phase: ConnectionPhase, index: number): StepState {
  if (phase === "disconnected") {
    return "pending";
  }

  if (phase === "connecting") {
    return index === 0 ? "current" : "pending";
  }

  if (phase === "initializing") {
    return index === 0 ? "complete" : index === 1 ? "current" : "pending";
  }

  if (phase === "ready") {
    return "complete";
  }

  return "pending";
}

export function ConnectionShell({
  phase,
  detail,
  serverControl,
  threads = [],
  pinnedThreads = [],
  threadListPhase = "idle",
  threadListError = null,
  currentThreadId = null,
  draftThreadIds = EMPTY_THREAD_IDS,
  hasMoreThreads = false,
  hasMorePinnedThreads = false,
  loadingMoreThreads = false,
  loadingMorePinnedThreads = false,
  refreshingThreads = false,
  pendingThreadIds = [],
  pendingResultThreadIds = EMPTY_THREAD_IDS,
  removingThreadIds = [],
  archiveNotices = [],
  archivedThreads = [],
  archivedThreadListPhase = "idle",
  archivedThreadListError = null,
  hasMoreArchivedThreads = false,
  loadingMoreArchivedThreads = false,
  refreshingArchivedThreads = false,
  backgroundCommandCounts,
  onArchiveThread,
  onDeleteThread,
  onDismissArchiveNotice,
  onLoadArchivedThreads,
  onLoadMoreArchivedThreads,
  onLoadMoreThreads,
  onLoadMorePinnedThreads,
  onLoadProjectThreads,
  onRefreshThreads,
  onRefreshArchivedThreads,
  onNewTask,
  onNewTaskInProject,
  onOpenThread,
  onOpenThreadInNewTab,
  onSetThreadPinned,
  onUnarchiveThread,
  onRetry,
  onOpenDiagnostics,
  onOpenSettings,
  mainContent,
  contentTitle = "Codex Desktop Linux",
  contentSubtitle,
  topbarNavigation,
  topbarAccessory,
  reconnect = null,
  onStopReconnect,
  offline = false,
  offlineSyncedAt = null,
  announcement = null,
  sidebarWidth = 288,
  onSidebarWidthChange,
  focusMode = false,
  onFocusModeChange,
  onShowComposer,
}: ConnectionShellProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [groupThreads, setGroupThreads] = useState(false);
  const [threadListView, setThreadListView] = useState<ThreadListView>("recent");
  const [threadActionsOpen, setThreadActionsOpen] = useState(false);
  const threadActionsPresence = usePresence(threadActionsOpen);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const sidebarId = useId();
  const titleId = useId();
  const threadActionsMenuId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const threadActionsRef = useRef<HTMLDivElement>(null);
  const threadActionsButtonRef = useRef<HTMLButtonElement>(null);
  const threadActionsMenuRef = useRef<HTMLDivElement>(null);
  const exitFocusModeRef = useRef<HTMLButtonElement>(null);
  const focusToolbarId = useId();
  const restoreSearchFocusRef = useRef(false);
  const content = PHASE_CONTENT[phase];
  const isError = phase === "error";
  const [liveSidebarWidth, setLiveSidebarWidth] = useState(sidebarWidth);
  const [isResizing, setIsResizing] = useState(false);
  const resizeRef = useRef<{
    readonly pointerId: number;
    readonly startX: number;
    readonly startWidth: number;
    width: number;
  } | null>(null);

  const openThreadSearch = useCallback(() => {
    setIsSidebarCollapsed(false);
    if (window.matchMedia("(max-width: 1099px)").matches) {
      setIsSidebarOpen(true);
    }
    setThreadActionsOpen(false);
    setSearchOpen(true);
    searchInputRef.current?.focus();
  }, []);

  const closeThreadSearch = useCallback(() => {
    setSearchOpen(false);
    threadActionsButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (
      threadListView === "archived" &&
      phase === "ready" &&
      !offline &&
      archivedThreadListPhase === "idle"
    ) {
      onLoadArchivedThreads?.();
    }
  }, [
    archivedThreadListPhase,
    onLoadArchivedThreads,
    offline,
    phase,
    threadListView,
  ]);

  useEffect(() => {
    if (resizeRef.current === null) {
      setLiveSidebarWidth(sidebarWidth);
    }
  }, [sidebarWidth]);

  useEffect(() => {
    if (!threadActionsOpen) return;
    threadActionsMenuRef.current
      ?.querySelector<HTMLButtonElement>('button:not(:disabled)')
      ?.focus();
    const close = (event: PointerEvent) => {
      if (event.target instanceof Node && !threadActionsRef.current?.contains(event.target)) {
        setThreadActionsOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [threadActionsOpen]);

  useEffect(() => {
    if (threadListPhase !== "ready") {
      setThreadActionsOpen(false);
    }
  }, [threadListPhase]);


  useEffect(() => {
    if (!isSidebarOpen || focusMode) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        isEscapeDismissal(event) &&
        document.querySelector('[aria-modal="true"]') === null
      ) {
        event.preventDefault();
        setSearchOpen(false);
        setIsSidebarOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [focusMode, isSidebarOpen]);

  useEffect(() => {
    if (focusMode || !restoreSearchFocusRef.current) return;
    restoreSearchFocusRef.current = false;
    if (searchOpen) {
      searchInputRef.current?.focus();
    } else {
      threadActionsButtonRef.current?.focus();
    }
  }, [focusMode, searchOpen]);

  useEffect(() => {
    const handleNavigationShortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        !event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.metaKey ||
        document.querySelector('[aria-modal="true"]') !== null
      ) {
        return;
      }
      if (event.key.toLowerCase() === "b") {
        event.preventDefault();
        if (focusMode) onFocusModeChange?.(false);
        setSearchOpen(false);
        const narrow =
          typeof window.matchMedia === "function" &&
          window.matchMedia("(max-width: 1099px)").matches;
        if (narrow) {
          setIsSidebarOpen((open) => !open);
        } else {
          setIsSidebarCollapsed((collapsed) => !collapsed);
        }
      } else if (event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (event.repeat) return;
        if (focusMode) {
          restoreSearchFocusRef.current = true;
          onFocusModeChange?.(false);
        }
        if (searchOpen) {
          closeThreadSearch();
        } else {
          openThreadSearch();
        }
      }
    };
    window.addEventListener("keydown", handleNavigationShortcut);
    return () => window.removeEventListener("keydown", handleNavigationShortcut);
  }, [closeThreadSearch, focusMode, onFocusModeChange, openThreadSearch, searchOpen]);

  const closeSidebar = () => {
    setSearchOpen(false);
    setIsSidebarOpen(false);
    menuButtonRef.current?.focus();
  };

  const setSidebarWidth = (width: number) => {
    const bounded = Math.round(Math.min(420, Math.max(240, width)));
    if (resizeRef.current !== null) {
      resizeRef.current.width = bounded;
    }
    setLiveSidebarWidth(bounded);
    return bounded;
  };

  const handleThreadActionsKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
    );
    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    } else if (isEscapeDismissal(event.nativeEvent)) {
      event.preventDefault();
      event.stopPropagation();
      setThreadActionsOpen(false);
      threadActionsButtonRef.current?.focus();
      return;
    }
    if (nextIndex !== null && items.length > 0) {
      event.preventDefault();
      items[nextIndex]?.focus();
    }
  };

  const viewingArchivedThreads = threadListView === "archived";
  const displayedThreads = viewingArchivedThreads ? archivedThreads : threads;
  const displayedThreadListPhase = viewingArchivedThreads
    ? archivedThreadListPhase
    : threadListPhase;
  const displayedThreadListError = viewingArchivedThreads
    ? archivedThreadListError
    : threadListError;
  const displayedHasMoreThreads = viewingArchivedThreads
    ? hasMoreArchivedThreads
    : hasMoreThreads;
  const displayedLoadingMoreThreads = viewingArchivedThreads
    ? loadingMoreArchivedThreads
    : loadingMoreThreads;
  const displayedRefreshingThreads = viewingArchivedThreads
    ? refreshingArchivedThreads
    : refreshingThreads;

  const sidebarCollapsed = isSidebarCollapsed && !isSidebarOpen;

  return (
    <div
      className={styles.appShell}
      data-focus-mode={focusMode}
      data-resizing={isResizing}
      data-sidebar-collapsed={isSidebarCollapsed}
      style={{ "--sidebar-width": `${liveSidebarWidth}px` } as CSSProperties}
    >
      <button
        aria-label="关闭侧栏"
        className={styles.backdrop}
        data-visible={isSidebarOpen}
        hidden={focusMode}
        inert={focusMode}
        onClick={closeSidebar}
        tabIndex={isSidebarOpen ? 0 : -1}
        type="button"
      />

      <aside
        aria-label="会话侧栏"
        className={styles.sidebar}
        data-open={isSidebarOpen}
        hidden={focusMode}
        id={sidebarId}
        inert={focusMode || sidebarCollapsed}
      >
        <div
          aria-hidden={focusMode || sidebarCollapsed || undefined}
          className={styles.sidebarInner}
        >
          <header className={styles.sidebarHeader}>
          <button
            aria-controls={sidebarId}
            aria-expanded={true}
            aria-label="隐藏侧栏"
            className={styles.sidebarInnerToggle}
            onClick={() => {
              setSearchOpen(false);
              if (isSidebarOpen) {
                setIsSidebarOpen(false);
              } else {
                setIsSidebarCollapsed(true);
              }
            }}
            type="button"
          >
            <SidebarCollapseIcon collapsed={false} />
          </button>
          <div className={styles.taskActions}>
            <button
              className={styles.newTaskButton}
              disabled={phase !== "ready" || onNewTask === undefined}
              onClick={() => {
                setSearchOpen(false);
                onNewTask?.();
                setIsSidebarOpen(false);
              }}
              title="新建任务（Ctrl+N）"
              type="button"
            >
              <ComposeIcon />
              <span className={styles.visuallyHidden}>新建任务</span>
            </button>
            <button
              aria-label={groupThreads ? "取消按项目分组" : "按项目分组"}
              aria-pressed={groupThreads}
              className={styles.groupButton}
              disabled={
                viewingArchivedThreads || threadListPhase !== "ready"
              }
              onClick={() => setGroupThreads((grouped) => !grouped)}
              title={groupThreads ? "取消按项目分组" : "按项目分组"}
              type="button"
            >
              <GroupIcon />
            </button>
            <div className={styles.threadActions} ref={threadActionsRef}>
              <button
                aria-controls={threadActionsOpen ? threadActionsMenuId : undefined}
                aria-expanded={threadActionsOpen}
                aria-haspopup="menu"
                aria-label={
                  viewingArchivedThreads ? "已归档会话操作" : "最近会话操作"
                }
                className={styles.threadActionsButton}
                data-refreshing={displayedRefreshingThreads}
                onClick={() => setThreadActionsOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (isEscapeDismissal(event.nativeEvent) && threadActionsOpen) {
                    event.preventDefault();
                    setThreadActionsOpen(false);
                  }
                }}
                ref={threadActionsButtonRef}
                title={
                  viewingArchivedThreads ? "已归档会话操作" : "最近会话操作"
                }
                type="button"
              >
                {displayedRefreshingThreads ? <RefreshIcon /> : <MoreIcon />}
              </button>
              {threadActionsPresence.mounted ? (
                <div
                  aria-label={
                    threadActionsPresence.closing
                      ? undefined
                      : viewingArchivedThreads
                        ? "已归档会话操作"
                        : "最近会话操作"
                  }
                  className={`${styles.threadActionsMenu} ${overlayMotion.popoverDown}`}
                  {...closingLayerProps(threadActionsPresence.closing)}
                  id={threadActionsMenuId}
                  onAnimationEnd={threadActionsPresence.onAnimationEnd}
                  onKeyDown={handleThreadActionsKeyDown}
                  ref={threadActionsMenuRef}
                  role={threadActionsPresence.closing ? undefined : "menu"}
                >
                  <button
                    aria-checked={!viewingArchivedThreads}
                    onClick={() => {
                      setThreadActionsOpen(false);
                      setSearchOpen(false);
                      setThreadListView("recent");
                    }}
                    role="menuitemradio"
                    type="button"
                  >
                    <span aria-hidden="true" className={styles.menuSelectionMark}>
                      {viewingArchivedThreads ? null : "✓"}
                    </span>
                    <span>最近会话</span>
                  </button>
                  <button
                    aria-checked={viewingArchivedThreads}
                    onClick={() => {
                      setThreadActionsOpen(false);
                      setSearchOpen(false);
                      setThreadListView("archived");
                      if (archivedThreadListPhase === "error") {
                        onLoadArchivedThreads?.();
                      }
                    }}
                    role="menuitemradio"
                    type="button"
                  >
                    <span aria-hidden="true" className={styles.menuSelectionMark}>
                      {viewingArchivedThreads ? "✓" : null}
                    </span>
                    <span>已归档会话</span>
                  </button>
                  <div className={styles.threadActionsSeparator} role="separator" />
                  <button
                    onClick={openThreadSearch}
                    role="menuitem"
                    type="button"
                  >
                    <SearchIcon />
                    <span>搜索会话</span>
                    <small>Ctrl+K</small>
                  </button>
                  <button
                    data-refreshing={displayedRefreshingThreads}
                    disabled={
                      offline ||
                      displayedRefreshingThreads ||
                      (viewingArchivedThreads
                        ? onRefreshArchivedThreads === undefined
                        : onRefreshThreads === undefined)
                    }
                    onClick={() => {
                      setThreadActionsOpen(false);
                      if (viewingArchivedThreads) {
                        onRefreshArchivedThreads?.();
                      } else {
                        onRefreshThreads?.();
                      }
                    }}
                    role="menuitem"
                    type="button"
                  >
                    <RefreshIcon />
                    <span>
                      {displayedRefreshingThreads ? "正在刷新" : "刷新会话"}
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <RecentThreads
          archiveNotices={archiveNotices}
          {...(backgroundCommandCounts === undefined
            ? {}
            : { backgroundCommandCounts })}
          currentThreadId={viewingArchivedThreads ? null : currentThreadId}
          draftThreadIds={draftThreadIds}
          error={displayedThreadListError}
          grouped={!viewingArchivedThreads && groupThreads}
          hasMore={displayedHasMoreThreads}
          hasMorePinnedThreads={
            !viewingArchivedThreads && hasMorePinnedThreads
          }
          loadingMore={displayedLoadingMoreThreads}
          loadingMorePinnedThreads={
            !viewingArchivedThreads && loadingMorePinnedThreads
          }
          onArchiveThread={(threadId) => onArchiveThread?.(threadId)}
          onDeleteThread={(threadId) => onDeleteThread?.(threadId)}
          onDismissArchiveNotice={(threadId) =>
            onDismissArchiveNotice?.(threadId)}
          onLoadMore={() => {
            if (viewingArchivedThreads) {
              onLoadMoreArchivedThreads?.();
            } else {
              onLoadMoreThreads?.();
            }
          }}
          {...(viewingArchivedThreads || onLoadMorePinnedThreads === undefined
            ? {}
            : { onLoadMorePinnedThreads })}
          {...(viewingArchivedThreads || onLoadProjectThreads === undefined
            ? {}
            : { onLoadProjectThreads })}
          {...(onNewTaskInProject === undefined
            ? {}
            : {
                onNewTaskInProject: (cwd: string) => {
                  onNewTaskInProject(cwd);
                  setSearchOpen(false);
                  setIsSidebarOpen(false);
                },
              })}
          onOpenThread={(threadId) => {
            onOpenThread?.(threadId);
            setSearchOpen(false);
            setIsSidebarOpen(false);
          }}
          {...(onOpenThreadInNewTab === undefined
            ? {}
            : { onOpenThreadInNewTab })}
          {...(viewingArchivedThreads || onSetThreadPinned === undefined
            ? {}
            : { onSetThreadPinned })}
          onUnarchiveThread={(threadId) => onUnarchiveThread?.(threadId)}
          pendingThreadIds={pendingThreadIds}
          pendingResultThreadIds={pendingResultThreadIds}
          removingThreadIds={removingThreadIds}
          phase={displayedThreadListPhase}
          pinnedThreads={viewingArchivedThreads ? [] : pinnedThreads}
          readOnly={offline}
          search={searchOpen ? {
            inputRef: searchInputRef,
            onClose: closeThreadSearch,
          } : null}
          threads={displayedThreads}
          view={threadListView}
        />

        <div className={styles.serverArea}>
          {serverControl ?? (
            <div className={styles.serverSummary}>
              <ServerIcon />
              <span className={styles.serverText}>
                <span>当前连接</span>
                <span className={styles.serverState}>{content.shortLabel}</span>
              </span>
              {phase === "ready" ? null : (
                <span
                  aria-hidden="true"
                  className={styles.statusDot}
                  data-connection-indicator
                  data-phase={phase}
                />
              )}
            </div>
          )}
        </div>
        </div>
        <div
          aria-hidden={focusMode || sidebarCollapsed || undefined}
          aria-label="调整侧栏宽度"
          aria-orientation="vertical"
          aria-valuemax={420}
          aria-valuemin={240}
          aria-valuenow={liveSidebarWidth}
          className={styles.sidebarResizeHandle}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
              return;
            }
            event.preventDefault();
            const width = setSidebarWidth(
              liveSidebarWidth + (event.key === "ArrowRight" ? 8 : -8),
            );
            onSidebarWidthChange?.(width);
          }}
          onLostPointerCapture={() => {
            if (resizeRef.current !== null) {
              resizeRef.current = null;
              setIsResizing(false);
            }
          }}
          onPointerCancel={() => {
            resizeRef.current = null;
            setIsResizing(false);
            setLiveSidebarWidth(sidebarWidth);
          }}
          onPointerDown={(event) => {
            if (event.button !== 0) {
              return;
            }
            event.preventDefault();
            setIsResizing(true);
            resizeRef.current = {
              pointerId: event.pointerId,
              startX: event.clientX,
              startWidth: liveSidebarWidth,
              width: liveSidebarWidth,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const resize = resizeRef.current;
            if (resize?.pointerId !== event.pointerId) {
              return;
            }
            setSidebarWidth(resize.startWidth + event.clientX - resize.startX);
          }}
          onPointerUp={(event) => {
            const resize = resizeRef.current;
            if (resize?.pointerId !== event.pointerId) {
              return;
            }
            resizeRef.current = null;
            setIsResizing(false);
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
            onSidebarWidthChange?.(resize.width);
          }}
          role="separator"
          tabIndex={0}
          title="拖动或使用左右方向键调整侧栏宽度"
        />
      </aside>

      <main className={styles.main}>
        <header
          className={styles.topbar}
          data-tauri-drag-region="deep"
          data-window-menu-region="self"
          hidden={focusMode}
          inert={focusMode}
        >
          <div className={styles.topbarInner}>
            <WindowControls side="left" />
            <div
              aria-hidden={!isSidebarCollapsed || undefined}
              className={styles.desktopSidebarSlot}
              data-visible={isSidebarCollapsed}
              inert={!isSidebarCollapsed}
            >
              <button
                aria-controls={sidebarId}
                aria-expanded={false}
                aria-label="显示侧栏"
                className={styles.desktopSidebarButton}
                onClick={() => setIsSidebarCollapsed(false)}
                tabIndex={isSidebarCollapsed ? 0 : -1}
                type="button"
              >
                <SidebarCollapseIcon collapsed={true} />
              </button>
            </div>
          <button
            aria-controls={sidebarId}
            aria-expanded={isSidebarOpen}
            aria-label={isSidebarOpen ? "关闭侧栏" : "打开侧栏"}
            className={styles.menuButton}
            onClick={() => {
              setSearchOpen(false);
              setIsSidebarOpen((open) => !open);
            }}
            ref={menuButtonRef}
            type="button"
          >
            <SidebarCollapseIcon collapsed={!isSidebarOpen} />
          </button>
          {topbarNavigation ?? (
            <div
              className={styles.topbarTitle}
              data-window-menu-region="deep"
              title={`${contentSubtitle ?? content.eyebrow} / ${contentTitle}`}
            >
              <span className={styles.topbarSubtitle}>{contentSubtitle ?? content.eyebrow}</span>
              <span className={styles.topbarSeparator}>/</span>
              <strong>{contentTitle}</strong>
            </div>
          )}

          {topbarAccessory}
          {onFocusModeChange ? (
            <button
              aria-label="进入专注模式"
              className={styles.settingsButton}
              onClick={() => onFocusModeChange(true)}
              title="进入专注模式（Ctrl+Shift+F）"
              type="button"
            >
              <FocusModeIcon />
            </button>
          ) : null}
          {onOpenSettings ? (
            <button
              aria-label="打开设置"
              className={styles.settingsButton}
              onClick={onOpenSettings}
              title="设置 Ctrl+,"
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
                <path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z" />
                <path d="m19.2 13.7 1.2 1.8-2.1 3.6-2.2-.2a8 8 0 0 1-1.7 1l-.9 2.1H9.3l-.9-2.1a8 8 0 0 1-1.7-1l-2.2.2-2.1-3.6 1.2-1.8a8 8 0 0 1 0-2l-1.2-1.8 2.1-3.6 2.2.2a8 8 0 0 1 1.7-1l.9-2.1h4.2l.9 2.1a8 8 0 0 1 1.7 1l2.2-.2 2.1 3.6-1.2 1.8a8 8 0 0 1 0 2Z" />
              </svg>
            </button>
          ) : null}
          <FullscreenButton className={styles.settingsButton} />
          <WindowControls side="right" />
          </div>
        </header>

        <span aria-live="polite" className={styles.visuallyHidden}>{announcement}</span>
        {focusMode ? (
          <div className={styles.focusToolbarReveal}>
            <button
              aria-controls={focusToolbarId}
              aria-label="显示专注模式工具栏"
              className={styles.focusToolbarHandle}
              onClick={() => exitFocusModeRef.current?.focus()}
              type="button"
            >
              <span aria-hidden="true" />
            </button>
            <div
              aria-label="专注模式工具栏"
              className={styles.focusToolbar}
              data-tauri-drag-region="deep"
              data-window-menu-region="self"
              id={focusToolbarId}
              role="group"
            >
              <WindowControls side="left" />
              <button
                aria-label="退出专注模式"
                className={styles.focusToolbarButton}
                disabled={onFocusModeChange === undefined}
                onClick={() => onFocusModeChange?.(false)}
                ref={exitFocusModeRef}
                title="退出专注模式（Ctrl+Shift+F）"
                type="button"
              >
                <FocusModeIcon active />
                <span>退出专注模式</span>
              </button>
              <button
                aria-label="临时输入"
                className={styles.focusToolbarButton}
                disabled={onShowComposer === undefined}
                onClick={onShowComposer}
                title="临时输入（Ctrl+L）"
                type="button"
              >
                <ComposeIcon />
                <span>临时输入</span>
              </button>
              <div className={styles.focusToolbarDragArea} data-window-menu-region="deep" />
              <FullscreenButton className={styles.focusToolbarButton} />
              <WindowControls side="right" />
            </div>
          </div>
        ) : null}

        {(phase === "ready" || offline) && mainContent !== undefined ? (
          <div className={styles.mainContent}>
            {offline ? (
              <div className={styles.offlineBanner} role="status">
                <span>{threadListPhase === "loading"
                  ? "正在同步服务端内容 · 当前内容只读"
                  : `连接已中断 · 当前内容只读${offlineSyncedAt === null ? "" : ` · 上次同步 ${new Date(offlineSyncedAt).toLocaleString()}`}`}</span>
                {threadListPhase !== "loading" && onRetry ? <button onClick={onRetry} type="button">立即重连</button> : null}
              </div>
            ) : null}
            {mainContent}
          </div>
        ) : (
        <section aria-labelledby={titleId} className={styles.connectionStage}>
          <div
            aria-live={isError ? "assertive" : "polite"}
            className={styles.connectionCard}
            role={isError ? "alert" : "status"}
          >
            <div className={styles.connectionMark} data-phase={phase}>
              <span aria-hidden="true" className={styles.spinner} />
            </div>

            <p className={styles.eyebrow}>{content.eyebrow}</p>
            <h1 id={titleId}>{content.title}</h1>
            <p className={styles.description}>
              {detail ?? content.description}
            </p>

            {!isError ? (
              <ol aria-label="连接进度" className={styles.steps}>
                {STEPS.map((step, index) => {
                  const stepState = getStepState(phase, index);
                  return (
                    <li data-state={stepState} key={step.key}>
                      <span aria-hidden="true" className={styles.stepIndicator}>
                        {stepState === "complete" ? "✓" : index + 1}
                      </span>
                      <span>{step.label}</span>
                      <span className={styles.stepStateText}>
                        {stepState === "complete"
                          ? "完成"
                          : stepState === "current"
                            ? "进行中"
                            : "等待"}
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : null}

            {isError && (onRetry || onOpenDiagnostics || (reconnect !== null && onStopReconnect)) ? (
              <div className={styles.actions}>
                {onRetry ? (
                  <button
                    className={styles.primaryButton}
                    onClick={onRetry}
                    type="button"
                  >
                    {reconnect === null ? "重试连接" : "立即重试"}
                  </button>
                ) : null}
                {onOpenDiagnostics ? (
                  <button
                    className={styles.secondaryButton}
                    onClick={onOpenDiagnostics}
                    type="button"
                  >
                    查看诊断
                  </button>
                ) : null}
                {reconnect !== null && onStopReconnect ? (
                  <button
                    className={styles.secondaryButton}
                    onClick={onStopReconnect}
                    type="button"
                  >
                    停止重连
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>
        )}
      </main>
    </div>
  );
}

const EMPTY_THREAD_IDS: ReadonlySet<string> = new Set();

function FocusModeIcon({ active = false }: { readonly active?: boolean }) {
  return (
    <svg aria-hidden="true" height="18" viewBox="0 0 24 24" width="18">
      <path d={active
        ? "M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"
        : "M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"} />
    </svg>
  );
}
