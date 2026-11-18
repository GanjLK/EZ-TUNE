# Playbooks de AME Wizard y similares

Investigación hecha el 17 de noviembre de 2026 leyendo repositorios, `playbook.conf`, YAML de configuración y documentación oficial. "Activo" significa release o commit en los últimos 12 meses. Al final se compara con lo que ya cubren `catalog.rs`, `plan.rs`, `appx.rs` y `backup.rs`.

## 1. Panorama

| Proyecto | Tipo | Activo | Enlace | Resumen |
|---|---|---|---|---|
| AtlasOS | Playbook AME + app propia (Atlas Manager) | Sí. `main` nov 2026; release pública 0.5.0-hotfix (oct 2025); 0.6.0 aún en `main` | [Atlas-OS/Atlas](https://github.com/Atlas-OS/Atlas) | Windows 11 ligero, privado y con 91 toggles (la mayoría con estado); muy documentado y cada vez más conservador con servicios. |
| ReviOS Playbook | Playbook AME + Revision Tool | Sí. Release 26.10 (oct 2026) | [meetrevision/playbook](https://github.com/meetrevision/playbook) | Windows 10/11 con debloat profundo, WinSxS, telemetría y ajustes de rendimiento; Defender y actualizaciones agresivas por defecto. |
| AME 11 / Privacy+ | Playbook oficial de Ameliorated | Parcial. Release 0.8.2 (oct 2025); `main` 0.8.3, último commit oct 2025 | [Ameliorated-LLC/privacy_plus](https://github.com/Ameliorated-LLC/privacy_plus) | "Amelioration": borra servicios, ejecutables y componentes; Windows Update y Defender quedan irrecuperables. |
| AME 10 | Playbook oficial de Ameliorated | Mantenimiento bajo. Release 0.8 (ago 2025) | [Ameliorated-LLC/AME-10](https://github.com/Ameliorated-LLC/AME-10) | Lo mismo que AME 11 para Windows 10 21H2/22H2; hoy es la rama vieja. |
| UltraOS | Playbook AME | Sí. Creado oct 2026, commits oct/nov 2026 | [UltraOS-Project/playbook](https://github.com/UltraOS-Project/playbook) | Playbook nuevo con presets Safe/Balanced/Extreme, extras opt-in, punto de restauración, informe y `Undo.cmd`. |
| ChamberTech Playbook | Playbook AME | Sí. Commit nov 2026 | [ChamberTechFPS/Playbook](https://github.com/ChamberTechFPS/Playbook) | Windows 11 para gaming competitivo, anti-cheat-safe, con verificación post-instalación y página de drivers. |
| XToolbox | App de tweaks (no playbook) | No. Archivado y EOL; último commit may 2026 | [nyxiereal/XToolbox](https://github.com/nyxiereal/XToolbox) | 150+ tweaks de debloat en Flutter; útil como catálogo, sin rollback ni formato de playbook. |
| AME Wizard | Motor/instalador cerrado | Sí | [amelabs.net](https://amelabs.net) | Aplica `.apbx`; el backend TrustedUninstaller es MIT, la interfaz no es abierta. |

## 2. Formato de playbook

Un `.apbx` es un 7z renombrado con contraseña `malte`. Dentro: `playbook.conf` (XML), `Configuration/*.yml` (acciones), `Executables/` e `Images/`. Documentación: [Packaging Your Playbook](https://docs.amelabs.net/developers/getting-started/creation.html).

`playbook.conf` define identidad y páginas del asistente:

- `Name`, `Version`, `SupportedBuilds`, `Requirements` (`DefenderDisabled`, `NoPendingUpdates`, `Internet`, `PluggedIn`, `LocalAccounts`...), `Overhaul` (si reemplaza el sistema), `ISO` y `OOBE`.
- `FeaturePages` con `RadioPage`, `CheckboxPage` y `RadioImagePage`. Soportan `IsRequired`, `DefaultOption`, `DependsOn`, `TopLine`, `BottomLine` con enlace y `None="true"` para "no instalar".
- Cada opción tiene un `Name` que el YAML usa como condición (`option:`, `options:`, `!option`). También hay `oobe`, `onUpgrade` y `weight` para ordenar.

Las acciones YAML típicas son `!run`, `!powerShell`, `!registryValue`, `!registryKey`, `!service`, `!scheduledTask`, `!appx`, `!systemPackage`, `!file`, `!taskKill`, `!software` y `!status`. El playbook se ejecuta una vez, durante la instalación; no es un gestor posterior con estado por elemento. Por eso el rollback suele delegarse a una herramienta aparte (AtlasDesktop, Revision Tool, `Undo.cmd` de UltraOS).

Diseño de opciones que se repite:

- **Atlas**: radios obligatorios con recomendación explícita (Defender, mitigaciones, actualizaciones), checkboxes de extras y una página de navegador dependiente de "instalar navegador". Cada opción enlaza a documentación.
- **ReviOS**: defaults agresivos (Defender desactivado, hibernación desactivada, actualizaciones pausadas) con avisos en texto, por ejemplo "puede sobrecalentar portátiles".
- **AME**: "recomendamos encarecidamente mantener todas las opciones", un modelo de seguridad y páginas de software sustituto; no hay vuelta atrás.
- **UltraOS**: presets de profundidad + 11 extras nunca incluidos en el preset + avisos por extra + informe y undo. Es el mejor patrón de los cuatro.

## 3. Por proyecto

### AtlasOS

Windows 11 solamente (0.6 pide 25H2/26H2). Instalación desde cero, requisitos estrictos y opciones: Defender on/off, mitigaciones por defecto/off, actualizaciones auto/off, método de cambio de teclado, hibernación, máximo rendimiento, VBS, quitar Snipping Tool, quitar Edge, instalar navegador, Toolbox y eclean.

Lo que hace y nosotros no:

- **Toggles post-instalación (91, la mayoría con estado)**: Store, Process Explorer, arranque, Copilot/ClickToDo/Recall, apps en segundo plano, indexación (off/mínima/completa), ubicación, Phone Link, ahorro de energía, suspensión, restauración del sistema, resolución de temporizador, búsqueda web, widgets, Spotlight, Workplace, animaciones, Home/Galería/Quick Access, menú contextual, pantalla de bloqueo, Snap Layouts, Bluetooth, SMB/Lanman, descubrimiento de red, impresión, NVIDIA Display Container y SysMain. Fuente: `docs/catalog/toggles.md`.
- **Tareas y servicios con criterio documentado**: desactiva `PcaSvc` y `PcaPatchDbTask` juntos (nosotros dejamos `PcaSvc` en Manual y no tocamos la tarea); `NetBT` por interfaz (`NetbiosOptions=2`) al desactivar File Sharing. Mantiene `DiagTrack`, `WerSvc`, `UCPD`, `OneSyncSvc` y `TrkWks` en su valor de Windows y usa políticas para telemetría/WER, al contrario que nuestro catálogo. Fuente: `docs/services-startup-policy.md`.
- **Tweaks de instalación (173)**: `MMCSS`, NTFS, `Win32PrioritySeparation`, `Fault Tolerant Heap`, `SleepStudy`, telemetría de .NET/Office/NVIDIA/Paint/Notepad, `DisablePCA`, `Device Health Attestation`, `Find My Device`, firewall/red, UAC secure desktop, WPBT, tareas programadas, Storage Sense, reserved storage, actualizaciones y arranque. Fuente: `docs/catalog/tweaks.md`.
- **UI/Explorador**: abrir en Este equipo, extensiones y archivos ocultos, menú contextual clásico, ocultar Home/Galería, panel de red, compacto, hover de 20 ms, `MenuShowDelay=0`, taskbar a la izquierda, quitar Task View, desactivar Aero Shake, restaurar menús antiguos.
- **Energía/red**: plan de energía, hibernación, suspensión, CPU idle, ahorro de energía del NIC, SMB sin throttling, bloquear enumeración anónima.
- **Verificación**: `Check Atlas Health.cmd` relee el estado y avisa de deriva sin cambiar nada; `backup-services.ps1` guarda servicios/drivers.

Peligro: desactivar actualizaciones viene por defecto; mitigaciones/VBS/UAC/WPBT son opt-in con aviso. El propio Atlas deja claro que tocar `Start` de servicios no es un tweak inocuo.

### ReviOS Playbook

Windows 10 21H2/22H2 y Windows 11 23H2-26H2. Opciones: navegador (Brave, Firefox o ninguno), Defender desactivado por defecto, hibernación desactivada por defecto, quitar Edge/OneDrive/AI (Recall y Copilot)/Teams, quitar Photos/DevHome/Your Phone (Xbox es opcional), wallpaper, modo oscuro, menú clásico, transparencia, quitar pins del Inicio y mantenimiento automático.

Lo que hace y nosotros no:

- **Borrado de componentes WinSxS**: paquetes `system-components-removal`, `telemetry-removal`, `ai-removal`, `onedrive-removal` y `xbox-removal`. En 26.10 presumen de quitar `Unified-Telemetry-Client` y `SQMApi`. Fuente: `src/Configuration/Tasks/packages/win-sxs.yml`.
- **Servicios que no tocamos**: `dam`, `WdiServiceHost`, `WdiSystemHost`, `tcpipreg`, `Wecsvc`; `edgeupdate` a Manual y `condrv` a Automatic. Además desactiva `PcaSvc` y `WerSvc` siempre (nosotros los dejamos en Manual en modo seguro) y la tarea `UCPD velocity`. Ya cubrimos `DiagTrack`, `wisvc`, `UCPD`, `GpuEnergyDrv`, `NetBT` y `diagnosticshub`. Fuente: `src/Configuration/Tasks/services.yml`.
- **Telemetría de registro**: `AllowTelemetry=0` en siete ubicaciones (HKCU, HKLM, Wow6432Node, PolicyManager, CPSS), `AllowCommercialDataPipeline`, `AllowDeviceNameInTelemetry`, `DisableEnterpriseAuthProxy`, `DoNotShowFeedbackNotifications`, `LimitDiagnosticLogCollection`, `LimitDumpCollection` y autologgers `Diagtrack-Listener`, `SQMLogger` y `SetupPlatformTel`. Fuente: `src/Configuration/Tasks/registry/privacy/telemetry.yml`.
- **Red/telemetría**: reglas de firewall que bloquean `DiagTrack` y `WerSvc`; no bloquean `wisvc` porque rompe Xbox. También desactiva `AllowMessageSync`, `DisableMFUTracking` y el tracking de apps.
- **Actualizaciones**: pausa hasta 2038, notificaciones y reinicio automático desactivados, reserved storage off, bloqueo de `DevHomeUpdate`/`OutlookUpdate`, `BlockedOobeUpdaters=["MS_Outlook"]`, `ConfigureChatAutoInstall=0`. Fuente: `src/Configuration/Tasks/registry/updates/updates.yml` y `src/Configuration/Tasks/packages/app-win32.yml`.
- **Rendimiento**: `Disable-MMAgent -mc` (compresión de memoria), agrupación de servicios, NTFS sin último acceso ni nombres 8.3, `GameDVR_FSEBehaviorMode=0`, tareas de Office desactivadas, limpieza de logs.
- **Quitar software**: Edge (`EDGE.ps1`), OneDrive (appx, carpetas y `OneDriveTemp`), el add-in MSI de Teams, Xbox completo, AI y una lista Appx larga por familia que incluye Camera, Maps, Alarms, Sticky Notes, Sound Recorder, Skype, Spotify, Paint 3D y Photos (opt-in). Varias de esas apps ya están en nuestra lista; Camera, Maps, Alarms y Sound Recorder no.
- **Revision Tool**: permite cambiar muchos ajustes después; no es un undo completo de todo lo que borró el playbook.

Peligro: borrar WinSxS y telemetría es irreversible y puede romper servicing o arranque (el propio repo cita el issue #49). Defender off y actualizaciones pausadas son defaults, no opt-in.

### AME 11 / Privacy+

Windows 11 22000-26200. Requiere Defender desactivado, UCPD desactivado, cuentas locales y contraseña de administrador. Opciones: software sustituto, UI, herramientas AME, modelo de seguridad (mejorado o Windows) y navegador/reproductor/correo/oficina. Todo se aplica con `Overhaul=true`.

Lo que hace y nosotros no:

- **Borra servicios en vez de desactivarlos**: `UsoSvc`, `WaaSMedicSvc`, `wuauserv`, `StorSvc`, `wisvc`, `Sense`, `SecurityHealthService`, `wscsvc`, `DoSvc`, `DiagTrack`, `InstallService`, `WMPNetworkSvc`, `WpcMonSvc`, `UevAgentService`, `cloudidsvc`, `webthreatdefsvc`. También detiene `BITS`, `Winmgmt`, `ClipSVC`, `LicenseManager` y otros. Fuente: `src/Configuration/tasks/services.yml`.
- **Borra Appx por familia**: Store, Edge, Photos, Xbox completa, OneDrive, Teams, Bing, Solitaire, Office Hub, Skype, Your Phone, SecureAssessment, `SecHealthUI`, `WindowsBackup`, `CrossDeviceResume` y más. Fuente: `appx.yml` (`src/Configuration/tasks/appx.yml`).
- **Borra componentes y ejecutables**: `components.yml` (44 KB) y `files.yml` (31 KB) atacan WinSxS y archivos del sistema, no solo claves.
- **Firewall**: bloquea salida de `SearchApp`, `SearchHost`, `StartMenuExperienceHost`, `SystemSettings` y `explorer.exe`. Fuente: `services.yml`.
- **UI/software**: instala Firefox/LibreWolf/Brave/UGC, Thunderbird/Spark, VLC/mpv, OnlyOffice/FreeOffice/LibreOffice y reemplazos como nomacs/7-Zip.

Peligro: máximo. No hay rollback; la documentación dice que Defender y Update quedan "irretrievable". No copiar el borrado de servicios/componentes en una app generalista.

### AME 10

Misma filosofía que AME 11 para Windows 10 19044/19045, release 0.8 (ago 2025). Opciones idénticas (software, UI, herramientas, seguridad, navegador, media, correo, oficina). Está un paso por detrás de AME 11 y comparte sus riesgos; se puede citar como referencia histórica, no como diseño a seguir.

### UltraOS

Windows 11 24H2/25H2/26H2, Home o Pro. Presets Safe (solo desactivar), Balanced (recomendado) y Extreme (más debloat), más 11 extras opt-in: quitar Edge, mitigaciones, VBS, máximo rendimiento, hibernación, Recall, Sticky Keys, SysMain, indexación, compresión de memoria y HAGS. Cada extra lleva aviso; VBS avisa de Vanguard/FACEIT, WSL2, Docker y Hyper-V.

Lo que hace y nosotros no:

- **Reversibilidad por capas**: punto de restauración antes de tocar nada, `services-before.reg`, `appx-before.txt`, `tasks-before.csv`, informe `install-report.html`, `Undo.cmd` y toggles posteriores. Fuente: README, sección "Rollback, report, and undo".
- **Presets + extras**: los extras nunca se meten en un preset; el usuario decide. Es justo lo que nos falta frente a "seguro/agresivo/máximo".
- **Rendimiento**: GameDVR off, FTH off, MMCSS, NTFS/batería, `Win32PrioritySeparation`, `MenuShowDelay=0`, MPO con aviso, timer resolution documentado.
- **Red**: LLMNR off, ahorro de energía del NIC, SMB hardening, flags TCP experimentales solo en Extreme.
- **Honestidad**: rechaza pagefile off, timer resolution de 0,5 ms, servicios que Windows reactiva y desactivar Windows Update por completo; deja Defender activado por defecto.

Peligro: bajo para el diseño; los extras peligrosos están fuera de los presets y avisados.

### ChamberTech Playbook

Windows 11 24H2-26H2 x64 para gaming competitivo. Opciones: plan de energía según hardware, ajustes de arranque, servicios en segundo plano, latencia/input, quitar apps de consumo, mantener Store/winget/Security, modo oscuro, menú clásico y extensiones. Deja Secure Boot, TPM 2.0 y VBS para que funcionen Vanguard, FACEIT, EAC y BattlEye; desactivar VBS es opt-in y avisa de que Valorant/FACEIT pueden no arrancar.

Lo que hace y nosotros no: plan de energía por hardware, tweaks de latencia/input, página de orden de drivers, y `START-HERE.bat` que comprueba los cambios contra el sistema real y genera un informe. Su modelo de "cada cambio se puede deshacer" y su verificación post-instalación son buenos.

### XToolbox

App Flutter con 150+ tweaks de Windows 10/11: debloat, privacidad, servicios, Appx, rendimiento, UI, instalación de software e ISOs. Está EOL y archivada; no tiene playbook, estado por tweak ni rollback serio. Sirve como catálogo de ideas y para ver cómo agrupa las categorías, no como referencia de seguridad.

## 4. Ideas para debloat-rs

Ordenadas por valor/riesgo. "Fuente" es el proyecto del que sale la idea, no una obligación de copiar su implementación.

1. **Informe de salud y verificación posterior** (Alta/Bajo). Tras aplicar, releer servicios, tareas y claves y mostrar qué quedó distinto, sin cambiar nada. Fuente: Atlas `Check Atlas Health`, ChamberTech `START-HERE.bat`, UltraOS `install-report.html`.
2. **Separar "extras opt-in" de los modos** (Alta/Bajo). Mantener seguro/agresivo/máximo, pero que Edge, OneDrive, hibernación, Recall, etc. sean casillas independientes, no preseleccionadas y con aviso. Fuente: Atlas `FeaturePages`, UltraOS "opt-in extras".
3. **Catálogo Appx con categorías y descripción** (Alta/Bajo). Añadir nombre legible, para qué sirve, si es sugerida y si se puede reinstalar; usar `Remove-AppxPackage -AllUsers` y limpiar paquetes provisionados. Fuente: Revi `appx.yml`, AME `appx.yml`.
4. **Deshacer por lote y por elemento** (Alta/Bajo). El respaldo ya guarda el `before`; añadir "restaurar solo estos ids", marcar lo irreversible (Appx, Edge, componentes) y no prometer undo donde no lo hay. Fuente: UltraOS `Undo.cmd`, ChamberTech "every change can be undone".
5. **OneDrive completo como opt-in** (Alta/Bajo). Quitar app, política, `OneDriveSetup`, `%ProgramData%\Microsoft OneDrive` y `OneDriveTemp`. Fuente: Revi `remove-onedrive`, Atlas toggle.
6. **Bloquear reinstalaciones de bloat** (Alta/Bajo). `BlockedOobeUpdaters=["MS_Outlook"]`, `ConfigureChatAutoInstall=0`, `DevHomeUpdate`/`OutlookUpdate` marcados como completados. Fuente: Revi `updates.yml`, `app-win32.yml`.
7. **Completar telemetría de registro** (Alta/Bajo). `AllowCommercialDataPipeline=0`, `AllowDeviceNameInTelemetry=0`, `DisableEnterpriseAuthProxy=1`, `DoNotShowFeedbackNotifications=1`, `LimitDiagnosticLogCollection=1`, `LimitDumpCollection=1` y autologgers `Diagtrack-Listener`/`SQMLogger`/`SetupPlatformTel`. Fuente: Revi `src/Configuration/Tasks/registry/privacy/telemetry.yml`, Atlas `disallow-data-collection`.
8. **Edge opt-in conservando WebView2** (Alta/Medio). Desinstalar solo el navegador, avisar de que Update y algunas superficies lo prefieren, y ofrecer reinstalación. Fuente: UltraOS `opt-uninstall-edge`, Atlas `uninstall-edge`, Revi `EDGE.ps1`.
9. **Tareas que faltan** (Media/Bajo). `UCPD velocity`, `\Microsoft\Office\*` y las tareas de actualización de Office. Fuente: Revi `src/Configuration/Tasks/services.yml`/`final.yml`.
10. **Servicios/drivers que faltan en agresivo** (Media/Bajo). `WdiServiceHost`, `WdiSystemHost`, `Wecsvc`, `dam`, `edgeupdate` a Manual; `tcpipreg` solo experimental y con aviso. Fuente: Revi `services.yml`. No copiar `tcpipreg` sin pruebas.
11. **UI/Explorador como extras** (Media/Bajo). Menú contextual clásico, extensiones visibles, abrir en Este equipo, ocultar Inicio/Galería/Recomendaciones, taskbar a la izquierda, quitar Widgets/News. Fuente: Atlas `toggles.md`/`tweaks.md`, UltraOS.
12. **Actualizaciones con control, no bomba** (Media/Medio). Modo "solo avisar"/pausar, sin auto-reinicio y sin feature updates; no desactivar Windows Update por defecto. Fuente: UltraOS (rechaza desactivarlo), Atlas/Revi como contraste.
13. **Energía con aviso de portátil** (Media/Medio). Hibernación off (libera disco, pierde Fast Startup) y plan de máximo rendimiento; no timer resolution ni pagefile. Fuente: Atlas `Hibernation`/`PowerSaving`, UltraOS lista de placebos.
14. **Disco/red de bajo riesgo** (Media/Bajo). Reserved storage off, auto-updates de Store off, archiving de apps off, NIC power-saving off solo en equipos de escritorio. Fuente: Atlas toggles, Revi `updates.yml`.
15. **Defender, VBS y mitigaciones como sección aparte** (Baja/Alto). Solo opt-in, desactivados por defecto, con aviso de anti-cheat y de seguridad; nunca dentro de "seguro". Fuente: Atlas radios de seguridad, UltraOS `opt-disable-vbs`.

**Descartar**: borrar servicios o componentes WinSxS (AME, Revi `!systemPackage`; el propio Revi lo marca como causa de fallos), desactivar Defender/Update por defecto (Atlas/Revi/AME; UltraOS lo rechaza), timer resolution de 0,5 ms y pagefile off (placebos o riesgosos según UltraOS/Atlas) y bloquear `explorer.exe`/`SystemSettings` por firewall (AME; rompe la experiencia).
