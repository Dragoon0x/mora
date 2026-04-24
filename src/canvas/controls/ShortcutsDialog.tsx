import { useEffect, type ReactNode } from "react";
import { Dialog, DialogContent } from "@/ui/primitives/Dialog";

interface ShortcutRow { keys: string[]; description: string }
interface ShortcutGroup { label: string; rows: ShortcutRow[] }

const GROUPS: ShortcutGroup[] = [
  {
    label: "Canvas",
    rows: [
      { keys: ["Double-click"], description: "Open the node picker at the cursor" },
      { keys: ["Drag"], description: "Pan the canvas (right-drag too)" },
      { keys: ["Scroll"], description: "Zoom in / out" },
      { keys: ["Shift", "Click"], description: "Add to selection" },
      { keys: ["Shift", "Drag"], description: "Box-select multiple nodes" },
      { keys: ["⌫"], description: "Delete selected nodes / edges" },
    ],
  },
  {
    label: "Project",
    rows: [
      { keys: ["⌘", "Z"], description: "Undo" },
      { keys: ["⌘", "⇧", "Z"], description: "Redo" },
      { keys: ["⌘", "K"], description: "Open the command palette" },
      { keys: ["⌘", "/"], description: "Toggle the agent panel" },
      { keys: ["⌘", "E"], description: "Export project" },
      { keys: ["⌘", "I"], description: "Import project" },
      { keys: ["?"], description: "Show this shortcuts reference" },
    ],
  },
  {
    label: "Agent",
    rows: [
      { keys: ["Enter"], description: "Send your message" },
      { keys: ["⇧", "Enter"], description: "Newline in the composer" },
    ],
  },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShortcutsDialog({ open, onOpenChange }: Props): ReactNode {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "?" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || target?.isContentEditable) return;
      e.preventDefault();
      onOpenChange(true);
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, [onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Keyboard shortcuts" width="lg">
        <div className="space-y-4 mt-2">
          {GROUPS.map((g) => (
            <section key={g.label}>
              <h3 className="text-[10px] uppercase tracking-wider text-mora-fg-faint mb-2">{g.label}</h3>
              <div className="space-y-1.5">
                {g.rows.map((r, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="text-mora-fg-muted">{r.description}</span>
                    <div className="flex items-center gap-0.5">
                      {r.keys.map((k, j) => <kbd key={j} className="mora-kbd">{k}</kbd>)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
