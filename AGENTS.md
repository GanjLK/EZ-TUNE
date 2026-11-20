# debloat-rs

App de escritorio para gestionar el debloat de Windows: servicios, tareas programadas, políticas de privacidad, apps Appx y respaldos. Corre elevada como administrador. Tauri 2: backend Rust en `src-tauri/`, interfaz React en `src/`.

## Backend (`src-tauri/src/`)

- `catalog.rs`: datos (servicios, tareas, claves). Sin lógica.
- `system.rs`: todo lo que toca Windows (registro, `sc.exe`, `schtasks`, PowerShell). Cualquier comando de PowerShell pasa por `system::powershell`.
- `plan.rs`: arma la lista de cambios a partir del estado actual. Tiene pruebas.
- `backup.rs`: respaldos JSON en `%LOCALAPPDATA%\debloat-rs\respaldos`.
- `appx.rs`: listar y quitar apps Appx (sin interfaz).
- `commands.rs`: los comandos Tauri del contrato de abajo. Solo adaptan tipos; la lógica vive en los módulos anteriores.
- `main.rs`: si no es admin, se relanza con UAC (`system::relaunch_as_admin`) antes de arrancar Tauri.

## Contrato de comandos (fijo)

Nombres en snake_case en Rust; en el frontend, `invoke("<nombre>", { ...args en camelCase })`. Los errores vuelven como `string` (rechazo de la promesa). Todos los comandos que tocan el sistema son `async` y corren el trabajo con `tauri::async_runtime::spawn_blocking`.

```ts
type Group = "services" | "tasks" | "privacy";
type Risk = "safe" | "aggressive";

interface Change {
  id: string;          // único y estable: `${group}:${label}`
  group: Group;
  label: string;       // nombre técnico (servicio, tarea o clave); se muestra pequeño
  title: string;       // acción en lenguaje claro, ej. "Desactivar la telemetría de Windows"
  description: string; // una línea: qué hace y qué se pierde, ej. "Deja de enviar datos de uso a Microsoft."
  risk: Risk;
  before: string;      // texto ya legible, ej. "Automático"
  after: string;
  pending: boolean;    // before != after
  selected: boolean;   // preselección sugerida (seguro y pendiente)
}

interface ItemResult { id: string; ok: boolean; message: string }

interface ApplyReport { results: ItemResult[]; log: string[] }

interface BackupInfo { path: string; name: string; count: number | null; error: string | null }

interface AppPackage { name: string; fullName: string; suggested: boolean }

interface DeviceInfo { laptop: boolean; hasHdd: boolean; summary: string } // summary: "Portátil con SSD", etc.

scan(maximo: boolean): Change[]
apply(ids: string[], maximo: boolean): ApplyReport   // vuelve a leer el estado, guarda respaldo (si falla, no aplica nada), crea punto de restauración y aplica solo esos ids
list_backups(): BackupInfo[]
restore(path: string): string[]                       // líneas de registro
open_backups_folder(): void
list_apps(): AppPackage[]
remove_apps(fullNames: string[]): ItemResult[]        // id = fullName
device_info(): DeviceInfo

// Evento emitido por `apply` durante el trabajo (app.emit, nombre "apply-progress"):
interface ApplyProgress {
  step: "backup" | "restorePoint" | "apply" | "done";
  done: number;    // en "apply": cambios terminados; en los demás pasos, 0
  total: number;   // en "apply": cambios a aplicar; en los demás pasos, 0
  label: string;   // título legible del cambio en curso, o "" fuera de "apply"
}
```

Los structs Rust usan `#[serde(rename_all = "camelCase")]`.

## Torres y portátiles

- Portátil = hay batería (`Win32_Battery`) o `Win32_SystemEnclosure.ChassisTypes` es de portátil (8, 9, 10, 14, 30, 31, 32). Si no se puede consultar, se asume portátil (lo más prudente).
- Nunca se tocan, en ningún equipo: Bluetooth, cámara, Wi-Fi, audio y energía. Hay una lista `PROTECTED` en `catalog.rs` y una prueba que falla si el catálogo incluye alguno.
- En portátil, los servicios de `LAPTOP_KEEP` (sensores, biometría/Windows Hello, entrada táctil, ubicación, `dam`, etc.) nunca bajan de Manual, ni siquiera en modo máximo; la descripción del cambio lo dice.

## Frontend (`src/`)

React + TypeScript + Vite + Tailwind CSS. Componentes accesibles con Radix UI, animaciones con framer-motion, iconos con lucide-react. Todas las llamadas a `invoke` viven en `src/api.ts`, tipadas con el contrato de arriba.

## Vista en vivo

`npx tauri dev` en una terminal de herdr llamada `dev`: los cambios en `src/` se ven al instante en la ventana; los de `src-tauri/` recompilan solos.

## Convenciones locales

- Rust: errores como `Result<_, String>`; nunca `unwrap()` sobre algo que venga del sistema.
- Textos de interfaz y comentarios en español.
- Respetar `prefers-reduced-motion` en las animaciones.

## Skills

`ponytail` + `antislop-code` siempre; `tauri-v2` para backend y configuración; `frontend-design`, `antislop-ui`, `animate` y `web-design-guidelines` para la interfaz; `diagnosing-bugs` para fallos.

## Compilar

Toolchain `stable-x86_64-pc-windows-msvc`. Backend: `cargo test` y `cargo clippy --tests` dentro de `src-tauri/`. App: `npm install`, `npm run build` y `npx tauri build --no-bundle` → `src-tauri/target/release/debloat.exe`.
