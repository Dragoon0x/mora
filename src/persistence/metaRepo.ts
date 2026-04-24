import { getDB } from "./db";

export async function getMeta<T = unknown>(key: string): Promise<T | undefined> {
  const db = await getDB();
  const row = await db.get("meta", key);
  return row ? (row.value as T) : undefined;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put("meta", { key, value });
}

export async function deleteMeta(key: string): Promise<void> {
  const db = await getDB();
  await db.delete("meta", key);
}

export const META_KEYS = {
  ENCRYPTION_SALT: "encryption_salt",
  LAST_OPENED_PROJECT: "last_opened_project",
  THEME: "theme",
} as const;
