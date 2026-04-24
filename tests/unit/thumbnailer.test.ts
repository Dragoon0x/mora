import { describe, expect, it } from "vitest";
import { readImageDimensions, thumbnailImage } from "@/assets/thumbnailer";

describe("thumbnailer", () => {
  it("returns the original blob when createImageBitmap is unavailable", async () => {
    const blob = new Blob([new Uint8Array([0, 1, 2])], { type: "image/png" });
    const out = await thumbnailImage(blob);
    // In the Node test env, createImageBitmap is typically unavailable.
    // The guard in thumbnailImage keeps us passing through.
    expect(out.size).toBe(blob.size);
  });

  it("readImageDimensions returns null when bitmaps aren't available", async () => {
    const blob = new Blob([new Uint8Array([0])], { type: "image/png" });
    expect(await readImageDimensions(blob)).toBeNull();
  });
});
