/** Produce a small JPEG thumbnail from an image blob. Returns the original mime size if it's already tiny. */
export async function thumbnailImage(blob: Blob, maxSize = 256, quality = 0.82): Promise<Blob> {
  if (typeof createImageBitmap === "undefined") return blob;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return blob;
  }
  try {
    const { width, height } = bitmap;
    const longest = Math.max(width, height);
    if (longest <= maxSize && blob.size <= 48_000) return blob;
    const scale = Math.min(1, maxSize / longest);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));

    if (typeof OffscreenCanvas !== "undefined") {
      const canvas = new OffscreenCanvas(w, h);
      const ctx = canvas.getContext("2d");
      if (!ctx) return blob;
      ctx.drawImage(bitmap, 0, 0, w, h);
      return await canvas.convertToBlob({ type: "image/jpeg", quality });
    }

    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.drawImage(bitmap, 0, 0, w, h);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => { if (b) resolve(b); else reject(new Error("toBlob failed")); },
        "image/jpeg",
        quality,
      );
    });
  } finally {
    bitmap.close();
  }
}

/** Read an image blob's intrinsic dimensions. */
export async function readImageDimensions(blob: Blob): Promise<{ width: number; height: number } | null> {
  if (typeof createImageBitmap === "undefined") return null;
  try {
    const bitmap = await createImageBitmap(blob);
    try { return { width: bitmap.width, height: bitmap.height }; }
    finally { bitmap.close(); }
  } catch { return null; }
}

/** Read a video blob's dimensions and duration (ms) by loading it into a hidden <video> element. */
export async function readVideoMetadata(blob: Blob): Promise<{ width: number; height: number; durationMs: number } | null> {
  if (typeof document === "undefined") return null;
  const url = URL.createObjectURL(blob);
  try {
    const video = document.createElement("video");
    video.src = url;
    video.muted = true;
    video.preload = "metadata";
    return await new Promise((resolve) => {
      const onLoaded = (): void => {
        resolve({
          width: video.videoWidth || 0,
          height: video.videoHeight || 0,
          durationMs: Math.round((isFinite(video.duration) ? video.duration : 0) * 1000),
        });
      };
      video.addEventListener("loadedmetadata", onLoaded, { once: true });
      video.addEventListener("error", () => { resolve(null); }, { once: true });
      setTimeout(() => { resolve(null); }, 3000);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
