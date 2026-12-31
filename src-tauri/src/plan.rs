use std::collections::HashMap;

use crate::catalog::{self, Condition, Risk, DISABLED, MANUAL};
use crate::system::{self, Hive, Setting};

/// Estado actual del equipo para todo lo que cubre el catálogo.
#[derive(Clone, Default)]
pub struct Snapshot {
    pub services: HashMap<String, u32>,
    pub tasks: HashMap<String, bool>,
    pub policies: Vec<Option<Option<u32>>>,
    pub str_policies: Vec<Option<Option<String>>>,
    pub svchost: Option<u32>,
    pub ram_kb: u32,
    pub win_build: u32,
    pub brave_installed: bool,
    pub laptop: bool,
    pub has_hdd: bool,
}

impl Snapshot {
    pub fn capture() -> Result<Self, String> {
        let names = catalog::SERVICES.iter().map(|s| s.name).chain([catalog::SYSMAIN.name]);
        let (laptop, has_hdd) = system::device();
        Ok(Self {
            services: names
                .filter_map(|n| Some((n.to_string(), system::service_start(n)?)))
                .collect(),
            tasks: system::task_states()?,
            policies: catalog::POLICIES
                .iter()
                .map(|p| system::read_policy(p.hive, p.path, p.name))
                .collect(),
            str_policies: catalog::STR_POLICIES
                .iter()
                .map(|p| system::read_policy_str(p.hive, p.path, p.name))
                .collect(),
            svchost: system::read_reg(Hive::Hklm, catalog::SVCHOST_KEY, catalog::SVCHOST_VALUE),
            ram_kb: system::installed_ram_kb(),
            win_build: system::windows_build(),
            brave_installed: system::brave_installed(),
            laptop,
            has_hdd,
        })
    }
}

fn matches_condition(cond: Condition, snap: &Snapshot) -> bool {
    match cond {
        Condition::Always => true,
        Condition::Win11 => snap.win_build >= 22_000,
        Condition::Win11_22H2 => snap.win_build >= 22_621,
        Condition::Win11_24H2 => snap.win_build >= 26_100,
        Condition::BraveInstalled => snap.brave_installed,
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Group {
    Services,
    Tasks,
    Privacy,
}

#[derive(Clone, Debug)]
pub struct Change {
    pub group: Group,
    pub label: String,
    pub title: String,
    pub description: String,
    pub risk: Risk,
    pub before: Setting,
    pub after: Setting,
    pub selected: bool,
}

impl Change {
    pub fn pending(&self) -> bool {
        self.before != self.after
    }
}

/// Lo que no existe en este equipo (servicio o tarea) no aparece en el plan.
pub fn build(snap: &Snapshot, maximo: bool) -> Vec<Change> {
    let mut out = Vec::new();
    let mut push = |group, label: String, title: &str, description: String, risk, before: Setting, after: Setting| {
        let selected = risk == Risk::Safe && before != after;
        out.push(Change { group, label, title: title.into(), description, risk, before, after, selected });
    };

    let sysmain = (!snap.has_hdd).then_some(&catalog::SYSMAIN);
    for s in catalog::SERVICES.iter().chain(sysmain) {
        let Some(&current) = snap.services.get(s.name) else { continue };
        let mut target = if maximo && s.target == MANUAL && !catalog::KEEP_MANUAL.contains(&s.name) {
            DISABLED
        } else {
            s.target
        };
        // En portátil, sensores, biometría o entrada táctil nunca bajan de Manual.
        let capped = snap.laptop
            && target > MANUAL
            && catalog::LAPTOP_KEEP.iter().any(|n| n.eq_ignore_ascii_case(s.name));
        if capped {
            target = MANUAL;
        }
        // Solo se restringe: si ya está más deshabilitado que el objetivo, se deja como está.
        let target = target.max(current);
        let description = if capped && target == MANUAL {
            format!("{} {}", s.description, catalog::LAPTOP_NOTE)
        } else {
            s.description.to_string()
        };
        let svc = |start| Setting::Service { name: s.name.into(), start };
        push(
            Group::Services,
            s.name.into(),
            s.title_for(target, snap.laptop),
            description,
            s.risk,
            svc(current),
            svc(target),
        );
    }

    for t in catalog::TASKS {
        let Some(&enabled) = snap.tasks.get(t.path) else { continue };
        let task = |enabled| Setting::Task { path: t.path.into(), enabled };
        let label = t.path.rsplit('\\').next().unwrap_or(t.path).to_string();
        push(Group::Tasks, label, t.title, t.description.into(), Risk::Safe, task(enabled), task(false));
    }

    let reg = |hive, path: &str, name: &str, value| Setting::Reg {
        hive,
        path: path.into(),
        name: name.into(),
        value,
    };
    for (p, &current) in catalog::POLICIES.iter().zip(&snap.policies) {
        if !matches_condition(p.condition, snap) {
            continue;
        }
        let Some(current) = current else { continue };
        let label = format!(r"{}\{}\{}", p.hive.label(), p.path, p.name);
        push(
            Group::Privacy,
            label,
            p.title,
            p.description.into(),
            p.risk,
            reg(p.hive, p.path, p.name, current),
            reg(p.hive, p.path, p.name, Some(p.value)),
        );
    }

    let reg_str = |hive, path: &str, name: &str, value: Option<String>| Setting::RegStr {
        hive,
        path: path.into(),
        name: name.into(),
        value,
    };
    for (p, current) in catalog::STR_POLICIES.iter().zip(&snap.str_policies) {
        if !matches_condition(p.condition, snap) {
            continue;
        }
        let Some(current) = current.clone() else { continue };
        let label = if p.name.is_empty() {
            format!(r"{}\{}", p.hive.label(), p.path)
        } else {
            format!(r"{}\{}\{}", p.hive.label(), p.path, p.name)
        };
        push(
            Group::Privacy,
            label,
            p.title,
            p.description.into(),
            p.risk,
            reg_str(p.hive, p.path, p.name, current),
            reg_str(p.hive, p.path, p.name, Some(p.value.into())),
        );
    }

    let (key, value) = (catalog::SVCHOST_KEY, catalog::SVCHOST_VALUE);
    let high_ram = snap.ram_kb > catalog::SVCHOST_MAX_RAM_KB;
    let svchost_risk = if high_ram { Risk::Aggressive } else { Risk::Safe };
    let svchost_desc = if high_ram {
        format!("{} {}", catalog::SVCHOST_DESCRIPTION, catalog::SVCHOST_HIGH_RAM_NOTE)
    } else {
        catalog::SVCHOST_DESCRIPTION.into()
    };
    push(
        Group::Privacy,
        value.into(),
        catalog::SVCHOST_TITLE,
        svchost_desc,
        svchost_risk,
        reg(Hive::Hklm, key, value, snap.svchost),
        reg(Hive::Hklm, key, value, Some(snap.ram_kb)),
    );
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snap(services: &[(&str, u32)], has_hdd: bool) -> Snapshot {
        Snapshot {
            services: services.iter().map(|(n, s)| (n.to_string(), *s)).collect(),
            policies: vec![Some(None); catalog::POLICIES.len()],
            str_policies: vec![Some(None); catalog::STR_POLICIES.len()],
            ram_kb: 16 * 1024 * 1024,
            win_build: 26_100,
            brave_installed: true,
            has_hdd,
            ..Default::default()
        }
    }

    fn laptop_snap(services: &[(&str, u32)], has_hdd: bool) -> Snapshot {
        Snapshot { laptop: true, ..snap(services, has_hdd) }
    }

    fn target(plan: &[Change], name: &str) -> Option<u32> {
        plan.iter().find(|c| c.label == name).map(|c| match c.after {
            Setting::Service { start, .. } => start,
            _ => unreachable!(),
        })
    }

    #[test]
    fn maximo_disables_manual_except_keep_list() {
        let s = snap(&[("WerSvc", 2), ("StorSvc", 2)], false);
        assert_eq!(target(&build(&s, false), "WerSvc"), Some(MANUAL));
        assert_eq!(target(&build(&s, true), "WerSvc"), Some(DISABLED));
        assert_eq!(target(&build(&s, true), "StorSvc"), Some(MANUAL));
    }

    #[test]
    fn sysmain_only_without_hdd() {
        let present = [("SysMain", 2)];
        assert_eq!(target(&build(&snap(&present, false), false), "SysMain"), Some(DISABLED));
        assert_eq!(target(&build(&snap(&present, true), false), "SysMain"), None);
    }

    #[test]
    fn aggressive_and_done_items_start_unselected() {
        let plan = build(&snap(&[("Spooler", 2), ("DiagTrack", 4), ("Fax", 2)], false), false);
        let sel = |n: &str| plan.iter().find(|c| c.label == n).unwrap().selected;
        assert!(!sel("Spooler"));
        assert!(!sel("DiagTrack"));
        assert!(sel("Fax"));
    }

    #[test]
    fn never_loosens_a_disabled_service() {
        let plan = build(&snap(&[("WerSvc", DISABLED)], false), false);
        assert!(!plan.iter().find(|c| c.label == "WerSvc").unwrap().pending());
    }

    #[test]
    fn missing_services_are_skipped() {
        assert_eq!(target(&build(&snap(&[], false), false), "Fax"), None);
    }

    #[test]
    fn laptop_services_never_go_below_manual() {
        let present = [("WbioSrvc", 2), ("WerSvc", 2)];
        assert_eq!(target(&build(&laptop_snap(&present, false), true), "WbioSrvc"), Some(MANUAL));
        assert_eq!(target(&build(&snap(&present, false), true), "WbioSrvc"), Some(DISABLED));
        // Un servicio fuera de LAPTOP_KEEP sí se deshabilita en modo máximo.
        assert_eq!(target(&build(&laptop_snap(&present, false), true), "WerSvc"), Some(DISABLED));
    }

    #[test]
    fn laptop_announces_a_disabled_service_goes_to_manual() {
        let s = laptop_snap(&[("lfsvc", 2)], false);
        let plan = build(&s, true);
        let change = plan.iter().find(|c| c.label == "lfsvc").unwrap();
        assert_eq!(target(&plan, "lfsvc"), Some(MANUAL));
        assert!(change.title.starts_with("Poner en manual"), "{}", change.title);
        assert!(change.description.contains(catalog::LAPTOP_NOTE));
        // En torre no se añade la nota.
        let tower = build(&snap(&[("lfsvc", 2)], false), false);
        assert_eq!(target(&tower, "lfsvc"), Some(DISABLED));
        assert!(!tower.iter().find(|c| c.label == "lfsvc").unwrap().description.contains(catalog::LAPTOP_NOTE));
    }

    #[test]
    fn laptop_never_revives_a_disabled_service() {
        let plan = build(&laptop_snap(&[("lfsvc", DISABLED)], false), true);
        assert!(!plan.iter().find(|c| c.label == "lfsvc").unwrap().pending());
    }

    #[test]
    fn bits_notifications_and_fonts_stay_manual_at_max() {
        let present = [("BITS", 2), ("WpnService", 2), ("FontCache", 2)];
        let plan = build(&snap(&present, false), true);
        for name in ["BITS", "WpnService", "FontCache"] {
            assert_eq!(target(&plan, name), Some(MANUAL));
        }
    }

    #[test]
    fn policy_with_other_type_is_skipped() {
        let p = &catalog::POLICIES[0];
        let label = format!(r"{}\{}\{}", p.hive.label(), p.path, p.name);
        let mut s = snap(&[], false);
        assert!(build(&s, false).iter().any(|c| c.label == label));
        s.policies[0] = None;
        assert!(!build(&s, false).iter().any(|c| c.label == label));
    }

    #[test]
    fn service_title_follows_the_real_target() {
        let title = |start: u32, maximo: bool| {
            build(&snap(&[("WerSvc", start)], false), maximo)
                .into_iter()
                .find(|c| c.label == "WerSvc")
                .map(|c| c.title)
                .unwrap()
        };
        assert!(title(2, false).starts_with("Poner en manual"));
        assert!(title(2, true).starts_with("Desactivar"));
        // Ya deshabilitado y objetivo manual: manda el estado real, no el del catálogo.
        assert!(title(DISABLED, false).starts_with("Desactivar"));
    }

    #[test]
    fn svchost_is_safe_only_at_or_below_12gb_ram() {
        let low = Snapshot { ram_kb: 8 * 1024 * 1024, ..snap(&[], false) };
        let high = Snapshot { ram_kb: 32 * 1024 * 1024, ..snap(&[], false) };
        let low_item = build(&low, false)
            .into_iter()
            .find(|c| c.label == catalog::SVCHOST_VALUE)
            .unwrap();
        let high_item = build(&high, false)
            .into_iter()
            .find(|c| c.label == catalog::SVCHOST_VALUE)
            .unwrap();
        assert_eq!(low_item.risk, Risk::Safe);
        assert!(low_item.selected);
        assert_eq!(high_item.risk, Risk::Aggressive);
        assert!(!high_item.selected);
        assert!(high_item.description.contains(catalog::SVCHOST_HIGH_RAM_NOTE));
    }

    #[test]
    fn win11_and_brave_conditions_filter_policies() {
        let win10 = Snapshot { win_build: 19_045, brave_installed: false, ..snap(&[], false) };
        let plan_win10 = build(&win10, false);
        assert!(!plan_win10.iter().any(|c| c.label.contains("AllowRecallEnablement")));
        assert!(!plan_win10.iter().any(|c| c.label.contains("DisableCocreator")));
        assert!(!plan_win10.iter().any(|c| c.label.contains("BraveRewardsDisabled")));
        assert!(!plan_win10.iter().any(|c| c.label.contains("86ca1aa0-34aa-4e8b-a509-50c905bae2a2")));

        let win11_24h2 = Snapshot { win_build: 26_100, brave_installed: true, ..snap(&[], false) };
        let plan_24h2 = build(&win11_24h2, false);
        assert!(plan_24h2.iter().any(|c| c.label.contains("AllowRecallEnablement")));
        assert!(plan_24h2.iter().any(|c| c.label.contains("DisableClickToDo")));
        assert!(plan_24h2.iter().any(|c| c.label.contains("BraveRewardsDisabled")));
        assert!(plan_24h2.iter().any(|c| c.label.contains("86ca1aa0-34aa-4e8b-a509-50c905bae2a2")));
    }
}
