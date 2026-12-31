import { act, createEvent, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { Composer } from "./Composer";
import { useTabAttachments, type DraftAttachment } from "../app/useTabAttachments";
import { restoreQueuedDraft } from "../content/queuedDraft";
import type { TurnStartParams } from "../protocol/generated";
import {
  createDraftStore,
  type DraftStore,
  type StoredDraft,
} from "../transport/drafts";
import type { SavedPrompt, SavedPromptStore } from "../transport/savedPrompts";
import type { TauriIpc } from "../transport/tauriIpc";

const SAVED_PROMPT: SavedPrompt = {
  promptId: "11111111-1111-4111-8111-111111111111",
  name: "代码审查",
  content: "  审查当前修改  ",
  version: 1,
  createdAtMs: 1,
  updatedAtMs: 1,
};

function savedPromptStore(initial: readonly SavedPrompt[] = [SAVED_PROMPT]): SavedPromptStore {
  let prompts = [...initial];
  return {
    list: vi.fn(async () => prompts),
    create: vi.fn(async (draft) => {
      const prompt: SavedPrompt = {
        promptId: `11111111-1111-4111-8111-${String(prompts.length + 2).padStart(12, "0")}`,
        ...draft,
        version: 1,
        createdAtMs: prompts.length + 2,
        updatedAtMs: prompts.length + 2,
      };
      prompts = [...prompts, prompt];
      return prompt;
    }),
    update: vi.fn(async (prompt, draft) => {
      const updated = { ...prompt, ...draft, version: prompt.version + 1 };
      prompts = prompts.map((current) => current.promptId === prompt.promptId ? updated : current);
      return updated;
    }),
    delete: vi.fn(async (prompt) => {
      prompts = prompts.filter((current) => current.promptId !== prompt.promptId);
    }),
    reorder: vi.fn(async (promptIds: readonly string[]) => {
      const byId = new Map(prompts.map((prompt) => [prompt.promptId, prompt]));
      prompts = promptIds.map((promptId) => byId.get(promptId)!);
    }),
  };
}

function deferred<Value = void>() {
  let resolve!: (value: Value | PromiseLike<Value>) => void;
  const promise = new Promise<Value>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function imageFile(
  name: string,
  type: "image/gif" | "image/jpeg" | "image/png" | "image/webp" = "image/png",
): File {
  const bytes = type === "image/png"
    ? [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
    : type === "image/jpeg"
      ? [0xff, 0xd8, 0xff]
      : type === "image/gif"
        ? [...new TextEncoder().encode("GIF89a")]
        : [...new TextEncoder().encode("RIFF"), 0, 0, 0, 0, ...new TextEncoder().encode("WEBP")];
  return new File([new Uint8Array(bytes)], name, { type });
}

function projectList(...paths: string[]) {
  return {
    status: "ready" as const,
    entries: paths.map((path, index) => ({
      path,
      name: path.split("/").at(-1)!,
      projectId: `p${index}`,
      recencyAt: null,
    })),
  };
}

function renderComposer(overrides: Partial<ComponentProps<typeof Composer>> = {}) {
  const onQueue = vi.fn(async () => true);
  const onRunShellCommand = vi.fn(async () => true);
  const onSend = vi.fn(async () => true);
  const onStop = vi.fn(async () => true);
  let blobUrlIndex = 0;
  const blobUrlFactory = {
    create: vi.fn(() => `blob:attachment-${blobUrlIndex++}`),
    revoke: vi.fn(),
  };
  function Harness({ props = overrides }: { readonly props?: Partial<ComponentProps<typeof Composer>> }) {
    const attachmentDraft = useState<readonly DraftAttachment[]>([]);
    return (
      <Composer
        activeTurn={false}
        attachmentDraft={attachmentDraft}
        blobUrlFactory={blobUrlFactory}
        cwd="/workspace/project"
        error={null}
        imageValidator={async () => undefined}
        onQueue={onQueue}
        onRunShellCommand={onRunShellCommand}
        onSend={onSend}
        onStop={onStop}
        showProjectPicker={true}
        stopping={false}
        submitting={false}
        {...props}
      />
    );
  }
  const result = render(<Harness />);
  return {
    blobUrlFactory,
    onQueue,
    onRunShellCommand,
    onSend,
    onStop,
    rerender: (props: Partial<ComponentProps<typeof Composer>>) => result.rerender(
      <Harness props={{ ...overrides, ...props }} />,
    ),
    unmount: result.unmount,
  };
}

function renderTabbedComposer(
  overrides: Partial<ComponentProps<typeof Composer>> = {},
) {
  const tabs = [
    { id: "tab:a", threadId: "thread-a" },
    { id: "tab:b", threadId: "thread-b" },
  ];
  let nextUrl = 0;
  const props = {
    activeTurn: false,
    blobUrlFactory: {
      create: vi.fn(() => `blob:session-image-${nextUrl++}`),
      revoke: vi.fn(),
    },
    cwd: "/workspace/project",
    draftStore: {
      listKeys: vi.fn(async () => []),
      load: vi.fn(async () => null),
      save: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
      transition: vi.fn(async () => undefined),
    },
    error: null,
    imageValidator: async () => undefined,
    onQueue: vi.fn(async () => true),
    onRunShellCommand: vi.fn(async () => true),
    onSend: vi.fn(async () => true),
    onStop: vi.fn(async () => true),
    showProjectPicker: false,
    stopping: false,
    submitting: false,
    ...overrides,
  };
  function Harness({ tabId, visible }: { readonly tabId: string; readonly visible: boolean }) {
    const { draft: attachmentDraft } = useTabAttachments("server", tabs, tabId);
    return visible
      ? <Composer {...props} attachmentDraft={attachmentDraft} draftKey={tabId} />
      : null;
  }
  const result = render(<Harness tabId="tab:a" visible />);
  return {
    ...props,
    showTab: (tabId: string, visible = true) => result.rerender(
      <Harness tabId={tabId} visible={visible} />,
    ),
  };
}

function memoryDraftStore(initial: readonly [string, StoredDraft][] = []): DraftStore {
  const drafts = new Map(initial);
  return {
    listKeys: vi.fn(async () => [...drafts.keys()]),
    load: vi.fn(async (key) => drafts.get(key) ?? null),
    save: vi.fn(async (key, draft) => { drafts.set(key, draft); }),
    delete: vi.fn(async (key) => { drafts.delete(key); }),
    transition: vi.fn(async (source, target, draft) => {
      drafts.delete(source);
      if (draft === null) drafts.delete(target);
      else drafts.set(target, draft);
    }),
  };
}

const QUEUED_INPUT: TurnStartParams["input"] = [
  {
    type: "text",
    text: "  !explain @file  ",
    text_elements: [{ byteRange: { start: 11, end: 16 }, placeholder: "@file" }],
  },
  { type: "image", fileId: "file-image", detail: "original" },
  { type: "image", url: "data:image/png;base64,aW1hZ2U=", detail: "low" },
  { type: "localImage", path: "/server/images/screen.png", detail: "high" },
  { type: "audio", url: "data:audio/wav;base64,YXVkaW8=" },
  { type: "localAudio", path: "/server/audio/recording.wav" },
  { type: "skill", name: "review", path: "/skills/review" },
  { type: "mention", name: "file", path: "/server/file" },
  { type: "text", text: "第二段" },
];

describe("Composer", () => {
  it("隐藏输入区时保留审批、错误和停止操作，编辑控件退出键盘与无障碍导航", () => {
    const onRespond = vi.fn();
    const { onStop, rerender } = renderComposer({
      activeTurn: true,
      inputHidden: true,
      initialText: "尚未提交的草稿",
      error: "请求失败，请重试",
      capabilitiesError: "模型列表读取失败",
      interactionPanel: <button onClick={onRespond} type="button">允许命令</button>,
      accessoryPanel: <span>后台任务详情</span>,
    });

    expect(screen.queryByRole("textbox", { name: "任务输入" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("任务输入")).not.toBeVisible();
    expect(screen.getByLabelText("任务输入").closest("[hidden]")).toHaveAttribute("inert");
    expect(screen.getByText("后台任务详情")).not.toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("请求失败，请重试");
    expect(screen.getByText("模型列表读取失败")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "允许命令" }));
    expect(onRespond).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "停止生成" }));
    expect(onStop).toHaveBeenCalledOnce();

    rerender({ stopping: true });
    expect(screen.getByRole("button", { name: "正在停止" })).toBeDisabled();
  });

  it("隐藏再恢复输入区保留草稿、附件、光标选区和编辑器滚动位置", async () => {
    const { blobUrlFactory, rerender } = renderComposer({ initialText: "保留图像草稿" });
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    fireEvent.change(screen.getByLabelText("选择图片附件"), {
      target: { files: [imageFile("draft.png")] },
    });
    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("draft.png"));
    const attachment = screen.getByLabelText("附件");
    editor.focus();
    editor.setSelectionRange(2, 5, "backward");
    editor.scrollTop = 24;

    rerender({ inputHidden: true });
    expect(editor).not.toBeVisible();
    expect(attachment).not.toBeVisible();
    rerender({ inputHidden: false });

    expect(screen.getByRole("textbox", { name: "任务输入" })).toBe(editor);
    expect(editor).toHaveValue("保留图像草稿");
    expect(editor.selectionStart).toBe(2);
    expect(editor.selectionEnd).toBe(5);
    expect(editor.selectionDirection).toBe("backward");
    expect(editor.scrollTop).toBe(24);
    expect(screen.getByLabelText("附件")).toBe(attachment);
    expect(attachment).toBeVisible();
    expect(blobUrlFactory.create).toHaveBeenCalledOnce();
    expect(blobUrlFactory.revoke).not.toHaveBeenCalled();
  });

  it.each([
    { operation: "发送", text: "保留待发送草稿", queue: false },
    { operation: "排队", text: "保留待排队草稿", queue: true },
    { operation: "Shell 执行", text: "!pwd", queue: false },
  ])("$operation 失败保留草稿，仅成功并完成草稿清理后通知收起输入区", async ({ text, queue }) => {
    const cleanup = deferred();
    const draftStore = {
      ...memoryDraftStore([["tab:a", { text, tokens: [] }]]),
      transition: vi.fn(() => cleanup.promise),
    };
    const submit = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const onSubmitted = vi.fn();
    renderComposer({
      activeTurn: queue,
      draftKey: "tab:a",
      draftStore,
      onQueue: submit,
      onRunShellCommand: submit,
      onSend: submit,
      onSubmitted,
      showProjectPicker: false,
    });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue(text));

    await act(async () => { fireEvent.keyDown(editor, { key: "Enter", ctrlKey: queue }); });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(editor).toHaveValue(text);
    expect(draftStore.transition).not.toHaveBeenCalled();
    expect(onSubmitted).not.toHaveBeenCalled();

    await act(async () => { fireEvent.keyDown(editor, { key: "Enter", ctrlKey: queue }); });
    expect(submit).toHaveBeenCalledTimes(2);
    expect(draftStore.transition).toHaveBeenCalledWith("tab:a", "tab:a", null);
    expect(editor).toHaveValue(text);
    expect(onSubmitted).not.toHaveBeenCalled();
    await act(async () => { cleanup.resolve(); });
    expect(editor).toHaveValue("");
    expect(onSubmitted).toHaveBeenCalledOnce();
  });

  it.each([false, true])("运行状态为 %s 时，移回完整消息后原样发送或追加，只应用同一请求一次", async (activeTurn) => {
    const draftStore = memoryDraftStore();
    const onQueueEditApplied = vi.fn();
    const queueEdit = { id: "queued:1", input: QUEUED_INPUT };
    const { onQueue, onSend, onRunShellCommand, rerender } = renderComposer({
      activeTurn,
      draftKey: "tab:a",
      draftStore,
      queueEdit,
      onQueueEditApplied,
    });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue("  !explain @file  \n第二段"));
    await waitFor(() => expect(editor).toHaveFocus());
    expect(editor).toHaveAttribute("placeholder", activeTurn ? "输入要追加的内容" : "向 Codex 描述任务");
    expect(screen.getByLabelText("附件").querySelectorAll("article")).toHaveLength(5);
    expect(screen.getByLabelText("结构化输入")).toHaveTextContent("$review");
    expect(screen.getByLabelText("结构化输入")).toHaveTextContent("@file");
    expect(draftStore.save).toHaveBeenCalledWith("tab:a", restoreQueuedDraft(QUEUED_INPUT));
    expect(onQueueEditApplied).toHaveBeenCalledWith("queued:1");

    fireEvent.click(screen.getByRole("button", { name: activeTurn ? "追加" : "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(QUEUED_INPUT, expect.any(Object)));
    expect(onQueue).not.toHaveBeenCalled();
    await waitFor(() => expect(editor).toHaveValue(""));
    rerender({ queueEdit: { ...queueEdit } });
    expect(editor).toHaveValue("");
    expect(onQueueEditApplied).toHaveBeenCalledTimes(1);
    expect(onRunShellCommand).not.toHaveBeenCalled();
  });

  it("移回以感叹号开头的文字按普通输入规则进入 Shell 模式", async () => {
    const input: TurnStartParams["input"] = [{ type: "text", text: "!pwd" }];
    const { onQueue, onSend, onRunShellCommand } = renderComposer({ queueEdit: { id: "queued:bang", input } });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "任务输入" })).toHaveValue("!pwd"));
    expect(screen.getByRole("button", { name: "执行 Shell 命令" })).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent("将在当前服务器直接执行");
    fireEvent.keyDown(screen.getByRole("textbox", { name: "任务输入" }), { key: "Enter" });
    await waitFor(() => expect(onRunShellCommand).toHaveBeenCalledWith("pwd", expect.any(Object)));
    expect(onQueue).not.toHaveBeenCalled();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("移回的媒体附件同样阻止 Shell 执行，移除后才可执行", async () => {
    const input: TurnStartParams["input"] = [
      { type: "text", text: "!pwd" },
      { type: "image", fileId: "server-image" },
      { type: "localAudio", path: "/server/voice.wav" },
    ];
    const { onRunShellCommand } = renderComposer({ queueEdit: { id: "queued:shell-media", input } });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue("!pwd"));
    expect(screen.getByRole("alert")).toHaveTextContent("Shell 命令不能包含附件或结构化引用");
    expect(screen.getByRole("button", { name: "执行 Shell 命令" })).toBeDisabled();
    fireEvent.keyDown(editor, { key: "Enter" });
    expect(onRunShellCommand).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "移除 图片附件 1" }));
    expect(screen.getByRole("button", { name: "执行 Shell 命令" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "移除 /server/voice.wav" }));
    expect(screen.getByRole("button", { name: "执行 Shell 命令" })).toBeEnabled();
    fireEvent.keyDown(editor, { key: "Enter" });
    await waitFor(() => expect(onRunShellCommand).toHaveBeenCalledWith("pwd", expect.any(Object)));
  });

  it.each(["/compact", "/review"])("移回 %s 后点击原文，按普通输入规则显示建议并执行命令", async (command) => {
    const input: TurnStartParams["input"] = [{ type: "text", text: command }];
    const onRunImmediateCommand = vi.fn(async () => true);
    const { onQueue, onSend } = renderComposer({
      queueEdit: { id: `queued:${command}`, input },
      canRunImmediateCommands: true,
      onRunImmediateCommand,
    });
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue(command));
    editor.setSelectionRange(command.length, command.length);
    fireEvent.click(editor);
    expect(screen.getByRole("listbox", { name: "输入建议" })).toBeVisible();
    fireEvent.keyDown(editor, { key: "Enter" });
    await waitFor(() => expect(onRunImmediateCommand).toHaveBeenCalledWith(command.slice(1)));
    expect(onQueue).not.toHaveBeenCalled();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("编辑文字、移除恢复附件和添加本地附件后保留其余完整输入", async () => {
    const { onQueue } = renderComposer({ activeTurn: true, queueEdit: { id: "queued:edit", input: QUEUED_INPUT } });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue("  !explain @file  \n第二段"));
    fireEvent.change(editor, { target: { value: "修改后的消息" } });
    fireEvent.click(screen.getByRole("button", { name: "移除 图片附件 1" }));
    expect(screen.getByLabelText("附件").querySelectorAll("article")).toHaveLength(4);
    fireEvent.keyDown(editor, { key: "z", ctrlKey: true });
    expect(screen.getByLabelText("附件").querySelectorAll("article")).toHaveLength(5);
    fireEvent.keyDown(editor, { key: "y", ctrlKey: true });
    expect(screen.getByLabelText("附件").querySelectorAll("article")).toHaveLength(4);
    fireEvent.change(screen.getByLabelText("选择图片附件"), { target: { files: [imageFile("added.png")] } });
    await waitFor(() => expect(screen.getByRole("button", { name: "排队发送" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "排队发送" }));
    await waitFor(() => expect(onQueue).toHaveBeenCalledWith([
      { type: "text", text: "修改后的消息" },
      ...QUEUED_INPUT.slice(2, -1),
      { type: "image", url: expect.stringContaining("data:image/png;base64,") },
    ]));
  });

  it.each([
    { activeTurn: false, action: "发送" },
    { activeTurn: true, action: "追加" },
    { activeTurn: true, action: "排队发送" },
  ])("移回的草稿$action失败后保留全部输入，可再次提交", async ({ activeTurn, action }) => {
    const submit = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const draftStore = memoryDraftStore();
    renderComposer({
      activeTurn,
      draftKey: "tab:a",
      draftStore,
      queueEdit: { id: "queued:retry", input: QUEUED_INPUT },
      ...(action === "排队发送" ? { onQueue: submit } : { onSend: submit }),
    });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue("  !explain @file  \n第二段"));
    fireEvent.click(screen.getByRole("button", { name: action }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: action })).toBeEnabled());
    expect(editor).toHaveValue("  !explain @file  \n第二段");
    expect(screen.getByLabelText("附件").querySelectorAll("article")).toHaveLength(5);
    expect(await draftStore.load("tab:a")).toEqual(restoreQueuedDraft(QUEUED_INPUT));
    fireEvent.click(screen.getByRole("button", { name: action }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(2));
    expect(submit.mock.calls.map(([input]) => input)).toEqual([QUEUED_INPUT, QUEUED_INPUT]);
    await waitFor(() => expect(editor).toHaveValue(""));
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
  });

  it("只有恢复附件的草稿切换标签后仍可完整发送", async () => {
    const input = QUEUED_INPUT.slice(1, 6);
    const draftStore = memoryDraftStore();
    const { showTab, onSend } = renderTabbedComposer({ draftStore, queueEdit: { id: "queued:media", input } });
    await waitFor(() => expect(screen.getByLabelText("附件").querySelectorAll("article")).toHaveLength(5));
    showTab("tab:b");
    await waitFor(() => expect(screen.queryByLabelText("附件")).not.toBeInTheDocument());
    showTab("tab:a");
    await waitFor(() => expect(screen.getByLabelText("附件").querySelectorAll("article")).toHaveLength(5));
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(input, expect.any(Object)));
  });

  it("恢复请求等待草稿读取且不会覆盖已有草稿", async () => {
    const pending = deferred<StoredDraft | null>();
    const onQueueEditApplied = vi.fn();
    const onQueueEditAvailabilityChange = vi.fn();
    renderComposer({
      draftKey: "tab:a",
      draftStore: { ...memoryDraftStore(), load: vi.fn(() => pending.promise) },
      queueEdit: { id: "queued:waiting", input: QUEUED_INPUT },
      onQueueEditApplied,
      onQueueEditAvailabilityChange,
    });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    expect(editor).toBeDisabled();
    expect(onQueueEditApplied).not.toHaveBeenCalled();
    pending.resolve({ text: "已有草稿", tokens: [] });
    await waitFor(() => expect(editor).toHaveValue("已有草稿"));
    expect(onQueueEditApplied).not.toHaveBeenCalled();
    expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(false);
  });

  it("草稿读取完成为空时才应用延迟恢复请求", async () => {
    const pending = deferred<StoredDraft | null>();
    const onQueueEditApplied = vi.fn();
    renderComposer({
      draftKey: "tab:a",
      draftStore: { ...memoryDraftStore(), load: vi.fn(() => pending.promise) },
      queueEdit: { id: "queued:waiting", input: QUEUED_INPUT },
      onQueueEditApplied,
    });
    expect(onQueueEditApplied).not.toHaveBeenCalled();
    pending.resolve(null);
    await waitFor(() => expect(onQueueEditApplied).toHaveBeenCalledWith("queued:waiting"));
    expect(screen.getByRole("textbox", { name: "任务输入" })).toHaveValue("  !explain @file  \n第二段");
  });

  it("读取失败时不删除未知草稿，并在用户重试成功后恢复编辑", async () => {
    const stored = { text: "原有草稿", tokens: [] };
    const draftStore = {
      ...memoryDraftStore([["tab:a", stored]]),
      load: vi.fn<DraftStore["load"]>()
        .mockRejectedValueOnce(new Error("read failed"))
        .mockResolvedValueOnce(stored),
    };
    const onQueueEditAvailabilityChange = vi.fn();
    const { unmount } = renderComposer({ draftKey: "tab:a", draftStore, onQueueEditAvailabilityChange });
    const retry = await screen.findByRole("button", { name: "重新加载草稿" });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    expect(editor).toBeDisabled();
    expect(screen.getByRole("button", { name: "添加内容" })).toBeDisabled();
    expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(false);
    await act(async () => { await new Promise((resolve) => window.setTimeout(resolve, 550)); });
    expect(draftStore.delete).not.toHaveBeenCalled();
    expect(draftStore.save).not.toHaveBeenCalled();

    fireEvent.click(retry);
    await waitFor(() => expect(editor).toHaveValue("原有草稿"));
    expect(editor).toBeEnabled();
    expect(screen.queryByRole("button", { name: "重新加载草稿" })).not.toBeInTheDocument();
    expect(draftStore.load).toHaveBeenCalledTimes(2);
    expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(false);
    unmount();
    expect(draftStore.save).toHaveBeenCalledWith("tab:a", stored);
    expect(draftStore.delete).not.toHaveBeenCalled();
  });

  it("保存恢复草稿失败时仍允许继续编辑，不显示读取重试入口", async () => {
    const draftStore = {
      ...memoryDraftStore(),
      save: vi.fn<DraftStore["save"]>().mockRejectedValue(new Error("write failed")),
    };
    renderComposer({ draftKey: "tab:a", draftStore, queueEdit: { id: "queued:unsaved", input: QUEUED_INPUT } });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("草稿保存失败"));
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    expect(editor).toBeEnabled();
    expect(screen.queryByRole("button", { name: "重新加载草稿" })).not.toBeInTheDocument();
    fireEvent.change(editor, { target: { value: "继续编辑" } });
    expect(editor).toHaveValue("继续编辑");
  });

  it("加载到同一恢复草稿后确认请求，发送后不会重复恢复", async () => {
    const restored = restoreQueuedDraft(QUEUED_INPUT);
    const reorderedInput = restored.restoredInput!.map((input) =>
      Object.fromEntries(Object.entries(input).reverse()),
    ) as TurnStartParams["input"];
    const draftStore = memoryDraftStore([["tab:a", { ...restored, restoredInput: reorderedInput }]]);
    const onQueueEditApplied = vi.fn();
    const queueEdit = { id: "queued:remounted", input: QUEUED_INPUT };
    const { onSend, rerender } = renderComposer({ draftKey: "tab:a", draftStore, queueEdit, onQueueEditApplied });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(onQueueEditApplied).toHaveBeenCalledExactlyOnceWith(queueEdit.id));
    expect(editor).toHaveValue(restored.text);
    expect(draftStore.save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledExactlyOnceWith(QUEUED_INPUT, expect.any(Object)));
    await waitFor(() => expect(editor).toHaveValue(""));
    rerender({ queueEdit: { ...queueEdit } });
    expect(editor).toHaveValue("");
    expect(onQueueEditApplied).toHaveBeenCalledTimes(1);
  });

  it("加载的恢复草稿内容已修改时不覆盖，也不误认已应用请求", async () => {
    const restored = { ...restoreQueuedDraft(QUEUED_INPUT), text: "用户已经修改的草稿" };
    const onQueueEditApplied = vi.fn();
    renderComposer({
      draftKey: "tab:a",
      draftStore: memoryDraftStore([["tab:a", restored]]),
      queueEdit: { id: "queued:different", input: QUEUED_INPUT },
      onQueueEditApplied,
    });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "任务输入" })).toHaveValue(restored.text));
    expect(onQueueEditApplied).not.toHaveBeenCalled();
  });

  it("切换草稿键不会把待恢复消息写入另一个标签", async () => {
    const pending = deferred<StoredDraft | null>();
    const onQueueEditApplied = vi.fn();
    const draftStore = {
      ...memoryDraftStore(),
      load: vi.fn((key: string) => key === "tab:a" ? pending.promise : Promise.resolve(null)),
    };
    const { showTab } = renderTabbedComposer({
      draftStore,
      queueEdit: { id: "queued:origin", input: QUEUED_INPUT },
      onQueueEditApplied,
    });
    showTab("tab:b");
    pending.resolve(null);
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toBeEnabled());
    expect(editor).toHaveValue("");
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
    expect(onQueueEditApplied).not.toHaveBeenCalled();
    expect(draftStore.save).not.toHaveBeenCalled();
  });

  it("空白草稿、附件读取和提交期间不允许撤回编辑", async () => {
    const clipboard = deferred<readonly []>();
    const onQueueEditAvailabilityChange = vi.fn();
    const { rerender } = renderComposer({
      clipboardFilesReader: () => clipboard.promise,
      onQueueEditAvailabilityChange,
    });
    expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(true);
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    fireEvent.change(editor, { target: { value: " " } });
    expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(false);
    fireEvent.change(editor, { target: { value: "" } });
    expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(true);
    fireEvent.paste(editor, { clipboardData: { files: [], items: [], types: [], getData: () => "" } });
    expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(false);
    clipboard.resolve([]);
    await waitFor(() => expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(true));
    rerender({ submitting: true });
    expect(onQueueEditAvailabilityChange).toHaveBeenLastCalledWith(false);
  });

  it("从 SQLite 草稿存储恢复并在停止输入后保存", async () => {
    const user = userEvent.setup();
    const draftStore = {
      listKeys: vi.fn(async () => []),
      load: vi.fn(async () => ({
        text: "恢复内容",
        tokens: [{ type: "mention" as const, name: "README", path: "/workspace/README.md" }],
      })),
      save: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
      transition: vi.fn(async () => undefined),
    };
    renderComposer({ draftKey: "window:server:draft", draftStore });

    await waitFor(() => expect(screen.getByRole("textbox", { name: "任务输入" })).toHaveValue("恢复内容"));
    expect(screen.getByLabelText("结构化输入")).toHaveTextContent("@README");
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "继续");
    await waitFor(() => expect(draftStore.save).toHaveBeenCalledWith(
      "window:server:draft",
      {
        text: "恢复内容继续",
        tokens: [{ type: "mention", name: "README", path: "/workspace/README.md" }],
      },
    ), { timeout: 1_500 });
  });

  it("切换草稿键时保存并恢复各自内容", async () => {
    const drafts = new Map<string, StoredDraft>([
      ["tab:a", { text: "草稿 A", tokens: [] }],
      ["tab:b", { text: "草稿 B", tokens: [] }],
    ]);
    const draftStore: DraftStore = {
      listKeys: vi.fn(async () => [...drafts.keys()]),
      load: vi.fn(async (draftKey) => drafts.get(draftKey) ?? null),
      save: vi.fn(async (draftKey, draft) => {
        drafts.set(draftKey, draft);
      }),
      delete: vi.fn(async (draftKey) => {
        drafts.delete(draftKey);
      }),
      transition: vi.fn(async () => undefined),
    };

    function Harness() {
      const [draftKey, setDraftKey] = useState("tab:a");
      const attachmentDraft = useState<readonly DraftAttachment[]>([]);
      return (
        <>
          <button onClick={() => setDraftKey("tab:a")} type="button">
            标签 A
          </button>
          <button onClick={() => setDraftKey("tab:b")} type="button">
            标签 B
          </button>
          <Composer
            activeTurn={false}
            attachmentDraft={attachmentDraft}
            cwd="/workspace/project"
            draftKey={draftKey}
            draftStore={draftStore}
            error={null}
            onQueue={async () => true}
            onRunShellCommand={async () => true}
            onSend={async () => true}
            onStop={async () => true}
            showProjectPicker
            stopping={false}
            submitting={false}
          />
        </>
      );
    }

    render(<Harness />);
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "任务输入",
    });
    await waitFor(() => expect(editor).toHaveValue("草稿 A"));

    fireEvent.change(editor, { target: { value: "修改后的草稿 A" } });
    fireEvent.click(screen.getByRole("button", { name: "标签 B" }));
    await waitFor(() => expect(draftStore.save).toHaveBeenCalledWith(
      "tab:a",
      { text: "修改后的草稿 A", tokens: [] },
    ));
    await waitFor(() => expect(editor).toHaveValue("草稿 B"));

    fireEvent.change(editor, { target: { value: "修改后的草稿 B" } });
    fireEvent.click(screen.getByRole("button", { name: "标签 A" }));
    await waitFor(() => expect(draftStore.save).toHaveBeenCalledWith(
      "tab:b",
      { text: "修改后的草稿 B", tokens: [] },
    ));
    await waitFor(() => expect(editor).toHaveValue("修改后的草稿 A"));

    fireEvent.click(screen.getByRole("button", { name: "标签 B" }));
    await waitFor(() => expect(editor).toHaveValue("修改后的草稿 B"));
  });

  it("Enter 发送成功后清空，Shift+Enter 保留换行", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer();
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await user.type(editor, "第一行{shift>}{enter}{/shift}第二行");
    expect(editor).toHaveValue("第一行\n第二行");

    fireEvent.keyDown(editor, { key: "Enter" });
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "第一行\n第二行" }],
      { cwd: "/workspace/project" },
    ));
    await waitFor(() => expect(editor).toHaveValue(""));
    fireEvent.keyDown(editor, { ctrlKey: true, key: "z" });
    expect(editor).toHaveValue("");
  });

  it("在保留 Markdown 源文和选区的前提下切换安全预览", async () => {
    const user = userEvent.setup();
    renderComposer();
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    fireEvent.change(editor, {
      target: { value: "# 标题\n\n**重点** [链接](https://example.com)" },
    });
    editor.setSelectionRange(3, 5, "forward");
    fireEvent.select(editor);

    await user.click(screen.getByRole("button", { name: "预览 Markdown" }));

    expect(screen.queryByRole("textbox", { name: "任务输入" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Markdown 预览" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "标题" })).toBeVisible();
    expect(screen.getByText("重点")).toBeVisible();
    expect(screen.queryByRole("button", { name: "链接" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "编辑 Markdown" }));

    const restoredEditor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    expect(restoredEditor).toHaveValue("# 标题\n\n**重点** [链接](https://example.com)");
    await waitFor(() => expect(restoredEditor).toHaveFocus());
    expect(restoredEditor.selectionStart).toBe(3);
    expect(restoredEditor.selectionEnd).toBe(5);
  });

  it("通过常用快捷键撤销和重做连续文本输入", async () => {
    const user = userEvent.setup();
    renderComposer();
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });

    await user.type(editor, "连续输入");
    fireEvent.keyDown(editor, { ctrlKey: true, key: "z" });
    expect(editor).toHaveValue("");

    fireEvent.keyDown(editor, { ctrlKey: true, key: "y" });
    expect(editor).toHaveValue("连续输入");

    fireEvent.keyDown(editor, { ctrlKey: true, key: "z" });
    fireEvent.keyDown(editor, { ctrlKey: true, key: "Z", shiftKey: true });
    expect(editor).toHaveValue("连续输入");
  });

  it("撤销和重做文本编辑时恢复对应选区", async () => {
    const user = userEvent.setup();
    renderComposer();
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });

    await user.type(editor, "abcdef");
    editor.setSelectionRange(2, 4, "forward");
    fireEvent.select(editor);
    await user.keyboard("{Backspace}");
    expect(editor).toHaveValue("abef");

    fireEvent.keyDown(editor, { ctrlKey: true, key: "z" });
    expect(editor).toHaveValue("abcdef");
    await waitFor(() => {
      expect(editor.selectionStart).toBe(2);
      expect(editor.selectionEnd).toBe(4);
    });

    fireEvent.keyDown(editor, { ctrlKey: true, key: "Z", shiftKey: true });
    expect(editor).toHaveValue("abef");
    await waitFor(() => {
      expect(editor.selectionStart).toBe(2);
      expect(editor.selectionEnd).toBe(2);
    });
  });

  it("撤销和重做结构化令牌时不改变附件", async () => {
    const user = userEvent.setup();
    renderComposer({
      onLoadSkills: vi.fn(async () => undefined),
      skills: [{
        description: "部署",
        enabled: true,
        name: "deploy",
        path: "/skills/deploy",
        scope: "repo",
      }],
    });
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    const image = imageFile("history.png");

    await user.type(editor, "$dep");
    await user.click(screen.getByRole("option", { name: /\$deploy/u }));
    fireEvent.change(screen.getByLabelText("选择图片附件"), {
      target: { files: [image] },
    });
    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("history.png"));

    editor.focus();
    fireEvent.keyDown(editor, { ctrlKey: true, key: "z" });
    expect(screen.getByLabelText("附件")).toHaveTextContent("history.png");
    expect(screen.queryByLabelText("结构化输入")).not.toBeInTheDocument();

    fireEvent.keyDown(editor, { ctrlKey: true, key: "y" });
    expect(screen.getByLabelText("附件")).toHaveTextContent("history.png");
    expect(screen.getByLabelText("结构化输入")).toHaveTextContent("$deploy");

    await user.click(screen.getByRole("button", { name: "移除 history.png" }));
    editor.focus();
    fireEvent.keyDown(editor, { ctrlKey: true, key: "z" });
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("结构化输入")).not.toBeInTheDocument();

    fireEvent.keyDown(editor, { ctrlKey: true, key: "y" });
    await user.click(screen.getByRole("button", { name: "移除 deploy" }));
    editor.focus();
    fireEvent.keyDown(editor, { ctrlKey: true, key: "z" });
    expect(screen.getByLabelText("结构化输入")).toHaveTextContent("$deploy");
  });

  it("新会话创建后发送失败时将草稿迁移到服务端会话", async () => {
    const draftStore = {
      listKeys: vi.fn(async () => []),
      load: vi.fn(async (key: string) => key === "window:server:draft"
        ? { text: "需要保留", tokens: [] }
        : null),
      save: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
      transition: vi.fn(async () => undefined),
    };

    function Harness() {
      const [draftKey, setDraftKey] = useState("window:server:draft");
      const attachmentDraft = useState<readonly DraftAttachment[]>([]);
      return (
        <Composer
          activeTurn={false}
          attachmentDraft={attachmentDraft}
          cwd="/workspace/project"
          draftKey={draftKey}
          draftStore={draftStore}
          error={null}
          onQueue={async () => true}
          onRunShellCommand={async () => true}
          onSend={async () => {
            setDraftKey("window:server:thread");
            return false;
          }}
          onStop={async () => true}
          showProjectPicker
          stopping={false}
          submitting={false}
        />
      );
    }

    render(<Harness />);
    const editor = await screen.findByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue("需要保留"));
    fireEvent.keyDown(editor, { key: "Enter" });

    await waitFor(() => expect(editor).toHaveValue("需要保留"));
    await waitFor(() => expect(draftStore.transition).toHaveBeenCalledWith(
      "window:server:draft",
      "window:server:thread",
      { text: "需要保留", tokens: [] },
    ));
  });

  it("草稿迁移期间再次新建时等待发送清理完成", async () => {
    const migrationStarted = deferred();
    const releaseMigration = deferred();
    const releaseTurn = deferred();
    const clearQueued = deferred();
    const drafts = new Map<string, StoredDraft>([
      ["window:server:new", { text: "已经发送的问题", tokens: [] }],
    ]);
    let transitionCount = 0;
    const invoke = vi.fn(async (command: string, payload?: unknown) => {
      const request = (payload as {
        readonly request: {
          readonly draftKey?: string;
          readonly sourceDraftKey?: string;
          readonly targetDraftKey?: string;
          readonly draft?: StoredDraft | null;
        };
      }).request;
      if (command === "load_draft") {
        return drafts.get(request.draftKey!) ?? null;
      }
      if (command === "save_draft") {
        drafts.set(request.draftKey!, request.draft!);
        return null;
      }
      if (command === "delete_draft") {
        drafts.delete(request.draftKey!);
        return null;
      }
      if (command === "transition_draft") {
        transitionCount += 1;
        if (transitionCount === 1) {
          migrationStarted.resolve();
          await releaseMigration.promise;
        }
        drafts.delete(request.sourceDraftKey!);
        if (request.draft === null) {
          drafts.delete(request.targetDraftKey!);
        } else {
          drafts.set(request.targetDraftKey!, request.draft!);
        }
        return null;
      }
      if (command === "list_draft_keys") {
        return [];
      }
      throw new Error(`unexpected command: ${command}`);
    });
    const queuedStore = createDraftStore({ invoke } as Pick<TauriIpc, "invoke">);
    const draftStore: DraftStore = {
      ...queuedStore,
      transition(sourceDraftKey, targetDraftKey, draft) {
        if (draft === null) {
          clearQueued.resolve();
        }
        return queuedStore.transition(sourceDraftKey, targetDraftKey, draft);
      },
    };

    function Harness() {
      const [draftKey, setDraftKey] = useState("window:server:new");
      const attachmentDraft = useState<readonly DraftAttachment[]>([]);
      return (
        <>
          <button onClick={() => setDraftKey("window:server:new")} type="button">
            新建
          </button>
          <Composer
            activeTurn={false}
            attachmentDraft={attachmentDraft}
            cwd="/workspace/project"
            draftKey={draftKey}
            draftStore={draftStore}
            error={null}
            onQueue={async () => true}
            onRunShellCommand={async () => true}
            onSend={async () => {
              setDraftKey("window:server:thread");
              await releaseTurn.promise;
              return true;
            }}
            onStop={async () => true}
            showProjectPicker={draftKey.endsWith(":new")}
            stopping={false}
            submitting={false}
          />
        </>
      );
    }

    render(<Harness />);
    const editor = await screen.findByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue("已经发送的问题"));
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
    await migrationStarted.promise;

    releaseTurn.resolve();
    await clearQueued.promise;
    fireEvent.click(screen.getByRole("button", { name: "新建" }));
    releaseMigration.resolve();

    await waitFor(() => expect(editor).toHaveValue(""));
    expect(drafts.has("window:server:new")).toBe(false);
    expect(transitionCount).toBe(2);
  });

  it("从底栏添加入口打开图片选择器", async () => {
    const user = userEvent.setup();
    renderComposer();
    const picker = screen.getByLabelText("选择图片附件");
    const openPicker = vi.spyOn(picker, "click");

    await user.click(screen.getByRole("button", { name: "添加内容" }));
    await user.click(screen.getByRole("menuitem", { name: /添加图片/ }));

    expect(openPicker).toHaveBeenCalledTimes(1);
  });

  it("添加内容菜单按三组五项展示并支持引用与技能触发", async () => {
    const user = userEvent.setup();
    const onLoadSkills = vi.fn(async () => undefined);
    const onSearchFiles = vi.fn(async () => [
      {
        root: "/workspace/project",
        path: "src/App.tsx",
        file_name: "App.tsx",
        score: 100,
        indices: null,
        match_type: "file" as const,
      },
    ]);
    renderComposer({
      onLoadSkills,
      onSearchFiles,
      skills: [
        {
          name: "review",
          description: "审查代码",
          path: "/skills/review/SKILL.md",
          scope: "user",
          enabled: true,
        },
      ],
    });
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    const addButton = screen.getByRole("button", { name: "添加内容" });

    await user.click(addButton);
    expect(addButton).toHaveAttribute("data-open", "true");
    const menu = screen.getByRole("menu", { name: "添加内容" });
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((item) => item.querySelector("strong")?.textContent)).toEqual([
      "添加图片",
      "引用",
      "技能",
      "常用提示词",
      "服务端 Shell",
    ]);
    expect(within(menu).getAllByRole("separator")).toHaveLength(2);
    expect(items[0]).toHaveTextContent("选择本地图片");
    expect(items[1]).toHaveTextContent("提及文件、应用或插件");
    expect(items[2]).toHaveTextContent("调用项目或全局技能");
    expect(items[3]).toHaveTextContent("选择并立即发送");
    expect(items[4]).toHaveTextContent("在当前服务器无沙箱执行");

    await user.click(within(menu).getByRole("menuitem", { name: /技能/u }));
    expect(editor).toHaveValue("$");
    await waitFor(() => expect(editor).toHaveFocus());
    expect(onLoadSkills).toHaveBeenCalledWith(false);
    expect(await screen.findByRole("option", { name: /\$review/u })).toBeVisible();

    await user.click(screen.getByRole("option", { name: /\$review/u }));
    expect(screen.getByLabelText("结构化输入")).toHaveTextContent("$review");

    await user.type(editor, "查看代码");
    await user.click(addButton);
    await user.click(screen.getByRole("menuitem", { name: /技能/u }));
    expect(editor).toHaveValue("查看代码 $");
    expect(await screen.findByRole("option", { name: /\$review/u })).toBeVisible();

    await user.clear(editor);
    await user.type(editor, "检查");
    await user.click(addButton);
    await user.click(screen.getByRole("menuitem", { name: /引用/u }));
    expect(editor).toHaveValue("检查 @");
    await waitFor(() => expect(editor).toHaveFocus());
    await waitFor(() => expect(onSearchFiles).toHaveBeenCalledWith(""));
  });

  it("添加内容菜单支持方向键、Home/End 跳过禁用项并由 Esc 消费事件关闭", async () => {
    const user = userEvent.setup();
    const outerKeyDown = vi.fn();
    render(
      <div onKeyDown={outerKeyDown}>
        <Composer
          activeTurn={false}
          attachmentDraft={[[], vi.fn()]}
          cwd="/workspace/project"
          error={null}
          initialText="已有草稿"
          onQueue={async () => true}
          onRunShellCommand={async () => true}
          onSend={async () => true}
          onStop={async () => true}
          showProjectPicker
          stopping={false}
          submitting={false}
        />
      </div>,
    );
    const addButton = screen.getByRole("button", { name: "添加内容" });

    await user.click(addButton);
    const items = within(screen.getByRole("menu", { name: "添加内容" })).getAllByRole("menuitem");
    expect(items[0]).toHaveFocus();
    expect(items[4]).toBeDisabled();

    await user.keyboard("{ArrowDown}");
    expect(items[1]).toHaveFocus();
    await user.keyboard("{End}");
    expect(items[3]).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(items[0]).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(items[3]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(items[0]).toHaveFocus();

    outerKeyDown.mockClear();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu", { name: "添加内容" })).not.toBeInTheDocument();
    expect(addButton).toHaveFocus();
    expect(outerKeyDown).not.toHaveBeenCalled();
  });

  it("从添加菜单进入 Shell 模式、切换为退出按钮并支持退出与撤销", async () => {
    const user = userEvent.setup();
    const { onRunShellCommand, onSend } = renderComposer();
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });

    await user.click(screen.getByRole("button", { name: "添加内容" }));
    await user.click(screen.getByRole("menuitem", { name: /服务端 Shell/u }));

    expect(editor).toHaveValue("!");
    await waitFor(() => expect(editor).toHaveFocus());
    expect(screen.queryByRole("button", { name: "添加内容" })).not.toBeInTheDocument();
    const exitShellButton = screen.getByRole("button", { name: "退出 Shell 模式" });
    expect(exitShellButton).toBeVisible();
    expect(screen.getByText("将在当前服务器直接执行，不受会话权限限制")).toBeVisible();
    expect(screen.getByRole("button", { name: "执行 Shell 命令" })).toBeDisabled();

    await user.type(editor, "git status --short");
    await user.click(exitShellButton);
    expect(editor).toHaveValue("git status --short");
    await waitFor(() => expect(editor).toHaveFocus());
    expect(screen.queryByRole("button", { name: "退出 Shell 模式" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "添加内容" })).toBeVisible();

    await user.keyboard("{Control>}z{/Control}");
    expect(editor).toHaveValue("!git status --short");
    expect(screen.getByRole("button", { name: "退出 Shell 模式" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "执行 Shell 命令" }));

    await waitFor(() => expect(onRunShellCommand).toHaveBeenCalledWith(
      "git status --short",
      { cwd: "/workspace/project" },
    ));
    expect(onSend).not.toHaveBeenCalled();
    await waitFor(() => expect(editor).toHaveValue(""));
    expect(screen.getByRole("button", { name: "添加内容" })).toBeVisible();
  });

  it("已有草稿时不允许菜单将普通输入转换为 Shell 命令", async () => {
    const user = userEvent.setup();
    renderComposer();
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await user.type(editor, "解释当前修改");
    await user.click(screen.getByRole("button", { name: "添加内容" }));

    const shellMenuItem = screen.getByRole("menuitem", { name: /服务端 Shell/u });
    expect(shellMenuItem).toBeDisabled();
    expect(shellMenuItem).toHaveTextContent("请先清空当前输入与附件");
    await user.click(shellMenuItem);
    expect(editor).toHaveValue("解释当前修改");
  });

  it("常用提示词浮层支持返回添加菜单且 Esc 阻止冒泡", async () => {
    const user = userEvent.setup();
    const outerKeyDown = vi.fn();
    render(
      <div onKeyDown={outerKeyDown}>
        <Composer
          activeTurn={false}
          attachmentDraft={[[], vi.fn()]}
          cwd="/workspace/project"
          error={null}
          onQueue={async () => true}
          onRunShellCommand={async () => true}
          onSend={async () => true}
          onStop={async () => true}
          savedPromptStore={savedPromptStore()}
          showProjectPicker
          stopping={false}
          submitting={false}
        />
      </div>,
    );
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });

    await user.click(screen.getByRole("button", { name: "添加内容" }));
    await user.click(screen.getByRole("menuitem", { name: /常用提示词/u }));
    expect(screen.getByRole("dialog", { name: "选择常用提示词" })).toBeVisible();

    await user.click(screen.getByRole("button", { name: "返回添加菜单" }));
    expect(screen.queryByRole("dialog", { name: "选择常用提示词" })).not.toBeInTheDocument();
    expect(screen.getByRole("menu", { name: "添加内容" })).toBeVisible();

    await user.click(screen.getByRole("menuitem", { name: /常用提示词/u }));
    expect(screen.getByRole("dialog", { name: "选择常用提示词" })).toBeVisible();

    outerKeyDown.mockClear();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "选择常用提示词" })).not.toBeInTheDocument();
    expect(outerKeyDown).not.toHaveBeenCalled();
    await waitFor(() => expect(editor).toHaveFocus());
  });

  it("只有原始文本首字符为感叹号时才执行 Shell 命令", async () => {
    const user = userEvent.setup();
    const { onRunShellCommand, onSend } = renderComposer();
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });

    fireEvent.change(editor, { target: { value: " !这是一条普通消息" } });
    await user.click(screen.getByRole("button", { name: "发送" }));

    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "!这是一条普通消息" }],
      { cwd: "/workspace/project" },
    ));
    expect(onRunShellCommand).not.toHaveBeenCalled();
  });

  it("Shell 模式拒绝携带附件直到用户移除", async () => {
    const user = userEvent.setup();
    renderComposer();
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await user.type(editor, "!pwd");
    const image = imageFile("shell.png");
    fireEvent.change(screen.getByLabelText("选择图片附件"), {
      target: { files: [image] },
    });

    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("shell.png"));
    expect(
      screen.getByText("Shell 命令不能包含附件或结构化引用，请先移除"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "执行 Shell 命令" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "移除 shell.png" }));
    expect(screen.getByRole("button", { name: "执行 Shell 命令" })).toBeEnabled();
  });

  it("Shell 命令提交失败时保留完整草稿", async () => {
    const user = userEvent.setup();
    const onRunShellCommand = vi.fn(async () => false);
    renderComposer({ onRunShellCommand });
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await user.type(editor, "!printf 'hello world'");

    await user.click(screen.getByRole("button", { name: "执行 Shell 命令" }));

    await waitFor(() => expect(onRunShellCommand).toHaveBeenCalledWith(
      "printf 'hello world'",
      { cwd: "/workspace/project" },
    ));
    expect(editor).toHaveValue("!printf 'hello world'");
  });

  it("独立 Shell 回合保留普通草稿但只允许继续执行 Shell 命令", async () => {
    const user = userEvent.setup();
    const { onRunShellCommand, onSend } = renderComposer({
      activeTurn: true,
      shellCommandActive: true,
      showProjectPicker: false,
    });
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await user.type(editor, "稍后发送的普通消息");

    expect(editor).toHaveValue("稍后发送的普通消息");
    expect(screen.getByText("Shell 命令执行完成后可发送普通消息")).toBeVisible();
    expect(screen.queryByRole("button", { name: "追加" })).not.toBeInTheDocument();
    expect(onSend).not.toHaveBeenCalled();

    fireEvent.change(editor, { target: { value: "!pwd" } });
    await user.click(screen.getByRole("button", { name: "执行 Shell 命令" }));
    await waitFor(() => expect(onRunShellCommand).toHaveBeenCalledWith(
      "pwd",
      { cwd: "/workspace/project" },
    ));
  });

  it("常用提示词独立发送并完整保留输入框草稿", async () => {
    const user = userEvent.setup();
    const store = savedPromptStore();
    const { onSend } = renderComposer({ savedPromptStore: store });
    const editor = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "任务输入" });
    await user.type(editor, "尚未发送的草稿");
    const image = imageFile("draft.png");
    fireEvent.change(screen.getByLabelText("选择图片附件"), { target: { files: [image] } });
    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("draft.png"));
    editor.setSelectionRange(2, 6, "forward");
    fireEvent.select(editor);

    await user.click(screen.getByRole("button", { name: "添加内容" }));
    await user.click(screen.getByRole("menuitem", { name: /常用提示词/u }));
    await user.click(await screen.findByRole("button", { name: "发送 代码审查" }));

    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "  审查当前修改  " }],
      { cwd: "/workspace/project" },
    ));
    expect(editor).toHaveValue("尚未发送的草稿");
    expect(screen.getByLabelText("附件")).toHaveTextContent("draft.png");
    await waitFor(() => expect(editor).toHaveFocus());
    expect(editor.selectionStart).toBe(2);
    expect(editor.selectionEnd).toBe(6);
  });

  it("复制常用提示词且不发送或关闭浮层", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer({ savedPromptStore: savedPromptStore() });
    const writeText = vi.spyOn(navigator.clipboard, "writeText");

    await user.click(screen.getByRole("button", { name: "添加内容" }));
    await user.click(screen.getByRole("menuitem", { name: /常用提示词/u }));
    const copy = await screen.findByRole("button", { name: "复制 代码审查" });
    const send = screen.getByRole("button", { name: "发送 代码审查" });

    expect(within(copy).getByText("复制")).not.toBeVisible();
    expect(within(send).getByText("发送")).not.toBeVisible();
    await user.click(copy);

    expect(writeText).toHaveBeenCalledWith("  审查当前修改  ");
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "选择常用提示词" })).toBeVisible();
    expect(within(copy).getByText("已复制")).toBeInTheDocument();
  });

  it("在新会话首次发送常用提示词时迁移并保留原草稿", async () => {
    const user = userEvent.setup();
    const promptStore = savedPromptStore();
    const draftStore = {
      listKeys: vi.fn(async () => []),
      load: vi.fn(async (key: string) => key === "window:server:draft"
        ? { text: "需要稍后发送", tokens: [] }
        : null),
      save: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
      transition: vi.fn(async () => undefined),
    };
    const onSend = vi.fn<ComponentProps<typeof Composer>["onSend"]>(async () => true);

    function Harness() {
      const [draftKey, setDraftKey] = useState("window:server:draft");
      const attachmentDraft = useState<readonly DraftAttachment[]>([]);
      return (
        <Composer
          activeTurn={false}
          attachmentDraft={attachmentDraft}
          cwd="/workspace/project"
          draftKey={draftKey}
          draftStore={draftStore}
          error={null}
          onQueue={async () => true}
          onRunShellCommand={async () => true}
          onSend={async (...arguments_) => {
            setDraftKey("window:server:thread");
            return onSend(...arguments_);
          }}
          onStop={async () => true}
          savedPromptStore={promptStore}
          showProjectPicker
          stopping={false}
          submitting={false}
        />
      );
    }

    render(<Harness />);
    const editor = await screen.findByRole("textbox", { name: "任务输入" });
    await waitFor(() => expect(editor).toHaveValue("需要稍后发送"));
    await user.click(screen.getByRole("button", { name: "添加内容" }));
    await user.click(screen.getByRole("menuitem", { name: /常用提示词/u }));
    await user.click(await screen.findByRole("button", { name: "发送 代码审查" }));

    await waitFor(() => expect(editor).toHaveValue("需要稍后发送"));
    await waitFor(() => expect(draftStore.transition).toHaveBeenCalledWith(
      "window:server:draft",
      "window:server:thread",
      { text: "需要稍后发送", tokens: [] },
    ));
  });

  it("管理常用提示词支持增删改查和手动排序", async () => {
    const user = userEvent.setup();
    const store = savedPromptStore([]);
    renderComposer({ savedPromptStore: store });

    await user.click(screen.getByRole("button", { name: "添加内容" }));
    await user.click(screen.getByRole("menuitem", { name: /常用提示词/u }));
    await user.click(await screen.findByRole("button", { name: "新建提示词" }));
    expect(screen.getByRole("dialog", { name: "新建常用提示词" })).toBeVisible();
    await user.type(screen.getByLabelText("名称"), "代码审查");
    await user.type(screen.getByLabelText("提示词内容"), "审查当前修改");
    await user.click(screen.getByRole("button", { name: "保存" }));
    const managerDialog = await screen.findByRole("dialog", { name: "管理常用提示词" });
    expect(managerDialog).toBeVisible();

    const firstRow = within(managerDialog).getByText("代码审查").closest("article")!;
    await user.click(within(firstRow).getByRole("button", { name: "编辑" }));
    await user.clear(screen.getByLabelText("名称"));
    await user.type(screen.getByLabelText("名称"), "严格审查");
    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(await within(managerDialog).findByText("严格审查")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "新建提示词" }));
    await user.type(screen.getByLabelText("名称"), "补充测试");
    await user.type(screen.getByLabelText("提示词内容"), "补充关键路径测试");
    await user.click(screen.getByRole("button", { name: "保存" }));
    await user.click(await screen.findByRole("button", { name: "上移 补充测试" }));
    expect(store.reorder).toHaveBeenCalledWith([
      "11111111-1111-4111-8111-000000000003",
      "11111111-1111-4111-8111-000000000002",
    ]);

    const search = screen.getByRole("searchbox", { name: "搜索常用提示词" });
    await user.type(search, "严格");
    expect(within(managerDialog).getByText("严格审查")).toBeVisible();
    expect(within(managerDialog).queryByText("补充测试")).not.toBeInTheDocument();
    await user.clear(search);

    const deleteRow = within(managerDialog).getByText("严格审查").closest("article")!;
    await user.click(within(deleteRow).getByRole("button", { name: "删除" }));
    await user.click(within(deleteRow).getByRole("button", { name: "确认删除" }));
    await waitFor(() => expect(within(managerDialog).queryByText("严格审查")).not.toBeInTheDocument());
    expect(store.delete).toHaveBeenCalledTimes(1);
  });

  it("只在新建会话的输入框上方显示项目选择器", () => {
    const view = renderComposer();
    const projectPicker = screen.getByRole("button", { name: "项目" });
    const editor = screen.getByRole("textbox", { name: "任务输入" });

    expect(projectPicker.closest("footer")).toBeNull();
    expect(
      projectPicker.compareDocumentPosition(editor) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);

    view.unmount();
    renderComposer({ showProjectPicker: false });
    expect(screen.queryByRole("button", { name: "项目" })).not.toBeInTheDocument();
  });

  it("仅在新建会话页通过 Ctrl+O 打开项目选择器", () => {
    const view = renderComposer({
      onCwdChange: vi.fn(),
      projects: projectList("/workspace/project", "/workspace/other"),
    });

    fireEvent.keyDown(window, { ctrlKey: true, key: "o" });
    expect(screen.getByRole("dialog", { name: "项目设置" })).toBeVisible();
    expect(screen.getByRole("searchbox", { name: "搜索项目" })).toHaveFocus();

    view.unmount();
    renderComposer({ showProjectPicker: false });
    fireEvent.keyDown(window, { ctrlKey: true, key: "o" });
    expect(screen.queryByRole("dialog", { name: "项目设置" })).not.toBeInTheDocument();
  });

  it("键盘切换项目时将高亮项目滚动到可视区域", async () => {
    const user = userEvent.setup();
    renderComposer({
      onCwdChange: vi.fn(),
      projects: projectList("/workspace/project", "/workspace/other"),
    });

    const projectPicker = screen.getByRole("button", { name: "项目" });
    await user.click(projectPicker);
    const otherProject = screen.getByRole("option", { name: /other/u }).parentElement;
    const scrollIntoView = vi.fn();
    if (otherProject === null) throw new Error("缺少项目选项容器");
    otherProject.scrollIntoView = scrollIntoView;

    fireEvent.keyDown(screen.getByRole("searchbox", { name: "搜索项目" }), {
      key: "ArrowDown",
    });

    expect(scrollIntoView).toHaveBeenCalledWith({
      block: "nearest",
      inline: "nearest",
    });
  });

  it("按项目名称或完整路径搜索并保留目录入口", async () => {
    const user = userEvent.setup();
    renderComposer({
      onCwdChange: vi.fn(),
      onPickCwd: vi.fn(async () => null),
      projects: projectList(
        "/workspace/AlphaProject",
        "/clients/team/BetaProject",
      ),
    });

    await user.click(screen.getByRole("button", { name: "项目" }));
    const search = screen.getByRole("searchbox", { name: "搜索项目" });
    expect(search).toHaveFocus();

    await user.type(search, "ALPHA");
    expect(screen.getByRole("option", { name: /AlphaProject/u })).toBeVisible();
    expect(screen.queryByRole("option", { name: /BetaProject/u })).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "clients/team");
    expect(screen.getByRole("option", { name: /BetaProject/u })).toBeVisible();
    expect(screen.queryByRole("option", { name: /AlphaProject/u })).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "missing");
    expect(screen.getByText("未找到匹配项目")).toBeVisible();
    expect(screen.getByRole("button", { name: "输入自定义目录…" })).toBeVisible();
    expect(screen.getByRole("button", { name: "浏览本地目录…" })).toBeVisible();
  });

  it("通过搜索框键盘选择项目并在重新打开时清空搜索", async () => {
    const user = userEvent.setup();
    const onCwdChange = vi.fn();
    renderComposer({
      onCwdChange,
      projects: projectList("/workspace/project", "/workspace/other"),
    });

    const trigger = screen.getByRole("button", { name: "项目" });
    await user.click(trigger);
    const search = screen.getByRole("searchbox", { name: "搜索项目" });
    await user.type(search, "other");
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onCwdChange).toHaveBeenCalledWith({ path: "/workspace/other", name: "other", projectId: "p1", recencyAt: null });
    expect(screen.queryByRole("dialog", { name: "项目设置" })).not.toBeInTheDocument();

    await user.click(trigger);
    expect(screen.getByRole("searchbox", { name: "搜索项目" })).toHaveValue("");
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "搜索项目" }), {
      key: "Escape",
    });
    expect(trigger).toHaveFocus();
  });

  it("项目浮层忽略长按 Escape 的重复事件，独立按键才关闭", () => {
    renderComposer({ onCwdChange: vi.fn() });
    const trigger = screen.getByRole("button", { name: "项目" });
    fireEvent.click(trigger);
    const search = screen.getByRole("searchbox", { name: "搜索项目" });

    fireEvent.keyDown(search, { key: "Escape", repeat: true });
    expect(screen.getByRole("dialog", { name: "项目设置" })).toBeVisible();
    expect(search).toHaveFocus();

    fireEvent.keyDown(search, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "项目设置" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("自定义工作目录的 Escape 只取消编辑，不触发后台停止快捷键", () => {
    const { rerender } = renderComposer({ onCwdChange: vi.fn() });
    fireEvent.click(screen.getByRole("button", { name: "项目" }));
    fireEvent.click(screen.getByRole("button", { name: "输入自定义目录…" }));
    rerender({ activeTurn: true });
    const stopFromShortcut = vi.fn();
    const handleBackgroundShortcut = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        stopFromShortcut();
      }
    };
    window.addEventListener("keydown", handleBackgroundShortcut);
    try {
      fireEvent.keyDown(screen.getByRole("textbox", { name: "服务器工作目录" }), {
        key: "Escape",
      });

      expect(screen.queryByRole("textbox", { name: "服务器工作目录" })).not.toBeInTheDocument();
      expect(stopFromShortcut).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", handleBackgroundShortcut);
    }
  });

  it.each(["Enter", "Escape"])("自定义工作目录不重复处理已消费或输入法合成中的 %s", (key) => {
    const onCwdChange = vi.fn();
    renderComposer({ onCwdChange });
    fireEvent.click(screen.getByRole("button", { name: "项目" }));
    fireEvent.click(screen.getByRole("button", { name: "输入自定义目录…" }));
    const input = screen.getByRole("textbox", { name: "服务器工作目录" });
    const handledEvent = createEvent.keyDown(input, { key });
    handledEvent.preventDefault();

    fireEvent(input, handledEvent);
    expect(input).toBeVisible();
    expect(onCwdChange).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key, isComposing: true });
    expect(input).toBeVisible();
    expect(onCwdChange).not.toHaveBeenCalled();
  });

  it("自定义工作目录不响应长按 Escape 的重复事件", async () => {
    renderComposer({ onCwdChange: vi.fn() });
    fireEvent.click(screen.getByRole("button", { name: "项目" }));
    fireEvent.click(screen.getByRole("button", { name: "输入自定义目录…" }));
    const input = screen.getByRole("textbox", { name: "服务器工作目录" });

    fireEvent.keyDown(input, { key: "Escape", repeat: true });
    expect(input).toBeVisible();

    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "服务器工作目录" })).not.toBeInTheDocument();
    await waitFor(() => expect(input).not.toBeInTheDocument());
  });

  it("项目名溢出时渐隐并在悬浮或键盘聚焦时显示全文", async () => {
    const longName = "这是一个超过项目下拉框可用宽度的项目名称";
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.matches("[data-project-option-name]") ? 100 : 0;
      });
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get")
      .mockImplementation(function (this: HTMLElement) {
        return this.matches("[data-project-option-name]")
          ? this.textContent === longName ? 240 : 60
          : 0;
      });
    renderComposer({
      onCwdChange: vi.fn(),
      projects: projectList(`/workspace/${longName}`, "/workspace/short"),
    });

    await userEvent.setup().click(screen.getByRole("button", { name: "项目" }));
    const longOption = screen.getByRole("option", { name: new RegExp(longName, "u") });
    const shortOption = screen.getByRole("option", { name: /short/u });
    const longNameElement = within(longOption).getByText(longName);
    await waitFor(() =>
      expect(longNameElement).toHaveAttribute("data-truncated", "true")
    );
    expect(within(shortOption).getByText("short")).toHaveAttribute(
      "data-truncated",
      "false",
    );
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.mouseEnter(longOption.parentElement!);
    expect(screen.getByRole("tooltip")).toHaveTextContent(longName);
    fireEvent.mouseLeave(longOption.parentElement!);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.focus(longOption);
    expect(screen.getByRole("tooltip")).toHaveTextContent(longName);
    expect(longOption).toHaveAttribute("aria-describedby");
    fireEvent.blur(longOption);
    fireEvent.focus(shortOption);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("按服务端项目名搜索，同一路径可选择不同项目，选择器不提供删除操作", async () => {
    const user = userEvent.setup();
    const onCwdChange = vi.fn();
    const first = { projectId: "1", name: "Alpha", path: "/workspace/project", recencyAt: null };
    const second = { ...first, projectId: "2", name: "Beta" };
    const { onSend, rerender } = renderComposer({
      projectId: first.projectId,
      projects: { status: "ready", entries: [first, second] },
      onCwdChange,
    });
    const trigger = screen.getByRole("button", { name: "项目" });
    expect(trigger).toHaveTextContent("Alpha");
    await user.click(trigger);
    expect(screen.getByRole("option", { name: /Alpha/u })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: /Beta/u })).toHaveAttribute("aria-selected", "false");
    expect(screen.queryByRole("button", { name: /删除项目/u })).not.toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "搜索项目" }), "beTA{Enter}");
    expect(onCwdChange).toHaveBeenCalledWith(second);
    rerender({ projectId: second.projectId });
    expect(trigger).toHaveTextContent("Beta");
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "新任务");
    await user.click(screen.getByRole("button", { name: "发送" }));
    expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "新任务" }], { cwd: second.path, projectId: second.projectId },
    );
  });

  it("加载项目期间显示进度并阻止误发到默认目录，失败可以重试或手动输入", async () => {
    const user = userEvent.setup();
    const onRetryProjects = vi.fn();
    const { rerender } = renderComposer({
      cwd: null, projects: { status: "pending", entries: [] }, onCwdChange: vi.fn(),
    });
    expect(screen.getByRole("status", { name: "正在加载项目" })).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "新任务");
    expect(screen.getByRole("button", { name: "发送" })).toBeDisabled();
    rerender({
      cwd: null, projects: { status: "error", entries: [], error: "无法同步服务器项目列表" },
      onCwdChange: vi.fn(), onRetryProjects,
    });
    await user.click(screen.getByRole("button", { name: "项目" }));
    expect(screen.getByText("无法同步服务器项目列表")).toBeVisible();
    expect(screen.getByRole("button", { name: "输入自定义目录…" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "重新加载项目" }));
    expect(onRetryProjects).toHaveBeenCalledOnce();
  });

  it("项目返回时不覆盖正在手动输入的路径，应用自定义目录不带原项目 ID", async () => {
    const user = userEvent.setup();
    const onCwdChange = vi.fn();
    const { rerender } = renderComposer({
      cwd: null, projects: { status: "pending", entries: [] }, onCwdChange,
    });
    await user.click(screen.getByRole("button", { name: "项目" }));
    await user.click(screen.getByRole("button", { name: "输入自定义目录…" }));
    const input = screen.getByRole("textbox", { name: "服务器工作目录" });
    await user.type(input, "/custom");
    rerender({ cwd: "/first", projectId: "p0", projects: projectList("/first") });
    expect(input).toHaveValue("/custom");
    await user.click(screen.getByRole("button", { name: "应用" }));
    expect(onCwdChange).toHaveBeenCalledWith({ path: "/custom" });
  });

  it("设置命令直接打开客户端设置", async () => {
    const user = userEvent.setup();
    const onOpenSettings = vi.fn();
    renderComposer({ onOpenSettings });

    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "/sett");
    await user.click(screen.getByRole("option", { name: /\/settings/u }));

    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("textbox", { name: "任务输入" })).toHaveValue("");
  });

  const pickerModels = [
    {
      defaultReasoningEffort: "medium",
      description: "适合日常编码任务",
      displayName: "GPT-5",
      hidden: false,
      id: "gpt-5",
      isDefault: true,
      model: "gpt-5",
      supportedReasoningEfforts: [
        { description: "平衡速度与质量", reasoningEffort: "medium" },
        { description: "更深入推理", reasoningEffort: "high" },
      ],
    },
    {
      defaultReasoningEffort: "high",
      description: "适合复杂工程任务",
      displayName: "GPT-5 Pro",
      hidden: false,
      id: "gpt-5-pro",
      inputModalities: ["text", "image"],
      isDefault: false,
      model: "gpt-5-pro",
      supportsPersonality: true,
      supportedReasoningEfforts: [
        { description: "更深入推理", reasoningEffort: "high" },
        { description: "长时间深入推理", reasoningEffort: "xhigh" },
      ],
    },
  ] satisfies NonNullable<ComponentProps<typeof Composer>["models"]>;

  it("模型与思考程度独立快选，键盘选完后收起并归还焦点", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer({ models: pickerModels });
    const trigger = await screen.findByRole("button", { name: "模型" });
    const effort = screen.getByRole("button", { name: "思考程度" });
    expect(trigger).toHaveTextContent(/^GPT-5$/u);
    expect(effort).toHaveTextContent(/^中$/u);
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(screen.getByRole("dialog", { name: "模型设置" })).toBeVisible();
    expect(screen.getByRole("listbox", { name: "选择模型" })).toBeVisible();
    expect(screen.getByText("适合复杂工程任务")).toBeVisible();
    expect(screen.getAllByRole("option")).toHaveLength(2);
    expect(screen.getByRole("option", { selected: true })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    const pro = screen.getByRole("option", { name: /GPT-5 Pro/u });
    expect(pro).toHaveFocus();
    expect(pro).toHaveAttribute("title", expect.stringContaining("图片"));
    await user.keyboard("{Enter}");
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent("GPT-5 Pro");
    expect(effort).toHaveTextContent(/^高$/u);
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(effort);
    expect(screen.getByRole("listbox", { name: "选择思考程度" })).toBeVisible();
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent("高");
    await user.keyboard("{End}{Enter}");
    expect(effort).toHaveTextContent("极高");
    expect(effort).toHaveFocus();
    expect(screen.queryByRole("listbox")).toBeNull();
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "分析问题");
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "分析问题" }],
      { cwd: "/workspace/project", effort: "xhigh", model: "gpt-5-pro" },
    ));
  });

  it("切换及恢复模型保留仍兼容的手选档位，恢复后仅提交手选档位", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer({ models: pickerModels });
    const model = screen.getByRole("button", { name: "模型" });
    const effort = screen.getByRole("button", { name: "思考程度" });
    await user.click(effort);
    await user.click(screen.getByRole("option", { name: /更深入推理/u }));
    await user.click(model);
    await user.click(screen.getByRole("option", { name: /GPT-5 Pro/u }));
    await user.click(model);
    await user.click(screen.getByRole("button", { name: "恢复服务器默认" }));
    expect(model).toHaveTextContent(/^GPT-5$/u);
    expect(effort).toHaveTextContent(/^高$/u);
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "保留档位{Enter}");
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "保留档位" }],
      { cwd: "/workspace/project", effort: "high" },
    ));
  });

  it("切换前提示不兼容的档位，回退至新模型支持的默认值，恢复档位不重置模型", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer({
      models: pickerModels,
      defaultModel: "gpt-5",
      defaultEffort: "medium",
      defaultModelSource: "thread",
    });
    const model = screen.getByRole("button", { name: "模型" });
    const effort = screen.getByRole("button", { name: "思考程度" });
    await user.click(effort);
    await user.click(screen.getByRole("option", { name: /平衡速度与质量/u }));
    await user.click(model);
    const pro = screen.getByRole("option", { name: /GPT-5 Pro/u });
    expect(pro).toHaveTextContent("思考程度将恢复默认「高」");
    await user.click(pro);
    expect(effort).toHaveTextContent(/^高$/u);
    await user.click(effort);
    expect(screen.getByText("模型默认 · high")).toBeVisible();
    await user.click(screen.getByRole("option", { name: /极高/u }));
    await user.click(effort);
    await user.click(screen.getByRole("button", { name: "恢复默认 · 高" }));
    expect(model).toHaveTextContent("GPT-5 Pro");
    expect(effort).toHaveTextContent(/^高$/u);
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "仅覆盖模型{Enter}");
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "仅覆盖模型" }],
      { cwd: "/workspace/project", model: "gpt-5-pro" },
    ));
  });

  it("隐藏模型不列出，未知档位显示原始编码，模型没有档位时独立入口隐藏", async () => {
    const user = userEvent.setup();
    const { rerender } = renderComposer({ models: [
      {
        ...pickerModels[0]!,
        hidden: true,
        defaultReasoningEffort: "experimental",
        supportedReasoningEfforts: [{ reasoningEffort: "experimental", description: "自定义" }],
      },
      { ...pickerModels[1]!, supportedReasoningEfforts: [] },
    ] });
    expect(screen.getByRole("button", { name: "思考程度" })).toHaveTextContent("experimental");
    const model = screen.getByRole("button", { name: "模型" });
    await user.click(model);
    await user.click(screen.getByRole("option"));
    expect(screen.queryByRole("button", { name: "思考程度" })).toBeNull();
    await user.click(model);
    rerender({ activeTurn: true });
    expect(model).toBeDisabled();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("快选忽略输入法和修饰键，Esc 取消本次导航并保留当前模型", async () => {
    const user = userEvent.setup();
    renderComposer({ models: pickerModels });
    const model = screen.getByRole("button", { name: "模型" });
    await user.click(model);
    const current = screen.getByRole("option", { selected: true });
    fireEvent.keyDown(current, { key: "ArrowDown", ctrlKey: true });
    fireEvent.keyDown(current, { key: "Escape", isComposing: true });
    fireEvent.keyDown(current, { key: "Escape", repeat: true });
    expect(current).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("option", { selected: false })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(model).toHaveFocus();
    expect(model).toHaveTextContent(/^GPT-5$/u);
  });

  it("模型加载中显示忙碌状态，读取失败后可重试", async () => {
    const onRetryModels = vi.fn();
    const user = userEvent.setup();
    const { rerender } = renderComposer({ modelsLoading: true });
    const model = screen.getByRole("button", { name: "模型" });
    expect(model).toBeDisabled();
    expect(model).toHaveAttribute("aria-busy", "true");
    rerender({ modelsLoading: false, capabilitiesError: "无法读取服务器模型列表", onRetryModels });
    await user.click(screen.getByRole("button", { name: "重新加载模型" }));
    expect(onRetryModels).toHaveBeenCalledOnce();
  });

  it("展示目录配置中的默认模型和思考程度但不作为请求覆盖发送", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer({
      defaultEffort: "high",
      defaultModel: "gpt-5-pro",
      defaultModelSource: "config",
      models: pickerModels,
    });

    const trigger = screen.getByRole("button", { name: "模型" });
    expect(trigger).toHaveTextContent(/^GPT-5 Pro$/u);
    await user.click(trigger);
    expect(screen.getByText("跟随项目")).toBeVisible();
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent("GPT-5 Pro");
    await user.click(screen.getByRole("button", { name: "思考程度" }));
    expect(screen.queryByRole("listbox", { name: "选择模型" })).toBeNull();
    expect(screen.getByText("跟随项目 · high")).toBeVisible();
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent("高");

    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "沿用目录配置");
    expect(screen.queryByRole("listbox")).toBeNull();
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "沿用目录配置" }],
      { cwd: "/workspace/project" },
    ));
  });

  it("未选择会话参数时完全沿用服务器默认值", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer({ cwd: null });

    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "使用默认配置");
    await user.click(screen.getByRole("button", { name: "发送" }));

    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "使用默认配置" }],
      {},
    ));
  });

  it("权限菜单解释策略并明确警告高风险配置", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer({
      permissions: [
        { allowed: true, id: ":read-only" },
        { allowed: true, id: ":workspace" },
        { allowed: true, id: ":danger-full-access" },
        { allowed: false, description: "组织托管配置", id: "managed" },
      ],
    });

    await user.click(screen.getByRole("button", { name: "权限" }));
    expect(screen.getByText(/文件系统只读，网络受限/u)).toBeVisible();
    expect(screen.getByText(/允许写入当前工作区/u)).toBeVisible();
    const fullAccess = screen.getByRole("option", { name: /完全访问高风险/u });
    expect(fullAccess).toHaveAttribute("data-risk", "high");
    expect(screen.getByRole("option", { name: /服务器当前不允许/u })).toHaveAttribute("aria-disabled", "true");

    await user.click(fullAccess);
    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "检查项目");
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "检查项目" }],
      { cwd: "/workspace/project", permissions: ":danger-full-access" },
    ));
  });

  it("展示明确的默认权限但发送时保持字段省略", async () => {
    const user = userEvent.setup();
    const { onSend } = renderComposer({
      defaultPermission: ":workspace",
      permissions: [{ allowed: true, id: ":workspace" }],
    });

    const permissionTrigger = screen.getByRole("button", { name: "权限" });
    expect(permissionTrigger).toHaveTextContent("默认 · 工作区写入");
    await user.click(permissionTrigger);
    expect(screen.getByRole("option", { name: /✓ 默认 · 工作区写入/u })).toBeVisible();

    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "使用默认权限");
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "使用默认权限" }],
      { cwd: "/workspace/project" },
    ));
  });

  it("运行中区分停止、Enter 追加和 Ctrl+Enter 排队发送", async () => {
    const user = userEvent.setup();
    const { onQueue, onSend, onStop } = renderComposer({
      activeTurn: true,
      showProjectPicker: false,
    });
    expect(screen.queryByText("Codex 正在处理当前回合")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "停止" }));
    expect(onStop).toHaveBeenCalledTimes(1);

    const editor = screen.getByRole("textbox");
    await user.type(editor, "稍后处理");
    expect(screen.getByRole("button", { name: "排队发送" })).toHaveAttribute(
      "title",
      "排到后续回合 Ctrl+Enter",
    );
    fireEvent.keyDown(editor, { ctrlKey: true, key: "Enter" });
    await waitFor(() => expect(onQueue).toHaveBeenCalledWith([
      { type: "text", text: "稍后处理" },
    ]));
    await waitFor(() => expect(editor).toHaveValue(""));

    await user.type(editor, "补充条件");
    expect(screen.getByRole("button", { name: "追加" })).toHaveAttribute(
      "title",
      "追加 Enter",
    );
    expect(screen.getByRole("button", { name: "停止当前回合" })).toBeVisible();
    fireEvent.keyDown(editor, { key: "Enter" });
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "text", text: "补充条件" }],
      { cwd: "/workspace/project" },
    ));
  });

  it("排队发送失败时保留完整草稿", async () => {
    const user = userEvent.setup();
    const onQueue = vi.fn(async () => false);
    renderComposer({
      activeTurn: true,
      onQueue,
      showProjectPicker: false,
    });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await user.type(editor, "不要丢失这条后续任务");

    await user.click(screen.getByRole("button", { name: "排队发送" }));

    await waitFor(() => expect(onQueue).toHaveBeenCalledWith([
      { type: "text", text: "不要丢失这条后续任务" },
    ]));
    expect(editor).toHaveValue("不要丢失这条后续任务");
  });

  it("从服务端技能菜单插入结构化令牌", async () => {
    const user = userEvent.setup();
    const onLoadSkills = vi.fn(async () => undefined);
    const { onSend } = renderComposer({
      onLoadSkills,
      skills: [{
        description: "部署当前项目",
        enabled: true,
        name: "deploy",
        path: "/skills/deploy/SKILL.md",
        scope: "repo",
      }],
    });

    await user.type(screen.getByRole("textbox", { name: "任务输入" }), "$dep");
    await waitFor(() => expect(onLoadSkills).toHaveBeenCalledWith(false));
    await user.click(screen.getByRole("option", { name: /\$deploy/u }));
    expect(screen.getByLabelText("结构化输入")).toHaveTextContent("$deploy");
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "skill", name: "deploy", path: "/skills/deploy/SKILL.md" }],
      { cwd: "/workspace/project" },
    ));
  });

  it("使用服务端文件搜索插入 mention 并支持键盘选择", async () => {
    const user = userEvent.setup();
    const onSearchFiles = vi.fn(async () => [{
      file_name: "README.md",
      match_type: "file" as const,
      path: "docs/README.md",
      root: "/workspace/project",
      score: 10,
    }]);
    renderComposer({ onSearchFiles });
    const editor = screen.getByRole("textbox", { name: "任务输入" });

    await user.type(editor, "@read");
    await waitFor(() => expect(screen.getByRole("option", { name: /@README\.md/u })).toBeVisible());
    expect(screen.getByText("文件与任务")).toBeVisible();
    fireEvent.keyDown(editor, { key: "Enter" });

    expect(screen.getByLabelText("结构化输入")).toHaveTextContent("@README.md");
    expect(onSearchFiles).toHaveBeenCalledWith("read");
  });

  it.each([
    ["应用", "Calendar", "app://calendar"],
    ["插件", "Design Tools", "plugin://design@official"],
  ] as const)("@ 菜单插入%s结构化引用", async (_kind, name, path) => {
    const user = userEvent.setup();
    const onLoadMentions = vi.fn(async () => undefined);
    const { onSend } = renderComposer({
      mentionReferences: [{
        kind: path.startsWith("app://") ? "app" : "plugin",
        name,
        description: `${name} 能力`,
        source: "官方目录",
        path,
        searchTerms: [name, path],
      }],
      onLoadMentions,
    });

    await user.type(screen.getByRole("textbox", { name: "任务输入" }), `@${name.slice(0, 3)}`);
    await waitFor(() => expect(onLoadMentions).toHaveBeenCalledWith(false));
    expect(screen.getByText(_kind)).toBeVisible();
    await user.click(screen.getByRole("option", { name: new RegExp(`@${name}`, "u") }));
    expect(screen.getByLabelText("结构化输入")).toHaveTextContent(`@${name}`);
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "mention", name, path }],
      { cwd: "/workspace/project" },
    ));
  });

  it.each([
    ["ArrowDown", ["compact", "goal", "init", "mcp", "plan", "settings", "attach", "review"]],
    ["ArrowUp", ["attach", "settings", "plan", "mcp", "init", "goal", "compact", "review"]],
  ] as const)("命令菜单按 %s 移动和循环选择时滚动到高亮项并保持输入焦点", async (key, names) => {
    const user = userEvent.setup();
    renderComposer({
      canRunImmediateCommands: true,
      onRunImmediateCommand: vi.fn(async () => true),
    });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await user.type(editor, "/");
    const menu = screen.getByRole("listbox", { name: "输入建议" });
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");

    for (const name of names) {
      scrollIntoView.mockClear();
      fireEvent.keyDown(editor, { key });

      const selected = within(menu).getByRole("option", { selected: true });
      expect(selected).toHaveTextContent(`/${name}`);
      expect(scrollIntoView).toHaveBeenLastCalledWith({
        block: "nearest",
        inline: "nearest",
      });
      expect(scrollIntoView.mock.contexts.at(-1)).toBe(selected);
      expect(editor).toHaveFocus();
    }
  });

  it("已有会话选择目标管理只移除命令，保留其余草稿", async () => {
    const user = userEvent.setup();
    const onOpenGoal = vi.fn();
    renderComposer({ onOpenGoal });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await user.type(editor, "保留草稿 /goal");
    await user.keyboard("{Enter}");
    expect(onOpenGoal).toHaveBeenCalledOnce();
    expect(editor).toHaveValue("保留草稿 ");
  });

  it("命令菜单筛选结果变化但选中索引不变时仍滚动到新选项", async () => {
    const user = userEvent.setup();
    renderComposer();
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await user.type(editor, "/goal");
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    scrollIntoView.mockClear();

    fireEvent.change(editor, { target: { value: "/settings" } });

    const selected = screen.getByRole("option", { selected: true });
    expect(selected).toHaveTextContent("/settings");
    expect(scrollIntoView).toHaveBeenLastCalledWith({
      block: "nearest",
      inline: "nearest",
    });
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(selected);
    expect(editor).toHaveFocus();
  });

  it("立即命令调用协议动作且输入法合成期间不打开菜单", async () => {
    const user = userEvent.setup();
    const onRunImmediateCommand = vi.fn(async () => true);
    renderComposer({ canRunImmediateCommands: true, onRunImmediateCommand });
    const editor = screen.getByRole("textbox", { name: "任务输入" });

    fireEvent.compositionStart(editor);
    fireEvent.change(editor, { target: { value: "/" } });
    expect(screen.queryByRole("listbox", { name: "输入建议" })).not.toBeInTheDocument();
    fireEvent.compositionEnd(editor);
    await user.type(editor, "comp");
    await user.click(screen.getByRole("option", { name: /\/compact/u }));

    expect(onRunImmediateCommand).toHaveBeenCalledWith("compact");
  });

  it("通过文件选择和剪贴板项目添加图片附件并结构化发送", async () => {
    const user = userEvent.setup();
    const { blobUrlFactory, onSend } = renderComposer();
    const picker = screen.getByLabelText("选择图片附件");
    const image = imageFile("screen.png");

    fireEvent.change(picker, { target: { files: [image] } });
    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("screen.png"));
    await waitFor(() => expect(blobUrlFactory.create).toHaveBeenCalledWith(image));
    await user.click(screen.getByRole("button", { name: "发送" }));

    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "image", url: expect.stringMatching(/^data:image\/png;base64,/u) }],
      { cwd: "/workspace/project" },
    ));

    const clipboardImage = imageFile("paste.webp", "image/webp");
    const getAsFile = vi.fn(() => clipboardImage);
    fireEvent.paste(screen.getByRole("textbox"), {
      clipboardData: {
        items: [{ getAsFile, kind: "file", type: "image/webp" }],
      },
    });
    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("paste.webp"));
    expect(getAsFile).toHaveBeenCalledTimes(1);
  });

  it.each([
    { types: ["text/plain", "image/png"] },
    { types: ["text/plain", "text/uri-list"] },
  ])("普通文本粘贴不阻止浏览器默认行为（$types）", ({ types }) => {
    const clipboardFilesReader = vi.fn(async () => []);
    renderComposer({ clipboardFilesReader });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    const event = createEvent.paste(editor, {
      clipboardData: {
        getData: (type: string) => type === "text/plain" ? "普通文本" : "",
        items: [{ getAsFile: () => null, kind: "string", type: "text/plain" }],
        types,
      },
    });

    fireEvent(editor, event);

    expect(event.defaultPrevented).toBe(false);
    expect(clipboardFilesReader).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
  });

  it("本地路径文字不读取原生剪贴板", () => {
    const clipboardFilesReader = vi.fn(async () => []);
    renderComposer({ clipboardFilesReader, initialText: "查看 " });
    const editor = screen.getByRole("textbox", { name: "任务输入" }) as HTMLTextAreaElement;
    editor.setSelectionRange(3, 3);
    const event = createEvent.paste(editor, {
      clipboardData: {
        getData: () => "/tmp/screen.png",
        items: [{ getAsFile: () => null, kind: "string", type: "text/plain" }],
        types: ["text/plain"],
      },
    });

    fireEvent(editor, event);

    expect(event.defaultPrevented).toBe(false);
    expect(clipboardFilesReader).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
  });

  it("将 Linux 文件 URI 剪贴板读取为图片而不是粘贴路径", async () => {
    const clipboardImage = imageFile("linux-paste.png");
    const clipboardFilesReader = vi.fn(async () => [{
      name: clipboardImage.name,
      size: clipboardImage.size,
      file: clipboardImage,
      error: null,
    }]);
    renderComposer({ clipboardFilesReader });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    const event = createEvent.paste(editor, {
      clipboardData: {
        getData: (type: string) => type === "text/uri-list"
          ? "file:///tmp/linux-paste.png\r\n"
          : "/tmp/linux-paste.png",
        items: [{ getAsFile: () => null, kind: "string", type: "text/plain" }],
        types: ["text/plain", "text/uri-list"],
      },
    });

    fireEvent(editor, event);

    expect(event.defaultPrevented).toBe(true);
    expect(clipboardFilesReader).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByLabelText("附件")).toHaveTextContent("linux-paste.png"),
    );
    expect(editor).toHaveValue("");
  });

  it("WebKit 未暴露文件项目时从原生剪贴板读取截图", async () => {
    const screenshot = imageFile("粘贴图片.png");
    const clipboardRead = deferred<readonly [{
      readonly name: string;
      readonly size: number;
      readonly file: File;
      readonly error: null;
    }]>();
    const clipboardFilesReader = vi.fn(() => clipboardRead.promise);
    const result = [{
      name: screenshot.name,
      size: screenshot.size,
      file: screenshot,
      error: null,
    }] as const;
    renderComposer({ clipboardFilesReader });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    const event = createEvent.paste(editor, {
      clipboardData: {
        getData: () => "",
        items: [],
        types: [],
      },
    });

    fireEvent(editor, event);

    expect(event.defaultPrevented).toBe(false);
    expect(clipboardFilesReader).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("正在读取剪贴板图片");
    clipboardRead.resolve(result);
    await waitFor(() =>
      expect(screen.getByLabelText("附件")).toHaveTextContent("粘贴图片.png"),
    );
  });

  it("WebKit 隐藏文件 URI 时阻止路径粘贴并从原生剪贴板添加图片", async () => {
    const user = userEvent.setup();
    const clipboardImage = imageFile("linux-paste.png");
    const clipboardFilesReader = vi.fn(async () => [{
      name: clipboardImage.name,
      size: clipboardImage.size,
      file: clipboardImage,
      error: null,
    }]);
    const { onSend } = renderComposer({ clipboardFilesReader, initialText: "查看图片" });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    const event = createEvent.paste(editor, {
      clipboardData: {
        getData: () => "",
        files: [],
        items: [{ getAsFile: () => null, kind: "string", type: "text/uri-list" }],
        types: ["text/uri-list"],
      },
    });

    fireEvent(editor, event);

    expect(event.defaultPrevented).toBe(true);
    expect(clipboardFilesReader).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("linux-paste.png"));
    expect(editor).toHaveValue("查看图片");
    await waitFor(() => expect(screen.getByRole("button", { name: "发送" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [
        { type: "text", text: "查看图片" },
        { type: "image", url: expect.stringMatching(/^data:image\/png;base64,/u) },
      ],
      { cwd: "/workspace/project" },
    ));
  });

  it.each([
    { fails: false, message: "剪贴板中没有可读取的图片" },
    { fails: true, message: "无法读取系统剪贴板" },
  ])("隐藏文件 URI 的原生读取异常保留草稿并提示：$message", async ({ fails, message }) => {
    const clipboardFilesReader = vi.fn(async () => {
      if (fails) throw new Error("clipboard read failed");
      return [];
    });
    renderComposer({ clipboardFilesReader, initialText: "查看图片" });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    const event = createEvent.paste(editor, {
      clipboardData: {
        getData: () => "",
        files: [],
        items: [{ getAsFile: () => null, kind: "string", type: "text/uri-list" }],
        types: ["text/uri-list"],
      },
    });

    fireEvent(editor, event);

    expect(event.defaultPrevented).toBe(true);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(message));
    expect(editor).toHaveValue("查看图片");
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "发送" })).toBeEnabled();
  });

  it.each([
    { types: ["text/plain", "text/uri-list"] },
    { types: ["text/uri-list"] },
  ])("URI 剪贴板中的网页链接不读取原生剪贴板（$types）", ({ types }) => {
    const clipboardFilesReader = vi.fn(async () => []);
    renderComposer({ clipboardFilesReader });
    const editor = screen.getByRole("textbox", { name: "任务输入" });
    const event = createEvent.paste(editor, {
      clipboardData: {
        getData: (type: string) => types.includes(type) ? "https://example.com/image.png" : "",
        items: [{ getAsFile: () => null, kind: "string", type: "text/uri-list" }],
        types,
      },
    });

    fireEvent(editor, event);

    expect(event.defaultPrevented).toBe(false);
    expect(clipboardFilesReader).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
  });

  it("图片读取期间立即保留顺序并阻止发送", async () => {
    const firstReady = deferred();
    const imageValidator = vi.fn((blob: Blob) =>
      blob.type === "image/png" ? firstReady.promise : Promise.resolve(),
    );
    renderComposer({ imageValidator });
    const editor = screen.getByRole("textbox", { name: "任务输入" });

    fireEvent.paste(editor, {
      clipboardData: {
        items: [{
          getAsFile: () => imageFile("first.png"),
          kind: "file",
          type: "image/png",
        }],
      },
    });
    fireEvent.paste(editor, {
      clipboardData: {
        items: [{
          getAsFile: () => imageFile("second.webp", "image/webp"),
          kind: "file",
          type: "image/webp",
        }],
      },
    });

    const attachmentArea = screen.getByLabelText("附件");
    expect([...attachmentArea.querySelectorAll("article")].map((item) => item.textContent))
      .toEqual([
        expect.stringContaining("first.png"),
        expect.stringContaining("second.webp"),
      ]);
    expect(attachmentArea).toHaveTextContent("正在读取图片");
    expect(screen.queryByRole("button", { name: "预览 first.png" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "发送" })).toBeDisabled();
    await waitFor(() => expect(attachmentArea).toHaveTextContent("second.webp"));

    firstReady.resolve();
    await waitFor(() => expect(attachmentArea).not.toHaveTextContent("正在读取图片"));
    expect(screen.getByRole("button", { name: "发送" })).toBeEnabled();
  });

  it("按图片内容识别格式并拒绝 SVG 和无法解码的图片", async () => {
    const pngBytes = imageFile("source.png").slice();
    const mislabeled = new File([pngBytes], "mislabeled.svg", { type: "image/svg+xml" });
    const invalid = imageFile("invalid.png");
    const imageValidator = vi.fn(async (blob: Blob) => {
      if (blob === invalid) throw new TypeError("decode failed");
    });
    renderComposer({ imageValidator });
    const picker = screen.getByLabelText("选择图片附件");

    fireEvent.change(picker, { target: { files: [mislabeled] } });
    await waitFor(() =>
      expect(screen.getByLabelText("附件")).toHaveTextContent("mislabeled.svg"),
    );
    expect(imageValidator).toHaveBeenCalledWith(expect.objectContaining({ type: "image/png" }));
    expect(screen.getByRole("button", { name: "发送" })).toBeEnabled();

    const svg = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"/>'],
      "vector.svg",
      { type: "image/svg+xml" },
    );
    fireEvent.change(picker, { target: { files: [svg] } });
    await waitFor(() =>
      expect(screen.getByText("不支持或无法识别此图片格式")).toBeVisible(),
    );
    expect(screen.getByRole("button", { name: "发送" })).toBeDisabled();

    fireEvent.change(picker, { target: { files: [invalid] } });
    await waitFor(() =>
      expect(screen.getByText("图片内容无效或无法解码")).toBeVisible(),
    );
    expect(screen.queryByRole("button", { name: "预览 vector.svg" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "预览 invalid.png" })).not.toBeInTheDocument();
  });

  it("点击图片打开预览，关闭后恢复焦点并保留草稿和发送内容", async () => {
    const user = userEvent.setup();
    const { blobUrlFactory, onSend } = renderComposer({ initialText: "检查图片" });
    const image = imageFile("screen.png");
    fireEvent.change(screen.getByLabelText("选择图片附件"), { target: { files: [image] } });
    const trigger = await screen.findByRole("button", { name: "预览 screen.png" });

    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "screen.png" });
    expect(dialog).toHaveFocus();
    await user.tab({ shift: true });
    expect(within(dialog).getByRole("button", { name: "旋转" })).toHaveFocus();
    await user.tab();
    expect(within(dialog).getByRole("button", { name: "关闭文件预览" })).toHaveFocus();
    expect(within(dialog).getByRole("img", { name: "screen.png" })).toHaveAttribute("src", "blob:attachment-1");
    expect(blobUrlFactory.create).toHaveBeenNthCalledWith(2, image);
    await user.click(within(dialog).getByRole("button", { name: "放大" }));
    expect(within(dialog).getByText("120%")).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "旋转" }));
    expect(within(dialog).getByRole("img")).toHaveStyle({ transform: "translate(0px, 0px) scale(1.2) rotate(90deg)" });
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(blobUrlFactory.revoke).toHaveBeenCalledWith("blob:attachment-1");
    expect(blobUrlFactory.revoke).not.toHaveBeenCalledWith("blob:attachment-0");
    expect(screen.getByRole("textbox", { name: "任务输入" })).toHaveValue("检查图片");
    expect(onSend).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");
    const reopened = screen.getByRole("dialog", { name: "screen.png" });
    expect(within(reopened).getByText("100%")).toBeVisible();
    await user.click(within(reopened).getByRole("button", { name: "关闭文件预览" }));
    expect(trigger).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [
        { type: "text", text: "检查图片" },
        { type: "image", url: "data:image/png;base64,iVBORw0KGgo=" },
      ],
      { cwd: "/workspace/project" },
    ));
    expect(blobUrlFactory.revoke).toHaveBeenCalledWith("blob:attachment-0");
  });

  it("切换标签保留各自附件并在恢复时重新创建预览 URL", async () => {
    const user = userEvent.setup();
    const { blobUrlFactory, draftStore, onSend, showTab } = renderTabbedComposer();
    fireEvent.change(screen.getByLabelText("选择图片附件"), {
      target: { files: [imageFile("session.png")] },
    });
    await user.click(await screen.findByRole("button", { name: "预览 session.png" }));
    expect(screen.getByRole("dialog", { name: "session.png" })).toBeVisible();

    showTab("tab:b");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
    expect(blobUrlFactory.revoke).toHaveBeenCalledWith("blob:session-image-0");
    expect(blobUrlFactory.revoke).toHaveBeenCalledWith("blob:session-image-1");

    fireEvent.change(screen.getByLabelText("选择图片附件"), {
      target: { files: [imageFile("other.webp", "image/webp")] },
    });
    await screen.findByRole("button", { name: "预览 other.webp" });
    showTab("tab:a", false);
    showTab("tab:a");
    expect(await screen.findByRole("button", { name: "预览 session.png" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "预览 other.webp" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(draftStore.save).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(onSend).toHaveBeenCalledWith(
      [{ type: "image", url: "data:image/png;base64,iVBORw0KGgo=" }],
      { cwd: "/workspace/project" },
    ));
    await waitFor(() => expect(screen.queryByLabelText("附件")).not.toBeInTheDocument());
    showTab("tab:b");
    expect(await screen.findByRole("button", { name: "预览 other.webp" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "移除 other.webp" }));
    showTab("tab:a");
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
    showTab("tab:b");
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
  });

  it("图片准备期间卸载输入框仍更新原标签并恢复发送能力", async () => {
    const ready = deferred();
    const imageValidator = vi.fn(() => ready.promise);
    const { showTab } = renderTabbedComposer({ imageValidator });
    fireEvent.change(screen.getByLabelText("选择图片附件"), {
      target: { files: [imageFile("pending.png")] },
    });
    await waitFor(() => expect(imageValidator).toHaveBeenCalledTimes(1));
    expect(screen.getByLabelText("附件")).toHaveTextContent("正在读取图片");
    showTab("tab:b", false);
    ready.resolve();
    showTab("tab:b");
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
    showTab("tab:a");
    expect(await screen.findByRole("button", { name: "预览 pending.png" })).toBeVisible();
    expect(screen.getByRole("button", { name: "发送" })).toBeEnabled();
  });

  it("系统剪贴板读取期间切换标签后仍将图片加入原标签", async () => {
    const clipboardRead = deferred<readonly {
      readonly name: string;
      readonly size: number;
      readonly file: File;
      readonly error: null;
    }[]>();
    const { showTab } = renderTabbedComposer({ clipboardFilesReader: () => clipboardRead.promise });
    fireEvent.paste(screen.getByRole("textbox", { name: "任务输入" }), {
      clipboardData: { getData: () => "", items: [], types: ["image/png"] },
    });
    expect(screen.getByLabelText("附件")).toHaveTextContent("正在读取图片");
    showTab("tab:b", false);
    showTab("tab:b");
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
    showTab("tab:a");
    expect(screen.getByLabelText("附件")).toHaveTextContent("正在读取图片");
    expect(screen.getByRole("button", { name: "发送" })).toBeDisabled();
    showTab("tab:b");
    const file = imageFile("clipboard.png");
    clipboardRead.resolve([{ name: file.name, size: file.size, file, error: null }]);
    showTab("tab:a");
    expect(await screen.findByRole("button", { name: "预览 clipboard.png" })).toBeVisible();
    expect(screen.getByRole("button", { name: "发送" })).toBeEnabled();
    showTab("tab:b");
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
  });

  it("为没有文件名的剪贴板图片生成稳定名称", async () => {
    renderComposer();
    const unnamed = imageFile("", "image/png");

    fireEvent.paste(screen.getByRole("textbox", { name: "任务输入" }), {
      clipboardData: {
        items: [{ getAsFile: () => unnamed, kind: "file", type: "image/png" }],
      },
    });

    await waitFor(() =>
      expect(screen.getByLabelText("附件")).toHaveTextContent("粘贴图片.png"),
    );
    expect(screen.getByRole("button", { name: "移除 粘贴图片.png" })).toBeVisible();
  });

  it("拖放图片复用附件处理并在移除时释放 Blob URL", async () => {
    const user = userEvent.setup();
    const { blobUrlFactory } = renderComposer();
    const image = imageFile("drop.png");

    fireEvent.drop(screen.getByRole("textbox").closest("div")!, {
      dataTransfer: { files: [image] },
    });

    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("drop.png"));
    await waitFor(() => expect(blobUrlFactory.create).toHaveBeenCalledWith(image));
    await user.click(screen.getByRole("button", { name: "移除 drop.png" }));
    expect(blobUrlFactory.revoke).toHaveBeenCalledWith("blob:attachment-0");
  });

  it("所选模型不支持图片时保留附件并阻止发送", async () => {
    const models: NonNullable<ComponentProps<typeof Composer>["models"]> = [{
      defaultReasoningEffort: "medium",
      description: "仅支持文本",
      displayName: "Text Model",
      hidden: false,
      id: "text-model",
      inputModalities: ["text"],
      isDefault: true,
      model: "text-model",
      supportedReasoningEfforts: [],
    }];
    renderComposer({ models });
    const image = imageFile("screen.png");

    fireEvent.change(screen.getByLabelText("选择图片附件"), { target: { files: [image] } });

    await waitFor(() => expect(screen.getByLabelText("附件")).toHaveTextContent("当前模型不支持图片输入"));
    expect(screen.getByRole("button", { name: "发送" })).toBeDisabled();
    expect(screen.getByLabelText("附件")).toHaveTextContent("screen.png");
  });

  it("保留不支持的附件并阻止发送直到用户移除", async () => {
    const user = userEvent.setup();
    renderComposer();
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });

    fireEvent.drop(screen.getByRole("textbox").closest("div")!, {
      dataTransfer: { files: [file] },
    });

    await waitFor(() => expect(screen.getByText("当前服务器输入仅支持图片附件")).toBeVisible());
    expect(screen.getByRole("button", { name: "发送" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "移除 notes.txt" }));
    expect(screen.queryByLabelText("附件")).not.toBeInTheDocument();
  });

  it("支持切换服务端项目和输入绝对路径且结构化令牌需两次退格删除", async () => {
    const user = userEvent.setup();
    const onCwdChange = vi.fn();
    renderComposer({
      cwd: null,
      onCwdChange,
      projects: projectList("/workspace/recent"),
      onLoadSkills: vi.fn(async () => undefined),
      skills: [{ description: "部署", enabled: true, name: "deploy", path: "/skills/deploy", scope: "repo" }],
    });

    const cwdPicker = screen.getByRole("button", { name: "项目" });
    await user.click(cwdPicker);
    await user.click(screen.getByRole("option", { name: /recent/u }));
    expect(onCwdChange).toHaveBeenCalledWith({ path: "/workspace/recent", name: "recent", projectId: "p0", recencyAt: null });

    await user.click(cwdPicker);
    await user.click(screen.getByRole("button", { name: "输入自定义目录…" }));
    const cwdInput = screen.getByRole("textbox", { name: "服务器工作目录" });
    await user.type(cwdInput, "relative/path");
    await user.click(screen.getByRole("button", { name: "应用" }));
    expect(screen.getByRole("alert")).toHaveTextContent("绝对路径");
    await user.clear(cwdInput);
    await user.type(cwdInput, "/remote/project");
    await user.click(screen.getByRole("button", { name: "应用" }));
    expect(onCwdChange).toHaveBeenCalledWith({ path: "/remote/project" });

    await user.click(cwdPicker);
    expect(screen.getByRole("option", { name: /recent/u })).toBeVisible();
    expect(screen.queryByRole("option", { name: /remote\/project/u })).not.toBeInTheDocument();
    await user.click(cwdPicker);

    const editor = screen.getByRole("textbox", { name: "任务输入" });
    await user.type(editor, "$dep");
    await user.click(screen.getByRole("option", { name: /\$deploy/u }));
    fireEvent.keyDown(editor, { key: "Backspace" });
    expect(
      within(screen.getByLabelText("结构化输入")).getByText("$deploy").parentElement,
    ).toHaveAttribute("data-selected", "true");
    fireEvent.keyDown(editor, { key: "Backspace" });
    expect(screen.queryByLabelText("结构化输入")).not.toBeInTheDocument();
  });
});
