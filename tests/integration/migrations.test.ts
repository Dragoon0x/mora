import { describe, expect, it } from "vitest";
import { getDB, _resetDBPromiseForTests } from "@/persistence/db";

describe("IndexedDB migrations", () => {
  it("creates all object stores at version 1", async () => {
    _resetDBPromiseForTests();
    const db = await getDB();
    const stores = Array.from(db.objectStoreNames);
    expect(stores).toEqual(expect.arrayContaining(["projects", "assets", "keys", "meta"]));
  });

  it("projects store has by-updatedAt index", async () => {
    _resetDBPromiseForTests();
    const db = await getDB();
    const tx = db.transaction("projects", "readonly");
    const idx = tx.store.index("by-updatedAt");
    expect(idx.name).toBe("by-updatedAt");
    await tx.done;
  });

  it("assets store has by-projectId index", async () => {
    _resetDBPromiseForTests();
    const db = await getDB();
    const tx = db.transaction("assets", "readonly");
    const idx = tx.store.index("by-projectId");
    expect(idx.name).toBe("by-projectId");
    await tx.done;
  });
});
