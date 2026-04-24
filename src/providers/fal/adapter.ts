import { createFalClient, ApiError as FalApiError, type FalClient } from "@fal-ai/client";
import type {
  ImageGenNodeParams, ImageToImageNodeParams, NodeKind, VideoGenNodeParams,
} from "@/types/node";
import {
  type AdapterContext, type ProviderAdapter, type ResolvedInputs,
  AdapterNonRetryableError, AdapterRetryableError, AdapterValidationError,
} from "../ProviderAdapter";
import { FAL_MODELS } from "./models";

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

function sizeToFalAspect(size: string): string {
  if (size === "1024x1792") return "portrait_16_9";
  if (size === "1792x1024" || size === "1536x1024") return "landscape_16_9";
  if (size === "1024x1536") return "portrait_4_3";
  return "square_hd";
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return `data:${blob.type || "image/png"};base64,${btoa(s)}`;
}

async function downloadToBlob(url: string, signal: AbortSignal): Promise<Blob> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    if (res.status === 429 || res.status >= 500) throw new AdapterRetryableError(`Download failed (${String(res.status)})`, res.status);
    throw new AdapterNonRetryableError(`Download failed (${String(res.status)})`, res.status);
  }
  return res.blob();
}

export const falAdapter: ProviderAdapter = {
  id: "fal",
  capabilities: ["image-gen", "image-to-image", "video-gen"],
  models: FAL_MODELS,

  async run(
    kind: NodeKind,
    params: Record<string, unknown>,
    input: ResolvedInputs,
    ctx: AdapterContext,
  ): Promise<unknown> {
    const client = createFalClient({ credentials: ctx.apiKey });
    try {
      if (kind === "image-gen") return await runImageGen(client, params, input, ctx);
      if (kind === "image-to-image") return await runImageEdit(client, params, input, ctx);
      if (kind === "video-gen") return await runVideoGen(client, params, input, ctx);
    } catch (err) {
      throw translateFalError(err);
    }
    throw new AdapterValidationError(`Fal adapter does not handle "${kind}" nodes`);
  },
};

async function runImageGen(
  client: FalClient,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as ImageGenNodeParams;
  const prompt = collectPrompt(input, "prompt");
  if (!prompt) throw new AdapterValidationError("Connect a text prompt.");
  const negative = collectPrompt(input, "negative");

  const fnInput: Record<string, unknown> = {
    prompt,
    image_size: sizeToFalAspect(p.size),
  };
  if (negative) fnInput.negative_prompt = negative;
  if (typeof p.seed === "number") fnInput.seed = p.seed;

  const result = await client.subscribe(p.model, {
    input: fnInput,
    logs: false,
    abortSignal: ctx.signal,
  });
  const data = result.data as { images?: { url: string; width?: number; height?: number }[] } | undefined;
  const first = data?.images?.[0];
  if (!first?.url) throw new AdapterRetryableError("Fal returned no image.");
  const blob = await downloadToBlob(first.url, ctx.signal);
  const meta: { mime: string; width?: number; height?: number } = { mime: blob.type || "image/png" };
  if (first.width !== undefined) meta.width = first.width;
  if (first.height !== undefined) meta.height = first.height;
  const assetId = await ctx.saveAsset(blob, meta);
  ctx.onChunk({ type: "image-partial", blob, final: true });
  return assetId;
}

async function runImageEdit(
  client: FalClient,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as ImageToImageNodeParams;
  const instruction = collectPrompt(input, "instruction");
  if (!instruction) throw new AdapterValidationError("Connect a text instruction.");
  const imageId = firstAssetIdFromInput(input, "image");
  if (!imageId) throw new AdapterValidationError("Connect an upstream image.");
  const blob = await ctx.loadAsset(imageId);
  if (!blob) throw new AdapterValidationError("Upstream image could not be loaded.");
  const dataUrl = await blobToDataUrl(blob);

  const fnInput: Record<string, unknown> = {
    prompt: instruction,
    image_url: dataUrl,
    strength: clamp(p.strength, 0, 1),
  };

  const result = await client.subscribe(p.model, {
    input: fnInput,
    logs: false,
    abortSignal: ctx.signal,
  });
  const data = result.data as { images?: { url: string; width?: number; height?: number }[] } | undefined;
  const first = data?.images?.[0];
  if (!first?.url) throw new AdapterRetryableError("Fal returned no image.");
  const outBlob = await downloadToBlob(first.url, ctx.signal);
  const meta: { mime: string; width?: number; height?: number } = { mime: outBlob.type || "image/png" };
  if (first.width !== undefined) meta.width = first.width;
  if (first.height !== undefined) meta.height = first.height;
  const assetId = await ctx.saveAsset(outBlob, meta);
  ctx.onChunk({ type: "image-partial", blob: outBlob, final: true });
  return assetId;
}

async function runVideoGen(
  client: FalClient,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as VideoGenNodeParams;
  const prompt = collectPrompt(input, "prompt");
  const imageId = firstAssetIdFromInput(input, "image");

  const modelIsI2V = p.model.includes("image-to-video");
  if (modelIsI2V && !imageId) {
    throw new AdapterValidationError("This model requires an input image — connect one.");
  }
  if (!modelIsI2V && !prompt) {
    throw new AdapterValidationError("Connect a text prompt to the video node.");
  }

  const fnInput: Record<string, unknown> = {
    aspect_ratio: p.aspect,
    duration: String(p.durationSec),
  };
  if (prompt) fnInput.prompt = prompt;
  if (imageId) {
    const blob = await ctx.loadAsset(imageId);
    if (!blob) throw new AdapterValidationError("Upstream image could not be loaded.");
    fnInput.image_url = await blobToDataUrl(blob);
  }

  const result = await client.subscribe(p.model, {
    input: fnInput,
    logs: false,
    abortSignal: ctx.signal,
    onQueueUpdate: () => {
      ctx.onChunk({ type: "video-progress", pct: 0.5 });
    },
  });
  const data = result.data as { video?: { url: string } } | undefined;
  const url = data?.video?.url;
  if (!url) throw new AdapterRetryableError("Fal returned no video.");
  const blob = await downloadToBlob(url, ctx.signal);
  const assetId = await ctx.saveAsset(blob, { mime: blob.type || "video/mp4" });
  ctx.onChunk({ type: "video-progress", pct: 1 });
  return assetId;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function translateFalError(err: unknown): Error {
  if (err instanceof DOMException && err.name === "AbortError") return err;
  if (err instanceof FalApiError) {
    const anyErr = err as { status?: number; message?: string };
    const status = typeof anyErr.status === "number" ? anyErr.status : undefined;
    const message = anyErr.message ?? "Fal error";
    if (status === 401 || status === 403) {
      return new AdapterNonRetryableError(
        "Fal rejected your key (401/403). Check the key in Settings.", status,
      );
    }
    if (status === 400 || status === 422) return new AdapterNonRetryableError(message, status);
    if (status === 429 || (status !== undefined && status >= 500)) return new AdapterRetryableError(message, status);
    return new AdapterNonRetryableError(message, status);
  }
  if (err instanceof TypeError) return new AdapterRetryableError(err.message || "Network error calling Fal");
  return err as Error;
}
