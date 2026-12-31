import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { demo } from "./lib/demo";

/** En el navegador (capturas, vista previa) no hay backend de Tauri. */
export const demoMode = !("__TAURI_INTERNALS__" in window);

export type Group = "services" | "tasks" | "privacy";
export type Risk = "safe" | "aggressive";

export interface Change {
  id: string;
  group: Group;
  label: string;
  title: string;
  description: string;
  risk: Risk;
  before: string;
  after: string;
  pending: boolean;
  selected: boolean;
}

export interface ItemResult {
  id: string;
  ok: boolean;
  message: string;
}

export interface ApplyReport {
  results: ItemResult[];
  log: string[];
}

export interface ApplyProgress {
  step: "backup" | "restorePoint" | "apply" | "done";
  done: number;
  total: number;
  label: string;
}

export function onApplyProgress(callback: (progress: ApplyProgress) => void): Promise<() => void> {
  if (demoMode) return demo.onProgress(callback);
  return listen<ApplyProgress>("apply-progress", (event) => callback(event.payload));
}

export interface BackupInfo {
  path: string;
  name: string;
  count: number | null;
  error: string | null;
}

export interface AppPackage {
  name: string;
  fullName: string;
  suggested: boolean;
}

export interface DeviceInfo {
  laptop: boolean;
  hasHdd: boolean;
  summary: string;
}

export interface EdgeStatus {
  installed: boolean;
  version: string | null;
  blocked: boolean;
}

export interface ChromiumStatus {
  installed: boolean;
  version: string | null;
  path: string | null;
}

export interface BraveStatus {
  installed: boolean;
  version: string | null;
  path: string | null;
  debloated: boolean;
}

export interface DiskMetric {
  drive: string;
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  percent: number;
}

export interface RunningService {
  name: string;
  displayName: string;
  pid: number;
  optimizable: boolean;
}

export interface SystemMetrics {
  cpuPercent: number;
  ramUsedBytes: number;
  ramTotalBytes: number;
  ramPercent: number;
  uptimeSecs: number;
  runningServices: number;
  totalServices: number;
  disks: DiskMetric[];
  services: RunningService[];
}

export interface CleanupItem {
  id: string;
  title: string;
  description: string;
  path: string;
  sizeBytes: number;
  fileCount: number;
  suggested: boolean;
  caution: boolean;
}

export interface CleanupResult {
  id: string;
  ok: boolean;
  freedBytes: number;
  remainingBytes: number;
  message: string;
}

export const api = {
  scan: (maximo: boolean) =>
    demoMode ? demo.scan() : invoke<Change[]>("scan", { maximo }),
  apply: (ids: string[], maximo: boolean) =>
    demoMode ? demo.apply(ids) : invoke<ApplyReport>("apply", { ids, maximo }),
  listBackups: () =>
    demoMode ? demo.listBackups() : invoke<BackupInfo[]>("list_backups"),
  restore: (path: string) =>
    demoMode ? demo.restore() : invoke<string[]>("restore", { path }),
  openBackupsFolder: () =>
    demoMode ? demo.openBackupsFolder() : invoke<void>("open_backups_folder"),
  listApps: () =>
    demoMode ? demo.listApps() : invoke<AppPackage[]>("list_apps"),
  removeApps: (fullNames: string[]) =>
    demoMode ? demo.removeApps(fullNames) : invoke<ItemResult[]>("remove_apps", { fullNames }),
  deviceInfo: () =>
    demoMode ? demo.deviceInfo() : invoke<DeviceInfo>("device_info"),
  edgeStatus: () =>
    demoMode ? demo.edgeStatus() : invoke<EdgeStatus>("edge_status"),
  removeEdge: (removeProfile = false) =>
    demoMode ? demo.removeEdge(removeProfile) : invoke<string[]>("remove_edge", { removeProfile }),
  chromiumStatus: () =>
    demoMode ? demo.chromiumStatus() : invoke<ChromiumStatus>("chromium_status"),
  installChromium: () =>
    demoMode ? demo.installChromium() : invoke<string[]>("install_chromium"),
  braveStatus: () =>
    demoMode ? demo.braveStatus() : invoke<BraveStatus>("brave_status"),
  installBrave: (debloat = true) =>
    demoMode ? demo.installBrave(debloat) : invoke<string[]>("install_brave", { debloat }),
  systemMetrics: () =>
    demoMode ? demo.systemMetrics() : invoke<SystemMetrics>("system_metrics"),
  scanCleanup: () =>
    demoMode ? demo.scanCleanup() : invoke<CleanupItem[]>("scan_cleanup"),
  runCleanup: (ids: string[]) =>
    demoMode ? demo.runCleanup(ids) : invoke<CleanupResult[]>("run_cleanup", { ids }),
};
