use eframe::egui::{self, Color32};

// Paleta sobria para herramienta de sistema: fondo oscuro y un solo acento azul.
pub const BG: Color32 = Color32::from_rgb(20, 22, 25);
pub const SURFACE: Color32 = Color32::from_rgb(28, 31, 35);
pub const RAISED: Color32 = Color32::from_rgb(38, 42, 48);
pub const STROKE: Color32 = Color32::from_rgb(52, 58, 66);
pub const TEXT: Color32 = Color32::from_rgb(229, 232, 235);
pub const TEXT_DIM: Color32 = Color32::from_rgb(146, 152, 160);
pub const ACCENT: Color32 = Color32::from_rgb(76, 140, 200);
pub const ACCENT_SOFT: Color32 = Color32::from_rgb(40, 66, 95);
pub const OK: Color32 = Color32::from_rgb(96, 178, 108);
pub const ERROR: Color32 = Color32::from_rgb(224, 88, 88);
pub const WARNING: Color32 = Color32::from_rgb(222, 156, 70);
pub const SAFE_BG: Color32 = Color32::from_rgb(33, 56, 42);
pub const WARN_BG: Color32 = Color32::from_rgb(63, 47, 28);

/// Aplica el tema una vez al arrancar.
pub fn apply(ctx: &egui::Context) {
    let mut v = egui::Visuals::dark();
    v.override_text_color = Some(TEXT);
    v.weak_text_color = Some(TEXT_DIM);
    v.panel_fill = BG;
    v.window_fill = RAISED;
    v.faint_bg_color = SURFACE;
    v.extreme_bg_color = Color32::from_rgb(16, 18, 21);
    v.hyperlink_color = ACCENT;
    v.selection.bg_fill = ACCENT_SOFT;
    v.window_corner_radius = egui::CornerRadius::same(8);
    v.window_stroke = egui::Stroke::new(1.0, STROKE);

    let radius = egui::CornerRadius::same(6);
    for w in [
        &mut v.widgets.noninteractive,
        &mut v.widgets.inactive,
        &mut v.widgets.hovered,
        &mut v.widgets.active,
        &mut v.widgets.open,
    ] {
        w.corner_radius = radius;
        w.bg_stroke = egui::Stroke::new(1.0, STROKE);
    }
    v.widgets.noninteractive.bg_fill = RAISED;
    v.widgets.inactive.weak_bg_fill = RAISED;
    v.widgets.hovered.weak_bg_fill = Color32::from_rgb(46, 51, 58);
    v.widgets.active.weak_bg_fill = ACCENT_SOFT;
    v.widgets.hovered.bg_stroke = egui::Stroke::new(1.0, ACCENT);
    v.widgets.active.bg_stroke = egui::Stroke::new(1.0, ACCENT);
    v.widgets.inactive.fg_stroke = egui::Stroke::new(1.0, TEXT);
    ctx.set_visuals(v);

    ctx.all_styles_mut(|s| {
        use egui::{FontFamily, FontId, TextStyle};
        s.spacing.item_spacing = egui::vec2(8.0, 8.0);
        s.spacing.button_padding = egui::vec2(14.0, 6.0);
        s.text_styles.insert(TextStyle::Heading, FontId::new(20.0, FontFamily::Proportional));
        s.text_styles.insert(TextStyle::Body, FontId::new(14.0, FontFamily::Proportional));
        s.text_styles.insert(TextStyle::Button, FontId::new(14.0, FontFamily::Proportional));
        s.text_styles.insert(TextStyle::Small, FontId::new(11.0, FontFamily::Proportional));
        s.text_styles.insert(TextStyle::Monospace, FontId::new(13.0, FontFamily::Monospace));
    });
}

/// Etiqueta tipo pastilla con fondo suave.
pub fn badge(ui: &mut egui::Ui, text: &str, fg: Color32, bg: Color32) {
    egui::Frame::new()
        .fill(bg)
        .corner_radius(egui::CornerRadius::same(9))
        .inner_margin(egui::Margin::symmetric(8, 2))
        .show(ui, |ui| {
            ui.label(egui::RichText::new(text).small().color(fg));
        });
}

/// Título, descripción y resumen de una pestaña.
pub fn header(ui: &mut egui::Ui, title: &str, description: &str, summary: &str) {
    ui.add_space(2.0);
    ui.label(egui::RichText::new(title).heading().strong());
    ui.label(egui::RichText::new(description).color(TEXT_DIM));
    ui.label(egui::RichText::new(summary).small().color(ACCENT));
    ui.add_space(4.0);
    ui.separator();
    ui.add_space(6.0);
}
