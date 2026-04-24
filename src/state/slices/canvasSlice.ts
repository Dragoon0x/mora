import type { Draft } from "immer";
import type { MoraNode, NodePosition } from "@/types/node";
import type { MoraEdge } from "@/types/edge";
import type { Project, Viewport } from "@/types/project";
import { DEFAULT_AGENT_THREAD } from "@/types/agent";
import type { AppState } from "../store";

export interface CanvasState {
  projectId: string | null;
  name: string;
  nodes: MoraNode[];
  edges: MoraEdge[];
  viewport: Viewport;
  /** Bumped on every mutation; used to drive autosave subscriptions. */
  revision: number;
}

export interface CanvasActions {
  loadProject: (p: Project) => void;
  unloadProject: () => void;

  setName: (name: string) => void;
  setViewport: (vp: Viewport) => void;

  addNode: (node: MoraNode) => void;
  updateNode: (id: string, partial: Partial<MoraNode>) => void;
  updateNodeParams: (id: string, params: Record<string, unknown>) => void;
  moveNode: (id: string, position: NodePosition) => void;
  moveNodes: (updates: { id: string; position: NodePosition }[]) => void;
  deleteNodes: (ids: string[]) => void;

  addEdge: (edge: MoraEdge) => void;
  deleteEdges: (ids: string[]) => void;
}

export type CanvasSlice = CanvasState & CanvasActions;

type Setter = (recipe: (draft: Draft<AppState>) => void) => void;

export function createCanvasSlice(set: Setter): CanvasSlice {
  return {
    projectId: null,
    name: "Untitled",
    nodes: [],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    revision: 0,

    loadProject: (p) =>
      { set((s) => {
        s.projectId = p.id;
        s.name = p.name;
        s.nodes = p.nodes;
        s.edges = p.edges;
        s.viewport = p.viewport;
        s.selectedNodeIds = [];
        s.selectedEdgeIds = [];
        s.revision = 0;
        s.thread = p.agentThread
          ? { ...DEFAULT_AGENT_THREAD, ...p.agentThread, totalUsage: p.agentThread.totalUsage }
          : { ...DEFAULT_AGENT_THREAD, messages: [] };
        s.running = false;
      }); },

    unloadProject: () =>
      { set((s) => {
        s.projectId = null;
        s.name = "Untitled";
        s.nodes = [];
        s.edges = [];
        s.viewport = { x: 0, y: 0, zoom: 1 };
        s.selectedNodeIds = [];
        s.selectedEdgeIds = [];
        s.revision = 0;
        s.thread = { ...DEFAULT_AGENT_THREAD, messages: [] };
        s.running = false;
      }); },

    setName: (name) =>
      { set((s) => {
        s.name = name.trim() || "Untitled";
        bump(s);
      }); },

    setViewport: (vp) =>
      { set((s) => {
        s.viewport = vp;
        // Viewport changes don't bump revision — they happen on every pan/zoom,
        // and autosaving every micro-pan would thrash IndexedDB. Saved on idle/unmount.
      }); },

    addNode: (node) =>
      { set((s) => {
        s.nodes.push(node);
        bump(s);
      }); },

    updateNode: (id, partial) =>
      { set((s) => {
        const existing = s.nodes.find((n) => n.id === id);
        if (!existing) return;
        Object.assign(existing, partial, { updatedAt: Date.now() });
        bump(s);
      }); },

    updateNodeParams: (id, params) =>
      { set((s) => {
        const existing = s.nodes.find((n) => n.id === id);
        if (!existing) return;
        existing.params = { ...existing.params, ...params };
        existing.updatedAt = Date.now();
        bump(s);
      }); },

    moveNode: (id, position) =>
      { set((s) => {
        const node = s.nodes.find((n) => n.id === id);
        if (!node) return;
        node.position = position;
        node.updatedAt = Date.now();
        bump(s);
      }); },

    moveNodes: (updates) =>
      { set((s) => {
        const byId = new Map(updates.map((u) => [u.id, u.position]));
        const ts = Date.now();
        for (const node of s.nodes) {
          const pos = byId.get(node.id);
          if (pos) {
            node.position = pos;
            node.updatedAt = ts;
          }
        }
        bump(s);
      }); },

    deleteNodes: (ids) =>
      { set((s) => {
        if (ids.length === 0) return;
        const idSet = new Set(ids);
        s.nodes = s.nodes.filter((n) => !idSet.has(n.id));
        s.edges = s.edges.filter((e) => !idSet.has(e.source) && !idSet.has(e.target));
        s.selectedNodeIds = s.selectedNodeIds.filter((id) => !idSet.has(id));
        bump(s);
      }); },

    addEdge: (edge) =>
      { set((s) => {
        // Dedup by (source, sourcePort, target, targetPort)
        const dup = s.edges.some(
          (e) =>
            e.source === edge.source &&
            e.sourcePort === edge.sourcePort &&
            e.target === edge.target &&
            e.targetPort === edge.targetPort,
        );
        if (dup) return;
        s.edges.push(edge);
        bump(s);
      }); },

    deleteEdges: (ids) =>
      { set((s) => {
        if (ids.length === 0) return;
        const idSet = new Set(ids);
        s.edges = s.edges.filter((e) => !idSet.has(e.id));
        s.selectedEdgeIds = s.selectedEdgeIds.filter((id) => !idSet.has(id));
        bump(s);
      }); },
  };
}

function bump(s: Draft<AppState>): void {
  s.revision++;
}
