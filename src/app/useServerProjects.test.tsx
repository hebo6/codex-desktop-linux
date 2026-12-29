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

  it("默认优先选中最近活跃项目，无活跃记录时回退首项，未命中服务端的自定义路径保持原样", () => {
    const first = { projectId: "a", path: "/shared", name: "Alpha", recencyAt: null };
    const second = { ...first, projectId: "b", name: "Beta", recencyAt: null };
    const projects = { status: "ready" as const, entries: [first, second] };
    expect(resolveTaskDirectory(null, projects, "/default")).toEqual(first);
    expect(resolveTaskDirectory({ path: "/shared" }, projects, "/default")).toEqual(first);
    expect(resolveTaskDirectory({ path: "/custom" }, projects, "/default")).toEqual({ path: "/custom" });
    expect(resolveTaskDirectory({ ...second, name: "旧名" }, projects, null)).toEqual(second);
    expect(resolveTaskDirectory(second, { ...projects, entries: [first] }, "/default")).toBeNull();
    expect(resolveTaskDirectory(null, { status: "pending", entries: [] }, "/default")).toBeNull();
    expect(resolveTaskDirectory(null, { status: "ready", entries: [] }, "/default")).toEqual({ path: "/default" });
  });

  it("无草稿时按最大 recencyAt 选中项目且并列保留列表靠前者，0 视为有效活跃记录", () => {
    const inactive = { projectId: "a", path: "/a", name: "Alpha", recencyAt: null };
    const older = { projectId: "b", path: "/b", name: "Beta", recencyAt: 100 };
    const newestFirst = { projectId: "c", path: "/c", name: "Gamma", recencyAt: 300 };
    const newestTie = { projectId: "d", path: "/d", name: "Delta", recencyAt: 300 };
    expect(resolveTaskDirectory(null, {
      status: "ready",
      entries: [inactive, older, newestFirst, newestTie],
    }, "/default")).toEqual(newestFirst);

    const zeroRecency = { projectId: "z", path: "/z", name: "Zero", recencyAt: 0 };
    expect(resolveTaskDirectory(null, {
      status: "ready",
      entries: [inactive, zeroRecency],
    }, "/default")).toEqual(zeroRecency);
  });
});
