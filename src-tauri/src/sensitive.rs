const SENSITIVE_EXACT_SEGMENTS: &[&str] = &[
    "auth",
    "authorization",
    "cookie",
    "credential",
    "credentials",
    "jwt",
    "key",
    "pat",
    "password",
    "passwd",
    "secret",
    "session",
    "token",
];

const SENSITIVE_COMPACT_MARKERS: &[&str] = &[
    "authorization",
    "bearer",
    "cookie",
    "credential",
    "password",
    "passwd",
    "secret",
    "session",
    "token",
    "apikey",
    "accesskey",
    "privatekey",
    "secretkey",
    "signingkey",
];

const SENSITIVE_PAYLOAD_EXACT_NAMES: &[&str] = &[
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
];

const SENSITIVE_PAYLOAD_SUFFIXES: &[&str] = &[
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
];

fn normalize_ascii_alphanumeric(name: &str) -> String {
    let bytes = name
        .bytes()
        .filter(u8::is_ascii_alphanumeric)
        .map(|byte| byte.to_ascii_lowercase())
        .collect::<Vec<_>>();
    String::from_utf8(bytes).expect("an ASCII-only identifier must always be valid UTF-8")
}

pub(crate) fn looks_sensitive_identifier(name: &str) -> bool {
    let has_sensitive_part = name
        .split(|character: char| !character.is_ascii_alphanumeric())
        .filter(|part| !part.is_empty())
        .any(|part| {
            let lower = part.to_ascii_lowercase();
            SENSITIVE_EXACT_SEGMENTS.contains(&lower.as_str())
        });
    if has_sensitive_part {
        return true;
    }

    let compact_name = normalize_ascii_alphanumeric(name);
    SENSITIVE_COMPACT_MARKERS
        .iter()
        .any(|marker| compact_name.contains(marker))
}

/// 针对结构化协议载荷与诊断字段的脱敏判定，避免误伤 `tokenUsage`、`totalTokens` 等用量指标。
pub(crate) fn looks_sensitive_payload_field(name: &str) -> bool {
    let normalized = normalize_ascii_alphanumeric(name);
    SENSITIVE_PAYLOAD_EXACT_NAMES.contains(&normalized.as_str())
        || SENSITIVE_PAYLOAD_SUFFIXES
            .iter()
            .any(|suffix| normalized.ends_with(suffix))
}

pub(crate) fn looks_sensitive_environment_name(name: &str) -> bool {
    name.eq_ignore_ascii_case("SSH_AUTH_SOCK") || looks_sensitive_identifier(name)
}

/// 判断自由文本行（如子进程 stderr 摘要或诊断字段值）是否疑似包含认证凭据或密钥材料。
pub(crate) fn looks_sensitive_text(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    if [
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
    ]
    .iter()
    .any(|marker| lower.contains(marker))
    {
        return true;
    }

    for token in text.split(|character: char| {
        character.is_whitespace() || matches!(character, '"' | '\'' | ',' | ';' | '(' | ')' | '{' | '}')
    }) {
        if token.is_empty() {
            continue;
        }
        let lower_token = token.to_ascii_lowercase();
        if lower_token.starts_with("sk-")
            || lower_token.starts_with("ghp_")
            || lower_token.starts_with("gho_")
            || lower_token.starts_with("github_pat_")
            || lower_token.starts_with("xoxb-")
            || lower_token.starts_with("xoxp-")
            || token.starts_with("eyJ")
        {
            return true;
        }
        if let Some((key, value)) = token
            .split_once('=')
            .or_else(|| token.split_once(':'))
            && !value.is_empty()
            && looks_sensitive_payload_field(key)
        {
            return true;
        }
    }

    false
}

#[cfg(test)]
mod tests {
    use super::{
        looks_sensitive_environment_name, looks_sensitive_identifier,
        looks_sensitive_payload_field, looks_sensitive_text,
    };

    #[test]
    fn detects_segmented_and_compact_sensitive_identifiers() {
        for name in [
            "X-Auth",
            "Proxy-Authorization",
            "session_cookie",
            "OPENAI_API_KEY",
            "accessKey",
            "GITHUB_PAT",
            "jwt",
        ] {
            assert!(looks_sensitive_identifier(name), "{name}");
        }
        for name in ["Accept-Language", "CODEX_HOME", "MONKEY", "X-Trace-Mode"] {
            assert!(!looks_sensitive_identifier(name), "{name}");
        }
    }

    #[test]
    fn detects_sensitive_payload_fields_without_hiding_usage_metrics() {
        for name in [
            "accessToken",
            "Authorization",
            "client_secret",
            "Proxy-Authorization",
            "token",
            "refresh_token",
            "OPENAI_API_KEY",
            "session_cookie",
            "privateKey",
            "credentials",
        ] {
            assert!(looks_sensitive_payload_field(name), "{name}");
        }
        for name in [
            "tokenUsage",
            "totalTokens",
            "inputTokens",
            "outputTokens",
            "sessionId",
            "Accept-Language",
            "error_category",
        ] {
            assert!(!looks_sensitive_payload_field(name), "{name}");
        }
    }

    #[test]
    fn treats_ssh_agent_and_sensitive_identifiers_as_sensitive_environment() {
        assert!(looks_sensitive_environment_name("SSH_AUTH_SOCK"));
        assert!(looks_sensitive_environment_name("SERVICE_PASSWD"));
        assert!(!looks_sensitive_environment_name("RUST_LOG"));
    }

    #[test]
    fn detects_sensitive_freeform_text_lines() {
        for line in [
            "Authorization: Bearer abc123",
            "OPENAI_API_KEY=sk-test-123456",
            "-----BEGIN OPENSSH PRIVATE KEY-----",
            "failed with password=supersecret",
            "cookie: session=xyz",
            "jwt eyJhbGciOiJIUzI1NiJ9.payload.sig",
        ] {
            assert!(looks_sensitive_text(line), "{line}");
        }
        for line in [
            "Error: address already in use 127.0.0.1:8080",
            "codex app-server exited with code 1",
            "tokenUsage: 42",
        ] {
            assert!(!looks_sensitive_text(line), "{line}");
        }
    }
}
