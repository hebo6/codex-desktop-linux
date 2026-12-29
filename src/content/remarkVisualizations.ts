import type { Paragraph, PhrasingContent, Root, RootContent } from "mdast";
import type { Plugin } from "unified";

import { parseVisualization, VISUALIZATION_PREFIX, type Visualization } from "./visualization";

declare module "hast" {
  interface Data {
    visualization?: Visualization;
  }
}

declare module "mdast" {
  interface Data {
    visualization?: Visualization;
  }
}

// 只处理根段落中的普通文本，避免解释代码、引用或列表中的示例
// JSON 取自原始行，防止 Markdown 提前消去 Windows 路径里的转义符
export const remarkVisualizations: Plugin<[{ streaming: boolean }], Root> = ({ streaming }) => (tree, file) => {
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
        const visualization = parseVisualization(raw);
        const incomplete = streaming && number === lines.length && raw.startsWith("\uE200") &&
          (VISUALIZATION_PREFIX.startsWith(raw) || (raw.startsWith(VISUALIZATION_PREFIX) && !raw.includes("\uE201")));
        if (!visualization && !incomplete) continue;
        if (start < index) pending.push({ type: "text", value: segments.slice(start, index).join("\n") });
        // 引用已拆成独立段落，不再保留相邻的 Markdown 强制换行
        if (pending.at(-1)?.type === "break") pending.pop();
        flush();
        if (visualization) {
          blocks.push({
            type: "paragraph",
            data: { visualization },
            children: [{ type: "text", value: visualization.title }],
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
