import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ansiLinePlainText,
  parseAnsiOutputLines,
  type AnsiOutputLine,
  type AnsiTextToken,
} from "../content/ansiOutput";
import type { SyntaxLanguage } from "../content/syntaxLanguages";
import { AnsiLinesOutput } from "./AnsiCommandOutput";
import type { TextPreviewRequest } from "./FilePreviewDialog";
import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  MaximizeIcon,
} from "./SidebarIcons";
import styles from "./WorkflowCodeCard.module.css";

export const COMMAND_INLINE_MAX_LINES = 10;
export const COMMAND_LONG_SINGLE_LINE_CHARS = 120;
export const OUTPUT_PREVIEW_LINES = 8;
export const OUTPUT_INLINE_MAX_LINES = 25;
export const OUTPUT_LONG_LINE_CHARS = 400;
export const OUTPUT_PREVIEW_MAX_CHARS = 1_600;
export const OUTPUT_INLINE_MAX_CHARS = 4_000;

const COMMAND_SCROLL_CHARS = 1_200;
const COPY_FEEDBACK_MS = 1_500;

export interface WorkflowCommandSection {
  readonly text: string;
  readonly title?: string;
  readonly subtitle?: string | null;
}

export interface WorkflowOutputSection {
  readonly text: string;
  readonly ansi?: boolean;
  readonly previewMode?: "tail" | "head";
  readonly label?: string;
  readonly title?: string;
  readonly subtitle?: string | null;
  readonly language?: SyntaxLanguage | null;
}

export interface WorkflowCodeCardProps {
  readonly command?: WorkflowCommandSection | null;
  readonly output?: WorkflowOutputSection | null;
  readonly onOpenPreview?: (request: TextPreviewRequest) => void;
}

export interface OutputPreviewModel {
  readonly ansiLines: readonly AnsiOutputLine[] | null;
  readonly plainLines: readonly string[];
  readonly previewAnsiLines: readonly AnsiOutputLine[] | null;
  readonly previewPlainLines: readonly string[];
  readonly copyText: string;
  readonly totalLines: number;
  readonly omittedLines: number;
  readonly exceedsPreview: boolean;
  readonly usesScrollOnExpand: boolean;
}

export function buildOutputPreviewModel(
  text: string,
  ansi: boolean,
  previewMode: "tail" | "head",
): OutputPreviewModel {
  const ansiLines = ansi ? parseAnsiOutputLines(text) : null;
  const plainLines = ansiLines !== null
    ? ansiLines.map(ansiLinePlainText)
    : splitPlainLines(text);
  const copyText = ansiLines !== null ? plainLines.join("\n") : text;
  const totalLines = plainLines.length;
  const totalChars = copyText.length;
  let maxLineChars = 0;
  for (const line of plainLines) {
    if (line.length > maxLineChars) {
      maxLineChars = line.length;
    }
  }
  const hasLongLine = maxLineChars > OUTPUT_LONG_LINE_CHARS;
  const exceedsPreview =
    totalLines > OUTPUT_PREVIEW_LINES ||
    totalChars > OUTPUT_PREVIEW_MAX_CHARS ||
    hasLongLine;
  const usesScrollOnExpand =
    totalLines > OUTPUT_INLINE_MAX_LINES ||
    totalChars > OUTPUT_INLINE_MAX_CHARS ||
    hasLongLine;

  if (!exceedsPreview) {
    return {
      ansiLines,
      plainLines,
      previewAnsiLines: ansiLines,
      previewPlainLines: plainLines,
      copyText,
      totalLines,
      omittedLines: 0,
      exceedsPreview: false,
      usesScrollOnExpand,
    };
  }

  if (previewMode === "tail") {
    const startLine = Math.max(0, totalLines - OUTPUT_PREVIEW_LINES);
    const omittedLines = startLine;
    const rawPlainSlice = plainLines.slice(startLine);
    const previewPlainLines = clampPlainTail(rawPlainSlice, OUTPUT_PREVIEW_MAX_CHARS);
    const previewAnsiLines = ansiLines === null
      ? null
      : clampAnsiTail(ansiLines.slice(startLine), OUTPUT_PREVIEW_MAX_CHARS);
    return {
      ansiLines,
      plainLines,
      previewAnsiLines,
      previewPlainLines,
      copyText,
      totalLines,
      omittedLines,
      exceedsPreview: true,
      usesScrollOnExpand,
    };
  }

  const endLine = Math.min(totalLines, OUTPUT_PREVIEW_LINES);
  const omittedLines = Math.max(0, totalLines - endLine);
  const rawPlainSlice = plainLines.slice(0, endLine);
  const previewPlainLines = clampPlainHead(rawPlainSlice, OUTPUT_PREVIEW_MAX_CHARS);
  const previewAnsiLines = ansiLines === null
    ? null
    : clampAnsiHead(ansiLines.slice(0, endLine), OUTPUT_PREVIEW_MAX_CHARS);
  return {
    ansiLines,
    plainLines,
    previewAnsiLines,
    previewPlainLines,
    copyText,
    totalLines,
    omittedLines,
    exceedsPreview: true,
    usesScrollOnExpand,
  };
}

export const WorkflowCodeCard = memo(function WorkflowCodeCard({
  command = null,
  output = null,
  onOpenPreview,
}: WorkflowCodeCardProps) {
  const hasCommand = command !== null && command.text.trim().length > 0;
  const hasOutput = output !== null && output.text.trim().length > 0;
  if (!hasCommand && !hasOutput) {
    return null;
  }

  return (
    <div
      className={styles.card}
      data-segmented={hasCommand && hasOutput ? "true" : undefined}
      data-workflow-code-card
    >
      {hasCommand ? (
        <CommandSegment
          command={command}
          {...(onOpenPreview === undefined ? {} : { onOpenPreview })}
        />
      ) : null}
      {hasOutput ? (
        <OutputSegment
          hasPrecedingCommand={hasCommand}
          output={output}
          {...(onOpenPreview === undefined ? {} : { onOpenPreview })}
        />
      ) : null}
    </div>
  );
});

function CommandSegment({
  command,
  onOpenPreview,
}: {
  readonly command: WorkflowCommandSection;
  readonly onOpenPreview?: (request: TextPreviewRequest) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const [copied, setCopied] = useState(false);
  const inlineRef = useRef<HTMLElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const bodyId = useId();

  useEffect(() => () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
  }, []);

  const parsed = useMemo(() => {
    const normalized = command.text.replace(/\r\n?/gu, "\n").replace(/\n$/u, "");
    const lines = normalized.split("\n");
    const lineCount = lines.length;
    const firstLine = lines[0] ?? "";
    const isMultiline = lineCount > 1;
    const scrollableOnExpand =
      lineCount > COMMAND_INLINE_MAX_LINES || normalized.length > COMMAND_SCROLL_CHARS;
    const canFullscreen =
      lineCount > COMMAND_INLINE_MAX_LINES ||
      normalized.length > COMMAND_LONG_SINGLE_LINE_CHARS;
    return {
      canFullscreen,
      firstLine,
      isMultiline,
      lineCount,
      normalized,
      scrollableOnExpand,
    };
  }, [command.text]);

  const measureOverflow = useCallback(() => {
    const element = inlineRef.current;
    if (element === null) return;
    const next = element.scrollWidth > element.clientWidth;
    setOverflowing((current) => (current === next ? current : next));
  }, []);

  useLayoutEffect(() => {
    if (!expanded) {
      measureOverflow();
    }
  }, [expanded, measureOverflow, parsed.firstLine]);

  useEffect(() => {
    if (expanded || inlineRef.current === null) return;
    const element = inlineRef.current;
    const observer = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(measureOverflow);
    observer?.observe(element);
    window.addEventListener("resize", measureOverflow);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measureOverflow);
    };
  }, [expanded, measureOverflow]);

  const collapsible =
    parsed.isMultiline ||
    overflowing ||
    parsed.firstLine.length > COMMAND_LONG_SINGLE_LINE_CHARS;
  const showFullscreen =
    onOpenPreview !== undefined && (parsed.canFullscreen || overflowing);

  const handleCopy = () => {
    void copyToClipboard(command.text).then((success) => {
      if (!success) return;
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, COPY_FEEDBACK_MS);
    });
  };

  return (
    <section
      aria-label="命令"
      className={styles.commandSection}
      data-command-section
      data-expanded={expanded}
    >
      <div className={styles.commandHeader}>
        <span aria-hidden="true" className={styles.commandPrompt}>$</span>
        {expanded ? (
          <span className={styles.commandLabel}>命令</span>
        ) : (
          <code
            className={styles.commandInline}
            data-truncated={collapsible ? "true" : undefined}
            ref={inlineRef}
          >
            {parsed.firstLine}
          </code>
        )}
        <div className={styles.segmentActions}>
          {parsed.isMultiline ? (
            <span className={styles.lineMeta}>{parsed.lineCount} 行</span>
          ) : null}
          {collapsible ? (
            <button
              aria-controls={bodyId}
              aria-expanded={expanded}
              className={styles.actionButton}
              onClick={() => setExpanded((current) => !current)}
              type="button"
            >
              <span>{expanded ? "收起" : "展开"}</span>
            </button>
          ) : null}
          <button
            aria-label={copied ? "已复制命令" : "复制命令"}
            className={styles.actionButton}
            data-copied={copied}
            onClick={handleCopy}
            type="button"
          >
            {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
            <span>{copied ? "已复制" : "复制"}</span>
          </button>
          {showFullscreen ? (
            <button
              aria-label="放大查看命令"
              className={styles.iconButton}
              onClick={() =>
                onOpenPreview({
                  type: "text",
                  title: command.title ?? "命令详情",
                  subtitle: command.subtitle ?? null,
                  text: command.text,
                  language: "bash",
                })
              }
              title="放大查看"
              type="button"
            >
              <MaximizeIcon size={13} />
            </button>
          ) : null}
          <span aria-live="polite" className={styles.visuallyHidden}>
            {copied ? "已复制命令" : ""}
          </span>
        </div>
      </div>
      {collapsible && expanded ? (
        <div className={styles.commandDrawer} data-stage-enter>
          <pre
            className={styles.commandBody}
            data-scrollable={parsed.scrollableOnExpand}
            id={bodyId}
          >
            <code>{parsed.normalized}</code>
          </pre>
        </div>
      ) : null}
    </section>
  );
}

function OutputSegment({
  hasPrecedingCommand,
  output,
  onOpenPreview,
}: {
  readonly hasPrecedingCommand: boolean;
  readonly output: WorkflowOutputSection;
  readonly onOpenPreview?: (request: TextPreviewRequest) => void;
}) {
  const previewMode = output.previewMode ?? "tail";
  const isAnsi = output.ansi === true;
  const label = output.label ?? "输出";
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const copyTimerRef = useRef<number | null>(null);
  const bodyId = useId();

  useEffect(() => () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
  }, []);

  const model = useMemo(
    () => buildOutputPreviewModel(output.text, isAnsi, previewMode),
    [isAnsi, output.text, previewMode],
  );

  const collapsed = model.exceedsPreview && !expanded;
  const expandedMode = !expanded
    ? "preview"
    : model.usesScrollOnExpand
      ? "scroll"
      : "inline";

  useLayoutEffect(() => {
    if (
      expanded &&
      model.usesScrollOnExpand &&
      previewMode === "tail" &&
      bodyRef.current !== null
    ) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [expanded, model.usesScrollOnExpand, previewMode]);

  const handleCopy = () => {
    void copyToClipboard(model.copyText).then((success) => {
      if (!success) return;
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, COPY_FEEDBACK_MS);
    });
  };

  const openFullscreen = () => {
    onOpenPreview?.({
      type: "text",
      title: output.title ?? label,
      subtitle: output.subtitle ?? null,
      text: output.text,
      ansi: isAnsi,
      language: output.language ?? null,
    });
  };

  const noticeText = collapsed
    ? previewMode === "tail"
      ? model.omittedLines > 0
        ? `上方省略 ${model.omittedLines} 行 · ${model.usesScrollOnExpand ? "查看全部" : "展开"}`
        : "上方省略部分输出 · 展开"
      : model.omittedLines > 0
        ? `下方还有 ${model.omittedLines} 行 · ${model.usesScrollOnExpand ? "查看全部" : "展开"}`
        : "下方还有更多内容 · 展开"
    : `收起（共 ${model.totalLines} 行）`;

  const noticeBar = model.exceedsPreview ? (
    <button
      aria-controls={bodyId}
      aria-expanded={expanded}
      className={styles.noticeBar}
      data-position={previewMode === "tail" ? "top" : "bottom"}
      onClick={() => setExpanded((current) => !current)}
      type="button"
    >
      <span>{noticeText}</span>
      <span
        aria-hidden="true"
        className={styles.noticeChevron}
        data-rotated={
          (previewMode === "tail" && !expanded) ||
          (previewMode === "head" && expanded)
            ? "true"
            : undefined
        }
      >
        <ChevronDownIcon size={12} />
      </span>
    </button>
  ) : null;

  const visibleAnsiLines = collapsed ? model.previewAnsiLines : model.ansiLines;
  const visiblePlainLines = collapsed ? model.previewPlainLines : model.plainLines;
  const showFullscreenButton =
    onOpenPreview !== undefined && (model.exceedsPreview || model.totalLines > 1);

  return (
    <section
      aria-label={label}
      className={styles.outputSection}
      data-collapsed={collapsed}
      data-expanded-mode={expandedMode}
      data-has-command={hasPrecedingCommand ? "true" : undefined}
      data-output-section
      data-preview-mode={previewMode}
    >
      {previewMode === "tail" ? noticeBar : null}
      <div className={styles.outputViewport}>
        <div
          className={styles.outputActions}
          data-always-visible={expanded ? "true" : undefined}
        >
          <button
            aria-label={copied ? `已复制${label}` : `复制${label}`}
            className={styles.floatingAction}
            data-copied={copied}
            onClick={handleCopy}
            title={`复制${label}`}
            type="button"
          >
            {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
          </button>
          {showFullscreenButton ? (
            <button
              aria-label={`放大查看${label}`}
              className={styles.floatingAction}
              onClick={openFullscreen}
              title="放大查看"
              type="button"
            >
              <MaximizeIcon size={12} />
            </button>
          ) : null}
          <span aria-live="polite" className={styles.visuallyHidden}>
            {copied ? `已复制${label}` : ""}
          </span>
        </div>
        <div
          className={styles.outputBody}
          data-fade={collapsed ? (previewMode === "tail" ? "top" : "bottom") : undefined}
          data-mode={expandedMode}
          id={bodyId}
          ref={bodyRef}
        >
          {visibleAnsiLines !== null ? (
            <AnsiLinesOutput className={styles.outputCode} lines={visibleAnsiLines} />
          ) : (
            <pre className={styles.outputCode}>
              <code>{visiblePlainLines.join("\n")}</code>
            </pre>
          )}
        </div>
      </div>
      {previewMode === "head" ? noticeBar : null}
    </section>
  );
}

function splitPlainLines(text: string): readonly string[] {
  const trimmed = text.replace(/(?:\r\n|\r|\n)$/u, "");
  if (trimmed.length === 0) return [];
  return trimmed.replace(/\r\n?/gu, "\n").split("\n");
}

function clampPlainTail(
  lines: readonly string[],
  maxChars: number,
): readonly string[] {
  let budget = maxChars;
  const result: string[] = [];
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index]!;
    if (line.length <= budget) {
      result.push(line);
      budget -= line.length + 1;
    } else if (budget > 0) {
      result.push(line.slice(line.length - budget));
      budget = 0;
      break;
    } else {
      break;
    }
  }
  return result.reverse();
}

function clampPlainHead(
  lines: readonly string[],
  maxChars: number,
): readonly string[] {
  let budget = maxChars;
  const result: string[] = [];
  for (const line of lines) {
    if (line.length <= budget) {
      result.push(line);
      budget -= line.length + 1;
    } else if (budget > 0) {
      result.push(line.slice(0, budget));
      break;
    } else {
      break;
    }
  }
  return result;
}

function clampAnsiTail(
  lines: readonly AnsiOutputLine[],
  maxChars: number,
): readonly AnsiOutputLine[] {
  let budget = maxChars;
  const result: AnsiOutputLine[] = [];
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index]!;
    const lineLen = line.reduce((sum, token) => sum + token.text.length, 0);
    if (lineLen <= budget) {
      result.push(line);
      budget -= lineLen + 1;
    } else if (budget > 0) {
      const clipped: AnsiTextToken[] = [];
      let remaining = budget;
      for (let t = line.length - 1; t >= 0 && remaining > 0; t -= 1) {
        const token = line[t]!;
        if (token.text.length <= remaining) {
          clipped.push(token);
          remaining -= token.text.length;
        } else {
          clipped.push({
            style: token.style,
            text: token.text.slice(token.text.length - remaining),
          });
          remaining = 0;
        }
      }
      result.push(clipped.reverse());
      break;
    } else {
      break;
    }
  }
  return result.reverse();
}

function clampAnsiHead(
  lines: readonly AnsiOutputLine[],
  maxChars: number,
): readonly AnsiOutputLine[] {
  let budget = maxChars;
  const result: AnsiOutputLine[] = [];
  for (const line of lines) {
    const lineLen = line.reduce((sum, token) => sum + token.text.length, 0);
    if (lineLen <= budget) {
      result.push(line);
      budget -= lineLen + 1;
    } else if (budget > 0) {
      const clipped: AnsiTextToken[] = [];
      let remaining = budget;
      for (const token of line) {
        if (remaining <= 0) break;
        if (token.text.length <= remaining) {
          clipped.push(token);
          remaining -= token.text.length;
        } else {
          clipped.push({
            style: token.style,
            text: token.text.slice(0, remaining),
          });
          remaining = 0;
        }
      }
      result.push(clipped);
      break;
    } else {
      break;
    }
  }
  return result;
}

async function copyToClipboard(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}
