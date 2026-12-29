import { isTauri } from "@tauri-apps/api/core";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FileClient } from "../appServer";
import { loadVisualization, VISUALIZATION_PREFIX } from "../content/visualization";
import type { RequestHandle } from "../protocol/rpc";
import { MarkdownFileContext } from "./MarkdownFileContext";
import { markdownToPlainText, SafeMarkdown } from "./SafeMarkdown";

const cwd = "/project";
const path = cwd + "/.cache/visualize/model-picker.html";
const marker = (title: string) => VISUALIZATION_PREFIX + JSON.stringify({ path, title, mode: "wide" }) + "\uE201";
const fragment = '<div id="mock">$&</div><script>document.title = "ok"</script>';

function handle<T>(result: Promise<T>): RequestHandle<T> {
  return { epoch: 1, id: 1, stage: "pending", result };
}

function files(options: { symlink?: string; size?: number; data?: string } = {}): FileClient {
  return {
    getMetadata: vi.fn((entry) => handle(Promise.resolve({
      isSymlink: entry === options.symlink,
      isDirectory: !entry.endsWith(".html"), isFile: entry.endsWith(".html"),
      sizeBytes: options.size ?? null, createdAtMs: 0, modifiedAtMs: 0,
    }))),
    readFile: vi.fn(() => handle(Promise.resolve({ dataBase64: options.data ?? btoa(fragment) }))),
  };
}

function answer(client: FileClient, source: string, streaming = false) {
  return <MarkdownFileContext value={{ client, cwd }}>
    <SafeMarkdown allowVisualizations source={source} streaming={streaming} />
  </MarkdownFileContext>;
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", vi.fn(() => ({
    matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.mocked(isTauri).mockReturnValue(false);
  delete document.documentElement.dataset.theme;
});

describe("可视化引用", () => {
  it("AI 回答的摘要和纯文本用标题代替标记，保留代码示例和用户消息", () => {
    const reference = marker("模型选择");
    const source = ["**正文**", reference, "后文", "", "~~~text", reference, "~~~"].join("\n");
    expect(markdownToPlainText(source, { answer: true })).toBe("正文\n模型选择\n后文\n" + reference);
    expect(markdownToPlainText("正文  \n" + reference + "  \n后文", { answer: true }))
      .toBe("正文\n模型选择\n后文");
    expect(markdownToPlainText(reference)).toBe(reference);
  });

  it("保留周围段落与 Markdown，整行消费标题里的格式、链接和图片", async () => {
    const client = files();
    const title = "a *abc* **def** [b](c) ![pic](/project/pic.png)";
    const source = ["**正文**", marker(title), marker("第二个"), "[后文](readme.md)"].join("\r\n");
    const { container } = render(answer(client, source));
    const frame = await screen.findByTitle(title);
    expect(frame).toHaveAttribute("sandbox", "allow-scripts");
    expect(frame).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(frame).toHaveAttribute("srcdoc", expect.stringContaining("MessageChannel"));
    expect(frame.getAttribute("srcdoc")).not.toContain(fragment);
    expect(await screen.findByTitle("第二个")).toBeInTheDocument();
    expect(screen.getByText("正文").tagName).toBe("STRONG");
    expect(screen.getByText("后文")).toBeVisible();
    expect(container.textContent).not.toMatch(/visualize|abc|def|pic|\uE201/u);
    expect(client.getMetadata).not.toHaveBeenCalledWith("/project/pic.png");
    expect(client.readFile).toHaveBeenCalledTimes(2);
  });

  it("流式只隐藏末尾未闭合的引用，闭合后仅加载一次", async () => {
    const client = files();
    const source = marker("模型");
    const partial = "正文\n" + source.slice(0, -1);
    const { container, rerender } = render(answer(client, partial, true));
    expect(container.textContent).toBe("正文");
    expect(client.readFile).not.toHaveBeenCalled();
    rerender(answer(client, partial));
    expect(container.textContent).toBe(partial);
    rerender(answer(client, "正文\n" + source, true));
    const frame = await screen.findByTitle("模型");
    rerender(answer(client, "正文\n" + source + "\n后续正文"));
    expect(screen.getByTitle("模型")).toBe(frame);
    expect(client.readFile).toHaveBeenCalledTimes(1);
  });

  it("示例、列表、引用、畸形 JSON、不独占行的标记均为普通 Markdown", () => {
    const client = files();
    const line = marker("模型");
    const backtick = String.fromCharCode(96);
    const fence = backtick.repeat(3);
    const text = [
      "> " + line, "- " + line, "    " + line, backtick + line + backtick,
      fence + "text\n" + line + "\n" + fence, "说明 " + line, line + " 后文",
      VISUALIZATION_PREFIX + "invalid\uE201",
    ].join("\n\n");
    const { container, rerender } = render(answer(client, text));
    expect(container.textContent?.match(/\uE200visualize/gu)).toHaveLength(8);
    expect(client.getMetadata).not.toHaveBeenCalled();
    rerender(<SafeMarkdown source={line} />);
    expect(container.textContent).toBe(line);
  });

  it("只向匹配的独立沙箱初始化一次，限制高度并同步主题，全屏保留 iframe", async () => {
    vi.mocked(isTauri).mockReturnValue(true);
    const client = files();
    render(answer(client, marker("切换")));
    const frame = await screen.findByTitle("切换") as HTMLIFrameElement;
    expect(frame).toHaveAttribute("src", "visualize://localhost/");
    expect(frame).not.toHaveAttribute("srcdoc");
    const port = { postMessage: vi.fn(), close: vi.fn() };
    const send = (data: object, source: Window | null = frame.contentWindow, origin = "null") => {
      const event = new MessageEvent("message", { data, source, origin });
      Object.defineProperty(event, "ports", { value: [port] });
      fireEvent(window, event);
    };
    const init = { type: "visualize:init" };
    send(init, window);
    send(init, frame.contentWindow, "https://example.com");
    expect(port.postMessage).not.toHaveBeenCalled();
    send(init);
    send(init);
    expect(port.postMessage).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(fragment));
    expect(port.close).toHaveBeenCalledOnce();
    send({ type: "visualize:resize", height: 408.3 });
    send({ type: "visualize:resize", height: Infinity });
    expect(frame.style.height).toBe("409px");
    const theme = vi.spyOn(frame.contentWindow!, "postMessage");
    document.documentElement.dataset.theme = "dark";
    await waitFor(() => expect(theme).toHaveBeenCalledWith({ type: "visualize:theme", theme: "dark" }, "*"));
    const dialog = frame.closest("dialog")!;
    dialog.showModal = vi.fn();
    dialog.close = vi.fn();
    dialog.show = vi.fn();
    fireEvent.click(screen.getByRole("button", { name: "全屏查看" }));
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByTitle("切换")).toBe(frame);
    send({ type: "visualize:escape" });
    expect(dialog.show).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "全屏查看" })).toHaveFocus();
    expect(client.readFile).toHaveBeenCalledTimes(1);
    send({ type: "visualize:error" });
    expect(screen.getByRole("alert")).toHaveTextContent("预览脚本或资源加载失败");
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(await screen.findByTitle("切换")).not.toBe(frame);
  });

  it("切换服务器忽略迟到文件，失败后可重试", async () => {
    const first = files();
    const second = files();
    let resolve!: (data: { dataBase64: string }) => void;
    vi.mocked(first.readFile).mockImplementation(() => handle(new Promise((done) => { resolve = done; })));
    vi.mocked(second.readFile).mockImplementationOnce(() => handle(Promise.reject(new Error("文件不存在"))));
    const { rerender } = render(answer(first, marker("模型")));
    await waitFor(() => expect(first.readFile).toHaveBeenCalledOnce());
    rerender(answer(second, marker("模型")));
    expect(await screen.findByRole("alert")).toHaveTextContent("文件不存在");
    await act(async () => { resolve({ dataBase64: btoa(fragment) }); });
    expect(screen.queryByTitle("模型")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(await screen.findByTitle("模型")).toBeInTheDocument();
  });
});

describe("可视化文件", () => {
  it("逐级检查工作目录内的文件，保留 Windows 盘符语义", async () => {
    const client = files();
    await loadVisualization("C:\\workspace\\demo\\foo.html", client, "C:\\workspace");
    expect(client.getMetadata).toHaveBeenNthCalledWith(1, "C:\\workspace\\demo");
    expect(client.getMetadata).toHaveBeenNthCalledWith(2, "C:\\workspace\\demo\\foo.html");
    expect(client.readFile).toHaveBeenCalledWith("C:\\workspace\\demo\\foo.html");
    for (const entry of ["C:/workspace/foo./demo.html", "C:/workspace/.. /demo.html", "C:/workspace/a:b.html"]) {
      await expect(loadVisualization(entry, client, "C:\\workspace")).rejects.toThrow("工作目录");
    }
  });

  it("拒绝跨目录、路径穿越、异常字符、符号链接和超大文件", async () => {
    const client = files();
    for (const entry of [
      "../view.html", "/project-other/view.html", "/project/../view.html", "/project/.cache//view.html",
      "/project/never.txt", "/project/evil\n.html", "/project/evil\\..\\bad.html", "https://host/view.html",
    ]) {
      await expect(loadVisualization(entry, client, cwd)).rejects.toThrow("工作目录");
    }
    expect(client.getMetadata).not.toHaveBeenCalled();
    for (const options of [{ symlink: path }, { symlink: "/project/.cache" }, { size: 1_000_001 }]) {
      const restricted = files(options);
      await expect(loadVisualization(path, restricted, cwd)).rejects.toThrow();
      expect(restricted.readFile).not.toHaveBeenCalled();
    }
    await expect(loadVisualization(path, files({ data: "A".repeat(1_333_336) }), cwd)).rejects.toThrow("1 MB");
    await expect(loadVisualization(path, files({ data: "AA==" }), cwd)).rejects.toThrow("编码无效");
  });
});
