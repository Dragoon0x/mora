import { describe, expect, it } from "vitest";
import { deriveOutput, isExecutable, resolveInputs, PASSIVE_KINDS } from "@/exec/inputResolver";
import type { MoraNode } from "@/types/node";
import type { MoraEdge } from "@/types/edge";

const baseNode = (id: string, kind: MoraNode["kind"], params: Record<string, unknown> = {}): MoraNode => ({
  id, kind, position: { x: 0, y: 0 },
  inputs: [], outputs: [], params,
  status: { state: "idle" }, createdAt: 0, updatedAt: 0,
});

describe("PASSIVE_KINDS / isExecutable", () => {
  it("classifies kinds correctly", () => {
    expect(PASSIVE_KINDS.has("text-prompt")).toBe(true);
    expect(PASSIVE_KINDS.has("sticky")).toBe(true);
    expect(isExecutable("llm-chat")).toBe(true);
    expect(isExecutable("text-prompt")).toBe(false);
  });
});

describe("deriveOutput", () => {
  it("text-prompt returns its text param", () => {
    expect(deriveOutput(baseNode("a", "text-prompt", { text: "hello" }))).toBe("hello");
  });
  it("file-upload returns its first assetId", () => {
    const n = baseNode("a", "file-upload");
    n.assetIds = ["a_123", "a_456"];
    expect(deriveOutput(n)).toBe("a_123");
  });
  it("sticky / image-display / group return undefined", () => {
    expect(deriveOutput(baseNode("a", "sticky"))).toBeUndefined();
    expect(deriveOutput(baseNode("a", "image-display"))).toBeUndefined();
    expect(deriveOutput(baseNode("a", "group"))).toBeUndefined();
  });
  it("executable nodes return their stored output (or undefined)", () => {
    const n = baseNode("a", "llm-chat");
    expect(deriveOutput(n)).toBeUndefined();
    n.output = "previous run";
    expect(deriveOutput(n)).toBe("previous run");
  });
});

describe("resolveInputs", () => {
  it("collects single-input port values from upstream", () => {
    const a = baseNode("a", "text-prompt", { text: "the prompt" });
    const b = { ...baseNode("b", "llm-chat"), inputs: [{ id: "prompt", kind: "text" as const, label: "prompt" }] };
    const e: MoraEdge = { id: "e1", source: "a", sourcePort: "out", target: "b", targetPort: "prompt" };
    const r = resolveInputs(b, [a, b], [e]);
    expect(r).toEqual({ prompt: "the prompt" });
  });

  it("accumulates into an array on multi-input ports", () => {
    const a = baseNode("a", "text-prompt", { text: "alpha" });
    const c = baseNode("c", "text-prompt", { text: "beta" });
    const b = { ...baseNode("b", "llm-chat"), inputs: [{ id: "prompt", kind: "text" as const, label: "prompt", multi: true }] };
    const edges: MoraEdge[] = [
      { id: "e1", source: "a", sourcePort: "out", target: "b", targetPort: "prompt" },
      { id: "e2", source: "c", sourcePort: "out", target: "b", targetPort: "prompt" },
    ];
    const r = resolveInputs(b, [a, b, c], edges);
    expect(Array.isArray(r.prompt)).toBe(true);
    expect((r.prompt as string[]).sort()).toEqual(["alpha", "beta"]);
  });

  it("skips upstream nodes with no derivable output", () => {
    const a = baseNode("a", "sticky");          // no output
    const b = { ...baseNode("b", "llm-chat"), inputs: [{ id: "prompt", kind: "text" as const, label: "prompt" }] };
    const e: MoraEdge = { id: "e1", source: "a", sourcePort: "out", target: "b", targetPort: "prompt" };
    const r = resolveInputs(b, [a, b], [e]);
    expect(r.prompt).toBeUndefined();
  });
});
