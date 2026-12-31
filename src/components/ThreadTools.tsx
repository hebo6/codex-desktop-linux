import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";

import { useServerEvents } from "../app/useServerEvents";
import type { ThreadTurn } from "../app/useServerThreads";
import type { AppServerConversationClient } from "../appServer/conversationClient";
import type { ServerEventStore } from "../appServer/serverEventState";
import { RealtimeStatus, ThreadEvents, visibleEvent, type RequestFailure } from "./ThreadEvents";
import { GOAL_STATUS_LABELS, ThreadGoalPanel } from "./ThreadGoalPanel";
import { ThreadPopover } from "./ThreadPopover";
import { ThreadChanges, threadDiffs } from "./TurnChanges";
import { usePresenceValue } from "./usePresence";
import styles from "./ThreadTools.module.css";

export interface ThreadToolsHandle {
  openGoal: () => void;
}

interface ThreadToolsProps {
  readonly ref?: Ref<ThreadToolsHandle>;
  readonly store: ServerEventStore | null;
  readonly client?: AppServerConversationClient | null;
  readonly threadId: string | null;
  readonly activeTurnId?: string | null;
  readonly turns?: readonly ThreadTurn[];
  readonly failures?: readonly RequestFailure[];
  readonly onOpenDiff: (path: string, diff: string) => void;
}

const EMPTY_FAILURES: readonly RequestFailure[] = [];
const EMPTY_TURNS: readonly ThreadTurn[] = [];

const PANES = {
  events: ["事件", "会话事件"],
  changes: ["变更", "会话变更"],
  goal: ["目标", "目标管理"],
  realtime: ["实时", "实时会话"],
} as const;
type Pane = keyof typeof PANES;

export function ThreadTools(props: ThreadToolsProps) {
  // 同一条记录更新后会生成新对象，旧标记随缓存淘汰，切换标签不重报
  const [seen] = useState(() => new WeakSet<object>());
  return props.threadId === null ? null :
    <ThreadActions {...props} key={props.threadId} threadId={props.threadId} seen={seen} />;
}

function ThreadActions({
  ref, store, client, threadId, activeTurnId = null, turns = EMPTY_TURNS, failures = EMPTY_FAILURES, onOpenDiff, seen,
}: ThreadToolsProps & { threadId: string; seen: WeakSet<object> }) {
  const snapshot = useServerEvents(store);
  const [selection, setPane] = useState<Pane | "flag" | null>(null);
  const pane = selection === "flag" ? "goal" : selection;
  const anchor = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    openGoal: () => setPane("goal"),
  }), []);
  const records = useMemo(() => snapshot?.records.filter((record) => visibleEvent(record, threadId)) ?? [],
    [snapshot?.records, threadId]);
  const requests = useMemo(() => failures.filter((failure) => failure.threadId === threadId), [failures, threadId]);
  const attention = useMemo(() => [
    ...records.filter(({ status }) => status === "warning" || status === "failed"), ...requests,
  ], [records, requests]);
  const entries = useMemo(() => threadDiffs(snapshot, threadId), [snapshot?.diffsByTurn, threadId]);
  const goal = snapshot?.goalsByThread[threadId]?.goal;
  const realtime = snapshot?.realtimeByThread[threadId];
  const hasRealtime = realtime && (realtime.status !== "completed" || realtime.transcripts.length > 0 || realtime.chunks.length > 0);
  const active = pane === "realtime" && !hasRealtime ? null : pane;
  const activePresence = usePresenceValue(active);
  const displayedPane = activePresence.value;
  const showFlag = !!goal && goal.status !== "complete";
  const flagOpen = showFlag && selection === "flag";
  const unread = active === "events" ? 0 : attention.filter((event) => !seen.has(event)).length;
  const label = unread ? `会话工具，${unread} 项需注意` : "会话工具";

  useEffect(() => {
    if (active === "events") attention.forEach((event) => seen.add(event));
    if (pane !== active) setPane(active);
  }, [active, attention, pane, seen]);

  const failure = attention.filter((event) =>
    !("status" in event) || (event.method === "error" && event.status === "failed"),
  ).sort((a, b) => b.receivedAt - a.receivedAt)[0];
  const [recent, setRecent] = useState<typeof failure>();
  useEffect(() => {
    if (!failure || seen.has(failure) || active === "events") return;
    const delay = failure.receivedAt + 5500 - Date.now();
    if (delay <= 0) return;
    setRecent(failure);
    const timer = setTimeout(() => setRecent(undefined), delay);
    return () => clearTimeout(timer);
  }, [failure, active, seen]);

  function openDefault() {
    if (active !== null && !flagOpen) setPane(null);
    else if (unread) setPane("events");
    else if (entries.length) setPane("changes");
    else if (hasRealtime) setPane("realtime");
    else setPane("events");
  }

  return <div className={styles.tools} ref={anchor}>
    {showFlag ? <button
      aria-label={`会话目标，${GOAL_STATUS_LABELS[goal.status]}`}
      aria-haspopup="dialog"
      aria-expanded={flagOpen}
      title={`目标管理 · ${GOAL_STATUS_LABELS[goal.status]}`}
      data-alert={["blocked", "usageLimited", "budgetLimited"].includes(goal.status)}
      className={styles.flag}
      onClick={() => setPane(flagOpen ? null : "flag")}
      type="button"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0" /></svg>
    </button> : null}
    <button
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={active !== null && !flagOpen}
      className={styles.trigger}
      onClick={openDefault}
      title={unread ? label : "会话事件、变更与目标"}
      type="button"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12h5l3-8 4 16 3-8h5" /></svg>
      {unread ? <span className={styles.badge}>{unread > 99 ? "99+" : unread}</span> : null}
    </button>
    {active === null && recent && recent === failure && !seen.has(recent) ? (
      <div role="alert" className={styles.notice}>
        <button type="button" onClick={() => setPane("events")}>
          {"message" in recent ? recent.message : recent.detail}
        </button>
      </div>
    ) : null}
    {displayedPane !== null ? <ThreadPopover
      open={active !== null}
      anchor={anchor}
      label="会话工具"
      section={PANES[displayedPane][1]}
      onClose={() => setPane(null)}
      heading={<div className={styles.sections}>
        {(Object.keys(PANES) as Pane[]).map((key) => key === "realtime" && !hasRealtime ? null : (
          <button
            key={key}
            aria-pressed={key === displayedPane}
            aria-label={PANES[key][1]}
            onClick={() => setPane(key)}
            type="button"
          >
            {PANES[key][0]}
            {key === "events" && unread > 0 ? <small>{unread}</small> : null}
          </button>
        ))}
      </div>}
    >
      {displayedPane === "events" ? <ThreadEvents records={records} failures={requests} turns={turns} /> : null}
      {displayedPane === "changes" ? <ThreadChanges entries={entries} turns={turns} activeTurnId={activeTurnId} onOpenDiff={onOpenDiff} /> : null}
      {displayedPane === "goal" ? <div className={styles.goal}>
        <ThreadGoalPanel client={client ?? null} store={store} threadId={threadId} />
      </div> : null}
      {displayedPane === "realtime" && realtime ? <RealtimeStatus realtime={realtime} /> : null}
    </ThreadPopover> : null}
  </div>;
}
