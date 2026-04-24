import { useCallback, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUp, Square } from "lucide-react";
import { cn } from "@/lib/cn";

interface Props {
  disabled?: boolean;
  running?: boolean;
  placeholder?: string;
  onSubmit: (text: string) => void;
  onCancel?: () => void;
}

export function AgentComposer({ disabled, running, placeholder, onSubmit, onCancel }: Props): ReactNode {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed || disabled || running) return;
    onSubmit(trimmed);
    setText("");
    requestAnimationFrame(() => ref.current?.focus());
  }, [text, disabled, running, onSubmit]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      className={cn(
        "p-2 border-t border-mora-border bg-mora-bg-elev/60",
      )}
    >
      <div className="flex items-end gap-1.5">
        <textarea
          ref={ref}
          value={text}
          onChange={(e) => { setText(e.target.value); }}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? "Ask mora to build, edit, or run anything…"}
          disabled={disabled}
          rows={1}
          className={cn(
            "flex-1 min-h-[32px] max-h-[160px] bg-mora-bg-elev-2 border border-mora-border rounded-[var(--radius-mora)]",
            "px-2.5 py-1.5 text-sm text-mora-fg placeholder:text-mora-fg-faint leading-relaxed",
            "outline-none focus:border-mora-accent focus:ring-1 focus:ring-mora-accent resize-none",
          )}
          style={{ height: "auto" }}
          onInput={(e) => {
            const el = e.currentTarget;
            el.style.height = "auto";
            el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
          }}
        />
        {running ? (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Stop"
            title="Stop the agent"
            className="h-8 w-8 rounded-[var(--radius-mora)] bg-mora-error/20 text-mora-error hover:bg-mora-error/30 flex items-center justify-center"
          >
            <Square size={12} fill="currentColor" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={Boolean(disabled) || text.trim().length === 0}
            aria-label="Send"
            title="Send (Enter)"
            className={cn(
              "h-8 w-8 rounded-[var(--radius-mora)] flex items-center justify-center transition-colors",
              text.trim().length === 0 || disabled
                ? "bg-mora-bg-elev-2 text-mora-fg-faint cursor-not-allowed"
                : "bg-mora-accent text-black hover:bg-mora-accent-strong",
            )}
          >
            <ArrowUp size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
