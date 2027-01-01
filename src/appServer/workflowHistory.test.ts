import { describe, expect, it } from "vitest";
import { ServerClock } from "../app/serverClock";
import { WorkflowHistory } from "./workflowHistory";
import { projectWorkflow } from "../components/workflowSteps";
import type { ThreadTurn } from "../app/useServerThreads";
import type { ServerRequest } from "../protocol/generated";

const route = { threadId: "a", turnId: "t" };
const question = {
  id: 1, method: "item/tool/requestUserInput", params: {
    ...route, itemId: "q", isBlocking: true,
    questions: [
      { id: "q1", header: "平台", question: "支持哪些平台？" },
      { id: "q2", header: "凭据", question: "访问令牌", isSecret: true },
    ],
  },
} satisfies ServerRequest;
const command = {
  type: "commandExecution", id: "cmd", command: "ls", cwd: "/", status: "completed", commandActions: [],
} as const;
const turn = {
  id: "t", itemsView: "full", status: "completed", items: [
    { id: "user", type: "userMessage", content: [] },
    { ...command, commandActions: [] },
    { id: "reply", type: "agentMessage", phase: "final_answer", text: "完成" },
  ],
} satisfies ThreadTurn;
const approval = {
  id: 2, method: "item/commandExecution/requestApproval",
  params: { ...route, itemId: "cmd", startedAtMs: 1, reason: "需要授权" },
} satisfies ServerRequest;

describe("工作流补充记录", () => {
  it("只更新本次请求，保留提交内容但不保留敏感回答，不把结束通知当成本机回答", () => {
    const history = new WorkflowHistory();
    const submit = history.begin(question)!;
    submit("resolved", { answers: { q1: { answers: ["桌面", "安卓"] }, q2: { answers: ["secret-value"] } } });
    const resolve = history.begin({ ...question, params: { ...question.params, itemId: "q-new" } })!;
    resolve("resolved");
    submit("interrupted");
    const entries = history.read("a").get("t");
    expect(entries).toMatchObject([
      { state: "submitted", questions: [{ answer: "桌面、安卓" }, { answer: "已回答（内容已隐藏）" }] },
      { state: "resolved" },
    ]);
    expect(JSON.stringify(entries)).not.toContain("secret-value");
    expect(history.read("b").size).toBe(0);
  });

  it("以条目首次出现为锚点，快照去重，回合完成和切换后保留原始顺序", () => {
    const history = new WorkflowHistory();
    const plan = (status: "pending" | "completed") => history.observe({
      method: "turn/plan/updated", params: { ...route, plan: [{ step: "浏览目录", status }] },
    });
    const item = turn.items[1]!;
    history.observe({ method: "turn/started", params: {
      threadId: "a", turn: { ...turn, items: [turn.items[0]!], status: "inProgress" },
    } });
    plan("pending");
    plan("pending");
    history.observe({ method: "item/started", params: { ...route, startedAtMs: 1, item } });
    history.observe({ method: "item/completed", params: { ...route, completedAtMs: 2, item: turn.items[0]! } });
    history.begin(question)!("resolved", { answers: {} });
    plan("completed");
    history.observe({ method: "turn/completed", params: { threadId: "a", turn } });
    history.observe({ method: "thread/closed", params: { threadId: "a" } });
    const entries = history.read("a").get("t")!;
    expect(entries).toMatchObject([
      { initial: true, steps: [{ status: "pending" }] },
      { state: "declined" },
      { initial: false, steps: [{ status: "completed" }] },
    ]);
    expect(projectWorkflow(turn, entries).items.map(item => item.type)).toEqual([
      "userMessage", "workflowPlan", "commandExecution", "workflowQuestion", "workflowPlan", "agentMessage",
    ]);
    expect(turn.items).toHaveLength(3);
    const summary = { ...turn, itemsView: "summary" as const, items: [turn.items[0]!, turn.items[2]!] };
    expect(projectWorkflow(summary, entries).items.map(item => item.type)).toEqual([
      "userMessage", "workflowPlan", "agentMessage",
    ]);
    history.observe({ method: "thread/deleted", params: { threadId: "a" } });
    expect(history.read("a").size).toBe(0);
  });

  it("命令审批仅展示一次，后到的命令承接独立步骤，多个审批互不覆盖", () => {
    const history = new WorkflowHistory();
    history.begin(approval)!("resolved", { decision: "acceptForSession" });
    history.begin({ ...approval, id: 3 })!("resolved", { decision: "decline" });
    const entries = history.read("a").get("t")!;
    const before = projectWorkflow({ ...turn, status: "inProgress", items: [] }, entries);
    expect(before.items).toHaveLength(2);
    const after = projectWorkflow({ ...turn, itemsView: "summary" }, entries);
    expect(after.items).toBe(turn.items);
    expect(after.approvals.get("cmd")).toMatchObject([{ decision: "本次会话允许" }, { decision: "已拒绝" }]);
  });

  it("回合终止不推断用户决定，回滚后迟到的响应不重建记录", () => {
    const history = new WorkflowHistory();
    const finish = history.begin(question)!;
    history.begin(approval);
    history.observe({ method: "turn/completed", params: { threadId: "a", turn } });
    expect(history.read("a").get("t")).toMatchObject([{ state: "interrupted" }, { decision: "已中断" }]);
    history.observe({ method: "thread/reverted", params: { threadId: "a" } });
    finish("resolved");
    expect(history.read("a").size).toBe(0);
  });
});

it("重连重发同一提问时更新原记录，旧请求不能覆盖新的提交", () => {
  const history = new WorkflowHistory();
  const old = history.begin(question)!;
  old("interrupted");
  history.disconnected();
  const fresh = history.begin({ ...question, id: 42 })!;
  old("resolved");
  expect(history.read("a").get("t")).toMatchObject([{ state: "pending" }]);
  fresh("resolved", { answers: { q1: { answers: ["安卓"] } } });
  expect(history.read("a").get("t")).toMatchObject([{ state: "submitted" }]);
});

it("权限申请保留授权范围，MCP 确认不保存表单内容或猜测回合", () => {
  const history = new WorkflowHistory();
  history.begin({
    id: 10, method: "item/permissions/requestApproval",
    params: { ...route, itemId: "auth", cwd: "/", permissions: { network: { enabled: true } }, startedAtMs: 1 },
  })!("resolved", { permissions: { network: { enabled: true } }, scope: "turn" });
  const mcp = {
    id: 11, method: "mcpServer/elicitation/request",
    params: { ...route, mode: "url", url: "https://example.test/secret", message: "secret", elicitationId: "e", serverName: "docs" },
  } satisfies ServerRequest;
  history.begin(mcp)!("resolved", { action: "decline", content: "secret" });
  history.begin({ ...mcp, params: { ...mcp.params, turnId: null } });
  const entries = history.read("a").get("t");
  expect(entries).toMatchObject([{ decision: "本轮允许" }, { decision: "已拒绝" }]);
  expect(JSON.stringify(entries)).not.toContain("secret");
});

it("只保留最近的 256 条记录，清理后仍可更新未结束的提问", () => {
  const history = new WorkflowHistory();
  for (let index = 0; index < 260; index++) {
    history.observe({ method: "turn/plan/updated", params: {
      ...route, plan: [{ step: `任务 ${index}`, status: "pending" }],
    } });
  }
  history.begin(question)!("resolved");
  const entries = history.read("a").get("t")!;
  expect(entries).toHaveLength(256);
  expect(entries[0]).toMatchObject({ steps: [{ step: "任务 5" }] });
  expect(entries.at(-1)).toMatchObject({ state: "resolved" });
});

it("为审批与提问记录同源毫秒时间戳，并在结束时保证 completedAtMs 不早于 startedAtMs", () => {
  let mono = 1_000;
  const clock = new ServerClock({ nowMono: () => mono, nowWall: () => 50_000 });
  const history = new WorkflowHistory(clock);

  const finishApproval = history.begin({
    id: 20,
    method: "item/commandExecution/requestApproval",
    params: { ...route, itemId: "cmd", startedAtMs: 100_000, reason: "授权" },
  })!;
  mono += 4_500;
  finishApproval("resolved", { decision: "accept" });

  mono += 500;
  const finishQuestion = history.begin(question)!;
  mono += 3_000;
  finishQuestion("resolved", { answers: { q1: { answers: ["桌面"] } } });

  const entries = history.read("a").get("t")!;
  expect(entries[0]).toMatchObject({
    type: "workflowApproval",
    startedAtMs: 100_000,
    completedAtMs: 104_500,
  });
  expect(entries[1]).toMatchObject({
    type: "workflowQuestion",
    startedAtMs: 105_000,
    completedAtMs: 108_000,
  });
});
