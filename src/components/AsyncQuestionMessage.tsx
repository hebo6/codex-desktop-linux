import { useId, useRef, useState } from "react";

import type { AsyncUserInputQuestion } from "../protocol/generated/types/ServerNotification";
import disclosureMotion from "./DisclosureMotion.module.css";
import styles from "./AsyncQuestionMessage.module.css";

export interface AsyncQuestionMessageProps {
  readonly questions: readonly AsyncUserInputQuestion[];
  readonly onReply?: (text: string) => Promise<boolean>;
  readonly disabled: boolean;
}

export function AsyncQuestionMessage({
  questions,
  onReply,
  disabled,
}: AsyncQuestionMessageProps) {
  const sendingRef = useRef(false);
  const [sendingIndex, setSendingIndex] = useState<number | null>(null);
  const [errorIndex, setErrorIndex] = useState<number | null>(null);

  const reply = async (index: number, text: string): Promise<boolean> => {
    if (disabled || onReply === undefined || sendingRef.current || text.trim() === "") {
      return false;
    }
    sendingRef.current = true;
    setSendingIndex(index);
    setErrorIndex(null);
    try {
      const accepted = await onReply(text);
      if (!accepted) setErrorIndex(index);
      return accepted;
    } catch {
      setErrorIndex(index);
      return false;
    } finally {
      sendingRef.current = false;
      setSendingIndex(null);
    }
  };

  if (questions.length === 0) return null;

  return (
    <div aria-label="异步提问" className={styles.questions} role="region">
      {questions.map((question, index) => (
        <Question
          disabled={disabled || onReply === undefined || sendingIndex !== null}
          error={errorIndex === index}
          key={`${index}:${question.title}`}
          onReply={(text) => reply(index, text)}
          question={question}
          sending={sendingIndex === index}
        />
      ))}
    </div>
  );
}

function Question({
  question,
  disabled,
  sending,
  error,
  onReply,
}: {
  readonly question: AsyncUserInputQuestion;
  readonly disabled: boolean;
  readonly sending: boolean;
  readonly error: boolean;
  readonly onReply: (text: string) => Promise<boolean>;
}) {
  const titleId = useId();
  const contentId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(true);
  const [customReply, setCustomReply] = useState(false);
  const [customReplyMounted, setCustomReplyMounted] = useState(false);
  const [draft, setDraft] = useState("");
  const hasOptions = (question.options?.length ?? 0) > 0;
  const customReplyOpen = customReply || !hasOptions;

  const openCustomReply = () => {
    setCustomReplyMounted(true);
    setCustomReply(true);
  };

  const reply = async (text: string): Promise<boolean> => {
    if (!await onReply(text)) return false;
    if (contentRef.current?.contains(document.activeElement)) {
      toggleRef.current?.focus({ preventScroll: true });
    }
    setExpanded(false);
    return true;
  };

  const submitDraft = async () => {
    if (await reply(draft)) setDraft("");
  };

  return (
    <section aria-labelledby={titleId} className={styles.question}>
      <h3 className={styles.title} id={titleId}>
        <button
          aria-controls={contentId}
          aria-expanded={expanded}
          className={styles.toggle}
          onClick={() => setExpanded((open) => !open)}
          ref={toggleRef}
          type="button"
        >
          <span dir="auto">{question.title}</span>
          <span aria-hidden="true" className={styles.chevron}>›</span>
        </button>
      </h3>
      <div className={disclosureMotion.size} data-expanded={expanded}>
        <div className={disclosureMotion.clip}>
          <div
            aria-hidden={!expanded}
            className={`${disclosureMotion.content} ${styles.content}`}
            id={contentId}
            inert={!expanded}
            ref={contentRef}
          >
            {hasOptions ? (
              <div aria-label="回复选项" className={styles.options} role="group">
                {question.options?.map((option, index) => (
                  <button
                    className={styles.option}
                    dir="auto"
                    disabled={disabled}
                    key={`${index}:${option}`}
                    onClick={() => { void reply(option); }}
                    type="button"
                  >
                    {option}
                  </button>
                ))}
              </div>
            ) : null}
            {hasOptions ? (
              <>
                <div className={disclosureMotion.size} data-expanded={customReply}>
                  <div className={disclosureMotion.clip}>
                    <div
                      aria-hidden={!customReply}
                      className={disclosureMotion.content}
                      inert={!customReply}
                    >
                      {customReplyMounted ? (
                        <div className={styles.customReply}>
                          <label>
                            <span>自定义回复</span>
                            <textarea
                              dir="auto"
                              disabled={sending}
                              onChange={(event) => setDraft(event.currentTarget.value)}
                              rows={3}
                              value={draft}
                            />
                          </label>
                          <div className={styles.actions}>
                            <button
                              className={styles.action}
                              disabled={sending}
                              onClick={() => setCustomReply(false)}
                              type="button"
                            >
                              收起自定义回复
                            </button>
                            <button
                              className={styles.sendAction}
                              disabled={disabled || draft.trim() === ""}
                              onClick={() => { void submitDraft(); }}
                              type="button"
                            >
                              发送回复
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className={disclosureMotion.size} data-expanded={!customReply}>
                  <div className={disclosureMotion.clip}>
                    <div
                      aria-hidden={customReply}
                      className={disclosureMotion.content}
                      inert={customReply}
                    >
                      <div className={styles.actions}>
                        <button
                          className={styles.action}
                          disabled={sending}
                          onClick={openCustomReply}
                          type="button"
                        >
                          自定义回复
                        </button>
                        <span className={styles.hint}>点击选项直接发送</span>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : customReplyOpen ? (
              <div className={styles.customReply}>
                <label>
                  <span>自定义回复</span>
                  <textarea
                    dir="auto"
                    disabled={sending}
                    onChange={(event) => setDraft(event.currentTarget.value)}
                    rows={3}
                    value={draft}
                  />
                </label>
                <div className={styles.actions}>
                  <button
                    className={styles.sendAction}
                    disabled={disabled || draft.trim() === ""}
                    onClick={() => { void submitDraft(); }}
                    type="button"
                  >
                    发送回复
                  </button>
                </div>
              </div>
            ) : null}
            {sending ? <p className={styles.hint} role="status">发送中…</p> : null}
            {error ? (
              <p className={styles.error} role="status">
                发送结果未确认，请检查聊天记录后再重试
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
