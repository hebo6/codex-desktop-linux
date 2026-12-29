import { describe, expect, it } from "vitest";

import {
  isMissingRemoteFileError,
  MISSING_REMOTE_FILE_MESSAGE,
} from "./remoteFileError";

describe("isMissingRemoteFileError", () => {
  it.each([
    ["Linux/macOS os error 2", new Error("No such file or directory (os error 2)")],
    ["Windows file missing", new Error("The system cannot find the file specified. (os error 2)")],
    ["Windows path missing", new Error("The system cannot find the path specified. (os error 3)")],
    ["Rust NotFound 文案", new Error("Entity not found")],
    ["Node/POSIX ENOENT", new Error("ENOENT: open '/tmp/capture.png'")],
    ["仅含 os error 2", "failed to read file (OS ERROR 2)"],
    ["普通错误对象", { message: "no such file or directory" }],
  ])("识别缺失错误：%s", (_label, error) => {
    expect(isMissingRemoteFileError(error)).toBe(true);
  });

  it.each([
    ["Unix errno 3 (ESRCH)", new Error("No such process (os error 3)")],
    ["权限不足", new Error("Permission denied (os error 13)")],
    ["单词边界不匹配 ENOENT", new Error("ENOENTISH error")],
    ["普通中文错误", new Error("文件已被删除")],
    ["空字符串", ""],
    ["null", null],
    ["undefined", undefined],
    ["数字", 404],
  ])("不误判非缺失错误：%s", (_label, error) => {
    expect(isMissingRemoteFileError(error)).toBe(false);
  });

  it("导出统一的用户提示文案", () => {
    expect(MISSING_REMOTE_FILE_MESSAGE).toBe("原文件已不存在");
  });
});
