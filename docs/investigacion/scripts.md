# Scripts y apps de debloat para Windows

Revisión hecha el 2026-11-17 leyendo README, ficheros de configuración (`.reg`, `.json`, `.yaml`) y el código de cada proyecto.
Punto de comparación: nuestro catálogo actual (75 servicios, 22 tareas, 16 políticas + umbral svchost, 28 apps sugeridas).

## 1. Tabla general

| Proyecto | Tipo | Activo | Enlace | Resumen |
|---|---|---|---|---|
| Raphire/Win11Debloat | Script PowerShell + ficheros `.reg` | Sí (2026-11-15) | github.com/Raphire/Win11Debloat | 106 ajustes y 160 apps, cada ajuste con su `.reg` de ida y vuelta |
| ChrisTitusTech/winutil | GUI (WPF sobre PowerShell) | Sí (2026-11-17) | github.com/ChrisTitusTech/winutil | 67 tweaks, instalador de programas y módulo de arreglos |
| farag2/Sophia-Script-for-Windows | Módulo PowerShell (121 funciones en Win11) + SophiApp | Sí (2026-11-16) | github.com/farag2/Sophia-Script-for-Windows | El más fino: políticas ADMX reales, cada función reversible |
| hellzerg/optimizer | GUI .NET portátil | Sí (v17.0, 2026-11-12) | github.com/hellzerg/optimizer | Optimizador de todo en uno: servicios, HPET, DNS, hosts, limpieza |
| undergroundwires/privacy.sexy | Generador web de script `.bat`/`.ps1` | Sí, lento (2026-02) | privacy.sexy | Eliges ajustes y genera un script auditable y reproducible |
| O&O ShutUp10++ | Freeware cerrado, portátil | Sí (3.7, 2026-11-10) | oo-software.com/en/shutup10 | Semáforo verde/amarillo/rojo, historial de acciones y deshacer |
| W4RH4WK/Debloat-Windows-10 | Scripts PowerShell | Archivado, EOL (2025-09) | github.com/W4RH4WK/Debloat-Windows-10 | Clásico sin deshacer; hoy solo como referencia histórica |
| Disassembler0/Win10-Initial-Setup-Script | Módulo PowerShell (458 funciones) | Archivado (2021) | github.com/Disassembler0/Win10-Initial-Setup-Script | La mejor taxonomía: cada ajuste tiene su `Enable*`/`Disable*` |
| Sycnex/Windows10Debloater | Script + GUI PowerShell | Archivado (2023) | github.com/Sycnex/Windows10Debloater | Debloat agresivo, incluido borrado de paquetes provisionados |
| builtbybel/BloatyNosy (hoy "Bloatynosy Origin") | GUI .NET portátil | Sí (2026-11-12) | github.com/builtbybel/BloatyNosy | 98 tweaks en árbol "pendiente / ya aplicado", con undo por fila |
| builtbybel/Privatezilla | GUI .NET | Estancado (2023) | github.com/builtbybel/privatezilla | Solo audita privacidad/seguridad y aplica lo marcado |
| builtbybel/ThisIsWin11 | GUI .NET | Archivado (2023) | github.com/builtbybel/ThisIsWin11 | Antecedente de BloatyNosy; sin interés técnico hoy |
| LeDragoX/Win-Debloat-Tools | Scripts PowerShell modulares | Archivado (2026-10) | github.com/LeDragoX/Win-Debloat-Tools | Catálogo enorme y comentado: servicios, tareas, capacidades, reparación |
| Atlas-OS/Atlas | Playbook sobre ISO (AME Wizard / Atlas Manager) | Sí (0.6, 2026-11) | github.com/Atlas-OS/Atlas | Modificación del SO con opciones de seguridad explícitas |
| meetrevision/playbook (ReviOS) | Playbook sobre ISO | Sí (2026-10) | github.com/meetrevision/playbook | Windows recortado y optimizado; no se aplica a un equipo en uso |
| Wintoys | App de Microsoft Store, cerrada | Sí | apps.microsoft.com/detail/9p8ltpgcbzxd | Configurar, limpiar, reparar y optimizar con toggles guiados |
| xM4ddy/OFGB | GUI .NET pequeña | Estancado (2024-09) | github.com/xM4ddy/OFGB | 12 claves concretas para quitar anuncios de Windows 11 |
| ntdevlabs/tiny11builder | Herramienta de imagen | Sí (2026-10) | github.com/ntdevlabs/tiny11builder | Recorta la imagen antes de instalar; no corre en un Windows vivo |
| crazy-max/WindowsSpyBlocker | Bloqueo por firewall/hosts | Estancado (2022) | github.com/crazy-max/WindowsSpyBlocker | Reglas de red por categorías, generadas desde capturas de tráfico |

## 2. Por proyecto: lo que hacen y nosotros no

### Raphire/Win11Debloat
- 106 ajustes en 12 categorías (privacidad, sistema, Inicio, IA, Update, barra, explorador, juegos...). Cada `Features.json` apunta a un `.reg` y a su `.reg` de deshacer.
- IA: `HKLM\SOFTWARE\Policies\Microsoft\Windows\WindowsAI` → `AllowRecallEnablement=0`, `TurnOffSavingSnapshots=1`; `DisableClickToDo`; `ShowCopilotButton=0`; y el bloqueo de IA de Edge (`HubsSidebarEnabled`, `CopilotPageContext`, `ComposeInlineEnabled`, `NewTabPageBingChatEnabled`), Chrome, Paint y Notepad.
- Sugerencias y anuncios: `ContentDeliveryManager` (`SubscribedContent-338388/338389/338393/353694/353696/353698`, `SystemPaneSuggestionsEnabled`, `SoftLandingEnabled`), `UserProfileEngagement\ScoobeSystemSettingEnabled`, `...\SmartOptOut\Enabled`. Solo tocamos `Start_IrisRecommendations`.
- Windows Update: `NoAutoRebootWithLoggedOnUsers`, `ExcludeWUDriversInQualityUpdate` (drivers), `DisableDeviceAutoAppDownload`, y Storage Sense / Fast Startup / BitLocker auto-cifrado / modern standby.
- Apps: 160, separadas en Microsoft, OEM (HP `AD2F1837.*`, Samsung, Dell, Lenovo, Asus `B9ECED6F.*`, MSI `9426*`, Acer, LG) y terceros (TikTok, Facebook, Spotify, Netflix, Candy Crush, LinkedIn, Prime Video, Skype).
- Peligro: `ForceRemoveEdge`, `ClearStart`/`ReplaceStart` (borra o reemplaza el layout de Inicio), `DisableFastStartup`, `DisableBitlockerAutoEncryption` (deja portátiles sin cifrar).

### ChrisTitusTech/winutil
- Separa "Essential Tweaks" de "z__Advanced Tweaks - CAUTION": IPv6 y Teredo off, `WSearch` deshabilitado, debloat de Edge y Brave, reloj en UTC, `WPBT`, metadatos de dispositivos desde la red, bloqueo de telemetría de Razer/Logitech/Adobe.
- El svchost splitting lo hace con el umbral de RAM instalada y lo deshace al valor por defecto de cliente (3670016), algo que a nosotros nos falta como "restaurar".
- Módulo de arreglos (DISM, Update, red, winget) e instalación de programas; `config/preset.json` permite exportar/importar la selección.
- Peligro: deshabilitar IPv6/Teredo, `Remove-Edge`, `Remove-OneDrive` y el borrado de reservas de almacenamiento (`ReservedStorage`).

### farag2/Sophia-Script-for-Windows
- 121 funciones en el módulo de Win11 (el README dice "150+"), todas con función de vuelta y aplicadas como política ADMX de verdad (se ven en `gpedit.msc`).
- IA (`WindowsAI`), DNS-over-HTTPS con perfiles (Cloudflare, Google, Quad9, Comss, AdGuard, OpenDNS), `GPUScheduling` (`HwSchMode`), hibernación, `ReservedStorage`, horas activas y aviso de reinicio de Update.
- Tareas propias de limpieza (`Windows Cleanup`, `SoftwareDistribution`, `Temp`) con lista de rutas basura (`$WinREAgent`, `$SysReset`, `PerfLogs`, `CrashDumps`...).
- Capacidades y características opcionales (`WindowsCapabilities`, `WindowsFeatures`), asociaciones de archivos, menú contextual clásico, segundos en el reloj, "End task".
- Peligro: funciones de Defender (`DefenderSandbox`, `NetworkProtection`), SmartScreen y LSA. Son ajustes de seguridad, no de debloat.

### hellzerg/optimizer
- Desactivar HPET, hora UTC global, desactivar telemetría de Office 2016+, parar Windows Update, lista de DNS con un clic y vaciado de caché, editor de HOSTS, gestor de inicio.
- Utilidades que no tenemos y no son debloat: monitor de disco, liberar handles bloqueados, inspección de hardware, comandos del diálogo Ejecutar, plantilla para ejecución silenciosa.
- Peligro: HPET y timers (afecta latencia y algunos juegos), parar Update, `/unsafe` en servidores.

### undergroundwires/privacy.sexy
- Genera un script reproducible desde una selección; 4,4 MB de YAML con acciones de Windows. Concepto muy copiable: lo que se aplica queda escrito y auditable.
- Limpieza de rastros: historial, Jump Lists, actividad reciente del registro, logs del sistema, temporales, datos de navegadores y de Office.
- Bloqueo de hosts de terceros: Nvidia, Visual Studio/VS Code, Office, Google Update, Adobe, Dropbox.
- Configuración por política de Edge, Chrome y Firefox; flags de compatibilidad Meltdown/Spectre.
- Peligro: la categoría "Privacy over security" desactiva Defender, firewall, SmartScreen y actualizaciones.

### O&O ShutUp10++
- Tres niveles (recomendado, limitado, no recomendado) y columna de "Acciones": qué se cambió, cuándo y deshacer por ajuste suelto.
- Import/export de configuración y aplicación por plantilla; cubre Cortana, publicidad, ubicación, cámara/micrófono, WiFi Sense, telemetría, Defender, Edge, OneDrive, Office, Update y Store.
- Peligro: los ajustes en rojo desactivan protección y actualizaciones; el programa avisa, pero se pueden marcar todos.

### W4RH4WK/Debloat-Windows-10
- `experimental_unfuckery.ps1` (Cortana, WER, telemetría), `ssd-tune.ps1`, `disable-memory-compression.ps1`, `disable-prefetch-prelaunch.ps1`, `optimize-user-interface.ps1`, `block-telemetry.ps1` (hosts).
- Peligro: no tiene deshacer; documenta casos de cuenta de usuario rota, adaptador inalámbrico de Xbox que deja de funcionar y Skype roto por el HOSTS.

### Disassembler0/Win10-Initial-Setup-Script
- 458 funciones por pares: es el mejor mapa de "todo lo ajustable y su reverso", útil como checklist.
- Red: SMB1, servidor SMB, NetBIOS (solo tenemos `NetBT`), LLMNR, LLDP, LLTD, sonda NCSI, Teredo, QoS, IPv4/IPv6.
- Seguridad y arranque: DEP, SmartScreen, UAC, menú F8, Script Host, recuperación, flag de Meltdown.
- Sistema: último acceso NTFS, caché de miniaturas, autorun, indexado, hibernación, Storage Sense, punto de restauración.
- Peligro: `DisableFirewall`, `DisableDefender`, `SetDEPOptOut`, `DisableIPv6`, `DisableScriptHost`.

### Sycnex/Windows10Debloater
- Debloat + privacidad + "stop Cortana" en un solo pase, con variante silenciosa para Sysprep/MDT.
- Borra paquetes **provisionados** (`Get-AppxProvisionedPackage`), es decir, también para usuarios nuevos; nosotros solo quitamos el paquete del usuario actual.
- Peligro: sin mantenimiento desde 2023 y sin deshacer; eliminar provisionados deja cuentas nuevas sin Store ni apps base.

### builtbybel/BloatyNosy (Bloatynosy Origin)
- 98 ajustes en árbol con dos ramas: "Available changes" y "Already applied" (aquí el tick significa restaurar). Detalle técnico por fila: ruta, valor y valor por defecto documentado.
- Aplicar y deshacer por fila sin ejecutar el lote completo, y un informe que dice qué falló y si hace falta reiniciar Explorer.
- Corre sin admin y avisa cuando Windows rechaza el cambio; es exactamente el modelo de UX que nos falta.

### builtbybel/Privatezilla
- Solo comprueba (checklist) el estado de privacidad/seguridad y aplica lo marcado; no inventa ajustes raros.
- Idea aprovechable: una vista "estado del sistema" separada del plan de cambios.

### builtbybel/ThisIsWin11
- Antecedente de BloatyNosy (paquetes, tweaks, privacidad). Archivado; no aporta ajustes nuevos.

### LeDragoX/Win-Debloat-Tools
- Listas de servicios separadas en "Disabled" y "Manual", con avisos de lo que rompe: `BITS`, `WpnService`, `iphlpsvc`, `lmhosts`, `Wecsvc`, `DPS`/`WdiServiceHost`/`WdiSystemHost`, `XboxGipSvc`, `edgeupdate(m)`, `gupdate(m)`, `stisvc`, `FontCache`, `fhsvc`, `GraphicsPerfSvc`, `NetTcpPortSharing`, `ndu`.
- Tareas que no tenemos: `\Microsoft\Office\OfficeTelemetryAgentLogOn` y `...FallBack`, `CEIP\Uploader`, `Location\Notifications`, `Location\WindowsActionDialog`, `Maps\MapsToastTask`, `Maps\MapsUpdateTask`, `MNO Metadata Parser`, `Shell\FamilySafetyUpload`.
- Capacidades (`App.StepsRecorder`, `MathRecognizer`, `Microsoft.Windows.WordPad`, `PowerShell.ISE`, `Print.Fax.Scan`) y características (`MicrosoftWindowsPowerShellV2`, `WorkFolders-Client`, `Printing-XPS*`, `MediaPlayback`, `LegacyComponents`).
- Telemetría fina: `AutoLogger\AutoLogger-Diagtrack-Listener` y `SQMLogger` → `Start=0`; `ConsentStore` (cámara, micrófono, cuenta, diagnósticos) a `Deny`; "other devices" a `Deny`.
- Rendimiento: `HwSchMode`, `SystemResponsiveness`, `NetworkThrottlingIndex`, `WaitToKillServiceTimeout`, `AutoEndTasks`, `ClearPageFileAtShutdown`.
- Reparación: reset de HOSTS, `powercfg -RestoreDefaultSchemes`, `wsreset`, `regsvr32 msimtf/msctf`, SFC, DISM, re-registro de Appx.
- Peligro: deshabilitar `WSearch`/`SysMain` siempre y reactivarlos solo si el disco es SSD; `AutoEndTasks` mata apps al cerrar sesión.

### Atlas-OS/Atlas
- Playbook con opciones declaradas en el propio `.conf`: `auto-updates-default|disable`, `defender-enable|disable`, `disable-core-isolation`, `disable-hibernation`, `disable-power-saving`, `mitigations-default|disable`, `remove-snipping-tool`, `uninstall-edge`, navegador por defecto, eClean/Toolbox.
- Publica la política de servicios y de energía por escrito (`services-startup-policy.md`, `power-saving-policy.md`), algo que nosotros deberíamos imitar para el modo máximo.
- Peligro alto: quitar mitigaciones de CPU, aislamiento del núcleo o Defender son decisiones de seguridad con consecuencias documentadas.

### meetrevision/playbook (ReviOS)
- Playbook para AME Wizard que se aplica sobre una ISO limpia: quita telemetría, Edge, OneDrive y apps, y ajusta rendimiento; se revierte con su propia herramienta.
- Peligro: no está pensado para un Windows en uso; un fallo deja el equipo a medias.

### Wintoys
- Store, cerrada: rendimiento (inicio, servicios, VBS), privacidad y anuncios, salud (limpieza, batería), reparación, apps y "boost".
- Peligro: los toggles de VBS/Defender y de servicios no explican bien la consecuencia; es lo que precisamente evitamos.

### xM4ddy/OFGB
- 12 claves de anuncios, varias que no tenemos: `ShowSyncProviderNotifications` (anuncios de OneDrive en el Explorador), `SubscribedContent-*`, `ScoobeSystemSettingEnabled`, `SmartOptOut\Enabled`, `BingSearchEnabled` junto a `DisableSearchBoxSuggestions` (invertido), `WebWidgetAllowed` (widget de Edge).
- Corre sin admin y desactiva solo lo que puede; el resto queda deshabilitado en la interfaz. Buen patrón de "permiso insuficiente" sin romper nada.

### ntdevlabs/tiny11builder
- Recorta la imagen (componentes, apps, WinSxS) antes de instalar. No aplica a una app en ejecución, pero sirve de referencia de qué es prescindible.
- Peligro: toca el WinSxS de la imagen; nunca se debe intentar en caliente.

### crazy-max/WindowsSpyBlocker
- Reglas de firewall y HOSTS por categoría (spy, update, extra, third-party) generadas desde capturas de tráfico reales.
- Peligro: aplicar todo bloquea Store y Windows Update; su propio README recomienda aplicar por categorías.

## 3. Ideas para debloat-rs

Ordenadas por valor/riesgo. Todas encajan en el contrato actual (`Change` + `Setting`), salvo donde se indica.

1. **Grupo IA completo** (valor alto, riesgo bajo). `AllowRecallEnablement=0`, `TurnOffSavingSnapshots=1`, `DisableClickToDo`, `ShowCopilotButton=0`, IA de Edge/Chrome/Paint/Notepad. Fuente: Win11Debloat `Disable_AI_Recall.reg`, `Disable_Click_to_Do.reg`, `Disable_Edge_AI_Features.reg`; Sophia `WindowsAI`.
2. **Anuncios y sugerencias** (alto/bajo). Bloque `ContentDeliveryManager` (`SubscribedContent-338388/338389/338393/353694/353696/353698`, `SystemPaneSuggestionsEnabled`, `SoftLandingEnabled`), `ScoobeSystemSettingEnabled`, `SmartOptOut`, `ShowSyncProviderNotifications`, `EnableAccountNotifications`. Fuente: OFGB, Win11Debloat, LeDragoX.
3. **Explorador y barra de tareas** (alto/bajo): ocultar Inicio/Galería/3D/OneDrive, extensiones conocidas, menú contextual clásico, "End task", alinear a la izquierda, quitar widgets. Es lo que el usuario ve y hoy no tocamos. Fuente: Win11Debloat, winutil, Sophia.
4. **Apps por categorías, con OEM y terceros** (alto/medio). Las 160 de Win11Debloat incluyen HP/Samsung/Dell/Lenovo/Asus/MSI y TikTok/Facebook/Spotify/Netflix/LinkedIn. Añadir "quitar también para usuarios nuevos" es aparte y agresivo. Fuente: Win11Debloat `Config/Apps.json`, Sycnex.
5. **Servicios en manual que faltan** (medio/bajo): `BITS`, `WpnService`, `DPS`, `WdiServiceHost`, `WdiSystemHost`, `iphlpsvc`, `lmhosts`, `Wecsvc`, `XboxGipSvc`, `edgeupdate`, `edgeupdatem`, `gupdate`, `gupdatem`, `stisvc`, `FontCache`, `fhsvc`, `GraphicsPerfSvc`, `NetTcpPortSharing`. Fuente: LeDragoX `Optimize-ServicesRunning.ps1`, winutil.
6. **Tareas que faltan** (medio/bajo): Office (`OfficeTelemetryAgentLogOn`, `OfficeTelemetryAgentFallBack`), `CEIP\Uploader`, `Location\Notifications`, `Location\WindowsActionDialog`, `Maps\MapsToastTask`, `Maps\MapsUpdateTask`, `MNO Metadata Parser`, `Shell\FamilySafetyUpload`. Fuente: LeDragoX `Optimize-TaskScheduler.ps1`, privacy.sexy.
7. **Update sin sustos** (medio/bajo): `NoAutoRebootWithLoggedOnUsers=1`, `ExcludeWUDriversInQualityUpdate=1`, `DisableDeviceAutoAppDownload`, `UxOption`. Es el complemento seguro a lo que ya hacemos con Delivery Optimization. Fuente: Win11Debloat, LeDragoX.
8. **Telemetría fina** (bajo/bajo): `AutoLogger-Diagtrack-Listener\Start=0`, `SQMLogger\Start=0`, `TailoredExperiencesWithDiagnosticDataEnabled=0`, voz en línea, `TIPC`, tinta y escritura. Fuente: LeDragoX `Optimize-Privacy.ps1`, Win11Debloat `Disable_Telemetry.reg`.
9. **Energía** (medio/medio): apagar hibernación (`powercfg /h off`), `HiberbootEnabled=0`, plan de energía y "modern standby networking". Cambia comportamiento del portátil; debe ir como agresivo. Fuente: Sophia `Hibernation`, Win11Debloat `Disable_Modern_Standby_Networking`.
10. **Capacidades y características opcionales** (medio/alto). Nuevo tipo de `Setting` con DISM/`Get-WindowsCapability` (`App.StepsRecorder`, `MathRecognizer`, `WordPad`, `PowerShell.ISE`, `Print.Fax.Scan`; `MicrosoftWindowsPowerShellV2`, `WorkFolders-Client`, `Printing-XPS*`). Reversible, pero lento y con reinicio. Fuente: LeDragoX, Sophia `WindowsCapabilities`/`WindowsFeatures`.
11. **OneDrive y Edge de verdad** (bajo/alto): desinstalar en vez de solo bloquear, con confirmación explícita y aviso de qué apps dependen (Fotos, correo, PDF). Fuente: Win11Debloat `ForceRemoveEdge`, winutil `Remove-OneDrive`, Sophia `OneDrive`.
12. **Perfiles exportables** (medio/bajo): `preset.json` con ids elegidos, aplicar desde la interfaz o por CLI, para preparar un equipo igual que otro. Fuente: winutil `config/preset.json`, Win11Debloat `-Config`, privacy.sexy.
13. **Deshacer por ítem** (alto/bajo): ya guardamos el valor previo de cada `Setting`; falta el botón "restaurar este" que no obligue a volver al respaldo completo. Fuente: Win11Debloat `Regfiles/Undo/*.reg`, winutil `OriginalValue`, BloatyNosy.
14. **Detalle técnico por fila** (alto/bajo): ruta, valor actual, valor objetivo y valor por defecto documentado, con enlace a la fuente. Fuente: BloatyNosy "Show details", ShutUp10 columna "Acciones".
15. **Módulo de reparación** (alto/medio): SFC, `DISM /RestoreHealth`, `wsreset`, `powercfg -RestoreDefaultSchemes`, reset de HOSTS, re-registro de Appx. No es debloat, pero es lo que el usuario pide después de un debloat agresivo. Fuente: LeDragoX `Repair-WindowsSystem.ps1`, Sophia tareas de limpieza.

**Lo que no conviene copiar**, aunque casi todos lo hagan: desactivar Defender/SmartScreen, quitar mitigaciones de CPU o aislamiento del núcleo, apagar UAC, deshabilitar IPv6/Teredo, tocar HPET, borrar WinSxS en caliente y bloquear por HOSTS medio internet. Casi todos los proyectos lo meten en una categoría "avanzada" o "no recomendada"; nosotros ya tenemos el modo máximo para lo agresivo legítimo.
