import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  CircleCheck,
  CircleX,
  PackageOpen,
  RefreshCw,
  Search,
  SearchX,
} from "lucide-react";
import type { AppPackage, ItemResult } from "../api";
import { normalize } from "../lib/format";
import { EASE, layoutTransition } from "../lib/motion";
import { ListSkeleton } from "./Skeletons";
import { EmptyState, ErrorBanner } from "./States";
import { Badge, Button, Checkbox } from "./ui";

interface AppsViewProps {
  apps: AppPackage[] | null;
  selected: Set<string>;
  results: Record<string, ItemResult>;
  error: string | null;
  locked: boolean;
  onToggle: (fullName: string, checked: boolean) => void;
  onBulk: (fullNames: string[], checked: boolean) => void;
  onReload: () => void;
}

export function AppsView({
  apps,
  selected,
  results,
  error,
  locked,
  onToggle,
  onBulk,
  onReload,
}: AppsViewProps) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const needle = normalize(query.trim());
    const list = apps ?? [];
    return [...list]
      .filter((app) => !needle || normalize(`${app.name} ${app.fullName}`).includes(needle))
      .sort((a, b) => Number(b.suggested) - Number(a.suggested) || a.name.localeCompare(b.name, "es"));
  }, [apps, query]);

  const suggestedIds = visible.filter((app) => app.suggested).map((app) => app.fullName);
  const visibleIds = visible.map((app) => app.fullName);
  const hasVisibleSelection = visibleIds.some((id) => selected.has(id));
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const filtering = query.trim() !== "";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-6 py-3">
        <div className="relative w-52">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-dim" />
          <label htmlFor="app-search" className="sr-only">
            Buscar apps
          </label>
          <input
            id="app-search"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            disabled={locked}
            placeholder="Buscar"
            className="h-8 w-full rounded-md border border-line-strong bg-surface pl-8 pr-2.5 text-xs text-ink placeholder:text-dim transition-colors focus:border-brass/50 disabled:opacity-40"
          />
        </div>

        <div className="ml-auto flex items-center gap-3">
          <Button
            variant="quiet"
            disabled={locked || suggestedIds.length === 0}
            onClick={() => onBulk(suggestedIds, true)}
          >
            Solo sugeridas
          </Button>
          <Button
            variant="quiet"
            disabled={locked || allVisibleSelected}
            onClick={() => onBulk(visibleIds, true)}
          >
            Todo
          </Button>
          <Button
            variant="quiet"
            disabled={locked || !hasVisibleSelection}
            onClick={() => onBulk(visibleIds, false)}
          >
            Nada
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-6 pb-28 pt-2">
          {error && (
            <div className="mt-2">
              <ErrorBanner message={error} onRetry={locked ? undefined : onReload} retryLabel="Volver a cargar" />
            </div>
          )}

          {apps === null ? (
            !error && <ListSkeleton rows={6} label="Leyendo las apps instaladas" />
          ) : visible.length === 0 ? (
            filtering ? (
              <EmptyState
                icon={<SearchX className="size-4" />}
                title="Ninguna app coincide"
                description="Prueba con el nombre del paquete o borra la búsqueda."
                action={
                  <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                    Limpiar búsqueda
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<PackageOpen className="size-4" />}
                title="No hay apps que quitar"
                description="Windows no devolvió apps de la Store que se puedan quitar en esta cuenta."
                action={
                  <Button variant="outline" size="sm" onClick={onReload} disabled={locked}>
                    <RefreshCw className="size-3.5" />
                    Volver a cargar
                  </Button>
                }
              />
            )
          ) : (
            <ul aria-label="Apps instaladas">
              {visible.map((app, index) => {
                const checked = selected.has(app.fullName);
                const result = results[app.fullName];
                return (
                  <AppRow
                    key={app.fullName}
                    app={app}
                    index={index}
                    checked={checked}
                    result={result}
                    locked={locked}
                    onToggle={onToggle}
                  />
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function AppRow({
  app,
  index,
  checked,
  result,
  locked,
  onToggle,
}: {
  app: AppPackage;
  index: number;
  checked: boolean;
  result?: ItemResult;
  locked: boolean;
  onToggle: (fullName: string, checked: boolean) => void;
}) {
  const reduce = useReducedMotion();
  const delay = reduce ? 0 : Math.min(index * 0.015, 0.3);
  const id = `app-${app.fullName}`;

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE, delay } }}
      transition={{ layout: layoutTransition }}
      className={`flex items-start gap-3 border-b border-line/70 py-2.5 pr-2 transition-colors hover:bg-surface/50 ${
        checked ? "bg-brass/[0.05]" : ""
      }`}
    >
      <div className="grid size-7 shrink-0 place-items-center">
        <Checkbox
          id={id}
          checked={checked}
          disabled={locked}
          onCheckedChange={(value) => onToggle(app.fullName, value)}
          label={`Seleccionar ${app.name}`}
        />
      </div>

      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <label
            htmlFor={locked ? undefined : id}
            title={app.name}
            className={`max-w-full truncate font-mono text-[12.5px] leading-4 text-ink ${
              locked ? "" : "cursor-pointer"
            }`}
          >
            {app.name}
          </label>
          {app.suggested && <Badge tone="accent">Sugerida</Badge>}
        </div>

        <p className="mt-1 truncate font-mono text-[11px] leading-4 text-dim" title={app.fullName}>
          {app.fullName}
        </p>

        {result && (
          <div
            className={`mt-1 flex items-start gap-1.5 text-[11px] leading-snug ${
              result.ok ? "text-safe" : "text-risk"
            }`}
            title={result.message}
          >
            {result.ok ? (
              <CircleCheck className="mt-px size-3 shrink-0" />
            ) : (
              <CircleX className="mt-px size-3 shrink-0" />
            )}
            <span className="truncate">{result.message}</span>
          </div>
        )}
      </div>
    </motion.li>
  );
}
