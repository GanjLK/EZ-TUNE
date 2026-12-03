import { createContext, useContext } from "react";

export const EASE = [0.23, 1, 0.32, 1] as const;

export const layoutTransition = { duration: 0.18, ease: EASE } as const;

export type MotionPref = "full" | "reduced";

const STORAGE_KEY = "eztune-animaciones";

export function readMotion(): MotionPref {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "reduced" || saved === "full") return saved;
  } catch {
    // Sin localStorage solo se pierde la preferencia, no las animaciones.
  }
  return "full";
}

export function rememberMotion(pref: MotionPref) {
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Sin localStorage solo se pierde la preferencia, no las animaciones.
  }
}

export function applyMotion(pref: MotionPref) {
  document.documentElement.dataset.motion = pref;
}

export const MotionPrefContext = createContext(false);

export function useReducedMotion(): boolean {
  return useContext(MotionPrefContext);
}
