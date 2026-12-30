import { describe, expect, it } from "vitest";

import type { ThreadTurn } from "../app/useServerThreads";
import { automationSnapshot, GENUI_PREFIX, parseAutomationId } from "./automation";
import { markdownToPlainText } from "./markdown";

type Item = ThreadTurn["items"][number];
const id = "Automation_lookup-1";
const marker = GENUI_PREFIX + JSON.stringify({ display_automation: { automation_id: id } }) + "\uE201";
const answer = { type: "agentMessage", id: "answer", text: marker } satisfies Item;
const task = { id, title: "本周汇总", prompt: "任务正文", schedule_status: "active" };
const create = {
  id: "create", type: "mcpToolCall", status: "completed", tool: "automations.create", server: "codex_apps",
  arguments: {}, result: { content: [], structuredContent: { automation_id: id, automation: task } },
} satisfies Item;

describe("自动化任务引用", () => {
  it("只将 AI 回答中的顶层独立引用转成纯文本标题", () => {
    const source = ["**前文**", marker, marker, "后文"].join("\r\n");
    expect(markdownToPlainText(source, { answer: true })).toBe("前文\n自动化任务\n自动化任务\n后文");
    expect(markdownToPlainText(marker)).toBe(marker);
    for (const sample of [
      "> " + marker, "* " + marker, "    " + marker, "`" + marker + "`",
      "~~~text\n" + marker + "\n~~~", "说明 " + marker, marker + " 后文",
    ]) {
      expect(markdownToPlainText(sample, { answer: true })).toContain(marker);
    }
  });

  it("保留未知组件、畸形 JSON、额外字段和无效 ID", () => {
    expect(parseAutomationId(marker)).toBe(id);
    for (const line of [
      marker.replace("display_automation", "list_automations"),
      GENUI_PREFIX + "{\uE201",
      marker.replace("{", '{"extra":true,'),
      marker.replace("automation_id", 'unused":true,"automation_id'),
      ...["", "x y", "x\\n", "a".repeat(129)].map((value) => marker.replace(id, value)),
    ]) expect(parseAutomationId(line)).toBeNull();
  });

  it("按回答位置和任务 ID 读取最近的有效记录，仅返回卡片展示字段", () => {
    const update = {
      ...create, id: "update", tool: "automations.update",
      result: { content: [], structuredContent: { automation: {
        ...task, title: "更新汇总", schedule_status: "paused", display_schedule: "每周一",
        next_run_time: "2026-12-30T01:26:00Z", default_timezone: "Asia/Taipei",
      } } },
    };
    const peek = {
      ...create, id: "peek", tool: "automations.peek",
      result: { content: [], structuredContent: { automations: [
        { ...task, id: "other" },
        { ...task, schedule_status: "finished", last_run_time: "2026-12-30T09:26:00+08:00", default_timezone: "bad" },
      ] } },
    };
    expect(automationSnapshot([create, update, answer, peek], "answer", id)).toEqual({
      title: "更新汇总", status: "已暂停", schedule: "每周一", time: "下次运行 2026-12-30 09:26 Asia/Taipei",
    });
    expect(automationSnapshot([create, peek, answer], "answer", id)).toEqual({
      title: task.title, status: "已结束", schedule: "", time: "上次运行 2026-12-30 01:26 UTC",
    });
    expect(automationSnapshot([create, answer], "answer", "other")).toBeNull();
    expect(automationSnapshot([create], "missing", id)).toBeNull();
  });

  it("忽略无关工具、失败响应和相互冲突的 ID", () => {
    const { structuredContent } = create.result;
    const invalid: Item[] = [
      { ...create, server: "other" },
      { ...create, tool: "other" },
      { ...create, tool: "automations.peek" },
      { ...create, appContext: { connectorId: "other" } },
      { ...create, status: "failed" },
      { ...create, result: { ...create.result, isError: true } },
      ...[
        { ...structuredContent, automation_id: "other" },
        { ...structuredContent, success: false },
        { structuredContent, isError: true },
        { structuredContent: { ...structuredContent, error: {} } },
      ].map((data) => ({ ...create, result: { content: [], structuredContent: data } })),
    ];
    expect(automationSnapshot([...invalid, answer], "answer", id)).toBeNull();
  });
});
