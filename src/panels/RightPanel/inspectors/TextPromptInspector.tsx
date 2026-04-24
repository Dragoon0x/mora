import type { ReactNode } from "react";
import type { MoraNode, TextPromptNodeParams } from "@/types/node";
import { useStore } from "@/state/store";
import { Textarea } from "@/ui/primitives/Input";

interface Props {
  node: MoraNode<TextPromptNodeParams>;
}

export function TextPromptInspector({ node }: Props): ReactNode {
  const updateParams = useStore((s) => s.updateNodeParams);
  return (
    <div className="space-y-3">
      <div>
        <label className="text-[10px] uppercase tracking-wider text-mora-fg-faint">Text</label>
        <Textarea
          value={node.params.text}
          onChange={(e) => { updateParams(node.id, { text: e.target.value }); }}
          placeholder="Prompt body"
          className="mt-1.5 min-h-[180px]"
        />
      </div>
      <p className="text-[11px] text-mora-fg-muted leading-snug">
        Connect this node's output to an LLM Chat node to use it as a prompt.
      </p>
    </div>
  );
}
