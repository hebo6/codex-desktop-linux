import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";

interface VirtualRow {
  readonly index: number;
  readonly key: string;
  readonly size: number;
  readonly start: number;
}

interface VirtualRowsOptions {
  readonly count: number;
  readonly getSize: (index: number) => number;
  readonly getKey: (index: number) => string;
  readonly pinnedKeys?: ReadonlySet<string>;
  readonly scrollerRef: RefObject<HTMLElement | null>;
  readonly overscan?: number;
  readonly threshold?: number;
}

const EMPTY_KEYS = new Set<string>();

export function useVirtualRows({
  count,
  getSize,
  getKey,
  pinnedKeys = EMPTY_KEYS,
  scrollerRef,
  overscan = 480,
  threshold = 40,
}: VirtualRowsOptions) {
  const virtualized = typeof ResizeObserver !== "undefined" && count > threshold;
  const [viewport, setViewport] = useState({ height: 800, top: 0 });
  const viewportRef = useRef(viewport);

  const updateViewport = useCallback(() => {
    const scroller = scrollerRef.current;
    if (scroller === null) return;
    const height = Math.max(1, scroller.clientHeight);
    const top = scroller.scrollTop;
    // 浏览器在已有行内原生滚动，消耗一半缓冲区后再补充两侧的行
    const current = viewportRef.current;
    if (current.height === height && Math.abs(current.top - top) <= overscan / 2) {
      return;
    }
    viewportRef.current = { height, top };
    setViewport(viewportRef.current);
  }, [overscan, scrollerRef]);

  useLayoutEffect(() => {
    if (!virtualized) return;
    const scroller = scrollerRef.current;
    if (scroller === null) return;
    updateViewport();
    scroller.addEventListener("scroll", updateViewport, { passive: true });
    const observer = new ResizeObserver(updateViewport);
    observer.observe(scroller);
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", updateViewport);
    };
  }, [scrollerRef, updateViewport, virtualized]);

  const layout = useMemo(() => {
    const rows: VirtualRow[] = [];
    let start = 0;
    for (let index = 0; index < count; index += 1) {
      const key = getKey(index);
      const size = getSize(index);
      rows.push({ index, key, size, start });
      start += size;
    }
    return { rows, totalSize: start };
  }, [count, getSize, getKey]);

  const pinnedRows = useMemo(
    () => virtualized && pinnedKeys.size > 0
      ? layout.rows.filter((row) => pinnedKeys.has(row.key))
      : [],
    [layout.rows, pinnedKeys, virtualized],
  );
  const rows = useMemo(() => {
    if (!virtualized) return layout.rows;
    const minimum = Math.max(0, viewport.top - overscan);
    const maximum = viewport.top + viewport.height + overscan;
    const first = firstRowAtOffset(layout.rows, minimum);
    let end = first;
    while (end < layout.rows.length && layout.rows[end]!.start <= maximum) {
      end += 1;
    }
    const visible = layout.rows.slice(first, end);
    if (pinnedRows.length === 0) return visible;
    return [
      ...pinnedRows.filter((row) => row.index < first),
      ...visible,
      ...pinnedRows.filter((row) => row.index >= end),
    ];
  }, [layout.rows, overscan, pinnedRows, viewport, virtualized]);

  const scrollToOffset = useCallback((offset: number) => {
    const scroller = scrollerRef.current;
    if (scroller === null) return;
    scroller.scrollTop = Math.max(0, offset);
    updateViewport();
  }, [scrollerRef, updateViewport]);

  const scrollToBottom = useCallback(() => {
    const scroller = scrollerRef.current;
    if (scroller !== null) {
      scrollToOffset(scroller.scrollHeight - scroller.clientHeight);
    }
  }, [scrollerRef, scrollToOffset]);

  return {
    rows,
    totalSize: layout.totalSize,
    virtualized,
    scrollToBottom,
    scrollToOffset,
  };
}

function firstRowAtOffset(rows: readonly VirtualRow[], offset: number): number {
  let low = 0;
  let high = rows.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const row = rows[middle]!;
    if (row.start + row.size < offset) low = middle + 1;
    else high = middle;
  }
  return low;
}
