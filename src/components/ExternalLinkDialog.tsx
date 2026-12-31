import { useEffect, useId, useRef, useState } from "react";

import type { ExtractedLink } from "../content/linkResolver";
import { useModalLayer } from "./modalStack";
import { isEscapeDismissal, isFocusTraversal } from "./keyboardEvents";
import { closingLayerProps, usePresenceValue } from "./usePresence";
import overlayMotion from "./OverlayMotion.module.css";
import styles from "./DeleteDialog.module.css";

export function ExternalLinkDialog({
  error,
  link,
  opening,
  onCancel,
  onConfirm,
}: {
  readonly error: string | null;
  readonly link: ExtractedLink | null;
  readonly opening: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: (trustDomain: boolean) => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const [trustDomain, setTrustDomain] = useState(false);
  const [copyState, setCopyState] = useState<
    "idle" | "copying" | "copied" | "error"
  >("idle");
  const isTopmostModal = useModalLayer(link !== null);
  const presence = usePresenceValue(link);
  const activeLink = presence.value;

  useEffect(() => {
    if (link === null) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setTrustDomain(false);
    setCopyState("idle");
    cancelRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [link]);

  const copyUrl = async () => {
    if (link === null || copyState === "copying") {
      return;
    }
    setCopyState("copying");
    try {
      await navigator.clipboard.writeText(link.url);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  };

  useEffect(() => {
    if (link === null) return;
    const handler = (event: KeyboardEvent) => {
      if (!isTopmostModal()) {
        return;
      }
      if (isEscapeDismissal(event) && !opening) {
        event.preventDefault();
        onCancel();
        return;
      }
      if (!isFocusTraversal(event) || dialogRef.current === null) {
        return;
      }
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )];
      const first = focusable[0];
      const last = focusable.at(-1);
      if (first === undefined || last === undefined) {
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isTopmostModal, link, onCancel, opening]);

  if (!presence.mounted || activeLink === null) return null;
  return (
    <div
      className={`${styles.backdrop} ${overlayMotion.backdrop}`}
      {...closingLayerProps(presence.closing)}
      onAnimationEnd={presence.onAnimationEnd}
      onClick={(event) => {
        if (!presence.closing && event.target === event.currentTarget && !opening) onCancel();
      }}
    >
      <section
        aria-describedby={presence.closing ? undefined : descriptionId}
        aria-labelledby={presence.closing ? undefined : titleId}
        aria-modal={presence.closing ? undefined : "true"}
        className={`${styles.dialog} ${overlayMotion.dialogCompact}`}
        data-closing={presence.closing ? "true" : undefined}
        ref={dialogRef}
        role={presence.closing ? undefined : "dialog"}
      >
        <div className={styles.content}>
          <div aria-hidden="true" className={styles.icon}>↗</div>
          <div>
            <h2 id={titleId}>在系统浏览器中打开网页？</h2>
            <div id={descriptionId}>
              <p className={styles.detail}>域名：{activeLink.domain}</p>
              <p className={styles.url}>{activeLink.url}</p>
              <label className={styles.checkbox}><input checked={trustDomain} onChange={(event) => setTrustDomain(event.target.checked)} type="checkbox" />本次运行期间信任此域名</label>
            </div>
          </div>
        </div>
        {error === null ? null : (
          <div className={styles.error} role="alert">{error}</div>
        )}
        {copyState === "error" ? (
          <div className={styles.error} role="alert">
            无法复制网址，请手动选择上方网址
          </div>
        ) : null}
        <div className={styles.actions}>
          <button
            disabled={opening || copyState === "copying"}
            onClick={() => void copyUrl()}
            type="button"
          >
            {copyState === "copying"
              ? "正在复制"
              : copyState === "copied"
                ? "已复制"
                : "复制网址"}
          </button>
          <button disabled={opening} onClick={onCancel} ref={cancelRef} type="button">取消</button>
          <button className={styles.primaryButton} disabled={opening} onClick={() => onConfirm(trustDomain)} type="button">{opening ? "正在打开" : "打开网页"}</button>
        </div>
      </section>
    </div>
  );
}
