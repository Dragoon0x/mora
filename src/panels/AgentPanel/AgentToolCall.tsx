import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, AlertCircle, X, PlayCircle, CircleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import type { AgentToolUseBlock } from "@/types/agent";
import { Button } from "@/ui/primitives/Button";

interface Props {
  block: AgentToolUseBlock;
  onApprove: () => void;
  onReject: () => void;
}

const ICONS: Record<string, ReactNode> = {
  read_canvas: <ChevronRight size={12} />,
  read_node_output: <ChevronRight size={12} />,
  create_node: <PlayCircle size={12} />,
  set_node_param: <PlayCircle size={12} />,
  connect_nodes: <PlayCircle size={12} />,
  delete_node: <CircleAlert size={12} />,
  delete_edge: <CircleAlert size={12} />,
  run_node: <PlayCircle size={12} />,
  run_all: <PlayCircle size={12} />,
  wait_for: <ChevronRight size={12} />,
};

export function AgentToolCall({ block, onApprove, onReject }: Props): ReactNode {
  const [open, setOpen] = useState(block.approval === "pending");
  const approval = block.approval;
  const result = block.result;
  const isError = result?.isError === true || approval === "rejected";
  const pending = approval === "pending";

  const stateLabel =
    pending ? "Awaiting approval"
      : approval === "rejected" ? "Rejected"
      : result ? (result.isError ? "Error" : "Done")
      : "Running…";

  const stateColor =
    pending ? "text-mora-warn"
      : approval === "rejected" ? "text-mora-fg-faint"
      : isError ? "text-mora-error"
      : result ? "text-mora-success"
      : "text-mora-accent animate-pulse";

  return (
    <div
      className={cn(
        "mora-card my-1.5 text-[11px] overflow-hidden",
        pending ? "border-mora-warn/40" : "",
      )}
    >
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); }}
        className="w-full px-2.5 py-1.5 flex items-center gap-2 text-left hover:bg-mora-bg-elev-2 transition-colors"
        aria-expanded={open}
      >
        <span className={cn("shrink-0", stateColor)}>{ICONS[block.name] ?? <ChevronRight size={12} />}</span>
        <span className="font-mono text-mora-fg">{block.name}</span>
        <span className={cn("ml-auto text-[10px] uppercase tracking-wider", stateColor)}>{stateLabel}</span>
        {open ? <ChevronDown size={12} className="text-mora-fg-faint" /> : <ChevronRight size={12} className="text-mora-fg-faint" />}
      </button>

      {open ? (
        <div className="border-t border-mora-border">
          <Section label="input">
            <pre className="whitespace-pre-wrap break-words text-mora-fg-muted">{safeStringify(block.input)}</pre>
          </Section>
          {result ? (
            <Section label={result.isError ? "error" : "result"} variant={result.isError ? "error" : "default"}>
              <pre className="whitespace-pre-wrap break-words text-mora-fg">{truncate(result.content, 2000)}</pre>
            </Section>
          ) : null}
        </div>
      ) : null}

      {pending ? (
        <div className="border-t border-mora-border px-2.5 py-2 flex items-center justify-between gap-2 bg-mora-warn/5">
          <span className="text-[10px] text-mora-warn flex items-center gap-1">
            <AlertCircle size={11} /> Assist mode — review and approve
          </span>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" onClick={onReject} size="sm" leadingIcon={<X size={11} />}>Reject</Button>
            <Button variant="primary" onClick={onApprove} size="sm" leadingIcon={<Check size={11} />}>Approve</Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Section({ label, children, variant }: { label: string; children: ReactNode; variant?: "default" | "error" }): ReactNode {
  return (
    <div className={cn("px-2.5 py-1.5", variant === "error" ? "bg-mora-error/5" : "")}>
      <div className="text-[9px] uppercase tracking-wider text-mora-fg-faint mb-1">{label}</div>
      {children}
    </div>
  );
}

function safeStringify(v: unknown): string {
  try { return JSON.stringify(v, null, 2); }
  catch { return String(v); }
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max)}… [truncated]`;
}
