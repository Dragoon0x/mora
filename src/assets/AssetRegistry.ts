import { getAsset, putAsset, type NewAssetInput } from "@/persistence/assetsRepo";
import { readImageDimensions, readVideoMetadata, thumbnailImage } from "./thumbnailer";
import { useEffect, useState } from "react";

interface Entry {
  url: string;
  refCount: number;
  blob: Blob;
  revokeTimer?: ReturnType<typeof setTimeout>;
}

const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<string | null>>();

/**
 * Reference-counted handle to a blob URL for an asset id.
 * The URL survives until the last consumer releases it (with a short deferral to smooth re-mounts).
 */
export async function acquireUrl(assetId: string): Promise<string | null> {
  const existing = cache.get(assetId);
  if (existing) {
    existing.refCount++;
    if (existing.revokeTimer) {
      clearTimeout(existing.revokeTimer);
      delete existing.revokeTimer;
    }
    return existing.url;
  }
  let pending = inflight.get(assetId);
  if (!pending) {
    pending = (async (): Promise<string | null> => {
      const asset = await getAsset(assetId);
      if (!asset) return null;
      const url = URL.createObjectURL(asset.blob);
      cache.set(assetId, { url, refCount: 1, blob: asset.blob });
      return url;
    })();
    inflight.set(assetId, pending);
    void pending.finally(() => { inflight.delete(assetId); });
    return pending;
  }
  const url = await pending;
  if (url) {
    const entry = cache.get(assetId);
    if (entry) entry.refCount++;
  }
  return url;
}

export function releaseUrl(assetId: string): void {
  const entry = cache.get(assetId);
  if (!entry) return;
  entry.refCount--;
  if (entry.refCount <= 0) {
    // Defer revoke so quick re-mounts don't cause re-downloads/decodes.
    entry.revokeTimer = setTimeout(() => {
      URL.revokeObjectURL(entry.url);
      cache.delete(assetId);
    }, 1500);
  }
}

export function _assetRegistryForTests(): { size: number; has: (id: string) => boolean; reset: () => void } {
  return {
    get size(): number { return cache.size; },
    has: (id) => cache.has(id),
    reset: (): void => {
      for (const [, e] of cache) {
        if (e.revokeTimer) clearTimeout(e.revokeTimer);
        URL.revokeObjectURL(e.url);
      }
      cache.clear();
      inflight.clear();
    },
  };
}

/** React hook: resolves an asset id to a blob URL, managing its lifetime. */
export function useAssetUrl(assetId: string | undefined | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!assetId) { setUrl(null); return; }
    let cancelled = false;
    let acquired = false;
    void acquireUrl(assetId).then((u) => {
      if (cancelled) {
        if (u) releaseUrl(assetId);
        return;
      }
      setUrl(u);
      acquired = u !== null;
    });
    return () => {
      cancelled = true;
      if (acquired) releaseUrl(assetId);
    };
  }, [assetId]);
  return url;
}

/**
 * Persist a blob as a new Asset, auto-computing sensible metadata (dimensions, duration, thumbnail for images).
 * Returns the assetId.
 */
export async function persistAsset(
  projectId: string,
  blob: Blob,
  opts: { mime?: string; width?: number; height?: number; durationMs?: number } = {},
): Promise<string> {
  const mime = opts.mime ?? (blob.type || "application/octet-stream");
  let width = opts.width;
  let height = opts.height;
  let durationMs = opts.durationMs;
  let thumbnailBlob: Blob | undefined;

  if (mime.startsWith("image/") && (width === undefined || height === undefined)) {
    const dims = await readImageDimensions(blob);
    if (dims) { width ??= dims.width; height ??= dims.height; }
  }
  if (mime.startsWith("image/")) {
    try { thumbnailBlob = await thumbnailImage(blob, 256); }
    catch { /* thumbnail optional */ }
  }
  if (mime.startsWith("video/") && (durationMs === undefined || width === undefined || height === undefined)) {
    const meta = await readVideoMetadata(blob);
    if (meta) {
      width ??= meta.width;
      height ??= meta.height;
      durationMs ??= meta.durationMs;
    }
  }

  const input: NewAssetInput = {
    projectId, blob, mime,
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(durationMs !== undefined ? { durationMs } : {}),
    ...(thumbnailBlob ? { thumbnailBlob } : {}),
  };
  const asset = await putAsset(input);
  return asset.id;
}

/** Load an asset's blob by id, returning null if missing. */
export async function loadAssetBlob(assetId: string): Promise<Blob | null> {
  const a = await getAsset(assetId);
  return a?.blob ?? null;
}
