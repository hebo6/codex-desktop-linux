import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import type { Model } from "../protocol/generated/types/ModelListResponse";
import { isEscapeDismissal } from "./keyboardEvents";
import { ChevronDownIcon } from "./SidebarIcons";
import styles from "./ModelPicker.module.css";

type Picker = "model" | "effort";

interface ModelPickerProps {
  readonly models: readonly Model[];
  readonly activeModel: Model | null;
  readonly defaultModel: Model | null;
  readonly defaultModelId: string | null;
  readonly defaultModelSource: "catalog" | "config" | "thread";
  readonly defaultEffort: string | null;
  readonly selectedModel: string | null;
  readonly selectedEffort: string | null;
  readonly hasImages: boolean;
  readonly disabled: boolean;
  readonly loading: boolean;
  readonly onSelectModel: (model: string | null) => void;
  readonly onSelectEffort: (effort: string | null) => void;
}

export function supportsEffort(model: Model | null, effort: string | null): boolean {
  return effort !== null && model !== null &&
    model.supportedReasoningEfforts.some(({ reasoningEffort }) => reasoningEffort === effort);
}

function inheritedEffort(model: Model | null, configured: string | null) {
  if (supportsEffort(model, configured)) return configured;
  const fallback = model?.defaultReasoningEffort ?? null;
  return supportsEffort(model, fallback) ? fallback : null;
}

const effortLabels = new Map([
  ["none", { name: "关闭", level: 0 }],
  ["minimal", { name: "最低", level: 0.5 }],
  ["low", { name: "低", level: 1 }],
  ["medium", { name: "中", level: 2 }],
  ["high", { name: "高", level: 3 }],
  ["xhigh", { name: "极高", level: 4 }],
]);

function effortName(effort: string) {
  return effortLabels.get(effort)?.name ?? effort;
}

function EffortIcon({ effort }: { readonly effort: string }) {
  const level = effortLabels.get(effort)?.level ?? 0;
  return (
    <svg aria-hidden="true" className={styles.bars} viewBox="0 0 20 20">
      {[0, 1, 2, 3].map((bar) => (
        <path
          d={`M${3.4 + bar * 4.4} 16V${13 - bar * 3}`}
          key={bar}
          opacity={level >= bar + 1 ? 1 : level > bar ? 0.6 : 0.22}
        />
      ))}
    </svg>
  );
}

function modelDetails(model: Model) {
  const inputs = (model.inputModalities ?? ["text"]).map((type) =>
    type === "image" ? "图片" : type === "audio" ? "音频" : "文本",
  );
  return [
    model.displayName !== model.model && model.displayName,
    model.model,
    model.description,
    model.isDefault && "服务端推荐",
    ...inputs,
    model.supportedReasoningEfforts.length > 0 && "可调思考程度",
    ...(model.serviceTiers ?? []).map(({ name }) => name),
  ].filter(Boolean).join(" · ");
}

function modelWarning(model: Model, props: ModelPickerProps) {
  const warnings = [];
  if (props.hasImages && !model.inputModalities?.includes("image")) warnings.push("不支持图片");
  if (props.selectedEffort !== null && !supportsEffort(model, props.selectedEffort)) {
    const next = inheritedEffort(model, props.defaultEffort);
    warnings.push(next === null ? "将取消手选档位" : `思考程度将恢复默认「${effortName(next)}」`);
  }
  return warnings.join(" · ");
}

const sources = {
  catalog: { label: "服务器默认", reset: "恢复服务器默认" },
  config: { label: "跟随项目", reset: "恢复项目默认" },
  thread: { label: "跟随会话", reset: "恢复会话默认" },
};

// 只滚动列表，并保持完整行可见。浏览器原生 focus 会把远处的选项居中，露出两端半行
function revealOption(option: HTMLElement) {
  const list = option.parentElement!;
  const top = option.offsetTop;
  const bottom = top + option.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
}

export function ModelPicker(props: ModelPickerProps) {
  const {
    activeModel, defaultModel, defaultModelId, defaultModelSource, defaultEffort,
    selectedModel, selectedEffort, models, loading, disabled, onSelectModel, onSelectEffort,
  } = props;
  const [menu, setMenu] = useState<Picker | null>(null);
  const [closing, setClosing] = useState(false);
  const [focusedValue, setFocusedValue] = useState<string | null>(null);
  const group = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const effortTrigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const source = sources[defaultModelId === null ? "catalog" : defaultModelSource];
  const defaultName = defaultModel?.displayName ?? defaultModelId ?? "服务器默认模型";
  const modelName = activeModel?.displayName ?? defaultName;
  const defaultLevel = inheritedEffort(activeModel, defaultEffort);
  const level = supportsEffort(activeModel, selectedEffort) ? selectedEffort : defaultLevel;
  const canSetEffort = (activeModel?.supportedReasoningEfforts.length ?? 0) > 0;
  const locked = disabled || loading;
  const canSetModel = models.some(({ hidden }) => !hidden) || selectedModel !== null;
  const isModel = menu === "model";
  const open = menu !== null && !closing;
  const selected = isModel ? activeModel?.model : level;
  const manual = isModel ? selectedModel !== null : selectedEffort !== null;
  const label = isModel ? "模型" : "思考程度";
  const effortSource = supportsEffort(activeModel, defaultEffort)
    ? sources[defaultModelSource].label
    : "模型默认";
  const inherited = isModel ? source.label : [effortSource, defaultLevel].filter(Boolean).join(" · ");
  const reset = isModel ? source.reset : defaultLevel === null ? "恢复默认" : `恢复默认 · ${effortName(defaultLevel)}`;
  const resetTitle = isModel
    ? [defaultName, defaultModel && modelWarning(defaultModel, props)].filter(Boolean).join(" · ")
    : inherited;

  function close() {
    setClosing(true);
    (isModel ? modelTrigger : effortTrigger).current?.focus({ preventScroll: true });
  }

  function choose(value: string | null) {
    (isModel ? onSelectModel : onSelectEffort)(value);
    close();
  }

  useLayoutEffect(() => {
    if (!closing) return;
    const animations = popup.current?.getAnimations?.() ?? [];
    if (animations.length === 0) {
      setMenu(null);
      return;
    }
    let cancelled = false;
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!cancelled) setMenu(null);
    });
    return () => { cancelled = true; };
  }, [closing]);

  useEffect(() => {
    if (!open) return;
    if (locked || (isModel ? !canSetModel : !canSetEffort)) {
      setMenu(null);
      return;
    }
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !group.current?.contains(event.target)) setClosing(true);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open, locked, isModel, canSetModel, canSetEffort]);

  useLayoutEffect(() => {
    const panel = popup.current;
    const anchor = group.current;
    if (!open || !panel || !anchor) return;
    // 以输入卡片为定位容器，水平对齐两个入口，向上避开多行草稿
    const surface = panel.offsetParent;
    const workspace = surface?.closest("[data-conversation-workspace]");
    const list = panel.querySelector<HTMLElement>('[role="listbox"]')!;
    const align = () => {
      if (!surface) return;
      const focused = list.querySelector<HTMLElement>(":focus");
      const height = list.clientHeight;
      const wasVisible = focused && focused.offsetTop >= list.scrollTop &&
        focused.offsetTop + focused.offsetHeight <= list.scrollTop + height;
      const { right, top } = surface.getBoundingClientRect();
      const visibleTop = Math.max(0, workspace?.getBoundingClientRect().top ?? 0);
      panel.style.setProperty("--anchor-right", `${right - anchor.getBoundingClientRect().right}px`);
      panel.style.setProperty("--room", `${top - visibleTop - 22}px`);
      if (wasVisible && list.clientHeight < height) revealOption(focused);
    };
    align();
    const current = list.querySelector<HTMLButtonElement>('[tabindex="0"]');
    current?.focus({ preventScroll: true });
    if (current) revealOption(current);
    if (!surface) return;
    const observer = new ResizeObserver(align);
    observer.observe(surface);
    observer.observe(anchor);
    if (workspace) observer.observe(workspace);
    window.addEventListener("resize", align);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", align);
    };
  }, [open, menu]);

  function triggerProps(kind: Picker) {
    const expanded = open && menu === kind;
    const show = () => {
      setClosing(false);
      setFocusedValue(null);
      setMenu(kind);
    };
    return {
      "aria-controls": expanded ? menuId : undefined,
      "aria-expanded": expanded,
      "aria-haspopup": "dialog" as const,
      className: styles.trigger,
      onClick: () => expanded ? close() : show(),
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          event.stopPropagation();
          show();
        }
      },
      type: "button" as const,
    };
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    const index = options.indexOf(event.target as HTMLButtonElement);
    let next: number;
    switch (event.key) {
      case "Home": next = 0; break;
      case "End": next = options.length - 1; break;
      case "ArrowDown": next = (index + 1) % options.length; break;
      case "ArrowUp": next = (index - 1 + options.length) % options.length; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    const option = options[next];
    if (option) {
      setFocusedValue(option.value);
      option.focus({ preventScroll: true });
      revealOption(option);
    }
  }

  const choices = !menu ? [] : isModel
    ? models.filter(({ hidden }) => !hidden).map((model) => {
        const warning = modelWarning(model, props);
        return {
          value: model.model,
          name: model.displayName,
          description: warning || model.description,
          warning,
          title: modelDetails(model),
        };
      })
    : (activeModel?.supportedReasoningEfforts ?? []).map(({ reasoningEffort, description }) => ({
        value: reasoningEffort,
        name: effortName(reasoningEffort),
        description,
        warning: "",
        title: `${reasoningEffort} · ${description}`,
      }));
  const currentIndex = Math.max(0, choices.findIndex(({ value }) => value === (focusedValue ?? selected)));

  return (
    <div
      className={styles.group}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.repeat || event.nativeEvent.isComposing)) {
          event.preventDefault();
          return;
        }
        if (open && isEscapeDismissal(event.nativeEvent)) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
      ref={group}
    >
      <button
        {...triggerProps("model")}
        aria-busy={loading}
        aria-description={loading ? "正在加载模型" : modelName}
        aria-label="模型"
        disabled={locked || !canSetModel}
        ref={modelTrigger}
        title={loading ? "正在加载模型" : activeModel ? modelDetails(activeModel) : modelName}
      >
        {loading && <span aria-hidden="true" className={styles.spinner} />}
        <span className={styles.value}>{loading ? "加载模型" : modelName}</span>
        <ChevronDownIcon size={13} />
      </button>
      {canSetEffort && (
        <>
          <span aria-hidden="true" className={styles.separator} />
          <button
            {...triggerProps("effort")}
            aria-description={level ?? "默认"}
            aria-label="思考程度"
            disabled={locked}
            ref={effortTrigger}
            title={`思考程度 · ${level ?? "默认"}`}
          >
            <EffortIcon effort={level ?? ""} />
            <span className={styles.value}>{level === null ? "默认" : effortName(level)}</span>
            <ChevronDownIcon size={13} />
          </button>
        </>
      )}
      {menu && (
        <div
          aria-hidden={closing}
          aria-label={`${label}设置`}
          className={styles.popup}
          data-closing={closing}
          id={menuId}
          inert={closing}
          key={menu}
          ref={popup}
          role="dialog"
        >
          <header className={styles.heading}>
            <strong>{label}</strong>
            {manual ? (
              <button onClick={() => choose(null)} title={resetTitle} type="button">
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 4-5 5 5 5M4 9h10a6 6 0 1 1 0 12h-3" /></svg>
                <span>{reset}</span>
              </button>
            ) : (
              <span title={inherited}>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="m9.5 14.5 5-5M10 7l2.5-2.5a5 5 0 1 1 7 7L17 14M14 17l-2.5 2.5a5 5 0 1 1-7-7L7 10" />
                </svg>
                <span>{inherited}</span>
              </span>
            )}
          </header>
          <div aria-label={`选择${label}`} className={styles.options} onKeyDown={navigate} role="listbox">
            {choices.map(({ value, name, description, title, warning }, index) => (
              <button
                aria-description={title}
                aria-selected={selected === value}
                className={styles.option}
                key={value}
                onClick={() => choose(value)}
                role="option"
                tabIndex={index === currentIndex ? 0 : -1}
                title={title}
                type="button"
                value={value}
              >
                {isModel ? (
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="m12 4 10 5.5L12 15 2 9.5 12 4ZM2 14l10 5.5L22 14" />
                  </svg>
                ) : <EffortIcon effort={value} />}
                <span className={styles.copy}>
                  <strong>{name}</strong>
                  <small data-warning={Boolean(warning)}>{description}</small>
                </span>
                {selected === value && (
                  <svg aria-hidden="true" className={styles.check} viewBox="0 0 24 24">
                    <path d="m4.5 12.5 5 5 10-11" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
