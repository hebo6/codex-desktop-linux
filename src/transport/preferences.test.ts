import { describe, expect, it, vi } from "vitest";

import { createPreferencesStore, DEFAULT_APP_PREFERENCES, parsePreferences } from "./preferences";
import type { TauriIpc } from "./tauriIpc";

describe("preferences transport", () => {
  it("提问通知缺省开启，并保留用户明确关闭的选择", () => {
    expect(parsePreferences({}).notifyUserInput).toBe(true);
    expect(parsePreferences({ notifyUserInput: false }).notifyUserInput).toBe(false);
  });

  it("缺失字段使用稳定默认值", () => {
    expect(parsePreferences({ theme: "dark", enterToSend: false })).toEqual({
      ...DEFAULT_APP_PREFERENCES,
      theme: "dark",
    });
  });

  it("只接受可用范围内的整数侧栏宽度", () => {
    expect(parsePreferences({ sidebarWidth: 360 }).sidebarWidth).toBe(360);
    expect(parsePreferences({ sidebarWidth: 100 }).sidebarWidth).toBe(288);
    expect(parsePreferences({ sidebarWidth: 300.5 }).sidebarWidth).toBe(288);
  });

  it("通过受限命令读写偏好并读取诊断", async () => {
    const invoke = vi.fn(async (command: string) => command === "read_system_diagnostics"
      ? {
          clientVersion: "0.1.0",
          protocolBaseline: "abc",
          operatingSystem: "linux",
          architecture: "x86_64",
          webviewVersion: "2.48.1",
          sessionType: null,
          desktop: null,
          recentEvents: [
            {
              timestampMs: 1_700_000_000_000,
              level: "warn",
              component: "connection::http_connect",
              event: "http_connect_proxy_tunnel_failed",
              fields: { connection_id: "conn-1", error_category: "proxy_rejected" },
            },
          ],
        }
      : {});
    const store = createPreferencesStore({ invoke } as Pick<TauriIpc, "invoke">);
    await store.load();
    await store.save(DEFAULT_APP_PREFERENCES);
    await store.clearApplicationLogs();
    await store.clearTemporaryFiles();
    await store.clearAllLocalData();
    const diagnostics = await store.readDiagnostics();
    expect(diagnostics.recentEvents).toHaveLength(1);
    expect(diagnostics.recentEvents[0]?.event).toBe("http_connect_proxy_tunnel_failed");
    expect(invoke.mock.calls.map(([command]) => command)).toEqual([
      "load_preferences",
      "save_preferences",
      "clear_application_logs",
      "clear_temporary_files",
      "clear_all_local_data",
      "read_system_diagnostics",
    ]);
  });
});
