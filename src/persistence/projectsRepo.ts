import { getDB } from "./db";
import type { Project, ProjectSummary } from "@/types/project";
import { CURRENT_PROJECT_SCHEMA_VERSION } from "@/types/project";
import { newProjectId } from "@/lib/id";

export async function listProjects(): Promise<ProjectSummary[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex("projects", "by-updatedAt");
  return all
    .map((p) => ({
      id: p.id,
      name: p.name,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      nodeCount: p.nodes.length,
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<Project | undefined> {
  const db = await getDB();
  return db.get("projects", id);
}

export async function createProject(name: string): Promise<Project> {
  const now = Date.now();
  const project: Project = {
    id: newProjectId(),
    name: name.trim() || "Untitled",
    createdAt: now,
    updatedAt: now,
    nodes: [],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
  };
  const db = await getDB();
  await db.put("projects", project);
  return project;
}

export async function saveProject(project: Project): Promise<void> {
  const db = await getDB();
  await db.put("projects", { ...project, updatedAt: Date.now() });
}

export async function renameProject(id: string, name: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction("projects", "readwrite");
  const existing = await tx.store.get(id);
  if (!existing) {
    await tx.done;
    throw new Error(`Project not found: ${id}`);
  }
  const trimmed = name.trim() || "Untitled";
  await tx.store.put({ ...existing, name: trimmed, updatedAt: Date.now() });
  await tx.done;
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["projects", "assets"], "readwrite");
  await tx.objectStore("projects").delete(id);
  // Cascade: nuke any assets owned by this project.
  const assetIndex = tx.objectStore("assets").index("by-projectId");
  let cursor = await assetIndex.openCursor(IDBKeyRange.only(id));
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function duplicateProject(id: string): Promise<Project> {
  const original = await getProject(id);
  if (!original) throw new Error(`Project not found: ${id}`);
  const copy: Project = {
    ...original,
    id: newProjectId(),
    name: `${original.name} (copy)`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  const db = await getDB();
  await db.put("projects", copy);
  return copy;
}
