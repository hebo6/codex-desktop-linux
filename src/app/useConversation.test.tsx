import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type {
  ConversationClient,
  QueueTurnOptions,
  StartTurnOptions,
} from "../appServer";
import type {
  ServerNotification,
  ThreadQueueAddResponse,
  ThreadStartParams,
  ThreadStartResponse,
  ThreadShellCommandResponse,
  ThreadSettingsUpdateResponse,
  TurnInterruptResponse,
  TurnStartResponse,
  TurnSteerResponse,
  ReviewStartResponse,
} from "../protocol/generated";
import type { RequestHandle } from "../protocol/rpc";
import { reduceConversationNotification, useConversation } from "./useConversation";
import type { ConversationState } from "./useConversation";
import type { RestoredThread, ThreadTurn } from "./useServerThreads";

const RUNNING_TURN = {
  id: "turn-1",
  items: [{ id: "agent-1", type: "agentMessage", text: "开" }],
  itemsView: "full",
  status: "inProgress",
} satisfies ThreadTurn;

class FakeConversationClient implements ConversationClient {
  readonly startThreadCalls: ThreadStartParams[] = [];
  readonly shellCommandCalls: Array<{ threadId: string; command: string }> = [];
  readonly startTurnCalls: Array<{ threadId: string; options: StartTurnOptions }> = [];
  readonly queueTurnCalls: Array<{ threadId: string; options: QueueTurnOptions }> = [];
  readonly steerCalls: Array<{
    threadId: string;
    turnId: string;
    options: StartTurnOptions;
  }> = [];
  readonly interruptCalls: Array<{ threadId: string; turnId: string }> = [];
  readonly serviceTierCalls: Array<{ threadId: string; serviceTier: string }> = [];
  threadStartResponse!: ThreadStartResponse;
  turnStartResponse!: TurnStartResponse;
  notificationHandler: ((notification: ServerNotification) => void) | null = null;

  startThread(params: ThreadStartParams = {}) {
    this.startThreadCalls.push(params);
    return handle(Promise.resolve(this.threadStartResponse));
  }

  startTurn(threadId: string, options: StartTurnOptions) {
    this.startTurnCalls.push({ threadId, options });
    return handle(Promise.resolve(this.turnStartResponse));
  }

  queueTurn(threadId: string, options: QueueTurnOptions) {
    this.queueTurnCalls.push({ threadId, options });
    return handle(Promise.resolve({
      queuedSubmission: {
        id: "queued-1",
        clientUserMessageId: options.clientUserMessageId,
        input: options.input,
      },
    } satisfies ThreadQueueAddResponse));
  }

  deleteQueuedSubmission() {
    return handle(Promise.resolve({ deleted: true }));
  }

  runShellCommand(threadId: string, command: string) {
    this.shellCommandCalls.push({ threadId, command });
    return handle(Promise.resolve({} satisfies ThreadShellCommandResponse));
  }

  setServiceTier(threadId: string, serviceTier: string) {
    this.serviceTierCalls.push({ threadId, serviceTier });
    return handle(Promise.resolve({} satisfies ThreadSettingsUpdateResponse));
  }

  steerTurn(threadId: string, turnId: string, options: StartTurnOptions) {
    this.steerCalls.push({ threadId, turnId, options });
    return handle(Promise.resolve({ turnId } satisfies TurnSteerResponse));
  }

  interruptTurn(threadId: string, turnId: string) {
    this.interruptCalls.push({ threadId, turnId });
    return handle(Promise.resolve({} satisfies TurnInterruptResponse));
  }

  compactThread() {
    return handle(Promise.resolve({}));
  }

  reviewUncommittedChanges() {
    return handle(Promise.resolve({} as ReviewStartResponse));
  }

  subscribeNotifications(handler: (notification: ServerNotification) => void) {
    this.notificationHandler = handler;
    return () => {
      this.notificationHandler = null;
    };
  }
}

function handle<T>(result: Promise<T>): RequestHandle<T> {
  return { epoch: 1, id: "request", stage: "pending", result };
}

function restored(turns: readonly ThreadTurn[]): RestoredThread {
  return {
    metadata: {
      cliVersion: "1.0.0",
      createdAt: 100,
      cwd: "/workspace",
      ephemeral: false,
      id: "thread-1",
      modelProvider: "openai",
      preview: "任务",
      projectId: null,
      sessionId: "session-1",
      source: "appServer",
      status: { type: "active", activeFlags: [] },
      turns: [],
      updatedAt: 200,
    },
    modelSettings: { effort: "medium", model: "gpt-5", serviceTier: null },
    turns,
  };
}

describe("useConversation", () => {
  it.each(["inProgress", "completed"] as const)("%s 回合发送期间切换会话仍返回已受理且释放发送状态", async (status) => {
    const client = new FakeConversationClient();
    const firstSnapshot = restored([{ ...RUNNING_TURN, status }]);
    const secondSnapshot = restored([]);
    secondSnapshot.metadata.id = "thread-2";
    let finish!: (response: TurnStartResponse) => void;
    const pending = new Promise<TurnStartResponse>((resolve) => { finish = resolve; });
    const send = status === "inProgress"
      ? vi.spyOn(client, "steerTurn").mockReturnValue(handle(pending.then(() => ({ turnId: "turn-1" }))))
      : vi.spyOn(client, "startTurn").mockReturnValue(handle(pending));
    const { result, rerender } = renderHook(({ threadId }) => useConversation({
      client,
      currentThreadId: threadId,
      restoredThread: threadId === "thread-1" ? firstSnapshot : secondSnapshot,
      onThreadCreated: vi.fn(async () => undefined),
    }), { initialProps: { threadId: "thread-1" } });
    let submission!: Promise<boolean>;
    act(() => { submission = result.current.sendInput([{ type: "text", text: "选项原文" }]); });
    await waitFor(() => expect(send).toHaveBeenCalledOnce());
    rerender({ threadId: "thread-2" });
    await act(async () => {
      finish({ turn: RUNNING_TURN });
      expect(await submission).toBe(true);
    });
    expect(result.current.threadId).toBe("thread-2");
    expect(result.current.turns).toEqual([]);
    expect(result.current.submitting).toBe(false);
  });

  it("同一事件循环的重复发送只受理一次", async () => {
    const client = new FakeConversationClient();
    const snapshot = restored([RUNNING_TURN]);
    const { result } = renderHook(() => useConversation({
      client,
      currentThreadId: "thread-1",
      restoredThread: snapshot,
      onThreadCreated: vi.fn(async () => undefined),
    }));
    await act(async () => {
      const first = result.current.sendInput([{ type: "text", text: "选项原文" }]);
      const duplicate = result.current.sendInput([{ type: "text", text: "选项原文" }]);
      expect(await duplicate).toBe(false);
      expect(await first).toBe(true);
    });
    expect(client.steerCalls).toHaveLength(1);
  });

  it("旧会话的迟到发送失败不会污染新会话错误状态", async () => {
    const client = new FakeConversationClient();
    const firstSnapshot = restored([RUNNING_TURN]);
    const secondSnapshot = restored([]);
    secondSnapshot.metadata.id = "thread-2";
    let fail!: (error: Error) => void;
    const pending = new Promise<TurnSteerResponse>((_resolve, reject) => { fail = reject; });
    const send = vi.spyOn(client, "steerTurn").mockReturnValue(handle(pending));
    const { result, rerender } = renderHook(({ threadId }) => useConversation({
      client,
      currentThreadId: threadId,
      restoredThread: threadId === "thread-1" ? firstSnapshot : secondSnapshot,
      onThreadCreated: vi.fn(async () => undefined),
    }), { initialProps: { threadId: "thread-1" } });
    let submission!: Promise<boolean>;
    act(() => { submission = result.current.sendInput([{ type: "text", text: "回答" }]); });
    await waitFor(() => expect(send).toHaveBeenCalledOnce());
    rerender({ threadId: "thread-2" });
    await act(async () => {
      fail(new Error("connection lost"));
      expect(await submission).toBe(false);
    });
    expect(result.current.threadId).toBe("thread-2");
    expect(result.current.error).toBeNull();
    expect(result.current.submitting).toBe(false);
  });

  it("按增量追加并以完成快照校正且保持 ID 幂等", () => {
    const initial: ConversationState = {
      turns: [RUNNING_TURN],
      activeTurnId: RUNNING_TURN.id,
      submitting: false,
      stopping: false,
      error: null,
    };
    const delta = {
      method: "item/agentMessage/delta",
      params: {
        delta: "始",
        itemId: "agent-1",
        threadId: "thread-1",
        turnId: RUNNING_TURN.id,
      },
    } as ServerNotification;
    const completedItem = {
      method: "item/completed",
      params: {
        completedAtMs: 1,
        item: { id: "agent-1", type: "agentMessage", text: "最终内容" },
        threadId: "thread-1",
        turnId: RUNNING_TURN.id,
      },
    } as ServerNotification;

    const streaming = reduceConversationNotification(initial, delta);
    expect(streaming.turns[0]?.items[0]).toMatchObject({ text: "开始" });
    const completed = reduceConversationNotification(streaming, completedItem);
    const duplicate = reduceConversationNotification(completed, completedItem);
    expect(duplicate.turns[0]?.items).toHaveLength(1);
    expect(duplicate.turns[0]?.items[0]).toMatchObject({ text: "最终内容" });
  });

  it("完成通知只更新回合状态并保留已流式接收的内容", () => {
    const initial: ConversationState = {
      turns: [RUNNING_TURN],
      activeTurnId: RUNNING_TURN.id,
      submitting: false,
      stopping: false,
      error: null,
    };
    const notification = {
      method: "turn/completed",
      params: {
        threadId: "thread-1",
        turn: {
          id: RUNNING_TURN.id,
          items: [],
          itemsView: "notLoaded",
          status: "completed",
          completedAt: 104,
          durationMs: 3_500,
        },
      },
    } as ServerNotification;

    const completed = reduceConversationNotification(initial, notification);

    expect(completed.turns[0]).toMatchObject({
      status: "completed",
      completedAt: 104,
      durationMs: 3_500,
      items: RUNNING_TURN.items,
    });
    expect(completed.activeTurnId).toBeNull();
  });

  it("完成摘要按项目 ID 校正内容并保留完整回合", () => {
    const runningTurn = {
      id: "turn-summary",
      items: [
        {
          id: "user-summary",
          type: "userMessage",
          content: [{ type: "text", text: "为什么用户问题消失了" }],
        },
        {
          id: "reasoning-summary",
          type: "reasoning",
          summary: ["排查合并逻辑"],
        },
        {
          id: "agent-summary",
          type: "agentMessage",
          text: "初始回答",
        },
      ],
      itemsView: "full",
      status: "inProgress",
    } satisfies ThreadTurn;
    const initial: ConversationState = {
      turns: [runningTurn],
      activeTurnId: runningTurn.id,
      submitting: false,
      stopping: false,
      error: null,
    };
    const notification = {
      method: "turn/completed",
      params: {
        threadId: "thread-1",
        turn: {
          id: runningTurn.id,
          items: [{
            id: "agent-summary",
            type: "agentMessage",
            text: "最终回答",
            phase: "final_answer",
          }],
          itemsView: "summary",
          status: "completed",
        },
      },
    } as ServerNotification;

    const completed = reduceConversationNotification(initial, notification);
    const duplicate = reduceConversationNotification(completed, notification);

    expect(duplicate.turns[0]).toMatchObject({
      status: "completed",
      itemsView: "full",
    });
    expect(duplicate.turns[0]?.items.map(({ id }) => id)).toEqual([
      "user-summary",
      "reasoning-summary",
      "agent-summary",
    ]);
    expect(duplicate.turns[0]?.items[2]).toMatchObject({
      text: "最终回答",
      phase: "final_answer",
    });
    expect(duplicate.activeTurnId).toBeNull();
  });

  it("缺省项目视图按完整回合替换", () => {
    const initial: ConversationState = {
      turns: [{
        id: "turn-full",
        items: [{
          id: "user-full",
          type: "userMessage",
          content: [{ type: "text", text: "旧内容" }],
        }],
        itemsView: "full",
        status: "inProgress",
      }],
      activeTurnId: "turn-full",
      submitting: false,
      stopping: false,
      error: null,
    };
    const notification = {
      method: "turn/completed",
      params: {
        threadId: "thread-1",
        turn: {
          id: "turn-full",
          items: [{
            id: "agent-full",
            type: "agentMessage",
            text: "完整快照",
          }],
          status: "completed",
        },
      },
    } as ServerNotification;

    const completed = reduceConversationNotification(initial, notification);

    expect(completed.turns[0]?.items.map(({ id }) => id)).toEqual([
      "agent-full",
    ]);
    expect(completed.activeTurnId).toBeNull();
  });

  it("空白页先创建 thread 再创建 turn", async () => {
    const client = new FakeConversationClient();
    client.threadStartResponse = {
      thread: restored([]).metadata,
    } as ThreadStartResponse;
    client.turnStartResponse = { turn: RUNNING_TURN };
    const onThreadCreated = vi.fn(async () => undefined);
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: null,
        restoredThread: null,
        onThreadCreated,
      }),
    );

    await act(async () => {
      expect(await result.current.sendText("新任务")).toBe(true);
    });

    expect(onThreadCreated).toHaveBeenCalledWith(client.threadStartResponse);
    expect(client.startTurnCalls[0]).toMatchObject({ threadId: "thread-1" });
    expect(client.startTurnCalls[0]?.options.input).toEqual([
      { type: "text", text: "新任务" },
    ]);
    expect(result.current.activeTurnId).toBe(RUNNING_TURN.id);
  });

  it("新会话把项目归属只发给 thread/start，工作目录同时传给首个回合", async () => {
    const client = new FakeConversationClient();
    client.threadStartResponse = { thread: restored([]).metadata } as ThreadStartResponse;
    client.turnStartResponse = { turn: RUNNING_TURN };
    const { result } = renderHook(() => useConversation({
      client,
      currentThreadId: null,
      restoredThread: null,
      onThreadCreated: vi.fn(async () => undefined),
    }));
    await act(async () => {
      await result.current.sendInput(
        [{ type: "text", text: "新任务" }],
        { cwd: "/workspace", projectId: "project-b" },
      );
    });
    expect(client.startThreadCalls[0]).toMatchObject({ cwd: "/workspace", projectId: "project-b" });
    expect(client.startTurnCalls[0]?.options).toMatchObject({ cwd: "/workspace" });
    expect(client.startTurnCalls[0]?.options).not.toHaveProperty("projectId");
  });

  it("新会话把显式 Fast 速率传给 thread 和首个 turn", async () => {
    const client = new FakeConversationClient();
    client.threadStartResponse = {
      thread: restored([]).metadata,
    } as ThreadStartResponse;
    client.turnStartResponse = { turn: RUNNING_TURN };
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: null,
        restoredThread: null,
        onThreadCreated: vi.fn(async () => undefined),
      }),
    );

    await act(async () => {
      expect(await result.current.sendInput(
        [{ type: "text", text: "快速处理" }],
        { serviceTier: "priority" },
      )).toBe(true);
    });

    expect(client.startThreadCalls[0]).toMatchObject({ serviceTier: "priority" });
    expect(client.startTurnCalls[0]?.options).toMatchObject({ serviceTier: "priority" });
  });

  it("空白页先创建 thread 再直接执行 Shell 命令", async () => {
    const client = new FakeConversationClient();
    client.threadStartResponse = {
      thread: restored([]).metadata,
    } as ThreadStartResponse;
    const onThreadCreated = vi.fn(async () => undefined);
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: null,
        restoredThread: null,
        onThreadCreated,
      }),
    );

    await act(async () => {
      expect(await result.current.runShellCommand(
        "  git status --short  ",
        { cwd: "/workspace", permissions: ":read-only" },
      )).toBe(true);
    });

    expect(client.startThreadCalls).toEqual([{
      cwd: "/workspace",
      historyMode: "paginated",
      permissions: ":read-only",
    }]);
    expect(onThreadCreated).toHaveBeenCalledWith(client.threadStartResponse);
    expect(client.shellCommandCalls).toEqual([{
      threadId: "thread-1",
      command: "git status --short",
    }]);
    expect(client.startTurnCalls).toHaveLength(0);
  });

  it("已有会话只通过线程设置更新 Fast 速率", async () => {
    const client = new FakeConversationClient();
    const snapshot = restored([]);
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: "thread-1",
        restoredThread: snapshot,
        onThreadCreated: vi.fn(async () => undefined),
      }),
    );

    await waitFor(() => expect(result.current.activeTurnId).toBeNull());
    await act(async () => {
      expect(await result.current.setServiceTier("priority")).toBe(true);
    });

    expect(client.serviceTierCalls).toEqual([
      { threadId: "thread-1", serviceTier: "priority" },
    ]);
  });

  it("Shell 请求受理后立即阻止普通消息直到独立回合完成", async () => {
    const client = new FakeConversationClient();
    const snapshot = restored([]);
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: "thread-1",
        restoredThread: snapshot,
        onThreadCreated: vi.fn(async () => undefined),
      }),
    );
    await waitFor(() => expect(result.current.activeTurnId).toBeNull());

    await act(async () => {
      expect(await result.current.runShellCommand("sleep 1")).toBe(true);
    });
    expect(result.current.shellCommandActive).toBe(true);
    await act(async () => {
      expect(await result.current.sendText("等待执行完成")).toBe(false);
    });

    act(() => {
      client.notificationHandler?.({
        method: "turn/started",
        params: {
          threadId: "thread-1",
          turn: {
            id: "turn-shell",
            items: [],
            itemsView: "full",
            status: "inProgress",
          },
        },
      } as ServerNotification);
      client.notificationHandler?.({
        method: "turn/completed",
        params: {
          threadId: "thread-1",
          turn: {
            id: "turn-shell",
            items: [],
            itemsView: "notLoaded",
            status: "completed",
          },
        },
      } as ServerNotification);
    });

    await waitFor(() => expect(result.current.shellCommandActive).toBe(false));
  });

  it("新建线程的空恢复快照不会覆盖首个回合", async () => {
    const client = new FakeConversationClient();
    client.threadStartResponse = {
      thread: restored([]).metadata,
    } as ThreadStartResponse;
    client.turnStartResponse = { turn: RUNNING_TURN };
    const { result, rerender } = renderHook(
      ({ currentThreadId, restoredThread }) =>
        useConversation({
          client,
          currentThreadId,
          restoredThread,
          onThreadCreated: vi.fn(async () => undefined),
        }),
      {
        initialProps: {
          currentThreadId: null as string | null,
          restoredThread: null as RestoredThread | null,
        },
      },
    );

    await act(async () => {
      expect(await result.current.sendText("新任务")).toBe(true);
    });
    expect(result.current.turns).toEqual([RUNNING_TURN]);

    rerender({
      currentThreadId: "thread-1",
      restoredThread: restored([]),
    });

    await waitFor(() => expect(result.current.turns).toEqual([RUNNING_TURN]));
    expect(result.current.activeTurnId).toBe(RUNNING_TURN.id);
  });

  it("同一会话的分页详情替换摘要投影", async () => {
    const user = {
      id: "user-page",
      type: "userMessage" as const,
      content: [{ type: "text" as const, text: "检查项目" }],
    };
    const answer = {
      id: "agent-page",
      type: "agentMessage" as const,
      text: "检查完成",
      phase: "final_answer" as const,
    };
    const summary = {
      id: "turn-page",
      items: [user, answer],
      itemsView: "summary" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    const command = {
      id: "command-page",
      type: "commandExecution" as const,
      command: "pnpm test",
      cwd: "/workspace",
      status: "completed" as const,
      commandActions: [],
    };
    const partial = {
      ...summary,
      items: [user, command, answer],
      clientItemsView: "partial" as const,
    } satisfies ThreadTurn;
    const client = new FakeConversationClient();
    const { result, rerender } = renderHook(
      ({ snapshot }) => useConversation({
        client,
        currentThreadId: "thread-1",
        restoredThread: snapshot,
        onThreadCreated: vi.fn(async () => undefined),
      }),
      { initialProps: { snapshot: restored([summary]) } },
    );

    await waitFor(() => expect(result.current.turns).toEqual([summary]));
    rerender({ snapshot: restored([partial]) });

    await waitFor(() => expect(result.current.turns).toEqual([partial]));
  });

  it("同一帧内只提交一次纯文本增量渲染", async () => {
    const client = new FakeConversationClient();
    let pendingFrame: FrameRequestCallback | null = null;
    const requestFrame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        pendingFrame = callback;
        return 1;
      });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
    const snapshot = restored([RUNNING_TURN]);
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: "thread-1",
        restoredThread: snapshot,
        onThreadCreated: vi.fn(async () => undefined),
      }),
    );
    await waitFor(() => expect(result.current.turns).toHaveLength(1));

    act(() => {
      client.notificationHandler?.({
        method: "item/agentMessage/delta",
        params: {
          delta: "始",
          itemId: "agent-1",
          threadId: "thread-1",
          turnId: "turn-1",
        },
      } as ServerNotification);
      client.notificationHandler?.({
        method: "item/agentMessage/delta",
        params: {
          delta: "结束",
          itemId: "agent-1",
          threadId: "thread-1",
          turnId: "turn-1",
        },
      } as ServerNotification);
    });

    expect(requestFrame).toHaveBeenCalledTimes(1);
    expect(result.current.turns[0]?.items[0]).toMatchObject({ text: "开" });
    act(() => pendingFrame?.(16));
    expect(result.current.turns[0]?.items[0]).toMatchObject({ text: "开始结束" });
  });

  it("运行中发送 steer 并能停止当前回合", async () => {
    const client = new FakeConversationClient();
    const snapshot = restored([RUNNING_TURN]);
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: "thread-1",
        restoredThread: snapshot,
        onThreadCreated: vi.fn(async () => undefined),
      }),
    );
    await waitFor(() => expect(result.current.activeTurnId).toBe(RUNNING_TURN.id));

    await act(async () => {
      expect(await result.current.sendText("追加说明")).toBe(true);
      expect(await result.current.stop()).toBe(true);
    });

    expect(client.steerCalls).toHaveLength(1);
    expect(client.interruptCalls).toEqual([
      { threadId: "thread-1", turnId: RUNNING_TURN.id },
    ]);
  });

  it.each([true, false])("运行状态为 %s 时，排队仍由服务端决定启动时机", async (running) => {
    const client = new FakeConversationClient();
    const snapshot = restored(running ? [RUNNING_TURN] : []);
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: "thread-1",
        restoredThread: snapshot,
        onThreadCreated: vi.fn(async () => undefined),
      }),
    );
    await waitFor(() => expect(result.current.activeTurnId).toBe(running ? RUNNING_TURN.id : null));

    await act(async () => {
      expect(await result.current.queueInput([
        { type: "text", text: "下一回合处理" },
      ])).toBe(true);
    });

    expect(client.queueTurnCalls).toHaveLength(1);
    expect(client.queueTurnCalls[0]).toMatchObject({
      threadId: "thread-1",
      options: {
        input: [{ type: "text", text: "下一回合处理" }],
      },
    });
    expect(client.queueTurnCalls[0]?.options.clientUserMessageId).toEqual(
      expect.any(String),
    );
    expect(client.steerCalls).toHaveLength(0);
    expect(client.startTurnCalls).toHaveLength(0);
  });

  it("独立 Shell 回合阻止普通消息但允许继续执行 Shell 命令", async () => {
    const client = new FakeConversationClient();
    const snapshot = restored([]);
    const { result } = renderHook(() =>
      useConversation({
        client,
        currentThreadId: "thread-1",
        restoredThread: snapshot,
        onThreadCreated: vi.fn(async () => undefined),
      }),
    );
    await act(async () => {
      expect(await result.current.runShellCommand("sleep 10")).toBe(true);
    });
    act(() => {
      client.notificationHandler?.({
        method: "turn/started",
        params: {
          threadId: "thread-1",
          turn: {
            id: "turn-shell",
            items: [],
            itemsView: "full",
            status: "inProgress",
          },
        },
      } as ServerNotification);
    });
    await waitFor(() => expect(result.current.activeTurnId).toBe("turn-shell"));

    await act(async () => {
      expect(await result.current.sendText("不要追加到 Shell 回合")).toBe(false);
      expect(await result.current.runShellCommand("pwd")).toBe(true);
    });

    expect(client.steerCalls).toHaveLength(0);
    expect(client.shellCommandCalls).toEqual([
      { threadId: "thread-1", command: "sleep 10" },
      { threadId: "thread-1", command: "pwd" },
    ]);
  });
});
