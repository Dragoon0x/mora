import { getDB } from "./db";
import type { Asset } from "@/types/asset";
import { newAssetId } from "@/lib/id";

export interface NewAssetInput {
  projectId: string;
  blob: Blob;
  mime?: string;
  width?: number;
  height?: number;
  durationMs?: number;
  thumbnailBlob?: Blob;
}

export async function putAsset(input: NewAssetInput): Promise<Asset> {
  const asset: Asset = {
    id: newAssetId(),
    projectId: input.projectId,
    mime: input.mime ?? (input.blob.type || "application/octet-stream"),
    blob: input.blob,
    ...(input.width !== undefined ? { width: input.width } : {}),
    ...(input.height !== undefined ? { height: input.height } : {}),
    ...(input.durationMs !== undefined ? { durationMs: input.durationMs } : {}),
    ...(input.thumbnailBlob ? { thumbnailBlob: input.thumbnailBlob } : {}),
    createdAt: Date.now(),
  };
  const db = await getDB();
  await db.put("assets", asset);
  return asset;
}

export async function getAsset(id: string): Promise<Asset | undefined> {
  const db = await getDB();
  return db.get("assets", id);
}

export async function getAssetsByProject(projectId: string): Promise<Asset[]> {
  const db = await getDB();
  return db.getAllFromIndex("assets", "by-projectId", projectId);
}

export async function deleteAsset(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("assets", id);
}

/** Garbage-collect assets that aren't referenced by any node in their project. */
export async function gcOrphanedAssets(projectId: string, referencedIds: Set<string>): Promise<number> {
  const db = await getDB();
  const tx = db.transaction("assets", "readwrite");
  const idx = tx.store.index("by-projectId");
  let removed = 0;
  let cursor = await idx.openCursor(IDBKeyRange.only(projectId));
  while (cursor) {
    if (!referencedIds.has(cursor.value.id)) {
      await cursor.delete();
      removed++;
    }
    cursor = await cursor.continue();
  }
  await tx.done;
  return removed;
}

/**
 * Sweep every project: for each one, find assets that aren't referenced by any node
 * and delete them. Returns a summary (orphans removed, bytes reclaimed).
 */
export async function gcAllOrphans(): Promise<{ projectsScanned: number; orphansRemoved: number; bytesReclaimed: number }> {
  const db = await getDB();
  const projects = await db.getAll("projects");
  let removed = 0;
  let bytes = 0;
  for (const p of projects) {
    const referenced = new Set<string>();
    for (const n of p.nodes) {
      if (n.assetIds) for (const id of n.assetIds) referenced.add(id);
      if (typeof n.output === "string" && n.output.startsWith("a_")) referenced.add(n.output);
    }
    // Measure bytes before deleting
    const tx = db.transaction("assets", "readwrite");
    const idx = tx.store.index("by-projectId");
    let cursor = await idx.openCursor(IDBKeyRange.only(p.id));
    while (cursor) {
      if (!referenced.has(cursor.value.id)) {
        bytes += cursor.value.blob.size + (cursor.value.thumbnailBlob?.size ?? 0);
        await cursor.delete();
        removed++;
      }
      cursor = await cursor.continue();
    }
    await tx.done;
  }
  return { projectsScanned: projects.length, orphansRemoved: removed, bytesReclaimed: bytes };
}

/** Count orphaned assets across all projects without deleting them. */
export async function countOrphans(): Promise<{ count: number; bytes: number }> {
  const db = await getDB();
  const projects = await db.getAll("projects");
  let count = 0;
  let bytes = 0;
  for (const p of projects) {
    const referenced = new Set<string>();
    for (const n of p.nodes) {
      if (n.assetIds) for (const id of n.assetIds) referenced.add(id);
      if (typeof n.output === "string" && n.output.startsWith("a_")) referenced.add(n.output);
    }
    const tx = db.transaction("assets", "readonly");
    const idx = tx.store.index("by-projectId");
    let cursor = await idx.openCursor(IDBKeyRange.only(p.id));
    while (cursor) {
      if (!referenced.has(cursor.value.id)) {
        bytes += cursor.value.blob.size + (cursor.value.thumbnailBlob?.size ?? 0);
        count++;
      }
      cursor = await cursor.continue();
    }
    await tx.done;
  }
  return { count, bytes };
}
