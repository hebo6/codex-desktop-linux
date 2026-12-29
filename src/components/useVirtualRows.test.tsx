import { act, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useVirtualRows } from "./useVirtualRows";

describe("useVirtualRows", () => {
  let resize: () => void;

  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: () => void) {
        resize = callback;
      }
      disconnect() {}
      observe() {}
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("缓冲区内原生滚动不触发渲染，跨窗口、调整视口和跳到底部时及时补行", () => {
    const scroller = document.createElement("div");
    let height = 400;
    Object.defineProperties(scroller, {
      clientHeight: { get: () => height },
      scrollHeight: { value: 40_000 },
    });
    const options = {
      count: 1_000,
      getSize: () => 40,
      getKey: (index: number) => `row-${index}`,
      scrollerRef: { current: scroller },
      overscan: 200,
    };
    const render = vi.fn(() => useVirtualRows(options));
    const { result } = renderHook(render);

    expect(result.current.virtualized).toBe(true);
    expect(result.current.rows.at(-1)?.index).toBe(15);
    expect(result.current.totalSize).toBe(40_000);
    render.mockClear();
    for (let top = 1; top <= 100; top += 1) {
      scroller.scrollTop = top;
      fireEvent.scroll(scroller);
    }
    expect(render).not.toHaveBeenCalled();

    scroller.scrollTop = 120;
    fireEvent.scroll(scroller);
    expect(result.current.rows.at(-1)?.index).toBe(18);
    height = 600;
    act(resize);
    expect(result.current.rows.at(-1)?.index).toBe(23);
    act(result.current.scrollToBottom);
    expect(scroller.scrollTop).toBe(39_400);
    expect(result.current.rows.at(0)?.index).toBe(979);
    expect(result.current.rows.at(-1)?.index).toBe(999);
  });

  it("混合行高与收起行按边界定位，窗口外固定行有序且滚动时不重扫全表", () => {
    const scroller = document.createElement("div");
    Object.defineProperty(scroller, "clientHeight", { value: 56 });
    const pinnedKeys = new Set(["row-999", "row-403", "row-3", "row-400"]);
    const hasKey = vi.spyOn(pinnedKeys, "has");
    const options = {
      count: 1_000,
      getSize: (index: number) => [32, 56, 0, 56][index % 4]!,
      getKey: (index: number) => `row-${index}`,
      scrollerRef: { current: scroller },
      pinnedKeys,
      overscan: 0,
    };
    const { result } = renderHook(() => useVirtualRows(options));

    hasKey.mockClear();
    act(() => result.current.scrollToOffset(14_488));
    expect(result.current.rows.map((row) => row.index)).toEqual([
      3, 400, 401, 402, 403, 404, 999,
    ]);
    expect(hasKey).not.toHaveBeenCalled();
    act(() => result.current.scrollToOffset(0));
    expect(result.current.rows.map((row) => row.index)).toEqual([
      0, 1, 3, 400, 403, 999,
    ]);
  });
});
