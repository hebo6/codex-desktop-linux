import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type TransitionEvent,
} from "react";

export const DEFAULT_EXIT_DURATION_MS = 120;
export const DISCLOSURE_EXIT_DURATION_MS = 310;

export interface PresenceState {
  readonly mounted: boolean;
  readonly closing: boolean;
  readonly onAnimationEnd: (event: AnimationEvent<HTMLElement>) => void;
  readonly onTransitionEnd: (event: TransitionEvent<HTMLElement>) => void;
}

export interface PresenceValueState<T> extends PresenceState {
  readonly value: T | null;
}

export interface ClosingLayerAttributes {
  readonly "aria-hidden"?: true;
  readonly "data-closing"?: "true";
  readonly inert?: boolean;
}

/**
 * 退场视觉层共享无障碍与交互解除属性：关闭瞬间即退出辅助技术语义与指针/焦点交互。
 */
export function closingLayerProps(closing: boolean): ClosingLayerAttributes {
  return closing
    ? { "aria-hidden": true, "data-closing": "true", inert: true }
    : {};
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

  const onTransitionEnd = useCallback(
    (event: TransitionEvent<HTMLElement>) => {
      if (
        !open &&
        event.target === event.currentTarget &&
        event.propertyName === "grid-template-rows"
      ) {
        setPresent(false);
      }
    },
    [open],
  );

  return {
    mounted: open || present,
    closing: !open && present,
    onAnimationEnd,
    onTransitionEnd,
  };
}

/**
 * 带数据快照的卸载过渡原语：值变为 null 时保留最后一份非空快照，直至退出动画完成再卸载。
 */
export function usePresenceValue<T>(
  value: T | null,
  exitDurationMs = DEFAULT_EXIT_DURATION_MS,
): PresenceValueState<T> {
  const open = value !== null;
  const presence = usePresence(open, exitDurationMs);
  const snapshotRef = useRef<T | null>(value);

  useLayoutEffect(() => {
    if (value !== null) {
      snapshotRef.current = value;
    } else if (!presence.mounted) {
      snapshotRef.current = null;
    }
  }, [presence.mounted, value]);

  return {
    ...presence,
    value: value ?? (presence.mounted ? snapshotRef.current : null),
  };
}
