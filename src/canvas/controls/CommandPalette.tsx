import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import {
  Command as CommandIcon, FileText, MessageSquare, Image as ImageIcon,
  Sparkles, Video, Upload, StickyNote, Layers, ArrowLeft, Settings as SettingsIcon,
  Undo2, Redo2, Download, Upload as ImportIcon, Bot, Play, Square, Trash2,
} from "lucide-react";
import { Dialog, DialogContent } from "@/ui/primitives/Dialog";
import { cn } from "@/lib/cn";
import { useStore, undo, redo, canUndo, canRedo } from "@/state/store";
import { useReactFlow } from "@xyflow/react";
import { createNode } from "@/canvas/nodeFactory";
import type { NodeKind } from "@/types/node";
import type { AgentMode } from "@/types/agent";
import { engine } from "@/exec/ExecutionEngine";
import { exportProject, triggerDownload, suggestedFileName, importProject } from "@/persistence/exportImport";
import { toast } from "@/ui/toast";
import { isExecutable } from "@/exec/inputResolver";

interface Command {
  id: string;
  title: string;
  subtitle?: string;
  category: "Canvas" | "Project" | "Agent" | "Navigation" | "View" | "Help";
  icon: ReactNode;
  shortcut?: string[];
  keywords?: string[];
  perform: () => void;
}

export function CommandPalette({
  onOpenShortcutsHelp,
}: { onOpenShortcutsHelp: () => void }): ReactNode {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [, setLocation] = useLocation();
  const projectId = useStore((s) => s.projectId);
  const nodes = useStore((s) => s.nodes);
  const name = useStore((s) => s.name);
  const mode = useStore((s) => s.thread.mode);
  const addNode = useStore((s) => s.addNode);
  const setMode = useStore((s) => s.setMode);
  const clearThread = useStore((s) => s.clearThread);
  const deleteNodes = useStore((s) => s.deleteNodes);
  const selectedNodeIds = useStore((s) => s.selectedNodeIds);

  // Safely access the React Flow viewport (only available inside a ReactFlowProvider).
  const rf = useReactFlow();

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(() => {
    if (!open) { setQuery(""); setHighlight(0); }
    else requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  // Spawn a node at the center of the current viewport.
  const spawnAtCenter = useCallback((kind: NodeKind) => {
    const vp = typeof window !== "undefined"
      ? { x: window.innerWidth / 2, y: window.innerHeight / 2 }
      : { x: 0, y: 0 };
    const pos = rf.screenToFlowPosition(vp);
    const node = createNode(kind, pos);
    addNode(node);
  }, [rf, addNode]);

  const exportActive = useCallback(() => {
    if (!projectId) return;
    exportProject(projectId).then((blob) => {
      triggerDownload(blob, suggestedFileName(name));
      toast.success("Project exported");
    }).catch((err: unknown) => {
      toast.error((err instanceof Error ? err.message : "Export failed"));
    });
  }, [projectId, name]);

  const importFile = useCallback(() => {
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
  }, [setLocation]);

  const commands: Command[] = useMemo(() => {
    const addNodeCmd = (kind: NodeKind, label: string, sub: string, icon: ReactNode): Command => ({
      id: `canvas.add.${kind}`,
      title: `Add: ${label}`,
      subtitle: sub,
      category: "Canvas",
      icon,
      keywords: [kind, "spawn", "new", "create"],
      perform: () => { spawnAtCenter(kind); },
    });

    const modeCmd = (m: AgentMode, label: string): Command => ({
      id: `agent.mode.${m}`,
      title: `Agent: ${label}`,
      subtitle: `Switch agent to ${label} mode`,
      category: "Agent",
      icon: <Bot size={14} />,
      keywords: ["mode", m],
      perform: () => { setMode(m); },
    });

    const list: Command[] = [
      addNodeCmd("text-prompt", "Text prompt", "Plain-text block", <FileText size={14} />),
      addNodeCmd("llm-chat", "LLM chat", "GPT / Claude / Gemini", <MessageSquare size={14} />),
      addNodeCmd("image-gen", "Image generate", "FLUX, Imagen, SD, gpt-image", <ImageIcon size={14} />),
      addNodeCmd("image-to-image", "Image edit", "Remix an upstream image", <Sparkles size={14} />),
      addNodeCmd("video-gen", "Video generate", "Kling, Veo, Runway", <Video size={14} />),
      addNodeCmd("image-display", "Image display", "Preview an upstream image", <ImageIcon size={14} />),
      addNodeCmd("file-upload", "Upload", "Image or video from disk", <Upload size={14} />),
      addNodeCmd("sticky", "Sticky note", "Free-form note", <StickyNote size={14} />),
      addNodeCmd("group", "Group frame", "Resizable background frame", <Layers size={14} />),

      {
        id: "canvas.run-all",
        title: "Run all",
        subtitle: nodes.some((n) => isExecutable(n.kind)) ? "Execute every runnable node" : "Nothing to run yet",
        category: "Canvas",
        icon: <Play size={14} />,
        shortcut: ["⌘", "R"],
        perform: () => { void engine.run({ nodeIds: [], reason: "user" }); },
      },
      {
        id: "canvas.stop-all",
        title: "Stop all",
        subtitle: "Cancel every in-flight run",
        category: "Canvas",
        icon: <Square size={14} />,
        perform: () => { engine.cancelAll(); },
      },
      {
        id: "canvas.delete-selection",
        title: "Delete selection",
        subtitle: selectedNodeIds.length > 0 ? `${selectedNodeIds.length} selected` : "Nothing selected",
        category: "Canvas",
        icon: <Trash2 size={14} />,
        shortcut: ["Del"],
        perform: () => { if (selectedNodeIds.length > 0) deleteNodes(selectedNodeIds); },
      },
      {
        id: "view.undo",
        title: "Undo",
        category: "View",
        icon: <Undo2 size={14} />,
        shortcut: ["⌘", "Z"],
        perform: () => { if (canUndo()) undo(); },
      },
      {
        id: "view.redo",
        title: "Redo",
        category: "View",
        icon: <Redo2 size={14} />,
        shortcut: ["⌘", "⇧", "Z"],
        perform: () => { if (canRedo()) redo(); },
      },
      {
        id: "project.export",
        title: "Export project",
        subtitle: "Download as .mora.json",
        category: "Project",
        icon: <Download size={14} />,
        shortcut: ["⌘", "E"],
        perform: exportActive,
      },
      {
        id: "project.import",
        title: "Import project",
        subtitle: "Open a .mora.json file",
        category: "Project",
        icon: <ImportIcon size={14} />,
        shortcut: ["⌘", "I"],
        perform: importFile,
      },
      {
        id: "agent.clear",
        title: "Agent: Clear conversation",
        subtitle: "Forget the chat in this project",
        category: "Agent",
        icon: <Trash2 size={14} />,
        perform: () => { clearThread(); },
      },
      modeCmd("assist", "Assist"),
      modeCmd("auto", "Auto"),
      modeCmd("plan", "Plan"),
      {
        id: "nav.back",
        title: "Back to projects",
        category: "Navigation",
        icon: <ArrowLeft size={14} />,
        perform: () => { setLocation("/"); },
      },
      {
        id: "nav.settings",
        title: "Open settings",
        category: "Navigation",
        icon: <SettingsIcon size={14} />,
        perform: () => { setLocation("/settings"); },
      },
      {
        id: "help.shortcuts",
        title: "Keyboard shortcuts",
        subtitle: "See all shortcuts",
        category: "Help",
        icon: <CommandIcon size={14} />,
        shortcut: ["?"],
        perform: () => { onOpenShortcutsHelp(); },
      },
    ];
    return list.filter((c) => {
      // Mark the current mode command as inactive.
      if (c.id === `agent.mode.${mode}`) return false;
      return true;
    });
  }, [spawnAtCenter, exportActive, importFile, setLocation, selectedNodeIds, deleteNodes, nodes, setMode, clearThread, mode, onOpenShortcutsHelp]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => {
      const hay = [c.title, c.subtitle ?? "", c.category, ...(c.keywords ?? [])].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [commands, query]);

  useEffect(() => { setHighlight(0); }, [filtered.length]);

  const runCommand = (cmd: Command): void => {
    cmd.perform();
    setOpen(false);
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => Math.min(filtered.length - 1, h + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(0, h - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const cmd = filtered[highlight];
      if (cmd) runCommand(cmd);
    }
  };

  // Scroll highlighted row into view as the user arrows around.
  useEffect(() => {
    if (!listRef.current) return;
    const el = listRef.current.querySelector<HTMLButtonElement>(`[data-cmd-idx="${highlight}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [highlight]);

  const grouped = useMemo(() => {
    const groups: { label: string; items: { cmd: Command; idx: number }[] }[] = [];
    filtered.forEach((cmd, idx) => {
      const last = groups[groups.length - 1];
      if (last?.label === cmd.category) last.items.push({ cmd, idx });
      else groups.push({ label: cmd.category, items: [{ cmd, idx }] });
    });
    return groups;
  }, [filtered]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        width="lg"
        hideCloseButton
        className="p-0 overflow-hidden max-h-[70vh] flex flex-col"
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-mora-border">
          <CommandIcon size={14} className="text-mora-fg-muted shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); }}
            onKeyDown={onInputKeyDown}
            placeholder="Type a command or search…"
            aria-label="Command search"
            className="flex-1 bg-transparent border-0 outline-none text-sm text-mora-fg placeholder:text-mora-fg-faint"
          />
          <kbd className="mora-kbd">Esc</kbd>
        </div>
        <div ref={listRef} className="flex-1 overflow-y-auto py-1.5">
          {grouped.length === 0 ? (
            <div className="px-3 py-6 text-xs text-mora-fg-faint text-center">No commands match.</div>
          ) : (
            grouped.map((g) => (
              <div key={g.label}>
                <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-mora-fg-faint">{g.label}</div>
                {g.items.map(({ cmd, idx }) => (
                  <button
                    key={cmd.id}
                    type="button"
                    data-cmd-idx={idx}
                    onClick={() => { runCommand(cmd); }}
                    onMouseEnter={() => { setHighlight(idx); }}
                    className={cn(
                      "w-full px-3 py-1.5 flex items-center gap-2.5 text-left transition-colors",
                      idx === highlight ? "bg-mora-bg-elev-2" : "",
                    )}
                  >
                    <span className={cn("shrink-0", idx === highlight ? "text-mora-accent" : "text-mora-fg-muted")}>
                      {cmd.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-mora-fg truncate">{cmd.title}</div>
                      {cmd.subtitle ? (
                        <div className="text-[11px] text-mora-fg-faint truncate">{cmd.subtitle}</div>
                      ) : null}
                    </div>
                    {cmd.shortcut ? (
                      <div className="flex items-center gap-0.5 shrink-0">
                        {cmd.shortcut.map((k, i) => <kbd key={i} className="mora-kbd">{k}</kbd>)}
                      </div>
                    ) : null}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
