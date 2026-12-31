import type {
  AppPackage,
  ApplyProgress,
  ApplyReport,
  BackupInfo,
  BraveStatus,
  Change,
  ChromiumStatus,
  CleanupItem,
  CleanupResult,
  DeviceInfo,
  EdgeStatus,
  ItemResult,
  SystemMetrics,
} from "../api";

function change(
  group: Change["group"],
  label: string,
  title: string,
  description: string,
  risk: Change["risk"],
  before: string,
  after: string,
): Change {
  const pending = before !== after;
  return {
    id: `${group}:${label}`,
    group,
    label,
    title,
    description,
    risk,
    before,
    after,
    pending,
    selected: pending && risk === "safe",
  };
}

let demoChanges: Change[] = [
  change("services", "DiagTrack", "Desactivar la telemetría de Windows", "Deja de enviar datos de uso y diagnóstico a Microsoft.", "safe", "Automático", "Desactivado"),
  change("services", "WerSvc", "Desactivar los informes de errores de Windows", "Envía a Microsoft los fallos de las aplicaciones. En manual solo arranca cuando ocurre uno.", "safe", "Automático", "Desactivado"),
  change("services", "PcaSvc", "Desactivar el Asistente de compatibilidad de programas", "Solo se inicia cuando hace falta. Deja de avisar y de aplicar arreglos a programas antiguos.", "safe", "Automático", "Desactivado"),
  change("services", "MapsBroker", "Desactivar el administrador de mapas descargados", "Solo se inicia al abrir la app Mapas. Los mapas sin conexión dejan de actualizarse.", "safe", "Automático (inicio retrasado)", "Desactivado"),
  change("services", "Fax", "Desactivar el servicio de fax", "Ya no podrás enviar ni recibir faxes.", "safe", "Automático", "Desactivado"),
  change("services", "WMPNetworkSvc", "Desactivar el uso compartido multimedia de Media Player", "Otros equipos de la red dejan de ver y reproducir tu música y tus vídeos.", "safe", "Automático", "Desactivado"),
  change("services", "lfsvc", "Desactivar la ubicación de Windows", "Las aplicaciones dejan de poder obtener tu posición.", "safe", "Manual", "Desactivado"),
  change("services", "SysMain", "Desactivar la precarga de aplicaciones", "Deja de adelantar a la memoria las apps que más usas. Solo conviene en discos SSD.", "safe", "Automático", "Desactivado"),
  change("services", "PhoneSvc", "Poner en manual el servicio de teléfono", "Solo se inicia cuando hace falta. La integración de llamadas con el móvil puede dejar de funcionar.", "safe", "Manual", "Manual"),
  change("services", "Spooler", "Desactivar la cola de impresión", "Solo se inicia al imprimir. Las impresoras pueden no responder hasta que arranque.", "aggressive", "Automático", "Desactivado"),
  change("services", "WSearch", "Poner en manual la búsqueda de Windows", "Solo se inicia cuando hace falta. Buscar archivos en el Explorador y el menú Inicio se vuelve lento o falla.", "aggressive", "Automático (inicio retrasado)", "Manual"),
  change("services", "BITS", "Poner en manual la transferencia en segundo plano", "Windows Update y la Tienda la usan; en manual siguen funcionando. Las descargas se pausan hasta que el servicio arranca.", "aggressive", "Automático (inicio retrasado)", "Manual"),
  change("services", "WbioSrvc", "Desactivar el servicio biométrico", "Solo se inicia cuando hace falta. El inicio de sesión con huella o cara puede fallar.", "aggressive", "Desactivado", "Desactivado"),

  change("tasks", "Microsoft Compatibility Appraiser", "Detener la revisión de compatibilidad de programas", "Deja de enviar a Microsoft la lista de programas que usas.", "safe", "Habilitada", "Deshabilitada"),
  change("tasks", "Consolidator", "Detener el programa de mejora de la experiencia", "Deja de enviar a Microsoft estadísticas de uso del sistema.", "safe", "Habilitada", "Deshabilitada"),
  change("tasks", "QueueReporting", "Detener la cola de informes de errores", "Deja de enviar a Microsoft los informes de errores de las aplicaciones.", "safe", "Habilitada", "Deshabilitada"),
  change("tasks", "AnalyzeSystem", "Detener el análisis de eficiencia energética", "Deja de recopilar datos para los informes de energía de Windows.", "safe", "Habilitada", "Deshabilitada"),
  change("tasks", "UpdateLibrary", "Detener la actualización de la biblioteca compartida", "La lista de música y vídeos compartidos en la red deja de actualizarse.", "safe", "Deshabilitada", "Deshabilitada"),

  change("privacy", "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection\\AllowTelemetry", "Desactivar la telemetría de Windows", "Deja de enviar datos de diagnóstico y uso a Microsoft.", "safe", "Permitida", "Bloqueada"),
  change("privacy", "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System\\PublishUserActivities", "Desactivar el historial de actividad", "Windows deja de registrar las apps y archivos que abres.", "safe", "Activado", "Desactivado"),
  change("privacy", "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\CloudContent\\DisableWindowsConsumerFeatures", "Quitar las sugerencias y apps promocionadas", "Windows deja de instalar apps y consejos de Microsoft por su cuenta.", "safe", "Activado", "Desactivado"),
  change("privacy", "HKCU\\Software\\Policies\\Microsoft\\Windows\\WindowsCopilot\\TurnOffWindowsCopilot", "Desactivar Copilot", "Quita Copilot de Windows y de la barra de tareas.", "safe", "Activado", "Desactivado"),
  change("privacy", "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization\\DODownloadMode", "Desactivar la entrega de actualizaciones entre equipos", "Windows descarga las actualizaciones solo de Microsoft, no de otros equipos.", "safe", "Solo Microsoft", "Solo Microsoft"),
];

const APPS: AppPackage[] = [
  { name: "Microsoft.BingWeather", fullName: "Microsoft.BingWeather_4.53.62951.0_x64__8wekyb3d8bbwe", suggested: true },
  { name: "Microsoft.MicrosoftSolitaireCollection", fullName: "Microsoft.MicrosoftSolitaireCollection_4.23.11020.0_x64__8wekyb3d8bbwe", suggested: true },
  { name: "Microsoft.ZuneVideo", fullName: "Microsoft.ZuneVideo_10.22011.10061.0_x64__8wekyb3d8bbwe", suggested: true },
  { name: "Microsoft.MixedReality.Portal", fullName: "Microsoft.MixedReality.Portal_2000.21051.1282.0_x64__8wekyb3d8bbwe", suggested: true },
  { name: "Microsoft.GetHelp", fullName: "Microsoft.GetHelp_10.2201.421.0_x64__8wekyb3d8bbwe", suggested: true },
  { name: "Microsoft.WindowsFeedbackHub", fullName: "Microsoft.WindowsFeedbackHub_1.2301.1151.0_x64__8wekyb3d8bbwe", suggested: true },
  { name: "Clipchamp.Clipchamp", fullName: "Clipchamp.Clipchamp_2.7.4.0_x64__8wekyb3d8bbwe", suggested: true },
  { name: "Microsoft.Paint", fullName: "Microsoft.Paint_11.2308.38.0_x64__8wekyb3d8bbwe", suggested: false },
];

const BACKUPS: BackupInfo[] = [
  { path: "C:\\Users\\Giovanny\\AppData\\Local\\EZ-Tune\\respaldos\\respaldo-20261119-094512.json", name: "respaldo-20261119-094512.json", count: 34, error: null },
  { path: "C:\\Users\\Giovanny\\AppData\\Local\\EZ-Tune\\respaldos\\respaldo-20261117-211048.json", name: "respaldo-20261117-211048.json", count: 32, error: null },
  { path: "C:\\Users\\Giovanny\\AppData\\Local\\EZ-Tune\\respaldos\\respaldo-20261112-180307.json", name: "respaldo-20261112-180307.json", count: 29, error: null },
];

const DEVICE: DeviceInfo = { laptop: false, hasHdd: false, summary: "Torre con SSD" };

let edgeState: EdgeStatus = {
  installed: true,
  version: "131.0.2903.86",
  blocked: false,
};

let chromiumState: ChromiumStatus = {
  installed: false,
  version: null,
  path: null,
};

let braveState: BraveStatus = {
  installed: false,
  version: null,
  path: null,
  debloated: false,
};

let cleanupItems: CleanupItem[] = [
  {
    id: "user_temp",
    title: "Archivos temporales del usuario",
    description: "Temporales de instaladores y aplicaciones de tu cuenta. Los archivos en uso se omiten solos.",
    path: "C:\\Users\\Giovanny\\AppData\\Local\\Temp",
    sizeBytes: 642 * 1024 * 1024,
    fileCount: 418,
    suggested: true,
    caution: false,
  },
  {
    id: "wu_download",
    title: "Descargas de Windows Update",
    description: "Paquetes de actualizaciones ya descargados. Respeta el estado actual de Windows Update.",
    path: "C:\\Windows\\SoftwareDistribution\\Download",
    sizeBytes: 512 * 1024 * 1024,
    fileCount: 94,
    suggested: true,
    caution: false,
  },
  {
    id: "cbs_dism_logs",
    title: "Registros de mantenimiento (CBS y DISM)",
    description: "Archivos de registro generados por actualizaciones y comprobaciones de Windows.",
    path: "C:\\Windows\\Logs\\CBS · C:\\Windows\\Logs\\DISM",
    sizeBytes: 145 * 1024 * 1024,
    fileCount: 18,
    suggested: true,
    caution: false,
  },
  {
    id: "recycle_bin",
    title: "Papelera de reciclaje",
    description: "Vacía los archivos eliminados de la Papelera. No se pueden recuperar después.",
    path: "C:\\$Recycle.Bin",
    sizeBytes: 210 * 1024 * 1024,
    fileCount: 6,
    suggested: false,
    caution: true,
  },
];

let demoTick = 0;

function nextSystemMetrics(): SystemMetrics {
  demoTick += 1;
  const cpuPercent = Number((16 + Math.sin(demoTick * 0.7) * 8 + (demoTick % 3) * 1.4).toFixed(1));
  const ramTotalBytes = 16 * 1024 * 1024 * 1024;
  const ramPercent = Number((44 + Math.cos(demoTick * 0.4) * 3.5).toFixed(1));
  const ramUsedBytes = Math.round((ramTotalBytes * ramPercent) / 100);
  const services = [
    { name: "DiagTrack", displayName: "Experiencias del usuario y telemetría asociadas", pid: 3412, optimizable: true },
    { name: "SysMain", displayName: "SysMain", pid: 2916, optimizable: true },
    { name: "Spooler", displayName: "Cola de impresión", pid: 3880, optimizable: true },
    { name: "WSearch", displayName: "Windows Search", pid: 5120, optimizable: true },
    { name: "WerSvc", displayName: "Servicio de informes de errores de Windows", pid: 4418, optimizable: true },
    { name: "Audiosrv", displayName: "Audio de Windows", pid: 2640, optimizable: false },
    { name: "WlanSvc", displayName: "Configuración automática de WLAN", pid: 2248, optimizable: false },
    { name: "Dhcp", displayName: "Cliente DHCP", pid: 1844, optimizable: false },
    { name: "EventLog", displayName: "Registro de eventos de Windows", pid: 1412, optimizable: false },
    { name: "Schedule", displayName: "Programador de tareas", pid: 1520, optimizable: false },
  ];
  return {
    cpuPercent,
    ramUsedBytes,
    ramTotalBytes,
    ramPercent,
    uptimeSecs: 14520 + demoTick * 2,
    runningServices: services.length,
    totalServices: 214,
    disks: [
      {
        drive: "C:\\",
        totalBytes: 476 * 1024 * 1024 * 1024,
        usedBytes: 218 * 1024 * 1024 * 1024,
        freeBytes: 258 * 1024 * 1024 * 1024,
        percent: 45.8,
      },
      {
        drive: "D:\\",
        totalBytes: 931 * 1024 * 1024 * 1024,
        usedBytes: 310 * 1024 * 1024 * 1024,
        freeBytes: 621 * 1024 * 1024 * 1024,
        percent: 33.3,
      },
    ],
    services,
  };
}

const RESTORE_LOG = [
  "Restaurado: servicios y tareas de Windows.",
  "Restaurado: políticas de privacidad.",
  "Reinicia el equipo para que los ajustes vuelvan a aplicarse.",
];

const params = new URLSearchParams(window.location.search);
const FROZEN_PROGRESS: ApplyProgress = {
  step: "apply",
  done: 14,
  total: 32,
  label: "Desactivar la telemetría de Windows",
};

type Listener = (progress: ApplyProgress) => void;
const listeners = new Set<Listener>();

function emit(progress: ApplyProgress) {
  for (const listener of listeners) listener(progress);
}

const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

function onProgress(listener: Listener): Promise<() => void> {
  listeners.add(listener);
  // ?progreso=1 congela la captura a mitad de la aplicación.
  if (params.get("progreso") === "1") listener(FROZEN_PROGRESS);
  return Promise.resolve(() => listeners.delete(listener));
}

async function apply(ids: string[]): Promise<ApplyReport> {
  const selected = demoChanges.filter((item) => ids.includes(item.id));
  const results: ItemResult[] = [];
  const log: string[] = [];

  emit({ step: "backup", done: 0, total: 0, label: "" });
  await pause(700);
  log.push(`Respaldo guardado: ${BACKUPS[0].name}`);

  emit({ step: "restorePoint", done: 0, total: 0, label: "" });
  await pause(1100);
  log.push("Punto de restauración creado.");

  for (let index = 0; index < selected.length; index += 1) {
    const item = selected[index];
    emit({ step: "apply", done: index, total: selected.length, label: item.title });
    await pause(160);
    results.push({ id: item.id, ok: true, message: "Aplicado" });
    log.push(`${item.label}: ${item.after}`);
  }

  demoChanges = demoChanges.map((item) =>
    ids.includes(item.id) ? { ...item, before: item.after, pending: false, selected: false } : item,
  );

  emit({ step: "apply", done: selected.length, total: selected.length, label: "" });
  emit({ step: "done", done: 0, total: 0, label: "" });
  return { results, log };
}

export const demo = {
  scan: async () => demoChanges.map((item) => ({ ...item })),
  apply,
  listBackups: async () => BACKUPS,
  restore: async () => RESTORE_LOG,
  openBackupsFolder: async () => {},
  listApps: async () => APPS,
  removeApps: async (fullNames: string[]) =>
    fullNames.map((fullName) => ({ id: fullName, ok: true, message: "Quitada" })),
  deviceInfo: async () => DEVICE,
  edgeStatus: async () => ({ ...edgeState }),
  removeEdge: async (removeProfile = false) => {
    await pause(900);
    const wasInstalled = edgeState.installed;
    const prevVersion = edgeState.version ?? "131.0.2903.86";
    edgeState = { installed: false, version: null, blocked: true };
    return [
      `Respaldo guardado: ${BACKUPS[0].name}`,
      ...(wasInstalled
        ? [
            `Desinstalador de Edge ${prevVersion} ejecutado (código 19).`,
            "Servicio edgeupdate deshabilitado.",
            "Servicio edgeupdatem deshabilitado.",
            "Servicio MicrosoftEdgeElevationService deshabilitado.",
          ]
        : []),
      "Bloqueo aplicado: DoNotUpdateToEdgeWithChromium = 1.",
      "Bloqueo aplicado: Install{56EB18F8-B008-4CBD-B6D2-8C97FE7E9062} = 0.",
      ...(removeProfile
        ? ["Perfil y caché de Edge eliminados (C:\\Users\\Giovanny\\AppData\\Local\\Microsoft\\Edge)."]
        : []),
      "Microsoft Edge eliminado y reinstalación bloqueada. WebView2 sigue intacto.",
    ];
  },
  chromiumStatus: async () => ({ ...chromiumState }),
  installChromium: async () => {
    await pause(900);
    chromiumState = {
      installed: true,
      version: "131.0.6778.108",
      path: "C:\\Program Files\\Chromium\\Application\\chrome.exe",
    };
    return [
      "winget: Ungoogled Chromium instalado correctamente.",
      "Ungoogled Chromium listo (131.0.6778.108).",
    ];
  },
  braveStatus: async () => ({ ...braveState }),
  installBrave: async (debloat = true) => {
    await pause(900);
    braveState = {
      installed: true,
      version: "132.1.74.50",
      path: "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
      debloated: braveState.debloated || debloat,
    };
    return [
      "winget: Brave instalado correctamente.",
      ...(debloat
        ? [
            `Respaldo de políticas de Brave guardado: ${BACKUPS[0].name}`,
            "Política aplicada: BraveRewardsDisabled = 1.",
            "Política aplicada: BraveWalletDisabled = 1.",
            "Política aplicada: BraveVPNDisabled = 1.",
            "Política aplicada: BraveAIChatEnabled = 0.",
          ]
        : []),
      "Brave listo (132.1.74.50).",
    ];
  },
  systemMetrics: async () => nextSystemMetrics(),
  scanCleanup: async () => cleanupItems.map((item) => ({ ...item })),
  runCleanup: async (ids: string[]): Promise<CleanupResult[]> => {
    await pause(700);
    const out: CleanupResult[] = [];
    cleanupItems = cleanupItems.map((item) => {
      if (!ids.includes(item.id)) return item;
      const freed = item.sizeBytes;
      out.push({
        id: item.id,
        ok: true,
        freedBytes: freed,
        remainingBytes: 0,
        message: freed > 0 ? "Limpiado por completo." : "Ya estaba vacío.",
      });
      return { ...item, sizeBytes: 0, fileCount: 0, suggested: false };
    });
    return out;
  },
  onProgress,
};
