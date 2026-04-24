/** mora's agent follows Anthropic's tool-use message shape. */

export type AgentMode = "assist" | "auto" | "plan";

export const AGENT_TOOL_NAMES = [
  "read_canvas",
  "read_node_output",
  "create_node",
  "set_node_param",
  "connect_nodes",
  "delete_node",
  "delete_edge",
  "run_node",
  "run_all",
  "wait_for",
] as const;
export type AgentToolName = (typeof AGENT_TOOL_NAMES)[number];

export const WRITE_TOOLS: ReadonlySet<AgentToolName> = new Set([
  "create_node",
  "set_node_param",
  "connect_nodes",
  "delete_node",
  "delete_edge",
  "run_node",
  "run_all",
]);

export type ApprovalState =
  | "pending"     // Assist: waiting on user
  | "approved"    // Assist: user clicked approve
  | "rejected"    // Assist: user clicked reject
  | "auto"        // Auto mode: executed without approval
  | "read-only";  // Plan mode: only read tools allowed; this was auto-run

export interface AgentTextBlock { type: "text"; text: string }

export interface AgentToolUseBlock {
  type: "tool_use";
  toolUseId: string;
  name: AgentToolName;
  input: unknown;
  approval: ApprovalState;
  /** If executed, the serialized result. Stored so past turns can be replayed to the model. */
  result?: { content: string; isError: boolean; ts: number };
}

export interface AgentToolResultBlock {
  type: "tool_result";
  toolUseId: string;
  content: string;
  isError?: boolean;
}

export type AgentAssistantContent = AgentTextBlock | AgentToolUseBlock;
export type AgentUserContent = AgentTextBlock | AgentToolResultBlock;

export type AgentStatus =
  | "idle"
  | "thinking"
  | "streaming"
  | "tool-running"
  | "awaiting-approval"
  | "complete"
  | "error"
  | "cancelled";

export interface AgentUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens?: number;
  cacheCreationInputTokens?: number;
}

export interface AgentMessage {
  id: string;
  role: "user" | "assistant";
  content: AgentAssistantContent[] | AgentUserContent[];
  usage?: AgentUsage;
  status?: AgentStatus;
  ts: number;
}

export interface AgentThread {
  mode: AgentMode;
  model: string;           // e.g. "claude-sonnet-4-5"
  messages: AgentMessage[];
  /** Monotonic usage counters for the project, persisted across sessions. */
  totalUsage: {
    inputTokens: number;
    outputTokens: number;
    cacheReadInputTokens: number;
    cacheCreationInputTokens: number;
  };
}

export const DEFAULT_AGENT_THREAD: AgentThread = {
  mode: "assist",
  model: "claude-sonnet-4-5",
  messages: [],
  totalUsage: {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
  },
};
