export type JsonTokenKind =
  | "key"
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "punctuation"
  | "plain";

export interface JsonToken {
  readonly kind: JsonTokenKind;
  readonly text: string;
}

export type JsonTokenLines = readonly (readonly JsonToken[])[];

const SENSITIVE_KEY_PATTERN =
  /token|password|secret|authorization|cookie|private.?key|api.?key|credential/iu;

const REDACTED_VALUE = "••••••";

const JSON_NUMBER_PATTERN =
  /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/u;

export function redactSensitive(value: unknown): unknown {
  return redactValue(value, new WeakSet<object>());
}

function redactValue(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    return "[Circular]";
  }
  seen.add(value);
  if (Array.isArray(value)) {
    const result = value.map((item) => redactValue(item, seen));
    seen.delete(value);
    return result;
  }
  const result = Object.fromEntries(
    Object.entries(value).map(([key, nested]) => [
      key,
      SENSITIVE_KEY_PATTERN.test(key)
        ? REDACTED_VALUE
        : redactValue(nested, seen),
    ]),
  );
  seen.delete(value);
  return result;
}

export function formatJsonPayload(
  value: unknown,
  options?: { readonly redact?: boolean },
): string {
  const shouldRedact = options?.redact ?? true;
  const normalized = shouldRedact ? redactSensitive(value) : value;
  try {
    return JSON.stringify(normalized, null, 2) ?? "null";
  } catch {
    return String(normalized);
  }
}

export function tokenizeJsonLines(source: string): JsonTokenLines {
  const normalized = source.replace(/\r\n?/gu, "\n");
  const lines: JsonToken[][] = [[]];
  let currentLine = lines[0]!;
  let index = 0;

  const pushToken = (kind: JsonTokenKind, text: string) => {
    if (text.length === 0) {
      return;
    }
    const previous = currentLine.at(-1);
    if (kind === "plain" && previous?.kind === "plain") {
      currentLine[currentLine.length - 1] = {
        kind: "plain",
        text: previous.text + text,
      };
      return;
    }
    currentLine.push({ kind, text });
  };

  while (index < normalized.length) {
    const char = normalized[index]!;

    if (char === "\n") {
      currentLine = [];
      lines.push(currentLine);
      index += 1;
      continue;
    }

    if (char === "\"") {
      const end = scanJsonStringEnd(normalized, index);
      const tokenText = normalized.slice(index, end);
      const isKey = isFollowedByColon(normalized, end);
      pushToken(isKey ? "key" : "string", tokenText);
      index = end;
      continue;
    }

    if (
      char === "{" ||
      char === "}" ||
      char === "[" ||
      char === "]" ||
      char === ":" ||
      char === ","
    ) {
      pushToken("punctuation", char);
      index += 1;
      continue;
    }

    if (char === "-" || (char >= "0" && char <= "9")) {
      const match = JSON_NUMBER_PATTERN.exec(normalized.slice(index));
      if (match !== null) {
        const end = index + match[0].length;
        if (isTokenBoundary(normalized[end])) {
          pushToken("number", match[0]);
          index = end;
          continue;
        }
      }
    }

    if (
      normalized.startsWith("true", index) &&
      isTokenBoundary(normalized[index + 4])
    ) {
      pushToken("boolean", "true");
      index += 4;
      continue;
    }

    if (
      normalized.startsWith("false", index) &&
      isTokenBoundary(normalized[index + 5])
    ) {
      pushToken("boolean", "false");
      index += 5;
      continue;
    }

    if (
      normalized.startsWith("null", index) &&
      isTokenBoundary(normalized[index + 4])
    ) {
      pushToken("null", "null");
      index += 4;
      continue;
    }

    pushToken("plain", char);
    index += 1;
  }

  return lines;
}

function scanJsonStringEnd(source: string, start: number): number {
  let cursor = start + 1;
  while (cursor < source.length) {
    const char = source[cursor]!;
    if (char === "\\") {
      cursor += cursor + 1 < source.length ? 2 : 1;
      continue;
    }
    if (char === "\"") {
      return cursor + 1;
    }
    if (char === "\n") {
      return cursor;
    }
    cursor += 1;
  }
  return cursor;
}

function isFollowedByColon(source: string, index: number): boolean {
  let cursor = index;
  while (cursor < source.length) {
    const char = source[cursor]!;
    if (char === " " || char === "\t") {
      cursor += 1;
      continue;
    }
    return char === ":";
  }
  return false;
}

function isTokenBoundary(char: string | undefined): boolean {
  return (
    char === undefined ||
    char === " " ||
    char === "\t" ||
    char === "\n" ||
    char === "," ||
    char === "}" ||
    char === "]" ||
    char === ":"
  );
}
