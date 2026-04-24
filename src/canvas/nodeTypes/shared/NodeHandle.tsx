import { Handle, Position } from "@xyflow/react";
import type { ReactNode } from "react";
import type { Port } from "@/types/node";
import { PORT_COLOR } from "@/canvas/ConnectionValidator";
import { cn } from "@/lib/cn";

interface NodeHandleProps {
  port: Port;
  side: "in" | "out";
  /** Vertical offset from top within the node (percentage or pixels). */
  offset?: string;
}

/**
 * A typed handle that React Flow can wire into the connection graph.
 * We encode the port id as the Handle's id (not its HTML id), which maps to `conn.sourceHandle` / `conn.targetHandle`.
 */
export function NodeHandle({ port, side, offset }: NodeHandleProps): ReactNode {
  const color = PORT_COLOR[port.kind];
  return (
    <Handle
      id={port.id}
      type={side === "in" ? "target" : "source"}
      position={side === "in" ? Position.Left : Position.Right}
      style={{
        top: offset,
        background: color,
        borderColor: color,
      }}
      aria-label={`${side === "in" ? "Input" : "Output"} port ${port.label} (${port.kind})`}
    >
      <span
        className={cn(
          "pointer-events-none absolute whitespace-nowrap text-[10px] text-mora-fg-faint",
          "top-1/2 -translate-y-1/2 select-none",
          side === "in" ? "left-full ml-2" : "right-full mr-2",
        )}
      >
        {port.label}
      </span>
    </Handle>
  );
}

/**
 * Render a vertical stack of handles on one side of a node, evenly spaced.
 */
export function NodeHandleColumn({ ports, side }: { ports: Port[]; side: "in" | "out" }): ReactNode {
  if (ports.length === 0) return null;
  return (
    <>
      {ports.map((port, idx) => {
        const pct = ((idx + 1) / (ports.length + 1)) * 100;
        return <NodeHandle key={port.id} port={port} side={side} offset={`${pct}%`} />;
      })}
    </>
  );
}
