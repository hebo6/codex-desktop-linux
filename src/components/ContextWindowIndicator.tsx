import { useEffect, useRef, useState } from "react";

import { rateLimitAttention } from "../app/rateLimits";
import { useServerEvents } from "../app/useServerEvents";
import type { ServerEventStore } from "../appServer/serverEventState";
import { formatTokenCount } from "./formatTokenCount";
import { isEscapeDismissal } from "./keyboardEvents";
import { closingLayerProps, usePresence } from "./usePresence";
import overlayMotion from "./OverlayMotion.module.css";
import styles from "./ContextWindowIndicator.module.css";

export interface ContextWindowIndicatorProps {
  readonly store: ServerEventStore | null;
  readonly threadId: string | null;
  readonly onCompact?: () => Promise<boolean>;
  readonly compactDisabled?: boolean;
}

export function ContextWindowIndicator({
  store,
  threadId,
  onCompact,
  compactDisabled = false,
}: ContextWindowIndicatorProps) {
  const snapshot = useServerEvents(store);
  const [open, setOpen] = useState(false);
  const popoverPresence = usePresence(open);
  const [compacting, setCompacting] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpen(false);
    setCompacting(false);
  }, [threadId]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (
        !isEscapeDismissal(event) ||
        document.querySelector('[aria-modal="true"]') !== null
      ) {
        return;
      }
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  if (threadId === null) return null;
  const entry = snapshot?.tokenUsageByThread[threadId];
  if (entry === undefined) return null;

  const { tokenUsage: usage, stale } = entry;
  const contextWindow = usage.modelContextWindow != null && usage.modelContextWindow > 0
    ? usage.modelContextWindow
    : null;
  const remaining = contextWindow === null
    ? null
    : Math.min(contextWindow, Math.max(0, contextWindow - usage.last.totalTokens));
  const percent = contextWindow === null || remaining === null
    ? null
    : Math.round((remaining / contextWindow) * 100);
  const attention = stale ? "unknown" : rateLimitAttention(percent);
  const meterAttention = rateLimitAttention(percent);

  const label = buildIndicatorLabel(usage.last.totalTokens, contextWindow, remaining, percent, stale);

  const handleCompact = async () => {
    if (onCompact === undefined || compactDisabled || compacting) return;
    setCompacting(true);
    try {
      const ok = await onCompact();
      if (ok) {
        setOpen(false);
      }
    } finally {
      setCompacting(false);
    }
  };

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        className={styles.trigger}
        data-attention={attention}
        onClick={() => setOpen((current) => !current)}
        ref={buttonRef}
        title={label}
        type="button"
      >
        <svg aria-hidden="true" className={styles.ring} viewBox="0 0 20 20">
          <circle className={styles.track} cx="10" cy="10" r="7.5" />
          <circle
            className={styles.value}
            cx="10"
            cy="10"
            pathLength="100"
            r="7.5"
            strokeDasharray={attention === "unknown" || percent === null ? undefined : `${percent} ${100 - percent}`}
          />
        </svg>
      </button>
      {popoverPresence.mounted ? (
        <section
          aria-label={popoverPresence.closing ? undefined : "当前上下文详情"}
          className={`${styles.popover} ${overlayMotion.popoverUp}`}
          {...closingLayerProps(popoverPresence.closing)}
          onAnimationEnd={popoverPresence.onAnimationEnd}
          role={popoverPresence.closing ? undefined : "dialog"}
        >
          <header>
            <strong>当前上下文</strong>
            {onCompact === undefined ? null : (
              <button
                disabled={compactDisabled || compacting}
                onClick={() => void handleCompact()}
                type="button"
              >
                {compacting ? "压缩中" : "压缩上下文"}
              </button>
            )}
          </header>
          {stale ? <p className={styles.stale}>连接已断开，显示最后收到的用量</p> : null}
          {contextWindow !== null && remaining !== null && percent !== null ? (
            <div className={styles.remaining} data-attention={meterAttention}>
              <div className={styles.remainingHeading}>
                <span>剩余 {formatTokenCount(remaining)} / {formatTokenCount(contextWindow)} Token</span>
                <strong>{percent}%</strong>
              </div>
              <div
                aria-label="上下文剩余"
                aria-valuemax={contextWindow}
                aria-valuemin={0}
                aria-valuenow={remaining}
                className={styles.progress}
                role="meter"
              >
                <span style={{ width: `${percent}%` }} />
              </div>
            </div>
          ) : (
            <p className={styles.muted}>服务器未提供上下文窗口大小</p>
          )}
          <dl className={styles.metrics}>
            <Metric label="最近一次输入" value={usage.last.inputTokens} />
            <Metric label="最近一次输出" value={usage.last.outputTokens} />
            <Metric label="缓存输入" value={usage.last.cachedInputTokens} />
            <Metric label="推理输出" value={usage.last.reasoningOutputTokens} />
            <Metric label="累计 Token" value={usage.total.totalTokens} />
          </dl>
        </section>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { readonly label: string; readonly value: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{formatTokenCount(value)}</dd>
    </div>
  );
}

function buildIndicatorLabel(
  lastTotalTokens: number,
  contextWindow: number | null,
  remaining: number | null,
  percent: number | null,
  stale: boolean,
): string {
  if (contextWindow !== null && remaining !== null && percent !== null) {
    return stale
      ? `上下文待同步（上次剩余 ${percent}%）`
      : `上下文剩余 ${percent}%（${formatTokenCount(remaining)} / ${formatTokenCount(contextWindow)} Token）`;
  }
  return stale
    ? `上下文待同步（上次已用 ${formatTokenCount(lastTotalTokens)} Token）`
    : `当前上下文已用 ${formatTokenCount(lastTotalTokens)} Token`;
}
