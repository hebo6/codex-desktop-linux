import { isTauri } from "@tauri-apps/api/core";
import { useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";

import type { FileClient } from "../appServer";
import { useColorScheme } from "../content/useColorScheme";
import { loadVisualization, type Visualization } from "../content/visualization";
import bootstrap from "../content/visualize-bootstrap.html?raw";
import template from "../content/visualize.html?raw";
import { MarkdownFileContext } from "./MarkdownFileContext";
import { isEscapeDismissal } from "./keyboardEvents";
import { useModalLayer } from "./modalStack";
import styles from "./VisualizationPreview.module.css";

type Result = {
  readonly client: FileClient | null;
  readonly cwd: string | null;
  readonly attempt: number;
} & (
  | { readonly fragment: string; readonly error: null }
  | { readonly fragment: null; readonly error: string }
);

function Loading() {
  return <div className={styles.status} role="status"><span className={styles.spinner} />正在加载可视化…</div>;
}

export function VisualizationPreview({ visualization }: { readonly visualization: Visualization }) {
  const { client, cwd } = useContext(MarkdownFileContext);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const current = result?.client === client && result.cwd === cwd && result.attempt === attempt ? result : null;

  useEffect(() => {
    let disposed = false;
    void loadVisualization(visualization.path, client, cwd).then(
      (fragment) => {
        if (!disposed) setResult({ client, cwd, attempt, fragment, error: null });
      },
      (error: unknown) => {
        if (disposed) return;
        const reason = error instanceof Error ? error.message : typeof error === "string" ? error : "读取文件失败";
        setResult({ client, cwd, attempt, fragment: null, error: reason });
      },
    );
    return () => { disposed = true; };
  }, [visualization.path, client, cwd, attempt]);

  if (!current) return <Loading />;
  if (current.error !== null) {
    return (
      <div className={styles.status}>
        <span role="alert">无法加载可视化 · {current.error}</span>
        <button className={styles.button} type="button" onClick={() => setAttempt((value) => value + 1)}>重试</button>
      </div>
    );
  }
  return (
    <VisualizationFrame
      fragment={current.fragment}
      onError={(error) => setResult({ ...current, fragment: null, error })}
      visualization={visualization}
    />
  );
}

function VisualizationFrame({ fragment, onError, visualization }: {
  readonly fragment: string;
  readonly onError: (message: string) => void;
  readonly visualization: Visualization;
}) {
  const theme = useColorScheme();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [placeholder, setPlaceholder] = useState(0);
  const isTopmost = useModalLayer(expanded);

  // 在同一 DOM 位置进出顶层，保留片段的交互状态和原有消息占位
  function toggle() {
    const dialog = dialogRef.current;
    if (!dialog || (expanded && !isTopmost())) return;
    if (!expanded) setPlaceholder(dialog.offsetHeight);
    dialog.close();
    if (expanded) dialog.show();
    else dialog.showModal();
    toggleRef.current?.focus({ preventScroll: true });
    setExpanded(!expanded);
  }

  const initialize = useEffectEvent((port: MessagePort) => {
    const html = template
      .replace('data-theme="light"', 'data-theme="' + theme + '"')
      .replace("<!--VISUALIZE_FRAGMENT-->", () => fragment);
    port.postMessage(html);
    port.close();
  });
  const fail = useEffectEvent(onError);
  const escape = useEffectEvent(() => {
    if (expanded && isTopmost()) toggle();
  });
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let initialized = false;
    const timer = window.setTimeout(() => fail("预览启动超时"), 20_000);
    const receive = (event: MessageEvent) => {
      if (!event.source || event.source !== frame.contentWindow || event.origin !== "null") return;
      const data = event.data;
      if (!initialized) {
        if (data?.type !== "visualize:init" || !event.ports[0]) return;
        initialized = true;
        initialize(event.ports[0]);
        return;
      }
      if (data?.type === "visualize:resize" && Number.isFinite(data.height) && data.height > 0) {
        window.clearTimeout(timer);
        setHeight(Math.min(8192, Math.ceil(data.height)));
      } else if (data?.type === "visualize:error") {
        fail("预览脚本或资源加载失败");
      } else if (data?.type === "visualize:escape") {
        escape();
      }
    };
    window.addEventListener("message", receive);
    return () => {
      window.removeEventListener("message", receive);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    frameRef.current?.contentWindow?.postMessage({ type: "visualize:theme", theme }, "*");
  }, [theme]);

  return (
    <div className={styles.wrapper} style={expanded ? { height: placeholder } : undefined}>
      <dialog
        aria-label={visualization.title}
        aria-modal={expanded || undefined}
        className={styles.frame}
        data-wide={visualization.wide}
        onCancel={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (!expanded || !isTopmost() || !isEscapeDismissal(event.nativeEvent)) return;
          event.preventDefault();
          event.stopPropagation();
          toggle();
        }}
        open
        ref={dialogRef}
      >
        {height === null ? <Loading /> : (
          <header>
            <span>{visualization.title}</span>
            <button className={styles.button} ref={toggleRef} type="button" onClick={toggle}>
              {expanded ? "退出全屏" : "全屏查看"}
            </button>
          </header>
        )}
        <iframe
          ref={frameRef}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts"
          title={visualization.title}
          style={{ height: height ?? 0, visibility: height === null ? "hidden" : "visible" }}
          {...(isTauri() ? { src: "visualize://localhost/" } : { srcDoc: bootstrap })}
        />
      </dialog>
    </div>
  );
}
