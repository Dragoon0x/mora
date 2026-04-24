import type { Draft } from "immer";
import type { AppState } from "../store";

export interface SelectionState {
  selectedNodeIds: string[];
  selectedEdgeIds: string[];
}

export interface SelectionActions {
  setSelection: (nodeIds: string[], edgeIds: string[]) => void;
  clearSelection: () => void;
}

export type SelectionSlice = SelectionState & SelectionActions;

type Setter = (recipe: (draft: Draft<AppState>) => void) => void;

export function createSelectionSlice(set: Setter): SelectionSlice {
  return {
    selectedNodeIds: [],
    selectedEdgeIds: [],

    setSelection: (nodeIds, edgeIds) =>
      { set((s) => {
        s.selectedNodeIds = nodeIds;
        s.selectedEdgeIds = edgeIds;
      }); },

    clearSelection: () =>
      { set((s) => {
        s.selectedNodeIds = [];
        s.selectedEdgeIds = [];
      }); },
  };
}
