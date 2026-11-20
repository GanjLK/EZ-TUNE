export type ThemePref = "light" | "dark" | "system";

const STORAGE_KEY = "debloat-tema";
const TRANSITION_MS = 240;

export function readTheme(): ThemePref {
  const pedido = new URLSearchParams(window.location.search).get("tema");
  if (pedido === "claro") return "light";
  if (pedido === "oscuro") return "dark";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    // Sin localStorage solo se pierde la preferencia, no el tema.
  }
  return "system";
}

export function rememberTheme(pref: ThemePref) {
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Sin localStorage solo se pierde la preferencia, no el tema.
  }
}

function resolveTheme(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

let transitionTimer: number | undefined;

export function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  const next = resolveTheme(pref);
  const changed = root.dataset.theme !== next;
  root.dataset.theme = next;

  if (!changed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.classList.add("theme-transition");
  window.clearTimeout(transitionTimer);
  transitionTimer = window.setTimeout(
    () => root.classList.remove("theme-transition"),
    TRANSITION_MS,
  );
}
