import { memo, useCallback, type ChangeEvent, type ReactNode } from "react";
import type { NodeProps } from "@xyflow/react";
import { useStore } from "@/state/store";
import type { StickyNodeParams, MoraNode } from "@/types/node";
import { cn } from "@/lib/cn";

const COLOR_CLASSES: Record<StickyNodeParams["color"], string> = {
  yellow: "bg-yellow-300/15 border-yellow-300/30",
  pink: "bg-pink-300/15 border-pink-300/30",
  green: "bg-emerald-300/15 border-emerald-300/30",
  blue: "bg-sky-300/15 border-sky-300/30",
  purple: "bg-violet-300/15 border-violet-300/30",
  neutral: "bg-mora-bg-elev border-mora-border",
};

export interface StickyRFNodeData { mora: MoraNode<StickyNodeParams> }

function StickyNoteNodeImpl({ id, data, selected }: NodeProps): ReactNode {
  const { mora } = data as unknown as StickyRFNodeData;
  const params = mora.params;
  const updateParams = useStore((s) => s.updateNodeParams);

  const onChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      updateParams(id, { text: e.target.value });
    },
    [id, updateParams],
  );

  return (
    <div
      className={cn(
        "rounded-[var(--radius-mora)] border shadow-md transition-shadow",
        "w-[220px] min-h-[140px] p-3 nodrag",
        COLOR_CLASSES[params.color],
        selected ? "ring-1 ring-mora-accent shadow-xl" : "",
      )}
    >
      <textarea
        value={params.text}
        onChange={onChange}
        placeholder="Note…"
        className={cn(
          "w-full h-full min-h-[112px] bg-transparent border-0 outline-none resize-none",
          "text-sm leading-relaxed text-mora-fg placeholder:text-mora-fg-faint",
        )}
        // Stop propagation so typing here doesn't trigger React Flow's keyboard shortcuts.
        onKeyDown={(e) => { e.stopPropagation(); }}
      />
    </div>
  );
}

export const StickyNoteNode = memo(StickyNoteNodeImpl);
