import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  useConfigurationProfiles,
  type ConfigurationProfilesLoader,
} from "./app/useConfigurationProfiles";
import {
  connectionStageDetail,
  useConfiguredServerConnection,
  type ConfiguredServerConnectionControllerOptions,
} from "./app/useConfiguredServerConnection";
import { useConversation } from "./app/useConversation";
import { useQueueMessageEditing } from "./app/useQueueMessageEditing";
import { recentAsyncQuestion } from "./app/asyncQuestions";
import { useBackgroundTerminals } from "./app/useBackgroundTerminals";
import { ContextWindowIndicator } from "./components/ContextWindowIndicator";
import { ThreadTools, type ThreadToolsHandle } from "./components/ThreadTools";
import { ConversationActivityProvider } from "./components/TurnChanges";
import { ThreadQueuePanel } from "./components/ThreadQueuePanel";
import { useComposerCapabilities } from "./app/useComposerCapabilities";
import { resolveTaskDirectory, useServerProjects, type TaskDirectory } from "./app/useServerProjects";
import {
  usePlaintextCredentialConfirmation,
  type CredentialStorageStatusLoader,
  type PendingPlaintextCredentialConfirmation,
} from "./app/usePlaintextCredentialConfirmation";
import { useTurnPlan } from "./app/useTurnPlan";
import { useSubAgents } from "./app/useSubAgents";
import { useTabAttachments } from "./app/useTabAttachments";
import { useTabReadingStates } from "./app/useTabReadingStates";
import {
  useServerProfileMutations,
  type ServerProfileMutationCommands,
} from "./app/useServerProfileMutations";
import {
  useProxyProfileMutations,
  type ProxyProfileMutationCommands,
} from "./app/useProxyProfileMutations";
import {
  useServerThreads,
  type RestoredThread,
  type ServerThreadsClient,
  type ThreadSummary,
} from "./app/useServerThreads";
import {
  useThreadSession,
  type ThreadSessionControls,
  type ThreadSessionState,
  type TurnItemPageState,
} from "./app/useThreadSession";
import { useServerInteractions } from "./app/useServerInteractions";
import { useAccountIdentity } from "./app/useAccountIdentity";
import { useAccountRateLimits } from "./app/useAccountRateLimits";
import { useAccountTokenUsage } from "./app/useAccountTokenUsage";
import { usePreferences } from "./app/usePreferences";
import { usePendingThreadResults } from "./app/usePendingThreadResults";
import { useUserInputNotifications } from "./app/useUserInputNotifications";
import { collectHighRiskServerIds } from "./app/highRiskServerIds";
import { threadIndicatorStatus } from "./app/threadIndicatorStatus";
import {
  useServerConnectionTest,
  type ServerConnectionTestControllerOptions,
} from "./app/useServerConnectionTest";
import { createThreadImageLoader } from "./app/threadImageLoader";
import {
  useWindowState,
  WindowStateControllerError,
  type WindowStateControllerOptions,
} from "./app/useWindowState";
import { ConnectionShell } from "./components/ConnectionShell";
import {
  ConversationPlaceholder,
  ConversationView,
  type ItemLocationRequest,
} from "./components/ConversationView";
import { ConversationWorkspace } from "./components/ConversationWorkspace";
import { Composer } from "./components/Composer";
import { ApprovalPanel } from "./components/ApprovalPanel";
import { RecentQuestionLink } from "./components/RecentQuestionLink";
import { BackgroundCommandPanel } from "./components/BackgroundCommandPanel";
import { TaskPlanPanel } from "./components/TaskPlanPanel";
import { SubAgentPanel } from "./components/SubAgentPanel";
import { RateLimitIndicator } from "./components/RateLimitIndicator";
import { ExternalLinkDialog } from "./components/ExternalLinkDialog";
import { FilePreviewDialog, type FilePreviewRequest } from "./components/FilePreviewDialog";
import { MarkdownFileContext } from "./components/MarkdownFileContext";
import { decodeDataImageUrl } from "./content/dataImage";
import { KeyboardShortcutsDialog } from "./components/KeyboardShortcutsDialog";
import { PlaintextCredentialConfirmDialog } from "./components/PlaintextCredentialConfirmDialog";
import { ServerDeleteDialog } from "./components/ServerDeleteDialog";
import { ServerEditorDialog } from "./components/ServerEditorDialog";
import { ServerReconnectDialog } from "./components/ServerReconnectDialog";
import { SettingsDialog, type SettingsSection } from "./components/SettingsDialog";
import { ProxyEditorDialog } from "./components/ProxyEditorDialog";
import { ProxyDeleteDialog } from "./components/ProxyDeleteDialog";
import type { ProxyEditorMode, ProxyEditorSubmission } from "./components/proxyEditorModel";
import { ServerSwitcher } from "./components/ServerSwitcher";
import { ThreadDeleteDialog } from "./components/ThreadDeleteDialog";
import { ThreadForkDialog } from "./components/ThreadForkDialog";
import {
  TabCloseDialog,
  type TabCloseConfirmation,
} from "./components/TabCloseDialog";
import { ThreadTabs, type ThreadTabView } from "./components/ThreadTabs";
import { usePresenceValue } from "./components/usePresence";
import { WindowResizeHandles } from "./components/WindowResizeHandles";
import type {
  ServerConnectionStartResult,
  ServerConnectionView,
} from "./components/ServerSwitcher";
import type {
  ProxyId,
  ProxyProfile,
  ServerId,
  ServerProfile,
} from "./configuration";
import type { ThreadStartResponse } from "./protocol/generated";
import { resolveLink, type ExtractedLink } from "./content/linkResolver";
import type {
  ServerEditorMode,
  ServerEditorSubmission,
} from "./components/serverEditorModel";
import { useAppSelector } from "./store/hooks";
import { selectConfiguration } from "./store/store";
import {
  openAppWindow,
  subscribeWindowStateChanges,
  subscribeWindowServerReferenceChanges,
  type WindowTab,
  type WindowStateSubscriber,
  type WindowServerReferenceSubscriber,
} from "./transport/windowState";
import { openExternalUrl, pickLocalDirectory } from "./transport/systemDialog";
import {
  preferencesStore as defaultPreferencesStore,
  type AppPreferences,
  type PreferencesStore,
} from "./transport/preferences";
import {
  desktopNotificationService,
  type DesktopNotificationPermission,
  type DesktopNotificationService,
} from "./transport/desktopNotifications";
import type { ProxyConnectionTestInput } from "./transport/serverConnectionTest";
import {
  subscribeDeepLinkTargets,
  type DeepLinkTarget,
  type DeepLinkTargetSubscriber,
} from "./transport/deepLink";
import {
  subscribeConfiguredServerStatuses,
  type ConfiguredServerStatus,
  type ConfiguredServerStatusSubscriber,
} from "./transport/configuredServerStatuses";
import { getCredentialStorageStatus } from "./transport/configuration";
import {
  draftStore as persistentDraftStore,
  createTransientDraftStore,
  type DraftStore,
} from "./transport/drafts";
import { openProtocolDebugWindow } from "./transport/protocolTrace";
import {
  pendingThreadResultStore as persistentPendingThreadResultStore,
  type PendingThreadResultStore,
} from "./transport/pendingThreadResults";
import {
  windowFocusSource as defaultWindowFocusSource,
  type WindowFocusSource,
} from "./transport/windowFocus";
import { setWindowTitle } from "./transport/windowTitle";

export type AppWindowOpener = typeof openAppWindow;
export type ExternalUrlOpener = typeof openExternalUrl;
export type { CredentialStorageStatusLoader } from "./app/usePlaintextCredentialConfirmation";

export interface AppProps {
  readonly configurationLoader?: ConfigurationProfilesLoader;
  readonly credentialStorageStatusLoader?: CredentialStorageStatusLoader;
  readonly connectionOptions?: ConfiguredServerConnectionControllerOptions;
  readonly connectionTestOptions?: ServerConnectionTestControllerOptions;
  readonly mutationCommands?: Partial<ServerProfileMutationCommands>;
  readonly proxyMutationCommands?: Partial<ProxyProfileMutationCommands>;
  readonly windowStateOptions?: WindowStateControllerOptions;
  readonly windowOpener?: AppWindowOpener;
  readonly windowReferenceSubscriber?: WindowServerReferenceSubscriber;
  readonly windowStateSubscriber?: WindowStateSubscriber;
  readonly preferencesStore?: PreferencesStore;
  readonly notificationService?: DesktopNotificationService;
  readonly deepLinkSubscriber?: DeepLinkTargetSubscriber;
  readonly configuredServerStatusSubscriber?: ConfiguredServerStatusSubscriber;
  readonly draftStore?: DraftStore;
  readonly pendingThreadResultStore?: PendingThreadResultStore;
  readonly windowFocusSource?: WindowFocusSource;
  readonly protocolDebugWindowOpener?: () => Promise<void>;
  readonly externalUrlOpener?: ExternalUrlOpener;
}

interface DraftThreadPresence {
  readonly keyPrefix: string | null;
  readonly threadIds: ReadonlySet<string>;
}

interface TransientDraftPresence {
  readonly knownTabIds: ReadonlySet<string>;
  readonly keyPrefix: string | null;
  readonly tabIds: ReadonlySet<string>;
}

interface PendingTabClose extends TabCloseConfirmation {
  readonly activeTabId: string;
  readonly tabIds: readonly string[];
}

interface DraftPresenceOverrides {
  readonly keyPrefix: string | null;
  readonly entries: Map<string, boolean>;
}

interface ActiveServerEditor {
  readonly sessionId: string;
  readonly mode: ServerEditorMode;
  readonly createdProfileContinuationId?: ServerId;
}

interface PendingServerReconnect {
  readonly serverId: ServerId;
  readonly serverName: string;
}

interface ActiveProxyEditor {
  readonly mode: ProxyEditorMode;
  readonly origin: "settings" | "server";
}

function matchesPersistedProxyDraft(
  profile: ProxyProfile,
  submission: ProxyEditorSubmission,
): boolean {
  if (
    submission.name !== profile.name ||
    submission.credentialIntent.type !== "keep" ||
    JSON.stringify(submission.configuration) !== JSON.stringify(profile.configuration)
  ) {
    return false;
  }
  const storedHostKey = profile.sshHostKey;
  const draftHostKey = submission.sshHostKey;
  return storedHostKey === undefined
    ? draftHostKey === undefined
    : draftHostKey !== undefined &&
        draftHostKey.host === storedHostKey.host &&
        draftHostKey.port === storedHostKey.port &&
        draftHostKey.algorithm === storedHostKey.algorithm &&
        draftHostKey.sha256Fingerprint === storedHostKey.sha256Fingerprint;
}

export function App({
  configurationLoader,
  credentialStorageStatusLoader = getCredentialStorageStatus,
  connectionOptions,
  connectionTestOptions,
  mutationCommands,
  proxyMutationCommands,
  windowStateOptions,
  windowOpener = openAppWindow,
  windowReferenceSubscriber = subscribeWindowServerReferenceChanges,
  windowStateSubscriber = subscribeWindowStateChanges,
  preferencesStore = defaultPreferencesStore,
  notificationService = desktopNotificationService,
  deepLinkSubscriber = subscribeDeepLinkTargets,
  configuredServerStatusSubscriber = subscribeConfiguredServerStatuses,
  draftStore = persistentDraftStore,
  pendingThreadResultStore = persistentPendingThreadResultStore,
  windowFocusSource = defaultWindowFocusSource,
  protocolDebugWindowOpener = openProtocolDebugWindow,
  externalUrlOpener = openExternalUrl,
}: AppProps = {}) {
  const configuration = useAppSelector(selectConfiguration);
  const windowState = useWindowState(windowStateOptions);
  const boundServerId = windowState.windowState?.serverId ?? null;
  const windowTabs = windowState.windowState?.tabs ?? EMPTY_WINDOW_TABS;
  const activeTabId = windowState.windowState?.activeTabId ?? null;
  const tabReadingStates = useTabReadingStates(boundServerId, windowTabs);
  const activeTab = activeTabId === null
    ? null
    : windowTabs.find(({ id }) => id === activeTabId) ?? null;
  const currentThreadId = activeTab?.threadId ?? null;
  const [tabSessions, setTabSessions] = useState<
    ReadonlyMap<string, TabThreadSession>
  >(() => new Map());
  const activeTabSession = activeTabId === null || currentThreadId === null
    ? null
    : tabSessions.get(activeTabId) ?? null;
  const activeThreadSession =
    activeTabSession?.threadId === currentThreadId
      ? activeTabSession.state
      : null;
  const restoredThread =
    activeThreadSession?.restoredThread?.metadata.id === currentThreadId
      ? activeThreadSession.restoredThread
      : null;
  const threadRestorePhase = currentThreadId === null
    ? "ready" as const
    : restoredThread === null && activeThreadSession?.phase === "ready"
      ? "loading" as const
      : activeThreadSession?.phase ?? "loading";
  const currentThreadDeleted = activeThreadSession?.deleted ?? false;
  const threadRestoreError = activeThreadSession?.error ?? null;
  const profiles = useConfigurationProfiles(
    configurationLoader,
    windowState.windowState !== null,
  );
  const connection = useConfiguredServerConnection(connectionOptions);
  const serverThreads = useServerThreads(
    connection.threadClient,
    null,
    windowState.windowState?.serverId ?? null,
  );
  const conversation = useConversation({
    client: connection.conversationClient,
    currentThreadId,
    restoredThread,
    onThreadCreated: async (response) => {
      if (activeTabId === null) {
        throw new TypeError("cannot attach a thread without an active tab");
      }
      const tabId = activeTabId;
      const preparedState = startedThreadSession(response);
      setTabSessions((current) => {
        const next = new Map(current);
        next.set(tabId, {
          threadId: response.thread.id,
          state: preparedState,
          loadOlderTurns: null,
          loadTurnItemPage: null,
          preparedClient: connection.threadClient,
        });
        return next;
      });
      try {
        await windowState.attachThread(tabId, response.thread.id);
      } catch (error) {
        setTabSessions((current) => {
          const prepared = current.get(tabId);
          if (
            prepared?.threadId !== response.thread.id ||
            prepared.state !== preparedState
          ) {
            return current;
          }
          const next = new Map(current);
          next.delete(tabId);
          return next;
        });
        try {
          void connection.threadClient
            ?.unsubscribeThread(response.thread.id)
            .result.catch(() => undefined);
        } catch {
          // 窗口状态失败后尽力释放未绑定到标签的会话订阅
        }
        throw error;
      }
    },
  });
  const resumedThreadId =
    activeThreadSession?.resumedThreadId === currentThreadId
      ? currentThreadId
      : null;
  const subscribedThreadIds = useMemo(
    () => windowTabs.flatMap(({ threadId }) =>
      threadId === null ? [] : [threadId]
    ),
    [windowTabs],
  );
  const backgroundTerminals = useBackgroundTerminals(
    connection.conversationClient,
    currentThreadId,
    resumedThreadId,
    subscribedThreadIds,
  );
  const turnPlan = useTurnPlan(
    connection.conversationClient,
    currentThreadId,
    subscribedThreadIds,
  );
  const subAgents = useSubAgents(
    connection.threadClient,
    restoredThread?.metadata ?? null,
  );
  const [draftDirectories, setDraftDirectories] = useState<ReadonlyMap<string, TaskDirectory | null>>(
    () => new Map(),
  );
  const draftDirectory = activeTabId === null
    ? null
    : draftDirectories.get(activeTabId) ?? null;
  const setDraftDirectory = useCallback((directory: TaskDirectory | null) => {
    if (activeTabId === null) {
      return;
    }
    setDraftDirectories((current) => {
      const next = new Map(current);
      next.set(activeTabId, directory);
      return next;
    });
  }, [activeTabId]);
  const tabDraftStore = useMemo(
    () => createTransientDraftStore(draftStore),
    [draftStore],
  );
  const activeComposerDraftKey = composerDraftKey(
    windowState.windowState?.windowId ?? null,
    boundServerId,
    activeTabId,
    currentThreadId,
  );
  const queueEditing = useQueueMessageEditing({
    client: connection.conversationClient,
    threadId: currentThreadId,
    draftKey: activeComposerDraftKey,
    draftStore: tabDraftStore,
  });
  const conversationBusy = conversation.submitting || queueEditing.pending;
  const { draft: attachmentDraft, tabIds: attachmentTabIds } = useTabAttachments(
    boundServerId,
    windowTabs,
    activeTabId,
  );
  const updateTabSession = useCallback((
    tabId: string,
    threadId: string,
    session: ThreadSessionControls | null,
  ) => {
    setTabSessions((current) => {
      const existing = current.get(tabId);
      if (session === null) {
        if (existing?.threadId !== threadId) {
          return current;
        }
        const next = new Map(current);
        next.delete(tabId);
        return next;
      }
      if (
        existing?.threadId === threadId &&
        existing.state === session.state &&
        existing.loadOlderTurns === session.loadOlderTurns &&
        existing.loadTurnItemPage === session.loadTurnItemPage
      ) {
        return current;
      }
      const next = new Map(current);
      next.set(tabId, {
        threadId,
        state: session.state,
        loadOlderTurns: session.loadOlderTurns,
        loadTurnItemPage: session.loadTurnItemPage,
        preparedClient: null,
      });
      return next;
    });
  }, []);
  const selectedServerId = windowState.windowState?.serverId ?? null;
  const selectedServer = selectedServerId === null
    ? undefined
    : configuration.serversById[selectedServerId];
  const configuredCwd = selectedServer?.configuration.type === "localStdio"
    ? selectedServer.configuration.defaultWorkingDirectory ?? null
    : null;
  const projects = useServerProjects(
    connection.currentServerId === boundServerId ? connection.serverEvents : null,
    connection.refreshProjects,
  );
  const composerDirectory = useMemo<TaskDirectory | null>(
    () => restoredThread
      ? { path: restoredThread.metadata.cwd }
      : resolveTaskDirectory(draftDirectory, projects, configuredCwd),
    [restoredThread, draftDirectory, projects, configuredCwd],
  );
  const composerCwd = composerDirectory?.path ?? null;

  // 固定默认选择，避免服务器调整顺序时把已有草稿发往另一个项目
  useEffect(() => {
    if (currentThreadId === null && draftDirectory === null && projects.status === "ready" && composerDirectory) {
      setDraftDirectory(composerDirectory);
    }
  }, [currentThreadId, draftDirectory, projects.status, composerDirectory, setDraftDirectory]);

  const composerCapabilities = useComposerCapabilities(
    connection.capabilityClient,
    composerCwd,
    connection.conversationClient,
  );
  const composerThreadSettings = restoredThread?.modelSettings ?? null;
  const composerDefaultModel = composerThreadSettings?.model
    ?? composerCapabilities.defaultModel;
  const composerDefaultEffort = composerThreadSettings === null
    ? composerCapabilities.defaultEffort
    : composerThreadSettings.effort;
  const composerDefaultModelSource = composerThreadSettings !== null
    ? "thread" as const
    : composerCapabilities.defaultModel !== null || composerCapabilities.defaultEffort !== null
      ? "config" as const
      : "catalog" as const;
  const serverInteractions = useServerInteractions(connection.interactionClient);
  const accountIdentity = useAccountIdentity(connection.accountClient);
  const accountRateLimits = useAccountRateLimits(connection.accountClient);
  const accountTokenUsage = useAccountTokenUsage(connection.accountClient);
  const refreshAccountDetails = useCallback(async () => {
    await Promise.all([
      accountIdentity.refresh(),
      accountRateLimits.refresh(),
    ]);
  }, [accountIdentity.refresh, accountRateLimits.refresh]);
  const preferences = usePreferences(preferencesStore);
  const connectionTest = useServerConnectionTest(connectionTestOptions);
  const mutations = useServerProfileMutations(
    profiles.runMutation,
    mutationCommands,
  );
  const proxyMutations = useProxyProfileMutations(
    profiles.runMutation,
    proxyMutationCommands,
  );
  const plaintextCredentialConfirmation =
    usePlaintextCredentialConfirmation(credentialStorageStatusLoader);
  const [editor, setEditor] = useState<ActiveServerEditor | null>(null);
  const editorPresence = usePresenceValue(editor);
  const [pendingReconnect, setPendingReconnect] =
    useState<PendingServerReconnect | null>(null);
  const [proxyEditor, setProxyEditor] = useState<ActiveProxyEditor | null>(null);
  const proxyEditorPresence = usePresenceValue(proxyEditor);
  const [deletingProxyId, setDeletingProxyId] = useState<ProxyId | null>(null);
  const [deletingServerId, setDeletingServerId] = useState<ServerId | null>(
    null,
  );
  const [deletingThreadId, setDeletingThreadId] = useState<string | null>(null);
  const threadTools = useRef<ThreadToolsHandle>(null);
  const [pendingForkTurnId, setPendingForkTurnId] = useState<string | null>(null);
  const [forkingTurnId, setForkingTurnId] = useState<string | null>(null);
  const [forkError, setForkError] = useState<string | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);
  const [previewRequest, setPreviewRequest] = useState<FilePreviewRequest | null>(null);
  const [externalLink, setExternalLink] = useState<ExtractedLink | null>(null);
  const [externalLinkError, setExternalLinkError] = useState<string | null>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSection | null>(null);
  const [recentConnectionError, setRecentConnectionError] = useState<string | null>(null);
  const [keyboardShortcutsOpen, setKeyboardShortcutsOpen] = useState(false);
  const [composerFocusTabId, setComposerFocusTabId] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [focusComposerOpen, setFocusComposerOpen] = useState(false);
  const changeFocusMode = useCallback((enabled: boolean) => {
    setComposerFocusTabId(null);
    setFocusMode(enabled);
    setFocusComposerOpen(false);
  }, []);
  const showFocusComposer = useCallback(() => setFocusComposerOpen(true), []);
  const hideFocusComposer = useCallback(() => setFocusComposerOpen(false), []);
  const [draftThreadPresence, setDraftThreadPresence] =
    useState<DraftThreadPresence>({ keyPrefix: null, threadIds: new Set() });
  const [transientDraftPresence, setTransientDraftPresence] =
    useState<TransientDraftPresence>({
      knownTabIds: new Set(),
      keyPrefix: null,
      tabIds: new Set(),
    });
  const [pendingTabClose, setPendingTabClose] =
    useState<PendingTabClose | null>(null);
  const [bulkTabsClosing, setBulkTabsClosing] = useState(false);
  const [shortcutStatus, setShortcutStatus] = useState<string | null>(null);
  const [commandLocationRequest, setCommandLocationRequest] =
    useState<ItemLocationRequest | null>(null);
  const [questionLocationRequest, setQuestionLocationRequest] =
    useState<ItemLocationRequest | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<DesktopNotificationPermission>("default");
  const [openingExternalLink, setOpeningExternalLink] = useState(false);
  const trustedDomainsRef = useRef(new Set<string>());
  const [windowActionError, setWindowActionError] = useState<string | null>(
    null,
  );
  const [pendingDeepLink, setPendingDeepLink] = useState<DeepLinkTarget | null>(null);
  const [configuredServerStatuses, setConfiguredServerStatuses] = useState<
    readonly ConfiguredServerStatus[]
  >([]);
  const [windowReferenceError, setWindowReferenceError] = useState<
    string | null
  >(null);
  const [
    windowReferenceSubscriptionAttempt,
    setWindowReferenceSubscriptionAttempt,
  ] = useState(0);
  const editorSequenceRef = useRef(0);
  const recordedProxyTestRef = useRef<string | null>(null);
  const draftPresenceOverridesRef = useRef<DraftPresenceOverrides>({
    keyPrefix: null,
    entries: new Map(),
  });
  const persistedProxyTestRef = useRef<ProxyProfile | null>(null);
  const conversationActivityRef = useRef<{
    readonly threadId: string | null;
    readonly activeTurnId: string | null;
  }>({ threadId: null, activeTurnId: null });
  const notifiedApprovalKeysRef = useRef(new Set<string>());
  const previousConnectionPhaseRef = useRef(connection.view.phase);
  const appliedWindowServerRef = useRef<ServerId | null | undefined>(
    undefined,
  );

  const openProtocolDebugger = useCallback(() => {
    setWindowActionError(null);
    void protocolDebugWindowOpener().catch(() => {
      setWindowActionError("无法打开协议检查器，请重试");
    });
  }, [protocolDebugWindowOpener]);
  const deepLinkInFlightRef = useRef(false);
  const commandLocationSequenceRef = useRef(0);
  const questionLocationSequenceRef = useRef(0);

  const servers = useMemo(
    () =>
      configuration.serverIds.flatMap((serverId) => {
        const profile = configuration.serversById[serverId];
        return profile === undefined ? [] : [profile];
      }),
    [configuration],
  );
  const proxies = useMemo(
    () =>
      configuration.proxyIds.flatMap((proxyId) => {
        const profile = configuration.proxiesById[proxyId];
        return profile === undefined ? [] : [profile];
      }),
    [configuration],
  );
  const highRiskServerIds = useMemo(
    () => collectHighRiskServerIds(servers, proxies),
    [proxies, servers],
  );
  const windowId = windowState.windowState?.windowId ?? null;
  const draftKeyPrefix = composerDraftKeyPrefix(windowId, boundServerId);
  const transientKeyPrefix = transientDraftKeyPrefix(windowId, boundServerId);
  const draftThreadIds = draftThreadPresence.keyPrefix === draftKeyPrefix
    ? draftThreadPresence.threadIds
    : EMPTY_THREAD_IDS;
  const transientDraftTabIds = useMemo(() => new Set([
    ...(transientDraftPresence.keyPrefix === transientKeyPrefix
      ? transientDraftPresence.tabIds
      : EMPTY_THREAD_IDS),
    ...windowTabs.flatMap((tab) => tab.threadId === null && attachmentTabIds.has(tab.id)
      ? [tab.id]
      : []),
  ]), [attachmentTabIds, transientDraftPresence, transientKeyPrefix, windowTabs]);
  const knownTransientDraftTabIds =
    transientDraftPresence.keyPrefix === transientKeyPrefix
      ? transientDraftPresence.knownTabIds
      : EMPTY_THREAD_IDS;
  const deletingServer =
    deletingServerId === null
      ? null
      : (configuration.serversById[deletingServerId] ?? null);
  const deletingProxy = deletingProxyId === null
    ? null
    : (configuration.proxiesById[deletingProxyId] ?? null);
  const deletingThread =
    deletingThreadId === null
      ? null
      : (serverThreads.threads.find(({ id }) => id === deletingThreadId) ?? null);
  const boundServerName =
    boundServerId === null
      ? "当前服务器"
      : (configuration.serversById[boundServerId]?.name ?? "当前服务器");
  const boundServer =
    boundServerId === null ? null : (configuration.serversById[boundServerId] ?? null);
  const displayedRestoredThread = useMemo(
    () => restoredThread === null
      ? null
      : ({
          ...restoredThread,
          turns:
            conversation.threadId !== restoredThread.metadata.id ||
              (conversation.turns.length === 0 && restoredThread.turns.length > 0)
              ? restoredThread.turns
              : conversation.turns,
        }),
    [conversation.threadId, conversation.turns, restoredThread],
  );
  const pendingThreadResults = usePendingThreadResults({
    activeThreadId: currentThreadId,
    activeThreadReady:
      threadRestorePhase === "ready" && displayedRestoredThread !== null,
    activeTurns: displayedRestoredThread?.turns ?? EMPTY_THREAD_TURNS,
    client: connection.threadClient,
    serverId: boundServerId,
    store: pendingThreadResultStore,
    windowFocusSource,
  });
  const asyncQuestionSendingDisabled = connection.view.phase !== "ready"
    || conversation.threadId !== currentThreadId
    || threadRestorePhase !== "ready"
    || conversationBusy || conversation.stopping || conversation.shellCommandActive;
  const recentQuestion = recentAsyncQuestion(displayedRestoredThread?.turns ?? EMPTY_THREAD_TURNS);
  useUserInputNotifications({
    client: connection.threadClient,
    enabled: !preferences.loading && preferences.preferences.notifyUserInput,
    notificationService,
    pending: serverInteractions.pending,
    subscribedThreadIds,
    windowId,
  });

  useEffect(() => {
    setCommandLocationRequest(null);
    setQuestionLocationRequest(null);
  }, [boundServerId, currentThreadId]);

  useEffect(() => {
    if (
      composerFocusTabId === null ||
      activeTabId !== composerFocusTabId ||
      restoredThread === null ||
      connection.view.phase !== "ready" ||
      conversationBusy
    ) {
      return;
    }
    const composer = document.querySelector<HTMLTextAreaElement>(
      "[data-composer-input]",
    );
    if (composer === null || composer.disabled) {
      return;
    }
    if (focusMode) setFocusComposerOpen(true);
    else composer.focus();
    setComposerFocusTabId(null);
  }, [
    activeTabId,
    composerFocusTabId,
    focusMode,
    connection.view.phase,
    conversationBusy,
    restoredThread,
  ]);

  useEffect(() => {
    let disposed = false;
    draftPresenceOverridesRef.current = {
      keyPrefix: draftKeyPrefix,
      entries: new Map(),
    };
    setDraftThreadPresence({ keyPrefix: draftKeyPrefix, threadIds: new Set() });
    if (draftKeyPrefix === null) {
      return () => { disposed = true; };
    }
    void draftStore.listKeys(draftKeyPrefix).then(
      (draftKeys) => {
        if (disposed) return;
        const threadIds = new Set<string>();
        for (const draftKey of draftKeys) {
          const threadId = draftThreadId(draftKeyPrefix, draftKey);
          if (threadId !== null) threadIds.add(threadId);
        }
        const overrides = draftPresenceOverridesRef.current;
        if (overrides.keyPrefix === draftKeyPrefix) {
          for (const [threadId, present] of overrides.entries) {
            if (present) threadIds.add(threadId);
            else threadIds.delete(threadId);
          }
        }
        setDraftThreadPresence({ keyPrefix: draftKeyPrefix, threadIds });
      },
      () => undefined,
    );
    return () => { disposed = true; };
  }, [draftKeyPrefix, draftStore]);

  const updateDraftPresence = useCallback((draftKey: string, present: boolean) => {
    const transientTabId = transientDraftTabId(
      windowId,
      boundServerId,
      draftKey,
    );
    if (transientTabId !== null) {
      setTransientDraftPresence((current) => {
        const knownTabIds = new Set(
          current.keyPrefix === transientKeyPrefix ? current.knownTabIds : [],
        );
        const tabIds = new Set(
          current.keyPrefix === transientKeyPrefix ? current.tabIds : [],
        );
        knownTabIds.add(transientTabId);
        if (present) tabIds.add(transientTabId);
        else tabIds.delete(transientTabId);
        return { knownTabIds, keyPrefix: transientKeyPrefix, tabIds };
      });
      return;
    }
    if (draftKeyPrefix === null) return;
    const threadId = draftThreadId(draftKeyPrefix, draftKey);
    if (threadId === null) return;
    const overrides = draftPresenceOverridesRef.current;
    if (overrides.keyPrefix !== draftKeyPrefix) {
      draftPresenceOverridesRef.current = {
        keyPrefix: draftKeyPrefix,
        entries: new Map([[threadId, present]]),
      };
    } else {
      overrides.entries.set(threadId, present);
    }
    setDraftThreadPresence((current) => {
      const threadIds = new Set(
        current.keyPrefix === draftKeyPrefix ? current.threadIds : [],
      );
      if (present) threadIds.add(threadId);
      else threadIds.delete(threadId);
      return { keyPrefix: draftKeyPrefix, threadIds };
    });
  }, [boundServerId, draftKeyPrefix, transientKeyPrefix, windowId]);

  useEffect(() => {
    let disposed = false;
    let release: (() => void) | null = null;
    void configuredServerStatusSubscriber((statuses) => {
      if (!disposed) setConfiguredServerStatuses(statuses);
    }).then(
      (unsubscribe) => {
        if (disposed) unsubscribe();
        else release = unsubscribe;
      },
      () => {
        if (!disposed) setConfiguredServerStatuses([]);
      },
    );
    return () => {
      disposed = true;
      release?.();
    };
  }, [configuredServerStatusSubscriber]);

  useEffect(() => {
    let active = true;
    void notificationService.permission().then((permission) => {
      if (active) setNotificationPermission(permission);
    });
    return () => {
      active = false;
    };
  }, [notificationService]);

  useEffect(() => {
    const threadId = currentThreadId;
    const previous = conversationActivityRef.current;
    const latestTurn = displayedRestoredThread?.turns.at(-1);
    if (
      preferences.preferences.notifyTaskComplete &&
      previous.threadId === threadId &&
      previous.activeTurnId !== null &&
      conversation.activeTurnId === null &&
      latestTurn?.status === "completed"
    ) {
      void notificationService.show({
        title: "Codex 任务已完成",
        body: "返回对应窗口查看结果",
        tag: `task:${windowId ?? "main"}:${threadId ?? "draft"}`,
      });
    }
    conversationActivityRef.current = {
      threadId,
      activeTurnId: conversation.activeTurnId,
    };
  }, [
    conversation.activeTurnId,
    displayedRestoredThread?.turns,
    notificationService,
    preferences.preferences.notifyTaskComplete,
    windowId,
    currentThreadId,
  ]);

  useEffect(() => {
    const currentKeys = new Set(serverInteractions.pending.map(({ key }) => key));
    const hasNewRequest = serverInteractions.pending.some(
      ({ key, request }) => request.method !== "item/tool/requestUserInput"
        && !notifiedApprovalKeysRef.current.has(key),
    );
    if (hasNewRequest && preferences.preferences.notifyApproval) {
      void notificationService.show({
        title: "Codex 正在等待审批",
        body: "返回对应窗口查看并处理请求",
        tag: `approval:${windowId ?? "main"}`,
      });
    }
    notifiedApprovalKeysRef.current = currentKeys;
  }, [
    notificationService,
    preferences.preferences.notifyApproval,
    serverInteractions.pending,
    windowId,
  ]);

  useEffect(() => {
    const previous = previousConnectionPhaseRef.current;
    if (
      preferences.preferences.notifyConnectionFailure &&
      previous !== "error" &&
      connection.view.phase === "error"
    ) {
      void notificationService.show({
        title: "Codex 连接失败",
        body: "返回窗口查看连接诊断或重试",
        tag: `connection:${windowId ?? "main"}:${boundServerId ?? "unbound"}`,
      });
    }
    previousConnectionPhaseRef.current = connection.view.phase;
    if (connection.view.phase === "error" && connection.view.detail !== null) {
      setRecentConnectionError(connection.view.detail);
    }
  }, [
    boundServerId,
    connection.view.detail,
    connection.view.phase,
    notificationService,
    preferences.preferences.notifyConnectionFailure,
    windowId,
  ]);

  const contentTitle =
    currentThreadDeleted
      ? "会话已删除"
      : restoredThread === null
        ? currentThreadId === null
          ? "新任务"
          : "正在恢复会话"
        : threadDisplayTitle(restoredThread.metadata);
  const contentSubtitle = restoredThread?.metadata.cwd
    ? getBasename(restoredThread.metadata.cwd)
    : boundServerName;
  const isWindowStateLoading =
    windowState.status === "idle" ||
    windowState.status === "loading";
  const boundServerUnavailable =
    profiles.status === "ready" &&
    boundServerId !== null &&
    configuration.serversById[boundServerId] === undefined;
  const applicationError =
    windowState.error ??
    profiles.error ??
    windowActionError ??
    (boundServerUnavailable
      ? "当前窗口绑定的服务器不存在，请重新选择或新建服务器"
      : null);
  const configurationErrorSummary = windowState.error ?? profiles.error;
  const shellDetail =
    applicationError ??
    connection.view.detail;
  const isRestoringBoundServer =
    boundServerId !== null && connection.currentServerId !== boundServerId;

  useEffect(() => {
    void setWindowTitle(boundServer?.name ?? "Codex Desktop");
  }, [boundServer?.name]);

  useEffect(() => {
    if (shortcutStatus === null) return;
    const timeout = window.setTimeout(() => setShortcutStatus(null), 2_000);
    return () => window.clearTimeout(timeout);
  }, [shortcutStatus]);

  useEffect(() => {
    setDraftDirectories(new Map());
  }, [boundServerId]);

  useEffect(() => {
    if (windowId === null) {
      return;
    }

    let disposed = false;
    let unlisten: (() => void) | null = null;
    void windowReferenceSubscriber(profiles.reload).then(
      (release) => {
        if (disposed) {
          release();
        } else {
          unlisten = release;
          setWindowReferenceError(null);
        }
      },
      () => {
        if (!disposed) {
          setWindowReferenceError("无法同步其他窗口状态，请重试");
        }
      },
    );
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [
    profiles.reload,
    windowId,
    windowReferenceSubscriber,
    windowReferenceSubscriptionAttempt,
  ]);

  useEffect(() => {
    if (windowId === null) {
      return;
    }
    let disposed = false;
    let release: (() => void) | null = null;
    void windowStateSubscriber(windowState.applyExternalState).then(
      (unsubscribe) => {
        if (disposed) {
          unsubscribe();
        } else {
          release = unsubscribe;
        }
      },
      () => {
        if (!disposed) {
          setWindowActionError("无法同步标签状态，请重试");
        }
      },
    );
    return () => {
      disposed = true;
      release?.();
    };
  }, [windowId, windowState.applyExternalState, windowStateSubscriber]);

  useEffect(() => {
    let disposed = false;
    let release: (() => void) | null = null;
    void deepLinkSubscriber(
      (target) => {
        if (!disposed) setPendingDeepLink(target);
      },
      () => {
        if (!disposed) setWindowActionError("无法读取深链目标");
      },
    ).then((unsubscribe) => {
      if (disposed) unsubscribe();
      else release = unsubscribe;
    });
    return () => {
      disposed = true;
      release?.();
    };
  }, [deepLinkSubscriber]);

  useEffect(() => {
    if (
      pendingDeepLink === null ||
      deepLinkInFlightRef.current ||
      profiles.status !== "ready" ||
      windowState.status !== "ready"
    ) {
      return;
    }
    if (configuration.serversById[pendingDeepLink.serverId] === undefined) {
      setWindowActionError("深链引用的服务器尚未保存");
      setPendingDeepLink(null);
      return;
    }
    deepLinkInFlightRef.current = true;
    const target = pendingDeepLink;
    void (async () => {
      try {
        if ((windowState.windowState?.serverId ?? null) !== target.serverId) {
          await windowState.bindServer(target.serverId);
          appliedWindowServerRef.current = undefined;
          profiles.reload();
        }
        if (target.threadId !== undefined) {
          await windowState.openTab(target.threadId);
        }
        setWindowActionError(null);
      } catch (error) {
        if (
          error instanceof WindowStateControllerError &&
          error.code === "serverAlreadyOpen"
        ) {
          try {
            await windowOpener({
              serverId: target.serverId,
              ...(target.threadId === undefined
                ? {}
                : { threadId: target.threadId }),
            });
            setWindowActionError(null);
          } catch {
            setWindowActionError("无法打开深链目标，请重试");
          }
        } else {
          setWindowActionError("无法打开深链目标，请重试");
        }
      } finally {
        deepLinkInFlightRef.current = false;
        setPendingDeepLink((current) => current === target ? null : current);
      }
    })();
  }, [configuration.serversById, pendingDeepLink, profiles, windowState]);

  useEffect(() => {
    if (
      profiles.status !== "ready" ||
      windowState.status !== "ready" ||
      windowState.windowState === null
    ) {
      return;
    }
    const serverId = windowState.windowState.serverId ?? null;
    if (appliedWindowServerRef.current === serverId) {
      return;
    }
    if (serverId !== null && configuration.serversById[serverId] === undefined) {
      return;
    }
    appliedWindowServerRef.current = serverId;
    if (serverId !== null) {
      void connection.connect(serverId);
    }
  }, [
    configuration.serversById,
    connection,
    profiles.status,
    windowState.status,
    windowState.windowState,
  ]);
  const serverConnectionViews = useMemo<
    Readonly<Record<string, ServerConnectionView | undefined>>
  >(() => {
    const views: Record<string, ServerConnectionView> = {};
    for (const status of configuredServerStatuses) {
      views[status.serverId] = {
        phase: status.phase,
        errorSummary: null,
      };
    }
    if (connection.currentServerId !== null) {
      views[connection.currentServerId] = {
        phase: connection.view.phase,
        errorSummary:
          connection.view.phase === "error" ? connection.view.detail : null,
      };
    }
    return views;
  }, [configuredServerStatuses, connection.currentServerId, connection.view]);

  const nextEditorSessionId = (): string => {
    editorSequenceRef.current += 1;
    return `server-editor-${editorSequenceRef.current}`;
  };
  const openCreateEditor = async () => {
    if (profiles.status !== "ready") {
      return;
    }
    try {
      await connectionTest.reset();
    } catch {
      return;
    }
    mutations.resetSave();
    setEditor({
      sessionId: nextEditorSessionId(),
      mode: { type: "create" },
    });
  };
  const openEditEditor = async (serverId: ServerId) => {
    if (profiles.status !== "ready") {
      return;
    }
    const profile = configuration.serversById[serverId];
    if (profile === undefined) {
      return;
    }
    try {
      await connectionTest.reset();
    } catch {
      return;
    }
    mutations.resetSave();
    setEditor({
      sessionId: nextEditorSessionId(),
      mode: { type: "edit", profile },
    });
  };
  const closeEditor = async () => {
    const activeEditor = editor;
    if (activeEditor === null) {
      return;
    }
    try {
      await connectionTest.cancel();
    } catch {
      return;
    }
    mutations.resetSave();
    plaintextCredentialConfirmation.clear("server");
    setEditor((current) =>
      current?.sessionId === activeEditor.sessionId ? null : current,
    );
  };
  const saveEditor = async (
    submission: ServerEditorSubmission,
    plaintextFallbackConfirmed = false,
  ): Promise<boolean> => {
    const activeEditor = editor;
    if (activeEditor === null) {
      return false;
    }
    const outcome = await mutations.saveProfile(
      activeEditor.mode,
      submission,
      plaintextFallbackConfirmed,
    );
    const promptReconnectForCurrentEdit = (profile: ServerProfile) => {
      if (
        activeEditor.mode.type === "edit" &&
        boundServerId === profile.serverId
      ) {
        setPendingReconnect({
          serverId: profile.serverId,
          serverName: profile.name,
        });
      }
    };
    if (outcome.status === "saved") {
      void connectionTest.reset().catch(() => undefined);
      setEditor((current) =>
        current?.sessionId === activeEditor.sessionId ? null : current,
      );
      promptReconnectForCurrentEdit(outcome.profile);
      return false;
    }
    if (outcome.status === "partiallySaved") {
      const confirmationRequired =
        outcome.errorCode === "plaintextCredentialConfirmationRequired";
      if (
        outcome.dataEffect === "configurationSavedCredentialNotSaved" &&
        !confirmationRequired
      ) {
        promptReconnectForCurrentEdit(outcome.profile);
      }
      setEditor((current) => {
        if (current?.sessionId !== activeEditor.sessionId) {
          return current;
        }
        return {
          ...current,
          mode: { type: "edit", profile: outcome.profile },
          ...(activeEditor.mode.type === "create"
            ? { createdProfileContinuationId: outcome.profile.serverId }
            : {}),
        };
      });
      return confirmationRequired;
    }
    return false;
  };

  const openCreateProxyEditor = async (origin: ActiveProxyEditor["origin"]) => {
    try {
      await connectionTest.reset();
    } catch {
      return;
    }
    proxyMutations.resetSave();
    persistedProxyTestRef.current = null;
    setProxyEditor({ mode: { type: "create" }, origin });
  };

  const openEditProxyEditor = async (
    proxyId: ProxyId,
    origin: ActiveProxyEditor["origin"] = "settings",
  ) => {
    const profile = configuration.proxiesById[proxyId];
    if (profile === undefined) return;
    try {
      await connectionTest.reset();
    } catch {
      return;
    }
    proxyMutations.resetSave();
    persistedProxyTestRef.current = null;
    setProxyEditor({ mode: { type: "edit", profile }, origin });
  };

  const closeProxyEditor = async () => {
    try {
      await connectionTest.cancel();
    } catch {
      return;
    }
    proxyMutations.resetSave();
    persistedProxyTestRef.current = null;
    plaintextCredentialConfirmation.clear("proxy");
    setProxyEditor(null);
  };

  const saveProxyEditor = async (
    submission: ProxyEditorSubmission,
    plaintextFallbackConfirmed = false,
  ): Promise<boolean> => {
    const active = proxyEditor;
    if (active === null) return false;
    const outcome = await proxyMutations.saveProfile(
      active.mode,
      submission,
      plaintextFallbackConfirmed,
    );
    const confirmationRequired =
      outcome.status === "partiallySaved" &&
      outcome.errorCode === "plaintextCredentialConfirmationRequired";
    if (outcome.status === "saved") {
      setProxyEditor(null);
    } else if (outcome.status === "partiallySaved") {
      setProxyEditor({ ...active, mode: { type: "edit", profile: outcome.profile } });
    }
    if (
      outcome.status !== "failed" &&
      !confirmationRequired &&
      active.mode.type === "edit" &&
      boundServer?.configuration.type === "remoteWebSocket" &&
      boundServer.configuration.proxyId === active.mode.profile.proxyId
    ) {
      setPendingReconnect({ serverId: boundServer.serverId, serverName: boundServer.name });
    }
    return confirmationRequired;
  };

  const prepareCredentialSave = async (
    pending: PendingPlaintextCredentialConfirmation,
  ): Promise<void> => {
    if (!await plaintextCredentialConfirmation.prepare(pending)) {
      return;
    }
    const confirmationRequired = pending.kind === "server"
      ? await saveEditor(pending.submission)
      : await saveProxyEditor(pending.submission);
    if (confirmationRequired) {
      plaintextCredentialConfirmation.request(pending);
    }
  };

  const confirmPlaintextCredentialSave = (): void => {
    const pending = plaintextCredentialConfirmation.confirm();
    if (pending === null) return;
    if (pending.kind === "server") {
      void saveEditor(pending.submission, true);
    } else {
      void saveProxyEditor(pending.submission, true);
    }
  };

  const testProxy = (serverId: ServerId, submission: ProxyEditorSubmission) => {
    const active = proxyEditor;
    const server = configuration.serversById[serverId];
    if (active === null || server?.configuration.type !== "remoteWebSocket") return;
    const credentialSource: ProxyConnectionTestInput["credentialSource"] =
      submission.credentialIntent.type === "set"
        ? {
            type: "provided",
            credential: submission.credentialIntent.credential,
          }
        : submission.credentialIntent.type === "keep" &&
            active.mode.type === "edit" &&
            active.mode.profile.credentialConfigured
          ? {
              type: "stored",
              proxyId: active.mode.profile.proxyId,
              expectedVersion: active.mode.profile.version,
            }
          : { type: "none" };
    const proxy: ProxyConnectionTestInput = {
      configuration: submission.configuration,
      credentialSource,
      ...(submission.sshHostKey === undefined
        ? {}
        : { sshHostKey: submission.sshHostKey }),
    };
    persistedProxyTestRef.current = active.mode.type === "edit" &&
      matchesPersistedProxyDraft(active.mode.profile, submission)
        ? active.mode.profile
        : null;
    void connectionTest.test(
      { type: "edit", profile: server },
      {
        name: server.name,
        configuration: {
          type: "remoteWebSocket",
          url: server.configuration.url,
          authentication: server.configuration.authentication,
          nonSensitiveHeaders: server.configuration.nonSensitiveHeaders,
          connectTimeoutMs: server.configuration.connectTimeoutMs,
          tlsCertificatePolicy: server.configuration.tlsCertificatePolicy,
          plaintextConfirmed: server.configuration.plaintextConfirmed,
        },
        credentialIntent: { type: "keep" },
      },
      proxy,
    );
  };

  const removeProxyHostKey = async () => {
    const active = proxyEditor;
    if (active?.mode.type !== "edit" || active.mode.profile.sshHostKey === undefined) return;
    const outcome = await proxyMutations.removeHostKey(active.mode.profile);
    if (outcome.status === "saved") {
      setProxyEditor((current) => current === null
        ? null
        : { ...current, mode: { type: "edit", profile: outcome.profile } });
    }
  };

  const confirmProxyHostKey = async (_prompt: unknown) => {
    await connectionTest.reset().catch(() => undefined);
  };

  const deleteProxy = async (profile: ProxyProfile) => {
    const outcome = await proxyMutations.deleteProfile(profile.proxyId, profile.version);
    if (outcome.status === "deleted") setDeletingProxyId(null);
  };

  useEffect(() => {
    const testState = connectionTest.state;
    const profile = persistedProxyTestRef.current;
    if (
      profile === null ||
      (testState?.type !== "succeeded" && testState?.type !== "failed")
    ) {
      if (testState?.type === "testing" || proxyEditor === null) recordedProxyTestRef.current = null;
      return;
    }
    const status = testState.type === "succeeded" ? "succeeded" : "failed";
    const key = `${profile.proxyId}:${profile.version}:${status}`;
    if (recordedProxyTestRef.current === key) return;
    recordedProxyTestRef.current = key;
    void proxyMutations.recordTest(profile, status).then((updated) => {
      if (updated === null) return;
      setProxyEditor((current) =>
        current?.mode.type === "edit" &&
        current.mode.profile.proxyId === updated.proxyId &&
        current.mode.profile.version === updated.version
          ? { ...current, mode: { type: "edit", profile: updated } }
          : current,
      );
    });
  }, [connectionTest.state, proxyEditor, proxyMutations.recordTest]);

  const deleteServer = async (
    serverId: ServerId,
    expectedVersion: number,
  ): Promise<void> => {
    const outcome = await mutations.deleteProfile(serverId, expectedVersion);
    if (outcome.status === "deleted") {
      setDeletingServerId((current) =>
        current === serverId ? null : current,
      );
    }
  };

  const reloadApplicationState = () => {
    setWindowActionError(null);
    if (windowReferenceError !== null) {
      setWindowReferenceError(null);
      setWindowReferenceSubscriptionAttempt((attempt) => attempt + 1);
    }
    profiles.reload();
    if (windowState.status === "error") {
      windowState.reload();
    }
  };

  const openThreadInNewTab = async (
    threadId: string,
    focusComposer = false,
  ): Promise<void> => {
    if (windowState.status !== "ready" || queueEditing.pending) {
      return;
    }
    setWindowActionError(null);
    try {
      const state = await windowState.openTab(threadId);
      if (focusComposer && state.activeTabId !== undefined) {
        setComposerFocusTabId(state.activeTabId);
      }
    } catch {
      setWindowActionError("无法在新标签打开会话，请重试");
    }
  };

  const openThreadFromSidebar = async (threadId: string): Promise<void> => {
    if (windowState.status !== "ready" || queueEditing.pending) {
      return;
    }
    const replaceableTab =
      activeTab?.threadId === null &&
      knownTransientDraftTabIds.has(activeTab.id) &&
      !transientDraftTabIds.has(activeTab.id)
        ? activeTab
        : null;
    if (replaceableTab === null) {
      await openThreadInNewTab(threadId, true);
      return;
    }
    setWindowActionError(null);
    try {
      const existingTab = windowTabs.find((tab) => tab.threadId === threadId);
      const state = existingTab === undefined
        ? await windowState.replaceActiveThread(threadId)
        : await windowState.closeTabs([replaceableTab.id], existingTab.id);
      setDraftDirectories((current) => {
        if (!current.has(replaceableTab.id)) {
          return current;
        }
        const next = new Map(current);
        next.delete(replaceableTab.id);
        return next;
      });
      setTransientDraftPresence((current) => {
        if (current.keyPrefix !== transientKeyPrefix) {
          return current;
        }
        const knownTabIds = new Set(current.knownTabIds);
        const tabIds = new Set(current.tabIds);
        knownTabIds.delete(replaceableTab.id);
        tabIds.delete(replaceableTab.id);
        return { knownTabIds, keyPrefix: current.keyPrefix, tabIds };
      });
      if (state.activeTabId !== undefined) {
        setComposerFocusTabId(state.activeTabId);
      }
    } catch {
      setWindowActionError("无法打开会话，请重试");
    }
  };

  const openNewTask = async (
    targetCwd: string | null = restoredThread?.metadata.cwd ?? null,
  ): Promise<void> => {
    if (windowState.status !== "ready" || queueEditing.pending) {
      return;
    }
    setWindowActionError(null);
    const targetTabId = activeTabId;
    const sourceWasThread = currentThreadId !== null;
    const previousDirectory = draftDirectory;
    setDraftDirectory(targetCwd === null ? null : { path: targetCwd });
    try {
      const state = await windowState.replaceActiveThread(null);
      if (sourceWasThread && targetTabId !== null) {
        const key = transientDraftKey(
          state.windowId,
          state.serverId ?? null,
          targetTabId,
        );
        if (key !== null) {
          tabDraftStore.resetTransient(key);
        }
      }
    } catch {
      if (targetTabId === activeTabId) {
        setDraftDirectory(previousDirectory);
      }
      setWindowActionError("无法新建任务，请重试");
    }
  };

  const openNewTab = useCallback(async (
    directory: TaskDirectory | null = composerDirectory,
  ): Promise<void> => {
    if (windowState.status !== "ready" || queueEditing.pending) {
      return;
    }
    setWindowActionError(null);
    try {
      const state = await windowState.openTab();
      if (state.activeTabId !== undefined && directory !== null) {
        setDraftDirectories((current) => {
          const next = new Map(current);
          next.set(state.activeTabId!, directory);
          return next;
        });
      }
    } catch {
      setWindowActionError("无法新建会话标签，请重试");
    }
  }, [composerDirectory, queueEditing.pending, windowState]);

  const activateTab = async (tabId: string): Promise<void> => {
    if (
      windowState.status !== "ready" ||
      conversationBusy ||
      tabId === activeTabId
    ) {
      return;
    }
    setWindowActionError(null);
    try {
      await windowState.activateTab(tabId);
    } catch {
      setWindowActionError("无法切换会话标签，请重试");
    }
  };

  const closeTab = async (tabId: string): Promise<void> => {
    if (windowState.status !== "ready" || conversationBusy) {
      return;
    }
    const tab = windowTabs.find(({ id }) => id === tabId);
    setWindowActionError(null);
    try {
      const state = await windowState.closeTab(tabId);
      setDraftDirectories((current) => {
        const next = new Map(current);
        next.delete(tabId);
        if (windowTabs.length === 1 && state.activeTabId !== undefined) {
          next.set(state.activeTabId, composerDirectory);
        }
        return next;
      });
      setTransientDraftPresence((current) => {
        if (
          current.keyPrefix !== transientKeyPrefix ||
          (!current.knownTabIds.has(tabId) && !current.tabIds.has(tabId))
        ) {
          return current;
        }
        const knownTabIds = new Set(current.knownTabIds);
        const tabIds = new Set(current.tabIds);
        knownTabIds.delete(tabId);
        tabIds.delete(tabId);
        return { knownTabIds, keyPrefix: current.keyPrefix, tabIds };
      });
      if (tab?.threadId === null) {
        const key = transientDraftKey(
          windowState.windowState?.windowId ?? null,
          boundServerId,
          tabId,
        );
        if (key !== null) {
          tabDraftStore.discardTransient(key);
        }
      }
    } catch {
      setWindowActionError("无法关闭会话标签，请重试");
    }
  };

  const closeTabGroup = async (request: PendingTabClose): Promise<void> => {
    if (
      windowState.status !== "ready" ||
      conversationBusy ||
      bulkTabsClosing
    ) {
      return;
    }
    const closingTabs = windowTabs.filter(({ id }) =>
      request.tabIds.includes(id)
    );
    if (closingTabs.length === 0) {
      setPendingTabClose(null);
      return;
    }
    setBulkTabsClosing(true);
    setWindowActionError(null);
    try {
      await windowState.closeTabs(request.tabIds, request.activeTabId);
      const closedTabIds = new Set(closingTabs.map(({ id }) => id));
      setDraftDirectories((current) => {
        if (![...closedTabIds].some((tabId) => current.has(tabId))) {
          return current;
        }
        const next = new Map(current);
        for (const tabId of closedTabIds) next.delete(tabId);
        return next;
      });
      setTransientDraftPresence((current) => {
        if (
          current.keyPrefix !== transientKeyPrefix ||
          ![...closedTabIds].some((tabId) =>
            current.knownTabIds.has(tabId) || current.tabIds.has(tabId)
          )
        ) {
          return current;
        }
        const knownTabIds = new Set(current.knownTabIds);
        const tabIds = new Set(current.tabIds);
        for (const tabId of closedTabIds) {
          knownTabIds.delete(tabId);
          tabIds.delete(tabId);
        }
        return { knownTabIds, keyPrefix: current.keyPrefix, tabIds };
      });
      for (const tab of closingTabs) {
        if (tab.threadId !== null) {
          continue;
        }
        const key = transientDraftKey(
          windowState.windowState?.windowId ?? null,
          boundServerId,
          tab.id,
        );
        if (key !== null) {
          tabDraftStore.discardTransient(key);
        }
      }
      setPendingTabClose(null);
    } catch {
      setPendingTabClose(null);
      setWindowActionError("无法关闭多个会话标签，请重试");
    } finally {
      setBulkTabsClosing(false);
    }
  };

  const requestTabGroupClose = (
    tabId: string,
    kind: PendingTabClose["kind"],
  ) => {
    if (
      windowState.status !== "ready" ||
      conversationBusy ||
      activeTabId === null
    ) {
      return;
    }
    const targetIndex = windowTabs.findIndex(({ id }) => id === tabId);
    if (targetIndex < 0) {
      return;
    }
    const closingTabs = kind === "others"
      ? windowTabs.filter(({ id }) => id !== tabId)
      : windowTabs.slice(targetIndex + 1);
    if (closingTabs.length === 0) {
      return;
    }
    const closingTabIds = Object.freeze(closingTabs.map(({ id }) => id));
    const request = {
      activeTabId:
        kind === "others" || closingTabIds.includes(activeTabId)
          ? tabId
          : activeTabId,
      draftCount: closingTabs.filter(
        ({ id, threadId }) =>
          threadId === null && transientDraftTabIds.has(id),
      ).length,
      kind,
      tabCount: closingTabs.length,
      tabIds: closingTabIds,
    } satisfies PendingTabClose;
    if (request.draftCount > 0) {
      setPendingTabClose(request);
    } else {
      void closeTabGroup(request);
    }
  };

  const openNewWindowTask = useCallback(() => {
    if (boundServerId === null) return;
    setWindowActionError(null);
    void windowOpener({ serverId: boundServerId }).then(
      () => profiles.reload(),
      () => setWindowActionError("无法打开服务器窗口，请重试"),
    );
  }, [boundServerId, profiles.reload, windowOpener]);

  useEffect(() => {
    const handleGlobalShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key === "Escape") {
        if (event.repeat) return;
        const blockingLayer = Array.from(document.querySelectorAll(
          '[aria-modal="true"], [role="dialog"], [role="menu"], [role="listbox"], [aria-label="会话侧栏"][data-open="true"]',
        )).find((element) => element.closest("[hidden], [inert]") === null);
        if (
          blockingLayer === undefined &&
          conversation.activeTurnId !== null &&
          !conversation.stopping
        ) {
          event.preventDefault();
          void conversation.stop();
        }
        return;
      }
      if (!event.ctrlKey || event.altKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === "f" && event.shiftKey) {
        if (event.repeat || Array.from(document.querySelectorAll(
          '[aria-modal="true"], [role="dialog"]:not([data-focus-composer]), [role="menu"], [role="listbox"]',
        )).some((element) => element.closest("[hidden], [inert]") === null)) return;
        event.preventDefault();
        changeFocusMode(!focusMode);
        return;
      }
      const editing = event.target instanceof HTMLElement && (
        event.target.matches("input, textarea, select") || event.target.isContentEditable
      );
      if (
        key === "tab" &&
        activeTabId !== null &&
        !conversationBusy
      ) {
        event.preventDefault();
        const target = adjacentTabId(
          windowTabs,
          activeTabId,
          event.shiftKey ? -1 : 1,
        );
        if (target !== null) {
          void windowState.activateTab(target);
        }
      } else if (
        (event.key === "PageUp" || event.key === "PageDown") &&
        activeTabId !== null &&
        !conversationBusy
      ) {
        event.preventDefault();
        const target = adjacentTabId(
          windowTabs,
          activeTabId,
          event.key === "PageDown" ? 1 : -1,
        );
        if (target !== null) {
          void windowState.activateTab(target);
        }
      } else if (
        !event.shiftKey &&
        /^[1-9]$/u.test(key) &&
        windowTabs.length > 0 &&
        !conversationBusy
      ) {
        event.preventDefault();
        const index = key === "9"
          ? windowTabs.length - 1
          : Math.min(Number(key) - 1, windowTabs.length - 1);
        const target = windowTabs[index];
        if (target !== undefined) {
          void windowState.activateTab(target.id);
        }
      } else if (
        (key === "n" || key === "t") &&
        !event.shiftKey &&
        !conversationBusy
      ) {
        event.preventDefault();
        void openNewTab();
      } else if (
        (key === "w" || event.key === "F4") &&
        !event.shiftKey &&
        activeTabId !== null &&
        !conversationBusy
      ) {
        event.preventDefault();
        void closeTab(activeTabId);
      } else if ((key === "/" && !event.shiftKey) || event.code === "Slash") {
        event.preventDefault();
        setKeyboardShortcutsOpen(true);
      } else if (key === ",") {
        event.preventDefault();
        setSettingsSection("appearance");
      } else if (key === "d" && event.shiftKey) {
        event.preventDefault();
        openProtocolDebugger();
      } else if (
        key === "n" &&
        event.shiftKey &&
        boundServerId !== null &&
        !conversationBusy
      ) {
        event.preventDefault();
        openNewWindowTask();
      } else if (key === "c" && event.shiftKey && !editing) {
        const markdown = latestAgentMarkdown(displayedRestoredThread);
        if (markdown !== null) {
          event.preventDefault();
          void navigator.clipboard.writeText(markdown).then(
            () => setShortcutStatus("已复制当前 AI 回答 Markdown"),
            () => setShortcutStatus("无法复制当前 AI 回答"),
          );
        }
      }
    };
    window.addEventListener("keydown", handleGlobalShortcut);
    return () => window.removeEventListener("keydown", handleGlobalShortcut);
  }, [
    focusMode,
    changeFocusMode,
    boundServerId,
    activeTabId,
    conversation.activeTurnId,
    conversationBusy,
    conversation.stop,
    conversation.stopping,
    displayedRestoredThread,
    closeTab,
    openNewTab,
    openNewWindowTask,
    openProtocolDebugger,
    windowState,
    windowTabs,
  ]);

  const updatePreferences = (patch: Partial<AppPreferences>) => {
    const notificationKeys = [
      "notifyTaskComplete",
      "notifyApproval",
      "notifyUserInput",
      "notifyConnectionFailure",
    ] as const;
    const enabling = notificationKeys.some((key) => patch[key] === true);
    if (!enabling || notificationPermission === "granted") {
      preferences.update(patch);
      return;
    }
    if (notificationPermission === "unsupported") {
      preferences.update(disableRequestedNotifications(patch));
      return;
    }
    void notificationService.requestPermission().then(
      (permission) => {
        setNotificationPermission(permission);
        preferences.update(permission === "granted" ? patch : disableRequestedNotifications(patch));
      },
      () => {
        setNotificationPermission("unsupported");
        preferences.update(disableRequestedNotifications(patch));
      },
    );
  };

  const deleteThread = async (threadId: string): Promise<void> => {
    const deleted = await serverThreads.deleteThread(threadId);
    if (!deleted) {
      return;
    }
    pendingThreadResults.clear(threadId);
    setDeletingThreadId((current) => (current === threadId ? null : current));
    const tab = windowState.windowState?.tabs.find(
      (candidate) => candidate.threadId === threadId,
    );
    if (windowState.status === "ready" && tab !== undefined) {
      try {
        await windowState.closeTab(tab.id);
      } catch {
        setWindowActionError("会话已删除，但无法更新当前窗口状态");
      }
    }
  };

  const archiveThread = async (threadId: string): Promise<void> => {
    const archived = await serverThreads.archiveThread(threadId);
    if (!archived) {
      return;
    }
    pendingThreadResults.clear(threadId);
    const tab = windowState.windowState?.tabs.find(
      (candidate) => candidate.threadId === threadId,
    );
    if (windowState.status === "ready" && tab !== undefined) {
      try {
        await windowState.closeTab(tab.id);
      } catch {
        setWindowActionError("会话已归档，但无法关闭对应标签");
      }
    }
  };

  const forkThread = async (turnId: string): Promise<void> => {
    const threadId = currentThreadId;
    if (
      connection.threadClient === null ||
      threadId === null ||
      forkingTurnId !== null ||
      windowState.status !== "ready"
    ) {
      return;
    }
    setForkingTurnId(turnId);
    setForkError(null);
    try {
      const response = await connection.threadClient.forkThread(threadId, turnId).result;
      await windowState.openTab(response.thread.id);
      setPendingForkTurnId(null);
    } catch {
      setForkError("无法创建会话分支，原会话未受影响，请重试");
    } finally {
      setForkingTurnId(null);
    }
  };

  const openConfirmedExternalLink = async (
    link: ExtractedLink,
    trustDomain: boolean,
  ): Promise<void> => {
    setOpeningExternalLink(true);
    setExternalLinkError(null);
    try {
      await externalUrlOpener(link.url);
      if (trustDomain) {
        trustedDomainsRef.current.add(link.domain);
      }
      setExternalLink(null);
    } catch {
      setExternalLink(link);
      setExternalLinkError(
        "网页未能通过系统默认浏览器打开，对话内容未受影响。请检查默认浏览器设置后重试，或复制网址手动打开",
      );
    } finally {
      setOpeningExternalLink(false);
    }
  };

  const openContentLink = (raw: string) => {
    if (/^data:/iu.test(raw)) {
      const image = decodeDataImageUrl(raw);
      if (image === null) {
        setContentError("图片数据无效、格式不支持或超过 16 MiB");
      } else {
        setContentError(null);
        setPreviewRequest({ type: "dataImage", dataUrl: raw, name: `图片.${image.extension}` });
      }
      return;
    }
    const resolved = resolveLink(raw, composerCwd);
    setContentError(null);
    switch (resolved.type) {
      case "file":
        setPreviewRequest({
          path: resolved.path,
          line: resolved.line,
          endLine: resolved.endLine,
          column: resolved.column,
        });
        return;
      case "external":
        setExternalLinkError(null);
        if (trustedDomainsRef.current.has(resolved.domain)) {
          void openConfirmedExternalLink(resolved, false);
        } else {
          setExternalLink(resolved);
        }
        return;
      case "anchor":
        document.getElementById(resolved.id)?.scrollIntoView({ block: "start" });
        return;
      case "blocked":
        setContentError(resolved.reason);
    }
  };

  const openDiff = (path: string, diff: string) => {
    setContentError(null);
    setPreviewRequest({ path, diff });
  };

  const connectServer = async (
    serverId: ServerId,
  ): Promise<ServerConnectionStartResult> => {
    if (queueEditing.pending) return "cancelled";
    setWindowActionError(null);
    if (profiles.status !== "ready" || windowState.status !== "ready") {
      setWindowActionError("服务器配置仍在加载，请稍后重试");
      return "cancelled";
    }
    try {
      await windowState.bindServer(serverId);
      appliedWindowServerRef.current = undefined;
      profiles.reload();
      return "started";
    } catch (error) {
      if (
        error instanceof WindowStateControllerError &&
        error.code === "serverAlreadyOpen"
      ) {
        return "cancelled";
      }
      setWindowActionError("无法切换服务器，请重试");
      return "cancelled";
    }
  };

  const openServerInNewWindow = (serverId: ServerId) => {
    setWindowActionError(null);
    void windowOpener({ serverId }).then(
      () => profiles.reload(),
      () => setWindowActionError("无法打开新窗口，请重试"),
    );
  };

  const activePendingInteractions = currentThreadId === null
    ? []
    : serverInteractions.pending.filter(
        ({ threadId }) => threadId === currentThreadId,
      );
  const tabViews = useMemo<readonly ThreadTabView[]>(
    () => windowTabs.map((tab) => {
      const thread = tab.threadId === null
        ? undefined
        : serverThreads.threads.find(({ id }) => id === tab.threadId);
      const directory = tab.threadId === null
        ? resolveTaskDirectory(draftDirectories.get(tab.id), projects, configuredCwd)
        : null;
      const cwd = thread?.cwd || directory?.path;
      const waiting = tab.threadId === null
        ? undefined
        : serverInteractions.pending.find(
            ({ threadId }) => threadId === tab.threadId,
          );
      const status = threadIndicatorStatus(thread, {
        approvalPending: waiting !== undefined,
        resultPending:
          tab.threadId !== null
          && pendingThreadResults.pendingThreadIds.has(tab.threadId),
      });
      return {
        id: tab.id,
        projectName: directory?.name ?? (cwd ? getBasename(cwd) : boundServerName),
        ...(cwd ? { projectPath: cwd } : {}),
        title: tab.threadId === null
          ? "新任务"
          : thread === undefined
            ? "正在恢复会话"
            : threadDisplayTitle(thread),
        ...(status === null ? {} : { status }),
      };
    }),
    [
      boundServerName,
      configuredCwd,
      draftDirectories,
      pendingThreadResults.pendingThreadIds,
      projects,
      serverInteractions.pending,
      serverThreads.threads,
      windowTabs,
    ],
  );
  const tabControlsDisabled =
    windowState.status !== "ready" || conversationBusy || bulkTabsClosing;

  const serverControl = (
    <ServerSwitcher
      configurationErrorSummary={configurationErrorSummary}
      configurationWarningSummary={windowReferenceError}
      currentServerId={boundServerId}
      highRiskServerIds={highRiskServerIds}
      isLoading={
        isWindowStateLoading ||
        profiles.status === "idle" ||
        profiles.status === "loading"
      }
      onConnect={connectServer}
      onCreate={() => void openCreateEditor()}
      onDelete={(serverId) => {
        mutations.resetDelete();
        setDeletingServerId(serverId);
      }}
      onEdit={(serverId) => void openEditEditor(serverId)}
      onOpenInNewWindow={openServerInNewWindow}
      onReloadConfiguration={reloadApplicationState}
      serverConnectionViews={serverConnectionViews}
      servers={servers}
    />
  );

  const readThreadImage = useMemo(
    () =>
      connection.threadClient === null
        ? undefined
        : createThreadImageLoader(connection.threadClient),
    [connection.threadClient],
  );

  return (
    <MarkdownFileContext value={{ client: connection.fileClient, cwd: composerCwd }}>
      {windowTabs.map((tab) => {
        if (tab.threadId === null) {
          return null;
        }
        const prepared = tabSessions.get(tab.id);
        return (
          <ThreadSubscription
            client={connection.threadClient}
            key={tab.id}
            onChange={updateTabSession}
            preparedState={
              prepared?.preparedClient === connection.threadClient &&
                prepared.threadId === tab.threadId
                ? prepared.state
                : null
            }
            tabId={tab.id}
            threadId={tab.threadId}
          />
        );
      })}
      <WindowResizeHandles />
      <ConnectionShell
        focusMode={focusMode}
        onFocusModeChange={changeFocusMode}
        {...(connection.view.phase === "ready" && (restoredThread !== null || currentThreadId === null)
          ? { onShowComposer: showFocusComposer } : {})}
        announcement={shortcutStatus}
        archiveNotices={serverThreads.archiveNotices}
        archivedThreadListError={serverThreads.archivedThreadListError}
        archivedThreadListPhase={serverThreads.archivedThreadListPhase}
        archivedThreads={serverThreads.archivedThreads}
        backgroundCommandCounts={backgroundTerminals.counts}
        contentSubtitle={contentSubtitle}
        contentTitle={contentTitle}
        currentThreadId={currentThreadId}
        draftThreadIds={draftThreadIds}
        hasMoreThreads={serverThreads.nextThreadCursor !== null}
        hasMorePinnedThreads={serverThreads.nextPinnedThreadCursor !== null}
        hasMoreArchivedThreads={serverThreads.nextArchivedThreadCursor !== null}
        loadingMoreArchivedThreads={serverThreads.loadingMoreArchivedThreads}
        loadingMoreThreads={serverThreads.loadingMoreThreads}
        loadingMorePinnedThreads={serverThreads.loadingMorePinnedThreads}
        mainContent={
          <ConversationWorkspace
            contentTransitionKey={
              activeTabId === null
                ? null
                : `${boundServerId ?? ""}:${activeTabId}:${currentThreadId ?? ""}`
            }
            focusMode={focusMode}
            composerExpanded={focusComposerOpen}
            onShowComposer={showFocusComposer}
            onHideComposer={hideFocusComposer}
            composer={
              connection.view.phase === "ready" && (
                restoredThread !== null ||
                currentThreadId === null
              ) ? (
                <Composer
                  inputHidden={focusMode && !focusComposerOpen}
                  {...(focusMode ? { onDismiss: hideFocusComposer } : {})}
                  onSubmitted={hideFocusComposer}
                  activeTurn={conversation.activeTurnId !== null}
                  attachmentDraft={attachmentDraft}
                  capabilitiesError={composerCapabilities.error}
                  canRunImmediateCommands={
                    currentThreadId !== null
                  }
                  cwd={composerCwd}
                  draftKey={activeComposerDraftKey}
                  draftStore={tabDraftStore}
                  queueEdit={queueEditing.request}
                  onQueueEditApplied={queueEditing.onApplied}
                  onQueueEditAvailabilityChange={queueEditing.onAvailabilityChange}
                  error={conversation.error}
                  accessoryPanel={
                    <>
                      {recentQuestion === null ? null : (
                        <RecentQuestionLink onClick={() => {
                          questionLocationSequenceRef.current += 1;
                          setQuestionLocationRequest({
                            itemId: recentQuestion.id,
                            requestId: questionLocationSequenceRef.current,
                          });
                        }} />
                      )}
                      {currentThreadId === null ? null : <ThreadQueuePanel
                        key={`${boundServerId}:${currentThreadId}`}
                        client={connection.conversationClient}
                        store={connection.serverEvents}
                        threadId={currentThreadId}
                        canEdit={queueEditing.available}
                        onEdit={queueEditing.edit}
                      />}
                      <TaskPlanPanel plan={turnPlan} />
                      <SubAgentPanel
                        agents={subAgents.agents}
                        client={connection.threadClient}
                        error={subAgents.error}
                        key={currentThreadId}
                        onRetry={subAgents.refresh}
                      />
                      <BackgroundCommandPanel
                        error={backgroundTerminals.error}
                        loaded={backgroundTerminals.loaded}
                        onLocate={(itemId) => {
                          commandLocationSequenceRef.current += 1;
                          setCommandLocationRequest({
                            itemId,
                            requestId: commandLocationSequenceRef.current,
                          });
                        }}
                        onTerminate={(processId) => {
                          void backgroundTerminals.terminate(processId);
                        }}
                        onTerminateAll={async (processIds) => {
                          await Promise.all(processIds.map((processId) =>
                            backgroundTerminals.terminate(processId)
                          ));
                        }}
                        terminals={backgroundTerminals.currentTerminals}
                        terminatingProcessIds={
                          backgroundTerminals.terminatingProcessIds
                        }
                        turns={displayedRestoredThread?.turns ?? []}
                      />
                    </>
                  }
                  contextIndicator={
                    <ContextWindowIndicator
                      compactDisabled={
                        currentThreadId === null ||
                        conversation.activeTurnId !== null ||
                        conversationBusy ||
                        conversation.stopping
                      }
                      onCompact={() => conversation.runImmediateCommand("compact")}
                      store={connection.serverEvents}
                      threadId={currentThreadId}
                    />
                  }
                  interactionPanel={
                    <ApprovalPanel
                      onOpenLink={openContentLink}
                      onRespond={serverInteractions.respond}
                      pending={activePendingInteractions}
                      resolvedElsewhereCount={serverInteractions.resolvedElsewhereCount}
                    />
                  }
                  models={composerCapabilities.models}
                  modelsLoading={
                    composerCapabilities.modelsLoading || (
                      composerThreadSettings === null && composerCapabilities.defaultsLoading
                    )
                  }
                  defaultModel={composerDefaultModel}
                  defaultEffort={composerDefaultEffort}
                  defaultModelSource={composerDefaultModelSource}
                  defaultPermission={composerCapabilities.defaultPermission}
                  mentionReferences={composerCapabilities.mentionReferences}
                  mentionsError={composerCapabilities.mentionsError}
                  mentionsLoading={composerCapabilities.mentionsLoading}
                  onLoadMentions={composerCapabilities.loadMentions}
                  onLoadSkills={composerCapabilities.loadSkills}
                  onCwdChange={setDraftDirectory}
                  onRetryProjects={connection.refreshProjects}
                  onRetryModels={composerCapabilities.retryModels}
                  onDraftPresenceChange={updateDraftPresence}
                  {...(boundServer?.configuration.type === "localStdio"
                    ? { onPickCwd: pickLocalDirectory }
                    : {})}
                  onRunImmediateCommand={conversation.runImmediateCommand}
                  onRunShellCommand={conversation.runShellCommand}
                  {...(currentThreadId !== null && !focusMode ? { onOpenGoal: () => threadTools.current?.openGoal() } : {})}
                  onOpenSettings={() => setSettingsSection("appearance")}
                  onQueue={conversation.queueInput}
                  onSearchFiles={composerCapabilities.searchFiles}
                  onSend={conversation.sendInput}
                  onStop={conversation.stop}
                  permissions={composerCapabilities.permissions}
                  permissionsLoading={composerCapabilities.permissionsLoading}
                  projects={projects}
                  projectId={currentThreadId === null
                    ? draftDirectory?.projectId ?? composerDirectory?.projectId ?? null
                    : null}
                  skills={composerCapabilities.skills}
                  skillsLoading={composerCapabilities.skillsLoading}
                  shellCommandActive={conversation.shellCommandActive}
                  showProjectPicker={currentThreadId === null}
                  stopping={conversation.stopping}
                  submitting={conversationBusy}
                />
              ) : null
            }
          >
            {displayedRestoredThread !== null ? (
              <ConversationActivityProvider store={connection.serverEvents} threadId={displayedRestoredThread.metadata.id}>
                <ConversationView
                  layoutKey={focusMode}
                  key={`${boundServerId}:${activeTabId}:${currentThreadId}`}
                  {...(activeTabId === null ? {} : {
                    readingState: tabReadingStates.get(activeTabId)!,
                  })}
                  actionError={
                    forkError ?? contentError ?? threadRestoreError
                  }
                  commandLocationRequest={commandLocationRequest}
                  questionLocationRequest={questionLocationRequest}
                  asyncQuestionReplyDisabled={asyncQuestionSendingDisabled}
                  onReplyToAsyncQuestion={(text) => conversation.sendInput([{ type: "text", text }])}
                  hasOlderTurns={
                    !activeThreadSession?.offline &&
                    typeof activeThreadSession?.olderTurnsCursor === "string"
                  }
                  loadingOlderTurns={
                    activeThreadSession?.loadingOlderTurns ?? false
                  }
                  olderTurnsError={
                    activeThreadSession?.olderTurnsError ?? null
                  }
                  {...(activeTabSession?.loadOlderTurns === null ||
                      activeTabSession?.loadOlderTurns === undefined
                    ? {}
                    : { onLoadOlderTurns: activeTabSession.loadOlderTurns })}
                  {...(activeThreadSession?.offline ||
                      activeTabSession?.loadTurnItemPage === null ||
                      activeTabSession?.loadTurnItemPage === undefined
                    ? {}
                    : { onLoadTurnItemPage: activeTabSession.loadTurnItemPage })}
                  onOpenDiff={openDiff}
                  onOpenLink={openContentLink}
                  onOpenImage={(url, name) => {
                    setContentError(null);
                    setPreviewRequest({ dataUrl: url, name, type: "dataImage" });
                  }}
                  onOpenTextPreview={(request) => {
                    setContentError(null);
                    setPreviewRequest(request);
                  }}
                  {...(readThreadImage === undefined ? {} : { readThreadImage })}
                  {...(
                    connection.view.phase !== "ready" ||
                    serverThreads.offline ||
                    activeThreadSession?.offline
                      ? {}
                      : {
                          onRunShellCommand: conversation.runShellCommand,
                          shellCommandDisabled:
                            conversation.activeTurnId !== null ||
                            conversation.shellCommandActive ||
                            conversation.stopping ||
                            conversationBusy,
                        }
                  )}
                  {...(serverThreads.offline || activeThreadSession?.offline
                    ? {}
                    : { onForkTurn: (turnId: string, isLatest: boolean) => {
                    setForkError(null);
                    if (isLatest) {
                      void forkThread(turnId);
                    } else {
                      setPendingForkTurnId(turnId);
                    }
                  } })}
                  workflow={connection.currentServerId === boundServerId ? connection.workflow : null}
                  restoredThread={displayedRestoredThread}
                  turnItemPages={
                    activeThreadSession?.turnItemPages ?? EMPTY_TURN_ITEM_PAGES
                  }
                />
              </ConversationActivityProvider>
            ) : (
              <ConversationPlaceholder
                detail={threadRestoreError}
                kind={
                  currentThreadDeleted
                    ? "deleted"
                    : currentThreadId === null
                      ? "blank"
                      : threadRestorePhase === "error"
                        ? "error"
                        : "loading"
                }
                onNewTask={() => void openNewTask()}
              />
            )}
          </ConversationWorkspace>
        }
        onArchiveThread={(threadId) => void archiveThread(threadId)}
        onDeleteThread={setDeletingThreadId}
        onDismissArchiveNotice={serverThreads.dismissArchiveNotice}
        onLoadArchivedThreads={() => void serverThreads.loadArchivedThreads()}
        onLoadMoreArchivedThreads={() =>
          void serverThreads.loadMoreArchivedThreads()}
        onLoadMoreThreads={() => void serverThreads.loadMoreThreads()}
        onLoadMorePinnedThreads={() =>
          void serverThreads.loadMorePinnedThreads()}
        onLoadProjectThreads={serverThreads.loadProjectThreads}
        onNewTask={() => void openNewTab()}
        onNewTaskInProject={(cwd) => void openNewTab({ path: cwd })}
        onRefreshThreads={() => void serverThreads.refreshThreads()}
        onRefreshArchivedThreads={() =>
          void serverThreads.refreshArchivedThreads()}
        onOpenThread={(threadId) => void openThreadFromSidebar(threadId)}
        onOpenThreadInNewTab={(threadId) =>
          void openThreadInNewTab(threadId, true)}
        {...(serverThreads.pinningAvailable
          ? {
              onSetThreadPinned: (threadId: string, pinned: boolean) =>
                void serverThreads.setThreadPinned(threadId, pinned),
            }
          : {})}
        onUnarchiveThread={(threadId) =>
          void serverThreads.unarchiveThread(threadId)}
        pendingThreadIds={serverThreads.pendingThreadIds}
        pinnedThreads={serverThreads.pinnedThreads}
        pendingResultThreadIds={pendingThreadResults.pendingThreadIds}
        removingThreadIds={serverThreads.removingThreadIds}
        refreshingArchivedThreads={serverThreads.refreshingArchivedThreads}
        {...(shellDetail === null ? {} : { detail: shellDetail })}
        {...(applicationError !== null
          ? { onRetry: reloadApplicationState }
          : profiles.status === "ready"
            ? { onRetry: () => void connection.retry() }
            : {})}
        phase={
          applicationError !== null
            ? "error"
            : isWindowStateLoading || isRestoringBoundServer
              ? "connecting"
              : connection.view.phase
        }
        reconnect={connection.reconnect}
        refreshingThreads={serverThreads.refreshingThreads}
        onStopReconnect={connection.stopReconnect}
        onOpenDiagnostics={() => setSettingsSection("diagnostics")}
        onOpenSettings={() => setSettingsSection("appearance")}
        onSidebarWidthChange={(sidebarWidth) =>
          preferences.update({ sidebarWidth })
        }
        offline={serverThreads.offline}
        offlineSyncedAt={serverThreads.lastSyncedAt}
        serverControl={serverControl}
        sidebarWidth={preferences.preferences.sidebarWidth}
        threadListError={serverThreads.threadListError}
        threadListPhase={serverThreads.threadListPhase}
        threads={serverThreads.threads}
        topbarNavigation={
          boundServerId === null ? null : (
            <ThreadTabs
              activeTabId={activeTabId}
              disabled={tabControlsDisabled}
              onActivate={(tabId) => void activateTab(tabId)}
              onClose={(tabId) => void closeTab(tabId)}
              onCloseOthers={(tabId) => requestTabGroupClose(tabId, "others")}
              onCloseRight={(tabId) => requestTabGroupClose(tabId, "right")}
              onNew={() => void openNewTab()}
              tabs={tabViews}
            />
          )
        }
        topbarAccessory={(
          <>
            <ThreadTools
              ref={threadTools}
              key={boundServerId}
              threadId={focusMode ? null : currentThreadId}
              client={connection.conversationClient}
              store={connection.serverEvents}
              turns={displayedRestoredThread?.turns ?? EMPTY_THREAD_TURNS}
              activeTurnId={conversation.activeTurnId}
              failures={serverInteractions.failures}
              onOpenDiff={openDiff}
            />
            {focusMode ? null : (
              <RateLimitIndicator
                accountEmail={accountIdentity.email}
                data={accountRateLimits.data}
                error={accountRateLimits.error}
                loading={accountRateLimits.loading}
                onRefresh={refreshAccountDetails}
                refreshing={accountRateLimits.refreshing}
                updatedAt={accountRateLimits.updatedAt}
                onConsumeResetCredit={accountRateLimits.consumeResetCredit}
                resetting={accountRateLimits.resetting}
                tokenUsageData={accountTokenUsage.data}
                tokenUsageError={accountTokenUsage.error}
                tokenUsageLoading={accountTokenUsage.loading}
              />
            )}
          </>
        )}
      />

      <ServerDeleteDialog
        affectedWindowCount={deletingServer?.activeWindowCount ?? 0}
        checkingWindowReferences={
          profiles.status !== "ready" ||
          windowState.status !== "ready" ||
          windowReferenceError !== null
        }
        errorSummary={mutations.deleteState.error}
        onCancel={() => {
          mutations.resetDelete();
          setDeletingServerId(null);
        }}
        onConfirm={(serverId, expectedVersion) =>
          void deleteServer(serverId, expectedVersion)
        }
        saving={mutations.deleteState.saving}
        server={deletingServer}
      />

      <ThreadDeleteDialog
        deleting={
          deletingThreadId !== null &&
          serverThreads.pendingThreadIds.includes(deletingThreadId)
        }
        error={
          deletingThreadId !== null &&
          serverThreads.threadListError === "无法删除会话"
            ? serverThreads.threadListError
            : null
        }
        onCancel={() => setDeletingThreadId(null)}
        onConfirm={(threadId) => void deleteThread(threadId)}
        serverName={boundServerName}
        thread={deletingThread}
      />

      <TabCloseDialog
        closing={bulkTabsClosing}
        confirmation={pendingTabClose}
        onCancel={() => {
          if (!bulkTabsClosing) {
            setPendingTabClose(null);
          }
        }}
        onConfirm={() => {
          if (pendingTabClose !== null) {
            void closeTabGroup(pendingTabClose);
          }
        }}
      />

      <ThreadForkDialog
        error={pendingForkTurnId === null ? null : forkError}
        forking={forkingTurnId !== null}
        onCancel={() => {
          if (forkingTurnId === null) {
            setPendingForkTurnId(null);
            setForkError(null);
          }
        }}
        onConfirm={(turnId) => void forkThread(turnId)}
        turnId={pendingForkTurnId}
      />

      <FilePreviewDialog
        client={connection.fileClient}
        defaultWrap={preferences.preferences.codeWrap}
        onClose={() => setPreviewRequest(null)}
        onOpenLink={openContentLink}
        request={previewRequest}
        serverName={boundServerName}
        workspacePath={composerCwd}
      />

      <ExternalLinkDialog
        error={externalLinkError}
        link={externalLink}
        opening={openingExternalLink}
        onCancel={() => {
          if (!openingExternalLink) {
            setExternalLink(null);
            setExternalLinkError(null);
          }
        }}
        onConfirm={(trustDomain) => {
          if (externalLink !== null) void openConfirmedExternalLink(externalLink, trustDomain);
        }}
      />

      <SettingsDialog
        currentConnectionStage={connection.connectionStage === null ? null : connectionStageDetail(connection.connectionStage)}
        connectionPhase={connection.view.phase}
        currentServer={boundServer}
        currentServerName={boundServerName}
        initialSection={settingsSection ?? "appearance"}
        onClose={() => setSettingsSection(null)}
        onEditServer={(serverId) => {
          setSettingsSection(null);
          void openEditEditor(serverId);
        }}
        onNewServer={() => {
          setSettingsSection(null);
          void openCreateEditor();
        }}
        onConnectServer={(serverId) => {
          setSettingsSection(null);
          void connectServer(serverId);
        }}
        onOpenServerInNewWindow={(serverId) => {
          setSettingsSection(null);
          openServerInNewWindow(serverId);
        }}
        onDeleteServer={(serverId) => {
          setSettingsSection(null);
          mutations.resetDelete();
          setDeletingServerId(serverId);
        }}
        onEditProxy={(proxyId) => void openEditProxyEditor(proxyId)}
        onNewProxy={() => void openCreateProxyEditor("settings")}
        onDeleteProxy={(proxyId) => {
          proxyMutations.resetDelete();
          setDeletingProxyId(proxyId);
        }}
        onBeforeClearAllLocalData={() => connection.disconnect()}
        onAllLocalDataCleared={() => window.location.reload()}
        onOpenProtocolDebug={() => {
          setSettingsSection(null);
          openProtocolDebugger();
        }}
        onUpdatePreferences={updatePreferences}
        notificationPermission={notificationPermission}
        open={settingsSection !== null}
        permissionProfiles={composerCapabilities.permissions}
        preferences={preferences.preferences}
        preferencesError={preferences.error}
        preferencesLoading={preferences.loading}
        preferencesSaving={preferences.saving}
        preferencesStore={preferences.store}
        proxies={proxies}
        readProtocolDiagnosticCounts={connection.readDiagnosticCounts}
        recentConnectionError={recentConnectionError}
        servers={servers}
        serverConnectionViews={serverConnectionViews}
      />

      <KeyboardShortcutsDialog
        onClose={() => setKeyboardShortcutsOpen(false)}
        open={keyboardShortcutsOpen}
      />

      <ProxyDeleteDialog
        deleting={proxyMutations.deleteState.saving}
        error={proxyMutations.deleteState.error}
        onCancel={() => {
          proxyMutations.resetDelete();
          setDeletingProxyId(null);
        }}
        onConfirm={(profile) => void deleteProxy(profile)}
        proxy={deletingProxy}
        servers={servers}
      />

      {!editorPresence.mounted || editorPresence.value === null ? null : (
        <ServerEditorDialog
          {...(editorPresence.value.createdProfileContinuationId === undefined
            ? {}
            : {
                createdProfileContinuationId:
                  editorPresence.value.createdProfileContinuationId,
              })}
          {...(mutations.saveState.error === null
            ? {}
            : { error: mutations.saveState.error })}
          editorSessionId={editorPresence.value.sessionId}
          mode={editorPresence.value.mode}
          onCancel={() => void closeEditor()}
          onCancelTest={() =>
            void connectionTest.cancel().catch(() => undefined)
          }
          onSubmit={(submission) =>
            void prepareCredentialSave({ kind: "server", submission })
          }
          onCreateProxy={() => void openCreateProxyEditor("server")}
          onTest={(submission) =>
            connectionTest.test(editorPresence.value!.mode, submission)
          }
          open={editor !== null}
          proxies={proxies}
          saving={
            mutations.saveState.saving ||
            plaintextCredentialConfirmation.checking
          }
          {...(connectionTest.state === undefined
            ? {}
            : { testState: connectionTest.state })}
        />
      )}


      {!proxyEditorPresence.mounted || proxyEditorPresence.value === null ? null : (
        <ProxyEditorDialog
          error={proxyMutations.saveState.error ?? undefined}
          mode={proxyEditorPresence.value.mode}
          onCancel={() => void closeProxyEditor()}
          onCancelTest={() => void connectionTest.cancel().catch(() => undefined)}
          onConfirmHostKey={(prompt) => void confirmProxyHostKey(prompt)}
          onRemoveHostKey={
            proxyEditorPresence.value.mode.type === "edit" &&
            proxyEditorPresence.value.mode.profile.sshHostKey !== undefined
              ? () => void removeProxyHostKey()
              : undefined
          }
          onSubmit={(submission) =>
            void prepareCredentialSave({ kind: "proxy", submission })
          }
          onTest={testProxy}
          open={proxyEditor !== null}
          remoteServers={servers.filter(({ configuration }) => configuration.type === "remoteWebSocket")}
          saving={
            proxyMutations.saveState.saving ||
            plaintextCredentialConfirmation.checking
          }
          testState={connectionTest.state}
        />
      )}

      <PlaintextCredentialConfirmDialog
        onCancel={() => plaintextCredentialConfirmation.clear()}
        onConfirm={confirmPlaintextCredentialSave}
        open={plaintextCredentialConfirmation.pending !== null}
      />

      <ServerReconnectDialog
        onLater={() => setPendingReconnect(null)}
        onReconnect={() => {
          const reconnect = pendingReconnect;
          setPendingReconnect(null);
          if (
            reconnect !== null &&
            boundServerId === reconnect.serverId
          ) {
            void connection.retry();
          }
        }}
        serverName={pendingReconnect?.serverName ?? null}
      />
    </MarkdownFileContext>
  );
}

function threadDisplayTitle(thread: ThreadSummary): string {
  const name = thread.name?.trim();
  if (name !== undefined && name.length > 0) {
    return name;
  }
  const preview = thread.preview.trim().split(/\r?\n/u, 1)[0]?.trim();
  return preview === undefined || preview.length === 0 ? "未命名会话" : preview;
}

function latestAgentMarkdown(thread: RestoredThread | null): string | null {
  if (thread === null) {
    return null;
  }
  for (let turnIndex = thread.turns.length - 1; turnIndex >= 0; turnIndex -= 1) {
    const turn = thread.turns[turnIndex];
    if (turn === undefined) {
      continue;
    }
    for (let itemIndex = turn.items.length - 1; itemIndex >= 0; itemIndex -= 1) {
      const item = turn.items[itemIndex];
      if (item?.type === "agentMessage" && item.text.trim().length > 0) {
        return item.text;
      }
    }
  }
  return null;
}

function disableRequestedNotifications(
  patch: Partial<AppPreferences>,
): Partial<AppPreferences> {
  return {
    ...patch,
    ...(patch.notifyTaskComplete === true ? { notifyTaskComplete: false } : {}),
    ...(patch.notifyApproval === true ? { notifyApproval: false } : {}),
    ...(patch.notifyUserInput === true ? { notifyUserInput: false } : {}),
    ...(patch.notifyConnectionFailure === true
      ? { notifyConnectionFailure: false }
      : {}),
  };
}

function composerDraftKey(
  windowId: string | null,
  serverId: string | null,
  tabId: string | null,
  threadId: string | null,
): string | null {
  if (threadId === null) {
    return transientDraftKey(windowId, serverId, tabId);
  }
  const keyPrefix = composerDraftKeyPrefix(windowId, serverId);
  return keyPrefix === null
    ? null
    : `${keyPrefix}${threadId}`;
}

function transientDraftKey(
  windowId: string | null,
  serverId: string | null,
  tabId: string | null,
): string | null {
  const keyPrefix = transientDraftKeyPrefix(windowId, serverId);
  return keyPrefix === null || tabId === null
    ? null
    : `${keyPrefix}${tabId}`;
}

function transientDraftTabId(
  windowId: string | null,
  serverId: string | null,
  draftKey: string,
): string | null {
  const keyPrefix = transientDraftKeyPrefix(windowId, serverId);
  return keyPrefix !== null &&
      draftKey.startsWith(keyPrefix) &&
      draftKey.length > keyPrefix.length
    ? draftKey.slice(keyPrefix.length)
    : null;
}

function transientDraftKeyPrefix(
  windowId: string | null,
  serverId: string | null,
): string | null {
  return windowId === null || serverId === null
    ? null
    : `transient:${windowId}:${serverId}:`;
}

const EMPTY_THREAD_IDS: ReadonlySet<string> = new Set();
const EMPTY_TURN_ITEM_PAGES: ReadonlyMap<string, TurnItemPageState> = new Map();
const EMPTY_THREAD_TURNS = Object.freeze([]);
const EMPTY_WINDOW_TABS: readonly WindowTab[] = Object.freeze([]);

function composerDraftKeyPrefix(
  windowId: string | null,
  serverId: string | null,
): string | null {
  return windowId === null || serverId === null
    ? null
    : `${windowId}:${serverId}:`;
}

function draftThreadId(keyPrefix: string, draftKey: string): string | null {
  if (!draftKey.startsWith(keyPrefix) || draftKey.length === keyPrefix.length) {
    return null;
  }
  return draftKey.slice(keyPrefix.length);
}

function getBasename(path: string): string {
  const trimmed = path.trim().replace(/[/\\]+$/, "");
  if (!trimmed) {
    return path;
  }
  const index = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
  if (index === -1) {
    return trimmed;
  }
  return trimmed.slice(index + 1);
}

interface TabThreadSession {
  readonly threadId: string;
  readonly state: ThreadSessionState;
  readonly loadOlderTurns: (() => Promise<boolean>) | null;
  readonly loadTurnItemPage: ((turnId: string) => Promise<boolean>) | null;
  readonly preparedClient: ServerThreadsClient | null;
}

function ThreadSubscription({
  client,
  onChange,
  preparedState,
  tabId,
  threadId,
}: {
  readonly client: ServerThreadsClient | null;
  readonly onChange: (
    tabId: string,
    threadId: string,
    session: ThreadSessionControls | null,
  ) => void;
  readonly preparedState: ThreadSessionState | null;
  readonly tabId: string;
  readonly threadId: string;
}) {
  const session = useThreadSession(client, threadId, preparedState);

  useEffect(() => {
    onChange(tabId, threadId, session);
  }, [onChange, session, tabId, threadId]);

  useEffect(() => () => {
    onChange(tabId, threadId, null);
  }, [onChange, tabId, threadId]);

  return null;
}

function startedThreadSession(
  response: ThreadStartResponse,
): ThreadSessionState {
  return Object.freeze({
    phase: "ready",
    restoredThread: Object.freeze({
      metadata: response.thread,
      modelSettings: Object.freeze({
        effort: response.reasoningEffort ?? null,
        model: response.model,
      }),
      turns: Object.freeze([]),
    }),
    resumedThreadId: response.thread.id,
    olderTurnsCursor: null,
    turnItemPages: new Map(),
    loadingOlderTurns: false,
    olderTurnsError: null,
    deleted: false,
    offline: false,
    error: null,
  });
}

function adjacentTabId(
  tabs: readonly WindowTab[],
  activeTabId: string,
  direction: 1 | -1,
): string | null {
  if (tabs.length < 2) {
    return null;
  }
  const activeIndex = tabs.findIndex(({ id }) => id === activeTabId);
  const index = activeIndex < 0
    ? direction === 1 ? 0 : tabs.length - 1
    : (activeIndex + direction + tabs.length) % tabs.length;
  return tabs[index]?.id ?? null;
}
