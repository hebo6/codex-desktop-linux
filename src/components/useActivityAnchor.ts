import { useCallback, useLayoutEffect, useRef } from "react";

interface ActivityAnchor {
  readonly scroller: HTMLElement;
  readonly duration: number;
  readonly header: HTMLElement;
  readonly opening: boolean;
  readonly offset: number;
  readonly height: number;
  readonly preview: number;
}

// 过程块按步骤行计，详情按正文行计，留出面板内边距
const STEP_PREVIEW = 4 * 32 + 12;
const DETAIL_PREVIEW = 4 * 20 + 12;

function compensate(anchor: ActivityAnchor, reveal: number) {
  const { header, scroller, offset } = anchor;
  const top = header.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  const delta = top - offset + reveal;
  if (Math.abs(delta) >= 0.5) scroller.scrollTop += delta;
}

export function useActivityAnchor(viewportHeight: (scroller: HTMLElement) => number) {
  const pending = useRef<ActivityAnchor | null>(null);
  const frame = useRef<number | null>(null);

  const cancel = useCallback(() => {
    pending.current = null;
    if (frame.current !== null) {
      window.cancelAnimationFrame(frame.current);
      frame.current = null;
    }
  }, []);
  useLayoutEffect(() => cancel, [cancel]);

  const capture = useCallback((
    scroller: HTMLElement,
    header: HTMLElement,
    opening: boolean,
    duration: number,
  ) => {
    const rect = header.getBoundingClientRect();
    const viewport = scroller.getBoundingClientRect();
    if (rect.height === 0 || rect.bottom <= viewport.top || rect.top >= viewport.bottom) return;
    pending.current = {
      scroller,
      duration,
      header,
      opening,
      offset: rect.top - viewport.top,
      height: rect.height,
      preview: header.hasAttribute("data-activity-group-header") ||
        header.hasAttribute("data-work-group-header")
        ? STEP_PREVIEW
        : DETAIL_PREVIEW,
    };
  }, []);

  // 延迟加载只记录点击位置，尺寸开始变化时才逐帧跟踪；批量切换只认实际触发的标题
  const animate = useCallback((element: HTMLElement, expanded: boolean) => {
    const anchor = pending.current;
    if (!anchor || anchor.header.parentElement !== element) return;
    if (anchor.opening !== expanded) {
      // 历史详情可能在标题上方插入进度说明，先消除重排，再等待尺寸动画开始
      compensate(anchor, 0);
      return;
    }
    pending.current = null;
    const { scroller, duration } = anchor;
    const inset = getComputedStyle(scroller).getPropertyValue("--activity-preview-inset");
    const readableHeight = viewportHeight(scroller) - (Number.parseFloat(inset) || 0);
    const start = performance.now();
    const update = (now: number) => {
      frame.current = null;
      if (!anchor.header.isConnected) return;
      const progress = duration === 0 ? 1 : Math.min(1, Math.max(0, now - start) / duration);
      const growth = expanded ? element.getBoundingClientRect().height - anchor.height : 0;
      // 大段输出第一帧就可能增长数百像素，预览位移独立缓动，不能把整段滚入视口
      const overflow = anchor.offset + anchor.height + Math.min(anchor.preview, growth) - readableHeight;
      const reveal = expanded ? Math.min(anchor.offset, Math.max(0, overflow)) : 0;
      compensate(anchor, reveal * (1 - (1 - progress) ** 3));
      if (progress < 1) frame.current = window.requestAnimationFrame(update);
    };
    update(start);
  }, [viewportHeight]);

  return { capture, animate, cancel };
}
