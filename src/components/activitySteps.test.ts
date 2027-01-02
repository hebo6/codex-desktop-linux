import { describe, expect, it } from "vitest";

import type { ThreadTurn } from "../app/useServerThreads";
import {
  activitySteps,
  commandStepIconKind,
  groupTurnItems,
  groupTurnSegments,
  partitionProcessSteps,
  summarizeProcessBlock,
  summarizeWorkProcessGroup,
  type Step,
} from "./activitySteps";

type Item = ThreadTurn["items"][number];
type Command = Extract<Item, { type: "commandExecution" }>;

const READ_CMD = (id: string, name: string, path: string, status: Command["status"] = "completed"): Command => ({
  id,
  type: "commandExecution",
  status,
  command: `cat ${path}`,
  cwd: "/workspace",
  commandActions: [{ type: "read", name, path, command: `cat ${path}` }],
});

const LIST_CMD = (id: string, path: string, status: Command["status"] = "completed"): Command => ({
  id,
  type: "commandExecution",
  status,
  command: `ls ${path}`,
  cwd: "/workspace",
  commandActions: [{ type: "listFiles", path, command: `ls ${path}` }],
});

const SEARCH_CMD = (id: string, query: string, path = "src", status: Command["status"] = "completed"): Command => ({
  id,
  type: "commandExecution",
  status,
  command: `rg ${query} ${path}`,
  cwd: "/workspace",
  commandActions: [{ type: "search", query, path, command: `rg ${query} ${path}` }],
});

describe("groupTurnItems", () => {
  it("按服务端顺序切分直出叙事段与过程折叠块，空进度说明不拆分连续活动", () => {
    const items: Item[] = [
      { id: "u1", type: "userMessage", content: [{ type: "text", text: "重构工作流" }] },
      { id: "c1", type: "agentMessage", phase: "commentary", text: "先读取相关文件" },
      READ_CMD("r1", "a.ts", "src/a.ts"),
      { id: "c-empty", type: "agentMessage", phase: "commentary", text: "   \n " },
      SEARCH_CMD("s1", "ProcessBlock"),
      { id: "c2", type: "agentMessage", phase: "commentary", text: "找到入口，准备修改" },
      {
        id: "f1",
        type: "fileChange",
        status: "completed",
        changes: [{ path: "src/a.ts", kind: { type: "update" }, diff: "+line\n-old" }],
      },
      { id: "compact", type: "contextCompaction" },
      { id: "shell", type: "commandExecution", source: "userShell", status: "completed", command: "pwd", commandActions: [], cwd: "/workspace" },
      { id: "ans", type: "agentMessage", phase: "final_answer", text: "已完成升级" },
    ];

    const segments = groupTurnItems(items, false);
    expect(segments.map((segment) => segment.type === "item" ? segment.item.id : `block:${segment.anchorId}:${segment.items.length}`)).toEqual([
      "u1",
      "c1",
      "block:c1:2",
      "c2",
      "block:c2:1",
      "compact",
      "shell",
      "ans",
    ]);
  });

  it("空思考仅在运行中过程块末尾保留，被新工具或叙事段封口后不残留", () => {
    const emptyReasoning: Item = { id: "r-empty", type: "reasoning", summary: [" <!-- --> "] };
    const runningOnlyEmpty = groupTurnItems([
      { id: "u1", type: "userMessage", content: [{ type: "text", text: "开始" }] },
      emptyReasoning,
    ], true);
    expect(runningOnlyEmpty).toHaveLength(2);
    expect(runningOnlyEmpty[1]).toMatchObject({
      type: "activities",
      anchorId: "u1",
      workRunning: true,
      items: [emptyReasoning],
    });

    const withFollowingCommand = groupTurnItems([
      { id: "u1", type: "userMessage", content: [{ type: "text", text: "开始" }] },
      emptyReasoning,
      READ_CMD("cmd1", "App.tsx", "src/App.tsx", "inProgress"),
    ], true);
    expect(withFollowingCommand[1]).toMatchObject({
      type: "activities",
      anchorId: "u1",
      workRunning: true,
      items: [expect.objectContaining({ id: "cmd1" })],
    });

    const sealedByCommentary = groupTurnItems([
      { id: "u1", type: "userMessage", content: [{ type: "text", text: "开始" }] },
      emptyReasoning,
      { id: "c1", type: "agentMessage", phase: "commentary", text: "说明进度" },
    ], true);
    expect(sealedByCommentary.map((segment) => segment.type === "item" ? segment.item.id : "block")).toEqual([
      "u1",
      "c1",
    ]);

    const completedTurn = groupTurnItems([emptyReasoning], false);
    expect(completedTurn).toEqual([]);
  });

  it("运行中回合仅最后一个未封口的过程块处于 workRunning 状态", () => {
    const segments = groupTurnItems([
      READ_CMD("r1", "a.ts", "src/a.ts"),
      { id: "c1", type: "agentMessage", phase: "commentary", text: "进入下一步" },
      READ_CMD("r2", "b.ts", "src/b.ts", "inProgress"),
    ], true);
    expect(segments[0]).toMatchObject({ type: "activities", workRunning: false });
    expect(segments[1]).toMatchObject({ type: "item" });
    expect(segments[2]).toMatchObject({ type: "activities", workRunning: true });
  });
});

describe("summarizeProcessBlock", () => {
  it("运行中显示当前活跃动作的自然标题，无进行中项时显示累计摘要", () => {
    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 2_300,
      items: [{ id: "r1", type: "reasoning" }],
      status: "inProgress",
      workRunning: true,
    })).toMatchObject({
      isRunning: true,
      label: "正在思考",
      durationText: "2s",
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 5_000,
      items: [READ_CMD("c1", "ConversationView.tsx", "src/components/ConversationView.tsx", "inProgress")],
      status: "inProgress",
      workRunning: true,
    })).toMatchObject({
      isRunning: true,
      label: "正在读取 ConversationView.tsx",
      durationText: "5s",
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: null,
      items: [SEARCH_CMD("s1", "activitySteps", "src", "inProgress")],
      status: "inProgress",
      workRunning: true,
    })).toMatchObject({
      isRunning: true,
      label: "正在搜索 activitySteps",
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: null,
      items: [
        READ_CMD("r1", "a.ts", "src/a.ts", "completed"),
        READ_CMD("r2", "b.ts", "src/b.ts", "completed"),
      ],
      status: "inProgress",
      workRunning: true,
    })).toMatchObject({
      isRunning: true,
      label: "读取了 2 个文件",
    });
  });

  it("完成后按语义分类生成高信息量短语，超过两类收口为总操作数", () => {
    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 2_400,
      items: [{ id: "r1", type: "reasoning", summary: ["分析问题"] }],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      isRunning: false,
      isWaitingForUser: false,
      label: "思考了 2s",
      durationText: null,
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 800,
      items: [{ id: "r1", type: "reasoning", summary: ["分析问题"] }],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      label: "已思考",
      durationText: null,
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: null,
      items: [{ id: "r1", type: "reasoning", summary: ["分析问题"] }],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      label: "已思考",
      durationText: null,
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 1_500,
      items: [
        READ_CMD("r1", "a.ts", "src/a.ts"),
        READ_CMD("r2", "b.ts", "src/b.ts"),
        READ_CMD("r3", "c.ts", "src/c.ts"),
        SEARCH_CMD("s1", "foo"),
        SEARCH_CMD("s2", "bar"),
      ],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      label: "读取了 3 个文件，搜索了 2 次",
      durationText: "1s",
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 1_200,
      items: [
        LIST_CMD("l1", "src"),
        LIST_CMD("l2", "docs"),
        READ_CMD("r1", "a.ts", "src/a.ts"),
        READ_CMD("r2", "b.ts", "src/b.ts"),
        READ_CMD("r3", "c.ts", "src/c.ts"),
        READ_CMD("r4", "d.ts", "src/d.ts"),
      ],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      label: "浏览了 2 个目录，读取了 4 个文件",
      durationText: "1s",
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 3_000,
      items: [
        {
          id: "fc1",
          type: "fileChange",
          status: "completed",
          changes: [
            { path: "src/a.ts", kind: { type: "update" }, diff: "--- a/src/a.ts\n+++ b/src/a.ts\n+one\n+two\n-old" },
            { path: "src/b.ts", kind: { type: "add" }, diff: "line1\nline2\nline3\n" },
          ],
        },
        {
          id: "cmd1",
          type: "commandExecution",
          status: "completed",
          command: "pnpm test",
          commandActions: [],
          cwd: "/workspace",
        },
      ],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      label: "更新了 2 个文件，运行了 1 条命令",
      additions: 5,
      deletions: 1,
      durationText: "3s",
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 4_000,
      items: [
        READ_CMD("r1", "a.ts", "src/a.ts"),
        SEARCH_CMD("s1", "foo"),
        { id: "web1", type: "webSearch", query: "codex" },
      ],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      label: "完成了 3 项操作",
      durationText: "4s",
    });
  });

  it("穿透失败计数、后台运行命令、停止态与未加载占位入口", () => {
    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 900,
      items: [
        {
          id: "cmd-fail",
          type: "commandExecution",
          status: "completed",
          exitCode: 1,
          command: "vitest",
          commandActions: [],
          cwd: "/workspace",
        },
      ],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      hasError: true,
      failedCount: 1,
      label: "运行了 1 条命令",
      durationText: null,
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: null,
      items: [
        {
          id: "bg",
          type: "commandExecution",
          status: "inProgress",
          command: "pnpm dev",
          commandActions: [],
          cwd: "/workspace",
        },
      ],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      isRunning: true,
      label: "1 个命令正在运行",
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: false,
      durationMs: 10_000,
      items: [READ_CMD("r1", "a.ts", "src/a.ts")],
      status: "interrupted",
      workRunning: false,
    })).toMatchObject({
      isRunning: false,
      hasError: false,
      label: "已停止 · 读取了 1 个文件",
      durationText: "10s",
    });

    expect(summarizeProcessBlock({
      deferredPlaceholder: true,
      durationMs: 1_500,
      items: [],
      status: "completed",
      workRunning: false,
    })).toMatchObject({
      isRunning: false,
      label: "查看处理过程",
      durationText: "1s",
    });
  });
});

describe("commandStepIconKind", () => {
  it("为命令步骤选择正确语义图标类别", () => {
    expect(commandStepIconKind([READ_CMD("r1", "a.ts", "src/a.ts")])).toBe("read");
    expect(commandStepIconKind([LIST_CMD("l1", "src")])).toBe("folder");
    expect(commandStepIconKind([SEARCH_CMD("s1", "q")])).toBe("search");
    expect(commandStepIconKind([READ_CMD("r2", "a.ts", "src/a.ts", "failed")])).toBe("alert");
    expect(activitySteps([READ_CMD("r1", "a.ts", "src/a.ts"), LIST_CMD("l1", "src")], new Set())).toHaveLength(1);
  });
});


it("阻塞提问优先于后台命令并标记等待用户态，非阻塞提问保留当前执行状态", () => {
  const summary = (blocking: boolean) => summarizeProcessBlock({
    deferredPlaceholder: false,
    durationMs: null,
    workRunning: true,
    status: "inProgress",
    items: [
      {
        type: "workflowQuestion", state: "pending", id: "q", itemId: "q", afterId: null,
        blocking, startedAtMs: 1_000, completedAtMs: null,
        questions: [{ id: "mode", header: "平台", question: "要支持哪些平台？" }],
      },
      READ_CMD("c1", "a.ts", "src/a.ts", "inProgress"),
      READ_CMD("c2", "b.ts", "src/b.ts", "inProgress"),
    ],
  });
  expect(summary(true)).toMatchObject({
    label: "等待你回答 1 个问题",
    isWaitingForUser: true,
  });
  expect(summary(false)).toMatchObject({
    label: "2 个命令正在运行",
    isWaitingForUser: false,
  });
});

describe("partitionProcessSteps", () => {
  const makeStep = (
    id: string,
    status: Command["status"] = "completed",
    exitCode?: number,
  ): Step => ({
    commands: [{
      command: `echo ${id}`,
      commandActions: [],
      cwd: "/workspace",
      ...(exitCode === undefined ? {} : { exitCode }),
      id,
      status,
      type: "commandExecution",
    }],
    id,
    kind: null,
    type: "commands",
  });

  it("步骤数不超过 10 时全部直接展开，超过 10 时默认保留前 2 步与后 4 步并折叠中间步骤", () => {
    const ten = Array.from({ length: 10 }, (_, i) => makeStep(`s${i + 1}`));
    expect(partitionProcessSteps(ten).every((slot) => slot.type === "step")).toBe(true);

    const twelve = Array.from({ length: 12 }, (_, i) => makeStep(`s${i + 1}`));
    const slots = partitionProcessSteps(twelve);
    expect(slots.map((slot) => slot.type === "step" ? slot.step.id : `collapsed:${slot.steps.length}`)).toEqual([
      "s1",
      "s2",
      "collapsed:6",
      "s9",
      "s10",
      "s11",
      "s12",
    ]);
  });

  it("中间段的失败步骤、运行中步骤与定位步骤永不被藏进折叠段", () => {
    const steps = Array.from({ length: 14 }, (_, i) => {
      const id = `s${i + 1}`;
      if (i === 4) return makeStep(id, "completed", 2); // 失败
      if (i === 8) return makeStep(id, "inProgress"); // 进行中
      return makeStep(id);
    });
    const slots = partitionProcessSteps(steps, { locatedItemId: "s6" });
    expect(slots.map((slot) => slot.type === "step" ? slot.step.id : `collapsed:${slot.steps.length}`)).toEqual([
      "s1",
      "s2",
      "collapsed:2", // s3, s4
      "s5", // 失败
      "s6", // 定位
      "collapsed:2", // s7, s8
      "s9", // 进行中
      "s10", // 单步间隔不折叠
      "s11",
      "s12",
      "s13",
      "s14",
    ]);
  });
});

describe("groupTurnSegments", () => {
  it("按外露项切分连续工作过程区间，仅在非空 final_answer 前且满足条件时启用折叠", () => {
    const items: Item[] = [
      { id: "u1", type: "userMessage", content: [{ type: "text", text: "重构" }] },
      { id: "c1", type: "agentMessage", phase: "commentary", text: "第一阶段" },
      READ_CMD("r1", "a.ts", "src/a.ts"),
      { id: "shell", type: "commandExecution", source: "userShell", status: "completed", command: "pwd", commandActions: [], cwd: "/workspace" },
      READ_CMD("r2", "b.ts", "src/b.ts"),
      { id: "ans", type: "agentMessage", phase: "final_answer", text: "已完成" },
    ];
    const units = groupTurnSegments(groupTurnItems(items, false));
    expect(units.map((unit) =>
      unit.type === "exposed"
        ? `exposed:${unit.segment.item.id}`
        : `group:${unit.anchorId}:${unit.collapsible}:${unit.segments.length}`,
    )).toEqual([
      "exposed:u1",
      "group:u1:true:2", // 有 commentary 且在非空 final_answer 之前
      "exposed:shell",
      "group:shell:false:1", // 仅单过程块免套壳
      "exposed:ans",
    ]);
  });

  it("空 final_answer 不触发折叠，收到非空文本后才启用折叠", () => {
    const base: Item[] = [
      { id: "u1", type: "userMessage", content: [{ type: "text", text: "开始" }] },
      { id: "c1", type: "agentMessage", phase: "commentary", text: "正在分析" },
      READ_CMD("r1", "a.ts", "src/a.ts"),
    ];
    const withBlankFinal = groupTurnSegments(groupTurnItems([
      ...base,
      { id: "ans", type: "agentMessage", phase: "final_answer", text: "  \n " },
    ], true));
    expect(withBlankFinal[1]).toMatchObject({ type: "workGroup", anchorId: "u1", collapsible: false });

    const withVisibleFinal = groupTurnSegments(groupTurnItems([
      ...base,
      { id: "ans", type: "agentMessage", phase: "final_answer", text: "结论" },
    ], true));
    expect(withVisibleFinal[1]).toMatchObject({ type: "workGroup", anchorId: "u1", collapsible: true });
  });

  it("包含系统分隔项或至少两个过程块时在非空 final_answer 前启用折叠，无 final_answer 不折叠", () => {
    const withCompaction = groupTurnSegments(groupTurnItems([
      { id: "u1", type: "userMessage", content: [{ type: "text", text: "继续" }] },
      READ_CMD("r1", "a.ts", "src/a.ts"),
      { id: "compact", type: "contextCompaction" },
      READ_CMD("r2", "b.ts", "src/b.ts"),
      { id: "ans", type: "agentMessage", phase: "final_answer", text: "搞定" },
    ], false));
    expect(withCompaction[1]).toMatchObject({ type: "workGroup", collapsible: true });

    const withoutFinalAnswer = groupTurnSegments(groupTurnItems([
      { id: "u1", type: "userMessage", content: [{ type: "text", text: "继续" }] },
      { id: "c1", type: "agentMessage", phase: "commentary", text: "进度一" },
      READ_CMD("r1", "a.ts", "src/a.ts"),
    ], false));
    expect(withoutFinalAnswer[1]).toMatchObject({ type: "workGroup", collapsible: false });
  });
});

describe("summarizeWorkProcessGroup", () => {
  it("按状态与耗时生成极简工作概览，并聚合进度汇报、diff、失败与运行中命令", () => {
    const segments = groupTurnItems([
      { id: "c1", type: "agentMessage", phase: "commentary", text: "阶段一" },
      {
        id: "fc1",
        type: "fileChange",
        status: "completed",
        changes: [{ path: "src/a.ts", kind: { type: "update" }, diff: "--- a\n+++ b\n+1\n+2\n-3" }],
      },
      { id: "c2", type: "agentMessage", phase: "commentary", text: "阶段二" },
      {
        id: "cmd-fail",
        type: "commandExecution",
        status: "completed",
        exitCode: 1,
        command: "vitest",
        commandActions: [],
        cwd: "/workspace",
      },
      {
        id: "cmd-bg",
        type: "commandExecution",
        status: "inProgress",
        command: "pnpm dev",
        commandActions: [],
        cwd: "/workspace",
      },
    ], false);

    expect(summarizeWorkProcessGroup({
      durationMs: 12_400,
      segments,
      status: "completed",
    })).toEqual({
      additions: 2,
      commentaryCount: 2,
      deletions: 1,
      durationText: "12s",
      failedCount: 1,
      hasError: true,
      label: "已工作 12s",
      processBlockCount: 2,
      runningCommandCount: 1,
    });

    expect(summarizeWorkProcessGroup({
      durationMs: 42_000,
      segments,
      status: "interrupted",
    })).toMatchObject({
      label: "已停止 · 已工作 42s",
    });

    expect(summarizeWorkProcessGroup({
      durationMs: 35_000,
      segments,
      status: "failed",
    })).toMatchObject({
      hasError: true,
      label: "工作失败 · 35s",
    });

    expect(summarizeWorkProcessGroup({
      durationMs: 500,
      segments: groupTurnItems([{ id: "c1", type: "agentMessage", phase: "commentary", text: "汇报" }], false),
      status: "completed",
    })).toMatchObject({
      durationText: null,
      label: "工作过程",
    });

    expect(summarizeWorkProcessGroup({
      durationMs: null,
      segments: [],
      status: "interrupted",
    })).toMatchObject({
      label: "已停止",
    });

    expect(summarizeWorkProcessGroup({
      durationMs: null,
      segments: [],
      status: "failed",
    })).toMatchObject({
      hasError: true,
      label: "工作失败",
    });
  });
});
