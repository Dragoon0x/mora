import { registerAdapter } from "./ProviderRegistry";
import { openaiAdapter } from "./openai/adapter";
import { anthropicAdapter } from "./anthropic/adapter";
import { googleAdapter } from "./google/adapter";
import { falAdapter } from "./fal/adapter";
import { replicateAdapter } from "./replicate/adapter";

let initialized = false;

/** Register every shipping adapter. Safe to call multiple times. */
export function initProviders(): void {
  if (initialized) return;
  registerAdapter(openaiAdapter);
  registerAdapter(anthropicAdapter);
  registerAdapter(googleAdapter);
  registerAdapter(falAdapter);
  registerAdapter(replicateAdapter);
  initialized = true;
}

export * from "./ProviderAdapter";
export * from "./ProviderRegistry";
