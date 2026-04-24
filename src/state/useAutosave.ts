import { useEffect, useRef } from "react";
import { useStore, getProjectSnapshot } from "./store";
import { createAutosaver, type Autosaver } from "@/persistence/autosave";
import { getProject } from "@/persistence/projectsRepo";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Wires the active project's canvas state to IndexedDB autosave.
 * Mount once at the project route; pass an `onStatus` callback to surface state in the UI.
 */
export function useAutosave(onStatus?: (status: AutosaveStatus) => void): void {
  const projectId = useStore((s) => s.projectId);
  const revision = useStore((s) => s.revision);
  const saverRef = useRef<Autosaver | null>(null);

  useEffect(() => {
    if (!projectId) return;
    const saver = createAutosaver({
      onSaved: () => onStatus?.("saved"),
      onError: () => onStatus?.("error"),
    });
    saverRef.current = saver;
    return () => {
      void saver.flush().finally(() => { saver.dispose(); });
      saverRef.current = null;
    };
  }, [projectId, onStatus]);

  // On revision bump, schedule a save.
  useEffect(() => {
    if (!projectId || revision === 0) return;
    const snap = getProjectSnapshot();
    if (!snap) return;
    onStatus?.("saving");
    // Need to preserve createdAt — read existing once and merge.
    void getProject(projectId).then((existing) => {
      if (!existing) return;
      saverRef.current?.schedule({
        ...snap,
        createdAt: existing.createdAt,
      });
    });
  }, [revision, projectId, onStatus]);

  // Flush on unmount / page hide.
  useEffect(() => {
    const handler = (): void => { void saverRef.current?.flush(); };
    window.addEventListener("pagehide", handler);
    window.addEventListener("beforeunload", handler);
    return () => {
      window.removeEventListener("pagehide", handler);
      window.removeEventListener("beforeunload", handler);
    };
  }, []);
}
