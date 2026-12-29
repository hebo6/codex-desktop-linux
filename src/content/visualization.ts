import type { FileClient } from "../appServer";
import { decodedBase64Size } from "./dataImage";
import { decodePreview } from "./filePreview";

export interface Visualization {
  readonly path: string;
  readonly title: string;
  readonly wide: boolean;
}

export const VISUALIZATION_PREFIX = "\uE200visualize\uE202";
const MAX_BYTES = 1_000_000;
const INVALID_PATH = "只允许加载会话工作目录内的 HTML 文件";

export function parseVisualization(line: string): Visualization | null {
  if (!line.startsWith(VISUALIZATION_PREFIX) || !line.endsWith("\uE201")) return null;
  try {
    const data: unknown = JSON.parse(line.slice(VISUALIZATION_PREFIX.length, -1));
    if (data === null || typeof data !== "object"
      || !("path" in data) || typeof data.path !== "string" || !data.path.trim()
      || ("title" in data && data.title !== null && typeof data.title !== "string")
      || ("mode" in data && data.mode !== null && typeof data.mode !== "string")) {
      return null;
    }
    const title = "title" in data && typeof data.title === "string" ? data.title.trim() : "";
    return {
      path: data.path,
      title: title || "交互式可视化",
      wide: "mode" in data && data.mode === "wide",
    };
  } catch {
    return null;
  }
}

function projectPath(path: string, cwd: string | null) {
  if (!cwd) throw new Error("缺少会话工作目录");
  const windows = /^[A-Za-z]:[\\/]/u.test(cwd);
  const normalize = (value: string) => windows ? value.replaceAll("\\", "/") : value;
  const root = normalize(cwd).replace(/\/+$/u, "") + "/";
  const file = normalize(path);
  const parts = file.slice(root.length).split("/");
  if (
    !(windows || cwd.startsWith("/")) || !file.startsWith(root) || file.startsWith("//")
    || !/\.html$/iu.test(file) || file.length > 4096 || /[\u0000-\u001f\u007f-\u009f\\]/u.test(file)
    || parts.length > 64 || parts.some((part) => !part.trim() || part === "." || part === ".."
      || (windows && (part.includes(":") || /[. ]$/u.test(part))))
  ) {
    throw new Error(INVALID_PATH);
  }
  const separator = windows ? "\\" : "/";
  return { root: root.replaceAll("/", separator), parts, separator };
}

export async function loadVisualization(
  path: string,
  client: FileClient | null,
  cwd: string | null,
): Promise<string> {
  if (client === null) throw new Error("当前服务器连接不可用");
  const { root, parts, separator } = projectPath(path, cwd);
  // 元数据中的 isSymlink 只描述当前路径，逐级检查以免子目录指向工作区外
  let file = root;
  for (const [index, part] of parts.entries()) {
    file += part;
    const meta = await client.getMetadata(file).result;
    if (meta.isSymlink) throw new Error("不允许通过符号链接加载可视化");
    if (index < parts.length - 1) {
      if (!meta.isDirectory) throw new Error(INVALID_PATH);
      file += separator;
    } else {
      if (!meta.isFile) throw new Error(INVALID_PATH);
      if ((meta.sizeBytes ?? 0) > MAX_BYTES) throw new Error("文件超过 1 MB");
    }
  }
  const { dataBase64 } = await client.readFile(file).result;
  if (decodedBase64Size(dataBase64) > MAX_BYTES) throw new Error("文件超过 1 MB");
  const preview = decodePreview(path, dataBase64);
  if (preview.type !== "text" || !preview.text.trim()) throw new Error("文件为空或编码无效");
  return preview.text;
}
