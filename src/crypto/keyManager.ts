import { deriveKey, newSalt } from "./keyDerivation";
import { encryptString, decryptString } from "./encryptDecrypt";
import {
  clearCachedKey,
  getCachedKey,
  persistToSession,
  setCachedKey,
  tryRestoreFromSession,
} from "./passphraseSession";
import { getMeta, setMeta, deleteMeta, META_KEYS } from "@/persistence/metaRepo";
import { getKey, putKey, deleteKey, clearAllKeys, listKeys } from "@/persistence/keysRepo";
import type { ProviderId } from "@/types/apiKey";

/** Stored in `meta` so we can verify a passphrase without storing it. */
const PROBE_PLAINTEXT = "mora.passphrase.probe.v1";
const META_PROBE = "encryption_probe";

interface SaltRow { saltB64: string }
interface ProbeRow { ciphertextB64: string; ivB64: string }

function b64encode(bytes: Uint8Array | ArrayBuffer): string {
  const u8 = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes;
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    s += String.fromCharCode(...u8.subarray(i, i + chunk));
  }
  return btoa(s);
}

function b64decode(s: string): Uint8Array {
  const bin = atob(s);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}

export async function hasPassphrase(): Promise<boolean> {
  const salt = await getMeta<SaltRow>(META_KEYS.ENCRYPTION_SALT);
  return salt !== undefined;
}

export function isUnlocked(): boolean {
  return getCachedKey() !== null;
}

/** First-time setup: generates salt, derives key, stores a probe. Marks the session unlocked. */
export async function setPassphrase(passphrase: string): Promise<void> {
  if (passphrase.length < 8) throw new Error("Passphrase must be at least 8 characters.");
  const salt = newSalt();
  const key = await deriveKey(passphrase, salt);
  setCachedKey(key);
  await setMeta(META_KEYS.ENCRYPTION_SALT, { saltB64: b64encode(salt) } satisfies SaltRow);
  // Store a probe encrypted with this key for future passphrase verification.
  const probe = await encryptString(key, PROBE_PLAINTEXT);
  await setMeta(META_PROBE, {
    ciphertextB64: b64encode(probe.ciphertext),
    ivB64: b64encode(probe.iv),
  } satisfies ProbeRow);
}

/** Try to unlock with a passphrase. Returns true on success; false if the passphrase is wrong. */
export async function unlockWithPassphrase(passphrase: string): Promise<boolean> {
  const salt = await getMeta<SaltRow>(META_KEYS.ENCRYPTION_SALT);
  const probe = await getMeta<ProbeRow>(META_PROBE);
  if (!salt || !probe) return false;
  const key = await deriveKey(passphrase, b64decode(salt.saltB64));
  try {
    const decrypted = await decryptString(key, {
      ciphertext: b64decode(probe.ciphertextB64).buffer.slice(0) as ArrayBuffer,
      iv: b64decode(probe.ivB64),
    });
    if (decrypted !== PROBE_PLAINTEXT) return false;
  } catch {
    return false;
  }
  setCachedKey(key);
  return true;
}

/** Re-import the derived key from sessionStorage if a previous session enabled "remember". */
export async function tryUnlockFromSession(): Promise<boolean> {
  return tryRestoreFromSession();
}

export function lock(): void {
  clearCachedKey();
}

export async function rememberSession(): Promise<void> {
  await persistToSession();
}

/** Encrypt + store an API key for `provider`. Throws if locked. */
export async function saveApiKey(provider: ProviderId, plaintext: string, proxyUrl?: string): Promise<void> {
  const key = getCachedKey();
  if (!key) throw new Error("mora is locked — unlock with your passphrase first.");
  const ct = await encryptString(key, plaintext);
  await putKey({
    provider,
    ciphertext: ct.ciphertext,
    iv: ct.iv,
    createdAt: Date.now(),
    ...(proxyUrl ? { proxyUrl } : {}),
  });
}

/** Decrypt and return the plaintext API key, or null if not present. Throws if locked. */
export async function loadApiKey(provider: ProviderId): Promise<string | null> {
  const key = getCachedKey();
  if (!key) throw new Error("mora is locked — unlock with your passphrase first.");
  const row = await getKey(provider);
  if (!row) return null;
  return decryptString(key, { ciphertext: row.ciphertext, iv: row.iv });
}

/** Returns just metadata (presence, createdAt, proxyUrl) without decrypting. Safe when locked. */
export async function listKeyMeta(): Promise<
  { provider: ProviderId; createdAt: number; proxyUrl?: string }[]
> {
  const rows = await listKeys();
  return rows.map((r) => ({
    provider: r.provider,
    createdAt: r.createdAt,
    ...(r.proxyUrl ? { proxyUrl: r.proxyUrl } : {}),
  }));
}

export async function removeApiKey(provider: ProviderId): Promise<void> {
  await deleteKey(provider);
}

export async function forgetEverything(): Promise<void> {
  await clearAllKeys();
  await deleteMeta(META_KEYS.ENCRYPTION_SALT);
  await deleteMeta(META_PROBE);
  clearCachedKey();
}
