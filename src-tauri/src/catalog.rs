use crate::system::Hive;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Risk {
    Safe,
    Aggressive,
}

pub const MANUAL: u32 = 3;
pub const DISABLED: u32 = 4;

use Risk::{Aggressive as A, Safe as S};

pub struct Service {
    pub name: &'static str,
    pub target: u32,
    pub risk: Risk,
    pub title: &'static str,
    /// Título alternativo cuando el objetivo real es Deshabilitado (modo máximo).
    pub title_max: Option<&'static str>,
    /// Título cuando en portátil se queda en Manual en vez de Deshabilitado.
    pub title_laptop: Option<&'static str>,
    pub description: &'static str,
}

impl Service {
    pub fn title_for(&self, after: u32, laptop: bool) -> &'static str {
        match (self.title_laptop, self.title_max) {
            (Some(title), _) if laptop && after == MANUAL => title,
            (_, Some(title)) if after == DISABLED => title,
            _ => self.title,
        }
    }
}

const fn svc(
    name: &'static str,
    target: u32,
    risk: Risk,
    title: &'static str,
    title_max: Option<&'static str>,
    description: &'static str,
) -> Service {
    Service { name, target, risk, title, title_max, title_laptop: None, description }
}

const fn svc_laptop(
    name: &'static str,
    target: u32,
    risk: Risk,
    title: &'static str,
    title_laptop: &'static str,
    description: &'static str,
) -> Service {
    Service { name, target, risk, title, title_max: None, title_laptop: Some(title_laptop), description }
}

pub const SERVICES: &[Service] = &[
    svc("DiagTrack", DISABLED, S, "Desactivar la telemetría de Windows", None, "Deja de enviar datos de uso y diagnóstico a Microsoft."),
    svc("WerSvc", MANUAL, S, "Poner en manual los informes de errores de Windows", Some("Desactivar los informes de errores de Windows"), "Envía a Microsoft los fallos de las aplicaciones. En manual solo arranca cuando ocurre uno."),
    svc("PcaSvc", MANUAL, S, "Poner en manual el Asistente de compatibilidad de programas", Some("Desactivar el Asistente de compatibilidad de programas"), "Solo se inicia cuando hace falta. Deja de avisar y de aplicar arreglos a programas antiguos."),
    svc("CDPSvc", MANUAL, S, "Poner en manual la plataforma de dispositivos conectados", None, "Solo se inicia cuando hace falta. Compartir cerca y las conexiones entre dispositivos pueden fallar."),
    svc("CDPUserSvc", MANUAL, S, "Poner en manual la plataforma de dispositivos conectados del usuario", None, "Solo se inicia cuando hace falta. Afecta a Compartir cerca y a la continuidad entre dispositivos."),
    svc_laptop("lfsvc", DISABLED, S, "Desactivar la ubicación de Windows", "Poner en manual la ubicación de Windows", "Las aplicaciones dejan de poder obtener tu posición."),
    svc("MapsBroker", MANUAL, S, "Poner en manual el administrador de mapas", Some("Desactivar el administrador de mapas descargados"), "Solo se inicia al abrir la app Mapas. Los mapas sin conexión dejan de actualizarse."),
    svc("SensrSvc", MANUAL, S, "Poner en manual el servicio de sensores", Some("Desactivar el servicio de sensores"), "Solo se inicia cuando hace falta. La rotación automática y el brillo por luz ambiental pueden fallar."),
    svc("SensorDataService", MANUAL, S, "Poner en manual el servicio de datos de sensores", Some("Desactivar el servicio de datos de sensores"), "Solo se inicia cuando hace falta. Las apps que leen los sensores del equipo pueden fallar."),
    svc("Fax", DISABLED, S, "Desactivar el servicio de fax", None, "Ya no podrás enviar ni recibir faxes."),
    svc("WMPNetworkSvc", DISABLED, S, "Desactivar el uso compartido multimedia de Media Player", None, "Otros equipos de la red dejan de ver y reproducir tu música y tus vídeos."),
    svc("RetailDemo", MANUAL, S, "Poner en manual el servicio de demostración de tienda", Some("Desactivar el servicio de demostración de tienda"), "Solo se usa en equipos de exposición. En un equipo normal no pierdes nada."),
    svc("wisvc", MANUAL, S, "Poner en manual el servicio del Programa Windows Insider", Some("Desactivar el servicio del Programa Windows Insider"), "Solo se inicia si usas el programa Insider. No podrás cambiar de canal sin volver a activarlo."),
    svc("PhoneSvc", MANUAL, S, "Poner en manual el servicio de teléfono", Some("Desactivar el servicio de teléfono"), "Solo se inicia cuando hace falta. La integración de llamadas con el móvil puede dejar de funcionar."),
    svc("WalletService", MANUAL, S, "Poner en manual el servicio de cartera", Some("Desactivar el servicio de cartera"), "Solo se inicia cuando hace falta. La app Cartera y los pagos guardados dejan de estar disponibles."),
    svc("SEMgrSvc", MANUAL, S, "Poner en manual el servicio de pagos y NFC", Some("Desactivar el servicio de pagos y NFC"), "Solo se inicia cuando hace falta. Los pagos con el móvil por NFC dejan de funcionar."),
    svc("SmsRouter", MANUAL, S, "Poner en manual el enrutador de SMS", Some("Desactivar el enrutador de SMS"), "Solo se inicia cuando hace falta. Los equipos con módem móvil dejan de enviar y recibir SMS."),
    svc("WpcMonSvc", MANUAL, S, "Poner en manual el control parental", Some("Desactivar el control parental"), "Solo se inicia cuando hace falta. Los límites de tiempo y de uso dejan de aplicarse."),
    svc("svsvc", MANUAL, S, "Poner en manual el verificador de sectores dañados", Some("Desactivar el verificador de sectores dañados"), "Solo se inicia cuando hace falta. Windows revisa menos los sectores defectuosos del disco."),
    svc("MixedRealityOpenXRSvc", MANUAL, S, "Poner en manual el servicio de realidad mixta", Some("Desactivar el servicio de realidad mixta"), "Solo se inicia si usas un casco de realidad mixta. Esas aplicaciones dejan de funcionar."),
    svc("TapiSrv", MANUAL, S, "Poner en manual el servicio de telefonía", Some("Desactivar el servicio de telefonía"), "Solo se inicia cuando hace falta. Las apps que usan el módem o la telefonía dejan de funcionar."),
    svc("CscService", DISABLED, S, "Desactivar los archivos sin conexión", None, "Las carpetas de red dejan de guardarse para usarlas sin conexión."),
    svc("WSAIFabricSvc", DISABLED, S, "Desactivar el servicio de IA de Windows", None, "Se apagan las funciones de IA locales, como Recall o la búsqueda semántica."),
    svc("StorSvc", MANUAL, S, "Poner en manual el servicio de almacenamiento", None, "Solo se inicia cuando hace falta. La Tienda y la gestión de discos de Configuración lo usan."),
    svc("XblAuthManager", MANUAL, S, "Poner en manual la autenticación de Xbox Live", Some("Desactivar la autenticación de Xbox Live"), "Solo se inicia cuando hace falta. Las apps y juegos con cuenta de Xbox no podrán iniciar sesión."),
    svc("XblGameSave", MANUAL, S, "Poner en manual el guardado en la nube de Xbox", Some("Desactivar el guardado en la nube de Xbox"), "Solo se inicia cuando hace falta. Las partidas dejan de sincronizarse entre equipos."),
    svc("XboxNetApiSvc", MANUAL, S, "Poner en manual la red de Xbox Live", Some("Desactivar la red de Xbox Live"), "Solo se inicia cuando hace falta. El multijugador y las funciones en línea de Xbox dejan de funcionar."),
    svc("RasAuto", MANUAL, S, "Poner en manual la conexión automática de acceso remoto", Some("Desactivar la conexión automática de acceso remoto"), "Solo se inicia cuando hace falta. Windows deja de abrir solo las conexiones telefónicas y VPN."),
    svc("TrkWks", DISABLED, S, "Desactivar el seguimiento de vínculos distribuidos", None, "Los accesos directos a archivos movidos en la red dejan de actualizarse solos."),
    svc("wercplsupport", DISABLED, S, "Desactivar los informes de problemas del Panel de control", None, "El visor de informes de errores del Panel de control deja de funcionar."),
    svc("UCPD", DISABLED, S, "Desactivar la protección de la elección del usuario", None, "Windows deja de impedir que otros programas cambien tus apps predeterminadas."),
    svc("GpuEnergyDrv", DISABLED, S, "Desactivar el control de energía de la tarjeta gráfica", None, "Windows deja de ajustar el consumo de la GPU según la carga."),
    svc("Telemetry", DISABLED, S, "Desactivar el servicio de telemetría del sistema", None, "Deja de recopilar datos de uso del sistema para Microsoft."),
    svc("dmwappushservice", DISABLED, S, "Desactivar los mensajes push de administración", None, "El equipo deja de recibir avisos de gestión móvil de la empresa."),
    svc("AJRouter", DISABLED, S, "Desactivar el enrutador AllJoyn", None, "Las apps de dispositivos del hogar (AllJoyn) dejan de comunicarse en la red local."),
    svc("ALG", DISABLED, S, "Desactivar la puerta de enlace de nivel de aplicación", None, "Los programas que redirigen puertos con NAT (juegos, VoIP) pueden dejar de recibir conexiones."),
    svc("RemoteAccess", DISABLED, S, "Desactivar el enrutamiento y acceso remoto", None, "El equipo deja de actuar como servidor VPN o enrutador para la red."),
    svc("MSiSCSI", DISABLED, S, "Desactivar el iniciador iSCSI", None, "Los discos y volúmenes iSCSI dejan de conectarse."),
    svc("SharedRealitySvc", DISABLED, S, "Desactivar el servicio de datos espaciales", None, "Las apps de realidad mixta pierden el mapa del entorno que las rodea."),
    svc("spectrum", DISABLED, S, "Desactivar el servicio de percepción de Windows", None, "Las apps dejan de usar la cámara para efectos como desenfocar el fondo."),
    svc("MessagingService", DISABLED, S, "Desactivar el servicio de mensajería", None, "Las apps de mensajes de Windows dejan de enviar y recibir textos."),
    svc("NcaSvc", DISABLED, S, "Desactivar el asistente de conectividad de red", None, "Windows deja de diagnosticar los problemas de conexión de las apps."),
    svc("PNRPsvc", DISABLED, S, "Desactivar el protocolo de nombres entre pares", None, "Las apps que se encuentran por P2P en la red dejan de funcionar."),
    svc("PNRPAutoReg", DISABLED, S, "Desactivar la publicación del nombre por PNRP", None, "El equipo deja de anunciar su nombre por PNRP en la red."),
    svc("lltdsvc", DISABLED, S, "Desactivar el mapa de topología de red", None, "El equipo deja de aparecer en el mapa de red del Explorador."),
    svc("QWAVE", DISABLED, S, "Desactivar la calidad de audio y vídeo en red", None, "El streaming de audio y vídeo por red puede sufrir más cortes."),
    svc("SNMPTRAP", DISABLED, S, "Desactivar las notificaciones SNMP", None, "El equipo deja de enviar avisos a los sistemas de monitorización SNMP."),
    svc("TieringEngineService", DISABLED, S, "Desactivar la gestión de niveles de almacenamiento", None, "Los volúmenes que combinan SSD y HDD dejan de mover datos entre niveles."),
    svc("UevAgentService", DISABLED, S, "Desactivar la virtualización de la experiencia de usuario", None, "Las empresas dejan de sincronizar ajustes de usuario entre equipos (UE-V)."),
    svc("WarpJITService", DISABLED, S, "Desactivar la compilación JIT de WARP", None, "La renderización por software de DirectX compila más lento y algunos gráficos pueden fallar."),
    svc_laptop("WiaRpc", DISABLED, S, "Desactivar la captura de imágenes de escáneres", "Poner en manual la captura de imágenes de escáneres", "Las apps dejan de iniciar capturas desde escáneres y cámaras."),
    svc("WFDSConMgrSvc", DISABLED, S, "Desactivar la conexión Wi-Fi Direct", None, "Las apps dejan de conectar con impresoras y pantallas por Wi-Fi Direct."),
    svc_laptop("WPDBusEnum", DISABLED, S, "Desactivar la detección de dispositivos portátiles", "Poner en manual la detección de dispositivos portátiles", "Los teléfonos y reproductores conectados por USB dejan de aparecer en el Explorador."),
    svc("workfolderssvc", DISABLED, S, "Desactivar Carpetas de trabajo", None, "Deja de sincronizar las carpetas de trabajo de la empresa."),
    svc("SDRSVC", DISABLED, S, "Desactivar la copia de seguridad de Windows", None, "La copia de seguridad y la restauración integradas dejan de funcionar."),
    svc("uhssvc", DISABLED, S, "Desactivar el estado de Windows Update", None, "Windows deja de comprobar y reparar el estado de las actualizaciones."),
    svc("WinRM", DISABLED, S, "Desactivar la administración remota de Windows", None, "Otros equipos dejan de poder administrar este por WinRM o PowerShell remoto."),
    svc("RemoteRegistry", DISABLED, S, "Desactivar el registro remoto", None, "Otros equipos dejan de poder leer o cambiar el registro de este por red."),
    svc("WebClient", DISABLED, S, "Desactivar el cliente WebDAV", None, "Windows deja de abrir carpetas y archivos compartidos por web."),
    svc("WdiServiceHost", MANUAL, S, "Poner en manual el diagnóstico de Windows", Some("Desactivar el diagnóstico de Windows"), "Solo se inicia al resolver un problema. Los informes de diagnóstico dejan de generarse solos."),
    svc("WdiSystemHost", MANUAL, S, "Poner en manual el diagnóstico del sistema", Some("Desactivar el diagnóstico del sistema"), "Solo se inicia al resolver un problema. El diagnóstico de arranque y de red se ejecuta a mano."),
    svc("DPS", MANUAL, S, "Poner en manual la directiva de diagnóstico", Some("Desactivar la directiva de diagnóstico"), "Solo se inicia cuando hace falta. Windows deja de detectar y reparar problemas comunes por su cuenta."),
    svc("Wecsvc", MANUAL, S, "Poner en manual la recopilación de eventos", Some("Desactivar la recopilación de eventos"), "Solo se inicia cuando hace falta. Las suscripciones de eventos dejan de recopilar datos solas."),
    svc("dam", MANUAL, S, "Poner en manual el moderador de actividad", Some("Desactivar el moderador de actividad"), "Solo se inicia cuando hace falta. Las apps de la Tienda pueden gastar más batería en segundo plano."),
    svc("edgeupdate", MANUAL, S, "Poner en manual la actualización de Edge", Some("Desactivar la actualización de Edge"), "Solo se inicia al buscar actualizaciones. Edge se actualiza cuando el servicio vuelve a arrancar."),
    svc("edgeupdatem", MANUAL, S, "Poner en manual la actualización de Edge con permisos", Some("Desactivar la actualización de Edge con permisos"), "Solo se inicia cuando hace falta. Las actualizaciones de Edge que piden administrador se aplican después."),
    svc("gupdate", MANUAL, S, "Poner en manual la actualización de Chrome", Some("Desactivar la actualización de Chrome"), "Solo se inicia al buscar actualizaciones. Chrome se actualiza cuando el servicio vuelve a arrancar."),
    svc("gupdatem", MANUAL, S, "Poner en manual la actualización de Chrome con permisos", Some("Desactivar la actualización de Chrome con permisos"), "Solo se inicia cuando hace falta. Las actualizaciones de Chrome que piden administrador se aplican después."),
    svc("XboxGipSvc", MANUAL, S, "Poner en manual el acceso a mandos de Xbox", Some("Desactivar el acceso a mandos de Xbox"), "Solo se inicia al conectar un mando. Los mandos de Xbox pueden no detectarse hasta que arranque."),
    svc("fhsvc", MANUAL, S, "Poner en manual el historial de archivos", Some("Desactivar el historial de archivos"), "Solo se inicia cuando hace falta. Las copias del historial de archivos se hacen solo con el servicio activo."),
    svc("stisvc", MANUAL, S, "Poner en manual la captura de imágenes", Some("Desactivar la captura de imágenes"), "Solo se inicia al escanear. Algunos escáneres e impresoras pueden tardar en responder."),
    svc("GraphicsPerfSvc", MANUAL, S, "Poner en manual el rendimiento de gráficos", Some("Desactivar el rendimiento de gráficos"), "Solo se inicia cuando hace falta. Los contadores de rendimiento de la GPU dejan de recogerse solos."),
    svc("NetTcpPortSharing", MANUAL, S, "Poner en manual el uso compartido de puertos TCP", Some("Desactivar el uso compartido de puertos TCP"), "Solo se inicia si un programa lo pide. Las apps que comparten un puerto TCP con WCF pueden fallar."),
    svc("lmhosts", MANUAL, S, "Poner en manual el soporte NetBIOS de TCP/IP", Some("Desactivar el soporte NetBIOS de TCP/IP"), "Solo se inicia cuando hace falta. La resolución de nombres NetBIOS de equipos antiguos puede fallar."),
    svc("iphlpsvc", MANUAL, S, "Poner en manual el asistente de IP", Some("Desactivar el asistente de IP"), "Solo se inicia cuando hace falta. Teredo, 6to4 e ISATAP pueden dejar de funcionar."),
    svc("SharedAccess", DISABLED, A, "Desactivar el uso compartido de conexión a internet", None, "El equipo deja de compartir su conexión y de crear puntos de acceso."),
    svc("icssvc", MANUAL, A, "Poner en manual el punto de acceso móvil", Some("Desactivar el punto de acceso móvil"), "Solo se inicia al compartir internet. Sin el servicio, el punto de acceso móvil no funciona."),
    svc("RasMan", MANUAL, A, "Poner en manual la administración de conexiones remotas", None, "Solo se inicia cuando hace falta. Las conexiones VPN y telefónicas se crean al usarlas."),
    svc("TermService", MANUAL, A, "Poner en manual el escritorio remoto", Some("Desactivar el escritorio remoto"), "Solo se inicia cuando se usa. El escritorio remoto puede no aceptar conexiones hasta activarlo."),
    svc("SessionEnv", MANUAL, A, "Poner en manual la configuración del escritorio remoto", Some("Desactivar la configuración del escritorio remoto"), "Solo se inicia cuando hace falta. Las sesiones remotas pueden quedarse sin configuración."),
    svc("UmRdpService", MANUAL, A, "Poner en manual la redirección de puertos del escritorio remoto", Some("Desactivar la redirección de puertos del escritorio remoto"), "Solo se inicia cuando hace falta. En escritorio remoto dejan de redirigirse discos e impresoras."),
    svc("WbioSrvc", MANUAL, A, "Poner en manual el servicio biométrico", Some("Desactivar el servicio biométrico"), "Solo se inicia cuando hace falta. El inicio de sesión con huella o cara puede fallar."),
    svc_laptop("TabletInputService", DISABLED, A, "Desactivar el teclado táctil y la escritura a mano", "Poner en manual el teclado táctil y la escritura a mano", "Ya no aparecerá el teclado en pantalla ni el panel de escritura a mano."),
    svc("SCardSvr", MANUAL, A, "Poner en manual el servicio de tarjetas inteligentes", Some("Desactivar el servicio de tarjetas inteligentes"), "Solo se inicia cuando hace falta. El inicio de sesión con tarjeta inteligente puede fallar."),
    svc("ScDeviceEnum", MANUAL, A, "Poner en manual la detección de lectores de tarjetas", Some("Desactivar la detección de lectores de tarjetas"), "Solo se inicia cuando hace falta. El lector de tarjetas puede no detectarse a tiempo."),
    svc("SCPolicySvc", MANUAL, A, "Poner en manual la política al quitar la tarjeta inteligente", Some("Desactivar la política al quitar la tarjeta inteligente"), "Solo se inicia cuando hace falta. La sesión ya no se bloquea al quitar la tarjeta."),
    svc("Spooler", MANUAL, A, "Poner en manual la cola de impresión", Some("Desactivar la cola de impresión"), "Solo se inicia al imprimir. Las impresoras pueden no responder hasta que arranque."),
    svc("WSearch", MANUAL, A, "Poner en manual la búsqueda de Windows", None, "Solo se inicia cuando hace falta. Buscar archivos en el Explorador y el menú Inicio se vuelve lento o falla."),
    svc("OneSyncSvc", DISABLED, A, "Desactivar la sincronización de correo, contactos y calendario", None, "Las apps de correo y calendario dejan de sincronizar tus cuentas."),
    svc("diagnosticshub.standardcollector.service", DISABLED, A, "Desactivar el recolector de diagnóstico de Visual Studio", None, "Las herramientas de diagnóstico de Visual Studio dejan de recopilar datos."),
    svc("NetBT", DISABLED, A, "Desactivar NetBIOS sobre TCP/IP", None, "Los equipos antiguos de la red dejan de encontrar este por su nombre."),
    svc("BITS", MANUAL, A, "Poner en manual la transferencia en segundo plano", None, "Windows Update y la Tienda la usan; en manual siguen funcionando. Las descargas se pausan hasta que el servicio arranca."),
    svc("WpnService", MANUAL, A, "Poner en manual las notificaciones de las apps", None, "Solo se inicia cuando hace falta. Las notificaciones de las apps de la Tienda pueden llegar tarde o no llegar."),
    svc("FontCache", MANUAL, A, "Poner en manual la caché de fuentes", None, "Solo se inicia cuando hace falta. Los programas pueden abrir un poco más lento la primera vez."),
];

/// Nunca se tocan, en ningún equipo: Bluetooth, cámara, Wi-Fi, audio y energía.
pub const PROTECTED: &[&str] = &[
    "bthserv",
    "BTAGService",
    "BluetoothUserService",
    "BthAvctpSvc",
    "DevicesFlowUserSvc",
    "FrameServer",
    "FrameServerMonitor",
    "WlanSvc",
    "wcncsvc",
    "Wcmsvc",
    "NlaSvc",
    "Audiosrv",
    "AudioEndpointBuilder",
    "Power",
    "camsvc",
    "WpnUserService",
];

/// En portátil nunca bajan de Manual: sensores, biometría, entrada táctil, ubicación, etc.
pub const LAPTOP_KEEP: &[&str] = &[
    "SensrSvc",
    "SensorDataService",
    "SensorService",
    "WbioSrvc",
    "TabletInputService",
    "lfsvc",
    "dam",
    "WiaRpc",
    "stisvc",
    "NcbService",
    "DisplayEnhancementService",
    "WPDBusEnum",
    "SCardSvr",
];

pub const LAPTOP_NOTE: &str =
    "En portátiles se deja en manual para no afectar sensores, cámara o Windows Hello.";

/// En modo máximo siguen en Manual: deshabilitarlos rompe la tienda, VPN, Continuidad, la búsqueda,
/// las descargas, las notificaciones o las fuentes.
pub const KEEP_MANUAL: &[&str] = &[
    "StorSvc",
    "RasMan",
    "CDPSvc",
    "CDPUserSvc",
    "WSearch",
    "BITS",
    "WpnService",
    "FontCache",
];

/// Prefetch ayuda en discos mecánicos; solo se deshabilita si no hay HDD.
pub const SYSMAIN: Service = svc(
    "SysMain",
    DISABLED,
    S,
    "Desactivar la precarga de aplicaciones",
    None,
    "Deja de adelantar a la memoria las apps que más usas. Solo conviene en discos SSD.",
);

pub struct Task {
    pub path: &'static str,
    pub title: &'static str,
    pub description: &'static str,
}

const fn task(path: &'static str, title: &'static str, description: &'static str) -> Task {
    Task { path, title, description }
}

pub const TASKS: &[Task] = &[
    task(r"\Microsoft\Windows\Application Experience\Microsoft Compatibility Appraiser", "Detener la revisión de compatibilidad de programas", "Deja de enviar a Microsoft la lista de programas que usas."),
    task(r"\Microsoft\Windows\Application Experience\ProgramDataUpdater", "Detener la actualización de datos de compatibilidad", "Corta otro envío de datos de programas para el programa de compatibilidad."),
    task(r"\Microsoft\Windows\Application Experience\StartupAppTask", "Detener la revisión de programas de inicio", "Deja de recopilar qué programas arrancan con Windows para Microsoft."),
    task(r"\Microsoft\Windows\Application Experience\PcaPatchDbTask", "Detener la actualización de la base de compatibilidad", "El Asistente de compatibilidad deja de recibir la lista de parches."),
    task(r"\Microsoft\Windows\Autochk\Proxy", "Detener la tarea auxiliar de Autochk", "Apaga una tarea de apoyo al arranque. La comprobación de discos sigue disponible cuando Windows la pide."),
    task(r"\Microsoft\Windows\Customer Experience Improvement Program\Consolidator", "Detener el programa de mejora de la experiencia", "Deja de enviar a Microsoft estadísticas de uso del sistema."),
    task(r"\Microsoft\Windows\Customer Experience Improvement Program\UsbCeip", "Detener el envío de datos de dispositivos USB", "Deja de enviar a Microsoft información de los dispositivos USB conectados."),
    task(r"\Microsoft\Windows\Customer Experience Improvement Program\KernelCeipTask", "Detener el envío de datos del kernel", "Deja de enviar a Microsoft estadísticas de uso del núcleo del sistema."),
    task(r"\Microsoft\Windows\DiskDiagnostic\Microsoft-Windows-DiskDiagnosticDataCollector", "Detener la recogida de diagnóstico de discos", "Deja de enviar a Microsoft datos de salud de los discos."),
    task(r"\Microsoft\Windows\Feedback\Siuf\DmClient", "Detener el cliente de comentarios de Windows", "Deja de recopilar opiniones y datos de uso para Microsoft."),
    task(r"\Microsoft\Windows\Feedback\Siuf\DmClientOnScenarioDownload", "Detener los comentarios al descargar contenido", "Deja de preparar encuestas de comentarios al descargar contenido nuevo."),
    task(r"\Microsoft\Windows\Windows Error Reporting\QueueReporting", "Detener la cola de informes de errores", "Deja de enviar a Microsoft los informes de errores de las aplicaciones."),
    task(r"\Microsoft\Windows\Power Efficiency Diagnostics\AnalyzeSystem", "Detener el análisis de eficiencia energética", "Deja de recopilar datos para los informes de energía de Windows."),
    task(r"\Microsoft\Windows\Shell\FamilySafetyMonitor", "Detener la supervisión del control parental", "Deja de revisar los ajustes de control parental de la familia."),
    task(r"\Microsoft\Windows\Shell\FamilySafetyRefreshTask", "Detener la actualización del control parental", "Los cambios de control parental dejan de aplicarse solos en este equipo."),
    task(r"\Microsoft\Windows\ApplicationData\DsSvcCleanup", "Detener la limpieza de datos de aplicaciones", "Deja de borrar en segundo plano los datos temporales de las apps."),
    task(r"\Microsoft\Windows\Device Information\Device", "Detener la recogida de datos del dispositivo", "Deja de recopilar y enviar a Microsoft las características del equipo."),
    task(r"\Microsoft\Windows\Device Information\Device User", "Detener la recogida de datos de uso del dispositivo", "Deja de enviar a Microsoft cómo usas el equipo."),
    task(r"\Microsoft\Windows\RetailDemo\CleanupOfflineContent", "Detener la limpieza del contenido de demostración", "Apaga una tarea de los equipos de exposición. En uno normal no pierdes nada."),
    task(r"\Microsoft\Windows\CloudExperienceHost\CreateObjectTask", "Detener la preparación de objetos de la nube", "Deja de preparar componentes de la experiencia en la nube de Windows."),
    task(r"\Microsoft\Windows\Windows Media Sharing\UpdateLibrary", "Detener la actualización de la biblioteca compartida", "La lista de música y vídeos compartidos en la red deja de actualizarse."),
    task(r"\Microsoft\Windows\Maintenance\WinSAT", "Detener la evaluación de rendimiento de Windows", "Deja de medir el rendimiento del equipo y de calcular su índice."),
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Condition {
    Always,
    Win11,
    Win11_22H2,
    Win11_24H2,
    BraveInstalled,
}

pub struct Policy {
    pub hive: Hive,
    pub path: &'static str,
    pub name: &'static str,
    pub value: u32,
    pub risk: Risk,
    pub condition: Condition,
    pub title: &'static str,
    pub description: &'static str,
}

pub struct PolicyStr {
    pub hive: Hive,
    pub path: &'static str,
    pub name: &'static str,
    pub value: &'static str,
    pub risk: Risk,
    pub condition: Condition,
    pub title: &'static str,
    pub description: &'static str,
}

const fn policy(
    hive: Hive,
    path: &'static str,
    name: &'static str,
    value: u32,
    title: &'static str,
    description: &'static str,
) -> Policy {
    Policy { hive, path, name, value, risk: S, condition: Condition::Always, title, description }
}

const fn policy_ext(
    hive: Hive,
    path: &'static str,
    name: &'static str,
    value: u32,
    risk: Risk,
    condition: Condition,
    title: &'static str,
    description: &'static str,
) -> Policy {
    Policy { hive, path, name, value, risk, condition, title, description }
}

const fn policy_str(
    hive: Hive,
    path: &'static str,
    name: &'static str,
    value: &'static str,
    risk: Risk,
    condition: Condition,
    title: &'static str,
    description: &'static str,
) -> PolicyStr {
    PolicyStr { hive, path, name, value, risk, condition, title, description }
}

/// HKCU apunta al usuario que eleva: si se eleva con otra cuenta admin, no toca el perfil real.
pub const POLICIES: &[Policy] = &[
    // Telemetría, privacidad y anuncios base
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\DataCollection", "AllowTelemetry", 0, "Desactivar la telemetría de Windows", "Deja de enviar datos de diagnóstico y uso a Microsoft."),
    policy(Hive::Hklm, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\DataCollection", "AllowTelemetry", 0, "Bloquear la telemetría en la segunda clave", "Repite el bloqueo de telemetría en otra clave que Windows consulta."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\System", "PublishUserActivities", 0, "Desactivar el historial de actividad", "Windows deja de registrar las apps y archivos que abres."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\System", "UploadUserActivities", 0, "Dejar de subir el historial de actividad", "El historial se queda en el equipo y no se envía a Microsoft."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\System", "EnableActivityFeed", 0, "Ocultar la línea de tiempo", "Quita el historial de actividad de la vista de tareas."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\LocationAndSensors", "DisableLocation", 1, "Desactivar la ubicación", "Las aplicaciones dejan de poder usar tu posición."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\CloudContent", "DisableWindowsConsumerFeatures", 1, "Quitar las sugerencias y apps promocionadas", "Windows deja de instalar apps y consejos de Microsoft por su cuenta."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\OneDrive", "DisableFileSyncNGSC", 1, "Desactivar la sincronización de OneDrive", "OneDrive deja de sincronizar archivos en este equipo."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\DeliveryOptimization", "DODownloadMode", 0, "Desactivar la entrega de actualizaciones entre equipos", "Windows descarga las actualizaciones solo de Microsoft, no de otros equipos."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Dsh", "AllowNewsAndInterests", 0, "Ocultar noticias e intereses", "Quita el panel de noticias de la barra de tareas."),
    policy(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\WindowsAI", "DisableAIDataAnalysis", 1, "Desactivar el análisis de datos para IA", "Windows deja de analizar tu actividad para sus funciones de IA."),
    policy(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\AdvertisingInfo", "Enabled", 0, "Desactivar la publicidad personalizada", "Windows deja de usar tu identificador de publicidad para los anuncios."),
    policy(Hive::Hkcu, r"Software\Microsoft\Siuf\Rules", "NumberOfSIUFInPeriod", 0, "Desactivar las encuestas de comentarios", "Windows deja de mostrar encuestas pidiendo tu opinión."),
    policy(Hive::Hkcu, r"Software\Policies\Microsoft\Windows\Explorer", "DisableSearchBoxSuggestions", 1, "Ocultar las sugerencias de la búsqueda", "La búsqueda del menú Inicio deja de mostrar resultados de internet."),
    policy(Hive::Hkcu, r"Software\Policies\Microsoft\Windows\WindowsCopilot", "TurnOffWindowsCopilot", 1, "Desactivar Copilot", "Quita Copilot de Windows y de la barra de tareas."),
    policy(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced", "Start_IrisRecommendations", 0, "Ocultar las recomendaciones del menú Inicio", "El menú Inicio deja de sugerir aplicaciones y archivos."),

    // IA de Windows 11 (Recall, Click To Do, Paint, Bloc de notas y Edge)
    policy_ext(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\WindowsAI", "AllowRecallEnablement", 0, S, Condition::Win11_24H2, "Desactivar Windows Recall", "Impide activar las capturas continuas de pantalla de Recall en Windows 11 24H2+."),
    policy_ext(Hive::Hkcu, r"Software\Policies\Microsoft\Windows\WindowsAI", "DisableClickToDo", 1, S, Condition::Win11_24H2, "Desactivar Click To Do", "Apaga la capa de acciones con IA sobre la pantalla en Windows 11 24H2+."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Paint", "DisableCocreator", 1, S, Condition::Win11_22H2, "Desactivar Cocreator en Paint", "Quita las herramientas generativas de IA dentro de Microsoft Paint."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Paint", "DisableGenerativeFill", 1, S, Condition::Win11_22H2, "Desactivar relleno generativo en Paint", "Oculta la función de relleno generativo con IA en Paint."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\Paint", "DisableImageCreator", 1, S, Condition::Win11_22H2, "Desactivar Image Creator en Paint", "Desactiva la generación de imágenes con IA en Paint."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Policies\WindowsNotepad", "DisableAIFeatures", 1, S, Condition::Win11_22H2, "Desactivar IA en el Bloc de notas", "Quita las sugerencias y reescritura con IA del Bloc de notas de Windows 11."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Edge", "HubsSidebarEnabled", 0, S, Condition::Always, "Desactivar barra lateral e IA en Microsoft Edge", "Oculta la barra lateral y los accesos de Copilot si conservas Edge."),

    // Bloqueo de bloatware de fabricantes, anuncios y privacidad avanzada
    policy_ext(Hive::Hklm, r"SYSTEM\CurrentControlSet\Control\Session Manager", "DisableWpbtExecution", 1, S, Condition::Always, "Bloquear software inyectado desde la BIOS (WPBT)", "Impide que la placa base instale apps del fabricante al arrancar Windows."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Device Metadata", "PreventDeviceMetadataFromNetwork", 1, S, Condition::Always, "Bloquear apps acompañantes de periféricos", "Evita descargas automáticas de software extra al conectar monitores o dispositivos."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager", "SubscribedContent-338393Enabled", 0, S, Condition::Always, "Ocultar anuncios y sugerencias en Configuración", "Quita tarjetas promocionales y consejos de la app Configuración."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager", "SoftLandingEnabled", 0, S, Condition::Always, "Desactivar consejos y avisos de Windows", "Deja de mostrar notificaciones con trucos y promociones de Microsoft 365."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager", "SystemPaneSuggestionsEnabled", 0, S, Condition::Always, "Desactivar apps sugeridas en Inicio", "Evita que el menú Inicio promocione apps de la Store."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\InputPersonalization", "RestrictImplicitInkCollection", 1, S, Condition::Always, "Desactivar recopilación de escritura a mano", "Windows deja de aprender y almacenar tus trazos de lápiz."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\InputPersonalization", "RestrictImplicitTextCollection", 1, S, Condition::Always, "Desactivar recopilación de escritura de teclado", "Windows deja de recopilar palabras escritas para personalización."),
    policy_ext(Hive::Hklm, r"SYSTEM\CurrentControlSet\Control\BitLocker", "PreventDeviceEncryption", 1, A, Condition::Always, "Evitar el cifrado automático con BitLocker", "Impide que Windows cifre el disco solo al iniciar sesión con cuenta Microsoft."),

    // Debloat de Brave (solo se muestra si Brave está instalado)
    policy_ext(Hive::Hklm, r"SOFTWARE\Policies\BraveSoftware\Brave", "BraveRewardsDisabled", 1, S, Condition::BraveInstalled, "Desactivar Brave Rewards", "Oculta recompensas y anuncios nativos del navegador Brave."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Policies\BraveSoftware\Brave", "BraveWalletDisabled", 1, S, Condition::BraveInstalled, "Desactivar Brave Wallet", "Quita la cartera cripto integrada de la barra y menús de Brave."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Policies\BraveSoftware\Brave", "BraveVPNDisabled", 1, S, Condition::BraveInstalled, "Desactivar Brave VPN", "Oculta el acceso y promociones de Brave VPN en el navegador."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Policies\BraveSoftware\Brave", "BraveAIChatEnabled", 0, S, Condition::BraveInstalled, "Desactivar Brave Leo AI", "Desactiva el asistente de IA Leo integrado en Brave."),

    // Rendimiento, AutoLoggers, Gaming y experiencia de escritorio
    policy_ext(Hive::Hklm, r"SYSTEM\CurrentControlSet\Control\WMI\Autologger\AutoLogger-Diagtrack-Listener", "Start", 0, S, Condition::Always, "Apagar AutoLogger de telemetría en el arranque", "Evita que el kernel registre sesiones ETW de DiagTrack al iniciar."),
    policy_ext(Hive::Hklm, r"SYSTEM\CurrentControlSet\Control\WMI\Autologger\SQMLogger", "Start", 0, S, Condition::Always, "Apagar AutoLogger SQM en el arranque", "Detiene el registro automático del programa de mejora de experiencia al arrancar."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Policies\Microsoft\Windows\Windows Search", "DisableWebSearch", 1, S, Condition::Always, "Desactivar búsqueda web en Windows Search", "Evita consultas a Bing y ahorra recursos en el proceso de búsqueda."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\SearchSettings", "IsDynamicSearchBoxEnabled", 0, S, Condition::Win11_22H2, "Desactivar destacados y búsqueda dinámica", "Quita contenido destacado y reduce actividad en segundo plano de la búsqueda."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\Explorer\Serialize", "StartupDelayInMSec", 0, S, Condition::Always, "Quitar el retardo de inicio del Explorador", "Elimina la pausa artificial que aplica Windows al lanzar programas al iniciar sesión."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications", "GlobalUserDisabled", 1, A, Condition::Always, "Desactivar apps de la Tienda en segundo plano", "Impide que las apps UWP sigan activas cuando las cierras; puede afectar a sus notificaciones."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile", "SystemResponsiveness", 10, S, Condition::Always, "Reducir reserva de CPU en segundo plano (MMCSS)", "Baja del 20% al 10% el tiempo de CPU reservado para tareas secundarias."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile", "NetworkThrottlingIndex", 0xFFFF_FFFF, S, Condition::Always, "Quitar límite de red durante multimedia", "Evita que Windows limite paquetes de red cuando hay audio o vídeo activos."),
    policy_ext(Hive::Hklm, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile\Tasks\Games", "Priority", 6, S, Condition::Always, "Subir prioridad de CPU para juegos (MMCSS)", "Da mayor prioridad de planificación a los juegos frente a procesos de fondo."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\GameBar", "AutoGameModeEnabled", 1, S, Condition::Always, "Activar el Modo de Juego de Windows", "Prioriza los recursos del sistema para el juego en primer plano."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\GameDVR", "AppCaptureEnabled", 0, S, Condition::Always, "Desactivar grabación de juegos en segundo plano (GameDVR)", "Evita sobrecarga de GPU/CPU por capturas automáticas de Game Bar."),
    policy_ext(Hive::Hklm, r"SYSTEM\CurrentControlSet\Control\GraphicsDrivers", "HwSchMode", 2, A, Condition::Always, "Activar programación de GPU acelerada por hardware (HAGS)", "Reduce latencia y habilita funciones modernas como DLSS Frame Generation."),
    policy_ext(Hive::Hkcu, r"Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced\TaskbarDeveloperSettings", "TaskbarEndTask", 1, S, Condition::Win11_22H2, "Activar «Finalizar tarea» en la barra de tareas", "Añade la opción de cerrar procesos directamente con clic derecho en la barra."),
    policy_ext(Hive::Hklm, r"SYSTEM\CurrentControlSet\Control\FileSystem", "LongPathsEnabled", 1, S, Condition::Always, "Permitir rutas de archivo largas", "Quita el límite clásico de 260 caracteres en rutas de Windows."),
];

/// Políticas de tipo REG_SZ (texto) o claves de presencia.
pub const STR_POLICIES: &[PolicyStr] = &[
    policy_str(Hive::Hkcu, r"Software\Classes\Local Settings\Software\Microsoft\Windows\Shell\Bags\AllFolders\Shell", "FolderType", "NotSpecified", S, Condition::Always, "Desactivar autodetección de tipo de carpeta", "Acelera el Explorador al abrir carpetas con muchos archivos sin reanalizar vistas."),
    policy_str(Hive::Hklm, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile\Tasks\Games", "Scheduling Category", "High", S, Condition::Always, "Categoría de planificación alta para juegos (MMCSS)", "Indica al planificador multimedia que priorice los hilos de juegos."),
    policy_str(Hive::Hkcu, r"Control Panel\Mouse", "MouseSpeed", "0", A, Condition::Always, "Desactivar la aceleración del ratón de Windows", "Quita «Mejorar la precisión del puntero» para una respuesta 1:1 en escritorio y juegos."),
    policy_str(Hive::Hkcu, r"Software\Classes\CLSID\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\InprocServer32", "", "", A, Condition::Win11, "Usar el menú contextual clásico de Windows 10", "Muestra todas las opciones del clic derecho sin pulsar «Mostrar más opciones»."),
];

/// Por encima de 12 GB de RAM no suele compensar agrupar svchost y perder aislamiento.
pub const SVCHOST_MAX_RAM_KB: u32 = 12 * 1024 * 1024;
pub const SVCHOST_HIGH_RAM_NOTE: &str =
    "Tu equipo supera los 12 GB de RAM, así que no suele hacer falta; solo márcalo si prefieres menos procesos svchost.";

/// Igualarlo a la RAM instalada agrupa los servicios en menos procesos svchost.exe.
pub const SVCHOST_KEY: &str = r"SYSTEM\CurrentControlSet\Control";
pub const SVCHOST_VALUE: &str = "SvcHostSplitThresholdInKB";
pub const SVCHOST_TITLE: &str = "Agrupar procesos svchost según la RAM";
pub const SVCHOST_DESCRIPTION: &str =
    "Junta los servicios en menos procesos svchost. Ahorra memoria, pero reduce el aislamiento entre servicios.";

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_entry_has_a_title_and_a_description() {
        for s in SERVICES {
            assert!(!s.title.trim().is_empty(), "title vacío en {}", s.name);
            assert!(!s.description.trim().is_empty(), "description vacía en {}", s.name);
        }
        assert!(!SYSMAIN.title.trim().is_empty());
        assert!(!SYSMAIN.description.trim().is_empty());
        for t in TASKS {
            assert!(!t.title.trim().is_empty(), "title vacío en {}", t.path);
            assert!(!t.description.trim().is_empty(), "description vacía en {}", t.path);
        }
        for p in POLICIES {
            assert!(!p.title.trim().is_empty(), "title vacío en {}", p.name);
            assert!(!p.description.trim().is_empty(), "description vacía en {}", p.name);
        }
        for p in STR_POLICIES {
            assert!(!p.title.trim().is_empty(), "title vacío en {}", p.path);
            assert!(!p.description.trim().is_empty(), "description vacía en {}", p.path);
        }
        assert!(!SVCHOST_TITLE.trim().is_empty());
        assert!(!SVCHOST_DESCRIPTION.trim().is_empty());
    }

    #[test]
    fn no_duplicate_policy_keys() {
        let mut seen = std::collections::HashSet::new();
        for p in POLICIES {
            let key = format!("{}|{}|{}", p.hive.label(), p.path.to_ascii_lowercase(), p.name.to_ascii_lowercase());
            assert!(seen.insert(key.clone()), "política duplicada: {key}");
        }
        for p in STR_POLICIES {
            let key = format!("{}|{}|{}", p.hive.label(), p.path.to_ascii_lowercase(), p.name.to_ascii_lowercase());
            assert!(seen.insert(key.clone()), "política string duplicada: {key}");
        }
    }

    #[test]
    fn manual_services_announce_manual_and_have_a_disabled_title() {
        for s in SERVICES {
            if s.target == MANUAL {
                assert!(s.title.starts_with("Poner en manual"), "{}", s.name);
                if !KEEP_MANUAL.contains(&s.name) {
                    let title = s.title_max.unwrap_or_else(|| panic!("falta title_max en {}", s.name));
                    assert!(title.starts_with("Desactivar"), "{}", s.name);
                }
            } else {
                assert!(s.title_max.is_none(), "title_max sobra en {}", s.name);
            }
        }
    }

    #[test]
    fn protected_services_are_never_offered() {
        assert!(!PROTECTED.iter().any(|p| p.eq_ignore_ascii_case(SYSMAIN.name)));
        for p in PROTECTED {
            assert!(
                !SERVICES.iter().any(|s| s.name.eq_ignore_ascii_case(p)),
                "{p} está protegido y aparece en el catálogo"
            );
        }
    }

    #[test]
    fn laptop_keep_services_that_get_disabled_have_a_manual_title() {
        for s in SERVICES {
            let kept = LAPTOP_KEEP.iter().any(|n| n.eq_ignore_ascii_case(s.name));
            if kept && s.target == DISABLED {
                let title = s
                    .title_laptop
                    .unwrap_or_else(|| panic!("falta title_laptop en {}", s.name));
                assert!(title.starts_with("Poner en manual"), "{}", s.name);
            } else {
                assert!(s.title_laptop.is_none(), "title_laptop sobra en {}", s.name);
            }
        }
    }
}
