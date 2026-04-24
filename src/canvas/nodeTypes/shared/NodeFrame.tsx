import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { NodeStatus } from "@/types/node";

interface NodeFrameProps {
  title: string;
  icon?: ReactNode;
  status?: NodeStatus;
  selected?: boolean;
  width?: number;
  className?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

const STATUS_COLOR: Record<NodeStatus["state"], string> = {
  idle: "bg-mora-border-strong",
  queued: "bg-mora-warn",
  running: "bg-mora-accent animate-pulse",
  streaming: "bg-mora-accent animate-pulse",
  success: "bg-mora-success",
  error: "bg-mora-error",
  cancelled: "bg-mora-fg-faint",
};

export function NodeFrame({
  title,
  icon,
  status,
  selected,
  width = 240,
  className,
  headerRight,
  children,
}: NodeFrameProps): ReactNode {
  return (
    <div
      className={cn(
        "mora-node-frame mora-card overflow-hidden",
        "transition-shadow",
        selected ? "ring-1 ring-mora-accent" : "",
        className,
      )}
      style={{ width }}
    >
      <div className="flex items-center gap-2 px-2.5 py-1.5 border-b border-mora-border bg-mora-bg-elev-2/50">
        {status ? (
          <div
            className={cn("h-1.5 w-1.5 rounded-full shrink-0", STATUS_COLOR[status.state])}
            aria-label={`status: ${status.state}`}
          />
        ) : null}
        {icon ? <span className="text-mora-fg-muted shrink-0">{icon}</span> : null}
        <div className="text-[11px] font-medium tracking-wide uppercase text-mora-fg-muted truncate flex-1">
          {title}
        </div>
        {headerRight}
      </div>
      <div className="text-sm">{children}</div>
    </div>
  );
}
