import { describe, expect, it } from "vitest";

import type { ThreadTurn } from "../app/useServerThreads";
import type { WorkflowApproval, WorkflowQuestion } from "../appServer/workflowHistory";
import type { ApprovalIndex, WorkflowItem } from "./workflowSteps";
import {
  formatBlockDuration,
  formatStepDuration,
  isProcessBlockWaitingForUser,
  resolveCommandGroupDurationMs,
  resolveItemDurationMs,
  resolveProcessBlockDurationMs,
  resolveTurnWorkDurationMs,
} from "./workflowTiming";

type Command = Extract<WorkflowItem, { type: "commandExecution" }>;

const EMPTY_APPROVALS: ApprovalIndex = new Map();

const baseTurn = (overrides: Partial<ThreadTurn> = {}): ThreadTurn => ({
  id: "turn-1",
  items: [],
  itemsView: "full",
  status: "completed",
  ...overrides,
});

const makeCmd = (
  id: string,
  overrides: Partial<Command> = {},
): Command => ({
  id,
  type: "commandExecution",
  status: "completed",
  command: `echo ${id}`,
  cwd: "/workspace",
  commandActions: [],
  ...overrides,
});

describe("formatBlockDuration", () => {
  it("按整数秒向下取整格式化过程块与回合耗时，不足 1s 返回 null", () => {
    expect(formatBlockDuration(null)).toBeNull();
    expect(formatBlockDuration(-100)).toBeNull();
    expect(formatBlockDuration(0)).toBeNull();
    expect(formatBlockDuration(999)).toBeNull();
    expect(formatBlockDuration(1_000)).toBe("1s");
    expect(formatBlockDuration(2_999)).toBe("2s");
    expect(formatBlockDuration(59_999)).toBe("59s");
    expect(formatBlockDuration(60_000)).toBe("1m");
    expect(formatBlockDuration(84_900)).toBe("1m 24s");
    expect(formatBlockDuration(3_600_000)).toBe("1h");
    expect(formatBlockDuration(3_900_000)).toBe("1h 5m");
  });
});

describe("formatStepDuration", () => {
  it("按高精度排障规则格式化展开态单步耗时", () => {
    expect(formatStepDuration(null)).toBeNull();
    expect(formatStepDuration(0)).toBeNull();
    expect(formatStepDuration(-5)).toBeNull();
    expect(formatStepDuration(480)).toBe("480ms");
    expect(formatStepDuration(999.6)).toBe("1s");
    expect(formatStepDuration(1_400)).toBe("1.4s");
    expect(formatStepDuration(2_000)).toBe("2s");
    expect(formatStepDuration(9_960)).toBe("10s");
    expect(formatStepDuration(12_400)).toBe("12s");
    expect(formatStepDuration(59_600)).toBe("1m");
    expect(formatStepDuration(72_000)).toBe("1m 12s");
    expect(formatStepDuration(3_900_000)).toBe("1h 5m");
  });
});

describe("resolveProcessBlockDurationMs", () => {
  it("按墙钟跨度计算并发工具过程块耗时，不再简单累加 item.durationMs", () => {
    const items: WorkflowItem[] = [
      makeCmd("c1", { startedAtMs: 10_000, completedAtMs: 14_000, durationMs: 4_000 }),
      makeCmd("c2", { startedAtMs: 11_000, completedAtMs: 15_000, durationMs: 4_000 }),
    ];
    expect(
      resolveProcessBlockDurationMs({
        items,
        approvals: EMPTY_APPROVALS,
        isRunning: false,
        nextDirectItem: null,
        turn: baseTurn(),
        isFirstProcessBlockInTurn: true,
        isOnlyProcessBlockInTurn: true,
        hasFinalAnswer: true,
        nowServerMs: 20_000,
      }),
    ).toBe(5_000);
  });

  it("扣除挂载在 approvals map 与块内的重叠阻塞等待区间，非阻塞提问不扣减", () => {
    const cmd = makeCmd("c1", { startedAtMs: 10_000, completedAtMs: 40_000 });
    const approvalA: WorkflowApproval = {
      id: "wf:1",
      afterId: null,
      type: "workflowApproval",
      itemId: "c1",
      title: "命令审批",
      reason: null,
      decision: "已允许",
      startedAtMs: 15_000,
      completedAtMs: 25_000,
    };
    const approvalB: WorkflowApproval = {
      id: "wf:2",
      afterId: null,
      type: "workflowApproval",
      itemId: "c1",
      title: "权限申请",
      reason: null,
      decision: "本轮允许",
      startedAtMs: 20_000,
      completedAtMs: 30_000,
    };
    const nonBlockingQuestion: WorkflowQuestion = {
      id: "wf:3",
      afterId: "c1",
      type: "workflowQuestion",
      itemId: "q1",
      blocking: false,
      state: "pending",
      startedAtMs: 31_000,
      completedAtMs: null,
      questions: [{ id: "k", header: "H", question: "Q" }],
    };
    const approvals: ApprovalIndex = new Map([["c1", [approvalA, approvalB]]]);

    // 总跨度 30s，合并后阻塞等待 [15s, 30s] = 15s，非阻塞提问不扣减 -> 净工作 15s
    expect(
      resolveProcessBlockDurationMs({
        items: [cmd, nonBlockingQuestion],
        approvals,
        isRunning: false,
        nextDirectItem: null,
        turn: baseTurn(),
        isFirstProcessBlockInTurn: true,
        isOnlyProcessBlockInTurn: true,
        hasFinalAnswer: false,
        nowServerMs: 50_000,
      }),
    ).toBe(15_000);
  });

  it("运行中遇到未决阻塞审批或提问时暂停在最早等待起点，识别等待用户态", () => {
    const cmd = makeCmd("c1", { status: "inProgress", startedAtMs: 10_000 });
    const pendingApproval: WorkflowApproval = {
      id: "wf:1",
      afterId: null,
      type: "workflowApproval",
      itemId: "c1",
      title: "命令审批",
      reason: null,
      decision: null,
      startedAtMs: 18_000,
      completedAtMs: null,
    };
    const approvals: ApprovalIndex = new Map([["c1", [pendingApproval]]]);

    expect(isProcessBlockWaitingForUser([cmd], approvals)).toBe(true);
    expect(
      resolveProcessBlockDurationMs({
        items: [cmd],
        approvals,
        isRunning: true,
        nextDirectItem: null,
        turn: baseTurn({ status: "inProgress" }),
        isFirstProcessBlockInTurn: true,
        isOnlyProcessBlockInTurn: true,
        hasFinalAnswer: false,
        nowServerMs: 90_000,
      }),
    ).toBe(8_000);
  });

  it("纯思考块绝不使用包含 final_answer 的 turn.durationMs，优先使用自身时间戳或 nextDirectItem.startedAtMs", () => {
    const reasoningOnly: WorkflowItem = {
      id: "r1",
      type: "reasoning",
      summary: ["思考"],
      startedAtMs: 10_000,
      completedAtMs: 18_200,
    };
    const finalAnswer: WorkflowItem = {
      id: "ans",
      type: "agentMessage",
      phase: "final_answer",
      text: "最终回答",
      startedAtMs: 18_500,
      completedAtMs: 38_500,
    };
    expect(
      resolveProcessBlockDurationMs({
        items: [reasoningOnly],
        approvals: EMPTY_APPROVALS,
        isRunning: false,
        nextDirectItem: finalAnswer,
        turn: baseTurn({ durationMs: 28_500, startedAt: 10, completedAt: 39 }),
        isFirstProcessBlockInTurn: true,
        isOnlyProcessBlockInTurn: true,
        hasFinalAnswer: true,
        nowServerMs: 0,
      }),
    ).toBe(8_200);

    // 缺少 completedAtMs 时使用紧随的 final_answer.startedAtMs 作为上界
    const noEndReasoning: WorkflowItem = {
      id: "r2",
      type: "reasoning",
      summary: ["思考"],
      startedAtMs: 10_000,
    };
    expect(
      resolveProcessBlockDurationMs({
        items: [noEndReasoning],
        approvals: EMPTY_APPROVALS,
        isRunning: false,
        nextDirectItem: finalAnswer,
        turn: baseTurn({ durationMs: 28_500 }),
        isFirstProcessBlockInTurn: true,
        isOnlyProcessBlockInTurn: true,
        hasFinalAnswer: true,
        nowServerMs: 0,
      }),
    ).toBe(8_500);

    // 既无自身时间戳也无 nextDirectItem.startedAtMs，且存在 final_answer 时返回 null（绝不混入 final_answer 时间）
    expect(
      resolveProcessBlockDurationMs({
        items: [{ id: "r3", type: "reasoning", summary: ["思考"] }],
        approvals: EMPTY_APPROVALS,
        isRunning: false,
        nextDirectItem: { id: "ans2", type: "agentMessage", phase: "final_answer", text: "答" },
        turn: baseTurn({ durationMs: 28_500, startedAt: 10, completedAt: 39 }),
        isFirstProcessBlockInTurn: true,
        isOnlyProcessBlockInTurn: true,
        hasFinalAnswer: true,
        nowServerMs: 0,
      }),
    ).toBeNull();
  });
});

describe("resolveTurnWorkDurationMs & step durations", () => {
  it("多段工作流合并各过程块有效工作区间并扣除阻塞等待，排除中间直出与最终回答耗时", () => {
    const approval: WorkflowApproval = {
      id: "wf:1",
      afterId: null,
      type: "workflowApproval",
      itemId: "c2",
      title: "命令审批",
      reason: null,
      decision: "已允许",
      startedAtMs: 35_000,
      completedAtMs: 45_000,
    };
    const segments = [
      {
        type: "activities" as const,
        items: [
          makeCmd("c1", { startedAtMs: 10_000, completedAtMs: 22_000 }),
        ],
        workRunning: false,
      },
      {
        type: "item" as const,
        item: {
          id: "commentary",
          type: "agentMessage" as const,
          phase: "commentary" as const,
          text: "中间说明",
          startedAtMs: 22_000,
          completedAtMs: 30_000,
        },
      },
      {
        type: "activities" as const,
        items: [
          makeCmd("c2", { startedAtMs: 30_000, completedAtMs: 55_000 }),
        ],
        workRunning: false,
      },
      {
        type: "item" as const,
        item: {
          id: "ans",
          type: "agentMessage" as const,
          phase: "final_answer" as const,
          text: "最终答案",
          startedAtMs: 55_000,
          completedAtMs: 85_000,
        },
      },
    ];

    // 段 1 = 12s，段 2 = 25s - 10s 等待 = 15s -> 合计 27s（排除 8s commentary 和 30s final_answer）
    expect(
      resolveTurnWorkDurationMs({
        segments,
        approvals: new Map([["c2", [approval]]]),
        turn: baseTurn(),
        hasFinalAnswer: true,
        nowServerMs: 0,
      }),
    ).toBe(27_000);
  });

  it("单步与命令分组耗时按协议 durationMs 或墙钟跨度解析", () => {
    expect(
      resolveItemDurationMs(makeCmd("c1", { durationMs: 1_450, startedAtMs: 1_000, completedAtMs: 3_000 })),
    ).toBe(1_450);
    expect(
      resolveItemDurationMs({ id: "r1", type: "reasoning", startedAtMs: 1_000, completedAtMs: 2_350 }),
    ).toBe(1_350);
    expect(
      resolveCommandGroupDurationMs([
        makeCmd("c1", { startedAtMs: 1_000, completedAtMs: 2_000, durationMs: 1_000 }),
        makeCmd("c2", { startedAtMs: 1_500, completedAtMs: 3_200, durationMs: 1_700 }),
      ]),
    ).toBe(2_200);
  });
});
