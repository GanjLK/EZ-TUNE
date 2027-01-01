import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import * as Tooltip from "@radix-ui/react-tooltip";
import { FolderOpen, Pause, Play, RefreshCw } from "lucide-react";
import { api, demoMode, type AppPackage, type BackupInfo, type BraveStatus, type Change, type ChromiumStatus, type CleanupItem, type CleanupResult, type DeviceInfo, type EdgeStatus, type ItemResult, type SystemMetrics } from "./api";
import { backupDate, errorText, formatBytes, plural } from "./lib/format";
import { applyMotion, EASE, MotionPrefContext, readMotion, rememberMotion, type MotionPref } from "./lib/motion";
import { rememberWelcome, welcomeSeen } from "./lib/onboarding";
import { dismissSplash } from "./lib/splash";
import { applyTheme, readTheme, rememberTheme, type ThemePref } from "./lib/theme";
import type { View } from "./views";
import { SECTION_META } from "./views";
import { ActionBar } from "./components/ActionBar";
import { AppsView } from "./components/AppsView";
import { BackupsView } from "./components/BackupsView";
import { ChangesView } from "./components/ChangesView";
import { CleanupView } from "./components/CleanupView";
import { CommandPalette } from "./components/CommandPalette";
import { ConfirmDialog, type ConfirmRequest } from "./components/ConfirmDialog";
import { MonitorView, type TelemetryPoint } from "./components/MonitorView";
import { ProgressOverlay, type Progress } from "./components/ProgressOverlay";
import { SectionHeader, type Stat } from "./components/SectionHeader";
import { Sidebar } from "./components/Sidebar";
import { Titlebar } from "./components/Titlebar";
import { Toasts, type Toast } from "./components/Toasts";
import { WelcomeDialog } from "./components/WelcomeDialog";
import { Button } from "./components/ui";

type Operation = "scan" | "apply" | "restore" | "remove" | "edge" | "chromium" | "brave" | "cleanup";

// Parámetros solo para capturas del README; en la app de Tauri nunca llegan.
const CAPTURE = new URLSearchParams(window.location.search);

function initialView(): View {
  const vista = CAPTURE.get("vista");
  return vista === "apps"
    ? "apps"
    : vista === "respaldos"
      ? "backups"
      : vista === "limpieza"
        ? "cleanup"
        : "services";
}

export default function App() {
  const [view, setView] = useState<View>(initialView);
  const [theme, setTheme] = useState<ThemePref>(readTheme);
  const [motionPref, setMotionPref] = useState<MotionPref>(readMotion);
  const [changes, setChanges] = useState<Change[] | null>(null);
  const [changesError, setChangesError] = useState<string | null>(null);
  const [maximo, setMaximo] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [results, setResults] = useState<Record<string, ItemResult>>({});
  const [operation, setOperation] = useState<Operation | null>("scan");

  const [apps, setApps] = useState<AppPackage[] | null>(null);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [appsLoading, setAppsLoading] = useState(false);
  const [selectedApps, setSelectedApps] = useState<Set<string>>(() => new Set());
  const [appResults, setAppResults] = useState<Record<string, ItemResult>>({});

  const [edgeStatus, setEdgeStatus] = useState<EdgeStatus | null>(null);
  const [edgeLoading, setEdgeLoading] = useState(false);
  const [edgeError, setEdgeError] = useState<string | null>(null);

  const [chromiumStatus, setChromiumStatus] = useState<ChromiumStatus | null>(null);
  const [chromiumLoading, setChromiumLoading] = useState(false);
  const [chromiumError, setChromiumError] = useState<string | null>(null);

  const [braveStatus, setBraveStatus] = useState<BraveStatus | null>(null);
  const [braveLoading, setBraveLoading] = useState(false);
  const [braveError, setBraveError] = useState<string | null>(null);

  const [backups, setBackups] = useState<BackupInfo[] | null>(null);
  const [backupsError, setBackupsError] = useState<string | null>(null);
  const [backupsLoading, setBackupsLoading] = useState(false);

  const [cleanupItems, setCleanupItems] = useState<CleanupItem[] | null>(null);
  const [cleanupError, setCleanupError] = useState<string | null>(null);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [selectedCleanup, setSelectedCleanup] = useState<Set<string>>(() => new Set());
  const [cleanupResults, setCleanupResults] = useState<Record<string, CleanupResult>>({});

  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [metricsHistory, setMetricsHistory] = useState<TelemetryPoint[]>([]);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [metricsError, setMetricsError] = useState<string | null>(null);
  const [monitorPaused, setMonitorPaused] = useState(false);

  const [dialog, setDialog] = useState<ConfirmRequest | null>(null);
  const [progress, setProgress] = useState<Progress | null>(() =>
    CAPTURE.get("progreso") === "1"
      ? { kind: "apply", title: "Aplicando cambios", stage: "running", log: [] }
      : null,
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [welcome, setWelcome] = useState(() => {
    const pedida = CAPTURE.get("bienvenida");
    if (pedida !== null) return pedida === "1";
    return !demoMode && !welcomeSeen();
  });
  const [device, setDevice] = useState<DeviceInfo | null | undefined>(undefined);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteInstant, setPaletteInstant] = useState(false);
  const toastSeq = useRef(0);
  const reduceMotion = motionPref === "reduced";

  const locked = operation !== null;
  const scanning = operation === "scan";
  const busy =
    locked ||
    appsLoading ||
    edgeLoading ||
    chromiumLoading ||
    braveLoading ||
    backupsLoading ||
    cleanupLoading ||
    metricsLoading;

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    // null deja la barra sin la línea: si falla la detección no hay error visible.
    void api.deviceInfo().then(setDevice, () => setDevice(null));
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (locked || dialog !== null || progress !== null) return;
        setPaletteInstant(true);
        setPaletteOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [locked, dialog, progress]);

  useEffect(() => {
    applyMotion(motionPref);
  }, [motionPref]);

  function changeTheme(pref: ThemePref) {
    rememberTheme(pref);
    setTheme(pref);
  }

  function changeMotion(pref: MotionPref) {
    rememberMotion(pref);
    setMotionPref(pref);
  }

  function closeWelcome() {
    rememberWelcome();
    setWelcome(false);
  }

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (text: string) => {
      const id = ++toastSeq.current;
      setToasts((current) => [...current.slice(-2), { id, text }]);
      window.setTimeout(() => dismissToast(id), 7000);
    },
    [dismissToast],
  );

  const runScan = useCallback(
    async (mode: boolean) => {
      setOperation("scan");
      setChangesError(null);
      try {
        const next = await api.scan(mode);
        setChanges(next);
        setResults({});
        setSelected(new Set(next.filter((change) => change.pending && change.selected).map((change) => change.id)));
        return true;
      } catch (error) {
        const message = errorText(error);
        setChangesError(message);
        toast(`No se pudo leer el estado de Windows: ${message}`);
        return false;
      } finally {
        setOperation(null);
      }
    },
    [toast],
  );

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void runScan(true).finally(dismissSplash);
  }, [runScan]);

  const loadEdge = useCallback(async () => {
    setEdgeLoading(true);
    setEdgeError(null);
    try {
      setEdgeStatus(await api.edgeStatus());
    } catch (error) {
      setEdgeError(errorText(error));
    } finally {
      setEdgeLoading(false);
    }
  }, []);

  const loadChromium = useCallback(async () => {
    setChromiumLoading(true);
    setChromiumError(null);
    try {
      setChromiumStatus(await api.chromiumStatus());
    } catch (error) {
      setChromiumError(errorText(error));
    } finally {
      setChromiumLoading(false);
    }
  }, []);

  const loadBrave = useCallback(async () => {
    setBraveLoading(true);
    setBraveError(null);
    try {
      setBraveStatus(await api.braveStatus());
    } catch (error) {
      setBraveError(errorText(error));
    } finally {
      setBraveLoading(false);
    }
  }, []);

  const loadApps = useCallback(
    async (preselect: boolean) => {
      setAppsLoading(true);
      setAppsError(null);
      try {
        const list = await api.listApps();
        setApps(list);
        setAppResults({});
        setSelectedApps(
          preselect ? new Set(list.filter((app) => app.suggested).map((app) => app.fullName)) : new Set(),
        );
      } catch (error) {
        const message = errorText(error);
        setAppsError(message);
        toast(`No se pudieron leer las apps instaladas: ${message}`);
      } finally {
        setAppsLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    if (view === "apps" && !locked) {
      if (apps === null && !appsLoading && !appsError) void loadApps(true);
      if (edgeStatus === null && !edgeLoading && !edgeError) void loadEdge();
      if (chromiumStatus === null && !chromiumLoading && !chromiumError) void loadChromium();
      if (braveStatus === null && !braveLoading && !braveError) void loadBrave();
    }
  }, [
    view,
    apps,
    appsLoading,
    appsError,
    edgeStatus,
    edgeLoading,
    edgeError,
    chromiumStatus,
    chromiumLoading,
    chromiumError,
    braveStatus,
    braveLoading,
    braveError,
    locked,
    loadApps,
    loadEdge,
    loadChromium,
    loadBrave,
  ]);

  const loadBackups = useCallback(async () => {
    setBackupsLoading(true);
    setBackupsError(null);
    try {
      setBackups(await api.listBackups());
    } catch (error) {
      const message = errorText(error);
      setBackupsError(message);
      toast(`No se pudieron leer los respaldos: ${message}`);
    } finally {
      setBackupsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (view === "backups" && backups === null && !backupsLoading && !backupsError && !locked) {
      void loadBackups();
    }
  }, [view, backups, backupsLoading, backupsError, locked, loadBackups]);

  const loadCleanup = useCallback(
    async (preselect: boolean) => {
      setCleanupLoading(true);
      setCleanupError(null);
      try {
        const list = await api.scanCleanup();
        setCleanupItems(list);
        setCleanupResults({});
        setSelectedCleanup(
          preselect
            ? new Set(list.filter((item) => item.suggested && item.sizeBytes > 0).map((item) => item.id))
            : new Set(),
        );
      } catch (error) {
        const message = errorText(error);
        setCleanupError(message);
        toast(`No se pudo escanear el espacio recuperable: ${message}`);
      } finally {
        setCleanupLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    if (view === "cleanup" && cleanupItems === null && !cleanupLoading && !cleanupError && !locked) {
      void loadCleanup(true);
    }
  }, [view, cleanupItems, cleanupLoading, cleanupError, locked, loadCleanup]);

  const loadMetrics = useCallback(async () => {
    setMetricsLoading(true);
    setMetricsError(null);
    try {
      const next = await api.systemMetrics();
      setMetrics(next);
      setMetricsHistory((prev) => [...prev.slice(-23), { cpu: next.cpuPercent, ram: next.ramPercent }]);
    } catch (error) {
      setMetricsError(errorText(error));
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view !== "monitor" || locked) return;
    void loadMetrics();
    if (monitorPaused) return;
    const timer = window.setInterval(() => {
      void loadMetrics();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [view, monitorPaused, locked, loadMetrics]);

  const changeById = useMemo(() => {
    return new Map((changes ?? []).map((change) => [change.id, change]));
  }, [changes]);

  const groupChanges = useMemo(() => {
    if (view === "apps" || view === "backups" || view === "monitor" || view === "cleanup") return [];
    return (changes ?? []).filter((change) => change.group === view);
  }, [changes, view]);

  const selectedIds = useMemo(
    () => [...selected].filter((id) => changeById.get(id)?.pending && changeById.get(id)?.group === view),
    [selected, changeById, view],
  );

  const aggressiveCount = selectedIds.filter(
    (id) => changeById.get(id)?.risk === "aggressive",
  ).length;

  const selectedCleanupBytes = useMemo(() => {
    let sum = 0;
    for (const item of cleanupItems ?? []) {
      if (selectedCleanup.has(item.id)) sum += item.sizeBytes;
    }
    return sum;
  }, [cleanupItems, selectedCleanup]);

  const counts = useMemo(() => {
    const next: Record<View, number> = {
      services: 0,
      tasks: 0,
      privacy: 0,
      cleanup: selectedCleanup.size,
      apps: selectedApps.size,
      monitor: 0,
      backups: 0,
    };
    for (const change of changes ?? []) {
      if (change.pending && selected.has(change.id)) next[change.group] += 1;
    }
    return next;
  }, [changes, selected, selectedApps, selectedCleanup]);

  const stats = useMemo<Stat[]>(() => {
    if (view === "cleanup") {
      const list = cleanupItems ?? [];
      const totalBytes = list.reduce((sum, item) => sum + item.sizeBytes, 0);
      return [
        { label: "Recuperable", value: cleanupItems === null ? "…" : formatBytes(totalBytes) },
        {
          label: "Seleccionado",
          value: cleanupItems === null ? "…" : formatBytes(selectedCleanupBytes),
          accent: selectedCleanup.size > 0,
        },
        { label: "Elementos", value: selectedCleanup.size, accent: selectedCleanup.size > 0 },
      ];
    }
    if (view === "apps") {
      const list = apps ?? [];
      return [
        { label: "Instaladas", value: apps === null ? "…" : list.length },
        { label: "Sugeridas", value: apps === null ? "…" : list.filter((app) => app.suggested).length },
        { label: "Seleccionadas", value: selectedApps.size, accent: selectedApps.size > 0 },
      ];
    }
    if (view === "monitor") {
      return [
        { label: "CPU", value: metrics ? `${Math.round(metrics.cpuPercent)} %` : "…" },
        {
          label: "RAM",
          value: metrics
            ? `${formatBytes(metrics.ramUsedBytes)} / ${formatBytes(metrics.ramTotalBytes)}`
            : "…",
        },
        {
          label: "Servicios activos",
          value: metrics ? metrics.runningServices : "…",
          accent: Boolean(metrics),
        },
      ];
    }
    if (view === "backups") {
      const latest = backups?.[0];
      const date = latest ? backupDate(latest.name) : null;
      return [
        { label: "Respaldos", value: backups === null ? "…" : backups.length },
        { label: "Más reciente", value: date?.short ?? "…" },
      ];
    }
    const pendingCount = groupChanges.filter((change) => change.pending).length;
    const selectedCount = groupChanges.filter(
      (change) => change.pending && selected.has(change.id),
    ).length;
    return [
      { label: "Por cambiar", value: changes === null ? "…" : pendingCount },
      { label: "Ya optimizados", value: changes === null ? "…" : groupChanges.length - pendingCount },
      { label: "Seleccionados", value: selectedCount, accent: selectedCount > 0 },
    ];
  }, [view, apps, selectedApps, cleanupItems, selectedCleanup, selectedCleanupBytes, backups, metrics, groupChanges, selected, changes]);

  async function setMaximoAndScan(value: boolean) {
    setMaximo(value);
    const ready = await runScan(value);
    if (!ready) setMaximo(!value);
  }

  function toggleChange(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    setResults((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function bulkChanges(ids: string[], checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
    if (!checked) return;
    setResults((current) => {
      const next = { ...current };
      for (const id of ids) delete next[id];
      return next;
    });
  }

  function toggleApp(fullName: string, checked: boolean) {
    setSelectedApps((current) => {
      const next = new Set(current);
      if (checked) next.add(fullName);
      else next.delete(fullName);
      return next;
    });
    setAppResults((current) => {
      if (!(fullName in current)) return current;
      const next = { ...current };
      delete next[fullName];
      return next;
    });
  }

  function bulkApps(fullNames: string[], checked: boolean) {
    setSelectedApps((current) => {
      const next = new Set(current);
      for (const fullName of fullNames) {
        if (checked) next.add(fullName);
        else next.delete(fullName);
      }
      return next;
    });
    if (!checked) return;
    setAppResults((current) => {
      const next = { ...current };
      for (const fullName of fullNames) delete next[fullName];
      return next;
    });
  }

  function toggleCleanup(id: string, checked: boolean) {
    setSelectedCleanup((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    setCleanupResults((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function bulkCleanup(ids: string[], checked: boolean) {
    setSelectedCleanup((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
    if (!checked) return;
    setCleanupResults((current) => {
      const next = { ...current };
      for (const id of ids) delete next[id];
      return next;
    });
  }

  function askCleanup() {
    const ids = [...selectedCleanup];
    if (ids.length === 0) return;
    const cautionItems = ids.filter(
      (id) => cleanupItems?.find((item) => item.id === id)?.caution,
    );
    setDialog({
      title: `Limpiar ${plural(ids.length, "elemento", "elementos")}`,
      description: `Se liberarán hasta ${formatBytes(selectedCleanupBytes)} de espacio en disco.`,
      points: [
        "Los archivos en uso se omiten de forma segura sin cerrar tus programas.",
        "Tus respaldos de EZ-Tune, WebView2 y cachés de shaders no se tocan.",
      ],
      detail:
        cautionItems.length > 0
          ? `Incluye ${plural(cautionItems.length, "elemento definitivo", "elementos definitivos")} (como Papelera, Windows.old o perfiles huérfanos). No se podrán recuperar después.`
          : undefined,
      confirmLabel: "Limpiar ahora",
      danger: cautionItems.length > 0,
      onConfirm: () => void runSelectedCleanup(ids),
    });
  }

  async function runSelectedCleanup(ids: string[]) {
    setDialog(null);
    setProgress({ kind: "cleanup", title: "Limpiando archivos", stage: "running", log: [] });
    setOperation("cleanup");
    try {
      const cleaned = await api.runCleanup(ids);
      const byId: Record<string, CleanupResult> = {};
      for (const item of cleaned) byId[item.id] = item;
      const ok = cleaned.filter((item) => item.ok).length;
      const totalFreed = cleaned.reduce((sum, item) => sum + item.freedBytes, 0);
      const log = [
        ...cleaned.map((item) => {
          const title = cleanupItems?.find((entry) => entry.id === item.id)?.title ?? item.id;
          return `${title}: ${formatBytes(item.freedBytes)} liberados (${item.message})`;
        }),
        `Total liberado: ${formatBytes(totalFreed)}.`,
      ];
      setCleanupResults((current) => ({ ...current, ...byId }));
      setSelectedCleanup(new Set());
      setProgress({
        kind: "cleanup",
        title: "Limpiando archivos",
        stage: "done",
        log,
        summary: { ok, fail: cleaned.length - ok, okLabel: "Limpiados", failLabel: "Con error" },
      });
    } catch (error) {
      const message = errorText(error);
      setProgress(null);
      toast(`No se pudo completar la limpieza: ${message}`);
    } finally {
      setOperation(null);
    }
  }

  function askApply() {
    const ids = selectedIds;
    if (ids.length === 0) return;
    const perSection = new Map<Change["group"], number>();
    const aggressive: Change[] = [];
    for (const id of ids) {
      const change = changeById.get(id);
      if (!change?.pending) continue;
      perSection.set(change.group, (perSection.get(change.group) ?? 0) + 1);
      if (change.risk === "aggressive") aggressive.push(change);
    }
    const summary = [...perSection]
      .map(([group, count]) => `${plural(count, "cambio", "cambios")} en ${SECTION_META[group].nav}`)
      .join(" y ");
    const names = aggressive
      .slice(0, 3)
      .map((change) => change.title?.trim() || change.label)
      .join(", ");
    const more = aggressive.length > 3 ? ` y ${aggressive.length - 3} más` : "";
    const one = aggressive.length === 1;

    setDialog({
      title: `Aplicar ${plural(ids.length, "cambio", "cambios")}`,
      description: `Se van a aplicar ${summary}.`,
      points: [
        "Antes de tocar Windows se guarda un respaldo y se crea un punto de restauración.",
        "Hay que reiniciar el equipo para que los cambios surtan efecto.",
        "Si algo falla, puedes volver atrás desde Respaldos.",
      ],
      detail:
        aggressive.length > 0
          ? `Incluye ${plural(aggressive.length, "cambio agresivo", "cambios agresivos")}: ${names}${more}. ${
              one ? "Puede" : "Pueden"
            } desactivar algo que uses, como imprimir o el escritorio remoto. Revísalo${one ? "" : "s"} antes.`
          : undefined,
      confirmLabel: ids.length === 1 ? "Aplicar cambio" : "Aplicar cambios",
      onConfirm: () => void applyChanges(ids),
    });
  }

  async function applyChanges(ids: string[]) {
    setDialog(null);
    setProgress({ kind: "apply", title: "Aplicando cambios", stage: "running", log: [] });
    setOperation("apply");
    try {
      const report = await api.apply(ids, maximo);
      const byId: Record<string, ItemResult> = {};
      for (const item of report.results) byId[item.id] = item;
      const ok = report.results.filter((item) => item.ok).length;
      const appliedSet = new Set(ids);
      setResults((current) => ({ ...current, ...byId }));
      setBackups(null);
      try {
        const refreshed = await api.scan(maximo);
        const pendingSet = new Set(refreshed.filter((change) => change.pending).map((change) => change.id));
        setChanges(refreshed);
        setSelected((current) => {
          const next = new Set<string>();
          for (const id of current) {
            if (!appliedSet.has(id) && pendingSet.has(id)) next.add(id);
          }
          return next;
        });
      } catch {
        setSelected((current) => {
          const next = new Set(current);
          for (const id of ids) next.delete(id);
          return next;
        });
      }
      setProgress({
        kind: "apply",
        title: "Aplicando cambios",
        stage: "done",
        log: report.log,
        summary: { ok, fail: report.results.length - ok, okLabel: "Aplicados", failLabel: "Con error" },
        restart: true,
        emptyNote:
          report.results.length === 0
            ? "No se aplicó ningún cambio. Revisa el registro para ver por qué."
            : undefined,
      });
    } catch (error) {
      const message = errorText(error);
      setProgress(null);
      toast(`No se pudieron aplicar los cambios: ${message}`);
    } finally {
      setOperation(null);
    }
  }

  function askRestore(backup: BackupInfo) {
    const date = backupDate(backup.name);
    setDialog({
      title: "Restaurar este respaldo",
      description: `Se volverán a escribir ${
        backup.count === null
          ? "los ajustes guardados"
          : plural(backup.count, "ajuste guardado", "ajustes guardados")
      }${date ? ` del ${date.long}` : ""}. Reinicia el equipo al terminar.`,
      detail: backup.error ?? undefined,
      confirmLabel: "Restaurar",
      onConfirm: () => void restoreBackup(backup),
    });
  }

  async function restoreBackup(backup: BackupInfo) {
    setDialog(null);
    setProgress({ kind: "restore", title: "Restaurando respaldo", stage: "running", log: [] });
    setOperation("restore");
    try {
      const log = await api.restore(backup.path);
      setProgress({ kind: "restore", title: "Restaurando respaldo", stage: "done", log, restart: true });
    } catch (error) {
      const message = errorText(error);
      setProgress(null);
      toast(`No se pudo restaurar el respaldo: ${message}`);
    } finally {
      setOperation(null);
    }
  }

  function askRemove() {
    const fullNames = [...selectedApps];
    if (fullNames.length === 0) return;
    const notSuggested = fullNames.filter(
      (fullName) => !apps?.find((app) => app.fullName === fullName)?.suggested,
    ).length;
    setDialog({
      title: `Quitar ${plural(fullNames.length, "app", "apps")}`,
      description:
        "Se quitan para tu cuenta. Windows no las reinstala solo; puedes volver a instalarlas desde la Store cuando quieras.",
      detail:
        notSuggested > 0
          ? `Incluye ${plural(notSuggested, "app que no está en la lista de sugeridas", "apps que no están en la lista de sugeridas")}. Revísalas antes de continuar.`
          : undefined,
      confirmLabel: "Quitar apps",
      danger: true,
      onConfirm: () => void removeSelectedApps(fullNames),
    });
  }

  async function removeSelectedApps(fullNames: string[]) {
    setDialog(null);
    setProgress({ kind: "remove", title: "Quitando apps", stage: "running", log: [] });
    setOperation("remove");
    try {
      const removed = await api.removeApps(fullNames);
      const byId: Record<string, ItemResult> = {};
      for (const item of removed) byId[item.id] = item;
      const ok = removed.filter((item) => item.ok).length;
      const log = removed.map((item) => {
        const name = apps?.find((app) => app.fullName === item.id)?.name ?? item.id;
        return `${name}: ${item.message}`;
      });
      setAppResults((current) => ({ ...current, ...byId }));
      setSelectedApps(new Set());
      setProgress({
        kind: "remove",
        title: "Quitando apps",
        stage: "done",
        log,
        summary: { ok, fail: removed.length - ok, okLabel: "Quitadas", failLabel: "Con error" },
      });
    } catch (error) {
      const message = errorText(error);
      setProgress(null);
      toast(`No se pudieron quitar las apps: ${message}`);
    } finally {
      setOperation(null);
    }
  }

  function askRemoveEdge(removeProfile = false) {
    const installed = edgeStatus?.installed ?? true;
    setDialog({
      title: installed ? "Eliminar Microsoft Edge" : "Bloquear reinstalación de Edge",
      description: installed
        ? "Se desinstalará el navegador Microsoft Edge del equipo y se bloqueará su reinstalación automática desde Windows Update."
        : "Se aplicarán las políticas para impedir que Windows Update reinstale Microsoft Edge.",
      points: [
        "WebView2 se mantiene intacto para que esta aplicación y el resto de Windows sigan funcionando.",
        "Se guarda un respaldo previo de los servicios y claves de actualización modificadas.",
        ...(removeProfile
          ? ["También se eliminará el perfil y caché de usuario en %LOCALAPPDATA%\\Microsoft\\Edge."]
          : []),
      ],
      detail: removeProfile
        ? "Se borrarán el navegador y tus datos locales de Edge (marcadores, historial y caché) de forma definitiva. Asegúrate de tener otro navegador listo."
        : "La desinstalación del navegador no se puede deshacer desde Respaldos. Asegúrate de tener otro navegador instalado antes de continuar.",
      confirmLabel: installed ? "Eliminar Edge" : "Bloquear reinstalación",
      danger: installed || removeProfile,
      onConfirm: () => void runRemoveEdge(removeProfile),
    });
  }

  async function runRemoveEdge(removeProfile: boolean) {
    setDialog(null);
    setProgress({ kind: "edge", title: "Eliminando Microsoft Edge", stage: "running", log: [] });
    setOperation("edge");
    try {
      const log = await api.removeEdge(removeProfile);
      setBackups(null);
      setCleanupItems(null);
      setProgress({
        kind: "edge",
        title: "Eliminando Microsoft Edge",
        stage: "done",
        log,
        restart: true,
      });
    } catch (error) {
      const message = errorText(error);
      setProgress(null);
      toast(`No se pudo completar la operación con Edge: ${message}`);
    } finally {
      setOperation(null);
    }
  }

  function askInstallChromium() {
    const installed = chromiumStatus?.installed ?? false;
    setDialog({
      title: installed ? "Actualizar Ungoogled Chromium" : "Instalar Ungoogled Chromium",
      description:
        "Descarga e instala la última versión oficial de Ungoogled Chromium, sin servicios de Google ni telemetría.",
      points: [
        "Usa winget (eloston.ungoogled-chromium) y, si no está disponible, el instalador oficial de GitHub Releases.",
        "No modifica tus archivos ni otros navegadores del sistema.",
        "Ungoogled Chromium no tiene actualizador automático; puedes volver aquí cuando quieras actualizarlo.",
      ],
      confirmLabel: installed ? "Actualizar Chromium" : "Instalar Chromium",
      onConfirm: () => void runInstallChromium(),
    });
  }

  async function runInstallChromium() {
    setDialog(null);
    setProgress({ kind: "chromium", title: "Instalando Ungoogled Chromium", stage: "running", log: [] });
    setOperation("chromium");
    try {
      const log = await api.installChromium();
      setProgress({
        kind: "chromium",
        title: "Instalando Ungoogled Chromium",
        stage: "done",
        log,
      });
    } catch (error) {
      const message = errorText(error);
      setProgress(null);
      toast(`No se pudo instalar Ungoogled Chromium: ${message}`);
    } finally {
      setOperation(null);
    }
  }

  function askInstallBrave(debloat = true) {
    const installed = braveStatus?.installed ?? false;
    setDialog({
      title: installed ? "Actualizar Brave" : "Instalar Brave",
      description:
        "Descarga e instala la última versión oficial de Brave, con bloqueo de anuncios y rastreadores integrado.",
      points: [
        "Usa winget (Brave.Brave) y, si no está disponible, el instalador silencioso oficial de GitHub Releases.",
        "No modifica tus archivos ni otros navegadores del sistema.",
        ...(debloat
          ? [
              "Aplica las políticas de debloat (desactiva Rewards, Wallet, VPN y Leo AI) guardando respaldo previo.",
            ]
          : []),
      ],
      confirmLabel: installed ? "Actualizar Brave" : "Instalar Brave",
      onConfirm: () => void runInstallBrave(debloat),
    });
  }

  async function runInstallBrave(debloat: boolean) {
    setDialog(null);
    setProgress({ kind: "brave", title: "Instalando Brave", stage: "running", log: [] });
    setOperation("brave");
    try {
      const log = await api.installBrave(debloat);
      if (debloat) setBackups(null);
      setProgress({
        kind: "brave",
        title: "Instalando Brave",
        stage: "done",
        log,
      });
    } catch (error) {
      const message = errorText(error);
      setProgress(null);
      toast(`No se pudo instalar Brave: ${message}`);
    } finally {
      setOperation(null);
    }
  }

  const closeProgress = useCallback(() => {
    const kind = progress?.kind;
    setProgress(null);
    if (kind === "restore") {
      setBackups(null);
      void runScan(maximo);
    } else if (kind === "remove") {
      void loadApps(false);
    } else if (kind === "edge") {
      void loadEdge();
      void runScan(maximo);
    } else if (kind === "chromium") {
      void loadChromium();
    } else if (kind === "brave") {
      void loadBrave();
      void runScan(maximo);
    } else if (kind === "cleanup") {
      void loadCleanup(false);
    }
  }, [progress, runScan, maximo, loadApps, loadEdge, loadChromium, loadBrave, loadCleanup]);

  async function openBackupsFolder() {
    try {
      await api.openBackupsFolder();
    } catch (error) {
      toast(`No se pudo abrir la carpeta: ${errorText(error)}`);
    }
  }

  const meta = SECTION_META[view];

  let headerAction = (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void runScan(maximo)}
      disabled={locked}
    >
      <RefreshCw className={`size-3.5 ${scanning ? "animate-spin" : ""}`} />
      Volver a escanear
    </Button>
  );

  if (view === "cleanup") {
    headerAction = (
      <Button
        variant="outline"
        size="sm"
        onClick={() => void loadCleanup(true)}
        disabled={locked || cleanupLoading}
      >
        <RefreshCw className={`size-3.5 ${cleanupLoading ? "animate-spin" : ""}`} />
        Volver a escanear
      </Button>
    );
  } else if (view === "apps") {
    headerAction = (
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          void loadApps(true);
          void loadEdge();
          void loadChromium();
          void loadBrave();
        }}
        disabled={locked || appsLoading || edgeLoading || chromiumLoading || braveLoading}
      >
        <RefreshCw className={`size-3.5 ${appsLoading || edgeLoading || chromiumLoading || braveLoading ? "animate-spin" : ""}`} />
        Volver a cargar
      </Button>
    );
  } else if (view === "monitor") {
    headerAction = (
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setMonitorPaused((p) => !p)}
          disabled={locked}
        >
          {monitorPaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          {monitorPaused ? "Reanudar" : "Pausar"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadMetrics()}
          disabled={locked || metricsLoading}
        >
          <RefreshCw className={`size-3.5 ${metricsLoading ? "animate-spin" : ""}`} />
          Actualizar
        </Button>
      </div>
    );
  } else if (view === "backups") {
    headerAction = (
      <Button variant="outline" size="sm" onClick={() => void openBackupsFolder()} disabled={locked}>
        <FolderOpen className="size-3.5" />
        Abrir carpeta
      </Button>
    );
  }

  const bar =
    view === "cleanup"
      ? selectedCleanup.size > 0
        ? {
            title: `${plural(selectedCleanup.size, "elemento seleccionado", "elementos seleccionados")} · ${formatBytes(selectedCleanupBytes)}`,
            hint: undefined,
            primaryLabel: `Limpiar ${formatBytes(selectedCleanupBytes)}`,
            secondaryLabel: "Volver a escanear",
            danger: [...selectedCleanup].some(
              (id) => cleanupItems?.find((item) => item.id === id)?.caution,
            ),
            onPrimary: askCleanup,
            onSecondary: () => void loadCleanup(true),
          }
        : null
      : view === "apps"
      ? selectedApps.size > 0
        ? {
            title: plural(selectedApps.size, "app seleccionada", "apps seleccionadas"),
            hint: undefined,
            primaryLabel: `Quitar ${plural(selectedApps.size, "app", "apps")}`,
            secondaryLabel: "Volver a cargar",
            danger: true,
            onPrimary: askRemove,
            onSecondary: () => void loadApps(true),
          }
        : null
      : view !== "backups" && view !== "monitor" && selectedIds.length > 0
        ? {
            title: plural(selectedIds.length, "cambio seleccionado", "cambios seleccionados"),
            hint:
              aggressiveCount > 0
                ? `Incluye ${plural(aggressiveCount, "cambio agresivo", "cambios agresivos")}.`
                : undefined,
            primaryLabel: `Aplicar ${plural(selectedIds.length, "cambio", "cambios")}`,
            secondaryLabel: "Volver a escanear",
            danger: false,
            onPrimary: askApply,
            onSecondary: () => void runScan(maximo),
          }
        : null;

  return (
    <MotionPrefContext.Provider value={reduceMotion}>
      <MotionConfig reducedMotion={reduceMotion ? "always" : "never"}>
        <Tooltip.Provider delayDuration={250}>
        <div className="app-shell flex h-screen flex-col overflow-hidden bg-canvas">
          <Titlebar
            locked={locked}
            onOpenPalette={() => {
              setPaletteInstant(false);
              setPaletteOpen(true);
            }}
          />

          <div className="flex min-h-0 flex-1 overflow-hidden">
            <Sidebar
              view={view}
              onNavigate={setView}
              counts={counts}
              theme={theme}
              onTheme={changeTheme}
              animations={!reduceMotion}
              onAnimations={(on) => changeMotion(on ? "full" : "reduced")}
              onHelp={() => setWelcome(true)}
              device={device}
              busy={busy}
            />

            <main className="flex min-w-0 flex-1 flex-col">
              <SectionHeader
                title={meta.title}
                description={meta.description}
                stats={stats}
                actions={headerAction}
              />

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={view}
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.988, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.992, y: -4 }}
                  transition={{ duration: 0.16, ease: EASE }}
                  className="flex min-h-0 flex-1 flex-col"
                >
                  {view === "cleanup" ? (
                    <CleanupView
                      items={cleanupItems}
                      selected={selectedCleanup}
                      results={cleanupResults}
                      error={cleanupError}
                      locked={locked || cleanupLoading}
                      onToggle={toggleCleanup}
                      onBulk={bulkCleanup}
                      onReload={() => void loadCleanup(true)}
                    />
                  ) : view === "apps" ? (
                    <AppsView
                      apps={apps}
                      selected={selectedApps}
                      results={appResults}
                      error={appsError}
                      locked={locked || appsLoading}
                      onToggle={toggleApp}
                      onBulk={bulkApps}
                      onReload={() => {
                        void loadApps(true);
                        void loadEdge();
                        void loadChromium();
                        void loadBrave();
                      }}
                      edgeStatus={edgeStatus}
                      edgeLoading={edgeLoading}
                      edgeError={edgeError}
                      onRemoveEdge={askRemoveEdge}
                      onReloadEdge={() => void loadEdge()}
                      chromiumStatus={chromiumStatus}
                      chromiumLoading={chromiumLoading}
                      chromiumError={chromiumError}
                      onInstallChromium={askInstallChromium}
                      onReloadChromium={() => void loadChromium()}
                      braveStatus={braveStatus}
                      braveLoading={braveLoading}
                      braveError={braveError}
                      onInstallBrave={askInstallBrave}
                      onReloadBrave={() => void loadBrave()}
                    />
                  ) : view === "monitor" ? (
                    <MonitorView
                      metrics={metrics}
                      history={metricsHistory}
                      error={metricsError}
                      paused={monitorPaused}
                      onRefresh={() => void loadMetrics()}
                      onGoToServices={() => setView("services")}
                    />
                  ) : view === "backups" ? (
                    <BackupsView
                      backups={backups}
                      error={backupsError}
                      locked={locked || backupsLoading}
                      onRestore={askRestore}
                      onReload={() => void loadBackups()}
                    />
                  ) : (
                    <ChangesView
                      group={view}
                      changes={groupChanges}
                      selected={selected}
                      results={results}
                      loading={changes === null && changesError === null}
                      error={changesError}
                      locked={locked}
                      scanning={scanning}
                      maximo={maximo}
                      onMaximo={setMaximoAndScan}
                      onToggle={toggleChange}
                      onBulk={bulkChanges}
                      onRescan={() => void runScan(maximo)}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>

          <AnimatePresence>
            {bar && (
              <ActionBar
                key="bar"
                title={bar.title}
                hint={bar.hint}
                primaryLabel={bar.primaryLabel}
                secondaryLabel={bar.secondaryLabel}
                danger={bar.danger}
                locked={locked}
                onPrimary={bar.onPrimary}
                onSecondary={bar.onSecondary}
              />
            )}
          </AnimatePresence>

          <CommandPalette
            open={paletteOpen}
            instant={paletteInstant}
            onClose={() => setPaletteOpen(false)}
            changes={changes}
            selected={selected}
            maximo={maximo}
            theme={theme}
            animations={!reduceMotion}
            edgeStatus={edgeStatus}
            chromiumStatus={chromiumStatus}
            braveStatus={braveStatus}
            onNavigate={setView}
            onToggleChange={toggleChange}
            onRescan={() => void runScan(maximo)}
            onToggleMaximo={() => void setMaximoAndScan(!maximo)}
            onTheme={changeTheme}
            onToggleAnimations={() => changeMotion(reduceMotion ? "full" : "reduced")}
            onOpenBackupsFolder={() => void openBackupsFolder()}
            onRemoveEdge={() => askRemoveEdge(false)}
            onInstallChromium={askInstallChromium}
            onInstallBrave={() => askInstallBrave(!(braveStatus?.debloated ?? false))}
            onHelp={() => setWelcome(true)}
          />
          <ConfirmDialog request={dialog} onCancel={() => setDialog(null)} />
          <ProgressOverlay
            progress={progress}
            onClose={closeProgress}
            onShowBackups={() => {
              setProgress(null);
              setBackups(null);
              setView("backups");
            }}
          />
          <WelcomeDialog open={welcome} onClose={closeWelcome} />
          <Toasts toasts={toasts} onDismiss={dismissToast} />
        </div>
      </Tooltip.Provider>
    </MotionConfig>
    </MotionPrefContext.Provider>
  );
}
