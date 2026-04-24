import { Play, Square, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { engine } from "@/exec/ExecutionEngine";
import type { NodeStatus } from "@/types/node";
import { cn } from "@/lib/cn";

interface NodeRunButtonProps {
  nodeId: string;
  status: NodeStatus;
  className?: string;
}

/** Small icon-only run/stop button that lives in a node's header. */
export function NodeRunButton({ nodeId, status, className }: NodeRunButtonProps): ReactNode {
  const running = status.state === "running" || status.state === "streaming" || status.state === "queued";
  const erroredRetry = status.state === "error" && status.retryable;

  const onClick = (e: React.MouseEvent): void => {
    e.stopPropagation();
    if (running) {
      engine.cancelNode(nodeId);
    } else {
      void engine.run({ nodeIds: [nodeId], reason: "user" });
    }
  };

  let label: string;
  let icon: ReactNode;
  if (running) { label = "Stop"; icon = <Square size={12} fill="currentColor" />; }
  else if (erroredRetry) { label = "Retry"; icon = <RotateCcw size={12} />; }
  else { label = "Run"; icon = <Play size={12} fill="currentColor" />; }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label} node`}
      title={label}
      className={cn(
        "inline-flex items-center justify-center h-5 w-5 rounded",
        running
          ? "bg-mora-error/20 text-mora-error hover:bg-mora-error/30"
          : "bg-mora-accent/15 text-mora-accent hover:bg-mora-accent/25",
        className,
      )}
    >
      {icon}
    </button>
  );
}
