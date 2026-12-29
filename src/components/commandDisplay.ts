import type { CommandExecutionThreadItem } from "../protocol/generated/types/ServerNotification";

type CommandActivity = Pick<CommandExecutionThreadItem, "command" | "commandActions" | "status" | "exitCode">;
type Action = CommandActivity["commandActions"][number];

interface CommandActionDisplay {
  readonly command: string;
}

export function commandDisplayText(
  command: string,
  commandActions: readonly CommandActionDisplay[] | undefined,
): string {
  const parsedCommands = commandActions
    ?.map((action) => action.command.trim())
    .filter((parsedCommand) => parsedCommand.length > 0) ?? [];
  return parsedCommands.length === 0 ? command : parsedCommands.join(" · ");
}

export function commandStatus(item: CommandActivity): CommandActivity["status"] {
  return item.status === "completed" && item.exitCode != null && item.exitCode !== 0
    ? "failed"
    : item.status;
}

export function semanticAction(action: Action) {
  if (action.type === "unknown" || !action.path?.trim()) return null;
  if (action.type === "read" && !action.name.trim()) return null;
  if (action.type === "search" && !action.query?.trim()) return null;
  return { ...action, path: action.path };
}

export function commandActivityTitle(item: CommandActivity): string {
  const status = commandStatus(item);
  const phrase = (verb: string, target: string) => {
    if (status === "inProgress") return `正在${verb} ${target}`;
    if (status === "completed") return `${verb}了 ${target}`;
    return `${verb} ${target}`;
  };
  const actions = item.commandActions.map((raw) => {
    const action = semanticAction(raw);
    if (action === null) return phrase("运行", raw.command);
    switch (action.type) {
      case "read":
        return phrase("读取", action.name);
      case "listFiles":
        return phrase("浏览", action.path);
      case "search":
        return phrase("搜索", `${action.query} · ${action.path}`);
    }
  });
  const title = actions.length === 0 ? phrase("运行", item.command) : actions.join(" · ");
  if (status === "failed") return `${title} · 失败`;
  if (status === "declined") return `${title} · 已取消`;
  return title;
}
