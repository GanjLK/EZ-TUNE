use std::collections::HashMap;

use crate::catalog::{self, Risk, DISABLED, MANUAL};
use crate::system::{self, Hive, Setting};

/// Estado actual del equipo para todo lo que cubre el catálogo.
#[derive(Clone, Default)]
pub struct Snapshot {
    pub services: HashMap<String, u32>,
    pub tasks: HashMap<String, bool>,
    pub policies: Vec<Option<Option<u32>>>,
    pub svchost: Option<u32>,
    pub ram_kb: u32,
    pub has_hdd: bool,
}

impl Snapshot {
    pub fn capture() -> Result<Self, String> {
        let names = catalog::SERVICES.iter().map(|s| s.0).chain([catalog::SYSMAIN]);
        Ok(Self {
            services: names
                .filter_map(|n| Some((n.to_string(), system::service_start(n)?)))
                .collect(),
            tasks: system::task_states()?,
            policies: catalog::POLICIES
                .iter()
                .map(|(hive, path, name, _)| system::read_policy(*hive, path, name))
                .collect(),
            svchost: system::read_reg(Hive::Hklm, catalog::SVCHOST_KEY, catalog::SVCHOST_VALUE),
            ram_kb: system::installed_ram_kb(),
            has_hdd: system::has_hdd(),
        })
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
    pub risk: Risk,
    pub before: Setting,
    pub after: Setting,
    pub selected: bool,
    pub status: Option<Result<String, String>>,
}

impl Change {
    pub fn pending(&self) -> bool {
        self.before != self.after
    }
}

/// Lo que no existe en este equipo (servicio o tarea) no aparece en el plan.
pub fn build(snap: &Snapshot, maximo: bool) -> Vec<Change> {
    let mut out = Vec::new();
    let mut push = |group, label: String, risk, before: Setting, after: Setting| {
        let selected = risk == Risk::Safe && before != after;
        out.push(Change { group, label, risk, before, after, selected, status: None });
    };

    let sysmain = (!snap.has_hdd).then_some((catalog::SYSMAIN, DISABLED, Risk::Safe));
    for &(name, target, risk) in catalog::SERVICES.iter().chain(sysmain.iter()) {
        let Some(&current) = snap.services.get(name) else { continue };
        let target = if maximo && target == MANUAL && !catalog::KEEP_MANUAL.contains(&name) {
            DISABLED
        } else {
            target
        };
        // Solo se restringe: si ya está más deshabilitado que el objetivo, se deja como está.
        let target = target.max(current);
        let svc = |start| Setting::Service { name: name.into(), start };
        push(Group::Services, name.into(), risk, svc(current), svc(target));
    }

    for &path in catalog::TASKS {
        let Some(&enabled) = snap.tasks.get(path) else { continue };
        let task = |enabled| Setting::Task { path: path.into(), enabled };
        let label = path.rsplit('\\').next().unwrap_or(path).to_string();
        push(Group::Tasks, label, Risk::Safe, task(enabled), task(false));
    }

    let reg = |hive, path: &str, name: &str, value| Setting::Reg {
        hive,
        path: path.into(),
        name: name.into(),
        value,
    };
    for (&(hive, path, name, target), &current) in catalog::POLICIES.iter().zip(&snap.policies) {
        let Some(current) = current else { continue };
        let label = format!(r"{}\{path}\{name}", hive.label());
        push(Group::Privacy, label, Risk::Safe, reg(hive, path, name, current), reg(hive, path, name, Some(target)));
    }
    let (key, value) = (catalog::SVCHOST_KEY, catalog::SVCHOST_VALUE);
    push(
        Group::Privacy,
        value.into(),
        Risk::Safe,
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
            ram_kb: 16 * 1024 * 1024,
            has_hdd,
            ..Default::default()
        }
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
    fn policy_with_other_type_is_skipped() {
        let (hive, path, name, _) = catalog::POLICIES[0];
        let label = format!(r"{}\{path}\{name}", hive.label());
        let mut s = snap(&[], false);
        assert!(build(&s, false).iter().any(|c| c.label == label));
        s.policies[0] = None;
        assert!(!build(&s, false).iter().any(|c| c.label == label));
    }
}
