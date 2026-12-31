import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  closingLayerProps,
  DEFAULT_EXIT_DURATION_MS,
  usePresence,
  usePresenceValue,
} from "./usePresence";

function dispatchAnimationEnd(target: Element) {
  // jsdom 缺少 AnimationEvent 构造函数时，React 19 将 onAnimationEnd 绑定到 webkitAnimationEnd
  const eventType =
    "AnimationEvent" in window ? "animationend" : "webkitAnimationEnd";
  fireEvent(target, new Event(eventType, { bubbles: true }));
}

function dispatchTransitionEnd(target: Element, propertyName: string) {
  const event = new Event("transitionend", { bubbles: true });
  Object.defineProperty(event, "propertyName", { value: propertyName });
  fireEvent(target, event);
}

function PresenceHarness({
  open,
  exitDurationMs,
}: {
  readonly open: boolean;
  readonly exitDurationMs?: number;
}) {
  const { mounted, closing, onAnimationEnd, onTransitionEnd } = usePresence(
    open,
    exitDurationMs,
  );
  if (!mounted) {
    return null;
  }
  return (
    <div
      data-closing={closing}
      data-testid="presence-node"
      onAnimationEnd={onAnimationEnd}
      onTransitionEnd={onTransitionEnd}
    >
      <span data-testid="presence-child">内容</span>
    </div>
  );
}

describe("usePresence", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false })),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("初始关闭时不挂载，打开后立即挂载且不处于退出态", () => {
    const { rerender } = render(<PresenceHarness open={false} />);
    expect(screen.queryByTestId("presence-node")).not.toBeInTheDocument();

    rerender(<PresenceHarness open={true} />);
    const node = screen.getByTestId("presence-node");
    expect(node).toHaveAttribute("data-closing", "false");
  });

  it("关闭后保持挂载并进入退出态，在兜底定时器到期后卸载", () => {
    const { rerender } = render(<PresenceHarness open={true} />);
    expect(screen.getByTestId("presence-node")).toHaveAttribute(
      "data-closing",
      "false",
    );

    rerender(<PresenceHarness open={false} />);
    expect(screen.getByTestId("presence-node")).toHaveAttribute(
      "data-closing",
      "true",
    );

    act(() => vi.advanceTimersByTime(DEFAULT_EXIT_DURATION_MS - 1));
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByTestId("presence-node")).not.toBeInTheDocument();
  });

  it("退出动画结束时可提前卸载，且忽略子元素冒泡与打开态动画结束", () => {
    const { rerender } = render(
      <PresenceHarness exitDurationMs={300} open={true} />,
    );
    const node = screen.getByTestId("presence-node");

    // 打开态自身进入动画结束不应触发卸载
    dispatchAnimationEnd(node);
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();

    rerender(<PresenceHarness exitDurationMs={300} open={false} />);
    expect(screen.getByTestId("presence-node")).toHaveAttribute(
      "data-closing",
      "true",
    );

    // 子元素动画冒泡不应提前卸载
    dispatchAnimationEnd(screen.getByTestId("presence-child"));
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();

    // 自身退出动画结束立即卸载
    dispatchAnimationEnd(screen.getByTestId("presence-node"));
    expect(screen.queryByTestId("presence-node")).not.toBeInTheDocument();
  });

  it("关闭中途再次打开可无缝中断反向，且旧定时器不会误卸载", () => {
    const { rerender } = render(
      <PresenceHarness exitDurationMs={120} open={true} />,
    );

    rerender(<PresenceHarness exitDurationMs={120} open={false} />);
    expect(screen.getByTestId("presence-node")).toHaveAttribute(
      "data-closing",
      "true",
    );

    act(() => vi.advanceTimersByTime(60));
    rerender(<PresenceHarness exitDurationMs={120} open={true} />);
    expect(screen.getByTestId("presence-node")).toHaveAttribute(
      "data-closing",
      "false",
    );

    // 超过原定时器时间后仍保持挂载
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();

    // 再次关闭可正常走完完整退出时长后卸载
    rerender(<PresenceHarness exitDurationMs={120} open={false} />);
    expect(screen.getByTestId("presence-node")).toHaveAttribute(
      "data-closing",
      "true",
    );
    act(() => vi.advanceTimersByTime(119));
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByTestId("presence-node")).not.toBeInTheDocument();
  });

  it("启用 prefers-reduced-motion: reduce 时关闭立即卸载", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
      })),
    );
    const { rerender } = render(
      <PresenceHarness exitDurationMs={200} open={true} />,
    );
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();

    rerender(<PresenceHarness exitDurationMs={200} open={false} />);
    expect(screen.queryByTestId("presence-node")).not.toBeInTheDocument();
  });

  it("grid-template-rows 收缩过渡结束时可提前卸载，且忽略其他属性与子元素冒泡", () => {
    const { rerender } = render(
      <PresenceHarness exitDurationMs={310} open={true} />,
    );
    const node = screen.getByTestId("presence-node");

    rerender(<PresenceHarness exitDurationMs={310} open={false} />);
    expect(node).toHaveAttribute("data-closing", "true");

    dispatchTransitionEnd(screen.getByTestId("presence-child"), "grid-template-rows");
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();

    dispatchTransitionEnd(node, "opacity");
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();

    dispatchTransitionEnd(node, "grid-template-rows");
    expect(screen.queryByTestId("presence-node")).not.toBeInTheDocument();
  });

  it("exitDurationMs 为 0 时关闭立即卸载", () => {
    const { rerender } = render(
      <PresenceHarness exitDurationMs={0} open={true} />,
    );
    expect(screen.getByTestId("presence-node")).toBeInTheDocument();

    rerender(<PresenceHarness exitDurationMs={0} open={false} />);
    expect(screen.queryByTestId("presence-node")).not.toBeInTheDocument();
  });
});

function PresenceValueHarness({
  item,
  exitDurationMs,
}: {
  readonly item: { readonly label: string } | null;
  readonly exitDurationMs?: number;
}) {
  const { mounted, closing, value, onAnimationEnd } = usePresenceValue(
    item,
    exitDurationMs,
  );
  if (!mounted || value === null) {
    return null;
  }
  return (
    <div
      {...closingLayerProps(closing)}
      data-testid="presence-value-node"
      onAnimationEnd={onAnimationEnd}
      role={closing ? undefined : "dialog"}
    >
      {value.label}
    </div>
  );
}

describe("usePresenceValue & closingLayerProps", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false })),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("关闭时保留最后一份非空快照并立即剥离无障碍与交互语义", () => {
    const { rerender } = render(
      <PresenceValueHarness item={{ label: "快照内容" }} />,
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("快照内容");

    rerender(<PresenceValueHarness item={null} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const node = screen.getByTestId("presence-value-node");
    expect(node).toHaveTextContent("快照内容");
    expect(node).toHaveAttribute("data-closing", "true");
    expect(node).toHaveAttribute("aria-hidden", "true");
    expect(node).toHaveAttribute("inert");

    act(() => vi.advanceTimersByTime(DEFAULT_EXIT_DURATION_MS));
    expect(screen.queryByTestId("presence-value-node")).not.toBeInTheDocument();
  });

  it("关闭中途重新传入新值可无缝切换快照并取消退场", () => {
    const { rerender } = render(
      <PresenceValueHarness exitDurationMs={120} item={{ label: "旧项" }} />,
    );

    rerender(<PresenceValueHarness exitDurationMs={120} item={null} />);
    act(() => vi.advanceTimersByTime(60));
    rerender(
      <PresenceValueHarness exitDurationMs={120} item={{ label: "新项" }} />,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("新项");
    expect(dialog).not.toHaveAttribute("data-closing");
    expect(dialog).not.toHaveAttribute("aria-hidden");

    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("dialog")).toHaveTextContent("新项");
  });
});
