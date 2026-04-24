import type { AgentToolName } from "@/types/agent";

/** Shape of a tool passed to Anthropic via the Messages API. */
export interface ToolDefinition {
  name: AgentToolName;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
    additionalProperties?: boolean;
  };
}

export interface ToolExecuteResult {
  content: string;     // serialized result for the model
  isError: boolean;
  /** Opaque "done" signal — the runtime uses this to wait for async side effects (runs) to finish. */
  awaitRun?: string[]; // node ids
}

export interface ToolRunContext {
  /** The signal that aborts the entire agent turn. */
  signal: AbortSignal;
}

export interface AgentTool {
  def: ToolDefinition;
  execute(input: unknown, ctx: ToolRunContext): Promise<ToolExecuteResult>;
}
