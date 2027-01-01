import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Archive,
  CalendarClock,
  CircleHelp,
  Compass,
  Eraser,
  FolderOpen,
  Gauge,
  Monitor,
  Moon,
  Package,
  RefreshCw,
  Search,
  SearchX,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import type { BraveStatus, Change, ChromiumStatus, EdgeStatus } from "../api";
import { normalize } from "../lib/format";
import type { ThemePref } from "../lib/theme";
import { SECTION_META, type View } from "../views";
import { Badge } from "./ui";

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  badge?: { text: string; tone: "safe" | "risk" | "neutral" | "accent" };
  keywords: string;
  icon: ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  instant: boolean;
  onClose: () => void;
  changes: Change[] | null;
  selected: Set<string>;
  maximo: boolean;
  theme: ThemePref;
  animations: boolean;
  edgeStatus: EdgeStatus | null;
  chromiumStatus: ChromiumStatus | null;
  braveStatus: BraveStatus | null;
  onNavigate: (view: View) => void;
  onToggleChange: (id: string, checked: boolean) => void;
  onRescan: () => void;
  onToggleMaximo: () => void;
  onTheme: (pref: ThemePref) => void;
  onToggleAnimations: () => void;
  onOpenBackupsFolder: () => void;
  onRemoveEdge: () => void;
  onInstallChromium: () => void;
  onInstallBrave: () => void;
  onHelp: () => void;
}

export function CommandPalette({
  open,
  instant,
  onClose,
  changes,
  selected,
  maximo,
  theme,
  animations,
  edgeStatus,
  chromiumStatus,
  braveStatus,
  onNavigate,
  onToggleChange,
  onRescan,
  onToggleMaximo,
  onTheme,
  onToggleAnimations,
  onOpenBackupsFolder,
  onRemoveEdge,
  onInstallChromium,
  onInstallBrave,
  onHelp,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
  }, [open]);

  const baseItems = useMemo<PaletteItem[]>(() => {
    const items: PaletteItem[] = [
      {
        id: "nav:services",
        group: "Secciones",
        title: "Ir a Servicios",
        subtitle: "Servicios en segundo plano y arranque",
        keywords: "servicios services daemon",
        icon: <SlidersHorizontal className="size-4" />,
        run: () => onNavigate("services"),
      },
      {
        id: "nav:tasks",
        group: "Secciones",
        title: "Ir a Tareas programadas",
        subtitle: "Tareas automáticas de Windows",
        keywords: "tareas tasks programadas schtasks",
        icon: <CalendarClock className="size-4" />,
        run: () => onNavigate("tasks"),
      },
      {
        id: "nav:privacy",
        group: "Secciones",
        title: "Ir a Privacidad y sistema",
        subtitle: "Políticas de telemetría, IA, Brave, rendimiento y gaming",
        keywords: "privacidad privacy registro telemetria copilot ia recall brave gaming",
        icon: <ShieldCheck className="size-4" />,
        run: () => onNavigate("privacy"),
      },
      {
        id: "nav:cleanup",
        group: "Secciones",
        title: "Ir a Limpieza",
        subtitle: "Temporales, Windows Update, registros, papelera y perfiles huérfanos",
        keywords: "limpieza cleanup temp basura disco espacio papelera cache edge",
        icon: <Eraser className="size-4" />,
        run: () => onNavigate("cleanup"),
      },
      {
        id: "nav:apps",
        group: "Secciones",
        title: "Ir a Apps",
        subtitle: "Apps preinstaladas, Microsoft Edge y Ungoogled Chromium",
        keywords: "apps tienda store edge chromium navegador",
        icon: <Package className="size-4" />,
        run: () => onNavigate("apps"),
      },
      {
        id: "nav:monitor",
        group: "Secciones",
        title: "Ir a Rendimiento",
        subtitle: "CPU, memoria RAM, discos locales y servicios activos",
        keywords: "rendimiento monitor cpu ram memoria disco servicios activos telemetria",
        icon: <Gauge className="size-4" />,
        run: () => onNavigate("monitor"),
      },
      {
        id: "nav:backups",
        group: "Secciones",
        title: "Ir a Respaldos",
        subtitle: "Copias de seguridad y restauración",
        keywords: "respaldos backups restaurar",
        icon: <Archive className="size-4" />,
        run: () => onNavigate("backups"),
      },
      {
        id: "act:rescan",
        group: "Acciones",
        title: "Volver a escanear el equipo",
        subtitle: "Relee servicios, tareas y políticas de Windows",
        keywords: "escanear recargar actualizar estado",
        icon: <RefreshCw className="size-4" />,
        run: onRescan,
      },
      {
        id: "act:maximo",
        group: "Acciones",
        title: maximo ? "Desactivar Modo máximo" : "Activar Modo máximo",
        subtitle: maximo
          ? "Deja servicios secundarios en Manual en vez de Deshabilitado"
          : "Deshabilita del todo los servicios que irían a Manual",
        badge: { text: maximo ? "Activo" : "Apagado", tone: maximo ? "accent" : "neutral" },
        keywords: "modo maximo servicios agresivo",
        icon: <Zap className="size-4" />,
        run: onToggleMaximo,
      },
      {
        id: "act:chromium",
        group: "Acciones",
        title: chromiumStatus?.installed
          ? "Actualizar Ungoogled Chromium"
          : "Instalar Ungoogled Chromium",
        subtitle: "Navegador Chromium sin servicios de Google",
        keywords: "ungoogled chromium navegador browser descargar instalar",
        icon: <Compass className="size-4" />,
        run: onInstallChromium,
      },
      {
        id: "act:brave",
        group: "Acciones",
        title: braveStatus?.installed ? "Actualizar Brave" : "Instalar Brave",
        subtitle: "Navegador con bloqueador de anuncios y opción de debloat",
        keywords: "brave navegador browser descargar instalar actualizar debloat",
        icon: <Shield className="size-4" />,
        run: onInstallBrave,
      },
      {
        id: "act:backups-folder",
        group: "Acciones",
        title: "Abrir carpeta de respaldos",
        subtitle: "Abre el directorio JSON de copias en el Explorador",
        keywords: "carpeta explorer respaldos json",
        icon: <FolderOpen className="size-4" />,
        run: onOpenBackupsFolder,
      },
      {
        id: "act:help",
        group: "Acciones",
        title: "Ver guía: Cómo funciona",
        keywords: "ayuda guia bienvenida",
        icon: <CircleHelp className="size-4" />,
        run: onHelp,
      },
      {
        id: "theme:dark",
        group: "Apariencia",
        title: "Cambiar a tema oscuro",
        badge: theme === "dark" ? { text: "Actual", tone: "accent" } : undefined,
        keywords: "tema oscuro dark asfalto",
        icon: <Moon className="size-4" />,
        run: () => onTheme("dark"),
      },
      {
        id: "theme:light",
        group: "Apariencia",
        title: "Cambiar a tema claro",
        badge: theme === "light" ? { text: "Actual", tone: "accent" } : undefined,
        keywords: "tema claro light pit lane",
        icon: <Sun className="size-4" />,
        run: () => onTheme("light"),
      },
      {
        id: "theme:system",
        group: "Apariencia",
        title: "Usar tema del sistema",
        badge: theme === "system" ? { text: "Actual", tone: "accent" } : undefined,
        keywords: "tema sistema windows automatico",
        icon: <Monitor className="size-4" />,
        run: () => onTheme("system"),
      },
      {
        id: "motion:toggle",
        group: "Apariencia",
        title: animations ? "Reducir animaciones" : "Activar animaciones",
        subtitle: "Control propio de EZ-Tune, independiente de Windows",
        badge: { text: animations ? "Activas" : "Reducidas", tone: animations ? "accent" : "neutral" },
        keywords: "animaciones zoom movimiento motion velocidad",
        icon: <Sparkles className="size-4" />,
        run: onToggleAnimations,
      },
    ];

    if (!edgeStatus || edgeStatus.installed || !edgeStatus.blocked) {
      items.splice(7, 0, {
        id: "act:edge",
        group: "Acciones",
        title: edgeStatus?.installed === false ? "Bloquear reinstalación de Edge" : "Eliminar Microsoft Edge",
        subtitle: "Conserva WebView2 intacto y bloquea Windows Update",
        keywords: "edge microsoft navegador desinstalar quitar",
        icon: <Trash2 className="size-4" />,
        run: onRemoveEdge,
      });
    }

    return items;
  }, [
    maximo,
    theme,
    animations,
    edgeStatus,
    chromiumStatus,
    braveStatus,
    onNavigate,
    onRescan,
    onToggleMaximo,
    onInstallChromium,
    onInstallBrave,
    onRemoveEdge,
    onOpenBackupsFolder,
    onHelp,
    onTheme,
    onToggleAnimations,
  ]);

  const filtered = useMemo<PaletteItem[]>(() => {
    const needle = normalize(query.trim());
    if (!needle) return baseItems;

    const matchingBase = baseItems.filter((item) =>
      normalize(`${item.title} ${item.subtitle ?? ""} ${item.keywords}`).includes(needle),
    );

    const matchingChanges: PaletteItem[] = [];
    for (const change of changes ?? []) {
      if (matchingChanges.length >= 12) break;
      const hay = normalize(`${change.title} ${change.description} ${change.label}`);
      if (!hay.includes(needle)) continue;
      const isSelected = change.pending && selected.has(change.id);
      matchingChanges.push({
        id: `chg:${change.id}`,
        group: SECTION_META[change.group].nav,
        title: change.title,
        subtitle: `${change.label} (${change.before} -> ${change.after})`,
        badge: !change.pending
          ? { text: "Ya optimizado", tone: "neutral" }
          : isSelected
            ? { text: "Seleccionado", tone: "accent" }
            : change.risk === "aggressive"
              ? { text: "Agresivo", tone: "risk" }
              : { text: "Seguro", tone: "safe" },
        keywords: "",
        icon: <SlidersHorizontal className="size-4" />,
        run: () => {
          onNavigate(change.group);
          if (change.pending) onToggleChange(change.id, !isSelected);
        },
      });
    }

    return [...matchingBase, ...matchingChanges];
  }, [query, baseItems, changes, selected, onNavigate, onToggleChange]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function execute(item: PaletteItem | undefined) {
    if (!item) return;
    onClose();
    item.run();
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length,
      );
    } else if (event.key === "Enter" && filtered.length > 0) {
      event.preventDefault();
      execute(filtered[activeIndex]);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay-motion fixed inset-0 z-50 bg-[color:var(--scrim)] backdrop-blur-[2px]" />
        <Dialog.Content
          asChild
          onKeyDown={handleKeyDown}
        >
          <div
            className={`panel-host pointer-events-none fixed inset-0 z-50 flex items-start justify-center p-6 pt-[12vh] ${
              instant ? "palette-instant" : ""
            }`}
          >
            <div className="panel-body pointer-events-auto flex max-h-[68vh] w-full max-w-lg flex-col overflow-hidden rounded-[10px] border border-line bg-raised shadow-2xl">
              <Dialog.Title className="sr-only">Paleta de comandos</Dialog.Title>
              <Dialog.Description className="sr-only">
                Busca secciones, acciones o cambios pendientes para ejecutarlos con el teclado.
              </Dialog.Description>

              <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
                <Search className="size-4 shrink-0 text-dim" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Ir a sección, acción o buscar cambio…"
                  aria-label="Buscar comando o cambio"
                  className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-dim focus:outline-none"
                />
                <kbd className="rounded-[4px] border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] leading-none text-dim">
                  Esc
                </kbd>
              </div>

              <div ref={listRef} role="listbox" aria-label="Comandos" className="min-h-0 flex-1 overflow-y-auto p-1.5">
                {filtered.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                    <SearchX className="size-5 text-dim" />
                    <p className="mt-2 text-xs font-medium text-ink">Ningún comando coincide</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Prueba con el nombre de una sección, acción, servicio o clave.
                    </p>
                  </div>
                ) : (
                  filtered.map((item, index) => {
                    const active = index === activeIndex;
                    const showGroup = index === 0 || filtered[index - 1].group !== item.group;
                    return (
                      <div key={item.id}>
                        {showGroup && (
                          <div className="px-2.5 pb-1 pt-2 text-[10.5px] font-medium text-dim">
                            {item.group}
                          </div>
                        )}
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          data-index={index}
                          onMouseEnter={() => setActiveIndex(index)}
                          onClick={() => execute(item)}
                          className={`flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left transition-colors duration-100 ${
                            active ? "bg-accent/12 text-ink" : "text-muted hover:text-ink"
                          }`}
                        >
                          <span className={`shrink-0 ${active ? "text-accent-text" : "text-dim"}`}>
                            {item.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[12.5px] font-medium leading-snug text-ink">
                              {item.title}
                            </div>
                            {item.subtitle && (
                              <div className="truncate text-[11px] leading-snug text-dim">
                                {item.subtitle}
                              </div>
                            )}
                          </div>
                          {item.badge && <Badge tone={item.badge.tone}>{item.badge.text}</Badge>}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
