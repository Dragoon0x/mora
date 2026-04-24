import type { Project } from "@/types/project";
import { CURRENT_PROJECT_SCHEMA_VERSION } from "@/types/project";
import { getProject, saveProject } from "./projectsRepo";
import { getAssetsByProject, putAsset } from "./assetsRepo";
import { newProjectId } from "@/lib/id";

const FILE_FORMAT_VERSION = 1;
const FILE_MAGIC = "mora.project";

interface SerializedAsset {
  id: string;
  mime: string;
  width?: number;
  height?: number;
  durationMs?: number;
  base64: string;
  thumbnailBase64?: string;
}

interface MoraFile {
  magic: typeof FILE_MAGIC;
  fileVersion: number;
  exportedAt: number;
  project: Omit<Project, "schemaVersion"> & { schemaVersion: number };
  assets: SerializedAsset[];
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBlob(b64: string, mime: string): Blob {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function exportProject(projectId: string): Promise<Blob> {
  const project = await getProject(projectId);
  if (!project) throw new Error(`Project not found: ${projectId}`);
  const assets = await getAssetsByProject(projectId);

  const serializedAssets: SerializedAsset[] = await Promise.all(
    assets.map(async (a) => {
      const asset: SerializedAsset = {
        id: a.id,
        mime: a.mime,
        base64: await blobToBase64(a.blob),
      };
      if (a.width !== undefined) asset.width = a.width;
      if (a.height !== undefined) asset.height = a.height;
      if (a.durationMs !== undefined) asset.durationMs = a.durationMs;
      if (a.thumbnailBlob) asset.thumbnailBase64 = await blobToBase64(a.thumbnailBlob);
      return asset;
    }),
  );

  const file: MoraFile = {
    magic: FILE_MAGIC,
    fileVersion: FILE_FORMAT_VERSION,
    exportedAt: Date.now(),
    project,
    assets: serializedAssets,
  };

  return new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
}

export interface ImportOptions {
  /** If true, give the imported project a fresh id (so it doesn't overwrite an existing one). */
  asCopy?: boolean;
}

export async function importProject(file: File | Blob, opts: ImportOptions = {}): Promise<Project> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Invalid .mora file: not valid JSON");
  }

  if (!isMoraFile(parsed)) {
    throw new Error("Invalid .mora file: missing or wrong magic header");
  }
  if (parsed.fileVersion > FILE_FORMAT_VERSION) {
    throw new Error(
      `This .mora file (v${parsed.fileVersion}) was made by a newer version of mora; please update.`,
    );
  }

  const incomingProject = parsed.project;
  const newId = opts.asCopy === true ? newProjectId() : incomingProject.id;
  const now = Date.now();
  const project: Project = {
    ...incomingProject,
    id: newId,
    name: opts.asCopy === true ? `${incomingProject.name} (imported)` : incomingProject.name,
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    updatedAt: now,
  };

  // Re-key assets onto the (possibly new) projectId.
  const assetIdMap = new Map<string, string>();
  for (const a of parsed.assets) {
    const blob = base64ToBlob(a.base64, a.mime);
    const stored = await putAsset({
      projectId: project.id,
      blob,
      mime: a.mime,
      ...(a.width !== undefined ? { width: a.width } : {}),
      ...(a.height !== undefined ? { height: a.height } : {}),
      ...(a.durationMs !== undefined ? { durationMs: a.durationMs } : {}),
      ...(a.thumbnailBase64 ? { thumbnailBlob: base64ToBlob(a.thumbnailBase64, a.mime) } : {}),
    });
    assetIdMap.set(a.id, stored.id);
  }

  // Re-map any assetIds inside nodes.
  project.nodes = project.nodes.map((n) => {
    if (!n.assetIds || n.assetIds.length === 0) return n;
    const remapped = n.assetIds.map((id) => assetIdMap.get(id) ?? id);
    return { ...n, assetIds: remapped };
  });

  await saveProject(project);
  return project;
}

function isMoraFile(v: unknown): v is MoraFile {
  if (typeof v !== "object" || v === null) return false;
  const obj = v as Record<string, unknown>;
  return (
    obj.magic === FILE_MAGIC &&
    typeof obj.fileVersion === "number" &&
    typeof obj.project === "object" &&
    obj.project !== null &&
    Array.isArray(obj.assets)
  );
}

export function suggestedFileName(projectName: string): string {
  const safe = projectName.replace(/[^\w.-]+/g, "_").slice(0, 64) || "project";
  return `${safe}.mora.json`;
}

/** Fire a browser download of a Blob with the given filename. */
export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Defer revoke so the browser has time to start the download
  setTimeout(() => { URL.revokeObjectURL(url); }, 1000);
}
