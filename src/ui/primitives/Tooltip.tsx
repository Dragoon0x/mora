import * as RT from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const TooltipProvider = RT.Provider;

export interface TooltipProps {
  children: ReactNode;
  content: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  delayMs?: number;
  className?: string;
}

export function Tooltip({
  children,
  content,
  side = "bottom",
  align = "center",
  delayMs = 350,
  className,
}: TooltipProps): ReactNode {
  return (
    <RT.Root delayDuration={delayMs}>
      <RT.Trigger asChild>{children}</RT.Trigger>
      <RT.Portal>
        <RT.Content
          side={side}
          align={align}
          sideOffset={6}
          className={cn(
            "z-[60] mora-card px-2 py-1 text-xs text-mora-fg shadow-lg",
            "data-[state=delayed-open]:animate-in data-[state=delayed-open]:fade-in",
            className,
          )}
        >
          {content}
          <RT.Arrow className="fill-[var(--color-mora-bg-elev)]" />
        </RT.Content>
      </RT.Portal>
    </RT.Root>
  );
}
