import { lazy, StrictMode, Suspense } from "react";
import { Provider } from "react-redux";

import { ApplicationContextMenus } from "./components/ApplicationContextMenus";
import { ApplicationShortcuts } from "./components/ApplicationShortcuts";
import { store } from "./store/store";

const App = lazy(async () => ({ default: (await import("./App")).App }));
const ProtocolDebugView = lazy(async () => ({
  default: (await import("./protocolDebug/ProtocolDebugView"))
    .ProtocolDebugView,
}));

interface ApplicationRootProps {
  readonly protocolDebug: boolean;
}

export function ApplicationRoot({ protocolDebug }: ApplicationRootProps) {
  return (
    <StrictMode>
      <ApplicationContextMenus />
      <ApplicationShortcuts />
      <Suspense fallback={<StartupShell />}>
        {protocolDebug
          ? <ProtocolDebugView />
          : (
            <Provider store={store}>
              <App />
            </Provider>
          )}
      </Suspense>
    </StrictMode>
  );
}

function StartupShell() {
  return (
    <div className="startup-shell" data-tauri-drag-region role="status">
      <aside aria-hidden="true">
        <strong>Codex</strong>
        <span />
        <span />
        <span />
      </aside>
      <main>
        <span className="startup-shell__spinner" />
        <strong>正在启动 Codex Desktop Linux</strong>
      </main>
    </div>
  );
}
