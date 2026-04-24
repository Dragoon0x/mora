import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "wouter";
import {
  ArrowLeft, Undo2, Redo2, Download, Upload, Settings as SettingsIcon, Save,
  CheckCircle2, AlertCircle, Loader2, Play, Square,
} from "lucide-react";
import { Button } from "@/ui/primitives/Button";
import { Tooltip } from "@/ui/primitives/Tooltip";
import { useStore, undo, redo, canUndo, canRedo } from "@/state/store";
import { exportProject, triggerDownload, suggestedFileName, importProject } from "@/persistence/exportImport";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";
import { engine } from "@/exec/ExecutionEngine";
import { isExecutable } from "@/exec/inputResolver";

interface ToolbarProps {
  saveStatus: "idle" | "saving" | "saved" | "error";
  onProjectImported: (newProjectId: string) => void;
}

export function Toolbar({ saveStatus, onProjectImported }: ToolbarProps): ReactNode {
  const projectId = useStore((s) => s.projectId);
  const name = useStore((s) => s.name);
  const setName = useStore((s) => s.setName);
  const [draftName, setDraftName] = useState(name);
  const [editing, setEditing] = useState(false);

  useEffect(() => { setDraftName(name); }, [name]);

  const [undoEnabled, setUndoEnabled] = useState(false);
  const [redoEnabled, setRedoEnabled] = useState(false);
  // Refresh undo/redo button state on every revision change.
  const revision = useStore((s) => s.revision);
  useEffect(() => {
    setUndoEnabled(canUndo());
    setRedoEnabled(canRedo());
  }, [revision]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const meta = e.metaKey || e.ctrlKey;
      if (!meta) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((key === "z" && e.shiftKey) || key === "y") { e.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, []);

  const onExport = async (): Promise<void> => {
    if (!projectId) return;
    try {
      const blob = await exportProject(projectId);
      triggerDownload(blob, suggestedFileName(name));
      toast.success("Project exported");
    } catch (err) {
      toast.error(`Export failed: ${(err as Error).message}`);
    }
  };

  const onImportClick = (): void => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,.mora,application/json";
    input.onchange = async (): Promise<void> => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const project = await importProject(file, { asCopy: true });
        toast.success(`Imported "${project.name}"`);
        onProjectImported(project.id);
      } catch (err) {
        toast.error(`Import failed: ${(err as Error).message}`);
      }
    };
    input.click();
  };

  const commitName = (): void => {
    setEditing(false);
    if (draftName.trim() !== name) setName(draftName);
  };

  return (
    <div className="absolute top-3 left-3 right-3 z-30 flex items-center gap-2 pointer-events-none">
      <div className="mora-panel pointer-events-auto px-1.5 py-1.5 flex items-center gap-1">
        <Tooltip content="All projects">
          <Link href="/" className="mora-btn-icon" aria-label="Back to projects">
            <ArrowLeft size={16} />
          </Link>
        </Tooltip>
      </div>

      <div className="mora-panel pointer-events-auto px-2 py-1.5 flex items-center gap-1.5 max-w-md flex-1">
        {editing ? (
          <input
            value={draftName}
            autoFocus
            onChange={(e) => { setDraftName(e.target.value); }}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); commitName(); }
              else if (e.key === "Escape") { setDraftName(name); setEditing(false); }
            }}
            className="mora-input h-7 flex-1"
            aria-label="Project name"
          />
        ) : (
          <button
            type="button"
            onClick={() => { setEditing(true); }}
            className="text-sm font-medium text-mora-fg hover:text-mora-fg-muted truncate flex-1 text-left h-7 px-1"
          >
            {name}
          </button>
        )}
        <SaveBadge status={saveStatus} />
      </div>

      <RunAllControl />

      <div className="mora-panel pointer-events-auto px-1.5 py-1.5 flex items-center gap-1">
        <Tooltip content="Undo (⌘Z)">
          <Button variant="icon" disabled={!undoEnabled} onClick={() => { undo(); }} aria-label="Undo">
            <Undo2 size={16} />
          </Button>
        </Tooltip>
        <Tooltip content="Redo (⌘⇧Z)">
          <Button variant="icon" disabled={!redoEnabled} onClick={() => { redo(); }} aria-label="Redo">
            <Redo2 size={16} />
          </Button>
        </Tooltip>
        <div className="mora-vdivider mx-1" />
        <Tooltip content="Export project">
          <Button variant="icon" onClick={() => { void onExport(); }} aria-label="Export">
            <Download size={16} />
          </Button>
        </Tooltip>
        <Tooltip content="Import project">
          <Button variant="icon" onClick={onImportClick} aria-label="Import">
            <Upload size={16} />
          </Button>
        </Tooltip>
        <div className="mora-vdivider mx-1" />
        <Tooltip content="Settings">
          <Link href="/settings" className="mora-btn-icon" aria-label="Settings">
            <SettingsIcon size={16} />
          </Link>
        </Tooltip>
      </div>
    </div>
  );
}

function RunAllControl(): ReactNode {
  const nodes = useStore((s) => s.nodes);
  const running = useMemo(
    () => nodes.some((n) => n.status.state === "running" || n.status.state === "streaming" || n.status.state === "queued"),
    [nodes],
  );
  const anyExecutable = useMemo(() => nodes.some((n) => isExecutable(n.kind)), [nodes]);

  if (!anyExecutable) return null;

  if (running) {
    return (
      <div className="mora-panel pointer-events-auto px-1.5 py-1.5 flex items-center gap-1">
        <Tooltip content="Stop all running nodes">
          <Button variant="danger" onClick={() => { engine.cancelAll(); }} leadingIcon={<Square size={12} fill="currentColor" />}>
            Stop
          </Button>
        </Tooltip>
      </div>
    );
  }
  return (
    <div className="mora-panel pointer-events-auto px-1.5 py-1.5 flex items-center gap-1">
      <Tooltip content="Run all executable nodes">
        <Button
          variant="primary"
          onClick={() => { void engine.run({ nodeIds: [], reason: "user" }).then((r) => {
            if (r.failed.length > 0) toast.error(r.failed[0]?.message ?? "Run failed");
          }); }}
          leadingIcon={<Play size={12} fill="currentColor" />}
        >
          Run all
        </Button>
      </Tooltip>
    </div>
  );
}

function SaveBadge({ status }: { status: ToolbarProps["saveStatus"] }): ReactNode {
  if (status === "saving") {
    return (
      <span className="text-[10px] text-mora-fg-faint flex items-center gap-1">
        <Loader2 size={11} className="animate-spin" />
        saving
      </span>
    );
  }
  if (status === "saved") {
    return (
      <span className={cn("text-[10px] text-mora-fg-faint flex items-center gap-1")}>
        <CheckCircle2 size={11} className="text-mora-success" />
        saved
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="text-[10px] text-mora-error flex items-center gap-1">
        <AlertCircle size={11} />
        save failed
      </span>
    );
  }
  return (
    <span className="text-[10px] text-mora-fg-faint flex items-center gap-1">
      <Save size={11} />
      idle
    </span>
  );
}
