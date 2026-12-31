import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildOutputPreviewModel,
  WorkflowCodeCard,
} from "./WorkflowCodeCard";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("WorkflowCodeCard", () => {
  it("命令与输出同时存在时合并为同一张分段卡片，仅有其一时单段渲染", () => {
    const { container, rerender } = render(
      <WorkflowCodeCard
        command={{ text: "ls -la" }}
        output={{ ansi: true, text: "file-a\nfile-b" }}
      />,
    );

    const card = container.querySelector("[data-workflow-code-card]")!;
    expect(card).toHaveAttribute("data-segmented", "true");
    expect(card.querySelector("[data-command-section]")).not.toBeNull();
    expect(card.querySelector("[data-output-section]")).not.toBeNull();

    rerender(<WorkflowCodeCard output={{ ansi: true, text: "only-output" }} />);
    const outputOnlyCard = container.querySelector("[data-workflow-code-card]")!;
    expect(outputOnlyCard).not.toHaveAttribute("data-segmented");
    expect(outputOnlyCard.querySelector("[data-command-section]")).toBeNull();
    expect(outputOnlyCard.querySelector("[data-output-section]")).not.toBeNull();
  });

  it("多行命令默认折叠为 1 行渐隐并显示行数；≤ 10 行原地展开，> 10 行切为受控滚动态并支持放大查看", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const onOpenPreview = vi.fn();
    const shortMultiline = Array.from({ length: 5 }, (_, i) => `echo line-${i + 1}`).join("\n");

    const { rerender } = render(
      <WorkflowCodeCard
        command={{ subtitle: "/workspace", text: shortMultiline, title: "运行脚本" }}
        onOpenPreview={onOpenPreview}
      />,
    );

    const commandSection = screen.getByRole("region", { name: "命令" });
    expect(within(commandSection).getByText("5 行")).toBeVisible();
    expect(within(commandSection).getByText("echo line-1")).toHaveAttribute("data-truncated", "true");
    expect(commandSection.textContent).not.toContain("echo line-5");

    fireEvent.click(within(commandSection).getByRole("button", { name: "展开" }));
    expect(commandSection).toHaveAttribute("data-expanded", "true");
    const shortPre = commandSection.querySelector("pre")!;
    expect(shortPre).toHaveAttribute("data-scrollable", "false");
    expect(shortPre.textContent).toContain("echo line-5");

    await act(async () => {
      fireEvent.click(within(commandSection).getByRole("button", { name: "复制命令" }));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith(shortMultiline);

    const longMultiline = Array.from({ length: 14 }, (_, i) => `step_${i + 1}`).join("\n");
    rerender(
      <WorkflowCodeCard
        command={{ subtitle: "/workspace", text: longMultiline, title: "长命令" }}
        onOpenPreview={onOpenPreview}
      />,
    );

    const longSection = screen.getByRole("region", { name: "命令" });
    expect(within(longSection).getByText("14 行")).toBeVisible();
    const longPre = longSection.querySelector("pre")!;
    expect(longPre).toHaveAttribute("data-scrollable", "true");

    fireEvent.click(within(longSection).getByRole("button", { name: "放大查看命令" }));
    expect(onOpenPreview).toHaveBeenCalledWith({
      language: "bash",
      subtitle: "/workspace",
      text: longMultiline,
      title: "长命令",
      type: "text",
    });
  });

  it("命令输出默认尾部优先预览 8 行且保留跨行 ANSI 颜色，短溢出原地展开，长溢出进入受控滚动态", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const onOpenPreview = vi.fn();

    // 第 1 行开启红色，跨行延续到第 15 行，验证尾部切片不丢失 ANSI 样式
    const shortOverflowAnsi =
      "\u001b[31m" +
      Array.from({ length: 15 }, (_, i) => `log-line-${i + 1}`).join("\n") +
      "\u001b[0m";

    const { rerender } = render(
      <WorkflowCodeCard
        onOpenPreview={onOpenPreview}
        output={{
          ansi: true,
          label: "命令输出",
          previewMode: "tail",
          subtitle: "/repo",
          text: shortOverflowAnsi,
          title: "测试输出",
        }}
      />,
    );

    const outputSection = screen.getByRole("region", { name: "命令输出" });
    expect(outputSection).toHaveAttribute("data-collapsed", "true");
    expect(outputSection).toHaveAttribute("data-expanded-mode", "preview");
    expect(outputSection.querySelector('[data-fade="top"]')).not.toBeNull();
    expect(outputSection.textContent).not.toContain("log-line-1\n");
    expect(outputSection.textContent).not.toContain("log-line-7");
    expect(outputSection.textContent).toContain("log-line-8");
    expect(outputSection.textContent).toContain("log-line-15");
    expect(screen.getByText("log-line-15")).toHaveStyle({ color: "var(--ansi-color-1)" });

    const notice = within(outputSection).getByRole("button", { name: /上方省略 7 行 · 展开/u });
    fireEvent.click(notice);
    expect(outputSection).toHaveAttribute("data-collapsed", "false");
    expect(outputSection).toHaveAttribute("data-expanded-mode", "inline");
    expect(outputSection.textContent).toContain("log-line-1");

    await act(async () => {
      fireEvent.click(within(outputSection).getByRole("button", { name: "复制命令输出" }));
      await Promise.resolve();
    });
    const copied = (writeText.mock.calls[0] as unknown as readonly [string])[0];
    expect(copied).not.toContain("\u001b[");
    expect(copied).toContain("log-line-1");
    expect(copied).toContain("log-line-15");

    // 超过 25 行进入受控滚动态并支持放大查看
    const longOutput = Array.from({ length: 40 }, (_, i) => `out-${i + 1}`).join("\n");
    rerender(
      <WorkflowCodeCard
        onOpenPreview={onOpenPreview}
        output={{
          ansi: true,
          label: "命令输出",
          previewMode: "tail",
          text: longOutput,
          title: "长输出",
        }}
      />,
    );

    expect(outputSection).toHaveAttribute("data-expanded-mode", "scroll");
    fireEvent.click(within(outputSection).getByRole("button", { name: "放大查看命令输出" }));
    expect(onOpenPreview).toHaveBeenCalledWith({
      ansi: true,
      language: null,
      subtitle: null,
      text: longOutput,
      title: "长输出",
      type: "text",
    });
  });

  it("头部优先预览展示前 8 行并显示底部渐隐与底部展开提示条", () => {
    const planText = Array.from({ length: 16 }, (_, i) => `Step ${i + 1}`).join("\n");
    render(
      <WorkflowCodeCard
        output={{
          label: "计划内容",
          previewMode: "head",
          text: planText,
        }}
      />,
    );

    const section = screen.getByRole("region", { name: "计划内容" });
    expect(section).toHaveAttribute("data-collapsed", "true");
    expect(section.querySelector('[data-fade="bottom"]')).not.toBeNull();
    expect(section.textContent).toContain("Step 1");
    expect(section.textContent).toContain("Step 8");
    expect(section.textContent).not.toContain("Step 16");

    fireEvent.click(within(section).getByRole("button", { name: /下方还有 8 行 · 展开/u }));
    expect(section).toHaveAttribute("data-collapsed", "false");
    expect(section.textContent).toContain("Step 16");
  });

  it("超长单行输出仍会触发紧凑预览并兜底截断字符数", () => {
    const hugeLine = "x".repeat(3_000) + "TAIL_MARKER";
    const model = buildOutputPreviewModel(hugeLine, false, "tail");
    expect(model.exceedsPreview).toBe(true);
    expect(model.usesScrollOnExpand).toBe(true);
    expect(model.previewPlainLines.join("")).toContain("TAIL_MARKER");
    expect(model.previewPlainLines.join("").length).toBeLessThanOrEqual(1_600);
  });
});
