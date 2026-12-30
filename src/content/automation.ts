import type { ThreadTurn } from "../app/useServerThreads";

export const GENUI_PREFIX = "\uE200genui\uE202";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseAutomationId(line: string): string | null {
  if (!line.startsWith(GENUI_PREFIX) || !line.endsWith("\uE201")) return null;
  try {
    const data: unknown = JSON.parse(line.slice(GENUI_PREFIX.length, -1));
    if (!isRecord(data) || Object.keys(data).length !== 1) return null;
    const reference = data.display_automation;
    if (!isRecord(reference) || Object.keys(reference).length !== 1) return null;
    const id = reference.automation_id;
    return typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/u.test(id) ? id : null;
  } catch {
    return null;
  }
}

function formatTime(value: unknown, zone: unknown): string | null {
  if (typeof value !== "string" || !/T.*(?:Z|[+-]\d\d:\d\d)$/u.test(value)) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const timeZone = typeof zone === "string" && zone.trim() ? zone.trim() : "UTC";
  try {
    const time = new Intl.DateTimeFormat("sv-SE", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).format(date);
    return time + " " + timeZone;
  } catch {
    return date.toISOString().slice(0, 16).replace("T", " ") + " UTC";
  }
}

function snapshot(data: Record<string, unknown>) {
  const state = data.schedule_status;
  const finished = state === "finished";
  const time = formatTime(finished ? data.last_run_time : data.next_run_time, data.default_timezone);
  return {
    title: typeof data.title === "string" ? data.title.trim() : "",
    status: finished ? "已结束" : state === "paused" ? "已暂停" : state === "active" ? "已启用" : "",
    schedule: typeof data.display_schedule === "string" ? data.display_schedule.trim() : "",
    time: time && (finished ? "上次运行 " : "下次运行 ") + time,
  };
}

function isSuccessful(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && value.isError !== true && value.success !== false && value.error == null;
}

// 回合内可能先创建再更新，只采纳这条回答之前最后一次成功返回的同一任务快照
export function automationSnapshot(items: ThreadTurn["items"], messageId: string, id: string) {
  const end = items.findIndex((item) => item.id === messageId);
  for (let i = end - 1; i >= 0; i--) {
    const item = items[i]!;
    if (item.type !== "mcpToolCall" || item.status !== "completed" || item.error ||
      item.server !== "codex_apps" || !["automations.create", "automations.update", "automations.peek"].includes(item.tool) ||
      (item.appContext && item.appContext.connectorId !== "connector_openai_automations")) continue;
    if (!isSuccessful(item.result)) continue;
    const result = item.result.structuredContent;
    if (!isSuccessful(result)) continue;
    const data = result.structuredContent ?? result;
    if (!isSuccessful(data)) continue;
    if (item.tool === "automations.peek") {
      if (!Array.isArray(data.automations)) continue;
      const task: unknown = data.automations.find((entry: unknown) => isRecord(entry) && entry.id === id);
      if (isRecord(task)) return snapshot(task);
    } else if (isRecord(data.automation) && data.automation.id === id &&
      (data.automation_id === undefined || data.automation_id === id)) {
      return snapshot(data.automation);
    }
  }
  return null;
}
