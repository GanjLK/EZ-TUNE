export type View = "services" | "tasks" | "privacy" | "apps" | "backups";

export const SECTION_META: Record<View, { title: string; description: string; nav: string }> = {
  services: {
    title: "Servicios",
    nav: "Servicios",
    description: "Servicios de Windows que puedes detener sin perder nada importante.",
  },
  tasks: {
    title: "Tareas programadas",
    nav: "Tareas",
    description: "Tareas que recopilan datos o se ejecutan solas de fondo.",
  },
  privacy: {
    title: "Privacidad",
    nav: "Privacidad",
    description: "Claves del registro que limitan la telemetría, los anuncios y Copilot.",
  },
  apps: {
    title: "Apps",
    nav: "Apps",
    description: "Aplicaciones de la Store que puedes quitar de tu cuenta.",
  },
  backups: {
    title: "Respaldos",
    nav: "Respaldos",
    description: "Copias de los ajustes anteriores, para volver atrás cuando quieras.",
  },
};
