export interface Asset {
  id: string;
  projectId: string;
  mime: string;            // "image/png" | "video/mp4" | …
  blob: Blob;
  width?: number;
  height?: number;
  durationMs?: number;
  thumbnailBlob?: Blob;
  createdAt: number;
}
