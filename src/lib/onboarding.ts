const WELCOME_KEY = "debloat-bienvenida-vista";

/** Sin localStorage se da por vista: molestaría en cada arranque. */
export function welcomeSeen(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) === "1";
  } catch {
    return true;
  }
}

export function rememberWelcome() {
  try {
    localStorage.setItem(WELCOME_KEY, "1");
  } catch {
    // Sin localStorage solo se pierde la marca; la ayuda sigue en la barra lateral.
  }
}
