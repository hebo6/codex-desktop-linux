import type { ThreadTurn } from "../app/useServerThreads";
import { commandStatus, semanticAction } from "./commandDisplay";

type Item = ThreadTurn["items"][number];
type Command = Extract<Item, { type: "commandExecution" }>;
type ImageView = Extract<Item, { type: "imageView" }>;
type CommandKind = "browse" | "search";

type Step =
  | { type: "item"; id: string; item: Item }
  | { type: "commands"; id: string; kind: CommandKind | null; commands: Command[] }
  | { type: "images"; id: string; images: ImageView[] };

function commandKind(item: Command): CommandKind | null {
  if (commandStatus(item) !== "completed") return null;
  let kind: CommandKind | null = null;
  for (const raw of item.commandActions) {
    const action = semanticAction(raw);
    if (action === null) return null;
    const next = action.type === "search" ? "search" : "browse";
    if (kind !== null && next !== kind) return null;
    kind = next;
  }
  return kind;
}

/** 只合并相邻操作，保留首项标识和原始记录，便于流式追加和逐项查看 */
export function activitySteps(items: readonly Item[], standalone: ReadonlySet<string>): Step[] {
  const steps: Step[] = [];
  for (const item of items) {
    const last = steps.at(-1);
    if (item.type === "commandExecution" && item.source !== "userShell") {
      const kind = standalone.has(item.id) ? null : commandKind(item);
      if (kind !== null && last?.type === "commands" && last.kind === kind) {
        last.commands.push(item);
      } else {
        steps.push({ type: "commands", id: item.id, kind, commands: [item] });
      }
    } else if (item.type === "imageView") {
      if (last?.type === "images") last.images.push(item);
      else steps.push({ type: "images", id: item.id, images: [item] });
    } else {
      steps.push({ type: "item", id: item.id, item });
    }
  }
  return steps;
}

export function commandGroupTitle(commands: readonly Command[]): string {
  const files = new Set<string>();
  const directories = new Set<string>();
  let searches = 0;
  for (const { commandActions, cwd } of commands) {
    for (const action of commandActions) {
      if (action.type === "search") searches++;
      if ((action.type === "read" || action.type === "listFiles") && action.path) {
        const path = action.path;
        const target = /^(?:\/|[a-z]:[\\/]|\\\\)/iu.test(path) || !cwd
          ? path
          : `${cwd.replace(/[\\/]+$/u, "")}/${path}`;
        (action.type === "read" ? files : directories).add(target);
      }
    }
  }
  if (searches) return `搜索了 ${searches} 次`;
  if (!directories.size) return `读取了 ${files.size} 个文件`;
  if (!files.size) return `浏览了 ${directories.size} 个目录`;
  return `查看了 ${directories.size} 个目录和 ${files.size} 个文件`;
}

export function reasoningParts(parts?: readonly string[]): string[] {
  return parts?.map(part => part.replace(/^[\t ]*<!-- -->[\t ]*$/gmu, "").trim()).filter(Boolean) ?? [];
}

export function isEmptyReasoning(item: Item): item is Extract<Item, { type: "reasoning" }> {
  return item.type === "reasoning" &&
    reasoningParts(item.summary).length === 0 &&
    reasoningParts(item.content).length === 0;
}
