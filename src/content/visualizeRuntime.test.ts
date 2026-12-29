import { afterEach, describe, expect, it, vi } from "vitest";

import template from "./visualize.html?raw";

type Preview = Window & typeof globalThis & {
  openai: {
    widgetState: unknown;
    setWidgetState(state: unknown): Promise<void>;
  };
};

async function mount(fragment: string, initial: unknown = null) {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  const preview = frame.contentWindow as Preview;
  const send = vi.spyOn(preview.parent, "postMessage").mockImplementation(() => {});
  let measure: () => void;
  Object.assign(preview, {
    TextEncoder,
    ResizeObserver: class {
      constructor(callback: () => void) { measure = callback; }
      observe() { measure(); }
    },
  });
  const doc = preview.document;
  doc.open();
  const ready = new Promise<void>((resolve) => {
    doc.addEventListener("DOMContentLoaded", () => resolve(), { once: true });
  });
  doc.write(template
    .replace('id="visualize-state">null', () => 'id="visualize-state">' + JSON.stringify(initial))
    .replace("<!--VISUALIZE_FRAGMENT-->", () => fragment));
  doc.close();
  await ready;
  return { doc, preview, send };
}

afterEach(() => document.body.replaceChildren());

describe("可视化运行环境", () => {
  it("切换方案时保留交互节点，恢复选中的方案和片段状态", async () => {
    const widgetState = { modelContent: { model: 1 }, privateContent: null };
    const { doc, preview, send } = await mount(`
      <div class="viz-carousel">
        <section data-variant="同屏选择"></section>
        <section data-variant="分开快选" hidden><input></section>
      </div>
    `, { widgetState, variants: [1] });
    const pages = doc.querySelectorAll("section");
    const input = doc.querySelector("input")!;
    expect(pages[1]?.hidden).toBe(false);
    expect(preview.openai.widgetState).toEqual(widgetState);
    input.value = "已选择";
    doc.querySelector<HTMLButtonElement>('[aria-label="上一个方案"]')!.click();
    expect(pages[1]?.hidden).toBe(true);
    expect(send).toHaveBeenLastCalledWith({
      type: "visualize:state", state: { widgetState, variants: [0] },
    }, "*");
    doc.querySelector<HTMLButtonElement>('[aria-label="下一个方案"]')!.click();
    expect(pages[1]?.hidden).toBe(false);
    expect(doc.querySelector("input")?.value).toBe("已选择");
  });

  it("上报内容高度，仅接受宿主主题，并限制交互快照字节数", async () => {
    const { doc, preview, send } = await mount("<p>图表</p>");
    expect(send).toHaveBeenCalledWith({ type: "visualize:resize", height: 1 }, "*");
    const data = { type: "visualize:theme", theme: "dark" };
    preview.dispatchEvent(new preview.MessageEvent("message", { data }));
    expect(doc.documentElement.dataset.theme).toBe("light");
    preview.dispatchEvent(new preview.MessageEvent("message", { data, source: preview.parent }));
    expect(doc.documentElement.dataset.theme).toBe("dark");
    await preview.openai.setWidgetState({ modelContent: 1 });
    await expect(preview.openai.setWidgetState({ modelContent: "大".repeat(6000) })).rejects.toThrow();
    expect(preview.openai.widgetState).toEqual({ modelContent: 1, privateContent: null });
  });

  it("等待异步图表挂载后再报告就绪", async () => {
    const { doc, send } = await mount("<div data-visualize-await-ready></div>");
    expect(send).not.toHaveBeenCalled();
    doc.querySelector("div")!.textContent = "已挂载";
    await Promise.resolve();
    expect(send).toHaveBeenCalledWith({ type: "visualize:resize", height: 1 }, "*");
  });
});
