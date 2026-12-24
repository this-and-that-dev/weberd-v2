import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const VERSION = "v1";

function readEnv(env) {
  return env ?? process.env;
}

function readEncryptionKey(env) {
  const key = Buffer.from(readEnv(env).USER_PII_ENCRYPTION_KEY ?? "", "base64");

  if (key.length !== 32) {
    throw new Error("USER_PII_ENCRYPTION_KEY must be a 32-byte base64 string.");
  }

  return key;
}

function readHashKey(env) {
  const key = readEnv(env).USER_PII_HASH_KEY;

  if (!key) {
    throw new Error("USER_PII_HASH_KEY is required.");
  }

  return key;
}

export function normalizeEmail(value) {
  return String(value).trim().toLowerCase();
}

export function normalizePhoneNumber(value) {
  return String(value).trim();
}

export function encryptUserPii(value, env) {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, readEncryptionKey(env), iv, { authTagLength: TAG_LENGTH });
  const ciphertext = Buffer.concat([cipher.update(String(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(":");
}

export function decryptUserPii(encryptedValue, env) {
  const [version, ivText, tagText, ciphertextText] = String(encryptedValue).split(":");

  if (version !== VERSION || !ivText || !tagText || !ciphertextText) {
    throw new Error("Unsupported encrypted user PII format.");
  }

  const decipher = createDecipheriv(ALGORITHM, readEncryptionKey(env), Buffer.from(ivText, "base64url"), {
    authTagLength: TAG_LENGTH,
  });
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));

  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextText, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export function getUserPiiHash(value, env) {
  return createHmac("sha256", readHashKey(env)).update(String(value), "utf8").digest("hex");
}
