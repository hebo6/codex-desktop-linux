import { createRoot } from "react-dom/client";

import { ApplicationRoot } from "./ApplicationRoot";
import "./styles/global.css";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("缺少应用根节点");
}

const protocolDebug =
  new URLSearchParams(window.location.search).get("view") === "protocol-debug";

createRoot(rootElement).render(
  <ApplicationRoot protocolDebug={protocolDebug} />,
);
