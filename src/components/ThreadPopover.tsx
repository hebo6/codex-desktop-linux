import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

import { isEscapeDismissal } from "./keyboardEvents";
import { CloseIcon } from "./SidebarIcons";
import { closingLayerProps, usePresence } from "./usePresence";
import overlayMotion from "./OverlayMotion.module.css";
import styles from "./ThreadPopover.module.css";

interface ThreadPopoverProps {
  readonly open?: boolean;
  readonly anchor: RefObject<HTMLElement | null>;
  readonly align?: "start" | "end";
  readonly label: string;
  readonly heading: ReactNode;
  readonly section?: string;
  readonly children: ReactNode;
  readonly onClose: () => void;
}

export function ThreadPopover({ open = true, anchor, align = "end", label, heading, section, children, onClose }: ThreadPopoverProps) {
  const presence = usePresence(open);
  const panel = useRef<HTMLElement>(null);
  const dismiss = useRef(onClose);
  const content = useRef<HTMLDivElement>(null);
  const lastHeight = useRef(0);
  useLayoutEffect(() => { dismiss.current = onClose; });

  useEffect(() => {
    if (!presence.mounted) {
      lastHeight.current = 0;
    }
  }, [presence.mounted]);

  useLayoutEffect(() => {
    if (!open) return;
    const root = panel.current;
    const trigger = anchor.current;
    if (root === null || trigger === null) return;
    const place = () => {
      lastHeight.current = root.offsetHeight;
      const rect = trigger.getBoundingClientRect();
      const left = align === "end" ? rect.right - root.offsetWidth : rect.left;
      const above = rect.top - 18;
      const below = window.innerHeight - rect.bottom - 18;
      const flip = below < 340 && above > below;
      root.dataset.side = flip ? "above" : "below";
      root.style.left = Math.max(10, Math.min(left, window.innerWidth - root.offsetWidth - 10)) + "px";
      root.style.maxHeight = Math.max(0, flip ? above : below) + "px";
      root.style.top = flip ? "auto" : rect.bottom + 8 + "px";
      root.style.bottom = flip ? window.innerHeight - rect.top + 8 + "px" : "auto";
    };
    const outside = (event: Event) => {
      if (event.target instanceof Node && !root.contains(event.target) && !trigger.contains(event.target)
        && !document.querySelector('[aria-modal="true"]')) dismiss.current();
    };
    const escape = (event: KeyboardEvent) => {
      if (!isEscapeDismissal(event) || document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      dismiss.current();
      returnFocus(trigger);
    };
    const onScroll = (event: Event) => {
      if (!(event.target instanceof Node) || !event.target.contains(trigger)) return;
      const bounds = trigger.getBoundingClientRect();
      if (event.target instanceof Element) {
        const viewport = event.target.getBoundingClientRect();
        if (bounds.bottom < viewport.top || bounds.top > viewport.bottom) {
          dismiss.current();
          return;
        }
      }
      place();
    };
    place();
    (root.querySelector<HTMLElement>('[aria-pressed="true"]') ?? root).focus({ preventScroll: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
    observer?.observe(root);
    observer?.observe(trigger);
    window.addEventListener("resize", place);
    document.addEventListener("scroll", onScroll, true);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", onScroll, true);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [anchor, align, open]);

  // 切换分区时先收起旧内容，等容器到达目标高度后再显示新内容
  useLayoutEffect(() => {
    if (!open) return;
    const root = panel.current;
    const body = content.current;
    if (root === null || body === null) return;
    const from = lastHeight.current;
    const to = root.offsetHeight;
    if (from === to || !from || !to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const resize = root.animate([{ height: from + "px" }, { height: to + "px" }], {
      duration: 150, easing: "cubic-bezier(0.2,0,0,1)",
    });
    const reveal = body.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 100, delay: 145, fill: "backwards",
    });
    return () => { resize.cancel(); reveal.cancel(); };
  }, [open, section]);

  if (!presence.mounted) {
    return null;
  }

  return createPortal(
    <section
      ref={panel}
      role={presence.closing ? undefined : "dialog"}
      tabIndex={presence.closing ? undefined : -1}
      aria-label={presence.closing ? undefined : label}
      data-align={align}
      className={`${styles.popover} ${overlayMotion.popoverDown}`}
      {...closingLayerProps(presence.closing)}
      onAnimationEnd={presence.onAnimationEnd}
      onKeyDown={(event) => {
        if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)
          && !event.ctrlKey && !event.altKey && !event.metaKey) event.stopPropagation();
      }}
      onWheel={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className={styles.header}>
        {heading}
        <button type="button" aria-label={"关闭" + label} className={styles.close} onClick={() => {
          onClose();
          returnFocus(anchor.current);
        }}><CloseIcon /></button>
      </div>
      <div className={styles.body} ref={content} key={section} role={section ? "region" : undefined} aria-label={section}>
        {children}
      </div>
    </section>,
    document.body,
  );
}

function returnFocus(anchor: HTMLElement | null) {
  if (anchor === null) return;
  const button = anchor instanceof HTMLButtonElement ? anchor : anchor.querySelector('button[aria-expanded="true"]');
  if (button instanceof HTMLButtonElement) button.focus({ preventScroll: true });
}
