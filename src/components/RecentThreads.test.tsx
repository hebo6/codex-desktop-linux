import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, type ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ThreadSummary } from "../app/useServerThreads";
import { RecentThreads } from "./RecentThreads";

const OriginalResizeObserver = globalThis.ResizeObserver;

afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: OriginalResizeObserver,
  });
});

function threadRowName(title: string): RegExp {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(`^${escaped}，`, "u");
}

function getThreadRow(title: string): HTMLButtonElement {
  return screen.getByRole("button", { name: threadRowName(title) });
}

function queryThreadRow(title: string): HTMLButtonElement | null {
  return screen.queryByRole("button", { name: threadRowName(title) });
}

const THREAD_ONE = {
  cliVersion: "1.0.0",
  createdAt: 100,
  cwd: "/workspace/alpha",
  ephemeral: false,
  id: "thread-1",
  modelProvider: "openai",
  name: "服务端标题",
  preview: "第一条输入",
  projectId: null,
  sessionId: "session-1",
  source: "appServer",
  status: { activeFlags: [], type: "active" },
  turns: [],
  updatedAt: 200,
} satisfies ThreadSummary;

const THREAD_TWO = {
  ...THREAD_ONE,
  cwd: "/workspace/beta",
  id: "thread-2",
  name: null,
  preview: "预览标题\n第二行",
  sessionId: "session-2",
  status: { activeFlags: ["waitingOnApproval"], type: "active" },
} satisfies ThreadSummary;

function renderThreads(
  overrides: Partial<ComponentProps<typeof RecentThreads>> = {},
) {
  const onOpenThread = vi.fn();
  const onOpenThreadInNewTab = vi.fn();
  const onLoadMore = vi.fn();
  const onLoadMorePinnedThreads = vi.fn();
  const onLoadProjectThreads = vi.fn(async () => ({ hasMore: false }));
  const onNewTaskInProject = vi.fn();
  const onArchiveThread = vi.fn();
  const onDeleteThread = vi.fn();
  const onDismissArchiveNotice = vi.fn();
  const onUnarchiveThread = vi.fn();
  const onSetThreadPinned = vi.fn();
  const props: ComponentProps<typeof RecentThreads> = {
    archiveNotices: [],
    currentThreadId: THREAD_ONE.id,
    draftThreadIds: new Set(),
    error: null,
    grouped: false,
    hasMore: false,
    loadingMore: false,
    loadingMorePinnedThreads: false,
    onArchiveThread,
    onDeleteThread,
    onDismissArchiveNotice,
    onLoadMore,
    onLoadMorePinnedThreads,
    onLoadProjectThreads,
    onNewTaskInProject,
    onOpenThread,
    onOpenThreadInNewTab,
    onSetThreadPinned,
    onUnarchiveThread,
    pendingThreadIds: [],
    removingThreadIds: [],
    phase: "ready",
    pinnedThreads: [],
    threads: [THREAD_ONE, THREAD_TWO],
    view: "recent",
    ...overrides,
  };
  const rendered = render(<RecentThreads {...props} />);
  return {
    onArchiveThread,
    onDeleteThread,
    onDismissArchiveNotice,
    onLoadMore,
    onLoadMorePinnedThreads,
    onLoadProjectThreads,
    onNewTaskInProject,
    onOpenThread,
    onOpenThreadInNewTab,
    onSetThreadPinned,
    onUnarchiveThread,
    rerenderThreads(next: Partial<ComponentProps<typeof RecentThreads>>) {
      rendered.rerender(<RecentThreads {...props} {...next} />);
    },
  };
}

describe("RecentThreads", () => {
  it.each(["预览标题", "BETA", "第二行"])("搜索 %s 直接过滤原列表并复用会话行", (query) => {
    renderThreads({ search: { inputRef: createRef(), onClose: vi.fn() } });
    const list = screen.getByRole("list", { name: "最近会话" });
    const second = getThreadRow("预览标题");
    const input = screen.getByRole("searchbox", { name: "搜索会话" });
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: query } });
    expect(screen.getByRole("list", { name: "最近会话" })).toBe(list);
    expect(getThreadRow("预览标题")).toBe(second);
    expect(queryThreadRow("服务端标题")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "等待审批" })).toBeVisible();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: "没有这个会话" } });
    expect(screen.getByRole("status")).toHaveTextContent("没有匹配的会话");
    expect(screen.getByRole("list", { name: "最近会话" })).toBe(list);
  });

  it("过滤期间保留置顶和项目分组，显示所有匹配项且不触发分页，清空后恢复折叠状态", () => {
    const threads = Array.from({ length: 6 }, (_, index) => ({
      ...THREAD_ONE,
      id: `thread-${index + 10}`,
      name: `匹配标题 ${index + 1}`,
    }));
    const actions = renderThreads({
      currentThreadId: null,
      grouped: true,
      hasMore: true,
      hasMorePinnedThreads: true,
      pinnedThreads: [THREAD_TWO],
      search: { inputRef: createRef(), onClose: vi.fn() },
      threads: [...threads, THREAD_TWO],
    });
    expect(queryThreadRow("匹配标题 4")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "alpha" }));
    fireEvent.click(screen.getByRole("button", { name: "已置顶" }));
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "标题" } });
    expect(screen.getByRole("button", { name: "alpha" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "已置顶" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
    expect(getThreadRow("匹配标题 6")).toBeVisible();
    expect(screen.queryByRole("button", { name: /加载/u })).not.toBeInTheDocument();
    fireEvent.scroll(screen.getByRole("list", { name: "最近会话" }));
    expect(actions.onLoadMore).not.toHaveBeenCalled();
    expect(actions.onLoadMorePinnedThreads).not.toHaveBeenCalled();
    expect(actions.onLoadProjectThreads).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByRole("button", { name: "alpha" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "已置顶" })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "alpha" }));
    expect(getThreadRow("匹配标题 3")).toBeVisible();
    expect(queryThreadRow("匹配标题 4")).not.toBeInTheDocument();
  });

  it("过滤结果沿用归档、删除、置顶和在新标签打开操作，Esc 优先关闭右键菜单", () => {
    const onClose = vi.fn();
    const actions = renderThreads({ search: { inputRef: createRef(), onClose } });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "beta" } });
    const row = getThreadRow("预览标题");
    fireEvent.click(row, { ctrlKey: true });
    fireEvent(row, new MouseEvent("auxclick", { bubbles: true, button: 1 }));
    expect(actions.onOpenThreadInNewTab).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "归档“预览标题”" }));
    fireEvent.click(screen.getByRole("button", { name: "删除“预览标题”" }));
    expect(actions.onArchiveThread).toHaveBeenCalledWith(THREAD_TWO.id);
    expect(actions.onDeleteThread).toHaveBeenCalledWith(THREAD_TWO.id);
    fireEvent.contextMenu(row);
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "在新标签打开" }), { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.contextMenu(row);
    const input = screen.getByRole("searchbox");
    input.focus();
    expect(fireEvent.keyDown(input, { key: "Escape", isComposing: true })).toBe(true);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.contextMenu(row);
    fireEvent.click(screen.getByRole("menuitem", { name: "置顶会话" }));
    expect(actions.onSetThreadPinned).toHaveBeenCalledWith(THREAD_TWO.id, true);
  });

  it("搜索键盘导航复用会话行、跳过禁用项且支持输入法和空结果", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const actions = renderThreads({
      pendingThreadIds: [THREAD_ONE.id],
      search: { inputRef: createRef(), onClose },
    });
    const input = screen.getByRole("searchbox");
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "ArrowDown", isComposing: true });
    expect(fireEvent.keyDown(input, { key: "Escape", isComposing: true })).toBe(true);
    expect(input).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
    expect(actions.onOpenThread).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(actions.onOpenThread).toHaveBeenCalledWith(THREAD_TWO.id);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(getThreadRow("预览标题")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(actions.onOpenThread).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(getThreadRow("预览标题"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
    fireEvent.change(input, { target: { value: "不匹配" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(actions.onOpenThread).toHaveBeenCalledTimes(2);
  });

  it("已归档视图搜索后继续使用恢复行为", () => {
    const actions = renderThreads({
      search: { inputRef: createRef(), onClose: vi.fn() },
      view: "archived",
    });
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "beta" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(actions.onUnarchiveThread).toHaveBeenCalledWith(THREAD_TWO.id);
    expect(actions.onOpenThread).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "恢复“预览标题”" })).toBeInTheDocument();
  });

  it.each(["recent", "archived"] as const)("%s 列表的 Home/End 聚焦可用首尾项，跳过禁用和移除中的会话", async (view) => {
    const user = userEvent.setup();
    const threads = Array.from({ length: 5 }, (_, index) => ({
      ...THREAD_ONE,
      id: `navigation-${index}`,
      name: `导航会话 ${index}`,
    }));
    const actions = renderThreads({
      currentThreadId: null,
      pendingThreadIds: ["navigation-0", "navigation-4"],
      removingThreadIds: ["navigation-1"],
      search: { inputRef: createRef(), onClose: vi.fn() },
      threads,
      view,
    });
    const input = screen.getByRole("searchbox");
    // 搜索框仍保留 Home/End 的文本编辑行为
    expect(fireEvent.keyDown(input, { key: "Home" })).toBe(true);
    expect(fireEvent.keyDown(input, { key: "End" })).toBe(true);
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: "ArrowUp" });
    const first = getThreadRow("导航会话 2");
    const last = getThreadRow("导航会话 3");
    expect(last).toHaveFocus();
    expect(fireEvent.keyDown(last, { key: "Home" })).toBe(false);
    expect(first).toHaveFocus();
    expect(fireEvent.keyDown(first, { key: "End" })).toBe(false);
    expect(last).toHaveFocus();
    expect(actions.onOpenThread).not.toHaveBeenCalled();
    expect(actions.onUnarchiveThread).not.toHaveBeenCalled();
    await user.tab();
    expect(screen.getByRole("button", {
      name: `${view === "recent" ? "归档" : "恢复"}“导航会话 3”`,
    })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(first).toHaveFocus();
    await user.keyboard("{End}");
    expect(last).toHaveFocus();
    await user.keyboard("{Enter}");
    const activate = view === "recent" ? actions.onOpenThread : actions.onUnarchiveThread;
    expect(activate).toHaveBeenCalledWith("navigation-3");
  });

  it("重新加载期间保留已显示的会话列表", () => {
    renderThreads({ phase: "loading" });

    expect(screen.getByRole("list", { name: "最近会话" })).toBeVisible();
    expect(getThreadRow("服务端标题")).toBeVisible();
    expect(screen.queryByRole("status", { name: "正在加载最近会话" }))
      .not.toBeInTheDocument();
  });

  it("独立展示线程状态、activeFlag、项目和标题回退", () => {
    renderThreads();

    expect(getThreadRow("服务端标题")).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(getThreadRow("预览标题")).not.toHaveAttribute(
      "aria-current",
    );
    expect(
      getThreadRow("服务端标题").querySelector('[data-thread-status="active"]'),
    ).toHaveTextContent("运行中");
    expect(
      getThreadRow("预览标题").querySelector('[data-thread-status="active"]'),
    ).toHaveTextContent("运行中");
    expect(screen.getByRole("img", { name: "等待审批" })).toBeVisible();
    expect(screen.getByText("alpha")).toHaveAttribute("title", THREAD_ONE.cwd);
  });

  it("同时展示多个 activeFlag 且不覆盖线程状态", () => {
    const thread = {
      ...THREAD_ONE,
      status: {
        activeFlags: ["waitingOnApproval", "waitingOnUserInput"],
        type: "active",
      },
    } satisfies ThreadSummary;
    renderThreads({ threads: [thread] });

    expect(
      getThreadRow("服务端标题").querySelector('[data-thread-status="active"]'),
    ).toHaveTextContent("运行中");
    expect(screen.getByRole("img", { name: "等待审批" })).toHaveTextContent("待审批");
    expect(screen.getByRole("img", { name: "等待输入" })).toHaveTextContent("待回复");
  });

  it("在固定槽位展示可与运行状态并存的草稿标识", () => {
    renderThreads({ draftThreadIds: new Set([THREAD_ONE.id]) });

    const draft = screen.getByRole("img", { name: "存在未发送草稿" });
    expect(draft).toHaveAttribute("title", "存在未发送草稿");
    expect(draft).toHaveAttribute("data-present", "true");
    expect(draft.closest("button")?.querySelector("[data-thread-status]"))
      .toHaveTextContent("运行中");
    expect(document.querySelectorAll("[data-present]")).toHaveLength(1);
    expect(getThreadRow("预览标题"))
      .toHaveAttribute("data-has-draft", "false");
  });

  it("显示空闲与失败，隐藏 notLoaded，并独立显示待回复", () => {
    const idleThread = {
      ...THREAD_ONE,
      status: { type: "idle" },
    } satisfies ThreadSummary;
    const inputThread = {
      ...THREAD_TWO,
      status: { activeFlags: ["waitingOnUserInput"], type: "active" },
    } satisfies ThreadSummary;
    const failedThread = {
      ...THREAD_ONE,
      id: "thread-failed",
      name: "失败会话",
      sessionId: "session-failed",
      status: { type: "systemError" },
    } satisfies ThreadSummary;
    const notLoadedThread = {
      ...THREAD_ONE,
      id: "thread-not-loaded",
      name: "未加载会话",
      sessionId: "session-not-loaded",
      status: { type: "notLoaded" },
    } satisfies ThreadSummary;

    renderThreads({
      threads: [idleThread, inputThread, failedThread, notLoadedThread],
    });

    expect(
      getThreadRow("服务端标题").querySelector('[data-thread-status="idle"]'),
    ).toHaveTextContent("空闲");
    expect(
      getThreadRow("预览标题").querySelector('[data-thread-status="active"]'),
    ).toHaveTextContent("运行中");
    const activeMetadata = getThreadRow("预览标题")
      .querySelector("time")?.parentElement;
    expect(activeMetadata?.children[0]).toHaveAttribute(
      "data-thread-status",
      "active",
    );
    expect(activeMetadata?.children[1]).toHaveAttribute("title", THREAD_TWO.cwd);
    expect(screen.getByRole("img", { name: "等待输入" })).toHaveTextContent("待回复");
    expect(
      getThreadRow("失败会话").querySelector('[data-thread-status="systemError"]'),
    ).toHaveTextContent("失败");
    const notLoadedMetadata = getThreadRow("未加载会话")
      .querySelector("time")?.parentElement;
    expect(notLoadedMetadata?.querySelector("[data-thread-status]")).toBeNull();
    expect(notLoadedMetadata?.firstElementChild).toHaveAttribute(
      "title",
      THREAD_ONE.cwd,
    );
  });

  it("在空闲和状态同步中的会话展示待查看完成结果", () => {
    const idleThread = {
      ...THREAD_ONE,
      status: { type: "idle" },
    } satisfies ThreadSummary;
    renderThreads({
      pendingResultThreadIds: new Set([THREAD_ONE.id]),
      threads: [idleThread],
    });

    expect(
      screen.getByRole("img", { name: "任务已完成，等待查看" }),
    ).toHaveAttribute("data-status", "resultReady");
    expect(
      getThreadRow("服务端标题").querySelector('[data-thread-status="idle"]'),
    ).toHaveTextContent("空闲");
  });

  it("以易读相对时间展示各时间跨度并定时刷新", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-07T12:00:00-07:00"));
    const nowSeconds = Date.now() / 1_000;
    const elapsedSeconds = [
      5 * 60 + 30,
      2 * 60 * 60,
      3 * 24 * 60 * 60,
      2 * 7 * 24 * 60 * 60,
      3 * 30 * 24 * 60 * 60,
      2 * 365 * 24 * 60 * 60,
    ];
    const threads = elapsedSeconds.map((elapsed, index) => ({
      ...THREAD_ONE,
      id: `thread-relative-${index}`,
      name: `相对时间 ${index}`,
      sessionId: `session-relative-${index}`,
      updatedAt: nowSeconds - elapsed,
    } satisfies ThreadSummary));
    renderThreads({ threads });

    for (const label of [
      "5分钟前",
      "2小时前",
      "3天前",
      "2周前",
      "3个月前",
      "2年前",
    ]) {
      expect(screen.getByText(label)).toBeVisible();
    }
    act(() => vi.advanceTimersByTime(30_000));
    expect(screen.getByText("6分钟前")).toBeVisible();
  });

  it("支持点击和方向键移动会话焦点", () => {
    const { onOpenThread } = renderThreads();
    const first = getThreadRow("服务端标题");
    const second = getThreadRow("预览标题");

    first.focus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(second).toHaveFocus();
    fireEvent.click(second);
    expect(onOpenThread).toHaveBeenCalledWith(THREAD_TWO.id);
  });

  it("支持中键和键盘上下文菜单在新标签打开会话", () => {
    const { onOpenThreadInNewTab } = renderThreads();
    const first = getThreadRow("服务端标题");
    const second = getThreadRow("预览标题");

    fireEvent(
      first,
      new MouseEvent("auxclick", { bubbles: true, button: 1 }),
    );
    expect(onOpenThreadInNewTab).toHaveBeenCalledWith(THREAD_ONE.id);

    second.focus();
    fireEvent.keyDown(second, { key: "F10", shiftKey: true });
    const menu = screen.getByRole("menu", { name: "会话“预览标题”操作" });
    expect(menu).toBeVisible();
    fireEvent.click(screen.getByRole("menuitem", { name: "在新标签打开" }));
    expect(onOpenThreadInNewTab).toHaveBeenLastCalledWith(THREAD_TWO.id);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("支持右键打开并以 Esc 关闭会话上下文菜单", () => {
    renderThreads();
    const first = getThreadRow("服务端标题");

    fireEvent.contextMenu(first, { clientX: 80, clientY: 120 });
    expect(screen.getByRole("menuitem", { name: "在新标签打开" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("独立展示置顶分组并支持置顶操作和分页", () => {
    const {
      onLoadMorePinnedThreads,
      onSetThreadPinned,
    } = renderThreads({
      hasMorePinnedThreads: true,
      pinnedThreads: [THREAD_TWO],
    });

    expect(screen.getByRole("heading", { name: "已置顶" })).toBeVisible();
    expect(screen.getAllByRole("listitem").map((item) => item.textContent))
      .toEqual([
        expect.stringContaining("预览标题"),
        expect.stringContaining("服务端标题"),
      ]);
    fireEvent.click(screen.getByRole("button", { name: "加载更多置顶会话" }));
    expect(onLoadMorePinnedThreads).toHaveBeenCalledTimes(1);

    fireEvent.contextMenu(getThreadRow("预览标题"));
    fireEvent.click(screen.getByRole("menuitem", { name: "取消置顶" }));
    expect(onSetThreadPinned).toHaveBeenCalledWith(THREAD_TWO.id, false);

    fireEvent.contextMenu(getThreadRow("服务端标题"));
    fireEvent.click(screen.getByRole("menuitem", { name: "置顶会话" }));
    expect(onSetThreadPinned).toHaveBeenCalledWith(THREAD_ONE.id, true);
  });

  it("按工作目录分组并提供全局分页操作", () => {
    const { onLoadMore } = renderThreads({ grouped: true, hasMore: true });

    expect(screen.getByRole("button", { name: "alpha" })).toHaveAttribute(
      "title",
      THREAD_ONE.cwd,
    );
    expect(screen.getByRole("heading", { name: "beta" })).toBeVisible();
    const alphaGroup = screen.getByRole("button", { name: "alpha" });
    expect(alphaGroup).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(alphaGroup);
    expect(alphaGroup).toHaveAttribute("aria-expanded", "false");
    expect(queryThreadRow("服务端标题")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "加载更早会话" }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it("从项目组新建会话且不改变展开状态", () => {
    const otherThread = {
      ...THREAD_ONE,
      cwd: "",
      id: "thread-other",
      name: "其他会话",
      sessionId: "session-other",
    } satisfies ThreadSummary;
    const { onNewTaskInProject } = renderThreads({
      grouped: true,
      threads: [THREAD_ONE, otherThread],
    });
    const group = screen.getByRole("button", { name: "alpha" });
    const newTask = screen.getByRole("button", {
      name: `在 ${THREAD_ONE.cwd} 中新建会话`,
    });

    expect(newTask).toHaveAttribute("title", "在此项目中新建会话");
    expect(group).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(newTask);
    expect(onNewTaskInProject).toHaveBeenCalledWith(THREAD_ONE.cwd);
    expect(group).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("heading", { name: "其他会话" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "在  中新建会话" }),
    ).not.toBeInTheDocument();
  });

  it("每个项目初始显示三个会话并独立加载更多", () => {
    const threads = Array.from({ length: 7 }, (_, index) => ({
      ...THREAD_ONE,
      id: `thread-${index + 1}`,
      name: `会话 ${index + 1}`,
      sessionId: `session-${index + 1}`,
      status: { type: "idle" } as const,
      updatedAt: 300 - index,
    }));
    renderThreads({ currentThreadId: null, grouped: true, threads });

    expect(getThreadRow("会话 3")).toBeVisible();
    expect(queryThreadRow("会话 4")).not.toBeInTheDocument();
    const loadMore = screen.getByRole("button", {
      name: "加载“alpha”的更多会话",
    });
    fireEvent.click(loadMore);
    expect(getThreadRow("会话 6")).toBeVisible();
    expect(queryThreadRow("会话 7")).not.toBeInTheDocument();

    const group = screen.getByRole("button", { name: "alpha" });
    fireEvent.click(group);
    fireEvent.click(group);
    expect(getThreadRow("会话 6")).toBeVisible();

    fireEvent.click(screen.getByRole("button", {
      name: "加载“alpha”的更多会话",
    }));
    expect(getThreadRow("会话 7")).toBeVisible();
    expect(screen.queryByRole("button", {
      name: "加载“alpha”的更多会话",
    })).not.toBeInTheDocument();
  });

  it("自动显示项目内排序靠后的当前会话", () => {
    const threads = Array.from({ length: 7 }, (_, index) => ({
      ...THREAD_ONE,
      id: `thread-${index + 1}`,
      name: `会话 ${index + 1}`,
      sessionId: `session-${index + 1}`,
      status: { type: "idle" } as const,
      updatedAt: 300 - index,
    }));

    renderThreads({
      currentThreadId: "thread-7",
      grouped: true,
      threads,
    });

    expect(getThreadRow("会话 7")).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("移除会话后从项目内未显示会话自动补足", () => {
    const threads = Array.from({ length: 5 }, (_, index) => ({
      ...THREAD_ONE,
      id: `thread-${index + 1}`,
      name: `会话 ${index + 1}`,
      sessionId: `session-${index + 1}`,
      status: { type: "idle" } as const,
      updatedAt: 300 - index,
    }));
    const { rerenderThreads } = renderThreads({
      currentThreadId: null,
      grouped: true,
      threads,
    });
    expect(queryThreadRow("会话 4")).not.toBeInTheDocument();

    rerenderThreads({ threads: threads.slice(1) });

    expect(getThreadRow("会话 4")).toBeVisible();
    expect(queryThreadRow("会话 5")).not.toBeInTheDocument();
  });

  it("在项目组内展示加载失败并允许重试", async () => {
    const onLoadProjectThreads = vi.fn()
      .mockRejectedValueOnce(new Error("failed"))
      .mockResolvedValueOnce({ hasMore: false });
    const threads = Array.from({ length: 3 }, (_, index) => ({
      ...THREAD_ONE,
      id: `thread-${index + 1}`,
      name: `会话 ${index + 1}`,
      sessionId: `session-${index + 1}`,
      status: { type: "idle" } as const,
      updatedAt: 300 - index,
    }));
    renderThreads({
      currentThreadId: null,
      grouped: true,
      hasMore: true,
      onLoadProjectThreads,
      threads,
    });

    fireEvent.click(screen.getByRole("button", {
      name: "加载“alpha”的更多会话",
    }));
    const retry = await screen.findByRole("button", {
      name: "重试加载“alpha”的更多会话",
    });
    expect(retry).toHaveTextContent("加载失败，点击重试");
    fireEvent.click(retry);

    await waitFor(() => expect(onLoadProjectThreads).toHaveBeenCalledTimes(2));
    expect(onLoadProjectThreads).toHaveBeenNthCalledWith(
      1,
      THREAD_ONE.cwd,
      6,
    );
    await waitFor(() => expect(screen.queryByRole("button", {
      name: "重试加载“alpha”的更多会话",
    })).not.toBeInTheDocument());
  });

  it("滚动时不粘性置顶项目名称", () => {
    renderThreads({ grouped: true });
    const scroller = screen.getByRole("list", { name: "最近会话" });

    scroller.scrollTop = 40;
    fireEvent.scroll(scroller);
    expect(scroller.querySelector("[data-sticky-group-heading]")).toBeNull();
  });

  it("移除时相邻行与列表同步收起，撤销后同一会话恢复完整高度", () => {
    const { rerenderThreads } = renderThreads();
    const first = getThreadRow("服务端标题").closest("[data-virtual-key]");
    const next = getThreadRow("预览标题").closest("[data-virtual-key]");
    const canvas = first?.parentElement;
    expect(next).toHaveStyle({ transform: "translateY(88px)" });
    expect(canvas).toHaveStyle({ height: "144px" });

    rerenderThreads({ removingThreadIds: [THREAD_ONE.id] });
    expect(first).toHaveAttribute("data-removing", "true");
    expect(first).toHaveStyle({ height: "0px" });
    expect(next).toHaveStyle({ transform: "translateY(32px)" });
    expect(canvas).toHaveStyle({ height: "88px" });

    rerenderThreads({ threads: [THREAD_TWO] });
    expect(next).toHaveStyle({ transform: "translateY(32px)" });
    rerenderThreads({});
    expect(getThreadRow("服务端标题").closest("[data-virtual-key]"))
      .toHaveStyle({ height: "56px" });
    expect(canvas).toHaveStyle({ height: "144px" });
  });

  it("提供归档、删除和撤销操作且进行中禁用整行", () => {
    const { onArchiveThread, onDeleteThread, onUnarchiveThread } = renderThreads({
      archiveNotices: [THREAD_TWO],
      pendingThreadIds: [THREAD_TWO.id],
    });

    fireEvent.click(screen.getByRole("button", { name: `归档“${THREAD_ONE.name}”` }));
    expect(onArchiveThread).toHaveBeenCalledWith(THREAD_ONE.id);

    const firstRow = getThreadRow("服务端标题");
    firstRow.focus();
    fireEvent.keyDown(firstRow, { key: "Delete" });
    expect(onDeleteThread).toHaveBeenCalledWith(THREAD_ONE.id);

    expect(getThreadRow("预览标题")).toBeDisabled();
    expect(screen.getByRole("button", { name: "正在撤销" })).toBeDisabled();
    expect(onUnarchiveThread).not.toHaveBeenCalled();
  });

  it("每条归档提示独立显示八秒", () => {
    vi.useFakeTimers();
    const { onDismissArchiveNotice } = renderThreads({
      archiveNotices: [THREAD_ONE, THREAD_TWO],
    });

    act(() => vi.advanceTimersByTime(7_999));
    expect(onDismissArchiveNotice).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(onDismissArchiveNotice).toHaveBeenCalledTimes(2);
    expect(onDismissArchiveNotice).toHaveBeenCalledWith(THREAD_ONE.id);
    expect(onDismissArchiveNotice).toHaveBeenCalledWith(THREAD_TWO.id);
  });

  it("与提示栈交互时暂停全部归档提示", () => {
    vi.useFakeTimers();
    const { onDismissArchiveNotice } = renderThreads({
      archiveNotices: [THREAD_ONE],
    });
    const notices = screen.getByLabelText("归档操作");

    act(() => vi.advanceTimersByTime(3_000));
    fireEvent.mouseEnter(notices);
    act(() => vi.advanceTimersByTime(10_000));
    expect(onDismissArchiveNotice).not.toHaveBeenCalled();

    fireEvent.mouseLeave(notices);
    act(() => vi.advanceTimersByTime(4_999));
    expect(onDismissArchiveNotice).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDismissArchiveNotice).toHaveBeenCalledWith(THREAD_ONE.id);
  });

  it("展示已归档会话并提供单条恢复", () => {
    const { onUnarchiveThread } = renderThreads({
      currentThreadId: null,
      threads: [THREAD_TWO],
      view: "archived",
    });

    expect(screen.getByRole("list", { name: "已归档会话" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: `恢复“预览标题”` }));
    expect(onUnarchiveThread).toHaveBeenCalledWith(THREAD_TWO.id);
  });

  it("离线只读时仍可打开会话但禁用服务端修改", () => {
    const { onArchiveThread, onOpenThread } = renderThreads({ readOnly: true });
    const row = getThreadRow("服务端标题");
    fireEvent.click(row);
    expect(onOpenThread).toHaveBeenCalledWith(THREAD_ONE.id);
    expect(screen.getByRole("button", { name: `归档“${THREAD_ONE.name}”` })).toBeDisabled();
    expect(onArchiveThread).not.toHaveBeenCalled();
  });

  it("千条会话搜索复用虚拟列表，查询后可导航到末项，退出恢复原滚动位置", async () => {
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
    const threads = Array.from({ length: 1_000 }, (_, index) => ({
      ...THREAD_ONE,
      cwd: `/workspace/project-${Math.floor(index / 3)}`,
      id: `thread-${index}`,
      name: `会话 ${index}`,
      sessionId: `session-${index}`,
    }));
    const { rerenderThreads } = renderThreads({ currentThreadId: null, grouped: true, threads });
    const scroller = screen.getByRole("list", { name: "最近会话" });

    expect(screen.getAllByRole("listitem").length).toBeLessThan(100);
    scroller.scrollTop = 5_000;
    fireEvent.scroll(scroller);
    expect(screen.getAllByRole("listitem").length).toBeLessThan(100);
    const inputRef = createRef<HTMLInputElement>();
    rerenderThreads({ search: { inputRef, onClose: vi.fn() } });
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "会话 99" } });
    expect(scroller.scrollTop).toBe(0);
    expect(getThreadRow("会话 99")).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(11);
    fireEvent.change(input, { target: { value: "会话" } });
    expect(screen.getAllByRole("listitem").length).toBeLessThan(100);
    fireEvent.keyDown(input, { key: "ArrowUp" });
    await waitFor(() => expect(getThreadRow("会话 999")).toHaveFocus());
    scroller.scrollTop = 66_000;
    fireEvent.scroll(scroller);
    expect(queryThreadRow("会话 0")).not.toBeInTheDocument();
    expect(fireEvent.keyDown(getThreadRow("会话 999"), { key: "Home" })).toBe(false);
    expect(getThreadRow("会话 0")).toHaveFocus();
    scroller.scrollTop = 0;
    fireEvent.scroll(scroller);
    expect(queryThreadRow("会话 999")).not.toBeInTheDocument();
    expect(fireEvent.keyDown(getThreadRow("会话 0"), { key: "End" })).toBe(false);
    const last = getThreadRow("会话 999");
    expect(last).toHaveFocus();
    const scrollIntoView = vi.mocked(Element.prototype.scrollIntoView);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "nearest" });
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(last);
    // 手动滚动也不卸载仍持有焦点的会话或行内操作
    scroller.scrollTop = 0;
    fireEvent.scroll(scroller);
    expect(last).toHaveFocus();
    expect(screen.getAllByRole("listitem").length).toBeLessThan(100);
    const archive = screen.getByRole("button", { name: "归档“会话 999”" });
    act(() => archive.focus({ preventScroll: true }));
    expect(archive).toHaveFocus();
    scroller.scrollTop = 5_000;
    fireEvent.scroll(scroller);
    expect(archive).toHaveFocus();
    // 离开列表后释放焦点行，恢复正常虚拟化
    act(() => input.focus());
    expect(queryThreadRow("会话 999")).not.toBeInTheDocument();
    rerenderThreads({ search: null });
    expect(scroller.scrollTop).toBe(5_000);
    expect(screen.getAllByRole("listitem").length).toBeLessThan(100);
    expect(queryThreadRow("会话 999")).not.toBeInTheDocument();
  });

  it("重复会话 ID 去重渲染避免虚拟滚动产生重复节点，并优先显示 recencyAt", () => {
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
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-01T12:00:00Z"));
    const nowSec = Math.floor(Date.now() / 1_000);
    const repeatedThread: ThreadSummary = {
      ...THREAD_ONE,
      id: "thread-dup",
      name: "重复会话",
      recencyAt: nowSec - 120,
      updatedAt: nowSec - 14 * 86_400,
    };
    const threads: ThreadSummary[] = Array.from({ length: 50 }, (_, index) => ({
      ...THREAD_ONE,
      id: `thread-${index}`,
      name: `会话 ${index}`,
      sessionId: `session-${index}`,
      updatedAt: nowSec - (index + 1) * 3_600,
    }));
    threads.splice(5, 0, repeatedThread, repeatedThread);
    renderThreads({ currentThreadId: null, threads });

    const scroller = screen.getByRole("list", { name: "最近会话" });
    for (const offset of [0, 300, 600, 900, 300, 0]) {
      scroller.scrollTop = offset;
      fireEvent.scroll(scroller);
    }

    const dupNodes = scroller.querySelectorAll('[data-virtual-key="thread:thread-dup"]');
    expect(dupNodes).toHaveLength(1);
    expect(getThreadRow("重复会话")).toHaveAccessibleName(/2分钟前更新/u);
  });

  it("搜索栏关闭先收起淡出再卸载，且切换视图或分组时触发列表切入过渡", () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: false })),
    );
    const { rerenderThreads } = renderThreads({
      search: { inputRef: createRef(), onClose: vi.fn() },
    });

    const stage = screen
      .getByRole("list", { name: "最近会话" })
      .closest("[data-transitioning]");
    expect(stage).toHaveAttribute("data-transitioning", "false");

    const input = screen.getByRole("searchbox", { name: "搜索会话" });
    fireEvent.change(input, { target: { value: "beta" } });
    rerenderThreads({ search: null });

    // 关闭瞬间对辅助技术隐藏，但 DOM 保持挂载以完成收起过渡
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    const closingSearch = document.querySelector('[data-closing="true"]');
    expect(closingSearch).not.toBeNull();
    expect(closingSearch?.closest("[data-open]")).toHaveAttribute("data-open", "false");
    expect(closingSearch?.closest("[inert]")).not.toBeNull();

    act(() => vi.advanceTimersByTime(180));
    expect(document.querySelector('[data-closing="true"]')).toBeNull();

    // 切换按项目分组和已归档视图均触发切入过渡
    rerenderThreads({ grouped: true, search: null });
    expect(
      screen.getByRole("list", { name: "最近会话" }).closest("[data-transitioning]"),
    ).toHaveAttribute("data-transitioning", "true");

    rerenderThreads({ grouped: true, search: null, view: "archived" });
    expect(
      screen.getByRole("list", { name: "已归档会话" }).closest("[data-transitioning]"),
    ).toHaveAttribute("data-transitioning", "true");
    vi.unstubAllGlobals();
  });
});
