import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocation, useRoute } from "wouter";
import { Loader2 } from "lucide-react";
import { ReactFlowProvider } from "@xyflow/react";
import { CanvasInner } from "@/canvas/Canvas";
import { Toolbar } from "@/canvas/controls/Toolbar";
import { CommandPalette } from "@/canvas/controls/CommandPalette";
import { ShortcutsDialog } from "@/canvas/controls/ShortcutsDialog";
import { Inspector } from "@/panels/RightPanel/Inspector";
import { AgentPanel } from "@/panels/AgentPanel/AgentPanel";
import { useStore, clearHistory } from "@/state/store";
import { useAutosave, type AutosaveStatus } from "@/state/useAutosave";
import { getProject } from "@/persistence/projectsRepo";
import { TooltipProvider } from "@/ui/primitives/Tooltip";
import { exportProject, triggerDownload, suggestedFileName, importProject } from "@/persistence/exportImport";
import { toast } from "@/ui/toast";

export function ProjectRoute(): ReactNode {
  const [, params] = useRoute<{ id: string }>("/p/:id");
  const [, setLocation] = useLocation();
  const projectId = params?.id;
  const loadProject = useStore((s) => s.loadProject);
  const unloadProject = useStore((s) => s.unloadProject);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<AutosaveStatus>("idle");
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void getProject(projectId).then((p) => {
      if (cancelled) return;
      if (!p) {
        setLoadError("Project not found.");
        setLoading(false);
        return;
      }
      loadProject(p);
      clearHistory();
      setLoading(false);
    }).catch((err: unknown) => {
      if (!cancelled) {
        setLoadError(err instanceof Error ? err.message : "Failed to load project");
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
      unloadProject();
      clearHistory();
    };
  }, [projectId, loadProject, unloadProject]);

  useAutosave(setSaveStatus);

  const handleProjectImported = useCallback((newId: string) => {
    setLocation(`/p/${newId}`);
  }, [setLocation]);

  // ⌘E / ⌘I global shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;
      const k = e.key.toLowerCase();
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      if (k === "e" && projectId) {
        e.preventDefault();
        exportProject(projectId)
          .then((b) => { triggerDownload(b, suggestedFileName(useStore.getState().name)); toast.success("Project exported"); })
          .catch((err: unknown) => { toast.error(err instanceof Error ? err.message : "Export failed"); });
      } else if (k === "i") {
        e.preventDefault();
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".json,.mora,application/json";
        input.onchange = (): void => {
          const file = input.files?.[0];
          if (!file) return;
          importProject(file, { asCopy: true })
            .then((p) => { toast.success(`Imported "${p.name}"`); setLocation(`/p/${p.id}`); })
            .catch((err: unknown) => { toast.error(err instanceof Error ? err.message : "Import failed"); });
        };
        input.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, [projectId, setLocation]);

  if (loading) {
    return (
      <div className="absolute inset-0 flex items-center justify-center text-mora-fg-muted bg-mora-bg">
        <Loader2 size={20} className="animate-spin" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-mora-fg-muted bg-mora-bg">
        <div className="text-base">{loadError}</div>
        <button onClick={() => { setLocation("/"); }} className="mora-btn-secondary">
          Back to projects
        </button>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <ReactFlowProvider>
        <div className="absolute inset-0 bg-mora-bg">
          <CanvasInner
            rightSlot={
              <div className="absolute top-3 right-3 z-20 pointer-events-none">
                <Inspector />
              </div>
            }
          />
          <Toolbar saveStatus={saveStatus} onProjectImported={handleProjectImported} />
          <div
            className="absolute bottom-3 right-3 z-30 pointer-events-none"
            data-testid="agent-panel-slot"
          >
            <AgentPanel />
          </div>
          <CommandPalette onOpenShortcutsHelp={() => { setShortcutsOpen(true); }} />
          <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
        </div>
      </ReactFlowProvider>
    </TooltipProvider>
  );
}
