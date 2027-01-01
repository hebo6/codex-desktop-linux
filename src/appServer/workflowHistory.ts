import { ServerClock } from "../app/serverClock";
import type { ServerNotification, ServerRequest } from "../protocol/generated";
import type { ToolRequestUserInputQuestion } from "../protocol/generated/types/ServerRequest";
import type { TurnPlanStep } from "../protocol/generated/types/ServerNotification";

interface Position {
  readonly id: string;
  readonly afterId: string | null;
}

export type WorkflowQuestion = Position & {
  readonly type: "workflowQuestion";
  readonly itemId: string;
  readonly blocking: boolean;
  readonly state: "pending" | "submitted" | "declined" | "resolved" | "interrupted";
  readonly startedAtMs: number;
  readonly completedAtMs: number | null;
  readonly questions: readonly (ToolRequestUserInputQuestion & { readonly answer?: string })[];
};

export type WorkflowApproval = Position & {
  readonly type: "workflowApproval";
  readonly itemId: string | null;
  readonly title: string;
  readonly reason: string | null;
  readonly decision: string | null;
  readonly startedAtMs: number;
  readonly completedAtMs: number | null;
};

export type WorkflowPlan = Position & {
  readonly type: "workflowPlan";
  readonly initial: boolean;
  readonly explanation: string | null;
  readonly steps: readonly TurnPlanStep[];
};

export type WorkflowEntry = WorkflowQuestion | WorkflowApproval | WorkflowPlan;
export type ThreadWorkflow = ReadonlyMap<string, readonly WorkflowEntry[]>;

interface Cursor {
  readonly turnId: string;
  readonly seen: Set<string>;
  last: string | null;
}

const MAX_THREADS = 64;
const MAX_ENTRIES = 256;
const EMPTY: ThreadWorkflow = new Map();

function record(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
}

function approvalDecision(response: unknown): string {
  const result = record(response);
  if (result?.permissions) {
    if (!Object.keys(result.permissions).length) return "已拒绝";
    return result.scope === "session" ? "本次会话允许" : "本轮允许";
  }
  switch (result?.decision ?? result?.action) {
    case "approved":
    case "accept": return "已允许";
    case "approved_for_session":
    case "acceptForSession": return "本次会话允许";
    case "decline": return "已拒绝";
    case "cancel": return "已取消";
    default: return record(result?.decision)?.denied ? "已拒绝" : "已处理";
  }
}

function submitted(entry: WorkflowQuestion, response: unknown): WorkflowQuestion {
  const answers = record(record(response)?.answers);
  if (!answers || !Object.keys(answers).length) return { ...entry, state: "declined" };
  return {
    ...entry,
    state: "submitted",
    questions: entry.questions.map((question) => {
      const values = record(answers[question.id])?.answers;
      if (!Array.isArray(values) || !values.length) return question;
      return { ...question, answer: question.isSecret ? "已回答（内容已隐藏）" : values.join("、") };
    }),
  };
}

function finish(
  entry: WorkflowEntry,
  state: "resolved" | "interrupted",
  completedAtMs: number,
  response?: unknown,
): WorkflowEntry {
  if (entry.type === "workflowQuestion" && entry.state === "pending") {
    const resolvedCompletedAtMs = Math.max(entry.startedAtMs, completedAtMs);
    const next = response === undefined ? { ...entry, state } : submitted(entry, response);
    return { ...next, completedAtMs: resolvedCompletedAtMs };
  }
  if (entry.type === "workflowApproval" && entry.decision === null) {
    const decision = state === "interrupted" ? "已中断" : approvalDecision(response);
    return { ...entry, decision, completedAtMs: Math.max(entry.startedAtMs, completedAtMs) };
  }
  return entry;
}

// 补充记录只存于当前服务器的内存中，位置取决于服务端条目首次出现的顺序
export class WorkflowHistory {
  readonly clock: ServerClock;
  private readonly threads = new Map<string, ThreadWorkflow>();
  private readonly cursors = new Map<string, Cursor>();
  private readonly listeners = new Set<() => void>();
  private sequence = 0;

  constructor(clock: ServerClock = new ServerClock()) {
    this.clock = clock;
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  read(threadId: string): ThreadWorkflow {
    return this.threads.get(threadId) ?? EMPTY;
  }

  private publish() {
    for (const listener of this.listeners) listener();
  }

  private write(threadId: string, turnId: string, entries: readonly WorkflowEntry[]) {
    const turns = new Map(this.read(threadId));
    turns.delete(turnId);
    turns.set(turnId, entries);
    let total = 0;
    for (const group of turns.values()) total += group.length;
    let excess = total - MAX_ENTRIES;
    for (const [id, group] of turns) {
      if (excess <= 0) break;
      if (group.length <= excess) turns.delete(id);
      else turns.set(id, group.slice(excess));
      excess -= group.length;
    }
    this.threads.delete(threadId);
    this.threads.set(threadId, turns);
    if (this.threads.size > MAX_THREADS) this.threads.delete(this.threads.keys().next().value!);
    this.publish();
  }

  private position(threadId: string, turnId: string): Position {
    const cursor = this.cursors.get(threadId);
    return {
      id: `workflow:${++this.sequence}`,
      afterId: cursor?.turnId === turnId ? cursor.last : null,
    };
  }

  observe(notification: ServerNotification) {
    switch (notification.method) {
      case "thread/deleted":
      case "thread/reverted": {
        const { threadId } = notification.params;
        this.cursors.delete(threadId);
        if (this.threads.delete(threadId)) this.publish();
        break;
      }
      case "thread/closed":
        this.cursors.delete(notification.params.threadId);
        break;
      case "turn/started": {
        const { threadId, turn } = notification.params;
        if (typeof turn.startedAt === "number") {
          this.clock.observeSec(turn.startedAt);
        }
        this.cursors.set(threadId, {
          turnId: turn.id, seen: new Set(turn.items.map(item => item.id)), last: turn.items.at(-1)?.id ?? null,
        });
        break;
      }
      case "item/started":
      case "item/completed": {
        if (notification.method === "item/started") {
          this.clock.observeMs(notification.params.startedAtMs);
        } else {
          this.clock.observeMs(notification.params.completedAtMs);
        }
        const { threadId, turnId, item } = notification.params;
        let cursor = this.cursors.get(threadId);
        if (cursor?.turnId !== turnId) {
          cursor = { turnId, seen: new Set(), last: null };
          this.cursors.set(threadId, cursor);
        }
        if (!cursor.seen.has(item.id)) {
          cursor.seen.add(item.id);
          cursor.last = item.id;
        }
        break;
      }
      case "turn/completed": {
        const { threadId, turn } = notification.params;
        if (typeof turn.completedAt === "number") {
          this.clock.observeSec(turn.completedAt);
        }
        if (this.cursors.get(threadId)?.turnId === turn.id) this.cursors.delete(threadId);
        const entries = this.read(threadId).get(turn.id);
        if (!entries) return;
        const completedAtMs = this.clock.now();
        const completed = entries.map(entry => finish(entry, "interrupted", completedAtMs));
        if (completed.some((entry, index) => entry !== entries[index])) this.write(threadId, turn.id, completed);
        break;
      }
      case "turn/plan/updated": {
        const { threadId, turnId, explanation, plan } = notification.params;
        const entries = this.read(threadId).get(turnId) ?? [];
        const previous = entries.findLast(entry => entry.type === "workflowPlan");
        const note = explanation?.trim() || null;
        if (!plan.length && !previous) return;
        if (previous && previous.explanation === note && previous.steps.length === plan.length &&
          previous.steps.every(({ status, step }, i) => status === plan[i]?.status && step === plan[i]?.step)) return;
        this.write(threadId, turnId, [...entries, {
          ...this.position(threadId, turnId), type: "workflowPlan", initial: !previous?.steps.length,
          explanation: note, steps: plan,
        }]);
        break;
      }
    }
  }

  // 回调绑定具体请求，避免连接重建后复用 RPC id 时修改旧记录
  begin(request: ServerRequest) {
    let threadId: string;
    let turnId: string;
    let entry: WorkflowApproval | WorkflowQuestion;
    switch (request.method) {
      case "item/tool/requestUserInput": {
        const params = request.params;
        ({ threadId, turnId } = params);
        entry = {
          ...this.position(threadId, turnId), type: "workflowQuestion", itemId: params.itemId,
          state: "pending", blocking: params.isBlocking,
          startedAtMs: this.clock.now(), completedAtMs: null,
          questions: params.questions.map(({ id, header, question, isSecret, options }) => ({
            id, header, question, isSecret: !!isSecret, options: isSecret ? null : options ?? null,
          })),
        };
        break;
      }
      case "item/commandExecution/requestApproval":
      case "item/fileChange/requestApproval":
      case "item/permissions/requestApproval": {
        const params = request.params;
        ({ threadId, turnId } = params);
        this.clock.observeMs(params.startedAtMs);
        const title = request.method === "item/permissions/requestApproval" ? "权限申请"
          : request.method === "item/fileChange/requestApproval" ? "文件修改审批" : "命令审批";
        entry = {
          ...this.position(threadId, turnId), type: "workflowApproval", itemId: params.itemId,
          title, reason: params.reason?.trim() || null, decision: null,
          startedAtMs: params.startedAtMs, completedAtMs: null,
        };
        break;
      }
      case "mcpServer/elicitation/request": {
        const params = request.params;
        if (!params.turnId) return;
        threadId = params.threadId;
        turnId = params.turnId;
        const itemId = record(params._meta)?.itemId;
        entry = {
          ...this.position(threadId, turnId), type: "workflowApproval",
          itemId: typeof itemId === "string" ? itemId : null,
          title: `${params.serverName} 请求确认`, reason: null, decision: null,
          startedAtMs: this.clock.now(), completedAtMs: null,
        };
        break;
      }
      case "applyPatchApproval":
      case "execCommandApproval": {
        threadId = request.params.conversationId;
        const cursor = this.cursors.get(threadId);
        if (!cursor) return;
        turnId = cursor.turnId;
        entry = {
          ...this.position(threadId, turnId), type: "workflowApproval", itemId: request.params.callId,
          title: request.method === "execCommandApproval" ? "命令审批" : "文件修改审批",
          reason: request.params.reason?.trim() || null, decision: null,
          startedAtMs: this.clock.now(), completedAtMs: null,
        };
        break;
      }
      default: return;
    }
    const entries = this.read(threadId).get(turnId) ?? [];
    // 重连后同一提问可能使用新的 RPC id 重发，沿用原展示位置
    const previous = entry.type === "workflowQuestion"
      ? entries.findIndex(item => item.type === "workflowQuestion" && item.itemId === entry.itemId)
      : -1;
    this.write(threadId, turnId, previous < 0 ? [...entries, entry]
      : entries.with(previous, { ...entry, afterId: entries[previous]!.afterId }));
    const id = entry.id;
    return (state: "resolved" | "interrupted", response?: unknown) => {
      const current = this.read(threadId).get(turnId);
      if (!current) return;
      const index = current.findIndex(value => value.id === id);
      if (index < 0) return;
      const next = finish(current[index]!, state, this.clock.now(), response);
      if (next !== current[index]) this.write(threadId, turnId, current.with(index, next));
    };
  }

  disconnected() {
    this.cursors.clear();
  }
}
