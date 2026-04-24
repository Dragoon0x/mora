import { memo, useEffect, useRef, type ReactNode } from "react";
import type { NodeProps } from "@xyflow/react";
import { MessageSquare } from "lucide-react";
import type { LLMChatNodeParams, MoraNode } from "@/types/node";
import { NodeFrame } from "./shared/NodeFrame";
import { NodeHandleColumn } from "./shared/NodeHandle";
import { NodeRunButton } from "./shared/NodeRunButton";
import { cn } from "@/lib/cn";

export interface LLMChatRFNodeData { mora: MoraNode<LLMChatNodeParams, string> }

function LLMChatNodeImpl({ data, selected }: NodeProps): ReactNode {
  const { mora } = data as unknown as LLMChatRFNodeData;
  const params = mora.params;
  const status = mora.status;

  const displayText =
    status.state === "streaming"
      ? status.partial
      : typeof mora.output === "string"
        ? mora.output
        : "";

  const errorMessage = status.state === "error" ? status.message : null;

  // Auto-scroll output to bottom while streaming.
  const outRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (outRef.current && status.state === "streaming") {
      outRef.current.scrollTop = outRef.current.scrollHeight;
    }
  }, [displayText, status.state]);

  return (
    <div className="relative">
      <NodeFrame
        title={`LLM · ${params.model}`}
        icon={<MessageSquare size={12} />}
        status={status}
        selected={selected}
        width={320}
        headerRight={<NodeRunButton nodeId={mora.id} status={status} />}
      >
        <div className="divide-y divide-mora-border">
          {params.systemPrompt.trim().length > 0 ? (
            <div className="px-2.5 py-1.5 text-[10px] text-mora-fg-faint">
              system: <span className="text-mora-fg-muted italic truncate">{truncate(params.systemPrompt, 60)}</span>
            </div>
          ) : null}
          <div
            ref={outRef}
            className={cn(
              "px-2.5 py-2 min-h-[92px] max-h-[320px] overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap",
              "text-mora-fg nodrag",
              displayText.length === 0 ? "text-mora-fg-faint italic" : "",
            )}
          >
            {errorMessage ? (
              <span className="text-mora-error not-italic">{errorMessage}</span>
            ) : displayText.length === 0 ? (
              status.state === "running" ? "Waiting for first token…" : "Output appears here once run."
            ) : (
              <>
                {displayText}
                {status.state === "streaming" ? <Caret /> : null}
              </>
            )}
          </div>
          <div className="px-2.5 py-1 text-[10px] text-mora-fg-faint flex items-center justify-between">
            <span>temp {params.temperature.toFixed(1)} · max {params.maxTokens}</span>
            {status.state === "success" ? <span>done</span> : null}
          </div>
        </div>
      </NodeFrame>
      <NodeHandleColumn ports={mora.inputs} side="in" />
      <NodeHandleColumn ports={mora.outputs} side="out" />
    </div>
  );
}

function Caret(): ReactNode {
  return <span className="inline-block w-[0.4em] h-[1em] align-[-0.15em] ml-0.5 bg-mora-accent animate-pulse" aria-hidden />;
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

export const LLMChatNode = memo(LLMChatNodeImpl);
