import OpenAI from "openai";
import type { ImageGenNodeParams, ImageToImageNodeParams, LLMChatNodeParams, NodeKind } from "@/types/node";
import {
  type AdapterContext, type ProviderAdapter, type ResolvedInputs,
  AdapterNonRetryableError, AdapterRetryableError, AdapterValidationError,
} from "../ProviderAdapter";
import { OPENAI_MODELS } from "./models";

/** Collapse multiple inbound text inputs into a single prompt, joined with blank lines. */
function collectPrompt(input: ResolvedInputs, portId: string): string {
  const v = input[portId];
  if (typeof v === "string") return v;
  if (Array.isArray(v)) {
    return v
      .filter((x): x is string => typeof x === "string")
      .join("\n\n")
      .trim();
  }
  return "";
}

function firstAssetIdFromInput(input: ResolvedInputs, portId: string): string | undefined {
  const v = input[portId];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  return undefined;
}

export const openaiAdapter: ProviderAdapter = {
  id: "openai",
  capabilities: ["llm-chat", "image-gen", "image-to-image"],
  models: OPENAI_MODELS,

  async run(
    kind: NodeKind,
    params: Record<string, unknown>,
    input: ResolvedInputs,
    ctx: AdapterContext,
  ): Promise<unknown> {
    const client = new OpenAI({ apiKey: ctx.apiKey, dangerouslyAllowBrowser: true });

    try {
      if (kind === "llm-chat") return await runLLMChat(client, params, input, ctx);
      if (kind === "image-gen") return await runImageGen(client, params, input, ctx);
      if (kind === "image-to-image") return await runImageEdit(client, params, input, ctx);
    } catch (err) {
      throw translateOpenAIError(err);
    }
    throw new AdapterValidationError(`OpenAI adapter does not handle "${kind}" nodes`);
  },
};

async function runLLMChat(
  client: OpenAI,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as LLMChatNodeParams;
  const prompt = collectPrompt(input, "prompt");
  if (!prompt) throw new AdapterValidationError("No upstream text connected to this node's prompt input.");

  const messages: { role: "system" | "user"; content: string }[] = [];
  if (p.systemPrompt.trim().length > 0) messages.push({ role: "system", content: p.systemPrompt });
  messages.push({ role: "user", content: prompt });

  const stream = await client.chat.completions.create(
    {
      model: p.model,
      messages,
      temperature: clamp(p.temperature, 0, 2),
      max_tokens: Math.max(16, Math.min(p.maxTokens, 32_000)),
      stream: true,
    },
    { signal: ctx.signal },
  );

  let result = "";
  for await (const chunk of stream) {
    if (ctx.signal.aborted) throw new DOMException("aborted", "AbortError");
    const delta = chunk.choices[0]?.delta.content ?? "";
    if (delta) {
      result += delta;
      ctx.onChunk({ type: "text-delta", text: delta });
    }
  }
  return result;
}

async function runImageGen(
  client: OpenAI,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as ImageGenNodeParams;
  const prompt = collectPrompt(input, "prompt");
  if (!prompt) throw new AdapterValidationError("Connect a text prompt to the image-gen node.");

  const req: OpenAI.ImageGenerateParams = {
    model: p.model,
    prompt,
    n: 1,
    size: sanitizeSize(p.size, p.model),
    response_format: "b64_json",
  };

  const res = await client.images.generate(req, { signal: ctx.signal });
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new AdapterRetryableError("OpenAI returned an empty image response.");
  const blob = base64ToBlob(b64, "image/png");
  const assetId = await ctx.saveAsset(blob, { mime: "image/png" });
  ctx.onChunk({ type: "image-partial", blob, final: true });
  return assetId;
}

async function runImageEdit(
  client: OpenAI,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as ImageToImageNodeParams;
  if (p.model !== "gpt-image-1") {
    throw new AdapterValidationError("OpenAI image editing requires the gpt-image-1 model.");
  }
  const instruction = collectPrompt(input, "instruction");
  if (!instruction) throw new AdapterValidationError("Connect a text instruction to the image-edit node.");

  const imageId = firstAssetIdFromInput(input, "image");
  if (!imageId) throw new AdapterValidationError("Connect an upstream image to the image-edit node.");
  const blob = await ctx.loadAsset(imageId);
  if (!blob) throw new AdapterValidationError("Upstream image could not be loaded.");

  // OpenAI's edit endpoint accepts a File/Blob as the `image` param.
  const file = blobToFile(blob, "image.png");
  const res = await client.images.edit(
    {
      model: "gpt-image-1",
      image: file,
      prompt: instruction,
      n: 1,
    },
    { signal: ctx.signal },
  );
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new AdapterRetryableError("OpenAI returned an empty edited image.");
  const outBlob = base64ToBlob(b64, "image/png");
  const assetId = await ctx.saveAsset(outBlob, { mime: "image/png" });
  ctx.onChunk({ type: "image-partial", blob: outBlob, final: true });
  return assetId;
}

function sanitizeSize(size: string, model: string): OpenAI.ImageGenerateParams["size"] {
  const allowed =
    model === "dall-e-3"
      ? ["1024x1024", "1024x1792", "1792x1024"]
      : ["1024x1024", "1536x1024", "1024x1536", "auto"];
  if ((allowed as readonly string[]).includes(size)) return size as OpenAI.ImageGenerateParams["size"];
  return "1024x1024";
}

function base64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function blobToFile(blob: Blob, filename: string): File {
  return new File([blob], filename, { type: blob.type || "image/png" });
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function translateOpenAIError(err: unknown): Error {
  if (err instanceof DOMException && err.name === "AbortError") return err;
  if (err instanceof OpenAI.APIError) {
    const status: number | undefined = typeof err.status === "number" ? err.status : undefined;
    const message = typeof err.message === "string" ? err.message : "OpenAI error";
    if (status === 401 || status === 403) {
      return new AdapterNonRetryableError(
        "OpenAI rejected your key (401/403). Check the key in Settings.", status,
      );
    }
    if (status === 400) return new AdapterNonRetryableError(message, status);
    if (status === 429 || (status !== undefined && status >= 500)) return new AdapterRetryableError(message, status);
    return new AdapterNonRetryableError(message, status);
  }
  if (err instanceof TypeError) {
    return new AdapterRetryableError(err.message || "Network error calling OpenAI");
  }
  return err as Error;
}
