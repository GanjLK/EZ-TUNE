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
        let names = catalog::SERVICES.iter().map(|s| s.name).chain([catalog::SYSMAIN.name]);
        Ok(Self {
            services: names
                .filter_map(|n| Some((n.to_string(), system::service_start(n)?)))
                .collect(),
            tasks: system::task_states()?,
            policies: catalog::POLICIES
                .iter()
                .map(|p| system::read_policy(p.hive, p.path, p.name))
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
    pub title: String,
    pub description: &'static str,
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
    let mut push = |group, label: String, title: &str, description: &'static str, risk, before: Setting, after: Setting| {
        let selected = risk == Risk::Safe && before != after;
        out.push(Change { group, label, title: title.into(), description, risk, before, after, selected });
    };

    let sysmain = (!snap.has_hdd).then_some(&catalog::SYSMAIN);
    for s in catalog::SERVICES.iter().chain(sysmain) {
        let Some(&current) = snap.services.get(s.name) else { continue };
        let target = if maximo && s.target == MANUAL && !catalog::KEEP_MANUAL.contains(&s.name) {
            DISABLED
        } else {
            s.target
        };
        // Solo se restringe: si ya está más deshabilitado que el objetivo, se deja como está.
        let target = target.max(current);
        let svc = |start| Setting::Service { name: s.name.into(), start };
        push(
            Group::Services,
            s.name.into(),
            s.title_for(target),
            s.description,
            s.risk,
            svc(current),
            svc(target),
        );
    }

    for t in catalog::TASKS {
        let Some(&enabled) = snap.tasks.get(t.path) else { continue };
        let task = |enabled| Setting::Task { path: t.path.into(), enabled };
        let label = t.path.rsplit('\\').next().unwrap_or(t.path).to_string();
        push(Group::Tasks, label, t.title, t.description, Risk::Safe, task(enabled), task(false));
    }

    let reg = |hive, path: &str, name: &str, value| Setting::Reg {
        hive,
        path: path.into(),
        name: name.into(),
        value,
    };
    for (p, &current) in catalog::POLICIES.iter().zip(&snap.policies) {
        let Some(current) = current else { continue };
        let label = format!(r"{}\{}\{}", p.hive.label(), p.path, p.name);
        push(
            Group::Privacy,
            label,
            p.title,
            p.description,
            Risk::Safe,
            reg(p.hive, p.path, p.name, current),
            reg(p.hive, p.path, p.name, Some(p.value)),
        );
    }
    let (key, value) = (catalog::SVCHOST_KEY, catalog::SVCHOST_VALUE);
    push(
        Group::Privacy,
        value.into(),
        catalog::SVCHOST_TITLE,
        catalog::SVCHOST_DESCRIPTION,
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
}
