import { describe, expect, it } from "vitest";

import type {
  RequestHandle,
  ServerNotificationHandler,
  SendRequestOptions,
} from "../protocol/rpc";
import type { ServerNotification } from "../protocol/generated";
import {
  AppServerThreadClient,
  PINNED_THREAD_SECTION_ID,
  RECENT_THREAD_PAGE_SIZE,
  THREAD_ITEM_PAGE_SIZE,
  THREAD_TURN_PAGE_SIZE,
} from "./threadClient";

class RecordingSession {
  readonly requests: SendRequestOptions<unknown>[] = [];
  readonly notificationHandlers = new Set<ServerNotificationHandler>();

  sendRequest<T>(options: SendRequestOptions<T>): RequestHandle<T> {
    this.requests.push(options as SendRequestOptions<unknown>);
    return {
      epoch: 1,
      id: `request-${this.requests.length}`,
      stage: "pending",
      result: new Promise<T>(() => undefined),
    };
  }

  subscribeNotifications(handler: ServerNotificationHandler): () => void {
    this.notificationHandlers.add(handler);
    return () => this.notificationHandlers.delete(handler);
  }

  emit(notification: ServerNotification): void {
    for (const handler of this.notificationHandlers) {
      void handler(notification);
    }
  }
}

describe("AppServerThreadClient", () => {
  it("按祖先查询子 agent，按需读取最近回合状态或摘要", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);
    client.listSubAgentThreads("parent", "next");
    client.listLatestThreadTurn("child");
    client.listLatestThreadTurn("child", "summary");
    expect(session.requests.map(({ method, params }) => ({ method, params })))
      .toEqual([
        { method: "thread/list", params: {
          ancestorThreadId: "parent", cursor: "next", limit: RECENT_THREAD_PAGE_SIZE,
          sourceKinds: ["subAgentThreadSpawn"], sortKey: "created_at", sortDirection: "asc",
        } },
        { method: "thread/turns/list", params: {
          threadId: "child", limit: 1, itemsView: "notLoaded", sortDirection: "desc",
        } },
        { method: "thread/turns/list", params: {
          threadId: "child", limit: 1, itemsView: "summary", sortDirection: "desc", deferImages: true,
        } },
      ]);
  });

  it("转发服务端会话事实通知并支持退订", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);
    const received: ServerNotification[] = [];

    const release = client.subscribeNotifications((notification) => {
      received.push(notification);
    });
    session.emit({
      method: "thread/deleted",
      params: { threadId: "thread-1" },
    });
    release();
    session.emit({
      method: "thread/archived",
      params: { threadId: "thread-2" },
    });

    expect(received).toEqual([
      { method: "thread/deleted", params: { threadId: "thread-1" } },
    ]);
  });

  it("按最近活跃时间分页列出活动和归档会话", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.listRecentThreads();
    client.listRecentThreads({ archived: true, cursor: "next-page" });
    client.listRecentThreads({ cwd: "/workspace/project", limit: 6 });

    expect(
      session.requests.map(({ method, params }) => ({ method, params })),
    ).toEqual([
      {
        method: "thread/list",
        params: {
          archived: false,
          limit: RECENT_THREAD_PAGE_SIZE,
          sortDirection: "desc",
          sortKey: "recency_at",
        },
      },
      {
        method: "thread/list",
        params: {
          archived: true,
          cursor: "next-page",
          limit: RECENT_THREAD_PAGE_SIZE,
          sortDirection: "desc",
          sortKey: "recency_at",
        },
      },
      {
        method: "thread/list",
        params: {
          archived: false,
          cwd: "/workspace/project",
          limit: 6,
          sortDirection: "desc",
          sortKey: "recency_at",
        },
      },
    ]);
  });

  it("读取会话时默认不加载 turn", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.readThread("thread-1");
    client.readThread("thread-2", true);

    expect(
      session.requests.map(({ method, params }) => ({ method, params })),
    ).toEqual([
      {
        method: "thread/read",
        params: { includeTurns: false, threadId: "thread-1" },
      },
      {
        method: "thread/read",
        params: { includeTurns: true, threadId: "thread-2" },
      },
    ]);
  });

  it("按服务端顺序分页列出置顶会话并移动 Section", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.listPinnedThreads("pinned-page");
    client.setThreadPinned("thread-1", true, "thread-2");
    client.setThreadPinned("thread-1", false);

    expect(
      session.requests.map(({ method, params }) => ({ method, params })),
    ).toEqual([
      {
        method: "thread/list",
        params: {
          archived: false,
          cursor: "pinned-page",
          limit: RECENT_THREAD_PAGE_SIZE,
          sectionId: PINNED_THREAD_SECTION_ID,
          sortDirection: "asc",
          sortKey: "section_position",
        },
      },
      {
        method: "thread/section/move",
        params: {
          beforeThreadId: "thread-2",
          sectionId: PINNED_THREAD_SECTION_ID,
          threadId: "thread-1",
        },
      },
      {
        method: "thread/section/move",
        params: {
          beforeThreadId: null,
          sectionId: null,
          threadId: "thread-1",
        },
      },
    ]);
  });

  it("恢复时请求最近一页 turn 摘要且不走兼容性全量路径", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.resumeThread("thread-1");

    expect(session.requests.map(({ method, params }) => ({ method, params }))).toEqual([{
      method: "thread/resume",
      params: {
        excludeTurns: true,
        initialTurnsPage: {
          itemsView: "summary",
          limit: THREAD_TURN_PAGE_SIZE,
          sortDirection: "desc",
        },
        threadId: "thread-1",
      },
    }]);
  });

  it("分页读取更早 turn 摘要和单个 turn 的项目页", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.listThreadTurns("thread-1", "older-turns");
    client.listThreadItems("thread-1", "turn-1");
    client.listThreadItems("thread-1", "turn-1", "more-items");

    expect(
      session.requests.map(({ method, params }) => ({ method, params })),
    ).toEqual([
      {
        method: "thread/turns/list",
        params: {
          cursor: "older-turns",
          deferImages: true,
          itemsView: "summary",
          limit: THREAD_TURN_PAGE_SIZE,
          sortDirection: "desc",
          threadId: "thread-1",
        },
      },
      {
        method: "thread/items/list",
        params: {
          deferImages: true,
          limit: THREAD_ITEM_PAGE_SIZE,
          sortDirection: "asc",
          threadId: "thread-1",
          turnId: "turn-1",
        },
      },
      {
        method: "thread/items/list",
        params: {
          cursor: "more-items",
          deferImages: true,
          limit: THREAD_ITEM_PAGE_SIZE,
          sortDirection: "asc",
          threadId: "thread-1",
          turnId: "turn-1",
        },
      },
    ]);
  });

  it("取消当前会话的服务端订阅", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.unsubscribeThread("thread-1");

    expect(session.requests[0]).toMatchObject({
      method: "thread/unsubscribe",
      params: { threadId: "thread-1" },
    });
  });

  it("使用 v2 方法归档、撤销和删除会话", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.archiveThread("thread-1");
    client.unarchiveThread("thread-2");
    client.deleteThread("thread-3");

    expect(
      session.requests.map(({ method, params }) => ({ method, params })),
    ).toEqual([
      { method: "thread/archive", params: { threadId: "thread-1" } },
      { method: "thread/unarchive", params: { threadId: "thread-2" } },
      { method: "thread/delete", params: { threadId: "thread-3" } },
    ]);
  });

  it("每个方法使用对应 Schema 响应校验器", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);
    client.listRecentThreads();
    client.listPinnedThreads();
    client.readThread("thread-1");
    client.resumeThread("thread-1");
    client.listThreadTurns("thread-1", "older-turns");
    client.listThreadItems("thread-1", "turn-1");
    client.readThreadImage({
      index: 0,
      itemId: "item-1",
      threadId: "thread-1",
      turnId: "turn-1",
    });
    client.unsubscribeThread("thread-1");
    client.archiveThread("thread-1");
    client.unarchiveThread("thread-1");
    client.deleteThread("thread-1");
    client.setThreadPinned("thread-1", true);
    client.forkThread("thread-1", "turn-3");

    for (const request of session.requests) {
      const result = request.validateResult(null);
      expect(result.ok).toBe(false);
    }
  });

  it("按需读取历史延迟图片并在 sourceKey 为空时省略该字段", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.readThreadImage({
      index: 1,
      itemId: "user-msg-1",
      sourceKey: "client-msg-1:0",
      threadId: "thread-1",
      turnId: "turn-1",
    });
    client.readThreadImage({
      index: 0,
      itemId: "gen-1",
      sourceKey: null,
      threadId: "thread-1",
      turnId: "turn-2",
    });
    client.readThreadImage({
      index: 0,
      itemId: "gen-2",
      threadId: "thread-1",
      turnId: "turn-3",
    });

    expect(
      session.requests.map(({ method, params }) => ({ method, params })),
    ).toEqual([
      {
        method: "thread/images/read",
        params: {
          index: 1,
          itemId: "user-msg-1",
          sourceKey: "client-msg-1:0",
          threadId: "thread-1",
          turnId: "turn-1",
        },
      },
      {
        method: "thread/images/read",
        params: {
          index: 0,
          itemId: "gen-1",
          threadId: "thread-1",
          turnId: "turn-2",
        },
      },
      {
        method: "thread/images/read",
        params: {
          index: 0,
          itemId: "gen-2",
          threadId: "thread-1",
          turnId: "turn-3",
        },
      },
    ]);
    expect("sourceKey" in (session.requests[1]!.params as object)).toBe(false);
    expect("sourceKey" in (session.requests[2]!.params as object)).toBe(false);
  });

  it("按指定回合边界创建轻量分支", () => {
    const session = new RecordingSession();
    const client = new AppServerThreadClient(session);

    client.forkThread("thread-1", "turn-3");

    expect(session.requests[0]).toMatchObject({
      method: "thread/fork",
      params: {
        excludeTurns: true,
        lastTurnId: "turn-3",
        threadId: "thread-1",
      },
    });
  });
});
