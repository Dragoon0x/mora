import Anthropic from "@anthropic-ai/sdk";
import type {
  AgentAssistantContent, AgentMessage, AgentMode, AgentToolName, AgentToolUseBlock,
  AgentUserContent, ApprovalState,
} from "@/types/agent";
import { WRITE_TOOLS } from "@/types/agent";
import { useStore } from "@/state/store";
import { hasPassphrase, isUnlocked, listKeyMeta, loadApiKey } from "@/crypto/keyManager";
import { ALL_TOOLS, toolDefinitionsFor, type AgentTool } from "./tools";
import { buildSystemPrompt } from "./systemPrompt";
import { log } from "@/lib/logger";
import { newAssetId } from "@/lib/id";

const logger = log.scope("agent");

interface Deferred<T> { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void }
function defer<T>(): Deferred<T> {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

/** The singleton runtime instance for this tab. */
class Runtime {
  private controller: AbortController | null = null;
  private pendingApprovals = new Map<string, Deferred<ApprovalState>>();

  get isRunning(): boolean { return this.controller !== null; }

  /** Called by the UI when the user approves/rejects a tool_use. */
  resolveApproval(toolUseId: string, approval: ApprovalState): void {
    const d = this.pendingApprovals.get(toolUseId);
    if (d) { d.resolve(approval); this.pendingApprovals.delete(toolUseId); }
  }

  cancel(): void {
    if (this.controller) this.controller.abort();
    // Reject any pending approvals so awaiters unblock.
    for (const [, d] of this.pendingApprovals) d.resolve("rejected");
    this.pendingApprovals.clear();
  }

  async sendMessage(userText: string): Promise<void> {
    if (this.controller) throw new Error("Agent is already running.");
    const store = useStore.getState();

    // Check presence without decrypting so we can give the right error even when locked.
    const metas = await listKeyMeta();
    const hasAnthropic = metas.some((m) => m.provider === "anthropic");
    if (!hasAnthropic) throw new Error("Add an Anthropic API key in Settings to use the agent.");
    if (!isUnlocked()) {
      const label = (await hasPassphrase()) ? "Unlock mora" : "Set a passphrase";
      throw new Error(`${label} in Settings to use the agent.`);
    }
    const apiKey = await loadApiKey("anthropic");
    if (!apiKey) throw new Error("Add an Anthropic API key in Settings to use the agent.");

    // 1) Append the user turn.
    store.appendUserText(userText);

    const controller = new AbortController();
    this.controller = controller;
    store.setRunning(true);

    try {
      await this.runLoop(apiKey, controller.signal);
    } catch (err) {
      const e = err as Error;
      if (e instanceof DOMException && e.name === "AbortError") {
        logger.info("agent cancelled");
        return;
      }
      logger.error("agent error", e);
      const latest = useStore.getState().thread.messages.at(-1);
      if (latest?.role === "assistant") {
        useStore.getState().setMessageStatus(latest.id, "error");
        useStore.getState().appendAssistantText(latest.id, `\n\n_Error: ${e.message}_`);
      }
      throw e;
    } finally {
      this.controller = null;
      store.setRunning(false);
    }
  }

  private async runLoop(apiKey: string, signal: AbortSignal): Promise<void> {
    const client = new Anthropic({
      apiKey, dangerouslyAllowBrowser: true,
      defaultHeaders: { "anthropic-dangerous-direct-browser-access": "true" },
    });

     
    for (let turn = 0; turn < 20; turn++) {
      const mode = useStore.getState().thread.mode;
      const model = useStore.getState().thread.model;
      const anthropicMessages = convertThreadForAnthropic(useStore.getState().thread.messages);
      const system = await buildSystemPrompt(mode);
      const tools = toolDefinitionsFor(mode).map((def) => ({
        name: def.name, description: def.description, input_schema: def.input_schema,
      }));

      const msg = useStore.getState().startAssistantMessage();
      let stream;
      try {
        stream = client.messages.stream(
          {
            model,
            max_tokens: 8192,
            system,
            tools,
            messages: anthropicMessages,
          },
          { signal },
        );
      } catch (err) {
        useStore.getState().setMessageStatus(msg.id, "error");
        throw err;
      }

      // Stream deltas into the store.
      stream.on("text", (delta: string) => {
        useStore.getState().appendAssistantText(msg.id, delta);
      });

      let finalMsg: Anthropic.Message;
      try {
        finalMsg = await stream.finalMessage();
      } catch (err) {
        useStore.getState().setMessageStatus(msg.id, "error");
        throw err;
      }

      // Replace streaming content with final blocks (Anthropic gives us the canonical structure).
      const toolUses: AgentToolUseBlock[] = [];
      const finalContent: AgentAssistantContent[] = [];
      for (const block of finalMsg.content) {
        if (block.type === "text") {
          finalContent.push({ type: "text", text: block.text });
        } else if (block.type === "tool_use") {
          const tu: AgentToolUseBlock = {
            type: "tool_use",
            toolUseId: block.id,
            name: block.name as AgentToolName,
            input: block.input,
            approval: initialApproval(mode, block.name as AgentToolName),
          };
          finalContent.push(tu);
          toolUses.push(tu);
        }
      }
      // Overwrite the assistant message's content with the authoritative final shape.
      useStore.setState((s) => {
        const target = s.thread.messages.find((m: AgentMessage) => m.id === msg.id);
        if (target) {
          target.content = finalContent;
          target.status = "complete";
        }
      });
      // Record usage.
      const u = finalMsg.usage;
      const usage = {
        inputTokens: u.input_tokens,
        outputTokens: u.output_tokens,
        ...(typeof u.cache_read_input_tokens === "number" ? { cacheReadInputTokens: u.cache_read_input_tokens } : {}),
        ...(typeof u.cache_creation_input_tokens === "number" ? { cacheCreationInputTokens: u.cache_creation_input_tokens } : {}),
      };
      useStore.getState().setMessageUsage(msg.id, usage);
      useStore.getState().addUsage(usage);

      if (finalMsg.stop_reason !== "tool_use" || toolUses.length === 0) {
        return;
      }

      // Execute each tool in order, gated by mode.
      for (const tu of toolUses) {
        if (signal.aborted) throw new DOMException("aborted", "AbortError");
        await this.resolveToolApproval(msg.id, tu, mode);
        await this.executeAndRecord(msg.id, tu, signal);
      }
    }
  }

  private async resolveToolApproval(msgId: string, tu: AgentToolUseBlock, mode: AgentMode): Promise<void> {
    if (tu.approval === "approved" || tu.approval === "auto" || tu.approval === "read-only") return;
    if (tu.approval === "rejected") return;
    // Pending: wait for the user.
    if (mode === "assist" && WRITE_TOOLS.has(tu.name)) {
      const d = defer<ApprovalState>();
      this.pendingApprovals.set(tu.toolUseId, d);
      useStore.getState().setToolApproval(msgId, tu.toolUseId, "pending");
      const resolution = await d.promise;
      useStore.getState().setToolApproval(msgId, tu.toolUseId, resolution);
      tu.approval = resolution;
    }
  }

  private async executeAndRecord(msgId: string, tu: AgentToolUseBlock, signal: AbortSignal): Promise<void> {
    const tool: AgentTool = ALL_TOOLS[tu.name];
    if (tu.approval === "rejected") {
      const content = "User rejected this action. Skipping.";
      useStore.getState().setToolResultOnUse(msgId, tu.toolUseId, { content, isError: true });
      useStore.getState().appendToolResult(tu.toolUseId, content, true);
      return;
    }
    try {
      const result = await tool.execute(tu.input, { signal });
      useStore.getState().setToolResultOnUse(msgId, tu.toolUseId, {
        content: result.content, isError: result.isError,
      });
      useStore.getState().appendToolResult(tu.toolUseId, result.content, result.isError);
    } catch (err) {
      const content = (err as Error).message || "tool error";
      useStore.getState().setToolResultOnUse(msgId, tu.toolUseId, { content, isError: true });
      useStore.getState().appendToolResult(tu.toolUseId, content, true);
    }
  }
}

function initialApproval(mode: AgentMode, toolName: AgentToolName): ApprovalState {
  if (mode === "plan") return "read-only";            // tools are filtered, but mark anyway
  if (mode === "auto") return "auto";
  if (!WRITE_TOOLS.has(toolName)) return "auto";      // read tools never need approval
  return "pending";
}

/** Convert our thread shape → Anthropic's MessageParam[] shape. */
function convertThreadForAnthropic(messages: AgentMessage[]): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = [];
  for (const m of messages) {
    if (m.role === "user") {
      const content = (m.content as AgentUserContent[]).map((c): Anthropic.ContentBlockParam => {
        if (c.type === "text") return { type: "text", text: c.text };
        return {
          type: "tool_result",
          tool_use_id: c.toolUseId,
          content: c.content,
          ...(c.isError ? { is_error: true } : {}),
        };
      });
      out.push({ role: "user", content });
    } else {
      const content = (m.content as AgentAssistantContent[]).map((c): Anthropic.ContentBlockParam => {
        if (c.type === "text") return { type: "text", text: c.text };
        return {
          type: "tool_use",
          id: c.toolUseId,
          name: c.name,
          input: (c.input ?? {}),
        };
      });
      // Skip assistant messages whose tool_uses were all rejected AND have no text —
      // they would break the required alternation otherwise. If it has text, keep it but
      // drop the tool_use blocks (the API will treat it as plain text).
      if (content.length === 0) continue;
      out.push({ role: "assistant", content });
    }
  }
  return out;
}

export const agentRuntime = new Runtime();

/** Test-only: reset runtime state. */
export function _resetRuntimeForTests(): void {
  if (agentRuntime.isRunning) agentRuntime.cancel();
}

/** Utility: generate an id used only during tests for deterministic fallbacks. */
export function _newLocalIdForTests(): string { return newAssetId(); }
