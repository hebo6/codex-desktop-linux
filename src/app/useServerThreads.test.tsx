import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type {
  ServerNotification,
  ThreadListResponse,
  ThreadReadResponse,
  ThreadResumeResponse,
  ThreadStartResponse,
  ThreadUnsubscribeResponse,
  ThreadArchiveResponse,
  ThreadUnarchiveResponse,
  ThreadDeleteResponse,
  ThreadSectionMoveResponse,
} from "../protocol/generated";
import { useServerThreads } from "./useServerThreads";
import type { ServerThreadsClient } from "./useServerThreads";
import type { ServerId } from "../configuration";
import { PINNED_THREAD_SECTION_ID } from "../appServer/threadClient";

const THREAD_ONE = {
  cliVersion: "1.0.0",
  createdAt: 100,
  cwd: "/workspace/one",
  ephemeral: false,
  id: "thread-1",
  modelProvider: "openai",
  preview: "第一个会话",
  projectId: null,
  sessionId: "session-1",
  source: "appServer",
  status: { type: "idle" },
  turns: [],
  updatedAt: 200,
} satisfies ThreadListResponse["data"][number];
const SERVER_ID = "11111111-1111-4111-8111-111111111111" as ServerId;
const SERVER_TWO_ID = "22222222-2222-4222-8222-222222222222" as ServerId;

const THREAD_TWO = {
  ...THREAD_ONE,
  id: "thread-2",
  preview: "第二个会话",
  sessionId: "session-2",
  updatedAt: 190,
} satisfies ThreadListResponse["data"][number];

const THREAD_THREE = {
  ...THREAD_ONE,
  id: "thread-3",
  preview: "第三个会话",
  sessionId: "session-3",
  updatedAt: 180,
} satisfies ThreadListResponse["data"][number];

const PINNED_THREAD_TWO = {
  ...THREAD_TWO,
  section: {
    id: PINNED_THREAD_SECTION_ID,
    name: "Pinned",
  },
  sectionEnteredAt: 210,
} satisfies ThreadListResponse["data"][number];

const TURN_ZERO = {
  id: "turn-0",
  items: [],
  itemsView: "full",
  status: "completed",
} satisfies ThreadResumeResponse["thread"]["turns"][number];

const TURN_ONE = {
  ...TURN_ZERO,
  id: "turn-1",
} satisfies ThreadResumeResponse["thread"]["turns"][number];

const TURN_TWO = {
  ...TURN_ZERO,
  id: "turn-2",
} satisfies ThreadResumeResponse["thread"]["turns"][number];

class FakeThreadClient implements ServerThreadsClient {
  readonly notificationHandlers = new Set<
    (notification: ServerNotification) => void
  >();
  readonly listCalls: unknown[] = [];
  readonly pinnedListCalls: Array<string | null | undefined> = [];
  readonly pinCalls: Array<{
    readonly beforeThreadId: string | null | undefined;
    readonly pinned: boolean;
    readonly threadId: string;
  }> = [];
  readonly readCalls: string[] = [];
  readonly resumeCalls: string[] = [];
  readonly listResults: Array<Promise<ThreadListResponse>> = [];
  readonly pinnedListResults: Array<Promise<ThreadListResponse>> = [];
  readonly pinResults: Array<Promise<ThreadSectionMoveResponse>> = [];
  readonly readResults: Array<Promise<ThreadReadResponse>> = [];
  readonly resumeResults: Array<Promise<ThreadResumeResponse>> = [];
  readonly unsubscribeCalls: string[] = [];
  readonly archiveCalls: string[] = [];
  readonly unarchiveCalls: string[] = [];
  readonly deleteCalls: string[] = [];
  readonly archiveResults: Array<Promise<ThreadArchiveResponse>> = [];
  readonly unarchiveResults: Array<Promise<ThreadUnarchiveResponse>> = [];
  readonly deleteResults: Array<Promise<ThreadDeleteResponse>> = [];

  subscribeNotifications(handler: (notification: ServerNotification) => void) {
    this.notificationHandlers.add(handler);
    return () => this.notificationHandlers.delete(handler);
  }

  emit(notification: ServerNotification) {
    for (const handler of this.notificationHandlers) handler(notification);
  }

  listRecentThreads(options: unknown = {}) {
    this.listCalls.push(options);
    return { result: nextResult(this.listResults) };
  }

  listPinnedThreads(cursor?: string | null) {
    this.pinnedListCalls.push(cursor);
    return {
      result: this.pinnedListResults.shift() ?? Promise.resolve({ data: [] }),
    };
  }

  readThread(threadId: string) {
    this.readCalls.push(threadId);
    return { result: nextResult(this.readResults) };
  }

  resumeThread(threadId: string) {
    this.resumeCalls.push(threadId);
    return { result: nextResult(this.resumeResults) };
  }

  listThreadTurns(_threadId: string, _cursor: string): never {
    throw new Error("此测试客户端不加载回合分页");
  }

  listThreadItems(
    _threadId: string,
    _turnId: string,
    _cursor?: string | null,
  ): never {
    throw new Error("此测试客户端不加载项目分页");
  }

  unsubscribeThread(threadId: string) {
    this.unsubscribeCalls.push(threadId);
    return {
      result: Promise.resolve({ status: "unsubscribed" } satisfies ThreadUnsubscribeResponse),
    };
  }

  archiveThread(threadId: string) {
    this.archiveCalls.push(threadId);
    return { result: nextResult(this.archiveResults) };
  }

  unarchiveThread(threadId: string) {
    this.unarchiveCalls.push(threadId);
    return { result: nextResult(this.unarchiveResults) };
  }

  deleteThread(threadId: string) {
    this.deleteCalls.push(threadId);
    return { result: nextResult(this.deleteResults) };
  }

  setThreadPinned(
    threadId: string,
    pinned: boolean,
    beforeThreadId?: string | null,
  ) {
    this.pinCalls.push({ beforeThreadId, pinned, threadId });
    return { result: nextResult(this.pinResults) };
  }
}

function nextResult<T>(queue: Array<Promise<T>>): Promise<T> {
  const result = queue.shift();
  if (result === undefined) {
    throw new Error("missing fake result");
  }
  return result;
}

function resumeResponse(
  turns: ThreadResumeResponse["thread"]["turns"],
): ThreadResumeResponse {
  return {
    approvalPolicy: "on-request",
    approvalsReviewer: "user",
    cwd: THREAD_ONE.cwd,
    model: "gpt-5",
    modelProvider: "openai",
    reasoningEffort: "medium",
    sandbox: { type: "readOnly" },
    thread: { ...THREAD_ONE, turns },
  };
}

function startResponse(thread: ThreadListResponse["data"][number]): ThreadStartResponse {
  return {
    approvalPolicy: "on-request",
    approvalsReviewer: "user",
    cwd: thread.cwd,
    model: "gpt-5",
    modelProvider: "openai",
    reasoningEffort: "medium",
    sandbox: { type: "readOnly" },
    thread,
  };
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly reject: (reason: unknown) => void;
  readonly resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, reject, resolve };
}

describe("useServerThreads", () => {
  it("连接就绪后并行加载最近会话并恢复窗口会话", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE, THREAD_TWO], nextCursor: "next" }),
    );
    client.resumeResults.push(
      Promise.resolve(resumeResponse([TURN_ONE, TURN_TWO])),
    );
    const { result } = renderHook(() =>
      useServerThreads(client, THREAD_ONE.id),
    );

    expect(result.current.threadListPhase).toBe("loading");
    expect(result.current.threadRestorePhase).toBe("loading");
    await waitFor(() => {
      expect(result.current.threadListPhase).toBe("ready");
      expect(result.current.threadRestorePhase).toBe("ready");
    });

    expect(client.listCalls).toEqual([{}]);
    expect(client.resumeCalls).toEqual([THREAD_ONE.id]);
    expect(result.current.resumedThreadId).toBe(THREAD_ONE.id);
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);
    expect(result.current.restoredThread?.turns.map(({ id }) => id)).toEqual([
      TURN_ONE.id,
      TURN_TWO.id,
    ]);
    expect(result.current.restoredThread?.modelSettings).toEqual({
      effort: "medium",
      model: "gpt-5",
      serviceTier: null,
    });
  });

  it("使用线程设置通知更新当前会话的模型和思考程度", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(Promise.resolve({ data: [THREAD_ONE] }));
    client.resumeResults.push(Promise.resolve(resumeResponse([])));
    const { result } = renderHook(() => useServerThreads(client, THREAD_ONE.id));
    await waitFor(() => expect(result.current.threadRestorePhase).toBe("ready"));

    act(() => {
      client.emit({
        method: "thread/settings/updated",
        params: {
          threadId: THREAD_ONE.id,
          threadSettings: {
            approvalPolicy: "on-request",
            approvalsReviewer: "user",
            collaborationMode: {
              mode: "default",
              settings: {
                model: "gpt-5-pro",
                reasoning_effort: "high",
              },
            },
            cwd: THREAD_ONE.cwd,
            effort: "high",
            model: "gpt-5-pro",
            modelProvider: "openai",
            sandboxPolicy: { type: "readOnly" },
            serviceTier: "priority",
          },
        },
      });
    });

    expect(result.current.restoredThread?.modelSettings).toEqual({
      effort: "high",
      model: "gpt-5-pro",
      serviceTier: "priority",
    });
  });

  it("最近会话页不含当前会话时仍将其加入列表", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE], nextCursor: "next" }),
    );
    client.resumeResults.push(
      Promise.resolve({
        ...resumeResponse([]),
        thread: { ...THREAD_THREE, turns: [] },
      }),
    );
    const { result } = renderHook(() =>
      useServerThreads(client, THREAD_THREE.id),
    );

    await waitFor(() =>
      expect(result.current.restoredThread?.metadata.id).toBe(THREAD_THREE.id),
    );

    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_THREE.id,
    ]);
  });

  it("新建线程直接采用 thread/start 响应而不重新恢复", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE, THREAD_TWO], nextCursor: "next" }),
    );
    const startedThread = {
      ...THREAD_THREE,
      updatedAt: 300,
    };
    const { result, rerender } = renderHook(
      ({ threadId }) => useServerThreads(client, threadId),
      { initialProps: { threadId: null as string | null } },
    );
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    act(() => {
      result.current.prepareStartedThread(startResponse(startedThread));
    });
    rerender({ threadId: startedThread.id });

    await waitFor(() =>
      expect(result.current.restoredThread?.metadata.id).toBe(startedThread.id),
    );
    expect(client.listCalls).toEqual([{}]);
    expect(client.resumeCalls).toEqual([]);
    expect(result.current.resumedThreadId).toBeNull();
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      startedThread.id,
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);
    expect(result.current.restoredThread).toMatchObject({
      metadata: startedThread,
      modelSettings: { effort: "medium", model: "gpt-5", serviceTier: null },
      turns: [],
    });
  });

  it("首条用户消息填充新线程预览且后续消息不覆盖", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(Promise.resolve({ data: [THREAD_ONE] }));
    const startedThread = {
      ...THREAD_THREE,
      preview: "",
      updatedAt: 300,
    };
    const { result, rerender } = renderHook(
      ({ threadId }) => useServerThreads(client, threadId),
      { initialProps: { threadId: null as string | null } },
    );
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    act(() => {
      result.current.prepareStartedThread(startResponse(startedThread));
    });
    rerender({ threadId: startedThread.id });
    await waitFor(() =>
      expect(result.current.restoredThread?.metadata.id).toBe(startedThread.id),
    );

    act(() => {
      client.emit({
        method: "item/started",
        params: {
          item: {
            content: [
              { name: "review", path: "/skills/review", type: "skill" },
              { text: "检查会话标题\n并给出建议", type: "text" },
              { path: "/tmp/reference.png", type: "localImage" },
              { type: "audio", url: "data:audio/wav;base64,AAAA" },
              { path: "/tmp/recording.ogg", type: "localAudio" },
            ],
            id: "user-message-1",
            type: "userMessage",
          },
          startedAtMs: 1,
          threadId: startedThread.id,
          turnId: "turn-1",
        },
      });
    });

    const preview = "$review\n检查会话标题\n并给出建议\n[图片 reference.png]\n[音频]\n[音频 recording.ogg]";
    expect(result.current.threads[0]?.preview).toBe(preview);
    expect(result.current.restoredThread?.metadata.preview).toBe(preview);

    act(() => {
      client.emit({
        method: "item/started",
        params: {
          item: {
            content: [{ text: "后续问题", type: "text" }],
            id: "user-message-2",
            type: "userMessage",
          },
          startedAtMs: 2,
          threadId: startedThread.id,
          turnId: "turn-2",
        },
      });
    });

    expect(result.current.threads[0]?.preview).toBe(preview);
    expect(result.current.restoredThread?.metadata.preview).toBe(preview);
  });

  it("窗口状态更新失败后撤销新建线程交接", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE], nextCursor: null }),
    );
    client.resumeResults.push(
      Promise.resolve({
        ...resumeResponse([TURN_ONE]),
        thread: { ...THREAD_THREE, turns: [TURN_ONE] },
      }),
    );
    const { result, rerender } = renderHook(
      ({ threadId }) => useServerThreads(client, threadId),
      { initialProps: { threadId: null as string | null } },
    );
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    let cancelPreparation: (() => void) | undefined;
    act(() => {
      cancelPreparation = result.current.prepareStartedThread(
        startResponse(THREAD_THREE),
      );
    });
    cancelPreparation?.();
    rerender({ threadId: THREAD_THREE.id });

    await waitFor(() =>
      expect(result.current.restoredThread?.metadata.id).toBe(THREAD_THREE.id),
    );
    expect(client.listCalls).toEqual([{}]);
    expect(client.resumeCalls).toEqual([THREAD_THREE.id]);
    expect(result.current.restoredThread?.turns).toEqual([TURN_ONE]);
  });

  it("按游标追加会话且保持恢复时取得的完整 turn", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE, THREAD_TWO], nextCursor: "next" }),
      Promise.resolve({
        data: [THREAD_TWO, THREAD_THREE, THREAD_THREE],
        nextCursor: null,
      }),
    );
    client.resumeResults.push(
      Promise.resolve(resumeResponse([TURN_ONE, TURN_TWO])),
    );
    const { result } = renderHook(() =>
      useServerThreads(client, THREAD_ONE.id),
    );
    await waitFor(() => {
      expect(result.current.threadListPhase).toBe("ready");
      expect(result.current.threadRestorePhase).toBe("ready");
    });

    await act(async () => result.current.loadMoreThreads());

    expect(client.listCalls).toEqual([{}, { cursor: "next" }]);
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
      THREAD_THREE.id,
    ]);
    expect(result.current.restoredThread?.turns.map(({ id }) => id)).toEqual([
      TURN_ONE.id,
      TURN_TWO.id,
    ]);
  });

  it("独立分页加载置顶会话", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(Promise.resolve({ data: [THREAD_ONE] }));
    client.pinnedListResults.push(
      Promise.resolve({ data: [PINNED_THREAD_TWO], nextCursor: "more-pinned" }),
      Promise.resolve({ data: [THREAD_THREE] }),
    );
    const { result } = renderHook(() => useServerThreads(client, null));

    await waitFor(() => expect(result.current.pinningAvailable).toBe(true));
    expect(result.current.pinnedThreads.map(({ id }) => id)).toEqual([
      THREAD_TWO.id,
    ]);
    expect(result.current.nextPinnedThreadCursor).toBe("more-pinned");

    await act(async () => result.current.loadMorePinnedThreads());

    expect(client.pinnedListCalls).toEqual([undefined, "more-pinned"]);
    expect(result.current.pinnedThreads.map(({ id }) => id)).toEqual([
      THREAD_TWO.id,
      THREAD_THREE.id,
    ]);
    expect(result.current.nextPinnedThreadCursor).toBeNull();
  });

  it("通过服务端 Section 置顶和取消置顶会话", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE, PINNED_THREAD_TWO] }),
    );
    client.pinnedListResults.push(
      Promise.resolve({ data: [PINNED_THREAD_TWO] }),
    );
    const pinnedThreadOne = {
      ...THREAD_ONE,
      section: {
        id: PINNED_THREAD_SECTION_ID,
        name: "Pinned",
      },
      sectionEnteredAt: 220,
    } satisfies ThreadListResponse["data"][number];
    client.pinResults.push(Promise.resolve({}), Promise.resolve({}));
    client.readResults.push(
      Promise.resolve({ thread: pinnedThreadOne }),
      Promise.resolve({
        thread: {
          ...pinnedThreadOne,
          section: null,
          sectionEnteredAt: null,
        },
      }),
    );
    const { result } = renderHook(() => useServerThreads(client, null));
    await waitFor(() => expect(result.current.pinningAvailable).toBe(true));

    await act(async () => result.current.setThreadPinned(THREAD_ONE.id, true));
    expect(client.pinCalls[0]).toEqual({
      beforeThreadId: THREAD_TWO.id,
      pinned: true,
      threadId: THREAD_ONE.id,
    });
    expect(result.current.pinnedThreads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);

    await act(async () => result.current.setThreadPinned(THREAD_ONE.id, false));
    expect(client.pinCalls[1]).toEqual({
      beforeThreadId: null,
      pinned: false,
      threadId: THREAD_ONE.id,
    });
    expect(result.current.pinnedThreads.map(({ id }) => id)).toEqual([
      THREAD_TWO.id,
    ]);
  });

  it("按项目独立加载指定数量的会话", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE, THREAD_TWO], nextCursor: "next" }),
      Promise.resolve({ data: [THREAD_ONE, THREAD_TWO, THREAD_THREE] }),
    );
    const { result } = renderHook(() => useServerThreads(client, null));
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    let page;
    await act(async () => {
      page = await result.current.loadProjectThreads("/workspace/one", 5);
    });

    expect(client.listCalls).toEqual([
      {},
      { cwd: "/workspace/one", limit: 5 },
    ]);
    expect(page).toEqual({ hasMore: false });
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
      THREAD_THREE.id,
    ]);
  });

  it("手动刷新最近会话并保留已加载的旧记录", async () => {
    const client = new FakeThreadClient();
    const refreshResult = deferred<ThreadListResponse>();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE, THREAD_TWO], nextCursor: "next" }),
      refreshResult.promise,
    );
    const { result } = renderHook(() => useServerThreads(client, null));
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    let refresh: Promise<void> | undefined;
    act(() => {
      refresh = result.current.refreshThreads();
    });
    expect(result.current.refreshingThreads).toBe(true);
    expect(client.listCalls).toEqual([{}, {}]);

    refreshResult.resolve({ data: [THREAD_THREE], nextCursor: "new-next" });
    await act(async () => refresh);

    expect(result.current.refreshingThreads).toBe(false);
    expect(result.current.nextThreadCursor).toBe("new-next");
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_THREE.id,
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);
  });

  it("切换连接后忽略旧连接的迟到结果", async () => {
    const firstList = deferred<ThreadListResponse>();
    const first = new FakeThreadClient();
    first.listResults.push(firstList.promise);
    const second = new FakeThreadClient();
    second.listResults.push(Promise.resolve({ data: [THREAD_TWO] }));
    const { result, rerender } = renderHook(
      ({ client }) => useServerThreads(client, null),
      { initialProps: { client: first as ServerThreadsClient } },
    );

    rerender({ client: second });
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_TWO.id,
    ]);

    firstList.resolve({ data: [THREAD_ONE] });
    await act(async () => firstList.promise);
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_TWO.id,
    ]);
  });

  it("切换当前会话时保留最近列表并取消旧逻辑订阅", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE, THREAD_TWO] }),
    );
    const secondResume = deferred<ThreadResumeResponse>();
    client.resumeResults.push(
      Promise.resolve(resumeResponse([])),
      secondResume.promise,
    );
    const { result, rerender } = renderHook(
      ({ threadId }) => useServerThreads(client, threadId),
      { initialProps: { threadId: THREAD_ONE.id } },
    );
    await waitFor(() => {
      expect(result.current.threadListPhase).toBe("ready");
      expect(result.current.threadRestorePhase).toBe("ready");
    });

    rerender({ threadId: THREAD_TWO.id });

    expect(result.current.threadListPhase).toBe("ready");
    expect(result.current.threadRestorePhase).toBe("loading");
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);
    expect(result.current.restoredThread).toBeNull();
    expect(client.listCalls).toEqual([{}]);
    expect(client.unsubscribeCalls).toEqual([THREAD_ONE.id]);

    secondResume.resolve({
      ...resumeResponse([]),
      thread: { ...THREAD_TWO, turns: [] },
    });
    await waitFor(() =>
      expect(result.current.threadRestorePhase).toBe("ready"),
    );
    expect(result.current.restoredThread?.metadata.id).toBe(THREAD_TWO.id);
  });

  it("同步其他窗口的会话名称、状态、归档、恢复和删除事实", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_ONE, THREAD_TWO] }),
    );
    client.resumeResults.push(Promise.resolve(resumeResponse([])));
    client.readResults.push(
      Promise.resolve({ thread: { ...THREAD_THREE, name: "外部恢复" } }),
    );
    const { result } = renderHook(() =>
      useServerThreads(client, THREAD_ONE.id),
    );
    await waitFor(() => {
      expect(result.current.threadListPhase).toBe("ready");
      expect(result.current.threadRestorePhase).toBe("ready");
    });

    act(() => {
      client.emit({
        method: "thread/name/updated",
        params: { threadId: THREAD_ONE.id, threadName: "外部改名" },
      });
      client.emit({
        method: "thread/status/changed",
        params: {
          status: { activeFlags: ["waitingOnApproval"], type: "active" },
          threadId: THREAD_ONE.id,
        },
      });
      client.emit({
        method: "thread/unarchived",
        params: { threadId: THREAD_THREE.id },
      });
    });

    expect(result.current.threads[0]?.name).toBe("外部改名");
    expect(result.current.restoredThread?.metadata.name).toBe("外部改名");
    expect(result.current.restoredThread?.metadata.status).toEqual({
      activeFlags: ["waitingOnApproval"],
      type: "active",
    });
    await waitFor(() =>
      expect(result.current.threads.some(({ id }) => id === THREAD_THREE.id)).toBe(
        true,
      ),
    );
    expect(client.readCalls).toEqual([THREAD_THREE.id]);

    act(() => {
      client.emit({
        method: "thread/archived",
        params: { threadId: THREAD_TWO.id },
      });
    });
    expect(result.current.removingThreadIds).toContain(THREAD_TWO.id);
    await waitFor(() =>
      expect(result.current.threads.some(({ id }) => id === THREAD_TWO.id)).toBe(
        false,
      ),
    );

    act(() => {
      client.emit({
        method: "thread/deleted",
        params: { threadId: THREAD_ONE.id },
      });
    });
    expect(result.current.currentThreadDeleted).toBe(true);
    expect(result.current.restoredThread).toBeNull();
    await waitFor(() =>
      expect(result.current.threads.some(({ id }) => id === THREAD_ONE.id)).toBe(
        false,
      ),
    );
  });

  it("初始恢复期间也不会重新显示已被其他窗口删除的当前会话", async () => {
    const client = new FakeThreadClient();
    const listResult = deferred<ThreadListResponse>();
    const resumeResult = deferred<ThreadResumeResponse>();
    client.listResults.push(listResult.promise);
    client.resumeResults.push(resumeResult.promise);
    const { result } = renderHook(() =>
      useServerThreads(client, THREAD_ONE.id),
    );

    act(() => {
      client.emit({
        method: "thread/deleted",
        params: { threadId: THREAD_ONE.id },
      });
      listResult.resolve({ data: [THREAD_ONE, THREAD_TWO] });
      resumeResult.resolve(resumeResponse([]));
    });

    await waitFor(() => {
      expect(result.current.threadListPhase).toBe("ready");
      expect(result.current.threadRestorePhase).toBe("ready");
    });
    expect(result.current.currentThreadDeleted).toBe(true);
    expect(result.current.restoredThread).toBeNull();
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_TWO.id,
    ]);
  });

  it("归档、撤销和删除成功后按服务端结果更新列表", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(Promise.resolve({ data: [THREAD_ONE, THREAD_TWO] }));
    client.archiveResults.push(Promise.resolve({}));
    client.unarchiveResults.push(Promise.resolve({ thread: THREAD_ONE }));
    client.deleteResults.push(Promise.resolve({}));
    const { result } = renderHook(() => useServerThreads(client, null));
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    let archiveResult: Promise<boolean> | undefined;
    act(() => {
      archiveResult = result.current.archiveThread(THREAD_ONE.id);
    });
    await waitFor(() =>
      expect(result.current.removingThreadIds).toEqual([THREAD_ONE.id]),
    );
    await act(async () => expect(await archiveResult).toBe(true));
    expect(result.current.threads.map(({ id }) => id)).toEqual([THREAD_TWO.id]);
    expect(result.current.removingThreadIds).toEqual([]);
    expect(result.current.archiveNotices.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
    ]);

    await act(async () => {
      expect(await result.current.unarchiveThread(THREAD_ONE.id)).toBe(true);
    });
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);

    await act(async () => {
      expect(await result.current.deleteThread(THREAD_TWO.id)).toBe(true);
    });
    expect(result.current.threads.map(({ id }) => id)).toEqual([THREAD_ONE.id]);
    expect(client.archiveCalls).toEqual([THREAD_ONE.id]);
    expect(client.unarchiveCalls).toEqual([THREAD_ONE.id]);
    expect(client.deleteCalls).toEqual([THREAD_TWO.id]);
  });

  it("独立保留多次归档提示并允许分别关闭", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(Promise.resolve({ data: [THREAD_ONE, THREAD_TWO] }));
    client.archiveResults.push(Promise.resolve({}), Promise.resolve({}));
    const { result } = renderHook(() => useServerThreads(client, null));
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    await act(async () => {
      expect(await result.current.archiveThread(THREAD_ONE.id)).toBe(true);
    });
    await act(async () => {
      expect(await result.current.archiveThread(THREAD_TWO.id)).toBe(true);
    });
    expect(result.current.archiveNotices.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);

    act(() => result.current.dismissArchiveNotice(THREAD_ONE.id));
    expect(result.current.archiveNotices.map(({ id }) => id)).toEqual([
      THREAD_TWO.id,
    ]);
  });

  it("按需分页加载已归档会话并恢复单条会话", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.resolve({ data: [THREAD_TWO] }),
      Promise.resolve({ data: [THREAD_ONE], nextCursor: "archived-next" }),
      Promise.resolve({ data: [THREAD_THREE] }),
    );
    client.unarchiveResults.push(Promise.resolve({ thread: THREAD_ONE }));
    const { result } = renderHook(() => useServerThreads(client, null));
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    await act(async () => result.current.loadArchivedThreads());
    expect(client.listCalls).toEqual([{}, { archived: true }]);
    expect(result.current.archivedThreadListPhase).toBe("ready");
    expect(result.current.archivedThreads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
    ]);

    await act(async () => result.current.loadMoreArchivedThreads());
    expect(client.listCalls.at(-1)).toEqual({
      archived: true,
      cursor: "archived-next",
    });
    expect(result.current.archivedThreads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_THREE.id,
    ]);

    await act(async () => {
      expect(await result.current.unarchiveThread(THREAD_ONE.id)).toBe(true);
    });
    expect(result.current.archivedThreads.map(({ id }) => id)).toEqual([
      THREAD_THREE.id,
    ]);
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);
  });

  it("会话操作失败时保留原位置并显示稳定错误", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(Promise.resolve({ data: [THREAD_ONE, THREAD_TWO] }));
    const { result } = renderHook(() => useServerThreads(client, null));
    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));

    await act(async () => {
      client.archiveResults.push(Promise.reject(new Error("secret path")));
      expect(await result.current.archiveThread(THREAD_ONE.id)).toBe(false);
    });

    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);
    expect(result.current.threadListError).toBe("无法归档会话");
    expect(JSON.stringify(result.current)).not.toContain("secret");
  });

  it("加载错误只暴露稳定摘要", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(
      Promise.reject(new Error("secret remote rollout path")),
    );
    const { result } = renderHook(() => useServerThreads(client, null));

    await waitFor(() => expect(result.current.threadListPhase).toBe("error"));
    expect(result.current.threadListError).toBe("无法加载最近会话");
    expect(JSON.stringify(result.current)).not.toContain("secret");
  });

  it("断线时保留当前进程已加载内容并保持只读", async () => {
    const client = new FakeThreadClient();
    client.listResults.push(Promise.resolve({ data: [THREAD_ONE] }));
    client.resumeResults.push(Promise.resolve(resumeResponse([TURN_ONE])));
    const { result, rerender } = renderHook(
      ({ activeClient }) => useServerThreads(activeClient, THREAD_ONE.id, SERVER_ID),
      { initialProps: { activeClient: client as ServerThreadsClient | null } },
    );

    await waitFor(() => {
      expect(result.current.threadListPhase).toBe("ready");
      expect(result.current.threadRestorePhase).toBe("ready");
    });
    const syncedAt = result.current.lastSyncedAt;
    rerender({ activeClient: null });

    expect(result.current.offline).toBe(true);
    expect(result.current.lastSyncedAt).toBe(syncedAt);
    expect(result.current.restoredThread?.turns[0]?.id).toBe(TURN_ONE.id);
    await expect(result.current.archiveThread(THREAD_ONE.id)).resolves.toBe(false);
  });

  it("冷启动断线时不恢复持久化会话内容", () => {
    const { result } = renderHook(() =>
      useServerThreads(null, THREAD_ONE.id, SERVER_ID),
    );

    expect(result.current.threadListPhase).toBe("idle");
    expect(result.current.threadRestorePhase).toBe("idle");
    expect(result.current.offline).toBe(false);
    expect(result.current.restoredThread).toBeNull();
  });

  it("重连时保留只读内容并以服务端结果对账", async () => {
    const first = new FakeThreadClient();
    first.listResults.push(Promise.resolve({ data: [THREAD_ONE] }));
    first.resumeResults.push(Promise.resolve(resumeResponse([TURN_ONE])));
    const second = new FakeThreadClient();
    const listResult = deferred<ThreadListResponse>();
    const resumeResult = deferred<ThreadResumeResponse>();
    second.listResults.push(listResult.promise);
    second.resumeResults.push(resumeResult.promise);
    const { result, rerender } = renderHook(
      ({ activeClient, activeServerId }) =>
        useServerThreads(activeClient, THREAD_ONE.id, activeServerId),
      {
        initialProps: {
          activeClient: first as ServerThreadsClient | null,
          activeServerId: SERVER_ID,
        },
      },
    );
    await waitFor(() => {
      expect(result.current.threadListPhase).toBe("ready");
      expect(result.current.threadRestorePhase).toBe("ready");
    });

    rerender({ activeClient: null, activeServerId: SERVER_ID });
    rerender({ activeClient: second, activeServerId: SERVER_ID });
    expect(result.current.threadListPhase).toBe("loading");
    expect(result.current.threadRestorePhase).toBe("loading");
    expect(result.current.offline).toBe(true);
    expect(result.current.restoredThread?.turns[0]?.id).toBe(TURN_ONE.id);

    listResult.resolve({ data: [THREAD_TWO] });
    resumeResult.resolve({
      ...resumeResponse([TURN_TWO]),
      thread: { ...THREAD_ONE, turns: [TURN_TWO], updatedAt: 300 },
    });
    await waitFor(() => expect(result.current.offline).toBe(false));
    expect(result.current.restoredThread?.turns[0]?.id).toBe(TURN_TWO.id);

    rerender({ activeClient: null, activeServerId: SERVER_TWO_ID });
    expect(result.current.threadListPhase).toBe("idle");
    expect(result.current.threadRestorePhase).toBe("idle");
    expect(result.current.restoredThread).toBeNull();
  });

  it("重连列表对账失败时保留列表并采用已恢复正文", async () => {
    const first = new FakeThreadClient();
    first.listResults.push(Promise.resolve({ data: [THREAD_ONE] }));
    first.resumeResults.push(Promise.resolve(resumeResponse([TURN_ONE])));
    const second = new FakeThreadClient();
    const listResult = deferred<ThreadListResponse>();
    second.listResults.push(listResult.promise);
    second.resumeResults.push(Promise.resolve(resumeResponse([TURN_TWO])));
    const { result, rerender } = renderHook(
      ({ activeClient }) => useServerThreads(activeClient, THREAD_ONE.id, SERVER_ID),
      { initialProps: { activeClient: first as ServerThreadsClient | null } },
    );
    await waitFor(() => {
      expect(result.current.threadListPhase).toBe("ready");
      expect(result.current.threadRestorePhase).toBe("ready");
    });

    rerender({ activeClient: null });
    rerender({ activeClient: second });
    listResult.reject(new Error("unavailable"));

    await waitFor(() =>
      expect(result.current.threadListError).toBe("无法加载最近会话"),
    );
    expect(result.current.threadListPhase).toBe("ready");
    expect(result.current.offline).toBe(true);
    expect(result.current.restoredThread?.turns[0]?.id).toBe(TURN_TWO.id);
  });

  it("对单页返回的重复会话 ID 去重并按 recencyAt 优先排序", async () => {
    const client = new FakeThreadClient();
    const olderUpdatedButMoreRecent = {
      ...THREAD_THREE,
      recencyAt: 250,
      updatedAt: 150,
    } satisfies ThreadListResponse["data"][number];
    client.listResults.push(
      Promise.resolve({
        data: [THREAD_ONE, THREAD_TWO, THREAD_ONE],
        nextCursor: null,
      }),
    );
    client.pinnedListResults.push(
      Promise.resolve({
        data: [PINNED_THREAD_TWO, PINNED_THREAD_TWO],
        nextCursor: null,
      }),
    );
    const { result } = renderHook(() => useServerThreads(client, null));

    await waitFor(() => expect(result.current.threadListPhase).toBe("ready"));
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);
    expect(result.current.pinnedThreads.map(({ id }) => id)).toEqual([
      PINNED_THREAD_TWO.id,
    ]);

    act(() => {
      client.emit({
        method: "thread/started",
        params: { thread: olderUpdatedButMoreRecent },
      });
    });
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      olderUpdatedButMoreRecent.id,
      THREAD_ONE.id,
      THREAD_TWO.id,
    ]);

    client.listResults.push(
      Promise.resolve({
        data: [THREAD_TWO, THREAD_TWO, THREAD_ONE],
        nextCursor: null,
      }),
    );
    client.pinnedListResults.push(
      Promise.resolve({
        data: [PINNED_THREAD_TWO, PINNED_THREAD_TWO],
        nextCursor: null,
      }),
    );
    await act(async () => {
      await result.current.refreshThreads();
    });
    expect(result.current.threads.map(({ id }) => id)).toEqual([
      THREAD_ONE.id,
      olderUpdatedButMoreRecent.id,
      THREAD_TWO.id,
    ]);
    expect(result.current.pinnedThreads.map(({ id }) => id)).toEqual([
      PINNED_THREAD_TWO.id,
    ]);

    client.listResults.push(
      Promise.resolve({
        data: [THREAD_THREE, THREAD_THREE],
        nextCursor: null,
      }),
    );
    await act(async () => {
      await result.current.loadArchivedThreads();
    });
    expect(result.current.archivedThreads.map(({ id }) => id)).toEqual([
      THREAD_THREE.id,
    ]);
  });
});
