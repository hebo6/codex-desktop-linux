import { describe, expect, it } from "vitest";

import {
  formatJsonPayload,
  redactSensitive,
  tokenizeJsonLines,
} from "./jsonPayload";

describe("jsonPayload", () => {
  it("递归脱敏敏感键名并保留普通字段", () => {
    const input = {
      query: "codex",
      token: "tok-1",
      nested: {
        api_key: "key-1",
        authorization: "Bearer secret",
        credential: "cred-1",
        privateKey: "pem",
        safe: 42,
      },
      items: [{ password: "pw", cookie: "sid=1", secret: "shh", ok: true }],
    };

    expect(redactSensitive(input)).toEqual({
      query: "codex",
      token: "••••••",
      nested: {
        api_key: "••••••",
        authorization: "••••••",
        credential: "••••••",
        privateKey: "••••••",
        safe: 42,
      },
      items: [{ password: "••••••", cookie: "••••••", secret: "••••••", ok: true }],
    });
  });

  it("安全处理循环引用", () => {
    const node: Record<string, unknown> = { name: "root" };
    node.self = node;

    expect(redactSensitive(node)).toEqual({
      name: "root",
      self: "[Circular]",
    });
  });

  it("精确分词 JSON 的 key、string、number、boolean、null 和标点且还原原文", () => {
    const source = formatJsonPayload({
      label: "hello \"world\": true",
      count: -12.5e3,
      enabled: true,
      disabled: false,
      empty: null,
      list: [0, 1],
    });

    const lines = tokenizeJsonLines(source);
    const reconstructed = lines
      .map((line) => line.map((token) => token.text).join(""))
      .join("\n");
    expect(reconstructed).toBe(source);

    const tokens = lines.flat();
    expect(tokens).toContainEqual({ kind: "key", text: "\"label\"" });
    expect(tokens).toContainEqual({ kind: "string", text: "\"hello \\\"world\\\": true\"" });
    expect(tokens).toContainEqual({ kind: "key", text: "\"count\"" });
    expect(tokens).toContainEqual({ kind: "number", text: "-12500" });
    expect(tokens).toContainEqual({ kind: "boolean", text: "true" });
    expect(tokens).toContainEqual({ kind: "boolean", text: "false" });
    expect(tokens).toContainEqual({ kind: "null", text: "null" });
    expect(tokens).toContainEqual({ kind: "punctuation", text: "{" });
    expect(tokens).toContainEqual({ kind: "punctuation", text: ":" });
    expect(tokens).toContainEqual({ kind: "punctuation", text: "," });
  });
});
