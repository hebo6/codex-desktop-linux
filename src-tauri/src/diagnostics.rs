use std::{
    collections::{BTreeMap, VecDeque},
    fmt,
    fs::{self, DirBuilder, File, OpenOptions},
    io::{self, Write as _},
    os::unix::fs::{DirBuilderExt as _, OpenOptionsExt as _, PermissionsExt as _},
    path::{Path, PathBuf},
    sync::{Arc, Mutex, OnceLock},
    time::{SystemTime, UNIX_EPOCH},
};

use serde::Serialize;
use tracing::{
    Event, Level, Subscriber,
    field::{Field, Visit},
};
use tracing_subscriber::{
    EnvFilter,
    filter::{FilterExt as _, filter_fn},
    fmt::MakeWriter,
    layer::{Context, Layer, SubscriberExt as _},
    util::SubscriberInitExt as _,
};

use crate::sensitive::{looks_sensitive_payload_field, looks_sensitive_text};

const CLIENT_VERSION: &str = match option_env!("CODEX_DESKTOP_VERSION") {
    Some(version) => version,
    None => env!("CARGO_PKG_VERSION"),
};
const LOG_FILE_NAME: &str = "codex-desktop.log";
const MAX_LOG_FILE_BYTES: u64 = 1024 * 1024;
const MAX_LOG_ARCHIVES: usize = 2;
const MAX_RETAINED_DIAGNOSTIC_EVENTS: usize = 50;
const MAX_DIAGNOSTIC_FIELDS: usize = 16;
const MAX_DIAGNOSTIC_VALUE_CHARS: usize = 256;
const MAX_DIAGNOSTIC_EVENT_NAME_CHARS: usize = 96;
const REDACTED_VALUE: &str = "[redacted]";

static LOG_SINK: OnceLock<Arc<RotatingLogSink>> = OnceLock::new();
static DIAGNOSTIC_EVENTS: OnceLock<Arc<DiagnosticEventBuffer>> = OnceLock::new();

fn global_log_sink() -> Arc<RotatingLogSink> {
    Arc::clone(LOG_SINK.get_or_init(|| Arc::new(RotatingLogSink::new(MAX_LOG_FILE_BYTES))))
}

fn global_event_buffer() -> Arc<DiagnosticEventBuffer> {
    Arc::clone(
        DIAGNOSTIC_EVENTS
            .get_or_init(|| Arc::new(DiagnosticEventBuffer::new(MAX_RETAINED_DIAGNOSTIC_EVENTS))),
    )
}

fn build_log_filter<S>() -> impl tracing_subscriber::layer::Filter<S> {
    let environment_filter =
        EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("warn"));
    let dependency_secret_cap = filter_fn(|metadata| {
        !metadata.target().starts_with("russh")
            || matches!(*metadata.level(), Level::ERROR | Level::WARN | Level::INFO)
    });
    environment_filter.and(dependency_secret_cap)
}

pub(crate) fn init() {
    let log_sink = global_log_sink();
    let event_buffer = global_event_buffer();

    let _ = tracing_subscriber::registry()
        .with(
            tracing_subscriber::fmt::layer()
                .with_target(true)
                .compact()
                .with_filter(build_log_filter()),
        )
        .with(
            tracing_subscriber::fmt::layer()
                .with_target(true)
                .with_ansi(false)
                .compact()
                .with_writer(RotatingLogMakeWriter { sink: log_sink })
                .with_filter(build_log_filter()),
        )
        .with(DiagnosticEventLayer {
            buffer: event_buffer,
        })
        .try_init();
}

pub(crate) fn configure_log_directory(directory: PathBuf) -> io::Result<()> {
    global_log_sink().configure_directory(directory)
}

pub(crate) fn clear_logs_with<F>(operation: F) -> io::Result<()>
where
    F: FnOnce() -> io::Result<()>,
{
    let result = global_log_sink().reset_and_run(operation);
    if result.is_ok() {
        global_event_buffer().clear();
    }
    result
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct DiagnosticEvent {
    timestamp_ms: u64,
    level: &'static str,
    component: String,
    event: String,
    fields: BTreeMap<String, String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SystemDiagnostics {
    client_version: &'static str,
    protocol_baseline: &'static str,
    operating_system: &'static str,
    architecture: &'static str,
    webview_version: Option<String>,
    session_type: Option<String>,
    desktop: Option<String>,
    recent_events: Vec<DiagnosticEvent>,
}

#[tauri::command]
pub(crate) fn read_system_diagnostics() -> SystemDiagnostics {
    SystemDiagnostics {
        client_version: CLIENT_VERSION,
        protocol_baseline: include_str!("../../protocol/schema/CODEX_VERSION").trim(),
        operating_system: std::env::consts::OS,
        architecture: std::env::consts::ARCH,
        webview_version: tauri::webview_version().ok(),
        session_type: safe_environment_value("XDG_SESSION_TYPE"),
        desktop: safe_environment_value("XDG_CURRENT_DESKTOP"),
        recent_events: global_event_buffer().snapshot(),
    }
}

pub(crate) fn io_error_kind_category(kind: io::ErrorKind) -> &'static str {
    match kind {
        io::ErrorKind::NotFound => "not_found",
        io::ErrorKind::PermissionDenied => "permission_denied",
        io::ErrorKind::ConnectionRefused => "connection_refused",
        io::ErrorKind::ConnectionReset => "connection_reset",
        io::ErrorKind::ConnectionAborted => "connection_aborted",
        io::ErrorKind::NotConnected => "not_connected",
        io::ErrorKind::AddrInUse => "addr_in_use",
        io::ErrorKind::AddrNotAvailable => "addr_not_available",
        io::ErrorKind::BrokenPipe => "broken_pipe",
        io::ErrorKind::AlreadyExists => "already_exists",
        io::ErrorKind::WouldBlock => "would_block",
        io::ErrorKind::InvalidInput => "invalid_input",
        io::ErrorKind::InvalidData => "invalid_data",
        io::ErrorKind::TimedOut => "timed_out",
        io::ErrorKind::WriteZero => "write_zero",
        io::ErrorKind::Interrupted => "interrupted",
        io::ErrorKind::Unsupported => "unsupported",
        io::ErrorKind::UnexpectedEof => "unexpected_eof",
        io::ErrorKind::OutOfMemory => "out_of_memory",
        _ => "io_other",
    }
}

pub(crate) fn sqlx_error_category(error: &sqlx::Error) -> &'static str {
    match error {
        sqlx::Error::Database(database_error) => match database_error.kind() {
            sqlx::error::ErrorKind::UniqueViolation => "unique_violation",
            sqlx::error::ErrorKind::ForeignKeyViolation => "foreign_key_violation",
            sqlx::error::ErrorKind::NotNullViolation => "not_null_violation",
            sqlx::error::ErrorKind::CheckViolation => "check_violation",
            _ => "database_other",
        },
        sqlx::Error::Io(io_error) => io_error_kind_category(io_error.kind()),
        sqlx::Error::PoolTimedOut => "pool_timed_out",
        sqlx::Error::PoolClosed => "pool_closed",
        sqlx::Error::RowNotFound => "row_not_found",
        sqlx::Error::Decode(_) => "decode",
        sqlx::Error::ColumnNotFound(_)
        | sqlx::Error::ColumnIndexOutOfBounds { .. }
        | sqlx::Error::ColumnDecode { .. } => "column_decode",
        sqlx::Error::Protocol(_) => "protocol",
        sqlx::Error::Migrate(_) => "migrate",
        sqlx::Error::Configuration(_) => "configuration",
        _ => "database_error",
    }
}

pub(crate) fn tauri_error_category(error: &tauri::Error) -> &'static str {
    match error {
        tauri::Error::Io(io_error) => io_error_kind_category(io_error.kind()),
        tauri::Error::WindowNotFound => "window_not_found",
        tauri::Error::WebviewNotFound => "webview_not_found",
        tauri::Error::WindowLabelAlreadyExists(_) => "window_label_exists",
        tauri::Error::WebviewLabelAlreadyExists(_) => "webview_label_exists",
        tauri::Error::InvalidWebviewUrl(_) => "invalid_webview_url",
        tauri::Error::Runtime(_) => "runtime",
        tauri::Error::FailedToReceiveMessage => "failed_to_receive_message",
        tauri::Error::Json(_) => "json",
        tauri::Error::AssetNotFound(_) => "asset_not_found",
        tauri::Error::UnknownPath => "unknown_path",
        tauri::Error::InvalidIcon(_) => "invalid_icon",
        _ => "tauri_error",
    }
}

pub(crate) fn zbus_error_category(error: &zbus::Error) -> &'static str {
    match error {
        zbus::Error::InterfaceNotFound => "interface_not_found",
        zbus::Error::Address(_) => "invalid_address",
        zbus::Error::InputOutput(io_error) => io_error_kind_category(io_error.kind()),
        zbus::Error::Handshake(_) => "handshake",
        zbus::Error::Failure(_) => "failure",
        zbus::Error::MethodError(..) => "method_error",
        zbus::Error::InvalidReply => "invalid_reply",
        zbus::Error::MissingField => "missing_field",
        zbus::Error::InvalidField => "invalid_field",
        zbus::Error::Unsupported => "unsupported",
        zbus::Error::Variant(_) => "variant",
        zbus::Error::Names(_) => "names",
        zbus::Error::FDO(_) => "fdo",
        _ => "zbus_error",
    }
}

pub(crate) fn secret_service_error_category(error: &secret_service::Error) -> &'static str {
    match error {
        secret_service::Error::Crypto(_) => "crypto",
        secret_service::Error::Zbus(source) => zbus_error_category(source),
        secret_service::Error::ZbusFdo(_) => "fdo",
        secret_service::Error::Locked => "locked",
        secret_service::Error::NoResult => "no_result",
        secret_service::Error::Prompt => "prompt",
        secret_service::Error::Unavailable => "unavailable",
        _ => "backend_error",
    }
}

fn safe_environment_value(name: &str) -> Option<String> {
    let value = std::env::var(name).ok()?;
    (!value.is_empty() && value.len() <= 128 && !value.contains(['\n', '\r', '\0']))
        .then_some(value)
}

#[derive(Default)]
struct RotatingFileState {
    directory: Option<PathBuf>,
    file: Option<File>,
    current_size: u64,
}

struct RotatingLogSink {
    max_file_bytes: u64,
    state: Mutex<RotatingFileState>,
}

impl RotatingLogSink {
    fn new(max_file_bytes: u64) -> Self {
        Self {
            max_file_bytes,
            state: Mutex::new(RotatingFileState::default()),
        }
    }

    fn configure_directory(&self, directory: PathBuf) -> io::Result<()> {
        ensure_private_directory(&directory)?;
        let mut state = self
            .state
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        state.directory = Some(directory);
        state.file = None;
        state.current_size = 0;
        Ok(())
    }

    fn reset_and_run<F>(&self, operation: F) -> io::Result<()>
    where
        F: FnOnce() -> io::Result<()>,
    {
        let mut state = self
            .state
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        state.file = None;
        state.current_size = 0;
        operation()
    }

    fn write_bytes(&self, bytes: &[u8]) -> io::Result<usize> {
        if bytes.is_empty() {
            return Ok(0);
        }
        let mut state = self
            .state
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        let Some(directory) = state.directory.clone() else {
            return Ok(bytes.len());
        };
        if state.file.is_none() {
            let (file, size) = open_active_log_file(&directory)?;
            state.file = Some(file);
            state.current_size = size;
        }
        if state.current_size > 0
            && state.current_size.saturating_add(bytes.len() as u64) > self.max_file_bytes
        {
            state.file = None;
            rotate_log_files(&directory)?;
            let (file, size) = open_active_log_file(&directory)?;
            state.file = Some(file);
            state.current_size = size;
        }
        let Some(file) = state.file.as_mut() else {
            return Ok(bytes.len());
        };
        match file.write_all(bytes) {
            Ok(()) => {
                state.current_size = state.current_size.saturating_add(bytes.len() as u64);
                Ok(bytes.len())
            }
            Err(error) => {
                state.file = None;
                state.current_size = 0;
                Err(error)
            }
        }
    }

    fn flush(&self) -> io::Result<()> {
        let mut state = self
            .state
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        if let Some(file) = state.file.as_mut() {
            file.flush()?;
        }
        Ok(())
    }
}

#[derive(Clone)]
struct RotatingLogMakeWriter {
    sink: Arc<RotatingLogSink>,
}

struct RotatingLogWriterHandle {
    sink: Arc<RotatingLogSink>,
}

impl<'a> MakeWriter<'a> for RotatingLogMakeWriter {
    type Writer = RotatingLogWriterHandle;

    fn make_writer(&'a self) -> Self::Writer {
        RotatingLogWriterHandle {
            sink: Arc::clone(&self.sink),
        }
    }
}

impl io::Write for RotatingLogWriterHandle {
    fn write(&mut self, buf: &[u8]) -> io::Result<usize> {
        let _ = self.sink.write_bytes(buf);
        Ok(buf.len())
    }

    fn flush(&mut self) -> io::Result<()> {
        let _ = self.sink.flush();
        Ok(())
    }
}

fn ensure_private_directory(directory: &Path) -> io::Result<()> {
    match fs::symlink_metadata(directory) {
        Ok(metadata) if metadata.file_type().is_symlink() || !metadata.is_dir() => {
            return Err(io::Error::other("log path is not a directory"));
        }
        Ok(_) => {}
        Err(error) if error.kind() == io::ErrorKind::NotFound => {
            DirBuilder::new()
                .recursive(true)
                .mode(0o700)
                .create(directory)?;
        }
        Err(error) => return Err(error),
    }
    fs::set_permissions(directory, fs::Permissions::from_mode(0o700))
}

fn open_active_log_file(directory: &Path) -> io::Result<(File, u64)> {
    ensure_private_directory(directory)?;
    let path = directory.join(LOG_FILE_NAME);
    if let Ok(metadata) = fs::symlink_metadata(&path)
        && (metadata.file_type().is_symlink() || !metadata.is_file())
    {
        return Err(io::Error::other("log file path is not a regular file"));
    }
    let file = OpenOptions::new()
        .create(true)
        .append(true)
        .mode(0o600)
        .open(&path)?;
    fs::set_permissions(&path, fs::Permissions::from_mode(0o600))?;
    let size = file.metadata()?.len();
    Ok((file, size))
}

fn rotate_log_files(directory: &Path) -> io::Result<()> {
    for archive in (1..=MAX_LOG_ARCHIVES).rev() {
        let target = directory.join(format!("{LOG_FILE_NAME}.{archive}"));
        if archive == MAX_LOG_ARCHIVES {
            remove_if_exists(&target)?;
            continue;
        }
        let next = directory.join(format!("{LOG_FILE_NAME}.{}", archive + 1));
        rename_if_exists(&target, &next)?;
    }
    let active = directory.join(LOG_FILE_NAME);
    let first_archive = directory.join(format!("{LOG_FILE_NAME}.1"));
    rename_if_exists(&active, &first_archive)
}

fn remove_if_exists(path: &Path) -> io::Result<()> {
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error),
    }
}

fn rename_if_exists(from: &Path, to: &Path) -> io::Result<()> {
    match fs::rename(from, to) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error),
    }
}

struct DiagnosticEventBuffer {
    capacity: usize,
    events: Mutex<VecDeque<DiagnosticEvent>>,
}

impl DiagnosticEventBuffer {
    fn new(capacity: usize) -> Self {
        Self {
            capacity,
            events: Mutex::new(VecDeque::with_capacity(capacity)),
        }
    }

    fn push(&self, event: DiagnosticEvent) {
        let mut events = self
            .events
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        while events.len() >= self.capacity {
            events.pop_front();
        }
        events.push_back(event);
    }

    fn snapshot(&self) -> Vec<DiagnosticEvent> {
        self.events
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .iter()
            .cloned()
            .collect()
    }

    fn clear(&self) {
        self.events
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clear();
    }
}

struct DiagnosticEventLayer {
    buffer: Arc<DiagnosticEventBuffer>,
}

impl<S: Subscriber> Layer<S> for DiagnosticEventLayer {
    fn on_event(&self, event: &Event<'_>, _ctx: Context<'_, S>) {
        let metadata = event.metadata();
        let level = match *metadata.level() {
            Level::ERROR => "error",
            Level::WARN => "warn",
            _ => return,
        };
        let target = metadata.target();
        if !target.starts_with("codex_desktop_lib") && !target.starts_with("codex_desktop_linux") {
            return;
        }

        let mut visitor = DiagnosticFieldVisitor::default();
        event.record(&mut visitor);

        let component = normalize_component(target);
        let event_name = visitor
            .explicit_event
            .or(visitor.message)
            .map(|text| normalize_snake_case(&text))
            .filter(|text| !text.is_empty())
            .unwrap_or_else(|| "diagnostic_event".to_owned());

        self.buffer.push(DiagnosticEvent {
            timestamp_ms: unix_timestamp_ms(),
            level,
            component,
            event: event_name,
            fields: visitor.fields,
        });
    }
}

#[derive(Default)]
struct DiagnosticFieldVisitor {
    message: Option<String>,
    explicit_event: Option<String>,
    fields: BTreeMap<String, String>,
}

impl DiagnosticFieldVisitor {
    fn record_pair(&mut self, name: &str, value: String) {
        if name == "message" {
            self.message = Some(value);
            return;
        }
        if name == "event" {
            self.explicit_event = Some(value);
            return;
        }
        if self.fields.len() >= MAX_DIAGNOSTIC_FIELDS && !self.fields.contains_key(name) {
            return;
        }
        let sanitized = if looks_sensitive_payload_field(name) || looks_sensitive_text(&value) {
            REDACTED_VALUE.to_owned()
        } else {
            sanitize_field_value(&value)
        };
        if !sanitized.is_empty() {
            self.fields.insert(name.to_owned(), sanitized);
        }
    }
}

impl Visit for DiagnosticFieldVisitor {
    fn record_str(&mut self, field: &Field, value: &str) {
        self.record_pair(field.name(), value.to_owned());
    }

    fn record_i64(&mut self, field: &Field, value: i64) {
        self.record_pair(field.name(), value.to_string());
    }

    fn record_u64(&mut self, field: &Field, value: u64) {
        self.record_pair(field.name(), value.to_string());
    }

    fn record_bool(&mut self, field: &Field, value: bool) {
        self.record_pair(field.name(), value.to_string());
    }

    fn record_f64(&mut self, field: &Field, value: f64) {
        self.record_pair(field.name(), value.to_string());
    }

    fn record_debug(&mut self, field: &Field, value: &dyn fmt::Debug) {
        self.record_pair(field.name(), format!("{value:?}"));
    }
}

fn normalize_component(target: &str) -> String {
    let trimmed = target
        .strip_prefix("codex_desktop_lib::")
        .or_else(|| target.strip_prefix("codex_desktop_linux::"))
        .unwrap_or("app");
    if trimmed.is_empty() {
        "app".to_owned()
    } else {
        trimmed.to_owned()
    }
}

fn normalize_snake_case(input: &str) -> String {
    let mut output = String::new();
    let mut previous_underscore = true;
    for character in input.chars() {
        if character.is_ascii_alphanumeric() {
            output.push(character.to_ascii_lowercase());
            previous_underscore = false;
        } else if !previous_underscore {
            output.push('_');
            previous_underscore = true;
        }
        if output.len() >= MAX_DIAGNOSTIC_EVENT_NAME_CHARS {
            break;
        }
    }
    output.trim_end_matches('_').to_owned()
}

fn sanitize_field_value(value: &str) -> String {
    let cleaned = value
        .chars()
        .map(|character| match character {
            '\n' | '\r' | '\t' => ' ',
            other if other.is_control() => ' ',
            other => other,
        })
        .collect::<String>();
    let trimmed = cleaned.trim();
    if trimmed.chars().count() <= MAX_DIAGNOSTIC_VALUE_CHARS {
        return trimmed.to_owned();
    }
    let truncated = trimmed
        .chars()
        .take(MAX_DIAGNOSTIC_VALUE_CHARS)
        .collect::<String>();
    format!("{truncated}...")
}

fn unix_timestamp_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .try_into()
        .unwrap_or(u64::MAX)
}

#[cfg(test)]
mod tests {
    use std::{fs, os::unix::fs::PermissionsExt as _, sync::Arc};

    use tracing_subscriber::layer::SubscriberExt as _;

    use super::{
        DiagnosticEventBuffer, DiagnosticEventLayer, LOG_FILE_NAME, REDACTED_VALUE,
        RotatingLogSink, normalize_snake_case, read_system_diagnostics,
    };

    #[test]
    fn exposes_only_fixed_non_sensitive_environment_summary() {
        let report = serde_json::to_value(read_system_diagnostics()).unwrap();
        let expected_client_version = std::env::var("CODEX_DESKTOP_VERSION")
            .unwrap_or_else(|_| env!("CARGO_PKG_VERSION").to_owned());
        assert_eq!(report.as_object().unwrap().len(), 8);
        assert_eq!(report["clientVersion"], expected_client_version);
        assert!(report["recentEvents"].is_array());
        let protocol_baseline = report["protocolBaseline"].as_str().unwrap();
        assert!(!protocol_baseline.is_empty());
        assert!(!protocol_baseline.contains(['\n', '\r']));
    }

    #[test]
    fn rotates_log_files_with_private_permissions_and_resets_after_clear() {
        let directory = std::env::temp_dir().join(format!(
            "codex-desktop-rotating-log-test-{}",
            uuid::Uuid::new_v4()
        ));
        let sink = RotatingLogSink::new(32);
        sink.configure_directory(directory.clone()).unwrap();

        let dir_mode = fs::metadata(&directory).unwrap().permissions().mode() & 0o777;
        assert_eq!(dir_mode, 0o700);

        sink.write_bytes(b"01234567890123456789012345\n").unwrap();
        sink.write_bytes(b"aaaaaaaaaaaaaaaaaaaaaaaaaa\n").unwrap();
        sink.write_bytes(b"bbbbbbbbbbbbbbbbbbbbbbbbbb\n").unwrap();
        sink.write_bytes(b"cccccccccccccccccccccccccc\n").unwrap();

        let active = directory.join(LOG_FILE_NAME);
        let archive_1 = directory.join(format!("{LOG_FILE_NAME}.1"));
        let archive_2 = directory.join(format!("{LOG_FILE_NAME}.2"));
        let archive_3 = directory.join(format!("{LOG_FILE_NAME}.3"));

        assert_eq!(
            fs::read_to_string(&active).unwrap(),
            "cccccccccccccccccccccccccc\n"
        );
        assert_eq!(
            fs::read_to_string(&archive_1).unwrap(),
            "bbbbbbbbbbbbbbbbbbbbbbbbbb\n"
        );
        assert_eq!(
            fs::read_to_string(&archive_2).unwrap(),
            "aaaaaaaaaaaaaaaaaaaaaaaaaa\n"
        );
        assert!(!archive_3.exists());

        let file_mode = fs::metadata(&active).unwrap().permissions().mode() & 0o777;
        assert_eq!(file_mode, 0o600);

        sink.reset_and_run(|| {
            fs::remove_file(&active)?;
            fs::remove_file(&archive_1)?;
            fs::remove_file(&archive_2)?;
            Ok(())
        })
        .unwrap();
        assert!(!active.exists());

        sink.write_bytes(b"after-clear\n").unwrap();
        assert_eq!(fs::read_to_string(&active).unwrap(), "after-clear\n");

        fs::remove_dir_all(directory).unwrap();
    }

    #[test]
    fn captures_only_warn_and_error_events_with_redaction_and_ring_bound() {
        let buffer = Arc::new(DiagnosticEventBuffer::new(3));
        let subscriber = tracing_subscriber::registry().with(DiagnosticEventLayer {
            buffer: Arc::clone(&buffer),
        });

        tracing::subscriber::with_default(subscriber, || {
            tracing::debug!(stage = "ignored", "debug event should not be captured");
            tracing::info!(stage = "ignored", "info event should not be captured");
            tracing::warn!(
                connection_id = "conn-1",
                access_token = "secret-token",
                detail = "Authorization: Bearer raw-secret",
                "first proxy failure"
            );
            tracing::error!(error_category = "io_other", "second failure");
            tracing::warn!(error_category = "timed_out", "third failure");
            tracing::error!(error_category = "protocol", "fourth failure");
        });

        let events = buffer.snapshot();
        assert_eq!(events.len(), 3);
        assert_eq!(events[0].event, "second_failure");
        assert_eq!(events[0].level, "error");
        assert_eq!(events[1].event, "third_failure");
        assert_eq!(events[1].level, "warn");
        assert_eq!(events[2].event, "fourth_failure");
        assert_eq!(events[2].component, "diagnostics::tests");

        buffer.clear();
        tracing::subscriber::with_default(
            tracing_subscriber::registry().with(DiagnosticEventLayer {
                buffer: Arc::clone(&buffer),
            }),
            || {
                tracing::warn!(
                    connection_id = "conn-2",
                    access_token = "secret-token",
                    detail = "Authorization: Bearer raw-secret",
                    "sensitive check"
                );
            },
        );
        let redacted = buffer.snapshot();
        assert_eq!(redacted.len(), 1);
        assert_eq!(redacted[0].fields["connection_id"], "conn-2");
        assert_eq!(redacted[0].fields["access_token"], REDACTED_VALUE);
        assert_eq!(redacted[0].fields["detail"], REDACTED_VALUE);
    }

    #[test]
    fn normalizes_event_names_to_snake_case() {
        assert_eq!(
            normalize_snake_case("HTTP CONNECT proxy tunnel failed!"),
            "http_connect_proxy_tunnel_failed"
        );
    }
}
