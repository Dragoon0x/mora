import type { IDBPDatabase, IDBPTransaction } from "idb";
import type { MoraDBSchema } from "./db";

export const CURRENT_DB_VERSION = 1;

type Tx = IDBPTransaction<MoraDBSchema, ("projects" | "assets" | "keys" | "meta")[], "versionchange">;

/** Migrations are idempotent per version step. Each block runs only when the DB was below that version. */
export function runMigrations(
  db: IDBPDatabase<MoraDBSchema>,
  oldVersion: number,
  _tx: Tx,
): void {
  if (oldVersion < 1) {
    const projects = db.createObjectStore("projects", { keyPath: "id" });
    projects.createIndex("by-updatedAt", "updatedAt");

    const assets = db.createObjectStore("assets", { keyPath: "id" });
    assets.createIndex("by-projectId", "projectId");

    db.createObjectStore("keys", { keyPath: "provider" });

    db.createObjectStore("meta", { keyPath: "key" });
  }
  // Future: if (oldVersion < 2) { ... }
}
