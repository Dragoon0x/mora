import { describe, expect, it } from "vitest";
import { topoSort, ancestorsOf } from "@/exec/topoSort";
import type { MoraNode } from "@/types/node";
import type { MoraEdge } from "@/types/edge";

const mkNode = (id: string): MoraNode => ({
  id, kind: "llm-chat", position: { x: 0, y: 0 },
  inputs: [], outputs: [], params: {}, status: { state: "idle" },
  createdAt: 0, updatedAt: 0,
});
const mkEdge = (id: string, source: string, target: string): MoraEdge => ({
  id, source, sourcePort: "out", target, targetPort: "in",
});

describe("topoSort", () => {
  it("sorts a linear A → B → C", () => {
    const r = topoSort([mkNode("A"), mkNode("B"), mkNode("C")], [mkEdge("e1", "A", "B"), mkEdge("e2", "B", "C")]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.order.map((n) => n.id)).toEqual(["A", "B", "C"]);
  });

  it("handles a diamond: A → B, A → C, B → D, C → D", () => {
    const r = topoSort(
      [mkNode("A"), mkNode("B"), mkNode("C"), mkNode("D")],
      [mkEdge("e1", "A", "B"), mkEdge("e2", "A", "C"), mkEdge("e3", "B", "D"), mkEdge("e4", "C", "D")],
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      const order = r.order.map((n) => n.id);
      expect(order[0]).toBe("A");
      expect(order[3]).toBe("D");
      expect(order.indexOf("B")).toBeLessThan(order.indexOf("D"));
      expect(order.indexOf("C")).toBeLessThan(order.indexOf("D"));
    }
  });

  it("detects a cycle and returns the offending edges", () => {
    const r = topoSort(
      [mkNode("A"), mkNode("B"), mkNode("C")],
      [mkEdge("e1", "A", "B"), mkEdge("e2", "B", "C"), mkEdge("e3", "C", "A")],
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe("cycle");
      expect(r.offendingEdgeIds.length).toBeGreaterThan(0);
    }
  });

  it("ignores dangling edges that reference unknown nodes", () => {
    const r = topoSort([mkNode("A"), mkNode("B")], [mkEdge("e1", "A", "B"), mkEdge("e2", "B", "GHOST")]);
    expect(r.ok).toBe(true);
  });
});

describe("ancestorsOf", () => {
  it("collects transitive ancestors of a target set", () => {
    const edges = [
      mkEdge("e1", "A", "B"),
      mkEdge("e2", "B", "C"),
      mkEdge("e3", "X", "C"),
      mkEdge("e4", "Y", "X"),
    ];
    const set = ancestorsOf(["C"], edges);
    expect(set).toEqual(new Set(["C", "B", "A", "X", "Y"]));
  });

  it("with no edges returns just the seeds", () => {
    expect(ancestorsOf(["A", "B"], [])).toEqual(new Set(["A", "B"]));
  });
});
