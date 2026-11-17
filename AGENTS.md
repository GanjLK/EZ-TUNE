# debloat-rs

App de escritorio (Rust + egui) para gestionar el debloat de Windows: servicios, tareas programadas, políticas de privacidad, apps Appx y respaldos. Corre elevada como administrador.

## Módulos

- `catalog.rs`: datos (servicios, tareas, claves). Sin lógica.
- `system.rs`: todo lo que toca Windows (registro, `sc.exe`, `schtasks`, PowerShell). Usa `system::powershell` para cualquier comando de PowerShell; ya oculta la consola y fuerza UTF-8.
- `plan.rs`: arma la lista de cambios a partir del estado actual. Tiene pruebas.
- `backup.rs`: respaldos JSON en `%LOCALAPPDATA%\debloat-rs\respaldos`.
- `app.rs`: interfaz. El trabajo lento va en un hilo y vuelve por un `mpsc::Receiver` que se revisa en cada frame.
- `appx.rs`: pestaña de apps preinstaladas.

## Convenciones locales

- Errores como `Result<_, String>` y se muestran en la interfaz; nunca `unwrap()` sobre algo del sistema.
- Trabajo lento en un hilo con `mpsc`, como `App::spawn` en `app.rs`.
- Todo comando externo pasa por `system.rs` (`powershell` o las funciones que ya existen ahí).
- Textos de interfaz y comentarios en español.

## Skills

`ponytail` + `antislop-code` siempre; `antislop-ui` en cambios de interfaz; `diagnosing-bugs` para fallos.

## Compilar

Toolchain `stable-x86_64-pc-windows-gnu`. Verificar con `cargo check --tests` y `cargo clippy --tests`. `cargo build` todavía falla al enlazar porque falta `as.exe` en el toolchain GNU.
