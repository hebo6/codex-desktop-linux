import { isAsyncQuestionMessage } from "../app/asyncQuestions";
import type { ThreadTurn } from "../app/useServerThreads";
import { commandStatus, semanticAction } from "./commandDisplay";
import { isPendingStep, planTitle, questionTitle, type WorkflowItem as Item } from "./workflowSteps";
import { formatBlockDuration } from "./workflowTiming";

type Command = Extract<Item, { type: "commandExecution" }>;
type FileChange = Extract<Item, { type: "fileChange" }>;
type FileUpdateChange = FileChange["changes"][number];
type ImageView = Extract<Item, { type: "imageView" }>;
type CommandKind = "browse" | "search";

export type Step =
  | { readonly type: "item"; readonly id: string; readonly item: Item }
  | {
      readonly type: "commands";
      readonly id: string;
      readonly kind: CommandKind | null;
      readonly commands: Command[];
    }
  | { readonly type: "images"; readonly id: string; readonly images: ImageView[] };

export type ProcessStepSlot =
  | { readonly type: "step"; readonly step: Step }
  | { readonly type: "collapsed"; readonly id: string; readonly steps: readonly Step[] };

export const PROCESS_COLLAPSE_THRESHOLD = 10;
export const PROCESS_HEAD_KEEP = 2;
export const PROCESS_TAIL_KEEP = 4;
export const PROCESS_BOTTOM_COLLAPSE_THRESHOLD = 6;
export const WORK_GROUP_BOTTOM_COLLAPSE_THRESHOLD = 4;

function isStepPinned(
  step: Step,
  activeStepId?: string,
  locatedItemId?: string | null,
): boolean {
  if (activeStepId !== undefined && step.id === activeStepId) return true;
  switch (step.type) {
    case "item":
      return (
        isItemFailed(step.item) ||
        isPendingStep(step.item) ||
        isEmptyReasoning(step.item) ||
        (locatedItemId != null && step.item.id === locatedItemId)
      );
    case "commands":
      return step.commands.some(
        (command) =>
          isItemFailed(command) ||
          isPendingStep(command) ||
          (locatedItemId != null && command.id === locatedItemId),
      );
    case "images":
      return locatedItemId != null && step.images.some((image) => image.id === locatedItemId);
  }
}

/**
 * 长工作流（步骤数 > 10）保留前 2 步与后 4 步，中间连续的非失败、非进行中、非定位步骤
 * 收敛为可展开折叠段；出错、进行中或被定位的步骤永不被藏进折叠段。
 */
export function partitionProcessSteps(
  steps: readonly Step[],
  options?: {
    readonly activeStepId?: string;
    readonly locatedItemId?: string | null;
  },
): readonly ProcessStepSlot[] {
  if (steps.length <= PROCESS_COLLAPSE_THRESHOLD) {
    return steps.map((step) => ({ type: "step", step }));
  }
  const slots: ProcessStepSlot[] = [];
  const headEnd = PROCESS_HEAD_KEEP;
  const tailStart = steps.length - PROCESS_TAIL_KEEP;

  for (let index = 0; index < headEnd; index += 1) {
    slots.push({ type: "step", step: steps[index]! });
  }

  let run: Step[] = [];
  const flushRun = () => {
    if (run.length === 0) return;
    if (run.length === 1) {
      slots.push({ type: "step", step: run[0]! });
    } else {
      slots.push({
        type: "collapsed",
        id: `collapsed:${run[0]!.id}`,
        steps: run,
      });
    }
    run = [];
  };

  for (let index = headEnd; index < tailStart; index += 1) {
    const step = steps[index]!;
    if (isStepPinned(step, options?.activeStepId, options?.locatedItemId)) {
      flushRun();
      slots.push({ type: "step", step });
    } else {
      run.push(step);
    }
  }
  flushRun();

  for (let index = tailStart; index < steps.length; index += 1) {
    slots.push({ type: "step", step: steps[index]! });
  }

  return slots;
}

export type TurnSegment =
  | { readonly type: "item"; readonly item: Item }
  | {
      readonly type: "activities";
      readonly anchorId: string;
      readonly items: readonly Item[];
      readonly workRunning: boolean;
    };

export type TurnFlowUnit =
  | {
      readonly type: "exposed";
      readonly segment: Extract<TurnSegment, { type: "item" }>;
      readonly segmentIndex: number;
    }
  | {
      readonly type: "workGroup";
      readonly anchorId: string;
      readonly collapsible: boolean;
      readonly nextDirectItem: Item | null;
      readonly segmentIndices: readonly number[];
      readonly segments: readonly TurnSegment[];
    };

export interface WorkProcessGroupSummary {
  readonly additions: number;
  readonly commentaryCount: number;
  readonly deletions: number;
  readonly durationText: string | null;
  readonly failedCount: number;
  readonly hasError: boolean;
  readonly label: string;
  readonly processBlockCount: number;
  readonly runningCommandCount: number;
}

export interface FileChangeStats {
  readonly additions: number;
  readonly deletions: number;
  readonly kind: "add" | "delete" | "update";
}

export interface ProcessBlockSummary {
  readonly additions: number;
  readonly deletions: number;
  readonly durationText: string | null;
  readonly failedCount: number;
  readonly hasError: boolean;
  readonly isRunning: boolean;
  readonly isWaitingForUser: boolean;
  readonly label: string;
}

export function isUserShellCommand(
  item: Item,
): item is Command & { readonly source: "userShell" } {
  return item.type === "commandExecution" && item.source === "userShell";
}

export function isFinalAnswer(
  item: Item,
): item is Extract<Item, { type: "agentMessage" }> {
  return item.type === "agentMessage"
    && item.phase === "final_answer"
    && !isAsyncQuestionMessage(item);
}

export function isVisibleFinalAnswer(
  item: Item,
): item is Extract<Item, { type: "agentMessage" }> {
  return isFinalAnswer(item) && item.text.trim().length > 0;
}

export function isCommentaryMessage(
  item: Item,
): item is Extract<Item, { type: "agentMessage" }> {
  return item.type === "agentMessage"
    && item.phase === "commentary"
    && !isAsyncQuestionMessage(item);
}

export function isSystemDividerItem(item: Item): boolean {
  return item.type === "enteredReviewMode" ||
    item.type === "exitedReviewMode" ||
    item.type === "contextCompaction";
}

export function isWorkProcessSegment(segment: TurnSegment): boolean {
  if (segment.type === "activities") {
    return true;
  }
  return isCommentaryMessage(segment.item) || isSystemDividerItem(segment.item);
}

/**
 * 按外露项（userMessage / final_answer / asyncQuestion / userShellCommand）切分连续工作过程区间。
 * 仅当区间位于某条非空 final_answer 之前，且包含至少一条进度汇报、或至少两个过程块、或系统分隔项时，
 * 才启用上级折叠（collapsible = true），单过程块免套壳。
 */
export function groupTurnSegments(
  segments: readonly TurnSegment[],
): readonly TurnFlowUnit[] {
  const hasVisibleFinalAnswerAfter = new Array<boolean>(segments.length).fill(false);
  let seenVisibleFinalAnswer = false;
  for (let index = segments.length - 1; index >= 0; index -= 1) {
    hasVisibleFinalAnswerAfter[index] = seenVisibleFinalAnswer;
    const segment = segments[index]!;
    if (segment.type === "item" && isVisibleFinalAnswer(segment.item)) {
      seenVisibleFinalAnswer = true;
    }
  }

  const units: TurnFlowUnit[] = [];
  let workSegments: TurnSegment[] = [];
  let workIndices: number[] = [];
  let lastExposedId = "start";

  const flushWorkGroup = (nextDirectItem: Item | null) => {
    if (workSegments.length === 0) return;
    const lastWorkIndex = workIndices[workIndices.length - 1]!;
    let commentaryCount = 0;
    let processBlockCount = 0;
    let systemDividerCount = 0;
    for (const segment of workSegments) {
      if (segment.type === "activities") {
        processBlockCount += 1;
      } else if (isCommentaryMessage(segment.item)) {
        commentaryCount += 1;
      } else if (isSystemDividerItem(segment.item)) {
        systemDividerCount += 1;
      }
    }
    const qualifiesForGroup =
      commentaryCount >= 1 || processBlockCount >= 2 || systemDividerCount >= 1;
    units.push({
      type: "workGroup",
      anchorId: lastExposedId,
      collapsible: Boolean(hasVisibleFinalAnswerAfter[lastWorkIndex]) && qualifiesForGroup,
      nextDirectItem,
      segmentIndices: workIndices,
      segments: workSegments,
    });
    workSegments = [];
    workIndices = [];
  };

  segments.forEach((segment, segmentIndex) => {
    if (isWorkProcessSegment(segment)) {
      workSegments.push(segment);
      workIndices.push(segmentIndex);
      return;
    }
    const exposedSegment = segment as Extract<TurnSegment, { type: "item" }>;
    flushWorkGroup(exposedSegment.item);
    units.push({
      type: "exposed",
      segment: exposedSegment,
      segmentIndex,
    });
    lastExposedId = exposedSegment.item.id;
  });
  flushWorkGroup(null);

  return units;
}

export function isDirectTurnItem(item: Item): boolean {
  if (item.type === "userMessage" || item.type === "agentMessage") {
    return true;
  }
  if (isUserShellCommand(item)) {
    return true;
  }
  return item.type === "enteredReviewMode" ||
    item.type === "exitedReviewMode" ||
    item.type === "contextCompaction";
}

export function reasoningParts(parts?: readonly string[]): string[] {
  return parts?.map((part) => part.replace(/^[\t ]*<!-- -->[\t ]*$/gmu, "").trim()).filter(Boolean) ?? [];
}

export function isEmptyReasoning(item: Item): item is Extract<Item, { type: "reasoning" }> {
  return item.type === "reasoning" &&
    reasoningParts(item.summary).length === 0 &&
    reasoningParts(item.content).length === 0;
}

/**
 * 将回合项目按服务端顺序切分为「直出叙事/独立段」与「过程折叠块」交错流。
 * 空进度说明被忽略，不切分前后连续活动；空思考仅在运行中过程块末尾保留。
 */
export function groupTurnItems(
  items: readonly Item[],
  turnRunning: boolean,
): readonly TurnSegment[] {
  const visibleItems = items.filter(
    (item) => !(isCommentaryMessage(item) && !item.text.trim()),
  );
  const rawSegments: Array<
    | { readonly type: "item"; readonly item: Item }
    | { readonly type: "activities"; readonly anchorId: string; readonly items: Item[] }
  > = [];
  let currentActivities: Item[] = [];
  let lastDirectId = "start";

  const flush = () => {
    if (currentActivities.length > 0) {
      rawSegments.push({
        type: "activities",
        anchorId: lastDirectId,
        items: currentActivities,
      });
      currentActivities = [];
    }
  };

  for (const item of visibleItems) {
    if (isDirectTurnItem(item)) {
      flush();
      rawSegments.push({ type: "item", item });
      lastDirectId = item.id;
    } else {
      currentActivities.push(item);
    }
  }
  flush();

  const segments: TurnSegment[] = [];
  rawSegments.forEach((segment, segmentIndex) => {
    if (segment.type === "item") {
      segments.push(segment);
      return;
    }
    const workRunning = turnRunning && segmentIndex === rawSegments.length - 1;
    const filtered = segment.items.filter((item, itemIndex) => {
      if (!isEmptyReasoning(item)) return true;
      return workRunning && itemIndex === segment.items.length - 1;
    });
    if (filtered.length > 0) {
      segments.push({
        type: "activities",
        anchorId: segment.anchorId,
        items: filtered,
        workRunning,
      });
    }
  });
  return segments;
}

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

function normalizePath(path: string, cwd?: string): string {
  return /^(?:\/|[a-z]:[\\/]|\\\\)/iu.test(path) || !cwd
    ? path
    : `${cwd.replace(/[\\/]+$/u, "")}/${path}`;
}

function baseName(path: string): string {
  const trimmed = path.replace(/[\\/]+$/u, "");
  return trimmed.split(/[\\/]/u).at(-1) || path;
}

export function commandGroupTitle(commands: readonly Command[]): string {
  const files = new Set<string>();
  const directories = new Set<string>();
  let searches = 0;
  for (const { commandActions, cwd } of commands) {
    for (const action of commandActions) {
      if (action.type === "search") searches++;
      if ((action.type === "read" || action.type === "listFiles") && action.path) {
        const target = normalizePath(action.path, cwd);
        (action.type === "read" ? files : directories).add(target);
      }
    }
  }
  if (searches) return `搜索了 ${searches} 次`;
  if (!directories.size) return `读取了 ${files.size} 个文件`;
  if (!files.size) return `浏览了 ${directories.size} 个目录`;
  return `查看了 ${directories.size} 个目录和 ${files.size} 个文件`;
}

export function commandStepIconKind(
  commands: readonly Command[],
): "alert" | "command" | "folder" | "read" | "search" {
  if (commands.length === 1) {
    const command = commands[0]!;
    const status = commandStatus(command);
    if (status === "failed" || status === "declined") return "alert";
    const first = command.commandActions.map(semanticAction).find((action) => action !== null);
    if (first?.type === "read") return "read";
    if (first?.type === "listFiles") return "folder";
    if (first?.type === "search") return "search";
    return "command";
  }
  let hasRead = false;
  let hasDir = false;
  let hasSearch = false;
  for (const command of commands) {
    for (const raw of command.commandActions) {
      const action = semanticAction(raw);
      if (action?.type === "read") hasRead = true;
      else if (action?.type === "listFiles") hasDir = true;
      else if (action?.type === "search") hasSearch = true;
    }
  }
  if (hasSearch) return "search";
  if (hasDir && !hasRead) return "folder";
  return "read";
}

export function fileChangeVerb(
  status: FileChange["status"],
  kind: FileUpdateChange["kind"]["type"],
  moved: boolean,
): string {
  const type = moved ? "move" : kind;
  const verbs = {
    add: {
      completed: "Added",
      declined: "Did not add",
      failed: "Failed to add",
      inProgress: "Adding",
    },
    delete: {
      completed: "Deleted",
      declined: "Did not delete",
      failed: "Failed to delete",
      inProgress: "Deleting",
    },
    move: {
      completed: "Moved",
      declined: "Did not move",
      failed: "Failed to move",
      inProgress: "Moving",
    },
    update: {
      completed: "Updated",
      declined: "Did not update",
      failed: "Failed to update",
      inProgress: "Updating",
    },
  } as const;
  return verbs[type][status];
}

function isBinaryDiff(diff: string): boolean {
  return diff.includes("\0") || /^(?:GIT binary patch|Binary files .+ differ)$/mu.test(diff);
}

function contentLineCount(content: string): number {
  if (content.length === 0) {
    return 0;
  }
  const lines = content.split(/\r?\n/u);
  return lines.at(-1) === "" ? lines.length - 1 : lines.length;
}

export function fileChangeStats(change: FileUpdateChange): FileChangeStats | null {
  if (isBinaryDiff(change.diff)) {
    return null;
  }
  if (change.kind.type === "add") {
    return { additions: contentLineCount(change.diff), deletions: 0, kind: "add" };
  }
  if (change.kind.type === "delete") {
    return { additions: 0, deletions: contentLineCount(change.diff), kind: "delete" };
  }
  let additions = 0;
  let deletions = 0;
  for (const line of change.diff.split(/\r?\n/u)) {
    if (line.startsWith("+") && !line.startsWith("+++")) {
      additions += 1;
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      deletions += 1;
    }
  }
  return { additions, deletions, kind: "update" };
}

export function formatFileChangeStats(stats: FileChangeStats | null): string {
  if (stats === null) {
    return "";
  }
  if (stats.kind === "add") {
    return `+${stats.additions}`;
  }
  if (stats.kind === "delete") {
    return `−${stats.deletions}`;
  }
  return `+${stats.additions} −${stats.deletions}`;
}

export function activeProcessItemTitle(item: Item): string {
  switch (item.type) {
    case "workflowQuestion":
      return questionTitle(item);
    case "workflowApproval":
      return "等待你确认";
    case "reasoning":
      return "正在思考";
    case "commandExecution": {
      if (item.commandActions.length > 0) {
        const phrases = item.commandActions.map((raw) => {
          const action = semanticAction(raw);
          if (action === null) return `正在运行 ${raw.command.trim() || item.command}`;
          switch (action.type) {
            case "read":
              return `正在读取 ${action.name}`;
            case "listFiles":
              return `正在浏览 ${action.path}`;
            case "search":
              return `正在搜索 ${action.query}`;
          }
        });
        return phrases.join(" · ");
      }
      return `正在运行 ${item.command}`;
    }
    case "fileChange": {
      if (item.changes.length === 1) {
        const change = item.changes[0]!;
        const target = baseName(change.path);
        if (change.kind.type === "add") return `正在新增 ${target}`;
        if (change.kind.type === "delete") return `正在删除 ${target}`;
        if (change.kind.move_path) return `正在移动 ${target}`;
        return `正在更新 ${target}`;
      }
      return `正在更新 ${item.changes.length} 个文件`;
    }
    case "mcpToolCall":
      return `正在调用 ${item.server} / ${item.tool}`;
    case "dynamicToolCall":
      return `正在调用 ${item.tool}`;
    case "collabAgentToolCall":
      return `正在协作 · ${item.tool}`;
    case "imageGeneration":
      return "正在生成图片";
    case "webSearch":
      return `正在搜索 ${item.query}`;
    default:
      return "正在处理";
  }
}

export function isItemFailed(item: Item): boolean {
  switch (item.type) {
    case "commandExecution": {
      const status = commandStatus(item);
      return status === "failed" || status === "declined";
    }
    case "fileChange":
      return item.status === "failed" || item.status === "declined";
    case "mcpToolCall":
    case "dynamicToolCall":
    case "collabAgentToolCall":
    case "imageGeneration":
      return item.status === "failed";
    default:
      return false;
  }
}

type CategoryKey =
  | "browse"
  | "collab"
  | "command"
  | "edit"
  | "imageGen"
  | "imageView"
  | "other"
  | "plan"
  | "taskPlan"
  | "questions"
  | "approvals"
  | "read"
  | "search"
  | "tool"
  | "webSearch";

export function summarizeProcessBlock({
  deferredPlaceholder,
  durationMs,
  isWaitingForUser = false,
  items,
  status,
  workRunning,
}: {
  readonly deferredPlaceholder: boolean;
  readonly durationMs: number | null;
  readonly isWaitingForUser?: boolean;
  readonly items: readonly Item[];
  readonly status: ThreadTurn["status"];
  readonly workRunning: boolean;
}): ProcessBlockSummary {
  const runningCommandCount = items.filter(
    (item) => item.type === "commandExecution" && item.status === "inProgress",
  ).length;
  const failedCount = items.filter(isItemFailed).length;
  const turnFailed = status === "failed";
  const hasError = failedCount > 0 || turnFailed;

  let additions = 0;
  let deletions = 0;
  const editedFiles = new Set<string>();
  const readFiles = new Set<string>();
  const listDirs = new Set<string>();
  let searches = 0;
  let commands = 0;
  let imageViews = 0;
  let imageGenerations = 0;
  let toolCalls = 0;
  let webSearches = 0;
  let collabs = 0;
  let plans = 0;
  let taskPlans = 0;
  let taskPlanTitle = "";
  let questionCalls = 0;
  let questions = 0;
  let approvals = 0;
  let awaitingInput: Item | undefined;
  let other = 0;
  let reasoningCount = 0;
  const order: CategoryKey[] = [];
  const touch = (key: CategoryKey) => {
    if (!order.includes(key)) order.push(key);
  };

  for (const item of items) {
    switch (item.type) {
      case "reasoning":
        reasoningCount += 1;
        break;
      case "commandExecution":
        if (item.commandActions.length === 0) {
          commands += 1;
          touch("command");
        } else {
          for (const raw of item.commandActions) {
            const action = semanticAction(raw);
            if (action === null) {
              commands += 1;
              touch("command");
            } else if (action.type === "read") {
              readFiles.add(normalizePath(action.path, item.cwd));
              touch("read");
            } else if (action.type === "listFiles") {
              listDirs.add(normalizePath(action.path, item.cwd));
              touch("browse");
            } else {
              searches += 1;
              touch("search");
            }
          }
        }
        break;
      case "fileChange":
        for (const change of item.changes) {
          const target = change.kind.type === "update" && change.kind.move_path
            ? change.kind.move_path
            : change.path;
          editedFiles.add(target);
          const stats = fileChangeStats(change);
          if (stats !== null) {
            additions += stats.additions;
            deletions += stats.deletions;
          }
        }
        if (item.changes.length > 0) touch("edit");
        break;
      case "imageView":
        imageViews += 1;
        touch("imageView");
        break;
      case "imageGeneration":
        imageGenerations += 1;
        touch("imageGen");
        break;
      case "mcpToolCall":
      case "dynamicToolCall":
      case "functionCallOutput":
        toolCalls += 1;
        touch("tool");
        break;
      case "webSearch":
        webSearches += 1;
        touch("webSearch");
        break;
      case "collabAgentToolCall":
      case "subAgentActivity":
        collabs += 1;
        touch("collab");
        break;
      case "workflowQuestion":
        if (isPendingStep(item)) awaitingInput = item;
        questionCalls++;
        questions += item.questions.length;
        touch("questions");
        break;
      case "workflowPlan":
        taskPlans++;
        taskPlanTitle = planTitle(item);
        touch("taskPlan");
        break;
      case "workflowApproval":
        if (isPendingStep(item)) awaitingInput = item;
        approvals++;
        touch("approvals");
        break;
      case "plan":
        plans += 1;
        touch("plan");
        break;
      default:
        other += 1;
        touch("other");
        break;
    }
  }

  const categoryPhrases: Array<{ readonly count: number; readonly text: string }> = [];
  for (const key of order) {
    switch (key) {
      case "edit":
        if (editedFiles.size > 0) {
          categoryPhrases.push({ count: editedFiles.size, text: `更新了 ${editedFiles.size} 个文件` });
        }
        break;
      case "browse":
        if (listDirs.size > 0) {
          categoryPhrases.push({ count: listDirs.size, text: `浏览了 ${listDirs.size} 个目录` });
        }
        break;
      case "read":
        if (readFiles.size > 0) {
          categoryPhrases.push({ count: readFiles.size, text: `读取了 ${readFiles.size} 个文件` });
        }
        break;
      case "search":
        if (searches > 0) {
          categoryPhrases.push({ count: searches, text: `搜索了 ${searches} 次` });
        }
        break;
      case "command":
        if (commands > 0) {
          categoryPhrases.push({ count: commands, text: `运行了 ${commands} 条命令` });
        }
        break;
      case "webSearch":
        if (webSearches > 0) {
          categoryPhrases.push({ count: webSearches, text: `搜索了 ${webSearches} 次网页` });
        }
        break;
      case "tool":
        if (toolCalls > 0) {
          categoryPhrases.push({ count: toolCalls, text: `调用了 ${toolCalls} 个工具` });
        }
        break;
      case "imageView":
        if (imageViews > 0) {
          categoryPhrases.push({ count: imageViews, text: `查看了 ${imageViews} 张图片` });
        }
        break;
      case "imageGen":
        if (imageGenerations > 0) {
          categoryPhrases.push({ count: imageGenerations, text: `生成了 ${imageGenerations} 张图片` });
        }
        break;
      case "collab":
        if (collabs > 0) {
          categoryPhrases.push({ count: collabs, text: `执行了 ${collabs} 次协作` });
        }
        break;
      case "questions":
        categoryPhrases.push({ count: questionCalls, text: `询问了你 ${questions} 个问题` });
        break;
      case "taskPlan":
        categoryPhrases.push({ count: taskPlans, text: taskPlans === 1 ? taskPlanTitle : `更新了 ${taskPlans} 次任务计划` });
        break;
      case "approvals":
        categoryPhrases.push({ count: approvals, text: `发起了 ${approvals} 次确认` });
        break;
      case "plan":
        if (plans > 0) {
          categoryPhrases.push({ count: plans, text: plans === 1 ? "制定了计划" : `制定了 ${plans} 份计划` });
        }
        break;
      case "other":
        if (other > 0) {
          categoryPhrases.push({ count: other, text: `执行了 ${other} 项操作` });
        }
        break;
    }
  }

  const totalOps = categoryPhrases.reduce((sum, entry) => sum + entry.count, 0);
  const completedActionsLabel = categoryPhrases.length > 2
    ? `完成了 ${totalOps} 项操作`
    : categoryPhrases.length > 0
      ? categoryPhrases.map((entry) => entry.text).join("，")
      : null;

  const waitingForUser = isWaitingForUser || awaitingInput !== undefined;
  const formattedDuration = formatBlockDuration(durationMs);

  // 1. 封口但仍有后台命令运行
  if (runningCommandCount > 0 && !workRunning) {
    return {
      additions,
      deletions,
      durationText: formattedDuration,
      failedCount,
      hasError: false,
      isRunning: true,
      isWaitingForUser: waitingForUser,
      label: waitingForUser ? "等待你确认" : `${runningCommandCount} 个命令正在运行`,
    };
  }

  // 2. 运行中的过程块
  if (workRunning) {
    if (runningCommandCount > 1 && !waitingForUser) {
      return {
        additions,
        deletions,
        durationText: formattedDuration,
        failedCount,
        hasError: false,
        isRunning: true,
        isWaitingForUser: false,
        label: `${runningCommandCount} 个命令正在运行`,
      };
    }
    if (awaitingInput !== undefined) {
      return {
        additions,
        deletions,
        durationText: formattedDuration,
        failedCount,
        hasError: false,
        isRunning: true,
        isWaitingForUser: true,
        label: activeProcessItemTitle(awaitingInput),
      };
    }
    if (waitingForUser) {
      return {
        additions,
        deletions,
        durationText: formattedDuration,
        failedCount,
        hasError: false,
        isRunning: true,
        isWaitingForUser: true,
        label: "等待你确认",
      };
    }
    const activeItem = items.findLast(isPendingStep);
    if (activeItem !== undefined) {
      return {
        additions,
        deletions,
        durationText: formattedDuration,
        failedCount,
        hasError: false,
        isRunning: true,
        isWaitingForUser: false,
        label: activeProcessItemTitle(activeItem),
      };
    }
    const lastItem = items.at(-1);
    if (lastItem?.type === "reasoning") {
      return {
        additions,
        deletions,
        durationText: formattedDuration,
        failedCount,
        hasError: false,
        isRunning: true,
        isWaitingForUser: false,
        label: "正在思考",
      };
    }
    return {
      additions,
      deletions,
      durationText: formattedDuration,
      failedCount,
      hasError: false,
      isRunning: true,
      isWaitingForUser: false,
      label: completedActionsLabel ?? "正在处理",
    };
  }

  // 3. 历史回合未加载详情的占位入口
  if (deferredPlaceholder && items.length === 0) {
    return {
      additions: 0,
      deletions: 0,
      durationText: formattedDuration,
      failedCount: 0,
      hasError: turnFailed,
      isRunning: false,
      isWaitingForUser: false,
      label: status === "interrupted" ? "已停止" : "查看处理过程",
    };
  }

  // 4. 停止态保留停止语义
  if (status === "interrupted") {
    const detail = completedActionsLabel ?? (reasoningCount > 0 ? "已思考" : null);
    return {
      additions,
      deletions,
      durationText: formattedDuration,
      failedCount,
      hasError: failedCount > 0,
      isRunning: false,
      isWaitingForUser: false,
      label: detail === null ? "已停止" : `已停止 · ${detail}`,
    };
  }

  // 5. 仅思考
  if (completedActionsLabel === null && reasoningCount > 0) {
    return {
      additions: 0,
      deletions: 0,
      durationText: null,
      failedCount,
      hasError,
      isRunning: false,
      isWaitingForUser: false,
      label: formattedDuration === null ? "已思考" : `思考了 ${formattedDuration}`,
    };
  }

  // 6. 工具/混合操作完成摘要
  return {
    additions,
    deletions,
    durationText: formattedDuration,
    failedCount,
    hasError,
    isRunning: false,
    isWaitingForUser: false,
    label: completedActionsLabel ?? (turnFailed ? "执行失败" : "已完成"),
  };
}

export function summarizeWorkProcessGroup({
  durationMs,
  segments,
  status,
}: {
  readonly durationMs: number | null;
  readonly segments: readonly TurnSegment[];
  readonly status: ThreadTurn["status"];
}): WorkProcessGroupSummary {
  let commentaryCount = 0;
  let processBlockCount = 0;
  let additions = 0;
  let deletions = 0;
  let failedCount = 0;
  let runningCommandCount = 0;

  for (const segment of segments) {
    if (segment.type === "item") {
      if (isCommentaryMessage(segment.item)) {
        commentaryCount += 1;
      }
      continue;
    }
    processBlockCount += 1;
    for (const item of segment.items) {
      if (item.type === "commandExecution" && item.status === "inProgress") {
        runningCommandCount += 1;
      }
      if (isItemFailed(item)) {
        failedCount += 1;
      }
      if (item.type === "fileChange") {
        for (const change of item.changes) {
          const stats = fileChangeStats(change);
          if (stats !== null) {
            additions += stats.additions;
            deletions += stats.deletions;
          }
        }
      }
    }
  }

  const durationText = formatBlockDuration(durationMs);
  const label = durationText !== null
    ? status === "interrupted"
      ? `已停止 · 已工作 ${durationText}`
      : status === "failed"
        ? `工作失败 · ${durationText}`
        : `已工作 ${durationText}`
    : status === "interrupted"
      ? "已停止"
      : status === "failed"
        ? "工作失败"
        : "工作过程";

  return {
    additions,
    commentaryCount,
    deletions,
    durationText,
    failedCount,
    hasError: failedCount > 0 || status === "failed",
    label,
    processBlockCount,
    runningCommandCount,
  };
}
