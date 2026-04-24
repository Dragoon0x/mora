import { memo, useCallback, type ChangeEvent, type ReactNode } from "react";
import type { NodeProps } from "@xyflow/react";
import { FileText } from "lucide-react";
import { useStore } from "@/state/store";
import type { MoraNode, TextPromptNodeParams } from "@/types/node";
import { NodeFrame } from "./shared/NodeFrame";
import { NodeHandleColumn } from "./shared/NodeHandle";

export interface TextPromptRFNodeData { mora: MoraNode<TextPromptNodeParams> }

function TextPromptNodeImpl({ id, data, selected }: NodeProps): ReactNode {
  const { mora } = data as unknown as TextPromptRFNodeData;
  const updateParams = useStore((s) => s.updateNodeParams);

  const onChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => { updateParams(id, { text: e.target.value }); },
    [id, updateParams],
  );

  return (
    <div className="relative">
      <NodeFrame
        title="Text Prompt"
        icon={<FileText size={12} />}
        status={mora.status}
        selected={selected}
        width={260}
      >
        <div className="p-2.5">
          <textarea
            value={mora.params.text}
            onChange={onChange}
            placeholder="Type your prompt…"
            aria-label="Prompt text"
            onKeyDown={(e) => { e.stopPropagation(); }}
            className="w-full min-h-[92px] bg-mora-bg-elev-2 border border-mora-border rounded-[6px] p-2 text-xs text-mora-fg placeholder:text-mora-fg-faint resize-y focus:outline-none focus:border-mora-accent leading-relaxed nodrag"
          />
          <div className="mt-1 text-[10px] text-mora-fg-faint">
            {mora.params.text.length} chars
          </div>
        </div>
      </NodeFrame>
      <NodeHandleColumn ports={mora.outputs} side="out" />
    </div>
  );
}

export const TextPromptNode = memo(TextPromptNodeImpl);
