import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { unlockSoundOnFirstTap } from "./speech";
import "./style.css";

// The part after # picks the page, so load again when it changes.
window.addEventListener("hashchange", () => window.location.reload());

unlockSoundOnFirstTap();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
