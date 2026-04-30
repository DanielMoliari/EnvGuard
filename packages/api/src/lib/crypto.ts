import {
  createCipheriv,
  createDecipheriv,
  createHash,
  pbkdf2Sync,
  randomBytes,
  timingSafeEqual,
} from "crypto";

const ALGORITHM = "aes-256-gcm" as const;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const KEY_BYTES = 32;
const PBKDF2_ITERATIONS = 100_000;

function deriveKey(masterKey: string): Buffer {
  // Salt is static per deployment by design — real entropy comes from the per-encrypt IV below.
  // Varying the salt would mean re-deriving a different key each call, which breaks decryption.
  const saltSource = masterKey.length >= 32 ? masterKey.slice(0, 32) : masterKey.padEnd(32, "0");
  const salt = Buffer.from(saltSource, "utf8");
  return pbkdf2Sync(masterKey, salt, PBKDF2_ITERATIONS, KEY_BYTES, "sha256");
}

export interface EncryptResult {
  encryptedValue: string;
  iv: string;
}

export function encrypt(plaintext: string, masterKey: string): EncryptResult {
  const key = deriveKey(masterKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Layout: [authTag (16 bytes)][ciphertext]
  const combined = Buffer.concat([authTag, ciphertext]);

  return {
    encryptedValue: combined.toString("hex"),
    iv: iv.toString("hex"),
  };
}

export function decrypt(encryptedValue: string, iv: string, masterKey: string): string {
  const key = deriveKey(masterKey);
  const combined = Buffer.from(encryptedValue, "hex");
  const ivBuffer = Buffer.from(iv, "hex");

  if (combined.length < AUTH_TAG_BYTES) {
    throw new Error("Invalid encrypted value: too short");
  }

  const authTag = combined.subarray(0, AUTH_TAG_BYTES);
  const ciphertext = combined.subarray(AUTH_TAG_BYTES);

  const decipher = createDecipheriv(ALGORITHM, key, ivBuffer);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

export function generatePin(digits = 6): string {
  const max = Math.pow(10, digits);
  const pin = randomBytes(4).readUInt32BE(0) % max;
  return pin.toString().padStart(digits, "0");
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}
