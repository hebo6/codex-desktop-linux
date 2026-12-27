import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ServerEventStore } from "../appServer/serverEventState";
import { ContextWindowIndicator } from "./ContextWindowIndicator";

function emitUsage(
  store: ServerEventStore,
  {
    threadId = "thread-1",
    lastTotal = 200,
    cumulativeTotal = 2_000,
    window = 1_000 as number | null,
  } = {},
) {
  store.consume({
    method: "thread/tokenUsage/updated",
    params: {
      threadId,
      turnId: "turn-1",
      tokenUsage: {
        last: {
          cachedInputTokens: 10,
          inputTokens: 150,
          outputTokens: 50,
          reasoningOutputTokens: 20,
          totalTokens: lastTotal,
        },
        total: {
          cachedInputTokens: 100,
          inputTokens: 1_500,
          outputTokens: 500,
          reasoningOutputTokens: 200,
          totalTokens: cumulativeTotal,
        },
        modelContextWindow: window,
      },
    },
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe("ContextWindowIndicator", () => {
  it("没有会话或未收到用量时不渲染入口", () => {
    const store = new ServerEventStore();
    const { rerender } = render(<ContextWindowIndicator store={store} threadId={null} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    rerender(<ContextWindowIndicator store={store} threadId="thread-1" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("以纯圆环展示剩余量，点击展开详情并支持外部点击与 Esc 关闭", () => {
    const store = new ServerEventStore();
    emitUsage(store, { lastTotal: 200, cumulativeTotal: 2_000, window: 1_000 });
    render(<ContextWindowIndicator store={store} threadId="thread-1" />);

    const trigger = screen.getByRole("button", { name: "上下文剩余 80%（800 / 1K Token）" });
    expect(trigger).toHaveAttribute("data-attention", "normal");
    expect(trigger.textContent).toBe("");
    expect(screen.queryByRole("dialog", { name: "当前上下文详情" })).not.toBeInTheDocument();

    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "当前上下文详情" });
    expect(dialog).toBeVisible();
    expect(within(dialog).getByRole("meter", { name: "上下文剩余" })).toHaveAttribute("aria-valuenow", "800");
    expect(within(dialog).getByText("80%")).toBeVisible();
    expect(within(dialog).getByText("2K")).toBeVisible();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "当前上下文详情" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    fireEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "当前上下文详情" })).toBeVisible();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("dialog", { name: "当前上下文详情" })).not.toBeInTheDocument();
  });

  it("根据剩余阈值切换颜色状态，断线或缺少窗口时退回未知虚线态", () => {
    vi.useFakeTimers();
    const store = new ServerEventStore();
    emitUsage(store, { lastTotal: 800, window: 1_000 });
    const { rerender } = render(<ContextWindowIndicator store={store} threadId="thread-1" />);
    expect(screen.getByRole("button", { name: /上下文剩余 20%/u })).toHaveAttribute("data-attention", "warning");

    act(() => {
      emitUsage(store, { lastTotal: 920, window: 1_000 });
      vi.advanceTimersByTime(80);
    });
    expect(screen.getByRole("button", { name: /上下文剩余 8%/u })).toHaveAttribute("data-attention", "danger");

    act(() => {
      store.disconnect();
      vi.advanceTimersByTime(80);
    });
    const staleTrigger = screen.getByRole("button", { name: "上下文待同步（上次剩余 8%）" });
    expect(staleTrigger).toHaveAttribute("data-attention", "unknown");
    fireEvent.click(staleTrigger);
    expect(screen.getByText("连接已断开，显示最后收到的用量")).toBeVisible();

    emitUsage(store, { threadId: "thread-2", lastTotal: 350, window: null });
    rerender(<ContextWindowIndicator store={store} threadId="thread-2" />);
    expect(screen.queryByRole("dialog", { name: "当前上下文详情" })).not.toBeInTheDocument();
    const unknownTrigger = screen.getByRole("button", { name: "当前上下文已用 350 Token" });
    expect(unknownTrigger).toHaveAttribute("data-attention", "unknown");
    fireEvent.click(unknownTrigger);
    expect(screen.getByText("服务器未提供上下文窗口大小")).toBeVisible();
  });

  it("在详情浮层提供压缩上下文入口并在成功后自动关闭", async () => {
    const store = new ServerEventStore();
    emitUsage(store);
    const onCompact = vi.fn().mockResolvedValue(true);
    render(<ContextWindowIndicator onCompact={onCompact} store={store} threadId="thread-1" />);

    fireEvent.click(screen.getByRole("button", { name: /上下文剩余 80%/u }));
    fireEvent.click(screen.getByRole("button", { name: "压缩上下文" }));

    expect(onCompact).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "当前上下文详情" })).not.toBeInTheDocument();
    });
  });
});
