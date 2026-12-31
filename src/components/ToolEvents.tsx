import { createContext, memo, useContext, useMemo, type ReactNode } from "react";
import type { ServerEventRecord } from "../appServer/serverEventState";
import { formatTerminalInput } from "./formatTerminalInput";
import type { ApprovalIndex } from "./workflowSteps";
import styles from "./ToolEvents.module.css";

type ToolEventIndex = ReadonlyMap<string, readonly ServerEventRecord[]>;
const EMPTY_INDEX: ToolEventIndex = new Map();
export const ApprovalContext = createContext<ApprovalIndex>(new Map());
const ToolEventContext = createContext<ToolEventIndex>(EMPTY_INDEX);

/** 瞬时信息只附在已加载的工具详情里，不写入回合历史 */
export function ToolEventProvider({ children, records, threadId }: {
  readonly children: ReactNode;
  readonly records: readonly ServerEventRecord[] | undefined;
  readonly threadId: string | null;
}) {
  const index = useMemo(() => {
    if (!records || threadId === null) return EMPTY_INDEX;
    const byItem = new Map<string, ServerEventRecord[]>();
    for (const record of records) {
      if (record.threadId !== threadId || record.itemId === undefined) continue;
      if (record.status === "completed" && record.method !== "item/autoApprovalReview/completed") continue;
      const group = byItem.get(record.itemId);
      if (group) group.push(record);
      else byItem.set(record.itemId, [record]);
    }
    return byItem.size ? byItem : EMPTY_INDEX;
  }, [records, threadId]);

  return <ToolEventContext value={index}>{children}</ToolEventContext>;
}

export function useHasToolEvents(itemId: string) {
  const approvals = useContext(ApprovalContext);
  return useContext(ToolEventContext).has(itemId) || approvals.has(itemId);
}

export function ToolEvents({ itemId }: { readonly itemId: string }) {
  const events = useContext(ToolEventContext).get(itemId);
  const approvals = useContext(ApprovalContext).get(itemId);
  if (!events && !approvals) return null;
  return (
    <div className={styles.events}>
      {approvals?.map(approval => (
        <div className={styles.event} key={approval.id}>
          <div className={styles.heading}>
            {approval.title}
            <span>{approval.decision ?? "等待确认"}</span>
          </div>
          {approval.reason && <div className={styles.detail}>{approval.reason}</div>}
        </div>
      ))}
      {events?.map((event) => <ToolEvent event={event} key={event.id} />)}
    </div>
  );
}

const ToolEvent = memo(function ToolEvent({ event }: { readonly event: ServerEventRecord }) {
  const terminal = event.terminalInput;
  return (
    <div className={styles.event} data-status={event.status} role={event.status === "running" ? "status" : undefined}>
      <div className={styles.heading}>
        {event.title}
        {terminal ? <span>已发送 · 进程 {terminal.processId}</span> : null}
        {event.status === "unknown" ? <span>状态待同步</span> : null}
        {event.status === "failed" && event.method === "item/mcpToolCall/progress" ? <span>调用失败，显示最后进度</span> : null}
      </div>
      {terminal ? (
        <pre aria-label="已发送的终端输入" className={styles.input}>{formatTerminalInput(event.text ?? "")}</pre>
      ) : (
        <div className={styles.detail}>{event.detail}</div>
      )}
      {event.truncated ? <span className={styles.partial}>内容较长，仅展示保留的片段</span> : null}
    </div>
  );
});
