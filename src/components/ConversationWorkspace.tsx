import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { isEscapeDismissal } from "./keyboardEvents";

import styles from "./ConversationWorkspace.module.css";

export type ConversationPageScrollHandler = (
  direction: -1 | 1,
  options: { readonly repeat: boolean },
) => boolean;

const ConversationPageScrollRegistryContext = createContext<
  ((handler: ConversationPageScrollHandler) => () => void) | null
>(null);

export function useRegisterConversationPageScroll(
  handler: ConversationPageScrollHandler,
) {
  const register = useContext(ConversationPageScrollRegistryContext);
  const handlerRef = useRef(handler);
  useLayoutEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => {
    if (register === null) {
      return;
    }
    return register((direction, options) => handlerRef.current(direction, options));
  }, [register]);
}

export function ConversationWorkspace({
  children,
  composer,
  contentTransitionKey = null,
  focusMode = false,
  composerExpanded = false,
  onShowComposer,
  onHideComposer,
}: {
  readonly children: ReactNode;
  readonly composer: ReactNode;
  readonly contentTransitionKey?: string | null;
  readonly focusMode?: boolean;
  readonly composerExpanded?: boolean;
  readonly onShowComposer?: () => void;
  readonly onHideComposer?: () => void;
}) {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const pageScrollHandlerRef = useRef<ConversationPageScrollHandler | null>(null);
  const previousLayout = useRef({ focusMode, composerExpanded });
  const [transitionState, setTransitionState] = useState<{
    readonly key: string | null;
    readonly phase: "a" | "b" | null;
  }>({ key: contentTransitionKey, phase: null });

  const registerPageScroll = useCallback((handler: ConversationPageScrollHandler) => {
    pageScrollHandlerRef.current = handler;
    return () => {
      if (pageScrollHandlerRef.current === handler) {
        pageScrollHandlerRef.current = null;
      }
    };
  }, []);

  if (transitionState.key !== contentTransitionKey) {
    const shouldAnimate =
      transitionState.key !== null && contentTransitionKey !== null;
    setTransitionState({
      key: contentTransitionKey,
      phase: shouldAnimate
        ? transitionState.phase === "a"
          ? "b"
          : "a"
        : transitionState.phase,
    });
  }

  useLayoutEffect(() => {
    const previous = previousLayout.current;
    previousLayout.current = { focusMode, composerExpanded };
    if (previous.focusMode === focusMode && previous.composerExpanded === composerExpanded) return;
    const workspace = workspaceRef.current;
    const target = focusMode && composerExpanded
      ? workspace?.querySelector<HTMLElement>(COMPOSER_FOCUS_TARGET)
      : workspace?.querySelector<HTMLElement>("[data-conversation-scroller]") ?? workspace;
    target?.focus({ preventScroll: true });
  }, [focusMode, composerExpanded]);

  useEffect(() => {
    const handleFocusShortcut = (event: KeyboardEvent) => {
      if (
        (event.key === "PageUp" || event.key === "PageDown") &&
        !event.defaultPrevented &&
        !event.isComposing &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey &&
        !event.metaKey
      ) {
        const workspace = workspaceRef.current;
        const target = event.target;
        if (
          workspace !== null &&
          target instanceof HTMLElement &&
          workspace.contains(target) &&
          target.matches(COMPOSER_FOCUS_TARGET) &&
          !hasOpenWorkspaceOverlay() &&
          pageScrollHandlerRef.current?.(
            event.key === "PageDown" ? 1 : -1,
            { repeat: event.repeat },
          ) === true
        ) {
          event.preventDefault();
        }
        return;
      }
      if (
        focusMode && composerExpanded && isEscapeDismissal(event) &&
        document.querySelector('[aria-modal="true"]') === null &&
        !Array.from(document.querySelectorAll('[role="menu"], [role="listbox"]'))
          .some((element) => element.closest("[hidden], [inert]") === null)
      ) {
        event.preventDefault();
        onHideComposer?.();
        return;
      }
      const switchFocus = event.key === "F6" && !event.ctrlKey;
      const focusComposer = event.key.toLowerCase() === "l" && event.ctrlKey;
      if (
        (!switchFocus && !focusComposer) ||
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        event.shiftKey ||
        event.altKey ||
        event.metaKey ||
        document.querySelector('[aria-modal="true"]') !== null
      ) {
        return;
      }
      const workspace = workspaceRef.current;
      if (workspace === null) return;
      const input = workspace.querySelector<HTMLTextAreaElement | HTMLButtonElement>(COMPOSER_FOCUS_TARGET);
      if (input === null || input.disabled) return;

      let target: HTMLElement = input;
      if (switchFocus) {
        const messages = workspace.querySelector<HTMLElement>("[data-conversation-scroller]");
        if (messages === null) return;
        if (!messages.contains(document.activeElement)) target = messages;
      }
      event.preventDefault();
      if (focusMode) {
        if (target === input && !composerExpanded) {
          onShowComposer?.();
          return;
        }
        if (target !== input && composerExpanded) onHideComposer?.();
      }
      target.focus({ preventScroll: true });
    };

    window.addEventListener("keydown", handleFocusShortcut);
    return () => window.removeEventListener("keydown", handleFocusShortcut);
  }, [focusMode, composerExpanded, onShowComposer, onHideComposer]);

  return (
    <ConversationPageScrollRegistryContext value={registerPageScroll}>
      <div className={styles.workspace} data-conversation-workspace data-focus-mode={focusMode} ref={workspaceRef} tabIndex={-1}>
        <div
          className={styles.content}
          data-transition-phase={transitionState.phase ?? undefined}
        >
          {children}
        </div>
        <div
          aria-label={focusMode && composerExpanded ? "临时输入" : undefined}
          className={styles.composerArea}
          data-focus-composer
          role={focusMode && composerExpanded ? "dialog" : undefined}
        >
          {composer}
        </div>
      </div>
    </ConversationPageScrollRegistryContext>
  );
}

const COMPOSER_FOCUS_TARGET = "[data-composer-input], [data-composer-focus-target]";

function hasOpenWorkspaceOverlay(): boolean {
  return Array.from(
    document.querySelectorAll(
      '[aria-modal="true"], [role="dialog"]:not([data-focus-composer]), [role="menu"], [role="listbox"]',
    ),
  ).some((element) => element.closest("[hidden], [inert]") === null);
}
