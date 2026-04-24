import { afterEach, describe, expect, it, vi } from "vitest";
import { replicateAdapter } from "@/providers/replicate/adapter";
import type { AdapterContext } from "@/providers/ProviderAdapter";
import { AdapterNonRetryableError, AdapterRetryableError } from "@/providers/ProviderAdapter";

const realFetch = globalThis.fetch;

function mkCtx(overrides: Partial<AdapterContext> = {}): AdapterContext {
  const ctx: AdapterContext = {
    apiKey: "r8_test_key",
    projectId: "p_test",
    proxyUrl: "https://proxy.example.com",
    signal: new AbortController().signal,
    onChunk: () => { /* noop */ },
    loadAsset: async () => null,
    saveAsset: async () => "a_fake_asset_id",
    ...overrides,
  };
  return ctx;
}

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

const imgParams = { provider: "replicate", model: "x/y", size: "1024x1024", count: 1 };

describe("replicateAdapter", () => {
  it("refuses to run without a proxy URL", async () => {
    const ctx = mkCtx({ proxyUrl: undefined });
    await expect(
      replicateAdapter.run("image-gen", imgParams, { prompt: "x" }, ctx),
    ).rejects.toMatchObject({ name: "AdapterNonRetryableError" });
  });

  it("runs an image prediction by POST → poll → download", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = urlOf(input);
      if (url.endsWith("/v1/models/x/y/predictions")) {
        return new Response(JSON.stringify({ id: "pred_1", status: "starting" }), { status: 200 });
      }
      if (url.endsWith("/v1/predictions/pred_1")) {
        return new Response(JSON.stringify({
          id: "pred_1", status: "succeeded", output: ["https://cdn.example/img.png"],
        }), { status: 200 });
      }
      if (url === "https://cdn.example/img.png") {
        return new Response(new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }), { status: 200 });
      }
      throw new Error("Unexpected fetch URL: " + url);
    });
    globalThis.fetch = fetchMock;

    const saved: string[] = [];
    const ctx = mkCtx({
      saveAsset: async (blob) => {
        saved.push(blob.type);
        return "a_abc";
      },
    });

    const out = await replicateAdapter.run("image-gen", imgParams, { prompt: "cat" }, ctx);
    expect(out).toBe("a_abc");
    expect(saved).toEqual(["image/png"]);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("translates HTTP 401 into non-retryable and 429 into retryable", async () => {
    globalThis.fetch = async () => new Response("bad key", { status: 401 });
    await expect(
      replicateAdapter.run("image-gen", imgParams, { prompt: "z" }, mkCtx()),
    ).rejects.toBeInstanceOf(AdapterNonRetryableError);

    globalThis.fetch = async () => new Response("rate", { status: 429 });
    await expect(
      replicateAdapter.run("image-gen", imgParams, { prompt: "z" }, mkCtx()),
    ).rejects.toBeInstanceOf(AdapterRetryableError);
  });
});
