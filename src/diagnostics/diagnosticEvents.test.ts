import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  classifyUnknownError,
  clearDiagnosticEvents,
  readDiagnosticEvents,
  recordAppServerSessionDiagnostic,
  recordDiagnosticEvent,
  subscribeDiagnosticEvents,
} from "./diagnosticEvents";

describe("diagnosticEvents", () => {
  beforeEach(() => {
    clearDiagnosticEvents();
  });

  it("保留最多 50 条事件并在 60 秒内对同类事件限流", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDiagnosticEvents(listener);

    expect(
      recordDiagnosticEvent({
        level: "warn",
        component: "window_fullscreen",
        event: "toggle_fullscreen_failed",
        fields: { error_category: "runtime" },
        timestampMs: 1_000,
      }),
    ).toBe(true);
    expect(
      recordDiagnosticEvent({
        level: "warn",
        component: "window_fullscreen",
        event: "toggle_fullscreen_failed",
        fields: { error_category: "runtime" },
        timestampMs: 30_000,
      }),
    ).toBe(false);
    expect(
      recordDiagnosticEvent({
        level: "warn",
        component: "window_fullscreen",
        event: "toggle_fullscreen_failed",
        fields: { error_category: "runtime" },
        timestampMs: 61_000,
      }),
    ).toBe(true);

    for (let index = 0; index < 60; index += 1) {
      recordDiagnosticEvent({
        level: "error",
        component: "rpc_router",
        event: `event_${index}`,
        timestampMs: 70_000 + index,
      });
    }

    const recorded = readDiagnosticEvents();
    expect(recorded).toHaveLength(50);
    expect(recorded[0]?.event).toBe("event_10");
    expect(recorded.at(-1)?.event).toBe("event_59");
    expect(listener).toHaveBeenCalled();

    unsubscribe();
    clearDiagnosticEvents();
    expect(readDiagnosticEvents()).toHaveLength(0);
  });

  it("对敏感字段与敏感值自动脱敏且不泄露原始错误消息", () => {
    recordDiagnosticEvent({
      level: "error",
      component: "auth",
      event: "Request Failed!",
      fields: {
        accessToken: "secret-token",
        detail: "Authorization: Bearer raw-secret",
        safe_code: "timeout",
      },
      timestampMs: 5_000,
    });

    const [event] = readDiagnosticEvents();
    expect(event).toEqual({
      timestampMs: 5_000,
      level: "error",
      component: "auth",
      event: "request_failed",
      fields: {
        accessToken: "[redacted]",
        detail: "[redacted]",
        safe_code: "timeout",
      },
    });

    const rawError = new TypeError("contains secret https://user:pass@host/path");
    const classified = classifyUnknownError(rawError);
    expect(classified).toEqual({ error_kind: "TypeError" });
    expect(JSON.stringify(classified)).not.toContain("pass");
  });

  it("将 AppServerSession 诊断结构化映射为脱敏事件", () => {
    recordAppServerSessionDiagnostic({
      source: "session",
      code: "inboundQueueOverflow",
      phase: "ready",
    });
    recordAppServerSessionDiagnostic({
      source: "rpc",
      diagnostic: {
        code: "invalid_response_result",
        epoch: 2,
        direction: "inbound",
        method: "thread/resume",
        errorCode: -32602,
        validation: {
          code: "schema_mismatch",
          stage: "result",
          summary: "ignored verbose summary",
        },
      },
    });

    const recorded = readDiagnosticEvents();
    expect(recorded).toHaveLength(2);
    expect(recorded[0]).toMatchObject({
      level: "error",
      component: "app_server_session",
      event: "inbound_queue_overflow",
      fields: { phase: "ready" },
    });
    expect(recorded[1]).toMatchObject({
      level: "error",
      component: "rpc_router",
      event: "invalid_response_result",
      fields: {
        direction: "inbound",
        epoch: "2",
        method: "thread/resume",
        rpc_code: "-32602",
        validation_code: "schema_mismatch",
        validation_stage: "result",
      },
    });
  });
});
