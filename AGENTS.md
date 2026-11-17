# debloat-rs

App de escritorio (Rust + egui) para gestionar el debloat de Windows: servicios, tareas programadas, políticas de privacidad, apps Appx y respaldos. Corre elevada como administrador.

## Módulos

- `catalog.rs`: datos (servicios, tareas, claves). Sin lógica.
- `system.rs`: todo lo que toca Windows (registro, `sc.exe`, `schtasks`, PowerShell). Usa `system::powershell` para cualquier comando de PowerShell; ya oculta la consola y fuerza UTF-8.
- `plan.rs`: arma la lista de cambios a partir del estado actual. Tiene pruebas.
- `backup.rs`: respaldos JSON en `%LOCALAPPDATA%\debloat-rs\respaldos`.
- `app.rs`: interfaz. El trabajo lento va en un hilo y vuelve por un `mpsc::Receiver` que se revisa en cada frame.
- `appx.rs`: pestaña de apps preinstaladas.

## Reglas de código

Basadas en las skills `ponytail` y `antislop-code`.

- El cambio más pequeño que resuelve la tarea completa. Nada de opciones, capas, traits o config que nadie pidió.
- No agregues dependencias. Lo que haya en std, `serde_json`, `eframe` o `system.rs` alcanza.
- Sigue la forma del código existente: mismos nombres en español para la interfaz, `Result<_, String>` para errores, hilos con `mpsc` como en `app.rs`.
- Nunca `unwrap()` sobre algo que venga del sistema. Los errores se muestran al usuario.
- Lógica no trivial (un parser, un filtro) deja una prueba pequeña en `#[cfg(test)]`.
- Comentarios: solo el porqué que el código no muestra, en una línea, en español. Nada de banners, `// Paso 1`, comentarios que repiten la línea siguiente, emojis ni TODOs vagos.
- Textos de la interfaz en español, cortos y en tono normal.
- No toques archivos fuera de lo que pide la tarea.

## Compilar

Toolchain `stable-x86_64-pc-windows-gnu`. `cargo build` y `cargo test` desde la raíz.
