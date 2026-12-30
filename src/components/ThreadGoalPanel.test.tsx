import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AppServerConversationClient } from "../appServer/conversationClient";
import { ServerEventStore } from "../appServer/serverEventState";
import type { ThreadGoal } from "../protocol/generated/types/ServerNotification";
import { ThreadGoalPanel } from "./ThreadGoalPanel";

const goal: ThreadGoal = {
  threadId: "t", objective: "检查导出流程", status: "active", tokenBudget: 200,
  tokensUsed: 80, timeUsedSeconds: 65, createdAt: 1, updatedAt: 2,
};

function handle<T>(result: Promise<T>) {
  return { id: 1, epoch: 1, stage: "pending" as const, result };
}

function setup(initial: ThreadGoal | null = goal) {
  const store = new ServerEventStore();
  store.hydrateGoal("t", 0, initial);
  const client = {
    setGoal: vi.fn<AppServerConversationClient["setGoal"]>(),
    clearGoal: vi.fn<AppServerConversationClient["clearGoal"]>(),
    refreshGoal: vi.fn(async (threadId: string) => {
      store.hydrateGoal(threadId, store.getSnapshot().goalVersionsByThread[threadId] ?? 0, initial);
    }),
  };
  const panel = <ThreadGoalPanel threadId="t" client={client} store={store} />;
  return { store, client, panel };
}

const button = (name: string) => screen.getByRole("button", { name });

describe("会话目标管理", () => {
  it("展示目标状态、剩余预算与耗时，切换会话后不沿用编辑草稿", async () => {
    const { store, client, panel } = setup();
    const view = render(panel);
    expect(screen.getByText("进行中")).toBeVisible();
    expect(screen.getByText("已运行 1 分 5 秒")).toBeVisible();
    expect(screen.getByRole("meter", { name: "目标预算剩余" })).toHaveAttribute("aria-valuenow", "120");
    fireEvent.click(button("编辑目标"));
    fireEvent.change(screen.getByLabelText("目标"), { target: { value: "未提交草稿" } });
    store.hydrateGoal("other", 0, { ...goal, objective: "另一目标", threadId: "other", tokensUsed: 250 });
    view.rerender(<ThreadGoalPanel threadId="other" store={store} client={client} />);
    expect(screen.queryByDisplayValue("未提交草稿")).toBeNull();
    expect(screen.getByText("另一目标")).toBeVisible();
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "0");
  });

  it("初次读取失败可重试，成功后清理旧告警", async () => {
    const { store, client, panel } = setup();
    store.failGoal("t", 0, "读取失败");
    render(panel);
    expect(screen.queryByRole("button", { name: "编辑目标" })).toBeNull();
    fireEvent.click(button("重新同步"));
    expect(await screen.findByRole("button", { name: "编辑目标" })).toBeEnabled();
    expect(client.refreshGoal).toHaveBeenCalledWith("t");
    expect(store.getSnapshot().records).toHaveLength(0);
  });

  it("创建时校验预算、修剪文本，提交后使用服务端实际返回的目标", async () => {
    const { client, panel } = setup(null);
    client.setGoal.mockReturnValue(handle(Promise.resolve({ goal })));
    render(panel);
    fireEvent.click(button("创建目标"));
    expect(button("保存目标")).toBeDisabled();
    fireEvent.change(screen.getByLabelText("目标"), { target: { value: "  测试  " } });
    fireEvent.change(screen.getByLabelText("状态"), { target: { value: "paused" } });
    const input = screen.getByLabelText("Token 预算");
    for (const value of ["0", "-2", "1.5", "1e5", "9007199254740992"]) {
      fireEvent.change(input, { target: { value } });
      expect(button("保存目标")).toBeDisabled();
    }
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.click(button("保存目标"));
    expect(client.setGoal).toHaveBeenCalledWith("t", { objective: "测试", status: "paused", tokenBudget: null });
    expect(await screen.findByText(goal.objective)).toBeVisible();
  });

  it("提交期间重开浮层仍禁用操作，推送优先于迟到的响应", async () => {
    const { store, client, panel } = setup();
    let resolve!: (result: { goal: ThreadGoal }) => void;
    const promise = new Promise<{ goal: ThreadGoal }>((done) => { resolve = done; });
    client.setGoal.mockReturnValue(handle(promise));
    const view = render(panel);
    fireEvent.click(button("编辑目标"));
    fireEvent.change(screen.getByLabelText("Token 预算"), { target: { value: "500" } });
    fireEvent.click(button("保存目标"));
    expect(button("保存中")).toBeDisabled();
    view.unmount();
    render(panel);
    expect(button("保存中")).toBeDisabled();
    expect(store.hydrateGoal("t", 0, null)).toBe(false);
    act(() => store.consume({ method: "thread/goal/updated", params: {
      threadId: "t", goal: { ...goal, objective: "最新推送" },
    } }));
    await act(async () => resolve({ goal }));
    expect(await screen.findByText("最新推送")).toBeVisible();
    expect(client.setGoal).toHaveBeenCalledTimes(1);
  });

  it("保存失败保留草稿，重新同步前禁止盲目重试", async () => {
    const { client, panel } = setup();
    client.setGoal.mockImplementation(() => handle(Promise.reject(new Error("private"))));
    render(panel);
    fireEvent.click(button("编辑目标"));
    fireEvent.change(screen.getByLabelText("目标"), { target: { value: "修改后的草稿" } });
    fireEvent.click(button("保存目标"));
    expect(await screen.findByText("未能确认保存结果")).toBeVisible();
    expect(screen.getByDisplayValue("修改后的草稿")).toBeVisible();
    expect(button("保存目标")).toBeDisabled();
    fireEvent.click(button("重新同步"));
    await screen.findByText("保存目标");
    expect(button("保存目标")).toBeEnabled();
  });

  it("清除必须二次确认，Esc 只取消当前确认", async () => {
    const { client, panel } = setup();
    client.clearGoal.mockReturnValue(handle(Promise.resolve({ cleared: true })));
    const parent = vi.fn();
    render(<div onKeyDown={parent}>{panel}</div>);
    fireEvent.click(button("清除目标"));
    fireEvent.keyDown(button("取消"), { key: "Escape" });
    expect(parent).not.toHaveBeenCalled();
    expect(client.clearGoal).not.toHaveBeenCalled();
    expect(button("清除目标")).toHaveFocus();
    fireEvent.click(button("清除目标"));
    fireEvent.click(button("确认清除"));
    expect(client.clearGoal).toHaveBeenCalledWith("t");
    expect(await screen.findByText("尚未设置会话目标")).toBeVisible();
  });

  it("确认期间外部更新不能误删新目标，断线后旧目标仍可查看", async () => {
    const { store, client, panel } = setup();
    render(panel);
    fireEvent.click(button("清除目标"));
    act(() => store.consume({ method: "thread/goal/updated", params: {
      threadId: "t", goal: { ...goal, objective: "远端目标" },
    } }));
    fireEvent.click(button("确认清除"));
    expect(client.clearGoal).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent("目标已在其他位置更新");
    expect(button("确认清除")).toBeDisabled();
    fireEvent.click(button("取消"));
    act(() => store.disconnect());
    expect(await screen.findByText("连接已断开，目标状态待同步")).toBeVisible();
    expect(screen.getByText("远端目标")).toBeVisible();
    expect(screen.queryByRole("button", { name: "清除目标" })).toBeNull();
  });
});
