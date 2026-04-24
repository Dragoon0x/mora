import type { ReactNode } from "react";
import type { AgentMode } from "@/types/agent";
import { cn } from "@/lib/cn";

const MODES: { id: AgentMode; label: string; hint: string }[] = [
  { id: "assist", label: "Assist", hint: "approve each action" },
  { id: "auto", label: "Auto", hint: "acts immediately" },
  { id: "plan", label: "Plan", hint: "read-only + plan first" },
];

interface Props {
  value: AgentMode;
  onChange: (mode: AgentMode) => void;
  disabled?: boolean;
}

export function AgentModeSwitch({ value, onChange, disabled }: Props): ReactNode {
  return (
    <div
      role="radiogroup"
      aria-label="Agent mode"
      className="inline-flex items-center rounded-[var(--radius-mora)] bg-mora-bg-elev-2 border border-mora-border p-0.5"
    >
      {MODES.map((m) => {
        const active = value === m.id;
        return (
          <button
            key={m.id}
            role="radio"
            aria-checked={active}
            aria-label={`${m.label} — ${m.hint}`}
            title={m.hint}
            disabled={disabled}
            onClick={() => { onChange(m.id); }}
            className={cn(
              "px-2.5 h-6 text-[11px] font-medium rounded-[calc(var(--radius-mora)-2px)] transition-colors",
              active ? "bg-mora-accent/20 text-mora-accent" : "text-mora-fg-muted hover:text-mora-fg",
              disabled ? "opacity-60 cursor-not-allowed" : "",
            )}
          >
            {m.label}
          </button>
        );
      })}
    </div>
  );
}
