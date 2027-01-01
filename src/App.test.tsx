import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ConfiguredServerSessionFactory,
  ConfiguredServerSessionFactoryOptions,
} from "./app/useConfiguredServerConnection";
import type { ServerConnectionTestControllerOptions } from "./app/useServerConnectionTest";
import type { ServerProfileMutationCommands } from "./app/useServerProfileMutations";
import type { WindowStateControllerOptions } from "./app/useWindowState";
import {
  AppServerCapabilityClient,
  AppServerConversationClient,
  AppServerInteractionClient,
  AppServerThreadClient,
  type ServerConnectionTestProbe,
} from "./appServer";
import {
  App,
  type AppWindowOpener,
  type CredentialStorageStatusLoader,
  type ExternalUrlOpener,
} from "./App";
import { collectHighRiskServerIds } from "./app/highRiskServerIds";
import { ServerEventStore } from "./appServer/serverEventState";
import {
  ConfigurationCommandError,
  type ConfigurationSnapshot,
  type ProxyId,
  type ProxyProfile,
  type RemoteWebSocketServerConfiguration,
  type ServerId,
  type ServerProfile,
} from "./configuration";
import {
  configurationReducer,
  configurationSnapshotReplaced,
} from "./store/configurationSlice";
import { connectionReducer } from "./store/connectionSlice";
import type { ServerNotification, ServerRequest } from "./protocol/generated";
import { DEFAULT_APP_PREFERENCES } from "./transport/preferences";
import type {
  UpdateWindowTabsRequest,
  WindowServerReferenceSubscriber,
  WindowStateSubscriber,
  WindowState,
} from "./transport/windowState";
import type { DeepLinkTargetSubscriber } from "./transport/deepLink";
import type { ConfiguredServerStatusSubscriber } from "./transport/configuredServerStatuses";
import * as clipboard from "./transport/clipboard";
import type { DraftStore } from "./transport/drafts";
import type { ThreadTurn } from "./app/useServerThreads";
import type {
  PendingThreadResult,
  PendingThreadResultStore,
} from "./transport/pendingThreadResults";
import type { WindowFocusSource } from "./transport/windowFocus";

const SERVER_ID = "11111111-1111-4111-8111-111111111111" as ServerId;
const SECOND_SERVER_ID = "33333333-3333-4333-8333-333333333333" as ServerId;
const PROXY_ID = "22222222-2222-4222-8222-222222222222" as ProxyId;

function localServer(
  serverId: ServerId = SERVER_ID,
  name = "本机开发",
): ServerProfile {
  return {
    serverId,
    name,
    version: 1,
    configuration: {
      type: "localStdio",
      executablePath: "/usr/bin/codex",
      arguments: ["app-server"],
      nonSensitiveEnvironment: {},
    },
    credentialConfigured: false,
    activeWindowCount: 0,
    createdAtMs: 1,
    updatedAtMs: 1,
  };
}

function remoteServer(
  version: number,
  credentialConfigured: boolean,
): ServerProfile {
  return {
    serverId: SERVER_ID,
    name: "远程开发",
    version,
    configuration: {
      type: "remoteWebSocket",
      url: "wss://codex.example.test/app-server",
      authentication: "bearer",
      nonSensitiveHeaders: {},
      connectTimeoutMs: 30_000,
      tlsCertificatePolicy: "strict",
      plaintextConfirmed: false,
    },
    credentialConfigured,
    activeWindowCount: 0,
    createdAtMs: 1,
    updatedAtMs: version,
  };
}

function withRemoteConfiguration(
  server: ServerProfile,
  changes: Partial<RemoteWebSocketServerConfiguration>,
): ServerProfile {
  if (server.configuration.type !== "remoteWebSocket") {
    throw new TypeError("expected a remote server");
  }
  return {
    ...server,
    configuration: { ...server.configuration, ...changes },
  };
}

function httpProxy(
  tlsCertificatePolicy: "strict" | "allowInvalidCertificate",
): ProxyProfile {
  return {
    proxyId: PROXY_ID,
    name: "开发代理",
    version: 1,
    configuration: {
      type: "httpConnect",
      url: "https://proxy.example.test",
      authentication: "none",
      nonSensitiveHeaders: {},
      connectTimeoutMs: 10_000,
      tlsCertificatePolicy,
    },
    credentialConfigured: false,
    referencedServerCount: 1,
    createdAtMs: 1,
    updatedAtMs: 1,
  };
}

function createTestStore() {
  return configureStore({
    reducer: {
      configuration: configurationReducer,
      connection: connectionReducer,
    },
  });
}

function createPendingThreadResultStore(
  initial: readonly PendingThreadResult[] = [],
): PendingThreadResultStore {
  const pending = new Map(
    initial.map(({ threadId, turnId }) => [threadId, turnId]),
  );
  return {
    list: vi.fn(async () =>
      [...pending].map(([threadId, turnId]) => ({ threadId, turnId }))
    ),
    record: vi.fn(async (_serverId, threadId, turnId) => {
      pending.set(threadId, turnId);
    }),
    acknowledge: vi.fn(async (_serverId, threadId, turnId) => {
      if (pending.get(threadId) === turnId) {
        pending.delete(threadId);
      }
    }),
    clear: vi.fn(async (_serverId, threadId) => {
      pending.delete(threadId);
    }),
  };
}

function renderApp(
  snapshot: () => ConfigurationSnapshot | Promise<ConfigurationSnapshot>,
  options: {
    readonly sessionFactory?: ConfiguredServerSessionFactory;
    readonly credentialStorageStatusLoader?: CredentialStorageStatusLoader;
    readonly connectionTestOptions?: ServerConnectionTestControllerOptions;
    readonly mutationCommands?: Partial<ServerProfileMutationCommands>;
    readonly windowStateOptions?: WindowStateControllerOptions;
    readonly windowOpener?: AppWindowOpener;
    readonly windowReferenceSubscriber?: WindowServerReferenceSubscriber;
    readonly windowStateSubscriber?: WindowStateSubscriber;
    readonly deepLinkSubscriber?: DeepLinkTargetSubscriber;
    readonly configuredServerStatusSubscriber?: ConfiguredServerStatusSubscriber;
    readonly draftStore?: DraftStore;
    readonly pendingThreadResultStore?: PendingThreadResultStore;
    readonly windowFocusSource?: WindowFocusSource;
    readonly protocolDebugWindowOpener?: () => Promise<void>;
    readonly externalUrlOpener?: ExternalUrlOpener;
    readonly notificationOptions?: Pick<NonNullable<Parameters<typeof App>[0]>, "notificationService" | "preferencesStore">;
  } = {},
) {
  const testStore = createTestStore();
  const loader = vi.fn(async () => snapshot());
  const connectionIds = ["connection-1", "connection-2"];
  let authoritativeWindowState: WindowState = {
    windowId: "main",
    version: 1,
    tabs: [],
    updatedAtMs: 1,
  };
  const windowStateOptions: WindowStateControllerOptions =
    options.windowStateOptions ?? {
      loader: vi.fn(async () => authoritativeWindowState),
      binder: vi.fn(async ({ serverId }) => {
        if ((authoritativeWindowState.serverId ?? null) === serverId) {
          return authoritativeWindowState;
        }
        authoritativeWindowState = {
          windowId: authoritativeWindowState.windowId,
          version: authoritativeWindowState.version + 1,
          updatedAtMs: authoritativeWindowState.updatedAtMs + 1,
          ...(serverId === null
            ? { tabs: [] }
            : {
                serverId,
                tabs: [{ id: "tab-1", threadId: null }],
                activeTabId: "tab-1",
              }),
        };
        return authoritativeWindowState;
      }),
      tabsUpdater: vi.fn(async ({ tabs, activeTabId }: UpdateWindowTabsRequest) => {
        authoritativeWindowState = {
          ...authoritativeWindowState,
          version: authoritativeWindowState.version + 1,
          updatedAtMs: authoritativeWindowState.updatedAtMs + 1,
          tabs,
          activeTabId,
        };
        return authoritativeWindowState;
      }),
    };
  const windowOpener =
    options.windowOpener ??
    vi.fn(async () => ({
      windowId: "33333333-3333-4333-8333-333333333333",
      label: "app-33333333-3333-4333-8333-333333333333",
    }));
  const view = render(
    <Provider store={testStore}>
      <App
        configurationLoader={loader}
        credentialStorageStatusLoader={
          options.credentialStorageStatusLoader ??
          (async () => ({ backend: "secretService" }))
        }
        connectionOptions={{
          connectionIdFactory: () => connectionIds.shift() ?? "connection-next",
          ...(options.sessionFactory === undefined
            ? {}
            : { sessionFactory: options.sessionFactory }),
        }}
        {...(options.connectionTestOptions === undefined
          ? {}
          : { connectionTestOptions: options.connectionTestOptions })}
        {...(options.mutationCommands === undefined
          ? {}
          : { mutationCommands: options.mutationCommands })}
        windowOpener={windowOpener}
        windowReferenceSubscriber={
          options.windowReferenceSubscriber ??
          (async () => () => undefined)
        }
        windowStateSubscriber={
          options.windowStateSubscriber ??
          (async () => () => undefined)
        }
        deepLinkSubscriber={
          options.deepLinkSubscriber ?? (async () => () => undefined)
        }
        configuredServerStatusSubscriber={
          options.configuredServerStatusSubscriber ??
          (async () => () => undefined)
        }
        {...(options.draftStore === undefined
          ? {}
          : { draftStore: options.draftStore })}
        pendingThreadResultStore={
          options.pendingThreadResultStore ?? createPendingThreadResultStore()
        }
        {...(options.windowFocusSource === undefined
          ? {}
          : { windowFocusSource: options.windowFocusSource })}
        protocolDebugWindowOpener={
          options.protocolDebugWindowOpener ?? (async () => undefined)
        }
        {...(options.externalUrlOpener === undefined
          ? {}
          : { externalUrlOpener: options.externalUrlOpener })}
        windowStateOptions={windowStateOptions}
        {...options.notificationOptions}
      />
    </Provider>,
  );
  return { loader, testStore, windowOpener, unmount: view.unmount };
}

function questionNotificationOptions(notifyUserInput: boolean) {
  return {
    notificationService: {
      permission: vi.fn(async () => "granted" as const),
      requestPermission: vi.fn(async () => "granted" as const),
      show: vi.fn(async () => true),
    },
    preferencesStore: {
      load: vi.fn(async () => ({ ...DEFAULT_APP_PREFERENCES, notifyUserInput, notifyApproval: true })),
      save: vi.fn(async (value) => value),
      clearApplicationLogs: vi.fn(),
      clearTemporaryFiles: vi.fn(),
      clearAllLocalData: vi.fn(),
      readDiagnostics: vi.fn(),
    },
  };
}

const SIDEBAR_THREAD = {
  cliVersion: "1.0.0",
  createdAt: 100,
  cwd: "/workspace/sidebar",
  ephemeral: false,
  historyMode: "paginated",
  id: "thread-sidebar",
  modelProvider: "openai",
  name: "侧边栏目标",
  preview: "从侧边栏打开",
  sessionId: "session-sidebar",
  source: "appServer",
  status: { type: "idle" },
  turns: [],
  updatedAt: 200,
} as const;

function renderSidebarThreadScenario(
  existingThreadTab = false,
  serverEvents?: ServerEventStore,
  notificationOptions?: Pick<NonNullable<Parameters<typeof App>[0]>, "notificationService" | "preferencesStore">,
) {
  const notificationHandlers = new Set<(notification: ServerNotification) => void>();
  const requestHandlers = new Map<ServerRequest["method"], (request: ServerRequest) => unknown>();
  const requests: Array<{ readonly method: string; readonly params?: Record<string, unknown> }> = [];
  const requestSession = {
    registerServerRequestHandler(method: ServerRequest["method"], handler: (request: ServerRequest) => unknown) {
      requestHandlers.set(method, handler);
      return () => { requestHandlers.delete(method); };
    },
    sendRequest(request: { readonly method: string; readonly params?: Record<string, unknown> }) {
      requests.push(request);
      const result = request.method === "thread/list"
        ? { data: [SIDEBAR_THREAD], nextCursor: null }
        : request.method === "thread/resume"
          ? {
              approvalPolicy: "on-request",
              approvalsReviewer: "user",
              cwd: SIDEBAR_THREAD.cwd,
              model: "gpt-5",
              modelProvider: "openai",
              reasoningEffort: null,
              sandbox: { type: "readOnly" },
              initialTurnsPage: { data: [], nextCursor: null },
              thread: SIDEBAR_THREAD,
            }
          : request.method === "thread/backgroundTerminals/list"
            ? { data: [], nextCursor: null }
            : request.method === "turn/start"
              ? { turn: { id: "turn-reply", items: [], itemsView: "full", status: "inProgress" } }
              : request.method === "turn/steer"
                ? { turnId: request.params?.expectedTurnId }
            : {};
      return {
        cancel: () => undefined,
        id: `request:${request.method}`,
        result: Promise.resolve(result),
      };
    },
    subscribeNotifications(handler: (notification: ServerNotification) => void) {
      notificationHandlers.add(handler);
      return () => { notificationHandlers.delete(handler); };
    },
  };
  const sessionFactory: ConfiguredServerSessionFactory = (options) => ({
    ...(serverEvents === undefined ? {} : { serverEvents }),
    conversationClient: new AppServerConversationClient(requestSession as never),
    threadClient: new AppServerThreadClient(requestSession as never),
    interactionClient: new AppServerInteractionClient(requestSession),
    async start() {
      options.onStateChange({
        phase: "ready",
        connectionStage: null,
        initializeResponse: null,
        errorCode: null,
      });
    },
    async close() {},
  });
  let authoritative: WindowState = {
    windowId: "main",
    version: 1,
    serverId: SERVER_ID,
    tabs: [
      { id: "tab-new", threadId: null },
      ...(existingThreadTab
        ? [{ id: "tab-existing", threadId: SIDEBAR_THREAD.id }]
        : []),
    ],
    activeTabId: "tab-new",
    updatedAtMs: 1,
  };
  const tabsUpdater = vi.fn(async (request: UpdateWindowTabsRequest) => {
    authoritative = {
      ...authoritative,
      version: authoritative.version + 1,
      tabs: request.tabs,
      activeTabId: request.activeTabId,
      updatedAtMs: authoritative.updatedAtMs + 1,
    };
    return authoritative;
  });
  const draftStore: DraftStore = {
    listKeys: vi.fn(async () => []),
    load: vi.fn(async () => null),
    save: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
    transition: vi.fn(async () => undefined),
  };
  renderApp(() => ({ servers: [localServer()], proxies: [] }), {
    draftStore,
    sessionFactory,
    ...(notificationOptions === undefined ? {} : { notificationOptions }),
    windowStateOptions: {
      loader: vi.fn(async () => authoritative),
      tabsUpdater,
    },
  });
  return {
    requests,
    tabsUpdater,
    emitRequest(request: ServerRequest) {
      return requestHandlers.get(request.method)?.(request);
    },
    emitNotification(notification: ServerNotification) {
      for (const handler of notificationHandlers) handler(notification);
    },
  };
}

async function openSidebarComposer(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: /^侧边栏目标，/u }));
  // 新任务页也有输入框，需等目标会话恢复且草稿加载完成后再输入
  await screen.findByRole("region", { name: "会话消息" });
  const composer = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
  await waitFor(() => expect(composer).toBeEnabled());
  return composer;
}

describe("App", () => {
  it("工作流同步提问复用唯一表单，提交后仍可展开回答和当时的计划", async () => {
    const user = userEvent.setup();
    const { emitNotification, emitRequest, requests } = renderSidebarThreadScenario();
    await openSidebarComposer(user);
    screen.getByRole("region", { name: "会话消息" }).style.paddingBottom = "0px";
    const turn = {
      id: "turn-workflow", itemsView: "notLoaded", status: "inProgress", items: [],
    } satisfies ThreadTurn;
    const route = { threadId: SIDEBAR_THREAD.id, turnId: turn.id };
    act(() => {
      emitNotification({ method: "turn/started", params: { threadId: route.threadId, turn } });
      emitNotification({ method: "item/completed", params: {
        ...route, completedAtMs: 1,
        item: { type: "userMessage", id: "prompt", content: [{ type: "text", text: "改进记录" }] },
      } });
      emitNotification({ method: "turn/plan/updated", params: {
        ...route, plan: [{ status: "inProgress", step: "选择展示方式" }],
      } });
      emitRequest({ id: "q", method: "item/tool/requestUserInput", params: {
        ...route, itemId: "question", isBlocking: true,
        questions: [{ id: "mode", question: "如何显示？", header: "方式",
          options: [{ label: "精简", description: "只显示必要信息" }, { label: "完整", description: "显示全部" }] }],
      } });
    });
    const messages = within(screen.getByRole("region", { name: "会话消息" }));
    fireEvent.click(await messages.findByRole("button", { name: /等待你回答 1 个问题/u }));
    const row = await messages.findByRole("button", { name: /等待你回答 1 个问题/u, expanded: false });
    fireEvent.click(row);
    await waitFor(() => expect(messages.getByText("如何显示？")).toBeVisible());
    expect(messages.queryByRole("radio")).toBeNull();
    const panel = within(screen.getByRole("region", { name: "待处理请求" }));
    await user.click(panel.getByRole("radio", { name: /精简/u }));
    await user.click(panel.getByRole("button", { name: "提交回答" }));
    act(() => {
      emitNotification({ method: "serverRequest/resolved", params: { threadId: route.threadId, requestId: "q" } });
      emitNotification({ method: "turn/completed", params: {
        threadId: route.threadId, turn: {
          ...turn, status: "completed", itemsView: "summary",
          items: [{ type: "agentMessage", id: "answer", phase: "final_answer", text: "已完成" }],
        },
      } });
    });
    const completed = await messages.findByRole("button", { name: /询问了你 1 个问题.*已提交/u });
    expect(completed).toBe(row);
    expect(completed).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(messages.getByText("精简")).toBeVisible());
    fireEvent.click(await messages.findByRole("button", { name: "查看其他选项" }));
    expect(messages.getByRole("button", { name: "收起选项" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(messages.getByRole("button", { name: /制定了任务计划.*0\/1/u }));
    await waitFor(() => expect(messages.getByText("选择展示方式")).toBeVisible());
    expect(requests.some(({ method }) => method === "turn/start" || method === "turn/steer")).toBe(false);
  });

  it("回答内嵌图片点击后打开统一预览器", async () => {
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";
    vi.stubGlobal("URL", class extends URL {
      static override createObjectURL = vi.fn(() => "blob:markdown-image");
      static override revokeObjectURL = vi.fn();
    });
    try {
      const { emitNotification, requests } = renderSidebarThreadScenario();
      fireEvent.click(await screen.findByRole("button", { name: /^侧边栏目标，/u }));
      await screen.findByRole("region", { name: "会话消息" });
      act(() => emitNotification({ method: "turn/started", params: {
        threadId: SIDEBAR_THREAD.id,
        turn: {
          id: "image-turn", status: "completed", itemsView: "full",
          items: [{ id: "image-answer", type: "agentMessage", phase: "final_answer", text: `![桌面截图](${dataUrl})` }],
        },
      } }));
      fireEvent.click(await screen.findByRole("button", { name: "查看图片：桌面截图" }));
      const dialog = await screen.findByRole("dialog", { name: "图片.png" });
      expect(await within(dialog).findByRole("img", { name: "图片.png" })).toHaveAttribute("src", "blob:markdown-image");
      expect(within(dialog).getByRole("button", { name: "放大" })).toBeVisible();
      expect(requests.some((request) => request.method === "fs/readFile")).toBe(false);
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  it.each([true, false])("后台标签的异步提问遵循独立通知开关（%s）", async (notifyUserInput) => {
    const notificationOptions = questionNotificationOptions(notifyUserInput);
    const { emitNotification } = renderSidebarThreadScenario(true, undefined, notificationOptions);
    await screen.findByRole("button", { name: /^侧边栏目标，/u });
    await waitFor(() => expect(notificationOptions.preferencesStore.load).toHaveBeenCalled());

    act(() => emitNotification({
      method: "item/completed",
      params: {
        threadId: SIDEBAR_THREAD.id, turnId: "question-turn", completedAtMs: 1,
        item: {
          type: "agentMessage", id: "question-item", text: "问题正文", delivery: "async",
          questions: [{ title: "私人问题", options: ["私人选项"] }],
        },
      },
    }));

    if (notifyUserInput) {
      expect(notificationOptions.notificationService.show).toHaveBeenCalledExactlyOnceWith({
        title: "Codex 需要你的回答",
        body: "返回对应窗口查看并回答问题",
        tag: `question:main:${SIDEBAR_THREAD.id}`,
      });
    } else {
      expect(notificationOptions.notificationService.show).not.toHaveBeenCalled();
    }
  });

  it.each([true, false])("同步提问遵循提问开关且不会误发审批通知（%s）", async (notifyUserInput) => {
    const notificationOptions = questionNotificationOptions(notifyUserInput);
    const { emitRequest, emitNotification } = renderSidebarThreadScenario(true, undefined, notificationOptions);
    await screen.findByRole("button", { name: /^侧边栏目标，/u });
    const request: ServerRequest = {
      id: "question-request", method: "item/tool/requestUserInput",
      params: {
        threadId: SIDEBAR_THREAD.id, turnId: "question-turn", itemId: "question-item", isBlocking: true,
        questions: [{ id: "question-1", header: "方案", question: "私人问题" }],
      },
    };
    act(() => { emitRequest(request); });
    expect(notificationOptions.notificationService.show).toHaveBeenCalledTimes(notifyUserInput ? 1 : 0);
    expect(notificationOptions.notificationService.show).not.toHaveBeenCalledWith(expect.objectContaining({
      title: "Codex 正在等待审批",
    }));

    act(() => emitNotification({
      method: "serverRequest/resolved",
      params: { threadId: SIDEBAR_THREAD.id, requestId: request.id },
    }));
    act(() => { emitRequest({
      id: "approval-request", method: "item/fileChange/requestApproval",
      params: { threadId: SIDEBAR_THREAD.id, turnId: "question-turn", itemId: "file-item", startedAtMs: 2 },
    }); });
    expect(notificationOptions.notificationService.show).toHaveBeenLastCalledWith({
      title: "Codex 正在等待审批",
      body: "返回对应窗口查看并处理请求",
      tag: "approval:main",
    });
  });

  it("异步提问在消息内发送原文并保留草稿，新用户消息隐藏入口但历史选项可复用", async () => {
    const user = userEvent.setup();
    const { emitNotification, requests } = renderSidebarThreadScenario();
    const composer = await openSidebarComposer(user);
    await user.type(composer, "保留这份草稿");
    const question = {
      id: "async-question-1",
      type: "agentMessage",
      text: "你希望怎么说明？\n- 简洁\n- 详细",
      phase: "final_answer",
      delivery: "async",
      questions: [
        { title: "你希望怎么说明？", options: ["简洁", "详细"] },
        { title: "还有什么需要补充？", options: null },
      ],
    } satisfies ThreadTurn["items"][number];
    const turn = {
      id: "turn-question",
      items: [question],
      itemsView: "full",
      status: "inProgress",
    } satisfies ThreadTurn;
    act(() => {
      emitNotification({ method: "turn/started", params: { threadId: SIDEBAR_THREAD.id, turn } });
      emitNotification({
        method: "item/completed",
        params: { threadId: SIDEBAR_THREAD.id, turnId: turn.id, item: question, completedAtMs: 1 },
      });
    });
    const panel = await screen.findByRole("region", { name: "异步提问" });
    expect(composer).toHaveFocus();
    expect(screen.getByRole("button", { name: "查看最近提问" })).toBeVisible();
    expect(panel.closest("[data-conversation-list]")).not.toBeNull();
    expect(panel.closest("[data-composer-accessory-panel]")).toBeNull();
    await user.click(screen.getByRole("button", { name: "查看最近提问" }));
    await waitFor(() => expect(panel.closest("article")).toHaveFocus());
    await user.click(within(panel).getByRole("button", { name: "简洁" }));
    await waitFor(() => expect(requests).toContainEqual(expect.objectContaining({
      method: "turn/steer",
      params: expect.objectContaining({
        threadId: SIDEBAR_THREAD.id,
        expectedTurnId: turn.id,
        input: [{ type: "text", text: "简洁" }],
      }),
    })));
    await waitFor(() => expect(within(panel).getByRole("button", { name: "你希望怎么说明？" }))
      .toHaveAttribute("aria-expanded", "false"));
    expect(composer).toHaveValue("保留这份草稿");
    expect(within(panel).getByText("还有什么需要补充？")).toBeVisible();
    act(() => {
      emitNotification({
        method: "turn/completed",
        params: { threadId: SIDEBAR_THREAD.id, turn: { ...turn, status: "completed" } },
      });
    });
    const customQuestion = within(panel).getByRole("region", { name: "还有什么需要补充？" });
    await user.type(within(customQuestion).getByRole("textbox", { name: "自定义回复" }), "  保留原始措辞  ");
    await user.click(within(customQuestion).getByRole("button", { name: "发送回复" }));
    await waitFor(() => expect(requests).toContainEqual(expect.objectContaining({
      method: "turn/start",
      params: expect.objectContaining({ input: [{ type: "text", text: "  保留原始措辞  " }] }),
    })));
    expect(composer).toHaveValue("保留这份草稿");
    expect(screen.getByRole("button", { name: "查看最近提问" })).toBeVisible();
    act(() => {
      emitNotification({
        method: "item/completed",
        params: {
          threadId: SIDEBAR_THREAD.id, turnId: "turn-reply", completedAtMs: 2,
          item: { type: "userMessage", id: "reply-1", content: [{ type: "text", text: "  保留原始措辞  " }] },
        },
      });
    });
    expect(screen.queryByRole("button", { name: "查看最近提问" })).not.toBeInTheDocument();
    await user.click(within(panel).getByRole("button", { name: "你希望怎么说明？" }));
    await user.click(within(panel).getByRole("button", { name: "详细" }));
    await waitFor(() => expect(requests).toContainEqual(expect.objectContaining({
      method: "turn/steer",
      params: expect.objectContaining({ input: [{ type: "text", text: "详细" }] }),
    })));
    await waitFor(() => expect(within(panel).getByRole("button", { name: "你希望怎么说明？" }))
      .toHaveAttribute("aria-expanded", "false"));
  });

  afterEach(() => vi.unstubAllGlobals());

  it("Ctrl+K 在侧边栏搜索并复用空白标签打开结果，不弹出对话框", async () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
    const { tabsUpdater } = renderSidebarThreadScenario();
    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    fireEvent.keyDown(composer, { ctrlKey: true, key: "k" });
    const sidebar = screen.getByRole("complementary", { name: "会话侧栏" });
    const input = within(sidebar).getByRole("searchbox", { name: "搜索会话" });
    expect(input).toHaveFocus();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await within(sidebar).findByRole("button", { name: new RegExp(`^${SIDEBAR_THREAD.name}，`) });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledWith({
      expectedVersion: 1,
      tabs: [{ id: "tab-new", threadId: SIDEBAR_THREAD.id }],
      activeTabId: "tab-new",
    }));
    expect(screen.queryByRole("searchbox", { name: "搜索会话" })).not.toBeInTheDocument();
  });

  it("最终回答只显示一个变更入口，不在输入区常驻，关掉差异仍可继续查看列表", async () => {
    const events = new ServerEventStore();
    const { emitNotification } = renderSidebarThreadScenario(false, events);
    fireEvent.click(await screen.findByRole("button", { name: /侧边栏目标，线程空闲/u }));
    await screen.findByText("这个会话还没有回合");
    const threadId = SIDEBAR_THREAD.id;
    const turnId = "changes";
    const turn = { id: turnId, itemsView: "full", status: "completed", items: [
      { type: "agentMessage", phase: "final_answer", id: "first", text: "第一次回答" },
      { type: "agentMessage", phase: "final_answer", id: "last", text: "最后一次回答" },
    ] } satisfies ThreadTurn;
    const diff = "diff --git a/main.ts b/main.ts\n--- a/main.ts\n+++ b/main.ts\n@@ -1 +1 @@\n-before\n+after\n";
    act(() => {
      emitNotification({ method: "turn/started", params: { threadId, turn: { ...turn, status: "inProgress" } } });
      events.consume({ method: "turn/diff/updated", params: { threadId, turnId, diff } });
      emitNotification({ method: "turn/completed", params: { threadId, turn } });
    });
    const changes = await screen.findByRole("button", { name: /^查看本轮变更/u });
    expect(screen.getByText("最后一次回答").closest("article")).toContainElement(changes);
    expect(screen.queryByRole("button", { name: /^运行状态/u })).not.toBeInTheDocument();
    fireEvent.click(changes);
    const file = screen.getByRole("button", { name: /^修改 main.ts/u });
    fireEvent.click(file);
    const preview = await screen.findByRole("dialog", { name: "main.ts" });
    fireEvent.keyDown(preview, { key: "Escape" });
    await waitFor(() => expect(preview).not.toBeInTheDocument());
    expect(file).toBeVisible();
    fireEvent.keyDown(file, { key: "Escape" });
    expect(changes).toHaveFocus();
  });

  it("从本轮汇总打开单个文件差异，特殊文件名保持原样", async () => {
    const serverEvents = new ServerEventStore();
    const path = "#notes%20.md:42";
    const diff = `diff --git a/${path} b/${path}\nindex abc..def\n--- a/${path}\n+++ b/${path}\n@@ -1 +1 @@\n-before\n+after\n`;
    serverEvents.consume({ method: "turn/diff/updated", params: { threadId: SIDEBAR_THREAD.id, turnId: "turn-diff", diff } });
    renderSidebarThreadScenario(false, serverEvents);
    fireEvent.click(await screen.findByRole("button", { name: /侧边栏目标，线程空闲/u }));
    fireEvent.click(await screen.findByRole("button", { name: "会话工具" }));
    fireEvent.click(screen.getByRole("button", { name: `修改 ${path}，新增 1 行，删除 1 行` }));
    const dialog = await screen.findByRole("dialog", { name: path });
    expect(within(dialog).getByText("-before")).toBeVisible();
    expect(within(dialog).getByText("+after")).toBeVisible();
  });

  it("终端输入面板关联会话中的命令活动并显示控制按键", async () => {
    const serverEvents = new ServerEventStore();
    const { emitNotification } = renderSidebarThreadScenario(false, serverEvents);
    fireEvent.click(await screen.findByRole("button", { name: /侧边栏目标，线程空闲/u }));
    await screen.findByText("这个会话还没有回合");
    act(() => {
      emitNotification({ method: "item/started", params: {
        threadId: SIDEBAR_THREAD.id, turnId: "command-turn", startedAtMs: 1,
        item: { type: "commandExecution", id: "command-1", command: "pnpm dev --host 127.0.0.1", cwd: SIDEBAR_THREAD.cwd, commandActions: [], status: "inProgress" },
      } });
      serverEvents.consume({ method: "item/commandExecution/terminalInteraction", params: {
        threadId: SIDEBAR_THREAD.id, turnId: "input-turn", itemId: "command-1", processId: "2557", stdin: "\u0003",
      } });
    });
    fireEvent.click(await screen.findByRole("button", { name: "会话工具" }));
    const events = await screen.findByRole("list", { name: "会话事件" });
    expect(within(events).getByLabelText("对应命令")).toHaveTextContent("pnpm dev --host 127.0.0.1");
    expect(within(events).getByLabelText("已发送的终端输入")).toHaveTextContent("Ctrl+C：请求中断");
  });

  it("Alt+L 在输入框内切换限额弹框，模态对话框打开时不响应", async () => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    await user.type(composer, "保留草稿");

    fireEvent.keyDown(composer, { altKey: true, key: "l" });
    expect(screen.getByRole("dialog", { name: "账户剩余限额详情" })).toBeVisible();
    expect(composer).toHaveFocus();
    fireEvent.keyDown(composer, { altKey: true, key: "l" });
    expect(screen.queryByRole("dialog", { name: "账户剩余限额详情" })).not.toBeInTheDocument();
    expect(composer).toHaveFocus();
    expect(composer).toHaveValue("保留草稿");

    fireEvent.keyDown(composer, { ctrlKey: true, key: "/" });
    expect(screen.getByRole("dialog", { name: "键盘快捷键" })).toBeVisible();
    const search = screen.getByRole("searchbox", { name: "搜索键盘快捷键" });
    fireEvent.keyDown(search, { altKey: true, key: "l" });
    expect(screen.queryByRole("dialog", { name: "账户剩余限额详情" })).not.toBeInTheDocument();
    expect(search).toHaveFocus();

    fireEvent.keyDown(search, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "键盘快捷键" })).not.toBeInTheDocument();
    fireEvent.keyDown(composer, { altKey: true, key: "l" });
    expect(screen.getByRole("dialog", { name: "账户剩余限额详情" })).toBeVisible();
  });

  it.each(["点击", "Alt+L"])("%s 打开限额后 Esc 只关闭浮层，长按不停止生成，再次按下才停止", async (openWith) => {
    const user = userEvent.setup();
    const { emitNotification, requests } = renderSidebarThreadScenario();
    const composer = await openSidebarComposer(user);
    act(() => emitNotification({
      method: "turn/started",
      params: {
        threadId: SIDEBAR_THREAD.id,
        turn: { id: "turn-escape", items: [], status: "inProgress" },
      },
    }));
    const trigger = screen.getByRole("button", { name: "账户剩余限额未知" });
    if (openWith === "点击") {
      await user.click(trigger);
    } else {
      composer.focus();
      await user.keyboard("{Alt>}l{/Alt}");
    }
    expect(screen.getByRole("dialog", { name: "账户剩余限额详情" })).toBeVisible();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "账户剩余限额详情" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(requests.filter(({ method }) => method === "turn/interrupt")).toHaveLength(0);
    fireEvent.keyDown(trigger, { key: "Escape", repeat: true });
    fireEvent.keyDown(trigger, { key: "Escape", isComposing: true });
    expect(requests.filter(({ method }) => method === "turn/interrupt")).toHaveLength(0);

    await user.keyboard("{Escape}");

    await waitFor(() => expect(requests.filter(({ method }) => method === "turn/interrupt")).toEqual([
      expect.objectContaining({
        method: "turn/interrupt", params: { threadId: SIDEBAR_THREAD.id, turnId: "turn-escape" },
      }),
    ]));
  });

  it("限额上方打开模态对话框时，每次 Esc 只关闭最上层", async () => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    composer.focus();
    await user.keyboard("{Alt>}l{/Alt}{Control>}/{/Control}");
    expect(screen.getByRole("dialog", { name: "键盘快捷键" })).toBeVisible();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "键盘快捷键" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "账户剩余限额详情" })).toBeVisible();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "账户剩余限额详情" })).not.toBeInTheDocument();
  });

  it("全局快捷键不重复处理已被控件消费的事件", async () => {
    renderSidebarThreadScenario();
    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    const event = new KeyboardEvent("keydown", {
      ctrlKey: true, key: "/", bubbles: true, cancelable: true,
    });
    event.preventDefault();

    fireEvent(composer, event);

    expect(screen.queryByRole("dialog", { name: "键盘快捷键" })).not.toBeInTheDocument();
  });

  it.each(["服务器选择器", "会话右键菜单"])("%s上方打开模态后 Esc 不关闭底层浮层", async (layer) => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    await screen.findByRole("textbox", { name: "任务输入" });
    if (layer === "服务器选择器") {
      await user.click(screen.getByRole("button", { name: "本机开发，已连接，打开服务器选择器" }));
    } else {
      fireEvent.contextMenu(screen.getByRole("button", { name: /^侧边栏目标，/u }));
    }
    const lowerLayer = layer === "服务器选择器"
      ? screen.getByRole("dialog")
      : screen.getByRole("menu");
    await user.keyboard("{Control>}/{/Control}");
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog", { name: "键盘快捷键" })).not.toBeInTheDocument();
    expect(lowerLayer).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole(layer === "服务器选择器" ? "dialog" : "menu"),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(lowerLayer).not.toBeInTheDocument());
  });

  it("长按 Esc 关闭上层弹窗后不继续关闭下层设置", async () => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    composer.focus();
    await user.keyboard("{Control>},{/Control}{Control>}/{/Control}");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "键盘快捷键" })).not.toBeInTheDocument();
    const settings = screen.getByRole("dialog", { name: "设置" });

    fireEvent.keyDown(document.activeElement!, { key: "Escape", repeat: true });

    expect(settings).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "设置" })).not.toBeInTheDocument();
    await waitFor(() => expect(settings).not.toBeInTheDocument());
  });

  it("专注模式保留对话与草稿，临时输入可以收起并在成功发送后自动收起", async () => {
    const user = userEvent.setup();
    const { requests } = renderSidebarThreadScenario();
    const composer = await openSidebarComposer(user);
    const messages = screen.getByRole("region", { name: "会话消息" });
    await user.type(composer, "保留阅读时的草稿");
    composer.setSelectionRange(2, 5, "backward");
    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");

    expect(composer).toBeInTheDocument();
    expect(document.querySelector('[data-conversation-workspace]')).toHaveAttribute("data-focus-mode", "true");
    expect(screen.queryByRole("complementary", { name: "会话侧栏" })).not.toBeInTheDocument();
    expect(composer.closest("[data-conversation-composer]")).toHaveAttribute("data-input-hidden", "true");
    expect(screen.queryByRole("textbox", { name: "任务输入" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "会话消息" })).toBe(messages);
    expect(messages).toHaveFocus();

    await user.keyboard("{Control>}l{/Control}");
    expect(screen.getByRole("dialog", { name: "临时输入" })).toBeVisible();
    expect(composer).toHaveFocus();
    expect(composer).toHaveValue("保留阅读时的草稿");
    expect([composer.selectionStart, composer.selectionEnd]).toEqual([2, 5]);
    await user.keyboard("{F6}");
    expect(screen.queryByRole("dialog", { name: "临时输入" })).not.toBeInTheDocument();
    expect(messages).toHaveFocus();
    await user.keyboard("{F6}");
    expect(composer).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "临时输入" })).not.toBeInTheDocument());
    expect(requests).toContainEqual(expect.objectContaining({
      method: "turn/start",
      params: expect.objectContaining({ input: [{ type: "text", text: "保留阅读时的草稿" }] }),
    }));
    expect(composer).toHaveValue("");
    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");
    expect(composer).toBeVisible();
    expect(screen.getByRole("complementary", { name: "会话侧栏" })).toBeVisible();
  });

  it("专注模式保留 Markdown 预览，Ctrl+L 仍能唤出编辑入口", async () => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    const composer = await openSidebarComposer(user);
    await user.type(composer, "保留预览内容");
    await user.click(screen.getByRole("button", { name: "预览 Markdown" }));
    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}{Control>}l{/Control}");
    expect(screen.getByRole("dialog", { name: "临时输入" })).toBeVisible();
    expect(screen.getByRole("button", { name: "编辑 Markdown" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("textbox", { name: "任务输入" })).toHaveValue("保留预览内容");
  });

  it("专注模式临时输入的 Esc 只收起输入，下一次按下才停止生成", async () => {
    const user = userEvent.setup();
    const { emitNotification, requests } = renderSidebarThreadScenario();
    await user.click(await screen.findByRole("button", { name: /^侧边栏目标，/u }));
    await screen.findByRole("region", { name: "会话消息" });
    act(() => emitNotification({
      method: "turn/started",
      params: { threadId: SIDEBAR_THREAD.id, turn: { id: "focus-turn", items: [], status: "inProgress" } },
    }));
    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");
    expect(screen.getByRole("button", { name: "停止生成" })).toBeVisible();
    await user.keyboard("{Alt>}l{/Alt}");
    expect(screen.queryByRole("dialog", { name: "账户剩余限额详情", hidden: true })).not.toBeInTheDocument();
    await user.keyboard("{Control>}l{/Control}");
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "尚未发送");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "临时输入" })).not.toBeInTheDocument();
    expect(requests.filter(({ method }) => method === "turn/interrupt")).toHaveLength(0);
    fireEvent.keyDown(document.activeElement!, { key: "Escape", repeat: true });
    expect(requests.filter(({ method }) => method === "turn/interrupt")).toHaveLength(0);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(requests.filter(({ method }) => method === "turn/interrupt")).toHaveLength(1));
    expect(document.querySelector('[data-focus-mode="true"]')).not.toBeNull();
  });

  it("专注模式快捷键忽略模态、菜单、长按、输入法及已消费事件", async () => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    for (const modifiers of [{ repeat: true }, { isComposing: true }, { altKey: true }, { metaKey: true }]) {
      fireEvent.keyDown(composer, { key: "f", ctrlKey: true, shiftKey: true, ...modifiers });
      expect(composer).toBeVisible();
    }
    const handled = new KeyboardEvent("keydown", { key: "f", ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true });
    handled.preventDefault();
    fireEvent(composer, handled);
    expect(composer).toBeVisible();
    composer.focus();
    await user.keyboard("{Control>}/{/Control}{Control>}{Shift>}f{/Shift}{/Control}");
    expect(screen.getByRole("dialog", { name: "键盘快捷键" })).toBeVisible();
    expect(composer).toBeVisible();
    await user.keyboard("{Escape}");
    await user.keyboard("{Alt>}l{/Alt}{Control>}{Shift>}f{/Shift}{/Control}");
    expect(screen.getByRole("dialog", { name: "账户剩余限额详情" })).toBeVisible();
    expect(composer).toBeVisible();
    await user.keyboard("{Escape}");
    fireEvent.contextMenu(screen.getByRole("button", { name: /^侧边栏目标，/u }));
    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");
    expect(screen.getByRole("menu")).toBeVisible();
    expect(composer).toBeVisible();
  });

  it("F6 在输入框和消息区之间切换，保留草稿选区与滚动位置，Ctrl+L 直接返回输入框", async () => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    fireEvent.click(await screen.findByRole("button", { name: /侧边栏目标，线程空闲/u }));
    const messages = await screen.findByRole("region", { name: "会话消息" });
    const composer = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await waitFor(() => expect(composer).toBeEnabled());
    await user.type(composer, "保留草稿和光标选区");
    composer.setSelectionRange(2, 6, "backward");
    composer.scrollTop = 24;
    messages.scrollTop = 320;
    const focusMessages = vi.spyOn(messages, "focus");
    const focusComposer = vi.spyOn(composer, "focus");

    await user.keyboard("{F6}");
    expect(messages).toHaveFocus();
    expect(focusMessages).toHaveBeenLastCalledWith({ preventScroll: true });
    expect(messages.scrollTop).toBe(320);

    await user.keyboard("{F6}");
    expect(composer).toHaveFocus();
    expect(focusComposer).toHaveBeenLastCalledWith({ preventScroll: true });
    expect(composer).toHaveValue("保留草稿和光标选区");
    expect([composer.selectionStart, composer.selectionEnd, composer.selectionDirection])
      .toEqual([2, 6, "backward"]);
    expect(composer.scrollTop).toBe(24);
    expect(messages.scrollTop).toBe(320);

    await user.keyboard("{F6}{Control>}l{/Control}");
    expect(composer).toHaveFocus();
    expect(messages.scrollTop).toBe(320);

    screen.getByRole("button", { name: "打开设置" }).focus();
    await user.keyboard("{F6}");
    expect(messages).toHaveFocus();
  });

  it("F6 和 Ctrl+L 不会把焦点移出模态对话框", async () => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    fireEvent.click(await screen.findByRole("button", { name: /侧边栏目标，线程空闲/u }));
    await screen.findByRole("region", { name: "会话消息" });
    const composer = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(composer).toBeEnabled());
    composer.focus();

    await user.keyboard("{Control>}/{/Control}");
    const search = screen.getByRole("searchbox", { name: "搜索键盘快捷键" });
    await user.keyboard("{F6}");
    expect(search).toHaveFocus();
    await user.keyboard("{Control>}l{/Control}");
    expect(search).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(composer).toHaveFocus();
    await user.keyboard("{F6}");
    expect(screen.getByRole("region", { name: "会话消息" })).toHaveFocus();
  });

  it("区域焦点快捷键忽略长按、输入法合成、修饰键及已处理事件", async () => {
    renderSidebarThreadScenario();
    fireEvent.click(await screen.findByRole("button", { name: /侧边栏目标，线程空闲/u }));
    await screen.findByRole("region", { name: "会话消息" });
    const composer = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(composer).toBeEnabled());
    composer.focus();

    for (const modifiers of [
      { repeat: true }, { isComposing: true }, { shiftKey: true },
      { ctrlKey: true }, { altKey: true }, { metaKey: true },
    ]) {
      expect(fireEvent.keyDown(composer, { key: "F6", ...modifiers })).toBe(true);
      expect(composer).toHaveFocus();
    }
    const handledEvent = new KeyboardEvent("keydown", {
      key: "F6", bubbles: true, cancelable: true,
    });
    handledEvent.preventDefault();
    fireEvent(composer, handledEvent);
    expect(composer).toHaveFocus();

    fireEvent.keyDown(composer, { key: "F6" });
    const messages = screen.getByRole("region", { name: "会话消息" });
    expect(messages).toHaveFocus();
    fireEvent.keyDown(messages, { key: "F6", repeat: true });
    fireEvent.keyDown(messages, { key: "l", ctrlKey: true, isComposing: true });
    expect(messages).toHaveFocus();
  });

  it("空白会话没有消息区时 F6 不拦截按键，Ctrl+L 仍可聚焦输入框", async () => {
    renderSidebarThreadScenario();
    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    composer.focus();
    expect(screen.queryByRole("region", { name: "会话消息" })).not.toBeInTheDocument();
    expect(fireEvent.keyDown(composer, { key: "F6" })).toBe(true);
    expect(composer).toHaveFocus();
    const settings = screen.getByRole("button", { name: "打开设置" });
    settings.focus();
    fireEvent.keyDown(settings, { key: "l", ctrlKey: true });
    expect(composer).toHaveFocus();
  });

  it("聚焦输入框时按 PageUp/PageDown 可翻页消息区并保持焦点与选区，浮层/修饰键/空白会话时不误拦截", async () => {
    const user = userEvent.setup();
    renderSidebarThreadScenario();
    const blankComposer = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    blankComposer.focus();
    expect(fireEvent.keyDown(blankComposer, { key: "PageUp" })).toBe(true);

    fireEvent.click(await screen.findByRole("button", { name: /侧边栏目标，线程空闲/u }));
    const messages = await screen.findByRole("region", { name: "会话消息" });
    messages.style.paddingBottom = "0px";
    Object.defineProperties(messages, {
      clientHeight: { configurable: true, value: 400 },
      scrollHeight: { configurable: true, value: 1_200 },
    });
    messages.scrollTop = 800;
    fireEvent.scroll(messages);

    const composer = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await waitFor(() => expect(composer).toBeEnabled());
    await user.type(composer, "保留输入框草稿与选区");
    composer.setSelectionRange(2, 6, "backward");

    // 正常翻页并保持输入框焦点与选区
    expect(fireEvent.keyDown(composer, { key: "PageUp" })).toBe(false);
    expect(messages.scrollTop).toBe(450);
    expect(composer).toHaveFocus();
    expect([composer.selectionStart, composer.selectionEnd, composer.selectionDirection])
      .toEqual([2, 6, "backward"]);

    // 修饰键、输入法合成及已处理事件不拦截翻页
    for (const modifiers of [
      { isComposing: true }, { shiftKey: true },
      { altKey: true }, { metaKey: true },
    ]) {
      expect(fireEvent.keyDown(composer, { key: "PageUp", ...modifiers })).toBe(true);
      expect(messages.scrollTop).toBe(450);
    }
    // Ctrl+PageUp 留给全局标签切换，不触发消息区翻页
    expect(fireEvent.keyDown(composer, { key: "PageUp", ctrlKey: true })).toBe(false);
    expect(messages.scrollTop).toBe(450);
    const handledEvent = new KeyboardEvent("keydown", {
      key: "PageDown", bubbles: true, cancelable: true,
    });
    handledEvent.preventDefault();
    fireEvent(composer, handledEvent);
    expect(messages.scrollTop).toBe(450);

    // 向下翻回底部
    expect(fireEvent.keyDown(composer, { key: "PageDown" })).toBe(false);
    expect(messages.scrollTop).toBe(800);

    // 输入建议浮层打开时不拦截翻页，按 Esc 关闭建议后再按 PageUp 不重新打开建议
    await user.clear(composer);
    await user.type(composer, "/");
    expect(await screen.findByRole("listbox", { name: "输入建议" })).toBeVisible();
    expect(fireEvent.keyDown(composer, { key: "PageUp" })).toBe(true);
    expect(messages.scrollTop).toBe(800);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox", { name: "输入建议" })).not.toBeInTheDocument();
    expect(fireEvent.keyDown(composer, { key: "PageUp" })).toBe(false);
    fireEvent.keyUp(composer, { key: "PageUp" });
    expect(messages.scrollTop).toBe(450);
    expect(screen.queryByRole("listbox", { name: "输入建议" })).not.toBeInTheDocument();

    // 专注模式展开临时输入框时仍支持 PageUp/PageDown 翻页
    await user.clear(composer);
    await user.keyboard("{Control>}{Shift>}f{/Shift}{/Control}");
    await user.keyboard("{Control>}l{/Control}");
    expect(composer).toHaveFocus();
    expect(fireEvent.keyDown(composer, { key: "PageDown" })).toBe(false);
    expect(messages.scrollTop).toBe(800);
    expect(composer).toHaveFocus();
  });

  it("通过 Ctrl+Shift+D 打开协议检查器", () => {
    const protocolDebugWindowOpener = vi.fn(async () => undefined);
    renderApp(() => ({ servers: [], proxies: [] }), {
      protocolDebugWindowOpener,
    });

    fireEvent.keyDown(window, { ctrlKey: true, shiftKey: true, key: "D" });
    expect(protocolDebugWindowOpener).toHaveBeenCalledTimes(1);
  });

  it("新建线程首次发送直接采用创建响应并可排队后续消息", async () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false })));
    const user = userEvent.setup();
    const startedThread = {
      cliVersion: "1.0.0",
      createdAt: 100,
      cwd: "/workspace/new",
      ephemeral: false,
      historyMode: "paginated",
      id: "thread-new",
      modelProvider: "openai",
      preview: "新任务",
      projectId: "second",
      sessionId: "session-new",
      source: "appServer",
      status: { type: "idle" },
      turns: [],
      updatedAt: 200,
    } as const;
    const serverEvents = new ServerEventStore();
    serverEvents.hydrateProjects(0, [
      { id: "first", name: "初始项目", roots: [{ path: "/workspace/first" }], createdAt: 1, updatedAt: 1, metadata: {} },
      { id: "second", name: "目标项目", roots: [{ path: startedThread.cwd }], createdAt: 1, updatedAt: 1, metadata: {} },
    ]);
    let startParams: unknown;
    const requestMethods: string[] = [];
    const notificationHandlers = new Set<
      (notification: ServerNotification) => void
    >();
    const requestSession = {
      sendRequest(request: { readonly method: string; readonly params?: unknown }) {
        if (request.method === "thread/start") startParams = request.params;
        requestMethods.push(request.method);
        const result =
          request.method === "thread/list"
            ? { data: [], nextCursor: null }
            : request.method === "thread/start"
              ? {
                  approvalPolicy: "on-request",
                  approvalsReviewer: "user",
                  cwd: startedThread.cwd,
                  model: "gpt-5",
                  modelProvider: "openai",
                  sandbox: { type: "readOnly" },
                  thread: startedThread,
                }
              : request.method === "turn/start"
                ? {
                    turn: {
                      id: "turn-new",
                      items: [{
                        id: "user-new",
                        type: "userMessage",
                        content: [{ type: "text", text: "首次问题" }],
                      }],
                      status: "inProgress",
                    },
                  }
                : request.method === "thread/queue/add"
                  ? {
                      queuedSubmission: {
                        clientUserMessageId: "message-queued",
                        id: "queued-1",
                        input: [{ type: "text", text: "下一回合处理" }],
                      },
                    }
                : request.method === "thread/unsubscribe"
                  ? { status: "unsubscribed" }
                  : {};
        return {
          cancel: () => undefined,
          id: `request:${request.method}`,
          result: Promise.resolve(result),
        };
      },
      subscribeNotifications(handler: (notification: ServerNotification) => void) {
        notificationHandlers.add(handler);
        return () => notificationHandlers.delete(handler);
      },
    };
    const tabsUpdater = vi.fn(async (request: UpdateWindowTabsRequest) => ({
      windowId: "main",
      version: 2,
      serverId: SERVER_ID,
      tabs: request.tabs,
      activeTabId: request.activeTabId,
      updatedAtMs: 2,
    }));
    const sessionFactory: ConfiguredServerSessionFactory = (options) => ({
      serverEvents,
      threadClient: new AppServerThreadClient(requestSession as never),
      conversationClient: new AppServerConversationClient(requestSession as never),
      async start() {
        options.onStateChange({
          phase: "ready",
          connectionStage: null,
          initializeResponse: null,
          errorCode: null,
        });
      },
      async close() {},
    });

    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      sessionFactory,
      windowStateOptions: {
        loader: vi.fn(async () => ({
          windowId: "main",
          version: 1,
          serverId: SERVER_ID,
          tabs: [{ id: "tab-new", threadId: null }],
          activeTabId: "tab-new",
          updatedAtMs: 1,
        })),
        tabsUpdater,
      },
    });

    await user.click(await screen.findByRole("button", { name: "项目" }));
    await user.click(screen.getByRole("option", { name: /目标项目/u }));
    await user.type(
      await screen.findByRole("textbox", { name: "任务输入" }),
      "首次问题",
    );
    await user.click(screen.getByRole("button", { name: "发送" }));

    await waitFor(() => expect(requestMethods).toContain("turn/start"));
    expect(startParams).toMatchObject({ cwd: startedThread.cwd, projectId: "second" });
    expect(requestMethods).not.toContain("thread/resume");
    expect(tabsUpdater).toHaveBeenCalledWith({
      expectedVersion: 1,
      tabs: [{ id: "tab-new", threadId: startedThread.id }],
      activeTabId: "tab-new",
    });
    await waitFor(() => expect(screen.getByText("首次问题")).toBeVisible());
    expect(screen.queryByRole("button", { name: "项目" })).not.toBeInTheDocument();
    expect(screen.queryByText("这个会话还没有回合")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert", { name: /无法恢复会话/u })).not.toBeInTheDocument();

    const composer = screen.getByRole("textbox", { name: "任务输入" });
    await user.type(composer, "下一回合处理");
    await user.click(screen.getByRole("button", { name: "排队发送" }));
    await waitFor(() => expect(requestMethods).toContain("thread/queue/add"));
    await waitFor(() => expect(composer).toHaveValue(""));

    fireEvent.keyDown(composer, { ctrlKey: true, key: "k" });
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "搜索会话" }), { key: "Escape" });
    expect(requestMethods).not.toContain("turn/interrupt");
    fireEvent.keyDown(composer, { ctrlKey: true, key: "k" });
    composer.focus();
    fireEvent.keyDown(composer, { key: "Escape" });
    await waitFor(() => expect(requestMethods).toContain("turn/interrupt"));

    act(() => {
      const completed = {
        method: "turn/completed",
        params: {
          threadId: startedThread.id,
          turn: {
            id: "turn-new",
            items: [],
            itemsView: "notLoaded",
            status: "completed",
            durationMs: 3_500,
          },
        },
      } as ServerNotification;
      for (const handler of notificationHandlers) handler(completed);
    });

    await waitFor(() => expect(screen.getByRole("button", { name: "发送" })).toBeVisible());
    expect(screen.getByText("首次问题")).toBeVisible();
  });

  it("点击侧边栏会话时覆盖无草稿的活动新建标签", async () => {
    const user = userEvent.setup();
    const { tabsUpdater } = renderSidebarThreadScenario();
    await screen.findByRole("textbox", { name: "任务输入" });

    await user.click(await screen.findByRole("button", {
      name: /^侧边栏目标，/u,
    }));

    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(1));
    expect(tabsUpdater).toHaveBeenCalledWith({
      expectedVersion: 1,
      tabs: [{ id: "tab-new", threadId: SIDEBAR_THREAD.id }],
      activeTabId: "tab-new",
    });
  });

  it("目标会话已打开时移除无草稿新建标签并激活已有标签", async () => {
    const user = userEvent.setup();
    const { tabsUpdater } = renderSidebarThreadScenario(true);
    await screen.findByRole("textbox", { name: "任务输入" });

    await user.click(await screen.findByRole("button", {
      name: /^侧边栏目标，/u,
    }));

    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(1));
    expect(tabsUpdater).toHaveBeenCalledWith({
      expectedVersion: 1,
      tabs: [{ id: "tab-existing", threadId: SIDEBAR_THREAD.id }],
      activeTabId: "tab-existing",
    });
  });

  it("点击侧边栏会话时保留有草稿的新建标签并追加会话标签", async () => {
    const user = userEvent.setup();
    const { tabsUpdater } = renderSidebarThreadScenario();
    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    await user.type(composer, "未发送草稿");

    await user.click(await screen.findByRole("button", {
      name: /^侧边栏目标，/u,
    }));

    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(1));
    const request = tabsUpdater.mock.calls[0]?.[0];
    expect(request?.tabs).toEqual([
      { id: "tab-new", threadId: null },
      { id: expect.any(String), threadId: SIDEBAR_THREAD.id },
    ]);
    expect(request?.activeTabId).toBe(request?.tabs[1]?.id);
  });

  describe("标签图片草稿", () => {
    beforeEach(() => {
      vi.stubGlobal("createImageBitmap", vi.fn(async () => ({
        width: 1,
        height: 1,
        close: vi.fn(),
      })));
      let nextUrl = 0;
      vi.stubGlobal("URL", class extends URL {
        static override createObjectURL = vi.fn(() => `blob:tab-image-${nextUrl++}`);
        static override revokeObjectURL = vi.fn();
      });
    });

    afterEach(() => {
      cleanup();
      vi.unstubAllGlobals();
    });

    function attachImage(name: string) {
      const image = new File(
        [Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
        name,
        { type: "image/png" },
      );
      fireEvent.change(screen.getByLabelText("选择图片附件"), {
        target: { files: [image] },
      });
      return screen.findByRole("button", { name: `预览 ${name}` });
    }

    it("仅图片草稿打开侧边栏后保留原标签，切换标签恢复各自图片", async () => {
      const user = userEvent.setup();
      const { tabsUpdater } = renderSidebarThreadScenario();
      await screen.findByRole("textbox", { name: "任务输入" });
      await attachImage("new-task.png");

      await user.click(await screen.findByRole("button", { name: /^侧边栏目标，/u }));

      await screen.findByText("这个会话还没有回合");
      expect(tabsUpdater.mock.calls[0]?.[0].tabs).toEqual([
        { id: "tab-new", threadId: null },
        { id: expect.any(String), threadId: SIDEBAR_THREAD.id },
      ]);
      expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
      await attachImage("existing-thread.png");

      await user.click(screen.getByRole("tab", { name: /新任务/u }));

      expect(await screen.findByRole("button", { name: "预览 new-task.png" })).toBeVisible();
      expect(screen.queryByRole("button", { name: "预览 existing-thread.png" })).not.toBeInTheDocument();
      expect(screen.getByRole("textbox", { name: "任务输入" })).toHaveValue("");

      await user.click(screen.getByRole("tab", { name: /侧边栏目标/u }));

      expect(await screen.findByRole("button", { name: "预览 existing-thread.png" })).toBeVisible();
      expect(screen.queryByRole("button", { name: "预览 new-task.png" })).not.toBeInTheDocument();
    });

    it("后台剪贴板读取为空后关闭其他标签不再提示有草稿", async () => {
      let resolveClipboard!: (files: readonly clipboard.ClipboardFileResult[]) => void;
      const clipboardRead = new Promise<readonly clipboard.ClipboardFileResult[]>((resolve) => {
        resolveClipboard = resolve;
      });
      const readClipboardFiles = vi.spyOn(clipboard, "readClipboardFiles")
        .mockReturnValue(clipboardRead);
      const user = userEvent.setup();
      const { tabsUpdater } = renderSidebarThreadScenario();
      const composer = await screen.findByRole("textbox", { name: "任务输入" });
      fireEvent.paste(composer, {
        clipboardData: {
          files: [],
          items: [],
          types: ["image/png"],
          getData: () => "",
        },
      });
      expect(readClipboardFiles).toHaveBeenCalledOnce();
      expect(screen.getByLabelText("附件")).toHaveTextContent("正在读取图片");

      await user.click(await screen.findByRole("button", { name: /^侧边栏目标，/u }));
      await screen.findByText("这个会话还没有回合");
      expect(screen.getAllByRole("tab")).toHaveLength(2);

      await act(async () => { resolveClipboard([]); });
      fireEvent.contextMenu(screen.getByRole("tab", { name: /侧边栏目标/u }));
      await user.click(screen.getByRole("menuitem", { name: "关闭其他标签页" }));

      await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(2));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getAllByRole("tab")).toHaveLength(1);
      expect(screen.queryByRole("tab", { name: /新任务/u })).not.toBeInTheDocument();
    });

    it("已有会话在原标签返回新建页时清空图片草稿", async () => {
      const user = userEvent.setup();
      const { tabsUpdater, emitNotification } = renderSidebarThreadScenario();
      await screen.findByRole("textbox", { name: "任务输入" });
      await user.click(await screen.findByRole("button", { name: /^侧边栏目标，/u }));
      await screen.findByText("这个会话还没有回合");
      await attachImage("deleted-thread.png");

      act(() => {
        emitNotification({
          method: "thread/deleted",
          params: { threadId: SIDEBAR_THREAD.id },
        });
      });
      await user.click(await screen.findByRole("button", { name: "返回新建页" }));

      await screen.findByRole("textbox", { name: "任务输入" });
      expect(tabsUpdater.mock.calls.at(-1)?.[0]).toMatchObject({
        tabs: [{ id: "tab-new", threadId: null }],
        activeTabId: "tab-new",
      });
      expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
    });

    it("关闭最后一个带图标签后替代标签没有图片草稿", async () => {
      const { tabsUpdater } = renderSidebarThreadScenario();
      await screen.findByRole("textbox", { name: "任务输入" });
      await attachImage("closed-tab.png");

      fireEvent.keyDown(window, { ctrlKey: true, key: "w" });

      await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.queryByLabelText("附件")).not.toBeInTheDocument());
      expect(screen.getAllByRole("tab")).toHaveLength(1);
      expect(tabsUpdater.mock.calls[0]?.[0].activeTabId).not.toBe("tab-new");
    });
  });

  it("关闭最后一个已有会话标签后新任务沿用其项目", async () => {
    const user = userEvent.setup();
    const { tabsUpdater } = renderSidebarThreadScenario();
    await screen.findByRole("textbox", { name: "任务输入" });
    await user.click(await screen.findByRole("button", {
      name: /^侧边栏目标，/u,
    }));
    await screen.findByText("这个会话还没有回合");

    await user.click(screen.getByRole("button", { name: "关闭“侧边栏目标”" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "项目" }))
      .toHaveAttribute("title", SIDEBAR_THREAD.cwd));
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    expect(screen.getByRole("tab", { name: /新任务.*sidebar/u }))
      .toHaveAttribute("aria-selected", "true");
    const request = tabsUpdater.mock.calls.at(-1)?.[0];
    expect(request?.tabs).toEqual([
      { id: expect.any(String), threadId: null },
    ]);
    expect(request?.activeTabId).not.toBe("tab-new");
  });

  it("关闭最后一个未发送标签后新任务沿用预选项目并丢弃输入", async () => {
    const user = userEvent.setup();
    const { tabsUpdater } = renderSidebarThreadScenario();
    await user.click(await screen.findByRole("button", { name: "项目" }));
    await user.click(screen.getByRole("button", { name: "输入自定义目录…" }));
    await user.type(
      screen.getByRole("textbox", { name: "服务器工作目录" }),
      "/workspace/selected-project",
    );
    await user.click(screen.getByRole("button", { name: "应用" }));
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "未发送草稿");

    fireEvent.keyDown(window, { ctrlKey: true, key: "w" });

    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "项目" }))
      .toHaveAttribute("title", "/workspace/selected-project"));
    expect(screen.getAllByRole("tab")).toHaveLength(1);
    expect(screen.getByRole("tab", { name: /新任务.*selected-project/u }))
      .toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(screen.getByRole("textbox", { name: "任务输入" }))
      .toHaveValue(""));
    expect(tabsUpdater.mock.calls[0]?.[0].activeTabId).not.toBe("tab-new");
  });

  it("可信域名打开失败时在确认框恢复操作上下文", async () => {
    const user = userEvent.setup();
    const thread = {
      cliVersion: "1.0.0",
      createdAt: 100,
      cwd: "/workspace/project",
      ephemeral: false,
      historyMode: "paginated",
      id: "thread-external-link",
      modelProvider: "openai",
      name: "外部链接会话",
      preview: "打开项目官网",
      sessionId: "session-external-link",
      source: "appServer",
      status: { type: "idle" },
      turns: [{
        id: "turn-external-link",
        items: [{
          id: "answer-external-link",
          phase: "final_answer",
          text: "[项目官网](https://example.com/path)",
          type: "agentMessage",
        }],
        itemsView: "full",
        status: "completed",
      }],
      updatedAt: 200,
    } as const;
    const requestSession = {
      sendRequest(request: { readonly method: string }) {
        const result = request.method === "thread/list"
          ? { data: [thread], nextCursor: null }
          : request.method === "thread/resume"
            ? {
              approvalPolicy: "on-request",
              approvalsReviewer: "user",
              cwd: thread.cwd,
              model: "gpt-5",
              modelProvider: "openai",
              reasoningEffort: null,
              sandbox: { type: "readOnly" },
              initialTurnsPage: {
                data: thread.turns,
                nextCursor: null,
              },
              thread,
            }
            : request.method === "thread/items/list"
              ? {
                data: thread.turns[0].items.map((item) => ({
                  item,
                  turnId: thread.turns[0].id,
                })),
                nextCursor: null,
              }
              : request.method === "thread/backgroundTerminals/list"
                ? { data: [], nextCursor: null }
                : {};
        return {
          cancel: () => undefined,
          id: `request:${request.method}`,
          result: Promise.resolve(result),
        };
      },
      subscribeNotifications: () => () => undefined,
    };
    const sessionFactory: ConfiguredServerSessionFactory = (options) => ({
      threadClient: new AppServerThreadClient(requestSession as never),
      conversationClient: new AppServerConversationClient(requestSession as never),
      async start() {
        options.onStateChange({
          phase: "ready",
          connectionStage: null,
          initializeResponse: null,
          errorCode: null,
        });
      },
      async close() {},
    });
    const externalUrlOpener = vi.fn<ExternalUrlOpener>()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("launcher unavailable"));

    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      externalUrlOpener,
      sessionFactory,
      windowStateOptions: {
        loader: vi.fn(async () => ({
          windowId: "main",
          version: 1,
          serverId: SERVER_ID,
          tabs: [{ id: "tab-external-link", threadId: thread.id }],
          activeTabId: "tab-external-link",
          updatedAtMs: 1,
        })),
      },
    });

    const link = await screen.findByRole(
      "button",
      { name: "项目官网" },
      { timeout: 5_000 },
    );
    await user.click(link);
    await user.click(screen.getByRole("checkbox", {
      name: "本次运行期间信任此域名",
    }));
    await user.click(screen.getByRole("button", { name: "打开网页" }));
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "在系统浏览器中打开网页？" }),
      ).not.toBeInTheDocument();
    });

    await user.click(link);

    const dialog = await screen.findByRole("dialog", {
      name: "在系统浏览器中打开网页？",
    });
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "网页未能通过系统默认浏览器打开，对话内容未受影响",
    );
    expect(externalUrlOpener).toHaveBeenNthCalledWith(
      2,
      "https://example.com/path",
    );
    expect(within(
      screen.getByRole("list", { name: "会话内容列表" }),
    ).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("连接后恢复全部标签，切回时保留阅读位置且关闭后立即退订", async () => {
    const user = userEvent.setup();
    render(<style>{"[data-conversation-scroller] { padding-bottom: 0px; }"}</style>);
    let questionHeight = 120;
    let contentHeight = 1_600;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.matches("[data-conversation-scroller]") ? 600 : 0;
      });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (!this.matches("[data-conversation-scroller]")) return 0;
        const height = this.querySelector('[data-turn-id="turn-a"]') === null
          ? 100
          : contentHeight;
        const floor = this.querySelector<HTMLElement>("[data-running-turn-floor]");
        return Math.max(600, height, Number.parseFloat(floor?.style.minHeight || "0"));
      });
    const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        const scroller = this.closest<HTMLElement>("[data-conversation-scroller]");
        if (scroller === null) return originalBoundingRect.call(this);
        let top = 0;
        let height = 600;
        if (this.matches("[data-conversation-list]")) {
          top = -scroller.scrollTop;
          height = this.querySelector('[data-turn-id="turn-a"]') === null
            ? 100
            : contentHeight;
        } else if (this.matches('[data-turn-id="turn-a"]')) {
          const first = this.dataset.rowIndex === "0";
          top = (first ? 0 : questionHeight) - scroller.scrollTop;
          height = first ? questionHeight : contentHeight - questionHeight;
        } else if (!this.matches("[data-conversation-scroller]")) {
          return originalBoundingRect.call(this);
        }
        return {
          bottom: top + height, height, left: 0, right: 880,
          top, width: 880, x: 0, y: top, toJSON: () => ({}),
        };
      });
    const threads = [
      {
        cliVersion: "1.0.0",
        createdAt: 100,
        cwd: "/workspace/a",
        ephemeral: false,
        historyMode: "paginated",
        id: "thread-a",
        modelProvider: "openai",
        name: "会话 A",
        preview: "任务 A",
        sessionId: "session-a",
        source: "appServer",
        status: { type: "active", activeFlags: [] },
        turns: [{
          id: "turn-a",
          items: [
            {
              id: "user-a", type: "userMessage",
              content: [{ type: "text", text: "会话 A 的问题" }],
            },
            {
              id: "agent-a", type: "agentMessage", phase: "final_answer",
              text: "会话 A 正在生成",
            },
          ],
          itemsView: "full",
          status: "inProgress",
        }],
        updatedAt: 200,
      },
      {
        cliVersion: "1.0.0",
        createdAt: 90,
        cwd: "/workspace/b",
        ephemeral: false,
        historyMode: "paginated",
        id: "thread-b",
        modelProvider: "openai",
        name: "会话 B",
        preview: "任务 B",
        sessionId: "session-b",
        source: "appServer",
        status: { type: "active", activeFlags: [] },
        turns: [],
        updatedAt: 190,
      },
    ] as const;
    const requests: Array<{
      readonly method: string;
      readonly params?: { readonly threadId?: string };
    }> = [];
    const notificationHandlers = new Set<
      (notification: ServerNotification) => void
    >();
    const resumeResolvers = new Map<string, (value: unknown) => void>();
    const requestSession = {
      sendRequest(request: {
        readonly method: string;
        readonly params?: { readonly threadId?: string };
      }) {
        requests.push(request);
        let result: Promise<unknown>;
        if (request.method === "thread/resume") {
          result = new Promise((resolve) => {
            resumeResolvers.set(request.params?.threadId ?? "", resolve);
          });
        } else if (request.method === "thread/list") {
          result = Promise.resolve({ data: threads, nextCursor: null });
        } else if (request.method === "thread/backgroundTerminals/list") {
          result = Promise.resolve({ data: [], nextCursor: null });
        } else if (request.method === "thread/unsubscribe") {
          result = Promise.resolve({ status: "unsubscribed" });
        } else {
          result = Promise.resolve({});
        }
        return {
          cancel: () => undefined,
          id: `request:${request.method}`,
          result,
        };
      },
      subscribeNotifications(handler: (notification: ServerNotification) => void) {
        notificationHandlers.add(handler);
        return () => notificationHandlers.delete(handler);
      },
    };
    const sessionFactory: ConfiguredServerSessionFactory = (options) => ({
      threadClient: new AppServerThreadClient(requestSession as never),
      conversationClient: new AppServerConversationClient(requestSession as never),
      async start() {
        options.onStateChange({
          phase: "ready",
          connectionStage: null,
          initializeResponse: null,
          errorCode: null,
        });
      },
      async close() {},
    });
    let authoritative: WindowState = {
      windowId: "main",
      version: 1,
      serverId: SERVER_ID,
      tabs: [
        { id: "tab-a", threadId: "thread-a" },
        { id: "tab-b", threadId: "thread-b" },
      ],
      activeTabId: "tab-a",
      updatedAtMs: 1,
    };
    const tabsUpdater = vi.fn(async (request: UpdateWindowTabsRequest) => {
      authoritative = {
        ...authoritative,
        version: authoritative.version + 1,
        tabs: request.tabs,
        activeTabId: request.activeTabId,
        updatedAtMs: authoritative.updatedAtMs + 1,
      };
      return authoritative;
    });
    const pendingThreadResultStore = createPendingThreadResultStore();

    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      pendingThreadResultStore,
      sessionFactory,
      windowStateOptions: {
        loader: vi.fn(async () => authoritative),
        tabsUpdater,
      },
    });

    await waitFor(() => {
      expect(requests.filter(({ method }) => method === "thread/resume"))
        .toHaveLength(2);
    });
    expect([...resumeResolvers.keys()].sort()).toEqual(["thread-a", "thread-b"]);

    act(() => {
      const completed = {
        method: "turn/completed",
        params: {
          threadId: "thread-b",
          turn: {
            id: "turn-b",
            items: [{
              id: "agent-b",
              type: "agentMessage",
              text: "后台标签已完成",
            }],
            itemsView: "full",
            status: "completed",
          },
        },
      } as ServerNotification;
      for (const handler of notificationHandlers) {
        handler(completed);
      }
    });

    await act(async () => {
      for (const thread of threads) {
        resumeResolvers.get(thread.id)?.({
          approvalPolicy: "on-request",
          approvalsReviewer: "user",
          cwd: thread.cwd,
          model: "gpt-5",
          modelProvider: "openai",
          reasoningEffort: null,
          sandbox: { type: "readOnly" },
          initialTurnsPage: { data: thread.turns, nextCursor: null },
          thread,
        });
      }
      await Promise.resolve();
    });

    expect(
      screen.getAllByRole("img", { name: "任务已完成，等待查看" }),
    ).toHaveLength(2);
    expect(pendingThreadResultStore.record).toHaveBeenCalledWith(
      SERVER_ID,
      "thread-b",
      "turn-b",
    );

    const originalScroller = screen.getByLabelText("会话消息");
    const originalAnswer = screen.getByText("会话 A 正在生成")
      .closest<HTMLElement>('[role="listitem"]')!;
    await act(async () => {
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    });
    fireEvent.wheel(originalScroller, { deltaY: -1 });
    originalScroller.scrollTop = 350;
    fireEvent.scroll(originalScroller);
    const originalAnswerTop = originalAnswer.getBoundingClientRect().top;
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

    fireEvent.keyDown(window, { ctrlKey: true, key: "PageDown" });
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(1));
    expect(tabsUpdater.mock.calls.at(-1)?.[0].activeTabId).toBe("tab-b");
    await waitFor(() =>
      expect(
        screen.queryAllByRole("img", { name: "任务已完成，等待查看" }),
      ).toHaveLength(0)
    );
    expect(pendingThreadResultStore.acknowledge).toHaveBeenCalledWith(
      SERVER_ID,
      "thread-b",
      "turn-b",
    );
    expect(originalScroller).not.toBeInTheDocument();
    expect(screen.getByLabelText("会话消息")).not.toBe(originalScroller);

    // 模拟后台期间问题区域重新换行，同时同一条回答继续增长
    questionHeight += 60;
    contentHeight += 160;
    await act(async () => {
      for (const handler of notificationHandlers) {
        handler({
          method: "item/agentMessage/delta",
          params: {
            threadId: "thread-a", turnId: "turn-a", itemId: "agent-a",
            delta: "，后台新增",
          },
        });
      }
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    });

    fireEvent.keyDown(window, { ctrlKey: true, key: "PageUp" });
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(2));
    expect(tabsUpdater.mock.calls.at(-1)?.[0].activeTabId).toBe("tab-a");
    const restoredAnswer = await screen.findByText("会话 A 正在生成，后台新增");
    const restoredScroller = screen.getByLabelText("会话消息");
    expect(restoredScroller).not.toBe(originalScroller);
    expect(restoredScroller.scrollTop).toBe(410);
    expect(restoredAnswer.closest('[role="listitem"]')?.getBoundingClientRect().top)
      .toBe(originalAnswerTop);
    expect(screen.getByRole("button", { name: "有新内容，回到底部" })).toBeVisible();

    contentHeight += 100;
    await act(async () => {
      for (const handler of notificationHandlers) {
        handler({
          method: "item/agentMessage/delta",
          params: {
            threadId: "thread-a", turnId: "turn-a", itemId: "agent-a",
            delta: "，继续生成",
          },
        });
      }
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    });
    expect(await screen.findByText("会话 A 正在生成，后台新增，继续生成")).toBeVisible();
    expect(restoredScroller.scrollTop).toBe(410);

    fireEvent.keyDown(window, { ctrlKey: true, key: "Tab" });
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(3));
    expect(tabsUpdater.mock.calls.at(-1)?.[0].activeTabId).toBe("tab-b");

    fireEvent.keyDown(window, { ctrlKey: true, key: "Tab", shiftKey: true });
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(4));
    expect(tabsUpdater.mock.calls.at(-1)?.[0].activeTabId).toBe("tab-a");

    fireEvent.keyDown(window, { ctrlKey: true, key: "n" });
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(5));
    const ctrlNRequest = tabsUpdater.mock.calls.at(-1)?.[0];
    expect(ctrlNRequest?.tabs.map(({ threadId }) => threadId)).toEqual([
      "thread-a",
      "thread-b",
      null,
    ]);
    expect(ctrlNRequest?.activeTabId).toBe(ctrlNRequest?.tabs.at(-1)?.id);

    fireEvent.keyDown(window, { ctrlKey: true, key: "t" });
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(6));
    const ctrlTRequest = tabsUpdater.mock.calls.at(-1)?.[0];
    expect(ctrlTRequest?.tabs.map(({ threadId }) => threadId)).toEqual([
      "thread-a",
      "thread-b",
      null,
      null,
    ]);
    expect(ctrlTRequest?.activeTabId).toBe(ctrlTRequest?.tabs.at(-1)?.id);

    await user.click(await screen.findByRole("tab", { name: /会话 B/u }));
    expect(await screen.findByText("后台标签已完成")).toBeVisible();
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledTimes(7));
    expect(tabsUpdater.mock.calls.at(-1)?.[0]).toEqual({
      expectedVersion: 7,
      tabs: authoritative.tabs,
      activeTabId: "tab-b",
    });
    expect(requests.filter(({ method }) => method === "thread/resume"))
      .toHaveLength(2);
    expect(requests.filter(({ method }) => method === "thread/unsubscribe"))
      .toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "关闭“会话 B”" }));
    await waitFor(() => {
      expect(requests.filter(
        ({ method, params }) =>
          method === "thread/unsubscribe" &&
          params?.threadId === "thread-b",
      )).toHaveLength(1);
    });
    expect(requests.some(
      ({ method, params }) =>
        method === "thread/unsubscribe" &&
        params?.threadId === "thread-a",
    )).toBe(false);
  });

  it("恢复子 agent 面板并实时更新状态，主回合完成后继续保留", async () => {
    const user = userEvent.setup();
    let childFailed = false;
    const parentTurn = {
      id: "turn-parent",
      items: [],
      itemsView: "full",
      status: "inProgress",
    } as const;
    const thread = {
      ...SIDEBAR_THREAD,
      id: "thread-with-sub-agents",
      name: "协作会话",
      status: { type: "active", activeFlags: [] },
      turns: [parentTurn],
    } as const;
    const children = [
      {
        ...SIDEBAR_THREAD,
        id: "child-ui",
        agentNickname: "界面实现",
        agentRole: "worker",
        parentThreadId: thread.id,
        source: { subAgent: { thread_spawn: {
          parent_thread_id: thread.id, depth: 1, agent_path: "/root/ui",
        } } },
        status: { type: "active", activeFlags: [] },
      },
      {
        ...SIDEBAR_THREAD,
        id: "child-review",
        agentNickname: "协议检查",
        agentRole: "reviewer",
        parentThreadId: thread.id,
        source: { subAgent: { thread_spawn: {
          parent_thread_id: thread.id, depth: 1, agent_path: "/root/review",
        } } },
      },
    ] as const;
    const requests: Array<{
      readonly method: string;
      readonly params?: {
        readonly ancestorThreadId?: string;
        readonly threadId?: string;
        readonly itemsView?: string;
      };
    }> = [];
    const notificationHandlers = new Set<
      (notification: ServerNotification) => void
    >();
    const requestSession = {
      sendRequest(request: (typeof requests)[number]) {
        requests.push(request);
        const result = request.method === "thread/list"
          ? {
              data: request.params?.ancestorThreadId === thread.id
                ? children
                : [thread],
              nextCursor: null,
            }
          : request.method === "thread/resume"
            ? {
                approvalPolicy: "on-request",
                approvalsReviewer: "user",
                cwd: thread.cwd,
                model: "gpt-5",
                modelProvider: "openai",
                sandbox: { type: "readOnly" },
                initialTurnsPage: { data: thread.turns, nextCursor: null },
                thread,
              }
            : request.method === "thread/turns/list"
              ? {
                  data: [request.params?.threadId === "child-ui" ? {
                    id: "turn-child-ui",
                    items: request.params.itemsView === "summary" ? [{
                      id: "child-progress", type: "agentMessage", phase: "commentary",
                      text: "已检查输入框，正在核对状态面板",
                    }] : [],
                    itemsView: request.params.itemsView,
                    status: childFailed ? "failed" : "inProgress",
                    durationMs: childFailed ? 12_000 : null,
                    error: childFailed ? { message: "服务暂不可用" } : null,
                  } : {
                    id: "turn-child-review",
                    items: [],
                    itemsView: "notLoaded",
                    status: "completed",
                  }],
                  nextCursor: null,
                }
              : request.method === "thread/backgroundTerminals/list" ||
                  request.method === "thread/items/list"
                ? { data: [], nextCursor: null }
                : {};
        return {
          cancel: () => undefined,
          id: `request:${request.method}`,
          result: Promise.resolve(result),
        };
      },
      subscribeNotifications(handler: (notification: ServerNotification) => void) {
        notificationHandlers.add(handler);
        return () => notificationHandlers.delete(handler);
      },
    };
    const sessionFactory: ConfiguredServerSessionFactory = (options) => ({
      threadClient: new AppServerThreadClient(requestSession as never),
      conversationClient: new AppServerConversationClient(requestSession as never),
      async start() {
        options.onStateChange({
          phase: "ready",
          connectionStage: null,
          initializeResponse: null,
          errorCode: null,
        });
      },
      async close() {},
    });

    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      sessionFactory,
      windowStateOptions: {
        loader: vi.fn(async () => ({
          windowId: "main",
          version: 1,
          serverId: SERVER_ID,
          tabs: [{ id: "tab-agents", threadId: thread.id }],
          activeTabId: "tab-agents",
          updatedAtMs: 1,
        })),
      },
    });

    const composer = await screen.findByRole("textbox", { name: "任务输入" });
    const panel = await screen.findByRole("region", { name: "子 agent" });
    const summary = await within(panel).findByRole("button", {
      name: "子 agent · 1 个运行中",
    });
    expect(panel.closest("[data-composer-accessory-panel]")).not.toBeNull();
    expect(panel.compareDocumentPosition(composer) & Node.DOCUMENT_POSITION_FOLLOWING)
      .toBeTruthy();
    expect(requests).toContainEqual(expect.objectContaining({
      method: "thread/turns/list",
      params: expect.objectContaining({ threadId: "child-review" }),
    }));
    await user.click(summary);
    expect(within(panel).getByText("/root/ui")).toBeVisible();
    expect(within(panel).queryByText("/root/review")).not.toBeInTheDocument();
    expect(requests.some(({ params }) => params?.itemsView === "summary" &&
      params.threadId === "child-ui")).toBe(false);
    await user.click(within(panel).getByRole("button", { name: /\/root\/ui/ }));
    expect(await within(panel).findByText("已检查输入框，正在核对状态面板")).toBeVisible();

    act(() => {
      for (const handler of notificationHandlers) {
        handler({ method: "thread/status/changed", params: {
          threadId: "child-ui",
          status: { type: "active", activeFlags: ["waitingOnApproval"] },
        } });
      }
    });
    expect(within(panel).getByRole("button", {
      name: "子 agent · 1 个等待审批",
    })).toHaveAttribute("aria-expanded", "true");
    expect(within(panel).getByText("等待审批")).toBeVisible();
    expect(screen.queryAllByRole("button", { name: /停止/u }).length)
      .toBeGreaterThan(0);

    act(() => {
      for (const handler of notificationHandlers) {
        handler({ method: "turn/completed", params: {
          threadId: thread.id,
          turn: { ...parentTurn, items: [], status: "completed" },
        } });
        handler({ method: "thread/status/changed", params: {
          threadId: thread.id, status: { type: "idle" },
        } });
      }
    });

    await waitFor(() => expect(
      screen.queryByRole("button", { name: /停止/u }),
    ).not.toBeInTheDocument());
    expect(screen.getByRole("region", { name: "子 agent" })).toBeVisible();
    expect(within(panel).getByText("等待审批")).toBeVisible();
    expect(within(panel).queryByText("已完成")).not.toBeInTheDocument();

    childFailed = true;
    act(() => {
      for (const handler of notificationHandlers) {
        handler({ method: "thread/status/changed", params: {
          threadId: "child-ui", status: { type: "idle" },
        } });
      }
    });
    expect(await within(panel).findByText("服务暂不可用")).toBeVisible();
    expect(within(panel).getByText("出错")).toBeVisible();
    expect(within(panel).getByText(/耗时.*12.*秒/)).toBeVisible();
    expect(requests.some(({ method, params }) => method === "thread/resume" &&
      params?.threadId === "child-ui")).toBe(false);
  });

  it("已完成回合终止后台命令时不显示停止按钮", async () => {
    const user = userEvent.setup();
    const commandItem = {
      id: "command-running",
      type: "commandExecution",
      command: "sleep 60",
      commandActions: [] as never[],
      cwd: "/workspace/project",
      durationMs: 4_000,
      processId: "42",
      status: "inProgress",
    } as const;
    const thread = {
      cliVersion: "1.0.0",
      createdAt: 100,
      cwd: "/workspace/project",
      ephemeral: false,
      historyMode: "paginated",
      id: "thread-completed-with-background-command",
      modelProvider: "openai",
      name: "后台命令会话",
      preview: "运行后台命令",
      sessionId: "session-background-command",
      source: "appServer",
      status: { type: "idle" },
      turns: [{
        id: "turn-completed",
        items: [commandItem],
        itemsView: "full",
        status: "completed",
        durationMs: 1_000,
      }],
      updatedAt: 200,
    } as const;
    const requests: {
      readonly method: string;
      readonly params?: unknown;
    }[] = [];
    const notificationHandlers = new Set<
      (notification: ServerNotification) => void
    >();
    let finishTermination:
      | ((response: { readonly terminated: boolean }) => void)
      | undefined;
    const terminationResult = new Promise<{ readonly terminated: boolean }>(
      (resolve) => {
        finishTermination = resolve;
      },
    );
    const requestSession = {
      sendRequest(request: {
        readonly method: string;
        readonly params?: unknown;
      }) {
        requests.push(request);
        const result = request.method === "thread/list"
          ? Promise.resolve({ data: [thread], nextCursor: null })
          : request.method === "thread/resume"
            ? Promise.resolve({
                approvalPolicy: "on-request",
                approvalsReviewer: "user",
                cwd: thread.cwd,
                model: "gpt-5",
                modelProvider: "openai",
                sandbox: { type: "readOnly" },
                initialTurnsPage: {
                  data: thread.turns,
                  nextCursor: null,
                },
                thread,
              })
            : request.method === "thread/items/list"
              ? Promise.resolve({
                  data: [{
                    item: commandItem,
                    turnId: thread.turns[0].id,
                  }],
                  nextCursor: null,
                })
            : request.method === "thread/backgroundTerminals/list"
              ? Promise.resolve({
                  data: [{
                    command: commandItem.command,
                    cwd: commandItem.cwd,
                    itemId: commandItem.id,
                    processId: commandItem.processId,
                  }],
                  nextCursor: null,
                })
              : request.method === "thread/backgroundTerminals/terminate"
                ? terminationResult
                : Promise.resolve({});
        return {
          cancel: () => undefined,
          id: `request:${request.method}`,
          result,
        };
      },
      subscribeNotifications(handler: (notification: ServerNotification) => void) {
        notificationHandlers.add(handler);
        return () => notificationHandlers.delete(handler);
      },
    };
    const sessionFactory: ConfiguredServerSessionFactory = (options) => ({
      threadClient: new AppServerThreadClient(requestSession as never),
      conversationClient: new AppServerConversationClient(requestSession as never),
      async start() {
        options.onStateChange({
          phase: "ready",
          connectionStage: null,
          initializeResponse: null,
          errorCode: null,
        });
      },
      async close() {},
    });
    const draftStore: DraftStore = {
      listKeys: vi.fn(async () => []),
      load: vi.fn(async () => null),
      save: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
      transition: vi.fn(async () => undefined),
    };

    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      draftStore,
      sessionFactory,
      windowStateOptions: {
        loader: vi.fn(async () => ({
          windowId: "main",
          version: 1,
          serverId: SERVER_ID,
          tabs: [{
            id: "tab-background",
            threadId: thread.id,
          }],
          activeTabId: "tab-background",
          updatedAtMs: 1,
        })),
      },
    });

    await screen.findByRole("textbox", { name: "任务输入" });
    const backgroundCommands = await screen.findByRole("region", {
      name: "运行中命令",
    });
    expect(requests.filter(
      ({ method }) => method === "thread/backgroundTerminals/list",
    )).toHaveLength(1);
    expect(requests).toContainEqual(expect.objectContaining({
      method: "thread/backgroundTerminals/list",
      params: {
        threadId: thread.id,
        limit: 100,
      },
    }));
    expect(screen.queryByRole("button", { name: /停止/u })).not.toBeInTheDocument();

    await user.click(within(backgroundCommands).getByRole("button", {
      name: /1 个命令正在运行/u,
    }));
    await user.click(await screen.findByRole("button", { name: "终止" }));

    expect(await screen.findByRole("button", { name: "正在终止" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /停止/u })).not.toBeInTheDocument();
    expect(requests).toContainEqual(expect.objectContaining({
      method: "thread/backgroundTerminals/terminate",
      params: {
        threadId: thread.id,
        processId: commandItem.processId,
      },
    }));

    await act(async () => {
      finishTermination?.({ terminated: true });
      await terminationResult;
    });

    await waitFor(() => expect(
      screen.queryByRole("region", { name: "运行中命令" }),
    ).not.toBeInTheDocument());

    act(() => {
      const completed = {
        method: "item/completed",
        params: {
          completedAtMs: 2,
          item: {
            ...commandItem,
            aggregatedOutput: "",
            durationMs: 3_500,
            exitCode: -1,
            status: "failed",
          },
          threadId: thread.id,
          turnId: "turn-completed",
        },
      } as ServerNotification;
      for (const handler of notificationHandlers) handler(completed);
    });

    await waitFor(() => expect(
      screen.queryByRole("button", { name: /1 个命令正在运行/u }),
    ).not.toBeInTheDocument());
    expect(requests.filter(
      ({ method }) => method === "thread/backgroundTerminals/list",
    )).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /停止/u })).not.toBeInTheDocument();
  });

  it("新任务从服务端项目列表选择目录，不混入信任配置、默认目录和会话历史", async () => {
    const serverEvents = new ServerEventStore();
    const project = {
      id: "registered", name: "服务端项目", roots: [{ path: "/workspace/registered" }],
      metadata: {}, createdAt: 1, updatedAt: 1, recencyAt: null,
    };
    serverEvents.hydrateProjects(0, [project]);
    const recentThread = {
      cliVersion: "1.0.0",
      createdAt: 200,
      cwd: "/workspace/recent",
      ephemeral: false,
      id: "thread-recent",
      modelProvider: "openai",
      name: "最近会话",
      preview: "继续最近任务",
      sessionId: "session-recent",
      source: "appServer",
      status: { type: "idle" },
      turns: [],
      updatedAt: 300,
    } as const;
    const olderThread = {
      ...recentThread,
      cwd: "/workspace/older",
      id: "thread-older",
      name: "较早会话",
      sessionId: "session-older",
      updatedAt: 100,
    } as const;
    const requestSession = {
      sendRequest(request: { readonly method: string }) {
        return {
          cancel: () => undefined,
          id: `request:${request.method}`,
          result: Promise.resolve(request.method === "thread/list"
            ? { data: [recentThread, olderThread], nextCursor: null }
            : request.method === "config/read"
              ? {
                  config: {
                    projects: {
                      "/workspace/config-project": {
                        trust_level: "trusted",
                      },
                    },
                  },
                  origins: {},
                }
              : request.method === "model/list"
                ? { data: [], nextCursor: null }
                : request.method === "permissionProfile/list"
                  ? { data: [], nextCursor: null }
                  : request.method === "configRequirements/read"
                    ? { requirements: null }
                    : {}),
        };
      },
      subscribeNotifications: () => () => undefined,
    };
    const sessionFactory: ConfiguredServerSessionFactory = (options) => ({
      serverEvents,
      capabilityClient: new AppServerCapabilityClient(requestSession as never),
      threadClient: new AppServerThreadClient(requestSession as never),
      async start() {
        options.onStateChange({
          phase: "ready",
          connectionStage: null,
          initializeResponse: null,
          errorCode: null,
        });
      },
      async close() {},
    });
    const server = localServer();
    if (server.configuration.type !== "localStdio") {
      throw new TypeError("expected local server");
    }
    const configuredServer = {
      ...server,
      configuration: {
        ...server.configuration,
        defaultWorkingDirectory: "/workspace/configured",
      },
    };

    renderApp(() => ({ servers: [configuredServer], proxies: [] }), {
      sessionFactory,
      windowStateOptions: {
        loader: vi.fn(async () => ({
          windowId: "main",
          version: 1,
          serverId: SERVER_ID,
          tabs: [{ id: "tab-new", threadId: null }],
          activeTabId: "tab-new",
          updatedAtMs: 1,
        })),
      },
    });

    const projectPicker = await screen.findByRole("button", { name: "项目" });
    await waitFor(() =>
      expect(projectPicker).toHaveAttribute("title", "/workspace/registered"),
    );
    expect(projectPicker).toHaveTextContent("服务端项目");
    await userEvent.setup().click(projectPicker);
    expect(screen.getByRole("option", { name: /服务端项目/u })).toBeVisible();
    expect(screen.queryByRole("option", { name: /config-project/u })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /recent/u })).not.toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /configured/u })).not.toBeInTheDocument();
    act(() => {
      serverEvents.hydrateProjects(0, [
        { ...project, id: "new", name: "另一个项目", roots: [{ path: "/workspace/other" }] },
        { ...project, name: "已改名" },
      ]);
    });
    expect(projectPicker).toHaveTextContent("已改名");
    await userEvent.setup().click(screen.getByRole("option", { name: /另一个项目/u }));
    expect(projectPicker).toHaveAttribute("title", "/workspace/other");
    act(() => { serverEvents.hydrateProjects(0, [project]); });
    expect(projectPicker).toHaveTextContent("请重新选择项目");
  });

  it("新建空白页默认选中最近活跃项目且保持列表顺序，继承会话路径自动归一并携带 projectId", async () => {
    const serverEvents = new ServerEventStore();
    const firstProject = {
      id: "proj-first", name: "首个项目", roots: [{ path: "/workspace/first" }],
      metadata: {}, createdAt: 1, updatedAt: 1, recencyAt: 100,
    };
    const activeProject = {
      id: "proj-active", name: "最近活跃项目", roots: [{ path: "/workspace/active" }],
      metadata: {}, createdAt: 1, updatedAt: 1, recencyAt: 500,
    };
    serverEvents.hydrateProjects(0, [firstProject, activeProject]);
    let startParams: unknown;
    const requestSession = {
      sendRequest(request: { readonly method: string; readonly params?: unknown }) {
        if (request.method === "thread/start") startParams = request.params;
        const result = request.method === "thread/list"
          ? { data: [], nextCursor: null }
          : request.method === "model/list"
            ? { data: [], nextCursor: null }
            : request.method === "permissionProfile/list"
              ? { data: [], nextCursor: null }
              : request.method === "configRequirements/read"
                ? { requirements: null }
                : request.method === "thread/start"
                  ? {
                      approvalPolicy: "on-request",
                      approvalsReviewer: "user",
                      cwd: "/workspace/first",
                      model: "gpt-5",
                      modelProvider: "openai",
                      sandbox: { type: "readOnly" },
                      thread: {
                        cliVersion: "1.0.0",
                        createdAt: 100,
                        cwd: "/workspace/first",
                        ephemeral: false,
                        historyMode: "paginated",
                        id: "thread-normalized",
                        modelProvider: "openai",
                        preview: "归一路径任务",
                        projectId: firstProject.id,
                        sessionId: "session-normalized",
                        source: "appServer",
                        status: { type: "idle" },
                        turns: [],
                        updatedAt: 200,
                      },
                    }
                  : request.method === "turn/start"
                    ? {
                        turn: {
                          id: "turn-1",
                          items: [{ id: "user-1", type: "userMessage", content: [{ type: "text", text: "归一路径任务" }] }],
                          status: "completed",
                        },
                      }
                    : {};
        return {
          cancel: () => undefined,
          id: `request:${request.method}`,
          result: Promise.resolve(result),
        };
      },
      subscribeNotifications: () => () => undefined,
    };
    const sessionFactory: ConfiguredServerSessionFactory = (options) => ({
      serverEvents,
      capabilityClient: new AppServerCapabilityClient(requestSession as never),
      threadClient: new AppServerThreadClient(requestSession as never),
      conversationClient: new AppServerConversationClient(requestSession as never),
      async start() {
        options.onStateChange({
          phase: "ready",
          connectionStage: null,
          initializeResponse: null,
          errorCode: null,
        });
      },
      async close() {},
    });

    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      sessionFactory,
      windowStateOptions: {
        loader: vi.fn(async () => ({
          windowId: "main",
          version: 1,
          serverId: SERVER_ID,
          tabs: [{ id: "tab-new", threadId: null }],
          activeTabId: "tab-new",
          updatedAtMs: 1,
        })),
      },
    });

    const user = userEvent.setup();
    const projectPicker = await screen.findByRole("button", { name: "项目" });
    await waitFor(() => expect(projectPicker).toHaveTextContent("最近活跃项目"));
    expect(projectPicker).toHaveAttribute("title", "/workspace/active");

    await user.click(projectPicker);
    const options = screen.getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      expect.stringContaining("首个项目"),
      expect.stringContaining("最近活跃项目"),
    ]);
    expect(options[1]).toHaveAttribute("aria-selected", "true");

    // 刷新后首个项目更活跃，已固定的当前标签不应跳走
    act(() => {
      serverEvents.hydrateProjects(0, [
        { ...firstProject, recencyAt: 900 },
        activeProject,
      ]);
    });
    expect(projectPicker).toHaveTextContent("最近活跃项目");

    // 手动输入与服务端项目相同的路径时自动归一为服务端项目，选中态与 thread/start.projectId 均生效
    await user.click(screen.getByRole("button", { name: "输入自定义目录…" }));
    const cwdInput = screen.getByRole("textbox", { name: "服务器工作目录" });
    await user.clear(cwdInput);
    await user.type(cwdInput, "/workspace/first");
    await user.click(screen.getByRole("button", { name: "应用" }));
    expect(projectPicker).toHaveTextContent("首个项目");
    await user.click(projectPicker);
    expect(screen.getByRole("option", { name: /首个项目/u })).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Escape}");

    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "归一路径任务");
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(startParams).toMatchObject({
      cwd: "/workspace/first",
      projectId: "proj-first",
    }));
  });

  it("在服务器选择器展示其他窗口共享物理连接的权威状态", async () => {
    let publishStatuses: Parameters<ConfiguredServerStatusSubscriber>[0] | null = null;
    const configuredServerStatusSubscriber: ConfiguredServerStatusSubscriber = async (
      onChange,
    ) => {
      publishStatuses = onChange;
      return () => undefined;
    };
    renderApp(
      () => ({
        servers: [localServer(), localServer(SECOND_SERVER_ID, "备用服务器")],
        proxies: [],
      }),
      {
        configuredServerStatusSubscriber,
        windowStateOptions: {
          loader: vi.fn(async () => ({
            windowId: "main",
            version: 1,
            serverId: SERVER_ID,
            tabs: [{ id: "tab-new", threadId: null }],
            activeTabId: "tab-new",
            updatedAtMs: 1,
          })),
        },
      },
    );

    await waitFor(() => expect(publishStatuses).toBeTypeOf("function"));
    act(() => publishStatuses?.([{ serverId: SECOND_SERVER_ID, phase: "ready" }]));
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /打开服务器选择器/u }));
    expect(screen.getByRole("button", { name: "切换 备用服务器" })).toBeEnabled();
  });

  it("从严格深链目标绑定已保存服务器并打开指定会话", async () => {
    const binder = vi.fn(async () => ({
      windowId: "main",
      version: 2,
      serverId: SERVER_ID,
      tabs: [{ id: "tab-new", threadId: null }],
      activeTabId: "tab-new",
      updatedAtMs: 2,
    }));
    const tabsUpdater = vi.fn(async (request: UpdateWindowTabsRequest) => ({
      windowId: "main",
      version: 3,
      serverId: SERVER_ID,
      tabs: request.tabs,
      activeTabId: request.activeTabId,
      updatedAtMs: 3,
    }));
    const deepLinkSubscriber: DeepLinkTargetSubscriber = async (onTarget) => {
      onTarget({ serverId: SERVER_ID, threadId: "thread-7" });
      return () => undefined;
    };
    renderApp(
      () => ({ servers: [localServer()], proxies: [] }),
      {
        deepLinkSubscriber,
        windowStateOptions: {
          loader: vi.fn(async () => ({
            windowId: "main",
            version: 1,
            tabs: [],
            updatedAtMs: 1,
          })),
          binder,
          tabsUpdater,
        },
      },
    );

    await waitFor(() => expect(binder).toHaveBeenCalledWith({
      expectedVersion: 1,
      serverId: SERVER_ID,
    }));
    await waitFor(() => expect(tabsUpdater).toHaveBeenCalledWith({
      expectedVersion: 2,
      tabs: [
        { id: "tab-new", threadId: null },
        expect.objectContaining({ threadId: "thread-7" }),
      ],
      activeTabId: expect.any(String),
    }));
  });

  it("窗口状态激活完成后才读取包含活动引用数的配置快照", async () => {
    let finishWindowLoad: ((state: WindowState) => void) | undefined;
    const windowLoader = vi.fn(
      () =>
        new Promise<WindowState>((resolve) => {
          finishWindowLoad = resolve;
        }),
    );
    const { loader } = renderApp(
      () => ({ servers: [localServer()], proxies: [] }),
      { windowStateOptions: { loader: windowLoader } },
    );

    expect(windowLoader).toHaveBeenCalledTimes(1);
    expect(loader).not.toHaveBeenCalled();
    await act(async () => {
      finishWindowLoad?.({
        windowId: "main",
        version: 1,
        tabs: [],
        updatedAtMs: 1,
      });
    });
    await waitFor(() => expect(loader).toHaveBeenCalledTimes(1));
  });

  it("先恢复持久窗口绑定，再自动连接对应服务器", async () => {
    const sessions: ConfiguredServerSessionFactoryOptions[] = [];
    const sessionFactory: ConfiguredServerSessionFactory = (options) => {
      sessions.push(options);
      return {
        async start() {
          options.onStateChange({
            phase: "ready",
            connectionStage: null,
            initializeResponse: null,
            errorCode: null,
          });
          return {};
        },
        async close() {},
      };
    };

    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      sessionFactory,
      windowStateOptions: {
        loader: vi.fn(async () => ({
          windowId: "main",
          version: 3,
          serverId: SERVER_ID,
          tabs: [{ id: "tab-new", threadId: null }],
          activeTabId: "tab-new",
          updatedAtMs: 3,
        })),
      },
    });

    await waitFor(() => expect(sessions).toHaveLength(1));
    expect(sessions[0]?.request).toEqual({
      connectionId: "connection-1",
      serverId: SERVER_ID,
    });
    expect(
      await screen.findByRole("button", {
        name: "本机开发，已连接，打开服务器选择器",
      }),
    ).toBeVisible();
  });

  it("切换服务器时等待窗口绑定落盘后再连接", async () => {
    const user = userEvent.setup();
    let finishBinding: ((state: WindowState) => void) | undefined;
    const binder = vi.fn(
      () =>
        new Promise<WindowState>((resolve) => {
          finishBinding = resolve;
        }),
    );
    const sessions: ConfiguredServerSessionFactoryOptions[] = [];
    const sessionFactory: ConfiguredServerSessionFactory = (options) => {
      sessions.push(options);
      return { async start() {}, async close() {} };
    };
    const { loader } = renderApp(
      () => ({ servers: [localServer()], proxies: [] }),
      {
        sessionFactory,
        windowStateOptions: {
          loader: vi.fn(async () => ({
            windowId: "main",
            version: 1,
            tabs: [],
            updatedAtMs: 1,
          })),
          binder,
        },
      },
    );

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "连接 本机开发" }));
    expect(binder).toHaveBeenCalledWith({
      expectedVersion: 1,
      serverId: SERVER_ID,
    });
    expect(sessions).toHaveLength(0);

    await act(async () => {
      finishBinding?.({
        windowId: "main",
        version: 2,
        serverId: SERVER_ID,
        tabs: [{ id: "tab-new", threadId: null }],
        activeTabId: "tab-new",
        updatedAtMs: 2,
      });
    });

    await waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(sessions).toHaveLength(1));
  });

  it("从服务器行创建后端预绑定的新窗口并刷新权威计数", async () => {
    const user = userEvent.setup();
    const windowOpener = vi.fn(async () => ({
      windowId: "33333333-3333-4333-8333-333333333333",
      label: "app-33333333-3333-4333-8333-333333333333",
    }));
    const { loader } = renderApp(
      () => ({ servers: [localServer()], proxies: [] }),
      { windowOpener },
    );

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "在新窗口打开 本机开发" }),
    );

    expect(windowOpener).toHaveBeenCalledWith({ serverId: SERVER_ID });
    await waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
  });

  it("收到其他窗口引用变化后重新读取活动窗口数并在卸载时退订", async () => {
    let publishReferenceChange: (() => void) | undefined;
    const unlisten = vi.fn();
    const subscriber = vi.fn(async (onChange: () => void) => {
      publishReferenceChange = onChange;
      return unlisten;
    });
    const { loader, unmount } = renderApp(
      () => ({ servers: [localServer()], proxies: [] }),
      { windowReferenceSubscriber: subscriber },
    );
    await waitFor(() => expect(loader).toHaveBeenCalledTimes(1));
    expect(subscriber).toHaveBeenCalledTimes(1);

    act(() => publishReferenceChange?.());
    await waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
    unmount();
    expect(unlisten).toHaveBeenCalledTimes(1);
  });

  it("窗口引用监听失败时展示非阻塞警告并允许重新订阅", async () => {
    const user = userEvent.setup();
    const unlisten = vi.fn();
    const subscriber = vi
      .fn<WindowServerReferenceSubscriber>()
      .mockRejectedValueOnce(new Error("private listener failure"))
      .mockResolvedValueOnce(unlisten);
    renderApp(() => ({ servers: [], proxies: [] }), {
      windowReferenceSubscriber: subscriber,
    });

    await user.click(
      await screen.findByRole("button", { name: /打开服务器选择器/u }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "无法同步其他窗口状态，请重试",
    );
    expect(screen.queryByText("private listener failure")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "新建服务器" })).toBeEnabled();
    expect(screen.queryByText("未能完成连接")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "新建第一个服务器" }),
    );
    expect(
      screen.getByRole("dialog", { name: "新建服务器" }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "关闭服务器编辑器" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "新建服务器" }),
      ).not.toBeInTheDocument(),
    );

    await user.click(screen.getByRole("button", { name: /打开服务器选择器/u }));
    await user.click(screen.getByRole("button", { name: "重新加载" }));
    await waitFor(() => expect(subscriber).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("刷新活动窗口数期间锁定删除确认并保留取消能力", async () => {
    const user = userEvent.setup();
    let publishReferenceChange: (() => void) | undefined;
    let finishReload:
      | ((snapshot: ConfigurationSnapshot) => void)
      | undefined;
    let snapshotAttempt = 0;
    const subscriber = vi.fn(async (onChange: () => void) => {
      publishReferenceChange = onChange;
      return () => undefined;
    });
    const { loader } = renderApp(
      () => {
        snapshotAttempt += 1;
        if (snapshotAttempt === 1) {
          return { servers: [localServer()], proxies: [] };
        }
        return new Promise<ConfigurationSnapshot>((resolve) => {
          finishReload = resolve;
        });
      },
      { windowReferenceSubscriber: subscriber },
    );

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "管理 本机开发" }));
    await user.click(screen.getByRole("menuitem", { name: "删除服务器" }));
    expect(screen.getByRole("button", { name: "删除服务器" })).toBeEnabled();

    act(() => publishReferenceChange?.());
    await waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("button", { name: "正在确认" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "取消" })).toBeEnabled();

    await act(async () => {
      finishReload?.({
        servers: [{ ...localServer(), activeWindowCount: 2 }],
        proxies: [],
      });
    });
    expect(await screen.findByText("此服务器正被 2 个窗口使用")).toBeVisible();
    expect(screen.getByRole("button", { name: "删除服务器" })).toBeDisabled();
  });

  it("使用权威活动窗口数阻止删除，并在空闲时完成删除", async () => {
    const user = userEvent.setup();
    let authoritativeSnapshot: ConfigurationSnapshot = {
      servers: [{ ...localServer(), activeWindowCount: 2 }],
      proxies: [],
    };
    const deleteServerProfile = vi.fn(async () => {
      authoritativeSnapshot = { servers: [], proxies: [] };
    });
    const { testStore } = renderApp(() => authoritativeSnapshot, {
      mutationCommands: { deleteServerProfile },
    });

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "管理 本机开发" }));
    await user.click(screen.getByRole("menuitem", { name: "删除服务器" }));
    expect(screen.getByText("此服务器正被 2 个窗口使用")).toBeVisible();
    expect(screen.getByRole("button", { name: "删除服务器" })).toBeDisabled();
    expect(deleteServerProfile).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "取消" }));
    authoritativeSnapshot = {
      servers: [{ ...localServer(), activeWindowCount: 0 }],
      proxies: [],
    };
    testStore.dispatch(configurationSnapshotReplaced(authoritativeSnapshot));
    await user.click(
      screen.getByRole("button", { name: /打开服务器选择器/u }),
    );
    await user.click(screen.getByRole("button", { name: "管理 本机开发" }));
    await user.click(screen.getByRole("menuitem", { name: "删除服务器" }));
    await user.click(screen.getByRole("button", { name: "删除服务器" }));

    await waitFor(() => expect(deleteServerProfile).toHaveBeenCalledTimes(1));
    expect(deleteServerProfile).toHaveBeenCalledWith({
      serverId: SERVER_ID,
      expectedVersion: 1,
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "删除服务器？" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("打开新窗口失败时在主区域提示并允许用户再次发起", async () => {
    const user = userEvent.setup();
    const windowOpener = vi
      .fn<AppWindowOpener>()
      .mockRejectedValueOnce(new Error("private window failure"))
      .mockResolvedValueOnce({
        windowId: "33333333-3333-4333-8333-333333333333",
        label: "app-33333333-3333-4333-8333-333333333333",
      });
    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      windowOpener,
    });

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "在新窗口打开 本机开发" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "无法打开新窗口，请重试",
    );
    expect(screen.queryByText("private window failure")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /打开服务器选择器/u }),
    );
    await user.click(
      screen.getByRole("button", { name: "在新窗口打开 本机开发" }),
    );
    await waitFor(() => expect(windowOpener).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("持久窗口绑定缺失服务器时退出连接骨架并展示可恢复错误", async () => {
    renderApp(() => ({ servers: [], proxies: [] }), {
      windowStateOptions: {
        loader: vi.fn(async () => ({
          windowId: "main",
          version: 2,
          serverId: SERVER_ID,
          tabs: [{ id: "tab-new", threadId: null }],
          activeTabId: "tab-new",
          updatedAtMs: 2,
        })),
      },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "当前窗口绑定的服务器不存在，请重新选择或新建服务器",
    );
    expect(screen.queryByText("正在连接 app-server")).not.toBeInTheDocument();
  });

  it("从新建服务器草稿完成连接与初始化测试且不保存配置", async () => {
    const user = userEvent.setup();
    let finishTest: (() => void) | undefined;
    const probe: ServerConnectionTestProbe = {
      run: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finishTest = resolve;
          }),
      ),
      cancel: vi.fn(async () => undefined),
    };
    const requests: unknown[] = [];
    const createServerProfile = vi.fn();
    renderApp(() => ({ servers: [], proxies: [] }), {
      connectionTestOptions: {
        connectionIdFactory: () => "test-connection-1",
        probeFactory: ({ request }) => {
          requests.push(request);
          return probe;
        },
      },
      mutationCommands: { createServerProfile },
    });

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "新建第一个服务器" }));
    await user.type(screen.getByLabelText(/^名称/u), "本机测试");
    await user.type(screen.getByLabelText(/^可执行文件/u), "/usr/bin/codex");
    await user.click(screen.getByRole("button", { name: "测试连接" }));

    expect(screen.getByText("正在测试连接…")).toBeVisible();
    expect(requests).toEqual([
      {
        connectionId: "test-connection-1",
        configuration: {
          type: "localStdio",
          executablePath: "/usr/bin/codex",
          arguments: [],
          nonSensitiveEnvironment: {},
        },
        credentialSource: { type: "none" },
      },
    ]);
    expect(createServerProfile).not.toHaveBeenCalled();

    finishTest?.();
    expect(
      await screen.findByText("连接和 app-server 初始化成功"),
    ).toBeVisible();
    expect(screen.getByRole("dialog", { name: "新建服务器" })).toBeVisible();
    expect(createServerProfile).not.toHaveBeenCalled();
  });

  it("关闭测试中的服务器编辑器时等待取消完成并复用取消请求", async () => {
    const user = userEvent.setup();
    let finishCancel: (() => void) | undefined;
    const probe: ServerConnectionTestProbe = {
      run: vi.fn(() => new Promise<void>(() => undefined)),
      cancel: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finishCancel = resolve;
          }),
      ),
    };
    renderApp(() => ({ servers: [], proxies: [] }), {
      connectionTestOptions: {
        connectionIdFactory: () => "test-connection-2",
        probeFactory: () => probe,
      },
    });

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "新建第一个服务器" }));
    await user.type(screen.getByLabelText(/^名称/u), "本机测试");
    await user.type(screen.getByLabelText(/^可执行文件/u), "/usr/bin/codex");
    await user.click(screen.getByRole("button", { name: "测试连接" }));

    const closeButton = screen.getByRole("button", {
      name: "关闭服务器编辑器",
    });
    await user.click(closeButton);
    await user.click(closeButton);

    expect(probe.cancel).toHaveBeenCalledTimes(1);
    expect(screen.getByText("正在取消测试连接…")).toBeVisible();
    expect(screen.getByRole("dialog", { name: "新建服务器" })).toBeVisible();

    finishCancel?.();
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "新建服务器" }),
      ).not.toBeInTheDocument(),
    );
    expect(probe.cancel).toHaveBeenCalledTimes(1);
  });

  it("测试取消失败时保留服务器编辑器并显示脱敏错误", async () => {
    const user = userEvent.setup();
    const probe: ServerConnectionTestProbe = {
      run: vi.fn(() => new Promise<void>(() => undefined)),
      cancel: vi.fn(async () => {
        throw new Error("DO_NOT_REPORT cancellation detail");
      }),
    };
    renderApp(() => ({ servers: [], proxies: [] }), {
      connectionTestOptions: {
        connectionIdFactory: () => "test-connection-3",
        probeFactory: () => probe,
      },
    });

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "新建第一个服务器" }));
    await user.type(screen.getByLabelText(/^名称/u), "本机测试");
    await user.type(screen.getByLabelText(/^可执行文件/u), "/usr/bin/codex");
    await user.click(screen.getByRole("button", { name: "测试连接" }));
    await user.click(screen.getByRole("button", { name: "关闭服务器编辑器" }));

    expect(
      await screen.findByText("无法确认测试连接已关闭，请关闭当前窗口后重试"),
    ).toBeVisible();
    expect(screen.getByRole("dialog", { name: "新建服务器" })).toBeVisible();
    expect(document.body).not.toHaveTextContent("DO_NOT_REPORT");
    expect(probe.cancel).toHaveBeenCalledTimes(1);
  });

  it("加载已保存服务器并从侧栏完成连接初始化", async () => {
    const user = userEvent.setup();
    const sessions: ConfiguredServerSessionFactoryOptions[] = [];
    const sessionFactory: ConfiguredServerSessionFactory = (options) => {
      sessions.push(options);
      return {
        async start() {
          options.onStateChange({
            phase: "ready",
            connectionStage: null,
            initializeResponse: null,
            errorCode: null,
          });
          return {};
        },
        async close() {},
      };
    };
    renderApp(() => ({ servers: [localServer()], proxies: [] }), {
      sessionFactory,
    });

    const trigger = await screen.findByRole("button", {
      name: "选择服务器，未连接，打开服务器选择器",
    });
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "连接 本机开发" }));

    await waitFor(() => expect(sessions).toHaveLength(1));
    expect(sessions[0]?.request).toEqual({
      connectionId: "connection-1",
      serverId: SERVER_ID,
    });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("开始一个新任务"),
    );
    expect(
      screen.queryByRole("dialog", { name: "服务器" }),
    ).not.toBeInTheDocument();
  });

  it("创建凭据部分失败后保留敏感草稿并以新版本续接", async () => {
    const user = userEvent.setup();
    let authoritativeSnapshot: ConfigurationSnapshot = {
      servers: [],
      proxies: [],
    };
    const createServerProfile = vi.fn(async () => {
      const profile = remoteServer(1, false);
      authoritativeSnapshot = { servers: [profile], proxies: [] };
      return profile;
    });
    const updateServerProfile = vi.fn(async (request) => {
      expect(request).toMatchObject({
        serverId: SERVER_ID,
        expectedVersion: 1,
      });
      const profile = remoteServer(2, false);
      authoritativeSnapshot = { servers: [profile], proxies: [] };
      return profile;
    });
    const setServerCredential = vi
      .fn()
      .mockRejectedValueOnce(
        new ConfigurationCommandError("credentialStorageFailed"),
      )
      .mockImplementationOnce(async (request) => {
        expect(request).toMatchObject({
          serverId: SERVER_ID,
          expectedVersion: 2,
          credential: { type: "bearerToken", value: "retry-secret" },
        });
        const profile = remoteServer(3, true);
        authoritativeSnapshot = { servers: [profile], proxies: [] };
        return profile;
      });
    renderApp(() => authoritativeSnapshot, {
      mutationCommands: {
        createServerProfile,
        updateServerProfile,
        setServerCredential,
      },
    });

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "新建第一个服务器" }));
    await user.type(screen.getByLabelText(/^名称/u), "远程开发");
    await user.click(screen.getByRole("radio", { name: /远程 WebSocket/u }));
    await user.type(
      screen.getByLabelText(/^WebSocket URL/u),
      "wss://codex.example.test/app-server",
    );
    await user.selectOptions(screen.getByLabelText(/^认证方式/u), "bearer");
    await user.type(screen.getByLabelText(/^Bearer 令牌/u), "retry-secret");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(
      await screen.findByText(/服务器配置已保存，但新凭据未保存/u),
    ).toBeVisible();
    expect(screen.getByLabelText(/^Bearer 令牌/u)).toHaveValue("retry-secret");
    expect(createServerProfile).toHaveBeenCalledTimes(1);
    expect(setServerCredential).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "编辑服务器" }),
      ).not.toBeInTheDocument(),
    );
    expect(updateServerProfile).toHaveBeenCalledTimes(1);
    expect(setServerCredential).toHaveBeenCalledTimes(2);
  });

  it("编辑当前服务器配置部分保存后仍提示重连并保留编辑器", async () => {
    const user = userEvent.setup();
    let authoritativeSnapshot: ConfigurationSnapshot = {
      servers: [localServer()],
      proxies: [],
    };
    const sessions: ConfiguredServerSessionFactoryOptions[] = [];
    const sessionFactory: ConfiguredServerSessionFactory = (options) => {
      sessions.push(options);
      return {
        async start() {
          options.onStateChange({
            phase: "ready",
            connectionStage: null,
            initializeResponse: null,
            errorCode: null,
          });
          return {};
        },
        async close() {},
      };
    };
    const updateServerProfile = vi.fn(async () => {
      const profile = {
        ...localServer(),
        version: 2,
        updatedAtMs: 2,
      };
      authoritativeSnapshot = { servers: [profile], proxies: [] };
      return profile;
    });
    const setServerCredential = vi.fn(async () => {
      throw new ConfigurationCommandError("credentialStorageFailed");
    });
    renderApp(() => authoritativeSnapshot, {
      sessionFactory,
      mutationCommands: { setServerCredential, updateServerProfile },
    });

    await user.click(
      await screen.findByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "连接 本机开发" }));
    await waitFor(() => expect(sessions).toHaveLength(1));
    await user.click(
      await screen.findByRole("button", {
        name: "本机开发，已连接，打开服务器选择器",
      }),
    );
    await user.click(screen.getByRole("button", { name: "管理 本机开发" }));
    await user.click(screen.getByRole("menuitem", { name: "编辑服务器" }));
    await user.click(screen.getByRole("button", { name: "添加敏感环境变量" }));
    await user.type(screen.getByLabelText("敏感环境变量名称 1"), "API_TOKEN");
    await user.type(screen.getByLabelText("敏感环境变量值 1"), "retry-secret");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(
      await screen.findByText(/服务器配置已保存，但新凭据未保存/u),
    ).toBeVisible();
    expect(
      screen.getByRole("dialog", { name: "立即重连服务器？" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "稍后应用" }));

    expect(
      screen.queryByRole("dialog", { name: "立即重连服务器？" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "编辑服务器" })).toBeVisible();
    expect(screen.getByLabelText("敏感环境变量值 1")).toHaveValue(
      "retry-secret",
    );
    expect(updateServerProfile).toHaveBeenCalledTimes(1);
    expect(setServerCredential).toHaveBeenCalledTimes(1);
  });

  it.each([
    { choice: "立即重连", expectedSessionCount: 2 },
    { choice: "稍后应用", expectedSessionCount: 1 },
  ])(
    "编辑当前服务器保存后可选择$choice",
    async ({ choice, expectedSessionCount }) => {
      const user = userEvent.setup();
      let authoritativeSnapshot: ConfigurationSnapshot = {
        servers: [localServer()],
        proxies: [],
      };
      const sessions: ConfiguredServerSessionFactoryOptions[] = [];
      const sessionFactory: ConfiguredServerSessionFactory = (options) => {
        sessions.push(options);
        return {
          async start() {
            options.onStateChange({
              phase: "ready",
              connectionStage: null,
              initializeResponse: null,
              errorCode: null,
            });
            return {};
          },
          async close() {},
        };
      };
      const updateServerProfile = vi.fn(async () => {
        const profile = {
          ...localServer(),
          name: "本机更新",
          version: 2,
          updatedAtMs: 2,
        };
        authoritativeSnapshot = { servers: [profile], proxies: [] };
        return profile;
      });
      renderApp(() => authoritativeSnapshot, {
        sessionFactory,
        mutationCommands: { updateServerProfile },
      });

      await user.click(
        await screen.findByRole("button", {
          name: "选择服务器，未连接，打开服务器选择器",
        }),
      );
      await user.click(screen.getByRole("button", { name: "连接 本机开发" }));
      await waitFor(() => expect(sessions).toHaveLength(1));

      await user.click(
        await screen.findByRole("button", {
          name: "本机开发，已连接，打开服务器选择器",
        }),
      );
      await user.click(screen.getByRole("button", { name: "管理 本机开发" }));
      await user.click(screen.getByRole("menuitem", { name: "编辑服务器" }));
      await user.clear(screen.getByLabelText(/^名称/u));
      await user.type(screen.getByLabelText(/^名称/u), "本机更新");
      await user.click(screen.getByRole("button", { name: "保存" }));

      const reconnectDialog = await screen.findByRole("dialog", {
        name: "立即重连服务器？",
      });
      expect(reconnectDialog).toHaveTextContent("本机更新");
      await user.click(screen.getByRole("button", { name: choice }));

      await waitFor(() => expect(sessions).toHaveLength(expectedSessionCount));
      expect(updateServerProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          serverId: SERVER_ID,
          expectedVersion: 1,
          name: "本机更新",
        }),
      );
      expect(
        screen.queryByRole("dialog", { name: "立即重连服务器？" }),
      ).not.toBeInTheDocument();
    },
  );

  it("首次加载失败时锁定空态并可重试到权威列表", async () => {
    const user = userEvent.setup();
    let loadAttempt = 0;
    const { loader } = renderApp(() => {
      loadAttempt += 1;
      if (loadAttempt === 1) {
        throw new Error("private backend detail");
      }
      return { servers: [localServer()], proxies: [] };
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "无法加载服务器配置，请重试",
    );
    expect(screen.queryByText("还没有保存的服务器")).not.toBeInTheDocument();
    expect(
      screen.queryByText("private backend detail"),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "重试连接" }));
    await waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
    await user.click(
      screen.getByRole("button", {
        name: "选择服务器，未连接，打开服务器选择器",
      }),
    );
    expect(await screen.findByText("本机开发")).toBeVisible();
    expect(screen.getByRole("button", { name: "连接 本机开发" })).toBeEnabled();
  });
});

describe("collectHighRiskServerIds", () => {
  it("识别目标服务器自身的宽松证书策略", () => {
    const server = withRemoteConfiguration(remoteServer(1, false), {
      tlsCertificatePolicy: "allowInvalidCertificate",
    });

    expect(collectHighRiskServerIds([server], []).has(SERVER_ID)).toBe(true);
  });

  it("识别所选 HTTPS 代理的宽松证书策略", () => {
    const server = withRemoteConfiguration(remoteServer(1, false), {
      proxyId: PROXY_ID,
    });

    expect(
      collectHighRiskServerIds(
        [server],
        [httpProxy("allowInvalidCertificate")],
      ).has(SERVER_ID),
    ).toBe(true);
  });

  it("不把严格代理、未引用的高风险代理或本机服务器标为高风险", () => {
    const strictProxiedServer = withRemoteConfiguration(
      remoteServer(1, false),
      { proxyId: PROXY_ID },
    );
    const directServer = remoteServer(1, false);

    expect(
      collectHighRiskServerIds([strictProxiedServer], [httpProxy("strict")])
        .size,
    ).toBe(0);
    expect(
      collectHighRiskServerIds(
        [directServer],
        [httpProxy("allowInvalidCertificate")],
      ).size,
    ).toBe(0);
    expect(
      collectHighRiskServerIds(
        [localServer()],
        [httpProxy("allowInvalidCertificate")],
      ).size,
    ).toBe(0);
  });
});
