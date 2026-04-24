import * as RD from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

export const Dialog = RD.Root;
export const DialogTrigger = RD.Trigger;
export const DialogClose = RD.Close;

export interface DialogContentProps {
  children: ReactNode;
  className?: string;
  title?: string;
  description?: string;
  hideCloseButton?: boolean;
  /** Width preset */
  width?: "sm" | "md" | "lg";
}

const widthClass: Record<NonNullable<DialogContentProps["width"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-2xl",
};

export function DialogContent({
  children,
  className,
  title,
  description,
  hideCloseButton,
  width = "md",
}: DialogContentProps): ReactNode {
  return (
    <RD.Portal>
      <RD.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in" />
      <RD.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2",
          "mora-panel p-5 w-[92vw]",
          widthClass[width],
          "outline-none",
          className,
        )}
        aria-describedby={description ? "mora-dialog-desc" : undefined}
      >
        {title ? (
          <RD.Title className="text-base font-semibold text-mora-fg mb-1">{title}</RD.Title>
        ) : (
          <RD.Title className="sr-only">Dialog</RD.Title>
        )}
        {description ? (
          <RD.Description id="mora-dialog-desc" className="text-sm text-mora-fg-muted mb-4">
            {description}
          </RD.Description>
        ) : null}
        {children}
        {hideCloseButton ? null : (
          <RD.Close
            className="absolute right-3 top-3 mora-btn-icon"
            aria-label="Close"
          >
            <X size={16} />
          </RD.Close>
        )}
      </RD.Content>
    </RD.Portal>
  );
}
