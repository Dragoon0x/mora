import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Project } from "@/types/project";
import type { Asset } from "@/types/asset";
import type { EncryptedAPIKey, ProviderId } from "@/types/apiKey";
import { runMigrations, CURRENT_DB_VERSION } from "./migrations";
import { log } from "@/lib/logger";

const DB_NAME = "mora";

export interface MoraDBSchema extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { "by-updatedAt": number };
  };
  assets: {
    key: string;
    value: Asset;
    indexes: { "by-projectId": string };
  };
  keys: {
    key: ProviderId;
    value: EncryptedAPIKey;
  };
  meta: {
    key: string;
    value: { key: string; value: unknown };
  };
}

export type MoraDB = IDBPDatabase<MoraDBSchema>;

let dbPromise: Promise<MoraDB> | null = null;

export function getDB(): Promise<MoraDB> {
  dbPromise ??= openDB<MoraDBSchema>(DB_NAME, CURRENT_DB_VERSION, {
    upgrade(db, oldVersion, newVersion, tx) {
      log.info(`migrating IndexedDB from v${oldVersion} → v${newVersion ?? CURRENT_DB_VERSION}`);
      runMigrations(db, oldVersion, tx);
    },
    blocked() {
      log.warn("IndexedDB upgrade blocked by another tab");
    },
    blocking() {
      log.warn("This tab is blocking another tab's IndexedDB upgrade");
    },
    terminated() {
      log.error("IndexedDB connection terminated unexpectedly");
      dbPromise = null;
    },
  });
  return dbPromise;
}

/** Test-only: reset the cached connection (does not delete the DB). */
export function _resetDBPromiseForTests(): void {
  dbPromise = null;
}

/** Try to make IndexedDB storage durable so the browser doesn't evict it. */
export async function requestPersistentStorage(): Promise<boolean> {
  const storage = (globalThis.navigator as Navigator | undefined)?.storage;
  if (!storage || typeof storage.persist !== "function") return false;
  try {
    return await storage.persist();
  } catch {
    return false;
  }
}

export async function getStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  const storage = (globalThis.navigator as Navigator | undefined)?.storage;
  if (!storage || typeof storage.estimate !== "function") return null;
  try {
    const est = await storage.estimate();
    return { usage: est.usage ?? 0, quota: est.quota ?? 0 };
  } catch {
    return null;
  }
}
