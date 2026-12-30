import type { AppServerSessionDiagnostic } from "../appServer/session";

const MAX_DIAGNOSTIC_EVENTS = 50;
const THROTTLE_WINDOW_MS = 60_000;
const MAX_FIELDS_PER_EVENT = 16;
const MAX_COMPONENT_CHARS = 64;
const MAX_EVENT_CHARS = 96;
const MAX_FIELD_VALUE_CHARS = 160;
const REDACTED_VALUE = "[redacted]";

const SENSITIVE_FIELD_EXACT = new Set([
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "apikey",
  "openaiapikey",
  "authorization",
  "proxyauthorization",
  "cookie",
  "password",
  "passwd",
  "secret",
  "clientsecret",
  "privatekey",
  "secretkey",
  "signingkey",
  "accesskey",
  "bearertoken",
  "wstoken",
  "credential",
  "credentials",
  "jwt",
  "pat",
  "token",
]);

const SENSITIVE_FIELD_SUFFIXES = [
  "token",
  "password",
  "passwd",
  "secret",
  "authorization",
  "cookie",
  "credential",
  "credentials",
  "apikey",
  "accesskey",
  "privatekey",
  "secretkey",
  "signingkey",
] as const;

const SENSITIVE_VALUE_MARKERS = [
  "-----begin ",
  "authorization:",
  "proxy-authorization:",
  "cookie:",
  "set-cookie:",
  "bearer ",
  "basic ",
  "ssh-rsa ",
  "ssh-ed25519 ",
  "ecdsa-sha2-",
] as const;

export type DiagnosticEventLevel = "warn" | "error";

export interface DiagnosticEvent {
  readonly timestampMs: number;
  readonly level: DiagnosticEventLevel;
  readonly component: string;
  readonly event: string;
  readonly fields: Readonly<Record<string, string>>;
}

export interface RecordDiagnosticEventInput {
  readonly level: DiagnosticEventLevel;
  readonly component: string;
  readonly event: string;
  readonly fields?: Readonly<Record<string, string | number | boolean | null | undefined>>;
  readonly timestampMs?: number;
}

const events: DiagnosticEvent[] = [];
const lastRecordedByKey = new Map<string, number>();
const listeners = new Set<() => void>();

export function recordDiagnosticEvent(input: RecordDiagnosticEventInput): boolean {
  const timestampMs = input.timestampMs ?? Date.now();
  const component = sanitizeComponent(input.component);
  const event = normalizeSnakeCase(input.event);
  const fields = sanitizeFields(input.fields);
  const throttleKey = `${input.level}:${component}:${event}:${fields.error_category ?? fields.error_code ?? fields.validation_code ?? ""}`;
  const lastRecorded = lastRecordedByKey.get(throttleKey);
  if (lastRecorded !== undefined && timestampMs - lastRecorded < THROTTLE_WINDOW_MS) {
    return false;
  }

  lastRecordedByKey.set(throttleKey, timestampMs);
  pruneThrottleWindow(timestampMs);

  events.push(Object.freeze({
    timestampMs,
    level: input.level,
    component,
    event,
    fields: Object.freeze(fields),
  }));
  if (events.length > MAX_DIAGNOSTIC_EVENTS) {
    events.splice(0, events.length - MAX_DIAGNOSTIC_EVENTS);
  }
  notifyListeners();
  return true;
}

export function readDiagnosticEvents(): readonly DiagnosticEvent[] {
  return Object.freeze([...events]);
}

export function clearDiagnosticEvents(): void {
  const hadEvents = events.length > 0;
  events.length = 0;
  lastRecordedByKey.clear();
  if (hadEvents) {
    notifyListeners();
  }
}

export function subscribeDiagnosticEvents(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function recordAppServerSessionDiagnostic(
  diagnostic: AppServerSessionDiagnostic,
): boolean {
  if (diagnostic.source === "session") {
    const level: DiagnosticEventLevel =
      diagnostic.code === "transportFailure" ||
      diagnostic.code === "inboundQueueOverflow" ||
      diagnostic.code === "inboundProcessingFailed" ||
      diagnostic.code === "stateHandlerFailed"
        ? "error"
        : "warn";
    return recordDiagnosticEvent({
      level,
      component: "app_server_session",
      event: camelToSnakeCase(diagnostic.code),
      fields: { phase: diagnostic.phase },
    });
  }

  const rpc = diagnostic.diagnostic;
  const level: DiagnosticEventLevel =
    rpc.code === "write_failed" ||
    rpc.code === "notification_handler_failed" ||
    rpc.code === "server_request_handler_failed" ||
    rpc.code === "invalid_message" ||
    rpc.code === "invalid_response_result"
      ? "error"
      : "warn";
  return recordDiagnosticEvent({
    level,
    component: "rpc_router",
    event: rpc.code,
    fields: {
      direction: rpc.direction,
      epoch: rpc.epoch,
      method: rpc.method,
      rpc_code: rpc.errorCode,
      validation_code: rpc.validation?.code,
      validation_stage: rpc.validation?.stage,
    },
  });
}

export function classifyUnknownError(error: unknown): Readonly<Record<string, string>> {
  const fields: Record<string, string> = {};
  if (typeof error === "object" && error !== null) {
    if ("code" in error) {
      const code = error.code;
      if (typeof code === "number" && Number.isFinite(code)) {
        fields.error_code = String(code);
      } else if (typeof code === "string") {
        const sanitizedCode = sanitizeIdentifier(code, 64);
        if (sanitizedCode !== null) {
          fields.error_code = sanitizedCode;
        }
      }
    }
    if (error instanceof Error) {
      const sanitizedName = sanitizeIdentifier(error.name, 64);
      if (sanitizedName !== null) {
        fields.error_kind = sanitizedName;
      }
    }
  }
  if (Object.keys(fields).length === 0) {
    fields.error_category = typeof error === "string" ? "string_error" : "unknown_error";
  }
  return fields;
}

export function isSensitiveDiagnosticField(name: string): boolean {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (SENSITIVE_FIELD_EXACT.has(normalized)) {
    return true;
  }
  return SENSITIVE_FIELD_SUFFIXES.some((suffix) => normalized.endsWith(suffix));
}

function looksSensitiveValue(value: string): boolean {
  const lower = value.toLowerCase();
  if (SENSITIVE_VALUE_MARKERS.some((marker) => lower.includes(marker))) {
    return true;
  }
  for (const token of value.split(/[\s"',;(){}]+/)) {
    if (token.length === 0) continue;
    const lowerToken = token.toLowerCase();
    if (
      lowerToken.startsWith("sk-") ||
      lowerToken.startsWith("ghp_") ||
      lowerToken.startsWith("gho_") ||
      lowerToken.startsWith("github_pat_") ||
      lowerToken.startsWith("xoxb-") ||
      lowerToken.startsWith("xoxp-") ||
      token.startsWith("eyJ")
    ) {
      return true;
    }
    const separatorIndex = token.indexOf("=") >= 0 ? token.indexOf("=") : token.indexOf(":");
    if (separatorIndex > 0 && separatorIndex < token.length - 1) {
      const key = token.slice(0, separatorIndex);
      if (isSensitiveDiagnosticField(key)) {
        return true;
      }
    }
  }
  return false;
}

function sanitizeFields(
  fields: RecordDiagnosticEventInput["fields"],
): Record<string, string> {
  if (fields === undefined) return {};
  const result: Record<string, string> = {};
  let count = 0;
  for (const [key, rawValue] of Object.entries(fields)) {
    if (count >= MAX_FIELDS_PER_EVENT) break;
    if (rawValue === undefined || rawValue === null) continue;
    const safeKey = sanitizeIdentifier(key, 64);
    if (safeKey === null) continue;
    const text = String(rawValue).replace(/[\u0000-\u001f\u007f]/g, " ").trim();
    if (text.length === 0) continue;
    result[safeKey] = isSensitiveDiagnosticField(safeKey) || looksSensitiveValue(text)
      ? REDACTED_VALUE
      : text.length > MAX_FIELD_VALUE_CHARS
        ? `${text.slice(0, MAX_FIELD_VALUE_CHARS)}...`
        : text;
    count += 1;
  }
  return result;
}

function sanitizeComponent(value: string): string {
  const cleaned = value.trim().replace(/[^a-zA-Z0-9_.:/-]/g, "_").slice(0, MAX_COMPONENT_CHARS);
  return cleaned.length > 0 ? cleaned : "frontend";
}

function sanitizeIdentifier(value: string, maxLength: number): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) return null;
  if (!/^[a-zA-Z0-9_.:-]+$/.test(trimmed)) return null;
  return trimmed;
}

function camelToSnakeCase(value: string): string {
  return normalizeSnakeCase(value.replace(/([a-z0-9])([A-Z])/g, "$1_$2"));
}

function normalizeSnakeCase(value: string): string {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, MAX_EVENT_CHARS);
  return normalized.length > 0 ? normalized : "diagnostic_event";
}

function pruneThrottleWindow(nowMs: number): void {
  if (lastRecordedByKey.size <= MAX_DIAGNOSTIC_EVENTS * 2) return;
  for (const [key, recordedAt] of lastRecordedByKey) {
    if (nowMs - recordedAt >= THROTTLE_WINDOW_MS) {
      lastRecordedByKey.delete(key);
    }
  }
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}
