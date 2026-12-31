import { useState } from "react";
import type { WorkflowQuestion } from "../appServer/workflowHistory";
import type { ToolRequestUserInputOption } from "../protocol/generated/types/ServerRequest";
import { ChevronRightIcon } from "./SidebarIcons";
import motion from "./DisclosureMotion.module.css";
import styles from "./WorkflowQuestions.module.css";

export function WorkflowQuestions({ item }: { readonly item: WorkflowQuestion }) {
  return (
    <dl className={styles.questions}>
      {item.questions.map(({ id, question, header, answer, options, isSecret }) => (
        <div key={id}>
          <dt>
            {header.trim() && !question.includes(header.trim()) && <span>{header}</span>}
            {question}
          </dt>
          <dd>
            {answer && (
              <div className={styles.answer}>
                <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
                  <path d="M3 2v5a3 3 0 0 0 3 3h7m-3-3 3 3-3 3" />
                </svg>
                <span>{answer}</span>
              </div>
            )}
            {!isSecret && options?.length ? <Options options={options} answer={answer} /> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Options({ options, answer }: {
  readonly options: readonly ToolRequestUserInputOption[];
  readonly answer: string | undefined;
}) {
  const [expanded, setExpanded] = useState(false);
  const remaining = options.filter(option => option.label !== answer);
  if (!remaining.length) return null;
  return (
    <>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <ChevronRightIcon size={12} />
        {expanded ? "收起选项" : remaining.length < options.length ? "查看其他选项" : "查看选项"}
      </button>
      <div className={motion.size} data-expanded={expanded}>
        <div className={motion.clip}>
          <ul className={motion.content} aria-hidden={!expanded} inert={!expanded}>
            {remaining.map(({ label, description }) => (
              <li key={label}>
                {label}
                {description && description !== label && <span>{description}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
