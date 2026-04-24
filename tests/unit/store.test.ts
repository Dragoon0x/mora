import { beforeEach, describe, expect, it } from "vitest";
import { useStore, undo, redo, canUndo, canRedo, useTemporalStore, getProjectSnapshot } from "@/state/store";
import { createNode } from "@/canvas/nodeFactory";
import { newEdgeId } from "@/lib/id";
import type { Project } from "@/types/project";

const blankProject = (): Project => ({
  id: "p_test",
  name: "Test Project",
  nodes: [],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },
  createdAt: Date.now(),
  updatedAt: Date.now(),
  schemaVersion: 1,
});

describe("store", () => {
  beforeEach(() => {
    useStore.getState().unloadProject();
    useTemporalStore.getState().clear();
  });

  it("loadProject populates canvas state", () => {
    useStore.getState().loadProject(blankProject());
    const s = useStore.getState();
    expect(s.projectId).toBe("p_test");
    expect(s.name).toBe("Test Project");
    expect(s.nodes).toHaveLength(0);
  });

  it("addNode appends a node and bumps revision", () => {
    useStore.getState().loadProject(blankProject());
    const before = useStore.getState().revision;
    const node = createNode("sticky", { x: 10, y: 10 });
    useStore.getState().addNode(node);
    expect(useStore.getState().nodes).toHaveLength(1);
    expect(useStore.getState().revision).toBeGreaterThan(before);
  });

  it("deleteNodes also removes incident edges", () => {
    useStore.getState().loadProject(blankProject());
    const a = createNode("text-prompt", { x: 0, y: 0 });
    const b = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(a);
    useStore.getState().addNode(b);
    useStore.getState().addEdge({
      id: newEdgeId(),
      source: a.id,
      sourcePort: "out",
      target: b.id,
      targetPort: "prompt",
    });
    expect(useStore.getState().edges).toHaveLength(1);
    useStore.getState().deleteNodes([a.id]);
    expect(useStore.getState().nodes.map((n) => n.id)).toEqual([b.id]);
    expect(useStore.getState().edges).toHaveLength(0);
  });

  it("addEdge dedupes by source/target pair", () => {
    useStore.getState().loadProject(blankProject());
    const id = "e_dup";
    useStore.getState().addNode(createNode("text-prompt", { x: 0, y: 0 }));
    const nodes = useStore.getState().nodes;
    const e = { id, source: nodes[0]!.id, sourcePort: "out", target: nodes[0]!.id, targetPort: "out" };
    useStore.getState().addEdge(e);
    useStore.getState().addEdge({ ...e, id: "e_dup_2" });
    expect(useStore.getState().edges).toHaveLength(1);
  });

  it("undo / redo restores nodes", async () => {
    useStore.getState().loadProject(blankProject());
    const node = createNode("sticky", { x: 0, y: 0 });
    useStore.getState().addNode(node);
    // wait for zundo's debounced snapshot
    await new Promise((r) => setTimeout(r, 250));
    expect(useStore.getState().nodes).toHaveLength(1);
    expect(canUndo()).toBe(true);
    undo();
    expect(useStore.getState().nodes).toHaveLength(0);
    expect(canRedo()).toBe(true);
    redo();
    expect(useStore.getState().nodes).toHaveLength(1);
  });

  it("getProjectSnapshot returns null when no project loaded", () => {
    expect(getProjectSnapshot()).toBeNull();
  });

  it("getProjectSnapshot returns current canvas state when loaded", () => {
    useStore.getState().loadProject(blankProject());
    useStore.getState().addNode(createNode("sticky", { x: 5, y: 5 }));
    const snap = getProjectSnapshot();
    expect(snap).not.toBeNull();
    expect(snap!.id).toBe("p_test");
    expect(snap!.nodes).toHaveLength(1);
  });
});
