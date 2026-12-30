import {
  useCallback,
  useEffect,
  useState,
  type AnimationEvent,
} from "react";

export const DEFAULT_EXIT_DURATION_MS = 120;

export interface PresenceState {
  readonly mounted: boolean;
  readonly closing: boolean;
  readonly onAnimationEnd: (event: AnimationEvent<HTMLElement>) => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * 轻量卸载过渡原语：延迟卸载以支持退出动画，支持中断反向、动画结束提前收尾及减少动画时立即卸载。
 */
export function usePresence(
  open: boolean,
  exitDurationMs = DEFAULT_EXIT_DURATION_MS,
): PresenceState {
  const [present, setPresent] = useState(open);

  if (open && !present) {
    setPresent(true);
  } else if (
    !open &&
    present &&
    (exitDurationMs <= 0 || prefersReducedMotion())
  ) {
    setPresent(false);
  }

  useEffect(() => {
    if (open || !present) {
      return;
    }
    if (exitDurationMs <= 0 || prefersReducedMotion()) {
      setPresent(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setPresent(false);
    }, exitDurationMs);
    return () => window.clearTimeout(timer);
  }, [exitDurationMs, open, present]);

  const onAnimationEnd = useCallback(
    (event: AnimationEvent<HTMLElement>) => {
      if (!open && event.target === event.currentTarget) {
        setPresent(false);
      }
    },
    [open],
  );

  return {
    mounted: open || present,
    closing: !open && present,
    onAnimationEnd,
  };
}
