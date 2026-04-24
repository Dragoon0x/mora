import { GoogleGenAI } from "@google/genai";
import type {
  ImageGenNodeParams, LLMChatNodeParams, NodeKind, VideoGenNodeParams,
} from "@/types/node";
import {
  type AdapterContext, type ProviderAdapter, type ResolvedInputs,
  AdapterNonRetryableError, AdapterRetryableError, AdapterValidationError,
} from "../ProviderAdapter";
import { GOOGLE_MODELS } from "./models";

function collectPrompt(input: ResolvedInputs, portId: string): string {
  const v = input[portId];
  if (typeof v === "string") return v;
  if (Array.isArray(v)) {
    return v.filter((x): x is string => typeof x === "string").join("\n\n").trim();
  }
  return "";
}

function firstAssetIdFromInput(input: ResolvedInputs, portId: string): string | undefined {
  const v = input[portId];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  return undefined;
}

export const googleAdapter: ProviderAdapter = {
  id: "google",
  capabilities: ["llm-chat", "image-gen", "video-gen"],
  models: GOOGLE_MODELS,

  async run(
    kind: NodeKind,
    params: Record<string, unknown>,
    input: ResolvedInputs,
    ctx: AdapterContext,
  ): Promise<unknown> {
    const client = new GoogleGenAI({ apiKey: ctx.apiKey });
    try {
      if (kind === "llm-chat") return await runChat(client, params, input, ctx);
      if (kind === "image-gen") return await runImagen(client, params, input, ctx);
      if (kind === "video-gen") return await runVeo(client, params, input, ctx);
    } catch (err) {
      throw translateGoogleError(err);
    }
    throw new AdapterValidationError(`Google adapter does not handle "${kind}" nodes`);
  },
};

async function runChat(
  client: GoogleGenAI,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as LLMChatNodeParams;
  const prompt = collectPrompt(input, "prompt");
  if (!prompt) throw new AdapterValidationError("Connect a text prompt to the LLM node.");

  const stream = await client.models.generateContentStream({
    model: p.model,
    contents: prompt,
    config: {
      temperature: clamp(p.temperature, 0, 2),
      maxOutputTokens: Math.max(16, Math.min(p.maxTokens, 32_000)),
      ...(p.systemPrompt.trim().length > 0 ? { systemInstruction: p.systemPrompt } : {}),
      abortSignal: ctx.signal,
    },
  });

  let result = "";
  for await (const chunk of stream) {
    if (ctx.signal.aborted) throw new DOMException("aborted", "AbortError");
    const text = extractTextChunk(chunk);
    if (text) {
      result += text;
      ctx.onChunk({ type: "text-delta", text });
    }
  }
  return result;
}

function extractTextChunk(chunk: unknown): string {
  if (chunk && typeof chunk === "object" && "text" in chunk) {
    const t = chunk.text;
    if (typeof t === "string") return t;
  }
  return "";
}

async function runImagen(
  client: GoogleGenAI,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as ImageGenNodeParams;
  const prompt = collectPrompt(input, "prompt");
  if (!prompt) throw new AdapterValidationError("Connect a text prompt to the image-gen node.");

  const aspect = sizeToAspect(p.size);
  const resp = await client.models.generateImages({
    model: p.model,
    prompt,
    config: {
      numberOfImages: 1,
      aspectRatio: aspect,
    },
  });
  const img = resp.generatedImages?.[0]?.image;
  const b64: string | undefined = img?.imageBytes;
  if (!b64) throw new AdapterRetryableError("Imagen returned no image.");
  const blob = base64ToBlob(b64, "image/png");
  const assetId = await ctx.saveAsset(blob, { mime: "image/png" });
  ctx.onChunk({ type: "image-partial", blob, final: true });
  return assetId;
}

async function runVeo(
  client: GoogleGenAI,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as VideoGenNodeParams;
  const prompt = collectPrompt(input, "prompt");
  if (!prompt) throw new AdapterValidationError("Connect a text prompt to the video-gen node.");

  const refImageId = firstAssetIdFromInput(input, "image");
  let refImageBytes: string | undefined;
  if (refImageId) {
    const blob = await ctx.loadAsset(refImageId);
    if (blob) refImageBytes = await blobToBase64(blob);
  }

  const config: Record<string, unknown> = {
    aspectRatio: p.aspect,
    numberOfVideos: 1,
    durationSeconds: clamp(p.durationSec, 1, 8),
  };

  let operation = await client.models.generateVideos({
    model: p.model,
    prompt,
    ...(refImageBytes
      ? { image: { imageBytes: refImageBytes, mimeType: "image/png" } }
      : {}),
    config,
  });

  // Poll until the operation completes.
  const pollIntervalMs = 3_000;
  while (!operation.done) {
    if (ctx.signal.aborted) throw new DOMException("aborted", "AbortError");
    await sleepSignal(pollIntervalMs, ctx.signal);
    ctx.onChunk({ type: "video-progress", pct: 0.5 });
    operation = await client.operations.getVideosOperation({ operation });
  }

  const video = operation.response?.generatedVideos?.[0]?.video;
  const uri = video?.uri;
  if (!uri) throw new AdapterRetryableError("Veo returned no video URI.");

  // Fetch the video using the API key (Google serves it as an authenticated download).
  const url = uri.includes("?") ? `${uri}&key=${encodeURIComponent(ctx.apiKey)}` : `${uri}?key=${encodeURIComponent(ctx.apiKey)}`;
  const res = await fetch(url, { signal: ctx.signal });
  if (!res.ok) {
    if (res.status === 429 || res.status >= 500) {
      throw new AdapterRetryableError(`Video download failed (${String(res.status)})`, res.status);
    }
    throw new AdapterNonRetryableError(`Video download failed (${String(res.status)})`, res.status);
  }
  const blob = await res.blob();
  const mime = blob.type || "video/mp4";
  const assetId = await ctx.saveAsset(blob, { mime });
  ctx.onChunk({ type: "video-progress", pct: 1 });
  return assetId;
}

function sizeToAspect(size: string): string {
  if (size === "1024x1792") return "9:16";
  if (size === "1792x1024" || size === "1536x1024") return "16:9";
  if (size === "1024x1536") return "2:3";
  return "1:1";
}

function base64ToBlob(b64: string, mime: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function sleepSignal(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("aborted", "AbortError"));
    }, { once: true });
  });
}

function translateGoogleError(err: unknown): Error {
  if (err instanceof DOMException && err.name === "AbortError") return err;
  const anyErr = err as { status?: number; message?: string; statusText?: string } | null;
  const status = anyErr && typeof anyErr.status === "number" ? anyErr.status : undefined;
  const message = anyErr?.message ?? "Google error";
  if (status === 401 || status === 403) {
    return new AdapterNonRetryableError(
      "Google rejected your key (401/403). Check the key in Settings.", status,
    );
  }
  if (status === 400) return new AdapterNonRetryableError(message, status);
  if (status === 429 || (status !== undefined && status >= 500)) return new AdapterRetryableError(message, status);
  if (err instanceof TypeError) return new AdapterRetryableError(err.message || "Network error calling Google");
  return err as Error;
}
