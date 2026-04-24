import * as RM from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export const DropdownMenu = RM.Root;
export const DropdownMenuTrigger = RM.Trigger;

export function DropdownMenuContent({
  children,
  align = "end",
  sideOffset = 6,
  className,
}: {
  children: ReactNode;
  align?: "start" | "center" | "end";
  sideOffset?: number;
  className?: string;
}): ReactNode {
  return (
    <RM.Portal>
      <RM.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "z-50 mora-panel min-w-[180px] py-1",
          "data-[state=open]:animate-in data-[state=open]:fade-in",
          className,
        )}
      >
        {children}
      </RM.Content>
    </RM.Portal>
  );
}

export function DropdownMenuItem({
  children,
  onSelect,
  destructive,
  disabled,
  shortcut,
}: {
  children: ReactNode;
  onSelect?: () => void;
  destructive?: boolean;
  disabled?: boolean;
  shortcut?: string;
}): ReactNode {
  return (
    <RM.Item
      disabled={disabled}
      onSelect={(e) => { e.preventDefault(); onSelect?.(); }}
      className={cn(
        "px-2.5 py-1.5 mx-1 rounded text-sm cursor-default outline-none",
        "flex items-center justify-between gap-3",
        "data-[highlighted]:bg-mora-bg-elev-2 data-[highlighted]:text-mora-fg",
        destructive ? "text-mora-error" : "text-mora-fg-muted",
        disabled ? "opacity-50 pointer-events-none" : "",
      )}
    >
      <span className="flex items-center gap-2">{children}</span>
      {shortcut ? <span className="text-[10px] text-mora-fg-faint font-mono">{shortcut}</span> : null}
    </RM.Item>
  );
}

export function DropdownMenuSeparator(): ReactNode {
  return <RM.Separator className="my-1 h-px bg-mora-border" />;
}

export function DropdownMenuLabel({ children }: { children: ReactNode }): ReactNode {
  return (
    <RM.Label className="px-2.5 py-1 mx-1 text-[10px] uppercase tracking-wider text-mora-fg-faint">
      {children}
    </RM.Label>
  );
}
