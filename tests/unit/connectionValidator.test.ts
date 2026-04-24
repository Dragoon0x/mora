import { describe, expect, it } from "vitest";
import { isCompatible, validateConnection } from "@/canvas/ConnectionValidator";
import type { MoraNode } from "@/types/node";
import type { MoraEdge } from "@/types/edge";

const mkNode = (id: string, inputs: MoraNode["inputs"], outputs: MoraNode["outputs"]): MoraNode => ({
  id,
  kind: "llm-chat",
  position: { x: 0, y: 0 },
  inputs,
  outputs,
  params: {},
  status: { state: "idle" },
  createdAt: 0,
  updatedAt: 0,
});

describe("isCompatible", () => {
  it("matches same-kind ports", () => {
    expect(isCompatible("text", "text")).toBe(true);
    expect(isCompatible("image", "image")).toBe(true);
  });
  it("rejects mismatched concrete kinds", () => {
    expect(isCompatible("text", "image")).toBe(false);
    expect(isCompatible("video", "text")).toBe(false);
  });
  it("any kind accepts/produces anything", () => {
    expect(isCompatible("text", "any")).toBe(true);
    expect(isCompatible("any", "image")).toBe(true);
  });
});

describe("validateConnection", () => {
  const a = mkNode("a", [], [{ id: "out", kind: "text", label: "out" }]);
  const b = mkNode("b", [{ id: "in", kind: "text", label: "in" }], []);
  const c = mkNode("c", [{ id: "in", kind: "image", label: "in" }], [{ id: "out", kind: "text", label: "out" }]);

  it("permits a clean text → text connection", () => {
    const r = validateConnection(
      { sourceNodeId: "a", sourcePortId: "out", targetNodeId: "b", targetPortId: "in" },
      [a, b],
      [],
    );
    expect(r.ok).toBe(true);
  });

  it("rejects self-connection", () => {
    const r = validateConnection(
      { sourceNodeId: "a", sourcePortId: "out", targetNodeId: "a", targetPortId: "out" },
      [a],
      [],
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/itself/);
  });

  it("rejects type mismatch", () => {
    const r = validateConnection(
      { sourceNodeId: "a", sourcePortId: "out", targetNodeId: "c", targetPortId: "in" },
      [a, c],
      [],
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/Type mismatch/);
  });

  it("rejects duplicate connection on a single-input port", () => {
    const existing: MoraEdge = { id: "e1", source: "a", sourcePort: "out", target: "b", targetPort: "in" };
    const r = validateConnection(
      { sourceNodeId: "a", sourcePortId: "out", targetNodeId: "b", targetPortId: "in" },
      [a, b],
      [existing],
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/already has/);
  });

  it("permits multi-input port to receive >1 incoming edge", () => {
    const multiTarget = mkNode("t", [{ id: "in", kind: "text", label: "in", multi: true }], []);
    const existing: MoraEdge = { id: "e1", source: "a", sourcePort: "out", target: "t", targetPort: "in" };
    const r = validateConnection(
      { sourceNodeId: "c", sourcePortId: "out", targetNodeId: "t", targetPortId: "in" },
      [a, c, multiTarget],
      [existing],
    );
    expect(r.ok).toBe(true);
  });

  it("rejects connections that would create a cycle", () => {
    const x = mkNode("x", [{ id: "in", kind: "text", label: "in" }], [{ id: "out", kind: "text", label: "out" }]);
    const y = mkNode("y", [{ id: "in", kind: "text", label: "in" }], [{ id: "out", kind: "text", label: "out" }]);
    const z = mkNode("z", [{ id: "in", kind: "text", label: "in" }], [{ id: "out", kind: "text", label: "out" }]);
    const edges: MoraEdge[] = [
      { id: "e1", source: "x", sourcePort: "out", target: "y", targetPort: "in" },
      { id: "e2", source: "y", sourcePort: "out", target: "z", targetPort: "in" },
    ];
    const r = validateConnection(
      { sourceNodeId: "z", sourcePortId: "out", targetNodeId: "x", targetPortId: "in" },
      [x, y, z],
      edges,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/cycle/);
  });
});
