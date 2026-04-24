export const PROVIDER_IDS = ["openai", "anthropic", "google", "fal", "replicate"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export interface EncryptedAPIKey {
  provider: ProviderId;
  ciphertext: ArrayBuffer;
  iv: Uint8Array;
  createdAt: number;
  proxyUrl?: string;       // Replicate
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  fal: "Fal.ai",
  replicate: "Replicate",
};

export const isProviderId = (s: string): s is ProviderId =>
  (PROVIDER_IDS as readonly string[]).includes(s);
