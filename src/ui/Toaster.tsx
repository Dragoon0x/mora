import { useEffect, type ReactNode } from "react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { cn } from "@/lib/cn";
import { useToaster, type ToastKind } from "./toast";

const KIND_CLASS: Record<ToastKind, string> = {
  info: "border-mora-border text-mora-fg",
  success: "border-mora-success/40 text-mora-success",
  error: "border-mora-error/40 text-mora-error",
};

const KIND_ICON: Record<ToastKind, ReactNode> = {
  info: <Info size={16} />,
  success: <CheckCircle2 size={16} />,
  error: <AlertCircle size={16} />,
};

export function Toaster(): ReactNode {
  const toasts = useToaster((s) => s.toasts);
  const dismiss = useToaster((s) => s.dismiss);

  useEffect(() => {
    if (toasts.length === 0) return;
    const next = toasts[0];
    if (!next) return;
    const timer = setTimeout(() => { dismiss(next.id); }, Math.max(0, next.expiresAt - Date.now()));
    return () => { clearTimeout(timer); };
  }, [toasts, dismiss]);

  if (toasts.length === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "mora-card px-3 py-2 text-sm flex items-center gap-2 shadow-xl border",
            "pointer-events-auto cursor-pointer animate-in slide-in-from-right-2 fade-in",
            KIND_CLASS[t.kind],
          )}
          onClick={() => { dismiss(t.id); }}
        >
          {KIND_ICON[t.kind]}
          <span className="flex-1 text-mora-fg">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
