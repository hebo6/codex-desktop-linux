import { useEffect, useRef, useState } from "react";

import type {
  GetAccountRateLimitsResponse,
  GetAccountTokenUsageResponse,
} from "../protocol/generated";
import type { AccountTokenUsageDailyBucket } from "../protocol/generated/types/GetAccountTokenUsageResponse";
import {
  collectRemainingLimitWindows,
  rateLimitAttention,
  selectIndicatorLimitWindow,
} from "../app/rateLimits";
import { formatTokenCount } from "./formatTokenCount";
import { isEscapeDismissal } from "./keyboardEvents";
import { ChevronDownIcon } from "./SidebarIcons";
import { closingLayerProps, usePresence } from "./usePresence";
import disclosureMotion from "./DisclosureMotion.module.css";
import overlayMotion from "./OverlayMotion.module.css";
import styles from "./RateLimitIndicator.module.css";

export interface RateLimitIndicatorProps {
  readonly accountEmail?: string | null;
  readonly data: GetAccountRateLimitsResponse | null;
  readonly error: string | null;
  readonly loading: boolean;
  readonly onRefresh: () => Promise<void>;
  readonly refreshing: boolean;
  readonly updatedAt: number | null;
  readonly onConsumeResetCredit?: (creditId?: string | null) => Promise<void>;
  readonly resetting?: boolean;
  readonly tokenUsageData?: GetAccountTokenUsageResponse | null;
  readonly tokenUsageError?: string | null;
  readonly tokenUsageLoading?: boolean;
}

export function RateLimitIndicator({
  accountEmail = null,
  data,
  error,
  loading,
  onRefresh,
  refreshing,
  updatedAt,
  onConsumeResetCredit,
  resetting = false,
  tokenUsageData = null,
  tokenUsageError = null,
  tokenUsageLoading = false,
}: RateLimitIndicatorProps) {
  const [open, setOpen] = useState(false);
  const popoverPresence = usePresence(open);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsMounted, setDetailsMounted] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [pendingReset, setPendingReset] = useState<{
    readonly creditId?: string;
    readonly message: string;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const windows = collectRemainingLimitWindows(data);
  const indicatorWindow = selectIndicatorLimitWindow(windows);
  const percent = indicatorWindow?.remainingPercent ?? null;
  const attention = rateLimitAttention(percent);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !event.altKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.metaKey ||
        event.key.toLowerCase() !== "l" ||
        document.querySelector('[aria-modal="true"]') !== null
      ) {
        return;
      }
      event.preventDefault();
      if (!event.repeat) {
        if (open && rootRef.current?.contains(document.activeElement)) {
          buttonRef.current?.focus();
        }
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [open]);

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
    // 在冒泡到 window 的全局快捷键前消费 Esc，避免关闭浮层后继续触发底层操作
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-keyshortcuts="Alt+L"
        aria-label={percent === null ? "账户剩余限额未知" : `账户剩余限额 ${percent}%`}
        className={styles.trigger}
        data-attention={attention}
        onClick={() => setOpen((current) => !current)}
        ref={buttonRef}
        title={`${percent === null ? "剩余限额未知" : `${indicatorWindow?.name}剩余 ${percent}%`}（Alt+L）`}
        type="button"
      >
        <svg aria-hidden="true" className={styles.ring} viewBox="0 0 42 42">
          <circle className={styles.track} cx="21" cy="21" r="16" />
          <circle
            className={styles.value}
            cx="21"
            cy="21"
            pathLength="100"
            r="16"
            strokeDasharray={percent === null ? undefined : `${percent} ${100 - percent}`}
          />
        </svg>
        <span>{percent === null ? "—" : percent}</span>
      </button>
      {popoverPresence.mounted ? (
        <section
          aria-label={popoverPresence.closing ? undefined : "账户剩余限额详情"}
          className={`${styles.popover} ${overlayMotion.popoverDown}`}
          {...closingLayerProps(popoverPresence.closing)}
          onAnimationEnd={popoverPresence.onAnimationEnd}
          role={popoverPresence.closing ? undefined : "dialog"}
        >
          <header>
            <div><strong>账户剩余限额</strong><small>{accountSummary(accountEmail, data)}</small></div>
            <button disabled={loading || refreshing} onClick={() => void onRefresh()} type="button">{refreshing ? "刷新中" : "刷新"}</button>
          </header>
          {windows.length === 0 ? (
            <p className={styles.empty}>{loading ? "正在读取限额" : error ?? "服务器未提供可展示的限额窗口"}</p>
          ) : (
            <div className={styles.windows}>
              {windows.map((window) => (
                <article data-attention={rateLimitAttention(window.remainingPercent)} key={window.id}>
                  <div className={styles.windowHeading}><strong>{window.name}</strong><span>{window.remainingPercent}% 剩余</span></div>
                  <div
                    aria-label={`${window.name}剩余 ${window.remainingPercent}%`}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={window.remainingPercent}
                    className={styles.progress}
                    role="progressbar"
                  ><span style={{ width: `${window.remainingPercent}%` }} /></div>
                  <small>{formatResetTime(window.resetsAt)}</small>
                </article>
              ))}
            </div>
          )}
          <div className={styles.historyContainer}>
            <button
              aria-expanded={historyOpen}
              className={styles.historyHeader}
              onClick={() => setHistoryOpen((prev) => !prev)}
              type="button"
            >
              <span>Token 历史消耗</span>
              <span className={`${styles.arrow} ${historyOpen ? styles.arrowOpen : ""}`}><ChevronDownIcon size={13} /></span>
            </button>
            <div className={disclosureMotion.size} data-expanded={historyOpen}>
              <div className={disclosureMotion.clip}>
                <div
                  aria-hidden={!historyOpen}
                  className={`${disclosureMotion.content} ${styles.historyDetails}`}
                  inert={!historyOpen}
                >
                  {tokenUsageLoading ? (
                    <div className={styles.historyMessage}>正在读取用量...</div>
                  ) : tokenUsageError ? (
                    <div className={styles.historyMessage}>{tokenUsageError}</div>
                  ) : !tokenUsageData?.dailyUsageBuckets || tokenUsageData.dailyUsageBuckets.length === 0 ? (
                    <div className={styles.historyMessage}>暂无历史用量数据</div>
                  ) : (
                    <TokenUsageChart buckets={tokenUsageData.dailyUsageBuckets} />
                  )}
                </div>
              </div>
            </div>
          </div>
          {data?.rateLimitResetCredits && data.rateLimitResetCredits.availableCount > 0 ? (
            <div className={styles.creditsContainer}>
              <button
                aria-expanded={detailsOpen}
                className={styles.creditsHeader}
                onClick={() => {
                  if (!detailsOpen) setDetailsMounted(true);
                  setDetailsOpen((prev) => !prev);
                }}
                type="button"
              >
                <span>可用限额重置次数 {data.rateLimitResetCredits.availableCount}</span>
                <span className={`${styles.arrow} ${detailsOpen ? styles.arrowOpen : ""}`}><ChevronDownIcon size={13} /></span>
              </button>
              <div className={disclosureMotion.size} data-expanded={detailsOpen}>
                <div className={disclosureMotion.clip}>
                  <div
                    aria-hidden={!detailsOpen}
                    className={`${disclosureMotion.content} ${styles.creditsDetails}`}
                    inert={!detailsOpen}
                  >
                    {detailsMounted ? (
                      <>
                        {pendingReset !== null && onConsumeResetCredit ? (
                          <div className={styles.resetConfirmation} role="alert">
                            <p>{pendingReset.message}</p>
                            <div className={styles.resetConfirmationActions}>
                              <button
                                disabled={resetting}
                                onClick={() => setPendingReset(null)}
                                type="button"
                              >
                                取消
                              </button>
                              <button
                                className={styles.resetConfirmPrimary}
                                disabled={loading || refreshing || resetting}
                                onClick={() => {
                                  const targetId = pendingReset.creditId;
                                  setPendingReset(null);
                                  if (targetId === undefined) {
                                    void onConsumeResetCredit();
                                  } else {
                                    void onConsumeResetCredit(targetId);
                                  }
                                }}
                                type="button"
                              >
                                {resetting ? "重置中" : "确认重置"}
                              </button>
                            </div>
                          </div>
                        ) : null}
                        {data.rateLimitResetCredits.credits === null || data.rateLimitResetCredits.credits === undefined ? (
                          <div className={styles.emptyDetails}>
                            <span>暂无详细凭证信息</span>
                            {onConsumeResetCredit ? (
                              <button
                                disabled={loading || refreshing || resetting}
                                onClick={() => setPendingReset({
                                  message: "确定要消耗一次重置次数来重置账户限额吗？",
                                })}
                                type="button"
                              >
                                {resetting ? "重置中" : "快速重置"}
                              </button>
                            ) : null}
                          </div>
                        ) : data.rateLimitResetCredits.credits.length === 0 ? (
                          <div className={styles.emptyDetails}>暂无可用重置凭证</div>
                        ) : (
                          <div className={styles.creditList}>
                            {data.rateLimitResetCredits.credits.map((credit) => (
                              <div className={styles.creditItem} key={credit.id}>
                                <div className={styles.creditInfo}>
                                  <strong>{credit.title || "限额重置凭证"}</strong>
                                  {credit.description ? <small>{credit.description}</small> : null}
                                  <span className={styles.expiry}>
                                    {credit.expiresAt ? `${new Date(credit.expiresAt * 1000).toLocaleString()} 过期` : "永久有效"}
                                  </span>
                                </div>
                                {onConsumeResetCredit && credit.status === "available" ? (
                                  <button
                                    disabled={loading || refreshing || resetting}
                                    onClick={() => setPendingReset({
                                      creditId: credit.id,
                                      message: `确定要使用凭证“${credit.title || "限额重置凭证"}”重置限额吗？`,
                                    })}
                                    type="button"
                                  >
                                    {resetting ? "重置中" : "使用"}
                                  </button>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
          {error === null || windows.length === 0 ? null : <p className={styles.stale} role="status">{error}，当前保留上次成功数据</p>}
          {updatedAt === null ? null : (
            <RateLimitUpdatedAt active={open} updatedAt={updatedAt} />
          )}
        </section>
      ) : null}
    </div>
  );
}

function RateLimitUpdatedAt({
  active,
  updatedAt,
}: {
  readonly active: boolean;
  readonly updatedAt: number;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [active, updatedAt]);

  const updated = new Date(updatedAt);
  return (
    <footer>
      更新于 <time dateTime={updated.toISOString()} title={updated.toLocaleString()}>
        {formatUpdatedAt(updatedAt, nowMs)}
      </time>
    </footer>
  );
}

function formatUpdatedAt(updatedAt: number, nowMs: number): string {
  const seconds = Math.max(0, Math.floor((nowMs - updatedAt) / 1_000));
  if (seconds === 0) return "刚刚";
  if (seconds < 60) return `${seconds}秒前`;
  if (seconds < 3_600) return `${Math.floor(seconds / 60)}分钟前`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3_600)}小时前`;
  return `${Math.floor(seconds / 86_400)}天前`;
}

function accountSummary(
  accountEmail: string | null,
  data: GetAccountRateLimitsResponse | null,
): string {
  const parts = accountEmail === null ? [] : [accountEmail];
  if (data === null) return [...parts, "等待服务器数据"].join(" · ");
  const snapshots = Object.values(data.rateLimitsByLimitId ?? {});
  const snapshot = snapshots[0] ?? data.rateLimits;
  if (snapshot.planType) parts.push(`套餐 ${planName(snapshot.planType)}`);
  if (snapshot.credits?.unlimited) parts.push("点数不限量");
  else if (snapshot.credits?.balance) parts.push(`点数 ${snapshot.credits.balance}`);
  return parts.join(" · ") || "服务器账户";
}

function planName(plan: string): string {
  return plan === "self_serve_business_usage_based" ? "Business 用量计费"
    : plan === "enterprise_cbp_usage_based" ? "Enterprise 用量计费"
      : plan === "unknown" ? "未知" : plan;
}

function formatResetTime(timestamp: number | null): string {
  if (timestamp === null) return "重置时间未知";
  const reset = new Date(timestamp * 1000);
  const seconds = Math.round((reset.getTime() - Date.now()) / 1000);
  const [value, unit] = relativeUnit(seconds);
  const relative = new Intl.RelativeTimeFormat("zh-CN", { numeric: "auto" }).format(value, unit);
  return `${relative}重置 · ${reset.toLocaleString()}`;
}

function relativeUnit(seconds: number): [number, Intl.RelativeTimeFormatUnit] {
  const absolute = Math.abs(seconds);
  if (absolute < 60) return [seconds, "second"];
  if (absolute < 3600) return [Math.round(seconds / 60), "minute"];
  if (absolute < 86_400) return [Math.round(seconds / 3600), "hour"];
  return [Math.round(seconds / 86_400), "day"];
}

interface TokenUsageChartProps {
  readonly buckets: readonly AccountTokenUsageDailyBucket[];
}

const DISPLAYED_USAGE_DAY_COUNT = 14;

function TokenUsageChart({ buckets }: TokenUsageChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const displayBuckets = recentDailyUsageBuckets(buckets);

  const maxTokens = Math.max(...displayBuckets.map((b) => b.tokens), 0) || 1;

  const chartHeight = 85;
  const paddingBottom = 20;
  const paddingTop = 15;
  const plotHeight = chartHeight - paddingTop - paddingBottom;

  // 自适应 X 坐标计算
  const totalWidth = 320;
  const barCount = displayBuckets.length;
  const gap = 6;
  const barWidth = barCount > 0 ? (totalWidth - (barCount - 1) * gap) / barCount : 0;

  const activeBucket = hoveredIndex !== null ? displayBuckets[hoveredIndex] : null;

  return (
    <div className={styles.chartWrapper}>
      <div className={styles.chartHeader}>
        {activeBucket ? (
          <>
            <span className={styles.chartHeaderDate}>{formatChartDate(activeBucket.startDate)}</span>
            <span className={styles.chartHeaderValue}>{formatTokenCount(activeBucket.tokens)} tokens</span>
          </>
        ) : (
          <span className={styles.chartHeaderTip}>悬停于柱状图查看每日消耗</span>
        )}
      </div>
      <svg className={styles.chartSvg} height={chartHeight} viewBox={`0 0 ${totalWidth} ${chartHeight}`} width="100%">
        {displayBuckets.map((bucket, index) => {
          const h = (bucket.tokens / maxTokens) * plotHeight;
          const x = index * (barWidth + gap);
          const y = chartHeight - paddingBottom - h;

          return (
            <g
              key={bucket.startDate}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {/* 柱体背后的透明交互感应区，方便用户鼠标悬浮触碰 */}
              <rect
                fill="transparent"
                height={plotHeight + paddingTop}
                width={barWidth + gap}
                x={x - gap / 2}
                y={paddingTop}
                style={{ cursor: "pointer" }}
              />
              {/* 实际的柱子 */}
              <rect
                className={`${styles.chartBar} ${hoveredIndex === index ? styles.chartBarActive : ""}`}
                height={h === 0 ? 0 : Math.max(h, 2)}
                rx="1.5"
                width={barWidth}
                x={x}
                y={y}
              />
              {/* 日期文本 */}
              {index % (barCount > 8 ? 2 : 1) === 0 ? (
                <text
                  className={styles.chartLabel}
                  dominantBaseline="hanging"
                  textAnchor="middle"
                  x={x + barWidth / 2}
                  y={chartHeight - paddingBottom + 4}
                >
                  {formatShortDate(bucket.startDate)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function recentDailyUsageBuckets(
  buckets: readonly AccountTokenUsageDailyBucket[],
  today = new Date(),
): AccountTokenUsageDailyBucket[] {
  const tokensByDate = new Map(buckets.map((bucket) => [bucket.startDate, bucket.tokens]));
  const latestDate = new Date(Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ));

  return Array.from({ length: DISPLAYED_USAGE_DAY_COUNT }, (_, index) => {
    const date = new Date(latestDate);
    date.setUTCDate(
      latestDate.getUTCDate() - (DISPLAYED_USAGE_DAY_COUNT - index - 1),
    );
    const startDate = formatDateKey(date);
    return {
      startDate,
      tokens: tokensByDate.get(startDate) ?? 0,
    };
  });
}

function formatDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatChartDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("zh-CN", { month: "short", day: "numeric" });
  } catch {
    return dateStr;
  }
}

function formatShortDate(dateStr: string): string {
  try {
    const parts = dateStr.split("-");
    if (parts.length >= 3) {
      return `${parts[1]}-${parts[2]}`;
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}
