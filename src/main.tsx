import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { applyMotion, readMotion } from "./lib/motion";
import { applyTheme, readTheme } from "./lib/theme";
import { revealWindow } from "./lib/splash";
import "./styles.css";

applyTheme(readTheme());
applyMotion(readMotion());

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

revealWindow();
