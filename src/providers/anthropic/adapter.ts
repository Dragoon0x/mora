import Anthropic from "@anthropic-ai/sdk";
import type { LLMChatNodeParams, NodeKind } from "@/types/node";
import {
  type AdapterContext, type ProviderAdapter, type ResolvedInputs,
  AdapterNonRetryableError, AdapterRetryableError, AdapterValidationError,
} from "../ProviderAdapter";
import { ANTHROPIC_MODELS } from "./models";

function collectPrompt(input: ResolvedInputs, portId: string): string {
  const v = input[portId];
  if (typeof v === "string") return v;
  if (Array.isArray(v)) {
    return v.filter((x): x is string => typeof x === "string").join("\n\n").trim();
  }
  return "";
}

export const anthropicAdapter: ProviderAdapter = {
  id: "anthropic",
  capabilities: ["llm-chat"],
  models: ANTHROPIC_MODELS,

  async run(
    kind: NodeKind,
    params: Record<string, unknown>,
    input: ResolvedInputs,
    ctx: AdapterContext,
  ): Promise<unknown> {
    if (kind !== "llm-chat") {
      throw new AdapterValidationError(`Anthropic adapter does not handle "${kind}" nodes`);
    }
    const p = params as unknown as LLMChatNodeParams;
    const prompt = collectPrompt(input, "prompt");
    if (!prompt) throw new AdapterValidationError("Connect a text prompt to this node.");

    const client = new Anthropic({
      apiKey: ctx.apiKey,
      dangerouslyAllowBrowser: true,
      defaultHeaders: { "anthropic-dangerous-direct-browser-access": "true" },
    });

    let stream;
    try {
      stream = client.messages.stream(
        {
          model: p.model,
          max_tokens: Math.max(16, Math.min(p.maxTokens, 64_000)),
          temperature: clamp(p.temperature, 0, 1),
          ...(p.systemPrompt.trim().length > 0 ? { system: p.systemPrompt } : {}),
          messages: [{ role: "user", content: prompt }],
        },
        { signal: ctx.signal },
      );
    } catch (err) {
      throw translateAnthropicError(err);
    }

    let result = "";
    try {
      for await (const event of stream) {
        if (ctx.signal.aborted) throw new DOMException("aborted", "AbortError");
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          const delta = event.delta.text;
          if (delta) {
            result += delta;
            ctx.onChunk({ type: "text-delta", text: delta });
          }
        }
      }
    } catch (err) {
      throw translateAnthropicError(err);
    }
    return result;
  },
};

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function translateAnthropicError(err: unknown): Error {
  if (err instanceof DOMException && err.name === "AbortError") return err;
  if (err instanceof Anthropic.APIError) {
    const status: number | undefined = typeof err.status === "number" ? err.status : undefined;
    const message = typeof err.message === "string" ? err.message : "Anthropic error";
    if (status === 401 || status === 403) {
      return new AdapterNonRetryableError(
        "Anthropic rejected your key (401/403). Check the key in Settings.", status,
      );
    }
    if (status === 400) return new AdapterNonRetryableError(message, status);
    if (status === 429 || (status !== undefined && status >= 500)) return new AdapterRetryableError(message, status);
    return new AdapterNonRetryableError(message, status);
  }
  if (err instanceof TypeError) {
    return new AdapterRetryableError(err.message || "Network error calling Anthropic");
  }
  return err as Error;
}
