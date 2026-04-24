import { describe, expect, it } from "vitest";
import { createProject, saveProject } from "@/persistence/projectsRepo";
import { putAsset, getAsset, countOrphans, gcAllOrphans, gcOrphanedAssets } from "@/persistence/assetsRepo";
import { createNode } from "@/canvas/nodeFactory";

describe("orphan GC", () => {
  it("countOrphans reports zero for a fresh project with no assets", async () => {
    await createProject("Empty");
    const out = await countOrphans();
    expect(out.count).toBe(0);
    expect(out.bytes).toBe(0);
  });

  it("counts + removes assets not referenced by any node", async () => {
    const p = await createProject("Orphaned");
    const keep = await putAsset({ projectId: p.id, blob: new Blob(["k"]) });
    const drop1 = await putAsset({ projectId: p.id, blob: new Blob(["drop one"]) });
    const drop2 = await putAsset({ projectId: p.id, blob: new Blob(["drop two here"]) });

    // Reference only `keep` via a node's assetIds.
    const node = { ...createNode("file-upload", { x: 0, y: 0 }), assetIds: [keep.id], output: keep.id };
    p.nodes.push(node);
    await saveProject(p);

    const before = await countOrphans();
    expect(before.count).toBe(2);

    const res = await gcAllOrphans();
    expect(res.orphansRemoved).toBe(2);
    expect(res.bytesReclaimed).toBeGreaterThan(0);

    expect(await getAsset(keep.id)).toBeDefined();
    expect(await getAsset(drop1.id)).toBeUndefined();
    expect(await getAsset(drop2.id)).toBeUndefined();

    const after = await countOrphans();
    expect(after.count).toBe(0);
  });

  it("considers node.output (assetId) as a reference", async () => {
    const p = await createProject("OutputRef");
    const referenced = await putAsset({ projectId: p.id, blob: new Blob(["r"]) });
    const unreferenced = await putAsset({ projectId: p.id, blob: new Blob(["u"]) });

    const node = { ...createNode("image-gen", { x: 0, y: 0 }), output: referenced.id };
    p.nodes.push(node);
    await saveProject(p);

    const res = await gcAllOrphans();
    expect(res.orphansRemoved).toBe(1);
    expect(await getAsset(referenced.id)).toBeDefined();
    expect(await getAsset(unreferenced.id)).toBeUndefined();
  });

  it("gcOrphanedAssets still works scoped to one project", async () => {
    const p = await createProject("Scoped");
    const a = await putAsset({ projectId: p.id, blob: new Blob(["a"]) });
    const b = await putAsset({ projectId: p.id, blob: new Blob(["b"]) });
    const removed = await gcOrphanedAssets(p.id, new Set([a.id]));
    expect(removed).toBe(1);
    expect(await getAsset(a.id)).toBeDefined();
    expect(await getAsset(b.id)).toBeUndefined();
  });

  it("does not touch assets from other projects", async () => {
    const p1 = await createProject("P1");
    const p2 = await createProject("P2");
    const keep1 = await putAsset({ projectId: p1.id, blob: new Blob(["k1"]) });
    const keep2 = await putAsset({ projectId: p2.id, blob: new Blob(["k2"]) });

    p1.nodes.push({ ...createNode("file-upload", { x: 0, y: 0 }), assetIds: [keep1.id], output: keep1.id });
    p2.nodes.push({ ...createNode("file-upload", { x: 0, y: 0 }), assetIds: [keep2.id], output: keep2.id });
    await saveProject(p1);
    await saveProject(p2);

    const res = await gcAllOrphans();
    expect(res.orphansRemoved).toBe(0);
  });
});
