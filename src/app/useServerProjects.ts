import { useEffect, useSyncExternalStore } from "react";

import type { ProjectDirectory, ServerEventStore, ServerProjects } from "../appServer/serverEventState";

export type TaskDirectory = ProjectDirectory | {
  readonly path: string;
  readonly name?: never;
  readonly projectId?: never;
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

export function resolveTaskDirectory(
  draft: TaskDirectory | null | undefined,
  projects: ServerProjects,
  defaultCwd: string | null,
): TaskDirectory | null {
  if (draft != null) {
    if (draft.projectId === undefined) return draft;
    return projects.entries.find(({ projectId, path }) =>
      projectId === draft.projectId && path === draft.path
    ) ?? null;
  }
  return projects.entries[0] ?? (defaultCwd && projects.status === "ready" ? { path: defaultCwd } : null);
}
