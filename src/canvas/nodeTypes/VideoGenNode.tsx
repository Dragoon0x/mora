import { memo, type ReactNode } from "react";
import type { NodeProps } from "@xyflow/react";
import { Video } from "lucide-react";
import type { MoraNode, VideoGenNodeParams } from "@/types/node";
import { NodeFrame } from "./shared/NodeFrame";
import { NodeHandleColumn } from "./shared/NodeHandle";
import { NodeRunButton } from "./shared/NodeRunButton";
import { MediaPreview } from "./shared/MediaPreview";

export interface VideoGenRFNodeData { mora: MoraNode<VideoGenNodeParams, string> }

function VideoGenNodeImpl({ data, selected }: NodeProps): ReactNode {
  const { mora } = data as unknown as VideoGenRFNodeData;
  const status = mora.status;
  const assetId = typeof mora.output === "string" ? mora.output : undefined;
  const running = status.state === "running" || status.state === "streaming" || status.state === "queued";
  const progressPct = status.state === "running" ? (status.progress ?? 0) : 0;

  return (
    <div className="relative">
      <NodeFrame
        title={`Video · ${mora.params.model.split("/").pop() ?? mora.params.model}`}
        icon={<Video size={12} />}
        status={status}
        selected={selected}
        width={280}
        headerRight={<NodeRunButton nodeId={mora.id} status={status} />}
      >
        <div>
          <div className="nodrag">
            <MediaPreview assetId={assetId} kind="video" fit="cover" height={180} loading={running && !assetId} />
          </div>
          {running && !assetId ? (
            <div className="h-1 w-full bg-mora-bg-elev-2 overflow-hidden">
              <div
                className="h-full bg-mora-accent transition-[width]"
                style={{ width: `${Math.max(8, Math.min(100, progressPct * 100))}%` }}
              />
            </div>
          ) : null}
          {status.state === "error" ? (
            <div className="px-2.5 py-1.5 text-[10px] text-mora-error bg-mora-error/5 border-t border-mora-error/20">
              {status.message}
            </div>
          ) : null}
          <div className="px-2.5 py-1 text-[10px] text-mora-fg-faint flex items-center justify-between border-t border-mora-border">
            <span>{mora.params.provider}</span>
            <span>{mora.params.durationSec}s · {mora.params.aspect}</span>
          </div>
        </div>
      </NodeFrame>
      <NodeHandleColumn ports={mora.inputs} side="in" />
      <NodeHandleColumn ports={mora.outputs} side="out" />
    </div>
  );
}

export const VideoGenNode = memo(VideoGenNodeImpl);
