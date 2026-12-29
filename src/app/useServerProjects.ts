import { useEffect, useSyncExternalStore } from "react";

import type { ProjectDirectory, ServerEventStore, ServerProjects } from "../appServer/serverEventState";

export type TaskDirectory = ProjectDirectory | {
  readonly path: string;
  readonly name?: never;
  readonly projectId?: never;
  readonly recencyAt?: never;
};

const EMPTY: ServerProjects = { status: "unknown", entries: [] };
const noSubscription = () => () => undefined;

export function useServerProjects(store: ServerEventStore | null, refresh: () => void): ServerProjects {
  const snapshot = useSyncExternalStore(
    store?.subscribe ?? noSubscription,
    () => store?.getSnapshot().projectsSnapshot ?? EMPTY,
  );
  useEffect(() => {
    if (store === null) return;
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [store, refresh]);
  return snapshot;
}

function defaultProjectDirectory(entries: readonly ProjectDirectory[]): ProjectDirectory | null {
  let mostRecent: ProjectDirectory | null = null;
  let maxRecency = 0;
  for (const entry of entries) {
    if (entry.recencyAt !== null && (mostRecent === null || entry.recencyAt > maxRecency)) {
      mostRecent = entry;
      maxRecency = entry.recencyAt;
    }
  }
  return mostRecent ?? entries[0] ?? null;
}

export function resolveTaskDirectory(
  draft: TaskDirectory | null | undefined,
  projects: ServerProjects,
  defaultCwd: string | null,
): TaskDirectory | null {
  if (draft != null) {
    if (draft.projectId === undefined) {
      return projects.entries.find(({ path }) => path === draft.path) ?? draft;
    }
    return projects.entries.find(({ projectId, path }) =>
      projectId === draft.projectId && path === draft.path
    ) ?? null;
  }
  return defaultProjectDirectory(projects.entries)
    ?? (defaultCwd && projects.status === "ready" ? { path: defaultCwd } : null);
}
