import { describe, it, expect } from "vitest";
import { parseDotEnv, serializeDotEnv, diffEnvs } from "../lib/dotenv.js";

describe("parseDotEnv", () => {
  it("parses simple key=value pairs", () => {
    const result = parseDotEnv("FOO=bar\nBAZ=qux");
    expect(result).toEqual([
      { key: "FOO", value: "bar" },
      { key: "BAZ", value: "qux" },
    ]);
  });

  it("strips comments and blank lines", () => {
    const result = parseDotEnv("# comment\n\nFOO=bar\n  \n");
    expect(result).toEqual([{ key: "FOO", value: "bar" }]);
  });

  it("handles double-quoted values", () => {
    expect(parseDotEnv('KEY="hello world"')).toEqual([{ key: "KEY", value: "hello world" }]);
  });

  it("handles single-quoted values", () => {
    expect(parseDotEnv("KEY='hello world'")).toEqual([{ key: "KEY", value: "hello world" }]);
  });

  it("handles empty value", () => {
    expect(parseDotEnv("KEY=")).toEqual([{ key: "KEY", value: "" }]);
  });

  it("handles value with equals sign", () => {
    expect(parseDotEnv("KEY=foo=bar")).toEqual([{ key: "KEY", value: "foo=bar" }]);
  });

  it("returns empty array for empty input", () => {
    expect(parseDotEnv("")).toEqual([]);
  });

  it("skips lines without equals sign", () => {
    expect(parseDotEnv("NOEQUALSSIGN\nFOO=bar")).toEqual([{ key: "FOO", value: "bar" }]);
  });
});

describe("serializeDotEnv", () => {
  it("serializes plain entries", () => {
    const out = serializeDotEnv([{ key: "FOO", value: "bar" }]);
    expect(out).toBe("FOO=bar\n");
  });

  it("quotes values with spaces", () => {
    const out = serializeDotEnv([{ key: "FOO", value: "hello world" }]);
    expect(out).toBe('FOO="hello world"\n');
  });

  it("round-trips through parse and serialize", () => {
    const entries = [
      { key: "A", value: "simple" },
      { key: "B", value: "with spaces" },
      { key: "C", value: "" },
    ];
    const serialized = serializeDotEnv(entries);
    const parsed = parseDotEnv(serialized);
    expect(parsed).toEqual(entries);
  });
});

describe("diffEnvs", () => {
  const left = [
    { key: "SHARED", value: "same" },
    { key: "CHANGED", value: "old" },
    { key: "REMOVED", value: "gone" },
  ];
  const right = [
    { key: "SHARED", value: "same" },
    { key: "CHANGED", value: "new" },
    { key: "ADDED", value: "fresh" },
  ];

  it("detects added keys", () => {
    const { added } = diffEnvs(left, right);
    expect(added).toEqual([{ key: "ADDED", value: "fresh" }]);
  });

  it("detects removed keys", () => {
    const { removed } = diffEnvs(left, right);
    expect(removed).toEqual([{ key: "REMOVED", value: "gone" }]);
  });

  it("detects changed values", () => {
    const { changed } = diffEnvs(left, right);
    expect(changed).toEqual([{ key: "CHANGED", from: "old", to: "new" }]);
  });

  it("detects unchanged keys", () => {
    const { unchanged } = diffEnvs(left, right);
    expect(unchanged).toEqual([{ key: "SHARED", value: "same" }]);
  });

  it("returns all empty arrays for identical inputs", () => {
    const { added, removed, changed } = diffEnvs(left, left);
    expect(added).toHaveLength(0);
    expect(removed).toHaveLength(0);
    expect(changed).toHaveLength(0);
  });
});
