import type { Paragraph, PhrasingContent, Root, RootContent } from "mdast";
import type { Plugin } from "unified";

import { GENUI_PREFIX, parseAutomationId } from "./automation";
import { parseVisualization, VISUALIZATION_PREFIX, type Visualization } from "./visualization";

type AnswerBlock =
  | { type: "visualization"; visualization: Visualization }
  | { type: "automation"; id: string };

function parseAnswerBlock(line: string): AnswerBlock | null {
  const visualization = parseVisualization(line);
  if (visualization) return { type: "visualization", visualization };
  const id = parseAutomationId(line);
  return id ? { type: "automation", id } : null;
}

declare module "hast" {
  interface Data {
    answerBlock?: AnswerBlock;
  }
}

declare module "mdast" {
  interface Data {
    answerBlock?: AnswerBlock;
  }
}

// 只处理根段落中的普通文本，避免解释代码、引用或列表中的示例
// JSON 取自原始行，防止 Markdown 提前消去 Windows 路径里的转义符
export const remarkAnswerBlocks: Plugin<[{ streaming: boolean }], Root> = ({ streaming }) => (tree, file) => {
  const source = file.toString();
  if (!source.includes("\uE200")) return;
  const lines = source.split(/\r\n?|\n/u);
  tree.children = tree.children.flatMap<RootContent>((block) => {
    if (block.type !== "paragraph") return [block];
    const blocks: Paragraph[] = [];
    let pending: PhrasingContent[] = [];
    const flush = () => {
      if (pending.length > 0) blocks.push({ ...block, children: pending });
      pending = [];
    };
    let consumedLine = 0;
    for (const child of block.children) {
      // 标题中的强调、链接和图片会拆成多个节点，命中时整行消费
      if (child.position?.end.line === consumedLine ||
          (child.type === "break" && child.position?.start.line === consumedLine)) continue;
      if (child.type !== "text" || !child.position ||
        (child.position.start.line !== consumedLine && !child.value.includes("\uE200"))) {
        pending.push(child);
        continue;
      }
      const segments = child.value.split(/\r\n?|\n/u);
      let start = child.position.start.line === consumedLine ? 1 : 0;
      for (const [index, text] of segments.entries()) {
        if (index < start || !text.trimStart().startsWith("\uE200")) continue;
        const number = child.position.start.line + index;
        const raw = lines[number - 1]?.replace(/^ {0,3}/u, "").trimEnd() ?? "";
        const answerBlock = parseAnswerBlock(raw);
        const incomplete = streaming && number === lines.length && raw.startsWith("\uE200") &&
          !raw.includes("\uE201") && [VISUALIZATION_PREFIX, GENUI_PREFIX].some((prefix) =>
            prefix.startsWith(raw) || raw.startsWith(prefix));
        if (!answerBlock && !incomplete) continue;
        if (start < index) pending.push({ type: "text", value: segments.slice(start, index).join("\n") });
        // 引用已拆成独立段落，不再保留相邻的 Markdown 强制换行
        if (pending.at(-1)?.type === "break") pending.pop();
        flush();
        if (answerBlock) {
          const title = answerBlock.type === "automation" ? "自动化任务" : answerBlock.visualization.title;
          blocks.push({
            type: "paragraph",
            data: { answerBlock },
            children: [{ type: "text", value: title }],
          });
        }
        consumedLine = number;
        start = index + 1;
      }
      if (start < segments.length) pending.push({ type: "text", value: segments.slice(start).join("\n") });
    }
    flush();
    return blocks;
  });
};
