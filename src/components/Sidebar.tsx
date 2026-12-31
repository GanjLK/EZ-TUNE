import { useState, type ComponentType } from "react";
import * as Switch from "@radix-ui/react-switch";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  CalendarClock,
  CircleHelp,
  Eraser,
  Gauge,
  Laptop,
  Lock,
  Monitor,
  Package,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import type { DeviceInfo } from "../api";
import { EASE, useReducedMotion } from "../lib/motion";
import type { ThemePref } from "../lib/theme";
import { SECTION_META, type View } from "../views";
import { ThemeSelect } from "./ThemeSelect";
import { Tip, TireMark } from "./ui";

const ITEMS: { view: View; icon: ComponentType<{ className?: string }> }[] = [
  { view: "services", icon: SlidersHorizontal },
  { view: "tasks", icon: CalendarClock },
  { view: "privacy", icon: ShieldCheck },
  { view: "cleanup", icon: Eraser },
  { view: "apps", icon: Package },
  { view: "monitor", icon: Gauge },
  { view: "backups", icon: Archive },
];

interface SidebarProps {
  view: View;
  onNavigate: (view: View) => void;
  counts: Record<View, number>;
  theme: ThemePref;
  onTheme: (pref: ThemePref) => void;
  animations: boolean;
  onAnimations: (enabled: boolean) => void;
  onHelp: () => void;
  device: DeviceInfo | null | undefined; // undefined = cargando, null = no se pudo detectar
  busy?: boolean;
}

export function Sidebar({
  view,
  onNavigate,
  counts,
  theme,
  onTheme,
  animations,
  onAnimations,
  onHelp,
  device,
  busy = false,
}: SidebarProps) {
  const reduce = useReducedMotion();
  const [rev, setRev] = useState(0);

  return (
    <aside className="flex w-[228px] shrink-0 flex-col border-r border-line bg-rail">
      <div className="flex h-16 items-center gap-2.5 px-4">
        <motion.button
          type="button"
          onClick={() => {
            if (!reduce) setRev((n) => n + 1);
          }}
          aria-label="EZ-Tune"
          animate={
            rev > 0 && !reduce
              ? { scale: [1, 1.14, 1], rotate: [0, 360] }
              : { scale: 1, rotate: 0 }
          }
          transition={{ duration: 0.52, ease: EASE }}
          className="shrink-0 rounded-full focus-visible:outline-offset-2"
        >
          <TireMark className="size-8" spinning={busy} interactive={!busy && rev === 0} />
        </motion.button>
        <div className="min-w-0">
          <div className="font-[family-name:var(--font-display)] text-[15px] font-bold leading-none tracking-[-0.02em]">
            EZ<span className="text-accent-text">-Tune</span>
          </div>
          <div className="mt-1 text-[11px] leading-none text-dim">Ajustes de Windows</div>
        </div>
      </div>

      {device === undefined ? (
        <div
          aria-hidden="true"
          className="mx-4 mb-2 h-3 w-24 animate-pulse rounded-sm bg-line"
        />
      ) : device ? (
        <Tip
          content={
            device.laptop
              ? "Bluetooth, cámara, Wi-Fi, sensores y Windows Hello no se desactivan en este equipo."
              : "Bluetooth, cámara, Wi-Fi y audio nunca se desactivan."
          }
        >
          <span
            tabIndex={0}
            className="mx-4 mb-2 flex w-fit cursor-help items-center gap-1.5 rounded-[4px] py-0.5 text-[11px] leading-none text-dim"
          >
            {device.laptop ? (
              <Laptop className="size-3.5 shrink-0" />
            ) : (
              <Monitor className="size-3.5 shrink-0" />
            )}
            {device.summary}
          </span>
        </Tip>
      ) : null}

      <nav aria-label="Secciones" className="flex-1 px-2 py-3">
        <ul className="space-y-0.5">
          {ITEMS.map(({ view: item, icon: Icon }) => {
            const active = item === view;
            const count = counts[item];
            return (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => onNavigate(item)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex h-9 w-full items-center gap-2.5 overflow-hidden rounded-[6px] px-2.5 text-[13px] transition-colors duration-150 ${
                    active ? "font-medium text-ink" : "text-muted hover:bg-raised/60 hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active"
                      className="absolute inset-0 rounded-[6px] border border-accent/25 bg-accent/10"
                      transition={{ type: "spring", stiffness: 520, damping: 38 }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-sm bg-accent"
                      />
                    </motion.span>
                  )}
                  <Icon className={`relative z-10 size-4 ${active ? "text-accent-text" : ""}`} />
                  <span className="relative z-10 flex-1 text-left">
                    {SECTION_META[item].nav}
                  </span>
                  {count > 0 && (
                    <span className="relative z-10 flex h-4 min-w-5 items-center justify-center">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={count}
                          initial={{ opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -3 }}
                          transition={{ duration: 0.14, ease: EASE }}
                          className="rounded-[4px] bg-accent/15 px-1.5 font-mono text-[11px] leading-4 text-accent-text tabular-nums"
                        >
                          {count}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="px-2 pb-1">
        <button
          type="button"
          onClick={onHelp}
          className="flex h-8 w-full items-center gap-2.5 rounded-[6px] px-2.5 text-[12px] text-muted transition-colors duration-150 hover:bg-raised/60 hover:text-ink"
        >
          <CircleHelp className="size-4" />
          Cómo funciona
        </button>
      </div>

      <div className="px-3 pb-2 pt-1">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="animaciones-toggle" className="pl-1 text-[11px] text-dim">
            Animaciones
          </label>
          <Switch.Root
            id="animaciones-toggle"
            checked={animations}
            onCheckedChange={onAnimations}
            aria-label="Animaciones de la aplicación"
            className="relative h-5 w-9 rounded-full border border-line-strong bg-raised transition-colors duration-150 data-[state=checked]:border-accent/70 data-[state=checked]:bg-accent/25"
          >
            <Switch.Thumb className="block size-3.5 translate-x-0.5 rounded-full bg-muted transition-transform duration-150 data-[state=checked]:translate-x-[18px] data-[state=checked]:bg-accent" />
          </Switch.Root>
        </div>
      </div>

      <div className="px-3 pb-3 pt-1">
        <ThemeSelect pref={theme} onChange={onTheme} />
      </div>

      <div className="flex items-center gap-2 border-t border-line px-4 py-3 text-[11px] text-dim">
        <Lock className="size-3.5 shrink-0" />
        Permisos de administrador
      </div>
    </aside>
  );
}
