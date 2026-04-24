/** PBKDF2 → AES-GCM-256 key. Iteration count is the OWASP-recommended minimum (2024). */
const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export function newSalt(): Uint8Array {
  const buf = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(buf);
  return buf;
}

export function newIv(): Uint8Array {
  const buf = new Uint8Array(IV_BYTES);
  crypto.getRandomValues(buf);
  return buf;
}

export async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const pwKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bufView(salt), iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    pwKey,
    { name: "AES-GCM", length: 256 },
    /* extractable */ true,
    ["encrypt", "decrypt"],
  );
}

/** Helper: BufferSource view that satisfies WebCrypto's strict typing. */
function bufView(u: Uint8Array): ArrayBuffer {
  // Slice to detach from any larger backing buffer so SubtleCrypto sees the exact bytes.
  return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
}

export const _testHelpers = { PBKDF2_ITERATIONS, SALT_BYTES, IV_BYTES };
