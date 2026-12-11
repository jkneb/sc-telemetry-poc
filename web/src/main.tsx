import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Before App: sets the layer order ahead of the components' own styles
import "./style.scss";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
