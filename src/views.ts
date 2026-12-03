export type View = "services" | "tasks" | "privacy" | "apps" | "monitor" | "backups";

export const SECTION_META: Record<View, { title: string; description: string; nav: string }> = {
  services: {
    title: "Servicios",
    nav: "Servicios",
    description:
      "Un servicio es un programa que Windows ejecuta de fondo, a veces sin que lo notes. Aquí pones en manual o desactivas los que no usas; si algo deja de funcionar, vuelve atrás desde Respaldos.",
  },
  tasks: {
    title: "Tareas programadas",
    nav: "Tareas",
    description:
      "Una tarea programada es un trabajo que Windows lanza solo cada cierto tiempo. Muchas recopilan datos o se ejecutan de fondo; desactivar las que no usas libera recursos.",
  },
  privacy: {
    title: "Privacidad",
    nav: "Privacidad",
    description:
      "Estas son políticas del registro, la base donde Windows guarda su configuración. Limitan la telemetría, los anuncios y Copilot, y no tocan tus archivos ni tus programas.",
  },
  apps: {
    title: "Apps",
    nav: "Apps",
    description:
      "Una app preinstalada viene con Windows y no siempre la usas. Puedes quitarla de tu cuenta para dejar el menú de inicio más limpio; la Store te deja instalarla otra vez.",
  },
  monitor: {
    title: "Rendimiento",
    nav: "Rendimiento",
    description:
      "Uso en vivo de procesador, memoria RAM, espacio en disco y servicios activos en tu equipo.",
  },
  backups: {
    title: "Respaldos",
    nav: "Respaldos",
    description:
      "Un respaldo es una copia de los ajustes de Windows tal como estaban antes de aplicar cambios. Si algo no te convence, restaura el más reciente y el equipo vuelve a como estaba.",
  },
};
