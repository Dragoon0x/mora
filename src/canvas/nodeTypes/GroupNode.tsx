import { memo, useState, type ReactNode } from "react";
import type { NodeProps } from "@xyflow/react";
import { NodeResizer } from "@xyflow/react";
import { Pencil, Check } from "lucide-react";
import type { GroupNodeParams, MoraNode } from "@/types/node";
import { useStore } from "@/state/store";
import { cn } from "@/lib/cn";

export interface GroupRFNodeData { mora: MoraNode<GroupNodeParams> }

const COLOR_STYLES: Record<GroupNodeParams["color"], { bg: string; border: string; label: string }> = {
  neutral: { bg: "bg-mora-fg-faint/5", border: "border-mora-border-strong", label: "text-mora-fg-muted" },
  violet:  { bg: "bg-violet-300/5",    border: "border-violet-400/40",      label: "text-violet-300" },
  cyan:    { bg: "bg-cyan-300/5",      border: "border-cyan-400/40",        label: "text-cyan-300" },
  amber:   { bg: "bg-amber-300/5",     border: "border-amber-400/40",       label: "text-amber-300" },
  rose:    { bg: "bg-rose-300/5",      border: "border-rose-400/40",        label: "text-rose-300" },
  emerald: { bg: "bg-emerald-300/5",   border: "border-emerald-400/40",     label: "text-emerald-300" },
};

const COLOR_ORDER: GroupNodeParams["color"][] = ["neutral", "violet", "cyan", "amber", "rose", "emerald"];

function GroupNodeImpl({ id, data, selected }: NodeProps): ReactNode {
  const { mora } = data as unknown as GroupRFNodeData;
  const params = mora.params;
  const updateParams = useStore((s) => s.updateNodeParams);
  const updateNode = useStore((s) => s.updateNode);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(params.label);

  const styles = COLOR_STYLES[params.color];
  const width = mora.size?.w ?? 480;
  const height = mora.size?.h ?? 320;

  const cycleColor = (): void => {
    const idx = COLOR_ORDER.indexOf(params.color);
    const next = COLOR_ORDER[(idx + 1) % COLOR_ORDER.length];
    if (next) updateParams(id, { color: next });
  };

  const saveLabel = (): void => {
    if (draft !== params.label) updateParams(id, { label: draft.trim() || "Group" });
    setEditing(false);
  };

  return (
    <div
      className={cn(
        "relative rounded-[12px] border-2 transition-colors nodrag-inner",
        styles.bg, styles.border,
        selected ? "ring-1 ring-mora-accent" : "",
      )}
      style={{ width, height }}
    >
      <NodeResizer
        minWidth={160}
        minHeight={120}
        isVisible={selected}
        lineClassName="!border-mora-accent !border-dashed"
        handleClassName="!w-2 !h-2 !bg-mora-accent !border-0 !rounded-sm"
        onResize={(_e, p) => { updateNode(id, { size: { w: p.width, h: p.height } }); }}
      />
      <div className="absolute top-2 left-3 right-3 flex items-center gap-2 z-10 pointer-events-auto">
        <button
          type="button"
          onClick={cycleColor}
          aria-label="Change color"
          title="Change color"
          className={cn("h-3 w-3 rounded-full border border-mora-border shrink-0", styles.bg.replace("/5", "/60"))}
        />
        {editing ? (
          <input
            value={draft}
            onChange={(e) => { setDraft(e.target.value); }}
            onBlur={saveLabel}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); saveLabel(); }
              else if (e.key === "Escape") { setDraft(params.label); setEditing(false); }
              e.stopPropagation();
            }}
            autoFocus
            className={cn("mora-input h-6 py-0 text-xs flex-1 nodrag", styles.label)}
            aria-label="Group label"
          />
        ) : (
          <button
            type="button"
            onClick={() => { setDraft(params.label); setEditing(true); }}
            className={cn("text-xs font-medium tracking-wide uppercase nodrag flex-1 text-left", styles.label)}
          >
            {params.label}
          </button>
        )}
        <button
          type="button"
          onClick={editing ? saveLabel : () => { setDraft(params.label); setEditing(true); }}
          className="text-mora-fg-faint hover:text-mora-fg shrink-0 nodrag"
          aria-label={editing ? "Save label" : "Edit label"}
        >
          {editing ? <Check size={11} /> : <Pencil size={11} />}
        </button>
      </div>
    </div>
  );
}

export const GroupNode = memo(GroupNodeImpl);
