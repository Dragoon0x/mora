import { memo, useMemo, type ReactNode } from "react";
import type { NodeProps } from "@xyflow/react";
import { Image as ImageIcon } from "lucide-react";
import type { ImageDisplayNodeParams, MoraNode } from "@/types/node";
import type { MoraEdge } from "@/types/edge";
import { NodeFrame } from "./shared/NodeFrame";
import { NodeHandleColumn } from "./shared/NodeHandle";
import { MediaPreview } from "./shared/MediaPreview";
import { useStore } from "@/state/store";
import { useShallow } from "zustand/react/shallow";
import { deriveOutput } from "@/exec/inputResolver";

export interface ImageDisplayRFNodeData { mora: MoraNode<ImageDisplayNodeParams> }

function ImageDisplayNodeImpl({ data, selected }: NodeProps): ReactNode {
  const { mora } = data as unknown as ImageDisplayRFNodeData;

  // Pull the upstream node's output via the store so this node re-renders live.
  const upstreamAssetId = useStore(
    useShallow((s) => {
      const inbound = s.edges.find((e: MoraEdge) => e.target === mora.id && e.targetPort === "image");
      if (!inbound) return null;
      const source = s.nodes.find((n) => n.id === inbound.source);
      if (!source) return null;
      const out = deriveOutput(source);
      return typeof out === "string" ? out : null;
    }),
  );

  const { fit, showCaption } = mora.params;
  const caption = useMemo(() => (mora.params as ImageDisplayNodeParams & { caption?: string }).caption ?? "", [mora.params]);

  return (
    <div className="relative">
      <NodeFrame
        title="Image"
        icon={<ImageIcon size={12} />}
        status={mora.status}
        selected={selected}
        width={320}
      >
        <MediaPreview assetId={upstreamAssetId} kind="image" fit={fit} height={220} />
        {showCaption && caption ? (
          <div className="px-2.5 py-1.5 text-[11px] text-mora-fg-muted border-t border-mora-border">
            {caption}
          </div>
        ) : null}
      </NodeFrame>
      <NodeHandleColumn ports={mora.inputs} side="in" />
    </div>
  );
}

export const ImageDisplayNode = memo(ImageDisplayNodeImpl);
