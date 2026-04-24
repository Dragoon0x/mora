import type { ReactNode } from "react";
import { User, Sparkles } from "lucide-react";
import type {
  AgentAssistantContent, AgentMessage as AgentMessageType, AgentUserContent,
} from "@/types/agent";
import { cn } from "@/lib/cn";
import { AgentToolCall } from "./AgentToolCall";

interface Props {
  message: AgentMessageType;
  onApprove: (toolUseId: string) => void;
  onReject: (toolUseId: string) => void;
}

export function AgentMessage({ message, onApprove, onReject }: Props): ReactNode {
  if (message.role === "user") return <UserMessage message={message} />;
  return <AssistantMessage message={message} onApprove={onApprove} onReject={onReject} />;
}

function UserMessage({ message }: { message: AgentMessageType }): ReactNode {
  const content = message.content as AgentUserContent[];
  const textBlocks = content.filter((c) => c.type === "text");
  if (textBlocks.length === 0) return null; // tool_result-only user messages aren't rendered to the user
  return (
    <div className="flex items-start gap-2 mb-3">
      <Avatar icon={<User size={11} />} />
      <div className="flex-1 min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-mora-fg-faint mb-1">you</div>
        {textBlocks.map((b, i) => (
          <div key={i} className="text-sm text-mora-fg whitespace-pre-wrap break-words leading-relaxed">
            {b.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function AssistantMessage({ message, onApprove, onReject }: {
  message: AgentMessageType;
  onApprove: (toolUseId: string) => void;
  onReject: (toolUseId: string) => void;
}): ReactNode {
  const content = message.content as AgentAssistantContent[];
  return (
    <div className="flex items-start gap-2 mb-3">
      <Avatar icon={<Sparkles size={11} />} accent />
      <div className="flex-1 min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-mora-fg-faint mb-1 flex items-center gap-2">
          <span>mora</span>
          {message.status === "streaming" ? <span className="text-mora-accent">· thinking…</span> : null}
          {message.status === "error" ? <span className="text-mora-error">· error</span> : null}
        </div>
        {content.map((c, idx) => {
          if (c.type === "text") {
            return (
              <div
                key={idx}
                className={cn(
                  "text-sm text-mora-fg whitespace-pre-wrap break-words leading-relaxed",
                  idx > 0 ? "mt-1.5" : "",
                )}
              >
                {c.text}
                {message.status === "streaming" && idx === content.length - 1
                  ? <Caret />
                  : null}
              </div>
            );
          }
          return (
            <AgentToolCall
              key={c.toolUseId}
              block={c}
              onApprove={() => { onApprove(c.toolUseId); }}
              onReject={() => { onReject(c.toolUseId); }}
            />
          );
        })}
      </div>
    </div>
  );
}

function Caret(): ReactNode {
  return <span className="inline-block w-[0.4em] h-[1em] align-[-0.15em] ml-0.5 bg-mora-accent animate-pulse" aria-hidden />;
}

function Avatar({ icon, accent }: { icon: ReactNode; accent?: boolean }): ReactNode {
  return (
    <div
      className={cn(
        "h-6 w-6 rounded-full flex items-center justify-center shrink-0 mt-0.5",
        accent ? "bg-mora-accent-soft text-mora-accent" : "bg-mora-bg-elev-2 text-mora-fg-muted border border-mora-border",
      )}
    >
      {icon}
    </div>
  );
}

