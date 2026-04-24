import { memo, useCallback, useRef, useState, type DragEvent, type ReactNode } from "react";
import type { NodeProps } from "@xyflow/react";
import { Upload } from "lucide-react";
import type { FileUploadNodeParams, MoraNode } from "@/types/node";
import { NodeFrame } from "./shared/NodeFrame";
import { NodeHandleColumn } from "./shared/NodeHandle";
import { MediaPreview } from "./shared/MediaPreview";
import { useStore } from "@/state/store";
import { persistAsset } from "@/assets/AssetRegistry";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";

export interface FileUploadRFNodeData { mora: MoraNode<FileUploadNodeParams, string> }

function FileUploadNodeImpl({ id, data, selected }: NodeProps): ReactNode {
  const { mora } = data as unknown as FileUploadRFNodeData;
  const params = mora.params;
  const assetId = mora.assetIds?.[0];
  const updateNode = useStore((s) => s.updateNode);
  const projectId = useStore((s) => s.projectId);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const acceptMime = params.acceptKind === "image" ? "image/*" : "video/*";

  const handleFiles = useCallback(async (files: FileList | null): Promise<void> => {
    if (!files || files.length === 0 || !projectId) return;
    const file = files[0];
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (params.acceptKind === "image" && !isImage) { toast.error("That file isn't an image."); return; }
    if (params.acceptKind === "video" && !isVideo) { toast.error("That file isn't a video."); return; }
    setBusy(true);
    try {
      const newAssetId = await persistAsset(projectId, file, { mime: file.type || undefined });
      updateNode(id, {
        assetIds: [newAssetId],
        output: newAssetId,
        params: { ...params, fileName: file.name },
        status: { state: "success", finishedAt: Date.now() },
      });
    } catch (err) {
      toast.error(`Upload failed: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }, [id, params, projectId, updateNode]);

  const onDrop = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setDragOver(false);
    void handleFiles(e.dataTransfer.files);
  };

  const kindForPreview: "image" | "video" = params.acceptKind === "video" ? "video" : "image";

  return (
    <div className="relative">
      <NodeFrame
        title={params.fileName ? `Upload · ${params.fileName}` : `Upload ${params.acceptKind}`}
        icon={<Upload size={12} />}
        status={mora.status}
        selected={selected}
        width={240}
      >
        <div
          className={cn(
            "nodrag cursor-pointer",
            dragOver ? "ring-2 ring-mora-accent ring-inset" : "",
          )}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => { setDragOver(false); }}
          onDrop={onDrop}
          onClick={() => { inputRef.current?.click(); }}
        >
          {assetId ? (
            <MediaPreview assetId={assetId} kind={kindForPreview} fit="cover" height={160} />
          ) : (
            <div className="h-[160px] flex flex-col items-center justify-center text-mora-fg-faint text-[11px] gap-1 bg-mora-bg-elev-2 border border-dashed border-mora-border">
              <Upload size={16} />
              <span>{busy ? "Uploading…" : `Click or drop ${params.acceptKind}`}</span>
            </div>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={acceptMime}
            className="hidden"
            onChange={(e) => { void handleFiles(e.target.files); e.target.value = ""; }}
          />
        </div>
      </NodeFrame>
      <NodeHandleColumn ports={mora.outputs} side="out" />
    </div>
  );
}

export const FileUploadNode = memo(FileUploadNodeImpl);
