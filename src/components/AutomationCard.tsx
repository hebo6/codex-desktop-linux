import { createContext, useContext, useEffect, useMemo, useRef } from "react";

import type { ThreadTurn } from "../app/useServerThreads";
import type { TurnItemPageState } from "../app/useThreadSession";
import { automationSnapshot } from "../content/automation";
import { WaitStepIcon } from "./ActivityIcons";
import styles from "./AutomationCard.module.css";

export const AutomationContext = createContext<{
  readonly turn: ThreadTurn;
  readonly messageId: string;
  readonly page: TurnItemPageState | undefined;
  readonly loadPage: ((turnId: string) => Promise<boolean>) | undefined;
} | null>(null);

export function AutomationCard({ id }: { readonly id: string }) {
  const context = useContext(AutomationContext);
  const { turn, messageId, page, loadPage } = context ?? {};
  const card = useRef<HTMLElement>(null);
  // 摘要中的回答可能尚未出现在顺序加载的详情里，读到它才知道之前的最后一份记录
  const pending = turn?.itemsView === "summary" && turn.status !== "inProgress" &&
    loadPage !== undefined && !page?.complete && !page?.items.some((item) => item.id === messageId);
  const task = useMemo(() => !pending && turn && messageId
    ? automationSnapshot(turn.items, messageId, id) : null, [pending, turn, messageId, id]);
  const turnId = turn?.id;

  useEffect(() => {
    if (!pending || page?.error || page?.loading || !card.current || !turnId) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      void loadPage(turnId);
    });
    observer.observe(card.current);
    return () => observer.disconnect();
  }, [pending, turnId, loadPage, page?.nextCursor, page?.loading, page?.error]);

  return (
    <section aria-label="自动化任务" className={styles.card} ref={card}>
      <header>
        <WaitStepIcon size={17} />自动化任务
        {task && <span>消息发送时{task.status && " · " + task.status}</span>}
      </header>
      {task ? (
        <div className={styles.details}>
          {task.title && <strong dir="auto">{task.title}</strong>}
          {task.schedule && <div dir="auto">{task.schedule}</div>}
          {task.time && <div>{task.time}</div>}
        </div>
      ) : !pending ? (
        <div>未找到此任务的记录</div>
      ) : page?.error ? (
        <div className={styles.feedback}>
          <span role="alert">无法加载任务记录</span>
          <button type="button" onClick={() => void loadPage(turn.id)}>重试</button>
        </div>
      ) : (
        <div className={styles.feedback} role="status">
          <span className={styles.spinner} />正在加载任务记录…
        </div>
      )}
    </section>
  );
}
