import type { ReactNode } from "react";
import type { FileUploadNodeParams, MoraNode } from "@/types/node";
import { useStore } from "@/state/store";

interface Props {
  node: MoraNode<FileUploadNodeParams>;
}

export function FileUploadInspector({ node }: Props): ReactNode {
  const updateParams = useStore((s) => s.updateNodeParams);
  const hasAsset = node.assetIds !== undefined && node.assetIds.length > 0;

  return (
    <div className="space-y-3">
      <div>
        <label className="text-[10px] uppercase tracking-wider text-mora-fg-faint">Accept</label>
        <select
          value={node.params.acceptKind}
          onChange={(e) => {
            const v = e.target.value === "video" ? "video" : "image";
            updateParams(node.id, { acceptKind: v });
          }}
          className="mora-input w-full mt-1.5 cursor-pointer"
        >
          <option value="image">Image</option>
          <option value="video">Video</option>
        </select>
      </div>

      {node.params.fileName ? (
        <div className="text-[11px] text-mora-fg-muted">
          <span className="text-mora-fg-faint">File: </span>
          <span className="font-mono text-mora-fg">{node.params.fileName}</span>
        </div>
      ) : null}
      {!hasAsset ? (
        <p className="text-[11px] text-mora-fg-muted leading-snug">
          Drop a file onto the node, or click it to pick from disk.
        </p>
      ) : null}
    </div>
  );
}
