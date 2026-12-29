import { useContext, useEffect, useState } from "react";

import type { FileClient } from "../appServer";
import {
  loadMarkdownImage,
  MarkdownImageLoadError,
  type MarkdownImageResource,
} from "../content/markdownImage";
import { useBlobUrl } from "../content/useBlobUrl";
import { MarkdownFileContext } from "./MarkdownFileContext";
import styles from "./SafeMarkdown.module.css";

type ImageLoadResult =
  | {
      readonly client: FileClient | null;
      readonly cwd: string | null;
      readonly status: "loaded";
      readonly image: MarkdownImageResource;
    }
  | {
      readonly client: FileClient | null;
      readonly cwd: string | null;
      readonly status: "missing";
      readonly error: string;
    }
  | {
      readonly client: FileClient | null;
      readonly cwd: string | null;
      readonly status: "error";
      readonly error: string;
    };

export function MarkdownImage({
  source,
  alt,
  title,
  onOpenLink,
  insideLink,
  showLabelInStatus = true,
}: {
  readonly source: string;
  readonly alt: string;
  readonly title?: string;
  readonly onOpenLink?: (target: string) => void;
  readonly insideLink: boolean;
  readonly showLabelInStatus?: boolean;
}) {
  const { client, cwd } = useContext(MarkdownFileContext);
  // 地址变化时重新挂载，旧请求和 Blob 不进入新图片的状态
  return <ImageLoader key={source} source={source} alt={alt} title={title}
    client={client} cwd={cwd} onOpenLink={onOpenLink} insideLink={insideLink}
    showLabelInStatus={showLabelInStatus} />;
}

function ImageLoader({
  source,
  alt,
  title,
  client,
  cwd,
  onOpenLink,
  insideLink,
  showLabelInStatus,
}: {
  readonly source: string;
  readonly alt: string;
  readonly title: string | undefined;
  readonly client: FileClient | null;
  readonly cwd: string | null;
  readonly onOpenLink: ((target: string) => void) | undefined;
  readonly insideLink: boolean;
  readonly showLabelInStatus: boolean;
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<ImageLoadResult | null>(null);
  const current = result?.client === client && result.cwd === cwd ? result : null;
  const label = alt.length === 0 ? "图片" : alt;
  const loadingText = showLabelInStatus ? `正在加载图片：${label}` : "正在加载图片";

  useEffect(() => {
    let disposed = false;
    setResult(null);
    void loadMarkdownImage(source, client, cwd).then(
      (image) => {
        if (!disposed) setResult({ client, cwd, status: "loaded", image });
      },
      (error: unknown) => {
        if (disposed) return;
        if (error instanceof MarkdownImageLoadError && error.kind === "missing") {
          setResult({ client, cwd, status: "missing", error: error.message });
          return;
        }
        setResult({
          client,
          cwd,
          status: "error",
          error: error instanceof Error ? error.message : typeof error === "string" ? error : "无法读取图片",
        });
      },
    );
    return () => { disposed = true; };
  }, [source, client, cwd, attempt]);

  if (current === null) {
    return (
      <span
        className={styles.imageStatus}
        data-image-status="loading"
        role="status"
      >
        {loadingText}
      </span>
    );
  }
  if (current.status === "missing") {
    return (
      <span
        className={styles.imageStatus}
        data-image-status="missing"
        title={title ?? source}
      >
        <span role="status">
          {showLabelInStatus ? `${label}：${current.error}` : current.error}
        </span>
      </span>
    );
  }
  if (current.status === "error") {
    return (
      <span className={styles.imageStatus} data-image-status="error">
        <span role="status">
          {showLabelInStatus ? `${label}：${current.error}` : current.error}
        </span>
        {insideLink ? null : (
          <button onClick={() => setAttempt((value) => value + 1)} type="button">
            重试
          </button>
        )}
      </span>
    );
  }
  const image = current.image;
  return <LoadedImage image={image} label={label} loadingText={loadingText} title={title}
    onError={() => setResult({ client, cwd, status: "error", error: "图片无法解码" })}
    onOpen={insideLink || onOpenLink === undefined ? undefined : () => onOpenLink(image.target)} />;
}

function LoadedImage({ image, label, loadingText, title, onError, onOpen }: {
  readonly image: MarkdownImageResource;
  readonly label: string;
  readonly loadingText: string;
  readonly title: string | undefined;
  readonly onError: () => void;
  readonly onOpen: (() => void) | undefined;
}) {
  const url = useBlobUrl(image.blob);
  if (url === null) {
    return (
      <span
        className={styles.imageStatus}
        data-image-status="loading"
        role="status"
      >
        {loadingText}
      </span>
    );
  }
  const content = <img alt={label} className={styles.image} decoding="async" loading="lazy" onError={onError} src={url} title={title} />;
  return onOpen === undefined ? content : (
    <button aria-label={`查看图片：${label}`} className={styles.imageButton} onClick={onOpen} type="button">{content}</button>
  );
}
