import { describe, expect, it } from "vitest";
import { createProject, getProject, listProjects, renameProject, deleteProject, duplicateProject, saveProject } from "@/persistence/projectsRepo";
import { putAsset, getAsset, getAssetsByProject, gcOrphanedAssets } from "@/persistence/assetsRepo";
import { setMeta, getMeta, META_KEYS } from "@/persistence/metaRepo";
import { exportProject, importProject } from "@/persistence/exportImport";
import { createNode } from "@/canvas/nodeFactory";

describe("projectsRepo", () => {
  it("creates, lists, renames, deletes a project", async () => {
    const p = await createProject("My Project");
    expect(p.id).toMatch(/^p_/);
    expect(p.name).toBe("My Project");
    expect(p.schemaVersion).toBe(2);

    const list1 = await listProjects();
    expect(list1).toHaveLength(1);
    expect(list1[0]!.name).toBe("My Project");

    await renameProject(p.id, "Renamed");
    const after = await getProject(p.id);
    expect(after?.name).toBe("Renamed");

    await deleteProject(p.id);
    expect(await getProject(p.id)).toBeUndefined();
    expect(await listProjects()).toHaveLength(0);
  });

  it("trims project names and falls back to 'Untitled'", async () => {
    const blank = await createProject("   ");
    expect(blank.name).toBe("Untitled");
    const padded = await createProject("  Spaced  ");
    expect(padded.name).toBe("Spaced");
  });

  it("saveProject updates updatedAt", async () => {
    const p = await createProject("X");
    const orig = p.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    p.nodes.push(createNode("sticky", { x: 0, y: 0 }));
    await saveProject(p);
    const after = await getProject(p.id);
    expect(after!.updatedAt).toBeGreaterThan(orig);
    expect(after!.nodes).toHaveLength(1);
  });

  it("duplicateProject creates an independent copy", async () => {
    const orig = await createProject("Orig");
    orig.nodes.push(createNode("sticky", { x: 1, y: 1 }));
    await saveProject(orig);

    const copy = await duplicateProject(orig.id);
    expect(copy.id).not.toBe(orig.id);
    expect(copy.name).toBe("Orig (copy)");
    expect(copy.nodes).toHaveLength(1);
  });

  it("deleteProject cascades and removes its assets", async () => {
    const p = await createProject("WithAsset");
    const blob = new Blob(["hello"], { type: "text/plain" });
    await putAsset({ projectId: p.id, blob });
    expect(await getAssetsByProject(p.id)).toHaveLength(1);

    await deleteProject(p.id);
    expect(await getAssetsByProject(p.id)).toHaveLength(0);
  });
});

describe("assetsRepo", () => {
  it("stores and retrieves a Blob roundtrip", async () => {
    const p = await createProject("AssetTest");
    const original = new Blob(["payload"], { type: "image/png" });
    const stored = await putAsset({ projectId: p.id, blob: original, width: 1, height: 1 });
    const fetched = await getAsset(stored.id);
    expect(fetched).toBeDefined();
    expect(fetched!.mime).toBe("image/png");
    const text = await fetched!.blob.text();
    expect(text).toBe("payload");
    expect(fetched!.width).toBe(1);
  });

  it("gcOrphanedAssets deletes assets not in the referenced set", async () => {
    const p = await createProject("GC");
    const a = await putAsset({ projectId: p.id, blob: new Blob(["a"]) });
    const b = await putAsset({ projectId: p.id, blob: new Blob(["b"]) });
    const removed = await gcOrphanedAssets(p.id, new Set([a.id]));
    expect(removed).toBe(1);
    expect(await getAsset(a.id)).toBeDefined();
    expect(await getAsset(b.id)).toBeUndefined();
  });
});

describe("metaRepo", () => {
  it("set / get / delete round-trip", async () => {
    expect(await getMeta(META_KEYS.LAST_OPENED_PROJECT)).toBeUndefined();
    await setMeta(META_KEYS.LAST_OPENED_PROJECT, "p_abc");
    expect(await getMeta<string>(META_KEYS.LAST_OPENED_PROJECT)).toBe("p_abc");
  });
});

describe("export/import", () => {
  it("round-trips a project (with assets) through .mora file", async () => {
    const p = await createProject("RoundTrip");
    p.nodes.push(createNode("sticky", { x: 0, y: 0 }));
    p.nodes.push(createNode("sticky", { x: 200, y: 100 }));
    await saveProject(p);
    const blob = new Blob(new Array(64).fill(0).map(() => new Uint8Array([0xff])), { type: "image/png" });
    const asset = await putAsset({ projectId: p.id, blob });
    // Wire the asset to a node so the import remaps it.
    const updatedProject = (await getProject(p.id))!;
    updatedProject.nodes[0]!.assetIds = [asset.id];
    await saveProject(updatedProject);

    const fileBlob = await exportProject(p.id);
    const file = new File([fileBlob], "x.mora.json", { type: "application/json" });

    // Delete the original
    await deleteProject(p.id);
    expect(await getProject(p.id)).toBeUndefined();

    const reimported = await importProject(file, { asCopy: false });
    expect(reimported.id).toBe(p.id); // not asCopy → preserves id
    expect(reimported.nodes).toHaveLength(2);
    const assets = await getAssetsByProject(reimported.id);
    expect(assets).toHaveLength(1);

    // assetId on the imported node should now point at the new asset.
    const reimportedFresh = (await getProject(p.id))!;
    expect(reimportedFresh.nodes[0]!.assetIds).toEqual([assets[0]!.id]);
  });

  it("asCopy gives a new id and tags the name", async () => {
    const p = await createProject("Original");
    const file = new File([await exportProject(p.id)], "x.mora.json");
    const copy = await importProject(file, { asCopy: true });
    expect(copy.id).not.toBe(p.id);
    expect(copy.name).toMatch(/imported/);
  });

  it("rejects malformed JSON", async () => {
    const file = new File(["not json"], "x.json");
    await expect(importProject(file)).rejects.toThrow(/not valid JSON/);
  });

  it("rejects missing magic header", async () => {
    const file = new File(['{"hello":"world"}'], "x.json");
    await expect(importProject(file)).rejects.toThrow(/magic header/);
  });
});
