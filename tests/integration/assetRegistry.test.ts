import { describe, expect, it, beforeEach } from "vitest";
import { createProject } from "@/persistence/projectsRepo";
import {
  _assetRegistryForTests, acquireUrl, loadAssetBlob, persistAsset, releaseUrl,
} from "@/assets/AssetRegistry";
import { getAssetsByProject } from "@/persistence/assetsRepo";

beforeEach(() => {
  _assetRegistryForTests().reset();
});

describe("AssetRegistry", () => {
  it("persistAsset stores a blob and returns an assetId", async () => {
    const project = await createProject("AR");
    const blob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: "image/png" });
    const id = await persistAsset(project.id, blob, { mime: "image/png" });
    expect(id).toMatch(/^a_/);
    const assets = await getAssetsByProject(project.id);
    expect(assets.length).toBe(1);
    const fetched = await loadAssetBlob(id);
    expect(fetched).toBeDefined();
    expect(fetched!.type).toBe("image/png");
  });

  it("acquireUrl / releaseUrl reference-count blob URLs", async () => {
    const project = await createProject("RC");
    const blob = new Blob(["hi"], { type: "text/plain" });
    const id = await persistAsset(project.id, blob);

    const reg = _assetRegistryForTests();
    const a = await acquireUrl(id);
    expect(a).not.toBeNull();
    expect(reg.has(id)).toBe(true);

    // Second consumer reuses the cached URL (identity is the same string)
    const b = await acquireUrl(id);
    expect(b).toBe(a);

    releaseUrl(id);
    releaseUrl(id);
    // The registry defers revocation briefly; wait it out.
    await new Promise((r) => setTimeout(r, 1800));
    expect(reg.has(id)).toBe(false);
  });

  it("returns null when the asset does not exist", async () => {
    expect(await acquireUrl("a_nope_1234567")).toBeNull();
  });

  it("loadAssetBlob returns null for missing ids", async () => {
    expect(await loadAssetBlob("a_ghost_1234567")).toBeNull();
  });
});
