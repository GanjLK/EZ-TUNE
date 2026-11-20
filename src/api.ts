import { invoke } from "@tauri-apps/api/core";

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

export const api = {
  scan: (maximo: boolean) => invoke<Change[]>("scan", { maximo }),
  apply: (ids: string[], maximo: boolean) => invoke<ApplyReport>("apply", { ids, maximo }),
  listBackups: () => invoke<BackupInfo[]>("list_backups"),
  restore: (path: string) => invoke<string[]>("restore", { path }),
  openBackupsFolder: () => invoke<void>("open_backups_folder"),
  listApps: () => invoke<AppPackage[]>("list_apps"),
  removeApps: (fullNames: string[]) => invoke<ItemResult[]>("remove_apps", { fullNames }),
  deviceInfo: () => invoke<DeviceInfo>("device_info"),
};
