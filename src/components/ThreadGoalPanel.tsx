import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { useServerEvents } from "../app/useServerEvents";
import type { AppServerConversationClient, GoalInput } from "../appServer/conversationClient";
import type { ServerEventStore } from "../appServer/serverEventState";
import type { ThreadGoal } from "../protocol/generated/types/ServerNotification";
import { formatTokenCount } from "./formatTokenCount";
import { isEscapeDismissal } from "./keyboardEvents";
import styles from "./ThreadGoalPanel.module.css";

export const GOAL_STATUS_LABELS: Record<ThreadGoal["status"], string> = {
  active: "进行中", paused: "已暂停", blocked: "受阻",
  usageLimited: "用量受限", budgetLimited: "预算已用尽", complete: "已完成",
};

interface GoalPanelProps {
  readonly store: ServerEventStore | null;
  readonly threadId: string;
  readonly client: Pick<AppServerConversationClient, "refreshGoal" | "setGoal" | "clearGoal"> | null;
}

type GoalAction =
  | { kind: "view" }
  | { kind: "edit"; original: ThreadGoal | null }
  | { kind: "clear"; original: ThreadGoal };

export function ThreadGoalPanel(props: GoalPanelProps) {
  return <GoalManager {...props} key={props.threadId} />;
}

function GoalManager({ store, threadId, client }: GoalPanelProps) {
  const snapshot = useServerEvents(store);
  const entry = snapshot?.goalsByThread[threadId];
  const goal = entry?.goal ?? null;
  const connected = snapshot?.connected === true;
  const [action, setAction] = useState<GoalAction>({ kind: "view" });
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const busy = submitting || !!entry?.pending;
  const conflict = action.kind !== "view" && !sameSettings(action.original, goal);
  const ready = connected && client && entry && !entry.stale && !busy && !conflict;
  const panel = useRef<HTMLElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const clearButton = useRef<HTMLButtonElement>(null);
  const previous = useRef({ kind: action.kind, height: 0 });

  useLayoutEffect(() => {
    const root = panel.current!;
    const before = previous.current;
    const height = root.offsetHeight;
    previous.current = { kind: action.kind, height };
    if (before.kind === action.kind) return;
    if (action.kind === "view") {
      const target = before.kind === "clear" ? clearButton.current ?? editButton.current : editButton.current;
      target?.focus({ preventScroll: true });
    }
    if (!before.height || before.height === height || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // 先切换尺寸，避免展开时控件被裁切或挤压
    root.animate([
      { height: before.height + "px", opacity: 0 },
      { height: height + "px", opacity: 0, offset: 0.6 },
      { height: height + "px", opacity: 1 },
    ], { duration: 220, easing: "ease-out" });
  });

  useEffect(() => {
    if (connected && !entry) void client?.refreshGoal?.(threadId);
  }, [connected, entry, client, threadId]);

  function cancel() {
    setAction({ kind: "view" });
    setError("");
  }

  async function refresh() {
    if (!client?.refreshGoal || refreshing) return;
    setRefreshing(true);
    setError("");
    try {
      await client.refreshGoal(threadId);
    } finally {
      setRefreshing(false);
    }
  }

  async function commit(input: GoalInput | null) {
    if (!store || !client || !ready) return;
    // 推送可能先于合并刷新的界面，清除和保存都必须核对用户看到的目标
    const latest = store.getSnapshot().goalsByThread[threadId];
    if (!latest || !sameSettings(goal, latest.goal)) return;
    const version = store.beginGoalMutation(threadId, input ? "save" : "clear");
    if (version === null) return;
    setSubmitting(true);
    setError("");
    try {
      if (input) {
        const result = await client.setGoal(threadId, input).result;
        if (result.goal.threadId !== threadId) throw new Error("目标所属会话不匹配");
        store.finishGoalMutation(threadId, version, result.goal);
      } else {
        const result = await client.clearGoal(threadId).result;
        if (!result.cleared) throw new Error("服务端未确认清除目标");
        store.finishGoalMutation(threadId, version, null);
      }
      cancel();
    } catch {
      if (store.finishGoalMutation(threadId, version, undefined)) {
        setError(input ? "未能确认保存结果" : "未能确认清除结果");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const editing = action.kind === "edit";
  const clearing = action.kind === "clear";
  const stale = !connected || entry?.stale;
  return (
    <section
      ref={panel}
      className={styles.panel}
      aria-busy={busy || refreshing}
      onKeyDown={(event) => {
        if (action.kind === "view" || !isEscapeDismissal(event.nativeEvent)) return;
        event.preventDefault();
        event.stopPropagation();
        if (!busy) cancel();
      }}
    >
      {stale ? <div className={styles.notice} role="status">
        <span>{!connected ? "连接已断开，目标状态待同步" : error || "目标状态待同步"}</span>
        {connected && client?.refreshGoal && (
          <button type="button" onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? <><Spinner />同步中</> : "重新同步"}
          </button>
        )}
      </div> : !entry ? (
        <p role="status" className={styles.line}>
          {client?.refreshGoal ? <><Spinner />正在读取目标</> : "暂时无法读取目标"}
        </p>
      ) : null}
      {goal && !editing && <GoalSummary goal={goal} stale={!!stale} />}
      {conflict && !busy && (
        <p role="alert" className={styles.warning}>目标已在其他位置更新，请取消后核对最新内容</p>
      )}
      {editing ? (
        <GoalEditor original={action.original} onSave={(input) => void commit(input)}
          disabled={!ready} busy={busy} onCancel={cancel} />
      ) : clearing ? (
        <div className={styles.body}>
          <p>清除后将停止跟踪此目标及其预算，保留会话记录</p>
          <div className={styles.actions}>
            <button type="button" disabled={busy} onClick={cancel} autoFocus>取消</button>
            <button type="button" disabled={!ready} className={styles.danger} onClick={() => void commit(null)}>
              {busy ? <><Spinner />清除中</> : "确认清除"}
            </button>
          </div>
        </div>
      ) : entry && !stale && (
        <div className={styles.actions}>
          {goal ? (
            <button type="button" ref={clearButton} className={styles.remove} disabled={!ready}
              onClick={() => setAction({ kind: "clear", original: goal })}>清除目标</button>
          ) : <span className={styles.hint}>尚未设置会话目标</span>}
          <button type="button" ref={editButton} className={styles.primary} disabled={!ready}
            onClick={() => setAction({ kind: "edit", original: goal })}>
            {busy ? <><Spinner />{entry.pending === "clear" ? "清除中" : "保存中"}</> : goal ? "编辑目标" : "创建目标"}
          </button>
        </div>
      )}
    </section>
  );
}

function sameSettings(a: ThreadGoal | null, b: ThreadGoal | null) {
  return a?.createdAt === b?.createdAt && a?.objective === b?.objective
    && a?.status === b?.status && (a?.tokenBudget ?? null) === (b?.tokenBudget ?? null);
}

function GoalSummary({ goal, stale }: { goal: ThreadGoal; stale: boolean }) {
  const budget = goal.tokenBudget;
  const total = budget != null && budget > 0 ? budget : 0;
  const remaining = Math.max(0, Math.min(total, total - goal.tokensUsed));
  const percent = total ? Math.round(100 * remaining / total) : 0;
  const seconds = Math.max(0, Math.round(goal.timeUsedSeconds));
  const duration = seconds >= 3600
    ? `${Math.floor(seconds / 3600)} 小时 ${Math.floor(seconds / 60) % 60} 分`
    : seconds >= 60 ? `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒` : `${seconds} 秒`;

  return <div className={styles.body}>
    <div className={styles.line}>
      <span className={styles.status} data-status={stale ? "stale" : goal.status}>
        {GOAL_STATUS_LABELS[goal.status]}
      </span>
      <span>已运行 {duration}</span>
    </div>
    <p className={styles.objective}>{goal.objective}</p>
    {total > 0 ? <div className={styles.budget}>
      <div className={styles.line}>
        <span>目标预算剩余 {formatTokenCount(remaining)} / {formatTokenCount(total)} Token</span>
        <strong>{percent}%</strong>
      </div>
      <div aria-label="目标预算剩余" aria-valuemax={total} aria-valuemin={0}
        aria-valuenow={remaining} className={styles.track} role="meter">
        <span style={{ width: `${percent}%` }} />
      </div>
    </div> : <p className={styles.hint}>已使用 {formatTokenCount(goal.tokensUsed)} Token · 未设置预算</p>}
  </div>;
}

function GoalEditor({ original, disabled, busy, onCancel, onSave }: {
  original: ThreadGoal | null;
  disabled: boolean;
  busy: boolean;
  onCancel: () => void;
  onSave: (input: GoalInput) => void;
}) {
  const [objective, setObjective] = useState(original?.objective ?? "");
  const [budget, setBudget] = useState(original?.tokenBudget?.toString() ?? "");
  const [status, setStatus] = useState<ThreadGoal["status"]>(original?.status ?? "active");
  const tokenBudget = budget.trim() === "" ? null : Number(budget);
  const invalid = tokenBudget !== null && (!/^\d+$/.test(budget.trim()) || !Number.isSafeInteger(tokenBudget) || tokenBudget <= 0);
  const canSave = !disabled && !invalid && !!objective.trim();

  return <form className={styles.body} onSubmit={(event) => {
    event.preventDefault();
    if (canSave) onSave({ objective: objective.trim(), tokenBudget, status });
  }}>
    <label>目标
      <textarea autoFocus disabled={busy} value={objective} rows={3} placeholder="希望这个会话完成什么？"
        onChange={(event) => setObjective(event.target.value)} />
    </label>
    <div className={styles.fields}>
      <label>状态
        <select value={status} disabled={busy}
          onChange={(event) => setStatus(event.target.value as ThreadGoal["status"])}>
          {Object.entries(GOAL_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>Token 预算
        <input inputMode="numeric" placeholder="不设上限" value={budget} disabled={busy}
          aria-invalid={invalid} onChange={(event) => setBudget(event.target.value)} />
      </label>
    </div>
    {invalid && <p role="alert" className={styles.warning}>预算需为有效的正整数，或留空取消限制</p>}
    <div className={styles.actions}>
      <button type="button" disabled={busy} onClick={onCancel}>取消</button>
      <button type="submit" disabled={!canSave} className={styles.primary}>
        {busy ? <><Spinner />保存中</> : "保存目标"}
      </button>
    </div>
  </form>;
}

function Spinner() {
  return <span aria-hidden="true" className={styles.spinner} />;
}
