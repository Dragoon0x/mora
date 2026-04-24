import { memo, type ReactNode } from "react";
import type { NodeProps } from "@xyflow/react";
import { ImageIcon } from "@/ui/icons";
import type { ImageGenNodeParams, MoraNode } from "@/types/node";
import { NodeFrame } from "./shared/NodeFrame";
import { NodeHandleColumn } from "./shared/NodeHandle";
import { NodeRunButton } from "./shared/NodeRunButton";
import { MediaPreview } from "./shared/MediaPreview";

export interface ImageGenRFNodeData { mora: MoraNode<ImageGenNodeParams, string> }

function ImageGenNodeImpl({ data, selected }: NodeProps): ReactNode {
  const { mora } = data as unknown as ImageGenRFNodeData;
  const status = mora.status;
  const assetId = typeof mora.output === "string" ? mora.output : undefined;
  const running = status.state === "running" || status.state === "streaming" || status.state === "queued";

  return (
    <div className="relative">
      <NodeFrame
        title={`Image · ${mora.params.model}`}
        icon={<ImageIcon size={12} />}
        status={status}
        selected={selected}
        width={260}
        headerRight={<NodeRunButton nodeId={mora.id} status={status} />}
      >
        <div className="p-0">
          <MediaPreview assetId={assetId} kind="image" fit="cover" height={200} loading={running && !assetId} />
          {status.state === "error" ? (
            <div className="px-2.5 py-1.5 text-[10px] text-mora-error bg-mora-error/5 border-t border-mora-error/20">
              {status.message}
            </div>
          ) : null}
          <div className="px-2.5 py-1 text-[10px] text-mora-fg-faint flex items-center justify-between border-t border-mora-border">
            <span>{mora.params.provider} · {mora.params.size}</span>
            {mora.params.seed !== undefined ? <span className="font-mono">seed {mora.params.seed}</span> : null}
          </div>
        </div>
      </NodeFrame>
      <NodeHandleColumn ports={mora.inputs} side="in" />
      <NodeHandleColumn ports={mora.outputs} side="out" />
    </div>
  );
}

export const ImageGenNode = memo(ImageGenNodeImpl);
