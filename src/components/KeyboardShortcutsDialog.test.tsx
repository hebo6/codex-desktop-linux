import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { KeyboardShortcutsDialog } from "./KeyboardShortcutsDialog";

describe("KeyboardShortcutsDialog", () => {
  it("支持按键名和功能搜索快捷键", () => {
    render(<KeyboardShortcutsDialog onClose={vi.fn()} open />);
    const search = screen.getByRole("searchbox", { name: "搜索键盘快捷键" });

    fireEvent.change(search, { target: { value: " f11 " } });
    expect(screen.getByText(/全屏/u)).toBeVisible();
    expect(screen.queryByText("Ctrl+Q")).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "退出程序" } });
    expect(screen.getByText("Ctrl+Q")).toBeVisible();
    expect(screen.queryByText("F11")).not.toBeInTheDocument();
  });

  it("按 Esc 关闭并将焦点还给原控件", () => {
    const onClose = vi.fn();
    const trigger = document.createElement("button");
    document.body.append(trigger);
    trigger.focus();
    const { rerender } = render(
      <KeyboardShortcutsDialog onClose={onClose} open />,
    );

    expect(screen.getByRole("searchbox", { name: "搜索键盘快捷键" })).toHaveFocus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();

    rerender(<KeyboardShortcutsDialog onClose={onClose} open={false} />);
    expect(trigger).toHaveFocus();
    trigger.remove();
  });

  it.each(["已处理", "输入法合成", "长按重复"])("%s的 Esc 不关闭弹窗", (reason) => {
    const onClose = vi.fn();
    render(<KeyboardShortcutsDialog onClose={onClose} open />);
    const event = new KeyboardEvent("keydown", {
      key: "Escape", bubbles: true, cancelable: true,
      isComposing: reason === "输入法合成", repeat: reason === "长按重复",
    });
    if (reason === "已处理") event.preventDefault();

    fireEvent(screen.getByRole("searchbox"), event);

    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([{ ctrlKey: true }, { altKey: true }, { metaKey: true }])("焦点循环不抢占带修饰键的 Tab：%j", (modifiers) => {
    render(<KeyboardShortcutsDialog onClose={vi.fn()} open />);
    const list = screen.getByRole("region", { name: "快捷键列表" });
    list.focus();

    expect(fireEvent.keyDown(list, { key: "Tab", ...modifiers })).toBe(true);
    expect(list).toHaveFocus();

    fireEvent.keyDown(list, { key: "Tab" });
    expect(screen.getByRole("button", { name: "关闭键盘快捷键" })).toHaveFocus();
  });
});
