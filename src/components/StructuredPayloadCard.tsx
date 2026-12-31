import { memo, useEffect, useId, useMemo, useRef, useState } from "react";

import {
  formatJsonPayload,
  tokenizeJsonLines,
  type JsonTokenLines,
} from "../content/jsonPayload";
import type { TextPreviewRequest } from "./FilePreviewDialog";
import { CheckIcon, ChevronDownIcon, CopyIcon, MaximizeIcon } from "./SidebarIcons";
import styles from "./StructuredPayloadCard.module.css";

export const DEFAULT_PAYLOAD_COLLAPSED_LINES = 14;
const COPY_FEEDBACK_MS = 1_500;

interface StructuredPayloadCardBaseProps {
  readonly label: string;
  readonly copyLabel?: string;
  readonly maxCollapsedLines?: number;
  readonly compact?: boolean;
  readonly onOpenPreview?: (request: TextPreviewRequest) => void;
}

export type StructuredPayloadCardProps =
  | (StructuredPayloadCardBaseProps & {
      readonly value: unknown;
      readonly redact?: boolean;
      readonly text?: never;
    })
  | (StructuredPayloadCardBaseProps & {
      readonly text: string;
      readonly value?: never;
      readonly redact?: never;
    });

export const StructuredPayloadCard = memo(function StructuredPayloadCard(
  props: StructuredPayloadCardProps,
) {
  const {
    compact = false,
    copyLabel,
    label,
    maxCollapsedLines = DEFAULT_PAYLOAD_COLLAPSED_LINES,
    onOpenPreview,
  } = props;
  const isTextMode = "text" in props && props.text !== undefined;
  const textValue = isTextMode ? props.text : undefined;
  const jsonValue = isTextMode ? undefined : props.value;
  const shouldRedact = isTextMode ? false : (props.redact ?? true);

  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const codeId = useId();

  useEffect(() => () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
  }, []);

  const payload = useMemo(() => {
    if (textValue !== undefined) {
      const normalized = textValue.replace(/\r\n?/gu, "\n");
      const plainLines = normalized.split("\n");
      return {
        copyText: normalized,
        lineCount: plainLines.length,
        plainLines,
        tokenLines: null as JsonTokenLines | null,
      };
    }
    const serialized = formatJsonPayload(jsonValue, { redact: shouldRedact });
    const tokenLines = tokenizeJsonLines(serialized);
    return {
      copyText: serialized,
      lineCount: tokenLines.length,
      plainLines: null as readonly string[] | null,
      tokenLines,
    };
  }, [jsonValue, shouldRedact, textValue]);

  const collapsible =
    maxCollapsedLines > 0 && payload.lineCount > maxCollapsedLines;
  const collapsed = collapsible && !expanded;
  const visibleLineCount = collapsed ? maxCollapsedLines : payload.lineCount;
  const resolvedCopyLabel = copyLabel ?? `复制${label}`;

  const handleCopy = () => {
    void copyToClipboard(payload.copyText).then((success) => {
      if (!success) {
        return;
      }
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
      aria-label={label}
      className={compact ? `${styles.card} ${styles.compact}` : styles.card}
      data-collapsed={collapsed}
    >
      <header className={styles.header}>
        <div className={styles.heading}>
          <span className={styles.title}>{label}</span>
          <span className={styles.meta}>{payload.lineCount} 行</span>
        </div>
        <div className={styles.headerActions}>
          <button
            aria-label={copied ? `已${resolvedCopyLabel}` : resolvedCopyLabel}
            className={styles.copyButton}
            data-copied={copied}
            onClick={handleCopy}
            type="button"
          >
            {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
            <span>{copied ? "已复制" : "复制"}</span>
          </button>
          {onOpenPreview !== undefined && (collapsible || payload.lineCount > 1) ? (
            <button
              aria-label={`放大查看${label}`}
              className={styles.iconButton}
              onClick={() =>
                onOpenPreview({
                  type: "text",
                  title: label,
                  text: payload.copyText,
                  language: isTextMode ? null : "json",
                })
              }
              title="放大查看"
              type="button"
            >
              <MaximizeIcon size={13} />
            </button>
          ) : null}
        </div>
        <span aria-live="polite" className={styles.visuallyHidden}>
          {copied ? `已${resolvedCopyLabel}` : ""}
        </span>
      </header>
      <div className={styles.body}>
        <pre className={styles.code} id={codeId}>
          <code>
            {payload.tokenLines !== null
              ? renderJsonLines(payload.tokenLines, visibleLineCount)
              : renderPlainLines(payload.plainLines ?? [], visibleLineCount)}
          </code>
        </pre>
        {collapsed ? <div aria-hidden="true" className={styles.fade} /> : null}
      </div>
      {collapsible ? (
        <button
          aria-controls={codeId}
          aria-expanded={expanded}
          className={styles.toggleButton}
          onClick={() => setExpanded((current) => !current)}
          type="button"
        >
          <span>{expanded ? "收起" : `展开全部 ${payload.lineCount} 行`}</span>
          <span aria-hidden="true" className={styles.toggleChevron}>
            <ChevronDownIcon size={12} />
          </span>
        </button>
      ) : null}
    </section>
  );
});

function renderJsonLines(lines: JsonTokenLines, limit: number) {
  const count = Math.min(limit, lines.length);
  const rendered = [];
  for (let lineIndex = 0; lineIndex < count; lineIndex += 1) {
    const line = lines[lineIndex]!;
    rendered.push(
      <span className={styles.line} key={lineIndex}>
        {line.map((token, tokenIndex) =>
          token.kind === "plain" ? (
            token.text
          ) : (
            <span
              className={styles.token}
              data-token={token.kind}
              key={tokenIndex}
            >
              {token.text}
            </span>
          ),
        )}
        {lineIndex < count - 1 ? "\n" : null}
      </span>,
    );
  }
  return rendered;
}

function renderPlainLines(lines: readonly string[], limit: number) {
  const count = Math.min(limit, lines.length);
  const rendered = [];
  for (let lineIndex = 0; lineIndex < count; lineIndex += 1) {
    rendered.push(
      <span className={styles.line} key={lineIndex}>
        {lines[lineIndex]}
        {lineIndex < count - 1 ? "\n" : null}
      </span>,
    );
  }
  return rendered;
}

async function copyToClipboard(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}
