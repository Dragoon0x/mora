import type {
  ImageGenNodeParams, ImageToImageNodeParams, NodeKind, VideoGenNodeParams,
} from "@/types/node";
import {
  type AdapterContext, type ProviderAdapter, type ResolvedInputs,
  AdapterNonRetryableError, AdapterRetryableError, AdapterValidationError,
} from "../ProviderAdapter";
import { REPLICATE_MODELS } from "./models";

interface PredictionResponse {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: unknown;
  error?: string | null;
}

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

function requireProxy(ctx: AdapterContext): string {
  if (!ctx.proxyUrl || ctx.proxyUrl.trim().length === 0) {
    throw new AdapterNonRetryableError(
      "Replicate requires a CORS proxy URL. Paste your proxy URL in Settings → Replicate.",
    );
  }
  return ctx.proxyUrl.replace(/\/+$/, "");
}

async function startPrediction(
  proxy: string,
  apiKey: string,
  model: string,
  input: Record<string, unknown>,
  signal: AbortSignal,
): Promise<PredictionResponse> {
  const res = await fetch(`${proxy}/v1/models/${model}/predictions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ input }),
    signal,
  });
  if (!res.ok) throw await httpError(res);
  return res.json() as Promise<PredictionResponse>;
}

async function getPrediction(proxy: string, apiKey: string, id: string, signal: AbortSignal): Promise<PredictionResponse> {
  const res = await fetch(`${proxy}/v1/predictions/${id}`, {
    headers: { "Authorization": `Bearer ${apiKey}` },
    signal,
  });
  if (!res.ok) throw await httpError(res);
  return res.json() as Promise<PredictionResponse>;
}

async function httpError(res: Response): Promise<Error> {
  let body = "";
  try { body = await res.text(); } catch { /* ignore */ }
  const status = res.status;
  const msg = (() => {
    try {
      const j: unknown = JSON.parse(body);
      if (j && typeof j === "object" && "detail" in j && typeof j.detail === "string") {
        return j.detail;
      }
    } catch { /* not json */ }
    return body || res.statusText || `HTTP ${String(status)}`;
  })();
  if (status === 401 || status === 403) {
    return new AdapterNonRetryableError(`Replicate rejected your key (${String(status)}): ${msg}`, status);
  }
  if (status === 400 || status === 422) return new AdapterNonRetryableError(msg, status);
  if (status === 429 || status >= 500) return new AdapterRetryableError(msg, status);
  if (status === 0) return new AdapterRetryableError("Network error calling the Replicate proxy.");
  return new AdapterNonRetryableError(msg, status);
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

async function awaitPrediction(
  proxy: string,
  apiKey: string,
  p: PredictionResponse,
  ctx: AdapterContext,
  onProgress?: () => void,
): Promise<PredictionResponse> {
  let current = p;
  while (current.status === "starting" || current.status === "processing") {
    if (ctx.signal.aborted) throw new DOMException("aborted", "AbortError");
    await sleepSignal(2_000, ctx.signal);
    onProgress?.();
    current = await getPrediction(proxy, apiKey, current.id, ctx.signal);
  }
  if (current.status === "failed") {
    throw new AdapterNonRetryableError(current.error ?? "Prediction failed.");
  }
  if (current.status === "canceled") throw new DOMException("aborted", "AbortError");
  return current;
}

function extractFirstUrl(output: unknown): string | null {
  if (typeof output === "string") return output;
  if (Array.isArray(output)) {
    const first: unknown = output[0];
    if (typeof first === "string") return first;
    if (first && typeof first === "object" && "url" in first && typeof first.url === "string") {
      return first.url;
    }
  }
  if (output && typeof output === "object" && "url" in output && typeof output.url === "string") {
    return output.url;
  }
  return null;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return `data:${blob.type || "image/png"};base64,${btoa(s)}`;
}

async function fetchAsBlob(url: string, signal: AbortSignal): Promise<Blob> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw await httpError(res);
  return res.blob();
}

export const replicateAdapter: ProviderAdapter = {
  id: "replicate",
  capabilities: ["image-gen", "image-to-image", "video-gen"],
  models: REPLICATE_MODELS,

  async run(kind: NodeKind, params: Record<string, unknown>, input: ResolvedInputs, ctx: AdapterContext): Promise<unknown> {
    const proxy = requireProxy(ctx);
    try {
      if (kind === "image-gen") return await runImageGen(proxy, params, input, ctx);
      if (kind === "image-to-image") return await runImageEdit(proxy, params, input, ctx);
      if (kind === "video-gen") return await runVideoGen(proxy, params, input, ctx);
    } catch (err) {
      if (err instanceof AdapterRetryableError || err instanceof AdapterNonRetryableError) throw err;
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      if (err instanceof TypeError) throw new AdapterRetryableError(err.message || "Network error");
      throw err as Error;
    }
    throw new AdapterValidationError(`Replicate adapter does not handle "${kind}" nodes`);
  },
};

async function runImageGen(
  proxy: string,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as ImageGenNodeParams;
  const prompt = collectPrompt(input, "prompt");
  if (!prompt) throw new AdapterValidationError("Connect a text prompt.");
  const fnInput: Record<string, unknown> = { prompt };
  if (typeof p.seed === "number") fnInput.seed = p.seed;
  const aspect = sizeToAspect(p.size);
  if (aspect) fnInput.aspect_ratio = aspect;
  const start = await startPrediction(proxy, ctx.apiKey, p.model, fnInput, ctx.signal);
  const done = await awaitPrediction(proxy, ctx.apiKey, start, ctx);
  const url = extractFirstUrl(done.output);
  if (!url) throw new AdapterRetryableError("Replicate returned no image URL.");
  const blob = await fetchAsBlob(url, ctx.signal);
  const assetId = await ctx.saveAsset(blob, { mime: blob.type || "image/png" });
  ctx.onChunk({ type: "image-partial", blob, final: true });
  return assetId;
}

async function runImageEdit(
  proxy: string,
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

  const fnInput: Record<string, unknown> = {
    prompt: instruction,
    input_image: await blobToDataUrl(blob),
  };
  const start = await startPrediction(proxy, ctx.apiKey, p.model, fnInput, ctx.signal);
  const done = await awaitPrediction(proxy, ctx.apiKey, start, ctx);
  const url = extractFirstUrl(done.output);
  if (!url) throw new AdapterRetryableError("Replicate returned no edited image.");
  const outBlob = await fetchAsBlob(url, ctx.signal);
  const assetId = await ctx.saveAsset(outBlob, { mime: outBlob.type || "image/png" });
  ctx.onChunk({ type: "image-partial", blob: outBlob, final: true });
  return assetId;
}

async function runVideoGen(
  proxy: string,
  params: Record<string, unknown>,
  input: ResolvedInputs,
  ctx: AdapterContext,
): Promise<string> {
  const p = params as unknown as VideoGenNodeParams;
  const prompt = collectPrompt(input, "prompt");
  const imageId = firstAssetIdFromInput(input, "image");

  const fnInput: Record<string, unknown> = {
    duration: p.durationSec,
    aspect_ratio: p.aspect,
  };
  if (prompt) fnInput.prompt = prompt;
  if (imageId) {
    const blob = await ctx.loadAsset(imageId);
    if (!blob) throw new AdapterValidationError("Upstream image could not be loaded.");
    fnInput.start_image = await blobToDataUrl(blob);
  }
  if (!prompt && !imageId) throw new AdapterValidationError("Video-gen needs a prompt or an input image.");

  const start = await startPrediction(proxy, ctx.apiKey, p.model, fnInput, ctx.signal);
  const done = await awaitPrediction(proxy, ctx.apiKey, start, ctx, () => {
    ctx.onChunk({ type: "video-progress", pct: 0.5 });
  });
  const url = extractFirstUrl(done.output);
  if (!url) throw new AdapterRetryableError("Replicate returned no video URL.");
  const blob = await fetchAsBlob(url, ctx.signal);
  const assetId = await ctx.saveAsset(blob, { mime: blob.type || "video/mp4" });
  ctx.onChunk({ type: "video-progress", pct: 1 });
  return assetId;
}

function sizeToAspect(size: string): string | null {
  if (size === "1024x1792") return "9:16";
  if (size === "1792x1024" || size === "1536x1024") return "16:9";
  if (size === "1024x1536") return "2:3";
  if (size === "1024x1024") return "1:1";
  return null;
}
