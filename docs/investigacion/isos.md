# ISOs modificadas de Windows: qué quitan y qué se puede reutilizar

Investigación hecha el 17/11/2026 leyendo README, scripts, YAML/JSON de configuración y documentación
oficial de cada proyecto. "Nosotros" = lo que ya cubre debloat-rs: ~75 servicios, 22 tareas, 17 políticas
de usuario/máquina, umbral `SvcHostSplitThresholdInKB` y una lista de 28 prefijos Appx.

## 1. Tabla

| Proyecto | Tipo | Activo | Enlace | Resumen |
|---|---|---|---|---|
| tiny11builder | Script PS + app WinUI que crea ISO | Sí (oct 2026) | [github.com/ntdevlabs/tiny11builder](https://github.com/ntdevlabs/tiny11builder) | Quita Appx provisionadas, Edge, WebView2 y OneDrive, y toca registro/tareas antes de instalar. |
| AtlasOS (Atlas) | Playbook YAML/PowerShell (AME o Atlas Manager) | Sí (nov 2026) | [github.com/Atlas-OS/Atlas](https://github.com/Atlas-OS/Atlas) | Ajustes declarativos con verificación, y una política de servicios que documenta qué NO tocar. |
| ReviOS Playbook | Playbook YAML para AME Wizard | Sí (oct 2026) | [github.com/meetrevision/playbook](https://github.com/meetrevision/playbook) | Servicios, Appx, WinSxS, privacidad y limpieza agresiva; reversible solo reinstalando. |
| WinUtil (Chris Titus) | Script PowerShell con GUI | Sí (nov 2026) | [github.com/ChrisTitusTech/winutil](https://github.com/ChrisTitusTech/winutil) | Catálogo JSON de tweaks, apps y características; presets Minimal/Standard/Advanced. |
| Win11Debloat | Script PowerShell | Sí (nov 2026) | [github.com/Raphire/Win11Debloat](https://github.com/Raphire/Win11Debloat) | Debloat de Appx y ajustes de interfaz/IA por parámetros; exporta e importa configuración. |
| Sophia Script | Módulo PowerShell | Sí (nov 2026) | [github.com/farag2/Sophia-Script-for-Windows](https://github.com/farag2/Sophia-Script-for-Windows) | Ajustes finos, uno por función, lanzados desde un preset editable. |
| privacy.sexy | Generador de scripts | Sí (feb 2026) | [github.com/undergroundwires/privacy.sexy](https://github.com/undergroundwires/privacy.sexy) | ~1.200 scripts de privacidad, permisos, limpieza de rastros y bloqueo de hosts. |
| AME / Ameliorated | Wizard + playbooks `.apbx` | Sí (beta 0.8.4) | [amelabs.net](https://amelabs.net) · [trusted-uninstaller-cli](https://github.com/Ameliorated-LLC/trusted-uninstaller-cli) | Motor que borra archivos y componentes como TrustedInstaller, en vivo o inyectado en ISO. |
| Talon | App de escritorio | Sí (sep 2026) | [github.com/ravendevteam/talon](https://github.com/ravendevteam/talon) | Orquesta WinUtil/Win11Debloat con presets propios en JSON. |
| NTLite | App comercial | Sí (docs 2026) | [ntlite.com](https://www.ntlite.com/) | Edita imagen o instalación viva; componentes con análisis de dependencias y niveles. |
| MSMG ToolKit | Toolkit de menús sobre DISM | Estancado (13.7, may 2024) | [msmgtoolkit.in](https://msmgtoolkit.in/) | Servicing de imagen: componentes por lista, apps Metro, drivers, packs, ISO. |
| Ghost Spectre | ISOs premodificadas | Sí, sin repo ni web oficial | Solo mirrors de terceros | Ediciones Compact/Superlite/SE; UAC y Defender fuera, Windows Update pausado. |
| Windows X-Lite | ISOs premodificadas | Sí (builds hasta 26H1) | [windowsxlite.com](https://windowsxlite.com/) | Builds "ultralight" con Defender/Edge/Store/Widgets opcionales y Start clásico. |
| Schneegans Unattend Generator | Generador de `autounattend.xml` | Sí | [schneegans.de/windows/unattend-generator](https://schneegans.de/windows/unattend-generator) | Answer file con cuentas locales, privacidad, quita de bloatware y scripts por fase. |
| UUP dump | Descarga UUP + script que arma ISO | Sí (nov 2026) | [uupdump.net](https://uupdump.net/) | ISO oficial al día con edición/idioma/compresión; no debloatea nada. |
| Optimizer | App portable (GPL) | Sí (nov 2026) | [github.com/hellzerg/optimizer](https://github.com/hellzerg/optimizer) | GUI de tweaks clásicos con perfiles; no toca imágenes. |

## 2. Qué hace cada proyecto que nosotros no hacemos

### 2.1 tiny11builder
- Quita Appx que no están en nuestra lista: `MicrosoftWindows.Client.WebExperience` (widgets),
  `Microsoft.WidgetsPlatformRuntime`, `Microsoft.Windows.CrossDevice`, `Microsoft.StartExperiencesApp`,
  `Microsoft.WindowsTerminal`, `Microsoft.Paint`, `Microsoft.WindowsCamera`, `Microsoft.WindowsAlarms`,
  `Microsoft.MicrosoftStickyNotes`, `Microsoft.WindowsSoundRecorder`, `Microsoft.SkypeApp`,
  `Microsoft.Wallet`, `Microsoft.Microsoft3DViewer`.
- Borra del ISO las carpetas de Edge, `Microsoft-Edge-Webview` y `OneDriveSetup.exe`, y sus claves de desinstalación.
- Registro que no tocamos: `ContentDeliveryManager\SubscribedContent-338388/338389/338393/353694/353696`,
  `SilentInstalledAppsEnabled`, `ContentDeliveryAllowed`, `SystemPaneSuggestionsEnabled`,
  `PushToInstall\DisablePushToInstall`, `MRT\DontOfferThroughWUAU`, `ReserveManager\ShippedWithReserves=0`,
  `BitLocker\PreventDeviceEncryption=1`, `Input\TIPC\Enabled=0`, `InputPersonalization\RestrictImplicit*`,
  `Teams\DisableInstallation=1`, `Windows Mail\PreventRun=1` y `UScheduler\*\OutlookUpdate|DevHomeUpdate\workCompleted`.
- Tareas: además de las nuestras, borra `\Microsoft\Windows\Chkdsk\Proxy`.
- `tiny11core` va mucho más lejos: quita el paquete de Defender, todo `WinSxS`, `winre.wim`, y apaga Update
  (`WUServer=localhost`, `NoAutoUpdate=1`, borra `WaaSMedicSVC`). **Peligroso: la ISO deja de actualizarse.**

### 2.2 Atlas
- Documenta explícitamente qué servicio **no** hay que tocar (`OneSyncSvc`, `TrkWks`, `WerSvc`,
  `diagnosticshub.standardcollector.service`, `UCPD`, `GpuEnergyDrv`, `Telemetry`) y usa políticas en su lugar.
  Es la mejor fuente para justificar nuestros textos de riesgo.
- Detalle de orden que nos falta: `PcaSvc` vuelve a habilitar `PcaPatchDbTask` al arrancar; hay que parar el
  servicio **antes** de deshabilitar la tarea (`privacy/disable-pca.psd1`).
- Políticas de telemetría de segunda capa: `LimitDiagnosticLogCollection=1`, `LimitDumpCollection=1`,
  `DisablePCA`, `EnableConfigFlighting=0`, `AllowBuildPreview=0`.
- IA: `WindowsAI\AllowRecallEnablement=0` (además de `DisableAIDataAnalysis`), Click To Do, y quitar Copilot
  y Edge con `Remove-Edge.ps1` (no solo la política de la barra lateral).
- Privacidad: `Find My Device`, sincronización de portapapeles y de mensajes, `tailored experiences`,
  telemetría de entrada/CEIP, `AdvertisingInfo`, notificaciones de proveedores de sincronización,
  telemetría de Office y NVIDIA.
- Rendimiento: `SystemResponsiveness=10` (no 0), `StartupDelayInMSec=0`, `GlobalUserDisabled` de apps en
  segundo plano, NTFS/prioridad de primer plano, resolución de timer por `bcdedit`, drivers de Windows Update
  bloqueados con `ExcludeWUDriversInQualityUpdate=1` + `DriverSearching\SearchOrderConfig=0`.
- Espacio: Reserved Storage por DISM, Storage Sense, y bloqueo de reinstalación de DevHome/Outlook.

### 2.3 ReviOS Playbook
- Servicios que no tenemos: `dam`, `WdiServiceHost`, `WdiSystemHost`, `tcpipreg`, `Wecsvc`, `edgeupdate`
  (a manual), `condrv` (a automático para corregir un error de arranque).
- Tarea `\Microsoft\Windows\AppxDeploymentClient\UCPD velocity`, que sobrevive a desactivar el servicio `UCPD`.
- Appx extra: `Microsoft.Windows.SecureAssessmentBrowser`, `Microsoft.Windows.PeopleExperienceHost`,
  `Microsoft.Advertising`, `MixedReality.Portal`, `MicrosoftCorporationII.MicrosoftFamily`,
  `Microsoft.Whiteboard`, `SpotifyAB.SpotifyMusic`, `OutlookPWA`, apps de Office sueltas.
- WinSxS: quita paquetes de sistema, IA, OneDrive, Xbox y "core telemetry" con `revitool`. **Irreversible.**
- Registro: telemetría (2ª capa + autologger WMI `Diagtrack-Listener`, `SQMLogger`, `SetupPlatformTel`),
  `MSAOptional=1`, `AllowMessageSync=0`, `DisableMFUTracking=1`, WER por política (`Disabled=1`),
  restricciones de "Internet communication".
- Características: apaga `MicrosoftWindowsPowerShellV2(Root)`, `WorkFolders-Client`, `MSRDC-Infrastructure`
  y `Printing-Foundation-*`; enciende `DirectPlay` y `LegacyComponents`.
- Limpieza: `cleanmgr /sagerun:1337` con lista propia, borra `SoftwareDistribution`, logs, `WDI`, `sru`,
  `SleepStudy`, y desactiva Reserved Storage. Update: pausa hasta 2038 y bloqueo de drivers.

### 2.4 WinUtil
- Extras útiles: "Windows AI - Disable And Remove", WPBT (`DisableWpbtExecution`), "Prevent Device Companion
  Apps" (metadatos de dispositivo), autoinstalación de Razer/Logitech, Reserved Storage, Storage Sense,
  Teredo, IPv6 como no preferida, DNS, plan Ultimate Performance, efectos visuales, hora en UTC.
- Servicios: solo toca cinco (`CscService`, `DiagTrack`, `MapsBroker`, `StorSvc`, `SharedAccess`); menos que nosotros.
- Características opcionales (`config/feature.json`): Hyper-V, WSL, NFS, Sandbox, .NET 3.5, OpenSSH,
  recuperación F8 heredada.
- Valor de formato: `config/tweaks.json` guarda por tweak el valor original (`OriginalValue`) para deshacer,
  igual que nuestro `Setting::Reg { value: Option<u32> }`.

### 2.5 Win11Debloat
- Ajustes que no tenemos y son baratos: `DisableAISvcAutoStart` (WSAIFabricSvc ya lo desactivamos),
  `DisableClickToDo`, `DisablePaintAI`/`DisableNotepadAI`/`DisableEdgeAI`, `DisableSettings365Ads`,
  `DisableSettingsHome`, `DisableSearchHistory`, `DisableDVR`, `DisableMouseAcceleration`,
  `DisableDesktopSpotlight`, `DisableLockscreenTips`, `DisableStickyKeys`, `DisableFastStartup`,
  `DisableBitLocker`, `DisableModernStandbyNetworking`.
- Soporta modo auditoría y "otros usuarios" del equipo: hoy nuestras políticas `HKCU` solo tocan la cuenta elevada.
- Exporta/importa su configuración: mismo hueco que cubre nuestro respaldo JSON, pero portable entre equipos.

### 2.6 Sophia Script
- Un ajuste = una función con su comprobación, agrupadas por área y llamadas desde un preset editable.
- Sirve como referencia de granularidad: no hay YAML ni lista plana, así que cada cambio se puede leer aislado.
- No publica catálogo de datos reutilizable; el valor para nosotros es el patrón, no las claves.

### 2.7 privacy.sexy
- Catálogo enorme y categorizado: limpieza de rastros (`SRUM`, logs de eventos, Prefetch, historial de
  búsqueda, cachés), permisos por app (`CapabilityAccessManager`), bloqueo de hosts de telemetría,
  telemetría de terceros (NVIDIA, Adobe, Google, Dropbox, Visual Studio) y controles granulares de Defender.
- Genera `.bat`/`.ps1` por selección; no modifica la ISO ni guarda estado para revertir.
- Ideas concretas: "Disable telemetry collector and sender process (`CompatTelRunner.exe`)",
  "Disable Application Impact Telemetry (AIT)", "Disable diagnosis scheduled task".

### 2.8 AME / Ameliorated
- Borra archivos bloqueados por el sistema sin romper el arranque y quita componentes como TrustedInstaller;
  los playbooks son YAML con `!registryValue`, `!service`, `!task`, `!systemPackage`, `!run`.
- Inyección de ISO con OOBE propio. **Peligroso**: el borrado no tiene vuelta atrás y no hay respaldo.
- Nuestro enfoque (leer estado, guardar JSON, aplicar solo lo seleccionado) es más conservador; no copiar el modelo.

### 2.9 Talon
- Presets JSON (`debloat-lite`, `standard`, `standard-no-visual-changes`) que eligen qué hacer: fase 1 y 2 de
  debloat, quitar Edge "para siempre", quitar Outlook/OneDrive, tweaks de registro, configuración de updates.
- Delega en WinUtil y Win11Debloat, así que su valor es la selección curada, no claves nuevas.

### 2.10 NTLite
- Modos de eliminación Native/Custom y niveles Native → Default → Default+ → Deep → Max; al bajar de nivel
  apaga soporte de actualizaciones y compatibilidad SFC. **Deep/Max rompen el servicio de Windows.**
- Plantillas Privacy/General/Lite y bloqueos de compatibilidad (Windows Security, TPM/Secure Boot para anticheat).
- Cada componente eliminado arrastra sus ajustes, servicios y tareas dependientes: el grafo de dependencias es
  lo que nos falta para no ofrecer combinaciones que se rompen entre sí.
- Edita también una instalación viva, que es justo nuestro caso.

### 2.11 MSMG ToolKit
- Menú sobre DISM: quitar componentes por lista de paquetes, quitar todas las apps Metro y sus asociaciones,
  integrar updates/drivers/FOD/idiomas, gestionar WIM.
- Nota del propio proyecto: integrar actualizaciones después puede devolver componentes ya eliminados; el
  "component removal" exige imagen con el acumulativo ya integrado. Sin mantenimiento desde 2024.

### 2.12 Ghost Spectre
- Compact / Superlite / Superlite SE. Superlite apaga además notificaciones, telemetría, informes de error,
  escritorio remoto, teclado táctil, NFC, portapapeles y Focus Assist.
- Fijo en todas: UAC en "never notify", Windows Update pausado hasta 2077, Edge/OneDrive/Quick Assist/Fax y
  Scan fuera, Print Spooler deshabilitado, Spotlight fuera y `WinSxS` limpiado.
- Bypass de TPM/Secure Boot/CPU/RAM y "Ghost Toolbox" para reinstalar Store y apps. **Sin verificabilidad:
  binarios de terceros, sin firmas ni historial público; UAC y Defender fuera es un riesgo real.**

### 2.13 Windows X-Lite
- Builds por versión (22H2 → 26H1) y "ultralight"; sin apps preinstaladas ni Store, con Defender, Edge,
  Widgets y actualizaciones como opciones que el usuario instala después.
- Start clásico por defecto, ajustes de servicios, pagefile y búsqueda; paquetes de tweaks de registro aparte.
- Mismo problema que Ghost: ISO de autor único, sin código ni repo auditable.

### 2.14 Schneegans Unattend Generator
- No modifica la imagen: genera `autounattend.xml` con cuentas locales, bypass de requisitos, particiones,
  edición, Wi-Fi, scripts por fase y una sección de "remove bloatware" con lista de Appx.
- Ajustes equivalentes a los nuestros pero en `oobeSystem`/`specialize`: desactivar recopilación de datos,
  BitLocker automático, System Restore, Smart App Control, noticias en la barra, `LongPathsEnabled`.
- Valor: es la prueba de que casi todo lo que hace una ISO se puede replicar en un Windows ya instalado,
  salvo la eliminación de componentes y archivos.

### 2.15 UUP dump
- Baja los paquetes UUP oficiales de Windows Update y arma la ISO: edición, idioma, `.wim`/`.esd`, integrar
  actualizaciones, convertir a ISO. No quita nada.
- Es la base limpia y al día que usan tiny11 y otros; para nosotros, la referencia de "qué es stock".

### 2.16 Optimizer
- GUI portable con interruptores de privacidad, telemetría, servicios, tareas, limpieza y DNS. Sin código de
  ISO, pero con la misma idea de "aplicar un preset".

## 3. Ideas para debloat-rs

Ordenadas por valor/riesgo. Casi todas son claves `REG_DWORD`, que ya soporta `Setting::Reg`.

1. **Telemetría de segunda capa** — añadir `LimitDiagnosticLogCollection=1`, `LimitDumpCollection=1`,
   `DisableTelemetryOptInChangeNotification=1`, `DisableTelemetryOptInSettingsUx=1`,
   `AllowDeviceNameInTelemetry=0`, `AllowCommercialDataPipeline=0`, `DisableEnterpriseAuthProxy=1` y los
   autologger WMI (`Diagtrack-Listener`, `SQMLogger`, `SetupPlatformTel` a `Start=0`).
   *Fuente: ReviOS `privacy/telemetry.yml`; Atlas `disallow-data-collection.psd1`.* Valor alto, riesgo bajo.
2. **WER por política, no por servicio** — `HKLM\SOFTWARE\Microsoft\Windows\Windows Error Reporting\Disabled=1`
   y `DoNotShowFeedbackNotifications=1`, dejando `WerSvc` en manual en vez de deshabilitarlo.
   *Fuente: Atlas `services-startup-policy.md`, ReviOS `privacy.yml`.* Valor alto, riesgo bajo.
3. **Copilot/Recall/Click To Do completos** — sumar `AllowRecallEnablement=0`, `DisableClickToDo` (ver
   `disable-click-to-do.psd1`), `ShowCopilotButton=0` y quitar `Microsoft.Copilot` de Appx.
   *Fuente: Atlas, Win11Debloat.* Valor alto, riesgo bajo.
4. **Publicidad y sugerencias del sistema** — `SubscribedContent-338388/338389/338393/353694/353696=0`,
   `SilentInstalledAppsEnabled=0`, `ContentDeliveryAllowed=0`, `SystemPaneSuggestionsEnabled=0`,
   `RotatingLockScreenEnabled=0` (Spotlight) y `SoftLandingEnabled=0`.
   *Fuente: tiny11 `tiny11maker.ps1`, ReviOS `cloud-content.yml`.* Valor alto, riesgo bajo.
5. **Appx que nos faltan** — `MicrosoftWindows.Client.WebExperience`, `Microsoft.WidgetsPlatformRuntime`,
   `Microsoft.Windows.CrossDevice`, `Microsoft.StartExperiencesApp`, `Microsoft.Advertising`,
   `Microsoft.Windows.SecureAssessmentBrowser`, `SpotifyAB.SpotifyMusic`.
   *Fuente: ReviOS `appx.yml`, tiny11, winutil.* Valor medio-alto, riesgo bajo (Store las reinstala).
6. **Apps en segundo plano** — `HKCU\...\BackgroundAccessApplications\GlobalUserDisabled=1` y
   `Search\BackgroundAppGlobalToggle=0`; Atlas avisa de **no** usar `LetAppsRunInBackground=2`.
   *Fuente: Atlas `disable-background-apps.psd1`.* Valor medio, riesgo medio (notificaciones de Mail/Phone Link).
7. **Orden y advertencias de servicios** — parar `PcaSvc` antes de deshabilitar `PcaPatchDbTask`; marcar
   `UCPD`, `OneSyncSvc`, `Telemetry`, `NetBT` y `diagnosticshub.standardcollector.service` como "no recomendado"
   en la interfaz, con el motivo de Atlas. *Fuente: Atlas.* Valor alto, riesgo nulo.
8. **Tareas de vuelo y diagnóstico** — `\Microsoft\Windows\Application Experience\AitAgent`,
   `\Microsoft\Windows\Flighting\FeatureConfig\UsageDataReporting`, `\Microsoft\Windows\Chkdsk\Proxy`
   y `\Microsoft\Windows\AppxDeploymentClient\UCPD velocity`.
   *Fuente: tiny11, Atlas `disable-scheduled-tasks.psd1`, ReviOS `services.yml`.* Valor medio-alto, riesgo bajo.
9. **Windows Update sin sobresaltos** — `AU\NoAutoRebootWithLoggedOnUsers=1`,
   `UpgradeNotification\UpgradeAvailable=0`, y opción aparte de diferir feature updates. Evitar `NoAutoUpdate=1`
   y el `WUServer=localhost` de tiny11core: deja el equipo sin parches.
   *Fuente: ReviOS `updates.yml`, winutil, Atlas.* Valor alto, riesgo medio.
10. **Drivers fuera de Windows Update** — `ExcludeWUDriversInQualityUpdate=1` en `Policies\...\WindowsUpdate`
    (y espejo en `WindowsUpdate\UX\Settings`), más `DriverSearching\SearchOrderConfig=0`.
    *Fuente: Atlas `Disable Drivers from Windows Update.reg`, ReviOS `drivers.yml`.* Valor medio, riesgo medio.
11. **Reserved Storage y limpieza sin romper** — `dism /Set-ReservedStorageState /State:Disabled` y
    `StartComponentCleanup` **sin** `/ResetBase`; nunca `WinSxS` a mano.
    *Fuente: Atlas `disable-reserved-storage.psd1`, ReviOS `CLEANER.ps1`, NTLite.* Valor medio, riesgo medio.
12. **Hibernación y arranque rápido** — `powercfg /h off` y `HiberbootEnabled=0` como opción separada
    (arregla dual-boot y libera varios GB; pierde hibernar).
    *Fuente: ReviOS `power.yml`, Win11Debloat, winutil.* Valor medio, riesgo medio.
13. **Bloquear la reinstalación de apps de Microsoft** — `UScheduler\OutlookUpdate|DevHomeUpdate\workCompleted=1`
    y borrar las claves `UScheduler_Oobe` equivalentes; quitar OneDrive como app, no solo la política de sync.
    *Fuente: tiny11, Atlas `disable-auto-updates.psd1`.* Valor medio, riesgo bajo.
14. **Características opcionales** — `MicrosoftWindowsPowerShellV2` y `Printing-Foundation-*` fuera,
    `DirectPlay`/`LegacyComponents` dentro, vía DISM.
    *Fuente: ReviOS `DISM-FEATURES.ps1`, winutil `feature.json`.* Valor bajo-medio, riesgo medio (necesita
    un `Setting` nuevo y un reinicio).
15. **Rendimiento fino, opcional y fuera de "seguro"** — `SystemResponsiveness=10` (Atlas demuestra que 0 se
    recorta a 20), `StartupDelayInMSec=0` y `DisableWpbtExecution=1`.
    *Fuente: Atlas `config-mmcss.psd1`, winutil `WPFTweaksWPBT`.* Valor bajo, riesgo bajo-medio.

Bloqueo técnico antes de varias de estas: `Setting::Reg` solo admite `u32` y borrar el valor. Hace falta un
variante para `REG_SZ` (`WUServer`, `SettingsPageVisibility`, `ConfigureStartPins`) antes de intentar el
bloqueo de update y las páginas ocultas de Configuración.
