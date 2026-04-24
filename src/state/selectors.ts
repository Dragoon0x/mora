import type { AppState } from "./store";
import type { MoraNode } from "@/types/node";
import type { MoraEdge } from "@/types/edge";

export const selectNodeIds = (s: AppState): string[] => s.nodes.map((n) => n.id);

export const selectNodeById =
  (id: string) =>
  (s: AppState): MoraNode | undefined =>
    s.nodes.find((n) => n.id === id);

export const selectEdgeById =
  (id: string) =>
  (s: AppState): MoraEdge | undefined =>
    s.edges.find((e) => e.id === id);

export const selectSelectedNodes = (s: AppState): MoraNode[] => {
  const set = new Set(s.selectedNodeIds);
  return s.nodes.filter((n) => set.has(n.id));
};

export const selectFirstSelectedNode = (s: AppState): MoraNode | null => {
  if (s.selectedNodeIds.length === 0) return null;
  return s.nodes.find((n) => n.id === s.selectedNodeIds[0]) ?? null;
};

export const selectHasProject = (s: AppState): boolean => s.projectId !== null;
