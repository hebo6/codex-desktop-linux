import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ServerEventStore } from "../appServer/serverEventState";
import { resolveTaskDirectory, useServerProjects } from "./useServerProjects";

describe("useServerProjects", () => {
  it("切换服务器后不显示上一个连接的项目，回到前台时只刷新当前服务器", () => {
    const old = new ServerEventStore();
    const current = new ServerEventStore();
    const refresh = vi.fn();
    const { result, rerender, unmount } = renderHook(
      (store: ServerEventStore) => useServerProjects(store, refresh),
      { initialProps: old },
    );
    act(() => {
      old.hydrateProjects(0, [{
        id: "a", name: "Alpha", roots: [{ path: "/a" }], metadata: {}, createdAt: 1, updatedAt: 1,
      }]);
    });
    expect(result.current.entries[0]?.path).toBe("/a");
    rerender(current);
    act(() => { old.failProjects(0, "上一个连接已断开"); });
    expect(result.current).toEqual({ status: "pending", entries: [] });
    window.dispatchEvent(new Event("focus"));
    unmount();
    window.dispatchEvent(new Event("focus"));
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("保留自定义路径，同路径项目按 ID 区分，项目被移除时不改变草稿目标", () => {
    const first = { projectId: "a", path: "/shared", name: "Alpha" };
    const second = { ...first, projectId: "b", name: "Beta" };
    const projects = { status: "ready" as const, entries: [first, second] };
    expect(resolveTaskDirectory(null, projects, "/default")).toEqual(first);
    expect(resolveTaskDirectory({ path: "/shared" }, projects, "/default")).toEqual({ path: "/shared" });
    expect(resolveTaskDirectory({ ...second, name: "旧名" }, projects, null)).toEqual(second);
    expect(resolveTaskDirectory(second, { ...projects, entries: [first] }, "/default")).toBeNull();
    expect(resolveTaskDirectory(null, { status: "pending", entries: [] }, "/default")).toBeNull();
    expect(resolveTaskDirectory(null, { status: "ready", entries: [] }, "/default")).toEqual({ path: "/default" });
  });
});
