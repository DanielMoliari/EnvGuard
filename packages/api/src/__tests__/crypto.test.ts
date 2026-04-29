import { describe, it, expect } from "vitest";
import { encrypt, decrypt, hashToken, generateToken, timingSafeStringEqual } from "../lib/crypto.js";

const MASTER_KEY = "0000000000000000000000000000000000000000000000000000000000000000";

describe("encrypt / decrypt", () => {
  it("round-trips a plain string", () => {
    const plaintext = "super-secret-value";
    const { encryptedValue, iv } = encrypt(plaintext, MASTER_KEY);
    expect(decrypt(encryptedValue, iv, MASTER_KEY)).toBe(plaintext);
  });

  it("produces different ciphertext each call (random IV)", () => {
    const plaintext = "same value";
    const a = encrypt(plaintext, MASTER_KEY);
    const b = encrypt(plaintext, MASTER_KEY);
    expect(a.iv).not.toBe(b.iv);
    expect(a.encryptedValue).not.toBe(b.encryptedValue);
  });

  it("decrypts to the correct value after re-encryption", () => {
    const values = ["", "short", "a".repeat(65536)];
    for (const v of values) {
      const { encryptedValue, iv } = encrypt(v, MASTER_KEY);
      expect(decrypt(encryptedValue, iv, MASTER_KEY)).toBe(v);
    }
  });

  it("throws on tampered ciphertext", () => {
    const { encryptedValue, iv } = encrypt("original", MASTER_KEY);
    const tampered = encryptedValue.slice(0, -2) + "00";
    expect(() => decrypt(tampered, iv, MASTER_KEY)).toThrow();
  });

  it("throws on wrong master key", () => {
    const { encryptedValue, iv } = encrypt("value", MASTER_KEY);
    const wrongKey = "1111111111111111111111111111111111111111111111111111111111111111";
    expect(() => decrypt(encryptedValue, iv, wrongKey)).toThrow();
  });
});

describe("hashToken", () => {
  it("returns a 64-char hex string", () => {
    expect(hashToken("any-raw-token")).toMatch(/^[a-f0-9]{64}$/);
  });

  it("is deterministic", () => {
    expect(hashToken("token")).toBe(hashToken("token"));
  });

  it("different inputs produce different hashes", () => {
    expect(hashToken("a")).not.toBe(hashToken("b"));
  });
});

describe("generateToken", () => {
  it("returns a hex string of the correct length", () => {
    const token = generateToken(32);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
  });

  it("produces unique tokens", () => {
    const tokens = new Set(Array.from({ length: 100 }, () => generateToken(32)));
    expect(tokens.size).toBe(100);
  });
});

describe("timingSafeStringEqual", () => {
  it("returns true for equal strings", () => {
    expect(timingSafeStringEqual("abc", "abc")).toBe(true);
  });

  it("returns false for different strings of same length", () => {
    expect(timingSafeStringEqual("abc", "abd")).toBe(false);
  });

  it("returns false for different lengths", () => {
    expect(timingSafeStringEqual("abc", "abcd")).toBe(false);
  });
});
