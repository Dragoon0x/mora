import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "icon";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

const variantClass: Record<ButtonVariant, string> = {
  primary: "mora-btn-primary",
  secondary: "mora-btn-secondary",
  ghost: "mora-btn-ghost",
  danger: "mora-btn-danger",
  icon: "mora-btn-icon",
};

const sizeClass: Record<ButtonSize, string> = {
  sm: "h-7 text-xs px-2",
  md: "",
  lg: "h-9 px-4 text-sm",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "secondary", size = "md", asChild = false, leadingIcon, trailingIcon, children, type, ...props },
  ref,
) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      ref={ref}
      className={cn(variantClass[variant], sizeClass[size], className)}
      type={asChild ? undefined : (type ?? "button")}
      {...props}
    >
      {leadingIcon ? <span className="-ml-0.5 flex items-center">{leadingIcon}</span> : null}
      {children}
      {trailingIcon ? <span className="-mr-0.5 flex items-center">{trailingIcon}</span> : null}
    </Comp>
  );
});
