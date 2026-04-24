import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { temporal } from "zundo";

import type { Project } from "@/types/project";
import { CURRENT_PROJECT_SCHEMA_VERSION } from "@/types/project";

import { createCanvasSlice, type CanvasSlice } from "./slices/canvasSlice";
import { createSelectionSlice, type SelectionSlice } from "./slices/selectionSlice";
import { createSettingsSlice, type SettingsSlice } from "./slices/settingsSlice";
import { createAgentSlice, type AgentSlice, _wireGetLatest } from "./slices/agentSlice";

export type AppState = CanvasSlice & SelectionSlice & SettingsSlice & AgentSlice;

/**
 * Root store. Slices:
 *   canvas    — nodes, edges, viewport, project metadata
 *   selection — which nodes/edges are selected
 *   settings  — theme
 *   agent     — agent thread (per-project)
 *
 * Middleware (innermost → outermost):
 *   immer    — ergonomic mutable-style draft updates
 *   temporal — undo/redo stack scoped to the canvas data only
 */
export const useStore = create<AppState>()(
  temporal(
    immer((set, get) => ({
      ...createCanvasSlice(set),
      ...createSelectionSlice(set),
      ...createSettingsSlice(set, get),
      ...createAgentSlice(set),
    })),
    {
      // Track only the canvas data (not selection, settings, or agent) in undo history.
      partialize: (state) => ({
        name: state.name,
        nodes: state.nodes,
        edges: state.edges,
        viewport: state.viewport,
      }),
      limit: 100,
      handleSet: (handleSet) => {
        let timer: ReturnType<typeof setTimeout> | null = null;
        return (pastState) => {
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => {
            handleSet(pastState);
            timer = null;
          }, 200);
        };
      },
      equality: (past, current) =>
        past.name === current.name &&
        past.nodes === current.nodes &&
        past.edges === current.edges,
    },
  ),
);

export const useTemporalStore = useStore.temporal;

_wireGetLatest(() => useStore.getState());

/** Undo/redo helpers — read-friendly wrappers over zundo's API. */
export const undo = (): void => { useTemporalStore.getState().undo(); };
export const redo = (): void => { useTemporalStore.getState().redo(); };
export const clearHistory = (): void => { useTemporalStore.getState().clear(); };
export const canUndo = (): boolean => useTemporalStore.getState().pastStates.length > 0;
export const canRedo = (): boolean => useTemporalStore.getState().futureStates.length > 0;

/** Take a Project snapshot from the live store (for autosave / export). */
export function getProjectSnapshot(): Project | null {
  const s = useStore.getState();
  if (!s.projectId) return null;
  return {
    id: s.projectId,
    name: s.name,
    nodes: s.nodes,
    edges: s.edges,
    viewport: s.viewport,
    createdAt: 0,            // overwritten by repo before write
    updatedAt: Date.now(),
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    agentThread: s.thread,
  };
}
