import { isAsyncQuestionMessage } from "../app/asyncQuestions";
import type { ThreadTurn } from "../app/useServerThreads";
import type { WorkflowApproval, WorkflowEntry, WorkflowPlan, WorkflowQuestion } from "../appServer/workflowHistory";

export type WorkflowItem = ThreadTurn["items"][number] | WorkflowEntry;
export type ApprovalIndex = ReadonlyMap<string, readonly WorkflowApproval[]>;
const NO_APPROVALS: ApprovalIndex = new Map();

export function questionTitle(entry: WorkflowQuestion): string {
  const count = `${entry.questions.length} 个问题`;
  return entry.blocking && entry.state === "pending" ? `等待你回答 ${count}` : `询问了你 ${count}`;
}

export function planTitle(item: WorkflowPlan): string {
  return !item.steps.length ? "清空了任务计划" : item.initial ? "制定了任务计划" : "更新了任务计划";
}

export function isPendingStep(item: WorkflowItem): boolean {
  if (item.type === "workflowQuestion") return item.state === "pending" && item.blocking;
  if (item.type === "workflowApproval") return item.decision === null;
  return "status" in item && item.status === "inProgress";
}

// 按回合关联，只有已加载的真实操作能承载审批；分页补齐后自动移入对应详情
export function projectWorkflow(turn: ThreadTurn, entries?: readonly WorkflowEntry[]): {
  readonly items: readonly WorkflowItem[];
  readonly approvals: ApprovalIndex;
} {
  const items = turn.items;
  if (!entries?.length) return { items, approvals: NO_APPROVALS };
  // 完成通知只带摘要，但实时接收的条目仍然可用。只推迟缺少对应条目的记录
  const incomplete = turn.status !== "inProgress" && turn.itemsView !== "full";
  const approvals = new Map<string, WorkflowApproval[]>();
  const positions = new Map(items.map((item, index) => [item.id, index]));
  const insertions = new Map<number, WorkflowEntry[]>();
  const opening = items[0]?.type === "userMessage" ? 1 : 0;
  const final = items.findIndex(item =>
    item.type === "agentMessage" && item.phase === "final_answer" && !isAsyncQuestionMessage(item),
  );
  const tail = final < 0 ? items.length : final;
  let position = 0;
  for (const entry of entries) {
    if (entry.type === "workflowApproval" && entry.itemId !== null) {
      const index = positions.get(entry.itemId);
      const host = index === undefined ? undefined : items[index];
      if (host && (host.type === "commandExecution" || host.type === "fileChange" || host.type === "mcpToolCall" || host.type === "dynamicToolCall")) {
        const group = approvals.get(host.id) ?? [];
        group.push(entry);
        approvals.set(host.id, group);
        continue;
      }
      if (incomplete && !host) continue;
    }
    if (entry.type === "workflowQuestion") {
      const index = positions.get(entry.itemId);
      const item = index === undefined ? undefined : items[index];
      if (item && isAsyncQuestionMessage(item)) continue;
    }
    const anchor = entry.afterId === null ? opening - 1 : positions.get(entry.afterId);
    if (incomplete && anchor === undefined) continue;
    position = Math.max(position, anchor === undefined ? tail : anchor + 1);
    const group = insertions.get(position) ?? [];
    group.push(entry);
    insertions.set(position, group);
  }
  if (!insertions.size) return { items, approvals };
  const result: WorkflowItem[] = [];
  for (let index = 0; index <= items.length; index++) {
    const group = insertions.get(index);
    if (group) result.push(...group);
    if (index < items.length) result.push(items[index]!);
  }
  return { items: result, approvals };
}
