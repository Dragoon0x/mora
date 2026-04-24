/**
 * In-memory + sessionStorage cache for the derived AES-GCM key.
 *
 * - In-memory cache holds the live CryptoKey (cleared on tab close).
 * - SessionStorage cache (opt-in) holds an exported JWK so the key survives reloads
 *   in the same tab without re-prompting for the passphrase.
 *
 * sessionStorage is per-tab and cleared on tab close — much safer than localStorage.
 */

const SESSION_STORAGE_KEY = "mora.derivedKey.jwk";
const SESSION_STORAGE_REMEMBER = "mora.rememberSession";

let inMemory: CryptoKey | null = null;

export function getCachedKey(): CryptoKey | null {
  return inMemory;
}

export function setCachedKey(key: CryptoKey): void {
  inMemory = key;
}

export function clearCachedKey(): void {
  inMemory = null;
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_REMEMBER);
  } catch {
    // sessionStorage may be unavailable (e.g. SSR/test) — ignore.
  }
}

/** Persist the current in-memory key to sessionStorage. Called when "remember session" is on. */
export async function persistToSession(): Promise<void> {
  if (!inMemory) return;
  try {
    const jwk = await crypto.subtle.exportKey("jwk", inMemory);
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(jwk));
    sessionStorage.setItem(SESSION_STORAGE_REMEMBER, "1");
  } catch {
    // ignore
  }
}

/** Try to restore the derived key from sessionStorage. Returns true on success. */
export async function tryRestoreFromSession(): Promise<boolean> {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return false;
    const jwk = JSON.parse(raw) as JsonWebKey;
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"],
    );
    inMemory = key;
    return true;
  } catch {
    return false;
  }
}

export function isSessionRemembered(): boolean {
  try {
    return sessionStorage.getItem(SESSION_STORAGE_REMEMBER) === "1";
  } catch {
    return false;
  }
}
