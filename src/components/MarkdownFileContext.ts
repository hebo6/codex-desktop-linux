import { createContext } from "react";

import type { FileClient } from "../appServer";

export const MarkdownFileContext = createContext<{
  readonly client: FileClient | null;
  readonly cwd: string | null;
}>({ client: null, cwd: null });
