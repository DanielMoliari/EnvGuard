import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import { applyStoredTheme } from "./stores/ui.store";
import App from "./App";

applyStoredTheme();

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
