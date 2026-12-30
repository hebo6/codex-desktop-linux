import { describe, expect, it, vi } from "vitest";

import type { ServerNotification } from "../protocol/generated";
import type { RequestHandle, SendRequestOptions } from "../protocol/rpc";
import { AppServerConversationClient } from "./conversationClient";

class RecordingSession {
  readonly requests: SendRequestOptions<unknown>[] = [];
  notificationHandler: ((notification: ServerNotification) => void) | null = null;

  sendRequest<T>(options: SendRequestOptions<T>): RequestHandle<T> {
    this.requests.push(options as SendRequestOptions<unknown>);
    return {
      epoch: 1,
      id: `request-${this.requests.length}`,
      stage: "pending",
      result: new Promise<T>(() => undefined),
    };
  }

  subscribeNotifications(handler: (notification: ServerNotification) => void) {
    this.notificationHandler = handler;
    return vi.fn();
  }
}

describe("AppServerConversationClient", () => {
  it("标记目标变更由用户发起并校验服务端快照与清除结果", () => {
    const session = new RecordingSession();
    const client = new AppServerConversationClient(session);
    const input = { objective: "测试", status: "active" as const, tokenBudget: null };
    client.setGoal("t", input);
    client.clearGoal("t");
    const [save, clear] = session.requests;
    expect(save).toMatchObject({ method: "thread/goal/set", params: { ...input, threadId: "t", origin: "user" } });
    expect(clear).toMatchObject({ method: "thread/goal/clear", params: { threadId: "t", origin: "user" } });
    const goal = { ...input, createdAt: 1, updatedAt: 2, tokensUsed: 10, timeUsedSeconds: 2, threadId: "t" };
    expect(save!.validateResult({ goal }).ok).toBe(true);
    expect(save!.validateResult({ goal: { ...goal, status: "invalid" } }).ok).toBe(false);
    expect(clear!.validateResult({ cleared: true }).ok).toBe(true);
    expect(clear!.validateResult({ cleared: "yes" }).ok).toBe(false);
  });

  it("映射 thread 和 turn 生命周期请求", () => {
    const session = new RecordingSession();
    const client = new AppServerConversationClient(session);
    const input = [{ type: "text" as const, text: "继续" }];

    client.startThread({ cwd: "/workspace" });
    client.runShellCommand("thread-1", "git status --short");
    client.startTurn("thread-1", {
      clientUserMessageId: "message-1",
      input,
      serviceTier: "priority",
    });
    client.queueTurn("thread-1", {
      clientUserMessageId: "message-queued",
      input,
    });
    client.setServiceTier("thread-1", "priority");
    client.steerTurn("thread-1", "turn-1", {
      clientUserMessageId: "message-2",
      input,
    });
    client.interruptTurn("thread-1", "turn-1");

    expect(session.requests.map(({ method, params }) => ({ method, params }))).toEqual([
      { method: "thread/start", params: { cwd: "/workspace" } },
      {
        method: "thread/shellCommand",
        params: { threadId: "thread-1", command: "git status --short" },
      },
      {
        method: "turn/start",
        params: {
          threadId: "thread-1",
          clientUserMessageId: "message-1",
          input,
          serviceTier: "priority",
        },
      },
      {
        method: "thread/queue/add",
        params: {
          threadId: "thread-1",
          clientUserMessageId: "message-queued",
          input,
        },
      },
      {
        method: "thread/settings/update",
        params: { threadId: "thread-1", serviceTier: "priority" },
      },
      {
        method: "turn/steer",
        params: {
          threadId: "thread-1",
          expectedTurnId: "turn-1",
          clientUserMessageId: "message-2",
          input,
        },
      },
      {
        method: "turn/interrupt",
        params: { threadId: "thread-1", turnId: "turn-1" },
      },
    ]);
    for (const request of session.requests) {
      expect(request.validateResult(null).ok).toBe(false);
    }
    const queueRequest = session.requests.find(
      ({ method }) => method === "thread/queue/add",
    );
    expect(queueRequest?.validateResult({
      queuedSubmission: {
        clientUserMessageId: "message-queued",
        id: "queued-1",
        input,
      },
    }).ok).toBe(true);
  });

  it("撤回队列消息并校验服务端删除结果", () => {
    const session = new RecordingSession();
    const client = new AppServerConversationClient(session);

    const handle = client.deleteQueuedSubmission("thread-1", "queued-1");
    const request = session.requests[0]!;

    expect(handle.id).toBe("request-1");
    expect(request).toMatchObject({
      method: "thread/queue/delete",
      params: { threadId: "thread-1", queuedSubmissionId: "queued-1" },
    });
    expect(request.validateResult({ deleted: true })).toEqual({
      ok: true,
      value: { deleted: true },
    });
    expect(request.validateResult({ deleted: false })).toEqual({
      ok: true,
      value: { deleted: false },
    });
    expect(request.validateResult({}).ok).toBe(false);
    expect(request.validateResult({ deleted: "true" }).ok).toBe(false);
    expect(request.validateResult(null).ok).toBe(false);
  });

  it("透传已校验的服务端通知订阅", () => {
    const session = new RecordingSession();
    const client = new AppServerConversationClient(session);
    const handler = vi.fn();
    const release = client.subscribeNotifications(handler);
    const notification = {
      method: "turn/started",
      params: {
        threadId: "thread-1",
        turn: { id: "turn-1", items: [], status: "inProgress" },
      },
    } as ServerNotification;

    session.notificationHandler?.(notification);

    expect(handler).toHaveBeenCalledWith(notification);
    expect(release).toEqual(expect.any(Function));
  });
});
