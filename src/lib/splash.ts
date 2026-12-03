import { getCurrentWindow } from "@tauri-apps/api/window";

const MIN_VISIBLE_MS = 780;
const MAX_VISIBLE_MS = 2200;
const FADE_MS = 350;

let dismissed = false;

function showWindow() {
  try {
    void getCurrentWindow().show().catch(() => {});
  } catch {
    // Sin Tauri (npm run dev en el navegador) no hay ventana que mostrar.
  }
}

/** La ventana arranca oculta para que no se vea el fondo blanco antes del splash. */
export function revealWindow() {
  // Sin requestAnimationFrame: con la ventana oculta el navegador puede no ejecutarlo.
  window.setTimeout(showWindow, 60);
}

/** Quita el splash; nunca antes del mínimo visible para que no parpadee. */
export function dismissSplash() {
  if (dismissed) return;
  dismissed = true;
  window.setTimeout(() => {
    showWindow();
    document.documentElement.classList.add("app-ready");
    const splash = document.getElementById("splash");
    if (!splash) return;
    splash.classList.add("splash-out");
    window.setTimeout(() => splash.remove(), FADE_MS);
  }, Math.max(0, MIN_VISIBLE_MS - performance.now()));
}

// Si React falla al montar, ni el splash ni la ventana se quedan colgados.
window.setTimeout(dismissSplash, MAX_VISIBLE_MS);
