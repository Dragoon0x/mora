# Adding a new provider

mora's providers are self-contained modules under [src/providers/](../src/providers/). Each one implements the same `ProviderAdapter` interface, so adding a new one is largely mechanical. Budget roughly 100 lines for a simple text/image provider.

## Prerequisites

- The provider must be callable from a browser. That means either native CORS (OpenAI, Anthropic, Google, Fal) or a thin user-deployed proxy (like Replicate).
- The SDK (or raw `fetch`) must support `AbortSignal` so mora can cancel runs.

## Step-by-step

### 1. Add the provider id

Edit [src/types/apiKey.ts](../src/types/apiKey.ts):

```ts
export const PROVIDER_IDS = ["openai", "anthropic", "google", "fal", "replicate", "yourprovider"] as const;
// …
export const PROVIDER_LABELS: Record<ProviderId, string> = {
  // …
  yourprovider: "Your Provider",
};
```

### 2. Teach the key row how to look for the provider

Edit [src/panels/SettingsPanel/ApiKeyRow.tsx](../src/panels/SettingsPanel/ApiKeyRow.tsx), add entries to `PLACEHOLDERS` and `HELP`:

```ts
const PLACEHOLDERS: Record<ProviderId, string> = {
  // …
  yourprovider: "yp-…",
};
const HELP: Record<ProviderId, string> = {
  // …
  yourprovider: "Get a key at your-provider.example.com/dashboard",
};
```

### 3. Create the adapter module

Make a new folder `src/providers/yourprovider/` with two files:

**`models.ts`** — exposes the models the model picker will show:

```ts
import type { ModelDescriptor } from "../ProviderAdapter";

export const YOURPROVIDER_MODELS: ModelDescriptor[] = [
  { id: "yp-fast", label: "Fast Model", capabilities: ["llm-chat"] },
  { id: "yp-image", label: "Image Model", capabilities: ["image-gen"] },
];
```

**`adapter.ts`** — implements `ProviderAdapter`:

```ts
import type { NodeKind } from "@/types/node";
import {
  type AdapterContext, type ProviderAdapter, type ResolvedInputs,
  AdapterNonRetryableError, AdapterRetryableError, AdapterValidationError,
} from "../ProviderAdapter";
import { YOURPROVIDER_MODELS } from "./models";

export const yourproviderAdapter: ProviderAdapter = {
  id: "yourprovider",
  capabilities: ["llm-chat", "image-gen"],
  models: YOURPROVIDER_MODELS,

  async run(kind: NodeKind, params, input: ResolvedInputs, ctx: AdapterContext) {
    if (kind === "llm-chat") return await runChat(params, input, ctx);
    if (kind === "image-gen") return await runImageGen(params, input, ctx);
    throw new AdapterValidationError(`yourprovider does not handle "${kind}"`);
  },
};

async function runChat(params: Record<string, unknown>, input: ResolvedInputs, ctx: AdapterContext) {
  const prompt = typeof input.prompt === "string" ? input.prompt : "";
  if (!prompt) throw new AdapterValidationError("Connect a text prompt.");

  const res = await fetch("https://your-provider.example.com/v1/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ctx.apiKey}` },
    body: JSON.stringify({ model: params.model, prompt, stream: true }),
    signal: ctx.signal,
  });
  if (!res.ok) throw translateError(res);
  // Parse the streaming response and call ctx.onChunk({ type: "text-delta", text }) per chunk.
  // Return the concatenated text when the stream closes.
}

function translateError(res: Response): Error {
  if (res.status === 401 || res.status === 403) {
    return new AdapterNonRetryableError("Bad API key — check Settings.", res.status);
  }
  if (res.status === 429 || res.status >= 500) {
    return new AdapterRetryableError(`Transient error ${res.status}`, res.status);
  }
  return new AdapterNonRetryableError(`HTTP ${res.status}`, res.status);
}
```

### 4. Register the adapter

Edit [src/providers/index.ts](../src/providers/index.ts):

```ts
import { yourproviderAdapter } from "./yourprovider/adapter";
// …
registerAdapter(yourproviderAdapter);
```

### 5. Tests

Drop a unit test at [tests/unit/yourproviderAdapter.test.ts](../tests/unit/) following the [replicateAdapter pattern](../tests/unit/replicateAdapter.test.ts): mock `fetch`, test happy path + 401 + 429.

### 6. Verify

```
npm run typecheck && npm run lint && npm run test && npm run build
```

That's it. The new provider's models will automatically appear in every compatible node's inspector (via `modelsForKind(kind)` in `ProviderRegistry`), and the key row shows up in Settings.

## What the adapter context gives you

| Field | Use |
|---|---|
| `ctx.apiKey` | The decrypted API key (plaintext). Do not log. |
| `ctx.proxyUrl` | Optional CORS proxy URL (Replicate-style). Undefined for direct providers. |
| `ctx.projectId` | The current project id — pass to `ctx.saveAsset` automatically. |
| `ctx.signal` | `AbortSignal` — pass to every fetch/SDK call so Stop works. |
| `ctx.onChunk(chunk)` | Stream partial text, image, or video progress to the UI. |
| `ctx.loadAsset(id)` | Read an upstream image/video as a `Blob`. |
| `ctx.saveAsset(blob, meta?)` | Persist a generated `Blob` and return its asset id. |

## Error handling rules

Throw one of three errors from the adapter:

- `AdapterValidationError` — bad/missing inputs (HTTP 400 equivalent). The engine will not retry.
- `AdapterNonRetryableError` — auth, content policy, malformed output. The engine will not retry.
- `AdapterRetryableError` — rate limit, 5xx, network. The engine retries with exponential backoff up to 3 times.

Pass through `DOMException("aborted", "AbortError")` unchanged — the engine maps it to the node's `cancelled` status.
