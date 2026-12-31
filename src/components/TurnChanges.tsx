import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useServerEvents } from "../app/useServerEvents";
import type { ThreadTurn } from "../app/useServerThreads";
import type { ServerEventSnapshot, ServerEventStore } from "../appServer/serverEventState";
import { parseTurnDiff } from "../content/turnDiff";
import { ChevronDownIcon, ChevronRightIcon } from "./SidebarIcons";
import { ThreadPopover } from "./ThreadPopover";
import { ToolEventProvider } from "./ToolEvents";
import {
  closingLayerProps,
  DISCLOSURE_EXIT_DURATION_MS,
  usePresenceValue,
} from "./usePresence";
import disclosureMotion from "./DisclosureMotion.module.css";
import styles from "./TurnChanges.module.css";

type TurnDiff = ServerEventSnapshot["diffsByTurn"][string];
type OpenDiff = (path: string, diff: string) => void;

const Changes = createContext<ReadonlyMap<string, TurnDiff>>(new Map());

export function threadDiffs(snapshot: ServerEventSnapshot | null, threadId: string) {
  return Object.values(snapshot?.diffsByTurn ?? {}).filter((entry) =>
    entry.threadId === threadId && (entry.truncated || entry.diff.trim() !== ""),
  );
}

// 只在附加信息变化时通知对应的操作组件，消息历史不保存或重建整轮补丁
export function ConversationActivityProvider({ store, threadId, children }: {
  readonly store: ServerEventStore | null;
  readonly threadId: string;
  readonly children: ReactNode;
}) {
  const snapshot = useServerEvents(store);
  const changes = useMemo(() => new Map(threadDiffs(snapshot, threadId).map((entry) => [entry.turnId, entry])),
    [snapshot?.diffsByTurn, threadId]);
  return <ToolEventProvider records={snapshot?.records} threadId={threadId}>
    <Changes value={changes}>{children}</Changes>
  </ToolEventProvider>;
}

function useSummary(entry: TurnDiff) {
  return useMemo(() => {
    const { files, incomplete } = parseTurnDiff(entry.diff);
    const partial = entry.truncated || incomplete;
    const totals = files.reduce((sum, file) => ({
      additions: sum.additions + file.additions,
      deletions: sum.deletions + file.deletions,
    }), { additions: 0, deletions: 0 });
    const label = files.length ? (partial ? "已识别 " : "") + files.length + " 个文件" : "部分变更";
    return { files, partial, label, totals };
  }, [entry.diff, entry.truncated]);
}

function Stats({ additions, deletions }: { additions: number; deletions: number }) {
  return <span className={styles.stats} aria-label={`新增 ${additions} 行，删除 ${deletions} 行`}>
    <span>+{additions}</span><span>−{deletions}</span>
  </span>;
}

type ChangeSummary = ReturnType<typeof useSummary>;

function Summary({ summary, stale }: { summary: ChangeSummary; stale: boolean }) {
  const { label, files, totals } = summary;
  return <span className={styles.summary}>
    <span>{label}</span>
    {files.length ? <Stats {...totals} /> : null}
    {stale ? <span className={styles.stale}>待同步</span> : null}
  </span>;
}

export function AnswerChanges({ turnId, onOpenDiff }: { turnId: string; onOpenDiff: OpenDiff }) {
  const entry = useContext(Changes).get(turnId);
  return entry ? <AnswerChangesButton entry={entry} onOpenDiff={onOpenDiff} /> : null;
}

function AnswerChangesButton({ entry, onOpenDiff }: { entry: TurnDiff; onOpenDiff: OpenDiff }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const summary = useSummary(entry);
  const { label, totals, files } = summary;
  return <>
    <button
      ref={anchor}
      className={styles.trigger}
      aria-label={`查看本轮变更，${label}${files.length ? `，新增 ${totals.additions} 行，删除 ${totals.deletions} 行` : ""}${entry.stale ? "，待同步" : ""}`}
      aria-expanded={open}
      aria-haspopup="dialog"
      onClick={() => setOpen(!open)}
      title="查看本轮变更"
      type="button"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" width="15" height="15">
        <rect x="3" y="2.5" width="14" height="15" rx="2.5" />
        <path d="M7.5 7.5h5 M10 5v5 M7.5 13h5" />
      </svg>
      <Summary summary={summary} stale={entry.stale} />
      <ChevronDownIcon size={12} />
    </button>
    <ThreadPopover
      open={open}
      label="本轮变更"
      anchor={anchor}
      align="start"
      heading={<><strong>本轮变更</strong><Summary summary={summary} stale={entry.stale} /></>}
      onClose={() => setOpen(false)}
    >
      <Files entry={entry} summary={summary} onOpenDiff={onOpenDiff} />
    </ThreadPopover>
  </>;
}

function turnLabel(turn: ThreadTurn | undefined, entry: TurnDiff) {
  const question = turn?.items.find((item) => item.type === "userMessage");
  const text = question?.content.map((item) => item.type === "text" ? item.text : "").join(" ").replace(/\s+/gu, " ").trim();
  const time = turn?.startedAt ? new Date(turn.startedAt * 1000).toLocaleString("zh-CN", {
    month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  }) : "";
  if (text || time) return [time, text].filter(Boolean).join(" · ");
  return "回合 " + entry.turnId.slice(-8);
}

export function ThreadChanges({ entries, turns, activeTurnId, onOpenDiff }: {
  entries: readonly TurnDiff[];
  turns: readonly ThreadTurn[];
  activeTurnId: string | null;
  onOpenDiff: OpenDiff;
}) {
  const [selected, setSelected] = useState<string | null>();
  const byTurn = useMemo(() => new Map(turns.map((turn, index) => [turn.id, { turn, index }])), [turns]);
  const ordered = useMemo(() => {
    const rank = (entry: TurnDiff) => entry.turnId === activeTurnId ? Infinity : byTurn.get(entry.turnId)?.index ?? -1;
    return [...entries].reverse().sort((a, b) => rank(b) - rank(a));
  }, [entries, activeTurnId, byTurn]);
  const current = selected === null || entries.some((entry) => entry.turnId === selected) ? selected : ordered[0]?.turnId;
  if (!entries.length) return <div className={styles.empty}>暂无文件变更</div>;
  return <div className={styles.turns}>
    {ordered.map((entry) => <TurnChangeRow
      key={entry.turnId}
      entry={entry}
      expanded={current === entry.turnId}
      title={(entry.turnId === activeTurnId ? "本轮 · " : "") + turnLabel(byTurn.get(entry.turnId)?.turn, entry)}
      onSelect={setSelected}
      onOpenDiff={onOpenDiff}
    />)}
  </div>;
}

function TurnChangeRow({ entry, title, expanded, onSelect, onOpenDiff }: {
  entry: TurnDiff;
  title: string;
  expanded: boolean;
  onSelect: (turnId: string | null) => void;
  onOpenDiff: OpenDiff;
}) {
  const summary = useSummary(entry);
  const heading = useRef<HTMLButtonElement>(null);
  const filesPresence = usePresenceValue(
    expanded ? { entry, summary } : null,
    DISCLOSURE_EXIT_DURATION_MS,
  );
  useLayoutEffect(() => {
    if (expanded && heading.current === document.activeElement) heading.current?.scrollIntoView({ block: "nearest" });
  }, [expanded]);
  return <div className={styles.turn}>
    <button ref={heading} type="button" className={styles.heading} aria-expanded={expanded} title={title}
      onClick={() => onSelect(expanded ? null : entry.turnId)}>
      <ChevronRightIcon />
      <span className={styles.title}>{title}</span>
      <Summary summary={summary} stale={entry.stale} />
    </button>
    <div
      className={disclosureMotion.size}
      data-expanded={expanded}
      onTransitionEnd={filesPresence.onTransitionEnd}
    >
      <div className={disclosureMotion.clip}>
        <div
          className={disclosureMotion.content}
          {...closingLayerProps(!expanded)}
        >
          {filesPresence.mounted && filesPresence.value !== null ? (
            <Files
              entry={filesPresence.value.entry}
              summary={filesPresence.value.summary}
              onOpenDiff={onOpenDiff}
            />
          ) : null}
        </div>
      </div>
    </div>
  </div>;
}

const KINDS = { add: "新增", update: "修改", delete: "删除", rename: "重命名" };

function Files({ entry, summary, onOpenDiff }: { entry: TurnDiff; summary: ChangeSummary; onOpenDiff: OpenDiff }) {
  const { files, partial } = summary;
  const [showPatch, setShowPatch] = useState(false);
  return <div className={styles.files}>
    {entry.stale ? <p>变更待同步，显示最后收到的变更</p> : null}
    {partial ? <p>{entry.truncated ? "内容已截断，仅统计可识别文件" : "部分变更无法识别，仅统计可识别文件"}</p> : null}
    <ul aria-label="变更文件">
      {files.map((file, index) => {
        const path = file.previousPath === null ? file.path : `${file.previousPath} → ${file.path}`;
        const slash = file.path.lastIndexOf("/") + 1;
        const kind = KINDS[file.kind];
        const directory = file.path.slice(0, slash);
        return <li key={index + ":" + file.path}>
          <button
            aria-label={`${kind} ${path}，新增 ${file.additions} 行，删除 ${file.deletions} 行`}
            className={styles.file}
            onClick={() => onOpenDiff(file.path, file.diff)}
            title={path}
            type="button"
          >
            <span className={styles.kind} data-kind={file.kind}>{kind}</span>
            <span className={styles.name}>
              <b>{file.path.slice(slash)}</b>
              {file.previousPath ? <small>{path}</small> : directory ? <small>{directory}</small> : null}
            </span>
            <Stats {...file} />
            <ChevronRightIcon size={13} />
          </button>
        </li>;
      })}
    </ul>
    {partial ? <details onToggle={(event) => setShowPatch(event.currentTarget.open)}>
      <summary>查看保留的原始补丁</summary>
      {showPatch ? <pre>{entry.diff}</pre> : null}
    </details> : null}
  </div>;
}
