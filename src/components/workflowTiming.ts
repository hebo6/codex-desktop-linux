import type { ThreadTurn } from "../app/useServerThreads";
import type { WorkflowApproval, WorkflowQuestion } from "../appServer/workflowHistory";
import type { ApprovalIndex, WorkflowItem } from "./workflowSteps";

type CommandExecutionItem = Extract<WorkflowItem, { type: "commandExecution" }>;
type BlockingWaitEntry = WorkflowApproval | WorkflowQuestion;

export interface TimeInterval {
  readonly startMs: number;
  readonly endMs: number;
}

export interface ProcessBlockTimingContext {
  readonly items: readonly WorkflowItem[];
  readonly approvals: ApprovalIndex;
  readonly isRunning: boolean;
  readonly nextDirectItem: WorkflowItem | null;
  readonly turn: ThreadTurn;
  readonly isFirstProcessBlockInTurn: boolean;
  readonly isOnlyProcessBlockInTurn: boolean;
  readonly hasFinalAnswer: boolean;
  readonly nowServerMs: number;
}

export interface TurnSegmentLike {
  readonly type: "item" | "activities";
  readonly item?: WorkflowItem;
  readonly items?: readonly WorkflowItem[];
  readonly workRunning?: boolean;
}

function validTimestampMs(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function validDurationMs(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function itemStartedAtMs(item: WorkflowItem): number | null {
  return "startedAtMs" in item ? validTimestampMs(item.startedAtMs) : null;
}

function itemCompletedAtMs(item: WorkflowItem): number | null {
  return "completedAtMs" in item ? validTimestampMs(item.completedAtMs) : null;
}

function itemProtocolDurationMs(item: WorkflowItem): number | null {
  return "durationMs" in item ? validDurationMs(item.durationMs) : null;
}

function isBlockingWaitPending(entry: BlockingWaitEntry): boolean {
  return entry.type === "workflowApproval"
    ? entry.decision === null
    : entry.blocking && entry.state === "pending";
}

function collectBlockBlockingWaits(
  items: readonly WorkflowItem[],
  approvals: ApprovalIndex,
): readonly BlockingWaitEntry[] {
  const seen = new Set<string>();
  const result: BlockingWaitEntry[] = [];
  const add = (entry: BlockingWaitEntry) => {
    if (seen.has(entry.id)) return;
    seen.add(entry.id);
    result.push(entry);
  };

  for (const item of items) {
    if (item.type === "workflowApproval") {
      add(item);
    } else if (item.type === "workflowQuestion" && item.blocking) {
      add(item);
    }
    const attached = approvals.get(item.id);
    if (attached !== undefined) {
      for (const approval of attached) {
        add(approval);
      }
    }
  }
  return result;
}

export function isProcessBlockWaitingForUser(
  items: readonly WorkflowItem[],
  approvals: ApprovalIndex,
): boolean {
  return collectBlockBlockingWaits(items, approvals).some(isBlockingWaitPending);
}

export function mergeIntervals(intervals: readonly TimeInterval[]): readonly TimeInterval[] {
  const valid = intervals
    .filter((interval) => interval.endMs > interval.startMs)
    .sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  if (valid.length === 0) return [];

  const merged: TimeInterval[] = [valid[0]!];
  for (let index = 1; index < valid.length; index += 1) {
    const current = valid[index]!;
    const last = merged[merged.length - 1]!;
    if (current.startMs <= last.endMs) {
      if (current.endMs > last.endMs) {
        merged[merged.length - 1] = { startMs: last.startMs, endMs: current.endMs };
      }
    } else {
      merged.push(current);
    }
  }
  return merged;
}

function totalIntervalDurationMs(intervals: readonly TimeInterval[]): number {
  return mergeIntervals(intervals).reduce(
    (sum, interval) => sum + (interval.endMs - interval.startMs),
    0,
  );
}

interface ResolvedBlockSpan {
  readonly workInterval: TimeInterval | null;
  readonly waitIntervals: readonly TimeInterval[];
  readonly fallbackDurationMs: number | null;
}

function resolveProcessBlockSpan({
  items,
  approvals,
  isRunning,
  nextDirectItem,
  turn,
  isFirstProcessBlockInTurn,
  isOnlyProcessBlockInTurn,
  hasFinalAnswer,
  nowServerMs,
}: ProcessBlockTimingContext): ResolvedBlockSpan {
  const blockingWaits = collectBlockBlockingWaits(items, approvals);

  // 1. 起点 startMs
  let startMs: number | null = null;
  for (const item of items) {
    const started = itemStartedAtMs(item);
    if (started !== null && (startMs === null || started < startMs)) {
      startMs = started;
    }
  }
  for (const wait of blockingWaits) {
    const started = validTimestampMs(wait.startedAtMs);
    if (started !== null && (startMs === null || started < startMs)) {
      startMs = started;
    }
  }
  if (startMs === null) {
    for (const item of items) {
      const completed = itemCompletedAtMs(item);
      const duration = itemProtocolDurationMs(item);
      if (completed !== null && duration !== null) {
        const inferred = Math.max(0, completed - duration);
        if (startMs === null || inferred < startMs) {
          startMs = inferred;
        }
      }
    }
  }
  if (
    startMs === null &&
    isFirstProcessBlockInTurn &&
    typeof turn.startedAt === "number" &&
    Number.isFinite(turn.startedAt)
  ) {
    startMs = turn.startedAt * 1_000;
  }

  if (startMs === null) {
    if (!isRunning && isOnlyProcessBlockInTurn && !hasFinalAnswer) {
      if (typeof turn.durationMs === "number" && Number.isFinite(turn.durationMs)) {
        return {
          workInterval: null,
          waitIntervals: [],
          fallbackDurationMs: Math.max(0, turn.durationMs),
        };
      }
      if (
        typeof turn.startedAt === "number" &&
        Number.isFinite(turn.startedAt) &&
        typeof turn.completedAt === "number" &&
        Number.isFinite(turn.completedAt)
      ) {
        return {
          workInterval: null,
          waitIntervals: [],
          fallbackDurationMs: Math.max(0, (turn.completedAt - turn.startedAt) * 1_000),
        };
      }
    }
    return { workInterval: null, waitIntervals: [], fallbackDurationMs: null };
  }

  // 2. 终点 endMs
  let endMs: number | null = null;
  if (isRunning) {
    const pendingWaits = blockingWaits.filter(isBlockingWaitPending);
    if (pendingWaits.length > 0) {
      let earliestPending = Number.POSITIVE_INFINITY;
      for (const wait of pendingWaits) {
        const started = validTimestampMs(wait.startedAtMs);
        if (started !== null && started < earliestPending) {
          earliestPending = started;
        }
      }
      endMs = Number.isFinite(earliestPending)
        ? Math.max(startMs, earliestPending)
        : Math.max(startMs, nowServerMs);
    } else {
      endMs = Math.max(startMs, nowServerMs);
    }
  } else {
    for (const item of items) {
      const completed = itemCompletedAtMs(item);
      if (completed !== null && (endMs === null || completed > endMs)) {
        endMs = completed;
      }
    }
    for (const wait of blockingWaits) {
      const completed = validTimestampMs(wait.completedAtMs);
      if (completed !== null && (endMs === null || completed > endMs)) {
        endMs = completed;
      }
    }
    if (endMs === null) {
      for (const item of items) {
        const started = itemStartedAtMs(item);
        const duration = itemProtocolDurationMs(item);
        if (started !== null && duration !== null) {
          const inferred = started + duration;
          if (endMs === null || inferred > endMs) {
            endMs = inferred;
          }
        }
      }
    }
    if (endMs === null && nextDirectItem !== null) {
      const nextStart = itemStartedAtMs(nextDirectItem);
      if (nextStart !== null) {
        endMs = nextStart;
      }
    }
    if (endMs === null && isOnlyProcessBlockInTurn && !hasFinalAnswer) {
      if (typeof turn.durationMs === "number" && Number.isFinite(turn.durationMs)) {
        endMs = startMs + Math.max(0, turn.durationMs);
      } else if (
        typeof turn.completedAt === "number" &&
        Number.isFinite(turn.completedAt)
      ) {
        endMs = turn.completedAt * 1_000;
      }
    }
  }

  if (endMs === null) {
    return { workInterval: null, waitIntervals: [], fallbackDurationMs: null };
  }

  const clampedEnd = Math.max(startMs, endMs);

  // 3. 收集并裁剪阻塞等待区间
  const waitIntervals: TimeInterval[] = [];
  for (const wait of blockingWaits) {
    const wStart = validTimestampMs(wait.startedAtMs);
    if (wStart === null) continue;
    const wEnd = validTimestampMs(wait.completedAtMs) ?? clampedEnd;
    const cStart = Math.max(startMs, wStart);
    const cEnd = Math.min(clampedEnd, wEnd);
    if (cEnd > cStart) {
      waitIntervals.push({ startMs: cStart, endMs: cEnd });
    }
  }

  return {
    workInterval: { startMs, endMs: clampedEnd },
    waitIntervals,
    fallbackDurationMs: null,
  };
}

export function resolveProcessBlockDurationMs(
  options: ProcessBlockTimingContext,
): number | null {
  const span = resolveProcessBlockSpan(options);
  if (span.workInterval === null) {
    return span.fallbackDurationMs;
  }
  const gross = span.workInterval.endMs - span.workInterval.startMs;
  const waitMs = totalIntervalDurationMs(span.waitIntervals);
  return Math.max(0, gross - waitMs);
}

export function resolveTurnWorkDurationMs({
  segments,
  approvals,
  turn,
  hasFinalAnswer,
  nowServerMs,
  isFirstProcessBlockInTurn = true,
  isOnlyProcessBlockInTurn,
  nextDirectItemAfterSegments = null,
}: {
  readonly segments: readonly TurnSegmentLike[];
  readonly approvals: ApprovalIndex;
  readonly turn: ThreadTurn;
  readonly hasFinalAnswer: boolean;
  readonly nowServerMs: number;
  readonly isFirstProcessBlockInTurn?: boolean;
  readonly isOnlyProcessBlockInTurn?: boolean;
  readonly nextDirectItemAfterSegments?: WorkflowItem | null;
}): number | null {
  const activityIndices: number[] = [];
  for (let index = 0; index < segments.length; index += 1) {
    if (segments[index]?.type === "activities") {
      activityIndices.push(index);
    }
  }
  if (activityIndices.length === 0) return null;

  const workIntervals: TimeInterval[] = [];
  const waitIntervals: TimeInterval[] = [];
  let fallbackTotal = 0;
  let hasAnyDuration = false;

  activityIndices.forEach((segmentIndex, orderIndex) => {
    const segment = segments[segmentIndex]!;
    const items = segment.items ?? [];
    const runningCommandCount = items.filter(
      (item) => item.type === "commandExecution" && item.status === "inProgress",
    ).length;
    const nextSegment = segments[segmentIndex + 1];
    const nextDirectItem =
      nextSegment?.type === "item" && nextSegment.item !== undefined
        ? nextSegment.item
        : segmentIndex === segments.length - 1
          ? nextDirectItemAfterSegments
          : null;
    const span = resolveProcessBlockSpan({
      items,
      approvals,
      isRunning: Boolean(segment.workRunning) || runningCommandCount > 0,
      nextDirectItem,
      turn,
      isFirstProcessBlockInTurn: isFirstProcessBlockInTurn && orderIndex === 0,
      isOnlyProcessBlockInTurn: isOnlyProcessBlockInTurn ?? activityIndices.length === 1,
      hasFinalAnswer,
      nowServerMs,
    });
    if (span.workInterval !== null) {
      hasAnyDuration = true;
      workIntervals.push(span.workInterval);
      waitIntervals.push(...span.waitIntervals);
    } else if (span.fallbackDurationMs !== null) {
      hasAnyDuration = true;
      fallbackTotal += span.fallbackDurationMs;
    }
  });

  if (!hasAnyDuration) return null;
  if (workIntervals.length === 0) return fallbackTotal;

  const mergedWork = mergeIntervals(workIntervals);
  const mergedWait = mergeIntervals(waitIntervals);
  let grossMs = 0;
  let waitOverlapMs = 0;
  for (const work of mergedWork) {
    grossMs += work.endMs - work.startMs;
    for (const wait of mergedWait) {
      const start = Math.max(work.startMs, wait.startMs);
      const end = Math.min(work.endMs, wait.endMs);
      if (end > start) {
        waitOverlapMs += end - start;
      }
    }
  }
  return Math.max(0, grossMs - waitOverlapMs + fallbackTotal);
}

export function resolveItemDurationMs(item: WorkflowItem): number | null {
  const protocolDuration = itemProtocolDurationMs(item);
  if (protocolDuration !== null) {
    return protocolDuration;
  }
  const started = itemStartedAtMs(item);
  const completed = itemCompletedAtMs(item);
  if (started !== null && completed !== null && completed >= started) {
    return completed - started;
  }
  return null;
}

export function resolveCommandGroupDurationMs(
  commands: readonly CommandExecutionItem[],
): number | null {
  let minStart: number | null = null;
  let maxEnd: number | null = null;
  for (const command of commands) {
    const started = itemStartedAtMs(command);
    const completed = itemCompletedAtMs(command);
    const duration = itemProtocolDurationMs(command);
    const effectiveStart =
      started ?? (completed !== null && duration !== null ? Math.max(0, completed - duration) : null);
    const effectiveEnd =
      completed ?? (started !== null && duration !== null ? started + duration : null);
    if (effectiveStart !== null && (minStart === null || effectiveStart < minStart)) {
      minStart = effectiveStart;
    }
    if (effectiveEnd !== null && (maxEnd === null || effectiveEnd > maxEnd)) {
      maxEnd = effectiveEnd;
    }
  }
  if (minStart !== null && maxEnd !== null && maxEnd >= minStart) {
    return maxEnd - minStart;
  }
  if (commands.length === 1) {
    return resolveItemDurationMs(commands[0]!);
  }
  return null;
}

export function resolveStepDurationMs(
  step:
    | { readonly type: "item"; readonly item: WorkflowItem }
    | { readonly type: "commands"; readonly commands: readonly CommandExecutionItem[] }
    | { readonly type: "images"; readonly images: readonly WorkflowItem[] },
): number | null {
  switch (step.type) {
    case "item":
      return resolveItemDurationMs(step.item);
    case "commands":
      return resolveCommandGroupDurationMs(step.commands);
    case "images": {
      let minStart: number | null = null;
      let maxEnd: number | null = null;
      for (const image of step.images) {
        const started = itemStartedAtMs(image);
        const completed = itemCompletedAtMs(image);
        if (started !== null && (minStart === null || started < minStart)) {
          minStart = started;
        }
        if (completed !== null && (maxEnd === null || completed > maxEnd)) {
          maxEnd = completed;
        }
      }
      return minStart !== null && maxEnd !== null && maxEnd >= minStart
        ? maxEnd - minStart
        : null;
    }
  }
}

function formatWholeSeconds(totalSeconds: number): string {
  if (totalSeconds < 60) {
    return `${totalSeconds}s`;
  }
  if (totalSeconds < 3_600) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return seconds === 0 ? `${minutes}m` : `${minutes}m ${seconds}s`;
  }
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

/**
 * 过程块摘要与回合总结耗时：整数秒、向下取整，< 1s 返回 null。
 */
export function formatBlockDuration(durationMs: number | null): string | null {
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 1_000) {
    return null;
  }
  return formatWholeSeconds(Math.floor(durationMs / 1_000));
}

/**
 * 展开态单步详情耗时：高精度排障，<= 0 返回 null。
 */
export function formatStepDuration(durationMs: number | null): string | null {
  if (durationMs === null || !Number.isFinite(durationMs) || durationMs <= 0) {
    return null;
  }
  if (durationMs < 1_000) {
    const rounded = Math.round(durationMs);
    if (rounded <= 0) return null;
    if (rounded >= 1_000) return "1s";
    return `${rounded}ms`;
  }
  if (durationMs < 10_000) {
    const tenths = Math.round(durationMs / 100);
    if (tenths < 100) {
      return tenths % 10 === 0 ? `${tenths / 10}s` : `${(tenths / 10).toFixed(1)}s`;
    }
    return "10s";
  }
  return formatWholeSeconds(Math.round(durationMs / 1_000));
}
