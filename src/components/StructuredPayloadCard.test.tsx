import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StructuredPayloadCard } from "./StructuredPayloadCard";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("StructuredPayloadCard", () => {
  it("展示语义标题、行数、脱敏结果与 JSON 语法高亮 token", () => {
    const { container } = render(
      <StructuredPayloadCard
        label="输入参数"
        value={{
          query: "search",
          limit: 10,
          exact: true,
          cursor: null,
          apiKey: "secret-key",
        }}
      />,
    );

    const card = screen.getByRole("region", { name: "输入参数" });
    expect(within(card).getByText("输入参数")).toBeVisible();
    expect(within(card).getByText("7 行")).toBeVisible();
    expect(card.textContent).not.toContain("secret-key");
    expect(card.textContent).toContain("••••••");

    expect(container.querySelector('[data-token="key"]')?.textContent).toBe("\"query\"");
    expect(container.querySelector('[data-token="string"]')?.textContent).toBe("\"search\"");
    expect(container.querySelector('[data-token="number"]')?.textContent).toBe("10");
    expect(container.querySelector('[data-token="boolean"]')?.textContent).toBe("true");
    expect(container.querySelector('[data-token="null"]')?.textContent).toBe("null");
    expect(container.querySelector('[data-token="punctuation"]')?.textContent).toBe("{");
  });

  it("一键复制完整脱敏内容并在 1.5 秒后恢复按钮状态", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    const largeValue = Object.fromEntries(
      Array.from({ length: 18 }, (_, index) => [`field_${index + 1}`, index + 1]),
    );
    render(<StructuredPayloadCard label="返回结果" value={{ ...largeValue, token: "hidden" }} />);

    const copyButton = screen.getByRole("button", { name: "复制返回结果" });
    await act(async () => {
      fireEvent.click(copyButton);
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = (writeText.mock.calls[0] as unknown as readonly [string])[0];
    expect(copiedText).toContain("\"field_18\": 18");
    expect(copiedText).toContain("\"token\": \"••••••\"");
    expect(copiedText).not.toContain("hidden");
    expect(copyButton).toHaveAttribute("data-copied", "true");
    expect(copyButton).toHaveTextContent("已复制");

    act(() => {
      vi.advanceTimersByTime(1_500);
    });
    expect(copyButton).toHaveAttribute("data-copied", "false");
    expect(copyButton).toHaveTextContent("复制");
  });

  it("超长 JSON 默认截断 14 行并支持展开与收起", () => {
    const payload = Object.fromEntries(
      Array.from({ length: 18 }, (_, index) => [`item_${index + 1}`, index + 1]),
    );
    render(<StructuredPayloadCard label="返回结果" value={payload} />);

    const card = screen.getByRole("region", { name: "返回结果" });
    expect(card).toHaveAttribute("data-collapsed", "true");
    expect(within(card).getByText("20 行")).toBeVisible();
    expect(card.textContent).toContain("\"item_13\"");
    expect(card.textContent).not.toContain("\"item_18\"");

    const toggle = screen.getByRole("button", { name: "展开全部 20 行" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);
    expect(card).toHaveAttribute("data-collapsed", "false");
    expect(card.textContent).toContain("\"item_18\"");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveTextContent("收起");

    fireEvent.click(toggle);
    expect(card).toHaveAttribute("data-collapsed", "true");
    expect(card.textContent).not.toContain("\"item_18\"");
    expect(toggle).toHaveTextContent("展开全部 20 行");
  });

  it("纯文本模式支持统一顶栏、复制与超长折叠展开", () => {
    const text = Array.from({ length: 16 }, (_, index) => `第 ${index + 1} 行输出`).join("\n");
    render(<StructuredPayloadCard label="返回结果" text={text} />);

    const card = screen.getByRole("region", { name: "返回结果" });
    expect(within(card).getByText("16 行")).toBeVisible();
    expect(card.textContent).toContain("第 14 行输出");
    expect(card.textContent).not.toContain("第 16 行输出");

    fireEvent.click(screen.getByRole("button", { name: "展开全部 16 行" }));
    expect(card.textContent).toContain("第 16 行输出");
    expect(screen.getByRole("button", { name: "收起" })).toBeVisible();
  });
});
