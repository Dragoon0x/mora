import { newIv } from "./keyDerivation";

export interface Ciphertext {
  ciphertext: ArrayBuffer;
  iv: Uint8Array;
}

export async function encryptString(key: CryptoKey, plaintext: string): Promise<Ciphertext> {
  const iv = newIv();
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: viewOf(iv) },
    key,
    new TextEncoder().encode(plaintext),
  );
  return { ciphertext, iv };
}

export async function decryptString(key: CryptoKey, ct: Ciphertext): Promise<string> {
  const buf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: viewOf(ct.iv) },
    key,
    ct.ciphertext,
  );
  return new TextDecoder().decode(buf);
}

function viewOf(u: Uint8Array): ArrayBuffer {
  return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
}
