import { getCurrentWindow } from "@tauri-apps/api/window";

import {
  classifyUnknownError,
  recordDiagnosticEvent,
} from "../diagnostics/diagnosticEvents";

let fullscreenChanging = false;

export async function toggleWindowFullscreen(): Promise<void> {
  if (fullscreenChanging) return;
  fullscreenChanging = true;
  try {
    const appWindow = getCurrentWindow();
    await appWindow.setFullscreen(!await appWindow.isFullscreen());
  } catch (error) {
    recordDiagnosticEvent({
      level: "warn",
      component: "window_fullscreen",
      event: "toggle_fullscreen_failed",
      fields: classifyUnknownError(error),
    });
  } finally {
    fullscreenChanging = false;
  }
}
