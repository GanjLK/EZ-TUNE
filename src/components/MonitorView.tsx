import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Cpu,
  HardDrive,
  MemoryStick,
  Search,
  SearchX,
  SlidersHorizontal,
} from "lucide-react";
import type { SystemMetrics } from "../api";
import { formatBytes, formatUptime, normalize } from "../lib/format";
import { EASE, useReducedMotion } from "../lib/motion";
import { ListSkeleton } from "./Skeletons";
import { EmptyState, ErrorBanner } from "./States";
import { Badge, Button } from "./ui";

export interface TelemetryPoint {
  cpu: number;
  ram: number;
}

type ServiceFilter = "all" | "optimizable";

interface MonitorViewProps {
  metrics: SystemMetrics | null;
  history: TelemetryPoint[];
  error: string | null;
  paused: boolean;
  onRefresh: () => void;
  onGoToServices: () => void;
}

const GAUGE_R = 42;
const GAUGE_LEN = 2 * Math.PI * GAUGE_R;

function gaugeTone(percent: number) {
  if (percent >= 80) return { stroke: "stroke-accent", text: "text-accent-text", hex: "var(--accent)" };
  if (percent >= 60) return { stroke: "stroke-risk", text: "text-risk", hex: "var(--risk)" };
  return { stroke: "stroke-safe", text: "text-safe", hex: "var(--safe)" };
}

export function MonitorView({
  metrics,
  history,
  error,
  paused,
  onRefresh,
  onGoToServices,
}: MonitorViewProps) {
  const reduce = useReducedMotion();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ServiceFilter>("all");

  const filteredServices = useMemo(() => {
    const list = metrics?.services ?? [];
    const needle = normalize(query.trim());
    return list.filter((svc) => {
      if (filter === "optimizable" && !svc.optimizable) return false;
      if (!needle) return true;
      return normalize(`${svc.displayName} ${svc.name} ${svc.pid}`).includes(needle);
    });
  }, [metrics, query, filter]);

  const cpuHistory = useMemo(() => history.map((p) => p.cpu), [history]);
  const ramHistory = useMemo(() => history.map((p) => p.ram), [history]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="px-6 pb-10 pt-2">
        {error && (
          <ErrorBanner
            message={`No se pudo leer el rendimiento del equipo: ${error}`}
            onRetry={onRefresh}
            retryLabel="Reintentar"
          />
        )}

        {metrics === null ? (
          !error && (
            <div className="space-y-4">
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="h-36 animate-pulse rounded-[8px] border border-line bg-surface" />
                <div className="h-36 animate-pulse rounded-[8px] border border-line bg-surface" />
              </div>
              <ListSkeleton rows={6} label="Leyendo rendimiento del equipo" />
            </div>
          )
        ) : (
          <div className="space-y-5">
            {/* Tacómetros en vivo de CPU y RAM */}
            <div className="grid gap-3 lg:grid-cols-2">
              <TelemetryCard
                icon={<Cpu className="size-4" />}
                title="Procesador (CPU)"
                percent={metrics.cpuPercent}
                subtitle={`Encendido: ${formatUptime(metrics.uptimeSecs)}`}
                meta={paused ? "Pausado" : "En vivo · 2 s"}
                series={cpuHistory}
                reduce={Boolean(reduce)}
              />
              <TelemetryCard
                icon={<MemoryStick className="size-4" />}
                title="Memoria RAM"
                percent={metrics.ramPercent}
                subtitle={`${formatBytes(metrics.ramUsedBytes)} en uso de ${formatBytes(metrics.ramTotalBytes)}`}
                meta={`${formatBytes(Math.max(0, metrics.ramTotalBytes - metrics.ramUsedBytes))} libre`}
                series={ramHistory}
                reduce={Boolean(reduce)}
              />
            </div>

            {/* Discos locales */}
            {metrics.disks.length > 0 && (
              <section aria-label="Discos locales">
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
                  <HardDrive className="size-3.5 text-dim" />
                  <span>Espacio en disco</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {metrics.disks.map((disk) => {
                    const tone = gaugeTone(disk.percent);
                    const scale = Math.max(0.01, Math.min(1, disk.percent / 100));
                    return (
                      <div
                        key={disk.drive}
                        className="card-lift rounded-[8px] border border-line bg-surface p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-ink">
                              {disk.drive}
                            </span>
                            <span className="text-[11px] text-dim tabular-nums">
                              {formatBytes(disk.freeBytes)} libres
                            </span>
                          </div>
                          <span className={`font-mono text-xs font-semibold tabular-nums ${tone.text}`}>
                            {Math.round(disk.percent)} %
                          </span>
                        </div>
                        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-canvas">
                          <motion.div
                            initial={false}
                            animate={{ scaleX: scale }}
                            transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
                            style={{ backgroundColor: tone.hex }}
                            className="h-full origin-left rounded-full"
                          />
                        </div>
                        <div className="mt-2 flex justify-between text-[11px] text-muted tabular-nums">
                          <span>{formatBytes(disk.usedBytes)} usados</span>
                          <span>Total {formatBytes(disk.totalBytes)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Servicios activos */}
            <section aria-label="Servicios activos">
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <Activity className="size-3.5 text-dim" />
                  <h2 className="text-xs font-semibold text-ink">Servicios activos</h2>
                  <Badge tone="neutral">
                    {metrics.runningServices} / {metrics.totalServices}
                  </Badge>
                </div>

                <div className="relative ml-auto w-48">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
                  <label htmlFor="monitor-svc-search" className="sr-only">
                    Buscar servicio activo
                  </label>
                  <input
                    id="monitor-svc-search"
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Buscar servicio…"
                    className="h-8 w-full rounded-[6px] border border-line-strong bg-surface pl-8 pr-2.5 text-xs text-ink placeholder:text-dim transition-colors focus:border-accent/60"
                  />
                </div>

                <div
                  role="group"
                  aria-label="Filtrar servicios activos"
                  className="flex items-center gap-0.5 rounded-md border border-line bg-surface p-0.5"
                >
                  {(
                    [
                      { value: "all", label: "Todos" },
                      { value: "optimizable", label: "Optimizables" },
                    ] as const
                  ).map((option) => {
                    const active = filter === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setFilter(option.value)}
                        className={`relative h-7 rounded-[4px] px-2.5 text-[12px] transition-colors duration-150 ${
                          active ? "text-ink" : "text-muted hover:text-ink"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="monitor-svc-filter"
                            aria-hidden="true"
                            className="absolute inset-0 rounded-[4px] bg-raised"
                            transition={{ type: "spring", stiffness: 520, damping: 38 }}
                          />
                        )}
                        <span className="relative z-10">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredServices.length === 0 ? (
                <EmptyState
                  icon={<SearchX className="size-4" />}
                  title="Ningún servicio activo coincide"
                  description="Prueba con otro nombre o muestra todos los servicios activos."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuery("");
                        setFilter("all");
                      }}
                    >
                      Limpiar filtros
                    </Button>
                  }
                />
              ) : (
                <ul className="divide-y divide-line/60">
                  {filteredServices.map((svc, index) => (
                    <motion.li
                      key={svc.name}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.14,
                        ease: EASE,
                        delay: reduce || index >= 10 ? 0 : index * 0.015,
                      }}
                      className="flex items-center justify-between gap-3 py-2.5 pr-1"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[13px] font-medium text-ink">
                            {svc.displayName}
                          </span>
                          {svc.optimizable && <Badge tone="accent">Optimizable</Badge>}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-dim">
                          <span>{svc.name}</span>
                          {svc.pid > 0 && <span>PID {svc.pid}</span>}
                        </div>
                      </div>

                      {svc.optimizable && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={onGoToServices}
                          className="shrink-0"
                        >
                          <SlidersHorizontal className="size-3.5" />
                          Optimizar
                        </Button>
                      )}
                    </motion.li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function TelemetryCard({
  icon,
  title,
  percent,
  subtitle,
  meta,
  series,
  reduce,
}: {
  icon: React.ReactNode;
  title: string;
  percent: number;
  subtitle: string;
  meta: string;
  series: number[];
  reduce: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const tone = gaugeTone(clamped);

  return (
    <section className="card-lift flex items-center gap-4 rounded-[8px] border border-line bg-surface p-4">
      <div className="relative grid size-28 shrink-0 place-items-center">
        <svg viewBox="0 0 108 108" className="size-28" aria-hidden="true">
          <circle cx="54" cy="54" r={GAUGE_R} strokeWidth="10" className="fill-none stroke-canvas" />
          <circle
            cx="54"
            cy="54"
            r="34"
            strokeWidth="2.5"
            strokeDasharray="1.5 7.4"
            className="fill-none stroke-line-strong/45"
          />
          <circle cx="54" cy="54" r={GAUGE_R} strokeWidth="5.5" className="fill-none stroke-line" />
          <g transform="rotate(-90 54 54)">
            <motion.circle
              cx="54"
              cy="54"
              r={GAUGE_R}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={GAUGE_LEN}
              className={`fill-none ${tone.stroke}`}
              initial={false}
              animate={{ strokeDashoffset: GAUGE_LEN * (1 - clamped / 100) }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 110, damping: 20, mass: 0.8 }
              }
            />
          </g>
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div className="leading-none tabular-nums">
            <span className="text-xl font-bold text-ink">{Math.round(clamped)}</span>
            <span className="text-[11px] text-dim"> %</span>
          </div>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
            <span className="text-dim">{icon}</span>
            <span>{title}</span>
          </div>
          <span className="font-mono text-[10.5px] text-dim">{meta}</span>
        </div>
        <p className="mt-1 truncate text-xs text-muted tabular-nums">{subtitle}</p>
        <div className="mt-3 h-10 w-full">
          <Sparkline values={series} stroke={tone.hex} />
        </div>
      </div>
    </section>
  );
}

function Sparkline({ values, stroke }: { values: number[]; stroke: string }) {
  const width = 220;
  const height = 40;
  const points = values.length > 0 ? values : [0];
  const coords = points.map((val, idx) => {
    const x = points.length === 1 ? width : (idx / (points.length - 1)) * width;
    const y = height - 4 - (Math.max(0, Math.min(100, val)) / 100) * (height - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = coords.join(" ");
  const area = `0,${height} ${line} ${width},${height}`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full overflow-visible" aria-hidden="true">
      <line x1="0" y1={height - 1} x2={width} y2={height - 1} className="stroke-line" strokeWidth="1" />
      {points.length > 1 && (
        <polygon points={area} style={{ fill: stroke, opacity: 0.14 }} />
      )}
      <polyline
        fill="none"
        points={line}
        style={{ stroke }}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
