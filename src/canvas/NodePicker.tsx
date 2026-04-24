import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { StickyNote, MessageSquare, Image as ImageIcon, Video, Upload, Layers, Sparkles, FileText } from "lucide-react";
import type { NodeKind } from "@/types/node";
import { isRenderableKind } from "./nodeTypes";
import { cn } from "@/lib/cn";

interface PickerEntry {
  kind: NodeKind;
  label: string;
  description: string;
  icon: ReactNode;
  available: boolean;
}

const ENTRIES: PickerEntry[] = [
  { kind: "text-prompt", label: "Text prompt", description: "A reusable text block to feed downstream nodes.", icon: <FileText size={16} />, available: true },
  { kind: "llm-chat", label: "LLM chat", description: "Text generation (GPT, Claude, Gemini).", icon: <MessageSquare size={16} />, available: true },
  { kind: "image-gen", label: "Image generate", description: "Generate images from text (FLUX, Imagen, SD, gpt-image).", icon: <ImageIcon size={16} />, available: true },
  { kind: "image-to-image", label: "Image edit", description: "Edit, vary, or remix an upstream image.", icon: <Sparkles size={16} />, available: true },
  { kind: "video-gen", label: "Video generate", description: "Generate video clips (Kling, Veo, Runway, Fal).", icon: <Video size={16} />, available: true },
  { kind: "image-display", label: "Image display", description: "Preview an upstream image on the canvas.", icon: <ImageIcon size={16} />, available: true },
  { kind: "file-upload", label: "Upload", description: "Drop in an image or video from your device.", icon: <Upload size={16} />, available: true },
  { kind: "sticky", label: "Sticky note", description: "Free-form note for ideas, todos, captions.", icon: <StickyNote size={16} />, available: true },
  { kind: "group", label: "Group frame", description: "A resizable frame to visually group related nodes.", icon: <Layers size={16} />, available: true },
];

interface NodePickerProps {
  /** Screen pixel coordinates where the picker should anchor (e.g. dbl-click site). */
  screenPos: { x: number; y: number };
  onSelect: (kind: NodeKind) => void;
  onClose: () => void;
}

export function NodePicker({ screenPos, onSelect, onClose }: NodePickerProps): ReactNode {
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ENTRIES;
    return ENTRIES.filter((e) => e.label.toLowerCase().includes(q) || e.description.toLowerCase().includes(q));
  }, [query]);

  useEffect(() => { inputRef.current?.focus(); }, []);

  // Reset highlight when filter changes
  useEffect(() => { setHighlight(0); }, [filtered.length]);

  // Close on outside click / Escape
  useEffect(() => {
    const onDown = (e: MouseEvent): void => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const select = (entry: PickerEntry): void => {
    if (!entry.available) return;
    onSelect(entry.kind);
  };

  // Clamp position so picker stays on-screen
  const PICKER_W = 320;
  const PICKER_H_EST = 360;
  const left = Math.min(screenPos.x, (typeof window !== "undefined" ? window.innerWidth : 1200) - PICKER_W - 12);
  const top = Math.min(screenPos.y, (typeof window !== "undefined" ? window.innerHeight : 800) - PICKER_H_EST - 12);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label="Add a node"
      className="fixed z-50 mora-panel p-2 w-[320px] max-h-[420px] flex flex-col"
      style={{ left, top }}
    >
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => { setQuery(e.target.value); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setHighlight((h) => Math.min(filtered.length - 1, h + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHighlight((h) => Math.max(0, h - 1)); }
          else if (e.key === "Enter") {
            e.preventDefault();
            const entry = filtered[highlight];
            if (entry) select(entry);
          }
        }}
        placeholder="Search nodes…"
        className="mora-input w-full mb-1.5"
      />
      <div className="overflow-y-auto flex-1 px-0.5">
        {filtered.length === 0 ? (
          <div className="text-xs text-mora-fg-faint px-2 py-3">No matching nodes.</div>
        ) : (
          filtered.map((entry, idx) => {
            const renderable = isRenderableKind(entry.kind);
            const isAvail = entry.available && renderable;
            return (
              <button
                key={entry.kind}
                type="button"
                onMouseEnter={() => { setHighlight(idx); }}
                onClick={() => { select(entry); }}
                disabled={!isAvail}
                className={cn(
                  "w-full text-left px-2 py-2 rounded flex items-start gap-2.5",
                  "transition-colors",
                  idx === highlight ? "bg-mora-bg-elev-2" : "",
                  isAvail ? "cursor-pointer hover:bg-mora-bg-elev-2" : "opacity-50 cursor-not-allowed",
                )}
              >
                <span className={cn("mt-0.5", isAvail ? "text-mora-accent" : "text-mora-fg-faint")}>
                  {entry.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-mora-fg">{entry.label}</span>
                    {!isAvail ? (
                      <span className="text-[9px] uppercase tracking-wider text-mora-fg-faint border border-mora-border rounded px-1 py-0.5">
                        Soon
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-mora-fg-muted leading-snug">{entry.description}</div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
