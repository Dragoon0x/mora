import { describe, expect, it } from "vitest";
import { createNode, getBlueprint } from "@/canvas/nodeFactory";
import { NODE_KINDS } from "@/types/node";

describe("createNode", () => {
  it.each(NODE_KINDS)("creates a %s node with the right shape", (kind) => {
    const n = createNode(kind, { x: 100, y: 200 });
    expect(n.id).toMatch(/^n_/);
    expect(n.kind).toBe(kind);
    expect(n.position).toEqual({ x: 100, y: 200 });
    expect(n.status).toEqual({ state: "idle" });
    expect(n.createdAt).toBeGreaterThan(0);
    expect(n.updatedAt).toBeGreaterThan(0);
    const bp = getBlueprint(kind);
    expect(n.inputs).toEqual(bp.inputs);
    expect(n.outputs).toEqual(bp.outputs);
    expect(n.params).toEqual(bp.defaultParams);
  });

  it("each node has a unique id", () => {
    const ids = Array.from({ length: 200 }, () => createNode("sticky", { x: 0, y: 0 }).id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
