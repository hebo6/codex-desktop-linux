import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PendingInteraction } from "../appServer";
import type { ServerRequest } from "../protocol/generated";
import { ApprovalPanel } from "./ApprovalPanel";
import {
  DEFAULT_EXIT_DURATION_MS,
  DISCLOSURE_EXIT_DURATION_MS,
} from "./usePresence";

afterEach(() => {
  vi.useRealTimers();
});

function pending(request: ServerRequest, responding = false): PendingInteraction {
  return { key: "number:1", request, responding, threadId: "thread-1" };
}

function renderPanel(request: ServerRequest, additional: readonly PendingInteraction[] = []) {
  const onRespond = vi.fn(() => true);
  const onOpenLink = vi.fn();
  render(
    <ApprovalPanel
      onOpenLink={onOpenLink}
      onRespond={onRespond}
      pending={[pending(request), ...additional]}
      resolvedElsewhereCount={0}
    />,
  );
  return { onOpenLink, onRespond };
}

describe("ApprovalPanel", () => {
  it("展示命令上下文并提交一次性决定", () => {
    const request = {
      id: 1,
      method: "item/commandExecution/requestApproval",
      params: {
        availableDecisions: ["accept", "acceptForSession", "decline"],
        command: "pnpm test",
        cwd: "/workspace/project",
        itemId: "item-1",
        reason: "需要运行测试",
        startedAtMs: 1,
        threadId: "thread-1",
        turnId: "turn-1",
      },
    } as ServerRequest;
    const other = pending({ ...request, id: 2 } as ServerRequest);
    const { onRespond } = renderPanel(request, [other]);

    expect(screen.getByText("当前请求后还有 1 项")).toBeVisible();
    expect(screen.getByText("pnpm test")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "允许一次" }));
    expect(onRespond).toHaveBeenCalledWith("number:1", { decision: "accept" });
  });

  it("长期授权需要二次确认", () => {
    const request = {
      id: 1,
      method: "item/fileChange/requestApproval",
      params: {
        grantRoot: "/workspace/project",
        itemId: "item-1",
        startedAtMs: 1,
        threadId: "thread-1",
        turnId: "turn-1",
      },
    } as ServerRequest;
    const { onRespond } = renderPanel(request);

    fireEvent.click(screen.getByRole("button", { name: "本次会话允许" }));
    expect(screen.getByRole("alertdialog", { name: "确认长期授权" })).toBeVisible();
    expect(onRespond).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "确认授权" }));
    expect(onRespond).toHaveBeenCalledWith("number:1", { decision: "acceptForSession" });
  });

  it("legacy 审批拒绝时提交拒绝原因", () => {
    const request = {
      id: 1,
      method: "execCommandApproval",
      params: {
        callId: "call-1",
        command: ["pnpm", "test"],
        conversationId: "thread-1",
        cwd: "/workspace/project",
        parsedCmd: [],
      },
    } as ServerRequest;
    const { onRespond } = renderPanel(request);

    fireEvent.click(screen.getByRole("button", { name: "拒绝" }));
    expect(onRespond).toHaveBeenCalledWith("number:1", {
      decision: { denied: { rejection: "用户拒绝了请求" } },
    });
  });

  it("收集结构化用户回答", () => {
    const request = {
      id: 1,
      method: "item/tool/requestUserInput",
      params: {
        itemId: "item-1",
        isBlocking: true,
        questions: [{
          header: "方案",
          id: "choice",
          options: [
            { description: "继续当前实现", label: "继续" },
            { description: "停止当前实现", label: "停止" },
          ],
          question: "下一步怎么做",
        }],
        threadId: "thread-1",
        turnId: "turn-1",
      },
    } as ServerRequest;
    const { onRespond } = renderPanel(request);

    fireEvent.click(screen.getByRole("radio", { name: /继续/u }));
    fireEvent.click(screen.getByRole("button", { name: "提交回答" }));
    expect(onRespond).toHaveBeenCalledWith("number:1", {
      answers: { choice: { answers: ["继续"] } },
    });
  });

  it("MCP 网页请求沿用统一链接入口", () => {
    const request = {
      id: 1,
      method: "mcpServer/elicitation/request",
      params: {
        elicitationId: "elicit-1",
        message: "请在网页中完成认证",
        mode: "url",
        serverName: "example-mcp",
        threadId: "thread-1",
        url: "https://example.com/auth",
      },
    } as ServerRequest;
    const { onOpenLink } = renderPanel(request);

    fireEvent.click(screen.getByRole("button", { name: "查看链接" }));
    expect(onOpenLink).toHaveBeenCalledWith("https://example.com/auth");
  });

  it.each(["openai/form", "openaiForm"] as const)("MCP %s 专用表单仅提供拒绝操作", (mode) => {
    const request: ServerRequest = {
      id: 1,
      method: "mcpServer/elicitation/request",
      params: {
        message: "请确认外部工具操作",
        mode,
        requestedSchema: {},
        serverName: "example-mcp",
        threadId: "thread-1",
      },
    };
    const { onRespond } = renderPanel(request);

    expect(screen.getByText("请确认外部工具操作")).toBeVisible();
    expect(screen.getByText("此服务器请求了当前客户端无法安全呈现的专用表单")).toBeVisible();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "拒绝" }));
    expect(onRespond).toHaveBeenCalledWith("number:1", { action: "decline", content: null, _meta: null });
  });

  it("MCP 设备验证展示请求说明且仅提供拒绝操作", () => {
    const request: ServerRequest = {
      id: 1,
      method: "mcpServer/elicitation/request",
      params: {
        challenge: "verification-challenge",
        description: "此操作需要确认你的身份",
        mode: "openai/userVerification",
        serverName: "example-mcp",
        threadId: "thread-1",
        title: "确认外部工具操作",
      },
    };
    const { onRespond } = renderPanel(request);

    expect(screen.getByText("确认外部工具操作")).toBeVisible();
    expect(screen.getByText("此操作需要确认你的身份")).toBeVisible();
    expect(screen.getByText("当前客户端尚未支持此请求所需的设备身份验证")).toBeVisible();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(onRespond).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "拒绝" }));
    expect(onRespond).toHaveBeenCalledWith("number:1", { action: "decline", content: null, _meta: null });
  });

  it("取消长期授权与清空请求时立即脱离交互树并在退场后卸载", () => {
    vi.useFakeTimers();
    const request = {
      id: 1,
      method: "item/fileChange/requestApproval",
      params: {
        grantRoot: "/workspace/project",
        itemId: "item-1",
        startedAtMs: 1,
        threadId: "thread-1",
        turnId: "turn-1",
      },
    } as ServerRequest;
    const onRespond = vi.fn(() => true);
    const { rerender } = render(
      <ApprovalPanel
        onRespond={onRespond}
        pending={[pending(request)]}
        resolvedElsewhereCount={0}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "本次会话允许" }));
    expect(screen.getByRole("alertdialog", { name: "确认长期授权" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "返回" }));
    expect(screen.queryByRole("alertdialog", { name: "确认长期授权" })).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(DISCLOSURE_EXIT_DURATION_MS));
    expect(screen.queryByText("确认扩大授权范围")).not.toBeInTheDocument();

    rerender(
      <ApprovalPanel
        onRespond={onRespond}
        pending={[]}
        resolvedElsewhereCount={0}
      />,
    );
    expect(screen.queryByRole("region", { name: "待处理请求" })).not.toBeInTheDocument();
    expect(screen.getByText("文件修改需要审批")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(DEFAULT_EXIT_DURATION_MS));
    expect(screen.queryByText("文件修改需要审批")).not.toBeInTheDocument();
  });
});
