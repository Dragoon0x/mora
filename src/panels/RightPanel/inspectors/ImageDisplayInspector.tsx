import type { ReactNode } from "react";
import type { ImageDisplayNodeParams, MoraNode } from "@/types/node";
import { useStore } from "@/state/store";

interface Props {
  node: MoraNode<ImageDisplayNodeParams>;
}

export function ImageDisplayInspector({ node }: Props): ReactNode {
  const updateParams = useStore((s) => s.updateNodeParams);

  return (
    <div className="space-y-3">
      <div>
        <label className="text-[10px] uppercase tracking-wider text-mora-fg-faint">Fit</label>
        <select
          value={node.params.fit}
          onChange={(e) => {
            const v = e.target.value === "cover" ? "cover" : "contain";
            updateParams(node.id, { fit: v });
          }}
          className="mora-input w-full mt-1.5 cursor-pointer"
        >
          <option value="contain">Contain</option>
          <option value="cover">Cover</option>
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm text-mora-fg-muted select-none">
        <input
          type="checkbox"
          checked={node.params.showCaption}
          onChange={(e) => { updateParams(node.id, { showCaption: e.target.checked }); }}
          className="accent-[var(--color-mora-accent)]"
        />
        Show caption
      </label>
      <p className="text-[11px] text-mora-fg-muted leading-snug">
        Connect any upstream image source — generated images, edits, or file uploads — to see it here.
      </p>
    </div>
  );
}
