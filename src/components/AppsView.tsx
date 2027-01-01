import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CircleCheck,
  CircleX,
  Compass,
  Download,
  Globe,
  PackageOpen,
  RefreshCw,
  Search,
  SearchX,
  Shield,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { AppPackage, BraveStatus, ChromiumStatus, EdgeStatus, ItemResult } from "../api";
import { normalize } from "../lib/format";
import { EASE, useReducedMotion } from "../lib/motion";
import { ListSkeleton } from "./Skeletons";
import { SelectionPresetBar } from "./SelectionPresetBar";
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
  edgeStatus: EdgeStatus | null;
  edgeLoading: boolean;
  edgeError: string | null;
  onRemoveEdge: (removeProfile: boolean) => void;
  onReloadEdge: () => void;
  chromiumStatus: ChromiumStatus | null;
  chromiumLoading: boolean;
  chromiumError: string | null;
  onInstallChromium: () => void;
  onReloadChromium: () => void;
  braveStatus: BraveStatus | null;
  braveLoading: boolean;
  braveError: string | null;
  onInstallBrave: (debloat: boolean) => void;
  onReloadBrave: () => void;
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
  edgeStatus,
  edgeLoading,
  edgeError,
  onRemoveEdge,
  onReloadEdge,
  chromiumStatus,
  chromiumLoading,
  chromiumError,
  onInstallChromium,
  onReloadChromium,
  braveStatus,
  braveLoading,
  braveError,
  onInstallBrave,
  onReloadBrave,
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
  const selectedVisibleCount = visibleIds.filter((id) => selected.has(id)).length;
  const isNoneActive = selectedVisibleCount === 0;
  const isAllActive = visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
  const isSuggestedActive =
    suggestedIds.length > 0 &&
    selectedVisibleCount === suggestedIds.length &&
    suggestedIds.every((id) => selected.has(id));
  const filtering = query.trim() !== "";

  function selectOnlySuggested() {
    const keep = new Set(suggestedIds);
    const toUncheck = visibleIds.filter((id) => !keep.has(id));
    if (toUncheck.length > 0) onBulk(toUncheck, false);
    if (suggestedIds.length > 0) onBulk(suggestedIds, true);
  }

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
            className="h-8 w-full rounded-[6px] border border-line-strong bg-surface pl-8 pr-2.5 text-xs text-ink placeholder:text-dim transition-colors focus:border-accent/60 disabled:opacity-40"
          />
        </div>

        <SelectionPresetBar
          layoutKey="apps"
          suggestedLabel="Solo sugeridas"
          suggestedCount={suggestedIds.length}
          allCount={visibleIds.length}
          selectedCount={selectedVisibleCount}
          isSuggestedActive={isSuggestedActive}
          isAllActive={isAllActive}
          isNoneActive={isNoneActive}
          disabled={locked}
          onSelectSuggested={selectOnlySuggested}
          onSelectAll={() => onBulk(visibleIds, true)}
          onSelectNone={() => onBulk(visibleIds, false)}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="px-6 pb-28 pt-4">
          <div className="mb-4 grid gap-3 lg:grid-cols-2">
            <EdgeCard
              status={edgeStatus}
              loading={edgeLoading}
              error={edgeError}
              locked={locked}
              onAction={onRemoveEdge}
              onRetry={onReloadEdge}
            />
            <ChromiumCard
              status={chromiumStatus}
              loading={chromiumLoading}
              error={chromiumError}
              locked={locked}
              onAction={onInstallChromium}
              onRetry={onReloadChromium}
            />
            <div className="lg:col-span-2">
              <BraveCard
                status={braveStatus}
                loading={braveLoading}
                error={braveError}
                locked={locked}
                onAction={onInstallBrave}
                onRetry={onReloadBrave}
              />
            </div>
          </div>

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

function EdgeCard({
  status,
  loading,
  error,
  locked,
  onAction,
  onRetry,
}: {
  status: EdgeStatus | null;
  loading: boolean;
  error: string | null;
  locked: boolean;
  onAction: (removeProfile: boolean) => void;
  onRetry: () => void;
}) {
  const reduce = useReducedMotion();
  const [removeProfile, setRemoveProfile] = useState(false);

  if (loading && status === null) {
    return (
      <div
        role="status"
        aria-label="Comprobando el estado de Microsoft Edge"
        className="flex items-center justify-between gap-4 rounded-[8px] border border-line bg-surface p-4 animate-pulse"
      >
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3.5 w-36 rounded-sm bg-line" />
          <div className="h-2.5 w-72 max-w-full rounded-sm bg-line/60" />
        </div>
        <div className="h-8 w-28 shrink-0 rounded-[6px] bg-line/70" />
      </div>
    );
  }

  if (error && status === null) {
    return (
      <ErrorBanner
        message={`No se pudo comprobar Microsoft Edge: ${error}`}
        onRetry={locked ? undefined : onRetry}
        retryLabel="Comprobar"
      />
    );
  }

  if (!status) return null;

  const done = !status.installed && status.blocked;
  const badgeTone = status.installed ? "risk" : status.blocked ? "safe" : "neutral";
  const badgeText = status.installed
    ? status.version
      ? `Instalado (${status.version})`
      : "Instalado"
    : status.blocked
      ? "Eliminado y bloqueado"
      : "No instalado";

  return (
    <motion.section
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: EASE }}
      aria-label="Microsoft Edge"
      className="card-lift flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-[8px] border border-line bg-surface p-4"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[6px] border border-line bg-canvas text-muted">
          <Globe className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[13.5px] font-semibold leading-snug text-ink">Microsoft Edge</h2>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={badgeText}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="inline-flex"
              >
                <Badge tone={badgeTone}>{badgeText}</Badge>
              </motion.span>
            </AnimatePresence>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {done
              ? "El navegador no está instalado y Windows Update tiene bloqueada su reinstalación. WebView2 sigue intacto para esta y otras apps."
              : status.installed
                ? "Desinstala el navegador completo, limpia sus servicios y bloquea que Windows Update lo vuelva a instalar. Conserva WebView2 intacto."
                : "El navegador no aparece instalado, pero aún falta bloquear su reinstalación automática por Windows Update. Conserva WebView2 intacto."}
          </p>
          {!done && (
            <div className="mt-2.5 flex items-center gap-2">
              <Checkbox
                id="edge-remove-profile"
                checked={removeProfile}
                disabled={locked || loading}
                onCheckedChange={setRemoveProfile}
                label="Borrar también el perfil y caché de usuario de Edge"
              />
              <label
                htmlFor={locked || loading ? undefined : "edge-remove-profile"}
                className="cursor-pointer text-[11.5px] leading-snug text-muted"
              >
                Borrar también el perfil y caché de Edge (<span className="font-mono text-[10.5px]">%LOCALAPPDATA%\Microsoft\Edge</span>)
              </label>
            </div>
          )}
        </div>
      </div>

      {!done && (
        <Button
          variant={status.installed ? "danger" : "outline"}
          size="sm"
          disabled={locked || loading}
          onClick={() => onAction(removeProfile)}
          className="shrink-0"
        >
          {status.installed ? (
            <>
              <Trash2 className="size-3.5" />
              Eliminar Edge
            </>
          ) : (
            <>
              <ShieldAlert className="size-3.5" />
              Bloquear reinstalación
            </>
          )}
        </Button>
      )}
    </motion.section>
  );
}

function ChromiumCard({
  status,
  loading,
  error,
  locked,
  onAction,
  onRetry,
}: {
  status: ChromiumStatus | null;
  loading: boolean;
  error: string | null;
  locked: boolean;
  onAction: () => void;
  onRetry: () => void;
}) {
  const reduce = useReducedMotion();

  if (loading && status === null) {
    return (
      <div
        role="status"
        aria-label="Comprobando el estado de Ungoogled Chromium"
        className="flex items-center justify-between gap-4 rounded-[8px] border border-line bg-surface p-4 animate-pulse"
      >
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3.5 w-40 rounded-sm bg-line" />
          <div className="h-2.5 w-72 max-w-full rounded-sm bg-line/60" />
        </div>
        <div className="h-8 w-24 shrink-0 rounded-[6px] bg-line/70" />
      </div>
    );
  }

  if (error && status === null) {
    return (
      <ErrorBanner
        message={`No se pudo comprobar Ungoogled Chromium: ${error}`}
        onRetry={locked ? undefined : onRetry}
        retryLabel="Comprobar"
      />
    );
  }

  if (!status) return null;

  const badgeTone = status.installed ? "safe" : "neutral";
  const badgeText = status.installed
    ? status.version
      ? `Instalado (${status.version})`
      : "Instalado"
    : "No instalado";

  return (
    <motion.section
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: EASE, delay: reduce ? 0 : 0.04 }}
      aria-label="Ungoogled Chromium"
      className="card-lift flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-[8px] border border-line bg-surface p-4"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[6px] border border-line bg-canvas text-muted">
          <Compass className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[13.5px] font-semibold leading-snug text-ink">Ungoogled Chromium</h2>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={badgeText}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="inline-flex"
              >
                <Badge tone={badgeTone}>{badgeText}</Badge>
              </motion.span>
            </AnimatePresence>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Navegador Chromium sin servicios de Google ni telemetría. No se actualiza solo: puedes
            instalarlo o actualizarlo desde aquí cuando quieras.
          </p>
        </div>
      </div>

      <Button
        variant={status.installed ? "outline" : "primary"}
        size="sm"
        disabled={locked || loading}
        onClick={onAction}
        className="shrink-0"
      >
        {status.installed ? (
          <>
            <RefreshCw className="size-3.5" />
            Actualizar
          </>
        ) : (
          <>
            <Download className="size-3.5" />
            Instalar
          </>
        )}
      </Button>
    </motion.section>
  );
}

function BraveCard({
  status,
  loading,
  error,
  locked,
  onAction,
  onRetry,
}: {
  status: BraveStatus | null;
  loading: boolean;
  error: string | null;
  locked: boolean;
  onAction: (debloat: boolean) => void;
  onRetry: () => void;
}) {
  const reduce = useReducedMotion();
  const [debloat, setDebloat] = useState(true);

  if (loading && status === null) {
    return (
      <div
        role="status"
        aria-label="Comprobando el estado de Brave"
        className="flex items-center justify-between gap-4 rounded-[8px] border border-line bg-surface p-4 animate-pulse"
      >
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3.5 w-32 rounded-sm bg-line" />
          <div className="h-2.5 w-72 max-w-full rounded-sm bg-line/60" />
        </div>
        <div className="h-8 w-24 shrink-0 rounded-[6px] bg-line/70" />
      </div>
    );
  }

  if (error && status === null) {
    return (
      <ErrorBanner
        message={`No se pudo comprobar Brave: ${error}`}
        onRetry={locked ? undefined : onRetry}
        retryLabel="Comprobar"
      />
    );
  }

  if (!status) return null;

  const badgeTone = status.installed ? "safe" : "neutral";
  const badgeText = status.installed
    ? status.version
      ? `Instalado (${status.version})`
      : "Instalado"
    : "No instalado";

  return (
    <motion.section
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: EASE, delay: reduce ? 0 : 0.08 }}
      aria-label="Brave"
      className="card-lift flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-[8px] border border-line bg-surface p-4"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[6px] border border-line bg-canvas text-muted">
          <Shield className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[13.5px] font-semibold leading-snug text-ink">Brave</h2>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={badgeText}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="inline-flex"
              >
                <Badge tone={badgeTone}>{badgeText}</Badge>
              </motion.span>
            </AnimatePresence>
            {status.debloated && <Badge tone="accent">Sin bloat</Badge>}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Navegador Chromium con bloqueador de anuncios y rastreadores integrado. Se instala o
            actualiza vía winget o GitHub Releases oficial.
          </p>
          {!status.debloated && (
            <div className="mt-2.5 flex items-center gap-2">
              <Checkbox
                id="brave-apply-debloat"
                checked={debloat}
                disabled={locked || loading}
                onCheckedChange={setDebloat}
                label="Aplicar debloat de Brave"
              />
              <label
                htmlFor={locked || loading ? undefined : "brave-apply-debloat"}
                className="cursor-pointer text-[11.5px] leading-snug text-muted"
              >
                Aplicar debloat de Brave (desactiva Rewards, Wallet, VPN y Leo AI con respaldo)
              </label>
            </div>
          )}
        </div>
      </div>

      <Button
        variant={status.installed ? "outline" : "primary"}
        size="sm"
        disabled={locked || loading}
        onClick={() => onAction(!status.debloated && debloat)}
        className="shrink-0"
      >
        {status.installed ? (
          <>
            <RefreshCw className="size-3.5" />
            Actualizar
          </>
        ) : (
          <>
            <Download className="size-3.5" />
            Instalar
          </>
        )}
      </Button>
    </motion.section>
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
  const delay = reduce || index >= 10 ? 0 : index * 0.018;
  const id = `app-${app.fullName}`;

  return (
    <motion.li
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE, delay } }}
      className={`flex items-start gap-3 border-b border-line/70 py-2.5 pr-2 transition-colors hover:bg-surface/50 ${
        checked ? "bg-accent/[0.06]" : ""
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
              result.ok ? "text-safe" : "text-danger"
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
