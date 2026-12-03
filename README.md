<p align="center">
  <img src="docs/img/banner.svg" width="100%" alt="EZ-Tune: optimización de Windows en Rust y Tauri 2 con vista previa, respaldos, eliminación de Edge e instalación de Ungoogled Chromium">
</p>

**Aplicación de escritorio para limpiar y ajustar Windows 10/11 sin scripts opacos.** `EZ-Tune` lee el estado real del equipo, muestra el valor actual y el propuesto de cada ajuste y aplica solo lo que selecciones tras guardar un respaldo completo.

Está construida en **Rust + Tauri 2** y **React + TypeScript**, corre elevada como administrador en español y se encuentra en desarrollo activo.

---

## Qué incluye

| Módulo | Qué hace | Cobertura verificada en el código |
|---|---|---|
| **Servicios** | Cambia el arranque a `Manual` o `Deshabilitado` según riesgo y tipo de equipo. | 94 servicios + `SysMain` (solo si no hay HDD) |
| **Tareas programadas** | Deshabilita tareas de telemetría, diagnóstico y mantenimiento en segundo plano. | 22 tareas en `\Microsoft\Windows\*` |
| **Privacidad** | Escribe políticas `HKLM`/`HKCU` de telemetría, actividad, Copilot y anuncios. | 16 políticas + `SvcHostSplitThresholdInKB` según RAM |
| **Apps Appx** | Lista paquetes removibles de Microsoft Store de tu cuenta y permite quitarlos. | 28 prefijos sugeridos por defecto |
| **Microsoft Edge** | Desinstala el navegador, desactiva sus servicios/tareas y bloquea su reinstalación en Windows Update. | Conserva WebView2 intacto |
| **Ungoogled Chromium** | Descarga, instala o actualiza el navegador sin servicios de Google ni telemetría. | Vía `winget` (`eloston.ungoogled-chromium`) o GitHub Releases oficial |
| **Rendimiento** | Monitor en vivo de CPU, memoria RAM, espacio en disco y servicios activos con filtro de optimizables. | Lectura nativa Win32 (`windows-sys`) sin PowerShell cada 2 s |

### Interfaz y experiencia de escritorio

- **Ventana sin marco con barra integrada**: arrastre nativo, doble clic para maximizar y controles de Windows 11.
- **Paleta de comandos (`Ctrl+K`)**: busca secciones, acciones o cualquiera de los cambios escaneados y altérnalos sin soltar el teclado.
- **Progreso real**: indicador en la app conectado al backend (`apply-progress`) y progreso sincronizado en el icono de la barra de tareas de Windows.
- **Temas y animaciones independientes**: modo oscuro, claro o del sistema, navegación por teclado y control propio de **Animaciones** (en la barra lateral y en `Ctrl+K`) independiente de la configuración de Windows.

---

## Cómo funciona

<p align="center">
  <img src="docs/img/flujo.svg" width="100%" alt="Flujo en cinco pasos: escanear, elegir, respaldar en JSON con punto de restauración, aplicar con progreso y restaurar desde Respaldos.">
</p>

1. **Escanear no modifica el sistema**: consulta servicios, tareas, registro, tipo de equipo y discos para mostrar únicamente lo que existe en tu Windows.
2. **Respaldo obligatorio**: antes de aplicar cambios o quitar Edge, guarda un archivo JSON en `%LOCALAPPDATA%\EZ-Tune\respaldos`. Si el respaldo falla, no aplica nada.
3. **Punto de restauración**: intenta crear un punto con `Checkpoint-Computer` (con límite de tiempo de 60 s para no quedar colgado si Protección del sistema está desactivada o limitada a 24 h).

---

## Red de seguridad y límites

### Torre vs. portátil y hardware protegido

- **Nunca se tocan** en ningún equipo: Bluetooth, cámara, Wi-Fi, audio y energía (lista `PROTECTED` verificada por pruebas unitarias en [`catalog.rs`](src-tauri/src/catalog.rs)).
- **Portátiles**: si hay batería o chasis de portátil, los servicios de sensores, biometría (Windows Hello), entrada táctil, ubicación y moderador de actividad (`LAPTOP_KEEP`) nunca bajan de `Manual`, ni siquiera en **Modo máximo**. Si la consulta WMI falla, la app asume portátil y HDD.
- **Modo máximo**: convierte los objetivos `Manual` en `Deshabilitado`, manteniendo en `Manual` servicios críticos de Tienda, VPN, búsqueda, transferencias en segundo plano, notificaciones y fuentes (`KEEP_MANUAL`).
- **Nunca afloja un servicio**: si ya deshabilitaste un servicio por tu cuenta, la app no lo vuelve a activar.

### Lo que no hace

- No borra componentes del sistema ni carpetas `WinSxS`.
- No desactiva Windows Defender, SmartScreen ni Windows Update.
- No crea ISOs modificadas ni toca firewall o adaptadores de red.
- No desinstala **Microsoft Edge WebView2** (necesario para Tauri y aplicaciones de Windows).

### Cómo deshacer

- **Servicios, tareas y políticas**: desde la pestaña **Respaldos** puedes restaurar cualquier copia JSON guardada y reiniciar el equipo.
- **Apps Appx y Microsoft Edge**: no se restauran desde el JSON. Las apps de Store pueden reinstalarse desde Microsoft Store; la desinstalación del navegador Edge no es reversible desde Respaldos (el respaldo previo sí guarda los servicios de actualización y claves de bloqueo).

---

## Comparación con otras herramientas

`EZ-Tune` prioriza cambios acotados y legibles sobre un Windows ya instalado, frente a playbooks destructivos o scripts de terminal:

| Herramienta | Enfoque | Cuándo conviene |
|---|---|---|
| [Win11Debloat](https://github.com/Raphire/Win11Debloat) | Scripts PowerShell + ficheros `.reg` | Quieres automatizar desde consola con un catálogo amplio. |
| [WinUtil](https://github.com/ChrisTitusTech/winutil) | GUI WPF sobre PowerShell | Buscas utilidades todo en uno e instalador general de software. |
| [AtlasOS](https://github.com/Atlas-OS/Atlas) / [ReviOS](https://github.com/meetrevision/playbook) | Playbooks AME | Vas a reinstalar Windows desde cero y aceptas cambios profundos. |
| [Sophia Script](https://github.com/farag2/Sophia-Script-for-Windows) | Módulo PowerShell con políticas ADMX | Administras equipos por script y necesitas granularidad máxima. |
| [O&O ShutUp10++](https://www.oo-software.com/en/shutup10) | Freeware cerrado por políticas | Solo quieres ajustar privacidad sin tocar servicios ni apps. |
| [privacy.sexy](https://privacy.sexy) | Generador web de scripts `.bat`/`.ps1` | Quieres generar y auditar un script puntual antes de correrlo. |

Notas de análisis en [`docs/investigacion/`](docs/investigacion/scripts.md).

---

## Compilar y ejecutar desde el código

### Requisitos en Windows

- **Windows 10 u 11** con **Microsoft Edge WebView2** (incluido en Windows 11 y Windows 10 actualizado).
- **Rust** toolchain `stable-x86_64-pc-windows-msvc` y **Visual Studio Build Tools** (carga de trabajo C++ / `link.exe`).
- **Node.js** y `npm`.

### Comandos

```powershell
git clone https://github.com/GanjLK/debloat-rs.git
cd debloat-rs
npm install
```

- **Desarrollo en vivo** (recarga automática en `src/` y recompilación en `src-tauri/`):

```powershell
npx tauri dev
```

- **Compilar ejecutable release** (deja el binario en `src-tauri\target\release\ez-tune.exe`):

```powershell
npx tauri build --no-bundle
```

- **Pruebas y linter del backend**:

```powershell
cd src-tauri
cargo test
cargo clippy --tests
```

> Para probar únicamente la interfaz en el navegador sin ejecutar cambios sobre Windows, `npm run dev` activa automáticamente el modo demo (`src/lib/demo.ts`).

---

## Estructura del repositorio

```text
debloat-rs/
├── src/                         Frontend React + TypeScript + Tailwind v4
│   ├── api.ts                   Contrato tipado con comandos y eventos Tauri
│   ├── App.tsx                  Estado global, atajo Ctrl+K y flujo de operaciones
│   ├── components/
│   │   ├── Titlebar.tsx         Barra superior integrada sin marco
│   │   ├── CommandPalette.tsx   Paleta de comandos y búsqueda global (Ctrl+K)
│   │   ├── ChangesView.tsx      Servicios, tareas programadas y privacidad
│   │   ├── AppsView.tsx         Apps Appx, Microsoft Edge y Ungoogled Chromium
│   │   ├── MonitorView.tsx      Rendimiento en vivo (CPU, RAM, discos y servicios)
│   │   ├── BackupsView.tsx      Lista y restauración de respaldos JSON
│   │   └── ProgressOverlay.tsx  Progreso en tiempo real y barra de tareas
│   └── lib/demo.ts              Simulación en navegador fuera de Tauri
├── src-tauri/
│   ├── src/catalog.rs           Catálogo estático y pruebas de protección
│   ├── src/plan.rs              Construcción del plan desde el estado real
│   ├── src/system.rs            Registro, sc.exe, schtasks, WMI y PowerShell
│   ├── src/backup.rs            Respaldos JSON en %LOCALAPPDATA%
│   ├── src/appx.rs              Listado y eliminación de paquetes Appx
│   ├── src/edge.rs              Desinstalación de Edge y bloqueo en Update
│   ├── src/chromium.rs          Instalación/actualización de Ungoogled Chromium
│   ├── src/monitor.rs           Telemetría Win32 (CPU, RAM, discos, servicios)
│   └── src/commands.rs          Comandos Tauri expuestos al frontend
├── docs/investigacion/          Notas comparativas de scripts y playbooks
└── docs/img/                    Gráficos SVG del README
```

---

## Aviso

`EZ-Tune` modifica servicios, tareas programadas, claves del registro y paquetes de aplicaciones con privilegios de administrador. Aunque guarda un respaldo automático e intenta crear un punto de restauración antes de modificar el sistema, revisa cada cambio antes de aplicarlo y úsalo bajo tu propia responsabilidad.
