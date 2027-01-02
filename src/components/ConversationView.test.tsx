import {
  act,
  fireEvent,
  render as testingLibraryRender,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Profiler, type ReactElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createThreadImageLoader,
  type ThreadImageClient,
} from "../app/threadImageLoader";
import type { RestoredThread, ThreadTurn } from "../app/useServerThreads";
import type { TurnItemPageState } from "../app/useThreadSession";
import { WorkflowHistory } from "../appServer/workflowHistory";
import { ServerEventStore } from "../appServer/serverEventState";
import { ConversationPlaceholder, ConversationView } from "./ConversationView";
import { ConversationWorkspace } from "./ConversationWorkspace";
import { MarkdownFileContext } from "./MarkdownFileContext";
import { ToolEventProvider } from "./ToolEvents";

const OriginalResizeObserver = globalThis.ResizeObserver;
type Command = Extract<ThreadTurn["items"][number], { type: "commandExecution" }>;
const OriginalClientWidth = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "clientWidth",
);
const OriginalScrollWidth = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "scrollWidth",
);

function TestConversationWorkspace({
  children,
  scrollBleed,
}: {
  readonly children: ReactNode;
  readonly scrollBleed: number;
}) {
  return (
    <ConversationWorkspace
      composer={<div data-conversation-composer />}
    >
      <style>{`[aria-label="会话消息"] { padding-bottom: ${scrollBleed}px; }`}</style>
      {children}
    </ConversationWorkspace>
  );
}

function render(ui: ReactElement, scrollBleed = 0) {
  return testingLibraryRender(ui, {
    wrapper: ({ children }) => (
      <TestConversationWorkspace scrollBleed={scrollBleed}>
        {children}
      </TestConversationWorkspace>
    ),
  });
}

function userScroll(scroller: HTMLElement, scrollTop: number) {
  fireEvent.wheel(scroller, {
    deltaY: scrollTop < scroller.scrollTop ? -1 : 1,
  });
  scroller.scrollTop = scrollTop;
  fireEvent.scroll(scroller);
}

function mockOverflowingTitle(text: string) {
  Object.defineProperties(HTMLElement.prototype, {
    clientWidth: {
      configurable: true,
      get() {
        return this.matches("[data-activity-title], [data-activity-title-line]") ? 80 : 0;
      },
    },
    scrollWidth: {
      configurable: true,
      get() {
        return this.textContent === text ? 160 : this.clientWidth;
      },
    },
  });
}

function observeConversationResize(selector = "[data-conversation-list]") {
  const observers = new Set<FakeResizeObserver>();

  class FakeResizeObserver {
    readonly callback: ResizeObserverCallback;
    readonly targets = new Set<Element>();

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
    }

    disconnect() {
      this.targets.clear();
      observers.delete(this);
    }

    observe(target: Element) {
      if (target.matches(selector)) {
        this.targets.add(target);
        observers.add(this);
      }
    }

    unobserve(target: Element) {
      this.targets.delete(target);
      if (this.targets.size === 0) observers.delete(this);
    }
  }

  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: FakeResizeObserver,
  });
  return () => {
    for (const observer of [...observers]) {
      if (observers.has(observer)) observer.callback([], observer as unknown as ResizeObserver);
    }
  };
}

function mockConversationContentBottom(
  contentDocumentBottom: () => number,
  viewportBottom: number,
) {
  const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      const scroller = this.closest<HTMLElement>('[aria-label="会话消息"]');
      if (this.getAttribute("aria-label") === "会话消息") {
        return {
          bottom: viewportBottom,
          height: viewportBottom,
          left: 0,
          right: 880,
          top: 0,
          width: 880,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        };
      }
      if (this.matches("[data-conversation-list]")) {
        const height = contentDocumentBottom();
        const bottom = height - (scroller?.scrollTop ?? 0);
        return {
          bottom,
          height,
          left: 0,
          right: 880,
          top: bottom - height,
          width: 880,
          x: 0,
          y: bottom - height,
          toJSON: () => ({}),
        };
      }
      return originalBoundingRect.call(this);
    });
}

function mockConversationRowHeight(rowHeight: () => number) {
  const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
  return vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      if (!this.matches('[data-row-type="segment"]')) {
        return originalBoundingRect.call(this);
      }
      const scroller = this.closest<HTMLElement>('[aria-label="会话消息"]');
      const top = Number(this.dataset.rowIndex) * rowHeight() - (scroller?.scrollTop ?? 0);
      return new DOMRect(0, top, 800, rowHeight());
    });
}

async function finishAnimationFrame() {
  await act(async () => {
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: OriginalResizeObserver,
  });
  if (OriginalClientWidth === undefined) {
    Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
  } else {
    Object.defineProperty(HTMLElement.prototype, "clientWidth", OriginalClientWidth);
  }
  if (OriginalScrollWidth === undefined) {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollWidth");
  } else {
    Object.defineProperty(HTMLElement.prototype, "scrollWidth", OriginalScrollWidth);
  }
});

const TURN = {
  completedAt: new Date(2026, 6, 19, 12, 20).getTime() / 1_000,
  durationMs: 1_500,
  id: "turn-1",
  items: [
    { id: "user", type: "userMessage", content: [{ type: "text", text: "请检查项目" }] },
    { id: "hook", type: "hookPrompt", fragments: [{ hookRunId: "run-1", text: "项目指导" }] },
    { id: "commentary", phase: "commentary", type: "agentMessage", text: "我会先检查关键路径" },
    { id: "plan", type: "plan", text: "1. 检查\n2. 验证" },
    { id: "reasoning", type: "reasoning", summary: ["检查关键路径"] },
    {
      aggregatedOutput: "全部通过",
      command: "pnpm test",
      commandActions: [],
      cwd: "/workspace/project",
      exitCode: 0,
      id: "command",
      status: "completed",
      type: "commandExecution",
    },
    {
      changes: [{ diff: "+hello", kind: { type: "update" }, path: "src/App.tsx" }],
      id: "file",
      status: "completed",
      type: "fileChange",
    },
    {
      arguments: { token: "hidden", query: "safe" },
      id: "mcp",
      server: "docs",
      status: "completed",
      tool: "search",
      type: "mcpToolCall",
    },
    { arguments: {}, id: "dynamic", status: "completed", tool: "render", type: "dynamicToolCall" },
    {
      agentsStates: {},
      id: "collab",
      receiverThreadIds: [],
      senderThreadId: "thread-1",
      status: "completed",
      tool: "spawnAgent",
      type: "collabAgentToolCall",
    },
    {
      agentPath: "reviewer",
      agentThreadId: "thread-2",
      id: "subagent",
      kind: "started",
      type: "subAgentActivity",
    },
    { id: "search", query: "Codex 协议", type: "webSearch" },
    { id: "image", path: "/remote/result.png", type: "imageView" },
    { durationMs: 2_000, id: "sleep", type: "sleep" },
    { id: "generation", result: "生成完成", status: "completed", type: "imageGeneration" },
    { id: "review-in", review: "检查变更", type: "enteredReviewMode" },
    { id: "review-out", review: "没有问题", type: "exitedReviewMode" },
    { id: "compact", type: "contextCompaction" },
    { id: "agent", phase: "final_answer", type: "agentMessage", text: "已经完成检查" },
  ],
  itemsView: "full",
  startedAt: new Date(2026, 6, 19, 12, 19).getTime() / 1_000,
  status: "completed",
} satisfies ThreadTurn;

const RESTORED = {
  metadata: {
    cliVersion: "1.0.0",
    createdAt: 100,
    cwd: "/workspace/project",
    ephemeral: false,
    id: "thread-1",
    modelProvider: "openai",
    preview: "检查项目",
    projectId: null,
    sessionId: "session-1",
    source: "appServer",
    status: { type: "idle" },
    turns: [TURN],
    updatedAt: 200,
  },
  modelSettings: { effort: "medium", model: "gpt-5" },
  turns: [TURN],
} satisfies RestoredThread;

describe("ConversationView", () => {
  it.each(["final_answer", "commentary"] as const)("异步提问 %s 使用结构化内容，按需定位后保持阅读位置", async phase => {
    const onReply = vi.fn(async () => true);
    const question = {
      id: "async-question", type: "agentMessage", delivery: "async",
      phase, text: "原始文本不重复展示",
      questions: [{ title: "选择说明方式", options: ["简洁", "详细"] }],
    } satisfies ThreadTurn["items"][number];
    const restored = { ...RESTORED, turns: [{ ...TURN, items: [TURN.items[0]!, question] }] };
    const view = render(<ConversationView restoredThread={restored} onReplyToAsyncQuestion={onReply} />);
    expect(screen.queryByText(question.text)).not.toBeInTheDocument();
    const message = screen.getByRole("region", { name: "异步提问" }).closest("article")!;
    const scroller = screen.getByRole("region", { name: "会话消息" });
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 600 },
      scrollHeight: { configurable: true, value: 2000 },
    });
    vi.spyOn(scroller, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, 800, 600));
    vi.spyOn(message, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 400 - scroller.scrollTop, 800, 200));
    scroller.scrollTop = 900;
    const request = { itemId: question.id, requestId: 1 };
    view.rerender(<ConversationView
      restoredThread={restored} onReplyToAsyncQuestion={onReply} questionLocationRequest={request}
    />);
    await waitFor(() => expect(message).toHaveFocus());
    expect(scroller.scrollTop).toBe(376);
    view.rerender(<ConversationView
      restoredThread={{ ...restored, turns: [{ ...TURN, items: [
        ...restored.turns[0]!.items,
        { id: "later", type: "agentMessage", text: "继续输出" },
      ] }] }}
      onReplyToAsyncQuestion={onReply} questionLocationRequest={request}
    />);
    expect(scroller.scrollTop).toBe(376);
    fireEvent.click(screen.getByRole("button", { name: "简洁" }));
    await waitFor(() => expect(onReply).toHaveBeenCalledWith("简洁"));
    const toggle = screen.getByRole("button", { name: "选择说明方式" });
    await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "false"));
    expect(screen.queryByRole("button", { name: "简洁" })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "简洁" })).toBeEnabled();
  });

  it("无结构化问题的异步消息沿用普通消息渲染", () => {
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [{ ...TURN, items: [{
      id: "async-text", type: "agentMessage", delivery: "async", text: "普通异步通知",
    }] }] }} />);
    expect(screen.getByText("普通异步通知")).toBeVisible();
    expect(screen.queryByRole("region", { name: "异步提问" })).not.toBeInTheDocument();
  });

  it("函数调用输出归入工作流并可展开查看", async () => {
    render(
      <ConversationView restoredThread={{
        ...RESTORED,
        turns: [{
          ...TURN,
          items: [TURN.items[0]!, {
            id: "function-output",
            type: "functionCallOutput",
            name: "check_workspace",
            output: "工作区检查完成",
          }],
        }],
      }} />,
    );
    expect(screen.queryByText("工作区检查完成")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /调用了 1 个工具/u }));
    const output = await screen.findByRole("button", { name: "工具结果 · check_workspace" });
    fireEvent.click(output);
    await waitFor(() => expect(screen.getByText("工作区检查完成")).toBeVisible());
  });

  it("文件 ID 图片显示为附件，不创建无效的图片 URL", () => {
    const create = vi.fn();
    render(
      <ConversationView
        blobUrlFactory={{ create, revoke: vi.fn() }}
        restoredThread={{
          ...RESTORED,
          turns: [{
            ...TURN,
            items: [{
              id: "user-file-image",
              type: "userMessage",
              content: [{ type: "image", fileId: "file-example" }],
            }],
          }],
        }}
      />,
    );
    expect(screen.getByText("图片附件")).toBeVisible();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it("通过活动组逐页加载摘要回合并在完成后移除加载入口", async () => {
    const user = TURN.items[0]!;
    const command = TURN.items.find(({ id }) => id === "command")!;
    const answer = TURN.items.at(-1)!;
    const summaryTurn = {
      ...TURN,
      items: [user, answer],
      itemsView: "summary" as const,
    } satisfies ThreadTurn;
    const onLoadTurnItemPage = vi.fn(async () => true);
    const { rerender } = render(
      <ConversationView
        onLoadTurnItemPage={onLoadTurnItemPage}
        restoredThread={{ ...RESTORED, turns: [summaryTurn] }}
      />,
    );

    expect(screen.getByText("请检查项目")).toBeVisible();
    expect(screen.getByText("已经完成检查")).toBeVisible();
    expect(screen.queryByText("pnpm test")).not.toBeInTheDocument();
    expect(screen.queryByText(/展开.*详细过程/u)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /查看处理过程/u }));
    expect(onLoadTurnItemPage).toHaveBeenCalledWith("turn-1");

    const partialTurn = {
      ...summaryTurn,
      clientItemsView: "partial" as const,
      items: [user, command, answer],
    } satisfies ThreadTurn;
    const partialPage = {
      items: [user, command],
      nextCursor: "next-items",
      complete: false,
      loading: false,
      error: false,
    } satisfies TurnItemPageState;
    rerender(
      <ConversationView
        onLoadTurnItemPage={onLoadTurnItemPage}
        restoredThread={{ ...RESTORED, turns: [partialTurn] }}
        turnItemPages={new Map([["turn-1", partialPage]])}
      />,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /运行了 1 条命令/u }))
        .toHaveAttribute("aria-expanded", "true");
    });
    await waitFor(() => expect(screen.getByText("运行了 pnpm test")).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "加载更多活动" }));
    expect(onLoadTurnItemPage).toHaveBeenCalledTimes(2);

    const completePage = {
      ...partialPage,
      items: TURN.items,
      nextCursor: null,
      complete: true,
    } satisfies TurnItemPageState;
    rerender(
      <ConversationView
        onLoadTurnItemPage={onLoadTurnItemPage}
        restoredThread={RESTORED}
        turnItemPages={new Map([["turn-1", completePage]])}
      />,
    );

    expect(screen.queryByRole("button", { name: /加载更多活动/u }))
      .not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /执行了 1 项操作|完成了/u })[0])
      .toHaveAttribute("aria-expanded", "true");

    rerender(
      <ConversationView
        onLoadTurnItemPage={onLoadTurnItemPage}
        restoredThread={{
          ...RESTORED,
          turns: [{ ...summaryTurn, itemsView: "full" as const }],
        }}
      />,
    );
    expect(document.querySelector("[data-activity-group]"))
      .toBeNull();
  });

  it("加载回合详情时只展开承载入口的活动组", async () => {
    const user = TURN.items[0]!;
    const answer = TURN.items.at(-1)!;
    const firstReasoning = {
      id: "first-reasoning",
      summary: ["检查实现"],
      type: "reasoning" as const,
    };
    const compaction = {
      id: "compaction-between-groups",
      type: "contextCompaction" as const,
    };
    const secondReasoning = {
      id: "second-reasoning",
      summary: ["验证行为"],
      type: "reasoning" as const,
    };
    const summaryTurn = {
      ...TURN,
      items: [
        user,
        firstReasoning,
        compaction,
        secondReasoning,
        answer,
      ],
      itemsView: "summary" as const,
    } satisfies ThreadTurn;
    const onLoadTurnItemPage = vi.fn(async () => true);
    const { rerender } = render(
      <ConversationView
        onLoadTurnItemPage={onLoadTurnItemPage}
        restoredThread={{ ...RESTORED, turns: [summaryTurn] }}
      />,
    );

    const workGroupHeader = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
    expect(workGroupHeader).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(workGroupHeader);
    const collapsedGroups = await screen.findAllByRole("button", { name: "已思考" });
    expect(collapsedGroups).toHaveLength(2);
    fireEvent.click(collapsedGroups[0]!);
    expect(onLoadTurnItemPage).toHaveBeenCalledWith("turn-1");

    const completePage = {
      items: summaryTurn.items,
      nextCursor: null,
      complete: true,
      loading: false,
      error: false,
    } satisfies TurnItemPageState;
    rerender(
      <ConversationView
        onLoadTurnItemPage={onLoadTurnItemPage}
        restoredThread={{
          ...RESTORED,
          turns: [{ ...summaryTurn, itemsView: "full" as const }],
        }}
        turnItemPages={new Map([["turn-1", completePage]])}
      />,
    );

    await waitFor(() => {
      const groups = screen.getAllByRole("button", { name: "已思考" });
      expect(groups[0]).toHaveAttribute("aria-expanded", "true");
      expect(groups[1]).toHaveAttribute("aria-expanded", "false");
    });
  });

  it("在活动组标题反馈首次加载状态并支持失败重试", () => {
    const user = TURN.items[0]!;
    const answer = TURN.items.at(-1)!;
    const summaryTurn = {
      ...TURN,
      items: [user, answer],
      itemsView: "summary" as const,
    } satisfies ThreadTurn;
    const onLoadTurnItemPage = vi.fn(async () => true);
    const { rerender } = render(
      <ConversationView
        onLoadTurnItemPage={onLoadTurnItemPage}
        restoredThread={{ ...RESTORED, turns: [summaryTurn] }}
        turnItemPages={new Map([["turn-1", {
          items: [],
          nextCursor: null,
          complete: false,
          loading: true,
          error: false,
        }]])}
      />,
    );

    const loadingGroup = screen.getByRole("button", {
      name: /查看处理过程.*正在加载/u,
    });
    expect(loadingGroup).toBeDisabled();
    expect(loadingGroup).toHaveAttribute("aria-busy", "true");

    rerender(
      <ConversationView
        onLoadTurnItemPage={onLoadTurnItemPage}
        restoredThread={{ ...RESTORED, turns: [summaryTurn] }}
        turnItemPages={new Map([["turn-1", {
          items: [],
          nextCursor: null,
          complete: false,
          loading: false,
          error: true,
        }]])}
      />,
    );

    const failedGroup = screen.getByRole("button", {
      name: /查看处理过程.*加载失败，点击重试/u,
    });
    expect(failedGroup).toBeEnabled();
    fireEvent.click(failedGroup);
    expect(onLoadTurnItemPage).toHaveBeenCalledWith("turn-1");
  });

  it("安全渲染用户问题 Markdown 并保留结构化输入", () => {
    const onOpenLink = vi.fn();
    const markdownTurn = {
      ...TURN,
      items: [
        {
          content: [
            {
              text: "# 检查范围\n\n**重点** [源码](src/App.tsx) <script>危险</script>",
              type: "text" as const,
            },
            { name: "README", path: "/workspace/README.md", type: "mention" as const },
            { type: "audio" as const, url: "data:audio/wav;base64,AAAA" },
            { path: "/workspace/recording.ogg", type: "localAudio" as const },
          ],
          id: "user-markdown",
          type: "userMessage" as const,
        },
        { id: "answer-markdown", phase: "final_answer" as const, text: "收到", type: "agentMessage" as const },
      ],
    } satisfies ThreadTurn;

    render(
      <ConversationView
        onOpenLink={onOpenLink}
        restoredThread={{ ...RESTORED, turns: [markdownTurn] }}
      />,
    );

    expect(screen.getByRole("heading", { name: "检查范围" })).toBeVisible();
    expect(screen.getByText("重点")).toBeVisible();
    expect(screen.getByText("危险")).toBeVisible();
    expect(document.querySelector("script")).toBeNull();
    expect(screen.getByText("@README")).toBeVisible();
    expect(screen.getByText("音频附件")).toBeVisible();
    expect(screen.getByText("recording.ogg")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "源码" }));
    expect(onOpenLink).toHaveBeenCalledWith("src/App.tsx");
  });

  it("只加载助手回答和无阶段历史中的可视化，不加载用户与进度消息中的引用", async () => {
    const text = '\uE200visualize\uE202{"path":"/workspace/view.html"}\uE201';
    const turn: ThreadTurn = {
      ...TURN,
      items: [
        { id: "u", type: "userMessage", content: [{ type: "text", text }] },
        { id: "c", type: "agentMessage", phase: "commentary", text },
        { id: "a", type: "agentMessage", phase: "final_answer", text },
        { id: "h", type: "agentMessage", text },
      ],
    };
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);
    expect(await screen.findAllByText(/无法加载可视化/u)).toHaveLength(2);
    fireEvent.click(document.querySelector<HTMLButtonElement>("[data-work-group-header]")!);
    await waitFor(() => expect(screen.getAllByText(text)).toHaveLength(2));
  });

  it("流式自动化引用闭合前不闪现原文，引用不到同回合记录时不猜测任务状态", () => {
    const text = '\uE200genui\uE202{"display_automation":{"automation_id":"Automation_1"}}\uE201';
    const view = (source: string) => (
      <ConversationView restoredThread={{ ...RESTORED, turns: [{
        ...TURN, status: "inProgress", items: [
          { id: "u", type: "userMessage", content: [{ type: "text", text }] },
          { id: "c", type: "agentMessage", phase: "commentary", text },
          { id: "a", type: "agentMessage", phase: "final_answer", text: "已安排\n" + source },
        ],
      }] }} />
    );
    const { rerender } = render(view(text.slice(0, 3)));
    const answer = document.querySelector("[data-item-id=a]")!;
    expect(answer).not.toHaveTextContent("\uE200");
    rerender(view(text.slice(0, -1)));
    expect(answer).not.toHaveTextContent("genui");
    rerender(view(text));
    expect(answer).toHaveTextContent("未找到此任务的记录");
    expect(answer).not.toHaveTextContent(/genui|已启用/u);
    fireEvent.click(document.querySelector<HTMLButtonElement>("[data-work-group-header]")!);
    expect(screen.getAllByText(text)).toHaveLength(2);
  });

  it("自动化卡片可见后分页读取历史、支持重试，保持处理过程折叠", () => {
    let intersect: (visible: boolean) => void;
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        intersect = (visible) => callback([{ isIntersecting: visible }]);
      }
      observe() {}
      disconnect() {}
    });
    const user = TURN.items[0]!;
    const answer = {
      id: "a", type: "agentMessage", phase: "final_answer",
      text: '\uE200genui\uE202{"display_automation":{"automation_id":"Automation_1"}}\uE201',
    } satisfies ThreadTurn["items"][number];
    const tool = {
      type: "mcpToolCall", id: "call", tool: "automations.create", server: "codex_apps", arguments: {},
      status: "completed", appContext: { connectorId: "connector_openai_automations" },
      result: { content: [], structuredContent: { structuredContent: { success: true, automation: {
        id: "Automation_1", title: "继续优化", schedule_status: "active", prompt: "不要公开的任务指令",
        default_timezone: "Asia/Taipei", next_run_time: "2026-12-30T09:26:00+08:00",
      } } } },
    } satisfies ThreadTurn["items"][number];
    const load = vi.fn(async () => true);
    const view = (page?: TurnItemPageState) => (
      <ConversationView
        onLoadTurnItemPage={load}
        turnItemPages={new Map(page ? [[TURN.id, page]] : [])}
        restoredThread={{ ...RESTORED, turns: [{
          ...TURN, itemsView: page?.complete ? "full" : "summary",
          items: page?.complete ? [user, tool, answer] : [user, answer],
        }] }}
      />
    );
    const { rerender } = render(view());
    intersect!(false);
    expect(load).not.toHaveBeenCalled();
    intersect!(true);
    expect(load).toHaveBeenCalledWith(TURN.id);
    expect(screen.getByText("正在加载任务记录…")).toBeVisible();
    const page = { items: [user], loading: false, complete: false, error: false, nextCursor: "next" };
    rerender(view(page));
    intersect!(true);
    expect(load).toHaveBeenCalledTimes(2);
    rerender(view({ ...page, error: true }));
    expect(screen.getByText("无法加载任务记录")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(load).toHaveBeenCalledTimes(3);
    rerender(view({ ...page, items: [user, tool, answer], complete: true, nextCursor: null }));
    const card = screen.getByRole("region", { name: "自动化任务" });
    expect(card).toHaveTextContent("继续优化");
    expect(card).toHaveTextContent("消息发送时 · 已启用");
    expect(card).toHaveTextContent("下次运行 2026-12-30 09:26 Asia/Taipei");
    expect(card).not.toHaveTextContent(/genui|Automation_1|不要公开/u);
    expect(document.querySelector("[data-activity-group-header]")).toHaveAttribute("aria-expanded", "false");
  });

  it("仅允许从已完成的最终回答执行 Shell 代码块", async () => {
    const onRunShellCommand = vi.fn(async () => true);
    const shellTurn = {
      ...TURN,
      items: [
        {
          id: "commentary-shell",
          phase: "commentary" as const,
          text: "```bash\necho commentary\n```",
          type: "agentMessage" as const,
        },
        {
          id: "answer-shell",
          phase: "final_answer" as const,
          text: [
            "```bash",
            "echo answer",
            "```",
            "",
            "```ts",
            "console.log('not shell')",
            "```",
          ].join("\n"),
          type: "agentMessage" as const,
        },
      ],
      status: "completed" as const,
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        onRunShellCommand={onRunShellCommand}
        restoredThread={{ ...RESTORED, turns: [shellTurn] }}
      />,
    );

    const trigger = screen.getByRole("button", { name: "执行 Shell 命令" });
    expect(screen.getAllByRole("button", { name: "执行 Shell 命令" }))
      .toHaveLength(1);
    fireEvent.click(trigger);
    fireEvent.click(
      within(screen.getByRole("alertdialog"))
        .getByRole("button", { name: "执行" }),
    );
    await waitFor(() =>
      expect(onRunShellCommand).toHaveBeenCalledWith("echo answer")
    );

    rerender(
      <ConversationView
        onRunShellCommand={onRunShellCommand}
        restoredThread={{
          ...RESTORED,
          turns: [{ ...shellTurn, status: "inProgress" }],
        }}
      />,
    );
    expect(screen.queryByRole("button", { name: "执行 Shell 命令" }))
      .not.toBeInTheDocument();
  });

  it("存在活动回合或 Shell 命令时禁用回答中的执行入口", () => {
    const shellTurn = {
      ...TURN,
      items: [{
        id: "answer-disabled-shell",
        phase: "final_answer" as const,
        text: "```zsh\npwd\n```",
        type: "agentMessage" as const,
      }],
      status: "completed" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        onRunShellCommand={vi.fn(async () => true)}
        restoredThread={{ ...RESTORED, turns: [shellTurn] }}
        shellCommandDisabled
      />,
    );

    expect(screen.getByRole("button", { name: "执行 Shell 命令" }))
      .toBeDisabled();
  });

  it("用户消息图片通过 Blob URL 显示缩略图并打开统一预览", async () => {
    const create = vi.fn(() => "blob:user-message-image");
    const revoke = vi.fn();
    const onOpenImage = vi.fn();
    const imageUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";
    const imageTurn = {
      ...TURN,
      items: [
        {
          content: [
            { type: "text" as const, text: "检查截图" },
            { type: "image" as const, url: imageUrl },
            {
              type: "image" as const,
              url: "data:image/svg+xml;base64,PHN2Zy8+",
            },
          ],
          id: "user-image",
          type: "userMessage" as const,
        },
      ],
    } satisfies ThreadTurn;

    const { unmount } = render(
      <ConversationView
        blobUrlFactory={{ create, revoke }}
        onOpenImage={onOpenImage}
        restoredThread={{ ...RESTORED, turns: [imageTurn] }}
      />,
    );

    const image = await screen.findByRole("img", { name: "粘贴图片.png" });
    expect(image).toHaveAttribute("src", "blob:user-message-image");
    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    fireEvent.click(screen.getByRole("button", { name: "预览粘贴图片.png" }));
    expect(onOpenImage).toHaveBeenCalledWith(imageUrl, "粘贴图片.png");
    expect(screen.getByText("图片附件不可预览")).toBeVisible();

    fireEvent.error(image);
    expect(screen.getByText("粘贴图片.png加载失败")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("img", { name: "粘贴图片.png" })).toHaveAttribute(
      "src",
      "blob:user-message-image",
    );
    expect(revoke).toHaveBeenCalledWith("blob:user-message-image");

    unmount();
    expect(revoke).toHaveBeenCalledTimes(2);
  });

  it("用户消息延迟图片按需加载、预留宽高比占位、失败可重试并支持点击预览", async () => {
    const create = vi.fn(() => "blob:deferred-user-image");
    const revoke = vi.fn();
    const onOpenImage = vi.fn();
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";
    const pngDataUrl = `data:image/png;base64,${pngBase64}`;
    const imageRef = {
      height: 400,
      index: 1,
      itemId: "user-deferred",
      sourceKey: "client-msg:0",
      turnId: "turn-1",
      width: 800,
    };
    const deferredTurn = {
      ...TURN,
      items: [
        {
          content: [
            { type: "text" as const, text: "查看延迟截图" },
            { imageRef, type: "image" as const },
          ],
          id: "user-deferred",
          type: "userMessage" as const,
        },
      ],
    } satisfies ThreadTurn;

    // 未传入加载回调时优雅降级为文本标签
    const fallbackView = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [deferredTurn] }}
      />,
    );
    expect(screen.getByText("图片附件")).toBeVisible();
    fallbackView.unmount();

    let resolveRetry!: (value: { url: string }) => void;
    const readRpc = vi
      .fn<ThreadImageClient["readThreadImage"]>()
      .mockImplementationOnce(() => ({
        epoch: 1,
        id: "img-1",
        result: Promise.reject(new Error("读取超时")),
        stage: "pending" as const,
      }))
      .mockImplementationOnce(() => ({
        epoch: 1,
        id: "img-2",
        result: new Promise<{ url: string }>((resolve) => {
          resolveRetry = resolve;
        }),
        stage: "pending" as const,
      }));
    const readThreadImage = createThreadImageLoader({ readThreadImage: readRpc });

    render(
      <ConversationView
        blobUrlFactory={{ create, revoke }}
        onOpenImage={onOpenImage}
        readThreadImage={readThreadImage}
        restoredThread={{ ...RESTORED, turns: [deferredTurn] }}
      />,
    );

    expect(readRpc).toHaveBeenCalledTimes(1);
    expect(readRpc).toHaveBeenCalledWith({
      index: 1,
      itemId: "user-deferred",
      sourceKey: "client-msg:0",
      threadId: RESTORED.metadata.id,
      turnId: "turn-1",
    });

    expect(await screen.findByText("读取超时")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(readRpc).toHaveBeenCalledTimes(2);

    const placeholder = screen.getByRole("status", { name: "正在加载图片" });
    expect(placeholder).toHaveAttribute("aria-busy", "true");
    expect(placeholder.style.aspectRatio).toBe("800 / 400");

    act(() => {
      resolveRetry({ url: pngDataUrl });
    });

    const image = await screen.findByRole("img", { name: "粘贴图片.png" });
    expect(image).toHaveAttribute("src", "blob:deferred-user-image");
    const previewButton = screen.getByRole("button", { name: "预览粘贴图片.png" });
    expect(previewButton.style.aspectRatio).toBe("800 / 400");
    fireEvent.click(previewButton);
    expect(onOpenImage).toHaveBeenCalledWith(pngDataUrl, "粘贴图片.png");
  });

  it("图片生成延迟图片仅在展开详情后按需加载，支持裸 Base64 图片、纯文本结果与失败重试", async () => {
    const create = vi.fn(() => "blob:deferred-generated-image");
    const revoke = vi.fn();
    const onOpenImage = vi.fn();
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";
    const pngDataUrl = `data:image/png;base64,${pngBase64}`;
    const generatedRef = {
      height: 1024,
      index: 0,
      itemId: "gen-deferred-1",
      turnId: "turn-gen",
      width: 1024,
    };
    const textRef = {
      index: 0,
      itemId: "gen-deferred-text",
      turnId: "turn-gen",
    };
    const genTurn = {
      durationMs: 2_000,
      id: "turn-gen",
      items: [
        {
          id: "gen-deferred-1",
          imageRef: generatedRef,
          status: "completed",
          type: "imageGeneration" as const,
        },
        {
          id: "gen-deferred-text",
          imageRef: textRef,
          status: "completed",
          type: "imageGeneration" as const,
        },
        {
          id: "answer-gen",
          phase: "final_answer" as const,
          text: "图片已生成",
          type: "agentMessage" as const,
        },
      ],
      status: "completed" as const,
    } satisfies ThreadTurn;

    let resolveImageRetry!: (value: { result: string }) => void;
    let imageAttempts = 0;
    const readRpc = vi.fn<ThreadImageClient["readThreadImage"]>((params) => {
      if (params.itemId === "gen-deferred-text") {
        return {
          epoch: 1,
          id: "gen-text",
          result: Promise.resolve({ result: "生成完成" }),
          stage: "pending" as const,
        };
      }
      imageAttempts += 1;
      if (imageAttempts === 1) {
        return {
          epoch: 1,
          id: "gen-fail",
          result: Promise.reject(new Error("图片读取失败")),
          stage: "pending" as const,
        };
      }
      return {
        epoch: 1,
        id: "gen-ok",
        result: new Promise<{ result: string }>((resolve) => {
          resolveImageRetry = resolve;
        }),
        stage: "pending" as const,
      };
    });
    const readThreadImage = createThreadImageLoader({ readThreadImage: readRpc });

    render(
      <ConversationView
        blobUrlFactory={{ create, revoke }}
        onOpenImage={onOpenImage}
        readThreadImage={readThreadImage}
        restoredThread={{ ...RESTORED, turns: [genTurn] }}
      />,
    );

    // 折叠状态下不提前请求
    expect(readRpc).not.toHaveBeenCalled();

    // 展开外层活动组后，图片生成详情仍处于折叠状态，依然不得提前请求
    fireEvent.click(screen.getByRole("button", { name: /生成了 2 张图片/u }));
    const disclosures = await screen.findAllByRole("button", {
      name: /图片生成/u,
    });
    expect(disclosures).toHaveLength(2);
    expect(readRpc).not.toHaveBeenCalled();

    // 展开第一项触发按需加载（先失败后重试）
    fireEvent.click(disclosures[0]!);
    await waitFor(() => expect(readRpc).toHaveBeenCalledTimes(1));
    expect(readRpc).toHaveBeenCalledWith({
      index: 0,
      itemId: "gen-deferred-1",
      threadId: RESTORED.metadata.id,
      turnId: "turn-gen",
    });
    await waitFor(() => expect(screen.getByText("图片读取失败")).toBeVisible());

    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(readRpc).toHaveBeenCalledTimes(2);
    const placeholder = screen.getByRole("status", { name: "正在加载生成图片" });
    expect(placeholder.style.aspectRatio).toBe("1024 / 1024");

    act(() => {
      resolveImageRetry({ result: pngBase64 });
    });

    const generatedImage = await screen.findByRole("img", { name: "生成图片.png" });
    expect(generatedImage).toHaveAttribute("src", "blob:deferred-generated-image");
    fireEvent.click(screen.getByRole("button", { name: "预览生成图片.png" }));
    expect(onOpenImage).toHaveBeenCalledWith(pngDataUrl, "生成图片.png");

    // 展开第二项返回普通文本结果时不报错并展示纯文本
    fireEvent.click(disclosures[1]!);
    await waitFor(() => expect(screen.getByText("生成完成")).toBeVisible());
    expect(readRpc).toHaveBeenCalledTimes(3);
  });

  it("覆盖全部持久化 ThreadItem 的稳定展示", async () => {
    render(
      <ConversationView
        restoredThread={RESTORED}
      />,
    );

    const workGroupHeader = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
    expect(workGroupHeader).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("已经完成检查")).toBeVisible();
    // 历史回合带最终回答时，本轮工作过程默认折叠，展开后完整展示进度说明与过程块
    expect(screen.queryByText("我会先检查关键路径")).not.toBeInTheDocument();
    fireEvent.click(workGroupHeader);
    await waitFor(() => expect(screen.getByText("我会先检查关键路径")).toBeVisible());
    expect(screen.getByText("我会先检查关键路径").closest("[data-commentary]")).not.toBeNull();

    const activityGroups = Array.from(
      document.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]"),
    );
    expect(activityGroups).toHaveLength(2);
    expect(getComputedStyle(activityGroups[0]!).position).toBe("static");
    for (const activityGroup of activityGroups) {
      expect(activityGroup).toHaveAttribute("aria-expanded", "false");
      fireEvent.click(activityGroup);
    }
    await waitFor(() => {
      for (const activityGroup of activityGroups) {
        expect(getComputedStyle(activityGroup).position).toBe("static");
      }
    });
    await waitFor(() => expect(screen.getByText("Hook 提示")).toBeVisible());
    fireEvent.click(await screen.findByRole("button", { name: /展开其余 \d+ 个步骤/u }));
    const commandHeading = await screen.findByRole("button", { name: "运行了 pnpm test" });
    fireEvent.click(commandHeading);
    await waitFor(() => {
      expect(getComputedStyle(commandHeading).position).toBe("static");
    });
    await waitFor(() => expect(screen.getByText("全部通过")).toBeVisible());

    await waitFor(() => {
      for (const text of [
        "请检查项目",
        "Hook 提示",
        "已经完成检查",
        "计划",
        "检查关键路径",
        "运行了 pnpm test",
        "Updated",
        "src/App.tsx",
        "MCP · docs / search · 完成",
        "工具 · client / render · 完成",
        "协作代理 · spawnAgent · 完成",
        "子代理 · started · reviewer",
        "网页搜索 · Codex 协议",
        "查看图片 · /remote/result.png",
        "等待 · 2.0 秒",
        "图片生成 · 完成",
        "进入审查模式",
        "退出审查模式",
        "上下文已压缩",
      ]) {
        expect(screen.getByText(text)).toBeVisible();
      }
    });
    expect(screen.queryByText("hidden")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {
      name: "MCP · docs / search · 完成",
    }));
    await waitFor(() => expect(screen.getByText(/••••••/u)).toBeVisible());
  });

  it("优先使用 commandActions 生成命令标题", async () => {
    mockOverflowingTitle("运行了 pnpm test");
    const commandTurn = {
      durationMs: 2_000,
      id: "turn-command-actions",
      items: [
        {
          content: [{ text: "检查命令", type: "text" as const }],
          id: "user-command-actions",
          type: "userMessage" as const,
        },
        {
          aggregatedOutput: "匹配结果",
          command: "cat src/App.tsx && rg expanded src",
          commandActions: [
            {
              command: "cat src/App.tsx",
              name: "App.tsx",
              path: "/workspace/project/src/App.tsx",
              type: "read" as const,
            },
            {
              command: "rg expanded src",
              path: "src",
              query: "expanded",
              type: "search" as const,
            },
          ],
          cwd: "/workspace/project",
          id: "command-recognized",
          status: "completed" as const,
          type: "commandExecution" as const,
        },
        {
          command: "/usr/bin/bash -lc 'pnpm test'",
          commandActions: [{ command: "pnpm test", type: "unknown" as const }],
          cwd: "/workspace/project",
          id: "command-unknown",
          status: "completed" as const,
          type: "commandExecution" as const,
        },
        {
          id: "answer-command-actions",
          phase: "final_answer" as const,
          text: "命令检查完成",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [commandTurn] }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /完成了 3 项操作/u }));
    const semanticCommand = await screen.findByRole("button", {
      name: "读取了 App.tsx · 搜索了 expanded · src",
    });
    const rawCommand = await screen.findByRole("button", { name: "运行了 pnpm test" });
    expect(semanticCommand).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(semanticCommand);
    await waitFor(() => expect(screen.getByText("匹配结果")).toBeVisible());
    expect(screen.getByText("cat src/App.tsx && rg expanded src")).toBeVisible();
    expect(screen.getByText("/workspace/project/src/App.tsx")).toBeVisible();
    expect(screen.queryByText("/workspace/project")).not.toBeInTheDocument();
    fireEvent.click(rawCommand);
    expect(rawCommand).toHaveAttribute("aria-expanded", "true");
    // 标题因单行截断未能完整呈现，展开后在详情区呈现命令卡片，标题自身仍保持单行截断标记
    expect(rawCommand.querySelector("[data-activity-title]")).toHaveAttribute("data-truncated", "true");
    await waitFor(() =>
      expect(screen.getByText("/usr/bin/bash -lc 'pnpm test'")).toBeVisible(),
    );
  });

  it("完整命令只在标题出现一次，无输出时仍可独立复制，出现输出后可直接展开", async () => {
    const writeText = vi.fn(async (_value: string) => undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const command: Command = {
      type: "commandExecution", id: "raw", status: "completed",
      command: "bash -lc 'pnpm test'", commandActions: [{ type: "unknown", command: "pnpm test" }],
      cwd: "/unused", exitCode: 0,
    };
    const view = (output: string) => <ConversationView restoredThread={{
      ...RESTORED, turns: [{ ...TURN, items: [{ ...command, aggregatedOutput: output }] }],
    }} />;
    const { rerender } = render(view("  "));
    fireEvent.click(screen.getByRole("button", { name: /运行了 1 条命令/u }));
    await waitFor(() => expect(screen.getByText("运行了 pnpm test")).toBeVisible());
    expect(screen.queryByRole("button", { name: "运行了 pnpm test" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "复制命令" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledExactlyOnceWith(command.command));
    rerender(view("全数通过"));
    const title = screen.getByRole("button", { name: "运行了 pnpm test" });
    fireEvent.click(title);
    await waitFor(() => expect(screen.getByText("全数通过")).toBeVisible());
    expect(screen.getAllByText(/pnpm test/u)).toHaveLength(1);
    expect(screen.queryByText(command.cwd)).toBeNull();
  });

  it("多行命令展开后在详情区展示命令卡片，部分解析的命令保留原始重定向", async () => {
    const raw: Command = {
      type: "commandExecution", id: "raw", status: "completed",
      command: "pwd\nls", commandActions: [], cwd: "/unused",
    };
    const redirected: Command = {
      ...raw, id: "redirect", command: "ls > files.txt",
      commandActions: [{ type: "unknown", command: "ls" }],
    };
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [{ ...TURN, items: [raw, redirected] }] }} />);
    fireEvent.click(screen.getByRole("button", { name: /运行了 2 条命令/u }));
    const multiline = await screen.findByRole("button", { name: /运行了 pwd\s+ls/u });
    fireEvent.click(multiline);
    expect(multiline).toHaveAttribute("aria-expanded", "true");
    const multilineDetail = await waitFor(() => {
      const detail = multiline.closest("section")?.querySelector<HTMLElement>("[data-activity-detail]");
      expect(detail).not.toBeNull();
      expect(within(detail!).getByText("2 行")).toBeVisible();
      return detail!;
    });
    fireEvent.click(within(multilineDetail).getByRole("button", { name: "展开" }));
    expect(multilineDetail.textContent).toContain("pwd\nls");
    fireEvent.click(screen.getByRole("button", { name: "运行了 ls" }));
    await waitFor(() => expect(screen.getByText("ls > files.txt")).toBeVisible());
  });

  it("将连续查看和搜索分别聚合，展开到单条才挂载命令与输出，异常独立呈现", async () => {
    const file: Command = {
      type: "commandExecution", id: "read", status: "completed", command: "cat readme",
      cwd: "/workspace", aggregatedOutput: "文件内容",
      commandActions: [{ type: "read", name: "readme", path: "/workspace/readme", command: "cat readme" }],
    };
    const search: Command = {
      ...file, id: "search", command: "rg title src",
      commandActions: [{ type: "search", path: "src", query: "title", command: "rg title src" }],
    };
    const turn: ThreadTurn = {
      ...TURN, status: "inProgress",
      items: [
        file,
        { id: "empty", type: "reasoning", summary: ["  <!-- -->  \n<!-- -->"] },
        { id: "draft", type: "agentMessage", phase: "commentary", text: " \n" },
        { ...file, id: "again" },
        {
          ...file, id: "list", command: "ls src",
          commandActions: [{ type: "listFiles", path: "src", command: "ls src" }],
        },
        { ...file, id: "error", exitCode: 2, aggregatedOutput: "\u001b[31m未找到文件\u001b[0m\n其他输出" },
        { ...file, id: "single" },
        { ...file, id: "declined", status: "declined" },
        search, { ...search, id: "search2" },
        { ...search, id: "no-path", commandActions: [{ type: "search", query: "title", command: "rg title" }] },
        { ...search, id: "unknown", commandActions: [{ type: "unknown", command: "ls" }] },
        { ...search, id: "mixed", commandActions: [...file.commandActions, ...search.commandActions] },
        { ...search, id: "running", status: "inProgress" },
      ],
    };
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);

    // 运行中过程块默认折叠，头部展示活跃动作
    const groupHeader = screen.getByRole("button", { name: /正在搜索 title/u });
    expect(groupHeader).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(groupHeader);

    await waitFor(() => expect(screen.getByText("读取 readme · 失败")).toBeVisible());
    expect(screen.queryByText("正在思考")).not.toBeInTheDocument();
    expect(screen.getByText("退出码 2 · 未找到文件")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /读取 readme · 失败/u }));
    await waitFor(() => expect(screen.getByText("退出码 2")).toBeVisible());
    await waitFor(() => expect(screen.getByText("未找到文件")).toBeVisible());
    expect(screen.queryByText("退出码 2 · 未找到文件")).toBeNull();
    expect(screen.getByText("读取 readme · 已取消")).toBeVisible();
    expect(screen.getByText("读取了 readme")).toBeVisible();
    expect(screen.getByText("搜索了 2 次")).toBeVisible();
    expect(screen.getByText("运行了 rg title")).toBeVisible();
    expect(screen.getByText("运行了 ls")).toBeVisible();
    expect(screen.getByText("读取了 readme · 搜索了 title · src")).toBeVisible();
    expect(screen.getByText("正在搜索 title · src")).toBeVisible();
    expect(screen.queryByText("浏览了 src")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "查看了 1 个目录和 1 个文件" }));
    const child = await screen.findByRole("button", { name: "浏览了 src" });
    expect(child).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("文件内容")).not.toBeInTheDocument();
    fireEvent.click(child);
    await waitFor(() => expect(screen.getByText("文件内容")).toBeVisible());
    expect(screen.getByText("ls src")).toBeVisible();
    expect(screen.queryByText("/workspace")).not.toBeInTheDocument();
  });

  it("无输出命令的审批只展示在对应回合的命令详情，不重复命令与目录", async () => {
    const workflow = new WorkflowHistory();
    const command = {
      id: "same", type: "commandExecution", command: "pnpm build", commandActions: [],
      status: "completed", cwd: "/workspace/project",
    } satisfies Command;
    const turns = ["t1", "t2"].map(id => ({ ...TURN, id, items: [command] }));
    workflow.begin({
      id: 1, method: "item/commandExecution/requestApproval",
      params: { threadId: RESTORED.metadata.id, turnId: "t2", itemId: "same", startedAtMs: 1, reason: "写入构建产物" },
    })!("resolved", { decision: "accept" });
    render(<ConversationView restoredThread={{ ...RESTORED, turns }} workflow={workflow} />);
    for (const block of screen.getAllByRole("button", { name: /运行了 1 条命令/u })) fireEvent.click(block);
    const header = await screen.findByRole("button", { name: "运行了 pnpm build" });
    expect(header.closest("[data-turn-id]")).toHaveAttribute("data-turn-id", "t2");
    fireEvent.click(header);
    await waitFor(() => expect(screen.getByText("写入构建产物")).toBeVisible());
    expect(screen.getByText("已允许")).toBeVisible();
    expect(screen.queryByText(command.command)).not.toBeInTheDocument();
    expect(screen.queryByText(command.cwd)).not.toBeInTheDocument();
  });

  it("后续回合的终端输入只在对应命令详情内出现，不按进程号或跨会话关联", async () => {
    const store = new ServerEventStore();
    const params = { threadId: "thread-1", turnId: "later", itemId: "read", processId: "79", stdin: "\u0003" };
    store.consume({ method: "item/commandExecution/terminalInteraction", params });
    store.consume({ method: "item/commandExecution/terminalInteraction", params: { ...params, threadId: "thread-2", stdin: "其他会话" } });
    const file: Command = {
      type: "commandExecution", id: "read", status: "completed", command: "cat a", cwd: "/workspace",
      commandActions: [{ type: "read", name: "a", path: "/workspace/a", command: "cat a" }],
    };
    const turn = { ...TURN, items: [
      file,
      { ...file, id: "next", processId: "79", commandActions: [{ type: "read", name: "b", path: "/workspace/b", command: "cat b" }] },
    ] } satisfies ThreadTurn;
    render(
      <ToolEventProvider threadId="thread-1" records={store.getSnapshot().records}>
        <ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />
      </ToolEventProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /读取了 2 个文件/u }));
    fireEvent.click(await screen.findByRole("button", { name: "读取了 2 个文件" }));
    fireEvent.click(await screen.findByRole("button", { name: "读取了 b" }));
    expect(screen.queryByText("终端输入")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "读取了 a" }));
    await waitFor(() => expect(screen.getByText("已发送 · 进程 79")).toBeVisible());
    expect(screen.getByLabelText("已发送的终端输入")).toHaveTextContent("⟦Ctrl+C：请求中断⟧");
    expect(screen.queryByText("其他会话")).not.toBeInTheDocument();
  });

  it("MCP 进度只在展开的详情里更新，完成时移除进度并保留用户的展开状态", async () => {
    const store = new ServerEventStore();
    const call = {
      type: "mcpToolCall", id: "mcp", status: "inProgress", server: "docs", tool: "search", arguments: {},
    } satisfies ThreadTurn["items"][number];
    const turn = { ...TURN, status: "inProgress", items: [call] } satisfies ThreadTurn;
    const renderEvents = () => (
      <ToolEventProvider threadId="thread-1" records={store.getSnapshot().records}>
        <ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />
      </ToolEventProvider>
    );
    const params = { threadId: "thread-1", turnId: turn.id, itemId: call.id, message: "已读取 1 页" };
    store.consume({ method: "item/mcpToolCall/progress", params });
    const view = render(renderEvents());
    fireEvent.click(screen.getByRole("button", { expanded: false }));
    const header = await screen.findByRole("button", { name: /MCP · docs \/ search/u });
    expect(screen.queryByText("已读取 1 页")).not.toBeInTheDocument();
    fireEvent.click(header);
    await waitFor(() => expect(screen.getByText("已读取 1 页")).toBeVisible());
    store.consume({ method: "item/mcpToolCall/progress", params: { ...params, message: "已读取 2 页" } });
    view.rerender(renderEvents());
    expect(screen.getByText("已读取 2 页")).toBeVisible();
    expect(screen.queryByText("已读取 1 页")).not.toBeInTheDocument();
    store.consume({ method: "item/completed", params: {
      threadId: "thread-1", turnId: turn.id, completedAtMs: 1, item: { ...call, status: "completed" },
    } });
    view.rerender(renderEvents());
    expect(screen.queryByText("MCP 工具进度")).not.toBeInTheDocument();
    expect(header).toHaveAttribute("aria-expanded", "true");
  });

  it("无命令输出的独立用户 Shell 也能查看自动审批结果，未指定目标的审查不附着", () => {
    const store = new ServerEventStore();
    const shell: Command = {
      type: "commandExecution", id: "shell", source: "userShell", status: "inProgress",
      cwd: "/workspace", command: "pnpm test", commandActions: [],
    };
    const review = {
      action: { type: "command" as const, command: shell.command, cwd: shell.cwd, source: "shell" as const },
      review: { status: "inProgress" as const }, targetItemId: shell.id, reviewId: "review",
      startedAtMs: 1, threadId: "thread-1", turnId: TURN.id,
    };
    store.consume({ method: "item/autoApprovalReview/started", params: review });
    store.consume({ method: "item/autoApprovalReview/started", params: { ...review, reviewId: "other", targetItemId: null } });
    const renderEvents = () => (
      <ToolEventProvider threadId="thread-1" records={store.getSnapshot().records}>
        <ConversationView restoredThread={{ ...RESTORED, turns: [{ ...TURN, items: [shell] }] }} />
      </ToolEventProvider>
    );
    const view = render(renderEvents());
    expect(screen.getByText("正在审查操作")).toBeVisible();
    store.consume({ method: "item/autoApprovalReview/completed", params: {
      ...review, decisionSource: "agent", completedAtMs: 2, review: { status: "denied", rationale: "权限不足" },
    } });
    view.rerender(renderEvents());
    expect(screen.getByText("操作被拒绝 · 权限不足")).toBeVisible();
    expect(screen.queryByText("正在审查操作")).not.toBeInTheDocument();
    store.consume({ method: "item/autoApprovalReview/completed", params: {
      ...review, reviewId: "retry", decisionSource: "agent", completedAtMs: 3, review: { status: "approved" },
    } });
    view.rerender(renderEvents());
    expect(screen.getByText("审查已通过")).toBeVisible();
  });

  it("相对路径按所属工作目录去重，最终回答前后的操作分开显示", () => {
    const read: Command = {
      type: "commandExecution", id: "a", status: "completed", command: "cat a", cwd: "/workspace/",
      commandActions: [{ type: "read", name: "a", path: "a", command: "cat a" }],
    };
    const turn: ThreadTurn = {
      ...TURN, status: "inProgress", items: [
        { ...read, id: "first" },
        { id: "answer", type: "agentMessage", phase: "final_answer", text: "结果" },
        read,
        { ...read, id: "b", cwd: "/another" },
        { ...read, id: "c", commandActions: [{ type: "read", name: "a", path: "/workspace/a", command: "cat a" }] },
      ],
    };
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);
    expect(screen.getByText("读取了 2 个文件")).toBeVisible();
    expect(document.querySelectorAll("[data-activity-group]")).toHaveLength(2);
  });

  it("空思考只在活动末尾暂时出现，进度说明与有标题的思考分隔同类操作", async () => {
    const read: Command = {
      type: "commandExecution", id: "a", status: "completed", command: "cat a", cwd: "/workspace",
      commandActions: [{ type: "read", name: "a", path: "/workspace/a", command: "cat a" }],
    };
    const turn: ThreadTurn = {
      ...TURN, status: "inProgress",
      items: [
        read,
        { id: "progress", type: "agentMessage", phase: "commentary", text: "先检查输入框" },
        { ...read, id: "b" },
        { id: "heading", type: "reasoning", summary: ["**确认菜单入口**\n\n<!-- -->"] },
        { ...read, id: "c" },
        { id: "waiting", type: "reasoning", summary: ["  "], content: ["<!-- -->"] },
      ],
    };
    const { rerender } = render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);
    // 进度说明直出，分隔前后两个过程块
    expect(screen.getByText("先检查输入框")).toBeVisible();
    const groups = Array.from(
      document.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]"),
    );
    expect(groups).toHaveLength(2);
    expect(groups[0]).toHaveAccessibleName(/读取了 1 个文件/u);
    expect(groups[1]).toHaveAccessibleName(/正在思考/u);
    fireEvent.click(groups[0]!);
    fireEvent.click(groups[1]!);
    await waitFor(() => expect(screen.getByText("确认菜单入口")).toBeVisible());
    expect(screen.getAllByText("读取了 a")).toHaveLength(3);
    expect(screen.getAllByText("正在思考").length).toBeGreaterThanOrEqual(1);
    rerender(<ConversationView restoredThread={{
      ...RESTORED,
      turns: [{ ...turn, status: "completed", items: [turn.items.at(-1)!] }],
    }} />);
    expect(document.querySelector("[data-activity-group]")).toBeNull();
  });

  it("流式追加同类命令不会折叠正在阅读的单条详情", async () => {
    const read: Command = {
      type: "commandExecution", id: "a", status: "completed", command: "cat a",
      cwd: "/workspace", aggregatedOutput: "已展开内容",
      commandActions: [{ type: "read", name: "a", path: "/workspace/a", command: "cat a" }],
    };
    const turn: ThreadTurn = { ...TURN, items: [read], status: "inProgress" };
    const { rerender } = render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);
    fireEvent.click(screen.getByRole("button", { name: /读取了 1 个文件/u }));
    const trigger = await screen.findByRole("button", { name: "读取了 a" });
    fireEvent.click(trigger);
    await waitFor(() => expect(screen.getByText("已展开内容")).toBeVisible());
    rerender(<ConversationView restoredThread={{
      ...RESTORED,
      turns: [{ ...turn, items: [read, { ...read, id: "b" }, { ...read, id: "c" }] }],
    }} />);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("已展开内容")).toBeVisible();
    expect(within(trigger.closest("[data-activity-group]")!).getByRole("button", { name: "读取了 1 个文件" })).toBeVisible();
  });

  it("连续图片在活动组展开时读取服务器文件，保留路径中的特殊字符并阻止自动加载外部地址", async () => {
    const onOpenLink = vi.fn();
    const client = {
      getMetadata: vi.fn(() => ({
        stage: "pending" as const, epoch: 1, id: 1,
        result: Promise.resolve({ isFile: true, isDirectory: false, isSymlink: false, createdAtMs: 0, modifiedAtMs: 0 }),
      })),
      readFile: vi.fn(() => ({
        stage: "pending" as const, epoch: 1, id: 2,
        result: Promise.resolve({ dataBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==" }),
      })),
    };
    const turn: ThreadTurn = {
      ...TURN, items: [
        { id: "pic1", type: "imageView", path: "./ui#1.png" },
        { id: "pic2", type: "imageView", path: "https://example.com/ui.png" },
      ],
    };
    const blob = vi.fn(() => "blob:preview");
    const revoke = vi.fn();
    vi.stubGlobal("URL", class extends URL {
      static override createObjectURL = blob;
      static override revokeObjectURL = revoke;
    });
    render(
      <MarkdownFileContext value={{ client, cwd: "/workspace" }}>
        <ConversationView onOpenLink={onOpenLink} restoredThread={{ ...RESTORED, turns: [turn] }} />
      </MarkdownFileContext>,
    );
    expect(client.readFile).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /查看了 2 张图片/u }));
    const group = await screen.findByRole("button", { name: "查看了 2 张图片" });
    expect(group).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(await screen.findByRole("button", { name: "查看图片：ui#1.png" }));
    expect(client.readFile).toHaveBeenCalledExactlyOnceWith("/workspace/ui#1.png");
    expect(blob).toHaveBeenCalledOnce();
    expect(onOpenLink).toHaveBeenCalledExactlyOnceWith("/workspace/ui%231.png");
    expect(screen.getByText("查看图片 · https://example.com/ui.png")).toBeVisible();
    fireEvent.click(group);
    await waitFor(() => expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:preview"));
  });

  it("查看图片活动遇到已清理的临时文件时显示温和缺失提示、不重复文件名且不提供重试", async () => {
    const client = {
      getMetadata: vi.fn(() => ({
        stage: "pending" as const, epoch: 1, id: 1,
        result: Promise.reject(new Error("No such file or directory (os error 2)")),
      })),
      readFile: vi.fn(),
    };
    const turn: ThreadTurn = {
      ...TURN, items: [
        { id: "missing-pic", type: "imageView", path: "/tmp/cleaned-shot.png" },
      ],
    };
    render(
      <MarkdownFileContext value={{ client, cwd: "/workspace" }}>
        <ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />
      </MarkdownFileContext>,
    );

    fireEvent.click(screen.getByRole("button", { name: /查看了 1 张图片/u }));
    const status = await screen.findByText("原文件已不存在");
    expect(status).toHaveAttribute("role", "status");
    const wrapper = status.parentElement;
    expect(wrapper).toHaveAttribute("data-image-status", "missing");
    expect(wrapper).not.toHaveAttribute("role", "status");
    expect(wrapper).toHaveAttribute("title", "/tmp/cleaned-shot.png");
    expect(screen.getAllByText(/cleaned-shot\.png/u)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "重试" })).not.toBeInTheDocument();
  });

  it("将用户 Shell 从 AI 活动组拆出并显示原始命令", async () => {
    const shellTurn = {
      durationMs: 3_000,
      id: "turn-user-shell",
      items: [
        {
          content: [{ text: "检查后运行测试", type: "text" as const }],
          id: "user-before-shell",
          type: "userMessage" as const,
        },
        {
          id: "reasoning-before-shell",
          summary: ["先检查测试配置"],
          type: "reasoning" as const,
        },
        {
          aggregatedOutput: "Test Files  73 passed",
          command: "/usr/bin/zsh -lc 'pnpm test -- --runInBand'",
          commandActions: [
            {
              command: "pnpm test -- --runInBand",
              name: "package.json",
              path: "/workspace/project/package.json",
              type: "read" as const,
            },
          ],
          cwd: "/workspace/project",
          durationMs: 1_500,
          exitCode: 0,
          id: "command-user-shell",
          source: "userShell" as const,
          status: "completed" as const,
          type: "commandExecution" as const,
        },
        {
          command: "git status --short",
          commandActions: [],
          cwd: "/workspace/project",
          id: "command-agent-after-shell",
          status: "completed" as const,
          type: "commandExecution" as const,
        },
        {
          id: "answer-after-shell",
          phase: "final_answer" as const,
          text: "测试已通过",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [shellTurn] }}
      />,
    );

    expect(document.querySelectorAll("[data-activity-group]")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "已思考" })).toBeVisible();
    expect(screen.getByRole("button", { name: "运行了 1 条命令" })).toBeVisible();
    const shellHeader = screen.getByRole("button", {
      name: "pnpm test -- --runInBand，已完成 · 1.5 秒",
    });
    const shellRecord = shellHeader.closest("section");
    expect(shellRecord).not.toBeNull();
    expect(shellRecord).not.toHaveAttribute("data-activity-group");
    expect(within(shellRecord!).getByText("pnpm test -- --runInBand")).toBeVisible();
    expect(within(shellRecord!).queryByText(/你执行的 Shell/u)).not.toBeInTheDocument();
    expect(within(shellRecord!).queryByText(/\/usr\/bin\/zsh/u)).not.toBeInTheDocument();
    expect(screen.queryByText("读取了 package.json")).not.toBeInTheDocument();
    expect(shellHeader).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Test Files\s+73 passed/u)).toBeVisible();

    fireEvent.click(shellHeader);
    expect(shellHeader).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => {
      expect(screen.queryByText(/Test Files\s+73 passed/u)).not.toBeInTheDocument();
    });
  });

  it("已完成的独立用户 Shell 不显示空活动组并默认展开", () => {
    const shellTurn = {
      durationMs: 480,
      id: "turn-completed-user-shell",
      items: [
        {
          aggregatedOutput: "/workspace/project",
          command: "pwd",
          commandActions: [],
          cwd: "/workspace/project",
          durationMs: 480,
          exitCode: 0,
          id: "command-completed-user-shell",
          source: "userShell" as const,
          status: "completed" as const,
          type: "commandExecution" as const,
        },
      ],
      itemsView: "notLoaded" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [shellTurn] }}
      />,
    );

    expect(document.querySelector("[data-activity-group]")).toBeNull();
    const shellHeader = screen.getByRole("button", {
      name: "pwd，已完成 · 480 毫秒",
    });
    expect(shellHeader).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("/workspace/project")).toBeVisible();
  });

  it("运行中的用户 Shell 默认展开并显示运行状态", () => {
    const shellTurn = {
      id: "turn-running-user-shell",
      items: [
        {
          aggregatedOutput: "正在编译",
          command: "pnpm build",
          commandActions: [],
          cwd: "/workspace/project",
          durationMs: 12_000,
          id: "command-running-user-shell",
          source: "userShell" as const,
          status: "inProgress" as const,
          type: "commandExecution" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [shellTurn] }}
      />,
    );

    expect(document.querySelector("[data-activity-group]")).toBeNull();
    const shellHeader = screen.getByRole("button", {
      name: "pnpm build，正在运行 · 12 秒",
    });
    expect(shellHeader).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("正在编译")).toBeVisible();
  });

  it("思考摘要逐行渲染并在存在内容或标题省略时支持展开", async () => {
    mockOverflowingTitle("仅有摘要");
    const onOpenLink = vi.fn();
    const reasoningTurn = {
      durationMs: 1_000,
      id: "turn-reasoning-disclosure",
      items: [
        {
          content: [{ text: "查看思考", type: "text" as const }],
          id: "user-reasoning-disclosure",
          type: "userMessage" as const,
        },
        {
          id: "reasoning-summary-only",
          summary: ["仅有摘要"],
          type: "reasoning" as const,
        },
        {
          id: "reasoning-short-summary",
          summary: ["短摘要"],
          type: "reasoning" as const,
        },
        {
          content: ["# 完整思考内容", "- 第一项\n- 第二项\n\n[资料](https://example.com/reasoning)"],
          id: "reasoning-with-content",
          summary: ["**分析**", "`关键路径`"],
          type: "reasoning" as const,
        },
        {
          content: ["没有摘要的思考内容"],
          id: "reasoning-content-only",
          type: "reasoning" as const,
        },
        {
          id: "answer-reasoning-disclosure",
          phase: "final_answer" as const,
          text: "思考检查完成",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        onOpenLink={onOpenLink}
        restoredThread={{ ...RESTORED, turns: [reasoningTurn] }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "已思考" }));
    await waitFor(() => expect(screen.getByText("仅有摘要")).toBeVisible());
    expect(screen.queryByRole("button", { name: "短摘要" })).not.toBeInTheDocument();
    const summaryOnly = await screen.findByRole("button", { name: "仅有摘要" });
    expect(summaryOnly.querySelector("[data-activity-title-line]")).toHaveAttribute("data-truncated", "true");
    fireEvent.click(summaryOnly);
    expect(summaryOnly).toHaveAttribute("aria-expanded", "true");
    // 标题行始终保持单行渐隐，溢出且无正文时在详情区展示完整摘要
    expect(summaryOnly.querySelector("[data-activity-title-line]")).toHaveAttribute("data-truncated", "true");
    await waitFor(() => {
      const detail = summaryOnly.closest("section")?.querySelector<HTMLElement>("[data-activity-detail]");
      expect(detail).not.toBeNull();
      expect(detail).toHaveTextContent("仅有摘要");
    });
    const summarizedReasoning = screen.getByRole("button", { name: "分析 关键路径" });
    expect(within(summarizedReasoning).getByText("分析").tagName).toBe("STRONG");
    expect(within(summarizedReasoning).getByText("关键路径").tagName).toBe("CODE");
    expect(summarizedReasoning.querySelectorAll("[data-activity-title-line]")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "思考内容" })).toBeVisible();
    fireEvent.click(summarizedReasoning);
    await waitFor(() => expect(screen.getByRole("heading", { name: "完整思考内容" })).toBeVisible());
    const reasoningDetail = screen.getByRole("heading", {
      name: "完整思考内容",
    }).closest<HTMLElement>("[data-activity-detail]");
    if (reasoningDetail === null) {
      throw new Error("缺少思考活动详情");
    }
    expect(within(reasoningDetail).queryByText("分析")).not.toBeInTheDocument();
    expect(within(reasoningDetail).queryByText("关键路径")).not.toBeInTheDocument();
    expect(screen.getByText("第一项").closest("ul")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "资料" }));
    expect(onOpenLink).toHaveBeenCalledWith("https://example.com/reasoning");
  });

  it("文件变更按文件显示状态、完整路径入口和增删行数", async () => {
    const onOpenDiff = vi.fn();
    const movedDiff = "--- a/src/from.ts\n+++ b/src/to.ts\n-old\n+new";
    const fileTurn = {
      durationMs: 1_000,
      id: "turn-file-changes",
      items: [
        {
          content: [{ text: "修改文件", type: "text" as const }],
          id: "user-file-changes",
          type: "userMessage" as const,
        },
        {
          changes: [
            { diff: "one\ntwo\n", kind: { type: "add" as const }, path: "src/new.ts" },
            {
              diff: "--- a/src/existing.ts\n+++ b/src/existing.ts\n-old\n+new",
              kind: { type: "update" as const },
              path: "src/existing.ts",
            },
            { diff: "gone\n", kind: { type: "delete" as const }, path: "src/old.ts" },
            {
              diff: movedDiff,
              kind: { move_path: "src/to.ts", type: "update" as const },
              path: "src/from.ts",
            },
            {
              diff: "GIT binary patch",
              kind: { type: "update" as const },
              path: "assets/result.png",
            },
          ],
          id: "file-changes",
          status: "completed" as const,
          type: "fileChange" as const,
        },
        {
          id: "answer-file-changes",
          phase: "final_answer" as const,
          text: "文件修改完成",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        onOpenDiff={onOpenDiff}
        restoredThread={{ ...RESTORED, turns: [fileTurn] }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /更新了 5 个文件/u }));
    const added = await screen.findByRole("button", { name: "Added src/new.ts +2" });
    expect(added).not.toHaveAttribute("aria-expanded");
    expect(screen.getByRole("button", {
      name: "Updated src/existing.ts +1 −1",
    })).toBeVisible();
    expect(screen.getByRole("button", { name: "Deleted src/old.ts −1" })).toBeVisible();
    expect(screen.getByRole("button", {
      name: "Updated assets/result.png",
    })).toBeVisible();
    const moved = screen.getByRole("button", {
      name: "Moved src/from.ts → src/to.ts +1 −1",
    });
    fireEvent.click(moved);
    expect(onOpenDiff).toHaveBeenCalledWith("src/to.ts", movedDiff);
  });

  it("运行中过程块默认折叠，最终回答开始时平滑封口且不强行收起用户手动展开的块", async () => {
    const runningTurn = {
      ...TURN,
      completedAt: null,
      items: TURN.items.filter(
        (item) =>
          (item.type !== "agentMessage" || item.phase !== "final_answer") &&
          item.type !== "enteredReviewMode" &&
          item.type !== "exitedReviewMode" &&
          item.type !== "contextCompaction",
      ),
      status: "inProgress" as const,
    };
    const runningThread = {
      ...RESTORED,
      metadata: { ...RESTORED.metadata, turns: [runningTurn] },
      turns: [runningTurn],
    } satisfies RestoredThread;
    const { rerender } = render(
      <ConversationView
        restoredThread={runningThread}
      />,
    );

    const headers = Array.from(
      document.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]"),
    );
    expect(headers).toHaveLength(2);
    // 默认折叠，即使处于运行中
    expect(headers[0]).toHaveAttribute("aria-expanded", "false");
    expect(headers[1]).toHaveAttribute("aria-expanded", "false");
    expect(headers[1]).toHaveAttribute("data-running", "true");
    // 进度说明正文直出
    expect(screen.getByText("我会先检查关键路径")).toBeVisible();

    // 用户手动展开第一个过程块
    fireEvent.click(headers[0]!);
    expect(headers[0]).toHaveAttribute("aria-expanded", "true");

    const finalAnswerTurn = {
      ...runningTurn,
      items: TURN.items,
    } satisfies ThreadTurn;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [finalAnswerTurn] }}
      />,
    );

    const updatedHeaders = Array.from(
      document.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]"),
    );
    // 用户手动展开的块保持展开；未展开的块封口为静态摘要
    expect(updatedHeaders[0]).toHaveAttribute("aria-expanded", "true");
    expect(updatedHeaders[1]).toHaveAttribute("aria-expanded", "false");
    expect(updatedHeaders[1]).not.toHaveAttribute("data-running");
    expect(screen.getByText("已经完成检查")).toBeVisible();
  });

  it.each(["最终回答", "回合完成"] as const)(
    "最终回答后新增过程块独立计时，直到下一次%s才封口为静态摘要",
    async (ending) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-09-25T10:00:00Z"));
      const baseNow = Date.now();
      const answeringTurn = {
        id: "turn-resumed-work",
        items: [
          { id: "user-resumed-work", type: "userMessage", content: [{ type: "text", text: "检查项目" }] },
          {
            id: "reasoning-before-answer",
            type: "reasoning",
            summary: ["检查已完成"],
            startedAtMs: baseNow - 5_000,
            completedAtMs: baseNow,
          },
          { id: "first-answer", type: "agentMessage", phase: "final_answer", text: "第一阶段结果" },
        ],
        itemsView: "full",
        startedAt: baseNow / 1_000 - 5,
        status: "inProgress",
      } satisfies ThreadTurn;
      const { rerender } = render(
        <ConversationView restoredThread={{ ...RESTORED, turns: [answeringTurn] }} />,
      );
      const previousGroup = screen.getByRole("button", { name: "思考了 5s" });
      expect(previousGroup).toHaveAttribute("aria-expanded", "false");

      await act(() => vi.advanceTimersByTimeAsync(1_000));
      const resumedTurn = {
        ...answeringTurn,
        items: [
          ...answeringTurn.items,
          {
            id: "reasoning-after-answer",
            type: "reasoning",
            summary: ["继续验证结果"],
            startedAtMs: Date.now(),
          },
        ],
      } satisfies ThreadTurn;
      rerender(
        <ConversationView restoredThread={{ ...RESTORED, turns: [resumedTurn] }} />,
      );

      const resumedGroup = screen.getByRole("button", { name: /正在思考/u });
      expect(resumedGroup).toHaveAttribute("aria-expanded", "false");
      expect(resumedGroup).toHaveAttribute("data-running", "true");
      expect(previousGroup).toHaveAttribute("aria-expanded", "false");
      expect(screen.getByText("第一阶段结果")).toBeVisible();

      await act(() => vi.advanceTimersByTimeAsync(1_000));
      expect(resumedGroup).toHaveAccessibleName(/正在思考.*1s/u);

      const finishedTurn: ThreadTurn = ending === "最终回答"
        ? {
            ...resumedTurn,
            items: [
              ...resumedTurn.items,
              { id: "second-answer", type: "agentMessage", phase: "final_answer", text: "验证结束" },
            ],
          }
        : { ...resumedTurn, status: "completed", durationMs: 7_000 };
      rerender(
        <ConversationView restoredThread={{ ...RESTORED, turns: [finishedTurn] }} />,
      );

      expect(resumedGroup).toHaveAttribute("aria-expanded", "false");
      expect(resumedGroup).not.toHaveAttribute("data-running");
      expect(resumedGroup).toHaveAccessibleName("已思考");
      expect(screen.getByText("第一阶段结果")).toBeVisible();
      if (ending === "最终回答") {
        expect(screen.getByText("验证结束")).toBeVisible();
      }
    },
  );

  it("恢复最终回答后的空思考占位，工具到达后切换为动作摘要并尊重用户展开选择", async () => {
    const thinkingTurn = {
      id: "turn-thinking-after-answer",
      items: [
        { id: "user-thinking-after-answer", type: "userMessage", content: [{ type: "text", text: "继续检查" }] },
        { id: "thinking-before-answer", type: "reasoning" },
        { id: "answer-before-thinking", type: "agentMessage", phase: "final_answer", delivery: "async", text: "阶段结果已发送" },
        { id: "thinking-after-answer", type: "reasoning" },
      ],
      itemsView: "full",
      status: "inProgress",
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView restoredThread={{ ...RESTORED, turns: [thinkingTurn] }} />,
    );

    const group = screen.getByRole("button", { name: "正在思考" });
    expect(group).toHaveAttribute("aria-expanded", "false");
    expect(group).toHaveAttribute("data-running", "true");
    expect(screen.getByText("阶段结果已发送")).toBeVisible();

    const commandTurn = {
      ...thinkingTurn,
      items: [
        ...thinkingTurn.items,
        {
          id: "command-after-answer",
          type: "commandExecution",
          command: "pnpm test",
          commandActions: [],
          cwd: "/workspace/project",
          status: "inProgress",
        },
      ],
    } satisfies ThreadTurn;
    rerender(
      <ConversationView restoredThread={{ ...RESTORED, turns: [commandTurn] }} />,
    );

    expect(group).toHaveAccessibleName("正在运行 pnpm test");
    expect(group).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(screen.getByText("正在运行 pnpm test", { selector: "[data-activity-title]" })).toBeVisible());
    expect(screen.queryByText("正在思考")).not.toBeInTheDocument();

    fireEvent.click(group);
    expect(group).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(screen.queryByText("正在运行 pnpm test", { selector: "[data-activity-title]" })).not.toBeInTheDocument());

    rerender(
      <ConversationView restoredThread={{
        ...RESTORED,
        turns: [{
          ...commandTurn,
          items: commandTurn.items.map((item) => item.type === "commandExecution"
            ? { ...item, status: "completed" as const }
            : item),
        }],
      }} />,
    );
    expect(group).toHaveAccessibleName("运行了 1 条命令");
    expect(group).toHaveAttribute("aria-expanded", "false");
  });

  it("最终回答开始时仍有运行中命令的过程块保留运行中命令计数且不标为已完成", async () => {
    const runningTurn = {
      id: "turn-running-command-collapse",
      items: [
        {
          content: [{ text: "运行命令", type: "text" as const }],
          id: "user-running-command-collapse",
          type: "userMessage" as const,
        },
        {
          id: "reasoning-running-command-collapse",
          summary: ["等待命令完成"],
          type: "reasoning" as const,
        },
        {
          aggregatedOutput: "仍在运行",
          command: "pnpm test",
          commandActions: [],
          cwd: "/workspace/project",
          id: "command-running-command-collapse",
          status: "inProgress" as const,
          type: "commandExecution" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [runningTurn] }}
      />,
    );
    const activityGroup = screen.getByRole("button", {
      name: "正在运行 pnpm test",
    });
    expect(activityGroup).toHaveAttribute("aria-expanded", "false");

    const answeringTurn = {
      ...runningTurn,
      items: [
        ...runningTurn.items,
        {
          id: "answer-running-command-collapse",
          phase: "final_answer" as const,
          text: "命令仍在后台运行",
          type: "agentMessage" as const,
        },
      ],
    } satisfies ThreadTurn;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [answeringTurn] }}
      />,
    );

    const sealedGroup = screen.getByRole("button", {
      name: "1 个命令正在运行",
    });
    expect(sealedGroup).toHaveAttribute("aria-expanded", "false");
    expect(sealedGroup).toHaveAttribute("data-running", "true");
    expect(screen.getByText("命令仍在后台运行")).toBeVisible();
  });

  it.each(["按钮", "滚轮", "键盘", "触摸惯性", "滚动条", "异步回答"])("最终回答开始时暂停，通过%s回到底部后继续跟随回答和工具执行", async (resumeWith) => {
    const viewportHeight = 600;
    let contentHeight = 1_800;
    let finalAnswerDocumentTop = 1_700;
    let contentResize: (() => void) | null = null;
    const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
    const originalClientHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientHeight",
    )?.get;
    const originalScrollHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollHeight",
    )?.get;

    class FakeResizeObserver {
      readonly callback: ResizeObserverCallback;

      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }

      disconnect() {}

      observe(target: Element) {
        if (target.matches("[data-conversation-list]")) {
          contentResize = () =>
            this.callback([], this as unknown as ResizeObserver);
        }
      }

      unobserve() {}
    }

    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      value: FakeResizeObserver,
    });
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("aria-label") === "会话消息"
          ? viewportHeight
          : originalClientHeight?.call(this) ?? 0;
      });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute("aria-label") !== "会话消息") {
          return originalScrollHeight?.call(this) ?? 0;
        }
        const floor = this.querySelector<HTMLElement>(
          '[data-running-turn-floor="true"]',
        );
        const naturalHeight = 28 + contentHeight;
        return floor === null
          ? naturalHeight + 32
          : Math.max(naturalHeight, Number.parseFloat(floor.style.minHeight));
      });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        const scroller = this.closest<HTMLElement>('[aria-label="会话消息"]');
        const scrollTop = scroller?.scrollTop ?? 0;
        if (this.getAttribute("aria-label") === "会话消息") {
          return {
            bottom: viewportHeight,
            height: viewportHeight,
            left: 0,
            right: 880,
            top: 0,
            width: 880,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          };
        }
        if (this.matches("[data-conversation-list]")) {
          return {
            bottom: 28 + contentHeight - scrollTop,
            height: contentHeight,
            left: 0,
            right: 880,
            top: 28 - scrollTop,
            width: 880,
            x: 0,
            y: 28 - scrollTop,
            toJSON: () => ({}),
          };
        }
        if (this.matches("[data-activity-group-header]")) {
          return {
            bottom: 136 - scrollTop,
            height: 36,
            left: 0,
            right: 880,
            top: 100 - scrollTop,
            width: 880,
            x: 0,
            y: 100 - scrollTop,
            toJSON: () => ({}),
          };
        }
        if (this.matches("[data-user-message]")) {
          return {
            bottom: 102 - scrollTop,
            height: 50,
            left: 0,
            right: 680,
            top: 52 - scrollTop,
            width: 680,
            x: 0,
            y: 52 - scrollTop,
            toJSON: () => ({}),
          };
        }
        if (
          this.matches(
            '[data-item-id="answer-final-position"][data-final-answer="true"]',
          )
        ) {
          return {
            bottom: finalAnswerDocumentTop + 50 - scrollTop,
            height: 50,
            left: 0,
            right: 880,
            top: finalAnswerDocumentTop - scrollTop,
            width: 880,
            x: 0,
            y: finalAnswerDocumentTop - scrollTop,
            toJSON: () => ({}),
          };
        }
        return originalBoundingRect.call(this);
      });

    const runningTurn = {
      id: "turn-final-position",
      items: [
        {
          content: [{ text: "检查最终回答定位", type: "text" as const }],
          id: "user-final-position",
          type: "userMessage" as const,
        },
        {
          id: "reasoning-final-position",
          summary: ["很长的运行中活动"],
          type: "reasoning" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [runningTurn] }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollTop = 0;
    Object.defineProperty(scroller, "scrollTop", {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = Math.min(
          value,
          Math.max(0, scroller.scrollHeight - scroller.clientHeight),
        );
      },
    });
    await act(async () => {
      await new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });
    });
    userScroll(scroller, 800);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

    const questioningTurn = {
      ...runningTurn,
      items: [...runningTurn.items, {
        id: "async-question-before-answer", type: "agentMessage" as const,
        phase: "final_answer" as const, delivery: "async" as const,
        text: "你希望怎么继续？",
        questions: [{ title: "你希望怎么继续？", options: ["继续检查", "先看结果"] }],
      }],
    } satisfies ThreadTurn;
    rerender(<ConversationView restoredThread={{ ...RESTORED, turns: [questioningTurn] }} />);
    act(() => contentResize?.());
    expect(scroller.scrollTop).toBe(800);
    expect(scroller.querySelector("[data-activity-group]"))
      .toHaveAttribute("data-expanded", "false");

    const answeringTurn = {
      ...runningTurn,
      items: [
        ...questioningTurn.items,
        {
          id: "answer-final-position",
          phase: "final_answer" as const,
          ...(resumeWith === "异步回答" ? { delivery: "async" as const } : {}),
          text: "最终回答开始",
          type: "agentMessage" as const,
        },
      ],
    } satisfies ThreadTurn;
    contentHeight = 500;
    finalAnswerDocumentTop = 400;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [answeringTurn] }}
      />,
    );

    const question = screen.getByText("检查最终回答定位").closest<HTMLElement>(
      "[data-user-message]",
    );
    await waitFor(() => expect(question?.getBoundingClientRect().top).toBe(52));
    expect(scroller.scrollTop).toBe(0);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();

    act(() => contentResize?.());
    // 原生滚动事件只能更新底部位置，不能恢复跟随
    fireEvent.scroll(scroller);

    await waitFor(() => expect(question?.getBoundingClientRect().top).toBe(52));
    expect(scroller.scrollTop).toBe(0);
    expect(scroller.scrollTop).toBe(
      scroller.scrollHeight - scroller.clientHeight,
    );
    await waitFor(() =>
      expect(scroller.querySelector("[data-activity-group]"))
        .toHaveAttribute("data-content-mounted", "false")
    );
    act(() => contentResize?.());

    contentHeight = 1_000;
    finalAnswerDocumentTop = 900;
    act(() => contentResize?.());

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible()
    );
    expect(scroller.scrollTop).toBe(0);

    switch (resumeWith) {
      case "滚轮":
        userScroll(scroller, 428);
        break;
      case "键盘":
        fireEvent.keyDown(scroller, { key: "End" });
        scroller.scrollTop = 428;
        fireEvent.scroll(scroller);
        break;
      case "触摸惯性": {
        // jsdom 没有 TouchList，用原生事件携带浏览器的 item() 接口
        for (const [type, clientY] of [["touchstart", 200], ["touchmove", 100]] as const) {
          const event = new Event(type, { bubbles: true });
          Object.defineProperty(event, "touches", {
            value: { item: () => ({ clientX: 100, clientY }) },
          });
          fireEvent(scroller, event);
        }
        scroller.scrollTop = 100;
        fireEvent.scroll(scroller);
        fireEvent.touchEnd(scroller);
        scroller.scrollTop = 428;
        fireEvent.scroll(scroller);
        break;
      }
      case "滚动条":
        Object.defineProperties(scroller, {
          clientWidth: { configurable: true, value: 865 },
          offsetWidth: { configurable: true, value: 880 },
        });
        fireEvent.pointerDown(scroller, { pointerType: "mouse", clientX: 875 });
        scroller.scrollTop = 428;
        fireEvent.scroll(scroller);
        fireEvent.pointerUp(window);
        break;
      default:
        fireEvent.click(screen.getByRole("button", { name: "回到底部" }));
    }
    expect(scroller.scrollTop).toBe(428);

    contentHeight = 1_200;
    finalAnswerDocumentTop = 1_100;
    act(() => contentResize?.());

    expect(scroller.scrollTop).toBe(1_028);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();

    const resumedTurn = {
      ...answeringTurn,
      items: [
        ...answeringTurn.items,
        { id: "thinking-after-answer", type: "reasoning" as const, summary: ["继续检查"] },
        {
          id: "command-after-answer",
          type: "commandExecution" as const,
          command: "pnpm test",
          commandActions: [],
          cwd: "/workspace/project",
          status: "inProgress" as const,
        },
      ],
    } satisfies ThreadTurn;
    contentHeight = 1_600;
    rerender(<ConversationView restoredThread={{ ...RESTORED, turns: [resumedTurn] }} />);
    expect(scroller.scrollTop).toBe(1_428);

    userScroll(scroller, 600);
    contentHeight = 1_800;
    act(() => contentResize?.());
    expect(scroller.scrollTop).toBe(600);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
  });

  it.each(["自动跟随", "手动阅读", "首帧前完成"])(
    "%s时回合完成仍定位到本轮最近问题，后续布局更新不重复定位",
    async (scenario) => {
      const notifyResize = observeConversationResize();
      mockConversationContentBottom(() => 2_000, 600);
      const turn: ThreadTurn = {
        id: "turn-completion-position",
        items: [
          {
            content: [{ text: "本轮最初的问题", type: "text" }],
            id: "user-completion-first",
            type: "userMessage",
          },
          {
            content: [{ text: "本轮最近的问题", type: "text" }],
            id: "user-completion-latest",
            type: "userMessage",
          },
          {
            id: "answer-completion",
            phase: "final_answer",
            text: "回答仍在生成",
            type: "agentMessage",
          },
        ],
        itemsView: "full",
        status: "inProgress",
      };
      const { rerender } = render(
        <ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />,
      );
      const scroller = screen.getByLabelText("会话消息");
      Object.defineProperties(scroller, {
        clientHeight: { configurable: true, value: 600 },
        scrollHeight: { configurable: true, value: 2_032 },
      });
      const latestQuestionRow = screen.getByText("本轮最近的问题")
        .closest<HTMLElement>("[data-row-index]")!;
      Object.defineProperty(latestQuestionRow, "offsetTop", {
        configurable: true,
        value: 824,
      });
      if (scenario !== "首帧前完成") {
        await finishAnimationFrame();
      }
      if (scenario === "手动阅读") {
        userScroll(scroller, 100);
      }
      const completedTurn: ThreadTurn = { ...turn, status: "completed" };
      rerender(
        <ConversationView restoredThread={{ ...RESTORED, turns: [completedTurn] }} />,
      );

      expect(scroller.scrollTop).toBe(800);
      expect(scroller.querySelector('[data-running-turn-floor="true"]'))
        .not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
      await finishAnimationFrame();
      act(() => notifyResize());
      expect(scroller.scrollTop).toBe(800);

      userScroll(scroller, 1_000);
      rerender(
        <ConversationView
          restoredThread={{ ...RESTORED, turns: [{ ...completedTurn, durationMs: 2_000 }] }}
        />,
      );
      act(() => notifyResize());
      expect(scroller.scrollTop).toBe(1_000);
    },
  );

  it.each(["interrupted", "failed"] as const)(
    "回合以 %s 结束时不触发成功完成的问题定位",
    async (status) => {
      const turn: ThreadTurn = { ...TURN, status: "inProgress" };
      const { rerender } = render(
        <ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />,
      );
      const scroller = screen.getByLabelText("会话消息");
      Object.defineProperties(scroller, {
        clientHeight: { configurable: true, value: 600 },
        scrollHeight: { configurable: true, value: 2_000 },
      });
      await finishAnimationFrame();
      userScroll(scroller, 500);
      rerender(
        <ConversationView restoredThread={{ ...RESTORED, turns: [{ ...turn, status }] }} />,
      );
      expect(scroller.scrollTop).toBe(500);
    },
  );

  it("切换到已完成会话时仍定位底部，不误触发完成定位", async () => {
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [{ ...TURN, status: "inProgress" }] }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 600 },
      scrollHeight: { configurable: true, value: 2_000 },
    });
    await finishAnimationFrame();
    userScroll(scroller, 500);
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          metadata: { ...RESTORED.metadata, id: "thread-other-completed" },
          turns: [TURN],
        }}
      />,
    );
    await finishAnimationFrame();
    expect(scroller.scrollTop).toBe(1_400);
  });

  it.each([null, "PageUp", "PageDown"])("位于底部时内容增长后继续跟随底部，Ctrl+%s 不触发滚动意图", (key) => {
    const { rerender } = render(
      <ConversationView
        restoredThread={RESTORED}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollHeight = 1_000;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });
    scroller.scrollTop = 800;
    fireEvent.scroll(scroller);
    scroller.focus();
    expect(scroller).toHaveFocus();
    if (key !== null) {
      expect(fireEvent.keyDown(scroller, { key, ctrlKey: true })).toBe(true);
      expect(screen.queryByRole("button", { name: "回到底部" }))
        .not.toBeInTheDocument();
    }

    const expandedTurn = {
      ...TURN,
      items: TURN.items.flatMap((item) => item.id === "hook"
        ? [
            item,
            {
              id: "commentary-after-hook",
              phase: "commentary" as const,
              text: "继续检查",
              type: "agentMessage" as const,
            },
          ]
        : [item]),
    } satisfies ThreadTurn;
    scrollHeight = 1_400;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [expandedTurn] }}
      />,
    );

    expect(scroller.scrollTop).toBe(1_200);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();
  });

  it("主动展开将内容底部推出视口时保持标题位置", async () => {
    let contentDocumentBottom = 880;
    const contentResize = observeConversationResize();
    mockConversationContentBottom(() => contentDocumentBottom, 200);
    render(
      <ConversationView
        restoredThread={RESTORED}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollHeight = 1_000;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });
    await finishAnimationFrame();
    fireEvent.click(document.querySelector<HTMLButtonElement>("[data-work-group-header]")!);
    await finishAnimationFrame();
    scroller.scrollTop = 800;
    fireEvent.scroll(scroller);

    fireEvent.click(document.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]")[1]!);
    scrollHeight = 1_400;
    contentDocumentBottom = 1_200;
    act(() => contentResize());

    expect(scroller.scrollTop).toBe(800);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible()
    );

    scrollHeight = 1_500;
    act(() => contentResize());
    expect(scroller.scrollTop).toBe(800);
  });

  it("已完成回合的短详情展开后，异步增高也不带走阅读位置", () => {
    vi.useFakeTimers();
    let contentDocumentBottom = 880;
    const contentResize = observeConversationResize();
    mockConversationContentBottom(() => contentDocumentBottom, 200);
    render(
      <ConversationView
        restoredThread={RESTORED}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollHeight = 1_000;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });
    act(() => vi.advanceTimersByTime(20));
    fireEvent.click(document.querySelector<HTMLButtonElement>("[data-work-group-header]")!);
    act(() => vi.advanceTimersByTime(270));
    scroller.scrollTop = 800;
    fireEvent.scroll(scroller);

    fireEvent.click(document.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]")[1]!);
    scrollHeight = 1_080;
    contentDocumentBottom = 950;
    act(() => contentResize());
    expect(scroller.scrollTop).toBe(800);
    act(() => vi.advanceTimersByTime(270));
    expect(screen.getByText("检查关键路径")).toBeVisible();

    contentDocumentBottom = 1_060;
    scrollHeight = 1_100;
    act(() => contentResize());
    expect(scroller.scrollTop).toBe(800);
    fireEvent.click(screen.getByRole("button", { name: "回到底部" }));
    expect(scroller.scrollTop).toBe(900);
  });

  describe("工作流标题锚定", () => {
    function setup(turn: ThreadTurn = TURN, viewport = 600) {
      vi.useFakeTimers();
      const onLoadTurnItemPage = vi.fn(async () => true);
      const view = render(
        <ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} onLoadTurnItemPage={onLoadTurnItemPage} />,
        26,
      );
      const scroller = screen.getByLabelText("会话消息");
      scroller.style.setProperty("--activity-preview-inset", "32px");
      Object.defineProperties(scroller, {
        clientHeight: { configurable: true, value: viewport + 26 },
        scrollHeight: { configurable: true, value: 2_600 },
      });
      vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 48, 800, viewport + 26));
      act(() => vi.advanceTimersByTime(20));
      const workGroupHeader = scroller.querySelector<HTMLButtonElement>("[data-work-group-header]");
      if (workGroupHeader !== null) {
        fireEvent.click(workGroupHeader);
        act(() => vi.advanceTimersByTime(270));
      }
      userScroll(scroller, 800);
      const header = scroller.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]")[0]!;
      const place = (button: HTMLElement, top: number, growth: number) => {
        const layout = { top: top + scroller.scrollTop };
        const offset = () => layout.top - scroller.scrollTop;
        const panel = button.parentElement!;
        vi.spyOn(button, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 48 + offset(), 700, 30));
        vi.spyOn(panel, "getBoundingClientRect").mockImplementation(() =>
          new DOMRect(0, 48 + offset(), 700, 30 + (panel.dataset.expanded === "true" ? growth : 0))
        );
        return { layout, offset };
      };
      return { ...view, scroller, header, place, onLoadTurnItemPage };
    }

    const finish = () => {
      act(() => vi.advanceTimersByTime(20));
      act(() => vi.advanceTimersByTime(260));
    };

    it.each([
      ["下方足够", 600, 180, 1_000, 180],
      ["短内容只露出实际高度", 600, 540, 44, 494],
      ["长内容预览四个步骤", 600, 540, 2_000, 398],
      ["极小窗口保留标题", 100, 50, 2_000, 0],
    ] as const)("%s", (_, height, top, growth, expected) => {
      const { header, place } = setup(TURN, height);
      const { offset } = place(header, top, growth);
      fireEvent.click(header);
      finish();
      expect(offset()).toBeCloseTo(expected, 0);
      fireEvent.click(header);
      act(() => vi.advanceTimersByTime(90));
      act(() => vi.advanceTimersByTime(220));
      expect(offset()).toBeCloseTo(expected, 0);
    });

    it("嵌套命令按正文行高预览，长输出平滑移入并可被滚轮中断", () => {
      const { scroller, place } = setup();
      fireEvent.click(scroller.querySelectorAll("[data-activity-group-header]")[1]!);
      finish();
      fireEvent.click(screen.getByRole("button", { name: /展开其余 \d+ 个步骤/u }));
      finish();
      const command = screen.getByRole("button", { name: "运行了 pnpm test" });
      const { offset } = place(command, 550, 2_000);
      fireEvent.click(command);
      act(() => vi.advanceTimersByTime(20));
      act(() => vi.advanceTimersByTime(48));
      expect(offset()).toBeLessThan(550);
      expect(offset()).toBeGreaterThan(446);
      userScroll(scroller, 710);
      finish();
      expect(scroller.scrollTop).toBe(710);
    });

    it("批量展开和收起时只补偿被点击标题上方变化的高度", () => {
      const { scroller, place } = setup();
      const header = scroller.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]")[1]!;
      const { layout, offset } = place(header, 160, 2_000);
      fireEvent.click(header, { altKey: true });
      layout.top += 480;
      finish();
      expect(offset()).toBe(160);
      fireEvent.click(header, { altKey: true });
      layout.top -= 480;
      act(() => vi.advanceTimersByTime(90));
      act(() => vi.advanceTimersByTime(220));
      expect(offset()).toBe(160);
    });

    it.each([true, false])("异步插入进度说明后仍展开原入口，等待时已滚动=%s", (moved) => {
      const summary = { ...TURN, itemsView: "summary" as const, items: [TURN.items[0]!, TURN.items.at(-1)!] };
      const { header, place, scroller, rerender, onLoadTurnItemPage } = setup(summary);
      const { layout, offset } = place(header, 160, 600);
      fireEvent.click(header);
      if (moved) userScroll(scroller, 700);
      layout.top += 120;
      const items = TURN.items.filter((item) => item.id !== "hook");
      const page = { items, nextCursor: null, complete: true, loading: false, error: false };
      rerender(
        <ConversationView
          onLoadTurnItemPage={onLoadTurnItemPage}
          restoredThread={{ ...RESTORED, turns: [{ ...TURN, items }] }}
          turnItemPages={new Map([[TURN.id, page]])}
        />,
      );
      expect(header).toHaveAttribute("aria-expanded", "true");
      expect(offset()).toBe(moved ? 380 : 160);
      finish();
      expect(offset()).toBe(moved ? 380 : 160);
    });

    it("阅读步骤时，最终回答开始和回合完成都不跳回问题", () => {
      const running: ThreadTurn = { ...TURN, items: TURN.items.slice(0, -1), status: "inProgress" };
      const { scroller, header, rerender } = setup(running);
      fireEvent.click(header);
      const lastHeader = scroller.querySelectorAll<HTMLElement>("[data-activity-group-header]").item(1);
      vi.spyOn(lastHeader, "getBoundingClientRect").mockReturnValue(new DOMRect(0, -200, 400, 32));
      rerender(<ConversationView restoredThread={{ ...RESTORED, turns: [{ ...TURN, status: "inProgress" }] }} />);
      expect(scroller.scrollTop).toBe(800);
      finish();
      rerender(<ConversationView restoredThread={RESTORED} />);
      expect(scroller.scrollTop).toBe(800);
    });
  });

  it.each(["命令输出", "思考详情", "省略标题"])(
    "主动展开工作流内的%s时不自动翻页，回到底部后恢复跟随",
    (detail) => {
      vi.useFakeTimers();
      let contentDocumentBottom = 880;
      let scrollHeight = 1_000;
      const notifyResize = observeConversationResize();
      mockConversationContentBottom(() => contentDocumentBottom, 200);
      if (detail === "省略标题") {
        mockOverflowingTitle("检查关键路径");
      }
      const turn: ThreadTurn = {
        ...TURN,
        status: "inProgress",
        items: TURN.items.filter((item) =>
          item.type === "userMessage" || item.type === "commandExecution" ||
          item.type === "reasoning"
        ).map((item) => item.type === "reasoning" && detail === "思考详情"
          ? { ...item, content: ["详细检查过程"] }
          : item),
      };
      render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);
      const scroller = screen.getByLabelText("会话消息");
      Object.defineProperties(scroller, {
        clientHeight: { configurable: true, value: 200 },
        scrollHeight: { configurable: true, get: () => scrollHeight },
      });
      act(() => vi.advanceTimersByTime(20));
      expect(scroller.scrollTop).toBe(800);

      // 先展开默认折叠的运行中过程块，再回到自动跟随状态测试展开内部单项
      fireEvent.click(document.querySelector<HTMLButtonElement>("[data-activity-group-header]")!);
      act(() => vi.advanceTimersByTime(270));
      fireEvent.wheel(scroller, { deltaY: 1 });
      expect(scroller.scrollTop).toBe(800);

      const header = screen.getByRole("button", {
        name: detail === "命令输出" ? "运行了 pnpm test" : "检查关键路径",
      });
      fireEvent.click(header);
      act(() => vi.advanceTimersByTime(20));
      contentDocumentBottom = 1_200;
      scrollHeight = 1_400;
      act(() => notifyResize());
      expect(scroller.scrollTop).toBe(800);

      act(() => vi.advanceTimersByTime(250));
      act(() => notifyResize());
      expect(header).toHaveAttribute("aria-expanded", "true");
      expect(scroller.scrollTop).toBe(800);
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

      contentDocumentBottom = 1_400;
      scrollHeight = 1_600;
      act(() => notifyResize());
      expect(scroller.scrollTop).toBe(800);

      fireEvent.click(screen.getByRole("button", { name: "回到底部" }));
      expect(scroller.scrollTop).toBe(1_400);
      contentDocumentBottom = 1_800;
      scrollHeight = 2_000;
      act(() => notifyResize());
      expect(scroller.scrollTop).toBe(1_800);
    },
  );

  it.each([0, 28])("按原生滚动范围判断是否位于底部（绘制延伸 %ipx）", (scrollBleed) => {
    render(
      <ConversationView
        restoredThread={RESTORED}
      />,
      scrollBleed,
    );
    const scroller = screen.getByLabelText("会话消息");
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 500 + scrollBleed },
      scrollHeight: { configurable: true, value: 1_500 + scrollBleed },
    });

    userScroll(scroller, 1_000);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();

    userScroll(scroller, 900);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
  });

  it("布局变化产生的滚动事件不关闭自动跟随", () => {
    const { rerender } = render(
      <ConversationView
        restoredThread={RESTORED}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollHeight = 1_000;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });
    scroller.scrollTop = 800;
    fireEvent.scroll(scroller);

    scrollHeight = 1_200;
    scroller.scrollTop = 790;
    fireEvent.scroll(scroller);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();

    const expandedTurn = {
      ...TURN,
      items: TURN.items.flatMap((item) => item.id === "hook"
        ? [
            item,
            {
              id: "commentary-after-layout",
              phase: "commentary" as const,
              text: "布局变化后继续检查",
              type: "agentMessage" as const,
            },
          ]
        : [item]),
    } satisfies ThreadTurn;
    scrollHeight = 1_400;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [expandedTurn] }}
      />,
    );

    expect(scroller.scrollTop).toBe(1_200);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();
  });

  it.each(["滚轮", "PageUp", "Home", "ArrowUp"])("%s 离开底部后内容增长保持当前滚动位置", (scrollMethod) => {
    const activeTurn = {
      id: "turn-standard-scroll",
      items: [
        {
          content: [{ text: "标准滚动问题", type: "text" as const }],
          id: "user-standard-scroll",
          type: "userMessage" as const,
        },
        {
          id: "answer-standard-scroll",
          text: "正在回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    const activeThread = {
      ...RESTORED,
      turns: [activeTurn],
    } satisfies RestoredThread;
    const { rerender } = render(
      <ConversationView
        restoredThread={activeThread}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollHeight = 1_500;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 500 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });

    if (scrollMethod === "滚轮") {
      userScroll(scroller, 400);
    } else {
      scroller.scrollTop = 1_000;
      scroller.focus();
      expect(fireEvent.keyDown(scroller, { key: scrollMethod })).toBe(true);
      scroller.scrollTop = 400;
      fireEvent.scroll(scroller);
    }
    scrollHeight = 1_900;
    rerender(
      <ConversationView
        restoredThread={{
          ...activeThread,
          turns: [{
            ...activeTurn,
            items: activeTurn.items.map((item) =>
              item.id === "answer-standard-scroll"
                ? { ...item, text: "正在回答，内容继续增长" }
                : item
            ),
          }],
        }}
      />,
    );

    expect(scroller.scrollTop).toBe(400);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
  });

  it.each([0, 3, 7])("已有 %i 轮历史时连续更新正文不会为相同的滚动状态追加提交", async (historyCount) => {
    const contentResize = observeConversationResize();
    mockConversationRowHeight(() => 100);
    const onRender = vi.fn();
    const history = Array.from({ length: historyCount }, (_, index) => ({
      id: `history-stream-commits-${index}`,
      items: [
        { id: `history-question-${index}`, type: "userMessage", content: [{ type: "text", text: `历史问题 ${index}` }] },
        { id: `history-answer-${index}`, type: "agentMessage", text: `历史回答 ${index}` },
      ],
      itemsView: "full",
      status: "completed",
    })) satisfies ThreadTurn[];
    const activeTurn = {
      id: "turn-stream-commits",
      items: [
        { id: "question-stream-commits", type: "userMessage", content: [{ type: "text", text: "连续回复" }] },
        { id: "answer-stream-commits", type: "agentMessage", text: "回复" },
      ],
      itemsView: "full",
      status: "inProgress",
    } satisfies ThreadTurn;
    const view = (text: string) => (
      <Profiler id="conversation-stream" onRender={onRender}>
        <ConversationView restoredThread={{
          ...RESTORED,
          turns: [...history, {
            ...activeTurn,
            items: activeTurn.items.map((item) => item.type === "agentMessage" ? { ...item, text } : item),
          }],
        }} />
      </Profiler>
    );
    const { rerender } = render(view("回复"));
    const scroller = screen.getByLabelText("会话消息");
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 500 },
      scrollHeight: { configurable: true, value: 1_500 },
    });
    userScroll(scroller, 400);
    await finishAnimationFrame();
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
    onRender.mockClear();

    for (let index = 1; index <= 8; index += 1) {
      rerender(view(`回复${"继续".repeat(index)}`));
      act(contentResize);
    }

    expect(onRender).toHaveBeenCalledTimes(8);
    expect(scroller.scrollTop).toBe(400);
    expect(screen.getByText(`回复${"继续".repeat(8)}`)).toBeVisible();
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
    userScroll(scroller, 1_000);
    expect(screen.queryByRole("button", { name: "回到底部" })).not.toBeInTheDocument();

    // 同一批事件内离开再回到底部，最终按钮状态应以最后一次位置为准
    act(() => {
      userScroll(scroller, 400);
      userScroll(scroller, 1_000);
    });
    expect(screen.queryByRole("button", { name: "回到底部" })).not.toBeInTheDocument();
  });

  it.each([0, 28])("新问题对齐首问位置并由流式内容消耗尾部留白（绘制延伸 %ipx）", (scrollBleed) => {
    const viewportHeight = 600;
    let contentHeight = 850;
    let latestQuestionDocumentTop = 52;
    const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
    const originalClientHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientHeight",
    )?.get;
    const originalScrollHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollHeight",
    )?.get;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("aria-label") === "会话消息"
          ? viewportHeight + scrollBleed
          : originalClientHeight?.call(this) ?? 0;
      });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute("aria-label") !== "会话消息") {
          return originalScrollHeight?.call(this) ?? 0;
        }
        const floor = this.querySelector<HTMLElement>(
          '[data-running-turn-floor="true"]',
        );
        const naturalHeight = 28 + contentHeight;
        return scrollBleed + (floor === null
          ? naturalHeight + 32
          : Math.max(naturalHeight, Number.parseFloat(floor.style.minHeight)));
      });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        const scroller = this.closest<HTMLElement>('[aria-label="会话消息"]');
        const scrollTop = scroller?.scrollTop ?? 0;
        if (this.getAttribute("aria-label") === "会话消息") {
          return {
            bottom: viewportHeight + scrollBleed,
            height: viewportHeight + scrollBleed,
            left: 0,
            right: 880,
            top: 0,
            width: 880,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          };
        }
        if (this.matches("[data-conversation-list]")) {
          return {
            bottom: 28 + contentHeight - scrollTop,
            height: contentHeight,
            left: 0,
            right: 880,
            top: 28 - scrollTop,
            width: 880,
            x: 0,
            y: 28 - scrollTop,
            toJSON: () => ({}),
          };
        }
        if (this.matches("[data-user-message]")) {
          const questionIndex = this.closest<HTMLElement>(
            "[data-question-index]",
          )?.dataset.questionIndex;
          const documentTop = questionIndex === "1"
            ? latestQuestionDocumentTop
            : 52;
          return {
            bottom: documentTop + 50 - scrollTop,
            height: 50,
            left: 0,
            right: 680,
            top: documentTop - scrollTop,
            width: 680,
            x: 0,
            y: documentTop - scrollTop,
            toJSON: () => ({}),
          };
        }
        return originalBoundingRect.call(this);
      });

    const firstTurn = {
      id: "turn-question-position-first",
      items: [
        {
          content: [{ text: "首次问题", type: "text" as const }],
          id: "user-question-position-first",
          type: "userMessage" as const,
        },
        {
          id: "answer-question-position-first",
          phase: "final_answer" as const,
          text: "首次回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [firstTurn] }}
      />,
      scrollBleed,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollTop = 100;
    Object.defineProperty(scroller, "scrollTop", {
      configurable: true,
      get: () => scrollTop,
      set: (value: number) => {
        scrollTop = Math.min(
          value,
          Math.max(0, scroller.scrollHeight - scroller.clientHeight),
        );
      },
    });

    const activeTurn = {
      id: "turn-question-position-active",
      items: [
        {
          content: [{ text: "后续问题", type: "text" as const }],
          id: "user-question-position-active",
          type: "userMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    contentHeight = 1_050;
    latestQuestionDocumentTop = 1_000;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [firstTurn, activeTurn] }}
      />,
    );

    const floor = scroller.querySelector<HTMLElement>(
      '[data-running-turn-floor="true"]',
    );
    const latestQuestion = screen.getByText("后续问题")
      .closest<HTMLElement>("[data-user-message]");
    expect(floor).toHaveStyle({ minHeight: "1548px" });
    expect(scroller.scrollTop).toBe(948);
    expect(latestQuestion?.getBoundingClientRect().top).toBe(52);
    expect(scroller.scrollTop).toBe(
      scroller.scrollHeight - scroller.clientHeight,
    );

    contentHeight = 1_250;
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [
            firstTurn,
            {
              ...activeTurn,
              items: [
                ...activeTurn.items,
                {
                  id: "answer-question-position-active",
                  text: "开始流式回答",
                  type: "agentMessage" as const,
                },
              ],
            },
          ],
        }}
      />,
    );

    expect(floor).toHaveStyle({ minHeight: "1548px" });
    expect(scroller.scrollTop).toBe(948);
    expect(latestQuestion?.getBoundingClientRect().top).toBe(52);
    expect(scroller.scrollTop).toBe(
      scroller.scrollHeight - scroller.clientHeight,
    );
  });

  describe("手动收起运行中工作流", () => {
    function setup({
      questionTop = 1_000,
      contentHeight = 1_450,
      activity = {
        id: "reasoning-manual-collapse",
        summary: ["运行中的工作流内容"],
        type: "reasoning",
      },
    }: {
      questionTop?: number;
      contentHeight?: number;
      activity?: ThreadTurn["items"][number];
    } = {}) {
      const layout = { contentHeight, groupHeight: 400, itemHeight: 32, questionTop };
      const viewportHeight = 600;
      const observers: FakeResizeObserver[] = [];
      class FakeResizeObserver {
        readonly targets = new Set<Element>();
        disconnected = false;

        constructor(readonly callback: ResizeObserverCallback) {
          observers.push(this);
        }

        observe(target: Element) {
          this.targets.add(target);
        }

        disconnect() {
          this.disconnected = true;
        }

        unobserve(target: Element) {
          this.targets.delete(target);
        }

        deliver() {
          this.callback([], this as unknown as ResizeObserver);
        }
      }
      Object.defineProperty(globalThis, "ResizeObserver", {
        configurable: true,
        value: FakeResizeObserver,
      });
      vi.spyOn(HTMLElement.prototype, "clientHeight", "get")
        .mockImplementation(function (this: HTMLElement) {
          return this.getAttribute("aria-label") === "会话消息"
            ? viewportHeight
            : 0;
        });
      vi.spyOn(HTMLElement.prototype, "scrollHeight", "get")
        .mockImplementation(function (this: HTMLElement) {
          const floor = this.querySelector<HTMLElement>(
            '[data-running-turn-floor="true"]',
          );
          return Math.max(
            28 + layout.contentHeight,
            floor === null ? 0 : Number.parseFloat(floor.style.minHeight),
          );
        });
      const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: HTMLElement) {
          const scroller = this.closest<HTMLElement>('[aria-label="会话消息"]');
          const scrollTop = scroller?.scrollTop ?? 0;
          let height: number;
          let top: number;
          if (this.getAttribute("aria-label") === "会话消息") {
            height = viewportHeight;
            top = 0;
          } else if (this.matches("[data-conversation-list]")) {
            height = layout.contentHeight;
            top = 28 - scrollTop;
          } else if (this.matches("[data-user-message]")) {
            height = 50;
            top = layout.questionTop - scrollTop;
          } else if (this.matches("[data-activity-group]")) {
            height = layout.groupHeight;
            top = layout.questionTop + 60 - scrollTop;
          } else if (this.matches("[data-activity-group-header]")) {
            height = 36;
            top = layout.questionTop + 60 - scrollTop;
          } else if (this.matches("section[data-expanded]:not([data-activity-group])")) {
            height = layout.itemHeight;
            top = layout.questionTop + 104 - scrollTop;
          } else {
            return originalBoundingRect.call(this);
          }
          return {
            bottom: top + height,
            height,
            left: 0,
            right: 880,
            top,
            width: 880,
            x: 0,
            y: top,
            toJSON: () => ({}),
          };
        });

      const turn = {
        id: "turn-manual-collapse",
        items: [
          {
            content: [{ text: "检查手动收起留白", type: "text" as const }],
            id: "question-manual-collapse",
            type: "userMessage" as const,
          },
          activity,
        ],
        itemsView: "full" as const,
        status: "inProgress" as const,
      } satisfies ThreadTurn;
      const view = render(
        <ConversationView restoredThread={{ ...RESTORED, turns: [] }} />,
      );
      const scroller = screen.getByLabelText("会话消息");
      let currentScrollTop = 0;
      const clamp = (value: number) => Math.max(
        0,
        Math.min(value, scroller.scrollHeight - viewportHeight),
      );
      Object.defineProperty(scroller, "scrollTop", {
        configurable: true,
        get: () => {
          currentScrollTop = clamp(currentScrollTop);
          return currentScrollTop;
        },
        set: (value: number) => {
          currentScrollTop = clamp(value);
        },
      });
      const updateTurn = (updated: ThreadTurn, threadId = RESTORED.metadata.id) => {
        view.rerender(
          <ConversationView
            restoredThread={{
              ...RESTORED,
              metadata: { ...RESTORED.metadata, id: threadId },
              turns: [updated],
            }}
          />,
        );
      };
      updateTurn(turn);
      const group = scroller.querySelector<HTMLElement>("[data-activity-group]")!;
      const header = group.querySelector<HTMLButtonElement>("[data-activity-group-header]")!;
      // 运行中过程块默认折叠；手动展开以进入收起测试场景
      fireEvent.click(header);
      const floor = scroller.querySelector<HTMLElement>(
        '[data-running-turn-floor="true"]',
      )!;
      const notify = (target: Element) => {
        act(() => {
          for (const observer of [...observers]) {
            if (!observer.disconnected && observer.targets.has(target)) {
              observer.deliver();
            }
          }
        });
      };
      const observerFor = (target: Element) => observers.findLast(
        (observer) => !observer.disconnected && observer.targets.has(target),
      );
      const groupObserver = () => observerFor(group)!;
      return {
        ...view,
        floor,
        group,
        groupObserver,
        header,
        layout,
        notify,
        observerFor,
        scroller,
        turn,
        updateTurn,
      };
    }

    function setupItem(detail = "思考详情") {
      vi.useFakeTimers();
      const label = "运行中的工作流内容";
      if (detail === "省略标题") {
        mockOverflowingTitle(label);
      }
      const activity: ThreadTurn["items"][number] = detail === "命令输出"
        ? TURN.items.find((item) => item.type === "commandExecution")!
        : {
            id: "reasoning-manual-collapse",
            summary: [label],
            type: "reasoning",
            ...(detail === "思考详情" ? { content: ["详细检查过程"] } : {}),
          };
      const view = setup({ activity, contentHeight: 1_182 });
      act(() => vi.advanceTimersByTime(270));
      // 展开外层后重新在底部恢复自动跟随，再测试内部单项展开与收起
      fireEvent.wheel(view.scroller, { deltaY: 1 });
      const itemHeader = within(view.group).getByRole("button", {
        name: detail === "命令输出" ? "运行了 pnpm test" : label,
      });
      const item = itemHeader.closest<HTMLElement>("section")!;
      fireEvent.click(itemHeader);
      view.layout.itemHeight = 300;
      view.layout.contentHeight = 1_450;
      view.notify(view.scroller.querySelector("[data-conversation-list]")!);
      act(() => vi.advanceTimersByTime(270));
      expect(item).toHaveAttribute("data-expanded", "true");
      expect(view.floor).toHaveStyle({ minHeight: "1548px" });
      return { ...view, item, itemHeader };
    }

    it("展开后仍在底部时也暂停跟随，后续内容增长不带走阅读位置", () => {
      const { layout, notify, scroller } = setupItem("命令输出");
      const top = scroller.scrollTop;
      expect(top + scroller.clientHeight).toBe(scroller.scrollHeight);
      layout.contentHeight += 420;
      notify(scroller.querySelector("[data-conversation-list]")!);
      expect(scroller.scrollTop).toBe(top);
      fireEvent.click(screen.getByRole("button", { name: "回到底部" }));
      expect(scroller.scrollTop).toBe(scroller.scrollHeight - scroller.clientHeight);
    });

    it.each(["命令输出", "思考详情", "省略标题"])(
      "收起%s时逐帧回收占位，保留底部留白和未越界的阅读位置",
      (detail) => {
        const { floor, item, itemHeader, layout, notify, observerFor, scroller } = setupItem(detail);
        userScroll(scroller, 650);
        const bottomBlank = () => scroller.scrollHeight - 28 - layout.contentHeight;
        const initialBlank = bottomBlank();
        fireEvent.click(itemHeader);
        const observer = observerFor(item)!;

        layout.itemHeight = 100;
        layout.groupHeight = 200;
        layout.contentHeight = 1_250;
        notify(item);
        expect(floor).toHaveStyle({ minHeight: "1348px" });
        expect(bottomBlank()).toBe(initialBlank);
        expect(scroller.scrollTop).toBe(650);

        layout.itemHeight = 32;
        layout.groupHeight = 132;
        layout.contentHeight = 1_182;
        notify(item);
        expect(floor).toHaveStyle({ minHeight: "1280px" });
        expect(bottomBlank()).toBe(initialBlank);
        expect(scroller.scrollTop).toBe(650);
        act(() => vi.advanceTimersByTime(270));
        expect(observer.disconnected).toBe(true);
        expect(item.querySelector("[data-activity-detail]")).toBeNull();
      },
    );

    it("单项收起只回收自身减少量，回答同时增长不会抵消回收", () => {
      const { floor, item, itemHeader, layout, notify, scroller, turn, updateTurn } = setupItem();
      fireEvent.click(itemHeader);
      layout.itemHeight = 100;
      layout.groupHeight = 200;
      updateTurn({
        ...turn,
        items: [...turn.items, {
          id: "answer-during-item-collapse",
          type: "agentMessage",
          text: "回答增长抵消单项收起高度",
        }],
      });
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1348px" });
      expect(scroller.scrollTop).toBe(878);

      layout.itemHeight = 150;
      notify(item);
      layout.itemHeight = 100;
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1348px" });
    });

    it("单项快速反向展开会结束旧观察，再次收起按新的高度回收", () => {
      const { floor, item, itemHeader, layout, notify, observerFor } = setupItem();
      fireEvent.click(itemHeader);
      const previousObserver = observerFor(item)!;
      layout.itemHeight = 200;
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1448px" });

      fireEvent.click(itemHeader);
      expect(previousObserver.disconnected).toBe(true);
      layout.itemHeight = 300;
      fireEvent.click(itemHeader);
      layout.itemHeight = 100;
      act(() => previousObserver.deliver());
      expect(floor).toHaveStyle({ minHeight: "1448px" });
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1248px" });
    });

    it.each(["通知前", "通知后"])("单项高度变化%s收起整组，父级接管且不重复回收", (timing) => {
      const { floor, group, header, item, itemHeader, layout, notify, observerFor } = setupItem();
      fireEvent.click(itemHeader);
      const itemObserver = observerFor(item)!;
      layout.itemHeight = 200;
      layout.groupHeight = 300;
      layout.contentHeight = 1_350;
      if (timing === "通知后") {
        notify(item);
      }
      fireEvent.click(header);
      expect(itemObserver.disconnected).toBe(false);
      expect(floor).toHaveStyle({ minHeight: "1448px" });

      layout.itemHeight = 32;
      layout.groupHeight = 36;
      layout.contentHeight = 1_086;
      act(() => itemObserver.deliver());
      expect(floor).toHaveStyle({ minHeight: "1448px" });
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "1184px" });
    });

    it("整组和单项同时收起时只按父级减少量回收", () => {
      const { floor, group, header, item, itemHeader, layout, notify, observerFor } = setupItem();
      fireEvent.click(header);
      fireEvent.click(itemHeader);
      expect(observerFor(item)).toBeDefined();
      layout.itemHeight = 32;
      layout.groupHeight = 36;
      layout.contentHeight = 1_086;
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1548px" });
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "1184px" });
    });

    it("父级接管后反向展开，单项继续回收且不重复计算重叠期间的高度", () => {
      const { floor, group, header, item, itemHeader, layout, notify, observerFor } = setupItem();
      fireEvent.click(itemHeader);
      const itemObserver = observerFor(item)!;
      layout.itemHeight = 200;
      layout.groupHeight = 300;
      layout.contentHeight = 1_350;
      notify(item);
      fireEvent.click(header);
      const parentObserver = observerFor(group)!;

      layout.itemHeight = 100;
      layout.groupHeight = 200;
      layout.contentHeight = 1_250;
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "1348px" });
      fireEvent.click(header);
      expect(parentObserver.disconnected).toBe(true);
      expect(itemObserver.disconnected).toBe(false);
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1348px" });

      layout.itemHeight = 32;
      layout.groupHeight = 132;
      layout.contentHeight = 1_182;
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1280px" });
      act(() => vi.advanceTimersByTime(270));
      expect(itemObserver.disconnected).toBe(true);
    });

    it("单项收起期间定位命令，父级程序展开不会中断单项回收", () => {
      const { floor, item, itemHeader, layout, notify, observerFor, rerender, turn } = setupItem("命令输出");
      fireEvent.click(itemHeader);
      const observer = observerFor(item)!;
      rerender(
        <ConversationView
          commandLocationRequest={{ itemId: "command", requestId: 1 }}
          restoredThread={{ ...RESTORED, turns: [turn] }}
        />,
      );
      expect(observer.disconnected).toBe(false);
      layout.itemHeight = 32;
      layout.groupHeight = 132;
      layout.contentHeight = 1_182;
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1280px" });
    });

    it("单项收起中最终回答到达，继续回收占位且不跳回问题", () => {
      const { floor, group, item, itemHeader, layout, notify, observerFor, scroller, turn, updateTurn } = setupItem();
      fireEvent.click(itemHeader);
      const observer = observerFor(item)!;
      layout.itemHeight = 200;
      layout.groupHeight = 300;
      layout.contentHeight = 1_350;
      notify(item);
      expect(floor).toHaveStyle({ minHeight: "1448px" });
      updateTurn({
        ...turn,
        items: [...turn.items, {
          id: "final-during-item-collapse",
          phase: "final_answer",
          type: "agentMessage",
          text: "最终回答开始",
        }],
      });
      expect(observer.disconnected).toBe(false);
      layout.itemHeight = 32;
      layout.groupHeight = 36;
      layout.contentHeight = 1_100;
      act(() => observer.deliver());
      notify(scroller.querySelector("[data-conversation-list]")!);
      act(() => vi.advanceTimersByTime(270));
      expect(observer.disconnected).toBe(true);
      expect(floor).toHaveStyle({ minHeight: "1280px" });
      expect(scroller.scrollTop).toBe(680);
    });

    it.each([
      [900, "收起期间"],
      [900, "收起完成时"],
      [650, "收起期间"],
    ] as const)("单项收起只修正越界位置，保持暂停（原位置 %ipx，%s测量）", (previousTop, measureTiming) => {
      const { item, itemHeader, layout, notify, scroller, turn, updateTurn } = setupItem();
      userScroll(scroller, previousTop);
      fireEvent.click(itemHeader);
      layout.itemHeight = 32;
      layout.groupHeight = 132;
      layout.contentHeight = 1_182;
      if (measureTiming === "收起期间") {
        notify(item);
        expect(scroller.scrollTop).toBe(Math.min(previousTop, 680));
      }
      act(() => vi.advanceTimersByTime(270));
      expect(scroller.scrollTop).toBe(Math.min(previousTop, 680));
      fireEvent.scroll(scroller);
      const reachedBottom = previousTop >= 680;
      expect(screen.queryByRole("button", { name: "回到底部" }) !== null)
        .toBe(!reachedBottom);

      layout.contentHeight = 1_800;
      updateTurn({
        ...turn,
        items: [...turn.items, {
          id: "answer-after-item-collapse",
          type: "agentMessage",
          text: "收起完成后回答继续增长",
        }],
      });
      expect(scroller.scrollTop).toBe(Math.min(previousTop, 680));
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
    });

    it("单项收起触底后中途反向展开，不将取消收起当作完成来恢复跟随", () => {
      const { item, itemHeader, layout, notify, scroller, turn, updateTurn } = setupItem();
      userScroll(scroller, 900);
      fireEvent.click(itemHeader);
      layout.itemHeight = 32;
      layout.groupHeight = 132;
      layout.contentHeight = 1_182;
      notify(item);
      expect(scroller.scrollTop).toBe(680);

      fireEvent.click(itemHeader);
      act(() => vi.advanceTimersByTime(270));
      layout.contentHeight = 1_800;
      updateTurn({ ...turn, items: [...turn.items, {
        id: "reasoning-after-cancelled-collapse",
        type: "reasoning",
        summary: ["取消收起后继续增长"],
      }] });
      expect(scroller.scrollTop).toBe(680);
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
    });

    it("单项收起完成时最终回答同时到达，完成回调不覆盖最终回答的暂停", () => {
      const { group, item, itemHeader, layout, notify, scroller, turn, updateTurn } = setupItem();
      userScroll(scroller, 900);
      fireEvent.click(itemHeader);
      layout.itemHeight = 32;
      layout.groupHeight = 132;
      layout.contentHeight = 1_182;
      notify(item);
      const finalAnswer = {
        id: "final-with-collapse-completion",
        type: "agentMessage" as const,
        phase: "final_answer" as const,
        text: "最终回答开始",
      };
      act(() => {
        vi.advanceTimersByTime(270);
        updateTurn({ ...turn, items: [...turn.items, finalAnswer] });
      });
      layout.groupHeight = 36;
      layout.contentHeight = 1_100;
      notify(scroller.querySelector("[data-conversation-list]")!);
      act(() => vi.advanceTimersByTime(270));
      const pausedTop = scroller.scrollTop;

      layout.contentHeight = 1_800;
      updateTurn({ ...turn, items: [...turn.items, {
        ...finalAnswer,
        text: "最终回答继续增长",
      }] });
      expect(scroller.scrollTop).toBe(pausedTop);
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
    });

    it("单项收起至不足一屏，用户主动向下滚动后恢复自动翻页", () => {
      vi.useFakeTimers();
      const { group, layout, notify, scroller, turn, updateTurn } = setup({
        questionTop: 52,
        contentHeight: 200,
        activity: {
          id: "reasoning-short-collapse",
          type: "reasoning",
          summary: ["查看详细过程"],
          content: ["较长的思考详情"],
        },
      });
      act(() => vi.advanceTimersByTime(270));
      fireEvent.wheel(scroller, { deltaY: 1 });
      const itemHeader = within(group).getByRole("button", { name: "查看详细过程" });
      const item = itemHeader.closest<HTMLElement>("section")!;
      fireEvent.click(itemHeader);
      layout.itemHeight = 732;
      layout.groupHeight = 850;
      layout.contentHeight = 900;
      notify(scroller.querySelector("[data-conversation-list]")!);
      act(() => vi.advanceTimersByTime(270));
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

      fireEvent.click(itemHeader);
      layout.itemHeight = 32;
      layout.groupHeight = 150;
      layout.contentHeight = 200;
      notify(item);
      act(() => vi.advanceTimersByTime(270));
      expect(scroller.scrollTop).toBe(0);
      expect(screen.queryByRole("button", { name: "回到底部" })).not.toBeInTheDocument();

      fireEvent.wheel(scroller, { deltaY: 1 });
      layout.contentHeight = 1_000;
      updateTurn({ ...turn, items: [...turn.items, {
        id: "reasoning-after-short-collapse",
        type: "reasoning",
        summary: ["后续活动继续增长"],
      }] });
      expect(scroller.scrollTop).toBe(828);
      expect(screen.queryByRole("button", { name: "回到底部" })).not.toBeInTheDocument();
    });

    it("只按工作流减少量回收占位，即使回答同时增长抵消会话高度变化", () => {
      const { floor, group, header, layout, notify, turn, updateTurn } = setup();
      expect(floor).toHaveStyle({ minHeight: "1548px" });
      fireEvent.click(header);
      layout.groupHeight = 200;
      updateTurn({
        ...turn,
        items: [
          ...turn.items,
          {
            id: "streaming-manual-collapse",
            text: "回答增长与工作流收起相抵，会话总高度保持不变",
            type: "agentMessage",
          },
        ],
      });
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "1348px" });

      layout.groupHeight = 250;
      notify(group);
      layout.groupHeight = 200;
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "1348px" });
    });

    it("快速反向展开后再次收起只回收本次高度，旧观察回调失效", () => {
      const { floor, group, groupObserver, header, layout, notify } = setup();
      fireEvent.click(header);
      const previousObserver = groupObserver();
      layout.groupHeight = 300;
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "1448px" });

      fireEvent.click(header);
      expect(previousObserver.disconnected).toBe(true);
      layout.groupHeight = 400;
      fireEvent.click(header);
      layout.groupHeight = 200;
      act(() => previousObserver.deliver());
      expect(floor).toHaveStyle({ minHeight: "1448px" });
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "1248px" });
    });

    it("回收后的占位不低于视口高度，收起完成后断开观察", async () => {
      const { floor, group, groupObserver, header, layout, notify } = setup({
        questionTop: 52,
        contentHeight: 500,
      });
      expect(floor).toHaveStyle({ minHeight: "600px" });
      fireEvent.click(header);
      const observer = groupObserver();
      layout.groupHeight = 36;
      layout.contentHeight = 136;
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "600px" });
      await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));
      expect(observer.disconnected).toBe(true);
    });

    it.each(["收起期间", "收起完成后"])(
      "%s产生布局滚动事件，整组收起后仍暂停跟随",
      async (scrollTiming) => {
        const { group, header, layout, notify, scroller, turn, updateTurn } = setup();
        await finishAnimationFrame();
        userScroll(scroller, 900);
        fireEvent.click(header);
        layout.groupHeight = 36;
        layout.contentHeight = 1_086;
        notify(group);
        expect(scroller.scrollTop).toBe(584);
        if (scrollTiming === "收起完成后") {
          await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));
        }
        fireEvent.scroll(scroller);
        await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));

        layout.contentHeight = 1_500;
        updateTurn({
          ...turn,
          items: [
            ...turn.items,
            {
              id: "streaming-after-manual-collapse",
              text: "用户离底后仍继续回答",
              type: "agentMessage",
            },
          ],
        });
        expect(scroller.scrollTop).toBe(584);
        expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
      },
    );

    it("整组收起中最终回答到达时只按实际减少的高度回落", async () => {
      const { floor, group, groupObserver, header, layout, notify, scroller, turn, updateTurn } = setup();
      fireEvent.click(header);
      const observer = groupObserver();
      layout.groupHeight = 300;
      notify(group);
      expect(floor).toHaveStyle({ minHeight: "1448px" });
      updateTurn({
        ...turn,
        items: [
          ...turn.items,
          {
            id: "final-manual-collapse",
            phase: "final_answer",
            text: "最终回答开始",
            type: "agentMessage",
          },
        ],
      });
      expect(observer.disconnected).toBe(false);
      layout.groupHeight = 36;
      layout.contentHeight = 1_100;
      act(() => observer.deliver());
      notify(scroller.querySelector("[data-conversation-list]")!);
      await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));
      expect(observer.disconnected).toBe(true);
      expect(floor).toHaveStyle({ minHeight: "1184px" });
      expect(scroller.scrollTop).toBe(584);
    });

    it("最终回答暂停跟随后手动重新展开再收起，两次均由主动向下滚动恢复跟随", async () => {
      const { floor, group, header, layout, notify, scroller, turn, updateTurn } = setup();
      await waitFor(() =>
        expect(group.querySelector("[data-visible]"))
          .toHaveAttribute("data-visible", "true")
      );
      // 先收起并恢复自动跟随，再模拟最终回答到达
      fireEvent.click(header);
      layout.groupHeight = 36;
      layout.contentHeight = 1_100;
      notify(group);
      await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));
      fireEvent.wheel(scroller, { deltaY: 1 });
      const finalAnswer = {
        id: "final-reopened-collapse",
        phase: "final_answer" as const,
        text: "最终回答已经开始",
        type: "agentMessage" as const,
      };
      updateTurn({ ...turn, items: [...turn.items, finalAnswer] });
      notify(scroller.querySelector("[data-conversation-list]")!);
      expect(floor).toHaveStyle({ minHeight: "1548px" });
      expect(scroller.scrollTop).toBe(948);

      fireEvent.click(header);
      layout.groupHeight = 400;
      layout.contentHeight = 1_464;
      await waitFor(() =>
        expect(group.querySelector("[data-visible]"))
          .toHaveAttribute("data-visible", "true")
      );
      fireEvent.click(header);
      layout.groupHeight = 36;
      layout.contentHeight = 1_100;
      notify(group);
      await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));
      expect(floor).toHaveStyle({ minHeight: "1184px" });
      expect(scroller.scrollTop).toBe(584);

      fireEvent.wheel(scroller, { deltaY: 1 });
      layout.contentHeight = 1_800;
      updateTurn({
        ...turn,
        items: [...turn.items, { ...finalAnswer, text: "最终回答继续增长" }],
      });
      expect(scroller.scrollTop).toBe(1_628);
      expect(screen.queryByRole("button", { name: "回到底部" })).not.toBeInTheDocument();
    });

    it.each(["收起期间", "收起完成后"])("%s已在底部时向下输入恢复跟随，并取消最终回答定位", async (timing) => {
      const { group, header, layout, notify, scroller, turn, updateTurn } = setup({
        questionTop: 52,
        contentHeight: 500,
      });
      await waitFor(() =>
        expect(group.querySelector("[data-visible]"))
          .toHaveAttribute("data-visible", "true")
      );
      fireEvent.click(header);
      layout.groupHeight = 36;
      if (timing === "收起完成后") {
        await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));
        notify(scroller.querySelector("[data-conversation-list]")!);
      }
      const finalAnswer = {
        id: "final-short-answer",
        phase: "final_answer" as const,
        text: "短回答",
        type: "agentMessage" as const,
      };
      updateTurn({ ...turn, items: [...turn.items, finalAnswer] });
      expect(scroller.scrollTop).toBe(0);
      expect(scroller.scrollHeight).toBe(600);

      // 已在底部时，浏览器不会再产生 scroll 事件
      fireEvent.wheel(scroller, { deltaY: 1 });
      layout.contentHeight = 1_000;
      updateTurn({ ...turn, items: [...turn.items, { ...finalAnswer, text: "回答继续增长" }] });
      expect(scroller.scrollTop).toBe(828);
      await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));
      notify(scroller.querySelector("[data-conversation-list]")!);
      expect(scroller.scrollTop).toBe(828);
    });

    it("按住滚动条时布局夹紧到底部，也不会误判为主动恢复跟随", async () => {
      const { group, header, layout, notify, scroller, turn, updateTurn } = setup();
      await finishAnimationFrame();
      userScroll(scroller, 900);
      Object.defineProperties(scroller, {
        clientWidth: { configurable: true, value: 865 },
        offsetWidth: { configurable: true, value: 880 },
      });
      fireEvent.pointerDown(scroller, { pointerType: "mouse", clientX: 875 });
      fireEvent.click(header);
      layout.groupHeight = 36;
      layout.contentHeight = 1_086;
      notify(group);
      expect(scroller.scrollTop).toBe(584);
      fireEvent.scroll(scroller);
      fireEvent.pointerUp(window);
      await waitFor(() => expect(group).toHaveAttribute("data-content-mounted", "false"));

      layout.contentHeight = 1_500;
      updateTurn({ ...turn, items: [...turn.items, {
        id: "progress-after-layout-clamp",
        type: "agentMessage",
        text: "继续执行",
      }] });
      expect(scroller.scrollTop).toBe(584);
      expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
    });

    it("切换线程后断开旧工作流观察，延迟回调不修改新线程", () => {
      const { groupObserver, header, layout, scroller, turn, updateTurn } = setup();
      fireEvent.click(header);
      const observer = groupObserver();
      updateTurn(turn, "thread-after-manual-collapse");
      expect(observer.disconnected).toBe(true);
      const nextFloor = scroller.querySelector<HTMLElement>(
        '[data-running-turn-floor="true"]',
      );
      const nextMinHeight = nextFloor?.style.minHeight;
      layout.groupHeight = 36;
      act(() => observer.deliver());
      expect(nextFloor?.style.minHeight).toBe(nextMinHeight);
    });
  });

  it.each([0, 28])("运行中活动和回答填满留白后分段跟随，手动离底后暂停（绘制延伸 %ipx）", (scrollBleed) => {
    const notifyViewportResize = observeConversationResize('[aria-label="会话消息"]');
    let contentDocumentBottom = 880;
    let viewportHeight = 600;
    const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
    const originalClientHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "clientHeight",
    )?.get;
    const originalScrollHeight = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollHeight",
    )?.get;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("aria-label") === "会话消息"
          ? viewportHeight + scrollBleed
          : originalClientHeight?.call(this) ?? 0;
      });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute("aria-label") !== "会话消息") {
          return originalScrollHeight?.call(this) ?? 0;
        }
        const floor = this.querySelector<HTMLElement>(
          '[data-running-turn-floor="true"]',
        );
        return scrollBleed + (floor === null
          ? contentDocumentBottom + 32
          : Math.max(
            contentDocumentBottom,
            Number.parseFloat(floor.style.minHeight),
          ));
      });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute("aria-label") === "会话消息") {
          return {
            bottom: viewportHeight + scrollBleed,
            height: viewportHeight + scrollBleed,
            left: 0,
            right: 880,
            top: 0,
            width: 880,
            x: 0,
            y: 0,
            toJSON: () => ({}),
          };
        }
        if (this.matches("[data-conversation-list]")) {
          const scroller = this.closest<HTMLElement>('[aria-label="会话消息"]');
          const bottom = contentDocumentBottom - (scroller?.scrollTop ?? 0);
          return {
            bottom,
            height: contentDocumentBottom,
            left: 0,
            right: 880,
            top: bottom - contentDocumentBottom,
            width: 880,
            x: 0,
            y: bottom - contentDocumentBottom,
            toJSON: () => ({}),
          };
        }
        return originalBoundingRect.call(this);
      });

    const completedTurn = {
      id: "turn-paged-follow-completed",
      items: [
        {
          content: [{ text: "历史问题", type: "text" as const }],
          id: "user-paged-follow-completed",
          type: "userMessage" as const,
        },
        {
          id: "answer-paged-follow-completed",
          phase: "final_answer" as const,
          text: "历史回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [completedTurn] }}
      />,
      scrollBleed,
    );
    const scroller = screen.getByLabelText("会话消息");
    expect(scroller.scrollTop).toBe(312);
    let currentScrollTop = scroller.scrollTop;
    Object.defineProperty(scroller, "scrollTop", {
      configurable: true,
      get: () => {
        currentScrollTop = Math.max(
          0,
          Math.min(currentScrollTop, scroller.scrollHeight - scroller.clientHeight),
        );
        return currentScrollTop;
      },
      set: (value: number) => {
        currentScrollTop = value;
      },
    });

    const runningTurn = {
      id: "turn-paged-follow-running",
      items: [
        {
          content: [{ text: "检查分页跟随", type: "text" as const }],
          id: "user-paged-follow-running",
          type: "userMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    contentDocumentBottom = 1_000;
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [completedTurn, { ...runningTurn, status: "completed" }],
        }}
      />,
    );
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [completedTurn, runningTurn] }}
      />,
    );

    expect(scroller.scrollTop).toBe(432);
    expect(scroller.querySelector('[data-running-turn-floor="true"]'))
      .not.toBeInTheDocument();

    const activityTurn = {
      ...runningTurn,
      items: [
        ...runningTurn.items,
        {
          id: "reasoning-paged-follow",
          summary: ["活动到达底边"],
          type: "reasoning" as const,
        },
      ],
    } satisfies ThreadTurn;
    contentDocumentBottom = 1_130;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [completedTurn, activityTurn] }}
      />,
    );

    const floor = scroller.querySelector<HTMLElement>(
      '[data-running-turn-floor="true"]',
    );
    expect(floor).toHaveStyle({ minHeight: "1530px" });
    expect(scroller.scrollTop).toBe(930);

    const answeringTurn = {
      ...activityTurn,
      items: [
        ...activityTurn.items,
        {
          id: "answer-paged-follow-running",
          text: "回答继续填充留白",
          type: "agentMessage" as const,
        },
      ],
    } satisfies ThreadTurn;
    contentDocumentBottom = 1_400;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [completedTurn, answeringTurn] }}
      />,
    );
    expect(floor).toHaveStyle({ minHeight: "1530px" });
    expect(scroller.scrollHeight).toBe(1_530 + scrollBleed);
    expect(scroller.scrollTop).toBe(930);
    expect(scroller.scrollTop).toBe(
      scroller.scrollHeight - scroller.clientHeight,
    );

    contentDocumentBottom = 1_540;
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [
            completedTurn,
            {
              ...answeringTurn,
              items: answeringTurn.items.map((item) =>
                item.id === "answer-paged-follow-running"
                  ? { ...item, text: "回答填满留白并再次到达底边" }
                  : item
              ),
            },
          ],
        }}
      />,
    );
    expect(scroller.scrollTop).toBe(1_340);

    userScroll(scroller, 900);
    contentDocumentBottom = 1_800;
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [
            completedTurn,
            {
              ...answeringTurn,
              items: answeringTurn.items.map((item) =>
                item.id === "answer-paged-follow-running"
                  ? { ...item, text: "手动离底后继续输出" }
                  : item
              ),
            },
          ],
        }}
      />,
    );
    expect(scroller.scrollTop).toBe(900);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

    userScroll(scroller, scroller.scrollHeight - scroller.clientHeight);
    contentDocumentBottom = 2_210;
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [
            completedTurn,
            {
              ...answeringTurn,
              items: answeringTurn.items.map((item) =>
                item.id === "answer-paged-follow-running"
                  ? { ...item, text: "回到底部后再次填满留白" }
                  : item
              ),
            },
          ],
        }}
      />,
    );
    expect(scroller.scrollTop).toBe(2_010);

    viewportHeight = 480;
    act(() => notifyViewportResize());
    expect(floor).toHaveStyle({ minHeight: "2530px" });
    expect(scroller.scrollTop).toBe(2_010);

    viewportHeight = 180;
    act(() => notifyViewportResize());
    expect(floor).toHaveStyle({ minHeight: "2330px" });
    expect(scroller.scrollTop).toBe(2_150);
    expect(scroller.scrollTop).toBe(scroller.scrollHeight - scroller.clientHeight);

    viewportHeight = 600;
    act(() => notifyViewportResize());
    expect(floor).toHaveStyle({ minHeight: "2610px" });
    // 原生范围先随视口扩大而缩短，随后更新留白不额外改变已夹紧的位置
    expect(scroller.scrollTop).toBe(1_730);

    userScroll(scroller, 1_900);
    viewportHeight = 480;
    act(() => notifyViewportResize());
    expect(floor).toHaveStyle({ minHeight: "2530px" });
    expect(scroller.scrollTop).toBe(1_900);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

    Object.defineProperty(
      screen.getByText("检查分页跟随").closest<HTMLElement>("[data-row-index]")!,
      "offsetTop",
      { configurable: true, value: 900 },
    );
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [
            completedTurn,
            { ...answeringTurn, status: "completed" },
          ],
        }}
      />,
    );
    expect(scroller.querySelector('[data-running-turn-floor="true"]'))
      .not.toBeInTheDocument();
    expect(scroller.scrollTop).toBe(900);
  });

  it("思考项目没有摘要时显示占位，工具到达后不保留占位", async () => {
    const thinkingTurn = {
      id: "turn-thinking",
      items: [
        { id: "user-thinking", type: "userMessage", content: [{ type: "text", text: "继续分析" }] },
        { id: "reasoning-thinking", type: "reasoning" },
      ],
      itemsView: "full",
      startedAt: Date.now() / 1_000 - 5,
      status: "inProgress",
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [thinkingTurn] }}
      />,
    );

    expect(screen.getByRole("button", { name: /正在思考/u })).toBeVisible();

    const commandTurn = {
      ...thinkingTurn,
      items: [
        ...thinkingTurn.items,
        {
          aggregatedOutput: "\u001b[32m处理中\u001b[0m",
          command: "pnpm test",
          commandActions: [],
          cwd: "/workspace/project",
          durationMs: 12_000,
          id: "command-running",
          status: "inProgress",
          type: "commandExecution",
        },
      ],
    } satisfies ThreadTurn;
    rerender(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [commandTurn] }}
      />,
    );

    await waitFor(() => expect(screen.queryByText("正在思考")).not.toBeInTheDocument());
    const processHeader = screen.getByRole("button", { name: /正在运行 pnpm test/u });
    fireEvent.click(processHeader);
    await waitFor(() => expect(screen.getByText("12s")).toBeVisible());
    expect(screen.queryByText("处理中")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "正在运行 pnpm test 12s" }));
    await waitFor(() => expect(screen.getByText("处理中")).toBeVisible());
    expect(screen.getByText("处理中")).toHaveStyle({
      color: "var(--ansi-color-2)",
    });
  });

  it("用户停止后保留最终回答和直出进度说明，过程块以中性停止摘要冻结耗时", async () => {
    const interruptedTurn = {
      durationMs: 10_000,
      id: "turn-interrupted",
      items: [
        { id: "user-interrupted", type: "userMessage", content: [{ type: "text", text: "执行计划" }] },
        { id: "commentary-interrupted", phase: "commentary", type: "agentMessage", text: "正在准备执行" },
        {
          id: "read-interrupted",
          type: "commandExecution",
          command: "cat README.md",
          commandActions: [{ type: "read", name: "README.md", path: "/workspace/README.md", command: "cat README.md" }],
          cwd: "/workspace",
          startedAtMs: 10_000,
          completedAtMs: 20_000,
          status: "completed",
        },
        { id: "answer-interrupted", phase: "final_answer", type: "agentMessage", text: "计划已制定" },
      ],
      itemsView: "full",
      status: "interrupted",
    } satisfies ThreadTurn;

    render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [interruptedTurn] }}
      />,
    );

    const workGroupHeader = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
    expect(workGroupHeader).toHaveAttribute("aria-expanded", "false");
    expect(workGroupHeader).toHaveAccessibleName(/已停止 · 已工作 10s · 1 次进度汇报/u);
    expect(screen.getByText("计划已制定")).toBeVisible();
    fireEvent.click(workGroupHeader);
    expect(await screen.findByRole("button", { name: /已停止 · 读取了 1 个文件 · 10s/u })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByText("正在准备执行")).toBeVisible();
  });

  it("支持 Alt+点击 批量展开或收起同回合内全部过程块，不影响其他回合", async () => {
    const turnA: ThreadTurn = {
      id: "turn-alt-a",
      status: "completed",
      itemsView: "full",
      items: [
        { id: "u-a", type: "userMessage", content: [{ type: "text", text: "任务 A" }] },
        { id: "r-a1", type: "reasoning", summary: ["阶段一思考"] },
        { id: "c-a", type: "agentMessage", phase: "commentary", text: "阶段一完成" },
        { id: "r-a2", type: "reasoning", summary: ["阶段二思考"] },
        { id: "ans-a", type: "agentMessage", phase: "final_answer", text: "任务 A 完成" },
      ],
    };
    const turnB: ThreadTurn = {
      id: "turn-alt-b",
      status: "completed",
      itemsView: "full",
      items: [
        { id: "u-b", type: "userMessage", content: [{ type: "text", text: "任务 B" }] },
        { id: "r-b1", type: "reasoning", summary: ["另一回合思考"] },
        { id: "ans-b", type: "agentMessage", phase: "final_answer", text: "任务 B 完成" },
      ],
    };
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [turnA, turnB] }} />);

    // turnA 含进度汇报收敛为上级工作过程组，turnB 单过程块免套壳
    const turnAWorkGroup = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
    fireEvent.click(turnAWorkGroup);

    const headers = Array.from(
      document.querySelectorAll<HTMLButtonElement>("[data-activity-group-header]"),
    );
    expect(headers).toHaveLength(3);
    expect(headers.every((header) => header.getAttribute("aria-expanded") === "false")).toBe(true);

    // Alt + 点击回合 A 的第一个过程块 -> 回合 A 全部展开，回合 B 保持折叠
    fireEvent.click(headers[0]!, { altKey: true });
    expect(headers[0]).toHaveAttribute("aria-expanded", "true");
    expect(headers[1]).toHaveAttribute("aria-expanded", "true");
    expect(headers[2]).toHaveAttribute("aria-expanded", "false");

    // 再次 Alt + 点击回合 A 的第二个过程块 -> 回合 A 全部收起
    fireEvent.click(headers[1]!, { altKey: true });
    expect(headers[0]).toHaveAttribute("aria-expanded", "false");
    expect(headers[1]).toHaveAttribute("aria-expanded", "false");
    expect(headers[2]).toHaveAttribute("aria-expanded", "false");
  });

  it("过程块折叠态穿透文件增删统计与失败计数，并在命令定位时自动展开对应过程块", async () => {
    const turn: ThreadTurn = {
      id: "turn-surface",
      durationMs: 2_400,
      status: "completed",
      itemsView: "full",
      items: [
        { id: "u-s", type: "userMessage", content: [{ type: "text", text: "检查异常" }] },
        {
          id: "fc-s",
          type: "fileChange",
          status: "completed",
          startedAtMs: 10_000,
          completedAtMs: 11_000,
          changes: [
            { path: "src/app.ts", kind: { type: "update" }, diff: "--- a/src/app.ts\n+++ b/src/app.ts\n+a\n+b\n-c" },
          ],
        },
        {
          id: "cmd-fail-s",
          type: "commandExecution",
          status: "completed",
          exitCode: 1,
          command: "pnpm test",
          commandActions: [],
          cwd: "/workspace",
          startedAtMs: 11_000,
          completedAtMs: 12_400,
          aggregatedOutput: "FAIL src/app.test.ts",
        },
        { id: "ans-s", type: "agentMessage", phase: "final_answer", text: "测试存在失败" },
      ],
    };
    const { rerender } = render(
      <ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />,
    );

    const header = document.querySelector<HTMLButtonElement>("[data-activity-group-header]")!;
    expect(header).toHaveAttribute("aria-expanded", "false");
    expect(header).toHaveTextContent("更新了 1 个文件，运行了 1 条命令");
    expect(header).toHaveTextContent("+2");
    expect(header).toHaveTextContent("−1");
    expect(header).toHaveTextContent("1 项失败");
    expect(header).toHaveTextContent("2s");
    expect(header.closest("[data-activity-group]")).toHaveAttribute("data-has-error", "true");

    // 触发命令定位 -> 自动展开所属过程块
    rerender(
      <ConversationView
        commandLocationRequest={{ itemId: "cmd-fail-s", requestId: 1 }}
        restoredThread={{ ...RESTORED, turns: [turn] }}
      />,
    );
    await waitFor(() => expect(header).toHaveAttribute("aria-expanded", "true"));
    await waitFor(() => expect(screen.getByText("运行 pnpm test · 失败")).toBeVisible());
  });

  it("用户问题达到四个时显示预览并跳转到对应问题", () => {
    const turns = Array.from({ length: 4 }, (_, index) => ({
      durationMs: 1_000,
      id: `turn-question-${index + 1}`,
      items: [
        {
          content: [{ text: `问题 ${index + 1}`, type: "text" as const }],
          id: `user-question-${index + 1}`,
          type: "userMessage" as const,
        },
        {
          id: `answer-question-${index + 1}`,
          phase: "final_answer" as const,
          text: `回答 ${index + 1}`,
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    })) satisfies ThreadTurn[];
    render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns }}
      />,
    );

    const navigation = screen.getByRole("navigation", { name: "历史问题快速导航" });
    const firstMarker = screen.getByRole("button", { name: "跳转到问题 1：问题 1" });
    expect(navigation).toContainElement(firstMarker);
    expect(firstMarker).toHaveTextContent("问题 1");
    expect(firstMarker).toHaveTextContent("回答 1");

    const scroller = screen.getByLabelText("会话消息");
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 200 },
      scrollHeight: { configurable: true, value: 1_200 },
    });
    scroller.scrollTop = 900;
    fireEvent.click(firstMarker);
    expect(scroller.scrollTop).toBe(24);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
  });

  it("历史导航在滚动、内容尺寸变化和新增问题后保持唯一正确的当前标记", () => {
    const contentResize = observeConversationResize();
    let rowHeight = 100;
    mockConversationRowHeight(() => rowHeight);
    const turns = Array.from({ length: 5 }, (_, index) => ({
      id: `navigation-turn-${index}`,
      items: [
        { id: `navigation-question-${index}`, type: "userMessage", content: [{ type: "text", text: `导航问题 ${index + 1}` }] },
        { id: `navigation-answer-${index}`, type: "agentMessage", text: `导航回答 ${index + 1}` },
      ],
      itemsView: "full",
      status: "completed",
    })) satisfies ThreadTurn[];
    const view = (visibleTurns: readonly ThreadTurn[]) => (
      <ConversationView restoredThread={{ ...RESTORED, turns: visibleTurns }} />
    );
    const { rerender } = render(view(turns.slice(0, 4)));
    const scroller = screen.getByLabelText("会话消息");
    let visibleTurnCount = 4;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 50 },
      scrollHeight: { configurable: true, get: () => visibleTurnCount * 2 * rowHeight },
    });
    const currentMarker = (questionNumber: number) => {
      const navigation = screen.getByRole("navigation", { name: "历史问题快速导航" });
      expect(navigation.querySelectorAll('[aria-current="location"]')).toHaveLength(1);
      expect(within(navigation).getByRole("button", {
        name: `跳转到问题 ${questionNumber}：导航问题 ${questionNumber}`,
      })).toHaveAttribute("aria-current", "location");
    };

    userScroll(scroller, 250);
    currentMarker(2);
    rowHeight = 50;
    act(contentResize);
    currentMarker(3);

    visibleTurnCount = turns.length;
    rerender(view(turns));
    currentMarker(5);
    userScroll(scroller, 125);
    currentMarker(2);
    rerender(view(turns.map((turn) => ({ ...turn }))));
    currentMarker(2);
  });

  it("长会话跨页滚动只测量少量行，清除旧波形且重复通知不改写样式", () => {
    const measure = mockConversationRowHeight(() => 100);
    const turns = Array.from({ length: 32 }, (_, index) => ({
      id: `turn-${index}`,
      items: [
        { id: `q-${index}`, type: "userMessage", content: [{ type: "text", text: `问题 ${index}` }] },
        { id: `a-${index}`, type: "agentMessage", text: "回答" },
      ],
      itemsView: "full",
      status: "completed",
    })) satisfies ThreadTurn[];
    render(<ConversationView restoredThread={{ ...RESTORED, turns }} />);
    const scroller = screen.getByLabelText("会话消息");
    const markers = screen.getByRole("navigation").querySelectorAll("button");
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 400 },
      scrollHeight: { configurable: true, value: turns.length * 200 },
    });
    userScroll(scroller, 50);
    expect(markers[0]).toHaveAttribute("aria-current", "location");
    const writes = vi.spyOn(CSSStyleDeclaration.prototype, "setProperty");
    measure.mockClear();
    scroller.scrollTop = 28 * 200 + 150;
    fireEvent.scroll(scroller);
    expect(measure.mock.calls.length).toBeLessThanOrEqual(Math.ceil(Math.log2(turns.length)) + 4);
    expect(markers[28]).toHaveAttribute("aria-current", "location");
    expect(markers[0]).not.toHaveAttribute("aria-current");
    expect(markers[0]!.style.getPropertyValue("--question-marker-scale")).toBe("");
    expect(writes.mock.calls.length).toBeLessThanOrEqual(6);
    writes.mockClear();
    fireEvent.scroll(scroller);
    expect(writes).not.toHaveBeenCalled();
  });

  it("同回合的各个问题只预览自身首条最终回答，后续回合的回答不串入", () => {
    const question = (id: string) => ({
      id, type: "userMessage" as const, content: [{ type: "text" as const, text: id }],
    });
    const answer = (id: string) => ({
      id, type: "agentMessage" as const, phase: "final_answer" as const, text: id,
    });
    const turns = [
      { ...TURN, id: "first", items: [question("甲"), answer("答一"), answer("补充"), question("乙")] },
      { ...TURN, id: "second", items: [answer("前言"), question("丙"), question("丁"), answer("答四")] },
    ];
    render(<ConversationView restoredThread={{ ...RESTORED, turns }} />);
    const markers = screen.getByRole("navigation").querySelectorAll("button");
    expect(Array.from(markers, (marker) => marker.textContent)).toEqual(["甲答一", "乙", "丙", "丁答四"]);
  });

  it("滚动回答时不渲染问题的粘性副本", () => {
    const turns = Array.from({ length: 3 }, (_, index) => ({
      id: `turn-sticky-${index + 1}`,
      items: [
        {
          content: [{ text: `历史问题 ${index + 1}`, type: "text" as const }],
          id: `user-sticky-${index + 1}`,
          type: "userMessage" as const,
        },
        {
          id: `answer-sticky-${index + 1}`,
          phase: "final_answer" as const,
          text: `历史回答 ${index + 1}`,
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    })) satisfies ThreadTurn[];
    render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    userScroll(scroller, 100);
    scroller.scrollTop = 320;
    fireEvent.scroll(scroller);
    expect(screen.getAllByText("历史问题 1")).toHaveLength(1);
    expect(screen.getAllByText("历史问题 2")).toHaveLength(1);
    expect(scroller.parentElement?.querySelector("[data-sticky-question]"))
      .not.toBeInTheDocument();
  });

  it("短会话开始流式回答后保持新问题位置", () => {
    const completedTurn = {
      id: "turn-blank-space-1",
      items: [
        {
          content: [{ text: "较短的历史问题", type: "text" as const }],
          id: "user-blank-space-1",
          type: "userMessage" as const,
        },
        {
          id: "answer-blank-space-1",
          phase: "final_answer" as const,
          text: "较短的历史回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [completedTurn] }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollTop = 0;
    let maximumScrollTop = 0;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 800 },
      scrollHeight: {
        configurable: true,
        get: () => maximumScrollTop + 800,
      },
      scrollTop: {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = Math.min(value, maximumScrollTop);
        },
      },
    });
    const activeQuestion = {
      id: "turn-blank-space-2",
      items: [
        {
          content: [{ text: "新问题", type: "text" as const }],
          id: "user-blank-space-2",
          type: "userMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;

    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [completedTurn, activeQuestion],
        }}
      />,
    );

    expect(scroller.scrollTop).toBe(0);
    maximumScrollTop = 1_000;

    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [
            completedTurn,
            {
              ...activeQuestion,
              items: [
                ...activeQuestion.items,
                {
                  id: "answer-blank-space-2",
                  text: "开始流式回答",
                  type: "agentMessage" as const,
                },
              ],
            },
          ],
        }}
      />,
    );

    expect(scroller.scrollTop).toBe(0);
  });

  it("离开底部后活动项更新不改变滚动位置", () => {
    const activeTurn = {
      durationMs: 1_000,
      id: "turn-activity-following",
      items: [
        {
          content: [{ text: "检查活动滚动", type: "text" as const }],
          id: "user-activity-following",
          type: "userMessage" as const,
        },
        {
          id: "reasoning-activity-following",
          summary: ["正在检查可见空白"],
          type: "reasoning" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    const activeThread = {
      ...RESTORED,
      turns: [activeTurn],
    } satisfies RestoredThread;
    const { rerender } = render(
      <ConversationView
        restoredThread={activeThread}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 500 },
      scrollHeight: { configurable: true, value: 1_500 },
    });
    userScroll(scroller, 100);

    rerender(
      <ConversationView
        restoredThread={{
          ...activeThread,
          turns: [{ ...activeTurn, durationMs: 2_000 }],
        }}
      />,
    );

    expect(scroller.scrollTop).toBe(100);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

    rerender(
      <ConversationView
        restoredThread={{
          ...activeThread,
          turns: [{ ...activeTurn, durationMs: 3_000 }],
        }}
      />,
    );

    expect(scroller.scrollTop).toBe(100);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
  });

  it("回到底部操作使用原生滚动范围并恢复跟随", () => {
    const activeTurn = {
      id: "turn-activity-jump",
      items: [
        {
          content: [{ text: "检查活动位置", type: "text" as const }],
          id: "user-activity-jump",
          type: "userMessage" as const,
        },
        {
          id: "reasoning-activity-jump",
          summary: ["正在检查回到底部"],
          type: "reasoning" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [activeTurn] }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollHeight = 2_000;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 500 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });
    userScroll(scroller, 100);

    fireEvent.click(screen.getByRole("button", { name: "回到底部" }));

    expect(scroller.scrollTop).toBe(1_500);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /正在思考/u })).toBeVisible();

    scrollHeight = 2_200;
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [{ ...activeTurn, durationMs: 1_000 }],
        }}
      />,
    );

    expect(scroller.scrollTop).toBe(1_700);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();
  });

  it("进行中的回答回到底部后保持可见", () => {
    const activeTurn = {
      id: "turn-answer-composer",
      items: [
        {
          content: [{ text: "继续回答", type: "text" as const }],
          id: "user-answer-composer",
          type: "userMessage" as const,
        },
        {
          id: "answer-composer",
          text: "输入区上方的最新 AI 回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [activeTurn] }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 500 },
      scrollHeight: { configurable: true, value: 2_000 },
    });
    userScroll(scroller, 100);

    fireEvent.click(screen.getByRole("button", { name: "回到底部" }));

    expect(scroller.scrollTop).toBe(1_500);
    expect(screen.getByText("输入区上方的最新 AI 回答")).toBeVisible();
  });

  it("进行中的长会话可访问全部历史 AI 回答并回到最新回答", async () => {
    class FakeResizeObserver {
      constructor(_callback: ResizeObserverCallback) {}
      disconnect() {}
      observe() {}
      unobserve() {}
    }
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      value: FakeResizeObserver,
    });
    const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (!this.matches("[data-row-key]")) {
          return originalBoundingRect.call(this);
        }
        const height = this.dataset.rowKey?.includes(":segment:user-")
          ? 96
          : 180;
        return {
          bottom: height,
          height,
          left: 0,
          right: 0,
          toJSON: () => ({}),
          top: 0,
          width: 0,
          x: 0,
          y: 0,
        };
      });
    const historyTurns = Array.from({ length: 20 }, (_, index) => ({
      id: `turn-ai-history-${index}`,
      items: [
        {
          content: [{ text: `历史问题 ${index}`, type: "text" as const }],
          id: `user-ai-history-${index}`,
          type: "userMessage" as const,
        },
        {
          id: `answer-ai-history-${index}`,
          phase: "final_answer" as const,
          text: `历史 AI 回答 ${index}`,
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    })) satisfies ThreadTurn[];
    const activeTurn = {
      id: "turn-ai-active",
      items: [
        {
          content: [{ text: "继续生成回答", type: "text" as const }],
          id: "user-ai-active",
          type: "userMessage" as const,
        },
        {
          id: "commentary-ai-active",
          phase: "commentary" as const,
          text: "当前 AI 进度",
          type: "agentMessage" as const,
        },
        {
          id: "answer-ai-active",
          text: "当前最新 AI 回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    render(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          metadata: { ...RESTORED.metadata, id: "thread-ai-scrolling" },
          turns: [...historyTurns, activeTurn],
        }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollTop = 0;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 240 },
      scrollHeight: { configurable: true, value: 7_000 },
      scrollTop: {
        configurable: true,
        get: () => scrollTop,
        set: (value: number) => {
          scrollTop = value;
        },
      },
    });

    await waitFor(() => expect(scroller.scrollTop).toBe(6_760));
    const visibleHistoryAnswers = new Set<string>();
    historyTurns.forEach((_turn, index) => {
      userScroll(scroller, index * 276);
      const answer = `历史 AI 回答 ${index}`;
      const answerRow = scroller.querySelector<HTMLElement>(
        `[data-row-key="turn-ai-history-${index}:segment:answer-ai-history-${index}"]`,
      );
      expect(answerRow).not.toBeNull();
      expect(within(answerRow!).getByText(answer)).toBeVisible();
      visibleHistoryAnswers.add(answer);
    });
    expect(visibleHistoryAnswers.size).toBe(20);

    userScroll(scroller, 0);
    fireEvent.click(screen.getByRole("button", { name: "回到底部" }));
    expect(scroller.scrollTop).toBe(6_760);
    fireEvent.scroll(scroller);

    expect(screen.getByText("当前 AI 进度")).toBeVisible();
    expect(screen.getByText("当前最新 AI 回答")).toBeVisible();
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();
  });

  it("新问题恢复自动跟随，手动离底后运行中内容保持位置", () => {
    const firstTurn = {
      id: "turn-follow-1",
      items: [
        {
          content: [{ text: "历史问题", type: "text" as const }],
          id: "user-follow-1",
          type: "userMessage" as const,
        },
        {
          id: "answer-follow-1",
          phase: "final_answer" as const,
          text: "历史回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [firstTurn] }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollHeight = 1_720;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 500 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });
    userScroll(scroller, 600);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

    const activeTurn = {
      id: "turn-follow-2",
      items: [
        {
          content: [{ text: "新问题", type: "text" as const }],
          id: "user-follow-2",
          type: "userMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    const activeThread = {
      ...RESTORED,
      turns: [firstTurn, activeTurn],
    } satisfies RestoredThread;
    scrollHeight = 2_000;
    rerender(
      <ConversationView
        restoredThread={activeThread}
      />,
    );

    expect(scroller.scrollTop).toBe(0);
    expect(screen.queryByRole("button", { name: "回到底部" }))
      .not.toBeInTheDocument();

    userScroll(scroller, 600);
    const streamingTurn = {
      ...activeTurn,
      items: [
        ...activeTurn.items,
        {
          id: "answer-follow-2",
          text: "正在流式回答",
          type: "agentMessage" as const,
        },
      ],
    } satisfies ThreadTurn;
    scrollHeight = 2_300;
    rerender(
      <ConversationView
        restoredThread={{ ...activeThread, turns: [firstTurn, streamingTurn] }}
      />,
    );

    expect(scroller.scrollTop).toBe(600);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();
  });

  it("加载更早回合后保持当前滚动锚点", async () => {
    const currentTurn = {
      ...TURN,
      id: "turn-current",
    } satisfies ThreadTurn;
    const olderTurn = {
      ...TURN,
      id: "turn-older",
      items: TURN.items.map((item) => ({ ...item, id: `older-${item.id}` })),
    } satisfies ThreadTurn;
    const onLoadOlderTurns = vi.fn(async () => true);
    const { rerender } = render(
      <ConversationView
        hasOlderTurns
        onLoadOlderTurns={onLoadOlderTurns}
        restoredThread={{ ...RESTORED, turns: [currentTurn] }}
      />,
    );
    const scroller = screen.getByLabelText("会话消息");
    let scrollHeight = 1_000;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 500 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });
    userScroll(scroller, 120);

    fireEvent.click(screen.getByRole("button", { name: "加载更早内容" }));
    expect(onLoadOlderTurns).toHaveBeenCalledOnce();

    scrollHeight = 1_360;
    rerender(
      <ConversationView
        hasOlderTurns={false}
        onLoadOlderTurns={onLoadOlderTurns}
        restoredThread={{ ...RESTORED, turns: [olderTurn, currentTurn] }}
      />,
    );

    await waitFor(() => expect(scroller.scrollTop).toBe(480));
  });

  it("用户消息和回复默认复制原文，按住 Shift 复制最新的纯文本", async () => {
    const writeText = vi.fn(async (_value: string) => undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const view = (text: string) => (
      <ConversationView restoredThread={{ ...RESTORED, turns: [{
        ...TURN,
        items: [
          { id: "q", type: "userMessage", content: [{ type: "text", text: "**提问**" }] },
          { id: "a", type: "agentMessage", phase: "final_answer", text },
        ],
      }] }} />
    );
    const { rerender } = render(view("**初稿**"));
    const question = screen.getByRole("button", { name: "复制用户消息" });
    const answer = screen.getByRole("button", { name: "复制 AI 回答" });
    fireEvent.click(question);
    fireEvent.click(question, { shiftKey: true });
    fireEvent.click(answer);
    rerender(view("**定稿**"));
    fireEvent.click(answer, { shiftKey: true });
    await waitFor(() => expect(screen.getByText("复制 AI 回答成功")).toBeInTheDocument());
    expect(writeText.mock.calls.flat()).toEqual(["**提问**", "提问", "**初稿**", "定稿"]);
  });

  it("从回答所在 turn 发起分叉并标记最新回合", () => {
    const onForkTurn = vi.fn();
    render(
      <ConversationView
        onForkTurn={onForkTurn}
        restoredThread={RESTORED}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "在新会话中继续" }));
    expect(onForkTurn).toHaveBeenCalledWith("turn-1", true);
  });

  it("最新与历史回答的操作图标和时间点默认隐藏", () => {
    const turns = [
      {
        completedAt: new Date(2026, 6, 19, 12, 10).getTime() / 1_000,
        durationMs: 5_000,
        id: "turn-history",
        items: [
          {
            content: [{ text: "历史问题", type: "text" as const }],
            id: "user-history",
            type: "userMessage" as const,
          },
          {
            id: "answer-history",
            phase: "final_answer" as const,
            text: "历史回答",
            type: "agentMessage" as const,
          },
        ],
        itemsView: "full" as const,
        startedAt: new Date(2026, 6, 19, 12, 9).getTime() / 1_000,
        status: "completed" as const,
      },
      {
        completedAt: new Date(2026, 6, 19, 12, 20).getTime() / 1_000,
        durationMs: 5_000,
        id: "turn-latest",
        items: [
          {
            content: [{ text: "最新问题", type: "text" as const }],
            id: "user-latest",
            type: "userMessage" as const,
          },
          {
            id: "answer-latest",
            phase: "final_answer" as const,
            text: "最新回答",
            type: "agentMessage" as const,
          },
        ],
        itemsView: "full" as const,
        startedAt: new Date(2026, 6, 19, 12, 19).getTime() / 1_000,
        status: "completed" as const,
      },
    ] satisfies ThreadTurn[];
    render(
      <ConversationView
        onForkTurn={vi.fn()}
        restoredThread={{ ...RESTORED, turns }}
      />,
    );

    const historicalAnswer = screen.getByText("历史回答").closest("article")!;
    const latestAnswer = screen.getByText("最新回答").closest("article")!;
    const historicalQuestion = screen.getByText("历史问题").closest("article")!;
    const historicalQuestionCopy = within(historicalQuestion).getByRole("button", {
      name: "复制用户消息",
    });
    const historicalCopy = within(historicalAnswer).getByRole("button", {
      name: "复制 AI 回答",
    });
    const latestCopy = within(latestAnswer).getByRole("button", {
      name: "复制 AI 回答",
    });
    const latestContinue = within(latestAnswer).getByRole("button", {
      name: "在新会话中继续",
    });
    const historicalQuestionTime = within(historicalQuestion).getByText("2026-07-19 12:09");
    const historicalTime = within(historicalAnswer).getByText("2026-07-19 12:10");
    const latestTime = within(latestAnswer).getByText("2026-07-19 12:20");
    const latestCopyTooltip = within(latestCopy).getByText("复制");
    const latestContinueTooltip = within(latestContinue).getByText("在新会话中继续");

    expect(historicalQuestionCopy).not.toBeVisible();
    expect(historicalQuestionTime).not.toBeVisible();
    expect(historicalCopy).not.toBeVisible();
    expect(latestCopy).not.toBeVisible();
    expect(latestContinue).not.toBeVisible();
    expect(historicalTime).not.toBeVisible();
    expect(latestTime).not.toBeVisible();
    expect(latestCopy.querySelector("svg")).toBeInTheDocument();
    expect(latestContinue.querySelector("svg")).toBeInTheDocument();
    expect(latestCopyTooltip).not.toBeVisible();
    expect(latestContinueTooltip).not.toBeVisible();
    expect(historicalQuestionTime.parentElement?.previousElementSibling).toContainElement(
      screen.getByText("历史问题"),
    );

    historicalAnswer.focus();
    expect(historicalAnswer).toHaveFocus();
  });

  it("长消息流挂载全部内容", () => {
    class FakeResizeObserver {
      constructor(_callback: ResizeObserverCallback) {}
      disconnect() {}
      observe() {}
      unobserve() {}
    }
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      value: FakeResizeObserver,
    });
    const longTurn = {
      ...TURN,
      items: Array.from({ length: 1_000 }, (_, index) => ({
        id: `agent-${index}`,
        text: `回答 ${index}`,
        type: "agentMessage" as const,
      })),
    } satisfies ThreadTurn;
    const longThread = {
      ...RESTORED,
      metadata: { ...RESTORED.metadata, turns: [longTurn] },
      turns: [longTurn],
    } satisfies RestoredThread;

    render(
      <ConversationView
        restoredThread={longThread}
      />,
    );

    expect(screen.getAllByText(/回答 \d+/u)).toHaveLength(1_000);
  });

  it("从侧边栏加载会话后等待真实行高再定位到底部", async () => {
    class FakeResizeObserver {
      constructor(_callback: ResizeObserverCallback) {}
      disconnect() {}
      observe() {}
      unobserve() {}
    }
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      value: FakeResizeObserver,
    });
    const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("aria-label") === "会话消息" ? 240 : 0;
      });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute("aria-label") !== "会话消息") {
          return 0;
        }
        const list = this.querySelector<HTMLElement>("[data-conversation-list]");
        const rows = list?.querySelectorAll<HTMLElement>("[data-row-key]") ?? [];
        return Array.from(rows).reduce(
          (height, row) => height + row.getBoundingClientRect().height,
          148,
        );
      });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (!this.matches("[data-row-key]")) {
          return originalBoundingRect.call(this);
        }
        const height = this.textContent?.includes("很长的历史回答") ? 720 : 70;
        return {
          bottom: height,
          height,
          left: 0,
          right: 0,
          toJSON: () => ({}),
          top: 0,
          width: 0,
          x: 0,
          y: 0,
        };
      });
    const turn = {
      id: "turn-short-loaded",
      items: [
        {
          content: [{ text: "历史问题", type: "text" as const }],
          id: "user-short-loaded",
          type: "userMessage" as const,
        },
        {
          id: "answer-short-loaded",
          phase: "final_answer" as const,
          text: "很长的历史回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    } satisfies ThreadTurn;
    const loadedThread = {
      ...RESTORED,
      metadata: {
        ...RESTORED.metadata,
        id: "thread-short-loaded",
        turns: [turn],
      },
      turns: [turn],
    } satisfies RestoredThread;
    const { rerender } = render(<ConversationPlaceholder kind="loading" />);

    rerender(
      <ConversationView
        restoredThread={loadedThread}
      />,
    );

    const scroller = screen.getByLabelText("会话消息");
    expect(scroller.querySelectorAll("[data-row-key]")).toHaveLength(2);
    await waitFor(() =>
      expect(scroller.scrollTop).toBe(
        scroller.scrollHeight - scroller.clientHeight,
      ),
    );
  });

  it("从侧边栏加载完整长会话后定位到底部", async () => {
    class FakeResizeObserver {
      constructor(_callback: ResizeObserverCallback) {}
      disconnect() {}
      observe() {}
      unobserve() {}
    }
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      value: FakeResizeObserver,
    });
    const originalBoundingRect = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.getAttribute("aria-label") === "会话消息" ? 240 : 0;
      });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (this.getAttribute("aria-label") !== "会话消息") {
          return 0;
        }
        const list = this.querySelector<HTMLElement>("[data-conversation-list]");
        const rows = list?.querySelectorAll<HTMLElement>("[data-row-key]") ?? [];
        return Array.from(rows).reduce(
          (height, row) => height + row.getBoundingClientRect().height,
          148,
        );
      });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (!this.matches("[data-row-key]")) {
          return originalBoundingRect.call(this);
        }
        const height = this.textContent?.includes("历史回答 19") ? 420 : 70;
        return {
          bottom: height,
          height,
          left: 0,
          right: 0,
          toJSON: () => ({}),
          top: 0,
          width: 0,
          x: 0,
          y: 0,
        };
      });
    const turns = Array.from({ length: 20 }, (_, index) => ({
      id: `turn-loaded-${index}`,
      items: [
        {
          content: [{ text: `历史问题 ${index}`, type: "text" as const }],
          id: `user-loaded-${index}`,
          type: "userMessage" as const,
        },
        {
          id: `answer-loaded-${index}`,
          phase: "final_answer" as const,
          text: `历史回答 ${index}`,
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "completed" as const,
    })) satisfies ThreadTurn[];
    const loadedThread = {
      ...RESTORED,
      metadata: { ...RESTORED.metadata, id: "thread-loaded", turns },
      turns,
    } satisfies RestoredThread;
    const { rerender } = render(<ConversationPlaceholder kind="loading" />);

    rerender(
      <ConversationView
        restoredThread={loadedThread}
      />,
    );

    const scroller = screen.getByLabelText("会话消息");
    await waitFor(() =>
      expect(scroller.querySelector(
        '[data-row-key="turn-loaded-19:segment:answer-loaded-19"]',
      )).not.toBeNull(),
    );
    await waitFor(() =>
      expect(scroller.scrollTop).toBe(
        scroller.scrollHeight - scroller.clientHeight,
      ),
    );
  });

  it("区分空白、加载和错误主区状态", () => {
    const { rerender } = render(<ConversationPlaceholder kind="blank" />);
    expect(screen.getByRole("status")).toHaveTextContent("发送第一条消息时才会创建");
    rerender(<ConversationPlaceholder kind="loading" />);
    expect(screen.getByRole("status")).toHaveTextContent("正在恢复会话");
    rerender(<ConversationPlaceholder kind="error" />);
    expect(screen.getByRole("alert")).toHaveTextContent("无法恢复会话");
    rerender(
      <ConversationPlaceholder
        detail="当前会话使用 legacy 历史格式，无法加载完整历史"
        kind="error"
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "当前会话使用 legacy 历史格式，无法加载完整历史",
    );
    const onNewTask = vi.fn();
    rerender(
      <ConversationPlaceholder kind="deleted" onNewTask={onNewTask} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("不能继续提交输入");
    fireEvent.click(screen.getByRole("button", { name: "返回新建页" }));
    expect(onNewTask).toHaveBeenCalledOnce();
  });

  it("工具载荷与未知活动统一使用结构化卡片展示语义标题、高亮、复制和超长折叠", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const longResult = Object.fromEntries(
      Array.from({ length: 18 }, (_, index) => [`row_${index + 1}`, index + 1]),
    );
    const unknownItem = {
      id: "future-item",
      type: "futureProtocolItem",
      secret: "top-secret",
      status: "ok",
    } as unknown as ThreadTurn["items"][number];

    render(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [{
            ...TURN,
            items: [
              TURN.items[0]!,
              {
                arguments: { query: "codex", token: "mcp-secret" },
                id: "mcp-rich",
                result: { content: [], structuredContent: longResult },
                server: "docs",
                status: "completed",
                tool: "search",
                type: "mcpToolCall",
              },
              {
                arguments: { template: "chart" },
                id: "dynamic-rich",
                status: "completed",
                tool: "render",
                type: "dynamicToolCall",
              },
              {
                agentsStates: { worker: { message: "完成", status: "completed" } },
                id: "collab-rich",
                receiverThreadIds: [],
                senderThreadId: "thread-1",
                status: "completed",
                tool: "wait",
                type: "collabAgentToolCall",
              },
              {
                id: "fn-text",
                name: "read_status",
                output: "运行正常",
                type: "functionCallOutput",
              },
              unknownItem,
            ],
          }],
        }}
      />,
    );

    const groupButton = screen.getByRole("button", { name: /完成了 5 项操作/u });
    fireEvent.click(groupButton);

    const mcpButton = await screen.findByRole("button", { name: "MCP · docs / search · 完成" });
    fireEvent.click(mcpButton);

    const mcpInputCard = await screen.findByRole("region", { name: "输入参数" });
    expect(mcpInputCard.textContent).toContain("••••••");
    expect(mcpInputCard.textContent).not.toContain("mcp-secret");
    expect(mcpInputCard.querySelector('[data-token="key"]')?.textContent).toBe("\"query\"");

    const mcpResultCard = screen.getByRole("region", { name: "返回结果" });
    expect(mcpResultCard).toHaveAttribute("data-collapsed", "true");
    expect(mcpResultCard.textContent).not.toContain("\"row_18\"");
    const expandButton = within(mcpResultCard).getByRole("button", { name: /展开全部/u });
    fireEvent.click(expandButton);
    expect(mcpResultCard).toHaveAttribute("data-collapsed", "false");
    expect(mcpResultCard.textContent).toContain("\"row_18\"");
    fireEvent.click(within(mcpResultCard).getByRole("button", { name: "收起" }));
    expect(mcpResultCard).toHaveAttribute("data-collapsed", "true");

    fireEvent.click(within(mcpInputCard).getByRole("button", { name: "复制输入参数" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect((writeText.mock.calls[0] as unknown as readonly [string])[0]).not.toContain("mcp-secret");

    fireEvent.click(screen.getByRole("button", { name: "工具 · client / render · 完成" }));
    await waitFor(() => expect(screen.getAllByRole("region", { name: "输入参数" })).toHaveLength(2));

    fireEvent.click(screen.getByRole("button", { name: "协作代理 · wait · 完成" }));
    expect(await screen.findByRole("region", { name: "代理状态" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "工具结果 · read_status" }));
    const fnCard = await waitFor(() => {
      const cards = screen.getAllByRole("region", { name: "返回结果" });
      const textCard = cards.find((card) => card.textContent?.includes("运行正常"));
      expect(textCard).toBeDefined();
      return textCard!;
    });
    expect(within(fnCard).getByText("1 行")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "未知活动" }));
    const unknownCard = await screen.findByRole("region", { name: "原始 JSON" });
    expect(unknownCard.textContent).not.toContain("top-secret");
    expect(unknownCard.textContent).toContain("••••••");
    expect(within(unknownCard).getByRole("button", { name: "复制原始 JSON" })).toBeVisible();
  });

  it("长工作流自动折叠中间非失败非运行步骤，展开后可见步骤超 6 步展示底部轻收起按钮", async () => {
    const items: ThreadTurn["items"] = [
      TURN.items[0]!,
      ...Array.from({ length: 12 }, (_, index) => ({
        aggregatedOutput: `output-${index + 1}`,
        command: `cmd-${index + 1}`,
        commandActions: [],
        cwd: "/workspace",
        ...(index === 5 ? { exitCode: 1 } : { exitCode: 0 }),
        id: `step-${index + 1}`,
        status: index === 7 ? ("inProgress" as const) : ("completed" as const),
        type: "commandExecution" as const,
      })),
    ];

    render(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [{ ...TURN, items, status: "inProgress" }],
        }}
      />,
    );

    const groupHeader = document.querySelector<HTMLButtonElement>("[data-activity-group-header]")!;
    fireEvent.click(groupHeader);

    // 前 2 步、后 4 步、失败第 6 步、运行中第 8 步均直接可见
    await waitFor(() => expect(screen.getByText("运行了 cmd-1")).toBeVisible());
    expect(screen.getByText("运行了 cmd-2")).toBeVisible();
    expect(screen.getByText("运行 cmd-6 · 失败")).toBeVisible();
    expect(screen.getByText("正在运行 cmd-8", { selector: "[data-activity-title]" })).toBeVisible();
    expect(screen.getByText("运行了 cmd-12")).toBeVisible();
    expect(screen.queryByText("运行了 cmd-4")).not.toBeInTheDocument();

    // 2 + 2(固定) + 4 = 8 个直接可见步骤 > 6，底部出现轻收起按钮
    expect(screen.getByRole("button", { name: "收起处理过程" })).toBeVisible();

    const expandMiddle = screen.getByRole("button", { name: "展开其余 3 个步骤" });
    fireEvent.click(expandMiddle);
    await waitFor(() => expect(screen.getByText("运行了 cmd-4")).toBeVisible());

    fireEvent.click(screen.getByRole("button", { name: "收起处理过程" }));
    expect(groupHeader).toHaveAttribute("aria-expanded", "false");
  });

  it("工作流命令卡片与结构化卡片点击放大查看触发 onOpenTextPreview", async () => {
    const onOpenTextPreview = vi.fn();
    const longOutput = Array.from({ length: 30 }, (_, i) => `line-${i + 1}`).join("\n");
    const longCommand = Array.from({ length: 12 }, (_, i) => `echo step-${i + 1}`).join("\n");
    const longPayload = Object.fromEntries(
      Array.from({ length: 16 }, (_, i) => [`key_${i + 1}`, i + 1]),
    );

    render(
      <ConversationView
        onOpenTextPreview={onOpenTextPreview}
        restoredThread={{
          ...RESTORED,
          turns: [{
            ...TURN,
            items: [
              TURN.items[0]!,
              {
                aggregatedOutput: longOutput,
                command: longCommand,
                commandActions: [],
                cwd: "/workspace",
                exitCode: 0,
                id: "cmd-preview",
                status: "completed",
                type: "commandExecution",
              },
              {
                arguments: longPayload,
                id: "mcp-preview",
                server: "docs",
                status: "completed",
                tool: "query",
                type: "mcpToolCall",
              },
            ],
          }],
        }}
      />,
    );

    fireEvent.click(document.querySelector<HTMLButtonElement>("[data-activity-group-header]")!);
    const cmdButton = await screen.findByRole("button", { name: /运行了 echo step-1/u });
    fireEvent.click(cmdButton);

    await waitFor(() => expect(screen.getByRole("button", { name: "放大查看命令" })).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "放大查看命令" }));
    expect(onOpenTextPreview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        language: "bash",
        text: longCommand,
        type: "text",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "放大查看命令输出" }));
    expect(onOpenTextPreview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        ansi: true,
        text: longOutput,
        type: "text",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "MCP · docs / query · 完成" }));
    const mcpCard = await screen.findByRole("region", { name: "输入参数" });
    fireEvent.click(within(mcpCard).getByRole("button", { name: "放大查看输入参数" }));
    expect(onOpenTextPreview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        language: "json",
        title: "输入参数",
        type: "text",
      }),
    );
  });

  it("输入框聚焦时按 PageUp/PageDown 平滑翻页、连续快按累加目标，长按与减弱动效即时滚动", () => {
    const matchMedia = vi.fn((_query: string) => ({ matches: false }));
    vi.stubGlobal("matchMedia", matchMedia);
    try {
      testingLibraryRender(
        <ConversationWorkspace
          composer={<textarea aria-label="任务输入" data-composer-input />}
        >
          <style>{`[aria-label="会话消息"] { padding-bottom: 0px; }`}</style>
          <ConversationView restoredThread={RESTORED} />
        </ConversationWorkspace>,
      );
      const scroller = screen.getByLabelText("会话消息");
      const composer = screen.getByRole("textbox", { name: "任务输入" });
      Object.defineProperties(scroller, {
        clientHeight: { configurable: true, value: 400 },
        scrollHeight: { configurable: true, value: 2_000 },
      });
      scroller.scrollTop = 1_600;
      fireEvent.scroll(scroller);
      const scrollTo = vi.fn();
      Object.defineProperty(scroller, "scrollTo", {
        configurable: true,
        value: scrollTo,
      });

      composer.focus();
      expect(fireEvent.keyDown(composer, { key: "PageUp" })).toBe(false);
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 1_250, behavior: "smooth" });
      expect(composer).toHaveFocus();

      // 动画尚未到达目标位置时再次快按，目标按整页累加
      scroller.scrollTop = 1_480;
      fireEvent.scroll(scroller);
      expect(fireEvent.keyDown(composer, { key: "PageUp" })).toBe(false);
      expect(scrollTo).toHaveBeenLastCalledWith({ top: 900, behavior: "smooth" });

      // 长按重复事件直接即时滚动，避免平滑动画频繁重启动
      scroller.scrollTop = 900;
      fireEvent.scroll(scroller);
      expect(fireEvent.keyDown(composer, { key: "PageUp", repeat: true })).toBe(false);
      expect(scroller.scrollTop).toBe(550);
      expect(scrollTo).toHaveBeenCalledTimes(2);

      // 减弱动效时单次按键也使用即时滚动
      matchMedia.mockImplementation((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
      }));
      expect(fireEvent.keyDown(composer, { key: "PageDown" })).toBe(false);
      expect(scroller.scrollTop).toBe(900);
      expect(scrollTo).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("输入框聚焦时按 PageUp 离开底部保持阅读位置、触顶加载更早历史、翻回底部恢复跟随", () => {
    const onLoadOlderTurns = vi.fn(async () => true);
    const activeTurn = {
      id: "turn-composer-page-scroll",
      items: [
        {
          content: [{ text: "长对话问题", type: "text" as const }],
          id: "user-composer-page-scroll",
          type: "userMessage" as const,
        },
        {
          id: "answer-composer-page-scroll",
          text: "正在回答",
          type: "agentMessage" as const,
        },
      ],
      itemsView: "full" as const,
      status: "inProgress" as const,
    } satisfies ThreadTurn;
    const activeThread = {
      ...RESTORED,
      turns: [activeTurn],
    } satisfies RestoredThread;
    const { rerender } = testingLibraryRender(
      <ConversationWorkspace
        composer={<textarea aria-label="任务输入" data-composer-input />}
      >
        <style>{`[aria-label="会话消息"] { padding-bottom: 0px; }`}</style>
        <ConversationView
          hasOlderTurns
          onLoadOlderTurns={onLoadOlderTurns}
          restoredThread={activeThread}
        />
      </ConversationWorkspace>,
    );
    const scroller = screen.getByLabelText("会话消息");
    const composer = screen.getByRole("textbox", { name: "任务输入" });
    let scrollHeight = 1_100;
    Object.defineProperties(scroller, {
      clientHeight: { configurable: true, value: 400 },
      scrollHeight: { configurable: true, get: () => scrollHeight },
    });
    scroller.scrollTop = 700;
    fireEvent.scroll(scroller);
    composer.focus();

    // 向上翻页脱离底部跟随
    expect(fireEvent.keyDown(composer, { key: "PageUp" })).toBe(false);
    expect(scroller.scrollTop).toBe(350);
    expect(screen.getByRole("button", { name: "回到底部" })).toBeVisible();

    // 流式内容增长时保持阅读位置，不跳回底部
    scrollHeight = 1_400;
    rerender(
      <ConversationWorkspace
        composer={<textarea aria-label="任务输入" data-composer-input />}
      >
        <style>{`[aria-label="会话消息"] { padding-bottom: 0px; }`}</style>
        <ConversationView
          hasOlderTurns
          onLoadOlderTurns={onLoadOlderTurns}
          restoredThread={{
            ...activeThread,
            turns: [{
              ...activeTurn,
              items: activeTurn.items.map((item) =>
                item.id === "answer-composer-page-scroll"
                  ? { ...item, text: "正在回答，内容继续增长" }
                  : item),
            }],
          }}
        />
      </ConversationWorkspace>,
    );
    expect(scroller.scrollTop).toBe(350);

    // 再次向上翻到顶部附近触发加载更早历史
    expect(fireEvent.keyDown(composer, { key: "PageUp" })).toBe(false);
    expect(scroller.scrollTop).toBe(0);
    expect(onLoadOlderTurns).toHaveBeenCalledTimes(1);

    // 向下翻回底部后隐藏回到底部按钮并恢复跟随
    expect(fireEvent.keyDown(composer, { key: "PageDown" })).toBe(false);
    expect(fireEvent.keyDown(composer, { key: "PageDown" })).toBe(false);
    expect(fireEvent.keyDown(composer, { key: "PageDown" })).toBe(false);
    expect(scroller.scrollTop).toBe(1_000);
    expect(screen.queryByRole("button", { name: "回到底部" })).not.toBeInTheDocument();
  });

  it("等待用户审批时关闭扫光并暂停秒表，审批结束后扣除等待时长", async () => {
    vi.useFakeTimers();
    const workflow = new WorkflowHistory();
    const cmd: Command = {
      id: "cmd-wait",
      type: "commandExecution",
      status: "inProgress",
      command: "rm -rf build",
      commandActions: [],
      cwd: "/workspace",
      startedAtMs: 100_000,
    };
    const runningTurn: ThreadTurn = {
      id: "turn-wait",
      status: "inProgress",
      itemsView: "full",
      items: [
        { id: "u-wait", type: "userMessage", content: [{ type: "text", text: "清理构建" }] },
        cmd,
      ],
    };

    workflow.observe({
      method: "item/started",
      params: { threadId: RESTORED.metadata.id, turnId: "turn-wait", startedAtMs: 100_000, item: cmd },
    });
    const finishApproval = workflow.begin({
      id: 99,
      method: "item/commandExecution/requestApproval",
      params: {
        threadId: RESTORED.metadata.id,
        turnId: "turn-wait",
        itemId: "cmd-wait",
        startedAtMs: 106_000,
        reason: "删除目录需要确认",
      },
    })!;

    const { rerender } = render(
      <ConversationView
        restoredThread={{ ...RESTORED, turns: [runningTurn] }}
        workflow={workflow}
      />,
    );

    const header = document.querySelector<HTMLButtonElement>("[data-activity-group-header]")!;
    expect(header).toHaveAttribute("data-waiting", "true");
    expect(header).toHaveTextContent("等待你确认");
    expect(header).toHaveTextContent("6s");
    expect(header.innerHTML).not.toContain("processSummaryShimmer");

    // 等待用户 20 秒期间，秒表始终停留在 6s
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(header).toHaveTextContent("6s");

    // 用户同意并完成命令（20s 等待 + 4s 后续执行 -> 净工作 10s）
    finishApproval("resolved", { decision: "accept" });
    rerender(
      <ConversationView
        restoredThread={{
          ...RESTORED,
          turns: [{
            ...runningTurn,
            status: "completed",
            items: [
              runningTurn.items[0]!,
              { ...cmd, status: "completed", completedAtMs: 130_000 },
            ],
          }],
        }}
        workflow={workflow}
      />,
    );

    expect(header).not.toHaveAttribute("data-waiting");
    expect(header).toHaveTextContent("运行了 1 条命令");
    expect(header).toHaveTextContent("10s");
  });

  it("纯思考块精准反映 reasoning 自身耗时且不混入最终回答时间", () => {
    const turn: ThreadTurn = {
      id: "turn-pure-think",
      status: "completed",
      durationMs: 28_200,
      itemsView: "full",
      items: [
        { id: "u-think", type: "userMessage", content: [{ type: "text", text: "解释原理" }] },
        {
          id: "r-think",
          type: "reasoning",
          summary: ["梳理核心原理"],
          startedAtMs: 10_000,
          completedAtMs: 18_200,
        },
        {
          id: "a-think",
          type: "agentMessage",
          phase: "final_answer",
          text: "这是详细解释",
          startedAtMs: 18_200,
          completedAtMs: 38_200,
        },
      ],
    };
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);

    expect(screen.getByRole("button", { name: "思考了 8s" })).toBeVisible();
    // 单段工作流不显示收尾总结条
    expect(document.querySelector("[data-turn-work-summary]")).toBeNull();
  });

  it.each([
    { status: "completed" as const, expected: "已工作 1m 24s", summaryExpected: "本轮工作 · 1m 24s", d1: 44_000, d2: 40_000 },
    { status: "interrupted" as const, expected: "已停止 · 已工作 42s", summaryExpected: "已停止 · 已工作 42s", d1: 20_000, d2: 22_000 },
    { status: "failed" as const, expected: "工作失败 · 35s", summaryExpected: "工作失败 · 35s", d1: 15_000, d2: 20_000 },
  ])("多段工作流在 $status 态：带最终回答由上级折叠栏吸纳汇总，无最终回答保留收尾总结条", ({ status, expected, summaryExpected, d1, d2 }) => {
    const baseItems: ThreadTurn["items"] = [
      { id: "u-m", type: "userMessage", content: [{ type: "text", text: "多阶段任务" }] },
      {
        id: "c-m1",
        type: "commandExecution",
        status: "completed",
        command: "ls",
        commandActions: [],
        cwd: "/workspace",
        startedAtMs: 10_000,
        completedAtMs: 10_000 + d1,
      },
      {
        id: "mid-m",
        type: "agentMessage",
        phase: "commentary",
        text: "进入第二阶段",
        startedAtMs: 10_000 + d1,
        completedAtMs: 20_000 + d1,
      },
      {
        id: "c-m2",
        type: "commandExecution",
        status: "completed",
        command: "pnpm test",
        commandActions: [],
        cwd: "/workspace",
        startedAtMs: 20_000 + d1,
        completedAtMs: 20_000 + d1 + d2,
      },
    ];
    const withAnswerTurn: ThreadTurn = {
      id: `turn-multi-${status}`,
      status,
      itemsView: "full",
      items: [
        ...baseItems,
        {
          id: "ans-m",
          type: "agentMessage",
          phase: "final_answer",
          text: "最终结论",
          startedAtMs: 20_000 + d1 + d2,
          completedAtMs: 60_000 + d1 + d2,
        },
      ],
    };
    const { unmount } = render(<ConversationView restoredThread={{ ...RESTORED, turns: [withAnswerTurn] }} />);

    // 已有上级折叠栏覆盖本轮工作过程，不再重复渲染 TurnWorkSummary
    expect(document.querySelector("[data-turn-work-summary]")).toBeNull();
    const groupHeader = document.querySelector<HTMLElement>("[data-work-group-header]")!;
    expect(groupHeader).toBeVisible();
    expect(groupHeader).toHaveTextContent(expected);
    expect(groupHeader).toHaveTextContent("1 次进度汇报");

    const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-row-type]"));
    const groupIdx = rows.findIndex((row) => row.dataset.rowType === "workGroup");
    const answerIdx = rows.findIndex((row) => row.dataset.readingItemId === "ans-m");
    expect(groupIdx).toBeGreaterThan(0);
    expect(groupIdx).toBeLessThan(answerIdx);
    unmount();

    // 未启用上级折叠组且回合结束有 >= 2 个过程块时保留 TurnWorkSummary
    const withoutAnswerTurn: ThreadTurn = {
      id: `turn-multi-no-answer-${status}`,
      status,
      itemsView: "full",
      items: baseItems,
    };
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [withoutAnswerTurn] }} />);
    expect(document.querySelector("[data-work-group-header]")).toBeNull();
    const summary = document.querySelector<HTMLElement>("[data-turn-work-summary]")!;
    expect(summary).toBeVisible();
    expect(summary).toHaveTextContent(summaryExpected);
  });

  it("展开过程块后在全类型步骤右侧柔和展示高精度单步耗时", async () => {
    const turn: ThreadTurn = {
      id: "turn-step-durations",
      status: "completed",
      itemsView: "full",
      items: [
        { id: "u-sd", type: "userMessage", content: [{ type: "text", text: "全面检查" }] },
        {
          id: "r-sd",
          type: "reasoning",
          summary: ["分析步骤"],
          startedAtMs: 1_000,
          completedAtMs: 2_400,
        },
        {
          id: "cmd-sd",
          type: "commandExecution",
          status: "completed",
          command: "pnpm lint",
          commandActions: [],
          cwd: "/workspace",
          durationMs: 480,
          startedAtMs: 2_500,
          completedAtMs: 2_980,
        },
        {
          id: "fc-sd",
          type: "fileChange",
          status: "completed",
          startedAtMs: 3_000,
          completedAtMs: 5_000,
          changes: [{ path: "src/x.ts", kind: { type: "update" }, diff: "+a\n-b" }],
        },
        {
          id: "mcp-sd",
          type: "mcpToolCall",
          status: "completed",
          server: "docs",
          tool: "lookup",
          arguments: {},
          durationMs: 1_600,
          startedAtMs: 5_000,
          completedAtMs: 6_600,
        },
        {
          id: "web-sd",
          type: "webSearch",
          query: "vitest",
          startedAtMs: 6_500,
          completedAtMs: 7_250,
        },
        {
          id: "plan-sd",
          type: "plan",
          text: "1. 完成检查",
          startedAtMs: 7_300,
          completedAtMs: 10_300,
        },
      ],
    };
    render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);

    const header = document.querySelector<HTMLButtonElement>("[data-activity-group-header]")!;
    fireEvent.click(header);

    await waitFor(() => {
      expect(screen.getByText("1.4s")).toBeVisible();
      expect(screen.getByText("480ms")).toBeVisible();
      expect(screen.getByText("2s")).toBeVisible();
      expect(screen.getByText("1.6s")).toBeVisible();
      expect(screen.getByText("750ms")).toBeVisible();
      expect(screen.getByText("3s")).toBeVisible();
    });
  });

  describe("本轮工作过程上级可折叠容器", () => {
    it("运行中无非空最终回答时不显示折叠栏，收到首个非空 final_answer 后原地收敛并自动折叠", () => {
      vi.useFakeTimers();
      const baseItems: ThreadTurn["items"] = [
        { id: "u-wg", type: "userMessage", content: [{ type: "text", text: "分析代码" }] },
        { id: "c-wg-1", type: "agentMessage", phase: "commentary", text: "先查看入口文件" },
        {
          id: "cmd-wg-1",
          type: "commandExecution",
          status: "completed",
          command: "cat src/App.tsx",
          commandActions: [{ type: "read", name: "App.tsx", path: "/workspace/src/App.tsx", command: "cat src/App.tsx" }],
          cwd: "/workspace",
          startedAtMs: 10_000,
          completedAtMs: 16_000,
        },
      ];
      const runningTurn: ThreadTurn = {
        id: "turn-wg-live",
        status: "inProgress",
        itemsView: "full",
        items: baseItems,
      };
      const { rerender } = render(
        <ConversationView restoredThread={{ ...RESTORED, turns: [runningTurn] }} />,
      );

      // 运行中不显示上级折叠栏，保持平铺流式呈现
      expect(document.querySelector("[data-work-group-header]")).toBeNull();
      expect(screen.getByText("先查看入口文件")).toBeVisible();
      const workGroupNode = document.querySelector("[data-work-group]")!;

      // 收到空白 final_answer 时仍不折叠
      rerender(
        <ConversationView
          restoredThread={{
            ...RESTORED,
            turns: [{
              ...runningTurn,
              items: [
                ...baseItems,
                { id: "ans-wg", type: "agentMessage", phase: "final_answer", text: "   \n " },
              ],
            }],
          }}
        />,
      );
      expect(document.querySelector("[data-work-group-header]")).toBeNull();
      expect(screen.getByText("先查看入口文件")).toBeVisible();

      // 收到首个非空 final_answer 文本：容器不重挂载，Header 显现并自动触发两阶段折叠
      rerender(
        <ConversationView
          restoredThread={{
            ...RESTORED,
            turns: [{
              ...runningTurn,
              items: [
                ...baseItems,
                { id: "ans-wg", type: "agentMessage", phase: "final_answer", text: "分析完成" },
              ],
            }],
          }}
        />,
      );
      expect(document.querySelector("[data-work-group]")).toBe(workGroupNode);
      const header = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
      expect(header).toBeVisible();
      expect(header).toHaveAttribute("aria-expanded", "false");
      expect(header).toHaveTextContent("已工作 6s");
      expect(header).toHaveTextContent("1 次进度汇报");
      expect(screen.getByText("分析完成")).toBeVisible();

      // 80ms 淡出 + 170ms 缩高后卸载展开内容
      act(() => vi.advanceTimersByTime(300));
      expect(workGroupNode).toHaveAttribute("data-expanded", "false");
      expect(screen.queryByText("先查看入口文件")).not.toBeInTheDocument();
    });

    it("历史带最终回答回合默认折叠，单过程块无进度汇报触发免套壳不渲染上级折叠栏", () => {
      const collapsibleTurn: ThreadTurn = {
        id: "turn-wg-history",
        status: "completed",
        itemsView: "full",
        items: [
          { id: "u-h", type: "userMessage", content: [{ type: "text", text: "排查问题" }] },
          { id: "c-h", type: "agentMessage", phase: "commentary", text: "定位到异常模块" },
          {
            id: "fc-h",
            type: "fileChange",
            status: "completed",
            startedAtMs: 1_000,
            completedAtMs: 5_000,
            changes: [{ path: "src/a.ts", kind: { type: "update" }, diff: "--- a\n+++ b\n+x\n+y\n-z" }],
          },
          {
            id: "cmd-h-fail",
            type: "commandExecution",
            status: "completed",
            exitCode: 1,
            command: "pnpm test",
            commandActions: [],
            cwd: "/workspace",
            startedAtMs: 5_000,
            completedAtMs: 9_000,
          },
          { id: "ans-h", type: "agentMessage", phase: "final_answer", text: "已修复并说明失败原因" },
        ],
      };
      const singleBlockTurn: ThreadTurn = {
        id: "turn-wg-single",
        status: "completed",
        itemsView: "full",
        items: [
          { id: "u-single", type: "userMessage", content: [{ type: "text", text: "读个文件" }] },
          {
            id: "cmd-single",
            type: "commandExecution",
            status: "completed",
            command: "cat README.md",
            commandActions: [{ type: "read", name: "README.md", path: "/workspace/README.md", command: "cat README.md" }],
            cwd: "/workspace",
          },
          { id: "ans-single", type: "agentMessage", phase: "final_answer", text: "已读取" },
        ],
      };

      render(
        <ConversationView
          restoredThread={{ ...RESTORED, turns: [collapsibleTurn, singleBlockTurn] }}
        />,
      );

      // 只有第一个回合启用上级折叠，第二个单过程块免套壳
      const workHeaders = document.querySelectorAll<HTMLButtonElement>("[data-work-group-header]");
      expect(workHeaders).toHaveLength(1);
      const header = workHeaders[0]!;
      expect(header).toHaveAttribute("aria-expanded", "false");
      expect(header).toHaveTextContent("已工作 8s");
      expect(header).toHaveTextContent("1 次进度汇报");
      expect(header).toHaveTextContent("+2");
      expect(header).toHaveTextContent("−1");
      expect(header).toHaveTextContent("1 项失败");
      expect(header.closest("[data-work-group]")).toHaveAttribute("data-has-error", "true");
      expect(screen.queryByText("定位到异常模块")).not.toBeInTheDocument();
      expect(screen.getByText("已修复并说明失败原因")).toBeVisible();

      // 第二个回合直接展示单个过程块
      expect(screen.getByRole("button", { name: "读取了 1 个文件" })).toBeVisible();
      expect(screen.getByText("已读取")).toBeVisible();
    });

    it("极简工作概览兼容无耗时、多阶段微标以及超过 4 个子段时的底部轻收起按钮", async () => {
      const turn: ThreadTurn = {
        id: "turn-wg-long",
        status: "completed",
        itemsView: "full",
        items: [
          { id: "u-l", type: "userMessage", content: [{ type: "text", text: "执行多步任务" }] },
          { id: "r-l1", type: "reasoning", summary: ["阶段一"] },
          { id: "compact-l1", type: "contextCompaction" },
          { id: "r-l2", type: "reasoning", summary: ["阶段二"] },
          { id: "compact-l2", type: "contextCompaction" },
          { id: "ans-l", type: "agentMessage", phase: "final_answer", text: "全部完成" },
        ],
      };

      render(<ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />);

      const header = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
      expect(header).toHaveTextContent("工作过程");
      expect(header).toHaveTextContent("2 个阶段");

      fireEvent.click(header);
      const bottomCollapse = await screen.findByRole("button", { name: "收起工作过程" });
      expect(bottomCollapse).toBeVisible();
      fireEvent.click(bottomCollapse);
      expect(header).toHaveAttribute("aria-expanded", "false");
    });

    it("用户手动展开后继续流式更新最终回答不会再次自动合上", () => {
      vi.useFakeTimers();
      const baseItems: ThreadTurn["items"] = [
        { id: "u-ov", type: "userMessage", content: [{ type: "text", text: "写文档" }] },
        { id: "c-ov", type: "agentMessage", phase: "commentary", text: "整理大纲" },
        { id: "r-ov", type: "reasoning", summary: ["梳理结构"] },
      ];
      const { rerender } = render(
        <ConversationView
          restoredThread={{
            ...RESTORED,
            turns: [{ id: "turn-ov", status: "inProgress", itemsView: "full", items: baseItems }],
          }}
        />,
      );

      // 首次非空最终回答触发自动折叠
      rerender(
        <ConversationView
          restoredThread={{
            ...RESTORED,
            turns: [{
              id: "turn-ov",
              status: "inProgress",
              itemsView: "full",
              items: [
                ...baseItems,
                { id: "ans-ov", type: "agentMessage", phase: "final_answer", text: "第一段" },
              ],
            }],
          }}
        />,
      );
      const header = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
      expect(header).toHaveAttribute("aria-expanded", "false");
      act(() => vi.advanceTimersByTime(300));

      // 用户手动展开
      fireEvent.click(header);
      expect(header).toHaveAttribute("aria-expanded", "true");
      act(() => vi.advanceTimersByTime(260));
      expect(screen.getByText("整理大纲")).toBeVisible();

      // 继续流式追加最终回答与回合完成，绝不再自动合上
      rerender(
        <ConversationView
          restoredThread={{
            ...RESTORED,
            turns: [{
              id: "turn-ov",
              status: "inProgress",
              itemsView: "full",
              items: [
                ...baseItems,
                { id: "ans-ov", type: "agentMessage", phase: "final_answer", text: "第一段\n第二段" },
              ],
            }],
          }}
        />,
      );
      rerender(
        <ConversationView
          restoredThread={{
            ...RESTORED,
            turns: [{
              id: "turn-ov",
              status: "completed",
              itemsView: "full",
              items: [
                ...baseItems,
                { id: "ans-ov", type: "agentMessage", phase: "final_answer", text: "第一段\n第二段\n完成" },
              ],
            }],
          }}
        />,
      );
      act(() => vi.advanceTimersByTime(300));
      expect(header).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByText("整理大纲")).toBeVisible();
    });

    it("阅读防打断：用户已展开内部过程块时，最终回答到达暂缓自动折叠仅显现顶栏", () => {
      vi.useFakeTimers();
      const baseItems: ThreadTurn["items"] = [
        { id: "u-guard", type: "userMessage", content: [{ type: "text", text: "检查日志" }] },
        { id: "c-guard", type: "agentMessage", phase: "commentary", text: "读取构建日志" },
        { id: "r-guard", type: "reasoning", summary: ["检查关键错误"] },
      ];
      const { rerender } = render(
        <ConversationView
          restoredThread={{
            ...RESTORED,
            turns: [{ id: "turn-guard", status: "inProgress", itemsView: "full", items: baseItems }],
          }}
        />,
      );

      // 用户在运行中主动展开内部过程块（同时进入 activity 阅读模式）
      const innerHeader = document.querySelector<HTMLButtonElement>("[data-activity-group-header]")!;
      fireEvent.click(innerHeader);
      act(() => vi.advanceTimersByTime(260));
      expect(innerHeader).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByText("检查关键错误")).toBeVisible();

      // 最终回答到达：显现外层折叠栏，但暂缓自动折叠以防打断阅读
      rerender(
        <ConversationView
          restoredThread={{
            ...RESTORED,
            turns: [{
              id: "turn-guard",
              status: "inProgress",
              itemsView: "full",
              items: [
                ...baseItems,
                { id: "ans-guard", type: "agentMessage", phase: "final_answer", text: "检查结论" },
              ],
            }],
          }}
        />,
      );
      act(() => vi.advanceTimersByTime(300));

      const workHeader = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
      expect(workHeader).toBeVisible();
      expect(workHeader).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByText("读取构建日志")).toBeVisible();
      expect(screen.getByText("检查关键错误")).toBeVisible();
      expect(screen.getByText("检查结论")).toBeVisible();
    });

    it("命令定位穿透：commandLocationRequest 命中折叠组内命令时自动展开外层与对应过程块", async () => {
      const turn: ThreadTurn = {
        id: "turn-locate-wg",
        status: "completed",
        itemsView: "full",
        items: [
          { id: "u-loc", type: "userMessage", content: [{ type: "text", text: "运行测试" }] },
          { id: "c-loc", type: "agentMessage", phase: "commentary", text: "执行单测" },
          {
            id: "cmd-loc-target",
            type: "commandExecution",
            status: "completed",
            exitCode: 1,
            command: "pnpm test:unit",
            commandActions: [],
            cwd: "/workspace",
            aggregatedOutput: "FAIL unit",
          },
          { id: "ans-loc", type: "agentMessage", phase: "final_answer", text: "发现 1 个失败" },
        ],
      };

      const { rerender } = render(
        <ConversationView restoredThread={{ ...RESTORED, turns: [turn] }} />,
      );

      const workHeader = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
      expect(workHeader).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByText("执行单测")).not.toBeInTheDocument();

      rerender(
        <ConversationView
          commandLocationRequest={{ itemId: "cmd-loc-target", requestId: 1 }}
          restoredThread={{ ...RESTORED, turns: [turn] }}
        />,
      );

      await waitFor(() => expect(workHeader).toHaveAttribute("aria-expanded", "true"));
      await waitFor(() => expect(screen.getByText("执行单测")).toBeVisible());
      await waitFor(() => expect(screen.getByText("运行 pnpm test:unit · 失败")).toBeVisible());
    });

    it("历史未加载详情回合点击占位入口加载出多段工作过程后自动保持展开，不瞬间折叠回去", async () => {
      const user = { id: "u-def", type: "userMessage" as const, content: [{ type: "text" as const, text: "回溯历史" }] };
      const answer = { id: "ans-def", type: "agentMessage" as const, phase: "final_answer" as const, text: "历史结论" };
      const summaryTurn: ThreadTurn = {
        id: "turn-deferred-wg",
        status: "completed",
        itemsView: "summary",
        items: [user, answer],
      };
      const onLoadTurnItemPage = vi.fn(async () => true);

      const { rerender } = render(
        <ConversationView
          onLoadTurnItemPage={onLoadTurnItemPage}
          restoredThread={{ ...RESTORED, turns: [summaryTurn] }}
        />,
      );

      // 未加载前保持单个占位入口，无多余上级折叠栏
      expect(document.querySelector("[data-work-group-header]")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "查看处理过程" }));
      expect(onLoadTurnItemPage).toHaveBeenCalledWith("turn-deferred-wg");

      // 加载详情返回含 commentary 与多过程块的完整工作过程
      const loadedItems: ThreadTurn["items"] = [
        user,
        { id: "c-def-1", type: "agentMessage", phase: "commentary", text: "历史阶段一说明" },
        { id: "r-def-1", type: "reasoning", summary: ["历史思考一"] },
        { id: "c-def-2", type: "agentMessage", phase: "commentary", text: "历史阶段二说明" },
        { id: "r-def-2", type: "reasoning", summary: ["历史思考二"] },
        answer,
      ];
      rerender(
        <ConversationView
          onLoadTurnItemPage={onLoadTurnItemPage}
          restoredThread={{
            ...RESTORED,
            turns: [{ ...summaryTurn, itemsView: "full", items: loadedItems }],
          }}
          turnItemPages={new Map([[summaryTurn.id, {
            items: loadedItems,
            nextCursor: null,
            complete: true,
            loading: false,
            error: false,
          }]])}
        />,
      );

      const workHeader = document.querySelector<HTMLButtonElement>("[data-work-group-header]")!;
      expect(workHeader).toBeVisible();
      expect(workHeader).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByText("历史阶段一说明")).toBeVisible();
      expect(screen.getByText("历史阶段二说明")).toBeVisible();
    });
  });
});
