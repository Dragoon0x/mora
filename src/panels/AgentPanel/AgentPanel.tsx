import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bot, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/state/store";
import { cn } from "@/lib/cn";
import { AgentModeSwitch } from "./AgentModeSwitch";
import { AgentComposer } from "./AgentComposer";
import { AgentMessage } from "./AgentMessage";
import { agentRuntime } from "@/agent/AgentRuntime";
import { toast } from "@/ui/toast";
import { Button } from "@/ui/primitives/Button";
import { Tooltip } from "@/ui/primitives/Tooltip";
import type { AgentMessage as AgentMessageT, AgentAssistantContent } from "@/types/agent";

const MODEL_OPTIONS = [
  { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
  { id: "claude-opus-4-1", label: "Claude Opus 4.1" },
  { id: "claude-haiku-4-5", label: "Claude Haiku 4.5" },
];

export function AgentPanel(): ReactNode {
  const { messages, mode, model, totalUsage, running } = useStore(
    useShallow((s) => ({
      messages: s.thread.messages,
      mode: s.thread.mode,
      model: s.thread.model,
      totalUsage: s.thread.totalUsage,
      running: s.running,
    })),
  );
  const setMode = useStore((s) => s.setMode);
  const setModel = useStore((s) => s.setModel);
  const clearThread = useStore((s) => s.clearThread);

  const [expanded, setExpanded] = useState(false);
  // Auto-expand when a message arrives.
  useEffect(() => {
    if (messages.length > 0) setExpanded(true);
  }, [messages.length]);

  // Keyboard shortcut: ⌘/ or Ctrl+/ toggles the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key === "/") {
        e.preventDefault();
        setExpanded((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); };
  }, []);

  const awaitingApproval = useMemo(
    () => hasPendingApproval(messages),
    [messages],
  );

  // Auto-expand if something needs user approval.
  useEffect(() => {
    if (awaitingApproval) setExpanded(true);
  }, [awaitingApproval]);

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const onSubmit = useCallback((text: string) => {
    void agentRuntime.sendMessage(text).catch((err: unknown) => {
      toast.error(err instanceof Error ? err.message : String(err));
    });
  }, []);

  const onCancel = useCallback(() => { agentRuntime.cancel(); }, []);

  const onApprove = useCallback((toolUseId: string) => {
    agentRuntime.resolveApproval(toolUseId, "approved");
  }, []);
  const onReject = useCallback((toolUseId: string) => {
    agentRuntime.resolveApproval(toolUseId, "rejected");
  }, []);

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => { setExpanded(true); }}
        aria-label="Open agent"
        className={cn(
          "mora-panel pointer-events-auto flex items-center gap-2 px-3 h-10",
          "hover:bg-mora-bg-elev-2 transition-colors",
        )}
      >
        <Bot size={14} className="text-mora-accent" />
        <span className="text-sm text-mora-fg">Ask mora</span>
        <span className="text-[10px] text-mora-fg-faint">⌘/</span>
      </button>
    );
  }

  return (
    <div
      className={cn(
        "mora-panel pointer-events-auto flex flex-col w-[380px]",
        "max-h-[calc(100vh-120px)] min-h-[320px]",
      )}
    >
      <header className="flex items-center gap-2 px-2.5 py-1.5 border-b border-mora-border">
        <Bot size={14} className="text-mora-accent shrink-0" />
        <span className="text-xs font-semibold text-mora-fg">Agent</span>
        <AgentModeSwitch value={mode} onChange={setMode} disabled={running} />
        <div className="ml-auto flex items-center gap-1">
          <Tooltip content="Clear conversation">
            <Button
              variant="icon"
              onClick={() => { if (!running) clearThread(); }}
              disabled={running || messages.length === 0}
              aria-label="Clear conversation"
            >
              <Trash2 size={12} />
            </Button>
          </Tooltip>
          <Tooltip content="Hide panel">
            <Button variant="icon" onClick={() => { setExpanded(false); }} aria-label="Hide">
              <ChevronDown size={12} />
            </Button>
          </Tooltip>
        </div>
      </header>

      <div className="px-2.5 py-1.5 border-b border-mora-border flex items-center gap-2 text-[11px]">
        <select
          value={model}
          onChange={(e) => { setModel(e.target.value); }}
          disabled={running}
          className="mora-input h-6 px-1 text-[11px] max-w-[180px]"
          aria-label="Agent model"
        >
          {MODEL_OPTIONS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <div className="ml-auto text-mora-fg-faint font-mono">
          {formatUsage(totalUsage.inputTokens, totalUsage.outputTokens)}
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-2.5 py-3">
        {messages.length === 0 ? <EmptyIntro /> : (
          messages.map((m) => (
            <AgentMessage
              key={m.id}
              message={m}
              onApprove={onApprove}
              onReject={onReject}
            />
          ))
        )}
      </div>

      <AgentComposer running={running} onSubmit={onSubmit} onCancel={onCancel} />
    </div>
  );
}

function EmptyIntro(): ReactNode {
  return (
    <div className="text-xs text-mora-fg-muted leading-relaxed p-2">
      <div className="text-sm text-mora-fg font-medium mb-1 flex items-center gap-1.5">
        <ChevronUp size={12} className="rotate-180" /> Get started
      </div>
      Try:
      <ul className="mt-1.5 space-y-1 list-none">
        <li className="mora-card px-2 py-1.5 text-[11px]">&ldquo;Turn this photo into a watercolor — use FLUX Kontext.&rdquo;</li>
        <li className="mora-card px-2 py-1.5 text-[11px]">&ldquo;Build a flow: prompt → Gemini → image-gen → display.&rdquo;</li>
        <li className="mora-card px-2 py-1.5 text-[11px]">&ldquo;Run everything that's stale.&rdquo;</li>
      </ul>
    </div>
  );
}

function hasPendingApproval(messages: AgentMessageT[]): boolean {
  for (const m of messages) {
    if (m.role !== "assistant") continue;
    for (const c of m.content as AgentAssistantContent[]) {
      if (c.type === "tool_use" && c.approval === "pending") return true;
    }
  }
  return false;
}

function formatUsage(inp: number, out: number): string {
  const total = inp + out;
  if (total === 0) return "0 tokens";
  if (total < 1000) return `${total} tokens`;
  return `${(total / 1000).toFixed(1)}k tokens`;
}
