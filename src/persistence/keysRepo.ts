import { getDB } from "./db";
import type { EncryptedAPIKey, ProviderId } from "@/types/apiKey";

export async function listKeys(): Promise<EncryptedAPIKey[]> {
  const db = await getDB();
  return db.getAll("keys");
}

export async function getKey(provider: ProviderId): Promise<EncryptedAPIKey | undefined> {
  const db = await getDB();
  return db.get("keys", provider);
}

export async function putKey(key: EncryptedAPIKey): Promise<void> {
  const db = await getDB();
  await db.put("keys", key);
}

export async function deleteKey(provider: ProviderId): Promise<void> {
  const db = await getDB();
  await db.delete("keys", provider);
}

export async function clearAllKeys(): Promise<void> {
  const db = await getDB();
  await db.clear("keys");
}
