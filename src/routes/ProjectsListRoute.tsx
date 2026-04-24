import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Plus, FileText, Trash2, Copy, Pencil, Upload, Settings as SettingsIcon } from "lucide-react";
import {
  createProject, deleteProject, duplicateProject, listProjects, renameProject,
} from "@/persistence/projectsRepo";
import { importProject } from "@/persistence/exportImport";
import type { ProjectSummary } from "@/types/project";
import { Button } from "@/ui/primitives/Button";
import { Dialog, DialogContent, DialogTrigger } from "@/ui/primitives/Dialog";
import { Input } from "@/ui/primitives/Input";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/ui/primitives/DropdownMenu";
import { Tooltip, TooltipProvider } from "@/ui/primitives/Tooltip";
import { toast } from "@/ui/toast";
import { requestPersistentStorage } from "@/persistence/db";

export function ProjectsListRoute(): ReactNode {
  const [, setLocation] = useLocation();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const refresh = useCallback(async (): Promise<void> => {
    const list = await listProjects();
    setProjects(list);
  }, []);

  useEffect(() => {
    void requestPersistentStorage();
    void refresh();
  }, [refresh]);

  const handleCreate = useCallback(async (): Promise<void> => {
    const trimmed = newName.trim() || "Untitled";
    const project = await createProject(trimmed);
    setNewName("");
    setCreateOpen(false);
    setLocation(`/p/${project.id}`);
  }, [newName, setLocation]);

  const handleRename = useCallback(async (): Promise<void> => {
    if (!renameId) return;
    await renameProject(renameId, renameDraft);
    setRenameId(null);
    setRenameDraft("");
    await refresh();
    toast.success("Project renamed");
  }, [renameId, renameDraft, refresh]);

  const handleDelete = useCallback(async (id: string): Promise<void> => {
    if (!confirm("Delete this project? This cannot be undone.")) return;
    await deleteProject(id);
    await refresh();
    toast.success("Project deleted");
  }, [refresh]);

  const handleDuplicate = useCallback(async (id: string): Promise<void> => {
    const copy = await duplicateProject(id);
    await refresh();
    toast.success(`Duplicated as "${copy.name}"`);
  }, [refresh]);

  const handleImport = useCallback((): void => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,.mora,application/json";
    input.onchange = async (): Promise<void> => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const project = await importProject(file, { asCopy: true });
        toast.success(`Imported "${project.name}"`);
        setLocation(`/p/${project.id}`);
      } catch (err) {
        toast.error(`Import failed: ${(err as Error).message}`);
      }
    };
    input.click();
  }, [setLocation]);

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-mora-bg text-mora-fg">
        <header className="border-b border-mora-border bg-mora-bg-elev/60 backdrop-blur sticky top-0 z-10">
          <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <BrandMark />
              <h1 className="text-lg font-semibold tracking-tight">mora</h1>
              <span className="text-[10px] uppercase tracking-wider text-mora-fg-faint border border-mora-border rounded px-1.5 py-0.5">
                local · BYOK
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Tooltip content="Settings">
                <Link href="/settings" className="mora-btn-icon" aria-label="Settings">
                  <SettingsIcon size={16} />
                </Link>
              </Tooltip>
            </div>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-base font-medium text-mora-fg-muted">Your projects</h2>
            <div className="flex items-center gap-2">
              <Button variant="secondary" leadingIcon={<Upload size={14} />} onClick={handleImport}>
                Import
              </Button>
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button variant="primary" leadingIcon={<Plus size={14} />}>New project</Button>
                </DialogTrigger>
                <DialogContent title="Create project" width="sm">
                  <Input
                    autoFocus
                    placeholder="Untitled"
                    value={newName}
                    onChange={(e) => { setNewName(e.target.value); }}
                    onKeyDown={(e) => { if (e.key === "Enter") void handleCreate(); }}
                    aria-label="Project name"
                  />
                  <div className="flex justify-end gap-2 mt-4">
                    <Button onClick={() => { setCreateOpen(false); }}>Cancel</Button>
                    <Button variant="primary" onClick={() => { void handleCreate(); }}>Create</Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {projects === null ? (
            <ProjectsLoading />
          ) : projects.length === 0 ? (
            <EmptyState onCreate={() => { setCreateOpen(true); }} onImport={handleImport} />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {projects.map((p) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  onOpen={() => { setLocation(`/p/${p.id}`); }}
                  onRename={() => { setRenameId(p.id); setRenameDraft(p.name); }}
                  onDuplicate={() => { void handleDuplicate(p.id); }}
                  onDelete={() => { void handleDelete(p.id); }}
                />
              ))}
            </div>
          )}
        </main>

        <Dialog open={renameId !== null} onOpenChange={(open) => { if (!open) setRenameId(null); }}>
          <DialogContent title="Rename project" width="sm">
            <Input
              autoFocus
              value={renameDraft}
              onChange={(e) => { setRenameDraft(e.target.value); }}
              onKeyDown={(e) => { if (e.key === "Enter") void handleRename(); }}
              aria-label="New name"
            />
            <div className="flex justify-end gap-2 mt-4">
              <Button onClick={() => { setRenameId(null); }}>Cancel</Button>
              <Button variant="primary" onClick={() => { void handleRename(); }}>Save</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}

function BrandMark(): ReactNode {
  return (
    <div className="h-7 w-7 rounded-md bg-mora-bg-elev-2 border border-mora-border flex items-center justify-center">
      <svg viewBox="0 0 32 32" className="h-4 w-4">
        <circle cx="10" cy="16" r="3" fill="var(--color-mora-accent)" />
        <circle cx="22" cy="10" r="3" fill="var(--color-mora-port-video)" />
        <circle cx="22" cy="22" r="3" fill="var(--color-mora-port-text)" />
        <path d="M13 16 L19 10 M13 16 L19 22" stroke="var(--color-mora-fg-faint)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function ProjectCard(props: {
  project: ProjectSummary;
  onOpen: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}): ReactNode {
  const { project, onOpen, onRename, onDuplicate, onDelete } = props;
  return (
    <div className="mora-card p-4 hover:border-mora-border-strong transition-colors group relative">
      <button
        type="button"
        onClick={onOpen}
        className="absolute inset-0 rounded-[var(--radius-mora)] focus:outline-none focus-visible:ring-2 focus-visible:ring-mora-accent"
        aria-label={`Open ${project.name}`}
      />
      <div className="relative pointer-events-none flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-mora-fg">
            <FileText size={14} className="text-mora-fg-muted shrink-0" />
            <span className="text-sm font-medium truncate">{project.name}</span>
          </div>
          <div className="mt-2 text-[11px] text-mora-fg-faint flex items-center gap-3">
            <span>{project.nodeCount} {project.nodeCount === 1 ? "node" : "nodes"}</span>
            <span>•</span>
            <span>edited {timeAgo(project.updatedAt)}</span>
          </div>
        </div>
        <div className="pointer-events-auto opacity-0 group-hover:opacity-100 transition-opacity">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="icon" aria-label="Project menu" onClick={(e) => { e.stopPropagation(); }}>
                <Pencil size={14} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={onRename}>
                <Pencil size={12} /> Rename
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onDuplicate}>
                <Copy size={12} /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onDelete} destructive>
                <Trash2 size={12} /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

function ProjectsLoading(): ReactNode {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="mora-card p-4 animate-pulse">
          <div className="h-4 w-1/2 bg-mora-bg-elev-2 rounded" />
          <div className="h-3 w-1/3 bg-mora-bg-elev-2 rounded mt-3" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ onCreate, onImport }: { onCreate: () => void; onImport: () => void }): ReactNode {
  return (
    <div className="mora-card border-dashed py-16 px-6 text-center">
      <div className="mx-auto h-12 w-12 rounded-full bg-mora-bg-elev-2 border border-mora-border flex items-center justify-center mb-4">
        <FileText size={20} className="text-mora-fg-muted" />
      </div>
      <h3 className="text-base font-semibold text-mora-fg">No projects yet</h3>
      <p className="text-sm text-mora-fg-muted mt-1 max-w-sm mx-auto">
        A project is an infinite canvas. Create one to start dropping AI nodes and connecting them.
      </p>
      <div className="mt-5 flex items-center justify-center gap-2">
        <Button variant="primary" onClick={onCreate} leadingIcon={<Plus size={14} />}>
          Create your first project
        </Button>
        <Button variant="secondary" onClick={onImport} leadingIcon={<Upload size={14} />}>
          Import .mora file
        </Button>
      </div>
    </div>
  );
}

function timeAgo(ts: number): string {
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day}d ago`;
  const month = Math.floor(day / 30);
  if (month < 12) return `${month}mo ago`;
  return `${Math.floor(month / 12)}y ago`;
}
