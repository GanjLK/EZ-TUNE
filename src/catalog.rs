use crate::system::Hive;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Risk {
    Safe,
    Aggressive,
}

pub const AUTO: u32 = 2;
pub const MANUAL: u32 = 3;
pub const DISABLED: u32 = 4;

use Risk::{Aggressive as A, Safe as S};

pub const SERVICES: &[(&str, u32, Risk)] = &[
    ("DiagTrack", DISABLED, S),
    ("WerSvc", MANUAL, S),
    ("PcaSvc", MANUAL, S),
    ("CDPSvc", MANUAL, S),
    ("CDPUserSvc", MANUAL, S),
    ("lfsvc", DISABLED, S),
    ("MapsBroker", MANUAL, S),
    ("SensrSvc", MANUAL, S),
    ("SensorDataService", MANUAL, S),
    ("Fax", DISABLED, S),
    ("WMPNetworkSvc", DISABLED, S),
    ("RetailDemo", MANUAL, S),
    ("wisvc", MANUAL, S),
    ("PhoneSvc", MANUAL, S),
    ("WalletService", MANUAL, S),
    ("SEMgrSvc", MANUAL, S),
    ("SmsRouter", MANUAL, S),
    ("WpcMonSvc", MANUAL, S),
    ("svsvc", MANUAL, S),
    ("MixedRealityOpenXRSvc", MANUAL, S),
    ("TapiSrv", MANUAL, S),
    ("CscService", DISABLED, S),
    ("WSAIFabricSvc", DISABLED, S),
    ("StorSvc", MANUAL, S),
    ("XblAuthManager", MANUAL, S),
    ("XblGameSave", MANUAL, S),
    ("XboxNetApiSvc", MANUAL, S),
    ("RasAuto", MANUAL, S),
    ("TrkWks", DISABLED, S),
    ("wercplsupport", DISABLED, S),
    ("UCPD", DISABLED, S),
    ("GpuEnergyDrv", DISABLED, S),
    ("Telemetry", DISABLED, S),
    ("dmwappushservice", DISABLED, S),
    ("AJRouter", DISABLED, S),
    ("ALG", DISABLED, S),
    ("RemoteAccess", DISABLED, S),
    ("MSiSCSI", DISABLED, S),
    ("SharedRealitySvc", DISABLED, S),
    ("spectrum", DISABLED, S),
    ("MessagingService", DISABLED, S),
    ("NcaSvc", DISABLED, S),
    ("PNRPsvc", DISABLED, S),
    ("PNRPAutoReg", DISABLED, S),
    ("lltdsvc", DISABLED, S),
    ("QWAVE", DISABLED, S),
    ("SNMPTRAP", DISABLED, S),
    ("TieringEngineService", DISABLED, S),
    ("UevAgentService", DISABLED, S),
    ("WarpJITService", DISABLED, S),
    ("WiaRpc", DISABLED, S),
    ("WFDSConMgrSvc", DISABLED, S),
    ("WPDBusEnum", DISABLED, S),
    ("workfolderssvc", DISABLED, S),
    ("SDRSVC", DISABLED, S),
    ("uhssvc", DISABLED, S),
    ("WinRM", DISABLED, S),
    ("RemoteRegistry", DISABLED, S),
    ("WebClient", DISABLED, S),
    ("SharedAccess", DISABLED, A),
    ("icssvc", MANUAL, A),
    ("RasMan", MANUAL, A),
    ("TermService", MANUAL, A),
    ("SessionEnv", MANUAL, A),
    ("UmRdpService", MANUAL, A),
    ("WbioSrvc", MANUAL, A),
    ("TabletInputService", DISABLED, A),
    ("SCardSvr", MANUAL, A),
    ("ScDeviceEnum", MANUAL, A),
    ("SCPolicySvc", MANUAL, A),
    ("Spooler", MANUAL, A),
    ("WSearch", MANUAL, A),
    ("OneSyncSvc", DISABLED, A),
    ("diagnosticshub.standardcollector.service", DISABLED, A),
    ("NetBT", DISABLED, A),
];

/// En modo máximo siguen en Manual: deshabilitarlos rompe la tienda, VPN, Continuidad o la búsqueda.
pub const KEEP_MANUAL: &[&str] = &["StorSvc", "RasMan", "CDPSvc", "CDPUserSvc", "WSearch"];

/// Prefetch ayuda en discos mecánicos; solo se deshabilita si no hay HDD.
pub const SYSMAIN: &str = "SysMain";

pub const TASKS: &[&str] = &[
    r"\Microsoft\Windows\Application Experience\Microsoft Compatibility Appraiser",
    r"\Microsoft\Windows\Application Experience\ProgramDataUpdater",
    r"\Microsoft\Windows\Application Experience\StartupAppTask",
    r"\Microsoft\Windows\Application Experience\PcaPatchDbTask",
    r"\Microsoft\Windows\Autochk\Proxy",
    r"\Microsoft\Windows\Customer Experience Improvement Program\Consolidator",
    r"\Microsoft\Windows\Customer Experience Improvement Program\UsbCeip",
    r"\Microsoft\Windows\Customer Experience Improvement Program\KernelCeipTask",
    r"\Microsoft\Windows\DiskDiagnostic\Microsoft-Windows-DiskDiagnosticDataCollector",
    r"\Microsoft\Windows\Feedback\Siuf\DmClient",
    r"\Microsoft\Windows\Feedback\Siuf\DmClientOnScenarioDownload",
    r"\Microsoft\Windows\Windows Error Reporting\QueueReporting",
    r"\Microsoft\Windows\Power Efficiency Diagnostics\AnalyzeSystem",
    r"\Microsoft\Windows\Shell\FamilySafetyMonitor",
    r"\Microsoft\Windows\Shell\FamilySafetyRefreshTask",
    r"\Microsoft\Windows\ApplicationData\DsSvcCleanup",
    r"\Microsoft\Windows\Device Information\Device",
    r"\Microsoft\Windows\Device Information\Device User",
    r"\Microsoft\Windows\RetailDemo\CleanupOfflineContent",
    r"\Microsoft\Windows\CloudExperienceHost\CreateObjectTask",
    r"\Microsoft\Windows\Windows Media Sharing\UpdateLibrary",
    r"\Microsoft\Windows\Maintenance\WinSAT",
];

/// HKCU apunta al usuario que eleva: si se eleva con otra cuenta admin, no toca el perfil real.
pub const POLICIES: &[(Hive, &str, &str, u32)] = &[
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\DataCollection", "AllowTelemetry", 0),
    (Hive::Hklm, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\DataCollection", "AllowTelemetry", 0),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\System", "PublishUserActivities", 0),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\System", "UploadUserActivities", 0),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\System", "EnableActivityFeed", 0),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\LocationAndSensors", "DisableLocation", 1),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\CloudContent", "DisableWindowsConsumerFeatures", 1),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\OneDrive", "DisableFileSyncNGSC", 1),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization", "DODownloadMode", 0),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Dsh", "AllowNewsAndInterests", 0),
    (Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\WindowsAI", "DisableAIDataAnalysis", 1),
    (Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\AdvertisingInfo", "Enabled", 0),
    (Hive::Hkcu, r"Software\Microsoft\Siuf\Rules", "NumberOfSIUFInPeriod", 0),
    (Hive::Hkcu, r"Software\Policies\Microsoft\Windows\Explorer", "DisableSearchBoxSuggestions", 1),
    (Hive::Hkcu, r"Software\Policies\Microsoft\Windows\WindowsCopilot", "TurnOffWindowsCopilot", 1),
    (Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced", "Start_IrisRecommendations", 0),
];

/// Igualarlo a la RAM instalada agrupa los servicios en menos procesos svchost.exe.
pub const SVCHOST_KEY: &str = r"SYSTEM\CurrentControlSet\Control";
pub const SVCHOST_VALUE: &str = "SvcHostSplitThresholdInKB";
