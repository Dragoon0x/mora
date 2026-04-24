import { describe, expect, it, beforeEach } from "vitest";
import { useStore } from "@/state/store";
import { ALL_TOOLS, toolDefinitionsFor } from "@/agent/tools";
import { buildCanvasSnapshot } from "@/agent/tools/canvasView";
import { createNode } from "@/canvas/nodeFactory";
import { WRITE_TOOLS } from "@/types/agent";

const ctx = { signal: new AbortController().signal };

beforeEach(() => {
  useStore.getState().unloadProject();
  useStore.getState().loadProject({
    id: "p_tools", name: "Tools", nodes: [], edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    createdAt: 0, updatedAt: 0, schemaVersion: 2,
  });
});

describe("toolDefinitionsFor", () => {
  it("plan mode excludes all write tools", () => {
    const planTools = toolDefinitionsFor("plan").map((t) => t.name);
    expect(planTools).toContain("read_canvas");
    expect(planTools).toContain("read_node_output");
    for (const w of WRITE_TOOLS) expect(planTools).not.toContain(w);
  });

  it("assist mode exposes every tool", () => {
    const names = toolDefinitionsFor("assist").map((t) => t.name);
    expect(names.length).toBe(Object.keys(ALL_TOOLS).length);
  });

  it("auto mode exposes every tool", () => {
    const names = toolDefinitionsFor("auto").map((t) => t.name);
    expect(names.length).toBe(Object.keys(ALL_TOOLS).length);
  });
});

describe("buildCanvasSnapshot", () => {
  it("returns compact nodes + edges for the current canvas", () => {
    const a = { ...createNode("text-prompt", { x: 0, y: 0 }), params: { text: "hi" } };
    const b = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(a);
    useStore.getState().addNode(b);
    useStore.getState().addEdge({
      id: "e1", source: a.id, sourcePort: a.outputs[0]!.id,
      target: b.id, targetPort: b.inputs[0]!.id,
    });
    const snap = buildCanvasSnapshot();
    expect(snap.project.nodeCount).toBe(2);
    expect(snap.edges.length).toBe(1);
    expect(snap.nodes.map((n) => n.kind).sort()).toEqual(["llm-chat", "text-prompt"]);
  });
});

describe("create_node tool", () => {
  it("spawns a node of the requested kind and returns its id + ports", async () => {
    const result = await ALL_TOOLS.create_node.execute({ kind: "text-prompt" }, ctx);
    expect(result.isError).toBe(false);
    const parsed = JSON.parse(result.content) as { nodeId: string; outputs: { id: string }[] };
    expect(parsed.nodeId).toMatch(/^n_/);
    const node = useStore.getState().nodes.find((n) => n.id === parsed.nodeId);
    expect(node?.kind).toBe("text-prompt");
  });

  it("rejects unknown kinds", async () => {
    const result = await ALL_TOOLS.create_node.execute({ kind: "not-a-kind" }, ctx);
    expect(result.isError).toBe(true);
  });

  it("merges params over defaults", async () => {
    const result = await ALL_TOOLS.create_node.execute({
      kind: "llm-chat",
      params: { temperature: 0.2, systemPrompt: "You are concise." },
    }, ctx);
    const parsed = JSON.parse(result.content) as { nodeId: string };
    const node = useStore.getState().nodes.find((n) => n.id === parsed.nodeId);
    expect((node?.params as { temperature: number }).temperature).toBe(0.2);
    expect((node?.params as { systemPrompt: string }).systemPrompt).toBe("You are concise.");
  });
});

describe("set_node_param tool", () => {
  it("shallow-merges a patch into params", async () => {
    const n = createNode("llm-chat", { x: 0, y: 0 });
    useStore.getState().addNode(n);
    await ALL_TOOLS.set_node_param.execute({ nodeId: n.id, patch: { model: "claude-haiku-4-5" } }, ctx);
    const fresh = useStore.getState().nodes.find((x) => x.id === n.id)!;
    expect((fresh.params as { model: string }).model).toBe("claude-haiku-4-5");
  });

  it("errors when the node is missing", async () => {
    const r = await ALL_TOOLS.set_node_param.execute({ nodeId: "n_ghost", patch: {} }, ctx);
    expect(r.isError).toBe(true);
  });
});

describe("connect_nodes tool", () => {
  it("creates a valid edge", async () => {
    const a = createNode("text-prompt", { x: 0, y: 0 });
    const b = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(a);
    useStore.getState().addNode(b);
    const r = await ALL_TOOLS.connect_nodes.execute({
      source: a.id, sourcePort: a.outputs[0]!.id,
      target: b.id, targetPort: b.inputs[0]!.id,
    }, ctx);
    expect(r.isError).toBe(false);
    expect(useStore.getState().edges.length).toBe(1);
  });

  it("rejects a type-mismatched connection", async () => {
    const a = createNode("text-prompt", { x: 0, y: 0 });
    const b = createNode("image-display", { x: 200, y: 0 });
    useStore.getState().addNode(a);
    useStore.getState().addNode(b);
    const r = await ALL_TOOLS.connect_nodes.execute({
      source: a.id, sourcePort: a.outputs[0]!.id,
      target: b.id, targetPort: b.inputs[0]!.id,
    }, ctx);
    expect(r.isError).toBe(true);
    expect(useStore.getState().edges.length).toBe(0);
  });
});

describe("delete_node / delete_edge", () => {
  it("deletes a node and cascades to edges", async () => {
    const a = createNode("text-prompt", { x: 0, y: 0 });
    const b = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(a);
    useStore.getState().addNode(b);
    useStore.getState().addEdge({
      id: "e1", source: a.id, sourcePort: a.outputs[0]!.id,
      target: b.id, targetPort: b.inputs[0]!.id,
    });
    const r = await ALL_TOOLS.delete_node.execute({ nodeId: a.id }, ctx);
    expect(r.isError).toBe(false);
    expect(useStore.getState().nodes.length).toBe(1);
    expect(useStore.getState().edges.length).toBe(0);
  });

  it("delete_edge removes a specific edge", async () => {
    const a = createNode("text-prompt", { x: 0, y: 0 });
    const b = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(a);
    useStore.getState().addNode(b);
    useStore.getState().addEdge({
      id: "e1", source: a.id, sourcePort: a.outputs[0]!.id,
      target: b.id, targetPort: b.inputs[0]!.id,
    });
    const r = await ALL_TOOLS.delete_edge.execute({ edgeId: "e1" }, ctx);
    expect(r.isError).toBe(false);
    expect(useStore.getState().edges.length).toBe(0);
  });
});

describe("read_node_output tool", () => {
  it("returns text output verbatim up to the cap", async () => {
    const n = createNode("text-prompt", { x: 0, y: 0 });
    useStore.getState().addNode(n);
    useStore.getState().updateNode(n.id, { output: "hello world" });
    const r = await ALL_TOOLS.read_node_output.execute({ nodeId: n.id }, ctx);
    expect(r.isError).toBe(false);
    expect(r.content).toBe("hello world");
  });

  it("truncates very long text outputs", async () => {
    const n = createNode("text-prompt", { x: 0, y: 0 });
    useStore.getState().addNode(n);
    const big = "x".repeat(20_000);
    useStore.getState().updateNode(n.id, { output: big });
    const r = await ALL_TOOLS.read_node_output.execute({ nodeId: n.id, maxBytes: 500 }, ctx);
    expect(r.content.length).toBeLessThan(big.length);
    expect(r.content.endsWith("…[truncated]")).toBe(true);
  });

  it("errors when the node doesn't exist", async () => {
    const r = await ALL_TOOLS.read_node_output.execute({ nodeId: "n_ghost" }, ctx);
    expect(r.isError).toBe(true);
  });
});
