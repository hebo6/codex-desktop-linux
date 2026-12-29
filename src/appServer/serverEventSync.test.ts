import { describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import type { ServerNotification } from "../protocol/generated";
import type { SendRequestOptions } from "../protocol/rpc";
import type { AppServerSession } from "./session";
import { ServerEventStore } from "./serverEventState";
import { ServerEventSync } from "./serverEventSync";

function harness() {
  const store = new ServerEventStore();
  const listeners = new Set<(notification: ServerNotification) => void>();
  const pending: { options: SendRequestOptions<unknown>; resolve: (value: unknown) => void; reject: () => void }[] = [];
  const sendRequest = vi.fn((options: SendRequestOptions<unknown>) => ({
    id: pending.length, epoch: 1, stage: "pending" as const,
    result: new Promise((resolve, reject) => pending.push({ options, resolve, reject })),
  }));
  const sync = new ServerEventSync({
    sendRequest: sendRequest as AppServerSession["sendRequest"],
    subscribeNotifications: (listener) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  }, store);
  return {
    store, sync, pending, sendRequest,
    emit: (notification: ServerNotification) => {
      store.consume(notification);
      for (const listener of listeners) listener(notification);
    },
  };
}

const queued = (id: string) => ({ id, clientUserMessageId: id, input: [{ type: "text", text: id }] });

describe("ServerEventSync", () => {
  it("按服务端顺序读取全部项目目录，同一项目多根目录分别可选，不受事件预览上限影响", async () => {
    const h = harness();
    const project = {
      id: "p", name: "Team", roots: [{ path: "/z" }, { path: "/a" }],
      metadata: {}, createdAt: 1, updatedAt: 1, recencyAt: null,
    };
    const result = h.sync.refreshProjects();
    expect(h.pending[0]!.options).toMatchObject({ method: "project/list", params: { limit: 100 } });
    expect(h.pending[0]!.options.validateResult({ data: [project] }).ok).toBe(true);
    h.pending[0]!.resolve({
      data: Array.from({ length: 100 }, (_, index) => ({ ...project, id: String(index) })),
      nextCursor: "next",
    });
    await waitFor(() => expect(h.pending).toHaveLength(2));
    expect(h.pending[1]!.options.params).toEqual({ limit: 100, cursor: "next" });
    h.pending[1]!.resolve({ data: [project, project], nextCursor: null });
    await result;
    const snapshot = h.store.getSnapshot().projectsSnapshot;
    expect(snapshot.status).toBe("ready");
    expect(snapshot.entries).toHaveLength(202);
    expect(snapshot.entries.slice(-2)).toEqual([
      { projectId: "p", name: "Team", path: "/z", recencyAt: null },
      { projectId: "p", name: "Team", path: "/a", recencyAt: null },
    ]);
    h.sync.dispose();
  });

  it("项目变更使旧请求失效，失败后重试能恢复空列表", async () => {
    const h = harness();
    const result = h.sync.refreshProjects();
    h.emit({ method: "project/changed", params: { projectId: "p", changeType: "deleted" } });
    h.pending[0]!.resolve({ data: [], nextCursor: null });
    await waitFor(() => expect(h.pending).toHaveLength(2));
    expect(h.store.getSnapshot().projectsSnapshot.status).toBe("pending");
    h.pending[1]!.reject();
    await result;
    expect(h.store.getSnapshot().projectsSnapshot.status).toBe("error");
    const retry = h.sync.refreshProjects();
    expect(h.store.getSnapshot().projectsSnapshot.status).toBe("pending");
    h.pending[2]!.resolve({ data: [] });
    await retry;
    expect(h.store.getSnapshot().projectsSnapshot).toEqual({ status: "ready", entries: [] });
    h.sync.dispose();
  });

  it("分页读取完整队列，迟到的旧版本不能覆盖变更通知", async () => {
    const h = harness();
    const result = h.sync.refreshQueue("thread");
    h.emit({ method: "thread/queue/changed", params: { threadId: "thread" } });
    expect(h.pending).toHaveLength(1);
    h.pending[0]!.resolve({ data: [queued("old")], nextCursor: null });
    await waitFor(() => expect(h.pending).toHaveLength(2));
    h.pending[1]!.resolve({ data: [queued("a")], nextCursor: "page-2" });
    await waitFor(() => expect(h.pending).toHaveLength(3));
    expect(h.pending[2]!.options.params).toMatchObject({ cursor: "page-2" });
    h.pending[2]!.resolve({ data: [queued("b")], nextCursor: null });
    await result;
    expect(h.store.getSnapshot().queuesByThread.thread?.entries.map(({ id }) => id)).toEqual(["a", "b"]);
    h.sync.dispose();
  });

  it("目标清除推送优先于更早发起的目标快照", async () => {
    const h = harness();
    const result = h.sync.refreshGoal("thread");
    h.emit({ method: "thread/goal/cleared", params: { threadId: "thread" } });
    h.pending[0]!.resolve({ goal: { threadId: "thread", objective: "旧目标", status: "active", tokensUsed: 1, timeUsedSeconds: 1, createdAt: 1, updatedAt: 1 } });
    await result;
    expect(h.store.getSnapshot().goalsByThread.thread?.goal).toBeNull();
    h.sync.dispose();
  });

  it("撤回期间的旧目标查询结束后重新读取新目标", async () => {
    const h = harness();
    const result = h.sync.refreshGoal("thread");
    h.emit({ method: "thread/reverted", params: { threadId: "thread" } });
    const restored = h.sync.refreshGoal("thread");
    expect(restored).toBe(result);
    h.pending[0]!.resolve({ goal: null });
    await waitFor(() => expect(h.pending).toHaveLength(2));
    h.pending[1]!.resolve({ goal: { threadId: "thread", objective: "新目标", status: "active", tokensUsed: 0, timeUsedSeconds: 0, createdAt: 1, updatedAt: 1 } });
    await result;
    expect(h.store.getSnapshot().goalsByThread.thread?.goal?.objective).toBe("新目标");
    h.sync.dispose();
  });

  it("删除和断线使在途快照失效，不会继续分页或复活会话", async () => {
    const h = harness();
    const result = h.sync.refreshQueue("thread");
    h.emit({ method: "thread/deleted", params: { threadId: "thread" } });
    h.pending[0]!.resolve({ data: [queued("old")], nextCursor: "more" });
    await result;
    expect(h.pending).toHaveLength(1);
    expect(h.store.getSnapshot().queuesByThread.thread).toBeUndefined();
    const projects = h.sync.refreshProjects();
    h.store.disconnect();
    h.pending[1]!.resolve({ data: [{ id: "p", name: "P", roots: [], metadata: {}, position: 1, createdAt: 1, updatedAt: 1 }], nextCursor: "more" });
    await projects;
    expect(h.pending).toHaveLength(2);
    expect(h.store.getSnapshot().projectsSnapshot.entries).toEqual([]);
    h.sync.dispose();
  });

  it("重复游标停止读取并显示同步错误", async () => {
    const h = harness();
    const result = h.sync.refreshQueue("thread");
    h.pending[0]!.resolve({ data: [], nextCursor: "same" });
    await waitFor(() => expect(h.pending).toHaveLength(2));
    h.pending[1]!.resolve({ data: [], nextCursor: "same" });
    await result;
    expect(h.store.getSnapshot().queuesByThread.thread).toMatchObject({ status: "error", error: "无法同步待发送队列" });
    h.sync.dispose();
  });
});
